import { createStore, del, get, set } from "idb-keyval";
import { useEffect, useState } from "react";
import type { Mutate, StoreApi } from "zustand";
import { createJSONStorage, type StateStorage } from "zustand/middleware";

/**
 * Where the persisted stores live: IndexedDB database `canopy`, table
 * `state`. Each store is one record in that table, keyed by the store's
 * `name`, holding its JSON (zustand `persist` + `createJSONStorage`, as in
 * the zustand docs' custom storage example). Nothing goes to the user's disk
 * through the daemon.
 */

// opened on first use: importing this module (as the build does) must not touch IndexedDB
let opened: ReturnType<typeof createStore> | null = null;
const table = () => (opened ??= createStore("canopy", "state"));

export const indexedDbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name, table())) ?? null,
  setItem: async (name, value) => {
    await set(name, value, table());
  },
  removeItem: async (name) => {
    await del(name, table());
  },
};

export const storage = createJSONStorage(() => indexedDbStorage);

type PersistedStore<T> = Mutate<StoreApi<T>, [["zustand/persist", unknown]]>;

/**
 * Storage for a store shared by every window: after a window saves the
 * record it tells the others, which re-read it. Without this each window
 * keeps the copy it loaded, and its next write (persist writes the whole
 * record) undoes what another window saved meanwhile. Call `listen` with
 * the store once it is created.
 */
export function sharedStorage(name: string) {
  const channel = new BroadcastChannel(`canopy-${name}`);
  return {
    storage: createJSONStorage(() => ({
      ...indexedDbStorage,
      setItem: async (key: string, value: string) => {
        await indexedDbStorage.setItem(key, value);
        channel.postMessage(key);
      },
    })),
    listen: <T>(store: PersistedStore<T>) => {
      channel.onmessage = () => void store.persist.rehydrate();
    },
  };
}

/**
 * Whether a store has loaded its record the first time (the zustand docs'
 * `useHydration`). IndexedDB is asynchronous, so a store is not hydrated at
 * the first render. Later re-reads (settings changed in another window) must
 * not unmount the app, so there is no `onHydrate`.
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
