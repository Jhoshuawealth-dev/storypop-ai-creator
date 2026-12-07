import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

export const Route = createFileRoute('/api/public/fal-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (Number(request.headers.get('content-length')) > 1024 * 1024) return new Response('Too large', { status: 413 });
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (bytes.byteLength > 1024 * 1024) return new Response('Too large', { status: 413 });
        try {
          const { verifyFalWebhook } = await import('@/lib/fal.server');
          if (!await verifyFalWebhook(request.headers, bytes)) return new Response('Unauthorized', { status: 401 });
          const delivery = z.object({ request_id: z.string().max(200), gateway_request_id: z.string().max(200).optional(), status: z.enum(['OK', 'ERROR']), payload: z.unknown().optional() })
            .parse(JSON.parse(new TextDecoder().decode(bytes)));
          if ((delivery.gateway_request_id ?? delivery.request_id) !== request.headers.get('x-fal-webhook-request-id')) return new Response('Invalid request', { status: 400 });
          const { completeFalDelivery } = await import('@/lib/cloud-generation.server');
          const found = await completeFalDelivery(delivery.request_id, delivery.status, delivery.payload);
          return new Response(found ? 'OK' : 'Retry', { status: found ? 200 : 503 });
        } catch {
          return new Response('Could not process delivery', { status: 503 });
        }
      },
    },
  },
});