import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { LineBlameInfoProps } from "./types";

export function useService({ worktree, path, line }: LineBlameInfoProps) {
  const q = useQuery({
    queryKey: keys.blame(worktree, path),
    queryFn: ({ signal }) => api.blame(worktree, path, signal),
    retry: false,
    staleTime: 60_000,
  });
  const hit = q.data?.ranges.find(([start, count]) => line >= start && line < start + count);
  const info = hit && q.data?.commits[hit[2]];
  return { hit, info };
}
