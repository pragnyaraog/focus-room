const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Parse .env.local manually
const envPath = path.join(__dirname, '.env.local');
const envContent = fs.readFileSync(envPath, 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) {
      value = value.substring(1, value.length - 1);
    } else if (value.startsWith("'") && value.endsWith("'")) {
      value = value.substring(1, value.length - 1);
    }
    env[match[1]] = value;
  }
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;

console.log("url length:", supabaseUrl ? supabaseUrl.length : 0);
console.log("key length:", supabaseServiceKey ? supabaseServiceKey.length : 0);
console.log("key prefix:", supabaseServiceKey ? supabaseServiceKey.slice(0, 10) : "");

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing supabase URL or service role key in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testTables() {
  const { data, error } = await supabase.rpc('get_table_columns_mock_or_real', {}, { head: false });
  // If rpc doesn't exist, we can select from pg_catalog/information_schema via raw SQL or rpc
  // Wait, let's try direct select on information_schema.columns if allowed, or pg_tables
  const { data: cols, error: colsErr } = await supabase
    .from('profiles')
    .select('*')
    .limit(1);

  console.log("direct colsErr:", colsErr);
  
  // Let's run raw SQL via PostgreSQL pg_catalog if we have an RPC, or we can inspect migrations.
  // Wait, let's write a simple script to check if we can query pg_class or information_schema.
  // Since some supabase setups don't allow select on information_schema from postgrest, let's see.
  // Let's try select from pg_class or tables.
  const { data: checkData, error: checkErr } = await supabase
    .from('study_partner_requests')
    .select('*')
    .limit(1);
  console.log("study_partner_requests:", checkData, checkErr);
}

testTables();

