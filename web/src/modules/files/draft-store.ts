import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect } from "react";
import { create } from "zustand";
import { askUser } from "@/lib/dialog";

import { usePreferences } from "@/lib/state/preferences";

import { isUnder, movedPath } from "./libs";

/** One draft per worktree file. */
export const draftKey = (worktree: string, path: string) => `${worktree}\n${path}`;

/** A file with unsaved edits. */
export type Draft = {
  /** The edited text once its editor is gone (another file shown, tab dropped); `null` while the mounted editor holds it. */
  text: string | null;
  /** The file as it read when the edits started: a save checks the disk still reads so. */
  base: string;
};

type ActiveEditor = {
  key: string;
  /** Write the file; `auto` (auto-save) skips a file changed on disk instead of asking. */
  save: (auto?: boolean) => Promise<void>;
  getText: () => string;
};

type DraftStore = {
  drafts: Record<string, Draft>;
  /** A file whose editor takes the focus once it shows (a new file, to type in at once). */
  focusNext: string | null;
  /** The mounted editor: saves its file (⌘S, the menu's "保存", auto-save) and reads its text. */
  active: ActiveEditor | null;
  /** The first edit since the file read as `base`. */
  markDirty: (key: string, base: string) => void;
  /** Keep the editor's text when the editor goes away; `null` once an editor shows it again. */
  stash: (key: string, text: string | null) => void;
  /** Written as `text`: gone when nothing was typed since, else the new starting point. */
  saved: (key: string, text: string, typedSince: boolean) => void;
  /** Discarded. */
  clear: (key: string) => void;
  setActive: (active: ActiveEditor | null) => void;
  /** A file or folder was renamed: drafts of the files in it follow. */
  movePath: (worktree: string, from: string, to: string) => void;
  /** Files or folders were deleted: their drafts go. */
  dropPaths: (worktree: string, paths: string[]) => void;
};

/**
 * Unsaved edits, in memory only: they are lost when the window closes (it
 * asks first). Saving writes the file; the change stream then refreshes the
 * views like any other change.
 */
export const useDraftStore = create<DraftStore>()((set, get) => {
  const without = (key: string) => {
    const { [key]: _, ...rest } = get().drafts;
    return rest;
  };
  return {
    drafts: {},
    focusNext: null,
    active: null,
    markDirty: (key, base) => {
      if (!(key in get().drafts)) set({ drafts: { ...get().drafts, [key]: { text: null, base } } });
    },
    stash: (key, text) => {
      const draft = get().drafts[key];
      if (draft) set({ drafts: { ...get().drafts, [key]: { ...draft, text } } });
    },
    saved: (key, text, typedSince) => {
      const draft = get().drafts[key];
      if (!draft) return;
      set({ drafts: typedSince ? { ...get().drafts, [key]: { ...draft, base: text } } : without(key) });
    },
    clear: (key) => {
      if (key in get().drafts) set({ drafts: without(key) });
    },
    setActive: (active) => set({ active }),
    movePath: (worktree, from, to) => {
      const prefix = draftKey(worktree, "");
      const { drafts, active } = get();
      let changed = false;
      const next: Record<string, Draft> = {};
      for (const [key, draft] of Object.entries(drafts)) {
        const path = key.slice(prefix.length);
        if (!key.startsWith(prefix) || !isUnder(path, from)) {
          next[key] = draft;
          continue;
        }
        changed = true;
        // the mounted editor's edits: keep their text, the editor for the new path shows it
        const text = draft.text ?? (active?.key === key ? active.getText() : null);
        next[draftKey(worktree, movedPath(path, from, to))] = { ...draft, text };
      }
      if (changed) set({ drafts: next });
    },
    dropPaths: (worktree, paths) => {
      const prefix = draftKey(worktree, "");
      const gone = (key: string) => key.startsWith(prefix) && paths.some((p) => isUnder(key.slice(prefix.length), p));
      const drafts = get().drafts;
      if (!Object.keys(drafts).some(gone)) return;
      set({ drafts: Object.fromEntries(Object.entries(drafts).filter(([key]) => !gone(key))) });
    },
  };
});

/** Whether a worktree file has unsaved edits. */
export const useIsDirty = (worktree: string | null, path: string) =>
  useDraftStore((s) => !!worktree && draftKey(worktree, path) in s.drafts);

/**
 * Before closing files: when some have unsaved edits, ask whether to discard
 * them; `true` when closing may go on (and their drafts are dropped). With
 * auto-save on, the shown file is not asked about: its editor saves it as it
 * goes away (and keeps it as a draft if the disk changed meanwhile).
 */
export async function confirmDiscard(worktree: string, paths: string[]): Promise<boolean> {
  const { drafts, active, clear } = useDraftStore.getState();
  const autoSave = usePreferences.getState().autoSave !== "off";
  const dirty = paths.filter((p) => {
    const key = draftKey(worktree, p);
    return key in drafts && !(autoSave && active?.key === key);
  });
  if (!dirty.length) return true;
  const names = dirty.map((p) => p.split("/").pop()).join("、");
  const ok = await askUser(`${names} 有未保存的修改，关闭后会丢失。`, {
    title: "放弃未保存的修改？",
    kind: "warning",
    okLabel: "放弃修改",
    cancelLabel: "取消",
  });
  if (ok) for (const p of dirty) clear(draftKey(worktree, p));
  return ok;
}

/**
 * Closing the window with unsaved edits asks first; with auto-save on, the
 * shown file is saved first. (Quitting the app with ⌘Q does not ask: the
 * drafts are lost.)
 */
export function useGuardWindowClose() {
  useEffect(() => {
    const win = getCurrentWindow();
    const stop = win.onCloseRequested(async (event) => {
      if (!Object.keys(useDraftStore.getState().drafts).length) return;
      event.preventDefault();
      const { active } = useDraftStore.getState();
      if (active && usePreferences.getState().autoSave !== "off") await active.save(true);
      const count = Object.keys(useDraftStore.getState().drafts).length;
      const ok =
        !count ||
        (await askUser(`有 ${count} 个文件的修改还没保存，关闭窗口后会丢失。`, {
          title: "放弃未保存的修改？",
          kind: "warning",
          okLabel: "放弃并关闭",
          cancelLabel: "取消",
        }));
      if (!ok) return;
      useDraftStore.setState({ drafts: {} });
      void win.close();
    });
    return () => void stop.then((unlisten) => unlisten());
  }, []);
}
