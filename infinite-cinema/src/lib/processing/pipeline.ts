import { createClient } from '@/lib/supabase/server';
import { generateProxyFromS3 } from './proxy-generator';
import { downloadAndTranscribe } from './transcription';
import { segmentVideo } from './segmentation';
import { atomizeVideo } from './atomization';
import { runSafetyAudit } from './safety-audit';
import { generateAllEmbeddings } from './embeddings';

export interface PipelineResult {
  success: boolean;
  videoId: string;
  steps: {
    proxy: boolean;
    transcription: boolean;
    segmentation: boolean;
    atomization: boolean;
    safety: boolean;
    embeddings: boolean;
  };
  error?: string;
  atomsCreated?: number;
  processingTimeSeconds?: number;
}

/**
 * Execute the complete video processing pipeline
 * @param videoId Video UUID
 * @param userId User UUID
 * @returns Pipeline result with status of each step
 */
export async function runProcessingPipeline(videoId: string, userId: string): Promise<PipelineResult> {
  const supabase = await createClient();
  const startTime = Date.now();

  const result: PipelineResult = {
    success: false,
    videoId,
    steps: {
      proxy: false,
      transcription: false,
      segmentation: false,
      atomization: false,
      safety: false,
      embeddings: false,
    },
  };

  try {
    console.log(`\n========================================`);
    console.log(`🚀 Starting processing pipeline for video ${videoId}`);
    console.log(`========================================\n`);

    // Get video record
    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .single();

    if (videoError || !video) {
      throw new Error(`Video not found: ${videoError?.message}`);
    }

    // STEP 1: Generate proxy (480p) from S3 master
    console.log(`📹 STEP 1/6: Generating 480p proxy from S3 master...`);
    try {
      // Download master from S3, generate proxy, upload to Supabase
      await generateProxyFromS3(videoId, userId, video.s3_master_key);
      result.steps.proxy = true;
      console.log(`✅ Proxy generation complete\n`);
    } catch (error) {
      console.error(`❌ Proxy generation failed:`, error);
      throw new Error(`Proxy generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // STEP 2: Transcribe with ElevenLabs Scribe
    console.log(`🎙️  STEP 2/6: Transcribing audio with speaker diarization...`);
    try {
      const transcriptionResult = await downloadAndTranscribe(videoId, userId, video.supabase_proxy_path, supabase);
      result.steps.transcription = true;
      console.log(`✅ Transcription complete: ${transcriptionResult.wordCount} words, ${transcriptionResult.speakers.length} speakers\n`);
    } catch (error) {
      console.error(`❌ Transcription failed:`, error);
      throw new Error(`Transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // Get transcript for next steps
    const { data: transcript } = await supabase.from('transcripts').select('full_text').eq('video_id', videoId).single();

    if (!transcript) {
      throw new Error('Transcript not found after transcription');
    }

    // Get video duration
    const { data: videoData } = await supabase.from('videos').select('duration_seconds').eq('id', videoId).single();
    const durationSeconds = videoData?.duration_seconds || 0;

    // STEP 3: Segment into narrative blocks
    console.log(`📋 STEP 3/6: Segmenting video into narrative blocks...`);
    try {
      // TODO (Task 3): This pipeline.ts is deprecated - use video-processing-worker.ts instead
      // For now, pass empty string as video path (will only use transcript, no visual analysis)
      const segmentationResult = await segmentVideo(videoId, '', transcript.full_text, durationSeconds, supabase);
      result.steps.segmentation = true;
      console.log(`✅ Segmentation complete: ${segmentationResult.blocks.length} blocks created\n`);
    } catch (error) {
      console.error(`❌ Segmentation failed:`, error);
      throw new Error(`Segmentation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // STEP 4: Atomize (extract searchable moments)
    console.log(`🔬 STEP 4/6: Extracting searchable atoms with deep analysis...`);
    try {
      // TODO (Task 3): This pipeline.ts is deprecated - use video-processing-worker.ts instead
      // For now, pass empty strings as placeholders (atomization will fail gracefully)
      const atomsCount = await atomizeVideo(videoId, userId, '', '/tmp', supabase);
      result.steps.atomization = true;
      result.atomsCreated = atomsCount;
      console.log(`✅ Atomization complete: ${atomsCount} atoms extracted\n`);
    } catch (error) {
      console.error(`❌ Atomization failed:`, error);
      throw new Error(`Atomization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // STEP 5: Run safety audit
    console.log(`🛡️  STEP 5/6: Running safety audit (copyright & brand detection)...`);
    try {
      const auditedCount = await runSafetyAudit(videoId, supabase);
      result.steps.safety = true;
      console.log(`✅ Safety audit complete: ${auditedCount} atoms audited\n`);
    } catch (error) {
      console.error(`⚠️  Safety audit failed (non-critical):`, error);
      // Safety audit failure is non-critical, continue with pipeline
    }

    // STEP 6: Generate embeddings
    console.log(`🔮 STEP 6/6: Generating search embeddings...`);
    try {
      const embeddingsResult = await generateAllEmbeddings(videoId, supabase);
      result.steps.embeddings = true;
      console.log(`✅ Embeddings complete: ${embeddingsResult.atomsCount} atom embeddings, ${embeddingsResult.blocksCount} block embeddings\n`);
    } catch (error) {
      console.error(`❌ Embedding generation failed:`, error);
      throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // Calculate processing time
    const endTime = Date.now();
    result.processingTimeSeconds = Math.round((endTime - startTime) / 1000);

    result.success = true;

    console.log(`\n========================================`);
    console.log(`✨ Pipeline complete for video ${videoId}`);
    console.log(`⏱️  Total processing time: ${result.processingTimeSeconds}s`);
    console.log(`📊 Atoms created: ${result.atomsCreated}`);
    console.log(`========================================\n`);

    return result;
  } catch (error) {
    const endTime = Date.now();
    result.processingTimeSeconds = Math.round((endTime - startTime) / 1000);
    result.error = error instanceof Error ? error.message : 'Unknown error';

    console.log(`\n========================================`);
    console.log(`❌ Pipeline failed for video ${videoId}`);
    console.log(`Error: ${result.error}`);
    console.log(`⏱️  Processing time before failure: ${result.processingTimeSeconds}s`);
    console.log(`========================================\n`);

    // Update video status to ERROR
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Processing failed at: ${getFailedStep(result.steps)}. Error: ${result.error}`,
      })
      .eq('id', videoId);

    return result;
  }
}

/**
 * Get the name of the first failed step
 */
function getFailedStep(steps: PipelineResult['steps']): string {
  if (!steps.proxy) return 'Proxy Generation';
  if (!steps.transcription) return 'Transcription';
  if (!steps.segmentation) return 'Segmentation';
  if (!steps.atomization) return 'Atomization';
  if (!steps.safety) return 'Safety Audit';
  if (!steps.embeddings) return 'Embedding Generation';
  return 'Unknown';
}

/**
 * Check if a video is ready for processing
 * @param videoId Video UUID
 * @returns True if video can be processed
 */
export async function isVideoReadyForProcessing(videoId: string): Promise<boolean> {
  const supabase = await createClient();

  const { data: video, error } = await supabase.from('videos').select('status, supabase_proxy_path').eq('id', videoId).single();

  if (error || !video) {
    return false;
  }

  // Video must be UPLOADED and have a proxy path
  return video.status === 'UPLOADED' && !!video.supabase_proxy_path;
}

/**
 * Get processing progress for a video
 * @param videoId Video UUID
 * @returns Current processing status and progress
 */
export async function getProcessingProgress(videoId: string): Promise<{
  status: string;
  statusMessage: string;
  progress: number; // 0-100
  currentStep: string;
}> {
  const supabase = await createClient();

  const { data: video } = await supabase.from('videos').select('status, status_message').eq('id', videoId).single();

  if (!video) {
    return {
      status: 'NOT_FOUND',
      statusMessage: 'Video not found',
      progress: 0,
      currentStep: 'Not Found',
    };
  }

  // Map status to progress percentage
  const progressMap: Record<string, number> = {
    UPLOADED: 0,
    PROXY_GENERATING: 10,
    PROXY_READY: 20,
    TRANSCRIBING: 30,
    ANALYZING: 50,
    INDEXING: 70,
    READY: 100,
    ERROR: 0,
  };

  const stepMap: Record<string, string> = {
    UPLOADED: 'Queued',
    PROXY_GENERATING: 'Generating Proxy',
    PROXY_READY: 'Proxy Ready',
    TRANSCRIBING: 'Transcribing',
    ANALYZING: 'AI Analysis',
    INDEXING: 'Indexing',
    READY: 'Complete',
    ERROR: 'Error',
  };

  return {
    status: video.status,
    statusMessage: video.status_message || '',
    progress: progressMap[video.status] || 0,
    currentStep: stepMap[video.status] || 'Unknown',
  };
}
