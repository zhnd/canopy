"use client";

import { type FileDiffMetadata, parseDiffFromFile } from "@pierre/diffs";
import {
  CodeView,
  type CodeViewDiffItem,
  type CodeViewFileItem,
  type CodeViewHandle,
  type SelectedLineRange,
  type TokenEventBase,
} from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Columns2,
  Copy,
  File as FileIcon,
  FileWarning,
  Folder,
  History,
  Rows2,
  SquareArrowOutUpRight,
  UserRound,
  WrapText,
} from "lucide-react";
import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api, type FileContent, type FileDiff, keys } from "@/lib/api";
import { vscodeUrl } from "@/lib/editor-links";
import { codeOptions, LINE_HEIGHT } from "@/lib/highlight";
import { absTime, relTime } from "@/lib/time";

import { cn } from "@/lib/utils";
import { type Preferences, usePreferences } from "@/lib/state/preferences";

export type ViewerHandle = CodeViewHandle<undefined, undefined>;

/** Cmd/Ctrl+click on a token: the app decides (import path, definition, ...). */
export type TokenJump = (token: string, fromPath: string) => void;

export type LineRange = { start: number; end: number };

/** Shared by the source and diff viewers. */
export type EditorEnv = {
  wt: string;
  handle: RefObject<ViewerHandle | null>;
  onJump: TokenJump;
  /** Reveal a folder in the explorer (breadcrumb). */
  onReveal: (dir: string) => void;
  /** Open a file (breadcrumb dropdown). */
  onOpen: (path: string) => void;
  mode: DiffMode;
  /** Show this file's commit history (GitLens "File History"). */
  onShowHistory: (path: string) => void;
  /** Open one file of a commit (blame column click). */
  onOpenCommitFile: (sha: string, path: string) => void;
  /** History of selected lines (git log -L). */
  onLineHistory: (path: string, start: number, end: number) => void;
};

export type DiffMode = { available: boolean; diff: boolean; onChange: (diff: boolean) => void };
const NO_MODE: DiffMode = { available: false, diff: false, onChange: () => {} };

function formatSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Explain a side we can't render as text, or null if it is text. */
function unrenderable(c: FileContent | null): string | null {
  if (!c || c.kind === "text") return null;
  if (c.kind === "binary") return `二进制文件（${formatSize(c.size)}）`;
  return `文件过大（${formatSize(c.size)}，上限 ${formatSize(c.limit)}）`;
}

function tokenClickOption(path: string, onJump: TokenJump) {
  return (props: TokenEventBase, event: MouseEvent) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    onJump(props.tokenText, path);
  };
}

// ---- header ------------------------------------------------------------------

/** Segmented control item: the selected one lifts onto the island surface. */
const SEGMENT =
  "h-6 rounded-md px-2.5 text-[12px] text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-island data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.12)]";

function IconAction({
  label,
  keys: hint,
  pressed,
  onClick,
  children,
}: {
  label: string;
  keys?: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn("size-6 text-muted-foreground", pressed && "bg-chrome-active text-foreground")}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        {hint && <Kbd>{hint}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

/** Children of a folder from the worktree path list, tree order, folders first. */
function useFolderChildren(wt: string, dir: string, enabled: boolean) {
  const paths = useQuery({ queryKey: keys.paths(wt), queryFn: ({ signal }) => api.paths(wt, signal), enabled });
  return useMemo(() => {
    if (!enabled || !paths.data) return null;
    const prefix = dir ? `${dir}/` : "";
    const seen = new Map<string, boolean>();
    for (const p of paths.data.paths) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length);
      const slash = rest.indexOf("/");
      const name = slash < 0 ? rest : rest.slice(0, slash);
      if (name && !seen.has(name)) seen.set(name, slash >= 0);
      if (seen.size >= 400) break;
    }
    return [...seen].map(([name, isDir]) => ({ name, isDir, path: prefix + name }));
  }, [paths.data, dir, enabled]);
}

