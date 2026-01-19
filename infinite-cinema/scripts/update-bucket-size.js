#!/usr/bin/env node

/**
 * Update Supabase Storage Bucket Size Limit
 *
 * Increases the file size limit for the videos bucket
 *
 * Run: node scripts/update-bucket-size.js
 */

const { createClient } = require('@supabase/supabase-js');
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

async function updateBucketSize() {
  log('\n📦 Updating Supabase Storage Bucket Size Limit\n', colors.cyan);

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

  try {
    // Update bucket settings
    // Note: Supabase free tier has a 50MB default limit per file
    // We'll try to increase to 2GB (2147483648 bytes)
    const { data, error } = await supabase.storage.updateBucket('videos', {
      public: false,
      fileSizeLimit: 2147483648, // 2GB
      allowedMimeTypes: ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'],
    });

    if (error) {
      // If update fails, try without fileSizeLimit (uses project default)
      log('⚠️  Cannot set custom file size limit via API', colors.yellow);
      log('📝 You need to update this in Supabase Dashboard:', colors.cyan);
      log('  1. Go to Storage > videos bucket > Settings', colors.reset);
      log('  2. Click "Edit bucket"', colors.reset);
      log('  3. Set "File size limit" to 2147483648 (2GB) or higher', colors.reset);
      log('  4. Save changes', colors.reset);
      process.exit(1);
    }

    log('✓ Bucket size limit updated successfully', colors.green);
    log('  New limit: 2GB per file', colors.green);

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, colors.red);
    log('\n📝 Manual update required:', colors.yellow);
    log('  1. Go to Supabase Dashboard > Storage', colors.reset);
    log('  2. Click on "videos" bucket', colors.reset);
    log('  3. Click the settings/gear icon', colors.reset);
    log('  4. Increase "File size limit" to 2147483648 bytes (2GB)', colors.reset);
    process.exit(1);
  }
}

updateBucketSize();
