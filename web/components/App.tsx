"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { Fragment, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, type Change, type ChangeKind, keys, type Worktree } from "@/lib/api";
import { useWorktreeEvents } from "@/lib/events";
import { HighlightProvider } from "@/lib/highlight";
import { definitionPattern, isIdentifier, looksLikeSpecifier, resolveImport } from "@/lib/jump";
import { navigate, type Selection, useSelection, type View } from "@/lib/selection";
import { cn } from "@/lib/utils";
import { useEditorStore, useEditorTabs } from "@/lib/state/editor";
import { updateGitView, useGitViewStore } from "@/lib/state/git-view";
import { useLineBlame } from "@/lib/state/line-blame";
import { layoutStorage, usePreferences } from "@/lib/state/preferences";
import { loadProjects, useProjects } from "@/lib/state/projects";
import { updateSearch, useSearchStore } from "@/lib/state/search";
import { savedPage, useSession } from "@/lib/state/session";
import { useHydrated } from "@/lib/state/storage";

import { ActivityBar } from "@/components/shell/ActivityBar";
import { StatusBar } from "@/components/shell/StatusBar";
import { TitleBar } from "@/components/shell/TitleBar";
import { EditorTabs } from "@/components/shell/EditorTabs";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { type PanelImperativeHandle, useDefaultLayout } from "react-resizable-panels";

import type { DefinitionCandidate } from "./DefinitionPicker";
import { type ExplorerActions, FileTreePane } from "./FileTreePane";
import { GitMainArea, GitMainSwitch } from "./GitMain";
import type { RowActions } from "./GitPane";
import { SearchPane } from "./SearchPane";
import { CodeViewer, DiffViewer, type EditorEnv, type TokenJump, type ViewerHandle } from "./Viewer";

// First screen: explorer + code (static imports above). Everything else loads
// when first shown, so opening the page parses and runs less code. (The app
// itself is client-only, see app/page.tsx, so no ssr option is needed.)
const ChangesPane = dynamic(() => import("./ChangesPane").then((m) => m.ChangesPane));
const ChangeReview = dynamic(() => import("./ChangeReview").then((m) => m.ChangeReview));
const GitPane = dynamic(() => import("./GitPane").then((m) => m.GitPane));
const GraphView = dynamic(() => import("./GraphView").then((m) => m.GraphView));
const CompareView = dynamic(() => import("./CompareView").then((m) => m.CompareView));
const CommitView = dynamic(() => import("./CommitView").then((m) => m.CommitView));
const CommitFileDiff = dynamic(() => import("./CommitView").then((m) => m.CommitFileDiff));
const CompareFileDiff = dynamic(() => import("./CommitView").then((m) => m.CompareFileDiff));
const RevisionView = dynamic(() => import("./CommitView").then((m) => m.RevisionView));
const QuickOpen = dynamic(() => import("./QuickOpen").then((m) => m.QuickOpen));
const DefinitionPicker = dynamic(() => import("./DefinitionPicker").then((m) => m.DefinitionPicker));

export function App() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Freshness comes from the SSE stream (lib/events.ts), not polling.
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );
  // The saved stores load from IndexedDB asynchronously: render once they
  // all have, so nothing flashes its defaults first (zustand docs, "useHydration").
  const preferences = useHydrated(usePreferences);
  const projects = useHydrated(useProjects);
  const session = useHydrated(useSession);
  const editor = useHydrated(useEditorStore);
  const gitView = useHydrated(useGitViewStore);
  const search = useHydrated(useSearchStore);
  if (!(preferences && projects && session && editor && gitView && search)) return null;
  return (
    <QueryClientProvider client={client}>
      <HighlightProvider>
        <Workbench />
      </HighlightProvider>
    </QueryClientProvider>
  );
}

