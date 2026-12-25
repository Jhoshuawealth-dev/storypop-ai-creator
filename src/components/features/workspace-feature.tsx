import { FEATURES_UNLOCKED, planLevels } from "@/lib/catalog";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Field, Input, TextArea } from "@/components/ui/input";
import { useApp } from "@/lib/store";
import { creationError, scenesFromScript, spokenSeconds, scriptText } from "@/lib/creation-rules";
import {
  loadWorkspace,
  runWorkspace,
  saveBrain,
  removeWorkspaceEntry,
  saveWorkspaceResult,
} from "@/lib/workspace.functions";
import {
  featureKeys,
  brainSchema,
  workspaceResultSchema,
  type WorkspaceResult,
} from "@/lib/workspace-model";

type PlanLevel = "creator" | "pro" | "business";

interface FeatureDefinition {
  title: string;
  subtitle: string;
  eyebrow: string;
  minimumPlan?: PlanLevel;
  highlights: { label: string; value: string; detail: string }[];
  action: string;
}

const definitions: Record<string, FeatureDefinition> = {
  clips: {
    title: "Storypop Clips",
    subtitle: "Turn one long video into a set of short-form moments.",
    eyebrow: "CREATE",
    highlights: [
      {
        label: "Source video",
        value: "Add a recording",
        detail: "Choose a video file to begin a clip review.",
      },
      {
        label: "Detected moments",
        value: "Review highlights",
        detail: "Pick strong moments before shaping each clip.",
      },
      {
        label: "Clip output",
        value: "Hook · captions · duration",
        detail: "Prepare platform-ready edits for export or publishing.",
      },
    ],
    action: "Analyze video",
  },
  "reverse-engineer": {
    title: "Viral Reverse Engineering",
    subtitle: "Learn from a format, then make a genuinely original version for your audience.",
    eyebrow: "CREATE",
    minimumPlan: "pro",
    highlights: [
      {
        label: "Hook",
        value: "Opening promise",
        detail: "Identify the opening device and viewer expectation.",
      },
      {
        label: "Structure",
        value: "Story beats",
        detail: "Map setup, pacing, payoff, and call to action.",
      },
      {
        label: "Original response",
        value: "Your own angle",
        detail: "Generate a fresh concept; never reproduce another creator’s work.",
      },
    ],
    action: "Analyze format",
  },
  brain: {
    title: "Storypop Brain",
    subtitle:
      "A working profile of the voice, audience, and creative choices you want Storypop to use.",
    eyebrow: "INTELLIGENCE",
    minimumPlan: "creator",
    highlights: [
      {
        label: "Niche",
        value: "Set your focus",
        detail: "Describe the subjects you create about.",
      },
      {
        label: "Audience",
        value: "Define who you reach",
        detail: "Add the people your videos are made for.",
      },
      {
        label: "Voice & style",
        value: "Make it sound like you",
        detail: "Capture tone, formats, favorite themes, and preferences.",
      },
    ],
    action: "Save Brain profile",
  },
  "content-dna": {
    title: "Content DNA",
    subtitle: "See the creative patterns worth testing across your videos.",
    eyebrow: "INTELLIGENCE",
    minimumPlan: "pro",
    highlights: [
      {
        label: "Topics",
        value: "What you talk about",
        detail: "Compare recurring topics and audience response.",
      },
      {
        label: "Hooks & CTAs",
        value: "How you begin and close",
        detail: "Review opening and closing patterns.",
      },
      {
        label: "Format & length",
        value: "The shape of your videos",
        detail: "Explore formats, characters, styles, and posting times.",
      },
    ],
    action: "Review content patterns",
  },
  trends: {
    title: "Trend-to-You",
    subtitle: "Assess emerging formats and adapt them to your niche.",
    eyebrow: "INTELLIGENCE",
    minimumPlan: "creator",
    highlights: [
      {
        label: "Trend review",
        value: "Relevance first",
        detail: "Compare platform, momentum, and fit for your audience.",
      },
      {
        label: "Why it matters",
        value: "A useful reason to act",
        detail: "Understand the creative opening, not just the trend name.",
      },
      {
        label: "Adaptation",
        value: "Make it yours",
        detail: "Draft a fresh angle instead of copying a trending post.",
      },
    ],
    action: "Adapt a trend",
  },
  competitors: {
    title: "Competitor Radar",
    subtitle: "Compare public creative patterns and find a gap for your next original video.",
    eyebrow: "INTELLIGENCE",
    minimumPlan: "pro",
    highlights: [
      {
        label: "Profiles",
        value: "Add a public profile",
        detail: "Keep a local list of accounts you want to learn from.",
      },
      {
        label: "Patterns",
        value: "Topics · format · cadence",
        detail: "Organize observations and recurring content themes.",
      },
      {
        label: "Content gaps",
        value: "Find another point of view",
        detail: "Explore questions and angles not covered in your niche.",
      },
    ],
    action: "Add profile",
  },
  experiments: {
    title: "Experiment Engine",
    subtitle: "Set up intentional tests for hooks, formats, topics, CTAs, and publishing times.",
    eyebrow: "GROWTH",
    minimumPlan: "pro",
    highlights: [
      {
        label: "Hypothesis",
        value: "What will you learn?",
        detail: "Choose one creative variable at a time.",
      },
      {
        label: "Variants",
        value: "A · B · C",
        detail: "Write alternatives to compare in your next posts.",
      },
      {
        label: "Status",
        value: "Ready to test",
        detail: "Results stay blank until you add real performance data.",
      },
    ],
    action: "Create experiment",
  },
  autopilot: {
    title: "Autopilot",
    subtitle:
      "Shape a content routine that plans, drafts, schedules, and reviews with you in control.",
    eyebrow: "GROWTH",
    minimumPlan: "pro",
    highlights: [
      {
        label: "Planning",
        value: "Choose your cadence",
        detail: "Set the weekly pace and preferred channels.",
      },
      {
        label: "Approval",
        value: "Keep control",
        detail: "Choose whether each item needs your approval.",
      },
      {
        label: "Learning",
        value: "Improve over time",
        detail: "Use verified performance when it becomes available.",
      },
    ],
    action: "Save strategy",
  },
  community: {
    title: "Community Agent",
    subtitle: "Turn recurring questions, feedback, and objections into useful content ideas.",
    eyebrow: "GROWTH",
    minimumPlan: "business",
    highlights: [
      {
        label: "Audience signals",
        value: "Questions · comments",
        detail: "Organize feedback themes you choose to add.",
      },
      {
        label: "Content ideas",
        value: "Answer what people ask",
        detail: "Turn a frequent question into an idea or script outline.",
      },
      {
        label: "Replies & FAQs",
        value: "Useful responses",
        detail: "Prepare a reply or FAQ for your review.",
      },
    ],
    action: "Add an audience question",
  },
  revenue: {
    title: "Revenue Intelligence",
    subtitle: "Bring content and commercial outcomes into one performance view.",
    eyebrow: "GROWTH",
    minimumPlan: "business",
    highlights: [
      {
        label: "Views",
        value: "Awaiting data",
        detail: "Connect a source before interpreting performance.",
      },
      {
        label: "Clicks · leads · conversions",
        value: "Awaiting data",
        detail: "No account metrics are fabricated or prefilled.",
      },
      {
        label: "Revenue",
        value: "Awaiting data",
        detail: "Track verified revenue by video, platform, and topic.",
      },
    ],
    action: "Add a revenue note",
  },
  affiliates: {
    title: "Affiliate Marketing",
    subtitle: "Organize products, content angles, links, and attribution in one workspace.",
    eyebrow: "MONETIZATION",
    minimumPlan: "business",
    highlights: [
      {
        label: "Product",
        value: "Describe the offer",
        detail: "Record the product URL and its approved affiliate link.",
      },
      {
        label: "Creative",
        value: "Angle · script · CTA",
        detail: "Prepare an original product story for review.",
      },
      {
        label: "Results",
        value: "Clicks · commission",
        detail: "Add real outcomes when they are available.",
      },
    ],
    action: "Add affiliate product",
  },
  "affiliate-autopilot": {
    title: "Affiliate Autopilot",
    subtitle: "Plan a reviewable pipeline from product ideas to measurable affiliate content.",
    eyebrow: "MONETIZATION",
    minimumPlan: "business",
    highlights: [
      {
        label: "Product queue",
        value: "Choose products",
        detail: "Prioritize items you are authorized to promote.",
      },
      {
        label: "Content pipeline",
        value: "Draft · review · schedule",
        detail: "Approve each angle, script, and post before use.",
      },
      {
        label: "Winning products",
        value: "Learn from outcomes",
        detail: "Use actual click, conversion, and commission data.",
      },
    ],
    action: "Add product to queue",
  },
};

