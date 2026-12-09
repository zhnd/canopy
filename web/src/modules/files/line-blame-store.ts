import { create } from "zustand";

type LineBlameStore = {
  /** Code line under the pointer (1-based). */
  hoverLine: number | null;
  setHoverLine: (line: number | null) => void;
};

/**
 * Current-line blame (GitLens): the code line under the pointer, shown with
 * its commit in the status bar. Changes on every mouse move and is not
 * saved; only the status bar subscribes, so nothing else re-renders.
 */
export const useLineBlame = create<LineBlameStore>()((set, get) => ({
  hoverLine: null,
  setHoverLine: (line) => {
    if (get().hoverLine !== line) set({ hoverLine: line });
  },
}));
