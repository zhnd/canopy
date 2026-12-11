"use client";

import { CodeView } from "@pierre/diffs/react";

import { codeOptions } from "@/lib/highlight";

import { formatSize, tokenClickOption } from "../../libs";
import { BlameGutter } from "../blame-gutter";
import { ViewerHeader } from "../viewer-header";
import { Loading, Unviewable } from "../viewer-states";
import { CODE_CSS } from "./constants";
import type { Props } from "./types";
import { useService } from "./use-service";

export type { FileSource } from "./types";

export function CodeViewer(props: Props) {
  const { worktree, path, source, banner, modeSwitch } = props;
  const {
    handle,
    goToDefinition,
    onLineEnter,
    onLineLeave,
    wrap,
    blameOn,
    setScroller,
    scroller,
    q,
    items,
    onLineSelected,
    reason,
    lineCount,
    lines,
    lineHeight,
    themeType,
  } = useService(props);

  return (
    <>
      {banner}
      <ViewerHeader
        worktree={worktree}
        path={path}
        line={lines?.start}
        lines={source ? null : lines}
        hideBlame={!!source}
        wrapDisabledReason={blameOn ? "开启逐行追溯时暂不支持自动换行" : undefined}
        modeSwitch={modeSwitch}
      >
        {q.data && (
          <span className="mr-1 text-[11.5px] text-muted-foreground tabular-nums">
            {lines
              ? lines.end > lines.start
                ? `第 ${lines.start}–${lines.end} 行（${lines.end - lines.start + 1} 行）`
                : `第 ${lines.start} 行`
              : lineCount !== null
                ? `${lineCount.toLocaleString()} 行　${formatSize(q.data.size)}`
                : formatSize(q.data.size)}
          </span>
        )}
      </ViewerHeader>
      {q.error ? (
        <Unviewable title="读取失败" detail={q.error.message} />
      ) : q.data === undefined ? (
        <Loading />
      ) : q.data === null ? (
        <Unviewable title="这个版本里还没有这个文件" />
      ) : reason ? (
        <Unviewable title={reason} detail="Canopy 只显示文本文件" />
      ) : (
        <div className="flex min-h-0 flex-1">
          {blameOn && <BlameGutter worktree={worktree} path={path} scroller={scroller} />}
          <CodeView
            ref={handle}
            containerRef={setScroller}
            // CodeView's root is its own (virtualized) scroll container
            className="min-h-0 min-w-0 flex-1 overflow-auto outline-none focus-visible:outline-none"
            items={items}
            options={{
              ...codeOptions,
              unsafeCSS: CODE_CSS,
              themeType,
              // keep the virtualizer's row height in sync with the CSS line height
              itemMetrics: { lineHeight },
              // blame rows are positioned by line height: no wrapping while it shows
              overflow: wrap && !blameOn ? "wrap" : "scroll",
              disableFileHeader: true,
              lineHoverHighlight: "both",
              // VS Code: click a line number to select it, shift-click to extend
              enableLineSelection: true,
              onLineSelected,
              onLineEnter,
              onLineLeave,
              onTokenClick: tokenClickOption(path, goToDefinition),
            }}
          />
        </div>
      )}
    </>
  );
}
