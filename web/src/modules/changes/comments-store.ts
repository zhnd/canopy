import { create } from "zustand";
import { persist } from "zustand/middleware";

import { sharedStorage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

/** A review comment on lines of a changed file, for the agent. */
export type ReviewComment = {
  id: string;
  path: string;
  /** New code (the worktree) or old code (HEAD, deleted lines). */
  side: "additions" | "deletions";
  /** First and last line commented on, on that side. */
  start: number;
  end: number;
  text: string;
  /** The lines as they read when the comment was written: quoted to the agent, and compared to notice the code moved. */
  code: string;
  createdAt: number;
};

type CommentsState = { comments: ReviewComment[] };

const INITIAL: CommentsState = { comments: [] };

type CommentsStore = {
  byWorktree: ByWorktree<CommentsState>;
  add: (worktree: string, comment: ReviewComment) => void;
  edit: (worktree: string, id: string, text: string) => void;
  remove: (worktree: string, id: string) => void;
  /** The commented lines were found elsewhere in the file (the agent moved them): follow them. */
  move: (worktree: string, moves: { id: string; start: number; end: number }[]) => void;
  clear: (worktree: string) => void;
  /** Remove several at once (those copied to the agent). */
  removeMany: (worktree: string, ids: string[]) => void;
  /** Put back comments that were cleared (undo). */
  restore: (worktree: string, comments: ReviewComment[]) => void;
};

/**
 * Review comments on the Changes view's diffs, per worktree, until they are
 * copied to an agent and cleared. Saved in IndexedDB and shared by every
 * window (persist writes the whole record, so a window holding an old copy
 * would drop comments written in another).
 */
const shared = sharedStorage("changes-comments");

export const useCommentsStore = create<CommentsStore>()(
  persist(
    (set, get) => {
      const update = (worktree: string, patch: (s: CommentsState) => CommentsState | null) => {
        const next = patch(get().byWorktree[worktree] ?? INITIAL);
        if (!next) return;
        const byWorktree = patchWorktree(get().byWorktree, worktree, INITIAL, () => next);
        if (byWorktree) set({ byWorktree });
      };
      return {
        byWorktree: {},
        add: (worktree, comment) => update(worktree, (s) => ({ comments: [...s.comments, comment] })),
        edit: (worktree, id, text) =>
          update(worktree, (s) => {
            const c = s.comments.find((x) => x.id === id);
            if (!c || c.text === text) return null;
            return { comments: s.comments.map((x) => (x.id === id ? { ...x, text } : x)) };
          }),
        move: (worktree, moves) =>
          update(worktree, (s) => {
            const to = new Map(moves.map((m) => [m.id, m]));
            let changed = false;
            const comments = s.comments.map((c) => {
              const m = to.get(c.id);
              if (!m || (m.start === c.start && m.end === c.end)) return c;
              changed = true;
              return { ...c, start: m.start, end: m.end };
            });
            return changed ? { comments } : null;
          }),
        remove: (worktree, id) =>
          update(worktree, (s) =>
            s.comments.some((x) => x.id === id) ? { comments: s.comments.filter((x) => x.id !== id) } : null,
          ),
        removeMany: (worktree, ids) =>
          update(worktree, (s) => {
            const drop = new Set(ids);
            const comments = s.comments.filter((x) => !drop.has(x.id));
            return comments.length === s.comments.length ? null : { comments };
          }),
        clear: (worktree) => update(worktree, (s) => (s.comments.length > 0 ? { comments: [] } : null)),
        restore: (worktree, comments) =>
          update(worktree, (s) => {
            const have = new Set(s.comments.map((c) => c.id));
            const back = comments.filter((c) => !have.has(c.id));
            return back.length > 0 ? { comments: [...s.comments, ...back] } : null;
          }),
      };
    },
    { name: "changes-comments", version: 1, storage: shared.storage },
  ),
);

shared.listen(useCommentsStore);

const NONE: ReviewComment[] = [];

/** A worktree's review comments, in the order they were written. */
export function useComments(worktree: string | null): ReviewComment[] {
  return useCommentsStore((s) => (worktree && s.byWorktree[worktree]?.comments) || NONE);
}
