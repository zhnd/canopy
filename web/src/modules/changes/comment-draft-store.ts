import { create } from "zustand";

import type { ReviewComment } from "./comments-store";

/** The comment being written: where it goes, and the lines it is about. */
export type CommentDraft = Pick<ReviewComment, "path" | "side" | "start" | "end" | "code"> & { worktree: string };

type CommentDraftStore = {
  draft: CommentDraft | null;
  open: (draft: CommentDraft) => void;
  close: () => void;
};

/** One new comment at a time, open under its lines until saved or cancelled. Not saved. */
export const useCommentDraft = create<CommentDraftStore>()((set) => ({
  draft: null,
  open: (draft) => set({ draft }),
  close: () => set({ draft: null }),
}));
