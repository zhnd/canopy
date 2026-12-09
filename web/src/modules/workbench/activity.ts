"use client";

import { useSyncExternalStore } from "react";

/**
 * Live activity: which files the agent just touched, and when. Fed by the
 * SSE stream (lib/events.ts); read by the changes list (fading dot) and the
 * status bar ("刚刚修改 main.rs"). Per worktree, newest first, capped.
 */
export type Touch = { path: string; at: number };

const MAX = 200;
const byWorktree = new Map<string, Touch[]>();
const listeners = new Set<() => void>();

export function recordTouches(worktree: string, paths: string[]) {
  const now = Date.now();
  const prev = byWorktree.get(worktree) ?? [];
  const fresh = new Set(paths);
  byWorktree.set(
    worktree,
    [...paths.map((path) => ({ path, at: now })), ...prev.filter((t) => !fresh.has(t.path))].slice(0, MAX),
  );
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const EMPTY: Touch[] = [];

/**
 * Touches for a worktree; re-renders when they change. The snapshot itself
 * returns the list (a new array per event): reading the module-level map
 * outside it would be memoized by the React Compiler and never update.
 */
export function useTouches(worktree: string | null): Touch[] {
  return useSyncExternalStore(
    subscribe,
    () => (worktree && byWorktree.get(worktree)) || EMPTY,
    () => EMPTY,
  );
}

/** Re-render on an interval so relative times ("3 秒前") stay current. */
export function useNow(intervalMs: number) {
  return useSyncExternalStore(
    (cb) => {
      const t = setInterval(cb, intervalMs);
      return () => clearInterval(t);
    },
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => 0,
  );
}

export function ago(at: number, now: number) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 5) return "刚刚";
  if (s < 60) return `${s} 秒前`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} 分钟前`;
  return `${Math.round(m / 60)} 小时前`;
}
