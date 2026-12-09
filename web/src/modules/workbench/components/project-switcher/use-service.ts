import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { api, keys, type Project } from "@/api";

import { useAddProject } from "../../hooks/use-add-project";
import { projectsQuery } from "../../projects-store";
import type { ProjectSwitcherProps } from "./types";

export function useService({ project, onProject }: ProjectSwitcherProps) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const projects = useQuery(projectsQuery);
  const current = projects.data?.find((p) => p.id === project);
  const adder = useAddProject((p) => {
    onProject(p.id);
    setOpen(false);
  });

  const remove = useMutation({
    mutationFn: (p: Project) => api.removeProject(p.id),
    onSuccess: (_, p) => {
      qc.invalidateQueries({ queryKey: keys.projects });
      if (p.id === project) onProject(null);
      toast(`已移除 ${p.name}`, { description: "只是从 Canopy 移除，磁盘上的文件不受影响" });
    },
  });

  const select = (id: string) => {
    onProject(id);
    setOpen(false);
  };

  // while typing a path, Escape gives up the path, not the whole menu
  const escapeKeyDown = (e: KeyboardEvent) => {
    if (!adder.typing) return;
    e.preventDefault();
    adder.stopTyping();
  };

  return {
    open,
    setOpen,
    projects: projects.data,
    current,
    adder,
    remove: (p: Project) => remove.mutate(p),
    select,
    escapeKeyDown,
  };
}
