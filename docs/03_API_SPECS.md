# External API Specifications - Infinite Cinema

> **IMPORTANT**: These are the exact API configurations for external services.
> Do not hallucinate endpoints or parameters.

---

## 1. ElevenLabs Scribe v2

### Endpoint
```
POST https://api.elevenlabs.io/v1/speech-to-text
```

### Headers
```
xi-api-key: <ELEVENLABS_API_KEY>
Content-Type: multipart/form-data
```

### Python Implementation

```python
import requests
from pathlib import Path

ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1/speech-to-text"

def transcribe_video(
    file_path: str,
    known_entities: list[str],
    api_key: str
) -> dict:
    """
    Transcribe video using ElevenLabs Scribe v2.

    Args:
        file_path: Path to video/audio file
        known_entities: List of names from Cast List for better recognition
        api_key: ElevenLabs API key

    Returns:
        Transcript with speaker diarization
    """
    headers = {
        "xi-api-key": api_key
    }

    data = {
        "model_id": "scribe_v2",
        "tag_audio_events": True,
        "diarize": True,
        "language_code": "en",
        # CRITICAL: Inject Cast List names for better speaker recognition
        "keyterms": known_entities
    }

    with open(file_path, 'rb') as f:
        files = {'file': (Path(file_path).name, f, 'video/mp4')}
        response = requests.post(
            ELEVENLABS_API_URL,
            headers=headers,
            data=data,
            files=files
        )

    response.raise_for_status()
    return response.json()
```

### TypeScript Implementation

```typescript
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1/speech-to-text';

interface ScribeResponse {
  text: string;
  words: Array<{
    word: string;
    start: number;
    end: number;
    confidence: number;
    speaker?: string;
  }>;
  speakers?: Array<{
    id: string;
    name?: string;
  }>;
  audio_events?: Array<{
    type: string;
    start: number;
    end: number;
  }>;
}

export async function transcribeVideo(
  filePath: string,
  knownEntities: string[],
  apiKey: string
): Promise<ScribeResponse> {
  const formData = new FormData();

  formData.append('file', fs.createReadStream(filePath), {
    filename: path.basename(filePath),
    contentType: 'video/mp4',
  });
  formData.append('model_id', 'scribe_v2');
  formData.append('tag_audio_events', 'true');
  formData.append('diarize', 'true');
  formData.append('language_code', 'en');

  // CRITICAL: Inject Cast List for better recognition
  if (knownEntities.length > 0) {
    formData.append('keyterms', knownEntities.join(','));
  }

  const response = await fetch(ELEVENLABS_API_URL, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      ...formData.getHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs API error: ${response.status}`);
  }

  return response.json();
}
```

### Response Schema

```typescript
interface ElevenLabsScribeResponse {
  text: string;  // Full transcript
  words: Array<{
    word: string;
    start: number;      // Start time in seconds
    end: number;        // End time in seconds
    confidence: number; // 0.0 - 1.0
    speaker?: string;   // Speaker ID if diarization enabled
  }>;
  speakers?: Array<{
    id: string;
    name?: string;
  }>;
  audio_events?: Array<{
    type: 'music' | 'applause' | 'laughter' | 'silence' | string;
    start: number;
    end: number;
  }>;
}
```

### Rate Limits
- Requests per minute: 10 (free tier), 100 (paid)
- Max file size: 1GB
- Max duration: 4 hours

---

## 2. Google Gemini 3 Pro Preview

### Model Configuration

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY!);

// Model name for Gemini 3 Pro Preview
const MODEL_NAME = 'models/gemini-3-pro-preview';

// Standard configuration
const generationConfig = {
  temperature: 0.7,
  topP: 0.95,
  topK: 64,
  maxOutputTokens: 8192,
  responseMimeType: 'application/json',
};

// Thinking configuration for complex analysis
const thinkingConfig = {
  includeThoughts: true,
  // Budget controls thinking depth: 'low', 'medium', 'high'
  budget: 'high',
};
```

