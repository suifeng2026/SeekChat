# SeekChat Domain Glossary

Canonical terminology for SeekChat modules and UI surfaces.

## Core Modes & Navigation

- **SeekChat 模式 (Chat Mode)**: `#nsc-app-shell` 上的工作台；桌面四栏，窄屏（`<= 768px`）默认全屏展示阅读区，通过顶部抽屉按钮与左/右侧边缘浮动拇指抓手在互斥浮层抽屉之间切换（支持 `LS.MOBILE_LIST_PINNED` 顶部分栏固定列表，`769–860px` 同步保留右栏抽屉）。点击遮罩、`Escape` 或选帖自动关闭。门图标的名称描述下一步动作：「切回原版」或「回到 SeekChat」。
- **原版模式 (Native Mode)**: NodeSeek's native forum layout (`#nsk-frame`), entered either via the mode switch button or via double-collapse header linkage when reading a post.
- **双收缩联动 (Double-Collapse Linkage)**: Automatically or manually switching the active post view to Native Mode when both the left navigation pane and topic list pane are collapsed.

## Channels, Read Tracking & Notifications

- **已读足迹 (Read History)**: Persistent record (`state.readMap`) of opened posts (`postId`, `title`, `author`, `category`, `replies`, `ts`), used to compute unread dots (`未读`), new-reply deltas (`+N`), and `已读` status.
- **未读增量 (`+N` Delta)**: Number of replies added since the user last opened a post (`currentReplies - readMap[postId].replies`).
- **较早未读 (Server-Side Older Unread)**: Unread notification count reported by `/api/notification/unread-count` that exceeds the locally loaded notification pages.
- **星辰赠送 (Direct Stardust Gift)**: A transfer from a user's profile to its verified UID, with separate amount review and explicit confirmation. Distinct from paying a posted receipt link.
- **本地已读 / 官方通知标读 (Read State & `markViewed`)**: Legacy local-only entries in `state.readNotifs` are pruned once `serverViewed === true` is confirmed. Clicking an unread `@我` or `回复我` row, or clicking the category bulk-read button (`?all=true`), invokes the official `/api/notification/*/markViewed` endpoint, reads back server lists before counts with 350ms lag verification (triggering dual PM + `5230` readback on `message?all=true`), preserves unread state with explicit error feedback on failure, and permanently sorts unread rows first via `sortNotificationRows` (keeping clicked rows session-anchored in place until channel switch or manual refresh).
- **通知合并组 (Merged Notification Group)**: Two or more UID `5230` system notifications from the same actor targeting the same post or comment (specifically `⭐ 点赞` + `🍗 鸡腿`) collapsed into a single card whose click marks all member notification IDs read.

## Search & Indexing

- **全量索引 (Full Index)**: Concurrent two-worker pagination across all pages of a user's topics, comments, or collections until completion (`fullIndexed = true`), persisted by `uid:kind`.
- **增量同步 (Incremental Sync)**: Page-1-forward fetch that stops as soon as it reaches items already present in the cached full index.
- **索引停止控制 (`abortControlledIndex`)**: `runControlledContentIndex` 为每轮空间/个人中心索引绑定独立 `AbortController` 与过期检测，可通过 `#nsc-space-stop-btn` / `#nsc-hub-stop-btn` 即时中止并保留已加载条目，切页或关窗同步中止；已补齐的时间回写缓存并在不重创列表的情况下刷新。
- **角色与风险徽章 (`data-role-tone`)**: `.nsc-role-pill` 按角色语义分层着色——`scammer`（骗子/封禁/永封）与 `muted`（禁言/临时禁言/小黑屋/禁言中）采用高危暖红/橙色醒目提示，`staff`（管理）、`mediator`（中介）、`dev`（Dev）、`verified`（认证）采用柔和低饱和色彩区分。
- **统一 macOS 分段控件 (`--nsc-seg-*`)**: `.nsc-theme-seg`、`.nsc-ns-switch` 与 `.nsc-right-tabs` 共用柔和半透明轨道与微阴影滑块令牌，瞬态触发操作（如「未读」/「最新」）独立为 `.nsc-mini-btn` 动作按钮。

## Stardust Ledger

- **星辰流水方向 (Stardust Direction)**: Classification of `/api/stardust/list` records by query side and actor role (`upvote_in`, `upvote_out`, `transfer_in`, `transfer_out`), where `peer_id` denotes sender and `member_id` denotes receiver.
- **流水预览抽屉 (Ledger Preview Drawer)**: In-hub slide-over panel (`#nsc-sd-drawer`) showing floor context or bilateral stardust history without navigating away from SeekChat.

## Right Info Panel

