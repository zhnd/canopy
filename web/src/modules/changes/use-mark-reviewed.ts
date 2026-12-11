import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { api, keys } from "@/api";

import { useReviewedStore } from "./reviewed-store";

/**
 * Mark a changed file reviewed or not. Marking has the app keep what the file
 * reads now, so a later change by the agent can be reviewed on its own.
 */
export function useMarkReviewed(worktree: string) {
  const qc = useQueryClient();
  const mark = useReviewedStore((s) => s.mark);
  return useCallback(
    (path: string, oldPath: string | null, reviewed: boolean) => {
      mark(worktree, path, reviewed);
      if (!reviewed) {
        void api.dropSnapshot(worktree, path);
        return;
      }
      // the diff the review just showed is cached; fetchQuery loads it only when it is missing or outdated
      qc.fetchQuery({
        queryKey: keys.diff(worktree, path),
        queryFn: () => api.diff(worktree, path, oldPath),
      })
        .then((d) =>
          !d.new
            ? api.saveSnapshot(worktree, path, null)
            : d.new.kind === "text"
              ? api.saveSnapshot(worktree, path, d.new.content)
              : api.dropSnapshot(worktree, path),
        )
        .catch(() => api.dropSnapshot(worktree, path));
    },
    [qc, mark, worktree],
  );
}
