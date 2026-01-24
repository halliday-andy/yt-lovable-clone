import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1/speech-to-text';
const API_KEY = process.env.ELEVENLABS_API_KEY || '';

export interface ScribeWord {
  text: string;  // ElevenLabs uses 'text', not 'word'
  start: number;
  end: number;
  confidence?: number;  // Optional in actual response
  speaker_id?: string;  // ElevenLabs uses 'speaker_id'
  speaker?: string;  // Legacy field for compatibility
  type?: string;  // ElevenLabs includes 'type': 'word'
  logprob?: number;  // ElevenLabs includes log probability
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
    console.log('[ElevenLabs] Transcribing:', path.basename(filePath), 'with', knownEntities.length, 'known entities');

    const response = await axios.post(ELEVENLABS_API_URL, formData, {
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders(),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 600000, // 10 minutes for large video files
    });

    console.log('[ElevenLabs] Response status:', response.status);
    console.log('[ElevenLabs] Success! Words:', response.data.words?.length || 0, 'Speakers:', response.data.speakers?.length || 0);
    return response.data;
  } catch (error: any) {
    console.error('[ElevenLabs] Exception:', error.message);
    if (error.response) {
      const errorText = JSON.stringify(error.response.data);
      console.error('[ElevenLabs] Error response:', errorText);
      throw new Error(`ElevenLabs API error (${error.response.status}): ${errorText}`);
    }
    if (error instanceof Error) {
      throw new Error(`Failed to transcribe video: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Transcribe audio file (MP3) using ElevenLabs Scribe v2
 * Optimized for reduced file size while maintaining transcription quality
 * @param filePath Path to audio file (MP3)
 * @param knownEntities List of names from Cast List for better recognition
 * @param apiKey ElevenLabs API key (defaults to env variable)
 * @returns Transcription with speaker diarization
 */
export async function transcribeAudioFile(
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
    contentType: 'audio/mpeg',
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
    console.log('[ElevenLabs] Transcribing audio file:', path.basename(filePath), 'with', knownEntities.length, 'known entities');

    const response = await axios.post(ELEVENLABS_API_URL, formData, {
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders(),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 600000, // 10 minutes timeout
    });

    console.log('[ElevenLabs] Response status:', response.status);
    console.log('[ElevenLabs] Success! Words:', response.data.words?.length || 0, 'Speakers:', response.data.speakers?.length || 0);
    return response.data;
  } catch (error: any) {
    console.error('[ElevenLabs] Exception:', error.message);
    if (error.response) {
      const errorText = JSON.stringify(error.response.data);
      console.error('[ElevenLabs] Error response:', errorText);
      throw new Error(`ElevenLabs API error (${error.response.status}): ${errorText}`);
    }
    if (error instanceof Error) {
      throw new Error(`Failed to transcribe audio: ${error.message}`);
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
    console.log('[ElevenLabs] Transcribing buffer:', filename, 'with', knownEntities.length, 'known entities');

    const response = await axios.post(ELEVENLABS_API_URL, formData, {
      headers: {
        'xi-api-key': apiKey,
        ...formData.getHeaders(),
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 600000, // 10 minutes for large video files
    });

    console.log('[ElevenLabs] Response status:', response.status);
    console.log('[ElevenLabs] Success! Words:', response.data.words?.length || 0, 'Speakers:', response.data.speakers?.length || 0);
    return response.data;
  } catch (error: any) {
    console.error('[ElevenLabs] Exception:', error.message);
    if (error.response) {
      const errorText = JSON.stringify(error.response.data);
      console.error('[ElevenLabs] Error response:', errorText);
      throw new Error(`ElevenLabs API error (${error.response.status}): ${errorText}`);
    }
    if (error instanceof Error) {
      throw new Error(`Failed to transcribe video: ${error.message}`);
    }
    throw error;
  }
}
