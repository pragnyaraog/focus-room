import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { geminiClient } from "./lib/gemini/client.js";

async function test() {
  console.log("Testing centralized geminiClient.generate()...");
  const response = await geminiClient.generate({
    contents: "Say hello in one sentence.",
  });
  console.log("Centralized response success:", response.success);
  if (response.success) {
    console.log("Result:", response.text);
    console.log("Used Model:", response.model);
    console.log("Duration:", response.duration, "ms");
  } else {
    console.log("Failed:", response);
  }
}

test();