### Text Analysis

```typescript
export async function analyzeWithGemini(
  prompt: string,
  useDeepThinking: boolean = false
): Promise<object> {
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      ...generationConfig,
      ...(useDeepThinking ? { thinkingConfig } : {}),
    },
  });

  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text();

  // Parse JSON response
  return JSON.parse(text);
}
```

### Video Analysis (Multimodal)

```typescript
import { GoogleAIFileManager } from '@google/generative-ai/server';

export async function analyzeVideoWithGemini(
  videoPath: string,
  prompt: string,
  apiKey: string
): Promise<object> {
  // Upload video to Gemini File API
  const fileManager = new GoogleAIFileManager(apiKey);

  const uploadResult = await fileManager.uploadFile(videoPath, {
    mimeType: 'video/mp4',
    displayName: path.basename(videoPath),
  });

  // Wait for processing
  let file = await fileManager.getFile(uploadResult.file.name);
  while (file.state === 'PROCESSING') {
    await new Promise(resolve => setTimeout(resolve, 5000));
    file = await fileManager.getFile(uploadResult.file.name);
  }

  if (file.state === 'FAILED') {
    throw new Error('Video processing failed');
  }

  // Analyze with vision model
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig,
  });

  const result = await model.generateContent([
    {
      fileData: {
        mimeType: file.mimeType,
        fileUri: file.uri,
      },
    },
    { text: prompt },
  ]);

  return JSON.parse(result.response.text());
}
```

### Rate Limits
- Requests per minute: 60
- Tokens per minute: 1,000,000
- Max input tokens: 1,000,000
- Max output tokens: 8,192
- Video upload max size: 2GB

---

## 3. OpenAI Embeddings

### Endpoint
```
POST https://api.openai.com/v1/embeddings
```

### Configuration

```typescript
const EMBEDDING_CONFIG = {
  model: 'text-embedding-3-small',
  dimensions: 1536,  // Match our vector columns
};
```

### Implementation

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_CONFIG.model,
    input: text,
    dimensions: EMBEDDING_CONFIG.dimensions,
  });

  return response.data[0].embedding;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_CONFIG.model,
    input: texts,
    dimensions: EMBEDDING_CONFIG.dimensions,
  });

  return response.data.map(d => d.embedding);
}
```

### Embedding Text Format for Atoms

```typescript
export function atomToEmbeddingText(atom: {
  subject: string;
  action: string;
  object: string;
  thoughtSignature: string;
  emotion: string;
  transcriptExcerpt: string;
}): string {
  return [
    `${atom.subject} ${atom.action} ${atom.object}.`,
    atom.thoughtSignature,
    `Emotion: ${atom.emotion}.`,
    `"${atom.transcriptExcerpt}"`,
  ].join(' ');
}
```

### Rate Limits
- Requests per minute: 3,000
- Tokens per minute: 1,000,000
- Max input tokens per request: 8,191

---

## 4. AWS S3 (Cold Storage for Masters)

### Configuration

```typescript
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const MASTER_BUCKET = 'infinite-cinema-masters';
const STORAGE_CLASS = 'GLACIER_INSTANT_RETRIEVAL';
```

### Upload Master Video

```typescript
import { Upload } from '@aws-sdk/lib-storage';
import fs from 'fs';

export async function uploadMasterVideo(
  userId: string,
  videoId: string,
  filePath: string
): Promise<string> {
  const key = `${userId}/${videoId}/master.mp4`;

  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: MASTER_BUCKET,
      Key: key,
      Body: fs.createReadStream(filePath),
      ContentType: 'video/mp4',
      StorageClass: STORAGE_CLASS,
    },
  });

  await upload.done();
  return key;
}
```

### Get Signed URL for Download

```typescript
export async function getMasterDownloadUrl(
  s3Key: string,
  expiresInSeconds: number = 3600
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: MASTER_BUCKET,
    Key: s3Key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}
