"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { geminiClient } from "@/lib/gemini/client";
import { extractText } from "unpdf";

// ── Diagnostic: log API key presence at module load ──
console.log(`[documents.js] GEMINI_API_KEY present: ${!!process.env.GEMINI_API_KEY}, length: ${process.env.GEMINI_API_KEY?.length ?? 0}`);

/**
 * Embeds a text string using Gemini gemini-embedding-2 (768 dims).
 */
async function embedText(text) {
  const result = await geminiClient.embed({
    contents: text,
    config: { outputDimensionality: 768 },
  });
  if (!result.success) {
    throw new Error(result.reason || "Failed to generate embeddings.");
  }
  return result.values;
}

/**
 * Splits text into chunks of roughly targetSize characters with overlap.
 */
function chunkText(text, targetSize = 1000, overlap = 100) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = start + targetSize;

    // Try to break at a sentence boundary
    if (end < text.length) {
      const slice = text.substring(start, end + 200);
      const sentenceEnd = slice.lastIndexOf(". ");
      if (sentenceEnd > targetSize * 0.5) {
        end = start + sentenceEnd + 2;
      }
    } else {
      end = text.length;
    }

    chunks.push(text.substring(start, end).trim());

    if (end >= text.length) {
      break;
    }

    start = end - overlap;

    if (start >= text.length) break;
  }

  return chunks.filter((c) => c.length > 10);
}

/**
 * Extracts text from a PDF buffer using unpdf.
 */
async function extractPdfText(buffer, fileSize = 0, maxPages = 20) {
  const startTime = Date.now();
  const { text, totalPages } = await extractText(new Uint8Array(buffer), { mergePages: true });
  const duration = Date.now() - startTime;
  const heapUsage = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2) + " MB";

  console.log(`[extractPdfText] unpdf processed PDF: pageCount=${totalPages}, extractedLength=${text?.length || 0}, duration=${duration}ms, heapUsage=${heapUsage}`);

  return {
    text: Array.isArray(text) ? text.join("\n\n") : (text || ""),
    pageCount: totalPages || 1,
  };
}

/**
 * Processes a document that was already uploaded to Supabase Storage.
 * Extracts text, chunks, embeds, and inserts into document_chunks.
 *
 * @param {Object} params
 * @param {string} params.storagePath - The path in the 'documents' bucket
 * @param {string} params.fileName - Original file name
 * @param {string} params.fileType - MIME type of the file
 * @param {string} [params.roomId] - Optional room ID
 * @returns {{ success: boolean, documentId?: string, error?: string, chunksInserted?: number }}
 */
