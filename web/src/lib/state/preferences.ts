import { create } from "zustand";
import { persist } from "zustand/middleware";

import { sharedStorage } from "./storage";

/** Display preferences, the same in every worktree. */
export type Preferences = {
  /** Soft-wrap long lines in code and diffs (⌥Z). */
  wrap: boolean;
  /** File blame gutter (⌥B). */
  blame: boolean;
  diffStyle: "split" | "unified";
  /** Changed-files lists as a flat list or a folder tree. */
  fileView: "list" | "tree";
  /** The category the Git view's repository tab shows (branches, tags, ...). */
  repoSection: string;
  /** Panel group layouts (react-resizable-panels), by group id. */
  layouts: Record<string, string>;
};

type PreferencesStore = Preferences & {
  set: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  toggleWrap: () => void;
  toggleBlame: () => void;
};

/** Settings apply to every window (like VS Code's). */
const shared = sharedStorage("preferences");

export const usePreferences = create<PreferencesStore>()(
  persist(
    (set, get) => ({
      wrap: false,
      blame: false,
      diffStyle: "split",
      fileView: "list",
      repoSection: "local",
      layouts: {},
      // every `set` is a storage write: only call it when the value changed
      set: (key, value) => {
        if (!Object.is(get()[key], value)) set({ [key]: value });
      },
      toggleWrap: () => set((s) => ({ wrap: !s.wrap })),
      toggleBlame: () => set((s) => ({ blame: !s.blame })),
    }),
    { name: "preferences", version: 1, storage: shared.storage },
  ),
);

shared.listen(usePreferences);

/** Storage for react-resizable-panels' `useDefaultLayout`: layouts kept with the preferences. */
export const layoutStorage = {
  getItem: (key: string) => usePreferences.getState().layouts[key] ?? null,
  setItem: (key: string, value: string) => {
    const { layouts, set } = usePreferences.getState();
    if (layouts[key] !== value) set("layouts", { ...layouts, [key]: value });
  },
};
