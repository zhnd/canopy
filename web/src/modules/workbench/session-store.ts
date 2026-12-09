import { create } from "zustand";
import { persist } from "zustand/middleware";

import { storage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

type SessionStore = {
  /** Worktree open last, overall and per project id. */
  lastWt: string | null;
  lastWtByProject: Record<string, string>;
  /** URL (route and query) of the page last shown in each worktree. */
  pages: ByWorktree<{ url: string | null }>;
  /** Worktrees open as title bar tabs, per project id, in tab order. */
  openWts: Record<string, string[]>;
  /** Record the page now shown in a worktree; showing one opens its tab. */
  remember: (project: string | null, wt: string, url: string) => void;
  /** Close tabs: `keep` true closes every tab but these. */
  close: (project: string, wts: string[], keep?: boolean) => void;
};

/**
 * Where the user was, so a reload, a bare address or switching back to a
 * worktree (or project) lands on the same page (the workbench navigates
 * there; see `savedPage`).
 */
export const useSession = create<SessionStore>()(
  persist(
    (set, get) => ({
      lastWt: null,
      lastWtByProject: {},
      pages: {},
      openWts: {},
      // every `set` is a storage write: only call it when something changed
      remember: (project, wt, url) => {
        const s = get();
        const pages = patchWorktree(s.pages, wt, { url: null }, { url }) ?? s.pages;
        const byProject =
          project && s.lastWtByProject[project] !== wt ? { ...s.lastWtByProject, [project]: wt } : s.lastWtByProject;
        const tabs = project ? (s.openWts[project] ?? []) : [];
        const openWts = project && !tabs.includes(wt) ? { ...s.openWts, [project]: [...tabs, wt] } : s.openWts;
        if (pages !== s.pages || byProject !== s.lastWtByProject || s.lastWt !== wt || openWts !== s.openWts)
          set({ pages, lastWt: wt, lastWtByProject: byProject, openWts });
      },
      close: (project, wts, keep = false) => {
        const tabs = get().openWts[project] ?? [];
        const next = tabs.filter((t) => wts.includes(t) === keep);
        if (next.length !== tabs.length) set({ openWts: { ...get().openWts, [project]: next } });
      },
    }),
    {
      name: "session",
      version: 1,
      storage,
    },
  ),
);

/** The saved page of a worktree, of a project's last worktree, or of the last worktree overall. */
export function savedPage(target: { wt: string } | { project: string } | "last"): string | null {
  const s = useSession.getState();
  const wt = target === "last" ? s.lastWt : "wt" in target ? target.wt : s.lastWtByProject[target.project];
  return (wt && s.pages[wt]?.url) || null;
}
