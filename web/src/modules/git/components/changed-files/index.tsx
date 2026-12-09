"use client";

import { cn } from "@/lib/utils";

import { DirLine } from "../dir-line";
import { FileLine } from "../file-line";
import { ROW } from "./constants";
import type { Props } from "./types";
import { useService } from "./use-service";

/**
 * Changed files of a commit / compare, as a flat list or a folder tree. A
 * virtual list with its own scroller: a compare can hold thousands of files,
 * and only the visible rows are rendered.
 */
export function ChangedFiles(props: Props) {
  const { className, selectedPath, onOpen, mark } = props;
  const { rows, toggle, scroller, totalSize, items } = useService(props);

  return (
    <div ref={scroller} className={cn("min-h-0 flex-1 overflow-y-auto", className)}>
      <ul className="relative" style={{ height: totalSize }}>
        {items.map((v) => {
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
