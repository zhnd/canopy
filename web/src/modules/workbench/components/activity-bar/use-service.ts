import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";

import { queries } from "@/api";
import { useUrl } from "@/lib/url";

import { useSideBar } from "../../side-bar-store";
import { useOpenWorktree } from "../../worktree";

export function useService() {
  const worktree = useOpenWorktree();
  const pathname = usePathname();
  const url = useUrl();
  const changeCount = useQuery(queries.changes(worktree)).data?.length ?? 0;
  const toggle = useSideBar((s) => s.toggle);
  const show = useSideBar((s) => s.show);
  const click = (e: MouseEvent, active: boolean) => {
    if (!active) return show();
    e.preventDefault();
    toggle();
  };
  return { pathname, url, changeCount, click };
}
