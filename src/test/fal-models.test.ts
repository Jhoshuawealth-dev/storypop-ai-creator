import { describe, expect, it } from 'vitest';
import { isFalMediaUrl, isFalQueueUrl, kokoroVoice, spokenScript } from '@/lib/fal-models';

describe('fal model helpers', () => {
  it('maps saved voices to Kokoro voices', () => {
    expect(kokoroVoice('david')).toBe('am_adam');
    expect(kokoroVoice('af_bella')).toBe('af_bella');
    expect(kokoroVoice('unknown')).toBe('af_heart');
  });
  it('speaks hook, body and call to action in order', () => {
    expect(spokenScript({ hook: 'Hi', body: 'Body', cta: 'Follow' })).toBe('Hi\n\nBody\n\nFollow');
  });
  it('downloads only fal media and calls only fal queues', () => {
    expect(isFalMediaUrl('https://v3b.fal.media/files/a.mp4')).toBe(true);
    expect(isFalMediaUrl('https://evil.example/fal.media/a.mp4')).toBe(false);
    expect(isFalQueueUrl('https://queue.fal.run/heygen/avatar-6/requests/abc/status')).toBe(true);
    expect(isFalQueueUrl('https://queue.fal.run/other/model/requests/abc')).toBe(false);
  });
});
