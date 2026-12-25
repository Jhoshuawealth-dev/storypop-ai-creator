import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { writeScript } from "@/lib/script.functions";
import { useEditorProject } from "@/hooks/use-editor-project";
import { creationError, scenesFromScript, spokenSeconds, scriptText } from "@/lib/creation-rules";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { suggestedCommands } from "@/lib/catalog";
import { Thumb } from "@/components/ui/avatar";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/editor/ai")({
  head: pageHead("AI Editor", "Revise your script with AI in your video."),
  component: AiEditor,
});

function AiEditor() {
  const { draft, updateDraft } = useApp();
  const { project, updateProject } = useEditorProject();
  const navigate = useNavigate();
  const write = useServerFn(writeScript);
  const mutation = useMutation({
    mutationFn: write,
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const scenes = scenesFromScript(result.script);
      if (project) updateProject(project.id, { script: result.script, scenes });
      updateDraft({
        script: result.script,
        scenes,
        idea: project?.title ?? draft.idea,
        duration: Math.max(30, spokenSeconds(scriptText(result.script))),
      });
      toast.success("Revised script saved. Generate again to update the video.");
      navigate({ to: "/create/script" });
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const [prompt, setPrompt] = useState("");
  const loading = mutation.isPending;

  const apply = () => {
    if (!prompt.trim()) {
      toast.error("Describe the change you want first.");
      return;
    }
    const current = project?.script ?? draft.script;
    if (!scriptText(current).trim()) {
      toast.error("Create a script first.");
      return;
    }
    mutation.mutate({
      data: {
        idea: project?.title ?? draft.idea,
        current,
        instruction: prompt,
        duration: project?.durationSeconds ?? draft.duration,
        audience: draft.audience,
        tone: draft.tone,
        platform: draft.platform,
        cta: draft.cta,
        monetizationSafe: draft.monetizationSafe !== false,
      },
    });
  };

  return (
    <FlowShell title="AI Editor" backTo="/editor">
      <div className="mt-4 overflow-hidden rounded-3xl shadow-card">
        <Thumb
          {...(project?.thumb ? { src: project.thumb } : {})}
          alt="Current video"
          className="aspect-video w-full"
        />
      </div>

      <h1 className="mt-6 font-display text-2xl font-extrabold tracking-tight text-foreground">
        Revise your script with AI
      </h1>
      <p className="mt-1.5 text-[15px] text-muted-foreground">
        AI revises the script and storyboard. Your existing MP4 stays unchanged until you generate a
        new video.
      </p>

      <TextArea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Make this video more energetic..."
        className="mt-4 min-h-28"
      />

      <p className="mt-5 text-sm font-bold text-foreground">Try also</p>
      <div className="mt-2.5 space-y-2">
        {suggestedCommands.map((c: string) => (
          <button
            key={c}
            onClick={() => setPrompt(c)}
            className="flex w-full items-center gap-2.5 rounded-2xl bg-card p-3.5 text-left text-sm font-semibold text-foreground shadow-card transition-transform active:scale-[0.99]"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            {c}
          </button>
        ))}
      </div>

      <Button size="lg" fullWidth className="mt-6" onClick={apply} loading={loading}>
        {loading ? "Revising script…" : "Revise script"}
      </Button>
    </FlowShell>
  );
}
