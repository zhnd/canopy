"use client";

import type { BranchInfo } from "@/api";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";

import { hostName, webBranchUrl } from "../../git-links";
import { copy } from "../../libs";
import type { RepoActions } from "../repo-pane/types";

/** The read-only things you do with a branch. */
export function BranchMenuItems({ b, remote, actions }: { b: BranchInfo; remote?: boolean; actions: RepoActions }) {
  return (
    <>
      <ContextMenuItem onSelect={() => actions.showInGraph(`branch:${b.name}`)}>在提交图中查看</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.compareWith(b.name)}>与工作区对比</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.openCommit(b.sha)}>查看最新提交</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => copy(b.name, "已复制分支名")}>复制分支名</ContextMenuItem>
      {actions.web && (
        <ContextMenuItem
          onSelect={() =>
            window.open(webBranchUrl(actions.web!, remote ? b.name.replace(/^[^/]+\//, "") : b.name), "_blank")
          }
        >
          在 {hostName(actions.web)} 上打开
        </ContextMenuItem>
      )}
    </>
  );
}
