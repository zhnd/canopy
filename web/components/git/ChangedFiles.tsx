"use client";

import { ChevronDown, ChevronRight, Folder, List, ListTree } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, type ReactNode, useMemo, useRef, useState } from "react";

import type { CommitFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/lib/state/preferences";

const STATUS: Record<string, [string, string]> = {
  A: ["A", "text-git-add"],
  M: ["M", "text-git-mod"],
  D: ["D", "text-git-del"],
  R: ["R", "text-git-mod"],
  C: ["C", "text-git-mod"],
  T: ["T", "text-git-mod"],
};

export type FileView = "list" | "tree";
/** List / tree preference shared by every changed-files list (VS Code's "View as Tree"). */
export function useFileView() {
  const view = usePreferences((s) => s.fileView);
  const set = usePreferences((s) => s.set);
  return [view, (v: FileView) => set("fileView", v)] as const;
}

export function FileViewToggle({ view, onChange }: { view: FileView; onChange: (v: FileView) => void }) {
  const next = view === "list" ? "tree" : "list";
  const Icon = view === "list" ? ListTree : List;
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={next === "tree" ? "按目录树显示" : "按列表显示"}
      title={next === "tree" ? "按目录树显示" : "按列表显示"}
      className="rounded p-0.5 text-muted-foreground hover:bg-chrome-active hover:text-foreground"
    >
      <Icon className="size-3.5" />
    </button>
  );
}

type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: CommitFile[] };

/** Nested folders with single-child chains compacted ("src/main/java"), like the explorer. */
function buildTree(files: CommitFile[]): Dir {
  const root: Dir = { name: "", path: "", dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let d = root;
    for (const seg of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${seg}` : seg;
      let next = d.dirs.get(seg);
      if (!next) {
        next = { name: seg, path, dirs: new Map(), files: [] };
        d.dirs.set(seg, next);
      }
      d = next;
    }
    d.files.push(f);
  }
  const compact = (d: Dir): Dir => {
    for (const [k, c] of d.dirs) d.dirs.set(k, compact(c));
    if (d.path && d.files.length === 0 && d.dirs.size === 1) {
      const only = [...d.dirs.values()][0];
      return { ...only, name: `${d.name}/${only.name}` };
    }
    return d;
  };
  return compact(root);
}

function Stats({ f }: { f: CommitFile }) {
  if (f.additions === null && f.deletions === null) {
    return <span className="text-muted-foreground">{f.binary ? "bin" : ""}</span>;
  }
  return (
    <>
      <span className="text-git-add">+{f.additions ?? 0}</span> <span className="text-git-del">−{f.deletions ?? 0}</span>
    </>
  );
}

type RowProps = {
  selectedPath: string | null;
  onOpen: (f: CommitFile) => void;
  /** Extra marks after the name (e.g. "uncommitted" dot). */
  mark?: (f: CommitFile) => ReactNode;
};

const ROW = 28;

/** One row of the flattened list: a folder (tree view) or a file. */
type Row =
  | { kind: "dir"; key: string; dir: Dir; depth: number; open: boolean }
  | { kind: "file"; key: string; f: CommitFile; depth: number; showDir: boolean };

/** The tree's visible rows, depth first, folders before files. */
function flatten(d: Dir, depth: number, closed: Set<string>, out: Row[]) {
  for (const c of d.dirs.values()) {
    const open = !closed.has(c.path);
    out.push({ kind: "dir", key: `d:${c.path}`, dir: c, depth, open });
    if (open) flatten(c, depth + 1, closed, out);
  }
  for (const f of d.files) out.push({ kind: "file", key: f.path, f, depth, showDir: false });
  return out;
}

/**
 * Changed files of a commit / compare, as a flat list or a folder tree. A
 * virtual list with its own scroller: a compare can hold thousands of files,
 * and only the visible rows are rendered.
 */
export function ChangedFiles({
  files,
  view,
  className,
  selectedPath,
  onOpen,
  mark,
}: RowProps & { files: CommitFile[]; view: FileView; className?: string }) {
  const tree = useMemo(() => (view === "tree" ? buildTree(files) : null), [files, view]);
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const rows = useMemo(
    (): Row[] =>
      tree ? flatten(tree, 0, closed, []) : files.map((f) => ({ kind: "file", key: f.path, f, depth: 0, showDir: true })),
    [tree, files, closed],
  );
  const toggle = (path: string) =>
    setClosed((s) => {
      const n = new Set(s);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    getItemKey: (i) => rows[i].key,
    overscan: 12,
  });

  return (
    <div ref={scroller} className={cn("min-h-0 flex-1 overflow-y-auto", className)}>
      <ul className="relative" style={{ height: virtual.getTotalSize() }}>
        {virtual.getVirtualItems().map((v) => {
          const row = rows[v.index];
          return (
            <li key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: ROW }}>
              {row.kind === "dir" ? (
                <DirLine dir={row.dir} depth={row.depth} open={row.open} onToggle={toggle} />
              ) : (
                <FileLine
                  f={row.f}
                  depth={row.depth}
                  showDir={row.showDir}
                  selected={row.f.path === selectedPath}
                  onOpen={onOpen}
                  mark={mark}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const DirLine = memo(function DirLine({
  dir,
  depth,
  open,
  onToggle,
}: {
  dir: Dir;
  depth: number;
  open: boolean;
  onToggle: (path: string) => void;
}) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      onClick={() => onToggle(dir.path)}
      className="flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
      style={{ paddingLeft: 4 + depth * 12 }}
      title={dir.path}
    >
      <Chevron className="size-3.5 shrink-0" />
      <Folder className="size-3.5 shrink-0" />
      <span className="truncate">{dir.name}</span>
    </button>
  );
});

const FileLine = memo(function FileLine({
  f,
  depth,
  showDir,
  selected,
  onOpen,
  mark,
}: {
  f: CommitFile;
  depth: number;
  showDir: boolean;
  selected: boolean;
  onOpen: (f: CommitFile) => void;
  mark?: (f: CommitFile) => ReactNode;
}) {
  const [letter, tone] = STATUS[f.status] ?? ["M", "text-git-mod"];
  const slash = f.path.lastIndexOf("/");
  return (
    <button
      type="button"
      onClick={() => onOpen(f)}
      aria-selected={selected}
      title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
      className={cn(
        "flex h-7 w-full items-center gap-2 rounded-md pr-2 text-left text-[13px] hover:bg-chrome-hover",
        selected && "bg-signal-soft hover:bg-signal-soft",
      )}
      style={{ paddingLeft: 8 + depth * 12 }}
    >
      <span className={cn("w-3 shrink-0 font-mono text-[11px] font-bold", tone)}>{letter}</span>
      {/* the folder only shows when at least a few characters of it fit: otherwise it wraps out of sight */}
      <span className="flex h-7 min-w-0 flex-1 flex-wrap content-start items-center gap-x-2 overflow-hidden leading-7">
        <span className="min-w-0 max-w-full truncate">{f.path.slice(slash + 1)}</span>
        {showDir && slash > 0 && (
          <span className="min-w-16 flex-1 basis-0 truncate text-left text-xs text-muted-foreground [direction:rtl]">
            {`\u200e${f.path.slice(0, slash)}`}
          </span>
        )}
      </span>
      {mark?.(f)}
      <span className="ml-auto shrink-0 pl-2 font-mono text-[11px] tabular-nums">
        <Stats f={f} />
      </span>
    </button>
  );
});
