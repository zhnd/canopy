"use client";

import { CheckCircle2 } from "lucide-react";

import { PaneHeader, PaneMessage } from "@/components/pane";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

import { ChangeRow } from "../change-row";
import { ROW } from "./constants";
import { useService } from "./use-service";

/** Uncommitted changes, as a virtual list: a repo can have tens of thousands of untracked files. */
export function ChangesPane() {
  const { changes, onOpen, selected, touched, list, count, scroller, virtual } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="改动" hint="相对 HEAD，含未跟踪文件">
        {count > 0 && <span className="text-xs text-muted-foreground tabular-nums">{count}</span>}
      </PaneHeader>
      {changes.error ? (
        <PaneMessage tone="error">读取改动失败：{changes.error.message}</PaneMessage>
      ) : !changes.data ? (
        <PaneMessage>正在读取 git status…</PaneMessage>
      ) : count === 0 ? (
        <Empty className="flex-none border-0 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCircle2 />
            </EmptyMedia>
            <EmptyTitle className="text-sm">工作区是干净的</EmptyTitle>
            <EmptyDescription className="text-xs">agent 修改文件后，会实时出现在这里</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
          <div className="relative" role="listbox" aria-label="改动的文件" style={{ height: virtual.getTotalSize() }}>
            {virtual.getVirtualItems().map((v) => {
              const c = list[v.index];
              return (
                <li key={v.key} className="absolute inset-x-0" style={{ top: v.start, height: ROW }}>
                  <ChangeRow
                    change={c}
                    selected={c.path === selected}
                    touchedAt={touched.get(c.path)}
                    onOpen={onOpen}
                  />
                </li>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
