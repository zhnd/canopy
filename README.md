# Canopy

A read-only web viewer for git worktrees and the changes coding agents make in them. Agents edit the code; Canopy is for looking at it:

- Register several git repositories and switch between their worktrees.
- File tree (gitignore-aware, filter by name, git status marks) and a syntax-highlighted code viewer.
- Quick open, project-wide content search, find in file, and Cmd+click to jump to a definition or an imported file. Browser back / forward walks the jump history.
- Changes view: the files changed against HEAD (untracked files included) on the left, their diffs reviewed one at a time in the middle (⌥↓ / ⌥↑ to step), without taking over the editor tabs. Split or unified diffs.
- Live updates: when an agent changes a file, the page refreshes (server-sent events).
- Git history, read-only, modeled on GitLens and WebStorm's Log:
  - The Git view puts a large commit graph in the middle (columns for message, author, date and hash; the selected commit's details and changed files on the right), with repository info and file history in the side bar. The main area switches between the graph and a branch compare.
  - Commits, files of a commit, compared files and old revisions open in a dialog; closing it leaves the graph and the selection as they were.
  - Commit graph: branch lanes, merges, ref labels; current branch / local branches / all. Lanes that only pass by are folded so wide history stays readable. Keyboard navigation (↑↓, Enter) and context menus.
  - Search the graph by message, `@author`, `file:path`, `branch:name` or `#hash`.
  - Repository tab: local and remote branches (ahead / behind upstream, gone upstreams, checked out in a worktree), tags, stashes and contributors. Clicking a branch or a contributor filters the graph.
  - Compare: the current branch plus the working tree against a base branch, counted from where they forked (changed files on the left, commits on the right). The base can be searched among tens of thousands of refs.
  - File history (follows renames), history of selected lines (`git log -L`), any file at any revision, blame gutter, and the hovered line's blame in the status bar.

Canopy ships as a single Rust binary; the UI is a static Next.js export embedded in it. No Node at runtime.

## Usage

```sh
make build                  # build the UI, then the release binary
./target/release/canopy     # open http://127.0.0.1:7878
```

Click "+ 添加仓库" (add repository) on the left to pick a folder with the system dialog. When no dialog is available (remote access, or Linux without zenity / kdialog), you can type a path instead; `~` works.

Canopy writes nothing to disk. The project list, preferences and each worktree's page state (last page, tabs, searches, Git view settings) live in the browser's IndexedDB, and the page registers the projects with the server again when it loads. Reloading or restarting the server keeps your place, and opening the bare address returns to the last page. Browsers keep this data per host and port, so always open Canopy at the same address (default `http://127.0.0.1:7878`).

| Flag | Environment | Default | Meaning |
|---|---|---|---|
| `--bind` | `CANOPY_BIND` | `127.0.0.1:7878` | Address to listen on |
| `--token` | `CANOPY_TOKEN` | none | Token required on `/api`. Generated automatically when listening on a non-loopback address |

## Shortcuts (aligned with VS Code)

| Shortcut / action | Does |
|---|---|
| ⌘P | Quick open by file name; `name:42` opens at line 42 |
| ⌃G | Go to line in the current file |
| ⌘⇧F | Search all files (match case, whole word, regex); "Find in Folder" from the explorer's context menu |
| ⌘F | Find in the current file or diff |
| ⌘ + click | Go to definition, or open the imported file |
| F7 / ⇧F7 | Next / previous change in a diff |
| ⌥Z | Toggle word wrap |
| ⌥B | Blame gutter: author, date and commit title beside each block of lines, warmer colors for newer changes; click to see that commit's change to the file |
| ⌘B | Show / hide the side bar (or click the active view's icon again) |
| ⌘⇧E / ⌃⇧G | Explorer / Changes |
| ⌥↓ / ⌥↑ | Next / previous changed file in the Changes view |
| Click a line number, Shift + click | Select a line or a range; the selection is in the URL, so it can be shared. With lines selected, the header offers their history (`git log -L`) |
| Click / double-click a file | Click opens a preview tab (italic, replaced by the next file); double-click keeps it open |
| Right-click a file or folder | Open, show changes, find in folder, copy path, copy relative path, reveal in Finder, open in VS Code |
| Click a breadcrumb | List that folder's entries and jump |
| Browser back / forward | Walk the jump history |

## Development

```sh
make dev-server   # terminal 1: Rust server on :7878
make dev-web      # terminal 2: Next dev server on :3000, /api proxied to :7878
make check        # fmt + clippy + tsc
make test
```

Requirements: Rust 1.85+ (edition 2024), Node 20+, pnpm, and `git` on the PATH.

Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Notes for coding agents: [AGENTS.md](AGENTS.md).
