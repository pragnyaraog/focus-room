"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { geminiClient } from "@/lib/gemini/client";
import { isUuid, requireActiveRoom, safeError } from "@/lib/security/access";
import { reserveQuota } from "@/lib/security/quota";
import { MAX_BYTES } from "../../lib/documents/limits.mjs";
import { EMBEDDING_DIMENSIONS } from "../../lib/documents/embeddings.mjs";
import { bounded } from '../../lib/gemini/runtime.mjs';
import { indexExtraction, IngestionError } from "../../lib/documents/ingestion.mjs";

async function readDocument(bucket, path, signal, version) {
  const { data, error } = await bucket.download(path, { cacheNonce: version }, { signal }).asStream();
  if (error || !data) throw new IngestionError("Could not download the uploaded file. Retry the same upload.");
  const reader = data.getReader();
  const bytes = new Uint8Array(MAX_BYTES);
  let offset = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await bounded(signal, () => reader.read());
      if (done) break;
      if (offset + value.byteLength > MAX_BYTES) throw new IngestionError("The file exceeds 10 MiB.");
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    return bytes.slice(0, offset);
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function listUnfinishedDocumentUploads() {
  const supabase = await createClient({ signal: AbortSignal.timeout(6000) });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { uploads: [] };
  const { data, error } = await supabase.rpc("list_focusroom_unfinished_uploads")
    .abortSignal(AbortSignal.timeout(3500));
  return error ? { error: "Could not check unfinished uploads." } : { uploads: data || [] };
}

export async function processDocumentFromStorage(input) {
  const { storagePath, fileName, fileType, roomId = null } = input ?? {};
  const signal = AbortSignal.timeout(60000);
  const supabase = await createClient({ signal });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Sign in again or retry if the connection timed out." };

  const [owner, key, extra] = typeof storagePath === "string" ? storagePath.split("/") : [];
  if (owner !== user.id || extra !== undefined || !key || !isUuid(key.slice(0, -4)) ||
      !["application/pdf", "text/plain"].includes(fileType) ||
      !key.endsWith(fileType === "application/pdf" ? ".pdf" : ".txt") ||
      typeof fileName !== "string" || !fileName.trim() || fileName.length > 180 ||
      /[\\/\p{Cc}\p{Cf}]/u.test(fileName) || (roomId !== null && !isUuid(roomId))) {
    return { success: false, error: "Select a PDF or plain text file from your own uploads." };
  }

  let claim;
  let source;
  let admin;
  try {
    if (roomId !== null) await requireActiveRoom(supabase, user.id, roomId);
    const bucket = supabase.storage.from("documents");
    const info = await bucket.info(storagePath);
    source = info.data;
    signal.throwIfAborted();
    if (info.error || !isUuid(source?.id) || typeof source.version !== "string" || !source.version.trim()) {
      throw new IngestionError("Could not verify the uploaded file. It may have been removed.");
    }
    admin = createAdminClient();
    const result = await admin.rpc("claim_focusroom_ingestion", {
      p_actor: user.id, p_room: roomId, p_title: fileName.trim(),
      p_key: storagePath, p_object: source.id, p_version: source.version, p_mime: fileType,
    }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(3500)]));
    if (result.error) throw new IngestionError("Could not start document indexing. Check access or retry the same upload.");
    claim = result.data;
    if (claim?.status === "busy") return { success: false, error: "This upload is already processing. Check again shortly." };
    if (claim?.status === "ready" && isUuid(claim.documentId)) {
      return { success: true, documentId: claim.documentId };
    }
    if (!isUuid(claim?.token)) throw new IngestionError("Could not start document indexing.");

    async function authorize(admit) {
      const { data, error } = await supabase.rpc('focusroom_check_ingestion', {
        p_object: source.id, p_token: claim.token, p_admit: admit,
      }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(3500)]));
      if (error || data !== true) throw new IngestionError(admit
        ? 'Indexing is unavailable. Check access or retry the same upload later.'
        : 'Upload access changed. Check access before retrying.');
    }
    await authorize(true);
    const bytes = await readDocument(bucket, storagePath, AbortSignal.any([signal, AbortSignal.timeout(10000)]), source.version);
    const indexed = await indexExtraction({
      bytes, mime: fileType, signal,
      reserve: async units => {
        await authorize(false);
        await reserveQuota(user.id, 'document', units, AbortSignal.any([signal, AbortSignal.timeout(3500)]));
      },
      embed: (contents, abortSignal) => geminiClient.embed({
        contents, config: { outputDimensionality: EMBEDDING_DIMENSIONS, abortSignal },
      }),
      publish: async (manifest) => {
        await authorize(false);
        const result = await admin.rpc("publish_focusroom_ingestion", {
          p_actor: user.id, p_object: source.id, p_token: claim.token, ...manifest,
        }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(5000)]));
        if (result.error || !isUuid(result.data)) {
          throw new IngestionError("Could not confirm indexing. Check access or retry the same upload.");
        }
        return result.data;
      },
    });

    try {
      const { createNotification } = await import("@/app/actions/notifications");

      // 1. Notify user that AI processing completed
      await createNotification({
        recipientId: user.id,
        type: "ai_document_processed",
        title: "🤖 AI Document Processing Completed",
        body: `Embeddings generated successfully for "${fileName}" (${indexed.chunksInserted} chunks).`,
        entityType: "document",
        entityId: indexed.documentId,
      });

      // 2. If uploaded in a room, notify other members
      if (roomId) {
        const { data: members } = await admin
          .from("room_members")
          .select("user_id")
          .eq("room_id", roomId)
          .neq("user_id", user.id);

        if (members && members.length > 0) {
          const memberIds = Array.from(new Set(members.map((m) => m.user_id).filter(Boolean)));
          for (const memberId of memberIds) {
            await createNotification({
              recipientId: memberId,
              type: "document_uploaded",
              title: "📂 New Document Uploaded",
              body: `"${fileName}" has been shared in your study room by a partner.`,
              entityType: "room",
              entityId: roomId,
            });
          }
        }
      }
    } catch (notifErr) {
      console.warn("[processDocumentFromStorage] Notification error:", notifErr);
    }

    return { success: true, ...indexed };
  } catch (error) {
    if (claim?.token) {
      let recorded = false;
      try {
        const result = await admin.rpc("fail_focusroom_ingestion", {
          p_actor: user.id, p_object: source.id, p_token: claim.token,
        }).abortSignal(AbortSignal.timeout(3500));
        recorded = !result.error && result.data === true;
      } catch {
        // A commit may already have succeeded, or the claim may need to expire.
      }
      if (!recorded) {
        return { success: false, error: "Indexing status could not be confirmed. Check the same upload again shortly." };
      }
    }
    return {
      success: false,
      error: signal.aborted ? "Document processing timed out. Retry or split the file."
        : error instanceof IngestionError ? error.message
          : safeError(error, "Document indexing did not complete. Retry the same upload."),
    };
  }
}
