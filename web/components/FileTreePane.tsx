"use client";

import {
  type FileTreeBatchOperation,
  type ContextMenuItem as FileTreeContextMenuItem,
  type ContextMenuOpenContext as FileTreeContextMenuOpenContext,
  type GitStatus,
  type GitStatusEntry,
  preparePresortedFileTreeInput,
} from "@pierre/trees";
import { FileTree, useFileTree } from "@pierre/trees/react";
import { useQuery } from "@tanstack/react-query";
import { ChevronsDownUp } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PaneHeader, PaneMessage } from "@/components/shell/Pane";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api, type Change, type ChangeKind, keys, type PathList } from "@/lib/api";
import { vscodeUrl } from "@/lib/editor-links";
import { cn } from "@/lib/utils";

/** What the explorer can ask the app to do (VS Code explorer actions). */
export type ExplorerActions = {
  open: (path: string) => void;
  pin: (path: string) => void;
  openDiff: (path: string) => void;
  findInFolder: (dir: string) => void;
};

type Props = {
  wt: string;
  selected: string | null;
  /** A folder to expand and scroll to (from the breadcrumb); `n` re-triggers. */
  reveal: { dir: string; n: number } | null;
  actions: ExplorerActions;
};

export function FileTreePane({ wt, selected, reveal, actions }: Props) {
  const paths = useQuery({ queryKey: keys.paths(wt), queryFn: ({ signal }) => api.paths(wt, signal) });
  const changes = useQuery({ queryKey: keys.changes(wt), queryFn: ({ signal }) => api.changes(wt, signal) });
  const fileCount = paths.data?.paths.filter((p) => !p.endsWith("/")).length;
  const [collapse, setCollapse] = useState(0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="文件">
        {fileCount !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">{fileCount.toLocaleString()}</span>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-6 text-muted-foreground"
              aria-label="折叠全部"
              onClick={() => setCollapse((n) => n + 1)}
            >
              <ChevronsDownUp className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>折叠全部</TooltipContent>
        </Tooltip>
      </PaneHeader>
      {paths.error ? (
        <PaneMessage tone="error">读取文件列表失败：{paths.error.message}</PaneMessage>
      ) : !paths.data ? (
        <div className="space-y-2 px-3.5 py-2">
          {[60, 45, 70, 52, 38].map((w, i) => (
            <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : (
        <>
          {paths.data.truncated && (
            <PaneMessage>文件过多，只显示前 {paths.data.paths.length.toLocaleString()} 个</PaneMessage>
          )}
          {/* keyed by worktree: the tree model is created once per mount */}
          <TreeView
            key={wt}
            wt={wt}
            list={paths.data}
            changes={changes.data}
            selected={selected}
            reveal={reveal}
            collapse={collapse}
            actions={actions}
          />
        </>
      )}
    </div>
  );
}

const STATUS: Partial<Record<ChangeKind, GitStatus>> = {
  added: "added",
  untracked: "untracked",
  modified: "modified",
  type_changed: "modified",
  conflicted: "modified",
  renamed: "renamed",
  copied: "renamed",
  // deleted files are not in the working tree, so they are not in this tree;
  // they show up in the changes list instead
};

function toGitStatus(changes: Change[] | undefined): GitStatusEntry[] {
  const out: GitStatusEntry[] = [];
  for (const c of changes ?? []) {
    const status = STATUS[c.kind];
    if (status) out.push({ path: c.path, status });
  }
  return out;
}

function ancestors(path: string | null): string[] {
  if (!path) return [];
  const parts = path.split("/");
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

/** Tree paths may carry a trailing slash for folders; menus want clean paths. */
const clean = (p: string) => p.replace(/\/$/, "");

function TreeView({
  wt,
  list,
  changes,
  selected,
  reveal,
  collapse,
  actions,
}: {
  wt: string;
  list: PathList;
  changes: Change[] | undefined;
  selected: string | null;
  reveal: Props["reveal"];
  collapse: number;
  actions: ExplorerActions;
}) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const listRef = useRef(list);
  listRef.current = list;
  const modelRef = useRef<ReturnType<typeof useFileTree>["model"] | null>(null);
  /** True while we change the tree's selection ourselves: not a user click. */
  const syncing = useRef(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // Options are read once, at creation; everything later goes through model methods.
  const [initial] = useState(() => ({
    // the server already sorted in trees' order: skip the client-side sort
    preparedInput: preparePresortedFileTreeInput(list.paths),
    initialSelectedPaths: selected ? [selected] : [],
    initialExpandedPaths: ancestors(selected),
    gitStatus: toGitStatus(changes),
  }));

  const { model } = useFileTree({
    ...initial,
    search: true,
    fileTreeSearchMode: "hide-non-matches",
    // VS Code-like: coloured file icons, compact folders, sticky folder rows
    icons: { set: "complete", colored: true },
    flattenEmptyDirectories: true,
    density: "compact",
    stickyFolders: true,
    composition: { contextMenu: { enabled: true, triggerMode: "right-click" } },
    labels: { searchPlaceholder: "按名称过滤" },
    onSelectionChange: (selectedPaths) => {
      if (syncing.current) return;
      // the newest selection is last; never re-open what is already shown
      const p = selectedPaths[selectedPaths.length - 1];
      if (!p || p === selectedRef.current) return; // echo of what is already open
      if (modelRef.current?.getItem(p)?.isDirectory() === false) actionsRef.current.open(p);
    },
  });
  modelRef.current = model;

  // Agent created / deleted files: apply the difference instead of rebuilding.
  const known = useRef(new Set(list.paths));
  useEffect(() => {
    const next = new Set(list.paths);
    const ops: FileTreeBatchOperation[] = [];
    for (const p of known.current) if (!next.has(p)) ops.push({ type: "remove", path: p, recursive: true });
    for (const p of next) if (!known.current.has(p)) ops.push({ type: "add", path: p });
    known.current = next;
    if (ops.length) model.batch(ops);
  }, [list, model]);

  useEffect(() => {
    model.setGitStatus(toGitStatus(changes));
  }, [changes, model]);

  // Selection made elsewhere (tabs, changes list, search, jumps): mirror it
  // here as the *only* selected row, without reporting it back as a click.
  useEffect(() => {
    const current = model.getSelectedPaths();
    if (!selected) return;
    if (current.length === 1 && current[0] === selected) return;
    const item = model.getItem(selected);
    syncing.current = true;
    try {
      for (const p of current) if (p !== selected) model.getItem(p)?.deselect();
      if (!item) return;
      for (const dir of ancestors(selected)) {
        const d = model.getItem(dir);
        if (d && "expand" in d) d.expand();
      }
      if (!item.isSelected()) item.select();
      model.scrollToPath(selected, { offset: "center" });
    } finally {
      // selection events may be delivered after this tick
      queueMicrotask(() => {
        syncing.current = false;
      });
    }
  }, [selected, model]);

  useEffect(() => {
    if (!reveal) return;
    for (const dir of [...ancestors(reveal.dir), reveal.dir]) {
      const d = model.getItem(dir);
      if (d && "expand" in d) d.expand();
    }
    model.scrollToPath(reveal.dir, { offset: "center", focus: true });
  }, [reveal, model]);

  // "Collapse All" (VS Code explorer title action): rebuild with nothing expanded.
  useEffect(() => {
    if (!collapse) return;
    syncing.current = true;
    model.resetPaths({ preparedInput: preparePresortedFileTreeInput(listRef.current.paths), initialExpandedPaths: [] });
    model.setGitStatus(toGitStatus(changes));
    queueMicrotask(() => {
      syncing.current = false;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on click
  }, [collapse, model]);

  const changedPaths = new Set((changes ?? []).map((c) => c.path));

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      // VS Code: double-click keeps the file open (pins its preview tab)
      onDoubleClick={() => {
        const p = selectedRef.current;
        if (p) actionsRef.current.pin(p);
      }}
    >
      <FileTree
        model={model}
        className="min-h-0 flex-1"
        renderContextMenu={(item, ctx) => (
          <ExplorerMenu item={item} ctx={ctx} wt={wt} changed={changedPaths} actions={actionsRef.current} />
        )}
      />
    </div>
  );
}

/** Right-click menu, mirroring VS Code's explorer context menu. */
function ExplorerMenu({
  item,
  ctx,
  wt,
  changed,
  actions,
}: {
  item: FileTreeContextMenuItem;
  ctx: FileTreeContextMenuOpenContext;
  wt: string;
  changed: Set<string>;
  actions: ExplorerActions;
}) {
  const path = clean(item.path);
  const isDir = item.kind === "directory";
  const abs = `${wt}/${path}`;
  const run = (fn: () => void) => () => {
    ctx.close({ restoreFocus: false });
    fn();
  };
  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(label, { description: text }));
  };

  return (
    <div
      role="menu"
      aria-label={item.name}
      className="min-w-52 rounded-lg border bg-popover p-1 text-[13px] text-popover-foreground shadow-lg"
    >
      {!isDir && <MenuItem onSelect={run(() => actions.open(path))}>打开</MenuItem>}
      {!isDir && <MenuItem onSelect={run(() => actions.pin(path))}>保持打开</MenuItem>}
      {!isDir && changed.has(path) && <MenuItem onSelect={run(() => actions.openDiff(path))}>查看改动</MenuItem>}
      <MenuItem onSelect={run(() => actions.findInFolder(isDir ? path : path.split("/").slice(0, -1).join("/")))}>
        在{isDir ? "文件夹" : "所在文件夹"}中查找…
      </MenuItem>
      <MenuSep />
      <MenuItem onSelect={run(() => copy(abs, "已复制路径"))}>
        复制路径
      </MenuItem>
      <MenuItem onSelect={run(() => copy(path, "已复制相对路径"))}>
        复制相对路径
      </MenuItem>
      <MenuSep />
      <MenuItem
        onSelect={run(() => {
          api.reveal(wt, path).catch((e) => toast.error("无法在 Finder 中显示", { description: e.message }));
        })}
       
      >
        在 Finder 中显示
      </MenuItem>
      <MenuItem onSelect={run(() => window.open(vscodeUrl(abs), "_self"))}>在 VS Code 中打开</MenuItem>
    </div>
  );
}

function MenuItem({ children, hint, onSelect }: { children: ReactNode; hint?: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-6 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent",
      )}
    >
      <span className="flex-1">{children}</span>
      {hint && <Kbd className="bg-transparent text-[11px]">{hint}</Kbd>}
    </button>
  );
}

function MenuSep() {
  return <div role="separator" className="-mx-1 my-1 h-px bg-border" />;
}
