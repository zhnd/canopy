# Canopy 架构

## 总览

```
浏览器（Next.js 静态页面 + shadcn/ui + Tailwind v4）
  ├─ @pierre/trees    文件树：虚拟滚动、搜索、git 状态标记
  ├─ @pierre/diffs    File / MultiFileDiff：代码查看和 diff，放在 Virtualizer 里只渲染可见行
  │    └─ @pierre/highlights（Wasm）在 Web Worker 池里做高亮
  ├─ TanStack Query   服务端数据的请求缓存；staleTime = ∞，数据新鲜度由 SSE 负责
  ├─ zustand          前端状态（lib/state）：偏好、会话、每个 worktree 的页面状态存进 IndexedDB；
  │                   临时界面状态（鼠标所在行）只放内存。组件按选择器只订阅自己用的字段
  ├─ React Compiler   自动记忆化：父组件重新渲染时，props 没变的子组件直接跳过
  └─ EventSource      /api/events → 精确作废受影响的查询
        │ JSON / SSE
Rust 服务（axum）              crates/canopy
  ├─ security   Host 校验（防 DNS rebinding）/ 可选 token
  ├─ api        所有磁盘和 git 操作都放到 spawn_blocking 里执行
  └─ assets     rust-embed 嵌入 web/out；_next/static 永久缓存，带 ETag
        │
领域层                          crates/canopy-core（与 HTTP 无关，全部同步代码）
  ├─ projects   只在内存里的项目白名单（由页面在加载时登记，不写磁盘）
  ├─ worktree   git worktree list --porcelain -z
  ├─ paths      路径约束：只允许普通路径段，canonicalize 后必须仍在 worktree 内
  ├─ pathlist   并行遍历加预排序（与 @pierre/trees 的默认排序一致）
  ├─ fs         读单个文件：4 MB 上限，用 NUL 字节判断二进制
  ├─ search     内容搜索：ignore 并行遍历 + grep-searcher（ripgrep 的引擎），可以中途取消
  ├─ git        status 用 git CLI；HEAD 版本的文件用 gix 读
  └─ watch      每个 worktree 一个 notify 监听器，有订阅者时才存在，自带缓存
                 （事件在回调里按各级 .gitignore 过滤，再自行防抖）
```

## 界面

参考了 WebStorm New UI（岛屿式布局）、VS Code 现代版（标签页、面包屑、同一个文件可在源码和改动之间切换）和 iA Writer（字体与阅读节奏）。

- **布局**：
  - 窗口底色是一块灰色画布（`--canvas`），导航面板和编辑区是浮在上面的圆角“岛屿”（`--island`），中间留缝，可以拖拽调宽。
  - 顶部工具栏、左侧图标导航、底部状态栏都直接放在画布上，不加边框。
  - 编辑区顶部是标签页（按 worktree 记在浏览器的 IndexedDB 里），下面是路径面包屑，然后是代码。
- **字体**：iA Writer Quattro 用于界面，iA Writer Mono 用于代码，iA Writer Duo 用于标题。三套都是 SIL OFL 1.1 协议，原样打包在 `web/app/fonts`（许可证也在那里），通过 `next/font/local` 加载，不需要联网。代码行高 22px，左右留白放宽，读起来更舒服。
- **欢迎页**：用排版代替卡片。大标题是项目名，下面一段话说明工作区当前状态，然后是改动、最近打开、快捷键，左对齐，像一页文档。
- **颜色**：中性灰加 Pierre 的 `#009fff` 作强调色，git 状态用 Pierre 的语义色。浅色模式下岛屿 `#fff`、画布 `#efeff1`；深色模式下岛屿 `#0a0a0a`（与 pierre-dark 的代码区一致）、画布 `#141415`。状态只用小标记表示：字母、圆点、标签页顶部的 2px 线。
- **组件**：shadcn/ui（Radix 版，在 `web/components/ui`）；外框组件在 `web/components/shell`。
- **添加 shadcn 组件**：`cd web && env -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY pnpm dlx shadcn@latest add <name>`。本机代理和 CLI 不兼容，要去掉代理变量直连。加完之后要处理两件事：
  1. 把组件里的 `from "cn"` 改成 `from "@/lib/utils"`；
  2. 执行 `pnpm remove cn`。CLI 每次都会把这个无关的 npm 包装回来。

## 关键设计

