import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MONETIZATION_SAFE_PROMPT } from "@/lib/monetization-safe";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const draftSchema = z.object({
  title: z.string().max(200).default("Untitled video"),
  idea: z.string().max(5000).default(""),
  script: z.object({ hook: z.string(), body: z.string(), cta: z.string() }).partial().default({}),
  scenes: z.array(z.record(z.string(), z.unknown())).max(50).default([]),
  voiceId: z.string().max(100).default(""),
  voiceLanguage: z.enum(["English","French","Spanish","German","Italian","Portuguese"]).default("English"),
  characterImage: z.string().max(7_500_000).default(""),
  styleId: z.string().max(100).default(""),
  ratio: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
  duration: z.number().int().min(5).max(600).default(30),
  monetizationSafe: z.boolean().default(true),
});

/** Saves the draft as a project and starts cloud voice + talking-avatar generation on fal.ai. */
export const enqueueGeneration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => draftSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const {speechConfig}=await import("./fal-models");
    const speechSettings=speechConfig(data.voiceLanguage,data.voiceId);
    const { data: project, error: pErr } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        title: data.title || "Untitled video",
        idea: data.idea,
        script: data.script,
        scenes: data.scenes as never,
        voice_id: data.voiceId,
        style_id: data.styleId,
        ratio: data.ratio,
        duration_seconds: data.duration,
        status: "queued",
      })
      .select("id")
      .single();
    if (pErr) throw new Error(pErr.message);

    const { spokenScript, kokoroVoice, FAL_MODELS } = await import("./fal-models");
    const { avatarBlob } = await import("./cloud-generation.server");
    const { submitFal } = await import("./fal.server");
    const speech = spokenScript(data.script);
    if (speech.length < 3) throw new Error("Write a script before generating your video.");
    if (speech.length > 4000) throw new Error("Keep the spoken script under 4,000 characters.");
    const image = avatarBlob(data.characterImage);

    // Jobs are insert-protected from users; create with admin after auth succeeded.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: job, error: jErr } = await supabaseAdmin
      .from("generation_jobs")
      .insert({
        user_id: userId,
        project_id: project.id,
        status: "processing",
        stage: "Generating voice",
        progress: 10,
        worker_id: "fal:starting",
        input: { ...data, characterImage: undefined, projectId: project.id, scriptRules: data.monetizationSafe ? MONETIZATION_SAFE_PROMPT : null } as never,
      })
      .select("id")
      .single();
    if (jErr) throw new Error(jErr.message);
    const fail = async (message: string) => {
      await supabaseAdmin.from("generation_jobs").update({ status: "failed", error: message, stage: "Generation failed" }).eq("id", job.id);
      await supabaseAdmin.from("projects").update({ status: "failed" }).eq("id", project.id);
    };
    try {
      const ext = image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg";
      const avatarPath = `${userId}/${job.id}/character.${ext}`;
      const { error: upErr } = await supabaseAdmin.storage.from("generated-videos").upload(avatarPath, image, { contentType: image.type, upsert: true });
      if (upErr) throw new Error("Could not save the character photo.");
      const { getRequest } = await import("@tanstack/react-start/server");
      const origin = new URL(getRequest().url).origin;
      // Only trusted app origins may receive provider callbacks; otherwise status polling advances the job.
      const trusted = /^https:\/\/((www\.)?storypop\.cc|storypop-ai\.lovable\.app|id-preview--3b29c3c4-a39b-4d59-b827-90a0b2463348\.lovable\.app)$/;
      const webhookUrl = trusted.test(origin) ? `${origin}/api/public/fal-webhook` : undefined;
      const request = await submitFal(speechSettings.model, { prompt: speech, voice: speechSettings.voice, speed: 1, enable_safety_checker:true }, webhookUrl);
      const { error: uErr } = await supabaseAdmin.from("generation_jobs").update({
        worker_id: `fal:voice:${request.request_id}`,
        claimed_at: new Date().toISOString(),
        input: { ...data, characterImage: undefined, projectId: project.id, cloud: { phase: "voice", request, avatarPath, ...(webhookUrl ? { webhookUrl } : {}) } } as never,
      }).eq("id", job.id);
      if (uErr) throw new Error("Could not track the generation.");
      await supabaseAdmin.from("projects").update({ status: "generating" }).eq("id", project.id);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not start cloud generation.";
      await fail(message);
      throw new Error(message);
    }
    return { jobId: job.id, projectId: project.id };
  });

/** Current status of one of the caller's jobs, plus a short-lived video link when done. */
export const getGenerationJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { jobId: string }) => z.object({ jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // Polling fallback for previews and missed webhooks; transitions are idempotent.
    const { data: owned } = await context.supabase.from("generation_jobs").select("id").eq("id", data.jobId).eq("user_id", context.userId).maybeSingle();
    if (owned) {
      const { advanceFalJob } = await import("./cloud-generation.server");
      await advanceFalJob(owned.id).catch((e) => console.error("cloud job advance failed", e instanceof Error ? e.message : "unknown"));
    }
    const { data: job, error } = await context.supabase
      .from("generation_jobs")
      .select("id,project_id,status,progress,stage,error,output_path,thumbnail_path,created_at")
      .eq("id", data.jobId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!job) return null;
    let videoUrl: string | null = null;
    if (job.status === "completed" && job.output_path) {
      const { data: signed } = await context.supabase.storage.from("generated-videos").createSignedUrl(job.output_path, 3600);
      videoUrl = signed?.signedUrl ?? null;
    }
    let thumbnailUrl: string | null = null;
    if (job.status === "completed" && job.thumbnail_path) {
      const { data: signed } = await context.supabase.storage.from("generated-videos").createSignedUrl(job.thumbnail_path, 3600);
      thumbnailUrl = signed?.signedUrl ?? null;
    }
    let queuePosition = 0;
    if (job.status === "queued") {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { count } = await supabaseAdmin
        .from("generation_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "queued")
        .lt("created_at", job.created_at);
      queuePosition = (count ?? 0) + 1;
    }
    return { ...job, videoUrl, thumbnailUrl, queuePosition };
  });
