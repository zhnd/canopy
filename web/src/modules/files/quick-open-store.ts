import { create } from "zustand";

type QuickOpenStore = {
  open: boolean;
  /** Prefill, e.g. ":" for Go to Line (⌃G). */
  prefill: string | undefined;
  show: (prefill?: string) => void;
  setOpen: (open: boolean) => void;
};

/** Quick open (⌘P, ⌃G). */
export const useQuickOpenStore = create<QuickOpenStore>()((set) => ({
  open: false,
  prefill: undefined,
  show: (prefill) => set({ open: true, prefill }),
  setOpen: (open) => set({ open }),
}));
