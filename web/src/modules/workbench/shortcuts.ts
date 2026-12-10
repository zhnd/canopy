"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useNavigate } from "@/lib/state/location";
import { usePreferences } from "@/lib/state/preferences";
import { useFileParams } from "@/modules/files/navigation";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";
import { focusSearch } from "@/modules/search/search-store";
import { useSettingsStore } from "@/modules/settings/settings-store";

import { useSideBar } from "./side-bar-store";
import { useWorktree } from "./worktree";

/**
 * Global shortcuts, VS Code bindings where the browser lets us have them.
 * ⌘F belongs to the code views (each opens its own find panel), F7 to diffs,
 * ⌥↓ / ⌥↑ to the change review. ⌘, opens the settings, ⌘⇧P the command palette.
 */
export function useGlobalShortcuts() {
  const pathname = usePathname();
  const navigate = useNavigate();
  const { worktree } = useWorktree();
  const { path } = useFileParams();
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const toggleBlame = usePreferences((s) => s.toggleBlame);
  const showQuickOpen = useQuickOpenStore((s) => s.show);
  const showSideBar = useSideBar((s) => s.show);
  const toggleSideBar = useSideBar((s) => s.toggle);
  const showSettings = useSettingsStore((s) => s.show);

  useEffect(() => {
    /** Show a view and the side bar; the search box selects itself when it appears. */
    const showView = (route: string) => {
      showSideBar();
      if (route !== pathname) navigate({}, route);
      else if (route === "/search") focusSearch();
    };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      // ⌥Z: toggle word wrap (e.code: ⌥Z types "Ω" on macOS)
      if (e.altKey && !mod && e.code === "KeyZ") {
        e.preventDefault();
        toggleWrap();
        return;
      }
      // ⌥B: toggle file blame (GitLens)
      if (e.altKey && !mod && e.code === "KeyB") {
        e.preventDefault();
        toggleBlame();
        return;
      }
      // ⌘,: settings, also without a worktree
      if (mod && !e.altKey && !e.shiftKey && e.key === ",") {
        e.preventDefault();
        showSettings();
        return;
      }
      // ⌃G: go to line in the open file
      if (e.ctrlKey && !e.metaKey && !e.shiftKey && key === "g" && worktree && path) {
        e.preventDefault();
        showQuickOpen(":");
        return;
      }
      if (!mod || e.altKey || !worktree) return;
      if (key === "p") {
        // ⌘⇧P: the command palette, which is quick open with ">"
        e.preventDefault();
        showQuickOpen(e.shiftKey ? ">" : undefined);
      } else if (key === "f" && e.shiftKey) {
        e.preventDefault();
        showView("/search");
      } else if (key === "e" && e.shiftKey) {
        e.preventDefault();
        showView("/");
      } else if (key === "g" && e.shiftKey && e.ctrlKey) {
        e.preventDefault();
        showView("/changes");
      } else if (key === "b" && !e.shiftKey) {
        e.preventDefault();
        toggleSideBar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    pathname,
    navigate,
    worktree,
    path,
    toggleWrap,
    toggleBlame,
    showQuickOpen,
    showSideBar,
    toggleSideBar,
    showSettings,
  ]);
}
