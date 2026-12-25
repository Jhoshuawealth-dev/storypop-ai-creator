import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const sceneShape = z.object({
  id: z.string().max(200),
  title: z.string().max(200),
  description: z.string().max(3000),
  durationSeconds: z.number().min(1).max(600),
  voiceover: z.string().max(8000).default(""),
});
export const regenerateScene = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ scene: sceneShape, script: z.string().max(12000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { creatorJson, brainContext, aiFailure } = await import("./creator-ai.server");
    try {
      const brain = await brainContext(context.supabase, context.userId);
      const out = z
        .object({ description: z.string().min(10).max(3000) })
        .parse(
          await creatorJson(
            `Return ONLY JSON {"description":string}. Rewrite visual direction for this scene with camera framing, lighting and action. Preserve the dialogue and timing; this is a storyboard, not a rendered preview. ${brain}\nScene:${JSON.stringify(data.scene)}\nFull script:${data.script}`,
          ),
        );
      return { ok: true as const, scene: { ...data.scene, description: out.description } };
    } catch (error) {
      return { ok: false as const, error: aiFailure(error) };
    }
  });
