import { create } from "zustand";

import { api, type FontFamily } from "@/api";

/** A font family installed on this machine. */
export type LocalFamily = FontFamily;

/** - idle: not read yet; loading / loaded / failed */
export type LocalFontsStatus = "idle" | "loading" | "loaded" | "failed";

type LocalFontsStore = {
  status: LocalFontsStatus;
  families: LocalFamily[];
  /** Read the list, once per run (the app reads the system's fonts). */
  load: () => void;
};

/** The machine's installed fonts, read by the app when a font list first opens. Not saved. */
export const useLocalFonts = create<LocalFontsStore>()((set, get) => ({
  status: "idle",
  families: [],
  load: () => {
    if (get().status === "loading" || get().status === "loaded") return;
    set({ status: "loading" });
    api
      .fonts()
      .then((families) =>
        set({
          status: "loaded",
          families: [...families].sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
        }),
      )
      .catch(() => set({ status: "failed" }));
  },
}));
