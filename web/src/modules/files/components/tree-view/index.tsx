"use client";

import { FileTree } from "@pierre/trees/react";

import { ExplorerMenu } from "../explorer-menu";
import type { Props } from "./types";
import { useService } from "./use-service";

export function TreeView(props: Props) {
  const { worktree } = props;
  const { model, wrapper, changedPaths, actionsRef, onDoubleClick, onKeyDown, edits } = useService(props);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: mouse and key shortcuts for the tree inside; the menu has the same actions
    <div
      ref={wrapper}
      className="flex min-h-0 flex-1 flex-col"
      // VS Code: double-click keeps the file open (pins its preview tab)
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    >
      <FileTree
        model={model}
        className="min-h-0 flex-1"
        renderContextMenu={(item, ctx) => (
          <ExplorerMenu
            item={item}
            ctx={ctx}
            worktree={worktree}
            changed={changedPaths}
            actions={actionsRef.current}
            edits={edits}
          />
        )}
      />
    </div>
  );
}
