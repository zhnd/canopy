import { useEffect, useRef } from "react";
import { type PanelImperativeHandle, useDefaultLayout } from "react-resizable-panels";

import { layoutStorage } from "@/lib/state/preferences";

import { useSideBar } from "../../side-bar-store";

export function useService() {
  const layout = useDefaultLayout({ id: "workbench", storage: layoutStorage, onlySaveAfterUserInteractions: true });
  const panel = useRef<PanelImperativeHandle | null>(null);
  const collapsed = useSideBar((s) => s.collapsed);
  const setCollapsed = useSideBar((s) => s.setCollapsed);

  // the store asks, the panel follows
  useEffect(() => {
    const p = panel.current;
    if (!p || p.isCollapsed() === collapsed) return;
    if (collapsed) p.collapse();
    else p.expand();
  }, [collapsed]);

  return { layout, panel, setCollapsed };
}
