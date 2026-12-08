"use client";

import { i18n } from "@pierre/diffs";
import { WorkerPoolContextProvider } from "@pierre/diffs/react";
import type { ReactNode } from "react";

/**
 * Highlighting setup shared by the file view and the diff view.
 *
 * - Backend: @pierre/highlights (Wasm, far faster and lighter than Shiki).
 *   It is experimental; flip HIGHLIGHTER to "shiki-js" to compare. The worker
 *   pool decides the backend, so it is set in both places.
 * - All tokenizing runs in a small worker pool, off the main thread.
 */
export const HIGHLIGHTER = "highlights" as const;

// Every string the diff / code view renders, in Chinese (VS Code wording).
i18n.set({
  locale: "zh-CN",
  messages: {
    unmodifiedLines: "{count} 行未修改",
    unknownUnmodifiedLines: "可能还有更多未修改的内容",
    expandAll: "全部展开",
    expandLine: "显示整行",
    noNewlineAtEndOfFile: "文件末尾没有换行符",
    searchPlaceholder: "查找",
    replacePlaceholder: "替换",
    noSearchResults: "无结果",
    searching: "查找中…",
    searchResultCount: "{count} 个结果",
    searchResultPosition: "第 {index} 项，共 {count} 项",
    matchCase: "区分大小写",
    wholeWord: "全字匹配",
    regularExpression: "使用正则表达式",
    previousMatch: "上一个匹配项",
    nextMatch: "下一个匹配项",
    closeSearch: "关闭",
  },
});

export const THEME = { dark: "pierre-dark", light: "pierre-light" } as const;

/**
 * Code line height in px. Must match `--diffs-line-height` in globals.css:
 * CodeView's virtualizer sizes the scroll area from this number, so a CSS-only
 * change leaves the last lines unreachable.
 */
export const LINE_HEIGHT = 22;

export const codeOptions = {
  theme: THEME,
  themeType: "system",
  preferredHighlighter: HIGHLIGHTER,
  overflow: "scroll",
  // emits per-token `data-char` offsets: required for Cmd/Ctrl+click navigation
  useTokenTransformer: true,
} as const;

export function HighlightProvider({ children }: { children: ReactNode }) {
  return (
    <WorkerPoolContextProvider
      poolOptions={{
        workerFactory: () =>
          new Worker(new URL("./highlight-worker.ts", import.meta.url), { type: "module" }),
      }}
      highlighterOptions={{ theme: THEME, preferredHighlighter: HIGHLIGHTER, useTokenTransformer: true }}
    >
      {children}
    </WorkerPoolContextProvider>
  );
}
