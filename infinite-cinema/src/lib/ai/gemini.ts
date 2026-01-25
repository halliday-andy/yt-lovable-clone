import { GoogleGenerativeAI } from '@google/generative-ai';
import { GoogleAIFileManager } from '@google/generative-ai/server';
import path from 'path';

const API_KEY = process.env.GOOGLE_AI_API_KEY || '';
const MODEL_NAME = 'models/gemini-3-pro-preview';

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(API_KEY);

export interface ThinkingConfig {
  includeThoughts: boolean;
  budget: 'low' | 'medium' | 'high';
}

export const THINKING_LEVELS = {
  LOW: { budget: 'low' as const, includeThoughts: true },
  HIGH: { budget: 'high' as const, includeThoughts: true },
};

/**
 * Analyze text with Gemini 3 Pro Preview
 * @param prompt The prompt to send
 * @param thinkingLevel Optional thinking configuration
 * @returns Parsed JSON response
 */
export async function analyzeWithGemini<T = unknown>(
  prompt: string,
  thinkingLevel?: ThinkingConfig
): Promise<T> {
  if (!API_KEY) {
    throw new Error('GOOGLE_AI_API_KEY is not set');
  }

  const generationConfig: {
    temperature: number;
    topP: number;
    topK: number;
    maxOutputTokens: number;
    responseMimeType: string;
  } = {
    temperature: 0.7,
    topP: 0.95,
    topK: 64,
    maxOutputTokens: 8192,
    responseMimeType: 'application/json',
  };

  // Note: thinkingLevel parameter preserved for API compatibility
  // but not sent to Gemini API as thinkingConfig is not a supported field

  try {
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig,
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    // Parse JSON response
    return JSON.parse(text) as T;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Gemini API error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Analyze text with low thinking level (fast, straightforward tasks)
 * @param prompt The prompt to send
 * @returns Parsed JSON response
 */
export async function analyzeWithLowThinking<T = unknown>(prompt: string): Promise<T> {
  return analyzeWithGemini<T>(prompt, THINKING_LEVELS.LOW);
}

/**
 * Analyze text with high thinking level (complex analysis)
 * @param prompt The prompt to send
 * @returns Parsed JSON response
 */
export async function analyzeWithHighThinking<T = unknown>(prompt: string): Promise<T> {
  return analyzeWithGemini<T>(prompt, THINKING_LEVELS.HIGH);
}

/**
 * Analyze video with Gemini 3 Pro Preview (High Thinking)
 * Uploads video to Gemini File API and analyzes with vision capabilities
 * @param videoPath Local path to video file
 * @param prompt The analysis prompt
 * @returns Parsed JSON response
 */
export async function analyzeVideoWithHighThinking<T = unknown>(
  videoPath: string,
  prompt: string
): Promise<T> {
  if (!API_KEY) {
    throw new Error('GOOGLE_AI_API_KEY is not set');
  }

  try {
    // Upload video to Gemini File API
    const fileManager = new GoogleAIFileManager(API_KEY);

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
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        topK: 64,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      } as any,
      systemInstruction: {
        parts: [{ text: 'Use HIGH thinking budget for complex visual analysis.' }],
      } as any,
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

    const responseText = result.response.text();

    // Extract JSON from response (sometimes Gemini adds text before/after)
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('[Gemini] Response does not contain valid JSON:', responseText.substring(0, 500));
      throw new Error('Gemini response does not contain valid JSON');
    }

    try {
      return JSON.parse(jsonMatch[0]) as T;
    } catch (parseError) {
      console.error('[Gemini] Failed to parse JSON:', jsonMatch[0].substring(0, 500));
      throw parseError;
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Gemini video analysis error: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Analyze video with Gemini 3 Pro Preview (Low Thinking)
 * Uploads video to Gemini File API and analyzes with vision capabilities
 * @param videoPath Local path to video file
 * @param prompt The analysis prompt
 * @returns Parsed JSON response
 */
export async function analyzeVideoWithLowThinking<T = unknown>(
  videoPath: string,
  prompt: string
): Promise<T> {
  if (!API_KEY) {
    throw new Error('GOOGLE_AI_API_KEY is not set');
  }

  try {
    // Upload video to Gemini File API
    const fileManager = new GoogleAIFileManager(API_KEY);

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
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        topK: 64,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
      } as any,
      systemInstruction: {
        parts: [{ text: 'Use LOW thinking budget for fast segmentation tasks.' }],
      } as any,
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

    const responseText = result.response.text();

    // Extract JSON from response (sometimes Gemini adds text before/after)
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('[Gemini] Response does not contain valid JSON:', responseText.substring(0, 500));
      throw new Error('Gemini response does not contain valid JSON');
    }

    try {
      return JSON.parse(jsonMatch[0]) as T;
    } catch (parseError) {
      console.error('[Gemini] Failed to parse JSON:', jsonMatch[0].substring(0, 500));
      throw parseError;
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Gemini video analysis error: ${error.message}`);
    }
    throw error;
  }
}
