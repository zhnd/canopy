import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { queries } from "@/api";
import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useReview, useReviewedPath } from "../../navigation";

export function useService() {
  const worktree = useOpenWorktree();
  const changes = useQuery(queries.changes(worktree)).data;
  // the change under review (falls back to the first)
  const path = useReviewedPath();
  const onSelect = useReview();
  const onOpenFile = useOpenFile();
  const index = Math.max(0, changes?.findIndex((c) => c.path === path) ?? 0);
  const current = changes?.[index] ?? null;
  const count = changes?.length ?? 0;
  const go = (dir: 1 | -1) => {
    if (!changes || count < 2) return;
    onSelect(changes[(index + dir + count) % count].path);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      go(e.key === "ArrowDown" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return { worktree, changes, index, current, count, go, onOpenFile };
}
