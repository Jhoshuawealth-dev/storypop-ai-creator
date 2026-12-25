import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const AVATAR_LINK_SECONDS = 300;

/** Save the new pointer, then remove the replaced object to revoke its old links. */
export async function replaceAvatar(db: SupabaseClient<Database>, userId: string, file: File) {
  const { data: previous, error: readError } = await db.from("profiles")
    .select("avatar_url").eq("id", userId).single();
  if (readError || !previous) throw new Error("Could not load your current photo.");
  const oldPath = previous.avatar_url.startsWith(`storage:${userId}/`)
    ? previous.avatar_url.slice(8) : null;
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar-${crypto.randomUUID()}.${ext}`;
  const bucket = db.storage.from("avatars");
  const { error: uploadError } = await bucket.upload(path, file, { contentType: file.type });
  if (uploadError) throw new Error("Could not upload your photo.");
  const { data: saved, error: saveError } = await db.from("profiles")
    .update({ avatar_url: `storage:${path}`, updated_at: new Date().toISOString() })
    .eq("id", userId).eq("avatar_url", previous.avatar_url).select("id").maybeSingle();
  if (saveError || !saved) {
    await bucket.remove([path]);
    throw new Error("Your photo changed elsewhere. Please retry.");
  }
  if (oldPath) {
    const { error } = await bucket.remove([oldPath]);
    if (error) {
      await db.from("profiles").update({ avatar_url: previous.avatar_url })
        .eq("id", userId).eq("avatar_url", `storage:${path}`);
      await bucket.remove([path]);
      throw new Error("Could not remove your old photo. Please retry the replacement.");
    }
  }
  const { data: signed, error: signError } = await bucket.createSignedUrl(path, AVATAR_LINK_SECONDS);
  if (signError) throw new Error("Photo saved. Reload to view it.");
  return signed?.signedUrl ?? "";
}