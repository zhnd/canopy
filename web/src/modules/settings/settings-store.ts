import { create } from "zustand";

import type { SectionId } from "./constants";

type SettingsStore = {
  open: boolean;
  /** The section the dialog shows; kept while it is closed, so it reopens where it was. */
  section: SectionId;
  /** Open the dialog, at a section if given (⌘, and the title bar's gear). */
  show: (section?: SectionId) => void;
  setOpen: (open: boolean) => void;
  setSection: (section: SectionId) => void;
};

/** The settings dialog. Not saved: the settings themselves are in `lib/state/preferences.ts`. */
export const useSettingsStore = create<SettingsStore>()((set) => ({
  open: false,
  section: "appearance",
  show: (section) => set((s) => ({ open: true, section: section ?? s.section })),
  setOpen: (open) => set({ open }),
  setSection: (section) => set({ section }),
}));