**只读，也不留痕迹。** 服务端不写任何文件：项目列表只在内存里，页面加载时由浏览器重新登记。调用 git 时设置 `GIT_OPTIONAL_LOCKS=0`，所以 `git status` 不会去抢 `index.lock`，也就不会卡住 agent 自己的 git 操作。

**访问控制靠白名单。** 每个带路径的请求都要指定 `wt`（worktree 绝对路径），而它必须出现在某个已登记项目的 `git worktree list` 结果里。白名单查不到时会重新读取一次 worktree 列表，因为 agent 可能刚执行过 `git worktree add`。之后的相对路径还要经过 `paths::resolve` 校验：拒绝 `..` 和绝对路径，跟随符号链接后也必须仍在 worktree 内。

**混合使用 git CLI 和 gix。**
- `status` 和 `worktree list` 调 git 命令行。git 自己有 fsmonitor 和 untracked cache，是最快、语义也最准确的实现。
- 读 HEAD 里的文件内容用 gix，免得每打开一个文件就启动一个进程。

**文件树一次性返回，由服务端预排序。** `/api/paths` 用 `ignore` 的并行遍历器列出所有没被忽略的路径（完整遵守各级 `.gitignore`），再按 `@pierre/trees` 的默认排序规则排好：目录在前、不区分大小写、数字按自然顺序。前端用 `preparePresortedFileTreeInput` 直接使用，不再排序。
- 实测 2.75 万条路径：接口约 95～160ms，brotli 压缩后约 150KB，与 JS 排序的结果逐条一致。
- 上限 30 万条，超过时返回 `truncated` 并在界面提示。
- 文件增删时，前端对比新旧路径集合，用 `model.batch(add/remove)` 增量更新，不重建整棵树。

**实时刷新。**
```
notify（FSEvents/inotify，启动时不扫描目录树）
  → 在回调里过滤：各级 .gitignore + info/exclude；.git 内部只保留 index/HEAD/refs/logs
  → 防抖线程：静默 150ms 就发出，持续有事件时最多攒 1s
  → 作废缓存 → broadcast → SSE "change" {scope: files|git|resync, paths}
  → 前端只作废相关查询（只有当前在用的查询才会真正重新请求）
```
为大型 monorepo 设计（实测 112 万个文件，其中 2.7 万个没被忽略）。
- 不用 `notify-debouncer-full`：它在 macOS 上启动时要扫描整棵树建 FileIdMap，112 万个文件时会卡住。现在启动只要约 5ms。
- node_modules、`.next` 里的构建写入在回调里就被丢弃，不进防抖队列，也不会作废缓存。
- `.gitignore` 的匹配器按目录懒加载并缓存。某个 `.gitignore` 改了，就清空缓存重建。
- 监听器由 `Arc<Watch>` 持有，每个 SSE 连接持有一份引用，`WatchHub` 只保存 `Weak`。所以没人看的 worktree 不会被监听，最后一个页面关闭后监听器自动释放。
- 监听存在时，`git status` 和路径列表都会缓存。缓存带 generation 计数：计算期间如果文件变了，算出的结果直接丢弃，不写回缓存。路径列表只在新建、删除、重命名时作废，普通修改不会触发。
- 同一时间只算一次（single-flight）：`git status` 在大仓库里要 0.3～0.8s，并发请求会等正在算的那一次，然后直接读缓存。
- linked worktree 的 git 目录位于主仓库的 `.git/worktrees/<name>`，会额外监听，这样 commit、add 之类的操作也能推送到前端。
- 实测从外部改文件到 diff 刷新到页面：约 200ms。

**不让页面卡死。** 浏览器对同一个地址最多开 6 个 HTTP/1.1 连接，只要有几个请求卡住，整个页面就动不了。所以：
- 普通 API 一律 30 秒超时，超时返回 504。
- 前端把 TanStack Query 的 `signal` 传给 fetch，离开当前视图就取消请求。
- 启动监听时不持有全局锁，数据请求永远不用等监听启动完。
- 改动列表分批渲染（每次 500 条）。

**添加仓库用系统对话框。** 浏览器拿不到文件的绝对路径，但服务本来就跑在本机，所以 `POST /api/pick-folder` 由服务端弹出系统的文件夹选择框（macOS 用 `osascript choose folder`，Linux 用 zenity 或 kdialog）。只在监听本机地址时开放；其他情况返回 501，前端退回手动输入路径。

