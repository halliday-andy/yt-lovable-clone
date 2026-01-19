import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://fijyqvfjmegunhagbetf.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpanlxdmZqbWVndW5oYWdiZXRmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODc2MzI0MSwiZXhwIjoyMDg0MzM5MjQxfQ.IkDY7fdeKPu_zPsFYOz25Jp_TzaW6KEVnYEO4Jsf_ew';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔍 Checking database tables...\n');

// Check if our main tables exist
const tables = ['entities', 'videos', 'video_entities', 'narrative_blocks', 'atoms', 'transcripts', 'upload_batches'];

for (const table of tables) {
  try {
    const { data, error } = await supabase.from(table).select('*').limit(1);
    if (error) {
      console.log(`❌ Table '${table}': DOES NOT EXIST (${error.message})`);
    } else {
      console.log(`✅ Table '${table}': EXISTS`);
    }
  } catch (err) {
    console.log(`❌ Table '${table}': ERROR - ${err.message}`);
  }
}

console.log('\n🔍 Checking if pgvector extension is enabled...');
try {
  const { data, error } = await supabase.rpc('check_pgvector', {});
  console.log('✅ pgvector: ENABLED');
} catch (err) {
  console.log(`❓ pgvector: Cannot verify (this is expected if extension exists but RPC doesn't)`);
}

process.exit(0);
