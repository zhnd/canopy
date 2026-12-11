"use client";

import { Segmented } from "@/components/segmented";

import { CodeViewer } from "../code-viewer";
import { DiffViewer } from "../diff-viewer";
import { EditorTabs } from "../editor-tabs";
import { FilePreview } from "../file-preview";
import { Welcome } from "../welcome";
import { MODE_LABEL } from "./constants";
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
    closeOthers,
    closeAll,
    selectLines,
    dirty,
  } = useService();

  // a file that previews, or a changed one, switches between what it can show
  const modeSwitch = modes.length > 1 && (
    <Segmented
      label="查看方式"
      size="sm"
      value={mode}
      options={modes.map((m) => ({ value: m, label: MODE_LABEL[m] }))}
      onChange={(v) => setMode(v as Mode)}
      className="ml-1.5"
    />
  );

  return (
    <>
      <EditorTabs
        tabs={tabs.tabs}
        active={path}
        changed={changed}
        dirty={dirty}
        onSelect={(p) => openFile(p)}
        onPin={tabs.pin}
        onClose={(p) => void closeTab(p)}
        onCloseOthers={(p) => void closeOthers(p)}
        onCloseAll={() => void closeAll()}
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
