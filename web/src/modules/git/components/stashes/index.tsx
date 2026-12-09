"use client";

import { Archive } from "lucide-react";

import { PaneMessage } from "@/components/pane";
import { absTime, relTime } from "@/lib/time";

import { SectionTitle } from "../section-title";
import type { Props } from "./types";
import { useService } from "./use-service";

export function Stashes(props: Props) {
  const { open, onToggle, actions } = props;
  const { r } = useService(props);
  return (
    <section>
      <SectionTitle label="Stash" count={r.data?.length} open={open} onToggle={onToggle} />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取 stash…</PaneMessage>
        ) : r.data.length === 0 ? (
          <PaneMessage>没有 stash</PaneMessage>
        ) : (
          <ul className="px-1.5">
            {r.data.map((st) => (
              <li key={st.sha}>
                <button
                  type="button"
                  onClick={() => actions.openCommit(st.sha)}
                  className="flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-chrome-hover"
                  title="查看这个 stash 改了什么（相对它保存时的提交）"
                >
                  <span className="flex items-center gap-2 text-[13px]">
                    <Archive className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">{st.message.replace(/^On [^:]+: /, "")}</span>
                  </span>
                  <span className="flex gap-2 pl-5.5 text-[11.5px] text-muted-foreground">
                    <span className="font-mono">{st.name}</span>
                    <span className="truncate">{st.message.match(/^On ([^:]+):/)?.[1] ?? ""}</span>
                    <span className="ml-auto shrink-0" title={absTime(st.time)}>
                      {relTime(st.time)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
