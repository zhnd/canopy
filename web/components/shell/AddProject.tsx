"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderPlus, Loader2, type LucideIcon, TextCursorInput } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, api, keys, type Project } from "@/lib/api";
import { cn } from "@/lib/utils";

/** One way to add a repository, shown the same in the title bar and on the empty page. */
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
 * Adding a repository: the OS folder dialog, opened by the server (a browser
 * can't reveal absolute paths), or a typed path (remote access; also when
 * the server has no dialog, 501). Both places that add a repository render
 * `actions` and, while `typing`, the `PathForm`.
 */
export function useAddProject(onAdded: (project: Project) => void) {
  const qc = useQueryClient();
  const [typing, setTyping] = useState(false);

  const add = useMutation({
    mutationFn: (path: string) => api.addProject(path),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: keys.projects });
      setTyping(false);
      onAdded(p);
      toast.success(`已添加 ${p.name}`);
    },
    onError: (e) => toast.error("添加仓库失败", { description: e.message }),
  });

  const pick = useMutation({
    mutationFn: api.pickFolder,
    onSuccess: ({ path }) => path && add.mutate(path),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 501) {
        setTyping(true);
        toast("这里打不开系统窗口", { description: "请输入仓库路径" });
      } else toast.error("无法打开文件夹选择框", { description: e.message });
    },
  });

  const busy = pick.isPending || add.isPending;
  const adding = add.isPending ? "添加中…" : null;
  const actions: AddAction[] = [
    {
      key: "pick",
      icon: FolderPlus,
      label: "添加仓库…",
      hint: pick.isPending ? "在弹出的窗口中选择…" : ((!typing && adding) || "在系统窗口里选择文件夹"),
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
      hint: (typing && adding) || "远程访问时用这个",
      pending: typing && add.isPending,
      disabled: busy,
      run: () => setTyping(true),
    },
  ];

  return { actions, typing, busy, addPath: (path: string) => add.mutate(path), stopTyping: () => setTyping(false) };
}

/** The action's icon, a spinner while it waits. */
export function AddActionIcon({ action, className }: { action: AddAction; className?: string }) {
  const Icon = action.pending ? Loader2 : action.icon;
  return <Icon className={cn("size-4 shrink-0", action.pending && "animate-spin", className)} strokeWidth={1.75} />;
}

/** Typed path; its own component so a keystroke re-renders only the box. Escape gives up. */
export function PathForm({
  onSubmit,
  onCancel,
  busy,
  className,
}: {
  onSubmit: (path: string) => void;
  onCancel: () => void;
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
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          onCancel();
        }}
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
