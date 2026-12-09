import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ worktree }: Props) {
  const r = useQuery({
    queryKey: keys.stashes(worktree),
    queryFn: ({ signal }) => api.stashes(worktree, signal),
    staleTime: 30_000,
  });
  return { r };
}
