import { create } from "zustand";

export type DiffNavState = {
  /** Index of the active change hunk (-1 before the first jump). */
  at: number;
  /** Total number of change hunks in the visible diff. */
  total: number;
  /** The diff has been computed and can be shown: `total` 0 then means nothing left to show (not still loading, unviewable or failed). */
  ready: boolean;
  /** Jump to the previous (-1) or next (+1) change hunk. */
  go: ((dir: 1 | -1) => void) | null;
};

type DiffNavStore = DiffNavState & {
  setNav: (nav: DiffNavState) => void;
  clearNav: (go?: DiffNavState["go"]) => void;
};

const EMPTY: DiffNavState = { at: -1, total: 0, ready: false, go: null };

/**
 * Active diff's hunk stepper (in memory only). Registered by the main-area
 * DiffViewer so the bottom status bar can anchor change navigation cleanly
 * away from file navigation in the top bar.
 */
export const useDiffNav = create<DiffNavStore>()((set, get) => ({
  ...EMPTY,
  setNav: (nav) => set(nav),
  clearNav: (go) => {
    if (!go || get().go === go) set(EMPTY);
  },
}));
