# Canopy

A read-only web viewer for git worktrees and the changes coding agents make in them. Agents edit the code; Canopy is for looking at it:

- Add several git repositories and keep several of a repository's worktrees open as tabs in the title bar. The + button opens another worktree, and shows beside each one the comments not yet sent to its agent and the files to review again; "统计各工作区的未提交改动" at its bottom counts each worktree's uncommitted files, once, when asked; closing a tab (its ×, a middle-click or the context menu) only hides it, and each worktree keeps its own page state. If the worktree you are looking at was removed (`git worktree remove`) or its project deleted, the next request about it (opening something, a reload) finds it and the view shows a notice with a button to close the tab or remove the project; nothing polls for it.
- File tree (gitignore-aware, filter by name, git status marks) and a syntax-highlighted code viewer. Images and PDFs show as such, and Markdown is rendered: tables, task lists, footnotes, GitHub alerts (`> [!NOTE]`), math (`$…$`, `$$…$$`), Mermaid diagrams and highlighted code blocks; relative links open the file, `#heading` links scroll, relative images load from the worktree. HTML written in Markdown is not rendered; Markdown and SVG switch between preview and source in the header.
- Quick open (showing recently opened and changed files before you type, also reachable from the title bar), project-wide content search, find in file, and Cmd+click to jump to a definition or an imported file.
- Changes view: the files changed against HEAD (untracked files included) on the left as a flat list or compacted directory tree with path filtering and per-file reviewed checkmarks and a reviewed count, reviewed one diff at a time in a single-row header (⌥↓ / ⌥↑ or ] / [ to step files, R to mark reviewed and move on to the next unreviewed file; hunk stepper and ignore-whitespace toggle anchored in the status bar; a file whose only changes are whitespace says so while whitespace is ignored, with a button to show them). When an agent edits a reviewed file again, its mark turns into "待复审" (changed since reviewed) and the review shows only what changed since you marked it, from a copy of the file kept in the browser (V switches to the whole change against HEAD); if the file goes back to what you reviewed, the mark comes back. Lock files and generated code start folded behind a "显示 diff" button: the repository's `.gitattributes` decides when it marks a path `linguist-generated` (or `-linguist-generated`, to keep it open), otherwise the name does (`pnpm-lock.yaml`, `Cargo.lock`, `*.min.js`, `generated/`…). Which lines changed is worked out on the server with git's diff algorithm, so the changes match what `git diff` shows, and a file changed on tens of thousands of lines is diffed in milliseconds. Three diff layouts: split (two columns padded to line up), fluid (after Kaleidoscope: each file as it is, scrolled together, with lines across a gutter joining each change's two sides; a side without lines there shows a line where the change was removed from or goes to; unchanged regions fold behind "N 行未修改" in both columns at once, as in the other layouts; a file added or deleted shows its one side alone) and unified. Comments show in all three; in fluid they sit in the new file's column, and comments on removed lines show in split. A changed image (here, and when opening a file of a commit or a branch comparison) is compared as a picture: side by side, swiped across (drag over it), or one over the other with a slider for the new one's opacity. The pause button in the status bar holds live updates while you read: changes are still noted (the status bar counts them) and appear when you resume. Review comments: hover a line of the diff and click the "+" beside its number (drag it to cover several lines) to write a comment for the agent; "建议修改" (⌘G) in the comment box writes a suggestion: the lines as they should read, shown under the comment and sent to the agent as "replace these lines with …". Comments follow their code as the agent edits: lines that moved take the comment along, and a comment whose lines were changed is listed above the diff as "已过时" (outdated) with the code it quoted. The "评论" button in the side bar lists them all and copies the ticked ones as one prompt, with each file, line and the code it is about quoted, ready to paste into any agent. Copying removes the copied comments (the notice that follows can undo it); until then they stay in the browser.
- Live updates: when an agent changes a file, the page refreshes (server-sent events).
- Git history, read-only, modeled on GitLens and WebStorm's Log:
  - The Git view puts a large commit graph in the middle (responsive columns for message, author, date and hash; the selected commit's details and changed files in a resizable, collapsible panel on the right), with repository info and file history in the side bar. The main area switches between the graph and a branch compare.
  - Commits open in a two-pane changeset dialog (collapsible file list/tree on the left, commit summary and diffs on the right); single files of a commit, compared files and old revisions open in the same dialog; closing it leaves the graph and the selection as they were.
  - Commit graph: branch lanes, merges, ref labels; current branch / local branches / all. Lanes that only pass by are folded so wide history stays readable. Keyboard navigation (↑↓, Enter) and context menus. A row above the commits shows the worktree's uncommitted changes and opens the Changes view. "折叠合并" (fold merges) follows first parents only (`git log --first-parent`): each merge is one row and the commits it brought in are left out.
  - Fork point: in the current branch's graph, the commits it shares with its base (origin/HEAD, main or master) are faded and the commit it forked from is marked, so an agent's own commits stand out; the toolbar shows how far it is ahead of and behind the base, and turns the fading off.
  - Search the graph by message, `@author`, `file:path`, `branch:name` or `#hash`.
  - Repository tab: local and remote branches (ahead / behind upstream, gone upstreams, checked out in a worktree), tags, stashes or contributors, one at a time, picked from a menu at the top so the list gets the whole side bar. Clicking a branch or a contributor filters the graph.
  - Compare: the current branch plus the working tree against a base branch, counted from where they forked (changed files on the left, commits on the right). The base can be searched among tens of thousands of refs.
  - File history (follows renames), history of selected lines (`git log -L`), any file at any revision, blame gutter, and the hovered line's blame in the status bar.

Canopy ships as a single Rust binary; the UI is a static Next.js export embedded in it. No Node at runtime.

## Usage

```sh
pnpm install
pnpm build                  # build the UI, then the release binary
./target/release/canopy     # open http://127.0.0.1:7878
```

Click "+ 添加仓库" (add repository) on the left to pick a folder with the system dialog. When no dialog is available (remote access, or Linux without zenity / kdialog), you can type a path instead; `~` works.

Canopy writes nothing to disk. The project list, preferences and each worktree's page state (last page, tabs, searches, Git view settings) live in the browser's IndexedDB; the theme alone lives in its localStorage, so the page opens in the right colors without a flash. The server keeps no list of its own: each browser sees only the projects added in it (a private window starts empty), and a project whose folder is gone or is no longer a repository shows as missing, with a button to remove it. The address bar shows only the view (`/`, `/changes`, `/git`, `/search`); which project, worktree, file or commit you are looking at is kept per browser tab, so a reload keeps your place, two tabs can show different worktrees, and a new tab opens where you were last. Copying the address does not carry the project or file along. Browsers keep this data per host and port, so always open Canopy at the same address (default `http://127.0.0.1:7878`).

| Flag | Environment | Default | Meaning |
|---|---|---|---|
| `--bind` | `CANOPY_BIND` | `127.0.0.1:7878` | Address to listen on |
| `--token` | `CANOPY_TOKEN` | none | Token required on `/api`. Generated automatically when listening on a non-loopback address |

### Install as an app

Canopy can be installed as a desktop app: in Chrome or Edge, open it at its usual address and choose "Install" from the icon at the right of the address bar or from the browser menu; in Safari on macOS, choose File → Add to Dock. It then opens in its own window with its own icon in the Dock or taskbar. In Chrome and Edge the top bar takes the place of the window's title bar (the arrow button there switches back to a normal one). The app needs the server running, like a browser tab does, and it shares the tab's projects and preferences because it is the same address; if you change `--bind`, install it again from the new address. Browsers install apps only from `https://` or a local address (`127.0.0.1`, `localhost`), so a Canopy reached over the network by plain HTTP opens only as a tab. The development UI (`pnpm dev`, port 3300) installs as a separate app named "Canopy (dev)".

## Shortcuts (aligned with VS Code)

| Shortcut / action | Does |
|---|---|
| ⌘P | Quick open by file name; `name:42` opens at line 42; `>` runs a command, `#` and a commit id opens that commit |
| ⌘⇧P | Command palette: switch views, pause live updates, split / unified diffs, whitespace, change markers, diff colours, fold merges in the graph, wrap, blame, list / tree, side bar, settings |
| ⌃G | Go to line in the current file |
| ⌘⇧F | Search all files (match case, whole word, regex); "Find in Folder" from the explorer's context menu |
| ⌘F | Find in the current file or diff |
| ⌘ + click | Go to definition, or open the imported file |
| F7 / ⇧F7 | Next / previous change in a diff |
| ⌥Z | Toggle word wrap |
| ⌥B | Blame gutter: author, date and commit title beside each block of lines, warmer colors for newer changes; click to see that commit's change to the file |
| ⌘, | Settings (or the gear at the right of the top bar). Appearance: the theme (follow the system, light or dark) and how times show ("3 天前", a date, or date and time). Fonts: three fonts set apart: the UI font, the reading font of rendered Markdown (with its size and line height) and the code font (with its size, line height and ligatures), each picked from a searchable list: the bundled iA Writer fonts, the system's, and every font installed on the machine (Chrome and Edge list them once you allow "use fonts on this device"; elsewhere, common fonts and any name typed in). Editor: word wrap, blame, tab width, and which editor "open in …" uses (VS Code, VS Code Insiders, Cursor, Windsurf, Zed, or none). Diffs: layout (split, fluid, unified), ignoring whitespace, context lines, the inline highlight (by word, by character, none), how changed lines are marked (coloured bars or `+` / `−`), the colours (green and red, or blue and orange for red-green colour blindness; the file lists follow), how strongly changed lines are tinted, changed-files list or tree. Changes apply at once, in every window |
| ⌘B | Show / hide the side bar (or click the active view's icon again) |
| ⌘⇧E / ⌃⇧G | Explorer / Changes |
| ⌥↓ / ⌥↑ or ] / [ | Next / previous changed file in the Changes view |
| R | Changes view: mark the file reviewed and go to the next unreviewed one (again: unmark) |
| N / P | Changes view: next / previous change in the diff (like F7 / ⇧F7) |
| M | Changes view: step through the layouts: split, fluid, unified |
| V | Changes view, for a file changed since reviewed: only what changed since / the whole change |
| Click a line number, Shift + click | Select a line or a range. With lines selected, the header offers their history (`git log -L`) |
| Click / double-click a file | Click opens a preview tab (italic, replaced by the next file); double-click keeps it open |
| Right-click a file or folder | Open, show changes, find in folder, copy path, copy relative path, reveal in Finder, open in your editor (chosen in the settings) |
| Click a breadcrumb | List that folder's entries and jump |

## Development

```sh
pnpm install
pnpm dev                # UI with hot reload at http://127.0.0.1:3300, server on :7979
pnpm exec dekit down    # stop the development stack
pnpm check              # rustfmt, clippy, Biome, tsc
pnpm format             # rustfmt + Biome, writing the fixes
pnpm test
pnpm generate-types     # the front end's API types, from the Rust types (ts-rs)
```

`pnpm dev` starts both halves with [dekit](https://dekit.run) (`dekit.yaml`) and opens its console; the stack keeps running after you close it, and `pnpm dev` reattaches. Editing the UI updates the open page in place. Editing the server rebuilds and restarts it: watchexec keeps the port open in the meantime, so requests made during the rebuild wait instead of failing, and the page registers its projects with the new server by itself. The development ports (3300 and 7979) stay clear of 3000 and of a release instance on 7878; the page at :3300 has its own saved state, separate from :7878.

`pnpm install` also installs the git hooks ([Lefthook](https://lefthook.dev), `lefthook.yml`): Biome and rustfmt on the staged files (fixes are re-staged) and a check that the API types are regenerated before a commit, clippy and the TypeScript check before a push.

Requirements: Rust 1.85+ (edition 2024), Node 20+, pnpm, `git` on the PATH, and [watchexec](https://github.com/watchexec/watchexec) for `pnpm dev` (`brew install watchexec` or `cargo install watchexec-cli`).

Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Notes for coding agents: [AGENTS.md](AGENTS.md).
