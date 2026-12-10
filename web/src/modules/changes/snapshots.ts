import { createStore, del, delMany, get, keys, set } from "idb-keyval";

/**
 * What a file read when it was marked reviewed, so that once the agent
 * changes it again the review can show only what changed since (GitHub's
 * "changed since last view", Graphite's "hide reviewed changes"). Kept in the
 * browser like everything else (IndexedDB database `canopy-snapshots`, apart
 * from the small `state` records because file contents can be large); the
 * repository is never written to.
 */
export type Snapshot = {
  /** The file's text when reviewed; null when it did not exist (a deleted file). */
  content: string | null;
  at: number;
};

/** Larger files are not kept: their review falls back to the diff against HEAD. */
const MAX_CHARS = 2_000_000;

// opened on first use: importing this module (as the build does) must not touch IndexedDB
let opened: ReturnType<typeof createStore> | null = null;
const table = () => (opened ??= createStore("canopy-snapshots", "files"));
const key = (worktree: string, path: string) => `${worktree}\n${path}`;

export async function saveSnapshot(worktree: string, path: string, content: string | null) {
  if (content !== null && content.length > MAX_CHARS) return dropSnapshot(worktree, path);
  await set(key(worktree, path), { content, at: Date.now() } satisfies Snapshot, table());
}

export function loadSnapshot(worktree: string, path: string) {
  return get<Snapshot>(key(worktree, path), table());
}

export function dropSnapshot(worktree: string, path: string) {
  return del(key(worktree, path), table());
}

/** Forget every snapshot of a worktree. */
export async function dropSnapshots(worktree: string) {
  const prefix = `${worktree}\n`;
  const all = await keys<string>(table());
  await delMany(
    all.filter((k) => k.startsWith(prefix)),
    table(),
  );
}
