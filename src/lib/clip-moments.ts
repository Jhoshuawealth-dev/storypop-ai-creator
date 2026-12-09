/** Client-safe helpers that turn AI-suggested moments into safe, non-overlapping clip ranges. */
export interface TranscriptChunk { start: number; end: number; text: string }
export interface Moment { start: number; end: number; title: string; score: number; quote: string }

export function transcriptForPrompt(chunks: TranscriptChunk[], maxChars = 60000): string {
  let out = '';
  for (const c of chunks) {
    const line = `[${c.start.toFixed(1)}-${c.end.toFixed(1)}] ${c.text.trim()}\n`;
    if (out.length + line.length > maxChars) break;
    out += line;
  }
  return out;
}

/**
 * Keeps each clip inside the video, close to the requested length (±50%),
 * drops overlaps (highest score wins) and returns at most `count` clips.
 */
export function normalizeMoments(raw: Moment[], duration: number, clipLength: number, count: number): Moment[] {
  const min = Math.max(3, clipLength * 0.5);
  const max = clipLength * 1.5;
  const fixed = raw
    .filter((m) => Number.isFinite(m.start) && Number.isFinite(m.end))
    .map((m) => {
      let start = Math.max(0, Math.min(m.start, duration));
      let end = Math.max(0, Math.min(m.end, duration));
      if (end - start > max) end = start + max;
      if (end - start < min) end = Math.min(duration, start + clipLength);
      if (end - start < min) start = Math.max(0, end - clipLength);
      return { ...m, start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10, score: Math.max(0, Math.min(100, Math.round(m.score))) };
    })
    .filter((m) => m.end - m.start >= Math.min(min, duration))
    .sort((a, b) => b.score - a.score);
  const picked: Moment[] = [];
  for (const m of fixed) {
    if (picked.some((p) => m.start < p.end && p.start < m.end)) continue;
    picked.push(m);
    if (picked.length >= count) break;
  }
  return picked;
}
