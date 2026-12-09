import { type FileTreeBatchOperation, preparePresortedFileTreeInput } from "@pierre/trees";
import { useFileTree } from "@pierre/trees/react";
import { useEffect, useRef, useState } from "react";

import { ancestors, toGitStatus } from "./libs";
import type { Props } from "./types";

export function useService({ list, changes, selected, reveal, collapse, actions }: Props) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const listRef = useRef(list);
  listRef.current = list;
  const modelRef = useRef<ReturnType<typeof useFileTree>["model"] | null>(null);
  /** True while we change the tree's selection ourselves: not a user click. */
  const syncing = useRef(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // Options are read once, at creation; everything later goes through model methods.
  const [initial] = useState(() => ({
    // the server already sorted in trees' order: skip the client-side sort
    preparedInput: preparePresortedFileTreeInput(list.paths),
    initialSelectedPaths: selected ? [selected] : [],
    initialExpandedPaths: ancestors(selected),
    gitStatus: toGitStatus(changes),
  }));

  const { model } = useFileTree({
    ...initial,
    search: true,
    fileTreeSearchMode: "hide-non-matches",
    // VS Code-like: coloured file icons, compact folders, sticky folder rows
    icons: { set: "complete", colored: true },
    flattenEmptyDirectories: true,
    density: "compact",
    stickyFolders: true,
    composition: { contextMenu: { enabled: true, triggerMode: "right-click" } },
    labels: { searchPlaceholder: "按名称过滤" },
    onSelectionChange: (selectedPaths) => {
      if (syncing.current) return;
      // the newest selection is last; never re-open what is already shown
      const p = selectedPaths[selectedPaths.length - 1];
      if (!p || p === selectedRef.current) return; // echo of what is already open
      if (modelRef.current?.getItem(p)?.isDirectory() === false) actionsRef.current.open(p);
    },
  });
  modelRef.current = model;

  // Agent created / deleted files: apply the difference instead of rebuilding.
  const known = useRef(new Set(list.paths));
  useEffect(() => {
    const next = new Set(list.paths);
    const ops: FileTreeBatchOperation[] = [];
    for (const p of known.current) if (!next.has(p)) ops.push({ type: "remove", path: p, recursive: true });
    for (const p of next) if (!known.current.has(p)) ops.push({ type: "add", path: p });
    known.current = next;
    if (ops.length) model.batch(ops);
  }, [list, model]);

  useEffect(() => {
    model.setGitStatus(toGitStatus(changes));
  }, [changes, model]);

  // Selection made elsewhere (tabs, changes list, search, jumps): mirror it
  // here as the *only* selected row, without reporting it back as a click.
  useEffect(() => {
    const current = model.getSelectedPaths();
    if (!selected) return;
    if (current.length === 1 && current[0] === selected) return;
    const item = model.getItem(selected);
    syncing.current = true;
    try {
      for (const p of current) if (p !== selected) model.getItem(p)?.deselect();
      if (!item) return;
      for (const dir of ancestors(selected)) {
        const d = model.getItem(dir);
        if (d && "expand" in d) d.expand();
      }
      if (!item.isSelected()) item.select();
      model.scrollToPath(selected, { offset: "center" });
    } finally {
      // selection events may be delivered after this tick
      queueMicrotask(() => {
        syncing.current = false;
      });
    }
  }, [selected, model]);

  useEffect(() => {
    if (!reveal) return;
    for (const dir of [...ancestors(reveal.dir), reveal.dir]) {
      const d = model.getItem(dir);
      if (d && "expand" in d) d.expand();
    }
    model.scrollToPath(reveal.dir, { offset: "center", focus: true });
  }, [reveal, model]);

  // "Collapse All" (VS Code explorer title action): rebuild with nothing expanded.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on the click (the counter), not when the changes update
  useEffect(() => {
    if (!collapse) return;
    syncing.current = true;
    model.resetPaths({ preparedInput: preparePresortedFileTreeInput(listRef.current.paths), initialExpandedPaths: [] });
    model.setGitStatus(toGitStatus(changes));
    queueMicrotask(() => {
      syncing.current = false;
    });
  }, [collapse, model]);

  const changedPaths = new Set((changes ?? []).map((c) => c.path));

  const onDoubleClick = () => {
    const p = selectedRef.current;
    if (p) actionsRef.current.pin(p);
  };

  return { model, changedPaths, actionsRef, onDoubleClick };
}
