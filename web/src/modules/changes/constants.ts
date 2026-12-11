import type { ChangeGroup } from "./types";

/** The groups in the order the side bar shows them. */
export const GROUPS: readonly ChangeGroup[] = ["merge", "staged", "changes"];

export const GROUP_TITLE: Record<ChangeGroup, string> = {
  merge: "合并冲突",
  staged: "暂存的改动",
  changes: "改动",
};
