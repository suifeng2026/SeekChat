# SeekChat Domain Glossary

Canonical terminology for SeekChat modules and UI surfaces.

## Core Modes & Navigation

- **群聊模式 (Chat Mode)**: SeekChat's four-column desktop workspace (`#nsc-app-shell`) overlaid on NodeSeek browse routes while keeping the native top bar (`#nsk-head`).
- **原版模式 (Native Mode)**: NodeSeek's native forum layout (`#nsk-frame`), entered either via the mode switch button or via double-collapse header linkage when reading a post.
- **双收缩联动 (Double-Collapse Linkage)**: Automatically or manually switching the active post view to Native Mode when both the left navigation pane and topic list pane are collapsed.

## Channels, Read Tracking & Notifications

- **已读足迹 (Read History)**: Persistent record (`state.readMap`) of opened posts (`postId`, `title`, `author`, `category`, `replies`, `ts`), used to compute unread dots (`未读`), new-reply deltas (`+N`), and `已读` status.
- **未读增量 (`+N` Delta)**: Number of replies added since the user last opened a post (`currentReplies - readMap[postId].replies`).
- **较早未读 (Server-Side Older Unread)**: Unread notification count reported by `/api/notification/unread-count` that exceeds the locally loaded notification pages.
- **通知合并组 (Merged Notification Group)**: Two or more UID `5230` system notifications from the same actor targeting the same post or comment (specifically `⭐ 点赞` + `🍗 鸡腿`) collapsed into a single card whose click marks all member notification IDs read.

## Search & Indexing

- **全量索引 (Full Index)**: Concurrent two-worker pagination across all pages of a user's topics, comments, or collections until completion (`fullIndexed = true`), persisted by `uid:kind`.
- **增量同步 (Incremental Sync)**: Page-1-forward fetch that stops as soon as it reaches items already present in the cached full index.

## Stardust Ledger

- **星辰流水方向 (Stardust Direction)**: Classification of `/api/stardust/list` records by query side and actor role (`upvote_in`, `upvote_out`, `transfer_in`, `transfer_out`), where `peer_id` denotes sender and `member_id` denotes receiver.
- **流水预览抽屉 (Ledger Preview Drawer)**: In-hub slide-over panel (`#nsc-sd-drawer`) showing floor context or bilateral stardust history without navigating away from SeekChat.

## Right Info Panel

- **右栏功能区 (Right Panel Mode)**: Top-level mode switch in the right column (`社交 | 监控 | 邮箱 | 书签`) sharing space below the user identity card; `书签` supports category filtering (`全部 | 常用 | 教程 | 工具 | 其他`), pinning, and hover-only compact actions.
- **Seek.li 邮箱联动 (Seek.li Mail Integration)**: Quick launch (`✉` icon in `.user-head .menu`) and isolated OpenAPI (`https://seek.li/openapi/v1`) multi-mailbox inbox with OTP auto-extraction.
- **官方中介助手 (Official Agent Assistant)**: Lightweight modal (`#nsc-agent-backdrop`) integrating `https://agent-api.nodeseek.org` via HMAC-SHA256 request signing and `ns-connect` auth for browsing online agents, initiating trades/DMs, and checking user risk.
- **UI 样式预设系统 (UI Preset System)**: Configurable level KPI presets (`minimal` / `card` / `glass` / `neon`, segmented cell progress bars), credit/stardust feed presets (`feedStyle` / `feedLayout`, defaulting to `minimal` + `grid`), leaderboard layout presets (`center` / `compact` / `grid`), left-nav section tuning (`navTuning`), and 6-axis contrast-checked custom theme color combinations (`light` / `dusk` / `dark` bases).
- **页码快速索引条 (Page Index Rail)**: Floating macOS frosted index bar (`#nsc-page-rail`) displayed on the right edge of the reading stage only when `totalPages > 5`, synced with scroll viewport and `navigateToRoomPage`.
- **三态编辑屏宽 (Three-State Editor Screen)**: Cycling composer width/height preset (`default` → `medium` → `wide`) across both native `.md-editor` and fallback `buildUnifiedComposer` for comfortable side-by-side split preview.
- **全局搜索调度器 (`SearchDispatcher`) & `[搜索 | 用户]` 二联开关**: Centralized search coordinator in `02-utils-api.js` bridging instant local filtering (`channelData` + `readMap` + user cache) with official `/search` (all-site or category-scoped) and `/member` queries inside an isolated transient `state.searchSession`, paired with `#nsc-list-mode-switch` and `#nsc-search-history-bar`.
- **顶栏全局折叠 (`nsc-head-collapsed`)**: Collapses the native `<header>` (`LS.HEAD_COLLAPSED`) to maximize vertical reading space while keeping `#nsc-head-expand-btn` / `#nsc-chat-head-expand-btn` and `#nsc-head-native-fallback-btn` accessible inside `#nsc-app-shell`.
- **十二栏工作台 (`12-Section Workbench`)**: Lazy-mounted configuration modal (`core-workbench-base.js`) organized into 12 four-character sections (`外观主题`..`社区鸣谢`).
