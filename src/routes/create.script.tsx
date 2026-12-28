import { StudioActionPanel } from "@/components/studio/action-panel";
import { scenesFromScript, spokenSeconds, scriptText, wordsIn } from "@/lib/creation-rules";
import { creationError } from "@/lib/creation-rules";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { writeScript } from "@/lib/script.functions";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { checkScript } from "@/lib/monetization-safe";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress-ring";
import { pageHead } from "@/lib/seo";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/create/script")({
  head: pageHead("AI Script", "Review and refine your AI-generated script."),
  component: ScriptScreen,
});

const refinements = [
  "Make Longer",
  "Extend (+30s)",
  "Make Shorter",
  "Make Funnier",
  "Make More Persuasive",
  "Strengthen Hook",
];

function ScriptScreen() {
  const navigate = useNavigate();
  const { draft, updateDraft } = useApp();
  const [tab, setTab] = useState<"script" | "hook" | "cta">("script");
  const [instruction, setInstruction] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const safeOn = draft.monetizationSafe !== false;
  const issues = checkScript(draft.script);

  const write = useServerFn(writeScript);
  const refine = async (label: string) => {
    if (regenerating) return;
    setRegenerating(true);
    try {
      const r = await write({
        data: {
          idea: draft.idea,
          topic: draft.topic ?? "",
          audience: draft.audience,
          tone: draft.tone,
          platform: draft.platform,
          cta: draft.cta,
          duration: draft.duration,
          template: draft.template ?? "",
          productUrl: draft.productUrl ?? "",
          monetizationSafe: safeOn,
          ...(label === "Regenerate" ? {} : { instruction: label, current: draft.script }),
        },
      });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      updateDraft({ script: r.script, duration: Math.min(600, Math.max(30, spokenSeconds(scriptText(r.script)))) });
      toast.success(label === "Regenerate" ? "New script written" : `Applied: ${label}`);
    } catch (error) {
      toast.error(
        creationError(
          error,
          "Could not refine your script. Your script is unchanged; please try again.",
        ),
      );
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <FlowShell title="AI Script" backTo="/create/idea">
      <ProgressBar value={3 / 7} className="mt-4" />

      <p className="mt-4 text-sm font-bold text-primary">
        {wordsIn(scriptText(draft.script))} words · ~{spokenSeconds(scriptText(draft.script))}s
        spoken
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Edit any line below. Speaking pace varies; aim for at least 30 seconds.
      </p>
      <div className="mt-5 grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
        {(["script", "hook", "cta"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "h-9 rounded-full text-sm font-bold uppercase transition-all",
              tab === t ? "bg-card text-primary shadow-card" : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className={cn("mt-5 space-y-4", regenerating && "animate-pulse opacity-60")}>
        {(tab === "script" || tab === "hook") && (
          <section className="rounded-2xl bg-card p-4 shadow-card">
            <p className="text-xs font-extrabold uppercase tracking-widest text-primary">Hook</p>
            <TextArea
              aria-label="Script hook"
              value={draft.script.hook}
              onChange={(e) => updateDraft({ script: { ...draft.script, hook: e.target.value } })}
              className="mt-2 min-h-16 border-none bg-transparent px-0 text-[17px] font-bold leading-snug focus:ring-0"
            />
          </section>
        )}

        {tab === "script" && (
          <section className="rounded-2xl bg-card p-4 shadow-card">
            <p className="text-xs font-extrabold uppercase tracking-widest text-primary">
              Main Script
            </p>
            <TextArea
              aria-label="Main script"
              value={draft.script.body}
              onChange={(e) => updateDraft({ script: { ...draft.script, body: e.target.value } })}
              className="mt-2 min-h-40 border-none bg-transparent px-0 text-[15px] leading-relaxed focus:ring-0"
            />
          </section>
        )}

        {(tab === "script" || tab === "cta") && (
          <section className="rounded-2xl bg-card p-4 shadow-card">
            <p className="text-xs font-extrabold uppercase tracking-widest text-primary">
              Call to action
            </p>
            <TextArea
              aria-label="Script call to action"
              value={draft.script.cta}
              onChange={(e) => updateDraft({ script: { ...draft.script, cta: e.target.value } })}
              className="mt-2 min-h-16 border-none bg-transparent px-0 text-[15px] font-semibold leading-snug focus:ring-0"
            />
          </section>
        )}
      </div>

      <section className="mt-5 rounded-2xl bg-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-bold text-foreground">Monetization &amp; Partner Safe</p>
              <p className="text-xs text-muted-foreground">
                Avoids clickbait and repetition that platforms flag.
              </p>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={safeOn}
            aria-label="Monetization-safe mode"
            onClick={() => updateDraft({ monetizationSafe: !safeOn })}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full transition-colors",
              safeOn ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-1 h-5 w-5 rounded-full bg-card transition-all",
                safeOn ? "left-6" : "left-1",
              )}
            />
          </button>
        </div>
        {safeOn &&
          (issues.length === 0 ? (
            <p className="mt-3 rounded-xl bg-primary-soft px-3 py-2 text-xs font-semibold text-primary">
              ✓ Script passes the monetization-safe check
            </p>
          ) : (
            <ul className="mt-3 space-y-1 rounded-xl bg-muted px-3 py-2 text-xs text-foreground">
              {issues.map((i) => (
                <li key={i.kind + i.text}>
                  • {i.kind === "banned" ? `Remove flagged phrase: "${i.text}"` : i.text}
                </li>
              ))}
            </ul>
          ))}
      </section>

      <StudioActionPanel actions={['hooks','translate']} itemKey={`script:${draft.studioId??'active'}`} source={scriptText(draft.script).trim()?JSON.stringify(draft.script):""} onApply={(v,action,language)=>{updateDraft({...(action==='translate'?{voiceLanguage:language}:{}),script:action==='hooks'?{...draft.script,hook:v.hook}:{hook:v.hook,body:v.body,cta:v.cta}});toast.success(action==='hooks'?'Hook applied':'Translated script applied. Review voice language before rendering.');}} />
      <p className="mt-6 text-sm font-bold text-foreground">Refine with AI</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {refinements.map((r) => (
          <button
            key={r}
            onClick={() => refine(r)}
            className="rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-accent"
          >
            {r}
          </button>
        ))}
        <button
          onClick={() => refine("Regenerate")}
          className="flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-accent"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", regenerating && "animate-spin")} /> Regenerate
        </button>
      </div>

      <TextArea
        aria-label="Script instructions"
        className="mt-4"
        maxLength={2000}
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder="Tell AI how to change or extend your script…"
      />
      <Button
        className="mt-2"
        variant="outline"
        loading={regenerating}
        disabled={!instruction.trim()}
        onClick={() => refine(instruction)}
      >
        Apply instructions
      </Button>
      <Button
        size="lg"
        fullWidth
        className="mt-7"
        disabled={!scriptText(draft.script).trim()}
        onClick={() => {
          updateDraft({ scenes: scenesFromScript(draft.script), duration: Math.min(600, Math.max(30, spokenSeconds(scriptText(draft.script)))) });
          navigate({ to: "/create/scenes" });
        }}
      >
        Continue
      </Button>
    </FlowShell>
  );
}
