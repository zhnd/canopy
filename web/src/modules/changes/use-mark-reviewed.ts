import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { api, keys } from "@/api";

import { useReviewedStore } from "./reviewed-store";
import { dropSnapshot, saveSnapshot } from "./snapshots";

/**
 * Mark a changed file reviewed or not. Marking keeps what the file reads now
 * (`snapshots.ts`), so a later change by the agent can be reviewed on its own.
 */
export function useMarkReviewed(worktree: string) {
  const qc = useQueryClient();
  const mark = useReviewedStore((s) => s.mark);
  return useCallback(
    (path: string, oldPath: string | null, reviewed: boolean) => {
      mark(worktree, path, reviewed);
      if (!reviewed) {
        void dropSnapshot(worktree, path);
        return;
      }
      // the diff the review just showed is cached; fetchQuery loads it only when it is missing or outdated
      qc.fetchQuery({
        queryKey: keys.diff(worktree, path),
        queryFn: ({ signal }) => api.diff(worktree, path, oldPath, signal),
      })
        .then((d) =>
          !d.new
            ? saveSnapshot(worktree, path, null)
            : d.new.kind === "text"
              ? saveSnapshot(worktree, path, d.new.content)
              : dropSnapshot(worktree, path),
        )
        .catch(() => dropSnapshot(worktree, path));
    },
    [qc, mark, worktree],
  );
}
