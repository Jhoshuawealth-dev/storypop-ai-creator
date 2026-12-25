import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Compare-and-set prevents late/replayed worker responses from altering terminal jobs. */
export async function finishWorkerJob(
  db: SupabaseClient<Database>,
  jobId: string,
  patch: Database["public"]["Tables"]["generation_jobs"]["Update"],
) {
  const { data, error } = await db.from("generation_jobs").update(patch)
    .eq("id", jobId).eq("status", "processing").select("project_id").maybeSingle();
  if (error) throw new Error("Could not update this job.");
  return data;
}