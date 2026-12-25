import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const getEditorVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ path: z.string().min(1).max(2000) }).parse(input))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`) || data.path.includes(".."))
      throw new Error("Video not found.");
    const { data: signed, error } = await context.supabase.storage
      .from("generated-videos")
      .createSignedUrl(data.path, 3600);
    if (error || !signed) throw new Error("Could not open this video. Please retry.");
    return { url: signed.signedUrl };
  });
export const generatePostCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ script: z.string().min(1).max(12000), platform: z.string().max(100) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { creatorJson, brainContext, aiFailure } = await import("./creator-ai.server");
    try {
      const brain = await brainContext(context.supabase, context.userId);
      const result = z
        .object({
          description: z.string().max(3000),
          hashtags: z.array(z.string().max(100)).max(10),
          cta: z.string().max(1000),
        })
        .parse(
          await creatorJson(
            `Return ONLY JSON {"description":string,"hashtags":[string],"cta":string}. Write accurate, searchable publishing metadata for this script, without unsupported claims. ${brain}\nPlatform:${data.platform}\nScript:${data.script}`,
          ),
        );
      return { ok: true as const, result };
    } catch (error) {
      return { ok: false as const, error: aiFailure(error) };
    }
  });
