import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function createWaitlistTable() {
  console.log('🚀 Creating waitlist table...\n');

  const sql = readFileSync(
    join(__dirname, 'supabase/migrations/20250120_waitlist.sql'),
    'utf8'
  );

  // Split by semicolons and filter out empty statements
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

  for (const statement of statements) {
    try {
      const { data, error } = await supabase.rpc('exec_sql', {
        sql_query: statement + ';'
      });

      if (error) {
        // Try direct execution if RPC fails
        console.log('   ⚠️  Could not execute via RPC, using SQL editor approach...');
        console.log('   Statement:', statement.substring(0, 100) + '...');
      } else {
        console.log('   ✅ Executed statement');
      }
    } catch (err) {
      console.log('   ⚠️  Error:', err.message);
    }
  }

  console.log('\n📋 To complete setup:');
  console.log('   1. Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new');
  console.log('   2. Paste the contents of supabase/migrations/20250120_waitlist.sql');
  console.log('   3. Run the SQL');
  console.log('\nOr check if the table already exists in the database.');
}

createWaitlistTable().catch(console.error);
