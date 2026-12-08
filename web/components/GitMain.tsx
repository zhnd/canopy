"use client";

import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type GitMain, updateGitView, useGitView } from "@/lib/state/git-view";

/** The Git view's main area: whichever of graph / compare the switch picked. */
export function GitMainArea({ wt, graph, compare }: { wt: string; graph: ReactNode; compare: ReactNode }) {
  return useGitView(wt, (s) => s.main) === "compare" ? compare : graph;
}

/** What fills the Git view's main area: the commit graph or a branch compare. */
export function GitMainSwitch({ wt }: { wt: string }) {
  const value = useGitView(wt, (s) => s.main);
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value}
      onValueChange={(v) => v && updateGitView(wt, { main: v as GitMain })}
      className="h-7 shrink-0 gap-0 rounded-lg bg-chrome-active p-0.5"
      aria-label="主区域"
    >
      <ToggleGroupItem value="graph" className={SEGMENT}>
        提交图
      </ToggleGroupItem>
      <ToggleGroupItem value="compare" className={SEGMENT}>
        对比
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

const SEGMENT =
  "h-6 rounded-md px-2.5 text-[12.5px] text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-island data-[state=on]:font-bold data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.12)]";
