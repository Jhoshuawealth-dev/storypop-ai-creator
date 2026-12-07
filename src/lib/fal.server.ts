import { z } from 'zod';
import { isFalMediaUrl, isFalQueueUrl } from './fal-models';

export class FalError extends Error {
  constructor(public status: number) {
    super(status === 401 || status === 403
      ? 'fal.ai could not authorize this request. Check the saved key and model access.'
      : status === 402
        ? 'Your fal.ai account needs credit before generation can continue.'
        : status === 429
          ? 'fal.ai is busy or your usage limit was reached. Please try again shortly.'
          : `fal.ai could not process this request (HTTP ${status}). Please try again.`);
  }
}

export function falKey() {
  const key = process.env['FAL_KEY'];
  if (!key) throw new Error('fal.ai is not configured yet.');
  return key;
}

const queueRequestSchema = z.object({
  request_id: z.string().min(1).max(200),
  status_url: z.string().refine(isFalQueueUrl),
  response_url: z.string().refine(isFalQueueUrl),
});
export type FalRequest = z.infer<typeof queueRequestSchema>;

async function falFetch(url: string, options?: RequestInit) {
  const response = await fetch(url, {
    ...options, redirect: 'manual', signal: AbortSignal.timeout(25000),
    headers: { 'Authorization': `Key ${falKey()}`, 'Content-Type': 'application/json', ...options?.headers },
  });
  if (!response.ok) {
    // Never log authorization headers, signed URLs, or provider payloads containing user content.
    console.error('fal.ai request failed', response.status);
    throw new FalError(response.status);
  }
  return response.json() as Promise<unknown>;
}

export async function submitFal(model: string, input: Record<string, unknown>, webhookUrl?: string): Promise<FalRequest> {
  const url = new URL(`https://queue.fal.run/${model}`);
  if (webhookUrl) url.searchParams.set('fal_webhook', webhookUrl);
  return queueRequestSchema.parse(await falFetch(url.toString(), { method: 'POST', body: JSON.stringify(input) }));
}

export async function falStatus(request: FalRequest) {
  if (!isFalQueueUrl(request.status_url)) throw new Error('Invalid provider status address.');
  return z.object({ status: z.enum(['IN_QUEUE', 'IN_PROGRESS', 'COMPLETED']), queue_position: z.number().optional() })
    .parse(await falFetch(request.status_url));
}

export async function falResult(request: FalRequest) {
  if (!isFalQueueUrl(request.response_url)) throw new Error('Invalid provider result address.');
  return falFetch(request.response_url);
}

export function mediaUrl(payload: unknown, field: 'audio' | 'video'): string {
  const result = z.object({ [field]: z.object({ url: z.string().refine(isFalMediaUrl) }) }).parse(payload);
  const file = result[field];
  if (!file) throw new Error('fal.ai returned no media file.');
  return file.url;
}

export async function downloadFalMedia(url: string, maxBytes: number): Promise<Blob> {
  if (!isFalMediaUrl(url)) throw new Error('Invalid provider media address.');
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60000) });
  if (!response.ok || !response.body) throw new Error('Could not download the generated media.');
  if (Number(response.headers.get('content-length')) > maxBytes) throw new Error('Generated media exceeds the storage limit.');
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new Error('Generated media exceeds the storage limit.'); }
    chunks.push(new Uint8Array(next.value));
  }
  return new Blob(chunks);
}

let jwksCache: { keys: JsonWebKey[]; expiresAt: number } | null = null;
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** fal's documented Ed25519 webhook verification, over the unmodified request body. */
export async function verifyFalWebhook(headers: Headers, rawBody: Uint8Array<ArrayBuffer>, now = Date.now()): Promise<boolean> {
  const requestId = headers.get('x-fal-webhook-request-id');
  const userId = headers.get('x-fal-webhook-user-id');
  const timestamp = headers.get('x-fal-webhook-timestamp');
  const signature = headers.get('x-fal-webhook-signature');
  if (!requestId || !userId || !timestamp || !/^\d+$/.test(timestamp) || !signature || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  if (!jwksCache || jwksCache.expiresAt <= now) {
    const response = await fetch('https://rest.fal.ai/.well-known/jwks.json', { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Could not verify fal.ai delivery.');
    const body = await response.json() as { keys?: JsonWebKey[] };
    jwksCache = { keys: body.keys ?? [], expiresAt: now + 3600000 };
  }
  const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', rawBody)));
  const message = new TextEncoder().encode([requestId, userId, timestamp, digest].join('\n'));
  const signatureBytes = Uint8Array.from(signature.match(/.{2}/g) ?? [], (pair) => parseInt(pair, 16));
  for (const jwk of jwksCache.keys) {
    if (!jwk.x) continue;
    try {
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['verify']);
      if (await crypto.subtle.verify('Ed25519', key, signatureBytes, message)) return true;
    } catch { /* Try the next rotated public key. */ }
  }
  return false;
}