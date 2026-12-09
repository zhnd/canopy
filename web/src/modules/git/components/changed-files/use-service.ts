import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef, useState } from "react";

import { ROW } from "./constants";
import { buildTree, flatten } from "./libs";
import type { Props, Row } from "./types";

export function useService({ files, view }: Props) {
  const tree = useMemo(() => (view === "tree" ? buildTree(files) : null), [files, view]);
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const rows = useMemo(
    (): Row[] =>
      tree
        ? flatten(tree, 0, closed, [])
        : files.map((f) => ({ kind: "file", key: f.path, f, depth: 0, showDir: true })),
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

  return { rows, toggle, scroller, totalSize: virtual.getTotalSize(), items: virtual.getVirtualItems() };
}
