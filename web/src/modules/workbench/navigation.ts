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
    (target: { project: string; wt?: string } | null) => {
      if (!target) return router.push("/", { scroll: false });
      const saved = savedPage(target.wt ? { wt: target.wt } : { project: target.project });
      if (saved) return router.push(saved, { scroll: false });
      const params = new URLSearchParams({ p: target.project, ...(target.wt ? { wt: target.wt } : {}) });
      router.push(`${pathname}?${params}`, { scroll: false });
    },
    [router, pathname],
  );
}
