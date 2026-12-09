"use client";

import { usePathname } from "next/navigation";
import { useCallback } from "react";

import { locationString, useOpenLocation } from "@/lib/state/location";

import { savedPage } from "./session-store";

/**
 * Switch worktree (or project): back to the page it showed last, else its
 * start in the current view.
 */
export function useGoTo() {
  const pathname = usePathname();
  const open = useOpenLocation();
  return useCallback(
    (target: { project: string; worktree?: string } | null) => {
      if (!target) return open("/");
      const saved = savedPage(target.worktree ? { worktree: target.worktree } : { project: target.project });
      if (saved) return open(saved);
      const params: Record<string, string> = { project: target.project };
      if (target.worktree) params.worktree = target.worktree;
      open(locationString(pathname, params));
    },
    [pathname, open],
  );
}
