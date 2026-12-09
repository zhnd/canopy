# Canopy Web Agent Guide

## Scope

- This file covers the front end under `web/`; shared rules (commands, product invariants, verification, commits) are in the root [`AGENTS.md`](../AGENTS.md).

## State

- Server data goes through TanStack Query with `staleTime: Infinity`, invalidated precisely by SSE (`lib/events.ts`); no polling.
- Navigation that can be shared and walked back goes in the URL (`lib/selection.ts`); page state to remember goes in `lib/state/`; frequently changing UI state that is not saved (like the hovered line) goes in a store without persistence.
- `lib/state/` has one store per concern, each one record in IndexedDB's `state` table. Follow the zustand docs: `persist` + `createJSONStorage(() => indexedDbStorage)`, with data and actions in the store. Do not build your own persistence layer, and do not write migrations for versions that never shipped.
- persist's `set` writes storage on every call: actions check with `get()` first and call `set` only when something changed.
- The component that shows a piece of state subscribes to it with a selector; do not collect state in `Workbench` and pass it down. During render, get actions with `useXxx((s) => s.action)`; use `useXxx.getState()` only inside event handlers.
- With the React Compiler on, a hook that reads module-level data must return it from `useSyncExternalStore`'s snapshot; data read beside the call is memoized and never updates (the status bar's "recent change" once never appeared).
- Only `preferences` is synced between windows; the other stores are "what this window is looking at".

## Components

- Next.js 16 is newer than most training data: its docs ship in `node_modules/next/dist/docs/`; read the relevant page before using an API you are unsure of.
- Use third-party components the way their docs show; do not add your own event handling around Radix / shadcn components (a hand-made "create the hover card on hover" once left cards stuck open).
- Add shadcn components with `pnpm dlx shadcn@latest add <name>`. Behind an HTTP proxy the CLI may fail; unset `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY` for it. It writes `from "cn"` and installs an unrelated `cn` package: change the import to `@/lib/utils` and run `pnpm remove cn`.
- Any list that can be long is virtual (`@tanstack/react-virtual` or `components/shell/VirtualList`) with `memo` rows; a list's context menu is one shared `components/shell/ListContextMenu`, rows carry only `data-menu-key`.
- Text boxes are their own components using `lib/use-debounced-input.ts`, so a keystroke re-renders only the box.
- Views off the first screen load with `next/dynamic`; its options must be an object literal. The app is client-only (`app/page.tsx`): there is no server rendering, so no `ssr` option and no SSR workarounds.
- Every `@pierre/diffs` code view needs `itemMetrics: { lineHeight: LINE_HEIGHT }` (`LINE_HEIGHT` is in `lib/highlight.tsx`) so virtual scrolling matches the CSS; otherwise long files cannot be scrolled to the end.

## Interaction And Visuals

- Interactions follow VS Code (shortcuts, preview tabs, context menus).
- The Git and Changes views own the main area; commits, files, compared files and revisions open in the dialog, and closing it leaves the list as it was.
- Neutral surfaces; show state with small marks (letters, dots, thin lines), never large tinted blocks. UI strings are currently Chinese; keep new strings consistent with the surrounding UI.

## Verification

- Check UI changes in a real browser (test instance: see the root `AGENTS.md`).
- Judge performance by main-thread long tasks and frame time; render counts are only a hint. Browser extensions in the test browser (React DevTools, for one) slow pages down and can swallow right-clicks; rule them out before concluding.
- For lane graph changes, compare the output with the unchanged version row by row (`rowShape` without lane positions must match the VS Code port).
