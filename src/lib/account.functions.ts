import type { Database } from "@/integrations/supabase/types";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Permanently deletes the signed-in user's data, files and login. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ confirm: z.literal("DELETE") }).parse(input))
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Remove stored files owned by this user.
    // Walk nested folders (job videos, clips) so no file outlives the account.
    for (const bucket of ["avatars", "generated-videos", "character-references"]) {
      const store = supabaseAdmin.storage.from(bucket);
      const paths: string[] = [];
      const folders = [userId];
      while (folders.length) {
        const folder = folders.pop()!;
        for (let offset = 0; ; offset += 1000) {
          const { data: items, error } = await store.list(folder, { limit: 1000, offset });
          if (error) throw new Error("Could not delete your files. Please try again.");
          for (const item of items ?? []) {
            const path = `${folder}/${item.name}`;
            if (item.id) paths.push(path);
            else folders.push(path);
          }
          if (!items || items.length < 1000) break;
        }
      }
      for (let i = 0; i < paths.length; i += 500) {
        const { error } = await store.remove(paths.slice(i, i + 500));
        if (error) throw new Error("Could not delete your files. Please try again.");
      }
    }

    // Remove app rows (children first).
    await supabaseAdmin.from("studio_media").delete().eq("user_id", userId);
    await supabaseAdmin.from("studio_results").delete().eq("user_id", userId);
    await supabaseAdmin.from("studio_drafts").delete().eq("user_id", userId);
    await supabaseAdmin.from("creation_drafts").delete().eq("user_id", userId);
    await supabaseAdmin.from("workspace_entries").delete().eq("user_id", userId);
    await supabaseAdmin.from("creator_brains").delete().eq("user_id", userId);
    await supabaseAdmin.from("posts").delete().eq("user_id", userId);
    await supabaseAdmin.from("generation_jobs").delete().eq("user_id", userId);
    await supabaseAdmin.from("projects").delete().eq("user_id", userId);
    await supabaseAdmin.from("characters").delete().eq("user_id", userId);
    await supabaseAdmin.from("social_accounts").delete().eq("user_id", userId);

    // Deleting the login cascades to profile and credit balance.
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw new Error("Could not delete your account. Please try again.");
    return { ok: true };
  });

/** Collects everything stored for the signed-in user for download. */
export const exportMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [profile, balance] = await Promise.all([
      sb.from("profiles").select("*").eq("id", context.userId).maybeSingle(),
      sb.from("credit_balances").select("*").eq("user_id", context.userId).maybeSingle(),
    ]);
    const [projects, characters, posts, social, jobs, brain] = await Promise.all([
      sb.from("projects").select("*"),
      sb.from("characters").select("*"),
      sb.from("posts").select("*"),
      sb.from("social_accounts").select("*"),
      sb
        .from("generation_jobs")
        .select("id, kind, status, stage, created_at, completed_at, project_id"),
      sb.from("creator_brains").select("niche,audience,tone,banned_words,guidance").maybeSingle(),
    ]);
    const workspaces: Database["public"]["Tables"]["workspace_entries"]["Row"][] = [];
    for (let offset = 0; ;) {
      const { data: rows, error } = await sb
        .from("workspace_entries")
        .select("*")
        .order("id")
        .range(offset, offset + 99);
      if (error) throw new Error("Could not export your intelligence results. Please try again.");
      if (!rows?.length) break;
      workspaces.push(...rows);
      offset += rows.length;
    }
    if (brain.error) throw new Error("Could not export your Brain profile. Please try again.");
    const studioMedia: Database["public"]["Tables"]["studio_media"]["Row"][]=[];
    const studioResults: Database["public"]["Tables"]["studio_results"]["Row"][]=[];
    for(let offset=0;;){const {data:rows,error}=await sb.from('studio_media').select('*').eq('user_id',context.userId).order('id').range(offset,offset+99);if(error)throw new Error('Could not export media history.');if(!rows?.length)break;studioMedia.push(...rows);offset+=rows.length;}
    for(let offset=0;;){const {data:rows,error}=await sb.from('studio_results').select('*').eq('user_id',context.userId).order('id').range(offset,offset+99);if(error)throw new Error('Could not export creative results.');if(!rows?.length)break;studioResults.push(...rows);offset+=rows.length;}
    const {data:studioDraft,error:draftError}=await sb.from('studio_drafts').select('draft').eq('user_id',context.userId).maybeSingle();if(draftError)throw new Error('Could not export creation draft.');
    const creationDrafts: Database['public']['Tables']['creation_drafts']['Row'][]=[];
    for(let offset=0;;){const {data:rows,error}=await sb.from('creation_drafts').select('*').eq('user_id',context.userId).order('id').range(offset,offset+99);if(error)throw new Error('Could not export project history.');if(!rows?.length)break;creationDrafts.push(...rows);offset+=rows.length;}
    return {
      studioMedia,studioResults,studioDraft:studioDraft?.draft??null,
      creationDrafts,
      workspaces,
      brain: brain.data,
      profile: profile.data,
      credits: balance.data,
      projects: projects.data ?? [],
      characters: characters.data ?? [],
      posts: posts.data ?? [],
      socialAccounts: social.data ?? [],
      generationJobs: jobs.data ?? [],
    };
  });
