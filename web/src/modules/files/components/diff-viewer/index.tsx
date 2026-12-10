"use client";

import type { DiffLineAnnotation, FileDiffMetadata } from "@pierre/diffs";
import { CodeView, type CodeViewAnnotationArgs } from "@pierre/diffs/react";
import { ArrowDown, ArrowUp, Pilcrow } from "lucide-react";

import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { codeOptions } from "@/lib/highlight";
import type { Preferences } from "@/lib/state/preferences";

import { tokenClickOption } from "../../libs";
import { FluidDiff } from "../fluid-diff";
import { IconAction } from "../icon-action";
import { ImageDiff } from "../image-diff";
import { ViewerHeader } from "../viewer-header";
import { Loading, NoLineChanges, Unviewable } from "../viewer-states";
import { DIFF_LAYOUTS } from "./constants";
import type { Props } from "./types";
import { useService } from "./use-service";

export { COMMIT_DIFF_LAYOUTS } from "./constants";
export type { DiffComments, DiffSource } from "./types";
export { useDiffStyle } from "./use-service";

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
    unchanged,
    lineHeight,
    themeType,
    inline,
    indicators,
    q,
    items,
    onGutterUtilityClick,
    reason,
    image,
    fluid,
    fluidTarget,
    fileDiff,
    version,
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
        {fluid && comments?.annotations.some((a) => a.side === "deletions") && (
          <span className="text-[11.5px] text-muted-foreground">旧代码上的评论在左右对比里显示</span>
        )}
        {!image && (
          <Segmented
            label="对比布局"
            iconOnly
            value={style}
            options={DIFF_LAYOUTS}
            onChange={(v) => setStyle(v as Preferences["diffStyle"])}
          />
        )}
        {actions}
      </ViewerHeader>
      {q.error ? (
        <Unviewable title="读取 diff 失败" detail={q.error.message} />
      ) : !q.data ? (
        <Loading />
      ) : image && !placeholder ? (
        <ImageDiff {...image} />
      ) : reason ? (
        <Unviewable title={`${reason}，无法显示 diff`} />
      ) : placeholder ? (
        placeholder
      ) : unchanged === "whitespace" ? (
        <NoLineChanges
          title="只有空白变动"
          detail="已忽略空白（git diff -w）：去掉空白后，两边一样。"
          action={
            <Button variant="outline" size="sm" onClick={toggleIgnoreWhitespace}>
              显示空白变动
            </Button>
          }
        />
      ) : unchanged === "renamed" ? (
        <NoLineChanges title="只改了文件名" detail={`内容没变：${props.oldPath} → ${path}`} />
      ) : unchanged ? (
        <NoLineChanges
          title={{ created: "新建了一个空文件", removed: "删除了一个空文件", same: "内容没有变化" }[unchanged]}
        />
      ) : fluid && fileDiff ? (
        <FluidDiff
          worktree={worktree}
          path={path}
          oldName={props.oldPath ?? path}
          diff={fileDiff}
          version={version}
          only={stats?.created ? "new" : stats?.removed ? "old" : undefined}
          at={at}
          target={fluidTarget}
          comments={comments}
        />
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
            diffStyle: style === "unified" ? "unified" : "split",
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
