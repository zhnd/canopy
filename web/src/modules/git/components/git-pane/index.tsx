"use client";

import { PaneHeader, PaneMessage } from "@/components/pane";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { FileHistory } from "../file-history";
import { RepoPane } from "../repo-pane";
import { SEGMENT } from "./constants";
import { useService } from "./use-service";

/** Side bar of the Git view (WebStorm Log style): refs and file history; the graph or a compare fills the main area. */
export function GitPane() {
  const {
    worktree,
    path,
    selectedCommit,
    upstream,
    onOpenFile,
    onOpenRevision,
    tab,
    onTabChange,
    range,
    historyKey,
    onClearRange,
  } = useService();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHeader title="Git">
        {upstream && (
          <span
            className="flex items-center gap-1.5 font-mono text-[11.5px] text-muted-foreground"
            title={`相对 ${upstream.upstream}：${upstream.ahead} 个提交未推送，${upstream.behind} 个提交未拉取`}
          >
            {upstream.ahead === 0 && upstream.behind === 0 ? (
              <span className="font-sans">已与上游同步</span>
            ) : (
              <>
                <span className={upstream.ahead ? "text-foreground" : ""}>↑{upstream.ahead}</span>
                <span className={upstream.behind ? "text-foreground" : ""}>↓{upstream.behind}</span>
              </>
            )}
          </span>
        )}
      </PaneHeader>
      <div className="flex items-center gap-2 px-2.5 pb-2">
        <ToggleGroup
          type="single"
          size="sm"
          value={tab}
          onValueChange={onTabChange}
          className="h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
          aria-label="Git 视图"
        >
          <ToggleGroupItem value="repo" className={SEGMENT}>
            仓库
          </ToggleGroupItem>
          <ToggleGroupItem value="file" className={SEGMENT}>
            文件历史
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      {tab === "repo" ? (
        <RepoPane />
      ) : path ? (
        <FileHistory
          key={historyKey}
          worktree={worktree}
          path={path}
          range={range}
          onClearRange={onClearRange}
          selected={selectedCommit}
          onOpen={onOpenFile}
          onOpenRevision={onOpenRevision}
        />
      ) : (
        <PaneMessage>打开一个文件后，这里会列出改过它的所有提交</PaneMessage>
      )}
    </div>
  );
}
