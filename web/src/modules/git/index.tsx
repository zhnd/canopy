"use client";

import { Panels } from "@/modules/workbench/components/panels";

import { CompareView, GitPane, GraphView } from "./components";
import { useService } from "./use-service";

/** Route `/git`: repository and file history beside the commit graph or a branch compare. */
export function Git() {
  const { worktree, main } = useService();
  return (
    <Panels
      side={<GitPane />}
      main={main === "compare" ? <CompareView /> : <GraphView key={worktree} />}
      mainLabel="Git"
    />
  );
}
