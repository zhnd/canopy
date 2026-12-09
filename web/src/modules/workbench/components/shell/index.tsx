"use client";

import dynamic from "next/dynamic";

import { cn } from "@/lib/utils";

import { ActivityBar } from "../activity-bar";
import { EmptyWorkspace } from "../empty-workspace";
import { ISLAND } from "../panels/constants";
import { ServerWaiting } from "../server-waiting";
import { StatusBar } from "../status-bar";
import { TitleBar } from "../title-bar";
import type { ShellProps } from "./types";
import { useService } from "./use-service";

// What opens over the views loads when first needed; `ssr: false` gives each
// its own Suspense boundary, so loading one never blanks the page around it.
const GitDetailDialog = dynamic(
  () => import("@/modules/git/components/git-detail-dialog").then((m) => m.GitDetailDialog),
  { ssr: false },
);
const QuickOpen = dynamic(() => import("@/modules/files/components/quick-open").then((m) => m.QuickOpen), {
  ssr: false,
});
const DefinitionPicker = dynamic(
  () => import("@/modules/files/components/definition-picker").then((m) => m.DefinitionPicker),
  { ssr: false },
);

/**
 * Title bar, activity bar, status bar and what opens over the views. The
 * view itself (the page) reads the URL and its data on its own. Nothing
 * renders before the saved projects are registered with the server: until
 * then it refuses every request about their worktrees.
 */
export function Shell({ children }: ShellProps) {
  const { worktree, projects, onProject, quickOpenLoaded, definition, ready, waiting, error } = useService();
  if (!ready) return waiting ? <ServerWaiting error={error} /> : null;

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <TitleBar />
      <div className="flex min-h-0 flex-1 pr-2.5">
        {worktree ? (
          <>
            <ActivityBar />
            {children}
          </>
        ) : (
          <div className="flex min-h-0 flex-1 pl-2.5">
            <section className={cn(ISLAND, "flex-1")}>
              <EmptyWorkspace projects={projects} onProject={onProject} />
            </section>
          </div>
        )}
      </div>
      <GitDetailDialog />
      <StatusBar />
      {worktree && quickOpenLoaded && <QuickOpen />}
      {definition && <DefinitionPicker />}
    </div>
  );
}