export function WorkspaceFeature({ featureKey }: { featureKey: string }) {
  const feature = featureKeys.find((key) => key === featureKey);
  const definition = definitions[featureKey];
  const { planName, isAuthenticated, user, updateDraft, addProject, addPost } = useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<WorkspaceResult | null>(null);
  const [brainEdit, setBrainEdit] = useState<ReturnType<typeof brainSchema.parse> | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [schedule, setSchedule] = useState("");
  const [savedDrafts, setSavedDrafts] = useState<Record<string, string>>({});
  const load = useServerFn(loadWorkspace);
  const run = useServerFn(runWorkspace);
  const save = useServerFn(saveBrain);
  const remove = useServerFn(removeWorkspaceEntry);
  const saveResult = useServerFn(saveWorkspaceResult);
  const saveResultMutation = useMutation({
    mutationFn: saveResult,
    onSuccess: () => {
      setUnsaved(false);
      void invalidate();
      toast.success("Result saved to your account");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const queryKey = ["workspace", user.email, feature];
  const query = useQuery({
    queryKey,
    queryFn: () => load({ data: { feature: feature! } }),
    enabled: isAuthenticated && !!feature,
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["workspace", user.email] });
  const runMutation = useMutation({
    mutationFn: run,
    onSuccess: (data) => {
      if (!data.ok) {
        if ("unsaved" in data && data.unsaved) {
          setResult(data.unsaved);
          setUnsaved(true);
        }
        toast.error(data.error);
        return;
      }
      setUnsaved(false);
      setResult(data.result);
      setSavedDrafts({});
      void invalidate();
      toast.success("Analysis saved to your account");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const saveMutation = useMutation({
    mutationFn: save,
    onSuccess: () => {
      void invalidate();
      toast.success("Brain profile saved");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const deleteMutation = useMutation({
    mutationFn: remove,
    onSuccess: () => {
      void invalidate();
      toast.success("Saved result deleted");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  if (!definition || !feature) return null;
  const locked =
    !FEATURES_UNLOCKED &&
    !!definition.minimumPlan &&
    (planLevels[planName.toLowerCase()] ?? 0) < (planLevels[definition.minimumPlan] ?? 0);
  const brain = brainEdit ??
    query.data?.brain ?? { niche: "", audience: "", tone: "", banned_words: "", guidance: "" };
  const updateBrain = (key: keyof typeof brain, value: string) =>
    setBrainEdit({ ...brain, [key]: value });
  const draftScript = (draft: WorkspaceResult["drafts"][number]) => ({
    hook: draft.hook,
    body: draft.body,
    cta: draft.cta,
  });
  const saveDraft = (draft: WorkspaceResult["drafts"][number], key: string) => {
    const id = crypto.randomUUID();
    const script = draftScript(draft);
    addProject({
      id,
      title: draft.title,
      script,
      scenes: scenesFromScript(script),
      status: "draft",
      createdAt: new Date().toISOString(),
      durationSeconds: Math.max(30, spokenSeconds(scriptText(script))),
    });
    setSavedDrafts((prev) => ({ ...prev, [key]: id }));
    toast.success("Draft added to Projects");
    return id;
  };
  return (
    <AppShell title={definition.title}>
      <div className="mx-auto max-w-3xl space-y-5 pb-12 pt-6">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          {definition.eyebrow}
        </p>
        <h1 className="font-display text-2xl font-extrabold">{definition.title}</h1>
        <p className="text-sm text-muted-foreground">{definition.subtitle}</p>
        {!isAuthenticated ? (
          <section className="rounded-2xl bg-card p-5 shadow-card">
            <p>Sign in to analyze and save results to your private account.</p>
            <Link to="/login">
              <Button className="mt-3">Sign in</Button>
            </Link>
          </section>
        ) : locked ? (
          <Link to="/subscription">
            <Button>Upgrade to use this workspace</Button>
          </Link>
        ) : (
          <>
            {query.isError && (
              <div role="alert" className="rounded-xl bg-muted p-4">
                <p>Could not load saved results.</p>
                <Button variant="outline" onClick={() => void query.refetch()}>
                  Retry loading
                </Button>
              </div>
            )}
            {feature === "brain" ? (
              <section className="space-y-4 rounded-2xl bg-card p-5 shadow-card">
                <p className="text-sm text-muted-foreground">
                  Saved preferences guide script writing, scene direction, captions and all
                  intelligence actions.
                </p>
                {(["niche", "audience", "tone", "banned_words", "guidance"] as const).map((key) => (
                  <Field
                    key={key}
                    label={
                      {
                        niche: "Niche",
                        audience: "Audience",
                        tone: "Tone & voice",
                        banned_words: "Words to avoid",
                        guidance: "Creative guidance",
                      }[key]
                    }
                  >
                    <TextArea
                      aria-label={
                        {
                          niche: "Niche",
                          audience: "Audience",
                          tone: "Tone & voice",
                          banned_words: "Words to avoid",
                          guidance: "Creative guidance",
                        }[key]
                      }
                      value={brain[key]}
                      onChange={(e) => updateBrain(key, e.target.value)}
                      maxLength={
                        key === "guidance"
                          ? 3000
                          : key === "banned_words"
                            ? 1000
                            : key === "audience"
                              ? 500
                              : key === "niche"
                                ? 300
                                : 200
                      }
                    />
                  </Field>
                ))}
                <Button
                  fullWidth
                  loading={saveMutation.isPending}
                  disabled={query.isLoading}
                  onClick={() => saveMutation.mutate({ data: brain })}
                >
                  Save Brain profile
                </Button>
              </section>
            ) : (
              <section className="space-y-3 rounded-2xl bg-card p-5 shadow-card">
                <Field
                  label={
                    feature === "reverse-engineer"
                      ? "Transcript and optional source link"
                      : feature === "community"
                        ? "Audience comments or questions"
                        : feature === "autopilot"
                          ? "Weekly cadence, channels and topics"
                          : feature === "trends"
                            ? "Trend or topic to adapt"
                            : feature === "competitors"
                              ? "Competitor post details or transcripts"
                              : feature === "revenue"
                                ? "Actual clicks, conversions and revenue"
                                : feature === "affiliates" || feature === "affiliate-autopilot"
                                  ? "Authorized products, details and affiliate links"
                                  : feature === "experiments"
                                    ? "Hypothesis and actual results (if available)"
                                    : "Analysis instructions (optional)"
                  }
                >
                  <TextArea
                    aria-label="Workspace input"
                    rows={5}
                    maxLength={12000}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      feature === "content-dna"
                        ? "Analyze my saved projects and suggest what to try next…"
                        : "Add the source details you want AI to analyze…"
                    }
                  />
                </Field>
                <p className="text-xs text-muted-foreground">
                  {feature === "content-dna"
                    ? "Uses a sample of up to 40 saved projects and posts. Patterns are not performance guarantees."
                    : feature === "autopilot" || feature === "affiliate-autopilot"
                      ? "Runs when you request it. Drafts require your approval; nothing is automatically posted."
                      : feature === "reverse-engineer" ||
                          feature === "competitors" ||
                          feature === "trends"
                        ? "Analyzes supplied information. Social links are references, not automatic scraping or live trend discovery."
                        : "Uses your real input and saved Brain. No metrics or account connections are fabricated."}
                </p>
                <Button
                  fullWidth
                  loading={runMutation.isPending}
                  disabled={
                    query.isLoading || (feature !== "content-dna" && input.trim().length < 10)
                  }
                  onClick={() => runMutation.mutate({ data: { feature, input } })}
                >
                  <Sparkles className="h-4 w-4" />
                  {runMutation.isPending ? "Analyzing and saving…" : definition.action}
                </Button>
                {(feature === "affiliates" || feature === "affiliate-autopilot") && (
                  <Link
                    to="/tools/affiliate-to-video"
                    className="block text-sm font-bold text-primary"
                  >
                    Analyze a product page from its link
                  </Link>
                )}
              </section>
            )}
            {result && (
              <section
                className="space-y-4 rounded-2xl bg-card p-5 shadow-card"
                aria-label="AI results"
              >
                {unsaved && (
                  <div role="alert">
                    <p>This result has not been saved yet.</p>
                    <Button
                      variant="outline"
                      loading={saveResultMutation.isPending}
                      onClick={() =>
                        saveResultMutation.mutate({ data: { feature, input, result } })
                      }
                    >
                      Retry saving result
                    </Button>
                  </div>
                )}
                <h2 className="font-display text-xl font-bold">{result.title}</h2>
                <p className="whitespace-pre-wrap text-sm">{result.summary}</p>
                {result.sections.map((section, i) => (
                  <div key={i}>
                    <h3 className="font-bold text-primary">{section.heading}</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                      {section.points.map((point, j) => (
                        <li key={j}>{point}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                {result.variants.map((variant, i) => (
                  <article key={i} className="rounded-xl bg-primary-soft p-4">
                    <h3 className="font-bold">{variant.label}</h3>
                    <p className="mt-2 text-sm">{variant.hook}</p>
                    <p className="mt-2 text-sm">{variant.caption}</p>
                    <p className="mt-2 text-sm">{variant.cta}</p>
                  </article>
                ))}
                {result.drafts.length > 0 && (
                  <Field label="Optional calendar date and time">
                    <Input
                      aria-label="Calendar date and time"
                      type="datetime-local"
                      value={schedule}
                      onChange={(e) => setSchedule(e.target.value)}
                    />
                  </Field>
                )}
                {result.drafts.map((draft, i) => (
                  <article key={i} className="space-y-3 rounded-xl border border-border p-4">
                    <h3 className="font-bold">{draft.title}</h3>
                    <p className="text-sm">
                      <b>Hook:</b> {draft.hook}
                    </p>
                    <p className="whitespace-pre-wrap text-sm">{draft.body}</p>
                    <p className="text-sm">
                      <b>CTA:</b> {draft.cta}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        disabled={!!savedDrafts[String(i)]}
                        onClick={() => saveDraft(draft, String(i))}
                      >
                        {savedDrafts[String(i)] ? "Saved to Projects" : "Save draft"}
                      </Button>
                      <Button
                        onClick={() => {
                          const script = draftScript(draft);
                          updateDraft({
                            idea: draft.title,
                            topic: draft.title,
                            script,
                            scenes: scenesFromScript(script),
                            duration: Math.max(30, spokenSeconds(scriptText(script))),
                          });
                          navigate({ to: "/create/script" });
                        }}
                      >
                        Use this script
                      </Button>
                      <Button
                        variant="outline"
                        disabled={!schedule || !!savedDrafts[`calendar-${i}`]}
                        onClick={() => {
                          const date = new Date(schedule);
                          if (!Number.isFinite(date.getTime()) || date <= new Date()) {
                            toast.error("Choose a future calendar time.");
                            return;
                          }
                          const id = savedDrafts[String(i)] ?? saveDraft(draft, String(i));
                          addPost({
                            id: crypto.randomUUID(),
                            projectId: id,
                            title: draft.title,
                            date: schedule.slice(0, 10),
                            time: schedule.slice(11, 16),
                            platform: "TikTok",
                            status: "draft",
                            delivery: "manual",
                            description: draft.body,
                          });
                          setSavedDrafts((prev) => ({ ...prev, [`calendar-${i}`]: id }));
                          toast.success("Calendar draft added for your review");
                        }}
                      >
                        Add calendar draft
                      </Button>
                    </div>
                  </article>
                ))}
              </section>
            )}
            {feature !== "brain" && (
              <section className="space-y-3">
                <h2 className="font-bold">Saved history</h2>
                <p className="text-xs text-muted-foreground">
                  Latest 20 analyses in your account. Saved drafts also appear in Projects.
                </p>
                {query.isLoading ? (
                  <p role="status">Loading saved results…</p>
                ) : !query.data?.entries.length ? (
                  <p className="text-sm text-muted-foreground">No saved analyses yet.</p>
                ) : (
                  query.data.entries.map((entry) => {
                    const parsed = workspaceResultSchema.safeParse(entry.result);
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center gap-3 rounded-xl bg-card p-3 shadow-card"
                      >
                        <button
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            if (parsed.success) {
                              setUnsaved(false);
                              setInput(entry.input);
                              setResult(parsed.data);
                              setSavedDrafts({});
                            }
                          }}
                        >
                          <span className="block truncate font-bold">
                            {parsed.success ? parsed.data.title : "Saved analysis"}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(entry.created_at).toLocaleDateString()}
                          </span>
                        </button>
                        <Button
                          variant="ghost"
                          aria-label="Delete saved analysis"
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate({ data: { id: entry.id } })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })
                )}
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
