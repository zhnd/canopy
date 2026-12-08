"use client";

import { type FileDiffMetadata, parsePatchFiles } from "@pierre/diffs";
import { CodeView, type CodeViewDiffItem } from "@pierre/diffs/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns2,
  Copy,
  FileCode2,
  FileStack,
  GitCommitHorizontal,
  GitCompareArrows,
  History,
  Rows2,
  WrapText,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { RefBadge } from "@/components/GitPane";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api, type CommitDetail, type CommitFile, keys } from "@/lib/api";
import { codeOptions, LINE_HEIGHT } from "@/lib/highlight";
import { absTime, relTime } from "@/lib/time";
import { usePreferences } from "@/lib/state/preferences";
import { cn } from "@/lib/utils";

import {
  CodeViewer,
  type DiffSource,
  DiffViewer,
  type EditorEnv,
  type FileSource,
  type ViewerHandle,
  useDiffStyle,
} from "./Viewer";

type Props = {
  wt: string;
  sha: string;
  /** Scroll to this file's diff. */
  focusPath: string | null;
  handle: React.RefObject<ViewerHandle | null>;
  onOpenCommit: (sha: string) => void;
  onOpenFile: (path: string) => void;
  onClose: () => void;
};

const STATUS: Record<string, [string, string]> = {
  A: ["A", "text-git-add"],
  M: ["M", "text-git-mod"],
  D: ["D", "text-git-del"],
  R: ["R", "text-git-mod"],
  C: ["C", "text-git-mod"],
  T: ["T", "text-git-mod"],
};

/** One commit: message and metadata on top, then every changed file's diff. */
export function CommitView({ wt, sha, focusPath, handle, onOpenCommit, onOpenFile, onClose }: Props) {
  const wrap = usePreferences((s) => s.wrap);
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const detail = useQuery({ queryKey: keys.commit(wt, sha), queryFn: ({ signal }) => api.commit(wt, sha, signal) });
  const patch = useQuery({ queryKey: keys.patch(wt, sha), queryFn: ({ signal }) => api.patch(wt, sha, signal) });
  // same preference as every other diff: two columns unless the reader chose unified
  const [style, setStyle] = useDiffStyle();

  const items = useMemo((): CodeViewDiffItem[] => {
    if (!patch.data) return [];
    const files = parsePatchFiles(patch.data.patch, { cacheKeyPrefix: `${wt}:${sha}` }).flatMap((p) => p.files);
    // big commits: start collapsed so the page opens instantly
    const collapse = files.length > 30;
    return files.map((fileDiff) => ({ id: fileDiff.name, type: "diff", fileDiff, collapsed: collapse }));
  }, [patch.data, wt, sha]);

  // focus a file (from file history) once its diff exists
  useEffect(() => {
    if (!focusPath || !items.some((i) => i.id === focusPath)) return;
    const raf = requestAnimationFrame(() => handle.current?.scrollTo({ type: "item", id: focusPath, align: "start" }));
    return () => cancelAnimationFrame(raf);
  }, [focusPath, items, handle]);

  // Patch diffs only carry the changed hunks. When the reader expands a
  // collapsed region, load both full versions by blob id (--full-index).
  const loadDiffFiles = useMemo(() => {
    const text = async (oid: string | undefined) => {
      if (!oid || /^0+$/.test(oid)) return "";
      const c = await api.blob(wt, oid);
      return c.kind === "text" ? c.content : "";
    };
    return async (d: FileDiffMetadata) => {
      const [oldText, newText] = await Promise.all([text(d.prevObjectId), text(d.newObjectId)]);
      return {
        oldFile: { name: d.prevName ?? d.name, contents: oldText, cacheKey: `${wt}:blob:${d.prevObjectId}` },
        newFile: { name: d.name, contents: newText, cacheKey: `${wt}:blob:${d.newObjectId}` },
      };
    };
  }, [wt]);

  const scrollToFile = (path: string) => handle.current?.scrollTo({ type: "item", id: path, align: "start", behavior: "smooth" });

  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-3 text-[12.5px]">
        <GitCommitHorizontal className="size-3.5 text-muted-foreground" />
        <span className="text-muted-foreground">提交</span>
        <span className="font-mono">{sha.slice(0, 7)}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <ToggleGroup
            type="single"
            size="sm"
            value={style}
            onValueChange={(v) => {
              if (!v) return;
              setStyle(v as "split" | "unified");
            }}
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
          <Button
            variant="ghost"
            size="icon"
            aria-label="自动换行"
            aria-pressed={wrap}
            onClick={toggleWrap}
            className={cn("size-6 text-muted-foreground", wrap && "bg-chrome-active text-foreground")}
          >
            <WrapText className="size-3.5" />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="关闭提交" onClick={onClose} className="size-6 text-muted-foreground">
                <X className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>关闭提交，回到文件</TooltipContent>
          </Tooltip>
        </div>
      </div>
      {detail.error ? (
        <p className="p-6 text-sm text-destructive">读取提交失败：{detail.error.message}</p>
      ) : !detail.data ? (
        <div className="space-y-3 p-8">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : (
        <CodeView
          ref={handle}
          className="min-h-0 flex-1 overflow-auto outline-none"
          items={items}
          renderCodeViewHeader={() => (
            <CommitHeader
              c={detail.data}
              truncated={!!patch.data?.truncated}
              loadingPatch={!patch.data}
              onOpenCommit={onOpenCommit}
              onFile={scrollToFile}
              onOpenFile={onOpenFile}
            />
          )}
          options={{
            ...codeOptions,
            itemMetrics: { lineHeight: LINE_HEIGHT },
            diffStyle: style,
            overflow: wrap ? "wrap" : "scroll",
            stickyHeaders: true,
            lineDiffType: "word",
            diffIndicators: "bars",
            hunkSeparators: "line-info",
            lineHoverHighlight: "both",
            loadDiffFiles,
          }}
        />
      )}
    </>
  );
}

