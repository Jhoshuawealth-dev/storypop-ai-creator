import { SavedClip } from "@/components/studio/saved-clip";
import { MediaPanel } from "@/components/studio/media-panel";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { regenerateScene } from "@/lib/scene.functions";
import { creationError, scriptText } from "@/lib/creation-rules";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-ring";
import { pageHead } from "@/lib/seo";
import { useApp } from "@/lib/store";
import { formatDuration } from "@/lib/catalog";
import {HookPreviews} from '@/components/studio/hook-previews';
import {hookPreviewEstimate} from '@/lib/hook-preview-rules';

export const Route = createFileRoute("/create/scenes")({
  head: pageHead("Scene Planner", "Plan and arrange the scenes of your video."),
  component: ScenePlanner,
});

function ScenePlanner() {
  const navigate = useNavigate();
  const { draft, updateDraft } = useApp();
  const scenes = draft.scenes;
  const [preview, setPreview] = useState<string | null>(null);
  const renderKey = draft.studioId ?? "active-draft";
  const activeScene = scenes.find((s) => s.id === preview);
  const hookScene=scenes.find(s=>/hook/i.test(s.title))??scenes[0];
  const rewrite = useServerFn(regenerateScene);
  const mutation = useMutation({
    mutationFn: rewrite,
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      updateDraft({
        scenes: draft.scenes.map((s) => (s.id === result.scene.id ? result.scene : s)),
      });
      toast.success("Scene direction regenerated");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const total = scenes.reduce((sum, s) => sum + s.durationSeconds, 0);

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= scenes.length) return;
    const next = [...scenes];
    const a = next[index]!;
    next[index] = next[target]!;
    next[target] = a;
    updateDraft({ scenes: next });
  };

  const remove = (id: string) => {
    updateDraft({ scenes: scenes.filter((s) => s.id !== id) });
    toast.success("Scene deleted");
  };

  const add = () => {
    updateDraft({
      scenes: [
        ...scenes,
        {
          id: `s${Date.now()}`,
          title: "New Scene",
          durationSeconds: 6,
          description: "Describe what happens in this scene.",
        },
      ],
    });
  };

  return (
    <FlowShell title="Scene Planner" backTo="/create/script">
      <ProgressBar value={4 / 7} className="mt-4" />
      <div className="mt-5 flex items-baseline justify-between">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Your scenes
        </h1>
        <span className="text-sm font-bold text-primary">{formatDuration(total)} total</span>
      </div>

      <label className="mt-4 flex items-start gap-2 rounded-xl bg-primary-soft p-3 text-xs text-primary"><input type="checkbox" className="mt-0.5 accent-primary" checked={draft.automaticHookPreviews!==false} onChange={e=>updateDraft({automaticHookPreviews:e.target.checked})}/>Automatically create Male &amp; Female talking previews when I open the Hook scene. Estimated pair: ${hookPreviewEstimate(draft.script.hook).toFixed(2)}. Uses fal.ai funds; unchanged hooks reuse saved videos.</label>

      <div className="mt-5 space-y-3">
        {scenes.map((scene, i) => (
          <article key={scene.id} className="rounded-2xl bg-card p-4 shadow-card">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft font-display text-sm font-extrabold text-primary">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-bold text-foreground">
                    Scene {i + 1} — {scene.title}
                  </p>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                    {formatDuration(scene.durationSeconds)}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-snug text-muted-foreground">
                  {scene.description}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3">
              <button
                onClick={() => setPreview(scene.id)}
                className="rounded-full px-3 py-1.5 text-xs font-bold text-primary"
              >
                Preview scene
              </button>
              <button
                disabled={mutation.isPending}
                onClick={() =>
                  mutation.mutate({ data: { scene, script: scriptText(draft.script) } })
                }
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Regenerate
              </button>
              <span className="flex-1" />
              <button
                onClick={() => move(i, -1)}
                aria-label="Move scene up"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-primary-soft hover:text-primary"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                onClick={() => move(i, 1)}
                aria-label="Move scene down"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-primary-soft hover:text-primary"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                onClick={() => remove(scene.id)}
                aria-label="Delete scene"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        ))}
      </div>

      <Dialog
        open={!!activeScene}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto rounded-2xl">
          <DialogTitle>{activeScene?.title} — scene preview</DialogTitle>
          <DialogDescription>
            {activeScene?.id===hookScene?.id?'Review two talking-presenter videos speaking your hook. New hook previews use fal.ai funds automatically when enabled.':'Review your scene direction below, then generate B-roll footage to play.'}
          </DialogDescription>
          {activeScene?.id===hookScene?.id?<HookPreviews key={draft.script.hook} hook={draft.script.hook}/>:<div className="grid aspect-video place-items-center rounded-xl border-2 border-dashed border-primary-light bg-primary-soft p-5 text-center font-bold text-primary">
            {activeScene?.title}
            <br />
            {activeScene?.durationSeconds}s
          </div>}
          {activeScene?.brollPath && <SavedClip path={activeScene.brollPath} />}
          {activeScene && <MediaPanel key={activeScene.id} itemKey={`${renderKey}:${activeScene.id}`} initialPrompt={activeScene.description} duration={activeScene.durationSeconds} ratio={draft.ratio} onUse={(path,seconds)=>{updateDraft({scenes:draft.scenes.map(s=>s.id===activeScene.id?{...s,brollPath:path,brollSeconds:seconds}:s)});toast.success("B-roll attached to scene");}} />}
          <h3 className="font-bold">Voiceover</h3>
          <p className="whitespace-pre-wrap text-sm">
            {activeScene?.voiceover || "No dialogue assigned."}
          </p>
          <h3 className="font-bold">Camera, lighting & action</h3>
          <p className="text-sm">{activeScene?.description}</p>
          <Button
            loading={mutation.isPending}
            onClick={() => {
              if (activeScene)
                mutation.mutate({ data: { scene: activeScene, script: scriptText(draft.script) } });
            }}
          >
            Regenerate direction
          </Button>
        </DialogContent>
      </Dialog>
      <button
        onClick={add}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary-light py-4 text-sm font-bold text-primary transition-colors hover:bg-primary-soft"
      >
        <Plus className="h-4 w-4" /> Add Scene
      </button>

      {scenes.filter(s=>s.brollPath).length>=2 && <MediaPanel kind="compose" itemKey={`${renderKey}:sequence`} paths={scenes.flatMap(s=>s.brollPath?[s.brollPath]:[])} durations={scenes.filter(s=>s.brollPath).map(s=>s.brollSeconds??Math.min(15,Math.max(2,s.durationSeconds)))} />}
      <Button
        size="lg"
        fullWidth
        className="mt-6"
        onClick={() => navigate({ to: "/create/character" })}
      >
        Continue
      </Button>
    </FlowShell>
  );
}
