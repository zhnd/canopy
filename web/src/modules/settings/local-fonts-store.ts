import { create } from "zustand";

import { isMonospace } from "@/lib/fonts";

/** A font family installed on this machine. */
export type LocalFamily = { name: string; mono: boolean };

/**
 * - unsupported: the browser has no Local Font Access (Safari, Firefox)
 * - unknown: not asked yet
 * - prompt: allowed only after the user asks (a click, then the browser's prompt)
 * - loading / granted / denied
 */
export type LocalFontsStatus = "unsupported" | "unknown" | "prompt" | "loading" | "granted" | "denied";

type FontData = { family: string };
type LocalFontAccess = { queryLocalFonts?: () => Promise<FontData[]> };

type LocalFontsStore = {
  status: LocalFontsStatus;
  families: LocalFamily[];
  /** See whether the list may be read without asking, and read it if so. Once per page. */
  check: () => void;
  /** Read the list, asking for permission when needed. Call it from a click: the prompt needs one. */
  load: () => void;
};

/**
 * The machine's installed fonts (Local Font Access, `queryLocalFonts()`).
 * Browsers hide them from pages unless the user allows it once; the choice is
 * remembered per address, so later the list loads without asking. Not saved:
 * it is read again on each page load.
 */
export const useLocalFonts = create<LocalFontsStore>()((set, get) => ({
  status: "unknown",
  families: [],
  check: () => {
    if (get().status !== "unknown") return;
    const query = (window as LocalFontAccess).queryLocalFonts;
    if (!query) return set({ status: "unsupported" });
    set({ status: "prompt" });
    navigator.permissions
      // "local-fonts" is not in TypeScript's PermissionName yet
      .query({ name: "local-fonts" as PermissionName })
      .then((p) => {
        if (p.state === "granted") get().load();
        else if (p.state === "denied") set({ status: "denied" });
      })
      .catch(() => {});
  },
  load: () => {
    const query = (window as LocalFontAccess).queryLocalFonts;
    if (!query || get().status === "loading" || get().status === "granted") return;
    set({ status: "loading" });
    // called before any await: the browser asks only within the click that started it
    query()
      .then((fonts) => {
        const names = [...new Set(fonts.map((f) => f.family))]
          // hidden system fonts (".SF NS") are not meant for pages
          .filter((n) => n && !n.startsWith("."))
          .sort((a, b) => a.localeCompare(b, "zh-CN"));
        set({ status: "granted", families: names.map((name) => ({ name, mono: isMonospace(name) })) });
      })
      .catch(() => set({ status: "denied" }));
  },
}));
