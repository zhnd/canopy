"use client";

import { useQuery } from "@tanstack/react-query";
import { Archive, ChevronDown, ChevronRight, Cloud, GitBranch, Search, Tag, X } from "lucide-react";
import { type ReactNode, useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";

import { PaneMessage } from "@/components/shell/Pane";
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { api, type BranchInfo, keys } from "@/lib/api";
import { hostName, webBranchUrl, webCommitUrl } from "@/lib/git-links";
import { absTime, relTime } from "@/lib/time";
import { cn } from "@/lib/utils";

import { Avatar } from "./git/Avatar";
import type { RowActions } from "./GitPane";
import { ListContextMenu } from "./shell/ListContextMenu";
import { usePreferences } from "@/lib/state/preferences";

/** What the repository view asks of the rest of the Git view. */
export type RepoActions = RowActions & {
  /** Show the commit graph filtered by a search ("branch:x", "@name"). */
  showInGraph: (query: string) => void;
  /** Use a ref as the compare base. */
  compareWith: (ref: string) => void;
};

type Section = "local" | "remote" | "tags" | "stashes" | "people";
function useOpenSections() {
  const list = usePreferences((s) => s.repoSections);
  const toggleSection = usePreferences((s) => s.toggleRepoSection);
  const open = useMemo(() => new Set(list as Section[]), [list]);
  const toggle = (s: Section) =>
    toggleSection(s);
  return [open, toggle] as const;
}

/**
 * Branches, remotes, tags, stashes and contributors (GitLens's side views,
 * read-only). One filter box narrows every ref list.
 */
export function RepoPane({ wt, actions }: { wt: string; actions: RepoActions }) {
  const [open, toggle] = useOpenSections();
  const [filter, setFilter] = useState("");
  const q = useDeferredValue(filter.trim());

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-2.5 pb-2">
        <InputGroup className="h-8 bg-background">
          <InputGroupAddon>
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setFilter("")}
            placeholder="筛选分支和标签"
            aria-label="筛选分支和标签"
            spellCheck={false}
            className="text-[12.5px]"
          />
          {filter && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="清除筛选" onClick={() => setFilter("")}>
                <X className="size-3.5" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <LocalBranches wt={wt} q={q} open={open.has("local")} onToggle={() => toggle("local")} actions={actions} />
        <RemoteBranches wt={wt} q={q} open={open.has("remote")} onToggle={() => toggle("remote")} actions={actions} />
        <Tags wt={wt} q={q} open={open.has("tags")} onToggle={() => toggle("tags")} actions={actions} />
        <Stashes wt={wt} open={open.has("stashes")} onToggle={() => toggle("stashes")} actions={actions} />
        <People wt={wt} open={open.has("people")} onToggle={() => toggle("people")} actions={actions} />
      </div>
    </div>
  );
}

function SectionTitle({
  label,
  count,
  open,
  onToggle,
  extra,
}: {
  label: string;
  count?: ReactNode;
  open: boolean;
  onToggle: () => void;
  extra?: ReactNode;
}) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-island px-3 py-1.5 text-[12.5px] font-bold text-muted-foreground">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex items-center gap-1.5 hover:text-foreground">
        <Chevron className="size-3.5" />
        {label}
      </button>
      {count !== undefined && <span className="font-normal tabular-nums">{count}</span>}
      {extra && <span className="ml-auto font-normal">{extra}</span>}
    </div>
  );
}

function copy(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(label, { description: text }));
}

const ROW = "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] hover:bg-chrome-hover";

// ---- branches --------------------------------------------------------------------

