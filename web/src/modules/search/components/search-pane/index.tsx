"use client";

import { CaseSensitive, Regex, Search, WholeWord, X } from "lucide-react";

import { PaneHeader, PaneMessage } from "@/components/pane";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { SEARCH_FIELD } from "@/lib/styles";
import { cn } from "@/lib/utils";

import { QueryInput } from "../query-input";
import { Results } from "../results";
import { SearchToggle } from "../search-toggle";
import { useService } from "./use-service";

/** Cmd/Ctrl+Shift+F. Searches file contents across the worktree (ripgrep engine, server side). */
/** The search view's side bar: content search over the worktree, results grouped by file. */
export function SearchPane() {
  const { worktree, onOpen, state, opts, q, result, onToggle, onClearDir } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="搜索" hint="所有文件内容" />
      <div className="px-2.5 pb-2">
        <InputGroup className={cn(SEARCH_FIELD, "h-8")}>
          <InputGroupAddon>
            <Search className="size-3.5" />
          </InputGroupAddon>
          <QueryInput worktree={worktree} />
          <InputGroupAddon align="inline-end" className="gap-0.5 pr-1">
            <SearchToggle
              flag="case_sensitive"
              icon={CaseSensitive}
              label="区分大小写"
              pressed={state.case_sensitive}
              onToggle={onToggle}
            />
            <SearchToggle
              flag="whole_word"
              icon={WholeWord}
              label="全字匹配"
              pressed={state.whole_word}
              onToggle={onToggle}
            />
            <SearchToggle flag="regex" icon={Regex} label="正则表达式" pressed={state.regex} onToggle={onToggle} />
          </InputGroupAddon>
        </InputGroup>
        {state.dir && (
          <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <span>范围</span>
            <span className="flex min-w-0 items-center gap-1 rounded-md bg-chrome-active py-0.5 pr-1 pl-2 text-foreground">
              <span className="truncate font-mono text-[11.5px]" title={state.dir}>
                {state.dir}/
              </span>
              <button
                type="button"
                aria-label="搜索全部文件"
                title="搜索全部文件"
                onClick={onClearDir}
                className="rounded p-0.5 hover:bg-foreground/10"
              >
                <X className="size-3" />
              </button>
            </span>
          </div>
        )}
      </div>
      {result.error ? (
        <PaneMessage tone="error">{result.error.message}</PaneMessage>
      ) : !q ? (
        <PaneMessage>输入后实时搜索，遵守 .gitignore，跳过二进制和大文件</PaneMessage>
      ) : !result.data ? (
        <PaneMessage>搜索中…</PaneMessage>
      ) : (
        <Results key={`${q}|${JSON.stringify(opts)}`} data={result.data} stale={result.isFetching} onOpen={onOpen} />
      )}
    </div>
  );
}
