import { useMutation } from "@tanstack/react-query";
import { FolderPlus, type LucideIcon, TextCursorInput } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { api } from "@/api";

import { type ProjectEntry, projectId, useProjects } from "../projects-store";

/** One way to add a project (a git repository or a plain folder), shown the same in the title bar and on the empty page. */
export type AddAction = {
  key: "pick" | "path";
  icon: LucideIcon;
  /** Never changes with the state, so the row keeps its size. */
  label: string;
  /** What the action does, or what it is waiting for. */
  hint: string;
  pending: boolean;
  disabled: boolean;
  run: () => void;
};

/**
 * Adding a repository: the system's folder dialog, or a typed (pasted) path.
 * Both places that add a repository render `actions` and, while `typing`,
 * the `PathForm`.
 */
export function useAddProject(onAdded: (project: ProjectEntry) => void) {
  const [typing, setTyping] = useState(false);

  const add = useMutation({
    // the app checks the folder and finds its repository (or takes the folder itself); the page keeps the list
    mutationFn: (path: string) => api.project(path),
    onSuccess: (p) => {
      useProjects.getState().add(p.path);
      setTyping(false);
      onAdded({ id: projectId(p.path), path: p.path, name: p.name, git: p.git, error: null });
      toast.success(`已添加 ${p.name}`);
    },
    onError: (e) => toast.error("添加项目失败", { description: e.message }),
  });

  const pick = useMutation({
    mutationFn: api.pickFolder,
    onSuccess: (path) => path && add.mutate(path),
    onError: (e) => toast.error("无法打开文件夹选择框", { description: e.message }),
  });

  const busy = pick.isPending || add.isPending;
  const adding = add.isPending ? "添加中…" : null;
  const actions: AddAction[] = [
    {
      key: "pick",
      icon: FolderPlus,
      label: "添加项目…",
      hint: pick.isPending ? "在弹出的窗口中选择…" : (!typing && adding) || "在系统窗口里选择文件夹",
      pending: pick.isPending || (!typing && add.isPending),
      disabled: busy,
      run: () => {
        setTyping(false);
        pick.mutate();
      },
    },
    {
      key: "path",
      icon: TextCursorInput,
      label: "输入路径…",
      hint: (typing && adding) || "粘贴或输入 git 仓库或任意文件夹的路径",
      pending: typing && add.isPending,
      disabled: busy,
      run: () => setTyping(true),
    },
  ];

  return { actions, typing, busy, addPath: (path: string) => add.mutate(path), stopTyping: () => setTyping(false) };
}

export type AddProject = ReturnType<typeof useAddProject>;
