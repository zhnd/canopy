import type { CommitFile } from "@/api";

import type { Dir, Row } from "./types";

/** Nested folders with single-child chains compacted ("src/main/java"), like the explorer. */
export function buildTree(files: CommitFile[]): Dir {
  const root: Dir = { name: "", path: "", dirs: new Map(), files: [] };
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
  const compact = (d: Dir): Dir => {
    for (const [k, c] of d.dirs) d.dirs.set(k, compact(c));
    if (d.path && d.files.length === 0 && d.dirs.size === 1) {
      const only = [...d.dirs.values()][0];
      return { ...only, name: `${d.name}/${only.name}` };
    }
    return d;
  };
  return compact(root);
}

/** The tree's visible rows, depth first, folders before files. */
export function flatten(d: Dir, depth: number, closed: Set<string>, out: Row[]) {
  for (const c of d.dirs.values()) {
    const open = !closed.has(c.path);
    out.push({ kind: "dir", key: `d:${c.path}`, dir: c, depth, open });
    if (open) flatten(c, depth + 1, closed, out);
  }
  for (const f of d.files) out.push({ kind: "file", key: f.path, f, depth, showDir: false });
  return out;
}
