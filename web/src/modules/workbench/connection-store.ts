import { create } from "zustand";

type ConnectionStore = {
  /** Whether the app watches the worktree for changes. */
  live: boolean;
  setLive: (live: boolean) => void;
};

/**
 * State of the worktree's change stream (events.ts). The title bar shows a
 * warning only while it is down; not saved.
 */
export const useConnection = create<ConnectionStore>()((set, get) => ({
  live: true,
  setLive: (live) => {
    if (get().live !== live) set({ live });
  },
}));