/** One breadcrumb segment with a VS Code-style picker of its folder's contents. */
function Crumb({
  wt,
  dir,
  label,
  current,
  last,
  onReveal,
  onOpen,
}: {
  wt: string;
  dir: string;
  label: string;
  current: string;
  last: boolean;
  onReveal: (dir: string) => void;
  onOpen: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const children = useFolderChildren(wt, dir, open);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "truncate rounded px-1 py-0.5 hover:bg-chrome-hover data-[state=open]:bg-chrome-active",
            last ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuLabel className="truncate font-mono text-[11px] font-normal text-muted-foreground">
          {dir ? `${dir}/` : "./"}
        </DropdownMenuLabel>
        {children === null ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">读取中…</div>
        ) : (
          children.map((c) => (
            <DropdownMenuItem
              key={c.path}
              onSelect={() => (c.isDir ? onReveal(c.path) : onOpen(c.path))}
              className={cn("gap-2 text-[13px]", c.path === current && "font-medium text-signal")}
            >
              {c.isDir ? (
                <Folder className="size-3.5 text-muted-foreground" />
              ) : (
                <FileIcon className="size-3.5 text-muted-foreground" />
              )}
              <span className="truncate">{c.name}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EditorHeader({
  env,
  path,
  line,
  lines,
  hideBlame,
  children,
}: {
  env: EditorEnv;
  path: string;
  line?: number | null;
  /** Selected lines: offers "history of these lines". */
  lines?: LineRange | null;
  /** No blame toggle (past revisions). */
  hideBlame?: boolean;
  children?: ReactNode;
}) {
  const wrap = usePreferences((s) => s.wrap);
  const blame = usePreferences((s) => s.blame);
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const toggleBlame = usePreferences((s) => s.toggleBlame);
  const parts = path.split("/");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(path);
    setCopied(true);
    toast.success("已复制相对路径", { description: path });
    setTimeout(() => setCopied(false), 1500);
  };
  const { mode } = env;
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b px-3">
      <nav aria-label="文件路径" className="flex min-w-0 items-center text-[12.5px]">
        {parts.map((part, i) => {
          const last = i === parts.length - 1;
          return (
            <span key={i} className={cn("flex items-center", last ? "min-w-0" : "shrink truncate")}>
              <Crumb
                wt={env.wt}
                dir={parts.slice(0, i).join("/")}
                label={part}
                current={parts.slice(0, i + 1).join("/")}
                last={last}
                onReveal={env.onReveal}
                onOpen={env.onOpen}
              />
              {!last && <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" />}
            </span>
          );
        })}
      </nav>
      <IconAction label="复制相对路径" onClick={copy}>
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </IconAction>
      <div className="ml-auto flex items-center gap-1.5">
        {children}
        {lines && (
          <button
            type="button"
            onClick={() => env.onLineHistory(path, lines.start, lines.end)}
            className="flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
            title="哪些提交改过这几行（git log -L）"
          >
            <History className="size-3.5" />
            选中行的历史
          </button>
        )}
        {!mode.diff && !hideBlame && (
          <IconAction label="逐行追溯" keys="⌥B" pressed={blame} onClick={toggleBlame}>
            <UserRound className="size-3.5" />
          </IconAction>
        )}
        <IconAction label="文件历史" onClick={() => env.onShowHistory(path)}>
          <History className="size-3.5" />
        </IconAction>
        <IconAction label="自动换行" keys="⌥Z" pressed={wrap} onClick={toggleWrap}>
          <WrapText className="size-3.5" />
        </IconAction>
        <IconAction label="在 VS Code 中打开" onClick={() => window.open(vscodeUrl(`${env.wt}/${path}`, line), "_self")}>
          <SquareArrowOutUpRight className="size-3.5" />
        </IconAction>
        {mode.available && (
          <ToggleGroup
            type="single"
            size="sm"
            value={mode.diff ? "diff" : "source"}
            onValueChange={(v) => v && mode.onChange(v === "diff")}
            aria-label="查看源码或改动"
            className="ml-1.5 h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
          >
            <ToggleGroupItem value="source" className={SEGMENT}>
              源码
            </ToggleGroupItem>
            <ToggleGroupItem value="diff" className={SEGMENT}>
              改动
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-2.5 p-5" aria-label="加载中">
      {[72, 48, 64, 30, 56, 80, 40].map((w, i) => (
        <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

function Unviewable({ title, detail }: { title: string; detail?: string }) {
  return (
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileWarning />
        </EmptyMedia>
        <EmptyTitle className="text-sm">{title}</EmptyTitle>
        {detail && <EmptyDescription className="text-xs">{detail}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}

// ---- source view ---------------------------------------------------------------

type CodeProps = {
  env: EditorEnv;
  path: string;
  /** Lines to reveal + highlight (from the URL). */
  lines: LineRange | null;
  /** The user selected lines by clicking line numbers (shift extends). */
  onSelectLines: (range: LineRange | null) => void;
  /** Line under the pointer (for the status-bar blame). */
  onLineHover: (line: number | null) => void;
  /** Read the file from somewhere else (a past revision); default: the worktree. */
  source?: FileSource;
  /** Shown above the path header (e.g. which revision this is). */
  banner?: ReactNode;
};

/** Where a file's contents come from; `null` = the file does not exist there. */
export type FileSource = {
  queryKey: readonly unknown[];
  load: (signal: AbortSignal) => Promise<FileContent | null>;
};

export function CodeViewer({ env, path, lines, onSelectLines, onLineHover, source, banner }: CodeProps) {
  const { wt, handle } = env;
  // blame and "source / changes" only make sense for the working copy
  const blame = usePreferences((s) => s.blame);
  const wrap = usePreferences((s) => s.wrap);
  const blameOn = blame && !source;
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const q = useQuery({
    queryKey: source?.queryKey ?? keys.file(wt, path),
    queryFn: ({ signal }): Promise<FileContent | null> => (source ? source.load(signal) : api.file(wt, path, signal)),
  });

  const items = useMemo((): CodeViewFileItem[] => {
    if (q.data?.kind !== "text") return [];
    return [
      {
        id: path,
        type: "file",
        // new cacheKey per fetched version, so the worker never serves stale tokens
        file: { name: path, contents: q.data.content, cacheKey: `${wt}:${path}:${q.dataUpdatedAt}` },
        version: q.dataUpdatedAt,
      },
    ];
  }, [q.data, q.dataUpdatedAt, wt, path]);

  // A selection the user just made by clicking line numbers: mirror it in the
  // URL, but don't scroll to it (it is already where they clicked).
  const userPick = useRef<string | null>(null);
  const onLineSelected = useCallback(
    (range: SelectedLineRange | null) => {
      const r = range ? { start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) } : null;
      userPick.current = r ? `${r.start}-${r.end}` : null;
      onSelectLines(r);
    },
    [onSelectLines],
  );

  useEffect(() => {
    const h = handle.current;
    if (!h || !items.length) return;
    if (!lines) {
      h.clearSelectedLines();
      return;
    }
    if (userPick.current === `${lines.start}-${lines.end}`) return;
    // next frame: CodeView lays the item out after the items prop lands
    const raf = requestAnimationFrame(() => {
      h.setSelectedLines({ id: path, range: lines });
      h.scrollTo({ type: "line", id: path, lineNumber: lines.start, align: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [handle, path, lines?.start, lines?.end, items]);

  const reason = q.data ? unrenderable(q.data) : null;
  const lineCount = q.data?.kind === "text" ? q.data.content.split("\n").length : null;

  return (
    <>
      {banner}
      <EditorHeader
        env={source ? { ...env, mode: NO_MODE } : env}
        path={path}
        line={lines?.start}
        lines={source ? null : lines}
        hideBlame={!!source}
      >
        {q.data && (
          <span className="mr-1 text-[11.5px] text-muted-foreground tabular-nums">
            {lines
              ? lines.end > lines.start
                ? `第 ${lines.start}–${lines.end} 行（${lines.end - lines.start + 1} 行）`
                : `第 ${lines.start} 行`
              : lineCount !== null
                ? `${lineCount.toLocaleString()} 行　${formatSize(q.data.size)}`
                : formatSize(q.data.size)}
          </span>
        )}
      </EditorHeader>
      {q.error ? (
        <Unviewable title="读取失败" detail={q.error.message} />
      ) : q.data === undefined ? (
        <Loading />
      ) : q.data === null ? (
        <Unviewable title="这个版本里还没有这个文件" />
      ) : reason ? (
        <Unviewable title={reason} detail="Canopy 只显示文本文件" />
      ) : (
        <div className="flex min-h-0 flex-1">
        {blameOn && <BlameGutter wt={wt} path={path} scroller={scroller} onOpen={env.onOpenCommitFile} />}
        <CodeView
          ref={handle}
          containerRef={setScroller}
          // CodeView's root is its own (virtualized) scroll container
          className="min-h-0 min-w-0 flex-1 overflow-auto outline-none focus-visible:outline-none"
          items={items}
          options={{
            ...codeOptions,
            // keep the virtualizer's row height in sync with the CSS line height
            itemMetrics: { lineHeight: LINE_HEIGHT },
            // blame rows are positioned by line height: no wrapping while it shows
            overflow: wrap && !blameOn ? "wrap" : "scroll",
            disableFileHeader: true,
            lineHoverHighlight: "both",
            // VS Code: click a line number to select it, shift-click to extend
            enableLineSelection: true,
            onLineSelected,
            onLineEnter: (props: { lineNumber: number }) => onLineHover(props.lineNumber),
            onLineLeave: () => onLineHover(null),
            onTokenClick: tokenClickOption(path, env.onJump),
          }}
        />
        </div>
      )}
    </>
  );
}

// ---- blame column ----------------------------------------------------------------

const BLAME_WIDTH = 260;
/** Heat: newest change -> warm, oldest -> cool (GitLens heatmap). */
function heat(t: number) {
  const hot = [232, 89, 12];
  const cold = [75, 106, 136];
  const c = hot.map((h, i) => Math.round(h + (cold[i] - h) * t));
  return `rgb(${c.join(" ")})`;
}

/**
 * GitLens-style file blame next to the code: one block per run of lines from
 * the same commit, with author, age and message on its first line. Positions
 * come from a rendered line element plus the fixed line height, so the column
 * follows CodeView's virtualized scrolling.
 */
function BlameGutter({
  wt,
  path,
  scroller,
  onOpen,
}: {
  wt: string;
  path: string;
  scroller: HTMLElement | null;
  onOpen: (sha: string, path: string) => void;
}) {
  const q = useQuery({
    queryKey: keys.blame(wt, path),
    queryFn: ({ signal }) => api.blame(wt, path, signal),
    staleTime: 60_000,
  });
  // y of line 1's top inside the scroll content, the scroll offset, viewport height
  const [geo, setGeo] = useState<{ line1: number; top: number; height: number } | null>(null);

  useEffect(() => {
    if (!scroller) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const box = scroller.getBoundingClientRect();
      for (const host of scroller.querySelectorAll("*")) {
        const el = host.shadowRoot?.querySelector<HTMLElement>("[data-line]");
        if (!el) continue;
        const n = Number(el.getAttribute("data-line"));
        const y = el.getBoundingClientRect().top - box.top + scroller.scrollTop;
        setGeo({ line1: y - (n - 1) * LINE_HEIGHT, top: scroller.scrollTop, height: scroller.clientHeight });
        return;
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    schedule();
    const settle = setTimeout(schedule, 300); // first paint of highlighted rows
    scroller.addEventListener("scroll", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(scroller);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      scroller.removeEventListener("scroll", schedule);
      ro.disconnect();
    };
  }, [scroller, q.data]);

  const blocks = useMemo(() => {
    if (!q.data) return [];
    const times = Object.values(q.data.commits).filter((c) => !c.uncommitted).map((c) => c.time);
    const lo = Math.min(...times);
    const hi = Math.max(...times);
    return q.data.ranges.map(([start, count, sha]) => {
      const c = q.data.commits[sha];
      const t = c.uncommitted || hi === lo ? 0 : 1 - (c.time - lo) / (hi - lo);
      return { start, count, sha, c, color: c.uncommitted ? "var(--signal)" : heat(t) };
    });
  }, [q.data]);

  return (
    <div
      className="relative shrink-0 overflow-hidden border-r bg-canvas/40 text-[12px]"
      style={{ width: BLAME_WIDTH }}
      aria-label="逐行追溯"
    >
      {q.error ? (
        <p className="p-3 text-muted-foreground">无法追溯：{q.error.message}</p>
      ) : !q.data || !geo ? (
        <p className="p-3 text-muted-foreground">追溯中…</p>
      ) : (
        blocks.map((b, i) => {
          const y = geo.line1 + (b.start - 1) * LINE_HEIGHT - geo.top;
          const h = b.count * LINE_HEIGHT;
          if (y + h < -LINE_HEIGHT || y > geo.height + LINE_HEIGHT) return null;
          const prev = blocks[i - 1];
          return (
            <button
              key={`${b.start}:${b.sha}`}
              type="button"
              disabled={b.c.uncommitted}
              onClick={() => onOpen(b.sha, path)}
              title={
                b.c.uncommitted
                  ? "尚未提交的改动"
                  : `${b.c.summary}\n${b.c.author}，${absTime(b.c.time)}\n${b.sha}\n\n点击查看这次提交对这个文件的改动`
              }
              className={cn(
                "absolute inset-x-0 flex items-start gap-2 pr-2 pl-2.5 text-left hover:bg-chrome-hover disabled:cursor-default",
                prev && "border-t border-border/60",
              )}
              style={{ top: y, height: h }}
            >
              <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: b.color }} aria-hidden />
              <span
                className="relative flex min-w-0 flex-1 items-baseline gap-2"
                // sticky label: stays in view while the rest of a long block scrolls by
                style={{
                  height: LINE_HEIGHT,
                  lineHeight: `${LINE_HEIGHT}px`,
                  top: Math.max(0, Math.min(-y, h - LINE_HEIGHT)),
                }}
              >
                {b.c.uncommitted ? (
                  <span className="text-signal">尚未提交</span>
                ) : (
                  <>
                    <span className="max-w-20 shrink-0 truncate text-foreground/85">{b.c.author}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{b.c.summary}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{relTime(b.c.time)}</span>
                  </>
                )}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}

// ---- diff view -----------------------------------------------------------------

/** Two columns unless the reader chose unified; shared by every diff. */
export function useDiffStyle() {
  const style = usePreferences((s) => s.diffStyle);
  const set = usePreferences((s) => s.set);
  return [style, (v: Preferences["diffStyle"]) => set("diffStyle", v)] as const;
}

/** One stop per change block, like VS Code's "Go to Next Difference". */
type ChangeStop = { line: number; side: "additions" | "deletions" };

function changeStops(diff: FileDiffMetadata | undefined): ChangeStop[] {
  const out: ChangeStop[] = [];
  for (const h of diff?.hunks ?? []) {
    for (const c of h.hunkContent) {
      if (c.type !== "change") continue;
      out.push(
        c.additions > 0
          ? { line: c.additionLineIndex + 1, side: "additions" }
          : { line: c.deletionLineIndex + 1, side: "deletions" },
      );
    }
  }
  return out;
}

/** Where the two sides of a diff come from: the worktree (vs HEAD) or a commit (vs its parent). */
export type DiffSource = {
  queryKey: readonly unknown[];
  load: (signal: AbortSignal) => Promise<FileDiff>;
};

type DiffProps = {
  env: EditorEnv;
  path: string;
  oldPath: string | null;
  /** Defaults to the worktree change against HEAD. */
  source?: DiffSource;
  /** Shown above the path header (e.g. which commit this diff belongs to). */
  banner?: ReactNode;
};

export function DiffViewer({ env, path, oldPath, source, banner }: DiffProps) {
  const { wt, handle } = env;
  const [style, setStyle] = useDiffStyle();
  const wrap = usePreferences((s) => s.wrap);
  const q = useQuery({
    queryKey: source?.queryKey ?? keys.diff(wt, path),
    queryFn: ({ signal }) => (source ? source.load(signal) : api.diff(wt, path, oldPath, signal)),
  });

  const items = useMemo((): CodeViewDiffItem[] => {
    if (!q.data || unrenderable(q.data.old) || unrenderable(q.data.new)) return [];
    const text = (c: FileContent | null) => (c?.kind === "text" ? c.content : "");
    const v = q.dataUpdatedAt;
    const fileDiff = parseDiffFromFile(
      { name: oldPath ?? path, contents: text(q.data.old), cacheKey: `${wt}:old:${path}:${v}` },
      { name: path, contents: text(q.data.new), cacheKey: `${wt}:new:${path}:${v}` },
    );
    return [{ id: path, type: "diff", fileDiff, version: v }];
  }, [q.data, q.dataUpdatedAt, wt, path, oldPath]);

  const reason = q.data ? (unrenderable(q.data.old) ?? unrenderable(q.data.new)) : null;
  const fileDiff = items[0]?.fileDiff;
  const stops = useMemo(() => changeStops(fileDiff), [fileDiff]);
  const stats = useMemo(() => {
    if (!fileDiff) return null;
    let add = 0;
    let del = 0;
    for (const h of fileDiff.hunks) {
      add += h.additionLines;
      del += h.deletionLines;
    }
    return { add, del, created: !q.data?.old, removed: !q.data?.new };
  }, [fileDiff, q.data]);

  // Change navigation: F7 / ⇧F7 (VS Code) and the ↑↓ buttons.
  const [at, setAt] = useState(-1);
  useEffect(() => setAt(-1), [fileDiff]);
  const go = useCallback(
    (dir: 1 | -1) => {
      if (!stops.length) return;
      const next = at < 0 ? (dir === 1 ? 0 : stops.length - 1) : (at + dir + stops.length) % stops.length;
      setAt(next);
      const s = stops[next];
      handle.current?.scrollTo({ type: "line", id: path, lineNumber: s.line, side: s.side, align: "center" });
      handle.current?.setSelectedLines({ id: path, range: { start: s.line, end: s.line, side: s.side } });
    },
    [stops, at, handle, path],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F7" || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      go(e.shiftKey ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <>
      {banner}
      <EditorHeader env={env} path={path}>
        {stats && (
          <span className="flex items-center gap-2 font-mono text-[11.5px] tabular-nums">
            {stats.created && <span className="font-sans text-muted-foreground">新文件</span>}
            {stats.removed && <span className="font-sans text-muted-foreground">已删除</span>}
            <span className="text-git-add">+{stats.add}</span>
            <span className="text-git-del">−{stats.del}</span>
          </span>
        )}
        {stops.length > 0 && (
          <span className="ml-1 flex items-center">
            <IconAction label="上一处改动" keys="⇧F7" onClick={() => go(-1)}>
              <ArrowUp className="size-3.5" />
            </IconAction>
            <span className="min-w-10 text-center text-[11.5px] text-muted-foreground tabular-nums">
              {at < 0 ? stops.length : `${at + 1}/${stops.length}`}
            </span>
            <IconAction label="下一处改动" keys="F7" onClick={() => go(1)}>
              <ArrowDown className="size-3.5" />
            </IconAction>
          </span>
        )}
        <ToggleGroup
          type="single"
          size="sm"
          value={style}
          onValueChange={(v) => v && setStyle(v as Preferences["diffStyle"])}
          aria-label="diff 布局"
          className="h-6"
        >
          <ToggleGroupItem value="split" aria-label="左右对比" className="h-6 px-1.5">
            <Columns2 className="size-3.5" />
          </ToggleGroupItem>
          <ToggleGroupItem value="unified" aria-label="上下合并" className="h-6 px-1.5">
            <Rows2 className="size-3.5" />
          </ToggleGroupItem>
        </ToggleGroup>
      </EditorHeader>
      {q.error ? (
        <Unviewable title="读取 diff 失败" detail={q.error.message} />
      ) : !q.data ? (
        <Loading />
      ) : reason ? (
        <Unviewable title={`${reason}，无法显示 diff`} />
      ) : (
        <CodeView
          ref={handle}
          // CodeView's root is its own (virtualized) scroll container
          className="min-h-0 flex-1 overflow-auto outline-none focus-visible:outline-none"
          items={items}
          options={{
            ...codeOptions,
            // keep the virtualizer's row height in sync with the CSS line height
            itemMetrics: { lineHeight: LINE_HEIGHT },
            diffStyle: style,
            overflow: wrap ? "wrap" : "scroll",
            disableFileHeader: true,
            lineHoverHighlight: "both",
            // VS Code diff editor: word-level highlights, gutter bars, unchanged
            // regions collapsed behind "N 行未修改" separators that expand
            lineDiffType: "word",
            diffIndicators: "bars",
            hunkSeparators: "line-info",
            expansionLineCount: 20,
            enableLineSelection: true,
            onTokenClick: tokenClickOption(path, env.onJump),
          }}
        />
      )}
    </>
  );
}