**搜索和跳转。**
- 全局搜索（`/api/search`）用 ripgrep 的库实现：遵守各级 `.gitignore`，跳过二进制和大于 2MB 的文件，最多 5000 条结果。客户端断开连接（继续输入或切换视图）时，`CancelOnDrop` 会设置取消标记，遍历随即停止。2.7 万个文件全量扫描约 250ms。返回的匹配位置已换算成 UTF-16 偏移，前端可以直接用 `slice` 截取。
- 快速打开在前端做，直接复用 `/api/paths` 已经拿到的路径列表，用模糊匹配给结果打分；文件名命中、连续字符、单词开头的得分更高。
- 代码查看改用 `@pierre/diffs` 的 `CodeView`，自带 Cmd+F 搜索面板、`scrollTo` 跳到指定行、`setSelectedLines` 高亮。Cmd+点击依赖 `onTokenClick`，需要开启 `useTokenTransformer`，否则 token 元素上没有 `data-char`，点击识别不了。
- 跳转不依赖语言服务（LSP）：import 路径结合路径列表解析，相对路径精确解析，`@/` 这类别名按最近的同名路径匹配；“跳到定义”是用一组常见声明写法的正则做全局搜索，只有一个结果就直接跳，否则弹出列表让你选。
- 跳转历史保存在 URL（`path`、`line`）里，打开文件或跳到某一行都会调 `pushState`，所以浏览器的前进和后退可以直接用。

**Git 历史（参考 GitLens，只读）。**
- 后端代码在 `history.rs`，全部调用 git 命令行，输出字段用 `\x1f` 分隔、记录用 `\x1e` 分隔，提交说明里出现任何字符都不会打乱解析。提交号会先校验，拒绝以 `-` 开头的参数。
- 接口：
  - `/api/git/log`：提交列表，按拓扑排序，每页 300 个。范围有三种：当前分支（HEAD 和它的上游分支，与 VS Code 默认一致）、本地分支、全部。
  - `/api/git/commit`：提交详情。基准是第一个父提交，所以合并提交也按第一个父提交来算改动。
  - `/api/git/patch`：整个提交的补丁，带 `--full-index`，超过 6MB 时只保留完整的前几个文件。
  - `/api/git/blob`：用 gix 按对象号读取文件内容，在展开 diff 上下文时使用。
  - `/api/git/file-history`：文件历史，用 `--follow` 跟踪重命名。
  - `/api/git/blame`：逐行追溯，用 `--porcelain` 格式，结果合并成连续的行段。
- 提交图的泳道布局和绘制移植自 VS Code 的 Source Control Graph（`scmHistory.ts`，MIT 协议，出处写在 `web/lib/graph.ts` 文件头）。我改了三点：输出纯数据，由 React 渲染；查找父提交从线性扫描改成用 Map；行高改成 26px，并相应修正了弧线终点。列表用 `@tanstack/react-virtual` 做虚拟滚动，滚动时继续加载下一页。
  - 泳道折叠（参考 GitLens 的 lane folding 和 JetBrains 的 long edges）：屏幕上可见的行共用一套泳道位置（`lanePositions`），这样上下行仍然对齐。在这些行里有提交节点、汇入或合并分叉出去的泳道保持完整宽度（11px）；只是穿过的泳道（直线，或因左边泳道结束而左移）折叠成 3px，连续的折叠泳道合成一束，最多占 9px，画得更细更淡；左移的弯道按实际空间收紧。位置相同时返回同一个数组，提交行不会因此重复渲染。在 ai-video-collection 上，一屏 40 行的泳道图宽度：当前分支从 300～850px 降到大多 60～250px，全部分支从 870～1700px 降到 185～550px；不折叠时的画法和 VS Code 移植版逐字一致。提交列整体裁剪，不会溢出到作者列；宽度不够时分支标签先收缩，再被裁掉，标题至少保留 6rem。
  - 泳道按页增量排列（`layoutPages`）：每一行只依赖上一行留下的泳道，所以每页排好的行和排完后的泳道状态，按 TanStack Query 返回的那一页提交数组缓存（WeakMap）。加载下一页时，只从上一页末尾接着排新的一页；已经排好的行对象保持不变，提交行的 memo 不会失效。只有当前分支或上游的颜色变化时，才整体重排。合并提交另一个父提交的颜色，只在同一页里查找。在 ai-video-collection 上，6000 个提交的结果和整体重算完全一致；每加载一页从最多 37ms 降到 1～5ms。
