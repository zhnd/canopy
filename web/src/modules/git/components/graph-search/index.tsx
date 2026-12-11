"use client";

import { Search, X } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { SEARCH_FIELD } from "@/lib/styles";
import { cn } from "@/lib/utils";

import { useService } from "./use-service";

/** The search box: typing re-renders only this; the graph follows once typing pauses. */
export function GraphSearch({ worktree }: { worktree: string }) {
  const { text, setText, onKeyDown, clear } = useService({ worktree });
  return (
    <InputGroup className={cn(SEARCH_FIELD, "h-8 max-w-md flex-1")}>
      <InputGroupAddon>
        <Search className="size-3.5" />
      </InputGroupAddon>
      <InputGroupInput
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="搜索说明、@作者、file:路径、branch:分支、#提交号"
        aria-label="搜索提交"
        spellCheck={false}
        className="text-[13px]"
      />
      {text && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="清除搜索" onClick={clear}>
            <X className="size-3.5" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
