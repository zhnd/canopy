"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";

import { savedPage } from "./session-store";

/**
 * Switch worktree (or project): back to the page it showed last, else its
 * start in the current view. A switch is a history entry.
 */
export function useGoTo() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (target: { project: string; worktree?: string } | null) => {
      if (!target) return router.push("/", { scroll: false });
      const saved = savedPage(target.worktree ? { worktree: target.worktree } : { project: target.project });
      if (saved) return router.push(saved, { scroll: false });
      const params = new URLSearchParams({
        project: target.project,
        ...(target.worktree ? { worktree: target.worktree } : {}),
      });
      router.push(`${pathname}?${params}`, { scroll: false });
    },
    [router, pathname],
  );
}
