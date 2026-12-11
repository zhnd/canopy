"use client";

import { CodeView } from "@pierre/diffs/react";
import { GitCommitHorizontal, PanelLeft, Pilcrow, WrapText, X } from "lucide-react";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { codeOptions } from "@/lib/highlight";
import { cn } from "@/lib/utils";

import { ChangedFiles } from "../changed-files";
import { CommitHeader } from "../commit-header";
import { FileViewToggle } from "../file-view-toggle";
import type { Props } from "./types";
import { useService } from "./use-service";

/**
 * One commit in a two-pane dialog: a
 * collapsible file tree/list on the left, commit summary and every file's diff
 * on the right.
 */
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
    ignoreWhitespace,
    toggleIgnoreWhitespace,
    detail,
    patch,
    style,
    layouts,
    onStyleChange,
    items,
    loadDiffFiles,
    scrollToFile,
    activeFile,
    fileView,
    setFileView,
    layout,
    filesPanel,
    filesCollapsed,
    setFilesCollapsed,
    toggleFiles,
    add,
    del,
    lineHeight,
    themeType,
    inline,
    indicators,
  } = useService(props);

  return (
    <>
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-border/70 px-3 text-[13px]">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={filesCollapsed ? "显示文件列表" : "隐藏文件列表"}
              aria-pressed={!filesCollapsed}
              onClick={toggleFiles}
              className={cn("size-6 text-muted-foreground", !filesCollapsed && "bg-chrome-active text-foreground")}
            >
              <PanelLeft className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{filesCollapsed ? "显示文件列表" : "隐藏文件列表"}</TooltipContent>
        </Tooltip>
        <GitCommitHorizontal className="ml-0.5 size-3.5 shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-muted-foreground">提交</span>
        <span className="shrink-0 font-mono">{sha.slice(0, 7)}</span>
        {detail.data && <span className="min-w-0 truncate text-muted-foreground">{detail.data.subject}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="忽略空白"
                aria-pressed={ignoreWhitespace}
                onClick={toggleIgnoreWhitespace}
                className={cn("size-6 text-muted-foreground", ignoreWhitespace && "bg-chrome-active text-foreground")}
              >
                <Pilcrow className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>忽略空白（git diff -w）</TooltipContent>
          </Tooltip>
          <Segmented label="对比布局" iconOnly value={style} options={layouts} onChange={onStyleChange} />
          <Tooltip>
            <TooltipTrigger asChild>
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
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              自动换行
              <Kbd>⌥Z</Kbd>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="关闭"
                onClick={onClose}
                className="size-6 text-muted-foreground"
              >
                <X className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              关闭
              <Kbd>Esc</Kbd>
            </TooltipContent>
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
        <ResizablePanelGroup className="min-h-0 flex-1" {...layout}>
          <ResizablePanel
            id="commit-files"
            panelRef={filesPanel}
            collapsible
            collapsedSize="0px"
            defaultSize="280px"
            minSize="200px"
            maxSize="42%"
            groupResizeBehavior="preserve-pixel-size"
            onResize={(size) => setFilesCollapsed(size.inPixels === 0)}
          >
            <aside className="flex h-full flex-col bg-chrome" aria-label="改动的文件">
              <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/70 px-3 text-[12.5px] font-semibold text-muted-foreground">
                <span>{detail.data.files.length} 个文件</span>
                <span className="font-mono text-[11.5px] font-normal tabular-nums">
                  <span className="text-git-add">+{add}</span> <span className="text-git-del">−{del}</span>
                </span>
                <span className="ml-auto">
                  <FileViewToggle view={fileView} onChange={setFileView} />
                </span>
              </div>
              <ChangedFiles
                className="px-1.5 py-1.5"
                files={detail.data.files}
                view={fileView}
                selectedPath={activeFile}
                onOpen={(f) => scrollToFile(f.path)}
              />
            </aside>
          </ResizablePanel>
          <ResizableHandle className="bg-border" />
          <ResizablePanel id="commit-diffs" minSize="360px">
            <CodeView
              ref={handle}
              containerRef={setScroller}
              className="h-full overflow-auto outline-none"
              items={items}
              renderCodeViewHeader={() => (
                <CommitHeader
                  c={detail.data}
                  truncated={!!patch.data?.truncated}
                  loadingPatch={!patch.data}
                  showFiles={filesCollapsed}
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
                diffIndicators: indicators,
                hunkSeparators: "line-info",
                lineHoverHighlight: "both",
                loadDiffFiles,
              }}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
    </>
  );
}
