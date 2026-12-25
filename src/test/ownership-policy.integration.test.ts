import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

// Run with a short-lived sandbox session; never store credentials in the project.
const token = process.env["STORYPOP_SECURITY_TEST_ACCESS_TOKEN"];
describe.skipIf(!token)("live owner-bound references", () => {
  function client() {
    return createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }
  it("allows own characters but rejects linking an inaccessible character", async () => {
    const db = client(), owner = process.env["STORYPOP_SECURITY_TEST_USER_ID"]!;
    let characterId: string | undefined, projectId: string | undefined;
    try {
      const character = await db.from("characters").insert({ user_id: owner, name: "Security test fixture" }).select("id").single();
      expect(character.error).toBeNull();
      characterId = character.data?.id;
      const project = await db.from("projects").insert({ user_id: owner, character_id: characterId, title: "Security test fixture" }).select("id").single();
      expect(project.error).toBeNull();
      projectId = project.data?.id;
      const denied = await db.from("projects").update({ character_id: crypto.randomUUID() }).eq("id", projectId!);
      expect(denied.error?.code).toBe("42501");
      const unchanged = await db.from("projects").select("character_id").eq("id", projectId!).single();
      expect(unchanged.data?.character_id).toBe(characterId);
    } finally {
      if (projectId) expect((await db.from("projects").delete().eq("id", projectId)).error).toBeNull();
      if (characterId) expect((await db.from("characters").delete().eq("id", characterId)).error).toBeNull();
    }
  });
  it("allows own projects but rejects linking an inaccessible project", async () => {
    const db = client(), owner = process.env["STORYPOP_SECURITY_TEST_USER_ID"]!;
    let projectId: string | undefined, postId: string | undefined;
    try {
      const project = await db.from("projects").insert({ user_id: owner, title: "Security test fixture" }).select("id").single();
      expect(project.error).toBeNull();
      projectId = project.data?.id;
      const post = await db.from("posts").insert({ user_id: owner, project_id: projectId, title: "Security test fixture" }).select("id").single();
      expect(post.error).toBeNull();
      postId = post.data?.id;
      const denied = await db.from("posts").update({ project_id: crypto.randomUUID() }).eq("id", postId!);
      expect(denied.error?.code).toBe("42501");
      const unchanged = await db.from("posts").select("project_id").eq("id", postId!).single();
      expect(unchanged.data?.project_id).toBe(projectId);
    } finally {
      if (postId) expect((await db.from("posts").delete().eq("id", postId)).error).toBeNull();
      if (projectId) expect((await db.from("projects").delete().eq("id", projectId)).error).toBeNull();
    }
  });
});