import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";
import { useFileParams } from "@/modules/files/navigation";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { type GitSideTab, updateGitView, useGitView } from "../../git-view-store";
import { useDetailParams, useLineRange, useOpenCommit, useOpenRevision } from "../../navigation";

export function useService() {
  const worktree = useOpenWorktree();
  // the file open in the editor, for the file history tab
  const path = useFileParams().path;
  const selectedCommit = useDetailParams().commit;
  const upstream = useQuery(queries.repo(worktree)).data?.upstream ?? null;
  const lineRange = useLineRange((s) => s.range);
  const setLineRange = useLineRange((s) => s.set);
  const openCommit = useOpenCommit();
  const onOpenFile = (sha: string, p: string) => openCommit(sha, p);
  const onOpenRevision = useOpenRevision();
  // the side bar tab is kept per worktree
  const tab = useGitView(worktree, (s) => s.sideTab);
  const onTabChange = (v: string) => v && updateGitView(worktree, { sideTab: v as GitSideTab });
  const range = lineRange?.path === path ? lineRange : null;
  const historyKey = `${worktree}:${path}:${range ? `${range.start}-${range.end}` : ""}`;
  const onClearRange = () => setLineRange(null);
  return {
    worktree,
    path,
    selectedCommit,
    upstream,
    onOpenFile,
    onOpenRevision,
    tab,
    onTabChange,
    range,
    historyKey,
    onClearRange,
  };
}
