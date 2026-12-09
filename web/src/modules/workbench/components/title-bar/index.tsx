"use client";

import { ConnectionWarning } from "../connection-warning";
import { ProjectSwitcher } from "../project-switcher";
import { Wordmark } from "../wordmark";
import { WorktreeSwitcher } from "../worktree-switcher";
import { useService } from "./use-service";

/** The top bar: project and worktree switchers, ahead / behind the upstream, the connection state. */
export function TitleBar() {
  const { project, wt, onProject, onWorktree, changeCount, upstream } = useService();
  return (
    <header className="flex h-12 shrink-0 items-center gap-1 px-3">
      <Wordmark />
      <ProjectSwitcher project={project} onProject={onProject} />
      {project && (
        <>
          <WorktreeSwitcher project={project} wt={wt} changeCount={changeCount} onWorktree={onWorktree} />
          {upstream && (upstream.ahead > 0 || upstream.behind > 0) && (
            <span
              className="font-mono text-[12px] text-muted-foreground"
              title={`相对 ${upstream.upstream}：${upstream.ahead} 个提交未推送，${upstream.behind} 个提交未拉取`}
            >
              {upstream.ahead > 0 && <span className="text-foreground">↑{upstream.ahead}</span>}{" "}
              {upstream.behind > 0 && <span className="text-foreground">↓{upstream.behind}</span>}
            </span>
          )}
        </>
      )}
      <div className="flex-1" />
      <ConnectionWarning />
    </header>
  );
}
