const { GoogleGenAI } = require("@google/genai");
const fs = require("fs");

if (fs.existsSync(".env.local")) {
  const content = fs.readFileSync(".env.local", "utf8");
  content.split("\n").forEach(line => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || "";
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.substring(1, value.length - 1);
      }
      process.env[key] = value;
    }
  });
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function run() {
  try {
    const response = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: "Hello world",
      config: { outputDimensionality: 768 }
    });
    console.log("gemini-embedding-2 with 768 dim success! length:", response.embeddings[0].values.length);
  } catch (err) {
    console.error("gemini-embedding-2 with 768 dim failed:", err.message);
  }

  try {
    const response = await ai.models.embedContent({
      model: "gemini-embedding-2-preview",
      contents: "Hello world",
      config: { outputDimensionality: 768 }
    });
    console.log("gemini-embedding-2-preview with 768 dim success! length:", response.embeddings[0].values.length);
  } catch (err) {
    console.error("gemini-embedding-2-preview with 768 dim failed:", err.message);
  }
}

run();
