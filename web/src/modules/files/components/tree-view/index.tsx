"use client";

import { FileTree } from "@pierre/trees/react";

import { ExplorerMenu } from "../explorer-menu";
import type { Props } from "./types";
import { useService } from "./use-service";

export function TreeView(props: Props) {
  const { worktree } = props;
  const { model, changedPaths, actionsRef, onDoubleClick } = useService(props);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut; the keyboard has the menu's "保持打开"
    <div
      className="flex min-h-0 flex-1 flex-col"
      // VS Code: double-click keeps the file open (pins its preview tab)
      onDoubleClick={onDoubleClick}
    >
      <FileTree
        model={model}
        className="min-h-0 flex-1"
        renderContextMenu={(item, ctx) => (
          <ExplorerMenu item={item} ctx={ctx} worktree={worktree} changed={changedPaths} actions={actionsRef.current} />
        )}
      />
    </div>
  );
}
