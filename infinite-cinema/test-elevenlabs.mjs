#!/usr/bin/env node
/**
 * Test ElevenLabs Scribe API
 * Usage: node test-elevenlabs.mjs <path-to-video-file>
 */

import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1/speech-to-text';
const API_KEY = process.env.ELEVENLABS_API_KEY;

async function testTranscription(filePath) {
  console.log('🔍 Testing ElevenLabs Scribe API...\n');
  console.log('File:', filePath);
  console.log('File exists:', fs.existsSync(filePath));
  console.log('File size:', fs.statSync(filePath).size, 'bytes');
  console.log('API Key:', API_KEY ? `${API_KEY.substring(0, 10)}...` : 'MISSING');
  console.log('');

  const formData = new FormData();

  // Add file
  formData.append('file', fs.createReadStream(filePath), {
    filename: path.basename(filePath),
    contentType: 'video/mp4',
  });

  // Add parameters
  formData.append('model_id', 'scribe_v2');
  formData.append('tag_audio_events', 'true');
  formData.append('diarize', 'true');
  formData.append('language_code', 'en');

  console.log('📤 Request details:');
  console.log('URL:', ELEVENLABS_API_URL);
  console.log('Headers:', {
    'xi-api-key': API_KEY ? `${API_KEY.substring(0, 10)}...` : 'MISSING',
    ...formData.getHeaders(),
  });
  console.log('');

  try {
    console.log('⏳ Sending request...\n');

    const response = await fetch(ELEVENLABS_API_URL, {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        ...formData.getHeaders(),
      },
      body: formData,
    });

    console.log('📥 Response:');
    console.log('Status:', response.status, response.statusText);
    console.log('Headers:', Object.fromEntries(response.headers.entries()));
    console.log('');

    const responseText = await response.text();

    if (!response.ok) {
      console.error('❌ Error response:');
      console.error(responseText);
      return;
    }

    console.log('✅ Success!');
    const data = JSON.parse(responseText);
    console.log('Text length:', data.text?.length || 0);
    console.log('Words:', data.words?.length || 0);
    console.log('Speakers:', data.speakers?.length || 0);
    console.log('Audio events:', data.audio_events?.length || 0);
    console.log('');
    console.log('First 200 chars:', data.text?.substring(0, 200));
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  }
}

const filePath = process.argv[2];

if (!filePath) {
  console.error('Usage: node test-elevenlabs.mjs <path-to-video-file>');
  process.exit(1);
}

testTranscription(filePath);
