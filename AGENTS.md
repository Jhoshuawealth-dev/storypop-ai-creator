<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Video generation uses fal.ai server-side (FAL_KEY): Kokoro voice, then HeyGen Avatar 6 speech-driven lip-sync; LivePortrait is not used because it needs a driving video. Signed webhooks plus owner-checked polling advance jobs idempotently. The video clipper also runs in the cloud (fal.ai Whisper transcript, AI moment picking, fal.ai trim-video), advanced by the owner's status polling; the laptop worker is no longer required.
- AI image generation runs only in server functions via @lovable.dev/ai-gateway (keys stay server-side); thumbnails are composed client-side on canvas so PNG/JPG export needs no server.
- Plan locks are gated by FEATURES_UNLOCKED in src/lib/catalog.ts; flip it to false to restore Pro/Business restrictions in one place.

- Profile photos live in the private `avatars` bucket; `profiles.avatar_url` stores `storage:<path>` and the app signs it on load, because public buckets are blocked for this workspace.
- Account deletion and data export run in authenticated server functions (src/lib/account.functions.ts); only deletion uses the admin client, after verifying the caller.
- User library mutations use an account-keyed durable outbox and the atomic sync_user_library RPC; per-item patches and idempotent receipts prevent multi-device overwrites, replayed writes, and stale deletion resurrection. Normalized tables remain for worker jobs.

- Intelligence workspaces use owner-scoped workspace_entries and creator_brains with authenticated server functions; shared creator-ai.server.ts supplies Brain context and completed structured AI results, so analysis is private and never masquerades as live social data.

- Creator Studio uses owner-private studio_media, studio_results and studio_drafts; only server actions create or transition paid media, with a unique active item key preventing concurrent duplicate submissions. Current composition joins one visual sequence; never claim face tracking or burned captions. Kokoro narration uses verified English, French, Spanish, Italian and Portuguese endpoints; German remains text-only.
- Resumable creations live in owner-private creation_drafts with timestamp-guarded writes; studio_drafts is only the active pointer. Paid hook previews use an owner-scoped unique content key and compare-and-set phase transitions, so reopening cannot submit duplicate renders.
