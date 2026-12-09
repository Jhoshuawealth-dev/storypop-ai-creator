import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { FAL_MODELS, kokoroVoice, kokoroVoices } from './fal-models';

// Binds a provider request ID to the signed-in user so one user cannot poll another's preview.
async function previewSig(userId: string, id: string) {
  const secret = process.env['FAL_KEY'];
  if (!secret) throw new Error('Voice previews are not configured.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`voice-preview:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${userId}:${id}`)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const startVoicePreview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ voiceId: z.string().max(100) }).parse(input))
  .handler(async ({ data, context }) => {
    const { submitFal } = await import('./fal.server');
    const voiceId = kokoroVoice(data.voiceId);
    const sample = kokoroVoices.find((voice) => voice.id === voiceId)?.sample ?? 'Welcome to Storypop.';
    // The prompt is fixed, so this endpoint cannot generate unbounded speech.
    const request = await submitFal(FAL_MODELS.voice, { prompt: sample, voice: voiceId, speed: 1 });
    // Only the opaque request ID leaves the server, never credentials or arbitrary URLs.
    return { requestId: `${request.request_id}.${await previewSig(context.userId, request.request_id)}` };
  });

export const getVoicePreview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ requestId: z.string().regex(/^[a-zA-Z0-9_-]{1,200}\.[0-9a-f]{64}$/) }).parse(input))
  .handler(async ({ data, context }) => {
    const [id, sig] = data.requestId.split('.') as [string, string];
    if (sig !== (await previewSig(context.userId, id))) throw new Error('Preview not found.');
    const { falStatus, falResult, mediaUrl } = await import('./fal.server');
    const base = `https://queue.fal.run/fal-ai/kokoro/requests/${id}`;
    const request = { request_id: id, status_url: `${base}/status`, response_url: base };
    const status = await falStatus(request);
    if (status.status !== 'COMPLETED') return { audioUrl: null };
    return { audioUrl: mediaUrl(await falResult(request), 'audio') };
  });