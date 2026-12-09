import { create } from "zustand";

type SideBarStore = {
  /** Whether the side bar is hidden (its width is saved with the panel layout, not here). */
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  show: () => void;
  toggle: () => void;
};

/**
 * The side bar's visibility, for everything that shows or hides it: the
 * activity bar, ⌘B, "file history". `Panels` keeps the panel in step with it
 * and reports drags back, so there is no panel ref to pass around.
 */
export const useSideBar = create<SideBarStore>()((set, get) => ({
  collapsed: false,
  setCollapsed: (collapsed) => {
    if (get().collapsed !== collapsed) set({ collapsed });
  },
  show: () => get().setCollapsed(false),
  toggle: () => get().setCollapsed(!get().collapsed),
}));
