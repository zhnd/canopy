import type { FileDiffMetadata } from "@pierre/diffs";

import type { ChangeStop } from "./types";

export function changeStops(diff: FileDiffMetadata | undefined): ChangeStop[] {
  const out: ChangeStop[] = [];
  for (const h of diff?.hunks ?? []) {
    for (const c of h.hunkContent) {
      if (c.type !== "change") continue;
      out.push(
        c.additions > 0
          ? { line: c.additionLineIndex + 1, side: "additions" }
          : { line: c.deletionLineIndex + 1, side: "deletions" },
      );
    }
  }
  return out;
}