- 提交图的交互对齐 VS Code 的源代码管理图：
  - 单击文件，编辑区打开这个文件在这次提交里的左右对比 diff（`CommitFileDiff`）。两侧的完整内容按 `diff-tree --raw` 给出的对象号，通过 `/api/git/blob` 读取，所以上下文可以展开，F7 也能用。顶部信息栏可以在这次提交的多个文件之间切换上一个 / 下一个。
  - 提交行右侧的按钮打开“整个提交”页。
- 对比（`/api/git/compare`）：先用 `merge-base` 找到当前分支和基准分支的分叉点，再算从分叉点到 HEAD（或到工作区，再加上未跟踪的文件）的改动。领先 / 落后的数字来自 `rev-list --left-right --count`。如果某个文件对象号全为 0，表示新的一侧要从工作区读取。基准分支选择器调用 `/api/git/refs` 在服务端过滤，因为这个仓库有 1.1 万个分支和标签。基准参数经过 `check_ref` 校验，拒绝 `-` 开头的参数和 `..` 这样的范围写法。
- 提交图搜索：前端解析 GitLens 风格的搜索语法，转成 `git log` 的 `--grep` / `--author` / 路径参数（不区分大小写，按纯文本匹配，不当正则）；`#提交号` 直接取那一个提交。
- 选中行的历史：`/api/git/line-history` 调用 `git log -L start,end:path --no-patch`（最多 200 个提交），结果显示在 Git 视图“文件历史”标签的行范围模式里。
- 查看文件在某个版本的内容：`/api/git/show` 用 gix 的 `rev_parse_single` 解析版本，再在对应提交里查找文件（需要开启 gix 的 `revision` 特性）；文件在那个版本里不存在时返回 `null`。`RevisionView` 复用 `CodeViewer`（传入数据来源和信息栏），可以在这个文件历史里的相邻版本之间前后切换。
- 各视图的主区域：文件视图是编辑器（标签页）；改动视图是 `ChangeReview`（逐个看 diff，URL 参数 `chg`，不打开编辑器标签页）；Git 视图是 `GraphView`（大提交图加详情栏）或 `CompareView`（对比），用主区域顶部的开关切换。侧栏 `GitPane` 只放仓库和文件历史两个标签。从这些视图里「打开文件」会切回文件视图。
- Git 视图：提交图的搜索框由 App 管理，所以点侧栏的分支或贡献者，能直接给提交图设置筛选。
- Git 详情弹窗：提交（`commit`）、提交里的文件（`commit` 加 `cpath`）、对比里的文件（`cmp` 加 `cpath`）、历史版本（`rev` 加 `cpath`）都显示在 App 的一个 Dialog 里。它们仍然写在 URL 里，所以浏览器后退会关闭弹窗；底下的侧栏列表和编辑区标签不受影响。
- `/api/git/repo` 返回相对上游的领先 / 落后（`rev-list --left-right --count @{upstream}...HEAD`），显示在顶栏和 Git 视图的标题栏里。
- `ChangedFiles`：改动文件可以按列表或目录树显示（目录树会合并只有一个子目录的文件夹链），偏好保存在浏览器的 IndexedDB 里，用在对比视图和提交图的详情栏里。
- 「仓库」标签（`RepoPane`）：
  - 本地分支：`for-each-ref` 一次取出领先 / 落后上游、上游是否已删除（`gone`）、被哪个 worktree 检出（`%(worktreepath)`）。
  - 远程分支、标签：数量上万，在服务端过滤，最多返回 100 个，同时返回匹配的总数。
  - Stash：`stash list`。stash 本身是一个特殊提交，第一个父提交就是保存时所在的提交，所以直接复用提交视图。
  - 贡献者：一次 `git log --use-mailmap --format=%aN%x1f%aE%x1f%at` 统计提交数和首次 / 最近提交时间（7 万个提交约 0.5 秒）。不统计增删行数，因为 `--numstat` 光统计近 30 天就要 3 秒。
  - 提交列表的筛选新增 `branch`，经过 `check_ref` 校验后，代替默认的范围参数传给 git。
