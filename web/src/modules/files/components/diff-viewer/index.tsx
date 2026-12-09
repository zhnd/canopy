"use client";

import { CodeView } from "@pierre/diffs/react";
import { ArrowDown, ArrowUp, Columns2, Rows2 } from "lucide-react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { codeOptions } from "@/lib/highlight";
import type { Preferences } from "@/lib/state/preferences";

import { tokenClickOption } from "../../libs";
import { IconAction } from "../icon-action";
import { ViewerHeader } from "../viewer-header";
import { Loading, Unviewable } from "../viewer-states";
import type { Props } from "./types";
import { useService } from "./use-service";

export type { DiffSource } from "./types";
export { useDiffStyle } from "./use-service";

export function DiffViewer(props: Props) {
  const { path, worktree, banner, modeSwitch } = props;
  const {
    handle,
    setScroller,
    goToDefinition,
    style,
    setStyle,
    wrap,
    lineHeight,
    themeType,
    inline,
    q,
    items,
    reason,
    stops,
    stats,
    at,
    go,
  } = useService(props);

  return (
    <>
      {banner}
      <ViewerHeader worktree={worktree} path={path} hideBlame modeSwitch={modeSwitch}>
        {stats && (
          <span className="flex items-center gap-2 font-mono text-[11.5px] tabular-nums">
            {stats.created && <span className="font-sans text-muted-foreground">新文件</span>}
            {stats.removed && <span className="font-sans text-muted-foreground">已删除</span>}
            <span className="text-git-add">+{stats.add}</span>
            <span className="text-git-del">−{stats.del}</span>
          </span>
        )}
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
        <ToggleGroup
          type="single"
          size="sm"
          value={style}
          onValueChange={(v) => v && setStyle(v as Preferences["diffStyle"])}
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
      </ViewerHeader>
      {q.error ? (
        <Unviewable title="读取 diff 失败" detail={q.error.message} />
      ) : !q.data ? (
        <Loading />
      ) : reason ? (
        <Unviewable title={`${reason}，无法显示 diff`} />
      ) : (
        <CodeView
          ref={handle}
          containerRef={setScroller}
          // CodeView's root is its own (virtualized) scroll container
          className="min-h-0 flex-1 overflow-auto outline-none focus-visible:outline-none"
          items={items}
          options={{
            ...codeOptions,
            themeType,
            // keep the virtualizer's row height in sync with the CSS line height
            itemMetrics: { lineHeight },
            diffStyle: style,
            overflow: wrap ? "wrap" : "scroll",
            disableFileHeader: true,
            lineHoverHighlight: "both",
            // VS Code diff editor: word-level highlights, gutter bars, unchanged
            // regions collapsed behind "N 行未修改" separators that expand
            lineDiffType: inline,
            diffIndicators: "bars",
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
