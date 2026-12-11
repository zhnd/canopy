"use client";

import { ListContextMenu } from "@/components/list-context-menu";
import { PaneMessage, PaneSkeleton } from "@/components/pane";

import { BranchMenuItems } from "../branch-menu-items";
import { BranchRow } from "../branch-row";
import { MoreButton } from "../more-button";
import { SectionHeader } from "../section-header";
import type { Props } from "./types";
import { useService } from "./use-service";

export function LocalBranches(props: Props) {
  const { q, filter, actions } = props;
  const { r, limit, all, list, gone, showMore } = useService(props);
  return (
    <section>
      <SectionHeader
        filter={filter}
        count={r.data ? (q ? `${list.length}/${all.length}` : all.length) : undefined}
        extra={gone > 0 ? <span title="这些分支的远程分支已经删除">{gone} 个上游已删</span> : undefined}
      />
      {r.error ? (
        <PaneMessage tone="error">{r.error.message}</PaneMessage>
      ) : !r.data ? (
        <PaneSkeleton rows={6} />
      ) : (
        <ListContextMenu
          items={(name) => {
            const b = list.find((x) => x.name === name);
            return b ? <BranchMenuItems b={b} actions={actions} /> : null;
          }}
        >
          <ul className="px-1.5">
            {list.slice(0, limit).map((b) => (
              <BranchRow key={b.name} b={b} actions={actions} />
            ))}
            {list.length > limit && <MoreButton left={list.length - limit} onClick={showMore} />}
            {list.length === 0 && <PaneMessage>没有匹配的分支</PaneMessage>}
          </ul>
        </ListContextMenu>
      )}
    </section>
  );
}
