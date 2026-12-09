"use client";

import { CodeView } from "@pierre/diffs/react";
import { Columns2, GitCommitHorizontal, Rows2, WrapText, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { codeOptions } from "@/lib/highlight";
import { cn } from "@/lib/utils";

import { CommitHeader } from "../commit-header";
import type { Props } from "./types";
import { useService } from "./use-service";

/** One commit: message and metadata on top, then every changed file's diff. */
export function CommitView(props: Props) {
  const { sha } = props;
  const {
    handle,
    setScroller,
    onOpenCommit,
    onOpenFile,
    onClose,
    wrap,
    toggleWrap,
    detail,
    patch,
    style,
    onStyleChange,
    items,
    loadDiffFiles,
    scrollToFile,
    lineHeight,
    themeType,
    inline,
  } = useService(props);

  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-3 text-[12.5px]">
        <GitCommitHorizontal className="size-3.5 text-muted-foreground" />
        <span className="text-muted-foreground">提交</span>
        <span className="font-mono">{sha.slice(0, 7)}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <ToggleGroup
            type="single"
            size="sm"
            value={style}
            onValueChange={onStyleChange}
            aria-label="diff 布局"
            className="h-6"
          >
            <ToggleGroupItem value="split" aria-label="左右对比" className="h-6 px-1.5">
              <Columns2 className="size-3.5" />
            </ToggleGroupItem>
            <ToggleGroupItem value="unified" aria-label="上下合并" className="h-6 px-1.5">
              <Rows2 className="size-3.5" />
            </ToggleGroupItem>
          </ToggleGroup>
          <Button
            variant="ghost"
            size="icon"
            aria-label="自动换行"
            aria-pressed={wrap}
            onClick={toggleWrap}
            className={cn("size-6 text-muted-foreground", wrap && "bg-chrome-active text-foreground")}
          >
            <WrapText className="size-3.5" />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="关闭提交"
                onClick={onClose}
                className="size-6 text-muted-foreground"
              >
                <X className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>关闭提交，回到文件</TooltipContent>
          </Tooltip>
        </div>
      </div>
      {detail.error ? (
        <p className="p-6 text-sm text-destructive">读取提交失败：{detail.error.message}</p>
      ) : !detail.data ? (
        <div className="space-y-3 p-8">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : (
        <CodeView
          ref={handle}
          containerRef={setScroller}
          className="min-h-0 flex-1 overflow-auto outline-none"
          items={items}
          renderCodeViewHeader={() => (
            <CommitHeader
              c={detail.data}
              truncated={!!patch.data?.truncated}
              loadingPatch={!patch.data}
              onOpenCommit={onOpenCommit}
              onFile={scrollToFile}
              onOpenFile={onOpenFile}
            />
          )}
          options={{
            ...codeOptions,
            themeType,
            itemMetrics: { lineHeight },
            diffStyle: style,
            overflow: wrap ? "wrap" : "scroll",
            stickyHeaders: true,
            lineDiffType: inline,
            diffIndicators: "bars",
            hunkSeparators: "line-info",
            lineHoverHighlight: "both",
            loadDiffFiles,
          }}
        />
      )}
    </>
  );
}
