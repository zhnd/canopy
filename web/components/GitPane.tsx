"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Cloud, GitBranch, History, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { useMemo } from "react";

import { PaneHeader, PaneMessage } from "@/components/shell/Pane";
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  api,
  type CommitSummary,
  type FileHistoryEntry,
  keys,
  type LogFilter,
  type LogScope,
  type RefLabel,
  type UpstreamStatus,
} from "@/lib/api";
import { hostName, webCommitUrl } from "@/lib/git-links";
import {
  CIRCLE_RADIUS,
  type GraphRow,
  layoutPages,
  REF_COLOR,
  REMOTE_REF_COLOR,
  rowShape,
  SWIMLANE_HEIGHT,
} from "@/lib/graph";
import { relTime } from "@/lib/time";
import { type GitSideTab, updateGitView, useGitView } from "@/lib/state/git-view";
import { cn } from "@/lib/utils";

import { RepoPane } from "./RepoPane";
import { VirtualList } from "./shell/VirtualList";


/** Compare state lives in the app (and the URL); the pane edits it. */
export type CompareState = { base: string | null; committedOnly: boolean };

type Props = {
  wt: string;
  /** File open in the editor (for the file history tab). */
  path: string | null;
  selectedCommit: string | null;
  /** Whole commit: message + every file's diff. */
  onOpenCommit: (sha: string) => void;
  /** One file of a commit, side by side. */
  onOpenFile: (sha: string, path: string) => void;
  /** https URL of origin (for "open on CNB/GitHub"). */
  web: string | null;
  /** Compare the working tree with a ref (opens the compare in the main area). */
  onCompareWith: (ref: string) => void;
  /** Open a file of the working tree (current version). */
  onOpenWorkingFile: (path: string) => void;
  onShowFileHistory: (path: string) => void;
  /** Lines whose history to show instead of the whole file's (git log -L). */
  lineRange: { path: string; start: number; end: number } | null;
  onClearLineRange: () => void;
  onOpenRevision: (sha: string, path: string) => void;
  upstream: UpstreamStatus | null;
};

/** Side bar of the Git view (WebStorm Log style): refs and file history; the graph or a compare fills the main area. */
export function GitPane({
  wt,
  path,
  selectedCommit,
  onOpenCommit,
  onOpenFile,
  web,
  onCompareWith,
  onOpenWorkingFile,
  onShowFileHistory,
  lineRange,
  onClearLineRange,
  onOpenRevision,
  upstream,
}: Props) {
  // the side bar tab is kept per worktree
  const tab = useGitView(wt, (s) => s.sideTab);
  const actions: RowActions = {
    openCommit: onOpenCommit,
    openFile: onOpenFile,
    openWorkingFile: onOpenWorkingFile,
    showFileHistory: onShowFileHistory,
    compareWith: onCompareWith,
    web,
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="Git">
        {upstream && (
          <span
            className="flex items-center gap-1.5 font-mono text-[11.5px] text-muted-foreground"
            title={`相对 ${upstream.upstream}：${upstream.ahead} 个提交未推送，${upstream.behind} 个提交未拉取`}
          >
            {upstream.ahead === 0 && upstream.behind === 0 ? (
              <span className="font-sans">已与上游同步</span>
            ) : (
              <>
                <span className={upstream.ahead ? "text-foreground" : ""}>↑{upstream.ahead}</span>
                <span className={upstream.behind ? "text-foreground" : ""}>↓{upstream.behind}</span>
              </>
            )}
          </span>
        )}
      </PaneHeader>
      <div className="flex items-center gap-2 px-2.5 pb-2">
        <ToggleGroup
          type="single"
          size="sm"
          value={tab}
          onValueChange={(v) => v && updateGitView(wt, { sideTab: v as GitSideTab })}
          className="h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
          aria-label="Git 视图"
        >
          <ToggleGroupItem value="repo" className={SEGMENT}>
            仓库
          </ToggleGroupItem>
          <ToggleGroupItem value="file" className={SEGMENT}>
            文件历史
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      {tab === "repo" ? (
        <RepoPane
          wt={wt}
          actions={{
            ...actions,
            // filter the main area's graph by a branch or an author
            showInGraph: (graphQuery) => updateGitView(wt, { graphQuery, main: "graph" }),
          }}
        />
      ) : path ? (
        <FileHistory
          key={`${wt}:${path}:${lineRange?.path === path ? `${lineRange.start}-${lineRange.end}` : ""}`}
          wt={wt}
          path={path}
          range={lineRange?.path === path ? lineRange : null}
          onClearRange={onClearLineRange}
          selected={selectedCommit}
          onOpen={onOpenFile}
          onOpenRevision={onOpenRevision}
        />
      ) : (
        <PaneMessage>打开一个文件后，这里会列出改过它的所有提交</PaneMessage>
      )}
    </div>
  );
}

