import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { api, keys } from "@/api";
import { useUrl } from "@/lib/url";
import type { DiffSource } from "@/modules/files/components/diff-viewer";

import { NULL_OID } from "../../constants";
import { useCloseDetail, useOpenCommit } from "../../navigation";
import type { Props } from "./types";

export function useService({ wt, base, committedOnly, path }: Props) {
  const router = useRouter();
  const url = useUrl();
  const onOpenFile = (p: string) => router.replace(url({ cpath: p }), { scroll: false });
  const openCommit = useOpenCommit();
  const onOpenCommit = (other: string) => openCommit(other);
  const onClose = useCloseDetail();
  const qc = useQueryClient();
  const worktree = !committedOnly;
  const cmp = useQuery({
    queryKey: keys.compare(wt, base, worktree),
    queryFn: ({ signal }) => api.compare(wt, base, worktree, signal),
  });
  const files = cmp.data?.files ?? [];
  const index = files.findIndex((f) => f.path === path);
  const file = index >= 0 ? files[index] : undefined;

  const source = useMemo(
    (): DiffSource => ({
      queryKey: ["compareFileDiff", wt, base, worktree, path],
      load: async (signal) => {
        const d = await qc.fetchQuery({
          queryKey: keys.compare(wt, base, worktree),
          queryFn: () => api.compare(wt, base, worktree),
        });
        const f = d.files.find((x) => x.path === path);
        if (!f) throw new Error(`和 ${base} 相比，这个文件没有改动`);
        const blob = (oid: string) => (NULL_OID.test(oid) ? Promise.resolve(null) : api.blob(wt, oid, signal));
        const newSide =
          f.status === "D"
            ? Promise.resolve(null)
            : NULL_OID.test(f.new_oid)
              ? api.file(wt, path, signal) // uncommitted: read the working tree
              : api.blob(wt, f.new_oid, signal);
        const [before, after] = await Promise.all([blob(f.old_oid), newSide]);
        return { path, old_path: f.old_path, old: before, new: after };
      },
    }),
    [qc, wt, base, worktree, path],
  );

  const step = (dir: 1 | -1) => {
    const next = files[index + dir];
    if (next) onOpenFile(next.path);
  };

  return { onOpenCommit, onClose, worktree, cmp, files, index, file, source, step };
}
