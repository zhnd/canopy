"use client";

import { Search, X } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

import { LocalBranches } from "../local-branches";
import { People } from "../people";
import { RemoteBranches } from "../remote-branches";
import { Stashes } from "../stashes";
import { Tags } from "../tags";
import { useService } from "./use-service";

/**
 * Branches, remotes, tags, stashes and contributors (GitLens's side views,
 * read-only). One filter box narrows every ref list.
 */
export function RepoPane() {
  const { worktree, actions, open, toggle, filter, setFilter, q } = useService();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-2.5 pb-2">
        <InputGroup className="h-8 bg-background">
          <InputGroupAddon>
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setFilter("")}
            placeholder="筛选分支和标签"
            aria-label="筛选分支和标签"
            spellCheck={false}
            className="text-[12.5px]"
          />
          {filter && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="清除筛选" onClick={() => setFilter("")}>
                <X className="size-3.5" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <LocalBranches
          worktree={worktree}
          q={q}
          open={open.has("local")}
          onToggle={() => toggle("local")}
          actions={actions}
        />
        <RemoteBranches
          worktree={worktree}
          q={q}
          open={open.has("remote")}
          onToggle={() => toggle("remote")}
          actions={actions}
        />
        <Tags worktree={worktree} q={q} open={open.has("tags")} onToggle={() => toggle("tags")} actions={actions} />
        <Stashes worktree={worktree} open={open.has("stashes")} onToggle={() => toggle("stashes")} actions={actions} />
        <People worktree={worktree} open={open.has("people")} onToggle={() => toggle("people")} actions={actions} />
      </div>
    </div>
  );
}
