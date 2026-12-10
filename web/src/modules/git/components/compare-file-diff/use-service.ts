import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { api, keys } from "@/api";
import { useNavigate } from "@/lib/state/location";
import type { DiffSource } from "@/modules/files/components/diff-viewer";

import { NULL_OID } from "../../constants";
import { blobId } from "../../libs";
import { useCloseDetail, useOpenCommit } from "../../navigation";
import type { Props } from "./types";

export function useService({ worktree, base, committedOnly, path }: Props) {
  const navigate = useNavigate();
  const onOpenFile = (p: string) => navigate({ detailPath: p });
  const openCommit = useOpenCommit();
  const onOpenCommit = (other: string) => openCommit(other);
  const onClose = useCloseDetail();
  const qc = useQueryClient();
  const withUncommitted = !committedOnly;
  const comparison = useQuery({
    queryKey: keys.compare(worktree, base, withUncommitted),
    queryFn: ({ signal }) => api.compare(worktree, base, withUncommitted, signal),
  });
  const files = comparison.data?.files ?? [];
  const index = files.findIndex((f) => f.path === path);
  const file = index >= 0 ? files[index] : undefined;

  const source = useMemo(
    (): DiffSource => ({
      queryKey: ["compareFileDiff", worktree, base, withUncommitted, path],
      load: async (signal) => {
        const d = await qc.fetchQuery({
          queryKey: keys.compare(worktree, base, withUncommitted),
          queryFn: () => api.compare(worktree, base, withUncommitted),
        });
        const f = d.files.find((x) => x.path === path);
        if (!f) throw new Error(`和 ${base} 相比，这个文件没有改动`);
        const old = NULL_OID.test(f.old_oid) ? null : f.old_oid;
        // an all-zero new id is the working tree (uncommitted), unless the file is gone
        const next = f.status === "D" ? null : NULL_OID.test(f.new_oid) ? "worktree" : f.new_oid;
        return api.blobDiff(worktree, path, f.old_path, { old, new: next }, signal);
      },
      // an all-zero id is a side that does not exist, or (compared with uncommitted changes) the worktree
      images: file && { old: blobId(file.old_oid), new: blobId(file.new_oid) },
    }),
    [qc, worktree, base, withUncommitted, path, file],
  );

  const step = (dir: 1 | -1) => {
    const next = files[index + dir];
    if (next) onOpenFile(next.path);
  };

  return { onOpenCommit, onClose, withUncommitted, comparison, files, index, file, source, step };
}