/** One branch row (its menu is the list's shared one: `BranchMenuItems`). */
function BranchRow({ b, remote, actions }: { b: BranchInfo; remote?: boolean; actions: RepoActions }) {
  const Icon = remote ? Cloud : GitBranch;
  return (
    <li data-menu-key={b.name}>
      <button
        type="button"
        onClick={() => actions.showInGraph(`branch:${b.name}`)}
        className={ROW}
        title={`${b.name}\n最新提交：${b.subject}\n单击在提交图中查看这个分支`}
      >
        <Icon className={cn("size-3.5 shrink-0", b.current ? "text-signal" : "text-muted-foreground")} />
        <span className={cn("min-w-0 truncate", b.current && "font-bold")}>{b.name}</span>
        {b.worktree && !b.current && (
          <span className="shrink-0 rounded border px-1 text-[10.5px] text-muted-foreground" title={`已在 ${b.worktree} 检出`}>
            worktree
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
          {b.gone ? (
            <span className="font-sans" title="远程分支已删除">
              上游已删
            </span>
          ) : (
            <>
              {b.ahead > 0 && <span className="text-foreground" title={`${b.ahead} 个提交未推送`}>↑{b.ahead}</span>}
              {b.behind > 0 && <span className="text-foreground" title={`${b.behind} 个提交未拉取`}>↓{b.behind}</span>}
            </>
          )}
          <span className="font-sans" title={absTime(b.time)}>
            {relTime(b.time)}
          </span>
        </span>
      </button>
    </li>
  );
}

/** The read-only things you do with a branch. */
function BranchMenuItems({ b, remote, actions }: { b: BranchInfo; remote?: boolean; actions: RepoActions }) {
  return (
    <>
      <ContextMenuItem onSelect={() => actions.showInGraph(`branch:${b.name}`)}>在提交图中查看</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.compareWith(b.name)}>与工作区对比</ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.openCommit(b.sha)}>查看最新提交</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => copy(b.name, "已复制分支名")}>复制分支名</ContextMenuItem>
      {actions.web && (
        <ContextMenuItem
          onSelect={() => window.open(webBranchUrl(actions.web!, remote ? b.name.replace(/^[^/]+\//, "") : b.name), "_blank")}
        >
          在 {hostName(actions.web)} 上打开
        </ContextMenuItem>
      )}
    </>
  );
}

const LOCAL_PAGE = 30;

function LocalBranches({
  wt,
  q,
  open,
  onToggle,
  actions,
}: {
  wt: string;
  q: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
}) {
  const r = useQuery({ queryKey: keys.branches(wt), queryFn: ({ signal }) => api.branches(wt, signal), staleTime: 30_000 });
  const [limit, setLimit] = useState(LOCAL_PAGE);
  const all = r.data ?? [];
  const lower = q.toLowerCase();
  // current branch first, then the rest by recency (server order)
  const list = all
    .filter((b) => !lower || b.name.toLowerCase().includes(lower))
    .sort((a, b) => Number(b.current) - Number(a.current));
  const gone = all.filter((b) => b.gone).length;
  return (
    <section>
      <SectionTitle
        label="本地分支"
        count={r.data ? (q ? `${list.length}/${all.length}` : all.length) : undefined}
        open={open}
        onToggle={onToggle}
        extra={gone > 0 ? <span title="这些分支的远程分支已经删除">{gone} 个上游已删</span> : undefined}
      />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取分支…</PaneMessage>
        ) : (
          <ListContextMenu
            items={(name) => {
              const b = list.find((x) => x.name === name);
              return b ? <BranchMenuItems b={b} actions={actions} /> : null;
            }}
          >
            <ul className="px-1.5">
              {list.slice(0, limit).map((b) => (
                <BranchRow key={b.name} b={b} actions={actions} />
              ))}
              {list.length > limit && <MoreButton left={list.length - limit} onClick={() => setLimit((l) => l + 100)} />}
              {list.length === 0 && <PaneMessage>没有匹配的分支</PaneMessage>}
            </ul>
          </ListContextMenu>
        ))}
    </section>
  );
}

function RemoteBranches({
  wt,
  q,
  open,
  onToggle,
  actions,
}: {
  wt: string;
  q: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
}) {
  const r = useQuery({
    queryKey: keys.remoteBranches(wt, q),
    queryFn: ({ signal }) => api.remoteBranches(wt, q, signal),
    enabled: open,
    staleTime: 60_000,
  });
  return (
    <section>
      <SectionTitle label="远程分支" count={r.data?.total} open={open} onToggle={onToggle} />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取远程分支…</PaneMessage>
        ) : (
          <ListContextMenu
            items={(name) => {
              const b = r.data.items.find((x) => x.name === name);
              return b ? <BranchMenuItems b={b} remote actions={actions} /> : null;
            }}
          >
            <ul className="px-1.5">
              {r.data.items.map((b) => (
                <BranchRow key={b.name} b={b} remote actions={actions} />
              ))}
              {r.data.total > r.data.items.length && (
                <PaneMessage>只显示最近更新的 {r.data.items.length} 个，用上面的筛选框找其他分支</PaneMessage>
              )}
            </ul>
          </ListContextMenu>
        ))}
    </section>
  );
}

// ---- tags ------------------------------------------------------------------------

function Tags({
  wt,
  q,
  open,
  onToggle,
  actions,
}: {
  wt: string;
  q: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
}) {
  const r = useQuery({
    queryKey: keys.tags(wt, q),
    queryFn: ({ signal }) => api.tags(wt, q, signal),
    enabled: open,
    staleTime: 60_000,
  });
  return (
    <section>
      <SectionTitle label="标签" count={r.data?.total} open={open} onToggle={onToggle} />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取标签…</PaneMessage>
        ) : (
          <ListContextMenu
            items={(name) => {
              const t = r.data.items.find((x) => x.name === name);
              if (!t) return null;
              return (
                <>
                  <ContextMenuItem onSelect={() => actions.openCommit(t.sha)}>查看标签所在的提交</ContextMenuItem>
                  <ContextMenuItem onSelect={() => actions.compareWith(t.name)}>与工作区对比</ContextMenuItem>
                  <ContextMenuItem onSelect={() => actions.showInGraph(`branch:${t.name}`)}>在提交图中查看</ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem onSelect={() => copy(t.name, "已复制标签名")}>复制标签名</ContextMenuItem>
                  {actions.web && (
                    <ContextMenuItem onSelect={() => window.open(webCommitUrl(actions.web!, t.sha), "_blank")}>
                      在 {hostName(actions.web)} 上打开
                    </ContextMenuItem>
                  )}
                </>
              );
            }}
          >
            <ul className="px-1.5">
              {r.data.items.map((t) => (
                <li key={t.name} data-menu-key={t.name}>
                  <button type="button" onClick={() => actions.openCommit(t.sha)} className={ROW} title={t.subject}>
                    <Tag className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">{t.name}</span>
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground" title={absTime(t.time)}>
                      {relTime(t.time)}
                    </span>
                  </button>
                </li>
              ))}
              {r.data.total > r.data.items.length && (
                <PaneMessage>只显示最近的 {r.data.items.length} 个，用上面的筛选框找其他标签</PaneMessage>
              )}
            </ul>
          </ListContextMenu>
        ))}
    </section>
  );
}

