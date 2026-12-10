import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import { api, keys } from "@/api";
import { usePreferences } from "@/lib/state/preferences";
import type { DiffComments, DiffSource } from "@/modules/files/components/diff-viewer";
import { useDiffNav } from "@/modules/files/diff-nav-store";
import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useChangesView, useChangesViewState } from "../../changes-view-store";
import { foldReason } from "../../libs";
import { useReview, useReviewedPath } from "../../navigation";
import { useReviewedPaths, useReviewedStore, useStalePaths } from "../../reviewed-store";
import { loadSnapshot } from "../../snapshots";
import { useCommentAnchors } from "../../use-comment-anchors";
import { useMarkReviewed } from "../../use-mark-reviewed";
import { useReviewComments } from "../../use-review-comments";
import { useVisibleChanges } from "../../use-visible-changes";
import { isTyping } from "./libs";

export function useService() {
  const worktree = useOpenWorktree();
  // stepping follows the side bar: its filter, and tree order when it shows a tree
  const { changes, all, files } = useVisibleChanges(worktree);
  // the change under review: the one in the URL (even if the filter hides it), else the side bar's first
  const path = useReviewedPath();
  const select = useReview();
  const reveal = useChangesView((s) => s.reveal);
  const unfoldAction = useChangesView((s) => s.unfold);
  const setWholeChangeAction = useChangesView((s) => s.setWholeChange);
  const { unfolded, wholeChange } = useChangesViewState(worktree);
  const onOpenFile = useOpenFile();
  const current = (path ? all.find((c) => c.path === path) : files[0]) ?? files[0] ?? null;
  const index = current ? files.findIndex((c) => c.path === current.path) : -1;
  const count = files.length;
  const reviewedList = useReviewedPaths(worktree);
  const isReviewed = current ? reviewedList.includes(current.path) : false;
  const staleList = useStalePaths(worktree);
  const isStale = current ? staleList.includes(current.path) : false;
  const markReviewed = useMarkReviewed(worktree);
  const diffStyle = usePreferences((s) => s.diffStyle);
  const setPreference = usePreferences((s) => s.set);

  // What the file read when it was reviewed, for a file changed since: read anew each time it is needed.
  const snapshot = useQuery({
    queryKey: ["snapshot", worktree, current?.path ?? ""],
    queryFn: async () => (await loadSnapshot(worktree, current?.path ?? "")) ?? null,
    enabled: !!current && isStale,
    staleTime: 0,
    gcTime: 0,
  });
  const reviewedAt = isStale ? (snapshot.data?.at ?? null) : null;
  const sinceReview = reviewedAt !== null && !wholeChange;
  const snapshotContent = snapshot.data?.content ?? null;
  const currentPath = current?.path ?? "";
  const currentOldPath = current?.old_path ?? null;
  // the file as reviewed against the worktree now; under the file's diff key, so the live updates refresh it too
  const source = useMemo((): DiffSource | undefined => {
    if (!sinceReview) return undefined;
    return {
      queryKey: [...keys.diff(worktree, currentPath), "since-review", reviewedAt],
      load: async (signal) => {
        const d = await api.diff(worktree, currentPath, currentOldPath, signal);
        const now = d.new?.kind === "text" ? d.new.content : d.new ? undefined : null;
        // back as it was reviewed (a missed-change resync, an edit undone): reviewed again
        if (now === snapshotContent) useReviewedStore.getState().mark(worktree, currentPath, true);
        const old =
          snapshotContent === null
            ? null
            : { kind: "text" as const, size: snapshotContent.length, content: snapshotContent };
        return { ...d, old_path: null, old };
      },
    };
  }, [sinceReview, worktree, currentPath, currentOldPath, reviewedAt, snapshotContent]);

  const fold = current && !unfolded.includes(current.path) ? foldReason(current.path, current.generated) : null;
  const unfold = () => current && unfoldAction(worktree, current.path);
  const setWholeChange = (whole: boolean) => setWholeChangeAction(worktree, whole);

  /** Review another file, opening the folders that hold it so its row shows. */
  const onSelect = (next: string) => {
    reveal(worktree, next);
    select(next);
  };

  const go = (dir: 1 | -1) => {
    if (count === 0) return;
    // from a file the filter hides, ↓ goes to the first shown and ↑ to the last
    const from = index >= 0 ? index : dir === 1 ? -1 : count;
    const next = files[(from + dir + count) % count];
    if (next.path !== current?.path) onSelect(next.path);
  };

  /** Toggle the current file's reviewed mark; marking it moves on to the next unreviewed file the side bar shows. */
  const toggleReviewed = () => {
    if (!current) return;
    if (isReviewed) {
      markReviewed(current.path, current.old_path, false);
      return;
    }
    markReviewed(current.path, current.old_path, true);
    const done = new Set([...reviewedList, current.path]);
    for (let step = 1; step <= count; step++) {
      const next = files[(Math.max(index, -1) + step + count) % count];
      if (!done.has(next.path)) {
        onSelect(next.path);
        return;
      }
    }
  };

  // Review keys (Gerrit, Reviewable): ⌥↓ / ⌥↑ or ] / [ step files, R marks reviewed and moves on,
  // N / P step change blocks, M switches split / unified, V the whole change / only what changed since review.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        go(e.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || isTyping(e.target)) return;
      const act: Record<string, () => void> = {
        "]": () => go(1),
        "[": () => go(-1),
        r: toggleReviewed,
        n: () => useDiffNav.getState().go?.(1),
        p: () => useDiffNav.getState().go?.(-1),
        m: () => setPreference("diffStyle", diffStyle === "split" ? "unified" : "split"),
        v: () => reviewedAt !== null && setWholeChange(!wholeChange),
      };
      const run = act[e.key.length === 1 ? e.key.toLowerCase() : ""];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const outdated = useCommentAnchors(worktree, currentPath, currentOldPath);
  const review = useReviewComments(worktree, currentPath, outdated);
  // Only what changed since review: the old side is the reviewed text, not HEAD, so comments keep to the new side.
  const comments = useMemo(
    (): Omit<DiffComments, "render"> =>
      sinceReview
        ? {
            annotations: review.annotations.filter((a) => a.side === "additions"),
            signature: `since:${review.signature}`,
            onAdd: (range, fileDiff) => {
              if ((range.side ?? "additions") === "additions") review.onAdd(range, fileDiff);
            },
          }
        : review,
    [sinceReview, review],
  );

  return {
    worktree,
    changes: changes.data,
    index,
    current,
    count,
    isReviewed,
    isStale,
    reviewedAt,
    sinceReview,
    source,
    setWholeChange,
    fold,
    unfold,
    toggleReviewed,
    go,
    onOpenFile,
    comments,
    outdated,
  };
}
