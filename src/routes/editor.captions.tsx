import { SubtitleStudio } from "@/components/studio/subtitle-studio";
import { useEditorProject } from "@/hooks/use-editor-project";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { generatePostCaption } from "@/lib/editor.functions";
import { creationError, scriptText } from "@/lib/creation-rules";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/editor/captions")({
  head: pageHead("Caption & Hashtags", "Generate captions and hashtags with AI."),
  component: CaptionEditor,
});

export function CaptionHashtagEditor({ backTo }: { backTo: string }) {
  const { draft, updatePost_Draft } = useApp();
  const { project, videoUrl, updateProject } = useEditorProject();
  const [source, setSource] = useState("");
  const sourceText =
    source.trim() ||
    scriptText(draft.script).trim() ||
    (project?.script ? scriptText(project.script) : "");
  const caption = draft.post.description;
  const cta = draft.post.cta;
  const [tags, setTags] = useState(draft.post.hashtags.join(" "));
  const generate = useServerFn(generatePostCaption);
  const mutation = useMutation({
    mutationFn: generate,
    onSuccess: (data) => {
      if (!data.ok) {
        toast.error(data.error);
        return;
      }
      updatePost_Draft(data.result);
      setTags(data.result.hashtags.join(" "));
      toast.success("Caption generated with AI");
    },
    onError: (error) => toast.error(creationError(error)),
  });
  const busy = mutation.isPending;

  const setCaption = (value: string) => updatePost_Draft({ description: value });
  const setCta = (value: string) => updatePost_Draft({ cta: value });
  const setHashtags = (value: string) => {
    setTags(value);
    updatePost_Draft({
      hashtags: value
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`)),
    });
  };

  const regenerate = () => {
    const text = sourceText;
    if (!text.trim()) {
      toast.error("Add a script first so AI can write an accurate caption.");
      return;
    }
    mutation.mutate({ data: { script: text, platform: draft.platform } });
  };

  const copy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copied`);
  };

  return (
    <FlowShell title="Caption & Hashtags" backTo={backTo}>
      <SubtitleStudio source={sourceText} duration={project?.durationSeconds??draft.duration} videoUrl={videoUrl} itemKey={project?.id??draft.studioId??'active'} onSave={srt=>{if(project)updateProject(project.id,{subtitleSrt:srt});toast.success('Subtitle file prepared');}} />
      <section className="mt-5 rounded-2xl bg-card p-4 shadow-card">
        <p className="text-sm font-bold">Script or video description for AI</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Uses your current script or selected project. You can supply different source text below.
        </p>
        <TextArea
          aria-label="Caption source"
          className="mt-2"
          maxLength={12000}
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="Paste your script or describe the video…"
        />
      </section>
      <section className="mt-5 rounded-2xl bg-card p-4 shadow-card">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-widest text-primary">Caption</p>
          <button
            onClick={() => copy(caption, "Caption")}
            aria-label="Copy caption"
            className="text-muted-foreground hover:text-primary"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <TextArea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Write the caption people will read under your video…"
          className="mt-2 min-h-24 border-none bg-transparent px-0 focus:ring-0"
        />
      </section>

      <section className="mt-3 rounded-2xl bg-card p-4 shadow-card">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-widest text-primary">Hashtags</p>
          <button
            onClick={() => copy(tags, "Hashtags")}
            aria-label="Copy hashtags"
            className="text-muted-foreground hover:text-primary"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <TextArea
          value={tags}
          onChange={(e) => setHashtags(e.target.value)}
          placeholder="#yourbrand #ugc"
          className="mt-2 min-h-20 border-none bg-transparent px-0 font-semibold text-primary focus:ring-0"
        />
      </section>

      <section className="mt-3 rounded-2xl bg-card p-4 shadow-card">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-widest text-primary">
            Call to action
          </p>
          <button
            onClick={() => copy(cta, "CTA")}
            aria-label="Copy call to action"
            className="text-muted-foreground hover:text-primary"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <TextArea
          value={cta}
          onChange={(e) => setCta(e.target.value)}
          placeholder="Tell viewers what to do next…"
          className="mt-2 min-h-16 border-none bg-transparent px-0 focus:ring-0"
        />
      </section>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          onClick={() => copy(`${caption}\n\n${tags}\n\n${cta}`, "Everything")}
        >
          <Copy className="h-4 w-4" /> Copy all
        </Button>
        <Button variant="outline" onClick={regenerate} loading={busy}>
          {!busy && <RefreshCw className="h-4 w-4" />} Regenerate
        </Button>
      </div>
    </FlowShell>
  );
}

function CaptionEditor() {
  return <CaptionHashtagEditor backTo="/editor" />;
}
