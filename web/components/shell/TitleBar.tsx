"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronsUpDown, FolderGit2, GitBranch, Lock, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ago, useNow, useTouches } from "@/lib/activity";
import { ApiError, api, keys, type Project, type UpstreamStatus, type Worktree } from "@/lib/api";
import { loadProjects } from "@/lib/state/projects";
import { cn } from "@/lib/utils";

type Props = {
  project: string | null;
  wt: string | null;
  changeCount: number;
  upstream: UpstreamStatus | null;
  onProject: (id: string | null) => void;
  onWorktree: (path: string) => void;
};

export function TitleBar({ project, wt, changeCount, upstream, onProject, onWorktree }: Props) {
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
      <LiveIndicator wt={wt} />
    </header>
  );
}

/** A small canopy: three overlapping leaves. */
function Wordmark() {
  return (
    <div className="mr-3 flex items-center gap-2">
      <svg viewBox="0 0 20 20" className="size-[18px] text-foreground" aria-hidden>
        <circle cx="7" cy="11" r="5" fill="currentColor" opacity="0.35" />
        <circle cx="13" cy="11" r="5" fill="currentColor" opacity="0.55" />
        <circle cx="10" cy="7" r="5" fill="currentColor" />
      </svg>
      <span className="font-heading text-[15px] font-bold tracking-tight">Canopy</span>
    </div>
  );
}

/** Toolbar widget: quiet until hovered (WebStorm main toolbar). */
const WIDGET =
  "flex h-8 items-center gap-2 rounded-lg px-2.5 text-[13px] transition-colors hover:bg-black/[0.045] data-[state=open]:bg-black/[0.06] dark:hover:bg-white/[0.06] dark:data-[state=open]:bg-white/[0.08]";

/** Initials on a hue picked from the name, like JetBrains project icons. */
const AVATAR_HUES = ["#5b8def", "#7a6ff0", "#d0679d", "#e08a3c", "#3aa98b", "#4b9fc6"];
function ProjectAvatar({ name }: { name: string }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const words = name.split(/[-_ .]+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
  return (
    <span
      className="flex size-5 shrink-0 items-center justify-center rounded-[5px] text-[9.5px] font-bold text-white"
      style={{ background: AVATAR_HUES[h % AVATAR_HUES.length] }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

// ---- project ---------------------------------------------------------------

function ProjectSwitcher({ project, onProject }: { project: string | null; onProject: (id: string | null) => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualPath, setManualPath] = useState("");
  const projects = useQuery({ queryKey: keys.projects, queryFn: ({ signal }) => loadProjects(signal) });
  const current = projects.data?.find((p) => p.id === project);

  const add = useMutation({
    mutationFn: (path: string) => api.addProject(path),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: keys.projects });
      onProject(p.id);
      setManual(false);
      setManualPath("");
      setOpen(false);
      toast.success(`已添加 ${p.name}`);
    },
    onError: (e) => toast.error("添加仓库失败", { description: e.message }),
  });

  // The server opens the OS folder dialog: a browser can't reveal absolute paths.
  const pick = useMutation({
    mutationFn: api.pickFolder,
    onSuccess: ({ path }) => path && add.mutate(path),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 501) setManual(true);
      else toast.error("无法打开文件夹选择框", { description: e.message });
    },
  });

  const remove = useMutation({
    mutationFn: (p: Project) => api.removeProject(p.id),
    onSuccess: (_, p) => {
      qc.invalidateQueries({ queryKey: keys.projects });
      if (p.id === project) onProject(null);
      toast(`已移除 ${p.name}`, { description: "只是从 Canopy 移除，磁盘上的文件不受影响" });
    },
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={WIDGET}>
          {current ? <ProjectAvatar name={current.name} /> : <FolderGit2 className="size-4 text-muted-foreground" />}
          <span className="font-bold">{current?.name ?? (projects.data?.length === 0 ? "添加仓库" : "选择项目")}</span>
          <ChevronsUpDown className="size-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder="查找项目" />
          <CommandList>
            <CommandEmpty>没有匹配的项目</CommandEmpty>
            <CommandGroup heading="项目">
              {projects.data?.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`${p.name} ${p.path}`}
                  onSelect={() => {
                    onProject(p.id);
                    setOpen(false);
                  }}
                  className="group"
                >
                  <ProjectAvatar name={p.name} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className={cn(p.id === project && "font-bold")}>{p.name}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">{p.path}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`从 Canopy 移除 ${p.name}`}
                    title="从 Canopy 移除（不删除文件）"
                    className="invisible rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground group-hover:visible group-data-[selected=true]:visible"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove.mutate(p);
                    }}
                  >
                    <X className="size-3.5" />
                  </button>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem onSelect={() => pick.mutate()} disabled={pick.isPending || add.isPending}>
                <Plus className="size-3.5" />
                {pick.isPending ? "在弹出的窗口中选择文件夹…" : add.isPending ? "添加中…" : "添加仓库…"}
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
        {manual && (
          <form
            className="flex gap-2 border-t p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (manualPath.trim()) add.mutate(manualPath.trim());
            }}
          >
            <Input
              autoFocus
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="无法弹出选择框，请输入仓库路径"
              className="h-8 font-mono text-xs"
              spellCheck={false}
            />
            <Button type="submit" size="sm" disabled={!manualPath.trim() || add.isPending}>
              添加
            </Button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ---- worktree --------------------------------------------------------------

