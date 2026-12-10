# Canopy architecture

## Overview

```
Browser (static Next.js export, App Router + shadcn/ui + Tailwind v4)
  ├─ routes          one per view: / files, /changes, /search, /git; the workbench is their layout
  ├─ @pierre/trees    file tree: virtual scrolling, search, git status marks
  ├─ @pierre/diffs    code view and diffs, virtualized (only visible lines render)
  │    └─ @pierre/highlights (Wasm) highlights in a pool of web workers
  ├─ TanStack Query   cache of server data; staleTime = ∞, freshness comes from SSE
  ├─ zustand          client state (lib/state): preferences, session and per-worktree page
  │                   state in IndexedDB; short-lived UI state in memory only.
  │                   Components subscribe to the fields they show, through selectors
  ├─ React Compiler   automatic memoization: a child whose props did not change is skipped
  └─ EventSource      /api/events → invalidates exactly the affected queries
        │ JSON / SSE
Rust server (axum)              crates/canopy
  ├─ server/    the app: Host check (against DNS rebinding) / optional token, compression
  ├─ api/       one file per area (projects, files, search, git, events, system);
  │             every disk and git operation runs in spawn_blocking
  └─ server/assets  rust-embed of web/out: each route's .html and its .txt route data;
                _next/static cached forever, with ETags
        │
Domain layer                    crates/canopy-core (HTTP-agnostic, all synchronous)
  ├─ projects   a project resolved from a path (the browser keeps the list; the server keeps none)
  ├─ worktree   git worktree list --porcelain -z
  ├─ paths      path confinement: plain segments only, still inside the worktree after canonicalize
  ├─ pathlist   parallel walk plus presorting (same order as @pierre/trees' default)
  ├─ fs         read one file: 4 MB limit, binary detected by NUL bytes
  ├─ search     content search: parallel walk (ignore) + grep-searcher (ripgrep's engine), cancellable
  ├─ git        status through the git CLI; files at HEAD read with gix
  ├─ history/   log, commit, compare, file history, repository views, blame (git CLI)
  └─ watch      one notify watcher per worktree, alive only while someone subscribes, with caches
                 (events filtered against every .gitignore in the callback, then debounced)
```

## UI

Inspired by WebStorm's New UI (islands), modern VS Code (tabs, breadcrumbs, one file switching between source and changes) and iA Writer (type and reading rhythm).

