import type { ReviewComment } from "../../comments-store";

export type CommentCardProps = {
  worktree: string;
  comment: ReviewComment;
  /** The commented lines no longer read as they did anywhere in the file (the agent changed them): show what was quoted. */
  outdated?: boolean;
};