// ---- stashes ---------------------------------------------------------------------

function Stashes({
  wt,
  open,
  onToggle,
  actions,
}: {
  wt: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
}) {
  const r = useQuery({ queryKey: keys.stashes(wt), queryFn: ({ signal }) => api.stashes(wt, signal), staleTime: 30_000 });
  return (
    <section>
      <SectionTitle label="Stash" count={r.data?.length} open={open} onToggle={onToggle} />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取 stash…</PaneMessage>
        ) : r.data.length === 0 ? (
          <PaneMessage>没有 stash</PaneMessage>
        ) : (
          <ul className="px-1.5">
            {r.data.map((st) => (
              <li key={st.sha}>
                <button
                  type="button"
                  onClick={() => actions.openCommit(st.sha)}
                  className="flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-chrome-hover"
                  title="查看这个 stash 改了什么（相对它保存时的提交）"
                >
                  <span className="flex items-center gap-2 text-[13px]">
                    <Archive className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">{st.message.replace(/^On [^:]+: /, "")}</span>
                  </span>
                  <span className="flex gap-2 pl-5.5 text-[11.5px] text-muted-foreground">
                    <span className="font-mono">{st.name}</span>
                    <span className="truncate">{st.message.match(/^On ([^:]+):/)?.[1] ?? ""}</span>
                    <span className="ml-auto shrink-0" title={absTime(st.time)}>
                      {relTime(st.time)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}

// ---- contributors ----------------------------------------------------------------

const WINDOWS: { days: number | null; label: string }[] = [
  { days: 30, label: "30 天" },
  { days: 90, label: "90 天" },
  { days: null, label: "全部" },
];

function People({
  wt,
  open,
  onToggle,
  actions,
}: {
  wt: string;
  open: boolean;
  onToggle: () => void;
  actions: RepoActions;
}) {
  const [days, setDays] = useState<number | null>(90);
  const r = useQuery({
    queryKey: keys.contributors(wt, days),
    queryFn: ({ signal }) => api.contributors(wt, days, signal),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const max = r.data?.[0]?.commits ?? 1;
  const [limit, setLimit] = useState(30);
  return (
    <section>
      <SectionTitle
        label="贡献者"
        count={r.data?.length}
        open={open}
        onToggle={onToggle}
        extra={
          open && (
            <span className="flex gap-0.5">
              {WINDOWS.map((w) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={() => setDays(w.days)}
                  className={cn(
                    "rounded px-1.5 text-[11.5px] hover:text-foreground",
                    days === w.days && "bg-chrome-active text-foreground",
                  )}
                >
                  {w.label}
                </button>
              ))}
            </span>
          )
        }
      />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>统计中…</PaneMessage>
        ) : r.data.length === 0 ? (
          <PaneMessage>这段时间没有提交</PaneMessage>
        ) : (
          <ul className="px-1.5">
            {r.data.slice(0, limit).map((c) => (
              <li key={c.email}>
                <button
                  type="button"
                  onClick={() => actions.showInGraph(`@${c.email}`)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-chrome-hover"
                  title={`${c.name} <${c.email}>\n第一次提交 ${absTime(c.first)}，最近一次 ${absTime(c.last)}\n单击在提交图中只看 TA 的提交`}
                >
                  <Avatar name={c.name} size={20} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-2 text-[13px]">
                      <span className="truncate">{c.name}</span>
                      <span className="ml-auto shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
                        {c.commits.toLocaleString()} 个提交
                      </span>
                    </span>
                    {/* share of commits in this window: a thin neutral bar, not a fill */}
                    <span className="h-0.5 rounded-full bg-chrome-active">
                      <span
                        className="block h-full rounded-full bg-foreground/35"
                        style={{ width: `${Math.max(2, (c.commits / max) * 100)}%` }}
                      />
                    </span>
                  </span>
                  <span className="w-14 shrink-0 text-right text-[11px] text-muted-foreground">{relTime(c.last)}</span>
                </button>
              </li>
            ))}
            {r.data.length > limit && <MoreButton left={r.data.length - limit} onClick={() => setLimit((l) => l + 100)} />}
          </ul>
        ))}
    </section>
  );
}

function MoreButton({ left, onClick }: { left: number; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="w-full px-2 py-1.5 text-left text-xs text-muted-foreground hover:text-foreground">
        还有 {left.toLocaleString()} 个，继续显示
      </button>
    </li>
  );
}