- **Layout**:
  - The window background is a grey canvas (`--canvas`); the navigation panel and the main area are rounded "islands" (`--island`) floating on it; the resize handle between them is shadcn's `ResizableHandle` with its line made transparent, so only the gap shows.
  - The top bar, the activity bar on the left and the status bar sit directly on the canvas, without borders.
  - The top bar holds the project switcher, then the project's open worktrees as tabs (active tab shows a dot when changes exist; the count stays on the Changes icon), then a + button listing every worktree, and on the right a Quick Open trigger and Settings. Only open worktrees get a tab because agents create many; showing a worktree opens its tab, closing one hides only the tab (the last cannot close). The tab list is per project and shared by every window (closing a tab in one closes it in all; the worktree a window shows keeps its tab there until it moves on). A tab whose worktree turned out to be gone stays (struck through) until closed. The + button reads the worktree list again when it opens; nothing polls it. Only the shown worktree is watched; the other tabs show the branch name and no live state, so several tabs on a huge repository cost nothing. The + list counts each worktree's uncommitted files only when asked ("统计各工作区的未提交改动"): one `/api/changes` per worktree, which for a worktree nobody watches runs `git status` uncached, so the counts are kept for that opening of the list only and never cached (nothing would tell them they went stale).
  - In the Files view the main area is the editor: a single-row scrollable tab bar (with an open-tabs menu when more than one tab is open, kept per worktree in IndexedDB), then the path breadcrumb, then the code. Images, PDFs, SVG and Markdown preview instead (`FilePreview`): images on a checkerboard, fitted or at their own size; PDFs in the browser's own viewer (an iframe of `/api/raw`); Markdown rendered with react-markdown: remark-gfm (tables, task lists, footnotes), remark-math + rehype-katex (math, fonts bundled), rehype-slug (heading ids prefixed `md-` so they never collide with the workbench's; `#` links scroll only the preview's own box, since `scrollIntoView` would scroll the page too), a small plugin for GitHub alerts, fenced code through @pierre/diffs' `File` (the source view's workers and theme), and ```mermaid blocks drawn by Mermaid, imported on first use, in its strict security mode, following the theme. The HTML written in Markdown is not rendered (nothing runs); front matter shows apart; relative links open the file in Canopy and relative images load through `/api/raw`. The whole Markdown preview is loaded with `next/dynamic` when a Markdown file opens. Markdown and SVG default to the preview; the header switches preview / source / changes (the `source` location parameter) and hides word-wrap when previewing. The Changes view puts file stepping, path, stats, the reviewed toggle and "open file" in one header row, and the steps between change blocks and the ignore-whitespace toggle in the status bar at the bottom, so the header stays about the file and the bottom about its changes. File stepping (⌥↓ / ⌥↑ or ] / [, and "mark reviewed" moving on) follows the side bar: its filter, and its folder order in tree view; stepping into a closed folder opens it. The Git view owns the main area with a resizable, collapsible right panel; the graph's columns drop the id, then the author, then the date as the graph gets narrower (CSS container queries, which follow the graph's own width rather than the window's).
- **Type**: iA Writer Quattro for the UI, iA Writer Mono for code, iA Writer Duo for headings. All three are SIL OFL 1.1, bundled as is in `web/src/app/fonts` (license included; the Next.js docs' place for local fonts) and loaded with `next/font/local`, so no network is needed. Code lines are 22px high with generous side padding.
- **Welcome page**: typography instead of cards. The project name as the title, a sentence on the worktree's state, then changes, recent files and shortcuts, left-aligned like a document.
- **Color**: neutral greys with Pierre's `#009fff` as the accent, Pierre's semantic colors for git status. Light mode: islands `#fff`, canvas `#efeff1`, raised active controls `#fff`; dark mode: islands `#0a0a0a` (matching pierre-dark's code area), canvas `#141415`, raised active controls `#27272c` with a subtle light border so active tabs, icons and segmented thumbs stay elevated in both themes. State is shown with small marks only: letters, dots, thin lines.
- **Installed app**: `web/src/app/manifest.ts` (exported as `/manifest.webmanifest`; named "Canopy (dev)" under `pnpm dev`, which is another origin and so another app) makes Canopy installable. The icon sources are `web/assets/icons`: `icon.svg`, a tile with a margin for desktops, and `maskable.svg`, full bleed for platforms that crop icons to their own shape. `pnpm --filter canopy-web icons` (`web/scripts/icons.mjs`, sharp) renders them to `web/public/icons/*.png` and `app/apple-icon.png`; `app/icon.svg` is the tab icon, following the system theme. The title bar color follows the canvas through two `theme-color` tags, one per system theme; the manifest's `background_color` has no dark variant, so in dark mode a new window shows the light canvas for a moment.
- **Window controls overlay**: the installed window (Chrome, Edge) gives the page its title bar area. The top bar (`.title-bar` in `globals.css`) takes that area's height and pads itself out of the window buttons with `env(titlebar-area-*)`. Chromium decides where a click drags the window from `app-region` alone, in document order (each `drag` box adds, each `no-drag` box cuts out), whatever is painted on top. So a strip in the root layout, first in `<body>`, drags in every state (also while the workbench loads or waits for the server); the top bar drags too, except its controls and elements with a tooltip; dialog overlays and Radix popups cut themselves out, or clicking them over the title bar would move the window (an open modal dialog therefore stops the window from being dragged).
- **Components**: shadcn/ui (Radix flavor) in `web/src/components/ui`, used as installed; the app's own in `web/src/modules` (see Front-end structure).
- **Adding a shadcn component**: `cd web && pnpm dlx shadcn@latest add <name>`. Behind an HTTP proxy the CLI may fail; run it without the proxy variables (`env -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY ...`). Afterwards:
  1. change `from "cn"` in the new component to `from "@/lib/utils"`;
  2. run `pnpm remove cn` (the CLI adds this unrelated npm package every time).

## Key decisions

**Read-only, and no traces.** The server writes no files and keeps no project list: the browser holds the list and names a project or worktree path in every request. git runs with `GIT_OPTIONAL_LOCKS=0`, so `git status` never takes `index.lock` and never gets in the way of the agent's own git commands.

**Installable, without a service worker.** Browsers no longer require a service worker to install a site as an app (Chrome since version 112 on desktop): a manifest with a name, 192 and 512 pixel icons, a start URL and a display mode is enough, and `127.0.0.1` counts as secure. A service worker would only add an offline copy, and Canopy shows nothing without its server; worse, a cached page would keep pointing at the hashed files of the binary it came from after an upgrade. So there is none, and the page is always the one the running server embeds.

**Every request is checked, nothing is registered.** Every request with a path names a worktree (`worktree`, absolute path); `authorize` checks it is an existing git worktree (it appears in the `git worktree list` run from inside it) and remembers the answer, so the check costs one git call per worktree. Otherwise the answer is 404, which the UI shows. Project requests name the project's path the same way. A server-side list gave no protection anyway (any local client could register any path), was shared by every browser on the machine (a private window saw your projects) and had to be registered again after every restart. On loopback anything that can reach the port can read any repository on the disk; the `--token` option is the protection when that matters. Relative paths then go through `paths::resolve`: no `..`, no absolute paths, and still inside the worktree after following symlinks.

**git CLI and gix side by side.**
- `status` and `worktree list` use the git CLI: git has fsmonitor and the untracked cache, which makes it the fastest and most faithful implementation.
- Files at HEAD are read with gix, so opening a file does not spawn a process.

**The whole file tree in one response, presorted by the server.** `/api/paths` lists every non-ignored path with `ignore`'s parallel walker (every `.gitignore` level respected) and sorts it like `@pierre/trees` does by default: folders first, case-insensitive, numbers in natural order. The front end passes it to `preparePresortedFileTreeInput` without sorting again.
- 27.5k paths: about 95–160ms, about 150KB with brotli, identical to sorting in JS.
- At most 300k paths; beyond that the response says `truncated` and the UI shows it.
- When files appear or disappear, the front end diffs the old and new path sets and updates the tree with `model.batch(add/remove)` instead of rebuilding it.

**Live updates.**
```
notify (FSEvents / inotify, no tree scan at startup)
  → filtered in the callback: every .gitignore level + info/exclude; inside .git only index / HEAD / refs / logs
  → debounce thread: fire after 150ms of quiet, at most 1s while events keep coming
  → invalidate caches → broadcast → SSE "change" {scope: files|git|resync, paths}
  → the front end invalidates only the related queries (only queries in use refetch)
```
Built for large monorepos (tested with 1.12M files, 27k of them not ignored).
- No `notify-debouncer-full`: on macOS it scans the whole tree at startup to build its FileIdMap, which hangs on 1.12M files. Starting a watch now takes about 5ms.
- Build output in `node_modules` or `.next` is dropped in the callback: it never reaches the debounce queue or the caches.
- `.gitignore` matchers are built lazily per directory and cached; when a `.gitignore` changes, the cache is rebuilt.
- A watch is held by `Arc<Watch>`; each SSE connection holds a reference and `WatchHub` keeps only a `Weak`. A worktree nobody looks at is not watched, and the watch goes away when its last page closes.
- While a watch exists, `git status` and the path list are cached. Caches carry a generation counter: a result computed while files changed is dropped instead of cached. The path list is invalidated only on create / remove / rename, not on plain edits.
- Single-flight: `git status` takes 0.3–0.8s on a large repository; concurrent requests wait for the run in progress and then read its result.
- A linked worktree's git directory lives in the main repository's `.git/worktrees/<name>` and is watched too, so commits and `git add` reach the page.
- From an external file change to the refreshed diff on the page: about 200ms.
- The stream is sent with `Cache-Control: no-cache, no-transform` so proxies (the Next dev server, nginx) pass each event through instead of compressing and buffering it.
- A project or worktree deleted while open is found by the next request about it (opening a worktree or view not cached yet, opening a file, a refetch after a change event, a reload), never by polling or a separate check; a view showing cached data stays as it was until then. The server answers 404 with a `code` (`worktree_missing`, `project_missing`); the query cache's error handler (`noticeMissing` in `modules/workbench/missing-store.ts`) marks the worktree and checks the project list again, and a later successful request about it clears the mark. The view is then replaced by a notice with a button to close the tab (to its neighbour, else the main worktree) or to remove the project. Nothing switches by itself, and a request with such a code is not retried.
- On load the page checks each saved project with the server (`GET /api/project?path=`). A project the server refuses (folder gone, not a repository) stays in the list, marked missing; showing it gives a page that says so and offers to remove it. The workbench renders once this check is done. If the server cannot be reached (stopped, restarting, rebuilding under `pnpm dev`), the page says it is connecting and keeps retrying, every 5 seconds at most.
- "Cannot be reached" and "refused" are told apart: the server always answers an error with a JSON body, so a network error or an answer without one (the development proxy's 500 while the server is down) means unreachable, and the check runs again instead of marking every project missing.
- The browser retries a dropped stream by itself but never a refused one (the development proxy answers 500 while the server restarts), so the page reconnects itself after 3 seconds. A restarted server needs nothing from the page. After any gap, every query in use is refetched. The top bar says so only while the stream is down; when it is connected nothing is shown.

**Never hang the page.** A browser opens at most 6 HTTP/1.1 connections per origin, so a few stuck requests freeze everything. Therefore:
- Plain API routes time out after 30 seconds (504). Only SSE (`/events`), the folder dialog (`/pick-folder`) and `/reveal` are exempt.
- The front end passes TanStack Query's `signal` to fetch, so leaving a view cancels its requests.
- Starting a watch holds no global lock; data requests never wait for it.

**Adding a repository uses the system dialog.** The browser cannot learn absolute paths, but the server runs on the same machine, so `POST /api/pick-folder` opens the system folder dialog (`osascript choose folder` on macOS, zenity or kdialog on Linux). It is only available without a token (a loopback bind); otherwise it returns 501 and the UI falls back to typing a path.

**Search and navigation.**
- Content search (`/api/search`) uses ripgrep's libraries: every `.gitignore` respected, binary files and files over 2MB skipped, at most 5,000 matches. When the client disconnects (keeps typing, switches views), `CancelOnDrop` sets a flag and the walk stops. A full scan of 27k files takes about 250ms. Match positions are returned as UTF-16 offsets, so the front end can `slice` with them directly.
- Quick open runs in the browser over the path list `/api/paths` already returned, scored by fuzzy matching (hits in the file name, consecutive characters and word starts score higher).
- The code view is `@pierre/diffs`' `CodeView`: its own Cmd+F panel, `scrollTo` a line, `setSelectedLines` for highlighting. Cmd+click relies on `onTokenClick`, which needs `useTokenTransformer` (otherwise tokens carry no `data-char` and clicks cannot be resolved).
- Navigation needs no language server: import specifiers are resolved against the path list (relative paths exactly, aliases such as `@/` by the closest matching path); "go to definition" searches the project with regexes for common declaration forms, jumps straight to a single hit and otherwise shows a picker.
- Opening a file or jumping to a line changes the location store (`path`, `line`); there is no jump history: browser back only returns to the previous view.

**Git history (modeled on GitLens, read-only).**
- The server side is `history.rs`, built on the git CLI. Fields are separated by `\x1f` and records by `\x1e`, so any character in a commit message is safe. Hashes are checked first, refusing arguments that start with `-`.
- Endpoints:
  - `/api/git/log`: commits in topological order, 300 per page. Three scopes: current branch (HEAD and its upstream, as VS Code does by default), local branches, all. `first_parent` adds `--first-parent` and keeps only each commit's first parent, so the graph draws no lanes to the merged-in commits it does not list: that is how the graph folds merges, without a layout of its own.
  - `/api/git/commit`: commit details, diffed against the first parent (merge commits too).
  - `/api/git/patch`: the whole commit's patch with `--full-index`; beyond 6MB only the first complete files are kept. `ignore_whitespace` and `context` pass the diff settings to git (`-w`, `-U<n>`, at most 1000 lines).
  - `/api/git/blob`: file content by object id, read with gix, used to expand diff context.
  - `/api/git/file-history`: a file's history, following renames (`--follow`).
  - `/api/git/blame`: blame in `--porcelain` format, merged into runs of lines.
- Lane layout and drawing are ported from VS Code's Source Control Graph (`scmHistory.ts`, MIT; attribution in the header of `web/modules/git/graph.ts`). Changes: the output is plain data rendered by React; parents are looked up in a Map instead of a linear scan; rows are 26px high, with the arc endpoints adjusted to match. The list is virtualized with `@tanstack/react-virtual` and loads the next page as you scroll.
  - Incremental layout (`layoutPages`): each row depends only on the lanes left by the row above, so every laid-out page is cached (WeakMap keyed by the commits array TanStack Query returned) together with its final lane state. Loading the next page lays out only that page, continuing from the previous one; rows already laid out keep their objects, so memoized rows stay memoized. Everything is laid out again only when the colors of the current branch or its upstream change. A merge parent's color is looked up within its page. On a large monorepo, 6,000 commits lay out exactly as with a full pass, and loading a page went from up to 37ms to 1–5ms.
  - Lane folding (after GitLens' lane folding and JetBrains' long edges): the rows on screen share one set of lane positions (`lanePositions`), so lanes stay aligned. Lanes with a node, or ending at / branching from one, in those rows keep the full width (11px); lanes that only pass by (straight, or shifting left because a lane before them ended) fold to 3px, consecutive folded lanes bundle into at most 9px, drawn thinner and lighter, and shift curves tighten to the room available. Equal positions return the same array, so rows do not re-render for nothing. On a large monorepo, the graph of a 40-row screen went from 300–850px to mostly 60–250px (current branch) and from 870–1700px to 185–550px (all branches). Without folding, the drawing matches the VS Code port exactly.
  - The commit cell never overflows into the author column: ref badges shrink and then clip first, and the message keeps at least 6rem.
- Graph interactions follow VS Code's source control graph: click a row to select it (details and changed files on the right), double-click or Enter to open the whole commit, keyboard navigation, one shared context menu.
- Fork point (`/api/git/fork-point`): the commit graph greys what the current branch shares with its base, so it needs only the merge base and the ids of `merge_base..HEAD` (`rev-list`, capped at 2,000; past that the graph shows no fork point), not the diff `compare` computes. It is refetched on git events like the log.
- Compare (`/api/git/compare`): `merge-base` finds where the current branch forked from the base, then the changes from there to HEAD (or to the working tree, plus untracked files) are listed. Ahead / behind counts come from `rev-list --left-right --count`. A file whose new object id is all zeros is read from the working tree. The base picker filters refs on the server (`/api/git/refs`), since a large repository can have over 10k branches and tags. The base goes through `check_ref`, refusing a leading `-` and ranges such as `..`.
- Graph search: the front end parses a GitLens-style query into `git log`'s `--grep` / `--author` / path arguments (case-insensitive, fixed strings, not regexes); `#hash` takes that single commit.
- History of selected lines: `/api/git/line-history` runs `git log -L start,end:path --no-patch` (at most 200 commits), shown in the File History tab's line range mode.
- A file at a revision: `/api/git/show` resolves the revision with gix's `rev_parse_single` (needs gix's `revision` feature) and finds the file in that commit, returning `null` when it did not exist. `RevisionView` reuses `CodeViewer` (with a data source and an info bar) and can step to neighbouring revisions in the file's history.
- Main areas: the Files view is the editor (tabs); the Changes view is `ChangeReview` (one diff at a time, URL parameter `change`, no editor tabs); the Git view is `GraphView` (graph plus details) or `CompareView`, switched at the top of the main area. The Git side bar (`GitPane`) has only the Repository and File History tabs. "Open file" from these views goes back to the Files view.
- The graph's search text, scope and the Git view's tabs live in the `git-view` store, so clicking a branch or a contributor in the side bar sets the graph's filter.
- Git detail dialog: a commit (`commit`), a file of a commit (`commit` + `detailPath`), a compared file (`compare` + `detailPath`) and a revision (`revision` + `detailPath`) all show in one dialog in the workbench. Closing the dialog leaves the list underneath in its place.
- `/api/git/repo` returns ahead / behind against the upstream (`rev-list --left-right --count @{upstream}...HEAD`), shown in the top bar and the Git side bar.
- `ChangedFiles`: changed files as a list or a folder tree (chains of single-child folders compacted); the choice is a preference. Used by the compare view and the commit details.
- Repository tab (`RepoPane`): one category at a time, picked from a menu in its header (`SectionPicker`, a preference remembered in every worktree). Collapsible sections stacked in one column used to push each other out of sight; one list now gets the whole pane, and only the shown category is fetched. The filter box shows for the ref lists (local, remote, tags).
  - Local branches: one `for-each-ref` yields ahead / behind, gone upstreams (`gone`) and the worktree a branch is checked out in (`%(worktreepath)`).
  - Remote branches and tags: tens of thousands, filtered on the server, at most 100 returned together with the total.
  - Stashes: `stash list`. A stash is a special commit whose first parent is the commit it was saved on, so the commit view is reused.
  - Contributors: one `git log --use-mailmap --format=%aN%x1f%aE%x1f%at` counts commits and first / last dates (about 0.5s for 70k commits). Added / removed lines are not counted: `--numstat` takes 3s for just the last 30 days.
  - The commit log accepts a `branch` filter, checked with `check_ref`, which replaces the default scope arguments.
- Blame gutter: a separate column beside `CodeView`. It reads the position of one rendered line and derives the others from the code line height (`useCodeLineHeight`), so it stays in sync with virtual scrolling. While it shows, the code does not wrap. Block labels stick to the top.
- Commit details: the patch is parsed with `@pierre/diffs`' `parsePatchFiles` and rendered by `CodeView`, one diff per file, with the commit message in `renderCodeViewHeader`. The patch only has a few lines around each change; expanding a collapsed region makes `loadDiffFiles` fetch both sides in full by the object ids in the patch.
- Whenever git metadata changes (a commit, a branch switch...), SSE invalidates the log, file history and blame caches.

**Diffs are computed in the browser.** The server returns both sides (HEAD and the working tree); `@pierre/diffs` computes the diff and highlights it in workers.

**Front-end structure.** Everything is under `web/src`. `app` holds the routes, plus what the root layout loads (`globals.css`, the local fonts in `fonts/`); the code lives outside it (the Next.js docs' "store project files outside of `app`"), split into modules by feature. The conventions follow [lumo](https://github.com/zhnd/lumo), a similar Rust daemon with a Next.js static UI.

```
web/src/app/(workbench)/    layout.tsx → the workbench; page.tsx (/), changes/, search/, git/ → each module
web/src/modules/workbench/  shell: title bar, activity bar, status bar, side bar, project / worktree switching,
                            adding a repository, the empty page, global shortcuts, live updates, the last page
web/src/modules/files/      file tree, editor tabs, code and diff viewers, welcome page, quick open, go to definition
web/src/modules/changes/    the changes list and the change review
web/src/modules/search/     content search
web/src/modules/git/        repository and file history, commit graph, compare, the Git detail dialog
web/src/modules/settings/   the settings dialog (⌘,): one section per area, editing the preferences store
web/src/components/         shadcn/ui primitives (components/ui) and a few generic pieces (virtual list, list menu, pane)
web/src/api/                the Rust API client, one file per area; query keys; shared queryOptions
web/src/generated/          the API types, generated from the Rust types (ts-rs)
web/src/lib/                the location store, preferences and IndexedDB storage, small shared helpers
```

A module's `index.tsx` is its entry component (what a route renders), with its hooks in `use-service.ts`. Its components are folders under `components/`: `index.tsx` only renders, `use-service.ts` holds the hooks, state and handlers, `types.ts`, `libs.ts` (pure functions) and `constants.ts` hold the rest. A module owns its components, its stores and its part of the URL, and exports hooks for what others may ask of it (`useOpenFile`, `useOpenCommit`, `useShowFileHistory`, ...).

**Views are routes, so switching never blanks the page.** The four views are App Router routes in `web/app/(workbench)`, whose layout is the workbench: title bar, activity bar, the Git detail dialog, the status bar and the overlays stay mounted while the views change. Each view page renders its side bar and main area (`Panels`). React runs a navigation as a transition: the old view stays on screen until the new one's code and data are ready.
- **Components read the location and their data themselves.** The route is the view, the only thing in the address bar; everything else is in the location store (`project`, `worktree`, `path`, `line`, `commit`, ...). A component reads the parameters it needs through its module's hook (such as `useFileParams`) and fetches what it shows with `useQuery`; shared query definitions are `queryOptions` in `lib/queries.ts`, and the cache serves one request to every reader. Nothing is computed at the top and passed down.
- **The address shows only the view.** The activity bar is `<Link>`s to the routes (prefetched). Actions call `useNavigate()` (`lib/state/location.ts`): it changes some parameters in the location store and, when asked, switches view with `router.push`, so browser back returns to the previous view. Switching worktree or restoring a saved page replaces every parameter (`useOpenLocation`). The location store is per browser tab (sessionStorage): a reload keeps the place, two tabs can show different worktrees, and a new tab starts from the last page saved in IndexedDB. Copying the address gives only the view; old addresses with parameters are cleaned on load and their parameters ignored.
- **UI that several parts drive is state, not refs.** The side bar's visibility is a store (`useSideBar`) that the activity bar, ⌘B and "file history" change and `Panels` follows. The settings dialog works the same way: the top bar's gear and ⌘, open it through `useSettingsStore`, with or without an open worktree, and its controls write the preferences store that the views already read, so a change shows at once and reaches the other windows.
- **The theme is next-themes'.** The settings choose the system's, light or dark; next-themes keeps the choice in localStorage (`theme`), the one setting outside IndexedDB: it is read by an inline script before the page draws, so the page never shows the other theme first, and other windows follow through the `storage` event. IndexedDB is asynchronous and could not do that. Everything else reads the resolved theme: the `dark` class on `<html>` drives the Tailwind colors; the code views get it as `themeType` (`useCodeThemeType`), since `"system"` would follow the operating system even when the page is set otherwise; the file tree draws in `light dark`, so `globals.css` sets `color-scheme` on its host element; Mermaid and the toasts read it from next-themes; and the installed app's title bar color (`<meta name="theme-color">`, one per system scheme in `app/layout.tsx`) is pointed at the current theme's canvas color by `useThemeColor`.
- **What changed since review is diffed in the browser.** Marking a file reviewed keeps its text as it reads then in a second IndexedDB database, `canopy-snapshots` (`modules/changes/snapshots.ts`, one record per worktree and path, files over two million characters skipped), apart from the small `state` records. When the agent changes the file again the mark moves to `stale`, and the review diffs that copy against the worktree (a `DiffSource` under the file's diff query key, so live updates refresh it) instead of HEAD; comments then keep to the new side, whose line numbers are the worktree's either way. A file that reads as reviewed again is marked reviewed again. Nothing is written to the repository: `git write-tree` or a ref would have kept the copy in git, but would break the read-only rule.
- **The command palette is quick open.** `>` lists commands (`modules/files/use-commands.ts`: views, display toggles, the live-update pause; labels say what a choice does now), `#` opens a commit by id; ⌘⇧P opens quick open with `>`. The caret goes after a prefilled `>` or `:`, since the box opens with its text selected.
- **Pausing holds back refreshes, not the stream.** While paused (`live-pause-store`), the change stream still records touches and turns reviewed marks stale, but invalidates no query; it notes the paths instead, and resuming invalidates every query of the worktree once (only the active ones refetch).
- **Review comments go to the agent as text.** Canopy never writes to a repository and its server keeps nothing, so comments live in the browser (`comments-store`, IndexedDB) and reach the agent through the clipboard: "复制为提示词" turns them into one prompt (`comment-prompt.ts`) that names the worktree, groups comments by file, and quotes the lines each is about, because line numbers move as the agent edits. Copying clears them, since they have been sent; the toast that confirms the copy can put them back. A comment records those lines when it is written, and they anchor it (`use-comment-anchors.ts`): when the review loads the file's diff, a comment whose lines no longer read the same at its line numbers moves to the nearest place they do (lines of whitespace only never move), and one whose lines are found nowhere is outdated: left out of the diff's threads and listed above the diff with what it quoted. A ```suggestion block in a comment holds the replacement for its lines; the card shows it apart, and the prompt turns it into "replace these lines with". The panel copies the ticked comments only and removes just those. Comments are drawn with @pierre/diffs' line annotations: the diff view takes them as a slot (`DiffComments`: where threads sit, how to draw one, what the gutter "+" does), only the Changes view passes it, and a thread (`components/comment-thread`) reads its comments and the open draft from the stores itself, so typing never redraws the diff; the diff's item version changes only when threads appear or go away. The gutter "+" comments on the selected lines when there are any, so the diff view clears the selection after opening a draft.
- **Diff settings reach two places.** Ignoring whitespace and the number of context lines change what a diff contains. The working tree's and compared files' diffs are computed in the browser (`diffFiles`, `lib/diff-options.ts`); a commit's patch comes from git, so the commit view asks the server for the same (`ignore_whitespace`, `context`) and keys the query by them (`diffSignature`). Ignoring whitespace means git's `-w` in both: every whitespace difference inside a line. The browser's diff library only ignores leading and trailing whitespace, so `diffFiles` diffs the files with all whitespace inside lines removed (line breaks kept, so line numbers hold) and then puts the real lines back for display. One difference remains: git's patch writes a context line once, in its new form, so until a region is expanded the commit view shows the new text on both sides of a line that changed only in whitespace. CodeView keeps an item it already shows until the item's `version` changes, so the version carries the options too (`diffVersion`): without it, a recomputed diff never reached the screen. The inline highlight (`lineDiffType`) is different: the highlight worker pool renders every diff and uses its own setting, ignoring a view's, so `HighlightProvider` sets it on the pool (`setRenderOptions`), which clears its caches and re-renders the views; "by word" is the pool's default, `word-alt`.
- **Diff colours are the app's.** The code views take their addition and deletion colours from the app's `--git-add` / `--git-del` (`globals.css`), so the blue / orange preset recolours the diffs, the file lists and the graph at once; presets and tint strength are data attributes on `<html>` (`applyDiffLook`). @pierre/diffs mixes a changed line's tint inside each code view's shadow root from its own fixed amounts, so `codeOptions.unsafeCSS` (`lib/highlight.tsx`) replaces those amounts with variables set on `<html>`. Light and dark values are separate variables because the CSS compiler rewrites `light-dark()` into a form that breaks inside custom properties. The `+` / `−` markers are the library's `diffIndicators`.
- **Images are compared as pictures.** For a raster image the diff view shows `ImageDiff` instead of the byte diff. Worktree diffs read the HEAD side through `/api/raw?revision=HEAD` and the worktree side through `/api/raw`, both reloaded when the diff is read again; a diff from another source (a commit's file, a comparison) shows pictures when the source names its blob ids (`DiffSource.images`), read through `/api/raw?oid=`. Swipe and onion skin draw both at one scale, in a box the size of the larger.
- **Other display settings.** The tab width is `--diffs-tab-size` on `<html>` (Markdown code blocks use it too). "Open in …" builds the chosen editor's URL (`<scheme>://file/<path>:<line>`, `lib/editor-links.ts`); "none" hides the action. Times render through one component, `components/time-label`, in the chosen format with the other form as its tooltip; the commit graph's date column widens for date and time (`--graph-date-col`).
- **Three fonts, set apart, as CSS variables.** The settings choose a UI font, a reading font for rendered Markdown and a code font (`lib/fonts.ts`). Each is one or more CSS variables: `--app-font-ui` (the Tailwind `font-sans` and the file tree), `--app-font-reading` with its size and line height (the `.md-preview` styles, whose heading and table sizes are relative to the body), `--app-font-code` (`font-mono`, so paths and commit ids in the UI too, and `@pierre/diffs`' `--diffs-font-family`), plus `--diffs-font-size`, `--diffs-line-height` and `--diffs-font-features`. Headings use iA Writer Duo until a UI or reading font is chosen, then follow it. `globals.css` holds the defaults; `applyFonts` writes a changed setting on `<html>` and removes it when it is back at its default, whenever the preferences change (including when they first load, before the workbench renders, so nothing shows the default font first). Code in Markdown counts as code and keeps the code font. The UI has no size setting: its sizes are fixed pixels, and the browser's zoom scales it. The bundled iA Writer fonts are reached through next/font's variables (`BUNDLED_FONTS`), not by name; the system's own fonts (SF, New York) only by the generic names `system-ui`, `ui-serif`, `ui-monospace`, since browsers do not give pages them by name. A chosen font falls back to the default when the machine does not have it. **Installed fonts:** browsers hide them from pages, so the font picker lists them through Local Font Access (`queryLocalFonts()`, Chrome and Edge, `modules/settings/local-fonts-store.ts`). The browser asks once, from a click on "列出本机所有字体…", and remembers the answer for the address; once allowed, the list loads when a picker opens. Families are deduplicated (the API returns every style) and the code font's list shows the monospaced ones first, found by measuring narrow and wide letters (`isMonospace`). The list is virtual and draws each name in its own font, which loads that font, so only the visible names load. Without the permission or the API, the picker offers common fonts, disabled when missing (measured with `isFontInstalled`), and any name typed in.
- **The code line height is also a number.** CodeView's virtualizer sizes the scroll area from `itemMetrics.lineHeight`, and the blame gutter places its blocks by it, so both read `useCodeLineHeight()`. It is the font size times the chosen multiple, rounded to whole pixels, because a fractional row height would drift over a long file and leave its last lines out of reach.
- The workbench runs only in the browser (data from the Rust API, state in IndexedDB): the layout loads it with `next/dynamic` and `ssr: false`, so the static export holds only the routes' shells.
- A lazy component needs a Suspense boundary of its own. `next/dynamic` adds one only with `ssr: false` or a `loading` component; without it, a loading view suspended up to the workbench's boundary and blanked the whole page on the first switch to Git.
- The static export writes, per route, an `.html` page and `.txt` route data (the whole route, plus one file per segment for prefetching). The Rust server serves them like any embedded file (`/git` → `git.html`, `text/plain` for `.txt`, which Next.js accepts in an export); only `_next/static` is cached forever, since these names carry no hash. If a route data file were missing, Next.js would fall back to a full page load, which is how to notice.

## Client state and rendering

State is split by where it comes from:

| State | Lives in | Examples |
|---|---|---|
| Server data | TanStack Query (invalidated precisely by SSE) | files, changes, history, search results |
| The view | the URL (route only) | `/`, `/changes`, `/git`, `/search` |
| Where this tab is | the location store (`lib/state/location.ts`), in sessionStorage; each module reads its parameters | project, worktree, file and line, the commit in the dialog |
| Page state to remember | zustand + `persist`, in IndexedDB (each module's stores) | preferences, project list, per-worktree tabs, Git view settings, searches |
| Short-lived UI state | zustand, in memory only | the code line under the pointer, the side bar, the definition picker |

There is one zustand store per concern, in the module it belongs to, each holding its data and the actions that change it. Saved stores use zustand's `persist` + `createJSONStorage` with an idb-keyval `StateStorage` (the custom storage pattern from the zustand docs). IndexedDB holds one database, `canopy`, with one table, `state`; **each store is one record** in it, keyed by the store's `name`, holding its JSON:

| File | Store (record) | Concern | Saved |
|---|---|---|---|
| `lib/state/preferences.ts` | `usePreferences` (`preferences`) | display preferences: wrap, blame, tab width, external editor, time format, diff layout and options (whitespace, context, inline highlight, change markers, colours, tint strength), list / tree, the repository tab's category, panel layouts, the fonts (UI; reading: family, size, line height; code: family, size, line height, ligatures) | yes |
| `modules/workbench/projects-store.ts` | `useProjects` (`projects`) | the user's project paths, the only project list. `useProjectList` checks them with the server; a project's id (the `project` location parameter) is a hash of its path (`projectId`) | yes |
| `modules/workbench/session-store.ts` | `useSession` (`session`) | the worktree open last (overall and per project) and each worktree's last page (route and location parameters) | yes |
| `modules/workbench/worktree-tabs-store.ts` | `useWorktreeTabs` (`worktree-tabs`) | each project's open worktree tabs, shared by every window | yes |
| `modules/files/editor-store.ts` | `useEditorStore` (`editor`) | each worktree's tabs (VS Code preview rules) and recent files | yes |
| `modules/changes/reviewed-store.ts` | `useReviewedStore` (`changes-reviewed`) | per-worktree reviewed file marks in the Changes view, shared by every window; a mark turns into "changed since reviewed" (`stale`) when the live change stream reports its file changed, and all of a worktree's marks do when the stream may have missed changes (a full refresh, a reconnect) | yes |
| `modules/changes/comments-store.ts` | `useCommentsStore` (`changes-comments`) | per-worktree review comments on the Changes view's diffs (file, side, line range, text, and the lines as they read then), shared by every window | yes |
| `modules/changes/comment-draft-store.ts` | `useCommentDraft` | the one comment being written, open under its lines | no |
| `modules/git/git-view-store.ts` | `useGitViewStore` (`git-view`) | each worktree's Git side bar tab, main area (graph / compare), graph search and scope, whether the graph fades commits before the fork point, and whether it folds merges (first parents only) | yes |
| `modules/search/search-store.ts` | `useSearchStore` (`search`) | each worktree's content search: query and options | yes |
| `modules/files/line-blame-store.ts` | `useLineBlame` | the code line under the pointer (status bar blame) | no |
| `modules/files/diff-nav-store.ts` | `useDiffNav` | the main area's open diff: its change blocks and the current one, for the step buttons in the status bar | no |
| `modules/changes/changes-view-store.ts` | `useChangesView` | each worktree's Changes side bar filter and closed folders, which the review steps through in the same order; generated files unfolded; whole change or only what changed since review | no |
| `modules/workbench/live-pause-store.ts` | `useLivePause` | whether live updates are paused in this window, and what changed meanwhile | no |
| `modules/workbench/connection-store.ts` | `useConnection` | whether the live change stream is connected (top bar warning) | no |
| `modules/workbench/side-bar-store.ts` | `useSideBar` | whether the side bar shows | no |
| `modules/files/*` | `useRevealStore`, `useDefinitionStore`, `useQuickOpenStore` | a folder to reveal in the tree, the definition picker, quick open | no |
| `modules/settings/settings-store.ts` | `useSettingsStore` | whether the settings dialog is open, and its section | no |
| `modules/settings/local-fonts-store.ts` | `useLocalFonts` | the machine's installed font families, once the browser allows reading them | no |
| `modules/git/navigation.ts` | `useLineRange` | lines whose history the File History tab shows | no |

Shared pieces:

- `lib/state/storage.ts`: the IndexedDB storage (`createJSONStorage(() => indexedDbStorage)`), `sharedStorage` for stores shared by every window, and `useHydrated`.
- Several windows: `preferences` (global, like VS Code settings) and `worktree-tabs` (the open worktree tabs) are shared between windows through `sharedStorage`. After a write, a BroadcastChannel tells the other windows, which `rehydrate()` that store (the docs' "rehydrate on storage events", for IndexedDB, which has no `storage` event). Sharing is needed for anything the user expects to change everywhere: persist writes the whole record, so a window holding a stale copy would undo another window's change on its next write (closing a worktree tab once came back this way). The other records are "what this window is looking at" and are not synced; the project list follows the server on every load.
- `lib/state/worktrees.ts`: `patchWorktree`, shared by the per-worktree stores: returns null when nothing changes; at most 60 worktrees are remembered, least recently used first out.
- Loading: each store reads its record when it is created (persist's default). IndexedDB is asynchronous, so the stores are not ready at the first render; the workbench waits for them with `useHydrated` (the docs' `useHydration`: `hasHydrated` + `onFinishHydration`). Later re-reads (preferences changed in another window) do not count, so they never unmount the app. Going back to the last page on a bare address is a navigation by the workbench, once the project list has loaded (`savedPage`).
- persist's `set` writes the store every time it is called, so actions check with `get()` first and call `set` only when something changed.

Keeping renders down:

- The component that shows a piece of state subscribes to it; nothing is threaded through the workbench. The status bar subscribes to the hovered line, the graph to its search and scope, the Git side bar to its tab.
- Text boxes are components of their own with `useDebouncedInput`: a keystroke re-renders the box only; the store (and the list) updates when typing pauses.
- Rows of virtual lists are `memo` components (`CommitRow`, `FileLine`, ...), so scrolling renders only rows coming into view.
- Every list that can be long is virtual: changed files (`ChangedFiles`, list and tree, the tree flattened by its open folders), the Changes list, search results, file history and the compare view's commits (`shell/VirtualList`, rows measured, the next page loaded near the end).
- One context menu per list (`shell/ListContextMenu`): rows carry `data-menu-key`, and the menu shows the items of the row right-clicked. There is no commit hover card: what it showed is already in the graph's details, the file history rows and the status bar.
- Each view is a route, so Next.js splits its code, and the activity bar's links prefetch all four. The commit dialog, quick open and the definition picker load with `next/dynamic` when first used, and quick open and the picker mount on first use.
- React Compiler memoizes JSX and callbacks inside components.

Rendered components counted with a React commit hook on a large monorepo, before and after this work:

| Action | Before | After |
|---|---|---|
| Pointer over 30 lines of code | 10,290 | 62 |
| Toggle word wrap twice | 686 | 36 |
| Type 8 characters into the graph search | 28,256 | 72 |
| Scroll the graph by about 430 rows | 23,355 | 4,808 (shared menus, no hover card) |
| Open a compare with 2,458 files | 6,695, 2,759 rows rendered, longest task 146ms | 1,282, 29 rows rendered |
| Repository tab (286 branches) | 1,617 | 256 |
| Content search with 5,000+ matches | 529 | 173 |

## API

The front end's types for these responses are generated from the Rust types: each derives `ts_rs::TS` and `pnpm generate-types` writes `web/src/generated` (serde's `flatten`, `tag` and `rename_all` carry over, so the TypeScript matches the JSON exactly). When Rust files change, the pre-commit hook refuses a commit whose `web/src/generated` is out of date.

| Method | Path | Does |
|---|---|---|
| GET | `/api/health` | `ok` |
| GET | `/api/project?path=` | the project at a path: name and canonical path of the main worktree (any subfolder works; `~` allowed); 404 when the folder is gone or not a git repository |
| POST | `/api/pick-folder` | system folder dialog, returns `{path}` (`null` when cancelled); local only, otherwise 501 |
| POST | `/api/reveal` | reveal a file in Finder / the file manager; local only |
| GET | `/api/worktrees?project=` | the worktrees of the project at that path |
| GET | `/api/paths?worktree=` | every path of the tree, presorted |
| GET | `/api/tree?worktree=&path=` | one directory level (for lazy loading; unused by the UI today) |
| GET | `/api/file?worktree=&path=` | file content: `text`, `binary` or `too_large` |
| GET | `/api/raw?worktree=&path=` | a file's bytes for previews (50 MB at most): image and PDF types from the extension, anything else as a download; `nosniff`, and sandboxed by CSP except PDFs (the viewer is a plugin). With `revision=`, the file as it was in that commit; with `oid=`, that blob (`path` then only gives the type): the sides of image diffs |
| GET | `/api/changes?worktree=` | changes against HEAD, untracked files included, each with `.gitattributes`' `linguist-generated` (one `git check-attr --stdin` for all of them; skipped past 20,000 changed files) |
| GET | `/api/diff?worktree=&path=&old_path=` | both sides of a changed file |
| GET | `/api/search?worktree=&q=&regex=&case_sensitive=&whole_word=&dir=` | content search, grouped by file, with match ranges |
| GET | `/api/events?worktree=` | SSE: `ready`, then `change` events |
| GET | `/api/git/log` | commits (scope, page, filters: message, author, path, hash, branch; first parents only) |
| GET | `/api/git/commit` · `/api/git/patch` | a commit's details · its whole patch |
| GET | `/api/git/blob` · `/api/git/show` | content by object id · a file at a revision |
| GET | `/api/git/file-history` · `/api/git/line-history` · `/api/git/blame` | history of a file · of a line range · blame |
| GET | `/api/git/compare` | changes and commits since the fork from a base ref |
| GET | `/api/git/fork-point` | where HEAD forked from a base ref, ahead / behind, and the ids of HEAD's own commits (capped), for the graph's fork point |
| GET | `/api/git/refs` · `/api/git/repo` | ref search (compare base picker) · web URL, default base, upstream status |
| GET | `/api/git/branches` · `/api/git/remote-branches` · `/api/git/tags` | local branches · remote branches · tags (the latter two filtered, with totals) |
| GET | `/api/git/stashes` · `/api/git/contributors` | stashes · contributors |

## Possible next steps

- Precise go-to-definition and find-references: a symbol index with tree-sitter, or a language server. The regex approach covers common declarations; with many same-named symbols you pick by hand.
- Replace the whole-tree response with `@pierre/trees`' lazy loading (`loadOnExpand`, not yet released on npm as of 1.1.1), backed by the existing `/api/tree`, for even larger repositories.
- Snapshots per agent turn as another diff base (`git write-tree` with a temporary index).
- `git status` still takes 0.3–0.8s on large repositories; git's own fsmonitor (`core.fsmonitor=true`) would help, at the cost of a daemon per repository.
