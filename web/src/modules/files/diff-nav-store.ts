import { create } from "zustand";

type Go = (dir: 1 | -1) => void;

type DiffNavStore = {
  /** Jump to the previous (-1) or next (+1) change block of the main area's diff. */
  go: Go | null;
  setGo: (go: Go) => void;
  /** Forget `go`, unless another diff has registered its own since. */
  clearGo: (go: Go) => void;
};

/**
 * The main area's diff stepper (in memory only), registered by its
 * DiffViewer so the change review's `n` / `p` keys can step through it. A
 * diff in a dialog does not register: it must not take over the main area's keys.
 */
export const useDiffNav = create<DiffNavStore>()((set, get) => ({
  go: null,
  setGo: (go) => {
    if (get().go !== go) set({ go });
  },
  clearGo: (go) => {
    if (get().go === go) set({ go: null });
  },
}));
