"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/**
 * A scrolling list that renders only the visible items, for rows whose
 * height varies (each is measured once shown). `onEndReached` fires near the
 * bottom, for lists loaded page by page.
 */
export function VirtualList<T>({
  items,
  getKey,
  estimateSize,
  renderItem,
  onEndReached,
  footer,
  className,
}: {
  items: T[];
  getKey: (item: T) => string;
  /** Typical row height in px (before it is measured). */
  estimateSize: number;
  renderItem: (item: T) => ReactNode;
  onEndReached?: () => void;
  footer?: ReactNode;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => estimateSize,
    getItemKey: (i) => getKey(items[i]),
    overscan: 8,
  });
  const visible = virtual.getVirtualItems();
  const last = visible.at(-1)?.index ?? 0;
  useEffect(() => {
    if (onEndReached && items.length > 0 && last >= items.length - 8) onEndReached();
  }, [last, items.length, onEndReached]);

  return (
    <div ref={scroller} className={cn("min-h-0 flex-1 overflow-y-auto", className)}>
      <ul className="relative" style={{ height: virtual.getTotalSize() }}>
        {visible.map((v) => (
          <li
            key={v.key}
            data-index={v.index}
            ref={virtual.measureElement}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${v.start}px)` }}
          >
            {renderItem(items[v.index])}
          </li>
        ))}
      </ul>
      {footer}
    </div>
  );
}
