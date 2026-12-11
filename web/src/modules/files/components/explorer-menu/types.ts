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
  /** Changes to the worktree from the tree: new file / folder in a folder, rename in place, trash. */
  edits: {
    newFile: (dir: string) => void;
    newFolder: (dir: string) => void;
    rename: (path: string) => void;
    trash: (path: string) => void;
  };
};
