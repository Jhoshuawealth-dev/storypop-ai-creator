import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import type { ResponsesInputItem } from "@lovable.dev/ai-gateway";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export async function brainContext(sb: SupabaseClient<Database>, userId: string) {
  const { data, error } = await sb
    .from("creator_brains")
    .select("niche,audience,tone,banned_words,guidance")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Could not load your Brain profile. Please try again.");
  return data
    ? `Creator preferences (follow these, never repeat words to avoid): ${JSON.stringify(data)}`
    : "";
}
export async function creatorJson(prompt: string | ResponsesInputItem[]): Promise<unknown> {
  let text = "";
  let completed = false;
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    input: prompt,
    text: { format: { type: "json_object" } },
  });
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
    if (event.type === "response.completed") completed = true;
    if (event.type === "response.incomplete")
      throw new Error("AI did not finish this response. Please try again.");
  }
  if (!completed) throw new Error("AI did not finish this response. Please try again.");
  return JSON.parse(text.replace(/^```json\s*|\s*```$/g, "").trim());
}
export function aiFailure(error: unknown) {
  if (error instanceof GatewayError) {
    if (error.httpStatus === 402) return "AI credits are used up. Please top up to continue.";
    if (error.httpStatus === 429) return "AI is busy. Please wait a moment before trying again.";
    if (error.httpStatus === 403)
      return "This AI request is unavailable for the account. Please check model access.";
  }
  return "Could not finish the AI request. Your input is preserved; please try again.";
}
