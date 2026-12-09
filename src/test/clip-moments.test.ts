import { describe, expect, it } from 'vitest';
import { normalizeMoments } from '@/lib/clip-moments';

const m = (start: number, end: number, score: number) => ({ start, end, score, title: 't', quote: '' });

describe('normalizeMoments', () => {
  it('drops overlapping clips, keeping the higher score', () => {
    const out = normalizeMoments([m(10, 40, 60), m(20, 50, 90), m(100, 130, 70)], 300, 30, 5);
    expect(out.map((c) => c.start)).toEqual([20, 100]);
  });
  it('never goes past the end of the video', () => {
    const [c] = normalizeMoments([m(290, 330, 80)], 300, 30, 5);
    expect(c?.end).toBe(300);
  });
  it('returns at most the requested number of clips', () => {
    const many = Array.from({ length: 8 }, (_, i) => m(i * 40, i * 40 + 30, 50 + i));
    expect(normalizeMoments(many, 400, 30, 3)).toHaveLength(3);
  });
  it('caps clips that run far longer than the chosen length', () => {
    const [c] = normalizeMoments([m(0, 200, 80)], 300, 30, 5);
    expect((c?.end ?? 0) - (c?.start ?? 0)).toBe(45);
  });
});
