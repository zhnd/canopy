"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CaseSensitive, ChevronDown, ChevronRight, Regex, Search, WholeWord, X } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type ComponentType, forwardRef, memo, useMemo, useRef, useState } from "react";

import { PaneHeader, PaneMessage } from "@/components/shell/Pane";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api, keys, type SearchOptions, type SearchResult } from "@/lib/api";
import { type SearchState, updateSearch, useSearch } from "@/lib/state/search";
import { useDebouncedInput } from "@/lib/use-debounced-input";
import { cn } from "@/lib/utils";

type Flag = "regex" | "case_sensitive" | "whole_word";

type Props = {
  wt: string;
  onOpen: (path: string, line: number) => void;
};

/** Cmd/Ctrl+Shift+F. Searches file contents across the worktree (ripgrep engine, server side). */
export const SearchPane = forwardRef<HTMLInputElement, Props>(function SearchPane(
  { wt, onOpen },
  inputRef,
) {
  // the query and options are kept per worktree, so they survive reloads
  const state = useSearch(wt, (s) => s);
  const onChange = (next: SearchState) => updateSearch(wt, next);
  // typing is debounced in QueryInput (only it re-renders per key); toggles apply at once


  const opts: SearchOptions = {
    regex: state.regex,
    case_sensitive: state.case_sensitive,
    whole_word: state.whole_word,
    dir: state.dir,
  };
  const q = state.q.trim();
  const result = useQuery({
    queryKey: keys.search(wt, q, opts),
    // an aborted request stops the server-side walk (see api::search)
    queryFn: ({ signal }) => api.search(wt, q, opts, signal),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const toggle = (k: Flag, Icon: ComponentType<{ className?: string }>, label: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <InputGroupButton
          size="icon-xs"
          aria-label={label}
          aria-pressed={state[k]}
          onClick={() => onChange({ ...state, [k]: !state[k] })}
          className={cn("text-muted-foreground", state[k] && "bg-signal-soft text-foreground hover:bg-signal-soft")}
        >
          <Icon className="size-4" />
        </InputGroupButton>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="搜索" hint="所有文件内容" />
      <div className="px-2.5 pb-2">
        <InputGroup className="h-8 bg-background">
          <InputGroupAddon>
            <Search className="size-3.5" />
          </InputGroupAddon>
          <QueryInput ref={inputRef} wt={wt} />
          <InputGroupAddon align="inline-end" className="gap-0.5 pr-1">
            {toggle("case_sensitive", CaseSensitive, "区分大小写")}
            {toggle("whole_word", WholeWord, "全字匹配")}
            {toggle("regex", Regex, "正则表达式")}
          </InputGroupAddon>
        </InputGroup>
        {state.dir && (
          <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <span>范围</span>
            <span className="flex min-w-0 items-center gap-1 rounded-md bg-chrome-active py-0.5 pr-1 pl-2 text-foreground">
              <span className="truncate font-mono text-[11.5px]" title={state.dir}>
                {state.dir}/
              </span>
              <button
                type="button"
                aria-label="搜索全部文件"
                title="搜索全部文件"
                onClick={() => onChange({ ...state, dir: null })}
                className="rounded p-0.5 hover:bg-foreground/10"
              >
                <X className="size-3" />
              </button>
            </span>
          </div>
        )}
      </div>
      {result.error ? (
        <PaneMessage tone="error">{result.error.message}</PaneMessage>
      ) : !q ? (
        <PaneMessage>输入后实时搜索，遵守 .gitignore，跳过二进制和大文件</PaneMessage>
      ) : !result.data ? (
        <PaneMessage>搜索中…</PaneMessage>
      ) : (
        <Results key={`${q}|${JSON.stringify(opts)}`} data={result.data} stale={result.isFetching} onOpen={onOpen} />
      )}
    </div>
  );
});

type ResultRow =
  | { kind: "file"; key: string; file: SearchResult["files"][number]; open: boolean }
  | { kind: "match"; key: string; path: string; match: SearchResult["files"][number]["matches"][number] };

const FILE_ROW = 28;
const MATCH_ROW = 24;

/** Hits grouped by file, as a virtual list: a search can return 5 000 matches. */
function Results({
  data,
  stale,
  onOpen,
}: {
  data: SearchResult;
  stale: boolean;
  onOpen: (path: string, line: number) => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const rows = useMemo(() => {
    const out: ResultRow[] = [];
    for (const file of data.files) {
      const open = !collapsed.has(file.path);
      out.push({ kind: "file", key: file.path, file, open });
      if (open) for (const match of file.matches) out.push({ kind: "match", key: `${file.path}:${match.line}`, path: file.path, match });
    }
    return out;
  }, [data, collapsed]);
  const toggle = (path: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (rows[i].kind === "file" ? FILE_ROW : MATCH_ROW),
    getItemKey: (i) => rows[i].key,
    overscan: 16,
  });

  if (data.files.length === 0) return <PaneMessage>没有结果</PaneMessage>;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity", stale && "opacity-60")}>
      <p className="flex shrink-0 items-center gap-2 px-3.5 pb-1.5 text-[11.5px] text-muted-foreground">
        <span>
          {data.files.length.toLocaleString()} 个文件，{data.total_matches.toLocaleString()} 处匹配
          {data.truncated && "（结果过多，只显示前一部分）"}
        </span>
        <span className="ml-auto tabular-nums">{data.elapsed_ms} ms</span>
      </p>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        <ul className="relative" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((v) => {
            const row = rows[v.index];
            return (
              <li key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: v.size }}>
                {row.kind === "file" ? (
                  <FileHit file={row.file} open={row.open} onToggle={toggle} />
                ) : (
                  <MatchHit path={row.path} match={row.match} onOpen={onOpen} />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

const FileHit = memo(function FileHit({
  file: f,
  open,
  onToggle,
}: {
  file: SearchResult["files"][number];
  open: boolean;
  onToggle: (path: string) => void;
}) {
  const slash = f.path.lastIndexOf("/");
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => onToggle(f.path)}
      title={f.path}
      className="flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 text-left hover:bg-chrome-hover"
    >
      <Chevron className="size-3.5 shrink-0 text-muted-foreground" />
      {/* the folder only shows when at least a few characters of it fit: otherwise it wraps out of sight */}
      <span className="flex h-7 min-w-0 flex-1 flex-wrap content-start items-center gap-x-2 overflow-hidden leading-7">
        <span className="min-w-0 max-w-full truncate font-medium">{f.path.slice(slash + 1)}</span>
        {slash > 0 && (
          <span className="min-w-16 flex-1 basis-0 truncate text-left text-xs text-muted-foreground [direction:rtl]">
            {`\u200e${f.path.slice(0, slash)}`}
          </span>
        )}
      </span>
      <span className="ml-auto shrink-0 rounded-full bg-chrome-active px-1.5 text-[10.5px] text-muted-foreground tabular-nums">
        {f.matches.length}
      </span>
    </button>
  );
});

const MatchHit = memo(function MatchHit({
  path,
  match: m,
  onOpen,
}: {
  path: string;
  match: SearchResult["files"][number]["matches"][number];
  onOpen: (path: string, line: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(path, m.line)}
      className="flex h-6 w-full items-center gap-2 rounded-md pr-2 pl-6 text-left font-mono text-[12px] hover:bg-chrome-hover"
    >
      <span className="w-8 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{m.line}</span>
      <span className="truncate whitespace-pre text-foreground/75">
        <Marked text={m.text} ranges={m.ranges} />
      </span>
    </button>
  );
});

/** Match line with highlights; leading indentation dropped so the hit stays visible. */
function Marked({ text, ranges }: { text: string; ranges: [number, number][] }) {
  const indent = text.length - text.trimStart().length;
  const shown = text.slice(indent);
  const out = [];
  let at = 0;
  for (const [s0, e0] of ranges) {
    const s = Math.max(s0 - indent, 0);
    const e = Math.max(e0 - indent, 0);
    if (e <= at) continue;
    if (s > at) out.push(shown.slice(at, s));
    out.push(
      <mark key={s} className="rounded-[2px] bg-git-mod/20 text-foreground">
        {shown.slice(Math.max(s, at), e)}
      </mark>,
    );
    at = e;
  }
  out.push(shown.slice(at));
  return <>{out}</>;
}

/** The query box: keystrokes stay here; the search runs once typing pauses (or on Enter). */
const QueryInput = forwardRef<HTMLInputElement, { wt: string }>(function QueryInput({ wt }, ref) {
  const q = useSearch(wt, (s) => s.q);
  const [text, setText, flush] = useDebouncedInput(
    q,
    (next) => updateSearch(wt, { q: next }),
    200,
  );
  return (
    <InputGroupInput
      ref={ref}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && flush()}
      placeholder="搜索"
      aria-label="搜索文件内容"
      spellCheck={false}
      autoFocus
      className="font-mono text-[12.5px]"
    />
  );
});