```

### S3 Lifecycle Rules (Set in AWS Console)

```json
{
  "Rules": [
    {
      "ID": "MoveToGlacierInstant",
      "Status": "Enabled",
      "Filter": {
        "Prefix": ""
      },
      "Transitions": [
        {
          "Days": 1,
          "StorageClass": "GLACIER_INSTANT_RETRIEVAL"
        }
      ]
    }
  ]
}
```

---

## 5. Supabase Storage (Hot Storage for Proxies)

### Configuration

```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // Use service role for server operations
);

const PROXY_BUCKET = 'video-proxies';
const THUMBNAIL_BUCKET = 'thumbnails';
```

### Upload Proxy Video

```typescript
export async function uploadProxyVideo(
  userId: string,
  videoId: string,
  fileBuffer: Buffer
): Promise<string> {
  const path = `${userId}/${videoId}/proxy.mp4`;

  const { data, error } = await supabase.storage
    .from(PROXY_BUCKET)
    .upload(path, fileBuffer, {
      contentType: 'video/mp4',
      upsert: true,
    });

  if (error) throw error;
  return data.path;
}
```

### Get Public URL

```typescript
export function getProxyPublicUrl(path: string): string {
  const { data } = supabase.storage
    .from(PROXY_BUCKET)
    .getPublicUrl(path);

  return data.publicUrl;
}
```

### Upload Thumbnail

```typescript
export async function uploadThumbnail(
  userId: string,
  videoId: string,
  imageBuffer: Buffer
): Promise<string> {
  const path = `${userId}/${videoId}/thumbnail.jpg`;

  const { data, error } = await supabase.storage
    .from(THUMBNAIL_BUCKET)
    .upload(path, imageBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (error) throw error;
  return data.path;
}
```

---

## 6. FFmpeg (Video Processing)

### Proxy Generation Command

```bash
# EXACT command for generating 480p proxy
ffmpeg -i input.mp4 \
  -vf scale=-2:480 \
  -c:v libx264 \
  -crf 23 \
  -preset fast \
  -c:a aac \
  -b:a 128k \
  proxy.mp4
```

### TypeScript Implementation

```typescript
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';

export function generateProxy(
  inputPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions([
        '-vf', 'scale=-2:480',
        '-c:v', 'libx264',
        '-crf', '23',
        '-preset', 'fast',
        '-c:a', 'aac',
        '-b:a', '128k',
      ])
      .output(outputPath)
      .on('end', () => resolve())
      .on('error', (err) => reject(err))
      .run();
  });
}
```

### Thumbnail Generation

```typescript
export function generateThumbnail(
  inputPath: string,
  outputPath: string,
  timeInSeconds: number = 5
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .screenshots({
        timestamps: [timeInSeconds],
        filename: path.basename(outputPath),
        folder: path.dirname(outputPath),
        size: '640x360',
      })
      .on('end', () => resolve())
      .on('error', (err) => reject(err));
  });
}
```

### Clip Extraction (Conform)

```typescript
export function extractClip(
  inputPath: string,
  outputPath: string,
  startTime: number,
  endTime: number
): Promise<void> {
  const duration = endTime - startTime;

  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .setStartTime(startTime)
      .setDuration(duration)
      .outputOptions([
        '-c:v', 'copy',  // No re-encoding for speed
        '-c:a', 'copy',
      ])
      .output(outputPath)
      .on('end', () => resolve())
      .on('error', (err) => reject(err))
      .run();
  });
}
```

### Get Video Metadata

```typescript
interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  codec: string;
  bitrate: number;
}

export function getVideoMetadata(inputPath: string): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) return reject(err);

      const videoStream = metadata.streams.find(s => s.codec_type === 'video');

      resolve({
        duration: metadata.format.duration || 0,
        width: videoStream?.width || 0,
        height: videoStream?.height || 0,
        codec: videoStream?.codec_name || 'unknown',
        bitrate: metadata.format.bit_rate || 0,
      });
    });
  });
}
```
