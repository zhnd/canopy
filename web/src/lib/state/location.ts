"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** A parameter's new value; `null` (or "") removes it. */
export type LocationChanges = Record<string, string | null | undefined>;

type LocationStore = {
  /**
   * What this window shows besides the view (the route): the project, the
   * worktree, the open file, the commit in the dialog, ... Each module owns
   * its names and reads them through its own hook.
   */
  params: Record<string, string>;
  /** Change some parameters, keeping the others. */
  apply: (changes: LocationChanges) => void;
  /** Replace every parameter (switching worktree, restoring a saved page). */
  replaceAll: (params: Record<string, string>) => void;
};

/**
 * Where this window is, kept out of the address bar: the address shows only
 * the view. Saved in sessionStorage, which belongs to one browser tab, so a
 * reload keeps the place and two tabs can look at different worktrees. A
 * new tab starts from the last place saved in IndexedDB (the workbench's
 * session store).
 */
export const useLocationStore = create<LocationStore>()(
  persist(
    (set, get) => ({
      params: {},
      apply: (changes) => {
        const next = applyChanges(get().params, changes);
        if (next) set({ params: next });
      },
      replaceAll: (params) => set({ params }),
    }),
    { name: "canopy-location", version: 1, storage: createJSONStorage(() => sessionStorage) },
  ),
);

/** The parameters with some changed, or null when nothing changes. */
function applyChanges(params: Record<string, string>, changes: LocationChanges): Record<string, string> | null {
  let next: Record<string, string> | null = null;
  for (const [name, value] of Object.entries(changes)) {
    const current = params[name];
    if (value == null || value === "") {
      if (current === undefined) continue;
      next ??= { ...params };
      delete next[name];
    } else if (current !== value) {
      next ??= { ...params };
      next[name] = value;
    }
  }
  return next;
}

/** One parameter of this window's location; re-renders only when it changes. */
export const useLocationParam = (name: string): string | null => useLocationStore((s) => s.params[name] ?? null);

/** A route and parameters as one string, the form saved pages are kept in. */
export function locationString(route: string, params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString();
  return query ? `${route}?${query}` : route;
}

function parseLocation(saved: string): { route: string; params: Record<string, string> } {
  const [route, query = ""] = saved.split("?");
  return { route: route || "/", params: Object.fromEntries(new URLSearchParams(query)) };
}

/**
 * Go somewhere: change some parameters and, when given, switch to another
 * view. A view switch is a history entry, so browser back returns to the
 * previous view; parameter changes are not.
 */
export function useNavigate() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (changes: LocationChanges, route: string = pathname) => {
      useLocationStore.getState().apply(changes);
      if (route !== pathname) router.push(route, { scroll: false });
    },
    [router, pathname],
  );
}

/** Go to a saved location (see `locationString`), replacing every parameter. */
export function useOpenLocation() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (saved: string, history: "push" | "replace" = "push") => {
      const { route, params } = parseLocation(saved);
      useLocationStore.getState().replaceAll(params);
      if (route !== pathname) router[history](route, { scroll: false });
    },
    [router, pathname],
  );
}
