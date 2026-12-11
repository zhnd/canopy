import type { EditorChangeEvent, EditorType } from "@pierre/diffs/edit";
import type { CodeViewFileItem } from "@pierre/diffs/react";
import { useQueryClient } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { type FileContent, keys } from "@/api";
import { usePreferences } from "@/lib/state/preferences";

import { draftKey, useDraftStore, useIsDirty } from "../../draft-store";
import { useEditorStore } from "../../editor-store";
import { AUTO_SAVE_DELAY_MS, saveDraft } from "../../save";
import type { ViewerHandle } from "../../viewer";

type ChangeEvent = EditorChangeEvent<EditorType, undefined, undefined>;
type Editable = ChangeEvent["editor"];
/** By hand (⌘S: asks before overwriting a file changed on disk), auto-save, or overwrite without asking. */
type SaveMode = "manual" | "auto" | "force";

/**
 * Editing the working copy's file: the code view is the editor. Unsaved
 * edits win over the disk (a change by the agent does not replace them;
 * the header then says the file changed on disk); without edits the view
 * follows the file. When the view goes away with edits, their text is kept
 * in the draft store and shown again next time, or saved if auto-save is
 * on. ⌘S (the menu's "保存") writes the file.
 */
export function useEditing(
  worktree: string,
  path: string,
  data: FileContent | null | undefined,
  dataUpdatedAt: number,
  working: boolean,
  handle: RefObject<ViewerHandle | null>,
  scroller: HTMLElement | null,
) {
  const key = draftKey(worktree, path);
  const qc = useQueryClient();
  const autoSave = usePreferences((s) => s.autoSave);
  const editable = working && data?.kind === "text" && !data.lossy;
  const [item, setItem] = useState<CodeViewFileItem | null>(null);
  const shown = useRef<CodeViewFileItem | null>(null);
  /** The disk text the shown item was read from: where the next edits start. */
  const loaded = useRef("");
  const editor = useRef<Editable | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const saving = useRef<Promise<unknown> | null>(null);

  const show = useCallback(
    (contents: string, version: number) => {
      const next: CodeViewFileItem = {
        id: path,
        type: "file",
        // new cacheKey per version, so the worker never serves stale tokens
        file: { name: path, contents, cacheKey: `${worktree}:${path}:${version}` },
        version,
        edit: editable,
      };
      shown.current = next;
      setItem(next);
    },
    [worktree, path, editable],
  );

  useEffect(() => {
    if (data?.kind !== "text") {
      shown.current = null;
      setItem(null);
      return;
    }
    const draft = useDraftStore.getState().drafts[key];
    // edits live in this editor: they win over what the disk says now
    if (shown.current && draft && draft.text === null) return;
    // the editor already shows this text (our own save, read back)
    if (shown.current && handle.current?.getEditor(path)?.getText() === data.content) return;
    if (draft?.text != null) useDraftStore.getState().stash(key, null);
    loaded.current = data.content;
    show(draft?.text ?? data.content, dataUpdatedAt);
  }, [data, dataUpdatedAt, key, path, handle, show]);

  const save = useCallback(
    async (mode: SaveMode = "manual") => {
      window.clearTimeout(timer.current);
      if (saving.current) {
        // one write at a time; a save by hand still writes what is newer afterwards
        await saving.current;
        if (mode === "auto") return;
      }
      const ed = handle.current?.getEditor(path);
      const draft = useDraftStore.getState().drafts[key];
      if (!ed || !draft) return;
      // auto-save never writes over a file the agent changed meanwhile
      const disk = qc.getQueryData<FileContent | null>(keys.file(worktree, path));
      if (mode === "auto" && disk?.kind === "text" && disk.content !== draft.base) return;
      const text = ed.getText();
      saving.current = saveDraft(qc, worktree, path, text, mode === "force" ? null : draft.base, {
        auto: mode === "auto",
        typedSince: () => ed.getText() !== text,
      });
      try {
        await saving.current;
      } finally {
        saving.current = null;
      }
    },
    [qc, worktree, path, key, handle],
  );

  /** Drop the edits and show the file as it is on disk. */
  const discard = () => {
    window.clearTimeout(timer.current);
    useDraftStore.getState().clear(key);
    if (data?.kind !== "text") return;
    loaded.current = data.content;
    show(data.content, Date.now());
  };

  // ⌘S and the window's close go to the editor shown
  useEffect(() => {
    if (!editable) return;
    const active = {
      key,
      save: (auto?: boolean) => save(auto ? "auto" : "manual"),
      getText: () => handle.current?.getEditor(path)?.getText() ?? "",
    };
    useDraftStore.getState().setActive(active);
    return () => {
      if (useDraftStore.getState().active === active) useDraftStore.getState().setActive(null);
    };
  }, [editable, key, path, handle, save]);

  // auto-save "focus": when the focus leaves the editor (another view, the tree, another app)
  useEffect(() => {
    if (!editable || autoSave !== "focus" || !scroller) return;
    const onFocusOut = (e: FocusEvent) => {
      if (!(e.relatedTarget instanceof Node && scroller.contains(e.relatedTarget))) void save("auto");
    };
    scroller.addEventListener("focusout", onFocusOut);
    return () => scroller.removeEventListener("focusout", onFocusOut);
  }, [editable, autoSave, scroller, save]);

  // a file just created: put the caret in it once its editor is attached.
  // Until the focus is really in the code view: the file tree takes it back
  // to the new row as its name field goes away.
  useEffect(() => {
    if (!item?.edit || !scroller || useDraftStore.getState().focusNext !== key) return;
    // timers, not animation frames: WebKit runs none while the window is covered
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      handle.current?.getEditor(path)?.focus({ lineNumber: 1 });
      if (scroller.contains(document.activeElement) || ++tries >= 60) {
        useDraftStore.setState({ focusNext: null });
        return;
      }
      timer = window.setTimeout(attempt, 16);
    };
    timer = window.setTimeout(attempt, 0);
    return () => window.clearTimeout(timer);
  }, [item, key, path, handle, scroller]);

  // leaving with unsaved edits: keep their text for next time, and save it if auto-save is on
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      const store = useDraftStore.getState();
      const ed = editor.current ?? handle.current?.getEditor(path);
      const draft = store.drafts[key];
      if (!ed || !draft || draft.text !== null) return;
      const text = ed.getText();
      store.stash(key, text);
      if (usePreferences.getState().autoSave === "off") return;
      void saveDraft(qc, worktree, path, text, draft.base, {
        auto: true,
        // opened again and edited meanwhile: those edits stay
        typedSince: () => useDraftStore.getState().drafts[key]?.text !== text,
      });
    },
    [qc, worktree, path, key, handle],
  );

  const onItemEditChange = (event: ChangeEvent) => {
    editor.current = event.editor;
    // the text the edits started from: the editor reports new contents we
    // gave it (the disk's version) as a change too, and undoing back to it
    // leaves nothing to save
    const store = useDraftStore.getState();
    const clean = store.drafts[key]?.base ?? loaded.current;
    const text = event.file.contents;
    if (text.length === clean.length && text === clean) {
      window.clearTimeout(timer.current);
      store.clear(key);
      return;
    }
    store.markDirty(key, loaded.current);
    // an edited file keeps its tab (not replaced as the preview tab)
    useEditorStore.getState().pin(worktree, path);
    if (usePreferences.getState().autoSave === "delay") {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void save("auto"), AUTO_SAVE_DELAY_MS);
    }
  };

  const dirty = useIsDirty(worktree, path);
  // the agent changed the file since these edits started
  const base = useDraftStore((s) => s.drafts[key]?.base);
  const changedOnDisk = base !== undefined && data?.kind === "text" && data.content !== base;

  return { item, onItemEditChange, dirty, changedOnDisk, save, discard };
}
