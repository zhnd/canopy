import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { LogScope } from "@/api";

import { storage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

/** Side bar tab of the Git view. */
export type GitSideTab = "repo" | "file";
/** What fills the Git view's main area. */
export type GitMain = "graph" | "compare";

export type GitView = { sideTab: GitSideTab; main: GitMain; graphQuery: string; logScope: LogScope };

const INITIAL: GitView = { sideTab: "repo", main: "graph", graphQuery: "", logScope: "current" };

type GitViewStore = {
  byWt: ByWorktree<GitView>;
  update: (wt: string, patch: Partial<GitView>) => void;
};

/** The Git view of each worktree: side bar tab, main area, commit graph search and scope. */
export const useGitViewStore = create<GitViewStore>()(
  persist(
    (set, get) => ({
      byWt: {},
      // every `set` is a storage write: only call it when something changed
      update: (wt, patch) => {
        const byWt = patchWorktree(get().byWt, wt, INITIAL, patch);
        if (byWt) set({ byWt });
      },
    }),
    { name: "git-view", version: 1, storage },
  ),
);

/** One field of a worktree's Git view; re-renders only when it changes. */
export const useGitView = <T>(wt: string | null, pick: (v: GitView) => T): T =>
  useGitViewStore((s) => pick((wt && s.byWt[wt]) || INITIAL));

export const updateGitView = (wt: string | null, patch: Partial<GitView>) => {
  if (wt) useGitViewStore.getState().update(wt, patch);
};
