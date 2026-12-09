import { create } from "zustand";

type ConnectionStore = {
  /** Whether the worktree's change stream is connected. */
  live: boolean;
  setLive: (live: boolean) => void;
};

/**
 * State of the server-sent change stream (lib/events.ts). The title bar
 * shows a warning only while it is down; not saved.
 */
export const useConnection = create<ConnectionStore>()((set, get) => ({
  live: true,
  setLive: (live) => {
    if (get().live !== live) set({ live });
  },
}));