function Workbench() {
  const qc = useQueryClient();
  const [sel, update] = useSelection();
  const projects = useQuery({ queryKey: keys.projects, queryFn: ({ signal }) => loadProjects(signal) });
  const worktrees = useQuery({
    queryKey: keys.worktrees(sel.project ?? ""),
    queryFn: ({ signal }) => api.worktrees(sel.project!, signal),
    enabled: !!sel.project,
  });
  const changes = useQuery({
    queryKey: keys.changes(sel.wt ?? ""),
    queryFn: ({ signal }) => api.changes(sel.wt!, signal),
    enabled: !!sel.wt,
  });

  // after the saved projects are registered again, or the server refuses the stream
  useWorktreeEvents(projects.isSuccess ? sel.wt : null);

  // store actions (stable functions); the state itself is read where it is shown
  const remember = useSession((s) => s.remember);
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const toggleBlame = usePreferences((s) => s.toggleBlame);
  const setHoverLine = useLineBlame((s) => s.setHoverLine);

  // Remember where each worktree was, so a reload, a bare URL or switching
  // back to it lands on the same page.
  useEffect(() => {
    if (sel.wt) remember(sel.project, sel.wt, window.location.search);
  }, [sel, remember]);
  /** Switch worktree (or project): back to its saved page, else its start. */
  const goTo = (target: { wt: string } | { project: string }) => {
    const saved = savedPage(target);
    if (saved) return navigate(saved);
    const blank = { path: null, oldPath: null, line: null, lineEnd: null, diff: false, commit: null, cpath: null, compare: null, rev: null, change: null };
    update("wt" in target ? { ...blank, wt: target.wt } : { ...blank, project: target.project, wt: null });
  };

  // Sensible defaults: first project, then its main worktree (not history entries).
  useEffect(() => {
    const list = projects.data;
    if (!list) return;
    if (!sel.project || !list.some((p) => p.id === sel.project)) {
      if (list[0]?.id !== sel.project)
        update({ project: list[0]?.id ?? null, wt: null, path: null, line: null }, { push: false });
    }
  }, [projects.data, sel.project, update]);
  useEffect(() => {
    const list = worktrees.data;
    if (!list || (sel.wt && list.some((w) => w.path === sel.wt))) return;
    const main = list.find((w) => w.is_main && !w.bare) ?? list.find((w) => !w.bare);
    if (main) update({ wt: main.path, path: null, oldPath: null, line: null }, { push: false });
  }, [worktrees.data, sel.wt, update]);

  // ---- navigation ------------------------------------------------------

  const viewer = useRef<ViewerHandle | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  // load the quick open code on first use, then keep it mounted (close animation)
  const [quickOpenLoaded, setQuickOpenLoaded] = useState(false);
  useEffect(() => {
    if (quickOpen) setQuickOpenLoaded(true);
  }, [quickOpen]);
  const [quickPrefill, setQuickPrefill] = useState<string | undefined>(undefined);
  const sidePanel = useRef<PanelImperativeHandle | null>(null);
  // side bar width (and whether it is hidden) survives reloads
  const layout = useDefaultLayout({ id: "workbench", storage: layoutStorage, onlySaveAfterUserInteractions: true });
  // Page state outside the URL (Git tabs, searches, wrap, blame, the hovered
  // line) lives in lib/state stores; the components that show it subscribe
  // there, so changing it does not re-render the workbench.
  const [definition, setDefinition] = useState<{ name: string; candidates: DefinitionCandidate[] | null } | null>(
    null,
  );

  /**
   * Open a file's source (optionally at a line). The diff is one toggle away
   * in the header. From the Git or Changes view this goes back to the
   * explorer so the file is actually shown.
   */
  const open = useCallback(
    (path: string, line: number | null = null) =>
      update({
        // the Git and Changes views own the main area: go back to the explorer
        ...(["git", "changes"].includes(new URLSearchParams(window.location.search).get("view") ?? "")
          ? { view: "files" as const }
          : {}),
        path,
        line,
        lineEnd: null,
        oldPath: null,
        diff: false,
        commit: null,
        cpath: null,
        rev: null,
      }),
    [update],
  );

  const onJump: TokenJump = useCallback(
    async (raw, fromPath) => {
      const wt = sel.wt;
      if (!wt) return;
      const token = raw.trim().replace(/^[\'"`]+|[\'"`;,)]+$/g, "");
      const list = await qc.fetchQuery({ queryKey: keys.paths(wt), queryFn: () => api.paths(wt) });

      if (looksLikeSpecifier(token)) {
        const target = resolveImport(token, fromPath, new Set(list.paths), list.paths);
        if (target) open(target);
        return;
      }
      if (!isIdentifier(token)) return;

      setDefinition({ name: token, candidates: null });
      try {
        const res = await api.search(wt, definitionPattern(token), {
          regex: true,
          case_sensitive: true,
          whole_word: false,
          dir: null,
        });
        const candidates = res.files.flatMap((f) => f.matches.map((m) => ({ path: f.path, line: m.line, text: m.text })));
        if (candidates.length === 1) {
          setDefinition(null);
          open(candidates[0].path, candidates[0].line);
        } else {
          setDefinition({ name: token, candidates: candidates.slice(0, 100) });
        }
      } catch {
        setDefinition({ name: token, candidates: [] });
      }
    },
    [sel.wt, qc, open],
  );

  // Global shortcuts, VS Code bindings where the browser lets us have them.
  // Cmd/Ctrl+F inside the code view is CodeView's own panel.
  useEffect(() => {
    const showView = (view: View) => {
      update({ view }, { push: false });
      sidePanel.current?.expand();
    };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      // ⌥Z: toggle word wrap (e.code: ⌥Z types "Ω" on macOS)
      if (e.altKey && !mod && e.code === "KeyZ") {
        e.preventDefault();
        toggleWrap();
        return;
      }
      // ⌥B: toggle file blame (GitLens)
      if (e.altKey && !mod && e.code === "KeyB") {
        e.preventDefault();
        toggleBlame();
        return;
      }
      // ⌃G: go to line
      if (e.ctrlKey && !e.metaKey && !e.shiftKey && key === "g" && sel.wt && sel.path) {
        e.preventDefault();
        setQuickPrefill(":");
        setQuickOpen(true);
        return;
      }
      if (!mod || e.altKey || !sel.wt) return;
      if (key === "p" && !e.shiftKey) {
        e.preventDefault();
        setQuickPrefill(undefined);
        setQuickOpen(true);
      } else if (key === "f" && e.shiftKey) {
        e.preventDefault();
        showView("search");
        requestAnimationFrame(() => searchInput.current?.select());
      } else if (key === "e" && e.shiftKey) {
        e.preventDefault();
        showView("files");
      } else if (key === "g" && e.shiftKey && e.ctrlKey) {
        e.preventDefault();
        showView("changes");
      } else if (key === "b" && !e.shiftKey) {
        // ⌘B: toggle the side bar
        e.preventDefault();
        const p = sidePanel.current;
        if (p?.isCollapsed()) p.expand();
        else p?.collapse();
      } else if (key === "f" && !e.shiftKey && viewer.current) {
        e.preventDefault();
        viewer.current.openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel.wt, sel.path, update, toggleWrap, toggleBlame]);

  const changeCount = changes.data?.length ?? 0;
  const changed = useMemo(() => new Map((changes.data ?? []).map((c) => [c.path, c.kind])), [changes.data]);
  const currentChange = changes.data?.find((c) => c.path === sel.path);
  const showDiff = showDiffFor(sel, changes.data);
  const currentProject = projects.data?.find((p) => p.id === sel.project);
  const currentWorktree = worktrees.data?.find((w) => w.path === sel.wt);
  const tabs = useEditorTabs(sel.wt, sel.path);

  const [reveal, setReveal] = useState<{ dir: string; n: number } | null>(null);
  const revealDir = (dir: string) => {
    update({ view: "files" }, { push: false });
    setReveal((r) => ({ dir, n: (r?.n ?? 0) + 1 }));
  };
  const selectTab = (path: string) =>
    update({
      path,
      line: null,
      lineEnd: null,
      oldPath: null,
      diff: sel.view === "changes" && changed.has(path),
      commit: null,
      cpath: null,
      rev: null,
    });
  // Git details (a commit, one of its files, a compare file, an old revision)
  // open in a dialog over the workspace, so the list they came from keeps its
  // place; the compare base stays put underneath.
  const openCommit = (sha: string, cpath?: string) => update({ commit: sha, cpath: cpath ?? null, rev: null });
  const openRevision = (sha: string, path: string) => update({ rev: sha, cpath: path, commit: null });
  const closeDetail = () => update({ commit: null, cpath: null, rev: null });
  const compareWith = (ref: string) => {
    updateGitView(sel.wt, { main: "compare" });
    update({ view: "git", compare: ref, compareCommitted: false, cpath: null, commit: null }, { push: false });
  };
  const [lineRange, setLineRange] = useState<{ path: string; start: number; end: number } | null>(null);
  const repoInfo = useQuery({
    queryKey: keys.repo(sel.wt ?? ""),
    queryFn: ({ signal }) => api.repo(sel.wt!, signal),
    enabled: !!sel.wt,
    staleTime: 5 * 60_000,
  });
  const showFileHistory = () => {
    updateGitView(sel.wt, { sideTab: "file" });
    update({ view: "git" }, { push: false });
    sidePanel.current?.expand();
  };
  const gitActions: RowActions = {
    openCommit: (sha) => openCommit(sha),
    openFile: (sha, path) => openCommit(sha, path),
    openWorkingFile: (path) => open(path),
    showFileHistory: (path) => {
      open(path);
      showFileHistory();
    },
    compareWith,
    web: repoInfo.data?.web ?? null,
  };

  const closeTab = (path: string) => {
    const next = tabs.close(path);
    if (next !== undefined) update({ path: next, line: null, oldPath: null, diff: false });
  };

  const explorer: ExplorerActions = {
    open: (path) => open(path),
    pin: tabs.pin,
    openDiff: (path) =>
      update({
        path,
        line: null,
        lineEnd: null,
        diff: true,
        commit: null,
        cpath: null,
        oldPath: changes.data?.find((c) => c.path === path)?.old_path ?? null,
      }),
    findInFolder: (dir) => {
      updateSearch(sel.wt, { dir: dir || null });
      update({ view: "search" }, { push: false });
      requestAnimationFrame(() => searchInput.current?.select());
    },
  };

  const mode = {
    available: !!currentChange,
    diff: showDiff,
    onChange: (diff: boolean) => update({ diff, oldPath: currentChange?.old_path ?? null, line: null }),
  };

  const env: EditorEnv | null = sel.wt
    ? {
        wt: sel.wt,
        handle: viewer,
        onJump,
        onReveal: revealDir,
        onOpen: (path) => open(path),
        mode,
        onShowHistory: showFileHistory,
        onOpenCommitFile: (sha, path) => openCommit(sha, path),
        onLineHistory: (path, start, end) => {
          setLineRange({ path, start, end });
          showFileHistory();
        },
      }
    : null;

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <TitleBar
        project={sel.project}
        wt={sel.wt}
        changeCount={changeCount}
        upstream={repoInfo.data?.upstream ?? null}
        onProject={(project) => (project ? goTo({ project }) : update({ project: null, wt: null, path: null }))}
        onWorktree={(wt) => goTo({ wt })}
      />

      <div className="flex min-h-0 flex-1 pr-2.5">
        {sel.wt ? (
          <>
            <ActivityBar
              view={sel.view}
              changeCount={changeCount}
              onView={(view) => {
                // VS Code: clicking the active view's icon hides the side bar
                const p = sidePanel.current;
                if (view === sel.view && p && !p.isCollapsed()) {
                  p.collapse();
                  return;
                }
                p?.expand();
                update({ view }, { push: false });
                if (view === "search") requestAnimationFrame(() => searchInput.current?.select());
              }}
            />
            <ResizablePanelGroup className="min-w-0 flex-1" {...layout}>
              <ResizablePanel
                id="side"
                panelRef={sidePanel}
                collapsible
                collapsedSize="0px"
                defaultSize="320px"
                minSize="220px"
                maxSize="50%"
                groupResizeBehavior="preserve-pixel-size"
              >
                <section className={ISLAND} aria-label="导航">
                  {sel.view === "files" ? (
                    <FileTreePane wt={sel.wt} selected={sel.path} reveal={reveal} actions={explorer} />
                  ) : sel.view === "changes" ? (
                    <ChangesPane
                      wt={sel.wt}
                      selected={sel.change ?? changes.data?.[0]?.path ?? null}
                      onOpen={(c) => update({ change: c.path }, { push: false })}
                    />
                  ) : sel.view === "git" ? (
                    <GitPane
                      wt={sel.wt}
                      path={sel.path}
                      selectedCommit={sel.commit}
                      onOpenCommit={(sha) => openCommit(sha)}
                      onOpenFile={(sha, path) => openCommit(sha, path)}
                      web={repoInfo.data?.web ?? null}
                      onCompareWith={compareWith}
                      onOpenWorkingFile={(path) => open(path)}
                      onShowFileHistory={(path) => {
                        open(path);
                        showFileHistory();
                      }}
                      lineRange={lineRange}
                      onClearLineRange={() => setLineRange(null)}
                      onOpenRevision={openRevision}
                      upstream={repoInfo.data?.upstream ?? null}
                    />
                  ) : (
                    <SearchPane ref={searchInput} wt={sel.wt} onOpen={open} />
                  )}
                </section>
              </ResizablePanel>
              <ResizableHandle className={GUTTER} />
              <ResizablePanel id="editor" minSize="360px">
                <section className={ISLAND} aria-label={sel.view === "git" ? "Git" : sel.view === "changes" ? "改动审阅" : "编辑区"}>
                  {sel.view === "git" && env ? (
                    // the store decides which one shows (GitMainSwitch), not the workbench
                    <GitMainArea
                      wt={sel.wt}
                      compare={
                        <CompareView
                        wt={sel.wt}
                        switcher={<GitMainSwitch wt={sel.wt} />}
                        compare={{ base: sel.compare, committedOnly: sel.compareCommitted }}
                        onCompare={(c) => update({ compare: c.base, compareCommitted: c.committedOnly }, { push: false })}
                        selectedPath={sel.compare && !sel.commit ? sel.cpath : null}
                        onOpenFile={(base, path) => update({ compare: base, cpath: path, commit: null })}
                        actions={gitActions}
                        />
                      }
                      graph={
                      <GraphView
                        key={sel.wt}
                        wt={sel.wt}
                        switcher={<GitMainSwitch wt={sel.wt} />}
                        openCommit={sel.commit}
                        openPath={sel.cpath}
                        actions={gitActions}
                      />
                      }
                    />
                  ) : sel.view === "changes" && env ? (
                    <ChangeReview
                      env={env}
                      changes={changes.data}
                      path={sel.change}
                      onSelect={(path) => update({ change: path }, { push: false })}
                      onOpenFile={(path) => open(path)}
                    />
                  ) : (
                  <>
                  <EditorTabs
                    tabs={tabs.tabs}
                    active={sel.path}
                    changed={changed}
                    onSelect={selectTab}
                    onPin={tabs.pin}
                    onClose={closeTab}
                    onCloseOthers={tabs.closeOthers}
                    onCloseAll={() => {
                      tabs.closeAll();
                      update({ path: null, line: null, oldPath: null, diff: false });
                    }}
                  />
                  {sel.path && env ? (
                    showDiff ? (
                      <DiffViewer key={`${sel.wt}:${sel.path}:diff`} env={env} path={sel.path} oldPath={sel.oldPath} />
                    ) : (
                      <CodeViewer
                        key={`${sel.wt}:${sel.path}`}
                        env={env}
                        path={sel.path}
                        lines={sel.line ? { start: sel.line, end: sel.lineEnd ?? sel.line } : null}
                        onLineHover={setHoverLine}
                        onSelectLines={(r) =>
                          update(
                            { line: r?.start ?? null, lineEnd: r && r.end > r.start ? r.end : null },
                            { push: false },
                          )
                        }
                      />
                    )
                  ) : (
                    <Welcome
                      projectName={currentProject?.name ?? ""}
                      worktree={currentWorktree}
                      changes={changes.data ?? []}
                      recent={tabs.recent}
                      onOpen={(path) => open(path)}
                      onOpenChange={(c) => update({ path: c.path, oldPath: c.old_path, line: null, diff: true })}
                    />
                  )}
                  </>
                  )}
                </section>
              </ResizablePanel>
            </ResizablePanelGroup>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 pb-0 pl-2.5">
            <section className={ISLAND}>
              <NoWorkspace hasProjects={(projects.data?.length ?? 0) > 0} loading={!projects.data} />
            </section>
          </div>
        )}
      </div>

      <Dialog open={!!env && (!!sel.commit || (!!sel.rev && !!sel.cpath) || (!!sel.compare && !!sel.cpath))} onOpenChange={(o) => !o && closeDetail()}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[88vh] w-[min(1440px,94vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">{sel.commit ? "提交详情" : sel.rev ? "历史版本" : "对比文件"}</DialogTitle>
          {!env ? null : sel.commit && sel.cpath ? (
            <CommitFileDiff
              key={`${sel.wt}:${sel.commit}:${sel.cpath}`}
              env={env}
              sha={sel.commit}
              path={sel.cpath}
              onOpenFile={(sha, path) => update({ commit: sha, cpath: path }, { push: false })}
              onOpenCommit={(sha) => openCommit(sha)}
              onOpenRevision={openRevision}
              onClose={closeDetail}
            />
          ) : sel.commit ? (
            <CommitView
              key={`${sel.wt}:${sel.commit}`}
              wt={env.wt}
              sha={sel.commit}
              focusPath={sel.cpath}
              handle={viewer}
              onOpenCommit={(sha) => openCommit(sha)}
              onOpenFile={(path) => open(path)}
              onClose={closeDetail}
            />
          ) : sel.rev && sel.cpath ? (
            <RevisionView
              key={`${sel.wt}:rev:${sel.rev}:${sel.cpath}`}
              env={env}
              rev={sel.rev}
              path={sel.cpath}
              onOpenRevision={openRevision}
              onOpenCommitFile={(sha, path) => openCommit(sha, path)}
              onOpenCurrent={() => open(sel.cpath!)}
              onClose={closeDetail}
            />
          ) : sel.compare && sel.cpath ? (
            <CompareFileDiff
              key={`${sel.wt}:cmp:${sel.compare}:${sel.compareCommitted}:${sel.cpath}`}
              env={env}
              base={sel.compare}
              committedOnly={sel.compareCommitted}
              path={sel.cpath}
              onOpenFile={(path) => update({ cpath: path }, { push: false })}
              onOpenCommit={(sha) => openCommit(sha)}
              onClose={closeDetail}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <StatusBar
        wt={sel.wt}
        onOpen={(path) => open(path)}
        // blame applies to the working file shown in the editor
        file={
          sel.path && !showDiff && sel.view !== "git" && sel.view !== "changes"
            ? { path: sel.path, line: sel.line }
            : null
        }
        onOpenCommit={(sha) => openCommit(sha)}
      />

      {sel.wt && (quickOpen || quickOpenLoaded) && (
        <QuickOpen
          open={quickOpen}
          initialQuery={quickPrefill}
          wt={sel.wt}
          currentPath={sel.path}
          onOpenChange={setQuickOpen}
          onOpen={(path, line) => {
            setQuickOpen(false);
            open(path, line);
          }}
        />
      )}
      {definition && (
        <DefinitionPicker
          name={definition?.name ?? null}
          candidates={definition?.candidates ?? null}
          onClose={() => setDefinition(null)}
          onOpen={(path, line) => {
            setDefinition(null);
            open(path, line);
          }}
        />
      )}
    </div>
  );
}

/** The diff view is shown for a changed file opened in diff mode. */
function showDiffFor(sel: Selection, changes: Change[] | undefined) {
  return sel.diff && !!changes?.some((c) => c.path === sel.path);
}

/**
 * The gap between islands doubles as the resize handle: invisible at rest, a
 * hairline on hover, a firmer line while dragging.
 */
const GUTTER =
  "w-2 cursor-col-resize bg-transparent after:inset-y-3 after:w-px after:rounded-full after:bg-transparent after:transition-colors hover:after:bg-foreground/20 data-[separator=hover]:after:bg-foreground/20 data-[separator=active]:after:bg-foreground/40 focus-visible:ring-0 focus-visible:after:bg-signal";

/** A floating panel on the canvas (WebStorm "islands"). */
const ISLAND =
  "flex h-full min-h-0 flex-col overflow-hidden rounded-xl border bg-island shadow-[0_1px_2px_rgb(0_0_0/0.03),0_4px_16px_-8px_rgb(0_0_0/0.06)]";

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["⌘", "P"], label: "按文件名打开，name:42 直接到第 42 行" },
  { keys: ["⌃", "G"], label: "跳到当前文件的某一行" },
  { keys: ["⌘", "⇧", "F"], label: "搜索所有文件的内容" },
  { keys: ["⌘", "F"], label: "在当前文件里查找" },
  { keys: ["⌘", "点击"], label: "跳到定义，或打开 import 的文件" },
  { keys: ["F7"], label: "diff 里跳到下一处改动（⇧F7 上一处）" },
  { keys: ["⌥", "Z"], label: "切换自动换行" },
  { keys: ["⌥", "B"], label: "显示逐行追溯（每段代码是谁、何时改的）" },
  { keys: ["⌘", "B"], label: "显示或隐藏侧栏" },
];

const LETTER: Record<ChangeKind, [string, string]> = {
  added: ["A", "text-git-add"],
  untracked: ["U", "text-git-add"],
  modified: ["M", "text-git-mod"],
  type_changed: ["T", "text-git-mod"],
  renamed: ["R", "text-git-mod"],
  copied: ["C", "text-git-mod"],
  deleted: ["D", "text-git-del"],
  conflicted: ["!", "text-git-del"],
};

/**
 * Nothing open: an iA Writer-style page. A title, one plain sentence about the
 * state of the worktree, then what you can open. Text first, no cards.
 */
function Welcome({
  projectName,
  worktree,
  changes,
  recent,
  onOpen,
  onOpenChange,
}: {
  projectName: string;
  worktree: Worktree | undefined;
  changes: Change[];
  recent: string[];
  onOpen: (path: string) => void;
  onOpenChange: (c: Change) => void;
}) {
  const branch = worktree?.branch ?? worktree?.head?.slice(0, 7) ?? "";
  const shownChanges = changes.slice(0, 8);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <article className="mx-auto max-w-[36rem] px-10 pt-[12vh] pb-20">
        <h1 className="font-heading text-[34px] leading-[1.15] font-bold tracking-[-0.01em]">{projectName}</h1>
        <p className="mt-2 font-mono text-[13px] text-muted-foreground">{branch}</p>

        <p className="mt-8 text-[16px] leading-[1.8] text-foreground/80">
          {changes.length > 0 ? (
            <>
              这个工作区有 <span className="font-bold text-foreground">{changes.length} 个文件</span>
              相对 HEAD 有改动
              {worktree?.head && (
                <>
                  ，HEAD 在 <span className="font-mono text-[14px]">{worktree.head.slice(0, 7)}</span>
                </>
              )}
              。agent 继续写入时，改动会实时出现在这里。
            </>
          ) : (
            <>工作区是干净的。agent 开始写入文件后，改动会实时出现在这里和左侧的「改动」里。</>
          )}
        </p>

        {shownChanges.length > 0 && (
          <WelcomeSection title="改动">
            {shownChanges.map((c) => {
              const [letter, tone] = LETTER[c.kind];
              return (
                <WelcomeRow key={c.path} path={c.path} onClick={() => onOpenChange(c)}>
                  <span className={cn("w-3 font-mono text-[11.5px] font-bold", tone)}>{letter}</span>
                </WelcomeRow>
              );
            })}
            {changes.length > shownChanges.length && (
              <p className="py-1 text-[13px] text-muted-foreground">还有 {changes.length - shownChanges.length} 个，在左侧「改动」里查看</p>
            )}
          </WelcomeSection>
        )}

        {recent.length > 0 && (
          <WelcomeSection title="最近打开">
            {recent.map((p) => (
              <WelcomeRow key={p} path={p} onClick={() => onOpen(p)} />
            ))}
          </WelcomeSection>
        )}

        <WelcomeSection title="快捷键">
          <dl className="grid grid-cols-[7rem_1fr] gap-y-2.5 pt-1 text-[14px]">
            {SHORTCUTS.map((s) => (
              <Fragment key={s.label}>
                <dt>
                  <KbdGroup>
                    {s.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </KbdGroup>
                </dt>
                <dd className="text-foreground/75">{s.label}</dd>
              </Fragment>
            ))}
          </dl>
        </WelcomeSection>
      </article>
    </div>
  );
}

function WelcomeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-11">
      <h2 className="mb-2 text-[13px] font-bold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function WelcomeRow({ path, onClick, children }: { path: string; onClick: () => void; children?: ReactNode }) {
  const slash = path.lastIndexOf("/");
  return (
    <button
      type="button"
      onClick={onClick}
      title={path}
      className="group -mx-2 flex w-[calc(100%+1rem)] items-baseline gap-2.5 rounded-md px-2 py-1 text-left text-[14.5px] hover:bg-chrome-hover"
    >
      {children}
      <span className="shrink-0 group-hover:text-signal">{path.slice(slash + 1)}</span>
      {slash > 0 && <span className="min-w-0 truncate font-mono text-[12px] text-muted-foreground">{path.slice(0, slash)}</span>}
    </button>
  );
}

function NoWorkspace({ hasProjects, loading }: { hasProjects: boolean; loading: boolean }) {
  if (loading) return <div className="flex-1" />;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <article className="mx-auto max-w-[36rem] px-10 pt-[16vh]">
        <h1 className="font-heading text-[34px] leading-tight font-bold">
          {hasProjects ? "选一个工作区" : "从一个仓库开始"}
        </h1>
        <p className="mt-6 text-[16px] leading-[1.8] text-foreground/80">
          {hasProjects
            ? "在顶栏切换项目和工作区。每个 git worktree 都可以单独打开，各自显示 agent 的改动。"
            : "点顶栏左侧的「添加仓库」，选一个 git 仓库的文件夹。Canopy 只读不写：代码交给 agent 改，你在这里看。"}
        </p>
      </article>
    </div>
  );
}
