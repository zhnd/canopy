"use client";

import { QueryClientProvider } from "@tanstack/react-query";

import { HighlightProvider } from "@/lib/highlight";

import { Shell } from "./components/shell";
import type { WorkbenchProps } from "./types";
import { useService } from "./use-service";

/**
 * The layout of every view (app/(workbench)/layout.tsx): providers, then,
 * once the saved stores have loaded, the shell around the view page.
 */
export function Workbench({ children }: WorkbenchProps) {
  const { client, hydrated } = useService();
  if (!hydrated) return null;
  return (
    <QueryClientProvider client={client}>
      <HighlightProvider>
        <Shell>{children}</Shell>
      </HighlightProvider>
    </QueryClientProvider>
  );
}
