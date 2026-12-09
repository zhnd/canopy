import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ worktree, q, open }: Props) {
  const r = useQuery({
    queryKey: keys.remoteBranches(worktree, q),
    queryFn: ({ signal }) => api.remoteBranches(worktree, q, signal),
    enabled: open,
    staleTime: 60_000,
  });
  return { r };
}
