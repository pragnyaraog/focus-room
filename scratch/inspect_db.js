const { createClient } = require("@supabase/supabase-js");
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

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function run() {
  console.log("Connecting to Supabase...");
  const { data, error } = await supabase.rpc("inspect_table_cols", { table_name: "document_chunks" });
  if (error) {
    console.error("RPC inspect_table_cols failed, trying direct query if SQL is allowed or fetching a row:");
    // Let's fetch one row from document_chunks to inspect it
    const { data: rows, error: fetchErr } = await supabase
      .from("document_chunks")
      .select("*")
      .limit(1);
    if (fetchErr) {
      console.error("Fetch failed:", fetchErr);
    } else {
      console.log("Fetched row:", rows);
    }
  } else {
    console.log("Table info:", data);
  }
}

run();
