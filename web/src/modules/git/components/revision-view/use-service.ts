import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { api, keys } from "@/api";
import type { FileSource } from "@/modules/files/components/code-viewer";
import { useOpenFile } from "@/modules/files/navigation";

import { useCloseDetail, useOpenCommit, useOpenRevision } from "../../navigation";
import type { Props } from "./types";

export function useService({ worktree, revision, path }: Props) {
  const onOpenRevision = useOpenRevision();
  const openCommit = useOpenCommit();
  const onOpenCommitFile = (sha: string, p: string) => openCommit(sha, p);
  const openFile = useOpenFile();
  const onOpenCurrent = () => openFile(path);
  const onClose = useCloseDetail();
  const detail = useQuery({
    queryKey: keys.commit(worktree, revision),
    queryFn: ({ signal }) => api.commit(worktree, revision, signal),
  });
  // neighbours come from the file's history (newest first)
  const history = useQuery({
    queryKey: [...keys.fileHistory(worktree, path), "revnav"],
    queryFn: ({ signal }) => api.fileHistory(worktree, path, 0, signal),
    staleTime: 60_000,
  });
  const entries = history.data?.entries ?? [];
  const at = entries.findIndex((e) => e.sha.startsWith(revision) || revision.startsWith(e.sha.slice(0, 7)));
  const older = at >= 0 ? entries[at + 1] : undefined;
  const newer = at > 0 ? entries[at - 1] : undefined;

  const source = useMemo(
    (): FileSource => ({
      queryKey: keys.show(worktree, revision, path),
      load: (signal) => api.show(worktree, revision, path, signal),
    }),
    [worktree, revision, path],
  );

  return {
    onOpenRevision,
    onOpenCommitFile,
    onOpenCurrent,
    onClose,
    detail,
    more: !!history.data?.more,
    entries,
    at,
    older,
    newer,
    source,
  };
}
