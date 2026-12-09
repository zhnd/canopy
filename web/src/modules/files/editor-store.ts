import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { storage } from "@/lib/state/storage";
import { type ByWorktree, patchWorktree } from "@/lib/state/worktrees";

/** An editor tab; the one preview tab is replaced by the next file opened (VS Code). */
export type Tab = { path: string; preview: boolean };

type EditorState = { tabs: Tab[]; recent: string[] };

const INITIAL: EditorState = { tabs: [], recent: [] };
const MAX_TABS = 12;
const MAX_RECENT = 8;

type EditorStore = {
  byWt: ByWorktree<EditorState>;
  /** A file became active: give it a tab (the preview slot unless already open) and a recent entry. */
  show: (wt: string, path: string) => void;
  /** Keep a tab open (double-click in the tree or on the tab). */
  pin: (wt: string, path: string) => void;
  close: (wt: string, path: string) => void;
  closeOthers: (wt: string, path: string) => void;
  closeAll: (wt: string) => void;
};

/**
 * Open tabs and recent files of each worktree. Tabs follow VS Code's preview
 * model: opening a file (a single click in the tree, a search hit, a jump)
 * shows it in the one preview tab, replacing the previous preview;
 * double-clicking pins it.
 */
export const useEditorStore = create<EditorStore>()(
  persist(
    (set, get) => {
      // every `set` is a storage write: only call it when something changed
      const update = (wt: string, patch: (e: EditorState) => Partial<EditorState>) => {
        const byWt = patchWorktree(get().byWt, wt, INITIAL, patch);
        if (byWt) set({ byWt });
      };
      return {
        byWt: {},
        show: (wt, path) =>
          update(wt, (e) => {
            const patch: Partial<EditorState> = {};
            if (!e.tabs.some((t) => t.path === path)) {
              const previewAt = e.tabs.findIndex((t) => t.preview);
              const tabs =
                previewAt >= 0
                  ? e.tabs.map((t, i) => (i === previewAt ? { path, preview: true } : t))
                  : [...e.tabs, { path, preview: true }];
              while (tabs.length > MAX_TABS) tabs.splice(tabs[0].path === path ? 1 : 0, 1);
              patch.tabs = tabs;
            }
            if (e.recent[0] !== path) patch.recent = [path, ...e.recent.filter((p) => p !== path)].slice(0, MAX_RECENT);
            return patch;
          }),
        pin: (wt, path) =>
          update(wt, (e) => ({
            tabs: e.tabs.map((t) => (t.path === path && t.preview ? { ...t, preview: false } : t)),
          })),
        close: (wt, path) => update(wt, (e) => ({ tabs: e.tabs.filter((t) => t.path !== path) })),
        closeOthers: (wt, path) => update(wt, (e) => ({ tabs: e.tabs.filter((t) => t.path === path) })),
        closeAll: (wt) => update(wt, () => ({ tabs: [] })),
      };
    },
    { name: "editor", version: 1, storage },
  ),
);

/** Tabs and recent files of a worktree, with the active file kept in a tab. */
export function useEditorTabs(wt: string | null, active: string | null) {
  const tabs = useEditorStore((s) => (wt && s.byWt[wt]?.tabs) || INITIAL.tabs);
  const recent = useEditorStore((s) => (wt && s.byWt[wt]?.recent) || INITIAL.recent);

  const show = useEditorStore((s) => s.show);
  const pin = useEditorStore((s) => s.pin);
  const close = useEditorStore((s) => s.close);
  const closeOthers = useEditorStore((s) => s.closeOthers);
  const closeAll = useEditorStore((s) => s.closeAll);

  useEffect(() => {
    if (wt && active) show(wt, active);
  }, [wt, active, show]);

  return {
    tabs,
    recent,
    pin: (path: string) => wt && pin(wt, path),
    /** Close a tab; returns the tab to activate if it was the active one (null = none left). */
    close: (path: string): string | null | undefined => {
      const i = tabs.findIndex((t) => t.path === path);
      if (!wt || i < 0) return undefined;
      close(wt, path);
      const rest = tabs.filter((t) => t.path !== path);
      return path === active ? (rest[Math.min(i, rest.length - 1)]?.path ?? null) : undefined;
    },
    closeOthers: (path: string) => wt && closeOthers(wt, path),
    closeAll: () => wt && closeAll(wt),
  };
}
