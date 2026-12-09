import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { api, keys } from "@/api";
import { useUrl } from "@/lib/url";
import type { DiffSource } from "@/modules/files/components/diff-viewer";

import { NULL_OID } from "../../constants";
import { useCloseDetail, useOpenCommit, useOpenRevision } from "../../navigation";
import type { Props } from "./types";

export function useService({ worktree, sha, path }: Props) {
  const router = useRouter();
  const url = useUrl();
  const onOpenFile = (other: string, p: string) =>
    router.replace(url({ commit: other, detailPath: p }), { scroll: false });
  const openCommit = useOpenCommit();
  const onOpenCommit = (other: string) => openCommit(other);
  const onOpenRevision = useOpenRevision();
  const onClose = useCloseDetail();
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: keys.commit(worktree, sha),
    queryFn: ({ signal }) => api.commit(worktree, sha, signal),
  });
  const files = detail.data?.files ?? [];
  const index = files.findIndex((f) => f.path === path);
  const file = index >= 0 ? files[index] : undefined;

  const source = useMemo(
    (): DiffSource => ({
      queryKey: ["commitFileDiff", worktree, sha, path],
      load: async (signal) => {
        const d = await qc.fetchQuery({
          queryKey: keys.commit(worktree, sha),
          queryFn: () => api.commit(worktree, sha),
        });
        const f = d.files.find((x) => x.path === path);
        if (!f) throw new Error("这个提交没有改动这个文件");
        const blob = (oid: string) => (NULL_OID.test(oid) ? Promise.resolve(null) : api.blob(worktree, oid, signal));
        const [before, after] = await Promise.all([blob(f.old_oid), blob(f.new_oid)]);
        return { path, old_path: f.old_path, old: before, new: after };
      },
    }),
    [qc, worktree, sha, path],
  );

  const step = (d: 1 | -1) => {
    const next = files[index + d];
    if (next) onOpenFile(sha, next.path);
  };

  return { onOpenCommit, onOpenRevision, onClose, detail, files, index, file, source, step };
}
