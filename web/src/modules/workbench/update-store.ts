import { useEffect } from "react";
import { create } from "zustand";

import { api, type UpdateState } from "@/api";

type UpdateStore = {
  /** The next version, as the app reports it. */
  update: UpdateState;
  setUpdate: (update: UpdateState) => void;
};

/**
 * Where the next version is. The app looks for it and downloads it on its
 * own (`updates.rs`); the activity bar shows it once downloaded. Not saved.
 */
export const useUpdate = create<UpdateStore>()((set) => ({
  update: { state: "idle" },
  setUpdate: (update) => set({ update }),
}));

/** Follow the app's update state: once now, then each change. */
export function useFollowUpdates() {
  const setUpdate = useUpdate((s) => s.setUpdate);
  useEffect(() => {
    const stop = api.onUpdateState(setUpdate);
    void api.updateState().then(setUpdate);
    return () => void stop.then((unlisten) => unlisten());
  }, [setUpdate]);
}
