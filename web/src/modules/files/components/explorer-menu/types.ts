import type {
  ContextMenuItem as FileTreeContextMenuItem,
  ContextMenuOpenContext as FileTreeContextMenuOpenContext,
} from "@pierre/trees";

import type { ExplorerActions } from "../file-tree-pane/types";

export type Props = {
  item: FileTreeContextMenuItem;
  ctx: FileTreeContextMenuOpenContext;
  worktree: string;
  changed: Set<string>;
  actions: ExplorerActions;
};
