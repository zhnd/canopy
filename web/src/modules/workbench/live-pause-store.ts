import { create } from "zustand";

type LivePauseStore = {
  /** Live updates are held back: the page keeps showing what it showed. */
  paused: boolean;
  /** Files the agent changed while paused. */
  pending: string[];
  /** Git state (commits, refs, the index) moved while paused, or the stream may have missed changes. */
  pendingOther: boolean;
  pause: () => void;
  /** Show everything that changed meanwhile (`events.ts` refreshes on it). */
  resume: () => void;
  note: (paths: string[] | null) => void;
  reset: () => void;
};

const IDLE = { paused: false, pending: [] as string[], pendingOther: false };

/**
 * "Pause updates" (Kaleidoscope 7): while an agent keeps writing, the reader
 * can hold the page still and read; the change stream keeps listening, marks
 * files touched and reviewed files changed, and only the refresh of what is
 * shown waits. Per window, not saved; switching worktree resumes.
 */
export const useLivePause = create<LivePauseStore>()((set, get) => ({
  ...IDLE,
  pause: () => {
    if (!get().paused) set({ paused: true });
  },
  resume: () => {
    if (get().paused) set(IDLE);
  },
  note: (paths) => {
    const s = get();
    if (!s.paused) return;
    if (paths === null) {
      if (!s.pendingOther) set({ pendingOther: true });
      return;
    }
    const have = new Set(s.pending);
    const added = paths.filter((p) => !have.has(p));
    if (added.length > 0) set({ pending: [...s.pending, ...added] });
  },
  reset: () => {
    const s = get();
    if (s.paused || s.pending.length > 0 || s.pendingOther) set(IDLE);
  },
}));
