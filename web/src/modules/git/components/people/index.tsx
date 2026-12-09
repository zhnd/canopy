"use client";

import { PaneMessage } from "@/components/pane";
import { absTime, relTime } from "@/lib/time";
import { cn } from "@/lib/utils";

import { Avatar } from "../avatar";
import { MoreButton } from "../more-button";
import { SectionTitle } from "../section-title";
import { WINDOWS } from "./constants";
import type { Props } from "./types";
import { useService } from "./use-service";

export function People(props: Props) {
  const { open, onToggle, actions } = props;
  const { days, setDays, r, max, limit, showMore } = useService(props);
  return (
    <section>
      <SectionTitle
        label="贡献者"
        count={r.data?.length}
        open={open}
        onToggle={onToggle}
        extra={
          open && (
            <span className="flex gap-0.5">
              {WINDOWS.map((w) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={() => setDays(w.days)}
                  className={cn(
                    "rounded px-1.5 text-[11.5px] hover:text-foreground",
                    days === w.days && "bg-chrome-active text-foreground",
                  )}
                >
                  {w.label}
                </button>
              ))}
            </span>
          )
        }
      />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>统计中…</PaneMessage>
        ) : r.data.length === 0 ? (
          <PaneMessage>这段时间没有提交</PaneMessage>
        ) : (
          <ul className="px-1.5">
            {r.data.slice(0, limit).map((c) => (
              <li key={c.email}>
                <button
                  type="button"
                  onClick={() => actions.showInGraph(`@${c.email}`)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-chrome-hover"
                  title={`${c.name} <${c.email}>\n第一次提交 ${absTime(c.first)}，最近一次 ${absTime(c.last)}\n单击在提交图中只看 TA 的提交`}
                >
                  <Avatar name={c.name} size={20} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-2 text-[13px]">
                      <span className="truncate">{c.name}</span>
                      <span className="ml-auto shrink-0 text-[11.5px] text-muted-foreground tabular-nums">
                        {c.commits.toLocaleString()} 个提交
                      </span>
                    </span>
                    {/* share of commits in this window: a thin neutral bar, not a fill */}
                    <span className="h-0.5 rounded-full bg-chrome-active">
                      <span
                        className="block h-full rounded-full bg-foreground/35"
                        style={{ width: `${Math.max(2, (c.commits / max) * 100)}%` }}
                      />
                    </span>
                  </span>
                  <span className="w-14 shrink-0 text-right text-[11px] text-muted-foreground">{relTime(c.last)}</span>
                </button>
              </li>
            ))}
            {r.data.length > limit && <MoreButton left={r.data.length - limit} onClick={showMore} />}
          </ul>
        ))}
    </section>
  );
}
