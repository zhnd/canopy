import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { queries } from "@/api";
import { locationString, useLocationStore, useOpenLocation } from "@/lib/state/location";
import { useDefinitionStore } from "@/modules/files/definition";
import { useGuardWindowClose } from "@/modules/files/draft-store";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";
import { useSettingsStore } from "@/modules/settings/settings-store";
import { GIT_ROUTES } from "../../constants";
import { useWorktreeEvents } from "../../events";
import { useMissing } from "../../missing-store";
import { useGoTo } from "../../navigation";
import { useProjectTabs } from "../../project-tabs-store";
import { useProjectList } from "../../projects-store";
import { savedPage, useSession } from "../../session-store";
import { useGlobalShortcuts } from "../../shortcuts";
import { useFollowUpdates } from "../../update-store";
import { useMenu } from "../../use-menu";
import { useWindowTheme } from "../../use-window-theme";
import { useIsGit, useWorktree } from "../../worktree";

export function useService() {
  const { project, worktree } = useWorktree();
  const projects = useProjectList();
  const worktreeGone = useMissing((s) => !!worktree && s.worktrees.includes(worktree));

  useWorktreeEvents(worktreeGone ? null : worktree);
  useGlobalShortcuts();
  useMenu();
  useGuardWindowClose();
  useWindowTheme();
  useFollowUpdates();
  useRememberPage();
  useDefaultWorktree();
  const goTo = useGoTo();
  const onProject = (id: string) => goTo({ project: id });

  // quick open's code loads on first use, then it stays mounted (close animation)
  const quickOpen = useQuickOpenStore((s) => s.open);
  const [quickOpenLoaded, setQuickOpenLoaded] = useState(false);
  if (quickOpen && !quickOpenLoaded) setQuickOpenLoaded(true);
  // the same for settings, which open with or without a worktree
  const settings = useSettingsStore((s) => s.open);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  if (settings && !settingsLoaded) setSettingsLoaded(true);
  const definition = useDefinitionStore((s) => s.name !== null);

  // the saved projects, checked: names, paths, and which are missing
  const ready = projects.isSuccess;
  // the project this window shows, when the app could not find it
  const missing = projects.data?.find((p) => p.id === project && p.error) ?? null;
  const missingWorktree = !missing && worktreeGone ? worktree : null;
  // a valid project is selected, waiting for its main worktree to resolve: show skeleton instead of EmptyWorkspace
  const resolvingWorktree = !!project && !missing && !worktree && !!projects.data?.some((p) => p.id === project);
  // a view about git in a plain folder: a notice instead
  const pathname = usePathname();
  const notGit = !useIsGit() && GIT_ROUTES.includes(pathname);

  return {
    worktree,
    projects: projects.data,
    onProject,
    quickOpenLoaded,
    settingsLoaded,
    definition,
    ready,
    missing,
    missingWorktree,
    resolvingWorktree,
    notGit,
  };
}

/** Remember each worktree's page, so a new tab or switching back lands there. */
function useRememberPage() {
  const { project, worktree } = useWorktree();
  const pathname = usePathname();
  const params = useLocationStore((s) => s.params);
  const remember = useSession((s) => s.remember);
  useEffect(() => {
    if (worktree) remember(project, worktree, locationString(pathname, params));
  }, [project, worktree, pathname, params, remember]);
}

/**
 * Without a project in this window: the last page (a new window), else the
 * first open project tab, else none (the start page lists the projects);
 * then, without a worktree, that project's main worktree. A worktree that is
 * gone stays: the view says so.
 */
function useDefaultWorktree() {
  const open = useOpenLocation();
  const replaceAll = useLocationStore((s) => s.replaceAll);
  const { project, worktree } = useWorktree();
  const projects = useProjectList();
  const tabs = useProjectTabs((s) => s.open);
  const entry = projects.data?.find((p) => p.id === project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });

  useEffect(() => {
    const list = projects.data;
    if (!list || (project && list.some((p) => p.id === project))) return;
    const last = project ? null : savedPage("last");
    const lastProject = last && new URLSearchParams(last.split("?")[1] ?? "").get("project");
    if (last && list.some((p) => p.id === lastProject)) return open(last, "replace");
    const first = tabs.find((id) => list.some((p) => p.id === id));
    replaceAll(first ? { project: first } : {});
  }, [projects.data, tabs, project, open, replaceAll]);

  useEffect(() => {
    const list = worktrees.data;
    if (!project || !list || worktree) return;
    const main = list.find((w) => w.is_main && !w.bare) ?? list.find((w) => !w.bare);
    if (main) replaceAll({ project, worktree: main.path });
  }, [worktrees.data, project, worktree, replaceAll]);
}
