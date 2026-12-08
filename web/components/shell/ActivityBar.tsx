"use client";

import { FolderTree, GitCompareArrows, GitGraph, Search } from "lucide-react";
import type { ComponentType } from "react";

import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { View } from "@/lib/selection";
import { cn } from "@/lib/utils";

const ITEMS: { view: View; label: string; icon: ComponentType<{ className?: string }>; keys?: string[] }[] = [
  { view: "files", label: "文件", icon: FolderTree, keys: ["⌘", "⇧", "E"] },
  { view: "changes", label: "改动", icon: GitCompareArrows, keys: ["⌃", "⇧", "G"] },
  { view: "search", label: "搜索内容", icon: Search, keys: ["⌘", "⇧", "F"] },
  { view: "git", label: "提交图与文件历史", icon: GitGraph },
];

export function ActivityBar({
  view,
  changeCount,
  onView,
}: {
  view: View;
  changeCount: number;
  onView: (v: View) => void;
}) {
  return (
    <nav aria-label="视图" className="flex w-12 shrink-0 flex-col items-center gap-1.5 pt-1">
      {ITEMS.map(({ view: v, label, icon: Icon, keys }) => (
        <Tooltip key={v}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={label}
              aria-current={view === v}
              onClick={() => onView(v)}
              className={cn(
                "relative flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.045] hover:text-foreground dark:hover:bg-white/[0.06]",
                view === v && "bg-island text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-border hover:bg-island dark:hover:bg-island",
              )}
            >
              <Icon className="size-[18px] stroke-[1.6]" />
              {v === "changes" && changeCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-git-mod px-1 text-center text-[10px] leading-4 font-medium text-white tabular-nums">
                  {changeCount > 99 ? "99+" : changeCount}
                </span>
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" className="flex items-center gap-2">
            {label}
            {keys && (
              <KbdGroup>
                {keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </KbdGroup>
            )}
          </TooltipContent>
        </Tooltip>
      ))}
    </nav>
  );
}
