"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { CodeViewer } from "../code-viewer";
import { DiffViewer } from "../diff-viewer";
import { EditorTabs } from "../editor-tabs";
import { FilePreview } from "../file-preview";
import { Welcome } from "../welcome";
import { MODE_LABEL, SEGMENT } from "./constants";
import type { Mode } from "./types";
import { useService } from "./use-service";

/** The main area of the files and search views: tabs, then the open file (preview, source or diff) or the welcome page. */
export function Editor() {
  const {
    worktree,
    path,
    lines,
    oldPath,
    changes,
    changed,
    kind,
    mode,
    modes,
    setMode,
    tabs,
    openFile,
    openDiff,
    closeTab,
    closeAll,
    selectLines,
  } = useService();

  // a file that previews, or a changed one, switches between what it can show
  const modeSwitch = modes.length > 1 && (
    <ToggleGroup
      type="single"
      size="sm"
      value={mode}
      onValueChange={(v) => v && setMode(v as Mode)}
      aria-label="查看方式"
      className="ml-1.5 h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
    >
      {modes.map((m) => (
        <ToggleGroupItem key={m} value={m} className={SEGMENT}>
          {MODE_LABEL[m]}
        </ToggleGroupItem>
      ))}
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
        mode === "diff" ? (
          <DiffViewer
            key={`${worktree}:${path}:diff`}
            worktree={worktree}
            path={path}
            oldPath={oldPath}
            modeSwitch={modeSwitch}
          />
        ) : mode === "preview" && kind ? (
          <FilePreview
            key={`${worktree}:${path}:preview`}
            worktree={worktree}
            path={path}
            kind={kind}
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
