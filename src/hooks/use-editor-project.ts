import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useApp } from "@/lib/store";
import { getEditorVideo } from "@/lib/editor.functions";
export function useEditorProject() {
  const { projects, updateProject, isAuthenticated, user } = useApp();
  const [selected, setSelected] = useState("");
  useEffect(() => {
    setSelected(sessionStorage.getItem("storypop:editor-project") ?? "");
  }, []);
  const project = projects.find((p) => p.id === selected) ?? projects[0];
  const getVideo = useServerFn(getEditorVideo);
  const query = useQuery({
    queryKey: ["editor-video", user.email, project?.videoPath],
    queryFn: () => getVideo({ data: { path: project!.videoPath! } }),
    enabled: isAuthenticated && !!project?.videoPath,
  });
  return {
    project,
    updateProject,
    videoUrl: query.data?.url ?? (project?.videoPath ? null : (project?.videoUrl ?? null)),
    videoError: query.isError,
    retryVideo: query.refetch,
  };
}
