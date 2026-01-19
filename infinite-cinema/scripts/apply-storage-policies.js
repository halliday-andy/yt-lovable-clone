#!/usr/bin/env node

/**
 * Apply Storage Policies to Supabase
 *
 * Runs the SQL to set up RLS policies for storage buckets
 *
 * Run: node scripts/apply-storage-policies.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

async function applyStoragePolicies() {
  log('\n🔒 Infinite Cinema - Apply Storage Policies\n', colors.cyan);

  // Validate environment variables
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    log('❌ Missing Supabase environment variables', colors.red);
    log('Required: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY', colors.yellow);
    process.exit(1);
  }

  // Create Supabase admin client
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  log('✓ Connected to Supabase', colors.green);

  // Read SQL file
  const sqlPath = path.join(__dirname, 'setup-storage-policies.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  log('\n📝 Applying storage policies...', colors.blue);

  try {
    // Execute SQL
    const { error } = await supabase.rpc('exec_sql', { sql_string: sql });

    if (error) {
      // If exec_sql RPC doesn't exist, we need to run it differently
      // Try using the REST API directly
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({ sql_string: sql }),
      });

      if (!response.ok) {
        throw new Error(`Failed to apply policies: ${response.statusText}`);
      }
    }

    log('✓ Storage policies applied successfully', colors.green);
    log('\n✅ Setup complete!', colors.green);
    log('\n📝 You can now upload videos to the application', colors.cyan);

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, colors.red);
    log('\n⚠️  Manual setup required:', colors.yellow);
    log('  1. Go to Supabase Dashboard > SQL Editor', colors.reset);
    log('  2. Copy and paste the contents of scripts/setup-storage-policies.sql', colors.reset);
    log('  3. Run the SQL', colors.reset);
    process.exit(1);
  }
}

applyStoragePolicies();
