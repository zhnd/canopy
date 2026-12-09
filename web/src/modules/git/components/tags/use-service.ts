import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ worktree, q, open }: Props) {
  const r = useQuery({
    queryKey: keys.tags(worktree, q),
    queryFn: ({ signal }) => api.tags(worktree, q, signal),
    enabled: open,
    staleTime: 60_000,
  });
  return { r };
}
