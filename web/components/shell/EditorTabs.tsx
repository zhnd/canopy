"use client";

import { X } from "lucide-react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type { ChangeKind } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Tab } from "@/lib/state/editor";

const MARK: Record<ChangeKind, [string, string]> = {
  added: ["A", "text-git-add"],
  untracked: ["U", "text-git-add"],
  modified: ["M", "text-git-mod"],
  type_changed: ["T", "text-git-mod"],
  renamed: ["R", "text-git-mod"],
  copied: ["C", "text-git-mod"],
  deleted: ["D", "text-git-del"],
  conflicted: ["!", "text-git-del"],
};

type Props = {
  tabs: Tab[];
  active: string | null;
  changed: Map<string, ChangeKind>;
  onSelect: (path: string) => void;
  onPin: (path: string) => void;
  onClose: (path: string) => void;
  onCloseOthers: (path: string) => void;
  onCloseAll: () => void;
};

/**
 * Open files, VS Code style: the preview tab is italic and gets replaced by
 * the next file you open; double-click pins it. Middle-click closes; names
 * that collide show their folder.
 */
export function EditorTabs({ tabs, active, changed, onSelect, onPin, onClose, onCloseOthers, onCloseAll }: Props) {
  if (tabs.length === 0) return null;

  const names = tabs.map((t) => t.path.split("/").pop()!);
  const dup = (name: string) => names.filter((n) => n === name).length > 1;

  return (
    <div
      role="tablist"
      aria-label="打开的文件"
      // wraps onto more rows instead of hiding tabs off-screen (VS Code "wrapTabs")
      className="flex shrink-0 flex-wrap items-center gap-1 border-b bg-canvas/50 px-2 py-1.5"
    >
      {tabs.map(({ path, preview }, i) => {
        const name = names[i];
        const kind = changed.get(path);
        const isActive = path === active;
        const parent = path.split("/").slice(-2, -1)[0];
        return (
          <ContextMenu key={path}>
            <ContextMenuTrigger asChild>
              <div
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                title={preview ? `${path}（预览，双击保持打开）` : path}
                onClick={() => onSelect(path)}
                onDoubleClick={() => onPin(path)}
                onKeyDown={(e) => e.key === "Enter" && onSelect(path)}
                onAuxClick={(e) => e.button === 1 && onClose(path)}
                className={cn(
                  // inactive: just text; active: lifts onto the island surface
                  "group relative flex h-7 max-w-72 min-w-0 cursor-default items-center gap-1.5 rounded-md pr-1 pl-2.5 text-[13px] text-muted-foreground transition-colors select-none hover:bg-foreground/[0.045] hover:text-foreground",
                  isActive &&
                    "bg-island text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.06)] hover:bg-island",
                )}
              >
                <span className={cn("truncate", preview && "italic")}>{name}</span>
                {dup(name) && parent && <span className="truncate text-[11.5px] text-muted-foreground">{parent}</span>}
                {kind && (
                  <span className={cn("font-mono text-[10.5px] font-bold", MARK[kind][1])} title="有改动">
                    {MARK[kind][0]}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`关闭 ${name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(path);
                  }}
                  className={cn(
                    "flex size-5 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-chrome-active hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100",
                    isActive && "opacity-100",
                  )}
                >
                  <X className="size-3" />
                </button>
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent>
              {preview && <ContextMenuItem onSelect={() => onPin(path)}>保持打开</ContextMenuItem>}
              <ContextMenuItem onSelect={() => onClose(path)}>关闭</ContextMenuItem>
              <ContextMenuItem onSelect={() => onCloseOthers(path)}>关闭其他</ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={onCloseAll}>全部关闭</ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </div>
  );
}
