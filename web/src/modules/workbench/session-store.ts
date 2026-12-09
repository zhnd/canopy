import { create } from "zustand";
import { persist } from "zustand/middleware";

import { storage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree, renameFields } from "@/lib/state/worktrees";

type SessionStore = {
  /** Worktree open last, overall and per project id. */
  lastWorktree: string | null;
  lastWorktreeByProject: Record<string, string>;
  /** URL (route and query) of the page last shown in each worktree. */
  pages: ByWorktree<{ url: string | null }>;
  /** Record the page now shown in a worktree. */
  remember: (project: string | null, worktree: string, url: string) => void;
};

/**
 * Where the user was, so a reload, a bare address or switching back to a
 * worktree (or project) lands on the same page (the workbench navigates
 * there; see `savedPage`).
 */
export const useSession = create<SessionStore>()(
  persist(
    (set, get) => ({
      lastWorktree: null,
      lastWorktreeByProject: {},
      pages: {},
      // every `set` is a storage write: only call it when something changed
      remember: (project, worktree, url) => {
        const s = get();
        const pages = patchWorktree(s.pages, worktree, { url: null }, { url }) ?? s.pages;
        const byProject =
          project && s.lastWorktreeByProject[project] !== worktree
            ? { ...s.lastWorktreeByProject, [project]: worktree }
            : s.lastWorktreeByProject;
        if (pages !== s.pages || byProject !== s.lastWorktreeByProject || s.lastWorktree !== worktree)
          set({ pages, lastWorktree: worktree, lastWorktreeByProject: byProject });
      },
    }),
    {
      name: "session",
      version: 2,
      storage,
      migrate: (state, version) => (version < 2 ? migrateV1(state) : state) as SessionStore,
    },
  ),
);

/** The saved page of a worktree, of a project's last worktree, or of the last worktree overall. */
export function savedPage(target: { worktree: string } | { project: string } | "last"): string | null {
  const s = useSession.getState();
  const worktree =
    target === "last"
      ? s.lastWorktree
      : "worktree" in target
        ? target.worktree
        : s.lastWorktreeByProject[target.project];
  return (worktree && s.pages[worktree]?.url) || null;
}

/**
 * Version 1 abbreviated "worktree" as `wt` in its fields, and the URL
 * parameters of the saved pages (`p`, `wt`, `cpath`, ...); it also briefly held the worktree tabs (`openWts`),
 * now in their own shared store.
 */
function migrateV1(state: unknown) {
  const s = renameFields(state, { lastWt: "lastWorktree", lastWtByProject: "lastWorktreeByProject" }) as Record<
    string,
    unknown
  >;
  delete s.openWts;
  const pages = (s.pages ?? {}) as ByWorktree<{ url: string | null }>;
  s.pages = Object.fromEntries(
    Object.entries(pages).map(([path, page]) => [path, { ...page, url: page.url && renameUrlParams(page.url) }]),
  );
  return s;
}

/** URL parameters version 1 abbreviated, by their new names. */
const RENAMED_PARAMS: Record<string, string> = {
  p: "project",
  wt: "worktree",
  old: "oldPath",
  chg: "change",
  cpath: "detailPath",
  rev: "revision",
  cmp: "compare",
  cmpc: "committedOnly",
};

function renameUrlParams(url: string) {
  const [route, query = ""] = url.split("?");
  const params = new URLSearchParams();
  for (const [name, value] of new URLSearchParams(query)) params.set(RENAMED_PARAMS[name] ?? name, value);
  const renamed = params.toString();
  return renamed ? `${route}?${renamed}` : route;
}
