import type { ReviewComment } from "../../comments-store";

export type CommentCardProps = {
  worktree: string;
  comment: ReviewComment;
  /** The commented lines no longer read as they did (the agent changed them). */
  stale: boolean;
};
