import { GoogleGenerativeAI } from '@google/generative-ai';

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
    thinkingConfig?: ThinkingConfig;
  } = {
    temperature: 0.7,
    topP: 0.95,
    topK: 64,
    maxOutputTokens: 8192,
    responseMimeType: 'application/json',
  };

  if (thinkingLevel) {
    generationConfig.thinkingConfig = thinkingLevel;
  }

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
