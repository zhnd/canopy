"use client";

import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { FileStack, GitCompareArrows, Search, X } from "lucide-react";
import { memo, type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, keys, type LogScope } from "@/lib/api";
import { parseLogQuery } from "@/lib/git-links";
import { absTime, relTime } from "@/lib/time";
import { updateGitView, useGitView } from "@/lib/state/git-view";
import { type GraphRow, lanePositions } from "@/lib/graph";
import { useDebouncedInput } from "@/lib/use-debounced-input";
import { cn } from "@/lib/utils";

import { ChangedFiles, FileViewToggle, useFileView } from "./git/ChangedFiles";
import { Avatar } from "./git/Avatar";
import { CommitMenuItems, GraphSvg, RefBadge, type RowActions, useGraphRows } from "./GitPane";
import { ListContextMenu } from "./shell/ListContextMenu";

const ROW = 28;
const COLS = "grid-cols-[minmax(0,1fr)_9rem_7rem_5.5rem]";

/**
 * The Git view's main area (GitLens Commit Graph / WebStorm Log): graph +
 * message, author, date and id in columns; the selected commit's message and
 * changed files on the right. Files open in the detail dialog, so the graph
 * keeps its place.
 */
export function GraphView({
  wt,
  actions,
  openCommit,
  openPath,
  switcher,
}: {
  wt: string;
  actions: RowActions;
  /** Commit / file shown in the detail dialog, highlighted here. */
  openCommit: string | null;
  openPath: string | null;
  /** Graph / compare switch, shown first in the header. */
  switcher: ReactNode;
}) {
  // search (committed after typing pauses, see GraphSearch) and scope are kept
  // per worktree; the side bar sets the search too (a branch or an author)
  const query = useGitView(wt, (s) => s.graphQuery);
  const scope = useGitView(wt, (s) => s.logScope);
  const filter = useMemo(() => parseLogQuery(query), [query]);
  const { q, rows } = useGraphRows(wt, scope, filter);
  const [selected, setSelected] = useState<string | null>(openCommit);
  useEffect(() => {
    if (openCommit) setSelected(openCommit);
  }, [openCommit]);
  const selectedIndex = rows.findIndex((r) => r.commit.sha === selected);

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 20,
  });
  const visible = virtual.getVirtualItems();
  const firstIndex = visible[0]?.index ?? 0;
  const lastIndex = visible.at(-1)?.index ?? 0;
  // lane positions shared by the rows on screen: lanes only passing by are folded
  // (same positions give the same array, so rows re-render only when they change)
  const laneXs = useMemo(() => lanePositions(rows.slice(firstIndex, lastIndex + 1)), [rows, firstIndex, lastIndex]);
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && lastIndex >= rows.length - 40) q.fetchNextPage();
  }, [lastIndex, rows.length, q]);
  // default selection: the first commit once loaded, or again after a new search
  useEffect(() => {
    if (rows[0] && (!selected || (selectedIndex < 0 && !q.hasNextPage))) setSelected(rows[0].commit.sha);
  }, [rows, selected, selectedIndex, q.hasNextPage]);

  const select = (i: number) => {
    const r = rows[Math.max(0, Math.min(rows.length - 1, i))];
    if (!r) return;
    setSelected(r.commit.sha);
    virtual.scrollToIndex(rows.indexOf(r), { align: "auto" });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        {switcher}
        <Select value={scope} onValueChange={(v) => updateGitView(wt, { logScope: v as LogScope })}>
          <SelectTrigger size="sm" className="h-7 w-auto gap-1 border-0 bg-transparent px-2 text-[12.5px] shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="current">当前分支</SelectItem>
            <SelectItem value="local">本地分支</SelectItem>
            <SelectItem value="all">全部分支</SelectItem>
          </SelectContent>
        </Select>
        <GraphSearch wt={wt} />
        {query && q.data && (
          <span className="text-[12px] text-muted-foreground">
            {rows.length}
            {q.hasNextPage ? "+" : ""} 个匹配的提交
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={cn("grid shrink-0 gap-3 border-b px-3 py-1.5 text-[11.5px] text-muted-foreground", COLS)}>
            <span>提交</span>
            <span>作者</span>
            <span>日期</span>
            <span>提交号</span>
          </div>
          {q.error ? (
            <p className="p-4 text-sm text-destructive">读取提交历史失败：{q.error.message}</p>
          ) : !q.data ? (
            <p className="p-4 text-sm text-muted-foreground">正在读取提交历史…</p>
          ) : rows.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">没有匹配的提交</p>
          ) : (
            <ListContextMenu
              items={(sha) => {
                const c = rows.find((r) => r.commit.sha === sha)?.commit;
                return c ? <CommitMenuItems commit={c} actions={actions} /> : null;
              }}
            >
              <div
                ref={scroller}
                className="min-h-0 flex-1 overflow-y-auto outline-none"
                tabIndex={0}
                role="listbox"
                aria-label="提交"
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") select(selectedIndex + 1);
                  else if (e.key === "ArrowUp") select(selectedIndex - 1);
                  else if (e.key === "Enter" && selected) actions.openCommit(selected);
                  else return;
                  e.preventDefault();
                }}
              >
                <div className="relative" style={{ height: virtual.getTotalSize() }}>
                  {visible.map((v) => {
                    const row = rows[v.index];
                    return (
                      <CommitRow
                        key={row.commit.sha}
                        row={row}
                        xs={laneXs}
                        top={v.start}
                        selected={row.commit.sha === selected}
                        onSelect={setSelected}
                        actions={actions}
                      />
                    );
                  })}
                </div>
              </div>
            </ListContextMenu>
          )}
        </div>
        <aside className="flex w-[24rem] shrink-0 flex-col border-l" aria-label="提交详情">
          {selected ? (
            <CommitDetails
              key={selected}
              wt={wt}
              sha={selected}
              openPath={openCommit === selected ? openPath : null}
              actions={actions}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}

/** The search box: typing re-renders only this; the graph follows once typing pauses. */
function GraphSearch({ wt }: { wt: string }) {
  const query = useGitView(wt, (s) => s.graphQuery);
  const [text, setText, flush] = useDebouncedInput(query, (graphQuery) => updateGitView(wt, { graphQuery }), 300);
  return (
    <InputGroup className="h-8 max-w-md flex-1 bg-background">
      <InputGroupAddon>
        <Search className="size-3.5" />
      </InputGroupAddon>
      <InputGroupInput
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") flush();
          if (e.key === "Escape") flush("");
        }}
        placeholder="搜索说明、@作者、file:路径、branch:分支、#提交号"
        aria-label="搜索提交"
        spellCheck={false}
        className="text-[12.5px]"
      />
      {text && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="清除搜索" onClick={() => flush("")}>
            <X className="size-3.5" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

/**
 * One commit row. Memoized: scrolling (new virtual positions) and selection
 * changes re-render only the rows whose position or selection changed.
 */
const CommitRow = memo(function CommitRow({
  row,
  xs,
  top,
  selected,
  onSelect,
  actions,
}: {
  row: GraphRow;
  xs: number[];
  top: number;
  selected: boolean;
  onSelect: (sha: string) => void;
  actions: RowActions;
}) {
  const c = row.commit;
  return (
    <div
      role="option"
      data-menu-key={c.sha}
      aria-selected={selected}
      onClick={() => onSelect(c.sha)}
      onDoubleClick={() => actions.openCommit(c.sha)}
      className={cn(
        "absolute inset-x-0 grid cursor-default items-center gap-3 px-3 text-[13px] hover:bg-chrome-hover",
        COLS,
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
      style={{ top, height: ROW }}
    >
      {/* Stays inside its column. When narrow, the ref badges give way first
          (they shrink, then are cut off); the message keeps at least 6rem. */}
      <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
        <GraphSvg row={row} xs={xs} />
        <span className={cn("min-w-24 truncate", row.isHead && "font-bold")}>{c.subject}</span>
        {c.refs.length > 0 && (
          <span className="flex min-w-0 shrink-[999] items-center gap-1 overflow-hidden">
            {c.refs.slice(0, 3).map((r) => (
              <span key={`${r.kind}:${r.name}`} className="flex min-w-0 max-w-48">
                <RefBadge r={r} short />
              </span>
            ))}
            {c.refs.length > 3 && <span className="shrink-0 text-[11px] text-muted-foreground">+{c.refs.length - 3}</span>}
          </span>
        )}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <Avatar name={c.author} size={16} />
        <span className="truncate" title={c.email}>
          {c.author}
        </span>
      </span>
      <span className="truncate text-muted-foreground tabular-nums" title={absTime(c.time)}>
        {relTime(c.time)}
      </span>
      <span className="font-mono text-[12px] text-muted-foreground">{c.sha.slice(0, 7)}</span>
    </div>
  );
});

/** Right-hand panel: the selected commit's message and changed files. */
function CommitDetails({
  wt,
  sha,
  openPath,
  actions,
}: {
  wt: string;
  sha: string;
  openPath: string | null;
  actions: RowActions;
}) {
  const q = useQuery({ queryKey: keys.commit(wt, sha), queryFn: ({ signal }) => api.commit(wt, sha, signal) });
  const [view, setView] = useFileView();
  if (q.error) return <p className="p-4 text-sm text-destructive">{q.error.message}</p>;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">读取提交…</p>;
  const c = q.data;
  const body = c.message.split("\n").slice(1).join("\n").trim();
  const add = c.files.reduce((n, f) => n + (f.additions ?? 0), 0);
  const del = c.files.reduce((n, f) => n + (f.deletions ?? 0), 0);
  return (
    // the message keeps its place; the file list (possibly thousands) scrolls on its own
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="max-h-[45%] shrink-0 overflow-y-auto border-b p-4">
        <p className="text-[14px] leading-snug font-bold">{c.subject}</p>
        {body && <p className="mt-2 line-clamp-[12] text-[12.5px] leading-relaxed whitespace-pre-wrap text-foreground/75">{body}</p>}
        <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Avatar name={c.author} size={20} />
          <span className="text-foreground/85">{c.author}</span>
          <span title={absTime(c.time)}>{relTime(c.time)}</span>
          <span className="ml-auto font-mono">{c.sha.slice(0, 7)}</span>
        </div>
        {c.refs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {c.refs.slice(0, 8).map((r) => (
              <RefBadge key={`${r.kind}:${r.name}`} r={r} />
            ))}
            {c.refs.length > 8 && <span className="text-[11px] text-muted-foreground">+{c.refs.length - 8}</span>}
          </div>
        )}
        <div className="mt-3 flex gap-1.5">
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-[12px]" onClick={() => actions.openCommit(c.sha)}>
            <FileStack className="size-3.5" />
            查看全部 diff
          </Button>
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-[12px]" onClick={() => actions.compareWith(c.sha)}>
            <GitCompareArrows className="size-3.5" />
            与工作区对比
          </Button>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 px-3.5 pt-3 pb-1 text-[12.5px] font-bold text-muted-foreground">
        <span>{c.files.length} 个文件</span>
        <span className="font-mono text-[11.5px] font-normal">
          <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
        </span>
        <span className="ml-auto">
          <FileViewToggle view={view} onChange={setView} />
        </span>
      </div>
      <ChangedFiles
        className="px-1.5 pb-3"
        files={c.files}
        view={view}
        selectedPath={openPath}
        onOpen={(f) => actions.openFile(c.sha, f.path)}
      />
    </div>
  );
}
