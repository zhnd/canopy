"use client";

import { create } from "zustand";

const MAX_HISTORY = 100;

type NavHistoryStore = {
  /** Stack of visited locations (`locationString`) in this window. */
  entries: string[];
  /** Current position in `entries` (`-1` before first jump). */
  index: number;
  /** Record a departure/arrival pair; ignores consecutive duplicates. */
  record: (from: string, to: string) => void;
  /** Step backward or forward, returning the location string to open, or null at the boundary. */
  step: (dir: -1 | 1) => string | null;
};

/**
 * Per-window jump history (⌃- / ⌃⇧- and mouse Back / Forward buttons),
 * keeping track of files, lines and views visited via navigation or Cmd+click.
 */
export const useNavHistory = create<NavHistoryStore>()((set, get) => ({
  entries: [],
  index: -1,
  record: (from, to) => {
    if (from === to) return;
    const { entries, index } = get();
    const head = index >= 0 ? entries.slice(0, index + 1) : [];
    if (head.length === 0 || head[head.length - 1] !== from) head.push(from);
    if (head[head.length - 1] !== to) head.push(to);
    const trimmed = head.length > MAX_HISTORY ? head.slice(head.length - MAX_HISTORY) : head;
    set({ entries: trimmed, index: trimmed.length - 1 });
  },
  step: (dir) => {
    const { entries, index } = get();
    const next = index + dir;
    if (next < 0 || next >= entries.length) return null;
    set({ index: next });
    return entries[next];
  },
}));
