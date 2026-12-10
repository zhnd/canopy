"use client";

import type { DiffLineAnnotation, FileDiffMetadata } from "@pierre/diffs";
import { CodeView, type CodeViewAnnotationArgs } from "@pierre/diffs/react";
import { ArrowDown, ArrowUp, Columns2, Pilcrow, Rows2 } from "lucide-react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { codeOptions } from "@/lib/highlight";
import type { Preferences } from "@/lib/state/preferences";

import { tokenClickOption } from "../../libs";
import { IconAction } from "../icon-action";
import { ImageDiff } from "../image-diff";
import { ViewerHeader } from "../viewer-header";
import { Loading, Unviewable } from "../viewer-states";
import type { Props } from "./types";
import { useService } from "./use-service";

export type { DiffComments, DiffSource } from "./types";
export { useDiffStyle } from "./use-service";

const DIFF_SEGMENT =
  "h-5.5 rounded px-1.5 text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-surface-raised data-[state=on]:text-foreground data-[state=on]:shadow-[0_0_0_1px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.08)]";

export function DiffViewer(props: Props) {
  const { path, worktree, banner, leading, actions, inlineNav, modeSwitch, comments, placeholder } = props;
  const {
    handle,
    setScroller,
    goToDefinition,
    style,
    setStyle,
    wrap,
    ignoreWhitespace,
    toggleIgnoreWhitespace,
    lineHeight,
    themeType,
    inline,
    indicators,
    q,
    items,
    onGutterUtilityClick,
    reason,
    image,
    stops,
    stats,
    at,
    go,
  } = useService(props);

  return (
    <>
      {banner}
      <ViewerHeader worktree={worktree} path={path} hideBlame leading={leading} modeSwitch={modeSwitch}>
        {stats && (
          <span className="flex items-center gap-2 font-mono text-[11.5px] tabular-nums">
            {stats.created && <span className="font-sans text-muted-foreground">新文件</span>}
            {stats.removed && <span className="font-sans text-muted-foreground">已删除</span>}
            <span className="text-git-add">+{stats.add}</span>
            <span className="text-git-del">−{stats.del}</span>
          </span>
        )}
        {inlineNav && (
          <>
            {stops.length > 0 && (
              <span className="ml-1 flex items-center">
                <IconAction label="上一处改动" keys="⇧F7" onClick={() => go(-1)}>
                  <ArrowUp className="size-3.5" />
                </IconAction>
                <span className="min-w-10 text-center text-[11.5px] text-muted-foreground tabular-nums">
                  {at < 0 ? stops.length : `${at + 1}/${stops.length}`}
                </span>
                <IconAction label="下一处改动" keys="F7" onClick={() => go(1)}>
                  <ArrowDown className="size-3.5" />
                </IconAction>
              </span>
            )}
            <IconAction label="忽略空白（git diff -w）" pressed={ignoreWhitespace} onClick={toggleIgnoreWhitespace}>
              <Pilcrow className="size-3.5" />
            </IconAction>
          </>
        )}
        {!image && (
          <ToggleGroup
            type="single"
            size="sm"
            value={style}
            onValueChange={(v) => v && setStyle(v as Preferences["diffStyle"])}
            aria-label="对比布局"
            className="h-6.5 gap-0 rounded-md bg-chrome-active p-0.5"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <ToggleGroupItem value="split" aria-label="左右对比" className={DIFF_SEGMENT}>
                  <Columns2 className="size-3.5" />
                </ToggleGroupItem>
              </TooltipTrigger>
              <TooltipContent>左右对比</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <ToggleGroupItem value="unified" aria-label="上下合并" className={DIFF_SEGMENT}>
                  <Rows2 className="size-3.5" />
                </ToggleGroupItem>
              </TooltipTrigger>
              <TooltipContent>上下合并</TooltipContent>
            </Tooltip>
          </ToggleGroup>
        )}
        {actions}
      </ViewerHeader>
      {q.error ? (
        <Unviewable title="读取 diff 失败" detail={q.error.message} />
      ) : !q.data ? (
        <Loading />
      ) : image && !placeholder ? (
        <ImageDiff worktree={worktree} path={path} oldPath={props.oldPath ?? null} {...image} />
      ) : reason ? (
        <Unviewable title={`${reason}，无法显示 diff`} />
      ) : placeholder ? (
        placeholder
      ) : (
        <CodeView
          ref={handle}
          containerRef={setScroller}
          // CodeView's root is its own (virtualized) scroll container
          className="min-h-0 flex-1 overflow-auto outline-none focus-visible:outline-none"
          items={items}
          // every item of this view is a diff, so each annotation comes with its file diff
          renderAnnotation={
            comments
              ? (...[annotation, data]: CodeViewAnnotationArgs<undefined>) =>
                  comments.render(annotation as DiffLineAnnotation, data as FileDiffMetadata)
              : undefined
          }
          options={{
            ...codeOptions,
            themeType,
            // keep the virtualizer's row height in sync with the CSS line height
            itemMetrics: { lineHeight },
            diffStyle: style,
            // comments: a "+" beside the hovered line's number; drag it over lines to comment on several
            enableGutterUtility: !!comments,
            onGutterUtilityClick,
            overflow: wrap ? "wrap" : "scroll",
            disableFileHeader: true,
            lineHoverHighlight: "both",
            // VS Code diff editor: word-level highlights, gutter bars, unchanged
            // regions collapsed behind "N 行未修改" separators that expand
            lineDiffType: inline,
            diffIndicators: indicators,
            hunkSeparators: "line-info",
            expansionLineCount: 20,
            enableLineSelection: true,
            onTokenClick: tokenClickOption(path, goToDefinition),
          }}
        />
      )}
    </>
  );
}
