import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { targetSeconds, wordsIn, scriptText } from "./creation-rules";
import { scriptMessages } from "./script-prompt";

const scriptShape = z.object({
  hook: z.string().max(2000),
  body: z.string().max(8000),
  cta: z.string().max(1000),
});

const schema = z.object({
  idea: z.string().trim().max(5000).default(""),
  topic: z.string().max(200).default(""),
  audience: z.string().max(200).default(""),
  tone: z.string().max(100).default(""),
  platform: z.string().max(100).default(""),
  cta: z.string().max(200).default(""),
  duration: z.number().int().min(5).max(600).default(30),
  template: z.string().max(200).default(""),
  productUrl: z.string().max(2000).default(""),
  monetizationSafe: z.boolean().default(true),
  instruction: z.string().max(2000).default(""),
  current: scriptShape.optional(),
});

export type ScriptResult =
  { ok: true; script: { hook: string; body: string; cta: string } } | { ok: false; error: string };

/** Writes a new UGC script, or rewrites the current one with an instruction (e.g. "Make Shorter"). */
export const writeScript = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data, context }): Promise<ScriptResult> => {
    const { creatorJson, brainContext, aiFailure } = await import("./creator-ai.server");
    const seconds = targetSeconds(
      data.duration,
      data.instruction,
      data.current ? scriptText(data.current) : "",
    );
    try {
      const brain = await brainContext(context.supabase, context.userId);
      const parsed = scriptShape.parse(
        await creatorJson(scriptMessages(data, seconds, brain)),
      );
      if (wordsIn(scriptText(parsed)) < Math.ceil(seconds * 2.5))
        return {
          ok: false,
          error:
            "AI returned a script shorter than requested. Please generate again; your current script is unchanged.",
        };
      return { ok: true, script: parsed };
    } catch (e) {
      return { ok: false, error: aiFailure(e) };
    }
  });
