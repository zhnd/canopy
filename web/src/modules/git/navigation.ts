"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { create } from "zustand";

import { queries } from "@/api";
import { useUrl } from "@/lib/url";
import { useOpenFile } from "@/modules/files/navigation";
import { useSideBar } from "@/modules/workbench/side-bar-store";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { updateGitView } from "./git-view-store";

/**
 * The Git details in the URL, shown in the dialog over any view: `commit`
 * (a commit, or with `cpath` one of its files), `rev` + `cpath` (a file at a
 * revision), `cmp` + `cpath` (a file compared with a base; `cmpc=1` for
 * committed work only, `cmp` alone is the Git view's compare).
 */
export function useDetailParams() {
  const params = useSearchParams();
  return {
    commit: params.get("commit"),
    cpath: params.get("cpath"),
    rev: params.get("rev"),
    compare: params.get("cmp"),
    committedOnly: params.get("cmpc") === "1",
  };
}

/** Open a commit (or one of its files) in the dialog, as a history entry. */
export function useOpenCommit() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    (sha: string, cpath: string | null = null) =>
      router.push(url({ commit: sha, cpath, rev: null }), { scroll: false }),
    [router, url],
  );
}

/** Open a file as it was at a revision in the dialog, as a history entry. */
export function useOpenRevision() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    (sha: string, path: string) => router.push(url({ rev: sha, cpath: path, commit: null }), { scroll: false }),
    [router, url],
  );
}

/** Close the dialog; the compare base (`cmp`) stays, it belongs to the Git view. */
export function useCloseDetail() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    () => router.push(url({ commit: null, cpath: null, rev: null }), { scroll: false }),
    [router, url],
  );
}

type LineRangeStore = {
  /** Lines whose history the File History tab shows instead of the whole file's (git log -L). */
  range: { path: string; start: number; end: number } | null;
  set: (range: LineRangeStore["range"]) => void;
};

export const useLineRange = create<LineRangeStore>()((set) => ({ range: null, set: (range) => set({ range }) }));

/** The Git view's File History tab, for `path` (opened, as a history entry) or the file open now. */
export function useShowFileHistory() {
  const router = useRouter();
  const url = useUrl();
  const wt = useOpenWorktree();
  const showSideBar = useSideBar((s) => s.show);
  return useCallback(
    (path?: string) => {
      updateGitView(wt, { sideTab: "file" });
      showSideBar();
      if (path)
        router.push(url({ path, line: null, old: null, diff: null, commit: null, cpath: null, rev: null }, "/git"), {
          scroll: false,
        });
      else router.replace(url({}, "/git"), { scroll: false });
    },
    [router, url, wt, showSideBar],
  );
}

/** History of selected lines (git log -L) in the File History tab. */
export function useLineHistory() {
  const setRange = useLineRange((s) => s.set);
  const showFileHistory = useShowFileHistory();
  return useCallback(
    (path: string, start: number, end: number) => {
      setRange({ path, start, end });
      showFileHistory();
    },
    [setRange, showFileHistory],
  );
}

/** Compare the worktree with a ref in the Git view's main area. */
export function useCompareWith() {
  const router = useRouter();
  const url = useUrl();
  const wt = useOpenWorktree();
  return useCallback(
    (ref: string) => {
      updateGitView(wt, { main: "compare" });
      router.replace(url({ cmp: ref, cmpc: null, cpath: null, commit: null }, "/git"), { scroll: false });
    },
    [router, url, wt],
  );
}

/** Filter the Git view's graph by a branch or an author. */
export function useShowInGraph() {
  const wt = useOpenWorktree();
  return useCallback((graphQuery: string) => updateGitView(wt, { graphQuery, main: "graph" }), [wt]);
}

/** The https URL of `origin`, for "open on GitHub / CNB" (null when it has none). */
export function useRepoWeb() {
  const wt = useOpenWorktree();
  return useQuery(queries.repo(wt)).data?.web ?? null;
}

/** What a commit / file row can do (menus, keyboard). */
export type RowActions = {
  openCommit: (sha: string) => void;
  openFile: (sha: string, path: string) => void;
  openWorkingFile: (path: string) => void;
  showFileHistory: (path: string) => void;
  compareWith: (sha: string) => void;
  web: string | null;
};

/** The row actions, for the components that render commit and file rows. */
export function useGitActions(): RowActions {
  const openCommit = useOpenCommit();
  const openWorkingFile = useOpenFile();
  const showFileHistory = useShowFileHistory();
  const compareWith = useCompareWith();
  const web = useRepoWeb();
  return {
    openCommit: (sha) => openCommit(sha),
    openFile: (sha, path) => openCommit(sha, path),
    openWorkingFile: (path) => openWorkingFile(path),
    showFileHistory: (path) => showFileHistory(path),
    compareWith,
    web,
  };
}
