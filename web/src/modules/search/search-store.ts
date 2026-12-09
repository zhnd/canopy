import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SearchOptions } from "@/api";

import { storage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

export type SearchState = { q: string } & SearchOptions;

const INITIAL: SearchState = { q: "", regex: false, case_sensitive: false, whole_word: false, dir: null };

type SearchStore = {
  byWt: ByWorktree<SearchState>;
  update: (wt: string, patch: Partial<SearchState>) => void;
};

/** The file content search of each worktree: query and options. */
export const useSearchStore = create<SearchStore>()(
  persist(
    (set, get) => ({
      byWt: {},
      // every `set` is a storage write: only call it when something changed
      update: (wt, patch) => {
        const byWt = patchWorktree(get().byWt, wt, INITIAL, patch);
        if (byWt) set({ byWt });
      },
    }),
    { name: "search", version: 1, storage },
  ),
);

/** One field of a worktree's search (or the whole state); re-renders only when it changes. */
export const useSearch = <T>(wt: string | null, pick: (v: SearchState) => T): T =>
  useSearchStore((s) => pick((wt && s.byWt[wt]) || INITIAL));

export const updateSearch = (wt: string | null, patch: Partial<SearchState>) => {
  if (wt) useSearchStore.getState().update(wt, patch);
};

/** A request to select the query box (⌘⇧F while the search view is already open). */
export const useSearchFocus = create<{ n: number }>()(() => ({ n: 0 }));
export const focusSearch = () => useSearchFocus.setState((s) => ({ n: s.n + 1 }));
