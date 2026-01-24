const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function runMigration() {
  console.log('Reading SQL migration file...');
  const sql = fs.readFileSync('supabase/migrations/20250119_search_atoms_function.sql', 'utf8');

  console.log('Executing SQL migration...');
  console.log('Note: Supabase JS client cannot execute raw SQL directly.');
  console.log('');
  console.log('Please run this SQL manually in the Supabase SQL Editor:');
  console.log('1. Go to: https://supabase.com/dashboard/project/' + process.env.NEXT_PUBLIC_SUPABASE_URL.split('.')[0].replace('https://', ''));
  console.log('2. Click "SQL Editor" in the left sidebar');
  console.log('3. Click "New Query"');
  console.log('4. Paste and run the SQL below:');
  console.log('');
  console.log('='.repeat(80));
  console.log(sql);
  console.log('='.repeat(80));
  console.log('');
  console.log('After running the SQL, search should work!');
}

runMigration();
