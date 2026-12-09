import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef } from "react";

import type { Change } from "@/api";
import { queries } from "@/api";
import { useTouches } from "@/modules/workbench/activity";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useReview, useReviewedPath } from "../../navigation";
import { FRESH_MS, NONE, ROW } from "./constants";

export function useService() {
  const worktree = useOpenWorktree();
  const changes = useQuery(queries.changes(worktree));
  const review = useReview();
  const onOpen = (change: Change) => review(change.path);
  // the file under review: the one in the URL, else the first
  const selected = useReviewedPath() ?? changes.data?.[0]?.path ?? null;
  const touches = useTouches(worktree);

  // path -> touch time, for files touched recently
  const touched = useMemo(() => {
    const m = new Map<string, number>();
    const cutoff = Date.now() - FRESH_MS;
    for (const t of touches) if (t.at > cutoff) m.set(t.path, t.at);
    return m;
  }, [touches]);

  const list = changes.data ?? NONE;
  const count = list.length;
  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    getItemKey: (i) => list[i].path,
    overscan: 12,
  });
  // keep the reviewed file in view when it is stepped to from the main area
  const selectedIndex = list.findIndex((c) => c.path === selected);
  useEffect(() => {
    if (selectedIndex >= 0) virtual.scrollToIndex(selectedIndex, { align: "auto" });
  }, [selectedIndex, virtual]);

  return { changes, onOpen, selected, touched, list, count, scroller, virtual };
}
