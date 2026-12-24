import { EMBEDDING_DIMENSIONS, isDocumentEmbedding } from './embeddings.mjs';

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const PREFLIGHT_STATUSES = new Set(['eligible', 'scope_unavailable', 'selected_not_indexed', 'no_documents']);
const SEARCH_STATUSES = new Set(['evidence', 'scope_unavailable', 'selected_not_indexed', 'no_documents', 'no_relevant_evidence']);

export const RETRIEVAL_MESSAGES = {
  scope_unavailable: 'The selected document or collection is unavailable.',
  selected_not_indexed: 'The selected document has not finished verified indexing.',
  no_documents: 'No indexed documents are available in this collection.',
  no_relevant_evidence: 'No sufficiently relevant evidence was found in this collection.',
  embedding_unavailable: 'Document search is temporarily unavailable. Try again.',
  retrieval_unavailable: 'Could not check or search this document collection. Try again.',
};

export function resolveRetrievalScope(roomId, selection) {
  const defaultMode = roomId ? 'room' : 'personal';
  if (selection === undefined) return { mode: defaultMode, roomId, documentIds: null };
  if (!selection || typeof selection !== 'object') return null;
  const { mode, documentIds } = selection;
  if (mode === defaultMode && documentIds === undefined) return { mode, roomId, documentIds: null };
  if (mode !== 'selected' || !Array.isArray(documentIds) || documentIds.length < 1 || documentIds.length > 10) return null;
  if (!Array.from(documentIds).every((id) => typeof id === 'string' && UUID.test(id))) return null;
  return { mode, roomId, documentIds: [...new Set(documentIds.map((id) => id.toLowerCase()))] };
}

async function search(supabase, scope, query, limit, signal) {
  try {
    const { data, error } = await supabase.rpc('retrieve_focusroom_evidence', {
      p_scope: scope.mode, p_room: scope.roomId, p_documents: scope.documentIds,
      p_query: query, p_limit: limit,
    }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(5000)]));
    const statuses = query === null ? PREFLIGHT_STATUSES : SEARCH_STATUSES;
    if (error || !statuses.has(data?.status) ||
        (data.status === 'evidence' && (!Array.isArray(data.items) || !data.items.length))) {
      return { status: 'retrieval_unavailable' };
    }
    return data;
  } catch {
    return { status: 'retrieval_unavailable' };
  }
}

export function checkRetrievalScope(supabase, scope, signal = AbortSignal.timeout(5000)) {
  return search(supabase, scope, null, 5, signal);
}

export function evidenceBlock(item) {
  return `[Source: ${item.documentTitle}, Chunk ${item.chunkIndex + 1}]\n${item.content}`;
}

export function packEvidence(items, limit, budget = 6500) {
  const context = [];
  const seen = new Set();
  let used = 0;
  for (const row of items) {
    if (context.length >= limit) break;
    const normalized = row.content.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!normalized || seen.has(normalized)) continue;
    const overlaps = row.source_start !== null && context.some((item) =>
      item.documentId === row.document_id && item.pageNumber === row.page_number &&
      item.sourceStart !== null &&
      Math.min(item.sourceEnd, row.source_end) - Math.max(item.sourceStart, row.source_start) >=
        Math.min(item.sourceEnd - item.sourceStart, row.source_end - row.source_start) / 2);
    if (overlaps) continue;
    const item = {
      documentId: row.document_id, chunkId: row.chunk_id, documentTitle: row.document_title.slice(0, 180),
      pageNumber: row.page_number, chunkIndex: row.chunk_index, sourceStart: row.source_start,
      sourceEnd: row.source_end, content: row.content, similarity: row.similarity,
    };
    const cost = evidenceBlock(item).length + (context.length ? 7 : 0);
    if (used + cost > budget) continue;
    seen.add(normalized);
    context.push(item);
    used += cost;
  }
  return context;
}

export async function retrieveDocumentEvidence({ supabase, scope, question, embed, topK = 5, signal = AbortSignal.timeout(15000) }) {
  const limit = Number.isInteger(topK) ? Math.max(1, Math.min(topK, 10)) : 5;
  let embedding;
  try {
    embedding = await embed({
      contents: question,
      config: { outputDimensionality: EMBEDDING_DIMENSIONS, abortSignal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) },
    });
  } catch {
    return { status: 'embedding_unavailable' };
  }
  if (!embedding?.success || !isDocumentEmbedding(embedding.values)) return { status: 'embedding_unavailable' };
  const result = await search(supabase, scope, embedding.values, limit, signal);
  if (result.status !== 'evidence') return { status: result.status };
  try {
    if (scope.mode === 'selected' && result.items.some((item) => !scope.documentIds.includes(item.document_id))) {
      return { status: 'retrieval_unavailable' };
    }
    const context = packEvidence(result.items, limit);
    return context.length ? { status: 'evidence', context } : { status: 'no_relevant_evidence' };
  } catch {
    return { status: 'retrieval_unavailable' };
  }
}
