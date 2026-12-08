import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { indexedDbStorage } from "./storage";

/** Display preferences, the same in every worktree. */
export type Preferences = {
  /** Soft-wrap long lines in code and diffs (⌥Z). */
  wrap: boolean;
  /** File blame gutter (⌥B). */
  blame: boolean;
  diffStyle: "split" | "unified";
  /** Changed-files lists as a flat list or a folder tree. */
  fileView: "list" | "tree";
  /** Open sections of the Git view's repo tab. */
  repoSections: string[];
  /** Panel group layouts (react-resizable-panels), by group id. */
  layouts: Record<string, string>;
};

type PreferencesStore = Preferences & {
  set: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  toggleWrap: () => void;
  toggleBlame: () => void;
  toggleRepoSection: (section: string) => void;
};

/**
 * Settings apply to every window (like VS Code's): after a window saves
 * them it tells the others, which re-read the record. Only this store is
 * shared this way; the rest is per window.
 */
const channel = new BroadcastChannel("canopy-preferences");
const storage = createJSONStorage(() => ({
  ...indexedDbStorage,
  setItem: async (name, value) => {
    await indexedDbStorage.setItem(name, value);
    channel.postMessage(name);
  },
}));

export const usePreferences = create<PreferencesStore>()(
  persist(
    (set, get) => ({
      wrap: false,
      blame: false,
      diffStyle: "split",
      fileView: "list",
      repoSections: ["local", "stashes"],
      layouts: {},
      // every `set` is a storage write: only call it when the value changed
      set: (key, value) => {
        if (!Object.is(get()[key], value)) set({ [key]: value });
      },
      toggleWrap: () => set((s) => ({ wrap: !s.wrap })),
      toggleBlame: () => set((s) => ({ blame: !s.blame })),
      toggleRepoSection: (section) =>
        set((s) => ({
          repoSections: s.repoSections.includes(section)
            ? s.repoSections.filter((x) => x !== section)
            : [...s.repoSections, section],
        })),
    }),
    { name: "preferences", version: 1, storage },
  ),
);

channel.onmessage = () => void usePreferences.persist.rehydrate();

/** Storage for react-resizable-panels' `useDefaultLayout`: layouts kept with the preferences. */
export const layoutStorage = {
  getItem: (key: string) => usePreferences.getState().layouts[key] ?? null,
  setItem: (key: string, value: string) => {
    const { layouts, set } = usePreferences.getState();
    if (layouts[key] !== value) set("layouts", { ...layouts, [key]: value });
  },
};
