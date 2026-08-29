const { extractText, getDocumentProxy } = require("unpdf");
const fs = require("fs");

async function run() {
  console.log("Starting unpdf test...");
  console.log("Heap before:", (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2), "MB");

  const buffer = new Uint8Array(fs.readFileSync("node_modules/pdf-parse/test/data/02-valid.pdf"));
  
  // extractText takes standard buffer
  const { text } = await extractText(buffer);

  // Let's get document proxy to check page count
  const pdf = await getDocumentProxy(buffer);
  const numPages = pdf.numPages;

  console.log("PDF parsed successfully!");
  console.log("Pages:", numPages);
  console.log("Text length:", text ? text.length : "empty");
  console.log("Heap after:", (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2), "MB");
}

run().catch(console.error);
