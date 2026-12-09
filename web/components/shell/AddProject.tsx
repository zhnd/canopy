"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, api, keys, type Project } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Adding a repository, shared by the project switcher and the empty page.
 * The server opens the OS folder dialog (a browser can't reveal absolute
 * paths); when it can't (501: remote bind, no zenity / kdialog), `manual`
 * asks for a typed path instead.
 */
export function useAddProject(onAdded: (project: Project) => void) {
  const qc = useQueryClient();
  const [manual, setManual] = useState(false);

  const add = useMutation({
    mutationFn: (path: string) => api.addProject(path),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: keys.projects });
      setManual(false);
      onAdded(p);
      toast.success(`已添加 ${p.name}`);
    },
    onError: (e) => toast.error("添加仓库失败", { description: e.message }),
  });

  const pick = useMutation({
    mutationFn: api.pickFolder,
    onSuccess: ({ path }) => path && add.mutate(path),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 501) setManual(true);
      else toast.error("无法打开文件夹选择框", { description: e.message });
    },
  });

  const busy = pick.isPending || add.isPending;
  return {
    pick: () => pick.mutate(),
    addPath: (path: string) => add.mutate(path),
    busy,
    manual,
    /** Ask for a typed path without trying the dialog first. */
    enterPath: () => setManual(true),
    /** The add action's label for its current state. */
    label: pick.isPending ? "在弹出的窗口中选择文件夹…" : add.isPending ? "添加中…" : "添加仓库…",
  };
}

/** Typed-path fallback; its own component so a keystroke re-renders only the box. */
export function ManualPathForm({
  onSubmit,
  busy,
  className,
}: {
  onSubmit: (path: string) => void;
  busy: boolean;
  className?: string;
}) {
  const [path, setPath] = useState("");
  const value = path.trim();
  return (
    <form
      className={cn("flex gap-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (value) onSubmit(value);
      }}
    >
      <Input
        autoFocus
        value={path}
        onChange={(e) => setPath(e.target.value)}
        placeholder="仓库路径，例如 ~/code/my-repo"
        className="h-8 font-mono text-xs"
        spellCheck={false}
      />
      <Button type="submit" size="sm" disabled={!value || busy}>
        添加
      </Button>
    </form>
  );
}
