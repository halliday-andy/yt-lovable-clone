import FormData from 'form-data';
import fs from 'fs';
import path from 'path';

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1/speech-to-text';
const API_KEY = process.env.ELEVENLABS_API_KEY || '';

export interface ScribeWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speaker?: string;
}

export interface ScribeSpeaker {
  id: string;
  name?: string;
}

export interface AudioEvent {
  type: 'music' | 'applause' | 'laughter' | 'silence' | string;
  start: number;
  end: number;
}

export interface ScribeResponse {
  text: string;
  words: ScribeWord[];
  speakers?: ScribeSpeaker[];
  audio_events?: AudioEvent[];
}

/**
 * Transcribe video using ElevenLabs Scribe v2
 * @param filePath Path to video file
 * @param knownEntities List of names from Cast List for better recognition
 * @param apiKey ElevenLabs API key (defaults to env variable)
 * @returns Transcription with speaker diarization
 */
export async function transcribeVideo(
  filePath: string,
  knownEntities: string[] = [],
  apiKey: string = API_KEY
): Promise<ScribeResponse> {
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not set');
  }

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

  // CRITICAL: Inject Cast List for better speaker recognition
  if (knownEntities.length > 0) {
    formData.append('keyterms', knownEntities.join(','));
  }

  try {
    const response = await fetch(ELEVENLABS_API_URL, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders(),
      },
      body: formData as unknown as BodyInit,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ElevenLabs API error (${response.status}): ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to transcribe video: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Transcribe video from buffer (for in-memory processing)
 * @param buffer Video file buffer
 * @param filename Original filename
 * @param knownEntities Cast List names
 * @param apiKey ElevenLabs API key
 * @returns Transcription response
 */
export async function transcribeVideoBuffer(
  buffer: Buffer,
  filename: string,
  knownEntities: string[] = [],
  apiKey: string = API_KEY
): Promise<ScribeResponse> {
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not set');
  }

  const formData = new FormData();

  formData.append('file', buffer, {
    filename,
    contentType: 'video/mp4',
  });

  formData.append('model_id', 'scribe_v2');
  formData.append('tag_audio_events', 'true');
  formData.append('diarize', 'true');
  formData.append('language_code', 'en');

  if (knownEntities.length > 0) {
    formData.append('keyterms', knownEntities.join(','));
  }

  try {
    const response = await fetch(ELEVENLABS_API_URL, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders(),
      },
      body: formData as unknown as BodyInit,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ElevenLabs API error (${response.status}): ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to transcribe video: ${error.message}`);
    }
    throw error;
  }
}
