#!/usr/bin/env node

/**
 * Setup Supabase Storage Buckets
 *
 * Creates required storage buckets for Infinite Cinema:
 * - videos: Stores video files (proxies, thumbnails)
 *
 * Run: node scripts/setup-storage.js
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

async function setupSupabaseStorage() {
  log('\n🎬 Infinite Cinema - Supabase Storage Setup\n', colors.cyan);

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

  // Create videos bucket
  log('\n📦 Creating storage buckets...', colors.blue);

  try {
    // Check if bucket exists
    const { data: existingBuckets } = await supabase.storage.listBuckets();
    const videoBucketExists = existingBuckets?.some(b => b.name === 'videos');

    if (videoBucketExists) {
      log('  ℹ️  Bucket "videos" already exists', colors.yellow);
    } else {
      // Create bucket
      const { data, error } = await supabase.storage.createBucket('videos', {
        public: false, // Private bucket - requires authentication
      });

      if (error) {
        throw new Error(`Failed to create videos bucket: ${error.message}`);
      }

      log('  ✓ Created bucket "videos"', colors.green);
    }

    // Set up bucket policies (RLS)
    log('\n🔒 Configuring storage policies...', colors.blue);

    // Note: Storage policies are typically set via Supabase Dashboard or SQL
    // For now, we'll just create the bucket. Policies can be added later.

    log('  ℹ️  Storage policies should be configured via Supabase Dashboard:', colors.yellow);
    log('     1. Go to Storage > Policies', colors.yellow);
    log('     2. Add policy: Allow authenticated users to upload to their own folder', colors.yellow);
    log('     3. Add policy: Allow authenticated users to read their own files', colors.yellow);

    log('\n✅ Supabase Storage setup complete!', colors.green);
    log('\n📝 Next steps:', colors.cyan);
    log('  1. Configure storage policies in Supabase Dashboard (see above)', colors.reset);
    log('  2. Try uploading a video again', colors.reset);

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, colors.red);
    process.exit(1);
  }
}

setupSupabaseStorage();
