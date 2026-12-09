# Canopy Web Agent Guide

## Scope

- This file covers the front end under `web/`; shared rules (commands, product invariants, verification, commits) are in the root [`AGENTS.md`](../AGENTS.md).

## State

- Server data goes through TanStack Query with `staleTime: Infinity`, invalidated precisely by SSE (`modules/workbench/events.ts`); no polling. A component fetches what it shows itself (`useQuery`, shared definitions in `src/api/queries.ts`); never fetch at the top and pass data down.
- Navigation that can be shared and walked back goes in the URL: the view is the route (`app/(workbench)`), the rest the query. A component reads the parameters it needs with `useSearchParams` (through its module's hook). Navigate the Next.js way: `<Link>`, `router.push` (back should return there) or `router.replace` (view switches, UI state) to a URL from `useUrl` (`src/lib/url.ts`). Compute the final URL and navigate once; two navigations in one action race. Only per-click UI state (selected lines) uses `history.replaceState`.
- One store per concern, in its module (`modules/<feature>/*-store.ts`; global preferences in `lib/state/`); a saved store is one record in IndexedDB's `state` table. Follow the zustand docs: `persist` + `createJSONStorage(() => indexedDbStorage)`, with data and actions in the store. Do not build your own persistence layer, and do not write migrations for versions that never shipped.
- persist's `set` writes storage on every call: actions check with `get()` first and call `set` only when something changed.
- The component that shows a piece of state subscribes to it with a selector; do not collect state in the workbench and pass it down. During render, get actions with `useXxx((s) => s.action)`; use `useXxx.getState()` only inside event handlers.
- With the React Compiler on, a hook that reads module-level data must return it from `useSyncExternalStore`'s snapshot; data read beside the call is memoized and never updates (the status bar's "recent change" once never appeared).
- Only `preferences` is synced between windows; the other stores are "what this window is looking at".

## Components

- Next.js 16 is newer than most training data: its docs ship in `node_modules/next/dist/docs/`; read the relevant page before using an API you are unsure of.
- Use third-party components the way their docs show; do not add your own event handling around Radix / shadcn components (a hand-made "create the hover card on hover" once left cards stuck open).
- Add shadcn components with `pnpm dlx shadcn@latest add <name>`. Behind an HTTP proxy the CLI may fail; unset `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY` for it. It writes `from "cn"` and installs an unrelated `cn` package: change the import to `@/lib/utils` and run `pnpm remove cn`.
- Any list that can be long is virtual (`@tanstack/react-virtual` or `components/virtual-list`) with `memo` rows; a list's context menu is one shared `components/list-context-menu`, rows carry only `data-menu-key`.
- Text boxes are their own components using `lib/use-debounced-input.ts`, so a keystroke re-renders only the box.
- Layout (all under `web/src`): `app/` only routes, each page rendering its module (`import { Git } from "@/modules/git"`); `modules/<feature>/` the code of one feature; `components/` shadcn primitives (`components/ui`, never edited: style them with `className` or CSS variables) and a few generic pieces; `api/` the Rust API client, one file per area, with query keys and shared `queryOptions`; `generated/` the API types from Rust (never edited); `lib/` small shared helpers and the global preferences.
- A module: `index.tsx` is its entry component (the route's view) with its hooks in `use-service.ts`; its components are kebab-case folders under `components/` (re-exported by `components/index.ts`); its stores (`*-store.ts`) and the hooks other modules may call (`navigation.ts`: `useOpenFile`, `useOpenCommit`, ...) sit at its root. Components never take navigation callbacks or refs through props.
- A component is a folder: `index.tsx` renders only (no `useState`, `useEffect`, queries or store reads); `use-service.ts` holds every hook and handler and exports one `useService`; `types.ts` its types (no `enum`: `as const` objects); `libs.ts` pure functions; `constants.ts` constants. A presentational component without hooks is just `index.tsx`. Code used by one component lives in its folder; by several in a module, at the module root; by several modules, in `lib/` or `components/`.
- Biome formats and lints (`biome.json`, `pnpm format`): run it before committing (the pre-commit hook does, on staged files).
- A new view is a route under `app/(workbench)` whose page renders its module's page component, which renders `Panels`. The workbench is client-only (loaded with `ssr: false` in the layout), so no SSR workarounds; modules must still not touch browser APIs at import time, since the build imports them.
- Other lazy components use `next/dynamic` with `ssr: false` (options an object literal): only `ssr: false` or `loading` gives one its own Suspense boundary; without it, loading it blanks the whole workbench.
- Every `@pierre/diffs` code view needs `itemMetrics: { lineHeight: LINE_HEIGHT }` (`LINE_HEIGHT` is in `src/lib/highlight.tsx`) so virtual scrolling matches the CSS; otherwise long files cannot be scrolled to the end.

## Interaction And Visuals

- Interactions follow VS Code (shortcuts, preview tabs, context menus).
- The Git and Changes views own the main area; commits, files, compared files and revisions open in the dialog, and closing it leaves the list as it was.
- Neutral surfaces; show state with small marks (letters, dots, thin lines), never large tinted blocks. UI strings are currently Chinese; keep new strings consistent with the surrounding UI.

## Verification

- Check UI changes in a real browser (test instance: see the root `AGENTS.md`).
- Judge performance by main-thread long tasks and frame time; render counts are only a hint. Browser extensions in the test browser (React DevTools, for one) slow pages down and can swallow right-clicks; rule them out before concluding.
- For lane graph changes, compare the output with the unchanged version row by row (`rowShape` without lane positions must match the VS Code port).
