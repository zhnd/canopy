"use client";

import { FontRowItem } from "../font-row";
import { FontSearchInput } from "../font-search-input";
import type { FontListProps } from "./types";
import { useService } from "./use-service";

/**
 * A searchable font list, each name drawn in its own font. Virtual: a machine
 * can have hundreds of families, and drawing a name loads its font.
 */
export function FontList(props: FontListProps) {
  const { rows, query, setQuery, active, current, setActiveKey, onKey, pick, scroller, virtual, total, visible } =
    useService(props);
  return (
    <div className="flex flex-col">
      <FontSearchInput value={query} onQuery={setQuery} onKey={onKey} />
      <div ref={scroller} className="max-h-80 min-h-0 overflow-y-auto p-1" role="listbox" aria-label="字体">
        <div className="relative" style={{ height: total }}>
          {visible.map((v) => {
            const row = rows[v.index];
            return (
              <div
                key={v.key}
                data-index={v.index}
                ref={virtual.measureElement}
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${v.start}px)` }}
              >
                {row.kind === "heading" ? (
                  <div className="px-2 pt-2.5 pb-1 text-[11.5px] text-muted-foreground">{row.label}</div>
                ) : row.kind === "note" ? (
                  <p className="px-2 py-2 text-[11.5px] leading-[1.5] text-muted-foreground">{row.label}</p>
                ) : (
                  <FontRowItem
                    row={row}
                    active={row.key === active}
                    current={row.key === current}
                    onHover={setActiveKey}
                    onPick={pick}
                  />
                )}
              </div>
            );
          })}
        </div>
        {rows.length === 0 && <p className="px-2 py-3 text-[12.5px] text-muted-foreground">没有匹配的字体</p>}
      </div>
    </div>
  );
}
