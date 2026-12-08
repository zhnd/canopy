"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * What is on screen, kept in the URL query (?p=&wt=&view=&path=&line=) so
 * reloads and shared links land in the same place, and so browser back /
 * forward walks the navigation history (opening a file or jumping to a line
 * pushes an entry; everything else replaces).
 */
export type View = "files" | "changes" | "search" | "git";

export type Selection = {
  project: string | null;
  wt: string | null;
  view: View;
  path: string | null;
  oldPath: string | null;
  /** 1-based line to reveal and highlight (start of the range). */
  line: number | null;
  /** End of a selected line range (URL: line=10-20). */
  lineEnd: number | null;
  /** Show the file's diff against HEAD instead of its source. */
  diff: boolean;
  /** A commit shown in the detail dialog (its message + diff). */
  commit: string | null;
  /** File of the commit, compare or revision shown in the detail dialog. */
  cpath: string | null;
  /** Base ref of a branch compare ("what this worktree changed since it forked from X"). */
  compare: string | null;
  /** Compare committed work only (default includes uncommitted changes). */
  compareCommitted: boolean;
  /** Show `cpath` as it was at this revision (read-only snapshot). */
  rev: string | null;
  /** Changed file under review in the Changes view (its main area). */
  change: string | null;
};

const listeners = new Set<() => void>();
let snapshot: Selection | null = null;
let snapshotSearch = "";

function read(): Selection {
  const search = window.location.search;
  if (snapshot && search === snapshotSearch) return snapshot;
  const p = new URLSearchParams(search);
  const view = p.get("view");
  const [lineStr, lineEndStr] = (p.get("line") ?? "").split("-");
  const line = Number(lineStr);
  const lineEnd = Number(lineEndStr);
  snapshotSearch = search;
  snapshot = {
    project: p.get("p"),
    wt: p.get("wt"),
    view: view === "changes" || view === "search" || view === "git" ? view : "files",
    path: p.get("path"),
    oldPath: p.get("old"),
    line: Number.isInteger(line) && line > 0 ? line : null,
    lineEnd: Number.isInteger(lineEnd) && lineEnd > line ? lineEnd : null,
    diff: p.get("diff") === "1",
    commit: p.get("commit"),
    cpath: p.get("cpath"),
    compare: p.get("cmp"),
    compareCommitted: p.get("cmpc") === "1",
    rev: p.get("rev"),
    change: p.get("chg"),
  };
  return snapshot;
}

const empty: Selection = {
  project: null,
  wt: null,
  view: "files",
  path: null,
  oldPath: null,
  line: null,
  lineEnd: null,
  diff: false,
  commit: null,
  cpath: null,
  compare: null,
  compareCommitted: false,
  rev: null,
  change: null,
};

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("popstate", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("popstate", cb);
  };
}

/** Go to a saved page (a whole query string), as one history entry. */
export function navigate(search: string) {
  if (search === window.location.search) return;
  window.history.pushState(null, "", search || window.location.pathname);
  listeners.forEach((l) => l());
}

export function useSelection() {
  const sel = useSyncExternalStore(subscribe, read, () => empty);

  const update = useCallback((patch: Partial<Selection>, opts?: { push?: boolean }) => {
    const prev = read();
    const next = { ...prev, ...patch };
    const p = new URLSearchParams();
    if (next.project) p.set("p", next.project);
    if (next.wt) p.set("wt", next.wt);
    if (next.view !== "files") p.set("view", next.view);
    if (next.path) p.set("path", next.path);
    if (next.oldPath) p.set("old", next.oldPath);
    if (next.line) p.set("line", next.lineEnd ? `${next.line}-${next.lineEnd}` : String(next.line));
    if (next.diff) p.set("diff", "1");
    if (next.commit) p.set("commit", next.commit);
    if (next.cpath) p.set("cpath", next.cpath);
    if (next.compare) p.set("cmp", next.compare);
    if (next.compareCommitted) p.set("cmpc", "1");
    if (next.rev) p.set("rev", next.rev);
    if (next.change) p.set("chg", next.change);
    const search = p.toString();
    const url = search ? `?${search}` : window.location.pathname;
    if (`?${search}` === window.location.search) return;
    // navigation to a different file / line is a history entry; UI state is not
    const navigates =
      next.path !== prev.path ||
      next.line !== prev.line ||
      next.wt !== prev.wt ||
      next.diff !== prev.diff ||
      next.commit !== prev.commit ||
      next.cpath !== prev.cpath ||
      next.compare !== prev.compare ||
      next.rev !== prev.rev ||
      next.change !== prev.change;
    // lineEnd alone (extending a selection) is not a navigation
    if (opts?.push ?? navigates) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    listeners.forEach((l) => l());
  }, []);

  return [sel, update] as const;
}
