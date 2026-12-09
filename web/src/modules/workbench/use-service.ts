import { QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocationStore } from "@/lib/state/location";
import { usePreferences } from "@/lib/state/preferences";
import { useHydrated } from "@/lib/state/storage";
import { useEditorStore } from "@/modules/files/editor-store";
import { useGitViewStore } from "@/modules/git/git-view-store";
import { useSearchStore } from "@/modules/search/search-store";

import { useProjects } from "./projects-store";
import { useSession } from "./session-store";
import { useWorktreeTabs } from "./worktree-tabs-store";

export function useService() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Freshness comes from the SSE stream (events.ts), not polling.
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  // The saved stores load from IndexedDB asynchronously: render once they
  // all have, so nothing flashes its defaults first (zustand docs, "useHydration").
  const preferences = useHydrated(usePreferences);
  const projects = useHydrated(useProjects);
  const session = useHydrated(useSession);
  const editor = useHydrated(useEditorStore);
  const gitView = useHydrated(useGitViewStore);
  const search = useHydrated(useSearchStore);
  const worktreeTabs = useHydrated(useWorktreeTabs);
  const location = useHydrated(useLocationStore);
  const hydrated = !!(preferences && projects && session && editor && gitView && search && worktreeTabs && location);
  return { client, hydrated };
}