- 逐行追溯栏：在 `CodeView` 左侧单独渲染一列，读取一个已渲染行的实际位置，再按 22px 行高推算其余各行，所以能和虚拟滚动保持同步。开启时代码区强制不换行。块的标签会吸顶。
- 提交详情：后端返回的补丁先用 `@pierre/diffs` 的 `parsePatchFiles` 解析，再交给 `CodeView` 渲染，每个文件一段 diff，提交信息放在 `renderCodeViewHeader` 里。补丁里只有改动附近的几行；展开折叠区域时，`loadDiffFiles` 会按补丁里的完整对象号去取两侧的完整文件。
- 每当 git 元数据变化（提交、切换分支等），SSE 都会让提交列表、文件历史和逐行追溯的缓存失效。

**diff 在浏览器里计算。** 服务端只返回两边的原文（HEAD 和工作区）。`@pierre/diffs` 负责计算 diff，并在 worker 里完成高亮。

## 前端状态与渲染性能

状态按来源分成四类，各放各的地方：

| 状态 | 放在哪里 | 例子 |
|---|---|---|
| 服务端数据 | TanStack Query（SSE 精确作废） | 文件、改动、提交历史、搜索结果 |
| 可分享、可后退的导航 | URL（`lib/selection.ts`） | 项目、worktree、视图、文件和行号、弹窗里的提交 |
| 需要记住的页面状态 | zustand + `persist`，存 IndexedDB（`lib/state/`） | 偏好、项目列表、每个 worktree 的标签页、Git 视图设置、搜索词 |
| 临时界面状态 | zustand，只在内存（`lib/state/line-blame.ts`） | 鼠标所在的代码行 |

`lib/state/` 按业务场景划分，一个场景一个 zustand store，数据和修改它的函数都写在 store 里。要保存的 store 用 zustand 官方的 `persist` + `createJSONStorage`，存储引擎是 idb-keyval 写的 `StateStorage`（文档里自定义存储的写法）。IndexedDB 里只有一个库 `canopy`、一张表 `state`，**每个 store 是表里的一条记录**，键是 store 的 `name`，值是它的 JSON：

| 文件 | store（记录名） | 场景 | 保存 |
|---|---|---|---|
| `preferences.ts` | `usePreferences`（`preferences`） | 显示偏好：自动换行、逐行追溯、diff 布局、列表 / 目录树、仓库标签的展开分组、面板布局 | 是 |
| `projects.ts` | `useProjects`（`projects`） | 项目路径列表。`loadProjects` 是 `keys.projects` 的查询函数：首次加载时按顺序把保存的项目登记给服务端，再用服务端的列表更新这条记录 | 是 |
| `session.ts` | `useSession`（`session`） | 上次所在的 worktree（全局和每个项目各一个）、每个 worktree 上次的页面地址 | 是 |
| `editor.ts` | `useEditorStore`（`editor`） | 每个 worktree 的标签页（VS Code 预览标签规则）和最近文件 | 是 |
| `git-view.ts` | `useGitViewStore`（`git-view`） | 每个 worktree 的 Git 侧栏标签、主区域（提交图 / 对比）、提交图搜索词和范围 | 是 |
| `search.ts` | `useSearchStore`（`search`） | 每个 worktree 的文件内容搜索：搜索词和选项 | 是 |
| `line-blame.ts` | `useLineBlame` | 鼠标所在的代码行（状态栏的当前行追溯） | 否 |

公用部分：

- `storage.ts`：IndexedDB 存储（`createJSONStorage(() => indexedDbStorage)`）和 `useHydrated`。
- 多个窗口：只有设置（`preferences`）在窗口之间同步，因为它是全局的，和 VS Code 改设置后所有窗口生效一样。写入后用 BroadcastChannel 通知其他窗口，它们对 `usePreferences` 调 `rehydrate()`（文档「storage 事件时重新读取」的写法，IndexedDB 没有 `storage` 事件）。其他记录是「这个窗口在看什么」，各窗口各管各的，不同步；项目列表以服务端为准，每次加载都会更新。
- `worktrees.ts`：按 worktree 存的几个 store 共用的 `patchWorktree`：没有变化时返回 null；最多记 60 个 worktree，按最近使用淘汰。
- 加载：每个 store 创建时自己从 IndexedDB 读取自己的记录（persist 默认行为）。IndexedDB 是异步的，第一次渲染时 store 还没读完，所以 App 用 `useHydrated`（文档里 `useHydration` 的写法：`hasHydrated` + `onFinishHydration`）等这几个 store 第一次读完再渲染；设置被其他窗口改动后的重新读取不算，不会让应用卸载。打开根地址时跳回上次的页面，写在 `session` 的 `onRehydrateStorage` 回调里。
- persist 包装过的 `set` 每次调用都会写一次存储，所以各个 action 先用 `get()` 判断有没有变化，真有变化才 `set`。

