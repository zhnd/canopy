import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { queries } from "@/api";

import type { Props } from "./types";

/** Children of a folder from the worktree path list, tree order, folders first. */
function useFolderChildren(worktree: string, dir: string, enabled: boolean) {
  const paths = useQuery({ ...queries.paths(worktree), enabled });
  return useMemo(() => {
    if (!enabled || !paths.data) return null;
    const prefix = dir ? `${dir}/` : "";
    const seen = new Map<string, boolean>();
    for (const p of paths.data.paths) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length);
      const slash = rest.indexOf("/");
      const name = slash < 0 ? rest : rest.slice(0, slash);
      if (name && !seen.has(name)) seen.set(name, slash >= 0);
      if (seen.size >= 400) break;
    }
    return [...seen].map(([name, isDir]) => ({ name, isDir, path: prefix + name }));
  }, [paths.data, dir, enabled]);
}

export function useService({ worktree, dir }: Props) {
  const [open, setOpen] = useState(false);
  const children = useFolderChildren(worktree, dir, open);
  return { open, setOpen, children };
}
