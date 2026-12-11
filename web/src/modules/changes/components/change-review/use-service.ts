import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { api, keys } from "@/api";
import { nextDiffStyle, usePreferences } from "@/lib/state/preferences";
import type { DiffComments, DiffSource } from "@/modules/files/components/diff-viewer";
import { useDiffNav } from "@/modules/files/diff-nav-store";
import { useOpenFile } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useChangesView, useChangesViewState } from "../../changes-view-store";
import { commentsPrompt, sortComments } from "../../comment-prompt";
import { useComments, useCommentsStore } from "../../comments-store";
import { foldReason } from "../../libs";
import { useReview, useReviewedPath } from "../../navigation";
import { useReviewedPaths, useReviewedStore, useStalePaths } from "../../reviewed-store";
import { useCommentAnchors } from "../../use-comment-anchors";
import { useMarkReviewed } from "../../use-mark-reviewed";
import { useReviewComments } from "../../use-review-comments";
import { useVisibleChanges } from "../../use-visible-changes";
import { isTyping } from "./libs";

const TIP_KEY = "canopy:review-tip-dismissed";

function readTipDismissed() {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(TIP_KEY) === "1";
  } catch {
    return true;
  }
}

export function useService() {
  const worktree = useOpenWorktree();
  // stepping follows the side bar: its filter, status filter, and tree order when it shows a tree
  const { changes, all, files } = useVisibleChanges(worktree);
  // the change under review: the one in the URL (even if the filter hides it), else the side bar's first
  const path = useReviewedPath();
  const select = useReview();
  const setFilter = useChangesView((s) => s.setFilter);
  const setStatusFilter = useChangesView((s) => s.setStatusFilter);
  const clearFilters = () => {
    setFilter(worktree, "");
    setStatusFilter(worktree, "all");
  };
  const reveal = useChangesView((s) => s.reveal);
  const unfoldAction = useChangesView((s) => s.unfold);
  const setWholeChangeAction = useChangesView((s) => s.setWholeChange);
  const { unfolded, wholeChange } = useChangesViewState(worktree);
  const openFile = useOpenFile();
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
  const allComments = useComments(worktree);
  const [tipDismissed, setTipDismissed] = useState(readTipDismissed);

  const dismissTip = () => {
    setTipDismissed(true);
    try {
      localStorage.setItem(TIP_KEY, "1");
    } catch {
      // ignore storage failure
    }
  };
  const showTip = !tipDismissed && allComments.length === 0;

  const currentPath = current?.path ?? "";
  const currentOldPath = current?.old_path ?? null;
  // What changed since the file was reviewed, for a file changed since: under the file's diff key, so the
  // live updates refresh it too. The app keeps the file as it was reviewed and diffs it (one call).
  const since = useQuery({
    queryKey: [...keys.diff(worktree, currentPath), "since-review"],
    queryFn: async () => {
      const r = await api.diffSinceReview(worktree, currentPath);
      // back as it was reviewed (a missed-change resync, an edit undone): reviewed again
      if (r?.unchanged) useReviewedStore.getState().mark(worktree, currentPath, true);
      return r;
    },
    enabled: !!current && isStale,
    staleTime: 0,
    gcTime: 0,
  });
  const reviewedAt = isStale ? (since.data?.at ?? null) : null;
  const sinceReview = reviewedAt !== null && !wholeChange;
  const sinceDiff = since.data?.diff;
  // the diff view reads it through its own query: a new key for each answer
  const source = useMemo((): DiffSource | undefined => {
    if (!sinceReview || !sinceDiff) return undefined;
    return {
      queryKey: [...keys.diff(worktree, currentPath), "since-review", since.dataUpdatedAt],
      load: async () => sinceDiff,
    };
  }, [sinceReview, sinceDiff, worktree, currentPath, since.dataUpdatedAt]);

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

  /** Copy every pending comment of the worktree straight from the completion toast. */
  const copyAllComments = async () => {
    const store = useCommentsStore.getState();
    const pending = sortComments(store.byWorktree[worktree]?.comments ?? []);
    if (pending.length === 0) return;
    try {
      await navigator.clipboard.writeText(commentsPrompt(worktree, pending));
    } catch (e) {
      toast.error("无法写入剪贴板", { description: e instanceof Error ? e.message : String(e) });
      return;
    }
    store.removeMany(
      worktree,
      pending.map((c) => c.id),
    );
    toast.success(`已复制 ${pending.length} 条评论，粘贴给 agent 即可`, {
      description: "评论已清空",
      action: { label: "撤销", onClick: () => store.restore(worktree, pending) },
    });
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
    // every file in the worktree is now reviewed: give crisp closure and surface pending comments
    const allReviewed = all.length > 0 && all.every((c) => done.has(c.path));
    if (allReviewed) {
      const pending = allComments.length;
      if (pending > 0) {
        toast.success(`全部 ${all.length} 个改动文件已审阅`, {
          description: `还有 ${pending} 条评论待发给 agent`,
          action: { label: "复制为提示词", onClick: () => void copyAllComments() },
        });
      } else {
        toast.success(`全部 ${all.length} 个改动文件已审阅`);
      }
    }
  };

  const onOpenFile = (filePath: string) => {
    const line = useDiffNav.getState().currentLine;
    openFile(filePath, line);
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
        m: () => setPreference("diffStyle", nextDiffStyle(diffStyle)),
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
    totalCount: all.length,
    clearFilters,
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
    showTip,
    dismissTip,
  };
}
