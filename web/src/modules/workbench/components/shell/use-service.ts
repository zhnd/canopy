import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { queries } from "@/api";
import { useDefinitionStore } from "@/modules/files/definition";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";

import { useWorktreeEvents } from "../../events";
import { useGoTo } from "../../navigation";
import { projectsQuery } from "../../projects-store";
import { savedPage, useSession } from "../../session-store";
import { useGlobalShortcuts } from "../../shortcuts";
import { useWorktree } from "../../worktree";

export function useService() {
  const { wt } = useWorktree();
  const projects = useQuery(projectsQuery);

  // after the saved projects are registered again, or the server refuses the stream
  useWorktreeEvents(projects.isSuccess ? wt : null);
  useGlobalShortcuts();
  useRememberPage();
  useDefaultWorktree();
  const goTo = useGoTo();
  const onProject = (id: string) => goTo({ project: id });

  // quick open's code loads on first use, then it stays mounted (close animation)
  const quickOpen = useQuickOpenStore((s) => s.open);
  const [quickOpenLoaded, setQuickOpenLoaded] = useState(false);
  if (quickOpen && !quickOpenLoaded) setQuickOpenLoaded(true);
  const definition = useDefinitionStore((s) => s.name !== null);

  return { wt, projects: projects.data, onProject, quickOpenLoaded, definition };
}

/** Remember each worktree's page, so a reload, a bare address or switching back lands there. */
function useRememberPage() {
  const { project, wt } = useWorktree();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const remember = useSession((s) => s.remember);
  useEffect(() => {
    if (wt) remember(project, wt, search ? `${pathname}?${search}` : pathname);
  }, [project, wt, pathname, search, remember]);
}

/**
 * Without a project in the URL: the last page, else the first project; then
 * that project's main worktree. These replace the history entry.
 */
function useDefaultWorktree() {
  const router = useRouter();
  const pathname = usePathname();
  const { project, wt } = useWorktree();
  const projects = useQuery(projectsQuery);
  const worktrees = useQuery({ ...queries.worktrees(project ?? ""), enabled: !!project });

  useEffect(() => {
    const list = projects.data;
    if (!list || (project && list.some((p) => p.id === project))) return;
    const last = project ? null : savedPage("last");
    const lastProject = last && new URL(last, window.location.origin).searchParams.get("p");
    if (last && list.some((p) => p.id === lastProject)) return router.replace(last, { scroll: false });
    const first = list[0]?.id;
    router.replace(first ? `${pathname}?${new URLSearchParams({ p: first })}` : pathname, { scroll: false });
  }, [projects.data, project, router, pathname]);

  useEffect(() => {
    const list = worktrees.data;
    if (!project || !list || (wt && list.some((w) => w.path === wt))) return;
    const main = list.find((w) => w.is_main && !w.bare) ?? list.find((w) => !w.bare);
    if (main) router.replace(`${pathname}?${new URLSearchParams({ p: project, wt: main.path })}`, { scroll: false });
  }, [worktrees.data, project, wt, router, pathname]);
}
