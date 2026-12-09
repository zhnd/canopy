"use client";

import { Tag } from "lucide-react";

import { ListContextMenu } from "@/components/list-context-menu";
import { PaneMessage } from "@/components/pane";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";
import { absTime, relTime } from "@/lib/time";

import { REPO_ROW } from "../../constants";
import { hostName, webCommitUrl } from "../../git-links";
import { copy } from "../../libs";
import { SectionTitle } from "../section-title";
import type { Props } from "./types";
import { useService } from "./use-service";

export function Tags(props: Props) {
  const { open, onToggle, actions } = props;
  const { r } = useService(props);
  return (
    <section>
      <SectionTitle label="标签" count={r.data?.total} open={open} onToggle={onToggle} />
      {open &&
        (r.error ? (
          <PaneMessage tone="error">{r.error.message}</PaneMessage>
        ) : !r.data ? (
          <PaneMessage>读取标签…</PaneMessage>
        ) : (
          <ListContextMenu
            items={(name) => {
              const t = r.data.items.find((x) => x.name === name);
              if (!t) return null;
              return (
                <>
                  <ContextMenuItem onSelect={() => actions.openCommit(t.sha)}>查看标签所在的提交</ContextMenuItem>
                  <ContextMenuItem onSelect={() => actions.compareWith(t.name)}>与工作区对比</ContextMenuItem>
                  <ContextMenuItem onSelect={() => actions.showInGraph(`branch:${t.name}`)}>
                    在提交图中查看
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem onSelect={() => copy(t.name, "已复制标签名")}>复制标签名</ContextMenuItem>
                  {actions.web && (
                    <ContextMenuItem onSelect={() => window.open(webCommitUrl(actions.web!, t.sha), "_blank")}>
                      在 {hostName(actions.web)} 上打开
                    </ContextMenuItem>
                  )}
                </>
              );
            }}
          >
            <ul className="px-1.5">
              {r.data.items.map((t) => (
                <li key={t.name} data-menu-key={t.name}>
                  <button
                    type="button"
                    onClick={() => actions.openCommit(t.sha)}
                    className={REPO_ROW}
                    title={t.subject}
                  >
                    <Tag className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">{t.name}</span>
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground" title={absTime(t.time)}>
                      {relTime(t.time)}
                    </span>
                  </button>
                </li>
              ))}
              {r.data.total > r.data.items.length && (
                <PaneMessage>只显示最近的 {r.data.items.length} 个，用上面的筛选框找其他标签</PaneMessage>
              )}
            </ul>
          </ListContextMenu>
        ))}
    </section>
  );
}
