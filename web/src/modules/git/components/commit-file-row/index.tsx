"use client";

import type { CommitFile } from "@/api";
import { cn } from "@/lib/utils";

import { FILE_STATUS } from "../../constants";

export function CommitFileRow({ f, onClick, onOpen }: { f: CommitFile; onClick: () => void; onOpen: () => void }) {
  const [letter, tone] = FILE_STATUS[f.status] ?? ["M", "text-git-mod"];
  const slash = f.path.lastIndexOf("/");
  return (
    <li className="group flex items-center border-b last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-1.5 text-left text-[13px] hover:bg-chrome-hover"
      >
        <span className={cn("w-3 shrink-0 font-mono text-[11.5px] font-semibold", tone)}>{letter}</span>
        <span className="shrink-0">{f.path.slice(slash + 1)}</span>
        <span className="min-w-0 truncate font-mono text-[11.5px] text-muted-foreground">
          {f.old_path ? `${f.old_path} →` : slash > 0 ? f.path.slice(0, slash) : ""}
        </span>
        <span className="ml-auto shrink-0 font-mono text-[11.5px] tabular-nums">
          {f.binary ? (
            <span className="text-muted-foreground">二进制</span>
          ) : (
            <>
              <span className="text-git-add">+{f.additions ?? 0}</span>{" "}
              <span className="text-git-del">−{f.deletions ?? 0}</span>
            </>
          )}
        </span>
      </button>
      {f.status !== "D" && (
        <button
          type="button"
          onClick={onOpen}
          className="invisible shrink-0 px-2 text-[12.5px] text-muted-foreground group-hover:visible hover:text-foreground"
          title="打开这个文件的当前版本"
        >
          打开
        </button>
      )}
    </li>
  );
}
