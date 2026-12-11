import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";

import { api, type Change } from "@/api";
import { type Preferences, usePreferences } from "@/lib/state/preferences";
import { useTouches } from "@/modules/workbench/activity";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type ChangeStatusFilter, useChangesView } from "../../changes-view-store";
import { useComments } from "../../comments-store";
import { flattenChangeTree, groupKey } from "../../libs";
import { useReview } from "../../navigation";
import { useReviewedPaths, useReviewedStore, useStalePaths } from "../../reviewed-store";
import type { ChangeGroup, ChangeRowItem } from "../../types";
import { useMarkReviewed } from "../../use-mark-reviewed";
import { useVisibleChanges } from "../../use-visible-changes";
import { FRESH_MS, ROW } from "./constants";

export function useService() {
  const worktree = useOpenWorktree();
  const review = useReview();
  const onOpen = useCallback((change: Change, group: ChangeGroup) => review(change.path, group), [review]);
  const {
    changes,
    all,
    filter,
    statusFilter,
    closed,
    closedGroups,
    view: fileView,
    groups,
    current,
  } = useVisibleChanges(worktree);
  // the row under review: the file in the location as its group shows it, else the side bar's first
  const selected = current ? groupKey(current.group, current.change.path) : null;
  const touches = useTouches(worktree);

  const setPreference = usePreferences((s) => s.set);
  const setFileView = (v: Preferences["fileView"]) => setPreference("fileView", v);

  const setFilterAction = useChangesView((s) => s.setFilter);
  const setStatusFilterAction = useChangesView((s) => s.setStatusFilter);
  const toggleDirAction = useChangesView((s) => s.toggleDir);
  const toggleGroupAction = useChangesView((s) => s.toggleGroup);
  const setFilter = useCallback((f: string) => setFilterAction(worktree, f), [setFilterAction, worktree]);
  const setStatusFilter = useCallback(
    (f: ChangeStatusFilter) => setStatusFilterAction(worktree, f),
    [setStatusFilterAction, worktree],
  );
  const toggleDir = useCallback(
    (group: ChangeGroup, path: string) => toggleDirAction(worktree, group, path),
    [toggleDirAction, worktree],
  );
  const toggleGroup = useCallback(
    (group: ChangeGroup) => toggleGroupAction(worktree, group),
    [toggleGroupAction, worktree],
  );
  const closedSet = useMemo(() => new Set(closed), [closed]);

  const reviewedList = useReviewedPaths(worktree);
  const reviewed = useMemo(() => new Set(reviewedList), [reviewedList]);
  const staleList = useStalePaths(worktree);
  const stale = useMemo(() => new Set(staleList), [staleList]);
  const markReviewed = useMarkReviewed(worktree);
  const clearReviewedAction = useReviewedStore((s) => s.clear);
  const restoreReviewedAction = useReviewedStore((s) => s.restore);
  const dropTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onToggleReviewed = useCallback(
    (change: Change) => markReviewed(change.path, change.old_path, !reviewed.has(change.path)),
    [markReviewed, reviewed],
  );

  const onClearReviewed = useCallback(() => {
    const prevReviewed = [...reviewedList];
    const prevStale = [...staleList];
    if (prevReviewed.length === 0 && prevStale.length === 0) return;
    if (dropTimer.current) clearTimeout(dropTimer.current);
    // keep snapshots on disk briefly so "撤销" restores diff-since-review intact
    clearReviewedAction(worktree, false);
    const timer = setTimeout(() => {
      void api.dropSnapshots(worktree);
      if (dropTimer.current === timer) dropTimer.current = null;
    }, 6500);
    dropTimer.current = timer;
    toast(`已重置 ${prevReviewed.length + prevStale.length} 个文件的审阅标记`, {
      action: {
        label: "撤销",
        onClick: () => {
          clearTimeout(timer);
          if (dropTimer.current === timer) dropTimer.current = null;
          restoreReviewedAction(worktree, prevReviewed, prevStale);
        },
      },
    });
  }, [worktree, reviewedList, staleList, clearReviewedAction, restoreReviewedAction]);

  // path -> touch time, for files touched recently
  const touched = useMemo(() => {
    const m = new Map<string, number>();
    const cutoff = Date.now() - FRESH_MS;
    for (const t of touches) if (t.at > cutoff) m.set(t.path, t.at);
    return m;
  }, [touches]);

  const comments = useComments(worktree);
  // review comments per file, a small mark on its row
  const commentCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of comments) m.set(c.path, (m.get(c.path) ?? 0) + 1);
    return m;
  }, [comments]);

  const count = all.length;
  const reviewedCount = useMemo(() => all.filter((c) => reviewed.has(c.path)).length, [all, reviewed]);
  const staleCount = useMemo(() => all.filter((c) => stale.has(c.path)).length, [all, stale]);
  const unreviewedCount = count - reviewedCount;
  const commentedFileCount = useMemo(() => all.filter((c) => commentCounts.has(c.path)).length, [all, commentCounts]);

  // each group: its header, then (when open) its files as a list or a tree
  const rows = useMemo((): ChangeRowItem[] => {
    const out: ChangeRowItem[] = [];
    for (const { group, list, tree } of groups) {
      const open = !closedGroups.includes(group);
      out.push({ kind: "group", key: `g:${group}`, group, count: list.length, open });
      if (!open) continue;
      if (tree) flattenChangeTree(tree, group, 0, closedSet, out);
      else
        for (const change of list)
          out.push({ kind: "file", key: groupKey(group, change.path), group, change, depth: 0, showDir: true });
    }
    return out;
  }, [groups, closedGroups, closedSet]);
  // nothing matches the filters (group headers alone are not worth showing)
  const noMatch = groups.length === 0;

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    getItemKey: (i) => rows[i].key,
    overscan: 12,
  });
  // keep the reviewed file in view when it is stepped to from the main area
  const selectedIndex = rows.findIndex((r) => r.kind === "file" && r.key === selected);
  useEffect(() => {
    if (selectedIndex >= 0) virtual.scrollToIndex(selectedIndex, { align: "auto" });
  }, [selectedIndex, virtual]);

  return {
    changes,
    onOpen,
    selected,
    touched,
    count,
    filter,
    setFilter,
    statusFilter,
    setStatusFilter,
    fileView,
    setFileView,
    reviewed,
    reviewedCount,
    unreviewedCount,
    stale,
    staleCount,
    commentedFileCount,
    commentCounts,
    onToggleReviewed,
    onClearReviewed,
    toggleDir,
    toggleGroup,
    rows,
    noMatch,
    scroller,
    totalSize: virtual.getTotalSize(),
    items: virtual.getVirtualItems(),
  };
}
