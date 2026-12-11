"use client";

import { CaseSensitive, Filter, Regex, Search, WholeWord, X } from "lucide-react";

import { PaneHeader, PaneMessage, PaneSkeleton } from "@/components/pane";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SEARCH_FIELD } from "@/lib/styles";
import { cn } from "@/lib/utils";

import { QueryInput } from "../query-input";
import { Results } from "../results";
import { SearchToggle } from "../search-toggle";
import { useService } from "./use-service";

/** The search view's side bar: content search over the worktree, results grouped by file. */
export function SearchPane() {
  const {
    worktree,
    onOpen,
    state,
    opts,
    q,
    result,
    filteredData,
    pathFilterOpen,
    pathFilter,
    setPathFilter,
    togglePathFilter,
    onToggle,
    onClearDir,
  } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="搜索" hint="所有文件内容">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="按路径筛选结果"
              aria-pressed={pathFilterOpen || !!pathFilter}
              onClick={togglePathFilter}
              className={cn(
                "size-6 text-muted-foreground",
                (pathFilterOpen || pathFilter) && "bg-chrome-active text-foreground",
              )}
            >
              <Filter className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>按文件路径包含/排除筛选结果</TooltipContent>
        </Tooltip>
      </PaneHeader>
      <div className="space-y-1.5 px-2.5 pb-2">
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
        {pathFilterOpen && (
          <InputGroup className={cn(SEARCH_FIELD, "h-7")}>
            <InputGroupAddon>
              <Filter className="size-3" />
            </InputGroupAddon>
            <InputGroupInput
              value={pathFilter}
              onChange={(e) => setPathFilter(e.target.value)}
              placeholder="路径筛选：如 .tsx !test"
              aria-label="按路径包含或排除筛选结果"
              className="font-mono text-[12px]"
            />
            {pathFilter && (
              <InputGroupAddon align="inline-end" className="pr-1">
                <button
                  type="button"
                  aria-label="清空路径筛选"
                  onClick={() => setPathFilter("")}
                  className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-chrome-active hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </InputGroupAddon>
            )}
          </InputGroup>
        )}
        {state.dir && (
          <div className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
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
      ) : !filteredData ? (
        <PaneSkeleton rows={6} />
      ) : (
        <Results key={`${q}|${JSON.stringify(opts)}`} data={filteredData} stale={result.isFetching} onOpen={onOpen} />
      )}
    </div>
  );
}