const SEGMENT =
  "h-6 rounded-md px-2.5 text-[12px] text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-island data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.12)]";

// ---- commit graph ---------------------------------------------------------------

/** What a commit / file row can do (menus, keyboard). */
export type RowActions = {
  openCommit: (sha: string) => void;
  openFile: (sha: string, path: string) => void;
  openWorkingFile: (path: string) => void;
  showFileHistory: (path: string) => void;
  compareWith: (sha: string) => void;
  web: string | null;
};

// ---- context menus (read-only actions) ----------------------------------------------

function copy(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(label, { description: text }));
}

/** Menu items for a commit (shown by a list's shared ListContextMenu). */
export function CommitMenuItems({ commit, actions }: { commit: CommitSummary; actions: RowActions }) {
  return (
    <>
      <ContextMenuItem onSelect={() => actions.openCommit(commit.sha)}>查看整个提交</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.compareWith(commit.sha)}>与工作区对比</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => copy(commit.sha, "已复制提交号")}>复制提交号</ContextMenuItem>
      <ContextMenuItem onSelect={() => copy(commit.subject, "已复制提交标题")}>复制提交标题</ContextMenuItem>
      {actions.web && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => window.open(webCommitUrl(actions.web!, commit.sha), "_blank")}>
            在 {hostName(actions.web)} 上打开
          </ContextMenuItem>
        </>
      )}
    </>
  );
}

/**
 * The lanes and node of one commit row (VS Code's renderSCMHistoryItemGraph),
 * with lanes at `xs`: the positions shared by the rows on screen, where lanes
 * only passing by are folded narrow and drawn lighter (see lanePositions).
 */
export function GraphSvg({ row, xs }: { row: GraphRow; xs?: number[] }) {
  const shape = rowShape(row, xs);
  const { circle } = shape;
  return (
    <svg width={shape.width} height={SWIMLANE_HEIGHT} className="shrink-0 overflow-visible" aria-hidden>
      {shape.paths.map((p, i) => (
        <path
          key={i}
          d={p.d}
          stroke={p.color}
          strokeWidth={p.faint ? 1 : 1.5}
          strokeOpacity={p.faint ? 0.45 : 1}
          fill="none"
          strokeLinecap="round"
        />
      ))}
      {circle.kind === "head" ? (
        <>
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS + 2.5} fill={circle.color} />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 0.5} className="fill-island" />
        </>
      ) : circle.kind === "merge" ? (
        <>
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS + 1.5} fill={circle.color} />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 1} className="fill-island" />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 2.5} fill={circle.color} />
        </>
      ) : (
        <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS} fill={circle.color} className="stroke-island" strokeWidth={1.5} />
      )}
    </svg>
  );
}

/** Log pages for a scope + filter, laid out as graph rows. */
export function useGraphRows(wt: string, scope: LogScope, filter: LogFilter) {
  const q = useInfiniteQuery({
    queryKey: keys.log(wt, scope, filter),
    queryFn: ({ pageParam, signal }) => api.log(wt, scope, pageParam, filter, signal),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.more ? all.reduce((n, p) => n + p.commits.length, 0) : undefined),
  });
  const upstream = q.data?.pages[0]?.upstream ?? null;
  const rows = useMemo(() => {
    const pages = q.data?.pages.map((p) => p.commits) ?? [];
    // the current branch is on the first page that has HEAD (usually the first)
    let head: string | undefined;
    for (const commits of pages) {
      head = commits.find((c) => c.refs.some((r) => r.kind === "head"))?.refs.find((r) => r.kind === "head")?.name;
      if (head) break;
    }
    const colors = new Map<string, string>();
    if (head) colors.set(head, REF_COLOR);
    if (upstream) colors.set(upstream, REMOTE_REF_COLOR);
    // only pages not laid out before are computed (see layoutPages)
    return layoutPages(pages, colors);
  }, [q.data, upstream]);
  return { q, rows };
}


