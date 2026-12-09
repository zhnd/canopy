import { useVirtualizer } from "@tanstack/react-virtual";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { type PanelImperativeHandle, useDefaultLayout } from "react-resizable-panels";

import type { LogScope } from "@/api";
import { layoutStorage, usePreferences } from "@/lib/state/preferences";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { GRAPH_DATE_COL, GRAPH_ROW_HEIGHT } from "../../constants";
import { parseLogQuery } from "../../git-links";
import { updateGitView, useGitView } from "../../git-view-store";
import { lanePositions } from "../../graph";
import { useDetailParams, useGitActions } from "../../navigation";
import { useGraphRows } from "../../use-graph-rows";

export function useService() {
  const worktree = useOpenWorktree();
  const actions = useGitActions();
  // the commit / file shown in the detail dialog, highlighted here
  const { commit: openCommit, detailPath: openPath } = useDetailParams();
  // search (committed after typing pauses, see GraphSearch) and scope are kept
  // per worktree; the side bar sets the search too (a branch or an author)
  const query = useGitView(worktree, (s) => s.graphQuery);
  const scope = useGitView(worktree, (s) => s.logScope);
  const filter = useMemo(() => parseLogQuery(query), [query]);
  const { q, rows } = useGraphRows(worktree, scope, filter);
  const [selected, setSelected] = useState<string | null>(openCommit);
  useEffect(() => {
    if (openCommit) setSelected(openCommit);
  }, [openCommit]);
  const selectedIndex = rows.findIndex((r) => r.commit.sha === selected);

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => GRAPH_ROW_HEIGHT,
    overscan: 20,
  });
  const visible = virtual.getVirtualItems();
  const firstIndex = visible[0]?.index ?? 0;
  const lastIndex = visible.at(-1)?.index ?? 0;
  // lane positions shared by the rows on screen: lanes only passing by are folded
  // (same positions give the same array, so rows re-render only when they change)
  const laneXs = useMemo(() => lanePositions(rows.slice(firstIndex, lastIndex + 1)), [rows, firstIndex, lastIndex]);
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && lastIndex >= rows.length - 40) q.fetchNextPage();
  }, [lastIndex, rows.length, q]);
  // default selection: the first commit once loaded, or again after a new search
  useEffect(() => {
    if (rows[0] && (!selected || (selectedIndex < 0 && !q.hasNextPage))) setSelected(rows[0].commit.sha);
  }, [rows, selected, selectedIndex, q.hasNextPage]);

  const select = (i: number) => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, i))];
    if (!r) return;
    setSelected(r.commit.sha);
    virtual.scrollToIndex(rows.indexOf(r), { align: "auto" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown") select(selectedIndex + 1);
    else if (e.key === "ArrowUp") select(selectedIndex - 1);
    else if (e.key === "Enter" && selected) actions.openCommit(selected);
    else return;
    e.preventDefault();
  };

  const onScopeChange = (v: string) => updateGitView(worktree, { logScope: v as LogScope });

  const layout = useDefaultLayout({ id: "git-graph", storage: layoutStorage, onlySaveAfterUserInteractions: true });
  const detailsPanel = useRef<PanelImperativeHandle | null>(null);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const toggleDetails = () => {
    const p = detailsPanel.current;
    if (!p) return;
    if (p.isCollapsed()) p.expand();
    else p.collapse();
  };

  const dateCol = GRAPH_DATE_COL[usePreferences((s) => s.timeFormat)];
  return {
    dateCol,
    layout,
    detailsPanel,
    detailsCollapsed,
    setDetailsCollapsed,
    toggleDetails,
    worktree,
    actions,
    openCommit,
    openPath,
    query,
    scope,
    onScopeChange,
    q,
    rows,
    selected,
    setSelected,
    scroller,
    totalSize: virtual.getTotalSize(),
    visible,
    laneXs,
    onKeyDown,
  };
}
