"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Cloud, GitBranch, Tag } from "lucide-react";
import { useDeferredValue, useState } from "react";

import { PaneMessage } from "@/components/shell/Pane";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { api, keys, type RefLabel } from "@/lib/api";

import { ChangedFiles, FileViewToggle, useFileView } from "./git/ChangedFiles";
import { type CompareState, HistoryItem, type RowActions } from "./GitPane";
import { VirtualList } from "./shell/VirtualList";


/**
 * "What did this branch change since it forked from X?" — the question you
 * ask when reviewing an agent's worktree (GitLens Search & Compare, WebStorm
 * Compare with Branch). Diff runs from the merge base, so other people's work
 * landing on X afterwards does not show up. Fills the Git view's main area:
 * changed files on the left, the commits on the right; both open in the
 * detail dialog.
 */
export function CompareView({
  wt,
  compare,
  onCompare,
  selectedPath,
  onOpenFile,
  actions,
  switcher,
}: {
  wt: string;
  compare: CompareState;
  onCompare: (c: CompareState) => void;
  selectedPath: string | null;
  onOpenFile: (base: string, path: string) => void;
  actions: RowActions;
  /** Graph / compare switch, shown first in the header. */
  switcher: React.ReactNode;
}) {
  const repo = useQuery({ queryKey: keys.repo(wt), queryFn: ({ signal }) => api.repo(wt, signal) });
  const base = compare.base ?? repo.data?.default_base ?? null;
  const worktree = !compare.committedOnly;
  const q = useQuery({
    queryKey: keys.compare(wt, base ?? "", worktree),
    queryFn: ({ signal }) => api.compare(wt, base!, worktree, signal),
    enabled: !!base,
    retry: false,
  });
  const [view, setView] = useFileView();
  const d = q.data;
  const add = d?.files.reduce((n, f) => n + (f.additions ?? 0), 0) ?? 0;
  const del = d?.files.reduce((n, f) => n + (f.deletions ?? 0), 0) ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 border-b px-3 text-[12.5px]">
        {switcher}
        <span className="shrink-0 text-muted-foreground">基准</span>
        <div className="flex w-72 min-w-0">
          <BasePicker
            wt={wt}
            value={base}
            suggestions={[repo.data?.default_base].filter((x): x is string => !!x)}
            onChange={(b) => onCompare({ ...compare, base: b })}
          />
        </div>
        <label className="flex shrink-0 items-center gap-2 text-muted-foreground">
          <Switch size="sm" checked={worktree} onCheckedChange={(on) => onCompare({ ...compare, base, committedOnly: !on })} />
          包含未提交的改动
        </label>
        {d && (
          <span className="ml-auto truncate text-muted-foreground">
            领先 <span className="text-foreground tabular-nums">{d.ahead}</span>，落后{" "}
            <span className="text-foreground tabular-nums">{d.behind}</span>，从分叉点{" "}
            <button type="button" className="font-mono text-signal hover:underline" onClick={() => actions.openCommit(d.merge_base)}>
              {d.merge_base.slice(0, 7)}
            </button>{" "}
            算起
          </span>
        )}
      </div>

      {!base ? (
        <PaneMessage>{repo.isLoading ? "读取仓库信息…" : "选一个要对比的分支"}</PaneMessage>
      ) : q.error ? (
        <PaneMessage tone="error">{q.error.message}</PaneMessage>
      ) : !d ? (
        <PaneMessage>对比中…</PaneMessage>
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center gap-2 border-b px-3.5 py-1.5 text-[12.5px] font-bold text-muted-foreground">
              <span>{d.files.length} 个文件</span>
              <span className="font-mono text-[11.5px] font-normal">
                <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
              </span>
              {worktree && <span className="font-normal">（含未提交的改动，蓝点标出）</span>}
              <span className="ml-auto">
                <FileViewToggle view={view} onChange={setView} />
              </span>
            </div>
            {d.files.length === 0 ? (
              <PaneMessage>和 {d.base} 没有差别</PaneMessage>
            ) : (
              <ChangedFiles
                className="px-1.5 py-1.5"
                files={d.files}
                view={view}
                selectedPath={selectedPath}
                onOpen={(f) => onOpenFile(d.base, f.path)}
                mark={(f) =>
                  /^0+$/.test(f.new_oid) && f.status !== "D" ? (
                    <span className="size-1.5 shrink-0 rounded-full bg-signal" title="含未提交的改动" />
                  ) : null
                }
              />
            )}
          </div>
          <aside className="flex w-[24rem] shrink-0 flex-col border-l" aria-label="对比的提交">
            <div className="shrink-0 border-b px-3.5 py-1.5 text-[12.5px] font-bold text-muted-foreground">
              {d.commits.length}
              {d.commits_truncated ? "+" : ""} 个提交
            </div>
            {d.commits.length === 0 ? (
              <PaneMessage>没有新提交，改动都还没提交</PaneMessage>
            ) : (
              <VirtualList
                className="px-1.5 py-1.5"
                items={d.commits}
                getKey={(c) => c.sha}
                estimateSize={56}
                renderItem={(c) => (
                  <HistoryItem commit={c} note={null} selected={false} onClick={() => actions.openCommit(c.sha)} />
                )}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

/** Searchable ref picker: repos carry thousands of branches, so the server filters. */
function BasePicker({
  wt,
  value,
  suggestions,
  onChange,
}: {
  wt: string;
  value: string | null;
  suggestions: string[];
  onChange: (ref: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const deferred = useDeferredValue(q);
  const refs = useQuery({
    queryKey: keys.refs(wt, deferred),
    queryFn: ({ signal }) => api.refs(wt, deferred, signal),
    enabled: open,
    staleTime: 30_000,
  });
  const icon = (r: RefLabel) =>
    r.kind === "tag" ? <Tag className="size-3.5" /> : r.kind === "remote" ? <Cloud className="size-3.5" /> : <GitBranch className="size-3.5" />;
  const pick = (ref: string) => {
    onChange(ref);
    setOpen(false);
    setQ("");
  };
  const isSha = /^[0-9a-f]{7,40}$/i.test(value ?? "");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 min-w-0 flex-1 justify-between gap-2 px-2 font-mono text-[12px]">
          <span className="truncate">{value ? (isSha ? value.slice(0, 10) : value) : "选择分支"}</span>
          <ChevronsUpDown className="size-3 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="搜索分支或标签" />
          <CommandList>
            {!q && suggestions.length > 0 && (
              <CommandGroup heading="常用">
                {suggestions.map((s) => (
                  <CommandItem key={s} value={`s:${s}`} onSelect={() => pick(s)} className="font-mono text-[12.5px]">
                    <Cloud className="size-3.5" />
                    {s}
                    {s === value && <Check className="ml-auto size-3.5" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandEmpty>{refs.isLoading ? "搜索中…" : "没有匹配的分支"}</CommandEmpty>
            {refs.data && refs.data.length > 0 && (
              <CommandGroup heading={q ? "匹配" : "最近更新的分支"}>
                {refs.data.map((r) => (
                  <CommandItem
                    key={`${r.kind}:${r.name}`}
                    value={`${r.kind}:${r.name}`}
                    onSelect={() => pick(r.name)}
                    className="font-mono text-[12.5px]"
                  >
                    {icon(r)}
                    <span className="truncate">{r.name}</span>
                    {r.name === value && <Check className="ml-auto size-3.5" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

