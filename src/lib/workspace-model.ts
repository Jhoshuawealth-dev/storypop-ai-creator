import { z } from "zod";
export const featureKeys = [
  "reverse-engineer",
  "brain",
  "content-dna",
  "trends",
  "competitors",
  "experiments",
  "autopilot",
  "community",
  "revenue",
  "affiliates",
  "affiliate-autopilot",
] as const;
export const brainSchema = z.object({
  niche: z.string().max(300),
  audience: z.string().max(500),
  tone: z.string().max(200),
  banned_words: z.string().max(1000),
  guidance: z.string().max(3000),
});
export const workspaceResultSchema = z.object({
  title: z.string().max(200),
  summary: z.string().max(5000),
  sections: z
    .array(
      z.object({ heading: z.string().max(200), points: z.array(z.string().max(2000)).max(15) }),
    )
    .max(10),
  drafts: z
    .array(
      z.object({
        title: z.string().max(200),
        hook: z.string().max(2000),
        body: z.string().max(8000),
        cta: z.string().max(1000),
      }),
    )
    .max(7),
  variants: z
    .array(
      z.object({
        label: z.string().max(100),
        hook: z.string().max(2000),
        caption: z.string().max(3000),
        cta: z.string().max(1000),
      }),
    )
    .max(3),
});
export type WorkspaceResult = z.infer<typeof workspaceResultSchema>;
export const featureTasks: Record<(typeof featureKeys)[number], string> = {
  "reverse-engineer":
    "Analyze only the supplied transcript: hook, beats, pacing, payoff. Generate one genuinely original script, never copy the source. A URL is reference only; do not claim to have watched it.",
  brain: "Summarize creator preferences.",
  "content-dna":
    "Analyze actual library scripts for repeated topics, hook patterns, lengths and CTAs. Distinguish creative frequency from performance: never say a pattern wins without verified results. Suggest original drafts.",
  trends:
    "Adapt the user-supplied trend/topic to their niche, explaining relevance and producing three fresh angles. Do not invent current trends, timestamps or momentum. This is adaptation, not live discovery.",
  competitors:
    "Compare the supplied public-post transcripts or observations. Identify themes, cadence only if dates are given, and content gaps. Never claim to fetch a profile or invent metrics.",
  experiments:
    "Create A/B/C variants changing just one creative variable. Explain the hypothesis and how to compare results. If actual comparable metrics are supplied, analyze them; otherwise there is no winner yet.",
  autopilot:
    "Prepare a reviewable weekly content batch using the supplied cadence/topics and Brain. Generate up to seven scripts. These are drafts, not published posts. Explain an approval-first schedule. Do not claim background automation is running.",
  community:
    "Group real supplied comments/questions by theme. Draft thoughtful replies and FAQ answers and two video scripts addressing recurring questions. No automatic replies are posted.",
  revenue:
    "Analyze only the supplied actual clicks, conversions and revenue. Never infer earnings from views. Explain missing data and limitations. Do not fabricate numbers or claim live account access.",
  affiliates:
    "Organize authorized products and approved links from the input. Develop honest product angles and one original promotional script; include #ad disclosure. Unknown product details must not become claims.",
  "affiliate-autopilot":
    "Prioritize supplied authorized products into a reviewable content queue. Generate up to seven product scripts with affiliate disclosure. Only compare outcomes if actual conversion/commission data is provided. No posting or revenue guarantees.",
};
