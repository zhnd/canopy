import { create } from "zustand";

type Go = (dir: 1 | -1) => void;

export type DiffJumpTarget = {
  path: string;
  line: number;
  side: "additions" | "deletions";
  seq: number;
};

type DiffNavStore = {
  /** Jump to the previous (-1) or next (+1) change block of the main area's diff. */
  go: Go | null;
  setGo: (go: Go) => void;
  /** Forget `go`, unless another diff has registered its own since. */
  clearGo: (go: Go) => void;
  /** Current focused line in the active diff (first changed line or current stop), used when jumping to source. */
  currentLine: number | null;
  setCurrentLine: (line: number | null) => void;
  /** One-shot line jump request (e.g. clicking a review comment in CommentsPanel). */
  jumpTarget: DiffJumpTarget | null;
  jumpTo: (path: string, line: number, side: "additions" | "deletions") => void;
  clearJump: (seq: number) => void;
};

/**
 * The main area's diff navigation state (in memory only): change-block stepper
 * (`n` / `p`), active line context ("打开文件" keeps your place), and one-shot
 * comment line jumps.
 */
export const useDiffNav = create<DiffNavStore>()((set, get) => ({
  go: null,
  setGo: (go) => {
    if (get().go !== go) set({ go });
  },
  clearGo: (go) => {
    if (get().go === go) set({ go: null });
  },
  currentLine: null,
  setCurrentLine: (line) => {
    if (get().currentLine !== line) set({ currentLine: line });
  },
  jumpTarget: null,
  jumpTo: (path, line, side) => set({ jumpTarget: { path, line, side, seq: (get().jumpTarget?.seq ?? 0) + 1 } }),
  clearJump: (seq) => {
    if (get().jumpTarget?.seq === seq) set({ jumpTarget: null });
  },
}));
