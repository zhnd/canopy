import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef, useState } from "react";

import type { SearchResult } from "@/api";

import { FILE_ROW, MATCH_ROW } from "./constants";
import type { ResultRow } from "./types";

export function useService(data: SearchResult) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const rows = useMemo(() => {
    const out: ResultRow[] = [];
    for (const file of data.files) {
      const open = !collapsed.has(file.path);
      out.push({ kind: "file", key: file.path, file, open });
      if (open)
        for (const match of file.matches)
          out.push({ kind: "match", key: `${file.path}:${match.line}`, path: file.path, match });
    }
    return out;
  }, [data, collapsed]);
  const toggle = (path: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });

  const allCollapsed = data.files.length > 0 && collapsed.size >= data.files.length;
  const toggleAll = () => setCollapsed(allCollapsed ? new Set() : new Set(data.files.map((f) => f.path)));

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (rows[i].kind === "file" ? FILE_ROW : MATCH_ROW),
    getItemKey: (i) => rows[i].key,
    overscan: 16,
  });

  return { rows, toggle, allCollapsed, toggleAll, scroller, virtual };
}
