export const EMBEDDING_DIMENSIONS = 768;

export function isDocumentEmbedding(vector) {
  if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSIONS) return false;
  let nonzero = false;
  for (const value of vector) {
    if (!Number.isFinite(value) || !Number.isFinite(Math.fround(value))) return false;
    if (Math.fround(value) !== 0) nonzero = true;
  }
  return nonzero;
}
