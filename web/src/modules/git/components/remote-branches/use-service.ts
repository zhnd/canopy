import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ worktree, q }: Props) {
  const r = useQuery({
    queryKey: keys.remoteBranches(worktree, q),
    queryFn: ({ signal }) => api.remoteBranches(worktree, q, signal),
    staleTime: 60_000,
  });
  return { r };
}
