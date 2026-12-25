import type { Scene } from "./catalog";
export const wordsIn = (text: string) => text.trim().split(/\s+/u).filter(Boolean).length;
export const scriptText = (s: { hook: string; body: string; cta: string }) =>
  [s.hook, s.body, s.cta].filter(Boolean).join(" ");
export const spokenSeconds = (text: string) => Math.ceil(wordsIn(text) / 2.5);
export function targetSeconds(duration: number, instruction = "", current = "") {
  const base = Math.max(30, duration, spokenSeconds(current));
  return Math.min(
    600,
    /extend|make longer/i.test(instruction) ? base + 30 : Math.max(30, duration),
  );
}
export function scenesFromScript(script: { hook: string; body: string; cta: string }): Scene[] {
  const lines = script.body.match(/[^.!?]+[.!?]*/g) ?? [script.body];
  const middle = Math.ceil(lines.length / 2);
  const beats = [
    {
      title: "Hook",
      text: script.hook,
      direction: "Close-up, eye-level camera. Deliver the opening directly to the viewer.",
    },
    {
      title: "Problem / Value",
      text: lines.slice(0, middle).join(" ").trim(),
      direction: "Medium shot. Explain the problem or key value with clear gestures.",
    },
    {
      title: "Demonstration",
      text: lines.slice(middle).join(" ").trim(),
      direction: "Detail shot or medium shot. Show the example as you explain it.",
    },
    {
      title: "Call to action",
      text: script.cta,
      direction: "Close-up, direct eye contact. Finish with one clear next step.",
    },
  ];
  return beats
    .filter((b) => b.text.trim())
    .map((b, i) => ({
      id: `beat-${i}`,
      title: b.title,
      voiceover: b.text,
      description: b.direction,
      durationSeconds: Math.max(1, spokenSeconds(b.text)),
    }));
}
export function creationError(
  error: unknown,
  fallback = "Could not complete this request. Please try again.",
) {
  const message = error instanceof Error ? error.message : "";
  const status =
    typeof error === "object" && error !== null && "status" in error ? error.status : undefined;
  return /unauthorized|session expired|authentication required|not authenticated/i.test(message) ||
    status === 401
    ? "Your session has expired. Please sign in again; your text is still here."
    : /network|fetch|connection/i.test(message)
      ? "Connection interrupted. Your text is still here. Please try again."
      : fallback;
}
