"use client";

import { File } from "@pierre/diffs/react";

import { codeOptions, LINE_HEIGHT } from "@/lib/highlight";

import { codeFileName } from "./libs";
import type { Props } from "./types";

// a document is read, not scanned sideways: long lines wrap, whatever the source view's ⌥Z setting
const OPTIONS = {
  ...codeOptions,
  itemMetrics: { lineHeight: LINE_HEIGHT },
  disableFileHeader: true,
  disableLineNumbers: true,
  overflow: "wrap",
} as const;

/** A fenced code block in rendered Markdown, highlighted by the same workers and theme as the source view. */
export function CodeBlock({ code, lang }: Props) {
  return (
    <div className="md-code">
      <File file={{ name: codeFileName(lang), contents: code, cacheKey: `md:${lang}:${code}` }} options={OPTIONS} />
    </div>
  );
}
