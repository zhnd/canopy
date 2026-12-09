import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { queries } from "@/api";
import { locationString, useLocationStore, useOpenLocation } from "@/lib/state/location";
import { useDefinitionStore } from "@/modules/files/definition";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";
import { useSettingsStore } from "@/modules/settings/settings-store";

import { useWorktreeEvents } from "../../events";
import { useMissing } from "../../missing-store";
import { useGoTo } from "../../navigation";
import { useProjectList } from "../../projects-store";
import { savedPage, useSession } from "../../session-store";
import { useGlobalShortcuts } from "../../shortcuts";
import { useThemeColor } from "../../use-theme-color";
import { useWorktree } from "../../worktree";

export function useService() {
  const { project, worktree } = useWorktree();
  const projects = useProjectList();
  const worktreeGone = useMissing((s) => !!worktree && s.worktrees.includes(worktree));

  useWorktreeEvents(worktreeGone ? null : worktree);
  useGlobalShortcuts();
  useThemeColor();
  useRememberPage();
  useCleanAddress();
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

  // the saved projects, checked with the server: names, paths, and which are missing
  const ready = projects.isSuccess;
  // nothing while the first check runs (a few milliseconds); a message once it failed
  const waiting = !ready && (projects.isError || projects.failureCount > 0);
  const error = projects.isError ? projects.error.message : null;
  // the project this tab shows, when the server could not find it
  const missing = projects.data?.find((p) => p.id === project && p.error) ?? null;
  const missingWorktree = !missing && worktreeGone ? worktree : null;

  return {
    worktree,
    projects: projects.data,
    onProject,
    quickOpenLoaded,
    settingsLoaded,
    definition,
    ready,
    waiting,
    error,
    missing,
    missingWorktree,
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
 * The address shows only the view. An address from before (or a link) may
 * still carry parameters: drop them, keeping the token, which the API client
 * moves into storage itself.
 */
function useCleanAddress() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const extra = [...url.searchParams.keys()].filter((name) => name !== "token");
    if (extra.length === 0) return;
    for (const name of extra) url.searchParams.delete(name);
    window.history.replaceState(null, "", url);
  }, []);
}

/**
 * Without a project in this tab: the last page (a new tab), else the first
 * project; then, without a worktree, that project's main worktree. A
 * worktree that is gone stays: the view says so.
 */
function useDefaultWorktree() {
  const open = useOpenLocation();
  const replaceAll = useLocationStore((s) => s.replaceAll);
  const { project, worktree } = useWorktree();
  const projects = useProjectList();
  const entry = projects.data?.find((p) => p.id === project);
  const worktrees = useQuery({ ...queries.worktrees(entry?.path ?? ""), enabled: !!entry && !entry.error });

  useEffect(() => {
    const list = projects.data;
    if (!list || (project && list.some((p) => p.id === project))) return;
    const last = project ? null : savedPage("last");
    const lastProject = last && new URLSearchParams(last.split("?")[1] ?? "").get("project");
    if (last && list.some((p) => p.id === lastProject)) return open(last, "replace");
    const first = list[0]?.id;
    replaceAll(first ? { project: first } : {});
  }, [projects.data, project, open, replaceAll]);

  useEffect(() => {
    const list = worktrees.data;
    if (!project || !list || worktree) return;
    const main = list.find((w) => w.is_main && !w.bare) ?? list.find((w) => !w.bare);
    if (main) replaceAll({ project, worktree: main.path });
  }, [worktrees.data, project, worktree, replaceAll]);
}
