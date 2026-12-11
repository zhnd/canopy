import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useEffect, useState } from "react";
import type { Mutate, StoreApi } from "zustand";
import { createJSONStorage, type StateStorage } from "zustand/middleware";

import { call } from "@/api/client";

/**
 * Where the persisted stores live: the app's data folder, one JSON file per
 * store, named after the store's `name` and holding its JSON (zustand
 * `persist` + `createJSONStorage`, as in the zustand docs' custom storage
 * example). The app reads them all at start and writes a store shortly
 * after it changes (crates/canopy/src/state.rs).
 */

// one call at start for every store, made on first use: importing this module (as the build does) calls nothing
let saved: Promise<Record<string, string>> | null = null;
const loadAll = () => {
  saved ??= call<Record<string, string>>("state_load");
  return saved;
};
const loaded = new Set<string>();

const appStorage: StateStorage = {
  getItem: async (name) => {
    const all = await loadAll();
    if (!loaded.has(name)) {
      loaded.add(name);
      return all[name] ?? null;
    }
    // read again (another window saved it): what the app holds now
    return call<string | null>("state_get", { name });
  },
  setItem: (name, value) => call<void>("state_set", { name, value }),
  removeItem: (name) => call<void>("state_remove", { name }),
};

// the static export renders the pages once at build time, outside the app: no storage there (zustand skips it)
export const storage = createJSONStorage(() => {
  if (typeof window === "undefined") throw new Error("no saved state outside the app");
  return appStorage;
});

type PersistedStore<T> = Mutate<StoreApi<T>, [["zustand/persist", unknown]]>;

/** The app tells every window when one saves a store (state.rs `StateChanged`). */
type StateChanged = { name: string; source: string };

/**
 * Storage for a store shared by every window: after a window saves the
 * store, the others read it again. Without this each window keeps the copy
 * it loaded, and its next write (persist writes the whole store) undoes what
 * another window saved meanwhile. Call `listen` with the store once it is
 * created.
 */
export function sharedStorage(name: string) {
  return {
    storage,
    listen: <T>(store: PersistedStore<T>) => {
      if (typeof window === "undefined") return;
      const self = getCurrentWebview().label;
      void listen<StateChanged>("state-changed", ({ payload }) => {
        if (payload.name === name && payload.source !== self) void store.persist.rehydrate();
      });
    },
  };
}

/**
 * Whether a store has loaded its saved state the first time (the zustand
 * docs' `useHydration`). Loading is asynchronous, so a store is not hydrated
 * at the first render. Later re-reads (settings changed in another window)
 * must not unmount the app, so there is no `onHydrate`.
 */
export function useHydrated<T>(store: PersistedStore<T>) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsubFinish = store.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(store.persist.hasHydrated());
    return unsubFinish;
  }, [store]);
  return hydrated;
}
