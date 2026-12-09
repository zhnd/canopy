"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { CodeViewer } from "../code-viewer";
import { DiffViewer } from "../diff-viewer";
import { EditorTabs } from "../editor-tabs";
import { Welcome } from "../welcome";
import { SEGMENT } from "./constants";
import { useService } from "./use-service";

/** The main area of the files and search views: tabs, then the open file (source or diff) or the welcome page. */
export function Editor() {
  const {
    worktree,
    path,
    lines,
    oldPath,
    changes,
    changed,
    change,
    showDiff,
    tabs,
    openFile,
    openDiff,
    closeTab,
    closeAll,
    selectLines,
  } = useService();

  // a changed working file can show its source or its change against HEAD
  const modeSwitch = change && path && (
    <ToggleGroup
      type="single"
      size="sm"
      value={showDiff ? "diff" : "source"}
      onValueChange={(v) => v && (v === "diff" ? openDiff(path, change.old_path) : openFile(path))}
      aria-label="查看源码或改动"
      className="ml-1.5 h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
    >
      <ToggleGroupItem value="source" className={SEGMENT}>
        源码
      </ToggleGroupItem>
      <ToggleGroupItem value="diff" className={SEGMENT}>
        改动
      </ToggleGroupItem>
    </ToggleGroup>
  );

  return (
    <>
      <EditorTabs
        tabs={tabs.tabs}
        active={path}
        changed={changed}
        onSelect={(p) => openFile(p)}
        onPin={tabs.pin}
        onClose={closeTab}
        onCloseOthers={tabs.closeOthers}
        onCloseAll={closeAll}
      />
      {path ? (
        showDiff ? (
          <DiffViewer
            key={`${worktree}:${path}:diff`}
            worktree={worktree}
            path={path}
            oldPath={oldPath}
            modeSwitch={modeSwitch}
          />
        ) : (
          <CodeViewer
            key={`${worktree}:${path}`}
            worktree={worktree}
            path={path}
            lines={lines}
            modeSwitch={modeSwitch}
            onSelectLines={selectLines}
          />
        )
      ) : (
        <Welcome
          changes={changes}
          recent={tabs.recent}
          onOpen={(p) => openFile(p)}
          onOpenChange={(c) => openDiff(c.path, c.old_path)}
        />
      )}
    </>
  );
}