function Initials({ name }: { name: string }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hues = ["#5b8def", "#7a6ff0", "#d0679d", "#e08a3c", "#3aa98b", "#4b9fc6"];
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
      style={{ background: hues[h % hues.length] }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function CommitHeader({
  c,
  truncated,
  loadingPatch,
  onOpenCommit,
  onFile,
  onOpenFile,
}: {
  c: CommitDetail;
  truncated: boolean;
  loadingPatch: boolean;
  onOpenCommit: (sha: string) => void;
  onFile: (path: string) => void;
  onOpenFile: (path: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  // a stash is a commit whose parents are (base, index[, untracked])
  const stash = c.parents.length >= 2 && /^(WIP on|On) [^:]+: /.test(c.subject);
  const body = c.message.split("\n").slice(1).join("\n").trim();
  const add = c.files.reduce((n, f) => n + (f.additions ?? 0), 0);
  const del = c.files.reduce((n, f) => n + (f.deletions ?? 0), 0);
  const copy = () => {
    navigator.clipboard.writeText(c.sha);
    setCopied(true);
    toast.success("已复制提交号", { description: c.sha });
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <header className="mx-auto max-w-4xl px-8 pt-8 pb-6">
      {c.refs.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {c.refs.map((r) => (
            <RefBadge key={`${r.kind}:${r.name}`} r={r} />
          ))}
        </div>
      )}
      <h1 className="font-heading text-[23px] leading-snug font-bold tracking-[-0.005em]">{c.subject}</h1>
      {body && <p className="mt-3 text-[14.5px] leading-[1.75] whitespace-pre-wrap text-foreground/80">{body}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
        <span className="flex items-center gap-2" title={c.email}>
          <Initials name={c.author} />
          <span className="font-bold">{c.author}</span>
        </span>
        <span className="text-muted-foreground" title={absTime(c.time)}>
          {absTime(c.time)}（{relTime(c.time)}）
        </span>
        {c.committer !== c.author && <span className="text-muted-foreground">由 {c.committer} 提交</span>}
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[12px] hover:bg-chrome-hover"
          title="复制完整提交号"
        >
          {c.sha.slice(0, 10)}
          {copied ? <Check className="size-3" /> : <Copy className="size-3 text-muted-foreground" />}
        </button>
        {c.parents.length > 0 && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            {stash ? "保存时所在的提交" : c.parents.length > 1 ? "合并自" : "父提交"}
            {(stash ? c.parents.slice(0, 1) : c.parents).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onOpenCommit(p)}
                className="font-mono text-[12px] text-signal hover:underline"
              >
                {p.slice(0, 7)}
              </button>
            ))}
          </span>
        )}
      </div>

      <section className="mt-7">
        <h2 className="mb-2 flex items-baseline gap-3 text-[13px] font-bold text-muted-foreground">
          <span>{c.files.length} 个文件改动</span>
          <span className="font-mono text-[12px] font-normal">
            <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
          </span>
          {c.parents.length > 1 && !stash && <span className="font-normal">相对第一个父提交</span>}
          {stash && <span className="font-normal">相对保存时所在的提交</span>}
        </h2>
        <ul className="rounded-lg border">
          {c.files.map((f) => (
            <FileRow key={f.path} f={f} onClick={() => onFile(f.path)} onOpen={() => onOpenFile(f.path)} />
          ))}
        </ul>
        {loadingPatch && <p className="mt-3 text-[12.5px] text-muted-foreground">正在读取 diff…</p>}
        {truncated && (
          <p className="mt-3 text-[12.5px] text-muted-foreground">这个提交的改动太大，只显示了前一部分文件的 diff</p>
        )}
      </section>
    </header>
  );
}

