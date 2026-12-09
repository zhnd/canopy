import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import { diffStats, messageBody } from "../../libs";
import { useFileView } from "../../use-file-view";
import type { Props } from "./types";

export function useService({ worktree, sha }: Props) {
  const q = useQuery({
    queryKey: keys.commit(worktree, sha),
    queryFn: ({ signal }) => api.commit(worktree, sha, signal),
  });
  const [view, setView] = useFileView();
  const body = q.data ? messageBody(q.data.message) : "";
  const { add, del } = diffStats(q.data?.files ?? []);
  return { q, view, setView, body, add, del };
}
