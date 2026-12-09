"use client";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";

import { ISLAND } from "./constants";
import type { PanelsProps } from "./types";
import { useService } from "./use-service";

export { ISLAND } from "./constants";

/**
 * A view's two islands: the side bar (resizable, collapsible) and the main
 * area. Every view page renders one. The width is saved with the layout;
 * whether the side bar shows follows `useSideBar`.
 */
export function Panels({ side, main, mainLabel }: PanelsProps) {
  const { layout, panel, setCollapsed } = useService();

  return (
    <ResizablePanelGroup className="min-w-0 flex-1" {...layout}>
      <ResizablePanel
        id="side"
        panelRef={panel}
        collapsible
        collapsedSize="0px"
        defaultSize="320px"
        minSize="220px"
        maxSize="50%"
        groupResizeBehavior="preserve-pixel-size"
        // a drag (or the saved layout) collapsing or opening it tells the store
        onResize={(size) => setCollapsed(size.inPixels === 0)}
      >
        <section className={cn(ISLAND, "mr-1.5")} aria-label="导航">
          {side}
        </section>
      </ResizablePanel>
      {/* shadcn's handle without its line: the gap between the islands is enough */}
      <ResizableHandle className="bg-transparent" />
      <ResizablePanel id="editor" minSize="360px">
        <section className={cn(ISLAND, "ml-1.5")} aria-label={mainLabel}>
          {main}
        </section>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