function worktreeLabel(w: Worktree) {
  return w.branch ?? (w.head ? `${w.head.slice(0, 7)}（分离）` : "未知");
}

function WorktreeSwitcher({
  project,
  wt,
  changeCount,
  onWorktree,
}: {
  project: string;
  wt: string | null;
  changeCount: number;
  onWorktree: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const worktrees = useQuery({
    queryKey: keys.worktrees(project),
    queryFn: ({ signal }) => api.worktrees(project, signal),
    refetchInterval: 10_000, // agents add / remove worktrees out of band
  });
  const list = worktrees.data?.filter((w) => !w.bare) ?? [];
  const current = list.find((w) => w.path === wt);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(WIDGET, "max-w-[24rem]")}>
          <GitBranch className="size-4 text-muted-foreground" />
          <span className="truncate">{current ? worktreeLabel(current) : "选择工作区"}</span>
          {changeCount > 0 && (
            <span
              className="rounded-full bg-git-mod/12 px-1.5 text-[11px] leading-[18px] text-git-mod tabular-nums"
              title={`${changeCount} 个文件有改动`}
            >
              {changeCount}
            </span>
          )}
          <ChevronsUpDown className="size-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[26rem] p-0">
        <Command>
          <CommandInput placeholder="查找分支或目录" />
          <CommandList>
            <CommandEmpty>没有匹配的工作区</CommandEmpty>
            <CommandGroup heading={`工作区（${list.length}）`}>
              {list.map((w) => (
                <CommandItem
                  key={w.path}
                  value={`${worktreeLabel(w)} ${w.path}`}
                  disabled={w.prunable}
                  onSelect={() => {
                    onWorktree(w.path);
                    setOpen(false);
                  }}
                  className="items-start"
                >
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      w.path === wt ? "bg-signal" : "bg-transparent",
                    )}
                    aria-hidden
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5 font-mono text-[12.5px]">
                      <span className="truncate">{worktreeLabel(w)}</span>
                      {w.is_main && <span className="font-sans text-[11px] text-muted-foreground">主工作区</span>}
                      {w.locked && <Lock className="size-3 text-muted-foreground" aria-label="已锁定" />}
                    </span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground" title={w.path}>
                      {w.path}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ---- live ------------------------------------------------------------------

function LiveIndicator({ wt }: { wt: string | null }) {
  const touches = useTouches(wt);
  const now = useNow(5_000);
  if (!wt) return null;
  const last = touches[0];
  const fresh = last && now - last.at < 15_000;
  return (
    <div
      className="flex items-center gap-2 pr-1.5 text-muted-foreground"
      title={last ? `最近改动：${last.path}（${ago(last.at, now)}）` : "正在监听这个工作区的文件变化"}
    >
      <span className="relative flex size-2">
        {fresh && <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />}
        <span className={cn("relative inline-flex size-2 rounded-full", fresh ? "bg-signal" : "bg-git-add")} />
      </span>
      <span className="text-xs">{fresh ? "正在改动" : "实时"}</span>
    </div>
  );
}
