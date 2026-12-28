import { MediaPanel } from "@/components/studio/media-panel";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { useEditorProject } from "@/hooks/use-editor-project";
export const Route = createFileRoute("/editor/export")({
  head: pageHead("Export Video", "Download your generated MP4 at its original resolution."),
  component: ExportScreen,
});
function ExportScreen() {
  const { project, videoUrl, videoError, retryVideo } = useEditorProject();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    if (!videoUrl) return;
    setBusy(true);
    try {
      const response = await fetch(videoUrl);
      if (!response.ok) throw new Error("Download failed.");
      const file = await response.blob();
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${(project?.title ?? "Storypop-video").replace(/[^a-zA-Z0-9_-]/g, "-")}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast.success("Video download started");
    } catch {
      toast.error("Could not download the video. Please retry.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <FlowShell title="Export" backTo="/editor">
      <section className="mt-6 space-y-4 rounded-2xl bg-card p-5 shadow-card">
        <h1 className="font-display text-xl font-bold">Download your video</h1>
        <p className="text-sm text-muted-foreground">
          Downloads the actual generated MP4 at its original quality and shape. Saved script, scene
          and voice changes require a new render; they do not change this existing file.
        </p>
        {!videoUrl && (
          <p className="text-sm">No downloadable video is ready. Generate a video first.</p>
        )}
        {videoError && (
          <Button variant="outline" onClick={() => void retryVideo()}>
            Retry video link
          </Button>
        )}
        <Button fullWidth loading={busy} disabled={!videoUrl} onClick={() => void download()}>
          Download MP4
        </Button>
        <Link to="/publish" className="block text-sm font-bold text-primary">
          Prepare publishing details
        </Link>
      </section>
      {project?.videoPath && <MediaPanel kind="resize" itemKey={`${project.id}:resize`} sourcePath={project.videoPath} duration={project.durationSeconds} />}
      {project?.scenes?.filter(s=>s.brollPath).length && project.scenes.filter(s=>s.brollPath).length>=2 ? <MediaPanel kind="compose" itemKey={`${project.id}:sequence`} paths={project.scenes.flatMap(s=>s.brollPath?[s.brollPath]:[])} durations={project.scenes.filter(s=>s.brollPath).map(s=>s.brollSeconds??Math.min(15,s.durationSeconds))} /> : null}
    </FlowShell>
  );
}
