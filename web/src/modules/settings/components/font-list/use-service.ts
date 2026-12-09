import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";

import { isFontInstalled } from "@/lib/fonts";
import { usePreferences } from "@/lib/state/preferences";

import { slotConfig } from "../../constants";
import { useLocalFonts } from "../../local-fonts-store";
import { ROW_HEIGHT } from "./constants";
import { buildRows, isSelectable } from "./libs";
import type { FontListProps, FontRow } from "./types";

export function useService({ slot, onPicked }: FontListProps) {
  const { setting } = slotConfig(slot);
  const font = usePreferences((s) => s[setting]);
  const set = usePreferences((s) => s.set);
  const status = useLocalFonts((s) => s.status);
  const families = useLocalFonts((s) => s.families);
  const load = useLocalFonts((s) => s.load);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const build = (q: string) => buildRows({ slot, query: q, status, families, showAll, installed: isFontInstalled });
  const rows = useMemo(
    () => buildRows({ slot, query, status, families, showAll, installed: isFontInstalled }),
    [slot, query, status, families, showAll],
  );

  // the highlighted row: one moved to with ↑↓ or the pointer, else the current font (no query) or the first match
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const currentKey = rows.find((r) => r.kind === "font" && r.value === font)?.key ?? null;
  const fallbackKey = (list: FontRow[], q: string) =>
    (!q && list.find((r) => r.kind === "font" && r.value === font)?.key) || list.find(isSelectable)?.key || null;
  const active = activeKey && rows.some((r) => r.key === activeKey) ? activeKey : fallbackKey(rows, query);

  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => ROW_HEIGHT[rows[i].kind],
    getItemKey: (i) => rows[i].key,
    overscan: 10,
  });

  // show the current font: when the list opens, and again when the machine's fonts
  // arrive and move it to another row, until the user searches or moves
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the current font's row changes
  useEffect(() => {
    if (activeKey || query) return;
    const i = rows.findIndex((r) => r.key === currentKey);
    if (i >= 0) virtual.scrollToIndex(i, { align: "center" });
  }, [currentKey]);

  const pick = (row: FontRow | undefined) => {
    if (!row) return;
    if (row.kind === "font" && !row.disabled) {
      set(setting, row.value);
      onPicked();
    } else if (row.kind === "action") {
      if (row.action === "load") load();
      else if (row.action === "toggle-mono") setShowAll((v) => !v);
      else if (row.value) {
        set(setting, row.value);
        onPicked();
      }
    }
  };

  /** ↑ ↓ Enter from the search box; `text` is what it shows, which may be ahead of the committed query. */
  const onKey = (key: "ArrowDown" | "ArrowUp" | "Enter", text: string) => {
    const list = text === query ? rows : build(text);
    const at = text === query ? active : fallbackKey(list, text);
    const selectable = list.filter(isSelectable);
    const i = selectable.findIndex((r) => r.key === at);
    if (key === "Enter") return pick(selectable[i] ?? selectable[0]);
    const next = selectable[Math.min(selectable.length - 1, Math.max(0, i + (key === "ArrowDown" ? 1 : -1)))];
    if (!next) return;
    setActiveKey(next.key);
    virtual.scrollToIndex(list.indexOf(next), { align: "auto" });
  };

  return {
    rows,
    query,
    setQuery,
    active,
    current: currentKey,
    setActiveKey,
    onKey,
    pick,
    scroller,
    virtual,
    total: virtual.getTotalSize(),
    visible: virtual.getVirtualItems(),
  };
}