export async function processDocumentFromStorage({ storagePath, fileName, fileType, roomId = null }) {
  const supabase = await createClient();

  // 1. Authenticate user
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { success: false, error: "Not authenticated." };
  }

  if (!storagePath || !fileName) {
    return { success: false, error: "Missing storage path or file name." };
  }

  // 2. Download the file from Storage
  let { data: fileData, error: downloadErr } = await supabase.storage
    .from("documents")
    .download(storagePath);

  if (downloadErr || !fileData) {
    console.error("[processDocumentFromStorage] Storage download error:", downloadErr);
    return { success: false, error: `Failed to retrieve file from storage: ${downloadErr?.message || "Unknown error"}` };
  }

  // Check file size (max 10 MB)
  const fileSize = fileData.size;
  if (fileSize > 10 * 1024 * 1024) {
    fileData = null;
    return { success: false, error: "File too large. File exceeds the 10 MB limit." };
  }

  let fileBuffer = Buffer.from(await fileData.arrayBuffer());
  fileData = null; // Release fileData Blob reference immediately

  // 3. Extract text
  let extractedText = "";
  let pageCount = 0;
  try {
    if (fileType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
      const result = await extractPdfText(fileBuffer, fileSize, 20);
      extractedText = result.text;
      pageCount = result.pageCount;
    } else {
      // For non-PDF text files, decode as UTF-8
      extractedText = fileBuffer.toString("utf-8");
      pageCount = 1;
    }
  } catch (extractErr) {
    console.error("[processDocumentFromStorage] Text extraction error:", extractErr);
    return {
      success: false,
      error: `Failed to extract text: ${extractErr.message}`,
    };
  } finally {
    fileBuffer = null; // Release buffer immediately
  }

  // 4. Validate page count (max 100 pages for PDF)
  if (fileType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
    if (pageCount > 100) {
      return {
        success: false,
        error: `PDF exceeds supported size (maximum 100 pages). This PDF has ${pageCount} pages.`,
      };
    }
  }

  // 5. Validate text length
  if (!extractedText || extractedText.trim().length < 20) {
    return {
      success: false,
      error: "Could not extract meaningful text from this file. The file may be image-based or corrupted.",
    };
  }

  // 6. Limit extracted text to 30,000 characters before AI processing
  const textToProcess = extractedText.substring(0, 30000);
  extractedText = null; // Release reference to full text

  // 7. Get the public/signed URL
  const {
    data: { publicUrl },
  } = supabase.storage.from("documents").getPublicUrl(storagePath);

  // 8. Insert into documents table
  const { data: docRow, error: insertErr } = await supabase
    .from("documents")
    .insert({
      owner_id: user.id,
      room_id: roomId,
      title: fileName.replace(/\.[^/.]+$/, ""),
      file_url: publicUrl || storagePath,
    })
    .select("id")
    .single();

  if (insertErr || !docRow) {
    console.error("[processDocumentFromStorage] Document insert error:", insertErr);
    return {
      success: false,
      error: `Failed to create document record: ${insertErr?.message || "Unknown error"}`,
    };
  }

  const documentId = docRow.id;

  // 9. Chunk the text (cap at 20 chunks to limit memory and API calls)
  const allChunks = chunkText(textToProcess);
  const chunks = allChunks.slice(0, 20);
  console.log(`[processDocumentFromStorage] Processing ${chunks.length} of ${allChunks.length} chunks`);

  // 10. Embed and insert each chunk immediately (stream pattern — no accumulation)
  const adminSupabase = createAdminClient();
  let totalInserted = 0;
  let totalFailed = 0;

  for (let i = 0; i < chunks.length; i++) {
    // Safety: abort if heap exceeds 1.5 GB
    const heapUsedMB = process.memoryUsage().heapUsed / (1024 * 1024);
    if (heapUsedMB > 1500) {
      console.warn(`[processDocumentFromStorage] Heap limit safety stop at chunk ${i} (${heapUsedMB.toFixed(0)} MB). Inserted ${totalInserted} chunks so far.`);
      break;
    }

    try {
      console.log(`[embedChunk ${i}] Sending ${chunks[i].length} chars to gemini-embedding-2...`);
      const embedding = await embedText(chunks[i]);
      console.log(`[embedChunk ${i}] ✓ Got embedding with ${embedding.length} dimensions`);

      const { error: chunkInsertErr } = await adminSupabase
        .from("document_chunks")
        .insert({
          document_id: documentId,
          content: chunks[i],
          embedding: embedding,
          chunk_index: i,
        });

      if (chunkInsertErr) {
        console.error(`[processDocumentFromStorage] Chunk ${i} DB insert error:`, JSON.stringify(chunkInsertErr));
        totalFailed++;
      } else {
        console.log(`[embedChunk ${i}] ✓ Inserted into document_chunks`);
        totalInserted++;
      }
    } catch (embedErr) {
      // ── Detailed Gemini error logging ──
      console.error(`[processDocumentFromStorage] Chunk ${i} EMBEDDING FAILED`);
      console.error(`  Error name   : ${embedErr?.name}`);
      console.error(`  Error message: ${embedErr?.message}`);
      console.error(`  HTTP status  : ${embedErr?.status ?? "N/A"}`);
      console.error(`  Error code   : ${embedErr?.code ?? "N/A"}`);
      if (embedErr?.errorDetails) {
        console.error(`  Error details: ${JSON.stringify(embedErr.errorDetails)}`);
      }
      console.error(`  Full error   :`, embedErr);
      totalFailed++;
    }
  }

  if (totalInserted === 0) {
    return {
      success: false,
      documentId,
      error: "Failed to generate embeddings for any chunks.",
    };
  }

  console.log(`[processDocumentFromStorage] Done. Inserted: ${totalInserted}, Failed: ${totalFailed}`);

  // Trigger notifications
  try {
    const { createNotification } = await import("@/app/actions/notifications");

    // 1. Notify user that AI processing completed
    await createNotification({
      recipientId: user.id,
      type: "ai_document_processed",
      title: "🤖 AI Document Processing Completed",
      body: `Embeddings generated successfully for "${fileName}" (${totalInserted} chunks).`,
      entityType: "document",
      entityId: documentId,
    });

    // 2. If uploaded in a room, notify other members
    if (roomId) {
      const { data: members } = await adminSupabase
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

  return {
    success: true,
    documentId,
    chunksInserted: totalInserted,
  };
}