减少渲染的做法：

- 状态由显示它的组件自己订阅，`Workbench` 不再中转：例如状态栏自己订阅鼠标所在行，提交图自己订阅搜索词和范围，Git 侧栏自己订阅当前标签。
- 输入框单独成组件，并用 `useDebouncedInput` 防抖：敲键盘只重新渲染输入框，停顿后才提交给 store，列表这时才刷新。
- 虚拟列表的行用 `memo` 包起来（`CommitRow`），滚动时只渲染新进入视野的行。
- 可能很长的列表都是虚拟列表，只渲染看得见的行：改动文件（`ChangedFiles`，列表和目录树都是，目录树先按展开状态拍平成行）、左侧改动列表、内容搜索结果、文件历史、对比视图的提交列表（`shell/VirtualList`，行高按实际内容测量，滚到底部自动加载下一页）。
- 右键菜单一个列表共用一个（`shell/ListContextMenu`）：行上只放 `data-menu-key`，右键时按它显示那一行的菜单项。不做提交悬停卡片：它显示的信息在提交图的详情栏、文件历史的列表项和状态栏里都已经有了。
- 首屏只加载文件树、代码查看和搜索面板；Git 视图、改动视图、提交详情弹窗、快速打开和跳转定义选择框都用 `next/dynamic` 按需加载，快速打开和选择框第一次用到时才挂载。
- React Compiler 自动缓存组件里的 JSX 和回调。

在 ai-video-collection 上用 React 提交钩子统计渲染的组件数，对比改造前后：

| 操作 | 改造前 | 改造后 |
|---|---|---|
| 鼠标在代码上经过 30 行 | 10290 | 62 |
| 切换两次自动换行 | 686 | 36 |
| 提交图搜索框输入 8 个字符 | 28256 | 72 |
| 提交图滚动约 430 行 | 23355 | 4808（共享右键菜单、去掉悬停卡片） |
| 对比视图打开 2458 个文件 | 6695，渲染 2759 行，最长卡顿 146ms | 1282，只渲染 29 行 |
| 仓库标签（286 个分支） | 1617 | 256 |
| 内容搜索 5000 多处匹配 | 529 | 173 |

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/projects` | 项目列表 |
| POST | `/api/projects` `{path}` | 登记项目（任意子目录都行，会解析到主 worktree；支持 `~`） |
| DELETE | `/api/projects/{id}` | 移除登记，不动磁盘文件 |
| POST | `/api/pick-folder` | 弹出系统文件夹选择框，返回 `{path}`，取消时为 `null`；只在本机可用，否则 501 |
| GET | `/api/projects/{id}/worktrees` | worktree 列表 |
| GET | `/api/paths?wt=` | 整棵树的路径，已预排序 |
| GET | `/api/tree?wt=&path=` | 单层目录（按需加载用，目前前端没用） |
| GET | `/api/file?wt=&path=` | 文件内容：`text`、`binary` 或 `too_large` |
| GET | `/api/changes?wt=` | 相对 HEAD 的改动，包括未跟踪文件 |
| GET | `/api/diff?wt=&path=&old_path=` | 两边的文件内容 |
| GET | `/api/search?wt=&q=&regex=&case_sensitive=&whole_word=` | 内容搜索，按文件分组，带匹配位置 |
| GET | `/api/events?wt=` | SSE：先发 `ready`，之后是 `change` |

## 后续可以做

- 精确的跳转到定义和查找引用：用 tree-sitter 建符号索引，或者接语言服务（LSP）。目前的正则做法覆盖常见声明写法，同名符号多时需要手动选。

- 用 `@pierre/trees` 的按需加载 API（`loadOnExpand`，npm 1.1.1 还没发布）替换整树返回，接现成的 `/api/tree`，用于超大仓库。
- 更多 diff 基准：相对基准分支（看一个 worktree 一共改了什么）、按 agent 轮次打快照（`git write-tree` 加临时 index）。
- 改动列表改成真正的虚拟滚动（目前是每批 500 条分批渲染）。
- `git status` 在大仓库里仍要 0.3～0.8s。可以考虑开启 git 自带的 fsmonitor（`core.fsmonitor=true`），代价是每个仓库会多一个后台守护进程。
- 在 diff 上选中几行写评论，回传给 agent。
