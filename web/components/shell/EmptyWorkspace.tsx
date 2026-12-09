"use client";

import { FolderPlus, type LucideIcon, TextCursorInput } from "lucide-react";
import type { ReactNode } from "react";

import { ManualPathForm, useAddProject } from "@/components/shell/AddProject";
import type { Project } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * No worktree open. Left: what Canopy is for and what to do next, as rows of
 * actions (Zed / VS Code welcome pages); the projects come first when there
 * are some. Right: the one picture on the page, drawn in the commit graph's
 * own language: agents' worktrees branching off main, each with its changes.
 */
export function EmptyWorkspace({
  projects,
  onProject,
}: {
  projects: Project[] | undefined;
  onProject: (id: string) => void;
}) {
  const adder = useAddProject((p) => onProject(p.id));
  if (!projects) return <div className="flex-1" />;
  const has = projects.length > 0;

  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto">
      <div className="m-auto grid w-full max-w-[64rem] items-center gap-x-16 gap-y-12 px-10 py-16 lg:grid-cols-[minmax(0,27rem)_1fr]">
        <div>
          {/* two lines that never break inside: a wrapped Chinese line strands its last character */}
          <h1 className="font-heading text-[32px] leading-[1.3] font-bold tracking-tight">
            <span className="block whitespace-nowrap">每个 agent 改了什么，</span>
            <span className="block whitespace-nowrap">在这里一眼看清</span>
          </h1>
          <p className="mt-4 text-[15px] leading-[1.75] text-muted-foreground">
            Canopy 打开一个 git 仓库的所有工作区，实时列出每个工作区里改动的文件、提交和分支。它只读不写，也不在磁盘上留下任何东西。
          </p>

          {has && (
            <Group title="项目">
              {projects.map((p) => (
                <ActionRow key={p.id} onClick={() => onProject(p.id)} title={p.path}>
                  <ProjectInitial name={p.name} />
                  <span className="font-medium">{p.name}</span>
                  <span className="ml-auto min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">
                    {p.path.replace(/^\/(Users|home)\/[^/]+/, "~")}
                  </span>
                </ActionRow>
              ))}
            </Group>
          )}

          <Group title={has ? "添加" : "开始"}>
            <ActionRow onClick={adder.pick} disabled={adder.busy}>
              <RowIcon icon={FolderPlus} />
              <span className="font-medium">{adder.label}</span>
              <span className="ml-auto text-[12.5px] text-muted-foreground">在系统窗口里选择文件夹</span>
            </ActionRow>
            <ActionRow onClick={adder.enterPath} disabled={adder.busy}>
              <RowIcon icon={TextCursorInput} />
              <span className="font-medium">输入路径…</span>
              <span className="ml-auto text-[12.5px] text-muted-foreground">远程访问时用这个</span>
            </ActionRow>
            {adder.manual && <ManualPathForm onSubmit={adder.addPath} busy={adder.busy} className="mt-2 pl-2" />}
          </Group>
        </div>

        <WorktreeArt className="hidden w-full max-w-[28rem] justify-self-center text-foreground lg:block" />
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-1.5 px-2 text-[12.5px] font-medium text-muted-foreground">{title}</h2>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

function ActionRow({
  onClick,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="group flex h-9 items-center gap-3 rounded-lg px-2 text-left text-[14px] transition-colors hover:bg-chrome-hover focus-visible:bg-chrome-hover focus-visible:outline-none disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" strokeWidth={1.75} />;
}

function ProjectInitial({ name }: { name: string }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-[4px] bg-foreground/[0.08] text-[9.5px] font-bold">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Lanes like the commit graph: main, and two agent worktrees forked from it. */
function WorktreeArt({ className }: { className?: string }) {
  const LANE = [28, 64, 100];
  const line = "stroke-current opacity-25";
  return (
    <svg viewBox="0 0 340 300" className={cn(className)} role="img" aria-label="从 main 分出的两个 agent 工作区，各自带着改动">
      {/* lanes */}
      {/* the outer worktree forks from an older commit, so lanes never cross */}
      <path d={`M${LANE[0]} 132 V292`} className={line} strokeWidth={2} fill="none" />
      <path d={`M${LANE[0]} 196 C${LANE[0]} 176 ${LANE[1]} 184 ${LANE[1]} 164 V80`} className={line} strokeWidth={2} fill="none" />
      <path d={`M${LANE[0]} 268 C${LANE[0]} 248 ${LANE[2]} 256 ${LANE[2]} 236 V28`} className={line} strokeWidth={2} fill="none" />

      {/* commits */}
      {[
        [LANE[2], 96],
        [LANE[2], 176],
        [LANE[1], 128],
        [LANE[0], 196],
        [LANE[0], 232],
        [LANE[0], 268],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={4} className="fill-island stroke-current opacity-45" strokeWidth={2} />
      ))}

      {/* worktree tips */}
      <Tip x={LANE[2]} y={28} live label="agent/search" add={48} del={12} files={5} />
      <Tip x={LANE[1]} y={80} label="agent/login-fix" add={9} del={3} files={2} />
      <Tip x={LANE[0]} y={132} label="main" />
    </svg>
  );
}

function Tip({
  x,
  y,
  label,
  live,
  add,
  del,
  files,
}: {
  x: number;
  y: number;
  label: string;
  live?: boolean;
  add?: number;
  del?: number;
  files?: number;
}) {
  const textX = 132;
  return (
    <g>
      {live && (
        <circle cx={x} cy={y} r={9} className="origin-center fill-signal/25 motion-safe:animate-ping [transform-box:fill-box]" />
      )}
      <circle cx={x} cy={y} r={5.5} className={live ? "fill-signal" : "fill-current"} />
      <path d={`M${x + 10} ${y} H${textX - 8}`} className="stroke-current opacity-15" strokeWidth={1} strokeDasharray="2 3" />
      <text x={textX} y={y + 4.5} className="fill-current font-mono text-[13px]">
        {label}
      </text>
      {files !== undefined && (
        <text x={textX} y={y + 23} className="font-mono text-[11.5px]">
          <tspan className="fill-muted-foreground">{files} 个文件 </tspan>
          <tspan className="fill-git-add">+{add}</tspan>
          <tspan className="fill-git-del"> −{del}</tspan>
          {live && <tspan className="fill-signal"> 正在改动</tspan>}
        </text>
      )}
    </g>
  );
}
