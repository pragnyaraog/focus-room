const { PDFParse } = require("pdf-parse");

async function run() {
  console.log("Starting PDF Parse v2 test...");
  const parser = new PDFParse({ url: "https://bitcoin.org/bitcoin.pdf" });
  const info = await parser.getInfo();
  console.log("Info Total pages:", info.total);
  
  const textResult = await parser.getText({ first: 5 });
  console.log("Text length:", textResult.text.length);
  console.log("TextResult Total pages:", textResult.total);
  console.log("Text pages length:", textResult.pages.length);
  
  await parser.destroy();
}

run().catch(console.error);
