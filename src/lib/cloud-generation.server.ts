import { z } from 'zod';
import { FAL_MODELS } from './fal-models';
import { downloadFalMedia, falResult, falStatus, mediaUrl, submitFal, type FalRequest } from './fal.server';

const requestSchema = z.object({ request_id: z.string(), status_url: z.string(), response_url: z.string() });
export const cloudInputSchema = z.object({
  cloud: z.object({
    phase: z.enum(['voice', 'avatar']),
    request: requestSchema,
    avatarPath: z.string(),
    audioPath: z.string().optional(),
    webhookUrl: z.string().optional(),
  }),
}).passthrough();

export function avatarBlob(dataUrl: string): Blob {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match?.[1] || !match[2]) throw new Error('Choose a JPEG, PNG, or WebP character photo.');
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  if (bytes.length > 5 * 1024 * 1024 || bytes.length < 12) throw new Error('Character photos must be smaller than 5 MB.');
  const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if ((match[1] === 'image/png' && !png) || (match[1] === 'image/jpeg' && !jpeg) || (match[1] === 'image/webp' && !webp)) throw new Error('That photo is not a valid image.');
  return new Blob([bytes], { type: match[1] });
}

/** Only called after user authentication or a verified fal webhook. */
export async function advanceFalJob(jobId: string, delivery?: { requestId: string; status: 'OK' | 'ERROR'; payload: unknown }) {
  const { supabaseAdmin: admin } = await import('@/integrations/supabase/client.server');
  const { data: job, error } = await admin.from('generation_jobs').select('*').eq('id', jobId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!job || job.status !== 'processing' || !job.worker_id?.startsWith('fal:')) return;
  const parsed = cloudInputSchema.safeParse(job.input);
  if (!parsed.success) return;
  const input = parsed.data;
  const cloud = input.cloud;
  if (delivery && delivery.requestId !== cloud.request.request_id) return;
  // Another callback/poll owns this transition. No duplicate paid model submissions.
  if (job.worker_id !== `fal:${cloud.phase}:${cloud.request.request_id}`) return;
  let payload: unknown;
  try {
    if (delivery) {
      if (delivery.status === 'ERROR') throw new Error('fal.ai could not generate this media. Check your model access and balance, then try again.');
      payload = delivery.payload;
    } else {
      const status = await falStatus(cloud.request);
      if (status.status !== 'COMPLETED') return;
      payload = await falResult(cloud.request);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The cloud generation failed.';
    await admin.from('generation_jobs').update({ status: 'failed', error: message, stage: 'Generation failed' }).eq('id', job.id).eq('worker_id', job.worker_id);
    if (job.project_id) await admin.from('projects').update({ status: 'failed' }).eq('id', job.project_id);
    return;
  }
  const lock = `fal:transition:${crypto.randomUUID()}`;
  const { data: claimed, error: claimError } = await admin.from('generation_jobs')
    .update({ worker_id: lock, stage: cloud.phase === 'voice' ? 'Preparing your talking character' : 'Saving your video', progress: cloud.phase === 'voice' ? 40 : 90 })
    .eq('id', job.id).eq('worker_id', job.worker_id).eq('status', 'processing').select('id').maybeSingle();
  if (claimError) throw new Error(claimError.message);
  if (!claimed) return;
  const bucket = admin.storage.from('generated-videos');
  try {
    if (cloud.phase === 'voice') {
      const audio = await downloadFalMedia(mediaUrl(payload, 'audio'), 20 * 1024 * 1024);
      const audioPath = `${job.user_id}/${job.id}/voice.wav`;
      const { error: uploadError } = await bucket.upload(audioPath, audio, { contentType: 'audio/wav', upsert: true });
      if (uploadError) throw new Error('Could not save the generated voice.');
      const { data: image } = await bucket.createSignedUrl(cloud.avatarPath, 86400);
      const { data: speech } = await bucket.createSignedUrl(audioPath, 86400);
      if (!image?.signedUrl || !speech?.signedUrl) throw new Error('Could not prepare character media.');
      const request = await submitFal(FAL_MODELS.avatar, {
        image_url: image.signedUrl, audio_url: speech.signedUrl,
        resolution: '1080p', enable_safety_checker: true,
        motion_expressiveness: 'less',
      }, cloud.webhookUrl);
      const { error: updateError } = await admin.from('generation_jobs').update({
        input: { ...input, cloud: { ...cloud, phase: 'avatar', request, audioPath } } as never,
        worker_id: `fal:avatar:${request.request_id}`, progress: 50, stage: 'Animating your character and syncing speech',
      }).eq('id', job.id).eq('worker_id', lock);
      if (updateError) throw new Error('Could not track the avatar generation.');
    } else {
      const video = await downloadFalMedia(mediaUrl(payload, 'video'), 100 * 1024 * 1024);
      const outputPath = `${job.user_id}/${job.id}/video.mp4`;
      const { error: uploadError } = await bucket.upload(outputPath, video, { contentType: 'video/mp4', upsert: true });
      if (uploadError) throw new Error('Could not save the generated video.');
      // The character portrait is the initial cover; the editor can select actual video frames.
      if (job.project_id) {
        const { error: projectError } = await admin.from('projects').update({ status: 'ready', video_path: outputPath, thumbnail_path: cloud.avatarPath, updated_at: new Date().toISOString() }).eq('id', job.project_id);
        if (projectError) throw new Error('Could not save the video to your project.');
      }
      const { error: doneError } = await admin.from('generation_jobs').update({
        status: 'completed', progress: 100, stage: 'Your video is ready', output_path: outputPath,
        thumbnail_path: cloud.avatarPath, completed_at: new Date().toISOString(),
      }).eq('id', job.id).eq('worker_id', lock);
      if (doneError) throw new Error('Could not complete the generation job.');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not finish the cloud generation.';
    await admin.from('generation_jobs').update({ status: 'failed', error: message, stage: 'Generation failed' }).eq('id', job.id).eq('worker_id', lock);
    if (job.project_id) await admin.from('projects').update({ status: 'failed' }).eq('id', job.project_id);
  }
}

export async function completeFalDelivery(requestId: string, status: 'OK' | 'ERROR', payload: unknown) {
  const { supabaseAdmin: admin } = await import('@/integrations/supabase/client.server');
  const { data: job, error } = await admin.from('generation_jobs').select('id')
    .eq('input->cloud->request->>request_id', requestId).limit(1).maybeSingle();
  if (error) throw new Error('Could not find the cloud job.');
  if (job) await advanceFalJob(job.id, { requestId, status, payload });
  // Unknown request can be an early callback racing the queue submission response.
  return Boolean(job);
}

export type { FalRequest };