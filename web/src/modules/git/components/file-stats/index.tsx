"use client";

import type { CommitFile } from "@/api";

export function FileStats({ f }: { f: CommitFile }) {
  if (f.additions === null && f.deletions === null) {
    return <span className="text-muted-foreground">{f.binary ? "bin" : ""}</span>;
  }
  return (
    <>
      <span className="text-git-add">+{f.additions ?? 0}</span>{" "}
      <span className="text-git-del">−{f.deletions ?? 0}</span>
    </>
  );
}