export function RefBadge({ r, short }: { r: RefLabel; short?: boolean }) {
  const label = short && r.kind === "remote" ? r.name.replace(/^[^/]+\//, "") : r.name;
  const Icon = r.kind === "tag" ? Tag : r.kind === "remote" ? Cloud : GitBranch;
  const color = r.kind === "head" ? REF_COLOR : r.kind === "remote" ? REMOTE_REF_COLOR : undefined;
  return (
    <span
      className="flex min-w-0 items-center gap-1 rounded-full border px-1.5 text-[11px] leading-[18px]"
      style={color ? { color, borderColor: `${color}66` } : undefined}
      title={r.name}
    >
      <Icon className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  );
}

// ---- file history ----------------------------------------------------------------

function FileHistory({
  wt,
  path,
  range,
  onClearRange,
  selected,
  onOpen,
  onOpenRevision,
}: {
  wt: string;
  path: string;
  range: { start: number; end: number } | null;
  onClearRange: () => void;
  selected: string | null;
  onOpen: (sha: string, path: string) => void;
  onOpenRevision: (sha: string, path: string) => void;
}) {
  const fileQ = useInfiniteQuery({
    queryKey: keys.fileHistory(wt, path),
    queryFn: ({ pageParam, signal }) => api.fileHistory(wt, path, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.more ? all.reduce((n, p) => n + p.entries.length, 0) : undefined),
    enabled: !range,
  });
  const lineQ = useQuery({
    queryKey: keys.lineHistory(wt, path, range?.start ?? 0, range?.end ?? 0),
    queryFn: ({ signal }) => api.lineHistory(wt, path, range!.start, range!.end, signal),
    enabled: !!range,
  });
  const entries: FileHistoryEntry[] = range
    ? (lineQ.data ?? []).map((c) => ({ ...c, path, status: "M" }))
    : (fileQ.data?.pages.flatMap((p) => p.entries) ?? []);
  const loaded = range ? !!lineQ.data : !!fileQ.data;
  const error = range ? lineQ.error : fileQ.error;
  const name = path.split("/").pop();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="flex items-center gap-1.5 px-3.5 pb-1.5 text-[12px] text-muted-foreground">
        <History className="size-3.5" />
        <span className="truncate text-foreground">{name}</span>
        {range && (
          <span className="flex shrink-0 items-center gap-1 rounded-md bg-chrome-active py-0.5 pr-1 pl-1.5 text-foreground">
            第 {range.start}
            {range.end > range.start ? `–${range.end}` : ""} 行
            <button type="button" onClick={onClearRange} aria-label="查看整个文件的历史" className="rounded p-0.5 hover:bg-foreground/10">
              <X className="size-3" />
            </button>
          </span>
        )}
        {loaded && <span className="ml-auto shrink-0 tabular-nums">{entries.length} 个提交</span>}
      </p>
      {error ? (
        <PaneMessage tone="error">读取历史失败：{error.message}</PaneMessage>
      ) : !loaded ? (
        <PaneMessage>{range ? "正在追踪这几行的历史（git log -L）…" : "正在读取文件历史（会跟踪重命名）…"}</PaneMessage>
      ) : entries.length === 0 ? (
        <PaneMessage>{range ? "这几行还没有被提交过" : "这个文件还没有被提交过"}</PaneMessage>
      ) : (
        <VirtualList
          className="px-1.5 pb-2"
          items={entries}
          getKey={(e) => e.sha}
          estimateSize={56}
          // older commits load as the list nears its end, like the commit graph
          onEndReached={() => !range && fileQ.hasNextPage && !fileQ.isFetchingNextPage && fileQ.fetchNextPage()}
          footer={
            !range && fileQ.isFetchingNextPage ? <p className="px-2 py-2 text-xs text-muted-foreground">读取更早的提交…</p> : null
          }
          renderItem={(e) => (
            <div className="group relative">
              <HistoryItem
                commit={e}
                note={e.path !== path ? `当时叫 ${e.path}` : e.status === "A" ? "新增" : null}
                selected={e.sha === selected}
                onClick={() => onOpen(e.sha, e.path)}
              />
              {e.status !== "D" && (
                <button
                  type="button"
                  onClick={() => onOpenRevision(e.sha, e.path)}
                  className="absolute top-1.5 right-2.5 hidden rounded-md border bg-island px-1.5 text-[11.5px] text-muted-foreground group-hover:block hover:text-foreground"
                  title="查看这个版本的完整文件"
                >
                  查看此版本
                </button>
              )}
            </div>
          )}
        />
      )}
    </div>
  );
}

export function HistoryItem({
  commit,
  note,
  selected,
  onClick,
  ...rest
}: {
  commit: CommitSummary;
  note: string | null;
  selected: boolean;
  onClick: () => void;
} & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      onClick={onClick}
      aria-selected={selected}
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-md px-2.5 py-1.5 text-left hover:bg-chrome-hover",
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
    >
      <span className="line-clamp-2 text-[13px] leading-snug">{commit.subject}</span>
      <span className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
        <span className="truncate">{commit.author}</span>
        <span className="shrink-0 tabular-nums">{relTime(commit.time)}</span>
        <span className="ml-auto shrink-0 font-mono">{commit.sha.slice(0, 7)}</span>
      </span>
      {note && <span className="truncate font-mono text-[11px] text-muted-foreground">{note}</span>}
    </button>
  );
}
