import type { GitStatus } from "@pierre/trees";

import type { ChangeKind } from "@/api";

export const STATUS: Partial<Record<ChangeKind, GitStatus>> = {
  added: "added",
  untracked: "untracked",
  modified: "modified",
  type_changed: "modified",
  conflicted: "modified",
  renamed: "renamed",
  copied: "renamed",
  // deleted files are not in the working tree, so they are not in this tree;
  // they show up in the changes list instead
};
