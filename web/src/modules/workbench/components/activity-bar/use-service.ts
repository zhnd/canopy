import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";

import { queries } from "@/api";
import { useSettingsStore } from "@/modules/settings/settings-store";

import { GIT_ROUTES } from "../../constants";
import { useSideBar } from "../../side-bar-store";
import { useIsGit, useOpenWorktree } from "../../worktree";
import { VIEWS } from "./constants";

export function useService() {
  const worktree = useOpenWorktree();
  const pathname = usePathname();
  // a plain folder has no changes or history: only the files and search
  const git = useIsGit();
  const views = git ? VIEWS : VIEWS.filter((v) => !GIT_ROUTES.includes(v.route));
  const changeCount = useQuery({ ...queries.changes(worktree), enabled: git }).data?.length ?? 0;
  const toggle = useSideBar((s) => s.toggle);
  const show = useSideBar((s) => s.show);
  const openSettings = useSettingsStore((s) => s.show);
  const click = (e: MouseEvent, active: boolean) => {
    if (!active) return show();
    e.preventDefault();
    toggle();
  };
  return { views, pathname, changeCount, click, openSettings };
}
