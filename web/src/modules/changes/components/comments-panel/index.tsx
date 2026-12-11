"use client";

import { ClipboardCopy, MessageSquare, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import type { CommentsPanelProps } from "./types";
import { useService } from "./use-service";

/**
 * Every review comment of the worktree, by file, and the one action that
 * matters: copy them all as a prompt to paste into the agent, which clears
 * them (the toast can bring them back).
 */
export function CommentsPanel({ variant = "header" }: CommentsPanelProps) {
  const { count, chosen, skipped, toggle, files, open, setOpen, copy, clear, showFile, showComment } = useService();
  if (count === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`${count} 条评论`}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg bg-signal-soft font-medium text-signal tabular-nums transition-colors hover:bg-signal/20",
                variant === "bar" ? "h-7 px-2.5 text-[12px]" : "h-6.5 px-2 text-[12.5px]",
              )}
            >
              <MessageSquare className="size-3.5" />
              <span>{count} 条评论</span>
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>查看并复制评论为提示词发给 agent</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-[26rem] p-0">
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-2">
          <span className="text-[13px] font-semibold">
            {count} 条评论 · {files.length} 个文件
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-[12.5px] text-muted-foreground"
            onClick={clear}
          >
            <Trash2 className="size-3.5" />
            全部删除
          </Button>
        </div>
        <div className="max-h-80 overflow-y-auto py-1">
          {files.map((f) => (
            <div key={f.path} className="px-1 py-1">
              <button
                type="button"
                onClick={() => showFile(f.path)}
                className="w-full truncate rounded px-2 py-0.5 text-left font-mono text-[12px] text-foreground/80 hover:bg-chrome-hover"
                title={`查看 ${f.path} 的改动`}
              >
                {f.path}
              </button>
              {f.comments.map((c) => {
                const snippet = c.code.trim().split("\n")[0] ?? "";
                return (
                  <div key={c.id} className="flex items-start gap-1 rounded pl-2 hover:bg-chrome-hover">
                    <Checkbox
                      checked={!skipped.has(c.id)}
                      onCheckedChange={() => toggle(c.id)}
                      aria-label="复制时包含这条评论"
                      className="mt-1.5"
                    />
                    <button
                      type="button"
                      onClick={() => showComment(c)}
                      className={cn(
                        "flex min-w-0 flex-1 flex-col gap-0.5 px-1 py-1 text-left",
                        skipped.has(c.id) && "opacity-55",
                      )}
                    >
                      <span className="flex items-baseline gap-2 text-[13px]">
                        <span className="w-12 shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
                          {c.side === "deletions" ? "旧 " : ""}
                          {c.start === c.end ? `L${c.start}` : `L${c.start}–${c.end}`}
                        </span>
                        <span className="line-clamp-2 min-w-0 flex-1 whitespace-pre-wrap text-foreground">
                          {c.text}
                        </span>
                      </span>
                      {snippet && (
                        <span className="ml-14 truncate font-mono text-[11px] text-muted-foreground/80">{snippet}</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="border-t border-border/70 p-2">
          <Button className="h-8 w-full gap-1.5 text-[13px]" onClick={copy} disabled={chosen === 0}>
            <ClipboardCopy className="size-3.5" />
            {chosen === count ? "复制为提示词，发给 agent" : `复制勾选的 ${chosen} 条为提示词`}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
