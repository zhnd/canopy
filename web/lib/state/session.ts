import { create } from "zustand";
import { persist } from "zustand/middleware";

import { storage } from "./storage";
import { type ByWorktree, patchWorktree } from "./worktrees";

type SessionStore = {
  /** Worktree open last, overall and per project id. */
  lastWt: string | null;
  lastWtByProject: Record<string, string>;
  /** Query string of the page last shown in each worktree. */
  pages: ByWorktree<{ search: string | null }>;
  /** Record the page now shown in a worktree. */
  remember: (project: string | null, wt: string, search: string) => void;
};

/**
 * Where the user was, so a reload, a bare address or switching back to a
 * worktree (or project) lands on the same page.
 */
export const useSession = create<SessionStore>()(
  persist(
    (set, get) => ({
      lastWt: null,
      lastWtByProject: {},
      pages: {},
      // every `set` is a storage write: only call it when something changed
      remember: (project, wt, search) => {
        const s = get();
        const pages = patchWorktree(s.pages, wt, { search: null }, { search }) ?? s.pages;
        const byProject =
          project && s.lastWtByProject[project] !== wt ? { ...s.lastWtByProject, [project]: wt } : s.lastWtByProject;
        if (pages !== s.pages || byProject !== s.lastWtByProject || s.lastWt !== wt)
          set({ pages, lastWt: wt, lastWtByProject: byProject });
      },
    }),
    {
      name: "session",
      version: 1,
      storage,
      // a bare address goes back to the page that was open last
      onRehydrateStorage: () => (state) => {
        if (!state?.lastWt || new URLSearchParams(window.location.search).has("wt")) return;
        const page = state.pages[state.lastWt]?.search;
        if (page) window.history.replaceState(null, "", page);
      },
    },
  ),
);

/** The saved page of a worktree, of a project's last worktree, or of the last worktree overall. */
export function savedPage(target: { wt: string } | { project: string } | "last"): string | null {
  const s = useSession.getState();
  const wt = target === "last" ? s.lastWt : "wt" in target ? target.wt : s.lastWtByProject[target.project];
  return (wt && s.pages[wt]?.search) || null;
}
