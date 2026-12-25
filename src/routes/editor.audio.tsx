import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { kokoroVoices } from "@/lib/fal-models";
import { useEditorProject } from "@/hooks/use-editor-project";
export const Route = createFileRoute("/editor/audio")({
  head: pageHead("Audio Preferences", "Save voice preferences for your next video render."),
  component: AudioEditor,
});
function AudioEditor() {
  const { project, updateProject, videoUrl } = useEditorProject();
  const [voice, setVoice] = useState<string | null>(null);
  const [volume, setVolume] = useState<number | null>(null);
  const selectedVoice = voice ?? project?.voiceId ?? "af_heart";
  const selectedVolume = volume ?? project?.audioSettings?.voiceVolume ?? 100;
  return (
    <FlowShell title="Audio Preferences" backTo="/editor">
      <p className="mt-5 text-sm text-muted-foreground">
        Save the voice for your next render. Volume below controls this preview only. No music or
        sound-effect tracks are included or mixed into your MP4.
      </p>
      {videoUrl && (
        <video
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          className="mt-4 w-full rounded-2xl"
          ref={(element) => {
            if (element) element.volume = selectedVolume / 100;
          }}
        />
      )}
      <label className="mt-5 block font-bold">
        Preview volume: {selectedVolume}%
        <input
          aria-label="Preview volume"
          className="mt-3 w-full accent-primary"
          type="range"
          min={0}
          max={100}
          value={selectedVolume}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </label>
      <p className="mt-5 font-bold">Voice for next render</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {kokoroVoices.map((v) => (
          <button
            key={v.id}
            onClick={() => setVoice(v.id)}
            aria-pressed={selectedVoice === v.id}
            className={`rounded-xl p-3 text-sm font-bold ${selectedVoice === v.id ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}
          >
            {v.name} · {v.style}
          </button>
        ))}
      </div>
      <Button
        fullWidth
        className="mt-6"
        disabled={!project}
        onClick={() => {
          if (project) {
            updateProject(project.id, {
              voiceId: selectedVoice,
              audioSettings: { voiceVolume: selectedVolume },
            });
            toast.success("Voice preference saved. Regenerate to apply it.");
          }
        }}
      >
        Save preferences
      </Button>
    </FlowShell>
  );
}
