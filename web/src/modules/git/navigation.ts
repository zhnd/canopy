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
 * (a commit, or with `detailPath` one of its files), `revision` + `detailPath` (a file at a
 * revision), `compare` + `detailPath` (a file compared with a base; `committedOnly=1` for
 * committed work only, `compare` alone is the Git view's compare).
 */
export function useDetailParams() {
  const params = useSearchParams();
  return {
    commit: params.get("commit"),
    detailPath: params.get("detailPath"),
    revision: params.get("revision"),
    compare: params.get("compare"),
    committedOnly: params.get("committedOnly") === "1",
  };
}

/** Open a commit (or one of its files) in the dialog, as a history entry. */
export function useOpenCommit() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    (sha: string, detailPath: string | null = null) =>
      router.push(url({ commit: sha, detailPath, revision: null }), { scroll: false }),
    [router, url],
  );
}

/** Open a file as it was at a revision in the dialog, as a history entry. */
export function useOpenRevision() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    (sha: string, path: string) =>
      router.push(url({ revision: sha, detailPath: path, commit: null }), { scroll: false }),
    [router, url],
  );
}

/** Close the dialog; the compare base (`compare`) stays, it belongs to the Git view. */
export function useCloseDetail() {
  const router = useRouter();
  const url = useUrl();
  return useCallback(
    () => router.push(url({ commit: null, detailPath: null, revision: null }), { scroll: false }),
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
  const worktree = useOpenWorktree();
  const showSideBar = useSideBar((s) => s.show);
  return useCallback(
    (path?: string) => {
      updateGitView(worktree, { sideTab: "file" });
      showSideBar();
      if (path)
        router.push(
          url({ path, line: null, oldPath: null, diff: null, commit: null, detailPath: null, revision: null }, "/git"),
          {
            scroll: false,
          },
        );
      else router.replace(url({}, "/git"), { scroll: false });
    },
    [router, url, worktree, showSideBar],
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
  const worktree = useOpenWorktree();
  return useCallback(
    (ref: string) => {
      updateGitView(worktree, { main: "compare" });
      router.replace(url({ compare: ref, committedOnly: null, detailPath: null, commit: null }, "/git"), {
        scroll: false,
      });
    },
    [router, url, worktree],
  );
}

/** Filter the Git view's graph by a branch or an author. */
export function useShowInGraph() {
  const worktree = useOpenWorktree();
  return useCallback((graphQuery: string) => updateGitView(worktree, { graphQuery, main: "graph" }), [worktree]);
}

/** The https URL of `origin`, for "open on GitHub / CNB" (null when it has none). */
export function useRepoWeb() {
  const worktree = useOpenWorktree();
  return useQuery(queries.repo(worktree)).data?.web ?? null;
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
