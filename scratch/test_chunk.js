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

console.log("Testing chunkText with 23000 chars:");
const sampleText = "a".repeat(22999);
const chunks = chunkText(sampleText);
console.log("Chunk count:", chunks.length);
console.log("First chunk length:", chunks[0].length);
console.log("Last chunk length:", chunks[chunks.length - 1].length);

console.log("Testing chunkText with 500 chars:");
const smallText = "b".repeat(500);
const smallChunks = chunkText(smallText);
console.log("Small Chunk count:", smallChunks.length);
console.log("Small Chunk length:", smallChunks[0].length);
