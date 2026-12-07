import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { FAL_MODELS, kokoroVoice, kokoroVoices } from './fal-models';

export const startVoicePreview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ voiceId: z.string().max(100) }).parse(input))
  .handler(async ({ data }) => {
    const { submitFal } = await import('./fal.server');
    const voiceId = kokoroVoice(data.voiceId);
    const sample = kokoroVoices.find((voice) => voice.id === voiceId)?.sample ?? 'Welcome to Storypop.';
    // The prompt is fixed, so this endpoint cannot generate unbounded speech.
    const request = await submitFal(FAL_MODELS.voice, { prompt: sample, voice: voiceId, speed: 1 });
    // Only the opaque request ID leaves the server, never credentials or arbitrary URLs.
    return { requestId: request.request_id };
  });

export const getVoicePreview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ requestId: z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/) }).parse(input))
  .handler(async ({ data }) => {
    const { falStatus, falResult, mediaUrl } = await import('./fal.server');
    const base = `https://queue.fal.run/fal-ai/kokoro/requests/${data.requestId}`;
    const request = { request_id: data.requestId, status_url: `${base}/status`, response_url: base };
    const status = await falStatus(request);
    if (status.status !== 'COMPLETED') return { audioUrl: null };
    return { audioUrl: mediaUrl(await falResult(request), 'audio') };
  });