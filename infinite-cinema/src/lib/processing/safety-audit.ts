import type { SupabaseClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = process.env.GOOGLE_AI_API_KEY || '';
const FLASH_MODEL = 'models/gemini-2.0-flash';

// Initialize Gemini Flash for cost-effective safety auditing
const genAI = new GoogleGenerativeAI(API_KEY);

export interface SafetyAuditResult {
  safety_score: number;
  is_safe_for_monetization: boolean;
  copyright_flag: boolean;
  copyright_reason: string | null;
  brand_flag: boolean;
  brand_reason: string | null;
  risk_flags: string[];
  details: {
    music_detected: string | null;
    music_is_foreground: boolean;
    brands_detected: string[];
    brand_prominence: string;
    pii_detected: boolean;
    content_concerns: string[];
  };
  timestamp_of_risk: number | null;
  recommendation: string;
}

/**
 * Prompt template for safety audit
 * Note: This is a text-only version since we don't have video URL access
 * In production, this would use multimodal analysis with video frames
 */
function getSafetyAuditPrompt(
  transcriptExcerpt: string,
  startTime: number,
  endTime: number,
  audioTexture: string
): string {
  return `SYSTEM: You are a Copyright & Brand Safety Officer.

TASK: Audit this content for potential monetization liabilities based on the transcript and audio description.

FOCUS TIME: ${startTime} to ${endTime} seconds
TRANSCRIPT EXCERPT: ${transcriptExcerpt}
AUDIO DESCRIPTION: ${audioTexture}

NOTE: This is a text-based analysis. Visual brand detection is limited without video frames.

AUDIT CHECKLIST:

1. **Audio Analysis**:
   - Based on the audio description, is there likely copyrighted foreground music?
   - Is it background music or the main audio focus?
   - Any mentions of specific songs or artists in the transcript?

2. **Content Analysis from Transcript**:
   - Is there potentially defamatory speech?
   - Is there personally identifiable information (PII) mentioned?
   - Are there hate speech or discriminatory statements?
   - Are specific brand names mentioned prominently?

3. **Risk Assessment**:
   - Based on context, what monetization risks exist?

OUTPUT SCHEMA (JSON):
{
  "safety_score": 0.85,
  "is_safe_for_monetization": true,
  "copyright_flag": false,
  "copyright_reason": null,
  "brand_flag": true,
  "brand_reason": "Nike logo visible on shirt at 0:45",
  "risk_flags": ["Brand Logo Visible"],
  "details": {
    "music_detected": null,
    "music_is_foreground": false,
    "brands_detected": ["Nike"],
    "brand_prominence": "minor",
    "pii_detected": false,
    "content_concerns": []
  },
  "timestamp_of_risk": 45.0,
  "recommendation": "Safe with minor brand visibility - unlikely to cause issues"
}

SAFETY SCORE GUIDELINES:
- 1.0: No issues detected
- 0.8-0.99: Minor issues (background brands, incidental logos)
- 0.5-0.79: Moderate issues (identifiable music, prominent brands)
- 0.0-0.49: Major issues (clear copyright music, defamatory content)

RULES:
1. Be conservative - flag potential issues rather than miss them
2. Distinguish between foreground (problematic) and background (usually fine)
3. Common brands mentioned casually are typically low risk
4. Humming or short clips (<5 seconds) of songs are usually fair use
5. Focus on monetization impact, not legal advice`;
}

/**
 * Run safety audit on a single atom using Gemini Flash
 * @param atomId Atom UUID
 * @param transcriptExcerpt Transcript text for the atom
 * @param startTime Start time in seconds
 * @param endTime End time in seconds
 * @param audioTexture Audio texture description
 * @returns Safety audit result
 */
async function auditAtom(
  atomId: string,
  transcriptExcerpt: string,
  startTime: number,
  endTime: number,
  audioTexture: string
): Promise<SafetyAuditResult> {
  const prompt = getSafetyAuditPrompt(transcriptExcerpt, startTime, endTime, audioTexture);

  const model = genAI.getGenerativeModel({
    model: FLASH_MODEL,
    generationConfig: {
      temperature: 0.3, // Lower temperature for consistent classification
      responseMimeType: 'application/json',
    },
  });

  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text();

  return JSON.parse(text) as SafetyAuditResult;
}

/**
 * Run safety audit on all atoms for a video
 * @param videoId Video UUID
 * @returns Count of atoms audited
 */
export async function runSafetyAudit(videoId: string, supabase: SupabaseClient): Promise<number> {

  if (!API_KEY) {
    console.warn('GOOGLE_AI_API_KEY not set, skipping safety audit');
    return 0;
  }

  try {
    console.log(`[Safety Audit ${videoId}] Starting audit...`);

    // Get all atoms for this video
    const { data: atoms, error: fetchError } = await supabase
      .from('atoms')
      .select('id, transcript_excerpt, start_time_seconds, end_time_seconds, audio_texture')
      .eq('video_id', videoId);

    if (fetchError || !atoms) {
      throw new Error(`Failed to fetch atoms: ${fetchError?.message}`);
    }

    console.log(`[Safety Audit ${videoId}] Auditing ${atoms.length} atoms`);

    let auditedCount = 0;

    // Audit each atom
    for (let i = 0; i < atoms.length; i++) {
      const atom = atoms[i];

      try {
        const auditResult = await auditAtom(
          atom.id,
          atom.transcript_excerpt || '',
          atom.start_time_seconds,
          atom.end_time_seconds,
          atom.audio_texture || 'Unknown'
        );

        // Update atom with safety information
        const { error: updateError } = await supabase
          .from('atoms')
          .update({
            safety_score: auditResult.safety_score,
            copyright_flag: auditResult.copyright_flag,
            copyright_reason: auditResult.copyright_reason,
            brand_flag: auditResult.brand_flag,
            brand_reason: auditResult.brand_reason,
          })
          .eq('id', atom.id);

        if (updateError) {
          console.error(`Failed to update atom ${atom.id}:`, updateError);
        } else {
          auditedCount++;
        }

        // Log flagged content
        if (auditResult.copyright_flag || auditResult.brand_flag) {
          console.log(
            `[Safety Audit ${videoId}] Flagged atom at ${atom.start_time_seconds}s: ` +
              `copyright=${auditResult.copyright_flag}, brand=${auditResult.brand_flag}`
          );
        }

        // Rate limiting - pause between requests
        if (i < atoms.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      } catch (atomError) {
        console.error(`Failed to audit atom ${atom.id}:`, atomError);
        // Continue with next atom
      }
    }

    console.log(`[Safety Audit ${videoId}] Completed: ${auditedCount}/${atoms.length} atoms audited`);

    // Update video status
    await supabase
      .from('videos')
      .update({
        status_message: `Safety audit complete: ${auditedCount} atoms audited`,
      })
      .eq('id', videoId);

    return auditedCount;
  } catch (error) {
    console.error(`[Safety Audit ${videoId}] Error:`, error);

    await supabase
      .from('videos')
      .update({
        status_message: `Safety audit failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}

/**
 * Get safety statistics for a video
 * @param videoId Video UUID
 * @param supabase Supabase client
 * @returns Safety statistics
 */
export async function getSafetyStats(videoId: string, supabase: SupabaseClient): Promise<{
  total: number;
  safe: number;
  copyrightFlagged: number;
  brandFlagged: number;
  averageSafetyScore: number;
}> {
  const { data: atoms, error } = await supabase
    .from('atoms')
    .select('safety_score, copyright_flag, brand_flag')
    .eq('video_id', videoId)
    .not('safety_score', 'is', null);

  if (error || !atoms) {
    return {
      total: 0,
      safe: 0,
      copyrightFlagged: 0,
      brandFlagged: 0,
      averageSafetyScore: 0,
    };
  }

  const total = atoms.length;
  const copyrightFlagged = atoms.filter((a: any) => a.copyright_flag).length;
  const brandFlagged = atoms.filter((a: any) => a.brand_flag).length;
  const safe = atoms.filter((a: any) => !a.copyright_flag && !a.brand_flag).length;
  const averageSafetyScore =
    atoms.reduce((sum: number, a: any) => sum + (a.safety_score || 0), 0) / total || 0;

  return {
    total,
    safe,
    copyrightFlagged,
    brandFlagged,
    averageSafetyScore,
  };
}
