import { describe, expect, it } from "vitest";
import {
  creationError,
  targetSeconds,
  scenesFromScript,
  scriptText,
  spokenSeconds,
} from "../lib/creation-rules";
import { workspaceResultSchema, featureKeys, brainSchema } from "../lib/workspace-model";
describe("creator rules", () => {
  it("never requests a script shorter than 30 seconds", () => {
    expect(targetSeconds(5)).toBe(30);
    expect(targetSeconds(60)).toBe(60);
  });
  it("extends by 30 seconds using the longer current script", () => {
    expect(targetSeconds(30, "Extend (+30s)", Array(150).fill("word").join(" "))).toBe(90);
  });
  it("estimates 75 spoken words as 30 seconds", () => {
    expect(spokenSeconds(Array(75).fill("word").join(" "))).toBe(30);
  });
  it("previews the exact script without losing dialogue", () => {
    const script = {
      hook: "Listen now.",
      body: "This is a problem. Here is the example.",
      cta: "Try it today.",
    };
    const scenes = scenesFromScript(script);
    expect(
      scenes
        .map((s) => s.voiceover)
        .join(" ")
        .replace(/\s+/g, " "),
    ).toBe(scriptText(script));
    expect(scenes[0]?.title).toBe("Hook");
  });
  it("does not blame provider failures on authentication", () => {
    expect(creationError(new Error("Provider failure"))).not.toContain("sign in");
    expect(creationError(new Error("Unauthorized"))).toContain("session has expired");
  });
  it("includes all 11 workspaces and validates results", () => {
    expect(featureKeys.length).toBe(11);
    expect(
      workspaceResultSchema.safeParse({
        title: "Analysis",
        summary: "Actual result",
        sections: [],
        drafts: [],
        variants: [],
      }).success,
    ).toBe(true);
    expect(workspaceResultSchema.safeParse({ title: "Unstructured fake result" }).success).toBe(
      false,
    );
  });
  it("limits saved Brain preferences", () => {
    expect(
      brainSchema.safeParse({
        niche: "x".repeat(301),
        audience: "",
        tone: "",
        banned_words: "",
        guidance: "",
      }).success,
    ).toBe(false);
  });
});
