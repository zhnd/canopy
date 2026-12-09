"use client";

import type { CommitSummary } from "@/api";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";

import { hostName, webCommitUrl } from "../../git-links";
import { copy } from "../../libs";
import type { RowActions } from "../../navigation";

/** Menu items for a commit (shown by a list's shared ListContextMenu). */
export function CommitMenuItems({ commit, actions }: { commit: CommitSummary; actions: RowActions }) {
  return (
    <>
      <ContextMenuItem onSelect={() => actions.openCommit(commit.sha)}>查看整个提交</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.compareWith(commit.sha)}>与工作区对比</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => copy(commit.sha, "已复制提交号")}>复制提交号</ContextMenuItem>
      <ContextMenuItem onSelect={() => copy(commit.subject, "已复制提交标题")}>复制提交标题</ContextMenuItem>
      {actions.web && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => window.open(webCommitUrl(actions.web!, commit.sha), "_blank")}>
            在 {hostName(actions.web)} 上打开
          </ContextMenuItem>
        </>
      )}
    </>
  );
}
