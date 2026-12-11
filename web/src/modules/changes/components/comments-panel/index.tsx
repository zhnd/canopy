"use client";

import { ClipboardCopy, MessageSquare, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { useService } from "./use-service";

/**
 * Every review comment of the worktree, by file, and the one action that
 * matters: copy them all as a prompt to paste into the agent, which clears
 * them (the toast can bring them back).
 */
export function CommentsPanel() {
  const { count, chosen, skipped, toggle, files, open, setOpen, copy, clear, show } = useService();
  if (count === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${count} 条评论`}
          title="评论：复制给 agent"
          className="flex h-5 items-center gap-1 rounded px-1 text-[11.5px] text-signal tabular-nums hover:bg-chrome-active"
        >
          <MessageSquare className="size-3" />
          {count}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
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
                onClick={() => show(f.path)}
                className="w-full truncate rounded px-2 py-0.5 text-left font-mono text-[12.5px] text-foreground/85 hover:bg-chrome-hover"
                title={`查看 ${f.path} 的改动`}
              >
                {f.path}
              </button>
              {f.comments.map((c) => (
                <div key={c.id} className="flex items-start gap-1 rounded pl-2 hover:bg-chrome-hover">
                  <Checkbox
                    checked={!skipped.has(c.id)}
                    onCheckedChange={() => toggle(c.id)}
                    aria-label="复制时包含这条评论"
                    className="mt-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => show(f.path)}
                    className={cn(
                      "flex min-w-0 flex-1 gap-2 px-1 py-1 text-left text-[13px]",
                      skipped.has(c.id) && "text-muted-foreground",
                    )}
                  >
                    <span className="w-14 shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
                      {c.side === "deletions" ? "旧 " : ""}
                      {c.start === c.end ? c.start : `${c.start}–${c.end}`}
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 whitespace-pre-wrap">{c.text}</span>
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="border-t p-2">
          <Button className="h-8 w-full gap-1.5 text-[13px]" onClick={copy} disabled={chosen === 0}>
            <ClipboardCopy className="size-3.5" />
            {chosen === count ? "复制为提示词，发给 agent" : `复制勾选的 ${chosen} 条为提示词`}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
