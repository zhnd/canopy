"use client";

import { Check, ChevronRight, Copy, History, SquareArrowOutUpRight, UserRound, WrapText } from "lucide-react";

import { cn } from "@/lib/utils";

import { Crumb } from "../crumb";
import { IconAction } from "../icon-action";
import type { Props } from "./types";
import { useService } from "./use-service";

export function ViewerHeader(props: Props) {
  const { worktree, path, line, lines, hideBlame, hideWrap, wrapDisabledReason, leading, modeSwitch, children } = props;
  const {
    editor,
    reveal,
    openFile,
    showFileHistory,
    lineHistory,
    git,
    wrap,
    blame,
    toggleWrap,
    toggleBlame,
    parts,
    copied,
    copy,
  } = useService(props);
  return (
    <div className="flex h-10 shrink-0 items-center gap-1 border-b px-3">
      {leading && (
        <>
          {leading}
          <span className="mx-1 h-3.5 w-px shrink-0 bg-border" aria-hidden />
        </>
      )}
      <nav aria-label="文件路径" className="flex min-w-0 items-center text-[13px]">
        {parts.map((part, i) => {
          const last = i === parts.length - 1;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a path segment is its position
            <span key={i} className={cn("flex items-center", last ? "min-w-0" : "shrink truncate")}>
              <Crumb
                worktree={worktree}
                dir={parts.slice(0, i).join("/")}
                label={part}
                current={parts.slice(0, i + 1).join("/")}
                last={last}
                onReveal={reveal}
                onOpen={(p) => openFile(p)}
              />
              {!last && <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" />}
            </span>
          );
        })}
      </nav>
      <IconAction label="复制相对路径" onClick={copy}>
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </IconAction>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {children}
        {lines && git && (
          <button
            type="button"
            onClick={() => lineHistory(path, lines.start, lines.end)}
            className="flex h-6 items-center gap-1 rounded-md px-1.5 text-[12.5px] text-muted-foreground hover:bg-chrome-hover hover:text-foreground"
            title="哪些提交改过这几行（git log -L）"
          >
            <History className="size-3.5" />
            选中行的历史
          </button>
        )}
        {!hideBlame && git && (
          <IconAction label="逐行追溯" keys="⌥B" pressed={blame} onClick={toggleBlame}>
            <UserRound className="size-3.5" />
          </IconAction>
        )}
        {git && (
          <IconAction label="文件历史" onClick={() => showFileHistory(path)}>
            <History className="size-3.5" />
          </IconAction>
        )}
        {!hideWrap && (
          <IconAction
            label={wrapDisabledReason ?? "自动换行"}
            keys="⌥Z"
            pressed={wrap}
            disabled={!!wrapDisabledReason}
            onClick={toggleWrap}
          >
            <WrapText className="size-3.5" />
          </IconAction>
        )}
        {editor && (
          <IconAction label={editor.label} onClick={() => editor.open(`${worktree}/${path}`, line)}>
            <SquareArrowOutUpRight className="size-3.5" />
          </IconAction>
        )}
        {modeSwitch}
      </div>
    </div>
  );
}
