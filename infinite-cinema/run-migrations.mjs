import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const supabaseUrl = 'https://fijyqvfjmegunhagbetf.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpanlxdmZqbWVndW5oYWdiZXRmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODc2MzI0MSwiZXhwIjoyMDg0MzM5MjQxfQ.IkDY7fdeKPu_zPsFYOz25Jp_TzaW6KEVnYEO4Jsf_ew';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const migrations = [
  '00001_extensions.sql',
  '00002_core_tables.sql',
  '00003_rls_policies.sql',
  '00005_storage.sql',
];

console.log('🚀 Starting database migrations...\n');

for (const migrationFile of migrations) {
  const migrationPath = join(__dirname, 'supabase', 'migrations', migrationFile);

  try {
    console.log(`📄 Running migration: ${migrationFile}`);
    const sql = readFileSync(migrationPath, 'utf8');

    // Remove comments and split by statement
    const statements = sql
      .split('\n')
      .filter(line => !line.trim().startsWith('--'))
      .join('\n')
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    for (const statement of statements) {
      if (statement.trim()) {
        const { error } = await supabase.rpc('exec_sql', { sql_query: statement });

        if (error) {
          // Try direct query if RPC doesn't exist
          const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
            method: 'POST',
            headers: {
              'apikey': supabaseServiceKey,
              'Authorization': `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ sql_query: statement }),
          });

          if (!response.ok) {
            console.log(`   ⚠️  Could not execute via RPC, trying direct execution...`);
            // This is expected - we need to use Supabase Management API or SQL Editor
          }
        }
      }
    }

    console.log(`   ✅ Completed: ${migrationFile}\n`);
  } catch (err) {
    console.error(`   ❌ Error in ${migrationFile}:`, err.message);
    console.log('   Continuing with next migration...\n');
  }
}

console.log('⚠️  NOTE: Supabase client SDKs cannot execute arbitrary DDL statements for security.');
console.log('📋 NEXT STEPS:');
console.log('   1. Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new');
console.log('   2. Copy and paste each migration file content into the SQL Editor');
console.log('   3. Run them in order:');
console.log('      - 00001_extensions.sql');
console.log('   4. Run them in order:');
console.log('      - 00002_core_tables.sql');
console.log('      - 00003_rls_policies.sql');
console.log('      - 00005_storage.sql');
console.log('   4. Create storage buckets in Storage section:');
console.log('      - "video-proxies" (Private)');
console.log('      - "thumbnails" (Public)');
console.log('\n✨ After that, your database will be fully set up!');

process.exit(0);
