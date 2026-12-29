import { SavedClip } from "@/components/studio/saved-clip";
import { MediaPanel } from "@/components/studio/media-panel";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { VideoPreviewPlayer } from "@/components/ui/video-player";
import { TextArea } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { useEditorProject } from "@/hooks/use-editor-project";
import { useApp } from "@/lib/store";
import type { Scene } from "@/lib/catalog";
export const Route = createFileRoute("/editor/")({
  head: pageHead(
    "Video Editor",
    "Review your MP4 and revise its script and storyboard for the next render.",
  ),
  component: Editor,
});
function Editor() {
  const { project, updateProject, videoUrl } = useEditorProject();
  const { updateDraft } = useApp();
  const navigate = useNavigate();
  const [history, setHistory] = useState<Scene[][]>([]);
  const [future, setFuture] = useState<Scene[][]>([]);
  const scenes = project?.scenes ?? [];
  const change = (next: Scene[]) => {
    if (!project) return;
    setHistory((prev) => [...prev, scenes]);
    setFuture([]);
    updateProject(project.id, { scenes: next });
  };
  return (
    <FlowShell
      title="Editor"
      backTo="/projects"
      right={
        <Link to="/editor/export" className="font-bold text-primary">
          Export
        </Link>
      }
    >
      <p className="mt-4 text-sm text-muted-foreground">
        {project?.title ?? "No project selected"}. Script and storyboard changes are saved, but do
        not alter the existing MP4. Generate a new version to apply them.
      </p>
      {videoUrl ? (
        <VideoPreviewPlayer
          src={videoUrl}
          durationSeconds={project?.durationSeconds ?? 30}
          className="mt-4 aspect-[9/16] w-full"
        />
      ) : (
        <p className="mt-4 rounded-xl bg-card p-5">No rendered video is ready for this project.</p>
      )}
      <div className="mt-4 flex gap-3">
        <Button
          variant="outline"
          disabled={!history.length || !project}
          onClick={() => {
            const previous = history[history.length - 1];
            if (previous && project) {
              setFuture((prev) => [...prev, scenes]);
              setHistory((prev) => prev.slice(0, -1));
              updateProject(project.id, { scenes: previous });
            }
          }}
        >
          Undo scene edit
        </Button>
        <Button
          variant="outline"
          disabled={!future.length || !project}
          onClick={() => {
            const next = future[future.length - 1];
            if (next && project) {
              setHistory((prev) => [...prev, scenes]);
              setFuture((prev) => prev.slice(0, -1));
              updateProject(project.id, { scenes: next });
            }
          }}
        >
          Redo scene edit
        </Button>
      </div>
      {project?.videoPath && <><h2 className="mt-5 font-bold">Transcript-based cut</h2><p className="mt-1 text-xs text-muted-foreground">Use the timed subtitles to choose a range, then render a real trimmed MP4 below. Rewriting script words requires a new voice render.</p><MediaPanel kind="trim" itemKey={`${project.id}:trim`} sourcePath={project.videoPath} duration={Math.min(600,project.durationSeconds)} /></>}
      <h1 className="mt-6 font-display text-xl font-bold">Storyboard</h1>
      {scenes.map((scene, i) => (
        <section key={scene.id} className="mt-3 rounded-2xl bg-card p-4 shadow-card">
          <h2 className="font-bold">
            {i + 1}. {scene.title}
          </h2>
          {scene.brollPath && <SavedClip path={scene.brollPath} />}
          <MediaPanel itemKey={`${project?.id??'editor'}:${scene.id}`} initialPrompt={scene.description} duration={scene.durationSeconds} onUse={(path,seconds)=>change(scenes.map(s=>s.id===scene.id?{...s,brollPath:path,brollSeconds:seconds}:s))} />
          <TextArea
            aria-label={`Scene ${i + 1} direction`}
            className="mt-2"
            value={scene.description}
            onChange={(e) =>
              change(
                scenes.map((s) => (s.id === scene.id ? { ...s, description: e.target.value } : s)),
              )
            }
          />
          <Button variant="ghost" onClick={() => change(scenes.filter((s) => s.id !== scene.id))}>
            Remove scene
          </Button>
        </section>
      ))}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/editor/captions">
          <Button fullWidth variant="outline">
            Caption & hashtags
          </Button>
        </Link>
        <Link to="/editor/audio">
          <Button fullWidth variant="outline">
            Voice preferences
          </Button>
        </Link>
        <Link to="/editor/scenes">
          <Button fullWidth variant="outline">
            Character choice
          </Button>
        </Link>
        <Link to="/editor/ai">
          <Button fullWidth variant="outline">
            Revise with AI
          </Button>
        </Link>
      </div>
      <Button
        fullWidth
        className="mt-4"
        disabled={!project?.script}
        onClick={() => {
          if (project?.script) {
            updateDraft({
              idea: project.title,
              script: project.script,
              scenes,
              characterId: project.characterId ?? "",
              voiceId: project.voiceId ?? "",
              duration: project.durationSeconds,
            });
            navigate({ to: "/create/script" });
          }
        }}
      >
        Review changes for new render
      </Button>
      <Link to="/publish" className="mt-3 block">
        <Button fullWidth variant="outline">
          Prepare publishing details
        </Button>
      </Link>
    </FlowShell>
  );
}
