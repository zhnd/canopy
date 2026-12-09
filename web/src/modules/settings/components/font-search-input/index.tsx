"use client";

import { Search } from "lucide-react";

import type { FontSearchInputProps } from "./types";
import { useService } from "./use-service";

/** The font list's search box; also a name to use as is. */
export function FontSearchInput(props: FontSearchInputProps) {
  const { text, setText, onKeyDown } = useService(props);
  return (
    <div className="flex items-center gap-2 border-b px-3">
      <Search className="size-3.5 shrink-0 text-muted-foreground" />
      <input
        // biome-ignore lint/a11y/noAutofocus: the list opens to be searched, like a command menu
        autoFocus
        aria-label="查找字体"
        placeholder="查找字体，或输入字体名"
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        className="h-9 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