function FileRow({ f, onClick, onOpen }: { f: CommitFile; onClick: () => void; onOpen: () => void }) {
  const [letter, tone] = STATUS[f.status] ?? ["M", "text-git-mod"];
  const slash = f.path.lastIndexOf("/");
  return (
    <li className="group flex items-center border-b last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-1.5 text-left text-[13px] hover:bg-chrome-hover"
      >
        <span className={cn("w-3 shrink-0 font-mono text-[11px] font-bold", tone)}>{letter}</span>
        <span className="shrink-0">{f.path.slice(slash + 1)}</span>
        <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">
          {f.old_path ? `${f.old_path} →` : slash > 0 ? f.path.slice(0, slash) : ""}
        </span>
        <span className="ml-auto shrink-0 font-mono text-[11.5px] tabular-nums">
          {f.binary ? (
            <span className="text-muted-foreground">二进制</span>
          ) : (
            <>
              <span className="text-git-add">+{f.additions ?? 0}</span>{" "}
              <span className="text-git-del">−{f.deletions ?? 0}</span>
            </>
          )}
        </span>
      </button>
      {f.status !== "D" && (
        <button
          type="button"
          onClick={onOpen}
          className="invisible shrink-0 px-2 text-[12px] text-muted-foreground group-hover:visible hover:text-foreground"
          title="打开这个文件的当前版本"
        >
          打开
        </button>
      )}
    </li>
  );
}

// ---- one file of one commit ------------------------------------------------------

const NONE = /^0+$/;

/**
 * A single file as changed by a commit, side by side against the commit's
 * first parent, with full contents (so context expands and F7 works). This is
 * what clicking a file under a commit in the graph or in File History opens.
 */
export function CommitFileDiff({
  env,
  sha,
  path,
  onOpenFile,
  onOpenCommit,
  onOpenRevision,
  onClose,
}: {
  env: EditorEnv;
  sha: string;
  path: string;
  onOpenFile: (sha: string, path: string) => void;
  onOpenCommit: (sha: string) => void;
  onOpenRevision?: (sha: string, path: string) => void;
  onClose: () => void;
}) {
  const { wt } = env;
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: keys.commit(wt, sha), queryFn: ({ signal }) => api.commit(wt, sha, signal) });
  const files = detail.data?.files ?? [];
  const index = files.findIndex((f) => f.path === path);
  const file = index >= 0 ? files[index] : undefined;

  const source = useMemo(
    (): DiffSource => ({
      queryKey: ["commitFileDiff", wt, sha, path],
      load: async (signal) => {
        const d = await qc.fetchQuery({ queryKey: keys.commit(wt, sha), queryFn: () => api.commit(wt, sha) });
        const f = d.files.find((x) => x.path === path);
        if (!f) throw new Error("这个提交没有改动这个文件");
        const blob = (oid: string) => (NONE.test(oid) ? Promise.resolve(null) : api.blob(wt, oid, signal));
        const [before, after] = await Promise.all([blob(f.old_oid), blob(f.new_oid)]);
        return { path, old_path: f.old_path, old: before, new: after };
      },
    }),
    [qc, wt, sha, path],
  );

  const step = (d: 1 | -1) => {
    const next = files[index + d];
    if (next) onOpenFile(sha, next.path);
  };

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-canvas/50 px-3 text-[12.5px]">
      <GitCommitHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
      <button
        type="button"
        onClick={() => onOpenCommit(sha)}
        className="shrink-0 font-mono text-signal hover:underline"
        title="查看整个提交"
      >
        {sha.slice(0, 7)}
      </button>
      {detail.data && (
        <>
          <span className="min-w-0 truncate">{detail.data.subject}</span>
          <span className="shrink-0 text-muted-foreground">{detail.data.author}</span>
          <span className="shrink-0 text-muted-foreground" title={absTime(detail.data.time)}>
            {relTime(detail.data.time)}
          </span>
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {files.length > 1 && index >= 0 && (
          <>
            <StripButton label="上一个文件" onClick={() => step(-1)} disabled={index === 0}>
              <ArrowUp className="size-3.5" />
            </StripButton>
            <span className="min-w-16 text-center text-[11.5px] text-muted-foreground tabular-nums">
              第 {index + 1}/{files.length} 个文件
            </span>
            <StripButton label="下一个文件" onClick={() => step(1)} disabled={index === files.length - 1}>
              <ArrowDown className="size-3.5" />
            </StripButton>
          </>
        )}
        {file && file.status !== "D" && onOpenRevision && (
          <StripButton label="查看这个版本的完整文件" onClick={() => onOpenRevision(sha, path)}>
            <FileCode2 className="size-3.5" />
          </StripButton>
        )}
        <StripButton label="查看整个提交" onClick={() => onOpenCommit(sha)}>
          <FileStack className="size-3.5" />
        </StripButton>
        <StripButton label="关闭" onClick={onClose}>
          <X className="size-3.5" />
        </StripButton>
      </div>
    </div>
  );

  return (
    <DiffViewer
      env={{ ...env, mode: { available: false, diff: true, onChange: () => {} } }}
      path={path}
      oldPath={file?.old_path ?? null}
      source={source}
      banner={banner}
    />
  );
}

function StripButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className="size-6 text-muted-foreground"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// ---- one file of a branch compare -------------------------------------------------

/**
 * One file of "this branch (+ worktree) vs base since the fork point", side by
 * side. Old side: the merge-base blob. New side: HEAD's blob, or the working
 * tree file when uncommitted changes are included.
 */
export function CompareFileDiff({
  env,
  base,
  committedOnly,
  path,
  onOpenFile,
  onOpenCommit,
  onClose,
}: {
  env: EditorEnv;
  base: string;
  committedOnly: boolean;
  path: string;
  onOpenFile: (path: string) => void;
  onOpenCommit: (sha: string) => void;
  onClose: () => void;
}) {
  const { wt } = env;
  const qc = useQueryClient();
  const worktree = !committedOnly;
  const cmp = useQuery({
    queryKey: keys.compare(wt, base, worktree),
    queryFn: ({ signal }) => api.compare(wt, base, worktree, signal),
  });
  const files = cmp.data?.files ?? [];
  const index = files.findIndex((f) => f.path === path);
  const file = index >= 0 ? files[index] : undefined;

  const source = useMemo(
    (): DiffSource => ({
      queryKey: ["compareFileDiff", wt, base, worktree, path],
      load: async (signal) => {
        const d = await qc.fetchQuery({
          queryKey: keys.compare(wt, base, worktree),
          queryFn: () => api.compare(wt, base, worktree),
        });
        const f = d.files.find((x) => x.path === path);
        if (!f) throw new Error(`和 ${base} 相比，这个文件没有改动`);
        const blob = (oid: string) => (NONE.test(oid) ? Promise.resolve(null) : api.blob(wt, oid, signal));
        const newSide =
          f.status === "D"
            ? Promise.resolve(null)
            : NONE.test(f.new_oid)
              ? api.file(wt, path, signal) // uncommitted: read the working tree
              : api.blob(wt, f.new_oid, signal);
        const [before, after] = await Promise.all([blob(f.old_oid), newSide]);
        return { path, old_path: f.old_path, old: before, new: after };
      },
    }),
    [qc, wt, base, worktree, path],
  );

  const step = (dir: 1 | -1) => {
    const next = files[index + dir];
    if (next) onOpenFile(next.path);
  };

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-canvas/50 px-3 text-[12.5px]">
      <GitCompareArrows className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 font-mono">{/^[0-9a-f]{7,40}$/i.test(base) ? base.slice(0, 7) : base}</span>
      <span className="shrink-0 text-muted-foreground">→</span>
      <span className="shrink-0">{worktree ? "工作区" : "HEAD"}</span>
      {cmp.data && (
        <span className="min-w-0 truncate text-muted-foreground">
          从分叉点{" "}
          <button
            type="button"
            className="font-mono text-signal hover:underline"
            onClick={() => onOpenCommit(cmp.data!.merge_base)}
          >
            {cmp.data.merge_base.slice(0, 7)}
          </button>{" "}
          算起
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {files.length > 1 && index >= 0 && (
          <>
            <StripButton label="上一个文件" onClick={() => step(-1)} disabled={index === 0}>
              <ArrowUp className="size-3.5" />
            </StripButton>
            <span className="min-w-16 text-center text-[11.5px] text-muted-foreground tabular-nums">
              第 {index + 1}/{files.length} 个文件
            </span>
            <StripButton label="下一个文件" onClick={() => step(1)} disabled={index === files.length - 1}>
              <ArrowDown className="size-3.5" />
            </StripButton>
          </>
        )}
        <StripButton label="关闭对比" onClick={onClose}>
          <X className="size-3.5" />
        </StripButton>
      </div>
    </div>
  );

  return (
    <DiffViewer
      env={{ ...env, mode: { available: false, diff: true, onChange: () => {} } }}
      path={path}
      oldPath={file?.old_path ?? null}
      source={source}
      banner={banner}
    />
  );
}

// ---- a file at a past revision -------------------------------------------------------

/**
 * Read-only snapshot of a file at a revision (WebStorm "Show Revision",
 * GitLens "Open File at Revision"), with previous / next revision of that file.
 */
export function RevisionView({
  env,
  rev,
  path,
  onOpenRevision,
  onOpenCommitFile,
  onOpenCurrent,
  onClose,
}: {
  env: EditorEnv;
  rev: string;
  path: string;
  onOpenRevision: (sha: string, path: string) => void;
  onOpenCommitFile: (sha: string, path: string) => void;
  onOpenCurrent: () => void;
  onClose: () => void;
}) {
  const { wt } = env;
  const detail = useQuery({ queryKey: keys.commit(wt, rev), queryFn: ({ signal }) => api.commit(wt, rev, signal) });
  // neighbours come from the file's history (newest first)
  const history = useQuery({
    queryKey: [...keys.fileHistory(wt, path), "revnav"],
    queryFn: ({ signal }) => api.fileHistory(wt, path, 0, signal),
    staleTime: 60_000,
  });
  const entries = history.data?.entries ?? [];
  const at = entries.findIndex((e) => e.sha.startsWith(rev) || rev.startsWith(e.sha.slice(0, 7)));
  const older = at >= 0 ? entries[at + 1] : undefined;
  const newer = at > 0 ? entries[at - 1] : undefined;

  const source = useMemo(
    (): FileSource => ({
      queryKey: keys.show(wt, rev, path),
      load: (signal) => api.show(wt, rev, path, signal),
    }),
    [wt, rev, path],
  );

  const banner = (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-canvas/50 px-3 text-[12.5px]">
      <History className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 text-muted-foreground">版本</span>
      <span className="shrink-0 font-mono">{rev.slice(0, 7)}</span>
      {detail.data && (
        <>
          <span className="min-w-0 truncate">{detail.data.subject}</span>
          <span className="shrink-0 text-muted-foreground">{detail.data.author}</span>
          <span className="shrink-0 text-muted-foreground" title={absTime(detail.data.time)}>
            {relTime(detail.data.time)}
          </span>
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {entries.length > 1 && at >= 0 && (
          <>
            <StripButton label="更早的版本" onClick={() => older && onOpenRevision(older.sha, older.path)} disabled={!older}>
              <ArrowDown className="size-3.5" />
            </StripButton>
            <span className="min-w-20 text-center text-[11.5px] text-muted-foreground tabular-nums">
              第 {entries.length - at}/{entries.length}{history.data?.more ? "+" : ""} 个版本
            </span>
            <StripButton label="更新的版本" onClick={() => newer && onOpenRevision(newer.sha, newer.path)} disabled={!newer}>
              <ArrowUp className="size-3.5" />
            </StripButton>
          </>
        )}
        <StripButton label="查看这次提交的改动" onClick={() => onOpenCommitFile(rev, path)}>
          <GitCompareArrows className="size-3.5" />
        </StripButton>
        <StripButton label="打开当前版本" onClick={onOpenCurrent}>
          <FileCode2 className="size-3.5" />
        </StripButton>
        <StripButton label="关闭" onClick={onClose}>
          <X className="size-3.5" />
        </StripButton>
      </div>
    </div>
  );

  return (
    <CodeViewer
      env={env}
      path={path}
      lines={null}
      onSelectLines={() => {}}
      onLineHover={() => {}}
      source={source}
      banner={banner}
    />
  );
}