- **右栏功能区 (Right Panel Mode)**: Top-level mode switch in the right column (`社交 | 监控 | 邮箱 | 书签`) sharing space below the user identity card; `书签` supports category filtering (`全部 | 常用 | 教程 | 工具 | 其他`), pinning, and compact actions. A single shared Markdown link pasted in the URL field fills the URL and, if blank, the name.
- **Seek.li 邮箱联动 (Seek.li Mail Integration)**: Quick launch (`✉` icon in `.user-head .menu`) and isolated OpenAPI (`https://seek.li/openapi/v1`) multi-mailbox inbox with OTP auto-extraction.
- **官方中介助手 (Official Agent Assistant)**: Lightweight modal (`#nsc-agent-backdrop`) integrating `https://agent-api.nodeseek.org` via HMAC-SHA256 request signing and `ns-connect` auth for browsing online agents, initiating trades/DMs, and checking user risk.
- **UI 样式预设系统 (UI Preset System)**: Configurable level KPI presets (`minimal` / `card` / `glass` / `neon`, segmented cell progress bars), credit/stardust feed presets (`feedStyle` / `feedLayout`, defaulting to `minimal` + `grid`), leaderboard layout presets (`center` / `compact` / `grid`), left-nav section tuning (`navTuning`), and 6-axis contrast-checked custom theme color combinations (`light` / `dusk` / `dark` bases).
- **页码快速索引条 (Page Index Rail)**: Floating macOS frosted index bar (`#nsc-page-rail`) displayed on the right edge of the desktop reading stage when `totalPages > 5`, synced with the scroll viewport and `navigateToRoomPage`. A narrow viewport keeps top pagination, not the side rail.
- **三态编辑屏宽 (Three-State Editor Screen)**: Cycling composer width/height preset (`default` → `medium` → `wide`) across both native `.md-editor` and fallback `buildUnifiedComposer` for comfortable side-by-side split preview.
- **全局搜索调度器 (`SearchDispatcher`) & `[搜索 | 用户]` 内嵌切换**: Centralized search coordinator in `02-utils-api/` bridging instant local filtering (`channelData` + `readMap` + user cache) with official `/search` (all-site or category-scoped) and `/member` queries inside an isolated transient `state.searchSession`. `#nsc-list-mode-switch` 嵌入 `.nsc-search-wrap.has-mode-switch` 右侧；回车提交自动收起 `#nsc-search-history-bar`，列表支持换行展示、单条删除与「清空」，清空/退出或按 `Escape` 不回弹历史栏。
- **顶栏全局折叠 (`nsc-head-collapsed`)**: Collapses the native `<header>` (`LS.HEAD_COLLAPSED`) to maximize vertical reading space while using a chevron in the native toolbar to collapse; the existing reading header (desktop) or navigation row (mobile) keeps a recovery control and mode exit accessible.
- **沉浸式操作 (Immersive Action)**: SeekChat initiates explicit user actions without opening the native UI, using verified API contracts first or the shared background `runNativeToggle` adapter; actual target state determines success, not a click or dialog dismissal.
- **官方关注 (Official Follow)**: Server-side relationship reflected in `state.followData`, distinct from local friend management and local hiding preferences.
- **名片动作栏 (Profile Action Bar)**: Fixed, compact icon toolbar separate from profile data. Recent speech shows the time next to its heading and one line from the latest comment below it, not a topic title. The ruling strip sits above the four metrics. The official follow and block states are distinct from local friends.
- **空间时间列 (Space Time Column)**: The right column shows creation time only. Known comment floors are labeled below the title; topic IDs are hidden.
- **十二栏工作台 (`12-Section Workbench`)**: Lazy-mounted configuration modal (`core-workbench-base.js`) organized into 12 four-character sections (`外观主题`..`社区鸣谢`).
- **原位隐私涂层 (`is-nick-privacy`)**: 右侧名片小眼睛按钮控制的两档隐私遮罩状态（`关闭 → 第1档全量隐藏 → 第2档仅隐藏用户名 (.is-nick-privacy-name-only) → 关闭`，持久化于 `LS.NICK_PRIVACY`），不移动统计排布；直接在原位以 `<data class="nsc-spoiler-val">` 与三主题轻透磨砂玻璃 + 柔和萤火虫微光遮盖目标（第 1 档覆盖用户名与 8 项账号数据，第 2 档仅覆盖用户名并即时解包统计项），点击单条可散逸刮开而不触发跳转，切回原版完整解包零残留。
- **按账号隔离密钥 (`UID-Scoped Secrets`)**: 通过 `02-utils-api/` 的 `secureGetScopedSecret` / `secureSetScopedSecret` / `secureDeleteScopedSecret` 将第三方生态密钥（NodeImage / Seek.li）与当前登录 UID 绑定并支持老数据单账号平滑迁移，防止整页刷新登出或切换账号后跨账号读取敏感接口密钥。
- **两阶段并发最后发言查询 (`runBatchLastSpeakQuery`)**: 空间「粉丝 / 关注」与右栏「好友 / 粉丝」共用的纯手动触发并发查询管线（打开与切页不自动扫描）——默认档为「温和 2并发·250ms」（可切换 1 并发 / 3 并发），第 1 阶段并发拉取 `list-comments` 并原位局部刷新卡片，遇 429/403 自动冷却（>= 5.2s）重试；第 2 阶段按帖子页 URL 去重合并，补全官方评论接口未返回的精确发言时间。
