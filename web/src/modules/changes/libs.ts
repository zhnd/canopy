import type { FileDiffMetadata } from "@pierre/diffs";

import type { Change } from "@/api";

import type { ChangeDir, ChangeRowItem } from "./types";

/** Changes whose path holds the filter text (any case); all of them without one. */
export function filterChanges(list: Change[], filter: string) {
  const q = filter.trim().toLowerCase();
  return q ? list.filter((c) => c.path.toLowerCase().includes(q)) : list;
}

/** Nested folders with single-child chains compacted ("web/src/modules"). */
export function buildChangeTree(files: Change[]): ChangeDir {
  const root: ChangeDir = { name: "", path: "", dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let d = root;
    for (const seg of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${seg}` : seg;
      let next = d.dirs.get(seg);
      if (!next) {
        next = { name: seg, path, dirs: new Map(), files: [] };
        d.dirs.set(seg, next);
      }
      d = next;
    }
    d.files.push(f);
  }
  const compact = (d: ChangeDir): ChangeDir => {
    for (const [k, c] of d.dirs) d.dirs.set(k, compact(c));
    if (d.path && d.files.length === 0 && d.dirs.size === 1) {
      const only = [...d.dirs.values()][0];
      return { ...only, name: `${d.name}/${only.name}` };
    }
    return d;
  };
  return compact(root);
}

/** Visible rows in depth-first order, folders before files. */
export function flattenChangeTree(d: ChangeDir, depth: number, closed: Set<string>, out: ChangeRowItem[]) {
  for (const c of d.dirs.values()) {
    const open = !closed.has(c.path);
    out.push({ kind: "dir", key: `d:${c.path}`, dir: c, depth, open });
    if (open) flattenChangeTree(c, depth + 1, closed, out);
  }
  for (const change of d.files) out.push({ kind: "file", key: change.path, change, depth, showDir: false });
  return out;
}

/** Every file of the tree in the order the side bar shows it, folders open or not. */
export function treeOrder(d: ChangeDir, out: Change[] = []) {
  for (const c of d.dirs.values()) treeOrder(c, out);
  out.push(...d.files);
  return out;
}

/** Whether a folder row holds the file at `path` (a compacted folder is keyed by its deepest path). */
export function holds(dirPath: string, path: string) {
  return path.startsWith(`${dirPath}/`);
}

/** Lines `start`..`end` (1-based, inclusive) of one side of a diff, with their newlines. */
export function linesOf(fileDiff: FileDiffMetadata, side: "additions" | "deletions", start: number, end: number) {
  const lines = side === "additions" ? fileDiff.additionLines : fileDiff.deletionLines;
  return lines.slice(start - 1, end).join("");
}
