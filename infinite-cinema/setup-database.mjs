import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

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

async function setupDatabase() {
  console.log('🚀 Setting up Infinite Cinema database...\n');

  const migrationsDir = join(__dirname, 'supabase/migrations');
  const migrationFiles = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort(); // Run in alphabetical order

  console.log(`📁 Found ${migrationFiles.length} migration files\n`);

  for (const file of migrationFiles) {
    console.log(`📄 Running: ${file}`);

    const sqlPath = join(migrationsDir, file);
    const sql = readFileSync(sqlPath, 'utf8');

    // Split by semicolons to execute statements individually
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    let successCount = 0;
    let errorCount = 0;

    for (const statement of statements) {
      try {
        // Use the service role key to execute DDL
        const { error } = await supabase.rpc('exec_sql', {
          sql_query: statement + ';'
        });

        if (error) {
          // Many operations require SQL editor, so this is expected
          errorCount++;
        } else {
          successCount++;
        }
      } catch (err) {
        errorCount++;
      }
    }

    if (errorCount > 0) {
      console.log(`   ⚠️  Some statements need to be run in SQL Editor`);
      console.log(`   ℹ️  Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new`);
      console.log(`   ℹ️  Copy the contents of: ${file}\n`);
    } else {
      console.log(`   ✅ Success!\n`);
    }
  }

  console.log('✨ Database setup process complete!\n');
  console.log('📋 NEXT STEPS:');
  console.log('   1. Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new');
  console.log('   2. For each migration file in supabase/migrations/:');
  console.log('      - Copy the entire SQL file contents');
  console.log('      - Paste into the SQL Editor');
  console.log('      - Click "Run" or press Cmd/Ctrl + Enter');
  console.log('   3. Create storage buckets in Storage section:');
  console.log('      - "video-proxies" (Private)');
  console.log('      - "thumbnails" (Public)');
  console.log('   4. Start the video processing worker: npm run worker');
  console.log('   5. Test video upload!');
}

setupDatabase().catch(console.error);
