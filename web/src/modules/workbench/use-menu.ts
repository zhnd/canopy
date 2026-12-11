"use client";

import { useEffect, useEffectEvent } from "react";

import { api } from "@/api";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";
import { useSettingsStore } from "@/modules/settings/settings-store";

import { useAddProject } from "./hooks/use-add-project";
import { useLivePause } from "./live-pause-store";
import { useGoTo } from "./navigation";
import { useWorktree } from "./worktree";

/**
 * The menu bar's page commands (`windows.rs` sends them to the focused
 * window): quick open (⌘P), open a project from the folder dialog (⌘O),
 * settings (⌘,) and pausing or resuming live updates. The page has no
 * buttons for them.
 */
export function useMenu() {
  const { worktree } = useWorktree();
  const goTo = useGoTo();
  const adder = useAddProject((p) => goTo({ project: p.id }));

  const run = useEffectEvent((id: string) => {
    if (id === "settings") useSettingsStore.getState().show();
    else if (id === "open-project") adder.actions.find((a) => a.key === "pick" && !a.disabled)?.run();
    else if (!worktree) return;
    else if (id === "quick-open") useQuickOpenStore.getState().show();
    else if (id === "toggle-live") {
      const live = useLivePause.getState();
      if (live.paused) live.resume();
      else live.pause();
    }
  });

  useEffect(() => {
    const stop = api.onMenu(run);
    return () => void stop.then((unlisten) => unlisten());
  }, []);
}
