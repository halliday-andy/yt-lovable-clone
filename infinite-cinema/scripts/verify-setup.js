/**
 * Setup Verification Script
 * Tests all API connections and S3 bucket
 */

const { S3Client, HeadBucketCommand, CreateBucketCommand } = require('@aws-sdk/client-s3');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai').default;

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

async function checkS3Bucket() {
  log('\n🪣 Checking AWS S3...', colors.blue);

  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    log('❌ AWS credentials not found in .env.local', colors.red);
    return false;
  }

  const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  const bucketName = process.env.AWS_S3_BUCKET || 'infinite-cinema-masters';

  try {
    // Check if bucket exists
    await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }));
    log(`✅ S3 bucket "${bucketName}" exists and is accessible`, colors.green);
    return true;
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      log(`⚠️  Bucket "${bucketName}" does not exist. Creating it...`, colors.yellow);

      try {
        await s3Client.send(new CreateBucketCommand({
          Bucket: bucketName,
        }));
        log(`✅ Created S3 bucket "${bucketName}"`, colors.green);
        return true;
      } catch (createError) {
        log(`❌ Failed to create bucket: ${createError.message}`, colors.red);
        return false;
      }
    } else {
      log(`❌ S3 Error: ${error.message}`, colors.red);
      return false;
    }
  }
}

async function checkGemini() {
  log('\n🤖 Checking Google Gemini...', colors.blue);

  if (!process.env.GOOGLE_AI_API_KEY) {
    log('❌ GOOGLE_AI_API_KEY not found in .env.local', colors.red);
    return false;
  }

  try {
    const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

    // Try to list models to verify API key works
    const result = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GOOGLE_AI_API_KEY}`
    );

    if (result.ok) {
      log('✅ Google Gemini API key is valid', colors.green);
      log('   (Using gemini-1.5-pro or latest available model)', colors.yellow);
      return true;
    } else {
      const error = await result.json();
      log(`❌ Gemini Error: ${error.error?.message || 'Invalid API key'}`, colors.red);
      return false;
    }
  } catch (error) {
    log(`❌ Gemini Error: ${error.message}`, colors.red);
    return false;
  }
}

async function checkOpenAI() {
  log('\n🔮 Checking OpenAI...', colors.blue);

  if (!process.env.OPENAI_API_KEY) {
    log('❌ OPENAI_API_KEY not found in .env.local', colors.red);
    return false;
  }

  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: 'test',
      dimensions: 1536,
    });

    if (response.data[0].embedding.length === 1536) {
      log('✅ OpenAI Embeddings API is working', colors.green);
      return true;
    } else {
      log('❌ Unexpected embedding dimension', colors.red);
      return false;
    }
  } catch (error) {
    log(`❌ OpenAI Error: ${error.message}`, colors.red);
    return false;
  }
}

async function checkElevenLabs() {
  log('\n🎙️  Checking ElevenLabs...', colors.blue);

  if (!process.env.ELEVENLABS_API_KEY) {
    log('❌ ELEVENLABS_API_KEY not found in .env.local', colors.red);
    return false;
  }

  try {
    // Just check if API key format is valid (starts with sk_)
    if (process.env.ELEVENLABS_API_KEY.startsWith('sk_')) {
      log('✅ ElevenLabs API key format is valid', colors.green);
      log('   (Full test requires audio file upload)', colors.yellow);
      return true;
    } else {
      log('❌ Invalid ElevenLabs API key format', colors.red);
      return false;
    }
  } catch (error) {
    log(`❌ ElevenLabs Error: ${error.message}`, colors.red);
    return false;
  }
}

async function checkSupabase() {
  log('\n🗄️  Checking Supabase...', colors.blue);

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    log('❌ Supabase credentials not found in .env.local', colors.red);
    return false;
  }

  log(`✅ Supabase URL: ${process.env.NEXT_PUBLIC_SUPABASE_URL}`, colors.green);
  log('✅ Supabase keys are configured', colors.green);
  return true;
}

async function main() {
  log('\n╔════════════════════════════════════════╗', colors.blue);
  log('║  Infinite Cinema - Setup Verification  ║', colors.blue);
  log('╚════════════════════════════════════════╝', colors.blue);

  const results = {
    supabase: await checkSupabase(),
    s3: await checkS3Bucket(),
    gemini: await checkGemini(),
    openai: await checkOpenAI(),
    elevenlabs: await checkElevenLabs(),
  };

  log('\n═══════════════════════════════════════', colors.blue);
  log('SUMMARY:', colors.blue);
  log('═══════════════════════════════════════', colors.blue);

  const allPassed = Object.values(results).every(r => r);

  if (allPassed) {
    log('\n🎉 All services are configured correctly!', colors.green);
    log('You can now run: npm run dev', colors.green);
  } else {
    log('\n⚠️  Some services need attention:', colors.yellow);
    Object.entries(results).forEach(([service, passed]) => {
      if (!passed) {
        log(`   - ${service}`, colors.red);
      }
    });
    log('\nPlease check the errors above and update .env.local', colors.yellow);
  }

  log('\n');
}

main().catch(console.error);
