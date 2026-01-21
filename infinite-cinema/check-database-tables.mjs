import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkTables() {
  console.log('🔍 Checking database tables...\n');

  const requiredTables = [
    'entities',
    'videos',
    'video_entities',
    'narrative_blocks',
    'atoms',
    'transcripts',
    'upload_batches',
    'saved_clips',
    'audio_events',
    'waitlist'
  ];

  const results = {};

  for (const table of requiredTables) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .limit(1);

      if (error) {
        results[table] = '❌ Missing or no access';
      } else {
        results[table] = '✅ Ready';
      }
    } catch (err) {
      results[table] = '❌ Error';
    }
  }

  console.log('📊 Database Status:\n');
  for (const [table, status] of Object.entries(results)) {
    console.log(`   ${status} ${table}`);
  }

  const allReady = Object.values(results).every(s => s.includes('✅'));

  console.log('\n' + '='.repeat(50));
  if (allReady) {
    console.log('✅ All tables ready! You can start uploading videos.');
  } else {
    console.log('⚠️  Some tables missing. Run migrations in Supabase SQL Editor.');
    console.log('   File: ALL_MIGRATIONS_COMBINED.sql');
  }
  console.log('='.repeat(50) + '\n');
}

checkTables().catch(console.error);
