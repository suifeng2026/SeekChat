# SeekChat 二次开发与架构规范

- **当前基线**：`v7.29.60`（分支策略：`main` 存放正式发布版与基线 Tag；`dev` 分支用于日常测试与实验迭代，验证通过后合并至 `main`）
- **目标平台**：NodeSeek（`https://www.nodeseek.com/*`、`https://nodeseek.com/*`）Tampermonkey / Violentmonkey
- **构建产物**：`dist/nodeseek-chat-ui.user.js`、`dist/nodeseek-chat-ui.meta.js`（及 `node build.mjs --core` 生成的精简核心版 `dist/nodeseek-chat-ui.core.user.js` / `.core.meta.js`）
- **工程定位**：零运行时依赖、词法模块化、插槽式可扩展、高性能并发安全、macOS 风格美化
- **MCP 调试路引**：已连接的 18047 检查 DOM/样式；网络契约使用仓库脱敏面板显式导出，详见 [MCP_AGENT_GUIDE.md](MCP_AGENT_GUIDE.md)

---

## 1. 核心设计原则与 Agent 开发工作流

### 1.1 五项架构约束

1. **零运行时依赖**  
   不引入第三方 npm 运行时包、前端框架或外部图标库。构建脚本 `build.mjs` 仅使用 Node.js 内置模块（`node:fs`、`node:path`、`node:child_process`）；运行时仅依赖浏览器原生 DOM/Fetch/WebCrypto API、站内已挂载的 CodeMirror / markdown-it 实例及标准 `GM_*` 接口。
2. **有序词法模块化**  
   源码按 `src/00-*.js` 至 `src/09-*.js` 编号拆分，构建时按文件名升序拼接进单一严格模式 IIFE 闭包，兼具单文件部署与模块职责隔离。
3. **非破坏性挂载与零残留退出**  
   脚本新增节点统一使用 `nsc-` 前缀隔离；原生部件（`.user-card`、`.md-editor`）仅做容器迁移，切回原版页面时由 `restoreNativeWidgets()` 归位，不污染原站样式。
4. **高性能与并发安全**  
   `document-start` 注入防闪屏守卫；滚动事件采用 `requestAnimationFrame` 节流；列表检索防抖；黑名单使用 `Set` 实现 `O(1)` 过滤；异步视图切换采用递增序列号（`state.chatViewSeq`、`_unreadFetchSeq`）丢弃过期回写；本地缓存写入采用合并防抖与容量裁剪。
5. **macOS 视觉系统与表面隔离**  
   通过 CSS Custom Properties 维护浅色（Light）、黄昏护眼（Dusk）与分层暗黑（Dark）三套外观；气泡内嵌交互组件（星辰卡片、投票卡片、代码块、魔术标签页）独立声明表面背景与前景色，避免受外层气泡配色反色影响。

### 1.2 Agent 接手与二次开发流程（同步遵循根目录 `AGENTS.md`）

开发代理（Coding Agent）或贡献者接手新需求时，按以下顺序执行：

1. **核对当前进度**：阅读第 6 节路线图，确认目标任务归属（`- [x]` 已实现模块定位 vs `- [ ]` 待开发规格与约束）。
2. **定位目标模块**：依据第 3 节分层表确认代码落点。新增配置键名统一收口至 `src/01-config-icons.js` 的 `LS` 与 `state`；公共请求与签名逻辑优先下沉至 `src/02-utils-api/`。
3. **遵循不变量**：
   - 低编号模块不强假设高编号模块符号已定义，跨层晚绑定调用须用 `typeof fn === "function"` 防御；
   - 异步切换帖子、私信或分页时必须校验 `state.chatViewSeq` 与目标 ID；
   - 修改气泡正文渲染管线时严格遵守 `3.2` 节声明的 10 项执行顺序；
   - 保持零外部依赖与三套主题样式同步。
4. **本地迭代与构建校验**：
   - 本地魔改测试执行 `node build.mjs --local`，输出 `dist/nodeseek-chat-ui.local.user.js`（已 gitignore，不触发上游更新覆写）；
   - 正式发布构建执行 `node build.mjs && npm test && npm run lint`，确保 0 error / 0 warning。
5. **变更收尾**：按 `AGENTS.md` §6 同批核对并实质同步相关 Markdown 与补丁版本元数据，明确证据与未验证项；代码构建、测试与 Lint 门禁全部通过并核对暂存无误后，除非用户明确说明暂不提交，直接同步提交并推送至 GitHub `dev` 与 `main` 分支以便及时拉取覆盖测试。

---

## 2. 目录结构、构建与防覆盖机制

```text
├── build.mjs                      # 零依赖打包脚本：按序合并 src/01..08、themes/*.js、plugins/*.js 与 09-main.js 并校验版本与语法
├── package.json                   # 版本号与 build / build:local / check / test / lint 脚本入口
├── LICENSE                        # MIT 开源许可证
├── README.md                      # 安装指南与功能概览
├── DEVELOPMENT.md                 # 本文档：架构规范、接口契约与开发路线图
├── MCP_AGENT_GUIDE.md             # 已连接的 DOM 检查与脱敏接口样本路引
├── tools/seekchat-contracts/      # 独立 DevTools 样本面板与可选只读 stdio 工具
├── dist/
│   ├── nodeseek-chat-ui.meta.js      # Full 版更新检测元文件
│   ├── nodeseek-chat-ui.user.js      # Full 版单文件脚本
│   ├── nodeseek-chat-ui.core.meta.js # Core 精简版更新检测元文件
│   └── nodeseek-chat-ui.core.user.js # Core 精简版单文件脚本
├── stickers/
│   └── dhj.txt                       # 大黄鸡远端表情清单（客户端按 Commit SHA 轻量比对、永久本地缓存与增量 DOM 追加）
└── src/
    ├── 00-meta.js                 # UserScript 元信息（@name / @version / @grant / 更新源）
    ├── 01-config-icons.js         # LS 存储键、防闪屏守卫、统一 1.75 线宽 SVG 图标集、频道表与全局 state
    ├── 02-utils-api/              # 基础设施层（01 存储网络 / 02 安全净化与 MD 渲染 / 03 社交与读态 / 04 规则更新与插件 / 05 瀑布流搜索与裁决）
    ├── 03-styles/                 # 视觉令牌层（01 主题与分段控件令牌 / 02 壳体列表 / 03 阅读编辑器 / 04 右栏Hub移动端）
    ├── 04-nodeimage.js            # NodeImage 图床授权、上传、图库管理、粘贴/拖拽监听
    ├── 05-shell-composer/         # 工作台与增强层（01 顶栏导航 / 02 四栏骨架 / 03 统一与原生编辑器 / 04 灯箱与富媒体增强）
    ├── 06-channels-messages/      # 频道与消息层（01 导航壳体与搜索 / 02 通知与未读投影 / 03 私信与5230系统通知 / 04 帖子流与超500条虚拟窗口）
    ├── 07-post-chat/              # 群聊阅读核心层（01 解析建树与引用同色 / 02 分块渲染与高楼去水合 / 03 双向瀑布流与定位导航 / 04 互动置顶与编辑弹窗）
    ├── 08-profile-right/          # 名片与右栏层（01 资料粉丝时间调度 / 02 空间与名片 / 03 右栏书签 / 04 个人中心与签到）
    ├── themes/                    # 主题插槽目录（build.mjs 自动扫描，custom-* 后置加载）
    │   └── mac-default.js         # 默认 macOS 浅色 / 黄昏护眼 / 分层暗黑主题包
    ├── plugins/                   # 功能插件插槽目录（build.mjs 自动扫描，custom-* 后置加载）
    │   ├── core-hub-analytics.js  # 鸡腿 100 页统计与全量星辰账本分析器插件（--core 排除）
    │   ├── core-right-services.js # 补货监控 (stockping)、Seek.li OpenAPI 收件箱与官方中介助手插件（--core 排除）
    │   └── core-workbench-base.js # 内置基座配置中心（主题/自定义配色/UI预设/皮肤/调序/排版表情/版规/插槽）
    └── 09-main.js                 # 末位启动：SPA 路由劫持、DOM 观察器与启动入口
```

### 2.1 构建命令

```bash
# 正式发布构建：生成 dist/nodeseek-chat-ui.user.js 与 .meta.js（保留更新源）
node build.mjs

# 精简核心版构建：排除右栏生态服务与 Hub 统计插件，生成 dist/nodeseek-chat-ui.core.user.js 与 .core.meta.js
node build.mjs --core

# 本地/魔改构建：生成 dist/nodeseek-chat-ui.local.user.js（剥离更新源并隔离命名空间）
node build.mjs --local
```

### 2.2 Fork 与二次开发防覆盖契约

为防止上游更新静默覆盖二开或魔改代码，更新检测采用**单一权威源（Single Source of Truth）**设计：

- `src/02-utils-api/` 中的 `getScriptUpdateTargets()` 动态读取当前运行实例 `GM_info.script`（及 `scriptMetaStr`）中的 `@updateURL` 与 `@downloadURL`，不再硬编码官方仓库路径；更新缓存 `LS.UPDATE_CHECK` 同时绑定 `metaUrl` 校验。
- **本地自用魔改**：使用 `node build.mjs --local`。产物自动移除 `@updateURL`/`@downloadURL`，并将 `@name` 改写为 `SeekChat (Local)`、`@namespace` 改写为 `https://www.nodeseek.com/#seekchat-local`，左下角显示「本地 vX.Y.Z」并禁用远程更新。
- **Fork 后公开分发**：仅需修改 `src/00-meta.js` 的 `@name`、`@namespace`、`@updateURL` 与 `@downloadURL` 为自有仓库地址，`src/02-utils-api/` 自动跟随生效；如需隔离本地缓存，在 `01-config-icons.js` 统一为 `LS` 键值增加前缀即可。
- **版本基线管理**：正式发布合并至 `main` 并打 Tag（如 `v7.29.9`）供检出基线；日常迭代在 `dev` 分支或 GitHub Pre-release 验证后再合入 `main`。

---

## 3. 模块职责边界与关键约束

### 3.1 分层定义表

| 层级 | 模块 | 核心职责 | 边界限制 |
| :--- | :--- | :--- | :--- |
| 元数据层 | `00-meta.js` | 声明 `@name`、`@version`、`@author`、`@grant`、`@connect` 与更新源 | 禁止包含可执行逻辑 |
| 基础配置层 | `01-config-icons.js` | 定义 `LS`、`ICONS`、`CHANNELS`、`STICKER_GROUPS` 与单一全局 `state`；执行 `document-start` 防闪屏与 iframe 早退 | 不依赖业务 DOM，不发起网络请求 |
| 基础设施层 | `02-utils-api/` | 存储防抖与 LRU 裁剪（含 `isSafeDictKey` 防原型污染）、`escHtml`、HTML 白名单与 Markdown 预览、`withHiddenIframe`、`apiGetJson` / `apiPostJson` / `gmRequestJson`、`fetchPostPageDoc`、`resolveUidByUsername` / `resolveUidByPostUrl`、`computeDynamicSign` / `signedApiFetchJson`、`#temp-script` 提取、时间格式化、黑名单同步、收藏与更新检测 | 不拼接业务卡片或布局 HTML |
| 视觉令牌层 | `03-styles/` | 通过 `injectStyles()` 汇总 `_STYLE_CHUNKS` 注入全局样式、三套主题变量（含 `--nsc-danger`/`--nsc-success`/`--nsc-seg-*`）、自适应布局及卡片/弹窗皮肤 | 不包含运行时逻辑或静态业务数据 |
| 独立服务层 | `04-nodeimage.js` | 封装 `NodeImage` 上传、鉴权、图库弹窗及剪贴板/拖拽监听 | 不操作帖子楼层或频道列表状态 |
| 工作台与增强层 | `05-shell-composer/` | 构建 `#nsc-app-shell`、主题开关、编辑器调度、发帖弹窗、缩放灯箱及气泡内容增强管线 | 不直接管理板块拉取或私信列表分页 |
| 频道与消息流层 | `06-channels-messages/` | 左侧导航、版块瀑布流与超 500 条虚拟列表、未读计数投影、按账号的通知本地读态、私信收发及 UID 5230 系统通知格式化 | 不解析帖子楼层树与楼中楼互动 |
| 群聊阅读核心层 | `07-post-chat/` | 帖子解析、楼中楼建树、超 300 楼分块去水合、双向增量瀑布流、楼层直达、悬停/胶囊互动与无刷新编辑弹窗 | 不负责左侧栏目切换或右侧社交面板 |
| 个人空间与右栏层 | `08-profile-right/` | 用户名片弹窗、右侧热榜/好友/粉丝/黑名单、眼睛查发言、悬浮个人中心（`#nsc-hub-backdrop`）及每日签到 | 不修改帖子楼层数据模型 |
| 生命周期入口层 | `09-main.js` | 劫持 `history.pushState` / `replaceState` 与 `popstate`，监听 DOM 变化并调度 `toggleAppMode` | 不承担具体视图渲染实现 |

### 3.2 不可破坏的运行时不变量

1. **气泡内容增强管线顺序**（`05-shell-composer/`、`06`、`07`，可在「基座 → 流水管线」按需开关）：
   ```text
   05: enhanceCfEmails(el)            // 解码并校验 Cloudflare 邮箱保护节点（严格邮箱正则）
   10: enhanceNsApps(el)              // 解析 nsapp:// 与原生 .stardust-panel / .vote-panel
   15: enhanceMarkdownAlerts(el)      // 解析警示块 / Callout（支持自定义标题、多语义类型、+/- 折叠与任务清单）
   20: linkifyFloorReferences(el)     // 识别 #楼层文本（排除 .nsc-sd-card / .nsc-vote-card）
   30: enhanceMagicTabs(el)           // 绑定测评帖直系标签切换（禁止外包父容器）
   35: enhanceAnsiBlocks(el)          // 解析 ANSI 256/16/真彩终端序列并提取纯文本
   38: enhanceTables(el)              // 包装 Markdown 表格容器（圆角边框与横向滚动）
   40: enhanceCodeBlocks(el)          // 挂载代码块复制按钮（ANSI 优先复制纯文本）
   45: enhanceVideos(el)              // 16:9 宽屏自适应视频容器（B站/外链 HTTPS 白名单 iframe & video）
   50: processBubbleImages(el)        // 连续纯图宫格画廊与灯箱绑定（避开卡片/表格/标签页）
   ```
2. **Magic Tabs 原生 DOM 结构约束**（`05-shell-composer/: enhanceMagicTabs`）：  
   `.nsk-magic-tabs` 的直接子元素仅允许为 `.nsk-magic-tab-title` 与 `.nsk-magic-tab-body`；严禁向其内部插入额外包裹节点（如 `.nsc-magic-tab-bar`），否则站内 CSS 校验规则会隐藏标题并渲染 `Only tab item is allowed in tabs` 异常提示。
3. **HTML 安全转义**：所有接口或用户输入的纯文本进入 `innerHTML` 前必须经 `escHtml()` 处理；用户签名与简易 Markdown 输出须经 `sanitizeSignatureHtml()` 净化。

### 3.3 单一权威实现登记表（Single-Authority Registry）

为杜绝同一功能散落在多个模块导致“修一处漏三处”，以下底层能力严格收口为单一权威实现，高编号模块与 `plugins/` 禁止私自重复定义：

| 能力域 | 权威入口 | 所在模块 | 禁止行为 |
| :--- | :--- | :--- | :--- |
| 存储键名与全局状态 | `LS` / `state` | `01-config-icons.js` | 业务层裸写 `"nsc_v7_*"` 字符串或维护重复全局状态 |
| 网络与并发 | `fetchWithTimeout` / `fetchJsonWithTimeout` / `apiGetJson` / `apiPostJson` / `fetchPostPageDoc` / `gmHttpRequest` / `gmRequestJson` / `createKeyedInFlight` / `createLatestGuard` / `createActionLock` | `02-utils-api/` | 无超时 `fetch`/`GM_xmlhttpRequest`、`if (loading) return` 丢弃切页意图（外部请求显式配置 `anonymous: true` 防泄 Cookie） |
| 全局搜索与匹配 | `createSearchDispatcher` / `parseSearchTerms` / `matchSearchTarget` / `highlightSearchMatch` | `02-utils-api/` | 在 `05`/`06`/`08` 中各自实现分词高亮或直接改写 `channelData` |
| 日期解析 | `parseFlexibleDate` / `formatChineseTime` | `02-utils-api/` | 各自手写日期兼容或 `-` 替换触发 Safari `Invalid Date` |
| UID 解析 | `resolveUidByUsername` / `resolveUidByPostUrl` | `02-utils-api/` | 插件内自建 `/space/:name` 爬虫或误读 `.user-card` |
| 安全净化与密钥隔离 | `escHtml` / `safeUrl` / `parseNodeSeekUrl` / `normalizePostUrl` / `isTrustedUpdateInstallUrl` / `sanitizeExternalHttpUrl` / `sanitizePluginCss` / `resolveSafeVideoIframeUrl` / `scanMarkdownFences` / `parseSingleMarkdownLink` / `isSafeDictKey` / `parseRgbTuple` / `copyTextToClipboard` / `nscIdbGetResult` / `secureGetScopedSecret` / `secureSetScopedSecret` / `secureDeleteScopedSecret` | `02-utils-api/` | 在插件或高编号模块局部重定义 `safeUrl` / 色彩对比度 / 剪贴板复制 / 更新安装源校验或 HTML 字符串 `.replace()`；字典写入禁受原型键名污染；`/jump` 仅允许非跳转器路径的 `https:` 白名单且递归解包嵌套 `/jump`；`withHiddenIframe` 仅允许同源路径；IDB 读失败不可被当作空库回写覆盖；第三方 API 密钥按登录 UID 隔离 |
| 帖子等级锁标、超 6 级真实等级与未读汇总 | `normalizePostRank` / `extractPostTitleAndRank` / `renderPostRankBadgeHtml` / `resolveEffectiveLevel` / `getTotalUnreadCount` | `02-utils-api/` | 禁止用正则暴力删用户标题正文里的 `Lv.N` 或将等级后缀混入分享标题；`userCache[uid].level` 必须保留官方 `0..6` 避免破坏发帖门槛下拉框；未读角标统一走 `getTotalUnreadCount()` 且不再截断 `99+` |
| 帖子 HTML 白名单与 MD 预览 | `sanitizePostHtml` / `sanitizeSignatureHtml` / `_sanitizeHtmlWithWhitelist` / `renderSimpleMarkdown` / `transformMarkdownAlertsInRoot` | `02-utils-api/` | 在预览或正文路径绕开白名单或另写净化器/警示块解析器；剥离 `nsc-*` 注入类名 |
| 账号重置 | `registerAuthResetHook` / `registerAuthLoginHook` | `02-utils-api/` & `09-main.js` | `09-main.js` 硬编码直接操作插件内部私有变量 |
| 官方屏蔽 | `fetchServerBlockList` / `isOfficiallyBlocked` / `setOfficialBlock(member, desired)` | `02-utils-api/` | 名片、空间和右栏只传目标与期望状态；不按缓存反转写入，不复用写前读取核验写后状态 |
| 长列表与高楼虚拟化原语 | `createVirtualWindowModel` / `computePageChunkPlan` / `binarySearchVisiblePage`（阈值 `TOPIC_VIRTUAL_THRESHOLD=500`、`CHAT_CV_FLOOR_THRESHOLD=120`、`CHAT_PRUNE_FLOOR_THRESHOLD=300`） | `02-utils-api/` | 在 `06`/`07` 重复手写高度前缀和、二分定位或无防裁切地直接对 `.nsc-msg` 套用 `content-visibility: auto` |
| 通知读态与角标 | `fetchUnreadCounts` / `needsMessageBadgeHydration` / `markCategoryNotificationsRead` / `markNotificationViewed` / `maybeAutoClearOffWindowNotif` / `sortNotificationRows` / `reconcileKeyedRows` / `projectMessageUnread` / `markMessageRowsRead` / `syncNotificationUserBadge` | `06-channels-messages/` | 列表与个人中心永久未读优先排序（`sortNotificationRows`，已移除冗余排序切换按钮与 `LS.NOTIF_SORT`）并采用 keyed DOM 协调 + 指针延迟锁 + 会话原位锚定防吞击；单条/全清按先拉列表后读计数核验 `serverViewed === true`（350ms 读后写滞后单次重读）并在读完可见窗口末条未读后自动静默清零不可达较早未读；私信直核 `/message/with/:peerUid`，`5230` 封顶容错并复用已同步私信快照与连点批写 |
| 名片赠送星辰 | `ensureCurrentUserId` / `bindProfileStardustGift` → `prepareStardustGift` / `sendStardustGift` | `08-profile-right/`（确认状态与空间触发）→ `02-utils-api/`（身份识别与请求协议） | 单次显式确认；不能冻结首屏 `0` UID、把准备当扣款或把超时当失败重试，本人/未登录禁用原因清晰可见，收款卡保持独立 |
| 紧凑工具栏 | `setChromeIcon` / `chromeIconLabel` / `createToolbarIconButton` | `05-shell-composer/` | 可信 SVG 用图标库；不省略可访问名称、提示和焦点反馈，不把门与外链箭头混为一谈 |
| 原生编辑器排版与输入法保护 | `refreshNativeCodeMirrorLayout` / `hasNativeCodeMirrorGutterDrift` / `isNativeCodeMirrorComposing` / `cancelNativeCodeMirrorLayoutTimers` | `05-shell-composer/` | 禁止散写裸 `rAF(() => cm.refresh())`、在 IME 组字态强刷 CodeMirror、对 `.CodeMirror` 使用 `0.01ms` 过渡或 `subtree` 观测 |

### 3.4 四栏组件通信与状态管理契约（零依赖架构）

SeekChat 在零运行时框架约束下，四栏之间严格采用 **Single State + Explicit Render + Registry Hooks + Scoped CustomEvent** 四层通信模式（明确**禁用 `Proxy` 劫持 `state`**，避免 Tampermonkey 跨沙箱兼容与高频重绘抖动）：

1. **单一状态树 `state`**（`src/01-config-icons.js`）：集中持有频道状态（`activeChannel`、`channelData`）、读帖状态（`currentRoom`、`loadedPages`、`activePmPeer`）、全局搜索会话（`listSearchMode`、`searchKeyword`、`searchSession`、`searchHistory`）、布局折叠状态（`paneCollapsed`、`headCollapsed`）与偏好配置。
2. **显式同步渲染调度**：跨栏 UI 同步调用模块导出的幂等渲染函数（`renderLeftNav`、`renderListToolbar`、`renderTopicList`、`renderChatRoom`、`renderRightBody`），低编号模块对高编号模块一律采用 `typeof fn === "function"` 晚绑定。
3. **注册表与生命周期钩子**（`02-utils-api/`）：插件/主题通过 `registerTheme`、`registerHubTab`、`registerNavItem`、`registerBubbleEnhancer`、`registerUserAction` 与 `registerAuthResetHook` / `registerAuthLoginHook` 接入，禁止宿主反向硬编码插件私有状态。
4. **轻量域事件总线（Scoped `CustomEvent`）**：需要跨模块/外部脚本广播而不形成调用环路的状态事件（如 `seekchat:ready`、`seekchat:head-toggled`、`seekchat:search-updated`），通过 `window.dispatchEvent(new CustomEvent(...))` 通知订阅方。

### 3.5 DOM 挂载点骨架图与插槽位置

```text
body.nsc-app-active [.nsc-head-collapsed]
├── <header> (#nsk-head)                         // 原站顶栏：Logo / .nav-menu / form.search-box(#search-site2)
│     ├── #nsc-mode-switch-btn                   // 门图标：切回原版 / 回到 SeekChat
│     └── #nsc-head-collapse-btn                // 桌面收起顶栏
└── #nsc-app-shell
      ├── .nsc-mobile-bar                       // 手机三抽屉（左导航 / 帖子列表 / 右信息）、顶栏尖括号、原版与发帖
      └── .nsc-shell-panes                       // 窄屏布局见 §3.6
          ├── <nav class="nsc-pane-nav">          // #nsc-shell-nav：桌面左栏 / 手机抽屉
          │   ├── .nsc-mac-traffic                // 红绿灯 + 主题三态
          │   ├── #nsc-pane-nav                   // 浏览 / 消息 / 版块 / registerNavItem 插槽
          │   └── #nsc-nav-footer                 // 管理 / 商家 / 友链 / 检查更新
          ├── <aside class="nsc-pane-list">       // #nsc-shell-list：列表与搜索
          │   ├── .nsc-list-head                  // 标题、版规、#nsc-mobile-list-pin-btn
          │   │   ├── .nsc-search-wrap.has-mode-switch // #nsc-feed-search + 清空 + [搜索|用户]
          │   │   ├── #nsc-search-history-bar     // 最近 8 条换行胶囊 +「清空」按钮
          │   │   └── #nsc-list-toolbar           // 排序分段 | 瞬态未读/已读开关 | 搜索状态
          │   └── #nsc-topic-scroll               // 频道、消息或混合搜索结果
          ├── <main class="nsc-pane-chat">        // #nsc-shell-chat：阅读区
          │   ├── .nsc-mobile-edge-handles        // 移动端左右中下边缘抓手 (#nsc-edge-nav/list/right)
          │   ├── .nsc-chat-header                // 标题、顶部分页、楼层操作
          │   │   ├── 展开尖括号与模式切换       // 桌面顶栏折叠时可达
          │   │   └── #nsc-chat-actions           // 帖子阅读时「分享 | ↗ 原帖」
          │   ├── #nsc-chat-stage                 // #nsc-chat-messages + #nsc-page-rail
          │   └── #nsc-composer-dock              // 原生 .md-editor 或 buildUnifiedComposer
          └── <aside class="nsc-pane-right">      // 右信息生态区
              ├── #nsc-right-user                 // 原生 .user-card（移动端被官方 Vue 收纳至 #left-slide-panel 时自动兜底 .nsc-synth-user-card 合成卡并异步水合）
              ├── #nsc-right-quickbar             // 发帖 / 中介 / 抽奖 / 邀请
              ├── #nsc-right-mode-switch          // 社交 | 监控 | 邮箱 | 书签
              ├── #nsc-right-tabs                 // 热榜 / 好友 / 粉丝 / 黑名单
              └── #nsc-right-scroll               // 右栏内容滚动区
```

### 3.6 窄屏、顶栏与回复定位契约

- **窄屏 `<= 768px` 与 `<= 860px`**：`<= 768px` 时默认 100% 全屏展示阅读区（`#nsc-shell-chat`），除顶部 `.nsc-mobile-bar` 外还提供固定在屏幕左右两侧中下部（`>= 44px` 命中区）的边缘拇指抓手（`#nsc-edge-nav-btn`、`#nsc-edge-list-btn`、`#nsc-edge-right-btn`）及半透明背景遮罩 `.nsc-mobile-scrim`；`<= 860px`（含 `769–860px`）同步开启右信息浮层抽屉与 `#nsc-edge-right-btn`。列表抽屉顶部新增固定开关 `#nsc-mobile-list-pin-btn`（`LS.MOBILE_LIST_PINNED` / `.is-mobile-list-pinned`），开启后以顶部 `34dvh` 分栏展示并允许点击主题直接切帖而不关闭列表。点击导航项自动切入帖子列表抽屉，点击遮罩、`Escape` 或非固定态选帖自动收起且不改桌面 `state.paneCollapsed` 折叠偏好。`header` 在窄屏自适应流式排布，不悬浮遮挡 `.nsc-mobile-bar` 或挤变形官方三横杠菜单；点击顶栏（含移动菜单）分区链接或外部 SPA 路由切换时，`resolveChannelIdFromPath` 自动同步 `state.activeChannel`。
- **顶栏尖括号**：桌面在原站顶栏收起，在阅读标题区展开；手机复用现有导航行。不得新增桌面工具行；展开、切回原版不依赖左栏或悬停，键盘焦点返回仍可见的控件。
- **门图标是行动，不是状态**：SeekChat 态表示「切回原版」，原版态表示「回到 SeekChat」；可访问名称与提示说清下一步动作。阅读区「分享」右侧固定为线性外链图标＋「原帖」，复用当前帖子导航入口。顶栏不再重复挂载「原帖」；私信及空阅读态不显示它。私信工具栏及个人中心私信子页的门图标在当前页直接跳转到 `/notification#/message?mode=list`。
- **原站搜索只在原版**：原站顶栏搜索在原版可见且保持原生提交；群聊只从 SeekChat 列表搜索，不转接原站表单。列表仍为输入筛本地、回车查官方，搜索会话与频道缓存隔离。
- **回复定位与站内链接路由**：`05` 提交评论并报告结果，`07` 独占楼层刷新与定位；`openPostInChat` 与 `navigateToRoomPage` 通过 `02.syncBrowserUrl` 静默同步浏览器地址（区分 `state.nativeDomPath` 与当前阅读路由，避免读取旧 `#nsk-frame` DOM），支持 `popstate` 前进/后退与刷新保留当前帖子。读回允许轻微服务端时钟偏差并针对 `#0`/单页缓存延迟做短重试；引用某楼时优先展开该线程，只有读回能唯一确认作者、引用楼层和内容时才定位到新回复，否则回到被回复楼层。跨页新回复可以挂到已加载父楼，不把远页计入连续阅读窗口。普通评论仍到尾页。写入失败留草稿；写入成功但同步失败单独提示；过期响应不得拉回旧阅读区。阅读区（`#nsc-chat-messages`）中同站 NodeSeek 链接（跨帖 `/post-ID-page#floor`、分区 `/categories/*`、个人空间 `/space/:uid` 与 `/member?t=...`）在白名单保留同窗导航，左键由持久事件委托 `handleChatMessageLinkClick` 在 SPA 内切换；修饰键/中键、`/jump`、外部链接、协议卡片及已加载本帖 `#N` 楼层直跳互不干扰。
- **名片与版规**：固定工具栏内显示关注、本地好友、官方屏蔽三种独立状态。当预取仍在加载或 `officialFollowActive` 尚未知时，单次点击「关注」直接等待/复用 `fetchFansOrFollow("follow")` 并在同一点击链入 `toggleNativeFollow`（直接调用 `POST /api/fans/add` / `POST /api/fans/del` 并经 `GET /api/fans/follow` 回读确认），无需二次点击；切号或关窗时干净中止。关注同步提示（`正在同步官方关注状态...`）仅通过无障碍状态区 `announceRelation` 与按钮 `title`/`aria-label` 原位呈现，不新增布局行（不用 `setActionStatus`）。`07.extractCommentObject` 从帖子/评论 `.nsk-content-meta-info` 提取原生 `.nsk-badge` / `.role-tag` 角色徽章（严格过滤 `"楼主"`、`Lv.N`、`.nsx-*` 第三方扩展徽章及 `.nsc-*`），并在主气泡、楼中楼及名片 `.nsc-profile-name` 渲染 `.nsc-role-pill[data-role-tone]`（支持局部刷新保留）。资料有 UID 后复用评论列表首屏；「最近发言」标题同行显示时间，下一行最多一行评论正文。若列表不带正文，仅用准确楼层和作者 UID 的缓存或限速详情查询补齐，不以帖子标题或更早楼层冒充。过期结果不得回填。管理记录在四项指标上方，点击处罚标签才打开固定弹层，关闭后焦点返回原标签。盾牌与「版规」文字由同一控件对齐。
- **空间与进度**：空间列表右列只展示真实时间，已知评论楼层保留在标题下，主题不重复显示 ID。空间与个人中心共用门图标直达 NodeSeek。发帖奖励以 `4 帖 × 5 鸡腿` 归一为 20 鸡腿，复用四格进度卡（每格代表 1 帖 / 5 鸡腿）；未核实的当日值显示 `— / 20`，不伪造为零。
- **通知**：点击左侧消息频道、名片 `/notification` 入口或个人中心通知子页均强制触发未读计数与分类列表刷新（基于 `createLatestGuard` 防过期覆盖）。列表与个人中心永久共用 `sortNotificationRows`（默认未读优先再按时间与 ID 倒序，已移除多余「未读优先 / 按时间」按钮；「已读」视图严格按时间倒序），并采用 `reconcileKeyedRows` + 指针按下延迟重绘 + `_sessionReadAnchorKeys` 会话原位锚定消除点击吞击与列表跳动。`@我`、`回复我` 单条点击与显式分类「全部已读」均调用官方 `markViewed` 接口，严格按先读列表后读计数核验 `serverViewed === true`（读后写滞后时自动 350ms 单次重读，失败保留未读并写明 `markError`），并在读完当前窗口最后一条未读后自动静默清零不可达的较早未读；确认 `serverViewed === true` 后清理遗留本机 `readNotifs` 记录。私信单会话标读经 `/api/notification/message/with/:peerUid` 精确核验，UID 5230 系统通知支持连点批写、100 条封顶挤出容错并在私信已同步时复用快照免冗余翻页；仅在显式分类「全部已读」时发送 `/api/notification/message/markViewed?all=true`（读回非零时 350ms 复核一次）并触发私信与 5230 双向回读。`.nsc-notification-status` 统一置于列表底部紧凑展示，未归属余量在名片总角标与个人中心「通知」角标一致计入。
- **右栏书签**：添加、编辑共用输入绑定；把单条 `[标题](https://链接)` 粘贴到网址栏，自动拆分并填入空白标题。保留已填名称、查询和楼层锚点；只在显式保存时写入，继续校验网址和重复项。
- **紧凑操作与 macOS 图标**：原版空间直达使用门图标；私信返回 `/notification#/message?mode=list` 使用当前页直接跳转；阅读区「原帖」独用外链箭头加文字。工具栏 `.nsc-chrome-icon` 与名片 `.nsc-profile-actions` 统一收敛为 macOS 细线性 SVG 比例（`13px` / `14.5px`、`stroke-width: 1.75`），保留 `title`、可访问名称及忙碌／焦点反馈。

浏览器验收使用新构建覆盖本地脚本，检查 768px、一个更窄视口及 769px 边界，并验证列表 → 阅读 → 评论、折叠恢复、模式切换和原生搜索恢复。离线回归覆盖视图切换、回复定位、过期响应与失败反馈；不等于手机实机或生产写入已验收。

---

## 4. NodeSeek 接口契约与证据级别

以下表格是仓库现有调用／适配参考，不是逐项登录态验证清单。某个路径、字段或成功判断即使已写入源码或脱敏策略，也不自动成为真实站点契约。变更时标清证据来源、覆盖的操作和未验证部分：

| 级别 | 可得出的结论 |
| --- | --- |
| 源码 / 静态测试 / 白名单 | 可核对当前调用、解析或预期形状；不能证明登录态真实请求、服务器接受或写入成功。 |
| 登录态 DOM / 官方控件 | 可确认控件、提示文案及实际可见状态，支撑原生控件适配；不能反推方法、路径、请求字段或直接写契约。 |
| 登录态脱敏网络样本 | 用户手动操作后显式导出的白名单方法、路径、状态及字段类型证明本次观测的形状；不含字段值，不证明业务成功。未知请求计数不是接口发现结果。 |
| 真实写契约 | 需将同一次用户授权操作的网络形状、业务结果与原站目标状态变化对应起来，说明确认、成本及失败分支中哪些实测；不能用 HTTP 2xx、按钮点击、模拟测试或页面关闭替代。缺证据就标未验证，不猜接口、不重放。 |

例如：`/api/fans/follow` 是关注**列表**读取路径，不能单独证明写接口；关注/取关直接写接口已由用户登录态 DevTools Network 观测确认并脱敏登记为 `POST /api/fans/add` 与 `POST /api/fans/del`（载荷 `{ followed_member_id: number }`，响应 `{ success: boolean }`，已替换原后台隐藏 `iframe` 适配，新构建 `v7.29.21` 在浏览器中的实机点击验收待用户复核）。评论置顶/取消置顶仍通过 `02.runNativeToggle` 适配官方控件（直接写接口仍待采样）。`GET /stardust/payment` 用于打开帖子内收款卡的官方付款页，而名片直赠星辰契约已由样本登记为 `POST /api/stardust/payment-prepare` 与 `POST /api/stardust/send`（见下方接口表与 `policy.mjs`）。网络证据与脱敏采样流转见 [MCP 路引 §2](MCP_AGENT_GUIDE.md)。

| 业务域 | 方法与路径 | 请求头/参数要点 | 用途 |
| :--- | :--- | :--- | :--- |
| 帖子与编辑 | `POST /api/content/new-discussion` | `getNodeSeekPostHeaders()` (`csrf-token`) | 发布新主题 |
| 帖子与编辑 | `POST /api/content/edit-discussion` | `getNodeSeekPostHeaders()` | 编辑主题标题与正文 |
| 评论与编辑 | `POST /api/content/new-comment` | `getNodeSeekPostHeaders()` | 发布评论回复 |
| 评论与编辑 | `POST /api/content/edit-comment` | `getNodeSeekPostHeaders()` | 编辑指定 `commentId` |
| 内容列表 | `GET /api/content/list-discussions?uid=&page=` | Cookie 会话 | 获取用户主题列表 |
| 内容列表 | `GET /api/content/list-comments?uid=&page=` | Cookie 会话 | 获取用户历史评论 |
| 互动统计 | `POST /api/statistics/upvote` | `{ commentId, action: "add" }` | 点赞（星辰 +1） |
| 互动统计 | `POST /api/statistics/like` | `{ commentId, action: "add" }` | 加鸡腿 |
| 互动统计 | `POST /api/statistics/dislike` | `{ commentId, action: "add" }` | 反对（踩） |
| 收藏管理 | `GET /api/statistics/list-collection?page=` | Cookie 会话 | 获取收藏夹分页 |
| 收藏管理 | `POST /api/statistics/collection` | `{ postId, action: "add" \| "remove" }` | 收藏/取消收藏 |
| 投票协议 | `POST /api/vote/info` | `signedApiFetchJson`，`{ title, multiple, isPublic, items }` | 创建新投票并返回 `vote.id` |
| 投票协议 | `GET /api/vote/info/:voteId` | `signedApiFetchJson`（带 `x-dynamic-sign`） | 读取投票配置与实时票数 |
| 投票协议 | `POST /api/vote/voteforitem` | `signedApiFetchJson`，`{ ids: number[] }` | 提交单选/多选投票 |
| 星辰体系 | `GET /api/stardust/list` | `member_id`、`peer_id`、`ref_id`、`before_id`、`count` | 星辰账簿与收款卡片状态校验（点赞 `ref_id=10` 为单式记账，转账为复式记账：`member_id=U` 已含带正负号 `diff` 的全部收/支转账，`peer_id=U` 仅补齐送出点赞并含不同 `id` 的对手方转账镜像行） |
| 星辰转账准备 | `POST /api/stardust/payment-prepare` | 用户手动样本：JSON `{ receiver_id: number, origin: string }` → `{ success: boolean, allowedOrigin: boolean, receiver_name: string }` | 确认收款人和来源，不扣款；失败、未允许来源或缺少收款人时禁用发送。 |
| 星辰赠送提交 | `POST /api/stardust/send` | 用户手动样本：`{ member_id: number, diff: string, ref_id: number }`，该赠送样本 `ref_id=100`；响应 `{ success, message, stardust }` | 仅在独立确认按钮触发；成功需 `success === true`，未知结果不自动重试。未验证站点对 `ref_id` 的一般语义或去重规则。 |
| 星辰付款页 | `GET /stardust/payment` | 已有收款链接流程保留 `window.opener` 与 `callback-origin` | 从 `nsapp://` 收款链接打开官方付款确认。不能由此推断按 UID 赠送时的弹窗参数。 |
| 账号与额度 | `GET /api/account/getInfo` | Cookie 会话 | 读取当前登录账号基础信息（含 Hub 统计 `ensureStardustUid`） |
| 账号与额度 | `GET /api/account/getInfo/:uid?readme=1` | Cookie 会话 | 用户资料、余额与签名/README |
| 鸡腿账簿 | `GET /api/account/credit/page-:page` | Cookie 会话 | 分页鸡腿收支明细 |
| 每日额度 | `GET /api/progress/today?scope=freelike` | Cookie 会话 | 查询当日免费投喂鸡腿额度 |
| 签到与榜单 | `POST /api/attendance?random=true\|false` | Cookie 会话 | 执行随机或固定签到 |
| 签到与榜单 | `GET /api/attendance/board?page=` | Cookie 会话 | 今日签到排行榜 |
| 通知与私信 | `GET /api/notification/unread-count` | `cache: "no-store"` | 获取各通道未读计数 |
| 通知与私信 | `GET /api/notification/(at-me\|reply-to-me)/list` | Cookie 会话 | 获取艾特与回复通知列表 |
| 通知与私信 | `POST /api/notification/(at-me\|reply-to-me)/markViewed` | `getNodeSeekPostHeaders()`；单条/批量传 `{ atMe: number[] }` / `{ replys: number[] }`，分类全清传 `?all=true`（空请求体） | 参考 `NodeSeek Pro Max.txt` 与脱敏策略 `policy.mjs` 接入官方分类标读；**尚待登录态实测确认** |
| 通知与私信 | `GET /api/notification/message/list?page=1` | Cookie 会话 | 私信会话列表 |
| 通知与私信 | `GET /api/notification/message/with/:uid` | Cookie 会话（`5230` 系统通知单次仅返回最新 100 条且忽略 `?page=2` 重复同批记录） | 与指定用户对话（`5230` 为系统通知） |
| 通知与私信 | `POST /api/notification/message/send` | `{ receiverUid, content, markdown: true }` | 发送站内私信 |
| 通知与私信 | `POST /api/notification/message/markViewed` | `{ messages: number[] }` 或显式分类全清 `?all=true`（空请求体，需双端回读） | 标记指定私信/系统通知已读，或显式分类全清并回读私信与 `5230` |
| 社交与屏蔽 | `GET /api/fans/(follow\|fans)` | Cookie 会话 | 关注列表与粉丝列表 |
| 社交与屏蔽 | `POST /api/fans/(add\|del)` | `getNodeSeekPostHeaders()`（`csrf-token`）；用户观测脱敏样本：JSON `{ followed_member_id: number }` → `{ success: boolean }` | 官方关注与取消关注直接写接口（写后仍经 `GET /api/fans/follow` 核验） |
| 社交与屏蔽 | `GET /api/block-list/list` | Cookie 会话 | 获取服务器黑名单 |
| 社交与屏蔽 | `POST /api/block-list/(add\|del)` | `add` 传 `block_member_name`，`del` 传 `block_member_id` | 复用现有调用；写后读回验证目标状态，本批无登录态写验证 |
| 帖子搜索 | `GET /search?q=&page=&sortBy=&category=` | SSR HTML，结构为 `ul.post-list > li.post-list-item` + `.nsk-pager`；支持 `parsePostListFromDoc` 直接解析，`sortBy` 为 `replyTime` / `postTime` | 官方全站与分区帖子搜索 |
| 用户搜索 | `GET /member?q=` | Vue CSR 页面，渲染 `.member-list.nsk-container .user-card-wrapper .user-card`（含 `/space/:uid`、`.Username`、`Joined ...`、`.user-stat`）；需通过 `withHiddenIframe` 水合采集并配合 `resolveUidByUsername` | 官方模糊用户名查找与卡片属性采集 |
| 外部热榜接口 | `GET https://api.bimg.eu.org/(hot\|daily\|weekly).json` | CORS `fetchJsonWithTimeout`（不新增未验证 `@connect` 权限）；失败自动回退站内 `/` 与 `/page-2` | 右栏热榜数据读取（失败静默回退站内统计） |
| 第三方生态与页面直读 | `https://api.nodeimage.com/*` / `https://seek.li/openapi/v1/*` / `https://stockping.meowvps.com/v1/*` / `https://agent-api.nodeseek.org/*` / `https://ns-helper.z1rconium.com/*` / `https://api.xxboxx.de/*` & 站内 `/categories/*`、`/post-:id-:page`、`/space/:uid` | `@connect` 白名单按服务声明（外部/公开请求强制 `anonymous: true` 防泄漏 Cookie）；管理记录采用 `ns-helper.z1rconium.com` 主源单发（`/api/search?username=&format=json`，无 CORS 头经 `GM_xmlhttpRequest` 匿名直连，支持 404 空记录 JSON 与 403/429/503 `retry_after` 限流熔断冷却），仅主源异常/熔断时故障回退至 `api.xxboxx.de` 并与本地缓存增量合并（官方 `/ruling` 仅保留只读外链，未猜测官方写/读接口）；站内 HTML 页经 `fetchPostPageDoc` / `fetchWithTimeout` 读取 | NodeImage 图床、Seek.li 邮箱、补货监控、nTrade 中介、管理记录主源单发与故障兜底查询及帖子/空间 HTML 补全 |

---

## 5. 二次开发接入模式

### 5.1 新增气泡协议卡片

1. 在 `src/01-config-icons.js` 的 `ICONS` 中补充线性 SVG（`viewBox="0 0 24 24"`、`stroke="currentColor"`）。
2. 在 `src/05-shell-composer/` 中参照 `createStardustCardElement` / `createVoteCardElement` 编写解析器与自包含渲染器；需签名接口复用 `signedApiFetchJson()`，卡片根节点需阻止点击冒泡以防误触 `blockquote` 折叠。
3. 在 `src/03-styles/` 补全 Light / Dusk / Dark 样式，显式设置 `background: var(--nsc-bg-card); color: var(--nsc-text);`，卡片内头像需显式覆写 `.nsc-bubble img` 的全局尺寸。
4. 在 `enhanceNsApps()` 接入原始链接、纯文本节点与原生预渲染节点三种输入分支。

### 5.2 新增个人中心悬浮窗标签页

1. 在 `src/01-config-icons.js` 的 `state.hubData` 初始化对应数据存储。
2. 在 `src/08-profile-right/` 编写加载函数（分页场景复用 `loadPaginatedHubStore`）。
3. 在 `renderUserHub()` 的 `nativeHrefMap`、`tabs`、`persistentBody` 触底瀑布流分发器及 `openUserHubModal()` 中完成注册。

### 5.3 插槽化扩展与零冲突升级架构（已落地基础底座）

自 `v7.21.0` 起，核心底座已落地「目录自动发现 + 插槽注册表 + 共享 `FeedEngine` + 末位启动」基础架构：

#### 5.3.1 核心与插槽目录分层（Build-Time Isolation）

`build.mjs` 按固定四阶段拼接源码：`01..08` 核心 -> `src/themes/*.js` -> `src/plugins/*.js`（同目录下非 `custom-` 文件先加载，`custom-*` 文件后加载）-> 自动注入 `NSC_DISCOVERED_MODULES` 清单 -> `09-main.js` 末位启动。

**上游更新与二开同步保障机制**：
1. `src/themes/custom-*.js` 与 `src/plugins/custom-*.js` 为**二开保留命名空间**，上游主线永不创建或修改 `custom-*` 前缀文件；
2. 宿主层（`03`、`05`、`06`、`07`、`08`）通过统一注册表遍历已挂载插件与主题；
3. 当主线发布新版时，二开者同步主线代码后执行 `node build.mjs --local`，自研 `custom-*.js` 自动挂载生效，避免直接改动核心文件造成的合并冲突。

#### 5.3.2 共享深度模块：`FeedEngine`（统一瀑布流与限频批处理）

`02-utils-api.js` 已提供 `createFeedEngine(spec)` 与 `bindWaterfallScroll(scrollEl, getEngineFn)`：

```text
┌───────────────────────────────────────────────────────────────────┐
│ Small Interface: createFeedEngine({ key, mode, fetchPage, ... })  │
│   Methods: loadNext() | runBatch(opts) | abort() | reset()        │
│   State:   { items, page, cursor, hasMore, running, progress }    │
├───────────────────────────────────────────────────────────────────┤
│ Deep Implementation (隐藏全部防冲突细节):                          │
│   1. mutexGroup 单例互斥锁：同域重度批处理任务避免并发触发风控     │
│   2. runSeq + AbortController：切换视图或取消立即中断在途请求      │
│   3. 通用去重与分页适配：同时兼容 page 页码翻页与 before_id 游标   │
│   4. 统一 rAF 触底监听绑定与状态更新回调                           │
└───────────────────────────────────────────────────────────────────┘
```

#### 5.3.3 标准扩展插槽（Extension Seams）

| 插槽接口 | 宿主位置 | 适配器契约（Adapter Shape） | 当前状态 |
| :--- | :--- | :--- | :--- |
| `registerTheme(manifest)` | `03-styles.js`、`05` | `{ id, name, desc?, baseScheme: "light"\|"dark", order?, tokens, extraCss? }` | 已接入并运行于 `src/themes/mac-default.js` |
| `PaneSkinManager` (`applyPaneSkinsToDom`) | `02`、`03`、`plugins/core-workbench-base.js` | `panes: { nav, list, chat, right } -> { url, opacity, blur, fit }` | 已接入四分区 `::before` 底层与统一调节面板 |
| `registerHubTab(tabSpec)` | `08-profile-right.js` | `{ id, label, order, badgeFn?, nativeHref?, onOpen?, onScrollEnd?, renderSubbar, renderBody }` | 已接入个人中心扩展与账本子视图 |
| `registerBubbleEnhancer(spec)` | `02`、`05`、`06`、`07` | `{ id, priority, run(el, ctx) }` | 已接管 10 项正文增强并支持独立开关 |
| `registerUserAction(spec)` | `02`、`08` | `{ id, places: ["profile"], order?, labelFn, visibleFn?, onClick }` | 名片弹窗已接入，其余位置按需扩展 |
| `registerNavItem(spec)` | `02`、`06` | `{ id, name, icon, path, group, order?, onClick? }` | 左侧栏与调序基座已接入 |

---

## 6. 开发进度与演进路线图

状态约定：`- [x]` 已合入主线并随基线构建验证；`- [ ]` 规划待开发项（开工前先补齐实现方式）。

#### 运行时免源码动态插槽（`window.SeekChatSDK`）
- **用户直装（零二开）**：可在「工作台 → 插件管理 → 运行时动态插件插槽」直接粘贴或套用模板编写 `sdk.*` 插件脚本（支持即装即用、独立开关、编辑与卸载，持久化于 `LS.USER_PLUGINS`）。
- **外部油猴脚本联动**：页面上其他油猴脚本可监听 `seekchat:ready` 事件并调用 `window.SeekChatSDK.registerExternalPlugin({ id, name, version, author, desc, setup(sdk) })` 动态接入导航、个人中心页签、名片动作、正文增强与主题，并在「插件管理」面板受统一启停开关管控。

### 6.1 已完成能力清单（基线：`v7.29.24`）

#### 工作台骨架、独立基座与外观主题
- [x] **四栏可收缩桌面**：macOS 风格布局、防闪屏守卫、群聊/原版零残留切换，导航/列表/右侧栏居中收缩扩展阅读区（`01`、`03`、`05`、`06`、`09`）
- [x] **插槽化扩展底座**：`build.mjs` 自动扫描 `themes/` 与 `plugins/`（`custom-*` 后置隔离）、`ThemeRegistry` 三态主题、共享 `FeedEngine` 与五大扩展插槽（`02`、`03`、`05`、`08`）
- [x] **独立十二栏工作台**：采用统一四字类目导航——`外观主题` / `分区皮肤` / `分区微调` / `栏位布局` / `精选版规` / `排版交互` / `原版样式` / `插件开关` / `动态插槽` / `流水管线` / `环境兼容` / `社区鸣谢`（`core-workbench-base.js`）
- [x] **独立惰性「基座」悬浮窗**：可拖动记忆位置悬浮球懒加载开启，含外观主题、四区皮肤、栏位调序、排版与交互、原版 CSS 备忘录及 10 项正文增强/扩展兼容开关（`core-workbench-base.js`）
- [x] **同源界面换肤**：个人中心「设置 / 幸运抽奖 / 邀请好友」同源 iframe 套用 macOS 主题并自动定位扩展区（`08`）

#### 频道浏览、阅读体验与编辑器
- [x] **版块与足迹导航**：全版块瀑布流、关键词检索与自动补页、未读/增量角标、原地未读过滤与「已读足迹」（`02`、`06`）
- [x] **楼层阅读与互动**：双向瀑布流（DOM 锚点防反弹）、居中楼中楼聚合与防复折叠、只看楼主/成员、楼层与 `commentId` 直达、`#temp-script` 水合、悬停操作条及蓝气泡全主题对比度隔离（`02`、`03`、`07`）
- [x] **双路由编辑器体系**：帖子页借调复用官方 `.md-editor`（`MutationObserver` 同步增强工具栏），非帖子页兜底 `buildUnifiedComposer()`；支持三主题线性 SVG 工具栏、常用模板光标定位、48px 严格单行宽适应表情网格、`- / +` 五档高度步进、实心图钉固定、居中全屏编辑与跨页引用（`01`、`03`、`05`、`07`）
- [x] **外链安全跳转**：拦截 `/jump?to=` 提供页内 macOS 二级确认弹窗，支持官方白名单直跳、就地勾选免提醒与基座三档配置（`02`、`03`、`05`）
- [x] **零闪屏与抗卡顿**：评论增量追加、切帖轻量过渡、启动仅拉首页 SWR 快照、`userCache` 12h TTL、`IntersectionObserver` 懒加载徽章、10 篇帖子 LRU 缓存与第三方浮层隔离（`01`、`02`、`05`–`09`）

#### 富媒体与协议卡片
- [x] **星辰与投票卡片**：`nsapp://stardust-receive` 状态校验与弹窗打赏回刷；`nsapp://vote` 动态签名鉴权与实时占比条（`01`–`03`、`05`）
- [x] **富媒体排版增强**：测评 `.nsk-magic-tabs` 直系结构保留、ANSI 终端彩色块、表格圆角滚动包装、代码块复制、16:9 宽屏自适应视频播放器（解除 `300×169` 锁死并随侧边栏收缩扩宽至 `1080px`）、宫格画廊与灯箱真实像素缩放（`03`、`05`）
- [x] **NodeImage 图床直传**：授权检测、拖拽/粘贴上传、`7 / 11 / 17` 满行三档网格图库与滚轮瀑布流自动预加载、对角防误触删除/插入图标与批量插删（`04`）

#### 消息中心、社交、个人中心与更新
- [x] **全通道消息中心**：`@我`、`回复我`、站内私信（含预览）及 UID 5230 系统通知结构化标签；支持点击频道/个人中心子页强制刷新、未读优先统一排序、官方分类 `markViewed` 标读与双端回读验证（`06`、`08`）
- [x] **右栏与社交关系**：热榜（实时/日/周榜）、关注/粉丝、黑名单同步与单人/批量最后发言查询（`02`、`06`、`08`）
- [x] **名片与空间系统**：名片预加载、管理记录查询（`ns-helper.z1rconium.com` 主源单发 + `api.xxboxx.de` 故障兜底、降级增量保留本地较新缓存、403/429/503 限流熔断冷却、UTC+8 换算与弹层直达关联内容）、查最后发言自动定位与 macOS 二级空间弹窗（`02`、`03`、`08`）
- [x] **个人资产与签到**：百页鸡腿统计与全量星辰账本分析（`core-hub-analytics.js`）、固定/随机/每日自动签到与信用账簿今日收益同步（`08`）
- [x] **零缓存更新检测**：基于 `GM_info.script` 单一权威源，优先经 `github.com/.../info/refs` 零限流零缓存解析最新 Commit SHA 与不可变安装直链，支持 `--local` 防覆盖构建（`02`、`build.mjs`）
- [x] **体验重塑、开放插槽与全面安全加固（`v7.23.0` – `v7.28.2`）**：修复 `.webm` 贴纸黑框、代码块白底白字、代码块原生复制按钮重叠、工具栏显隐与换行溢出/重复清除/表格空行/代码块中间行定位及图片超链接误拦截；极简灯箱、多行全文引用、智能包裹工具栏与 MD 清洗；顶部类目导航无刷新联动、未读实时轮询/置顶、`回复我` `排序|已读` 与较早未读无感清零、UID 5230 `综合|新帖|投喂` 与 `⭐`/`🍗` 合并卡片；空间/个人中心全量增量开关、收藏搜索与 IndexedDB 持久化；星辰任意 UID 查询/分用户缓存/转账修复/头像与抽屉预览、精简签到与纯数字前三色榜单、单行居中等级 KPI 与 `/progress` 全进度条同步、Lv.1–6 红至紫等级色彩体系、全站去胶囊 macOS 审美升级、粉丝/关注两字标签与温和速率可调；NodeImage 图床卡片顶部 `[插入][放大][删除]` 横排、单行格式地址框点击复制渐隐反馈、四色格式切换（URL/HTML/MD/BBCode）及 `6|9|12` 记忆分页；右栏落地 `社交|监控|邮箱|书签`（`stockping` `刷新|状态`/`有货|缺货` 二联精简、全卡片星标订阅、`购买` 按钮、商家单品图标展开长型号悬停与 SSE 生命周期管理；`seek.li` 极简图标工具栏与 `<iframe sandbox>` 邮件正文隔离；`agent-api` 中介助手及退出/cauth 源校验；智能书签去重与行内编辑）；「工作台」独立十一栏四字导航（拆出 `插件开关` 与 `动态插槽`、新增内置 NodeImage 开关以让位兼容外部图床、提炼精简文案、插件模板中文注释、社区鸣谢真实 UID 头像与链接纠错拆分）、阅读区新增 Markdown 分享按钮、移除楼层引用多余圆点、优化 `@用户名` 提及标签与编辑还原、API Key/插件 `GM_setValue` 隔离存储、严格白名单 HTML 净化（`01`–`09`、`plugins/`）

---

- [x] **零依赖纯函数回归测试套件（`node:test`）、阅读区分页索引与体验交互修复（`v7.29.0` – `v7.29.9`）**
  - 新增 `tests/core.test.mjs`、`tests/tampermonkey-lint.test.mjs` 与 `npm test` / `npm run lint` 脚本（零外部依赖 `node:test`），覆盖分页窗口、侧边索引锚点、`escHtml`/`safeUrl`/`isSafePaneSkinUrl`/`sanitizePluginCss`/`resolveSafeVideoIframeUrl`、词法/DOM 白名单 `sanitizeNavIconHtml`（含无空格事件与 SVG 子标签绕过回归）、`sanitizeExternalHttpUrl` 伪相对路径防御、`hydrateSecureStorage` 凭据迁移、`extractPostMetaFromTempScript` 原文 Markdown 提取、自定义配色 Token 派生，以及 Tampermonkey 语法解析/元数据同步/`no-useless-call`/`no-control-regex`/`no-loop-func`/`no-dupe-keys` 零告警防线；
  - 升级阅读区顶部信息栏内置紧凑纯数字分页控件（`页: ‹ 1 2 ... N ›`，单页自动隐藏、去胶囊零遮挡正文），以及总页数 `> 5` 时动态显现的右侧 macOS 极简页码索引条（支持点击与垂直滑动直达，含并发锁与在途 `AbortController` 中止）；
  - 全仓落地 macOS 分段控件去胶囊、编辑器三态屏宽符号图标切换（默认收拢 / 中屏原地增高 / 宽屏原地展开）、`Nodeseek Max-iSen` 工具栏兼容、工作台「分区微调」与 6 维对比度实时预览、书签分组与置顶悬停栏、鸡腿/星辰极简双栏默认、`sanitizePostHtml` 内置 fail-closed `iframe` 沙箱白名单、`cleanupNativeEditor` 完整事件/全屏复位与 `.nsc-bubble:where(...)` 特异性精准防倒挂；
  - `v7.29.8` 修复阅读区表格内图片点击错位与图片数统计遗漏、消除 `overflow: hidden` + `scrollIntoView` 导致的阅读区标题偶发上移半行裁切、支持 `.post-top-pager` `..N` 末页链接与 `postPageCount` 识别、将版块「未读」及 `@我`/`回复我`「最新 | 已读」改造为点击即刷新排序并自动回退状态（告别二次点击）、优先读取 `#temp-script` 原文 Markdown 并升级 `htmlToMarkdown` 完整保留 `[!TIP]`/`<details>`/`:::tabs`/任务列表/ANSI/对齐表格等语法；将编辑主题/评论弹窗统一接入 `buildUnifiedComposer`（完整 `内容 | 预览 | 对照` + 表情/App 栏）、还原官方原版 App 双图标并新增 macOS 风格直建投票（`POST /api/vote/info` + 已有 ID 复用）与 Stardust 收款码弹窗、修复发表新主题预览高度塌陷与表情向上弹出自动收起，并放行底栏宽屏展开层叠上下文（`isolation: auto; z-index: 9500`）不再被侧栏遮挡；
  - `v7.29.9` 修复阅读区与己方气泡内嵌浅色卡片（警示块/表格/折叠/标签页/投票与星辰卡片）复选文字时强行变白导致白字融白底的问题；为浅色/黄昏/暗黑三套内置主题补全 6 项高对比度选区令牌（`--nsc-sel-*`）并修复黄昏主题两处残留蓝强调色；`syncUiPresetsToDom` 自动计算并派生自定义主题选区对比色（`>= 4.5:1`）；工作台安全对比度检测升级为 **6 维检测**（新增复选高亮对比度校验、气泡实时复选预览与「一键修正」自动调色）。
  - `v7.29.9` 架构级缺陷治理与深模块收敛：新增 `AGENTS.md` 与 `DEVELOPMENT.md` 单一权威登记表及静态防退化门禁；在 `02-utils-api.js` 收口 `fetchWithTimeout`/`fetchJsonWithTimeout`、`createKeyedInFlight`、`createLatestGuard`、`createActionLock`、`parseFlexibleDate`（Safari 兼容）、`resolveUidByUsername`（排 `.user-card` + LRU + 失败冷却）、`scanMarkdownFences`（CommonMark 行内代码与 `:::: tabs` / `::: tab-item` 往返）、`readMap` 世代水合状态机、`openNscIdb` 可重试重连、以及 `registerAuthResetHook`/`registerAuthLoginHook` 账号切换全清理机制；修复补货 SSE 增量拉取与商家展开态保持、双 Worker 索引严格有序归并、`loadedPages` 连续区间与 `jumpToFloor` 防 429 保护、`enhanceNativeEditor` `MutationObserver` 范围收敛、中介发送与授权防卡死、Seek.li `iframe` 外链可用与 `no-referrer` 隐私隔离、CSS 注释/转义/`url()` 净化与 `DOM Clobbering` `id` 剥离。
  - `v7.29.9` DDD 骨架契约、全局搜索调度器（`SearchDispatcher`）与沉浸布局开关：完善 `AGENTS.md`（DDD 前置门禁、开发地雷区、JeikCode Inspector MCP 18047 调试红线）与 `DEVELOPMENT.md`（四栏通信契约、DOM 挂载点骨架图、`/search` 与 `/member` 官方搜索契约）；中栏标题右侧落地 macOS `[搜索 | 用户]` 二联开关、聚焦/搜索态自动展开「最近搜索历史胶囊 + `[当前分区 | 全站]` 作用域切换」、顶部导航新增全局收起/展开开关（防失联双恢复入口），并曾打通顶部原生搜索框与中栏混合本地+官方远程检索链路（该历史行为不作为本轮目标，原站搜索边界见 §3.6）。
  - `v7.29.10` – `v7.29.14` 通知核对、名片星辰赠送、评论同步与移动端/图标体系修复：落地按账号隔离的本地通知已读校准、私信与 UID `5230` 入站未读 ID 归属拆分、名片七连操作栏与直赠星辰（`payment-prepare` + `send`）、`.nsc-notification-status` 移至列表底部紧凑展示、修正 `at-me`/`reply-me` 报错频道与 Hub 状态缺失；私信「返回原版私信」改为当前页直接跳转 `/notification#/message?mode=list`；切帖/翻页通过 `syncBrowserUrl` 同步浏览器地址与 `popstate` 前进后退（区分 `state.nativeDomPath` 与当前阅读路由），并修复评论发布后跨页 `#0` 定位、5s 时钟偏差与 SSR 短缓存重读；修复 `<header>` 溢出遮挡与官方三横杠菜单变形及顶栏分区点击同步；全站收敛 `.nsc-chrome-icon`（`13px`）与名片操作栏（`14.5px`、`stroke-width: 1.75`）macOS 线性 SVG 比例，统一关闭/清除图标并收口 `parseFlexibleDate` 规范。
  - `v7.29.15` 移动端浮层抽屉、阅读区 SPA 路由、统一预览对齐、通知/关注与全仓安全生命周期加固：移动端 `<= 768px` 收敛为阅读区默认 100% 全屏展示与顶部「左导航 / 帖子列表 / 右信息」三互斥绝对定位浮层抽屉（选帖、点击外部或 `Escape` 自动收起且不改桌面折叠偏好）；阅读区同站链接（跨帖、分区、空间名片）支持 SPA 内直接跳转并隔离修饰键/外部/`/jump` 链；统一编辑器预览补齐 `:::details` 块、视频/图片/楼层引用/邮箱解码增强管线及 ANSI/标题/列表/代码块主题样式对齐；通知中心改为强制刷新、未读优先统一排序及官方分类 `markViewed`（含 `message?all=true` 双向回读）；名片关注（Step A）支持预取中单次点击串联 `toggleNativeFollow`（`pollMs: 120`、`正在同步官方关注状态...` 无布局反馈），并提取渲染原生角色徽章 `.nsc-role-pill`（三主题配色，过滤 `.nsx-*`）；全面安全与状态生命周期加固（`mountNativeWidgetsIntoApp` / `setNativeViewDestination` / `registerHubTab` `safeUrl` 校验、系统通知回退 HTML 走 `sanitizeSignatureHtml`、`sanitizePluginCss` 收敛剥离嵌套注释/字体与图像函数、`loadHubStardust` / `loadHubProgress` `createLatestGuard` 中止与 `isCurrent` 门控、`runControlledContentIndex` 中止在途分页、收藏锁与切号重置、`performAttendance` / `runBatchLastSpeakQuery` 账号代际校验、眼睛按钮 `finally` 复位、个人中心 `iframe` 定时器与 `about:blank` 清理、`cleanupNativeEditor` 上移 `05` 并在断连后自动清理监听器与观察器、`fetchFromRulingsWeb` 与 `NodeImage.gmRequest` 隐身 Cookie 隔离、以及 `requestServiceJson` 复用 `fetchJsonWithTimeout`）。

  - `v7.29.16` 通知导航防闪烁与消息计数竞态修复：`renderLeftNav` 在导航结构未变时就地更新激活态与角标避免反复拆建 DOM；`projectMessageUnread` 在 `total > 0` 的双端结算期保留已有私信/系统通知未读计数避免 `N -> 0 -> N` 闪零；修复 `switchChannel` / `renderUserHub` 点击切换消息分类时 `fetchUnreadCounts` 与 `fetchPmList`/`fetchSysNotices` 的世代丢弃与自中止竞态，并移除加载中对已有列表的冗余整表重绘。
  - `v7.29.17` 修复原生编辑器预览/对照不可见、默认/中/宽尺寸回切恢复与后台页签角标丢数：修复 `.markHtml-wrapper > .nsc-u-preview.nsc-native-preview` 继承 `.nsc-u-preview { display: none; }` 导致原生编辑器预览与对照空白的问题并补齐阅读底栏默认尺寸 `.split-view-container`/`.markHtml-wrapper` 规则；补全阅读底栏与发帖弹窗切回 `默认` 尺寸的 `height: auto`/`display: block` 复位与 `refreshNativeCodeMirrorLayout`（消除 CSS 高度过渡残留与 CodeMirror 内联高度滞后）；后台页签（`visibilityState !== "visible"`）轮询 `total > 0` 时保留已结算私信/系统通知角标避免左侧角标间歇归零。
  - `v7.29.18` 修复用户名片滚动层叠浮窗与左侧通知未读数误归零问题：名片弹窗改由 `.nsc-profile-scroll` 统一承载 `.nsc-profile-banner` 与 `.nsc-profile-body` 纵向滚动并将关闭按钮固定于 `.nsc-profile-modal` 右上角，消除 `.nsc-profile-body` 负外边距导致的 `.nsc-profile-actions` / `.nsc-profile-stats` 透明悬浮在蓝色横幅上层的问题；`06-channels-messages.js` 中点击 `@我` / `回复我` 已读标读（`markCategoryNotificationsRead`）与单条私信/系统通知标读（`markMessageRowsRead`）不再无条件重置 `state.messageCountGeneration` 导致已拆分的 `私信` 与 `通知`（`sys-notice`）未读角标在无变化或刷新期间归零，并修复 `switchChannel("pm"|"sys-notice", true)` 列表先于 `unread-count` 返回时跳过更新世代致使角标丢失的竞态。
  - `v7.29.19` 修复原生回复/发帖编辑框切回「默认尺寸」被 `#editor-body.fullscreen-editor` 撑满阅读区问题：针对原站 Vue 在 `#editor-body` 上保留 `.fullscreen-editor` 导致 `height: 100vh`、`display: flex` 及内部 `.content-area` `flex: 1 1 0%` 撑满整栏的根因，在 `03-styles.js` 默认尺寸规则中显式将 `#editor-body` 复位为 `height: auto !important; flex: 0 0 auto !important; display: block !important; overflow: visible !important;`，并将 `.content-area` / `.split-view-container` / `#code-mirror-editor` 复位为 `flex: 0 0 auto !important; height: auto !important;`，同时在 `refreshNativeCodeMirrorLayout` 中清理内联 `height` 残留，确保从「中 / 宽」切回「默认」后立即恢复当前档位固定高度（`xs`–`xl` 或紧凑态）。
  - `v7.29.20` 修复原生编辑器「对照」分栏错位：中/宽屏规则中 `.content-area` 的 `flex-direction: column !important;` 覆盖了同节点 `.split-view-container` 导致分栏垂直堆叠错位，同时默认/中/宽屏 `#cm-editor-wrapper` 缺少 `width: 0 !important; overflow: hidden !important;` 且 `xs`–`xl` 档位误将 `.nsc-u-preview.nsc-native-preview` 高度锁死并溢出。已在 `03-styles.js` 显式锁定 `.split-view-container` 为 `flex-direction: row !important; align-items: stretch !important; width: 100% !important; min-width: 0 !important;`，收敛分栏两侧严格等宽、补齐中缝 `border-left` 与 `overflow-x: hidden`，并将高度档位规则限定到 `.nsc-u-preview:not(.nsc-native-preview)`。
  - `v7.29.21` 用户名片关注切换 Step B 直接写接口并完善脱敏采样规范：根据用户登录态观测并脱敏登记 `POST /api/fans/add` / `POST /api/fans/del`（`{ followed_member_id: number }` → `{ success: boolean }`）至 `policy.mjs` 与 §4 接口契约；将 `08.toggleNativeFollow` 由隐藏 `iframe` 加载 `/member?q=` 替换为直接 `apiPostJson` 提交并经 `GET /api/fans/follow` 回读核验（移除旧 `findNativeFollowControl` / `locateNativeFollow` 路径），大幅缩短关注/取关等待耗时；同步修订 `AGENTS.md` §4、`MCP_AGENT_GUIDE.md` 与 `.gitignore`（本地 `HANDOFF.md` / `PLAN.md` / `*.local.md` / `*.local.json` 留存本地不上库，允许脱敏结构体直落契约而不阻塞交付）。
  - `v7.29.22` 架构模块化拆细、缺陷与安全综合治理及 macOS UI 统一：
    1. **模块化与 `--core` 构建**：`build.mjs` 支持目录化核心模块并导出 `readCoreModule()` / `collectCoreSourceFiles()` / `--core` 精简模式，将 `02-utils-api`（5 文件）、`03-styles`（4 文件）、`05-shell-composer`（4 文件）、`08-profile-right`（4 文件）按域拆分；把 `_sanitizeHtmlWithWhitelist`、`sanitizePostHtml`、`sanitizeSignatureHtml`、`renderSimpleMarkdown`、`fetchPostPageDoc` 与 `resolveUidByPostUrl` 统一收口下沉至 `02-utils-api/`；清理 5 个未用 `ICONS`、14 个死 `.nsc-*` CSS 类、未用 `LS.MV_STRATEGY_PREFIX` 及多处硬编码颜色/时间解析回退，统一纳入 `--nsc-danger` / `--nsc-success` 语义令牌；
    2. **编辑器、空间、搜索、移动端与角色徽章体验优化**：修复新帖/编辑连点防重入与异步过期隔离、CodeMirror 与统一编辑器上下文撤销历史重置、`NodeImage` 模态焦点防抢贴及 edit 宿主直传、延迟挂载独立观察标记、分层 `Escape` 逐层关闭、校验失败保留分屏状态与纯图楼层引用兜底；分级徽章色系新增高危红/橙（`scammer`、`muted` 及管理条 `禁言中`）与柔色（`staff`、`mediator`、`dev`、`verified`）；空间/Hub 索引新增 `#nsc-space-stop-btn` / `#nsc-hub-stop-btn` 即停控制（`abortControlledIndex`）与 `fillSpaceTime` IDB 时间持久化；搜索回车收历史、清空/退出不回弹、多条历史换行+「清空」；移动端 `<= 768px` 新增左右侧中下部边缘拇指抓手、遮罩、`#nsc-mobile-list-pin-btn` 顶部分栏固定列表并修复 `769–860px` 右抽屉访问；
    3. **安全与 macOS UI 统一**：头像 `safeUrl(info.avatar, true)`、白名单剥离 `nsc-*` 注入类名、原生页面投票补加 `_voteActionLock` 与 `-2` 鸡腿确认、`fetchRemoteMetaText`/`ensureRulingsWebSession` `anonymous: true` 及字典键 `isSafeDictKey` 防原型污染；统一 `--nsc-seg-*` 三处分段控件、内嵌搜索胶囊至 `.nsc-search-wrap.has-mode-switch`、分离「未读」/「最新」瞬态刷新动作、修复 `.nsc-chat-action-group` 换行左边框伪影，并全仓统一 `ICONS` 为 `1.75` 线宽线性 SVG。
  - `v7.29.23` NodeImage 三档满行瀑布流、阅读区编辑时间提示与引用完整语法保留：
    1. **NodeImage 满行三档与瀑布流预加载**：将每页张数校准为适配首格上传占位的 **`7 / 11 / 17`**（`6/9/12` 自动迁移），`7/11` 采用 4 列满行（`8/12` 格）、`17` 展宽为 `1140px` 6 列 3 行（`18` 格）且图片保持 `object-fit: contain` 不变形；移除右上角多余的 `#nsc-ni-pick-btn` 上传按钮，并在 `#nsc-ni-grid` 新增被动 `scroll` + `IntersectionObserver`（`.nsc-ni-sentinel`）无闪烁追加预加载；
    2. **编辑修改时间展示**：在 `extractPostMetaFromTempScript` 与 `07.extractEditedTimeFromMeta` 兼容提取 `.date-edited time`、次 `<time>`、「编辑于」标记及 `#temp-script` 编辑时间戳，在主气泡 `.nsc-msg-meta` 与楼中楼 `.nsc-thread-meta` 渲染 `.nsc-edited-time`（如 `7天前 编辑于 3天前`），编辑保存刷新未即时生效时自动展示 `编辑于 刚刚`；
    3. **引用完整保留 Markdown 语法**：重写 `buildQuoteSnippetForFloor` 复用增强版 `htmlToMarkdown(..., { forQuote: true })`，完整保留有效图片 `![alt](src)`、表情短码、解包 `/jump?to=` 的链接 `[text](href)`、加粗/斜体/删除线、行内与围栏代码（断句截断自动补齐闭合围栏）、列表与表格语法，仅在无有效图片地址时回退 `[图片]`。
  - `v7.29.24` NodeImage 图床黄金比例与视图图标切换优化：默认/中图/宽屏三档视图切换（`7` 默认 `880px` 4×2 满排、`11` 中图 `980px` 4×3、`17` 宽屏多图 `1240px` 6×3）改用统一分段图标按钮与 `16:10` / `16:9` 缩略图框比例，消除卡片竖长变形；取消打开弹窗前哨自动提前触发（仅在用户滚轮/滚动或点击时追加下批），避免第 3 行误露头；精简顶栏提示文案。
- `v7.29.25` 个人信息区与用户空间「转账」点击无响应修复与身份识别增强：修复 `bindProfileStardustGift` 与 `openUserProfileModal` 在首屏未识别到 `state.currentUserId` 时永久冻结 `account = ""` 导致 `#nsc-p-transfer` 锁死失效的问题；扩充 `02.detectCurrentUser()` 识别 `.user-card a[href*="/space/"]`、头像 `/avatar/:uid.png` 及 `#temp-script` 元数据并新增单一权威 `ensureCurrentUserId()` 异步补全当前 UID；未登录/未识别/本人名片禁用态动态标注精确提示与清晰禁用视觉；在用户空间「主页资料 / README」补齐复用意图态的「转账」快捷按钮。
- `v7.29.26` 发帖/编辑弹窗 App「投票 / 星辰收款」点击无响应修复：修复 `05.enhanceNativeEditor` 内 `hasVisibleNativeDialog()` 误将发帖弹窗 `.nsc-newpost-modal[role="dialog"]` 等 SeekChat 自身对话框识别为已弹出原版模态框，导致在发帖主题编辑器中点击 App「发起投票」与「生成 Stardust 收款码」静默退出的问题；同步为收款码/投票提交补充 `ensureCurrentUserId()` 异步身份兜底与 `#nsc-edit-editor-host` 的 `getNativeCodeMirror()` 宿主匹配。
- `v7.29.27` 用户名片实时资产刷新、阅读区尾页/回复刷新及移动端阅读顶栏精简：
  1. **用户名片实时资产（鸡腿/星辰）校验**：修复 `08.fetchUserProfile` 长期直接命中 12 小时 `LS.USER_CACHE`（且会误命中 `resolveUidByUsername` 写入的不完整 `v: 2` 缓存）导致 PC 与移动端鸡腿数和个人信息区不一致的问题；`openUserProfileModal` 先用缓存做瞬时骨架回显，同时传 `{ forceRefresh: true }` 搭配 `cache: "no-store"` 实时拉取最新资产并回写缓存；
  2. **阅读区尾页与回复刷新闭环**：点击顶部页码栏或右侧索引条的当前页/尾页按钮支持 `refreshLoaded: true`（`cache: "no-store"`）增量合并最新回复，若尾页有新回复溢出新页则自动续跳至新尾页；修复 `preparePostedCommentRefresh` 重试分页时过早覆写 `tail` 索引并补充 `saveCurrentRoomToCache()` 持久化及缓存回读 `no-store`；
  3. **移动端阅读区右上角精简**：移除窄屏标题栏无用的 `#nsc-mobile-compose-btn`「写评论」按钮、`focusMobileComposer()` 死代码及相关样式，避免误触弹出输入法遮挡视野。
- `v7.29.28` 自己帖子「置顶」按钮免刷新显现、置顶优先排序与 Hot 活跃回复（最多 5 条）：
  1. **自己帖子即时显示「置顶」按钮**：为 `07-post-chat.js` 注册 `registerAuthLoginHook("post-chat", ...)` 并补充 `renderPostDocument` 内的 `#temp-script` `opAuthor`/`opUid` 提取与 `ensureCurrentUserId()` 异步补全，`buildHoverBar` 改为同时校验 UID 与用户名，打开自己帖子无需手动刷新即可对他人或自己的回复操作「置顶」；
  2. **置顶回复优先与 Hot 活跃回复排序**：新增 `partitionPromotedRootComments()`，在主楼（`0#`）下方优先排列置顶回复（保持跨楼置顶独立顶层置顶且置顶/取消置顶即时重排），其后排入最多 5 条拥有正数点赞或鸡腿（`likes + legs > 0`）的非置顶活跃回复并展示 `.nsc-hot-pill`（`ICONS.flame` + `Hot`），无点赞/鸡腿回复不展示 Hot 标签，其余楼层按正常 `1#` 起序展示并修复分页跳转选择器 `:not([data-promoted])`。
- `v7.29.29` 修复编辑主题 / 新帖弹窗 `Ctrl+V` 贴图被阅读区底部评论框劫持：
  1. **全局弹窗捕获守卫与焦点包容**：`04-nodeimage.js` 新增 `ensureModalPasteGuard()` 与 `bindPasteAndDrop` 的全局弹窗解析（`_getOpenEditorModalContext()`），打开 `#nsc-edit-backdrop` 或 `#nsc-newpost-backdrop` 时（即使焦点落在 `#nsc-edit-title` 标题框、工具栏或弹窗空白处）于 `document` 捕获阶段优先拦截图片 `paste` / `drop`（放行纯文本粘贴）并调用 `stopImmediatePropagation()` 阻断外部脚本抢占，直接上传并插入 `#nsc-edit-unified-ta` / `#nsc-np-editor-host`，同时设置 `_setValue(..., true)` 光标默认落点为文末；
  2. **外部图床与底层 CodeMirror 防串台重定向**：为 `openEditModal` / `closeEdit` 接入 `NodeImage.attachEditCmGuard()` / `detachEditCmGuard()`（监听并在关闭时销毁），当关闭内置图床使用外部脚本导致图片 Markdown 误写入底部 `#nsc-composer-body .md-editor .CodeMirror` 时自动撤回底部改动并转插回编辑主题弹窗输入框（纯文本编辑或外部页面状态尚待真机浏览器进一步联调核验）。
- `v7.29.30` 点击已读卡顿与冲突渲染治理、移动端信息区自愈、回复定位与尾页刷新闭环及管理记录双源并行校准：
  1. **已读卡顿与渲染冲突治理**：`02.scheduleSaveJson` 支持惰性求值把 `buildReadMapLsMirror` O(N log N) 移出点击同步路径，节流 `pruneReadMapInPlace` 并对同帖开帖去重 `renderLeftNav`；`06.renderTopicListInner` 为「已读 / 已读足迹」引入 100 条分批加载与 `DocumentFragment` 批量挂载；`markMessageRowsRead` 按对端已知未读扣减目标页数避免单条标读串行翻满 40 页，`markCategoryNotificationsRead` 队列化并发点击不吞意图；`fetchUnreadCounts` 轮询总数未变时不重复全量翻页；`enrichSysNoticeTitles` 原地更新标题；窄化顶层 `:has()` 通配选择器、按需关闭空皮肤 `::before` 模糊与增加列表 `contain: layout style`；
  2. **移动端信息区被官方 `=` 菜单收纳根治**：新增 `08.renderFallbackRightUserCard` 在移动端或 NodeSeek Vue 卸载 `#nsk-right-panel-container .user-card` 至 `#left-slide-panel` 时于 `#nsc-right-user` 渲染等结构合成用户卡（`.nsc-synth-user-card`）并异步水合真实资产/统计，搭配 `#nsc-right-user` 自愈监听与 `restoreNativeWidgets` 清理；修复 `body.nsc-app-active > header` 误伤管理记录弹窗 `<header>` 与移动端 `<header>` `backdrop-filter` 裁切原生抽屉、强化右侧抽屉窄屏与横屏滚动布局；
  3. **回复定位与尾页实时刷新增强**：`05.submitUnifiedComposerContent` 发评前补全 `ensureCurrentUserId()` 且容忍 `0 -> uid` 水合不中断回读；`07.preparePostedCommentRefresh` 放宽非严格空白/表情/60s 时钟偏差匹配、支持无引用新回复直跳高亮与双轮渐进重试及跨页父楼不丢失；`07.navigateToRoomPage` / `renderChatPagerInto` / `syncPageRailUi` / `syncActivePageFromScroll` 补齐单页刷新按钮、可点击底部 `#nsc-waterfall-status`、短尾页触底判当前、刷新同步已有楼层编辑/赞数与置顶、`:not([data-promoted])` 及 `document.title` 同步；
  4. **管理记录双源并行校准与全库审计 P0 修复**：`02.fetchUserRulingRecords` 升级为 `api.xxboxx.de` 与 `nodeseek-rulings.898252.xyz` 并行 `Promise.all` 去重融合校准（`mergeCalibratedRulingRows`）并在名片标注「双源校准」/「单源降级」（官方 `/ruling` 仍为只读外链，未猜测未核实接口）；顺手修复 `fetchFromRulingsWeb` 固定 `anonymous: true`、Hub/Space/NodeImage 关闭路径资源泄漏、悬停条点赞高亮（`.nsc-hb-btn[data-act]`）、StockPing 滚动容器与 `since=lastSeq` 增量拉取、频道瀑布流不回弹与 `fetchWithTimeout` 全覆盖。

- `v7.29.31` 落地 `06`/`07` 域目录瘦身拆分与超 500 条列表 / 超 300 楼高楼两级虚拟化渲染优化：
  1. **模块化瘦身拆分**：将 `src/06-channels-messages.js` 无损拆分为 `src/06-channels-messages/` 4 个域文件（`01-nav-shell-search.js`、`02-notifications-unread.js`、`03-pm-sysnotice.js`、`04-topic-feed-render.js`），将 `src/07-post-chat.js` 无损拆分为 `src/07-post-chat/` 4 个域文件（`01-parse-thread-model.js`、`02-room-render-bubbles.js`、`03-pagination-waterfall-nav.js`、`04-interactions-pin-edit.js`），由 `build.mjs` 自动按词法序拼接，核心子模块数增至 27 个且零 TDZ 依赖；
  2. **超 500 条频道与足迹列表虚拟化**：在 `02-utils-api/05-feed-search-rulings.js` 下沉共享原语 `createVirtualWindowModel`（$O(\log N)$ 前缀和窗口、按 `postId` 缓存实测行高与上滚锚点补偿）；全量 `.nsc-topic-item` / `.nsc-sn-card` 基线启用防裁切 `content-visibility: auto; contain-intrinsic-block-size: auto 66px/58px`；超过 `500` 条自动切换间隔虚拟窗口（仅挂载 ~30–45 个 DOM 节点，含瀑布流增量追加、`#nsc-topic-wf-footer` 原地刷新、`O(1)` 选中态更新及 `ResizeObserver` 生命周期清理）；
  3. **超 300 楼高楼帖两级分块去水合与算法加速**：常规楼层按页聚合为 `.nsc-page-chunk[data-page]`（保留主楼 `#0`、置顶与 Top-5 Hot 常驻顶部，并通过上下防溢出留白与 `overflow-clip-margin: 16px` 避免 `contain: paint` 裁切气泡阴影与高亮环）；超过 `120` 楼启用 `.is-tall-thread` 分块 `content-visibility: auto`，超过 `300` 楼经 `computePageChunkPlan` 启用迟滞去水合（当前页 `±4` 水合、`±7` 外卸载为实测等高占位）；`jumpToFloor` / `navigateToRoomPage` 优先同步水合目标分块（零额外网络请求、不清空 `flatComments`），`applyMessageFilters` 同步隐藏无匹配去水合分块；同步新增 `prependRoomCommentsIncrementally` 消除向上翻页全量重绘、`binarySearchVisiblePage` 实现 $O(\log P)$ 页码定位及 `collectFloorRefsFromHtml` 按 HTML 记忆化缓存（离线 197 项测试与 6 项 Lint 已覆盖，浏览器长会话真实滚动体感待覆盖更新后实机复核）。
- `v7.29.32` 修复移动端信息区图标与收藏数、空间主题自动刷新与全量/增量偏移漏帖、今日发帖四格进度及 StockPing 实时动态与全部商品卡顿：
  1. **移动端合成用户卡修复**：`01-config-icons.js` 补全 `ICONS.checkin` 日历签到线性图标，`08.renderFallbackRightUserCard` 改用 `ICONS.pm` 与 `ICONS.checkin` 消除未定义键在 `font-size: 0` 下的空白图标；优先采读移动端 `#left-slide-panel .user-card` 与本地 `state.collectedSet` 并在 `hydrateSyntheticRightUserCard` / `ensureCollectionsLoaded` / `togglePostCollection` 完成后即时回填 `收藏 N` 数量；
  2. **空间与个人中心主题自动刷新 + 全量/增量逻辑修复**：修正 `08.runControlledContentIndex` 在 `st.page >= 1 && !fullIndexed` 时 `mode === "full"` 清空已有第 1 页却从第 2 页起扫导致漏掉最新帖的缺陷（改为一律从第 1 页重扫并保留缓存时间戳）；`mode === "sync"` 与 `readContentPage(..., refresh=true)` 强制 `cache: "no-store"` 并采用页尾连续 3 条已知重叠判定避免跨页偏移/乱序早停；新增共享 `syncContentHeadSilent` 让打开空间或个人中心主题/评论/收藏时自动在后台静默同步最新第 1 页而不破坏既有全量索引；
  3. **今日发帖可得鸡腿四格对齐**：`08.buildOfficialProgressBars` 将发帖奖励 `displayCells` 调整为 `POST_REWARD_MAX_POSTS`（`4` 格，1 格 = 1 帖 = 5 鸡腿，2 帖 = 10 鸡腿恰好占满 2 格无半格偏移）；
  4. **监控（StockPing）实时动态尾跳与全部商品零卡顿**：新增 `LS.RESTOCK_LAST_SEQ` 持久化游标与 `seekRestockEventsTail`（指数倍增 + 二分轻量 `limit=1` 探针），彻底解决原先 `since=0` 硬限制 12 页导致动态停留在 15 天前的问题，并按 `seq`/时间严格倒序且在刷新或大跨度跳转后自动重连 SSE 至最新游标；「全部商品 / 订阅」改为每批 60 款增量渲染 + 滚底自动追加、180ms 搜索防抖、原地星标切换、300ms SSE 合并刷新与卡片 `content-visibility: auto`，消除全量商品加载卡死（离线 199 项测试与 6 项 Lint 全部通过，实机移动端与在线 StockPing 联调待更新后复核）。
- `v7.29.33` 修复阅读区 CodeMirror 编辑框刷新后行号右移遮挡文字与 Windows 输入法组字抖动问题：
  1. **消除 `prefers-reduced-motion: reduce` 下的 `0.01ms` 隐性过渡回归**：`03-styles/04-right-hub-mobile.js` 将降动效规则由 `animation-duration/transition-duration: 0.01ms` 改为 `animation: none !important; transition: none !important;`（`transition-property: none; transition-duration: 0s`），根治 `v7.29.30` 起在 Windows 降动效环境下默认 `transition-property: all` 触发 `.CodeMirror-sizer` / `.CodeMirror-gutters` / IME 定位容器 `0.01ms` 过渡导致的 `compensateForHScroll` 误算（`gutters.left: 30px` 遮挡前 2 个汉字）与每次击键候选框抖动；
  2. **编辑器渲染层与行高稳定性加固**：移除 `.nsc-pane-chat` 多余的 `backdrop-filter: blur(22px)`（分区背景模糊已由 `::before` 独立承载），将 `.CodeMirror` 与 `.CodeMirror-linenumber` 改为整数行高（阅读区 `20px`、发帖/编辑弹窗 `21px`），并对 `.CodeMirror textarea` 固定 `overflow: hidden !important` 避免 6px 全局滚动条样式压缩输入域宽度；
  3. **单一权威 CodeMirror 排版自愈与 IME 保护**：在 `05-shell-composer/01-chrome-nav.js` 收敛 `isNativeCodeMirrorComposing` / `hasNativeCodeMirrorGutterDrift` / `cancelNativeCodeMirrorLayoutTimers` / `refreshNativeCodeMirrorLayout`，统一接管 `02-shell-build.js` 与 `03-composer-unified.js` 的编辑器刷新、侧栏折叠延迟补刷、`#cm-editor-wrapper` / `#code-mirror-editor` 仅限 `childList` 观测与 `ResizeObserver` 销毁、IME 组字态延迟刷新至 `compositionend`，并优化打字热路径跳过隐藏预览 `rAF` 与展开态重复 `getValue()`（离线 201 项测试与 6 项 Lint 全部通过，浏览器 `F5` 冷刷新及真实输入法打字待覆盖安装后复验）。
- `v7.29.34` 修复阅读区点击 `@用户名` 仅加载「管理记录」、头像与主题/评论等名片数据缺失的问题：
  1. **打通本地同步反查**：扩展 `02.findCachedUidByName`（在 `_uidMemLru` 与 `userCache` 之外同步复用 `state.currentRoom.op` / `flatComments`、`followData` / `fansData` / `blockListState` / `friends`、`notifications` 与 `channelData` 已知作者 UID 映射），楼内或已知用户点击 `@用户名` 即可 0 延迟识别 UID 与头像；
  2. **修复 `fetchUserProfile` 与 `resolveUidByUsername` 降级断链**：`08.fetchUserProfile` 改为默认启用 `allowHtmlFallback: true`；`02.resolveUidByUsername` 按 `allowHtmlFallback` 隔离 `_uidFailCooldown`（防止轻量预检失败误锁 5 分钟完整识别），并在 `/api/account/getInfo/:name` 未返回 UID 时依次回退 `/member?t=`、`/space/:name` 及官方 Vue CSR 隐身采集（`/member?t=` 跳转/卡片匹配 → `/member?q=` 精确卡片解析，并同步补写 `parseUserCardsFromDoc` 主题/评论/粉丝/简介字段作为兜底），随后拉取 `/api/account/getInfo/:uid?readme=1` 水合头像、鸡腿、星辰、主题、评论、最近发言与签名；
  3. **细节对齐**：`02.parseNodeSeekUrl` 与 `07.linkifyFloorReferences` 兼容 `/member/?t=` 并优先采读查询参数 `t` 作为精确用户名，`08.openUserProfileModal` 在异步解析出 UID 后同步补显已缓存角色徽章（离线 202 项测试与 6 项 Lint 全部通过，真实站内跨帖 `@用户名` 待更新后实机复验）。
- `v7.29.35` 在表情栏「小黄鸡」右侧新增内置分组「大黄鸡」（99 枚表情）并打通双编辑器与气泡行内排版：
  1. **新增「大黄鸡」分组**：在 `01-config-icons.js` 的 `STICKER_GROUPS` 中紧跟 `xhj`（小黄鸡）新增 `dhj`（`大黄鸡`），收录 99 张 `https://img.170705.xyz/images/小黄鸡/*.png`；
  2. **双编辑器共享渲染与原生 `.expression` 注入**：`05.resolveStickerPickerItems` / `05.renderStickerGroupButtons` 下沉统一表情格渲染；统一编辑器直接经 `getEffectiveStickerGroups()` 在「小黄鸡」右侧渲染「大黄鸡」，原生 `.md-editor` 经 `05.syncNativeExpressionTabs` 在 `.sticker-group-xhj` 右侧幂等挂载 `.nsc-exp-item` 与独立互斥面板 `.nsc-custom-exp-container`（支持连续点选、失焦/点击原生页签关闭及 `cleanupNativeEditor` 销毁，并与 `refreshAllUnifiedComposerStickers` 联动）；
  3. **气泡与预览行内表情保护**：`03-styles/03-chat-editor.js` 与 `05.processBubbleImages` 自动将 `alt^="大黄鸡"` 及对应图床目录（含 UTF-8 与 `%E5%B0%8F%E9%BB%84%E9%B8%A1` 编码路径）按行内 `.sticker` 尺寸展示并跳过画廊灯箱与宫格合并（离线 203 项测试与 6 项 Lint 全部通过，浏览器实机选帖插入与发评展示待覆盖安装后复验）。
- `v7.29.36` 补齐「大黄鸡」分组剩余 73 枚表情（累计 172 枚去重表情完整收录，仍位于「小黄鸡」与「Fluent」之间）。
- `v7.29.37` 修复阅读区（含楼中楼）自动向上滚动回弹与 Callout 警示块语法直接暴露问题：
  1. **阅读区 / 楼中楼防滚动回弹收敛**：在 `07.02-room-render-bubbles.js` 新增单一权威 `captureChatScrollAnchor` / `restoreChatScrollAnchor`（优先锚定视口内非置顶/非 Hot 可见楼中楼 `.nsc-thread-item` 与常规楼层，跳过因 Hot 提升翻转分区的节点）并修复 `renderChatRoom(room, true)` 清空 `innerHTML` 后未保存/恢复视口锚点导致回弹至顶部的缺陷；新增 `appendThreadChildrenInPlace` 与 `createThreadItemNode` 让跨页楼中楼增量追加不再销毁替换已有父楼与子楼 DOM；修复 `measureChunkLayoutHeight` / `dehydratePageChunk` / `hydratePageChunk` 误计入 `.nsc-page-chunk` `-4px`/`-10px` 边距造成每次去水合 `+14px` 膨胀及跨越 120 楼阈值开启 `.is-tall-thread` 前未实测挂载分块高度的问题；修复 `prependRoomCommentsIncrementally` 移入楼中楼的重复节点清理与排除锚定，并在 `05.02-shell-build.js` 监听 `wheel`/`touchstart`/`pointerdown` 调用 `clearActiveJumpTarget()` 防止过期跳转目标拉回视口，同时为分页分隔线/占位块补充 `overflow-anchor: none`；
  2. **阅读区与预览区 Callout / 警示块统一渲染**：在 `02.02-security-sanitize.js` 下沉单一权威 DOM 转换器 `transformMarkdownAlertsInRoot` 与扩展正则 `_MARKDOWN_ALERT_RE`（完整覆盖 GitHub/Obsidian/Max-iSen 28 种类型如 `info`/`danger`/`tip`/`success`/`warning`/`note`/`bug`/`quote` 等、自定义行内标题、`[+-]` 可折叠 `<details>` 与未渲染任务清单），并在 `05.04-rich-content-enhancers.js` 注册优先级 `15` 的 `markdown-alerts` 增强器（`preview: true`）同时打通阅读区 SSR `<blockquote>` 与编辑器预览，补齐 Light/Dusk/Dark/己方气泡三主题语义色板与图标样式，并调整 `bindCollapsibleBlockquotes` 在 `runBubbleEnhancers` 之后执行避免警示块误绑引用折叠，同步升级 `07.htmlToMarkdown` 往返保留自定义标题与可折叠语法（离线单元测试与 Lint 全通过；因本机浏览器扩展桥未连接，真机滚动手感与阅读区视觉呈现待覆盖安装后实机复验）。
- `v7.29.38` 大黄鸡表情云端清单增量热同步（360 枚）与 `img.170705.xyz` 图床阅读区清晰放大：
  1. **GitHub 远端纯文本清单与永久缓存增量同步**：新增仓库根清单 `stickers/dhj.txt`（收录原有 172 枚 + 新一批 188 枚去重共 360 枚，支持每行完整 URL、`![名称](URL)` 或纯文件名，忽略 `#`/`//` 注释与自动去重）；在 `01-config-icons.js` 声明 `LS.REMOTE_DHJ_STICKERS`（保留内置 172 枚仅作首次离线兜底）并在 `02-utils-api/04-rules-updates-plugins.js` 新增单一权威 `parseRemoteStickerList`、`diffRemoteStickerItems`、`getRemoteDhjStickerSource` 与 `syncRemoteDhjStickers`：本地永久缓存无几小时过期清空、打开大黄鸡面板先秒开本地缓存并在超过 1 小时冷却后通过零限流 `github.com/.../info/refs` 做 40 字节级 Commit SHA 轻量比对（SHA 未变不下载清单，SHA 变化走精确 `raw@SHA` 绕开 5 分钟 CDN 缓存；异常或空文件绝不覆写现有缓存），尾部纯新增时经 `05.applyDhjSyncToOpenPanels` 原地向 `.nsc-dhj-grid` 增量追加节点而不闪屏或丢失滚动位置；
  2. **大黄鸡面板底部固定更新条**：在 `05-shell-composer/03-composer-unified.js` 与 `03-styles/03-chat-editor.js` 将 `.cur-sticker-group-dhj` 升级为上两行吸附网格 `.nsc-dhj-grid`（`126px`）+ 下固定状态栏 `.nsc-dhj-sync-bar`（`30px`，含当前枚数/同步状态与强制刷新「检查更新」按钮），原生 `.md-editor` 与统一编辑器完全一致；
  3. **仅针对 `img.170705.xyz` 图床的大黄鸡阅读区清晰放大**：在 `03-styles/03-chat-editor.js` 严格按 `img[src*="img.170705.xyz/images/小黄鸡/"]`（含 `%E5%B0%8F%E9%BB%84%E9%B8%A1` 大小写不敏感匹配）将主气泡放大至 `60px`（`max: 84×64px`）、楼中楼 `52px`（`max: 72×56px`）、预览区 `48px`（`max: 68×52px`），其他站内及第三方表情保持原 `34px`/`30px` 不受影响，同时放宽 `05.processBubbleImages` 对 `alt^="大黄鸡"` 自定义名称的行内防灯箱识别（离线 206 项测试与 6 项 Lint 全部通过；因本机浏览器扩展桥未连接，真机视觉尺寸与在线 GitHub 首次拉取待覆盖安装后复验）。
- `v7.29.39` 修复 PC 与移动端延迟挂载双编辑器重叠显示、以及移动端软键盘弹出多余留白问题：
  1. **根治 PC 与移动端双编辑器重叠显示**：修复 `03-styles/03-chat-editor.js` 默认尺寸规则中 `.nsc-composer-dock :is(.nsc-composer-box, .md-editor)... { display: block !important; }` 强行覆写 `unified.style.display = "none"` 导致 Vue 延迟挂载原生 `.md-editor` 后兜底统一编辑器与原生编辑器上下叠显的缺陷（排除 `:not([hidden]):not(.is-nsc-hidden):not([style*="display: none"])`，并将显式 `[hidden]` / `.is-nsc-hidden { display: none !important; }` 置于中/宽/全屏规则之后防止任意屏宽态残留）；在 `05-shell-composer/03-composer-unified.js` 下沉 `isComposerVisible` / `setComposerVisibility` 并在原生编辑器延迟接管时无缝迁移兜底编辑器中已输入的草稿，同时为 `.nsc-u-tab` 补齐 `white-space: nowrap; flex: 0 0 auto;` 消除窄屏页签竖排折行；
  2. **修复移动端软键盘弹出多余留白**：在 `05-shell-composer/01-chrome-nav.js` 的 `bindMobileShell` 接入 `window.visualViewport`（`resize` / `scroll`）实时同步 `--nsc-mobile-vh` 与 `body.nsc-mobile-kbd-open`（同时兼容 Android Edge/Chrome/iOS `resizes-visual` 与 `resizes-content` 模式），在可视视口收缩产生幽灵滚动偏移时即时 `window.scrollTo(0, 0)` 并在切回原版或宽屏时彻底清理；在 `03-styles/04-right-hub-mobile.js` 将移动端 `body.nsc-app-active` / `#nsc-app-shell` 绑定至 `var(--nsc-mobile-vh, 100dvh)`，默认输入区收敛至 `72px`、软键盘弹出态进一步收敛至 `64px` 并将工具栏转为单行横向滚动、隐藏浮动边缘抓手与压缩底栏高度，消除键盘上方与输入框内部的大片空白（离线 208 项测试与 6 项 Lint 全部通过；手机真机 Edge/Safari 软键盘实机体感待更新后复验）。
- `v7.29.40` 全仓安全审计加固、15 项废弃代码清理与 12 项核心体验升级：
  1. **全仓安全加固（1 P0 + 3 P1 + 3 组 P2）**：在 `02-utils-api/04-rules-updates-plugins.js` 新增 `isTrustedUpdateInstallUrl` 并将 `LS.UPDATE_CHECK` 迁移至 `GM_*` 隔离存储（同时清除站内可写 `localStorage` 残留），封堵 `GM_openInTab` 更新源投毒风险（P0-1）；新增 `normalizePostUrl` 强制收敛 `fetchPostPageDoc` / `openPostInChat` / `location.href` 同源帖子路径（P1-1）；`sanitizePluginCss` 拦截未闭合 EOF `url(` 与 `src(` 且 `syncRegisteredThemesCss` 仅对当前激活主题输出 `extraCss`（P1-2）；`LS.HOT_TAB` 白名单、`safeJsonParse` 键名 reviver、`registerHubSubView` `isSafeDictKey` 与 `hubSubViews = Object.create(null)`、`userCache`/`lastSpeakCache` `hasOwnProperty` 防护（P1-3）；补齐头像/悬浮球本地图 `safeUrl`/`isSafePaneSkinUrl`、`gmHttpRequest` 默认 fail-closed `anonymous: true`、NodeImage 无 Key 拒发 Cookie、`startNodeSeekCauthLogin` `postMessage` 精确来源 `"https://www.nodeseek.com"`、视频 iframe embed 路径前缀、`openPostInChat`/`openPmConversation` `AbortController` 及贴纸选择器 `CSS.escape`/路径段校验（P2-1~P2-3）；
  2. **废弃与冗余代码清理（15 项）**：移除只写键 `LS.ACTIVE_CHANNEL`、死常量 `_PREVIEW_ALERT` / `STARDUST_BATCH_CONCURRENCY`、5 个死 `.nsc-*` CSS 类、3 套主题共 18 行死 `--nsc-switch-*` 变量、2 组死 `[data-nsc-screen]` 选择器与已隐藏 `fsTopBtn` 重置、4 个死状态字段与 5 个过期 DOM 选择器回退；收敛 `getTotalUnreadCount()` 统一 4 处未读汇总，`ensureStardustUid` 复用 `ensureCurrentUserId`、`resolveCreditItemUid` 复用 `findCachedUidByName`；
  3. **移动端软键盘偏移与统一编辑器**：`05.bindMobileShell` 增加 `vv.scale <= 1.05` 缩放守卫、同步 `--nsc-mobile-vt` 与 `body.nsc-mobile-vv-locked` 补偿 `overflow: clip` 下的 `visualViewport.offsetTop` 上推，并在 `#nsc-composer-dock` `focusin` 补做 1 帧 `rAF` + 220ms 稳定同步；移动端输入字号提升至 `16px` 防 iOS 自动缩放，工具栏在 `<= 768px` 无条件单行横滑且键盘弹出时折叠置顶列表与压缩顶栏；`05.syncComposerMode` / `mountNpEditor` / `09-main.js` 在移动端（`<= 768px`）统一优先使用 SeekChat 统一编辑器（工具栏默认收起，跨断点切换自动迁移草稿），PC 端保留官方 `.md-editor` 兼容；
  4. **NodeImage 图床首屏 50 张与瀑布流修复**：`nodeImagePageSize` 新增 `50` 档并设为默认（保留 `6->7, 9->11, 12->17` 旧值迁移），修复 `.nsc-ni-modal` 弹性布局裁切底部哨兵、抽取统一 `armNiWaterfall()` 覆盖 `scroll`/`wheel`/`touchmove`/点击「加载更多」并重注册 `IntersectionObserver`、上传后标记列表过期重刷；
  5. **等级锁标纯净分享、极简私有/404 提示、精确未读角标与已读 `+N` 恢复**：下沉 `extractPostTitleAndRank` / `renderPostRankBadgeHtml` 在列表与阅读区展示 `🔒 Lv.N` / `🔒 私有` 徽章并保持分享 `[标题](链接)` 纯净；在 `07` 新增极简私有/404 友好提示卡（不做正文缓存）；取消 4 处未读角标 `99+` 上限并加固左栏窄宽防折行；修复 `parsePostListFromDoc` 评论数提取、用真实回复数替代含删楼的 `maxFloor` 并支持 `markPostOpenedAsRead(..., { exact: true })` 校准、为切版块与「已读足迹」增加 45 秒静默 SWR 刷新与 `buildLatestRepliesIndex()` 多源叠加 `+N` 增量；
  6. **右侧昵称 TG 隐私打码、星辰分析直达、鸡腿 100 页减负与超 6 级真实等级**：作用域 CSS 无损隐藏 SeekChat 中无作用的原站「临时显示 Block 内容」按钮，同槽位注入 `LS.NICK_PRIVACY` 隐私打码眼睛按钮（纯 CSS 磨砂微粒遮罩，不改 `.Username.textContent`，切回原版完整清理）；扩展 `registerHubSubView("stardust", { openForTarget, getNativeHref })` 与 `08.openStardustAnalyticsForUser` 打通名片与他人空间「星辰」一键直达；重构 `core-hub-analytics.js` 鸡腿 100 页统计（合并 5 处行解析、消除 100 次全量 DOM 重建与 `O(P^2)` 聚合及 `rAF` 回流、修复静默吞 429/500、净减代码 ~45%）；下沉 `resolveEffectiveLevel` 按 `(N×10)²` 在官方 Lv 6 以上展示真实等级 `Lv 7/8/...`（保留官方 `0..6` 发帖门槛不变量，覆及气泡/楼中楼/名片/空间/个人中心/进度条/右侧名片/用户搜索）；离线全量回归测试与 6 项 Lint 全部通过，因本机 `chrome-inspector`（18047）未连接，真机软键盘偏移、等级限制帖列表原站 DOM 与原站「临时显示 Block 内容」精确属性待用户覆盖更新后实机复验。
- `v7.29.41` 超 6 级真实等级字重还原与三阶配色升级：移除 `03-styles/03-chat-editor.js` 中 `.nsc-lv-pill[data-lv="7"|"8"]` 多余的 `font-weight: 700/800` 加粗声明，使 Lv 7+ 完全保持与 Lv 1~6 一致的原始字重（`600`）；将 `getLevelTierNumber` / `resolveEffectiveLevel().tier` 上限扩展至 9 阶，并将超 6 级配色更新为与 Lv 1~6 无冲突的高区分度宝石色（Lv 7 琉璃青 `#0e7490` / `#22d3ee`、Lv 8 兰紫品红 `#a21caf` / `#e879f9`、Lv 9+ 胭脂绯红 `#be185d` / `#f472b6`，兼顾亮色/暖纸 Dusk/深色主题可读性）；同步补齐个人中心「进度」KPI 卡片的 `resolveEffectiveLevel` 真实等级与 tooltip 透传（离线 210 项测试与 6 项 Lint 全部通过）。
- `v7.29.42` 精简私有/404 帖子不可访问提示卡片：移除 `07-post-chat/03-pagination-waterfall-nav.js` 中 `renderPostAccessNotice` 底部多余且易错位的「重新检测」与「去原帖确认」按钮及事件绑定，仅保留图标与清晰提示文案并同步清空 `#nsc-chat-actions` 残留控件，清理 `03-styles/03-chat-editor.js` 中无用的 `.nsc-post-notice-actions` 样式（离线 211 项测试与 6 项 Lint 全部通过）。
- `v7.29.43` 根治帖子列表阅读权限误判，以及阅读区/自己气泡/预览区 `# 标题` 绿色与绿色下划线超链接一致性修复：
  1. **修复无阅读权限帖子误显示 `🔒 Lv.N`**：经 `chrome-inspector` 实测原站 `/categories/trade` DOM，原 `extractPostTitleAndRank` 误扫描 `.post-info [title]` 将 1~6 条评论数/浏览量（`<span title="4 comments">3</span>`）当作阅读等级；现改为仅扫描 `.post-title` 内真实锁标节点（匹配原站官方 `<span><svg class="iconpark-icon"><use href="#lock"></use></svg>N</span>`、显式权限类与显式等级文案），并在 `extractAuthoritativePostRankFromDoc` 中以 `cfg.postData.rank`（含 `0`）为权威值；`markPostOpenedAsRead` 引入 `rankV: 2` 校验标记与 `reconcileReadMapRank` 自动清洗历史被误判污染的已读足迹记录；
  2. **修复阅读区 `# 文字` 绿色标题与绿色下划线超链接**：在 `03-styles/03-chat-editor.js` 提升 `body.nsc-app-active` 下 `.nsc-bubble` / `.nsc-thread-content` / `.nsc-u-preview` 的 `h1`–`h3` 绿色与正文 `a[href]` 绿色下划线优先级以抵御站点/用户自定义样式覆写，同时修复自己气泡（`.is-self` / `.is-self-thread`）及其内嵌卡片（`details`/`.markdown-alert`/`.nsk-magic-tabs`/表格）将 `# 标题` 和超链接强制洗白/洗黑/洗蓝的问题（新增 `--nsc-bubble-self-heading` / `--nsc-bubble-self-link*` 令牌并在 `04-rules-updates-plugins.js` 自定义主题中按亮度自适应）；同步增强 `02-security-sanitize.js` 兜底 Markdown 的裸 `https://` 自动链接与缩进 `#` 标题识别（离线 212 项测试与 6 项 Lint 全部通过）。
- `v7.29.44` 基于 `chrome-inspector`（18047）实时页面诊断与全链路冲突审计，集中修复 6 项高频体验与状态机缺陷：
  1. **左栏「通知」未读角标消失/闪烁与并发中止风暴收敛**：修复 `06-channels-messages/02-notifications-unread.js` 中 `fetchUnreadCounts` 在 `passiveUnchanged` 未更新双端 `countGeneration` 导致每次 15s 聚焦/45s 轮询或切入「回复我」后离开直接把 `sysNotice`/`message` 清零并归入未归属总角标的核心缺陷（改为同步递进 generation 且校验 `accountId` 与 generation 一致性）；修复 `msgAll.finally` 在前台 `fetchSysNotices` 尚未完成时提前清空 `_messageSettlingGeneration`、修复 `reconcileMessageTotalFromRead` 降数闪 0 与轮询间隙新消息抵达（`pm + sys > total`）双通道清零，改为总计范围内平滑夹紧；修复 `09-main.js` 冷启动 `_lastAuthUid` 未预热导致重复触发 `runAuthLoginHooks` 互相中止请求，`08.04` 个人中心打开通知与切子页合并为单次 `fetchUnreadCounts`（`fetchNotifications` 支持 `{ skipCounts }`），并避免 `runNotificationMark` 起手整表重绘及修正 `.nsc-synth-user-card .notify-count` `inline-flex` 样式；
  2. **PC 阅读区用户等级偶发不渲染（点名片才出）全链路修复**：在 `07-post-chat/02-room-render-bubbles.js` 将徽章异步队列解耦出易变的 `state.chatViewSeq` 改为独立房间会话 `_badgeSessionId`/`_badgeRoom`，修复切帖后过期 `onBadgeDone` 清空新帖 `_badgeQueue` 导致后续并发饿死、修复父楼 `.nsc-msg` 误命中子楼中楼 `.nsc-thread-item` 的 `.nsc-lv-pill` 而跳过自身等级拉取（新增 `getBadgeMetaEl` 仅校验本层 meta）、修复分块/增量追加传入单节点时漏观测 `scopeEl` 自身（`collectBadgeNodes`）、修复 `userCache` 残缺/v1 缓存（缺 `level`/`days`）压制 `fetchUserProfile`（`hasFreshBadgeCache`）、修复短暂请求失败后永久 `unobserve`（改为 20s 冷却与成功回写后才 `unobserve`）；同步在 `07.01` 为 `extractCommentObject` 增加 `/avatar/(\d+)\.(png|...)` UID 兜底并拦截残缺缓存，在 `06.01` 切回 SeekChat 时重激活 `enrichVisibleMemberBadges()`；
  3. **阅读区标题等级徽章行内紧贴标题**：在 `05-shell-composer/02-shell-build.js` 与 `03-styles/02-shell-list.js` 引入 `.nsc-chat-title-main` 将 `#nsc-chat-title`、`#nsc-chat-rank-badge` 与 `#nsc-chat-copy-tip` 改为行内流排布，不再被 `flex: 1` 推至最右侧，同时保留右侧收起/原版图标靠右及移动端软键盘态单行省略截断，并在切帖加载中同步清理过期 `#nsc-chat-rank-badge`；
  4. **移动端阅读区「分享 → 已复制」零跳动防拆行**：在 `07.02` 与 `03-styles/02-shell-list.js` 为 `#nsc-share-post-btn` 引入 `.nsc-share-lbl` 零高度 `::after { content: "已复制"; height: 0; }` 内禀占位（实测经 `chrome-inspector` 确认预留 `63.5px × 23px`、点击前后宽度变化 `0px`），并为 `.nsc-chat-link-group` 设置 `flex-wrap: nowrap` 与移动端 `.nsc-chat-actions { margin-left: 0; width: 100%; }`，杜绝「分享」和「原帖」拆行割裂；
  5. **移动端统一编辑器恢复缺失控制组、工具栏默认展开与五档高度/中宽屏适配**：在 `05-shell-composer/03-composer-unified.js` 恢复移动端默认展开工具栏（`tbHiddenByUser = false`）并修复 `applyComposerPrefsToDom` 仅更新首个 `.nsc-ch-dec/.nsc-ch-inc` 的问题；在 `03-styles/04-right-hub-mobile.js` 移除隐藏 `-`/`+`/`📌`/`默认|中屏|宽屏` 的规则，改为紧凑双行顶栏（第 1 行 `[内容 预览 对照]` + 全部控制组常驻不溢出，第 2 行表情页签横滑），紧凑态保留 `.nsc-mde-toolbar:not(.is-toolbar-hidden)` 可见，补齐移动端普通态与软键盘态五档高度（`xs`/`sm`/`md`/`lg`/`xl`，兼顾 `.nsc-u-preview:not(.nsc-native-preview)`）及中/宽屏基于 `--nsc-mobile-vt`/`--nsc-mobile-vh` 的可视视口锚定；
  6. **管理处罚记录单源降级根因排查与双源加固**：实测确认备用源 `nodeseek-rulings.898252.xyz` 当前上游故障（Cloudflare `HTTP 521 Web Server Is Down`），而主源 `api.xxboxx.de` 返回 `HTTP 200`，因此线上呈现 `单源·主源`；代码侧同步在 `02-utils-api/01-storage-net.js`、`05-feed-search-rulings.js` 与 `08-profile-right/02-space-index-modal.js` 补齐 6 项加固：支持 `gmHttpRequest` 透传 `cookie`、首探保持 `anonymous: true` 仅在管理器剥离 `Set-Cookie` 触发 401/403 时回退至 `898252.xyz` 独立 Cookie 罐、收紧备用源超时至 `6s` 与 90s 5xx/52x 断路冷却（手动刷新自动探活）、将单源降级缓存 TTL 从 60 分钟缩短至 3 分钟、修复 `mergeCalibratedRulingRows` 指纹索引 `byId.get(fpKey)` 漏查去重，并在名片提示中明确暴露降级原因（如 `备用源 nodeseek-rulings 暂不可用：HTTP 521`）。（离线 216 项测试与 6 项 Lint 全部通过；桌面端 DOM 与 CSS 占位已通过 `chrome-inspector` 18047 实测验证，真机移动端视觉交互及备用源恢复后的线上双源联调待覆盖更新后复核。）
- `v7.29.45` 彻底移除已宕机的管理记录备用源 `nodeseek-rulings.898252.xyz`，收敛为 `api.xxboxx.de` 纯单源查询：移除 `src/00-meta.js` 中 `@connect nodeseek-rulings.898252.xyz` 权限与 `02-utils-api/05-feed-search-rulings.js` 约 400 行备用源会话/双源归并死代码（`normalizeRulingsWebRecord`、`ensureRulingsWebSession`、`fetchFromRulingsWeb`、`mergeCalibratedRulingRows`、`extractCookiePairFromHeaders`、`RULING_CAT_MAP`）及 `01-storage-net.js` 中不再使用的 `opts.cookie` 透传，消除任何多余探活请求；同步精简 `08-profile-right/02-space-index-modal.js` 管理记录条，移除多余的「双源校准 / 单源·主源」状态标签并保持 60 分钟本地缓存与 429 冷却（离线 216 项测试与 6 项 Lint 全部通过）。
- `v7.29.46` 联动 `chrome-inspector`（18047）与四路并行专项审计，集中修复 6 项用户反馈问题并收敛全仓 16 项跨组件冲突/缺陷：
  1. **`@我` / 通知单击直达目标楼层全链路修复**：在 `06-channels-messages/04-topic-feed-render.js` 与 `08.04` 为通知列表引入 `rowKey` 同序原位更新（避免后台刷新/标读 `innerHTML = ""` 撕毁节点吞掉首击）并修复 `updateTopicListSelection` 误删通知行 `.is-selected` 与 `floorId === 0` 丢失（`resolveNotificationTargetFloor`）；在 `07-post-chat/03-pagination-waterfall-nav.js` 为 `openPostInChat` 增加同帖免拆房间直跳与带目标楼层的 `_postRoomCache` 复用、删楼导致 `Math.ceil(floorId/10)` 越界 404/空页自动回落第 1 页、`jumpToFloor` 改为区间收窄的非破坏性双向探测（不再在非匹配试探页清空 `room.flatComments` 或从第 1 页盲扫 15 页）、`ensureThreadParentLoadedForFloor` 仅提取非连续祖先楼并返回变更布尔值，同时在 `renderPostDocument` 晚到的 `ensureCurrentUserId` 重绘中保持活跃跳楼目标；
  2. **阅读区与私信引用块（`blockquote`）可展开/收起交互**：在 `07.02` 与 `03-styles/03-chat-editor.js` 升级 `bindCollapsibleBlockquotes`（并接入 `06.03` 私信气泡），按实际溢出检测（含图载完成后重测及楼中楼展开时 `refreshCollapsibleBlockquotes`）为超长引用叠加柔和底端渐隐与类似楼中楼风格的「展开完整引用 ▾ / 收起引用 ▴」药丸按钮，默认保持 76px 紧凑预览；豁免主楼 OP 卡、`.markdown-alert` 与引用内 `nsapp` 卡片，避免选字误折与嵌套双触发，展开/收起时同步 `syncChunkEstimatedHeight`；
  3. **右侧昵称隐私打码紧贴文字宽度与视觉重设计**：经 `chrome-inspector` 实测 `.menu` 纵向 Flex 默认 `stretch` 导致 `.Username` 被拉满 `210px`，在 `03-styles/04-right-hub-mobile.js` 改为 `align-self: flex-start !important; width: fit-content !important`（MCP 实测 `"80hou"` 从 `210px` 收缩至 `44.7px`），并重设计为三主题适配的 Telegram 风格磨砂微光胶囊（零布局跳动、不悬停泄密），同时分离 `.menu > div > button.is-active` 消除激活态上浮 1px；
  4. **等级进度（`data-nsc-kpi-style`）与鸡腿/星辰流水（`data-nsc-feed-style`）四套预设重构**：彻底隔离等级页与流水页选择器并移除 Dusk `[data-nsc-kpi-style="glass"]` 劫持流水行的冲突规则；修复极简+纯色抹灰全部进度格、玻璃覆写渐变、玻璃/霓虹抹除 `.is-partial`、覆写 `.is-tone-*` 左侧色条（改为 `--nsc-tone-color`）与悬停失效等 7 项 CSS 特异性缺陷；在 Light / Dusk / Dark 三主题下重塑「极简（无框细线台账）/ 卡片（立体阴影）/ 玻璃（环境渐变光晕画布 + 高光折射磨砂）/ 霓虹（主题协调流光边框与等离子格）」四套高辨识度预设；
  5. **星辰全量分析与简表复式记账方向/去重根治**：修复 `src/plugins/core-hub-analytics.js` 中 `normalizeStardustRecords` 将 `member_id=U` 转账支出（`diff < 0`）误判为 `transfer_in` 且未剔除 `peer_id=U` 不同 `id` 的复式镜像行导致「收到转账」与「送出转账」笔数/金额完全镜像翻倍、净额恒抵消为 0 的核心缺陷；修复系统记录（`peer_id=0`）误归因本人 UID、`extractAmount` 对 `diff=0` 越界扫描、增量同步 `cachedRecvKeys` 分组、抽屉 `upvote_out` 原版链接反置、LRU 驱逐遗漏 `_sdIdbChecked` 及 `schemaVersion: 2` 自动失效旧版受损 IDB 缓存；同步修复 `08.04` 个人中心星辰简表「我收到的 / 我送出的」`diff` 符号与送赞显示 `-1` 问题；
  6. **全仓跨组件冲突审计清理**：修复 `autoCheckinDate` 账号作用域键读写不一致、`#nsc-sd-drawer` 在关窗/切子视图后残留打开、SeekMail/中介弹窗 `Escape` 并入 `05.02` 单一权威栈防双关、Dusk/Dark 自己气泡 `h1–h3`/`pre` 与嵌套卡片 `blockquote` CSS 特异性冲突、Restock SSE 原版模式切标签重连与右栏折叠脱节、发帖弹窗漏出 `.nsc-composer-ctrl-wrap`、跨 768px 缩放宽屏内联变量与按钮态残留、统一编辑器 `toggle-tb` 自匹配、自定义主题覆盖点击切主题指示失步、Dark `.nsc-rs-buy-btn:hover` 绿底绿字、`#nsc-topic-scroll` 重复绑定 RAF 滚动监听、移动端死选择器 `.nsc-screen-seg-btn`、悬浮球多指监听泄漏与 `feature:hub-analytics` 过期开关。（离线 221 项测试与 6 项 Lint 全部通过；右侧昵称宽度收缩已通过 `chrome-inspector` 实测确认，Hub 样式观感、星辰全量重拉与通知真机交互待覆盖更新后实机复核。）
- `v7.29.47` 联动 `chrome-inspector`（18047）与三路并行专项审计，完成 `@我` 排序/聚焦高亮、官方 100 条窗口说明、多页预加载防卡顿与个人中心三套视觉风格全面重构：
  1. **`@我` / `回复我` 排序修复、Hub 竞态根治与 `with/5230` 100 条窗口透明提示**：在 `01-config-icons.js` 新增 `LS.NOTIF_SORT` 并在 `06.04` 列表工具栏与 `08.04` 个人中心子栏提供持久化「未读优先 / 按时间」切换按钮，消除仅支持未读置顶导致点击已读后行位移与看起来乱序的体感；在 `06.02` 修复 `fetchUnreadCounts(kind)` 覆盖正在进行的 Hub `skipCounts: true` 拉取 `store.countGeneration` 导致整批 `@我` 被静默丢弃的竞态，补充 `serverOrder` 同秒保序与 `02.01` `parseFlexibleDate` 小写 `z` UTC 兼容，并在 `06.04`/`08.04` 原位更新中同步刷新相对时间文案；在 `06.03` 检测 `with/5230` 第 2 页重复返回同批 100 条时标记 `cappedByServer = true`，于 `unassignedMessageNotice()` 与左栏悬停提示明确告知超出官方单次 100 条返回窗口（同时移除 Hub 系统通知硬截断 `.slice(0, 100)`）；
  2. **`@我` / 楼层跳转 1.65 秒聚焦高亮（`.nsc-flash`）**：在 `07.03` 新增受控计时器 `flashFloorElement()` 与 `cancelFloorFlashTimer()`（跳转前主动清除 `.is-switching` 防半透明遮挡、平滑滚动后 320ms 补发一次脉冲并在完成后自动清理 `.nsc-flash`）；在 `03-styles/04-right-hub-mobile.js` 重构 `@keyframes nscFlashBubble` / `nscFlashSelfBubble` / `nscFlashRowWash` / `nscFlashFloorBadge`，提供 `12%–58%` 稳定驻留、双层留白光环、楼中楼整行高亮与 `#floor` 实心脉冲，并补齐 `@media (prefers-reduced-motion: reduce)` 静态聚焦兜底（经 `chrome-inspector` 在 Dusk 实时页面验证 `color-mix` 计算色生效）；
  3. **多页相邻预加载与双向瀑布流去卡顿优化**：在 `07.03` 建立 6 页 LRU / 30 秒 TTL 的 `_postPageDocCache` 与可晋升在途共享 `_postPageInFlight`（`loadPostPageDoc` / `scheduleAdjacentPagePrefetch` / `hasPrefetchedPostPage`，支持 `saveData`/隐藏页签自动克制及评论发布/编辑/置顶与 `no-store` 自动失效），`05.02` 滚动 rAF 采用单次读几何 + 方向门控（杜绝向下滚误触发向上加载）与自适应提前量，在到达边缘前完成预取并 0 延迟衔接；在 `07.02`/`07.03` 引入分块二分作用域 `captureChatScrollAnchor`、批量两阶段 `batchSyncChunkEstimatedHeights` 与 `flushPendingBlockquoteMeasures`（在锚点恢复前统一读写分离）、`O(N)` `childToParentRoot` 索引、`movedFloorIds` 精准去重、`syncChatPagerUi` 签名记忆、`syncActivePageFromScroll` 顶部/底部免测 fast-path 与 `_lastReconcileKey` 守卫、`syncUserBadgeToChatDom` 容器域限定及 `05.04` 气泡图片默认 `decoding="async"` / 非首楼 `loading="lazy"`；
  4. **个人中心等级与鸡腿/星辰三套视觉预设美学重构**：在 `03-styles/04-right-hub-mobile.js` 全面重塑「极简（Kyoto/Swiss 建筑社论画布、发丝分割、18px 轻字重等宽数字与 3px 精密微格）」、「玻璃（VisionOS 液态水晶柔和光感画布、通透高光折射面板、胶囊背光进度格并修复 Dark+Glass 悬停白边）」与「霓虹（跨浅色/护眼/深色统一开启黑曜石午夜赛博舞台、局域重绑定 `--nsc-*` 令牌与 `color-scheme: dark`、青紫双光管外辉、炽烈 LED 等离子格、补全 `Lv 1–Lv 9` 与流水语义标签/正负金额荧光覆盖，且悬停提升 `z-index: 2` 避免裁切）」。离线 225 项测试与 6 项 Lint 全部通过；`.nsc-flash` `color-mix` 聚焦渲染已通过 `chrome-inspector` 在真实页面核验，Hub 三套新视觉观感与真机多页瀑布流顺滑度待覆盖更新后实机复核。
- `v7.29.48` 将信息区隐私打码升级为 **Telegram Spoiler（流动星光 / 流沙粒子剧透遮罩）** 并扩展覆盖用户名与全部账号统计数值：
  1. **全项精准数值遮罩与可逆 DOM 包装**：在 `06-channels-messages/01-nav-shell-search.js` 新增 `wrapUserCardStatValues` / `unwrapUserCardStatValues`，开启隐私模式后自动用语义标签 `<data class="nsc-spoiler-val">` 仅包裹 7 项统计行尾部数值（`Lv 8` / 鸡腿 / 星辰 / 主题帖 / 评论数 / 粉丝 / 收藏，不污染任何 `span` 选择器与 `.textContent` 读写），同时覆盖 `.Username` 与 `.notify-count` 通知计数红标，保留左侧图标与中文标签可读；并调整 `ensureUserCardMenuButtons` 先执行超 6 级扩展等级再同步遮罩，联动 `02.03` 收藏变更、`06.02` 未读红标增量更新、`08.03` 合成名片更新与 `08.04` 签到鸡腿刷新；
  2. **单循环高分 Canvas 流动星光粒子与点击消散交互**：在 `06.01` 与 `03-styles/04-right-hub-mobile.js` 实现共享 30fps 节流单 rAF 粒子引擎（浅色墨蓝星尘 / 护眼琥珀流沙 / 暗黑银青星光三主题动态色板，后台页签自动暂停、`prefers-reduced-motion` 降级为单帧静态星场零循环）；在 `#nsc-right-user` 捕获阶段拦截点击已遮罩粒子项（防止误跳转 Hub/空间），以点击坐标为圆心触发 440ms 粒子放射消散与文字去模糊显现，展开后再次点击恢复正常跳转，切换眼睛开关统一复位并在 `restoreNativeWidgets()` / 账号重置时完整清理 rAF、监听、画布与 `<data>` 节点实现零残留退场。（离线 227 项测试与 6 项 Lint 全部通过；因 `chrome-inspector` 扩展本次响应超时，真机视觉粒子动效与点击消散手感待覆盖更新后实机复核。）
- `v7.29.49` 重构信息区隐私涂层视觉与列宽对齐，全面贴合 SeekChat macOS 设计体系：
  1. **下方 8 项统计涂层严格等宽上下对齐**：在 `03-styles/04-right-hub-mobile.js` 为隐私态 `.stat-block a` 启用全宽 Flex 布局与 `justify-content: space-between`，统一 7 项 `<data class="nsc-spoiler-val">` 与 `.notify-count` 通知红标为等宽右对齐固定尺寸（`--nsc-spoiler-stat-w: 48px × 17px`，`<= 1120px` 窄栏自适应 `42px`），经 `chrome-inspector` 在护眼实机页面实测两列 8 行全部严格对齐（左列 `118px` / 右列 `118px`，零错位、零溢出）；用户名保持 `width: fit-content` + `min-width: 72px` 紧凑比例；
  2. **macOS 拉丝刮刮乐金属涂层 + 极简星芒 SVG + 柔和萤火虫微光**：替换原先噪点感过重的细碎点阵，在 `03-styles/04-right-hub-mobile.js` 采用浅色阳极氧化银 / 护眼香槟金丝缎 / 暗黑深空灰三套细腻斜纹拉丝刮刮乐质感（`repeating-linear-gradient(-45deg)` + 柔和扫光 `nscFoilSheen` + 纯 CSS 遮罩着色的极简三星芒 SVG 纹饰），并在 `06.01` 将 Canvas 粒子重构为每条 6–9 颗均匀分布的径向柔光萤火虫（`createRadialGradient` 亮核 + 扩散光晕），点击刮开时萤火虫轻盈四散升空并显现清晰数值。（离线 227 项测试与 6 项 Lint 全部通过；两列 8 行等宽对齐已通过 `chrome-inspector` 实测确认，刮刮乐涂层与萤火虫动效实机观感待覆盖更新后核验。）
- `v7.29.50` 重构信息区隐私模糊为原位无边框通透光学雾化，并统一浅色 / 黄昏 / 暗黑三套主题底图背景通透度：
  1. **原位无边框通透隐私模糊（零位移、零胶囊、零 Canvas/rAF）**：彻底移除 `v7.29.49` 强制改变 `.stat-block a` 排布的 `justify-content: space-between` / 固定宽胶囊边框以及在 `prefers-reduced-motion` 下跨主题冻结呈橙色斑点的 Canvas 萤火虫粒子（净删 `06.01` / `03.04` 冗余代码 400+ 行）；改为在原位对 `.Username`（`blur(5.5px)`）、7 项 `<data class="nsc-spoiler-val">`（`blur(4.6px)`）与 `.notify-count` 通知红标（`blur(4.4px) saturate(0.75)`）施加无边框自然羽化光学模糊（开启态 `.stat-block a` 置 `overflow: visible` 防硬边裁切），零像素位移、自然融于浅色/黄昏/暗黑及自定义主题，点击单条平滑清晰聚焦而不误触跳转，切回原版完整解包零残留；经 `chrome-inspector` 在实机页面验证全部 10 个目标节点坐标与宽高 `0px` 位移；
  2. **黄昏与暗黑三色主题底图通透度对齐**：校准 `03-styles/01-tokens-themes.js` 与 `themes/mac-default.js` 中黄昏（`0.92/0.96/0.96/0.96` → `0.78/0.84/0.82/0.84`、`--nsc-bg-card/--nsc-bubble-other` 调为 `0.92`、`--nsc-thread-bg` 调为 `0.80`、顶栏 `0.82`）与暗黑（`0.88/0.94/0.96/0.94` → `0.74/0.80/0.78/0.80`、`--nsc-bg-card/--nsc-bubble-other` 调为 `0.90`、`--nsc-thread-bg` 调为 `0.78`、顶栏 `0.78`）面板不透明度，并在 `03-styles/02-shell-list.js` / `04-right-hub-mobile.js` 为列表栏与右侧栏补齐 `backdrop-filter: blur(22px) saturate(150%)` 及四分区底图（`.has-pane-skin::before`）在黄昏（`×1.28`）与暗黑（`×1.55`）下的感知显影补偿。（离线全量测试与 6 项 Lint 全部通过；原位零位移与样式计算已通过 `chrome-inspector` 实机确认，黄昏/暗黑底图叠加观感与点击清晰聚焦动效待用户覆盖更新后实机核验。）
- `v7.29.51` 恢复三套主题原版底图通透度与原位 `v7.29.49` 刮刮乐隐私涂层，并基于 `/swarm` 多代理全仓安全与冲突审计完成系统性安全加固与并发/生命周期治理：
  1. **三色主题底图通透度回退与原位刮刮乐隐私涂层**：还原 `03-styles/01-tokens-themes.js`、`themes/mac-default.js`、`03-styles/02-shell-list.js`、`03-styles/04-right-hub-mobile.js` 至 `v7.29.49` 默认面板透明度（仅浅色保持高透显底，黄昏与暗黑保持原版护眼/深灰观感）；恢复 `v7.29.49` 拉丝刮刮乐 + 星芒 SVG + 萤火虫微光样式但**移除右移排布与固定宽约束**（直接在原位文字处覆层），同步修复 `applyThemeMode` 与原生主题按钮切态时 `prefers-reduced-motion: reduce` 静态帧停留在旧色板的 Bug，并补充右栏折叠/移动抽屉关闭暂停 rAF 与 500ms 尺寸测量节流；
  2. **P1/P2 安全加固（XSS、跨账号隔离、SDK 边界、`/jump`、DOM Clobbering 与最小权限）**：修复 `core-right-services.js` 外部 StockPing 接口 `m.poll_interval_s` 未转义拼入 `innerHTML` 的 P1 XSS；`09-main.js` `startApp()` 启动前比对 `seekViewerCache.uid` 补齐整页刷新登出/切号重置，新增 `secureGetScopedSecret/Set/Delete` 实现 NodeImage 与 Seek.li 密钥按登录 UID 隔离并补齐 `04-nodeimage.js` 认证重置钩子；收窄 `detectCurrentUser` / `checkAuthStateChange` 选择器仅限官方 chrome 容器并在 `_cleanSafeClassAttr` 禁用敏感原生类名防帖子 HTML DOM Clobbering；加固 `/jump` 白名单仅限 `https:`、递归解包嵌套 `/jump?to=`（上限 3 层）并拒绝 `/jump`、`/url`、`/redirect` 跳转器路径；`withHiddenIframe` 入口强校验同源、`fetchHotPosts` 强校验外部 `id`/`author_id` 合法性、`savePaneSkinLocalImage` 写入前校验光栅图片格式、4 处裸 `JSON.parse` 统一改走 `safeJsonParse`；`registerHubTab/SubView/NavItem/BubbleEnhancer/UserAction` 增加内置保留 ID 保护、`window.SeekChatSDK` 包装导出且 `activateUserPluginSpec` `new Function` 遮蔽 `GM_*`/`unsafeWindow`/`SeekChatSDK` 标识符；`build.mjs` `--core` 构建剥离 4 条未使用的第三方 `@connect` 权限；
  3. **P1/P2 并发、持久化完整性、退场收口与代码去重**：新增 `nscIdbGetResult` 区分 IDB 临时异常与空键，防止 `hydrateReadMapFromIdb` 误标水合导致 500 条 LS 镜像覆写万级 IDB；加固 `saveContentIndexToIdb` 禁止局部第 1 页快照覆盖已全量/更大索引并把已索引列表刷新改为增量 `"sync"`；完善 `restoreNativeWidgets()` 关闭全部弹窗并中止在途拉取/观测器/定时器；补齐 `profile-right`、`post-chat`、`channels-messages`、`core-right-services` 切号重置与 `triggerReplyOrVote` / `submitNewPost` 跨帖/切号竞态守卫；清理 3 处死代码（`syncUserCardNotifyBadge`、`syncBlockquoteOverflow`、`ICONS.fullscreen`）、合并重复 `mark.nsc-hl` 规则与色彩对比度/剪贴板单一权威实现、修复 `cleanupNativeEditor` 不再覆写原站 `.editor-top-button` `innerHTML` 并补齐 `L2 → L6/L7/L8` 晚绑定守卫。（离线全量 245 项单元测试与 6 项 Tampermonkey/架构 Lint 全部通过，实机覆盖更新后的视觉与切号交互待用户复核。）
- `v7.29.52` 根治 `@我` 幽灵未读 `1` 不可见/不可清与刷新后左侧「通知」角标消失的复合根因：
  1. **`@我` / `回复我` 不可见未读诊断、顶部一键清除横幅与防静默失败**：在 `06-channels-messages/02-notifications-unread.js` 的 `loadNotificationItems()` 为 `page > 1` 补齐容错保留首页并检测服务端窗口重复封顶（`cappedByServer` / `hitPageCap`），新增 `describeHiddenNotificationUnread()` 与顶部可交互横幅 `buildHiddenNotificationBanner()`（`.nsc-notif-hidden-banner`，同时接入中栏列表与个人中心通知页）直接定位原因（超出官方 50 条单次返回窗口 / 原帖已删 / 黑名单隐藏 / 仅看已读筛选 / 搜索词过滤）并提供「显示全部」「一键清除未读」与「官方通知 ↗」直达；`switchChannel` 与切号重置同步清空粘滞的 `state.notifFilterReadOnly`；`postNotificationViewed` 在空请求体 `?all=true` 时省略 `Content-Type`，回读若仍残留未读则显式提示 `store.markError` 而不是静默无反应，全清成功则清理过时 `readNotifs`。
  2. **刷新后左侧「通知」角标消失 6 项根因闭环修复**：`03-pm-sysnotice.js` 的 `fetchMessageList` 显式区分前台加载 `_foregroundLoading` 与 `fetchedAt`，消除 `02-notifications-unread.js` 中 `sysForegroundLoading` 误将后台 `silent=true` 请求当作前台而自废丢弃并将 `sysNotice` 归零的纯逻辑竞态，且前台刚刷新完成时直接复用快照避免二次重复请求；`loadMessageRows(5230)` 首页返回满 100 条即止（去掉无意义的 `?page=2`）；`projectMessageUnread()` 在刷新遇 429/网络失败时保留同账号已水合证据并修复 `settling` 阶段 `sys.size > total` 跳过不钳制导致冷刷新空白；`startUnreadPoller()` 新增 `needsMessageBadgeHydration()`，后台标签页刷新后切回前台立即绕过 15s 节流水合「通知」角标；`renderLeftNav()` 在前 100 条已全读但 `cappedByServer` 仍有较早未归属未读时回退展示未归属数量（`.is-unassigned`）；同步在 `01-config-icons.js` 初始化 `unreadMsgIds: []` 并在 `01-nav-shell-search.js` 避免冷启动 `ensureCurrentUserId` 与 `runAuthLoginHooks` 并发双拉。（离线全量 247 项单元测试与 6 项 Lint 全部通过；已通过 `chrome-inspector` 核实当前账号实时 DOM 状态与新增横幅/角标样式，实际覆盖安装后的页面刷新与 `?all=true` 写接口行为待用户复核。）
- `v7.29.53` 回溯 `v7.23.1`–`v7.29.11` 历史回归，从源头彻底根治 `@我`/`回复我` 残留幽灵未读与左侧「通知」角标截断/消失并移除多余横幅按钮：
  1. **移除冗余顶部横幅与「一键清除未读」按钮，恢复安全的静默较早未读清零**：撤销 `v7.29.52` 在列表与个人中心顶部新增的 `.nsc-notif-hidden-banner` 及重复清除按钮，还原简洁 macOS 列表与工具栏；针对 `v7.29.10`–`v7.29.14` 曾删除 `v7.23.1` 静默清零且一度仅写本地 `readNotifs` 造成旧消息滑出官方 50 条窗口后永久残留的问题，在 `02-notifications-unread.js` `fetchNotifications` 仅于主动前景打开（`!silent`）且服务端原始返回窗口全部确认 `serverViewed === true`（排除黑名单/搜索/已读筛选误清）时，按 `(uid, kind, count)` 单次静默调用 `markCategoryNotificationsRead(kind, "all", { silentError: true })` 从源头消弭不可达的较早未读（绝不自动重试、不在后台轮询触发、且保留手动点 `✓` 失败时的明确报错）；
  2. **从源头恢复左侧「通知」完整精确计数并消除 20 页私信刷新风暴**：在 `03-pm-sysnotice.js` `loadMessageRows` 统计全流未读并在 `5230` 已确认 100 条封顶且前 5 页私信零未读时止步第 5 页（消除此前刷新时盲扫 20 页历史私信引发 HTTP 429 与长时间空白的根因），同步在 `fetchMessageList` 与 `markMessageRowsRead` 持久化 `scanComplete` 与 `cappedByServer`；在 `02-notifications-unread.js` `fetchUnreadCounts` 中点击「通知」且总消息数未变、私信已同步时直接复用私信快照（反之亦然），同时优先启动单请求 `fetchSysNotices` 并为冷启动 `with/5230` 瞬时失败增加单次 2.5s 受控恢复重试（切号/新轮询自动清理）；在 `projectMessageUnread()` 中当 `5230` 触达 100 条窗口上限且私信扫描完整无错时直接将 `total - pm` 完整归属至 `sysNotice`（如实显示完整未读数 `823` 而非截断 `99`，不再丢失到未归属计数，且前 100 条全读也不变空白；`settling` 期间保持已归属数值防闪烁）。（离线全量 247 项单元测试与 6 项 Lint 全部通过；实机覆盖安装后的冷刷新、点击通知与 `?all=true` 实际静默清零待用户复核。）
- `v7.29.54` 基于 `/swarm` 多代理专项审计与 `chrome-inspector` 实时 DOM 联调，完成通知排序精简、macOS 高亮重设计、点击顿挫/吞击根治与未读残留全链路闭环：
  1. **移除多余「未读优先 / 按时间」切换按钮，永久默认未读优先**：清理 `01-config-icons.js` `LS.NOTIF_SORT` 与 `state.notifSortUnreadFirst`、中栏 `04-topic-feed-render.js` `sort-mode` 按钮及个人中心 `08-profile-right/04-hub-analytics-bridge.js` `notif-sort-*` 按钮；`sortNotificationRows` 永久保持未读优先（「已读」筛选视图严格按时间倒序）。
  2. **重设计列表选中态与楼层聚焦高亮（浅色 / 黄昏 / 暗黑全适配）**：在 `03-styles/01-tokens-themes.js` 新增 19 个壳层自适应令牌（继承全部内置及自定义主题 `--nsc-accent`）；在 `02-shell-list.js` / `03-chat-editor.js` / `04-right-hub-mobile.js` 重构 `.nsc-topic-item` / `.nsc-sn-card` / `.nsc-hot-row` 为 macOS 轻抬升表面 + 左侧 2.5px 胶囊指示条 + `user-select: none` + 已读选中保持 `font-weight: 600`；重构 `.nsc-flash` 为柔和单次聚焦微光（去除 4.5px 双层硬环、20px 霓虹晕、施工橙 `#f59e0b` 与 320ms 同步回流双重抽搐，补齐 `.is-self-thread` 与精准 `> .nsc-msg-meta > .nsc-floor-tag` 选择器，并同步减弱动效静态兜底、`:focus:not(:focus-visible)` 去鼠标焦点黑框与柔和 `.is-switching` 过渡）。
  3. **根治刷帖与点击 `@我`/`回复我` 顿挫及吞击（需多点两下）**：在 `04-topic-feed-render.js` 与 `08-profile-right/04-hub-analytics-bridge.js` 落地 `reconcileKeyedRows` 原位 DOM 节点复用、`#nsc-topic-scroll` / `#nsc-hub-body` 指针按下延迟重绘锁、`_sessionReadAnchorKeys` 会话原位锚定以及先 `openPostInChat` 后 `markNotificationViewed` 的零竞态点击顺序；在 `07-post-chat/03-pagination-waterfall-nav.js` 修复同帖跨页 `jumpToFloor` 中止穿透自毁（明确返回 `true / false / null` 并复用同 `(pid, floor)` 在途探测）、同帖无楼层快速滚顶、合并带目标楼层加载的双次 `renderChatRoom` 并即时回显桌面端标题与 `定位 #F 楼中...`；在 `07-post-chat/02-room-render-bubbles.js`、`05-shell-composer/03-composer-unified.js`、`05-shell-composer/02-shell-build.js` 与 `02-utils-api/03-user-social-readmap.js` 落实两阶段 `flushPendingBlockquoteMeasures`、延后 `enrichVisibleMemberBadges`、`syncComposerMode("post")` 幂等短路、轻量化外部 `pointerdown` 及 `requestIdleCallback` 异步落盘 `readMap` 镜像与按需 `renderLeftNav`。
  4. **根治近期版本未读消息数残留（不点 `✓` 消不掉）**：`02-notifications-unread.js` 将 `markCategoryNotificationsRead` 读回改为先 `loadNotificationItems` 后 `loadUnreadCounts` 并逐项核验 `serverViewed === true`（服务端滞后自动 350ms 可中止重读 1 次，持续未读或缺失 ID 明确写 `markError`），单条标读清完窗口末条未读后立刻触发共享 `maybeAutoClearOffWindowNotif`（覆盖空列表与 Hub 晚到计数，仅完成读回后落锁），补齐 `store.marking` 并发回写护栏与 `_pendingMarkQueue` 账号/去重保护；`03-pm-sysnotice.js` 让私信单会话标读直接核验 `/api/notification/message/with/:peerUid`，为 `sys-notice` 增加 350ms 滞后重试、100 条封顶挤出容错、连点批量合并与复用已同步 `pmList` 快照免翻页，并为 `message/markViewed?all=true` 增加非零 350ms 复核。（离线全量 251 项单元测试与 6 项 Lint 全部通过；已通过 `chrome-inspector` 实时预览校验黄昏主题新选中态计算样式并清理预览样式，实机覆盖安装后的高频点击手感与远端标读滞后场景待用户复核。）
- `v7.29.55` 修复发帖弹窗选过「大黄鸡」表情后点击编辑区不自动收缩的问题，并精简 NodeImage 图床视图切换栏移除冗余「50」按钮：
  1. **修复发帖弹窗点击编辑内容不自动收缩「大黄鸡」表情面板**：`05-shell-composer/03-composer-unified.js` 中 `enhanceNativeEditor` 的 `onDocPointerDown` 原先命中 `[role='dialog']` 时直接返回，误将发帖弹窗 `.nsc-newpost-modal[role="dialog"]` 自身当作外部弹窗而放行跳过；当用户点选过「大黄鸡」表情后，`insertSnippetIntoNativeCm` 会调用 `cm.focus()` 使 CodeMirror 保持聚焦，导致再次点击编辑区既不触发 `focusin` 也被 `onDocPointerDown` 跳过。现收窄弹窗豁免为仅忽略不包含当前 `editor` 的外部/子弹窗（`dlg && !(typeof dlg.contains === "function" && dlg.contains(editor))`），补齐 CodeMirror `mousedown` 与统一编辑器 `textarea` `mousedown` 兜底收起，并在 `setComposerVisibility(..., false)`、发帖弹窗 `closeNp` 与编辑弹窗 `closeEdit` 关闭/隐藏时主动收起已打开的表情面板。
  2. **移除 NodeImage 图床图库冗余「50」按钮并恢复 `7` 档默认三视图**：`04-nodeimage.js` 移除 `#nsc-ni-size-seg` 中与三档视图重复的「50」文本按钮（`7 / 11 / 17` 满行三档本身支持滚轮/触控/`IntersectionObserver`/「加载更多」瀑布流按批加载），将 `01-config-icons.js` 与 `04-nodeimage.js` 默认档位还原为 `7`（保留 `6->7`、`9->11`、`12->17` 并新增 `50->7` 旧缓存自动迁移），同步清理 `03-styles/03-chat-editor.js` 中无效的 `[data-ni-tier="50"]` 样式。（离线全量 252 项单元测试与 6 项 Lint 全部通过；浏览器覆盖安装后的发帖弹窗点选「大黄鸡」后回点编辑区收缩及图床 `7 / 11 / 17` 瀑布流实机观感待用户复核。）
- `v7.29.56` 接入 `ns-helper.z1rconium.com` 升级管理记录为增量双源并行校准，彻底清理已停更网页版查询残留并更新社区鸣谢：
  1. **实测联调并接入 `ns-helper.z1rconium.com` 增量双源查询**：实测验证 `ns-helper.z1rconium.com`（`/healthz`、`GET /api/search?username=&format=json`、404 空记录 JSON 及无 `Access-Control-Allow-Origin` CORS 响应头），在 `src/00-meta.js` 声明 `@connect ns-helper.z1rconium.com`（Full 与 Core 版均保留），在 `02-utils-api/05-feed-search-rulings.js` 新增单一权威 `normalizeNsHelperRecord`、`fetchFromNsHelper`（直接走 `gmHttpRequest` `anonymous: true` 零 CORS 报错，完整适配 `200`/`400`/`403`/`404`/`429`/`503` 与 `retry_after` 硬限流/熔断冷却）、`mergeCalibratedRulingRows`（按 `recordId` 去重优先采用 `ns-helper` 精确 UTC 时间、中文语义翻译与 `floor_index` 分页定位，并由 `api.xxboxx.de` 增量补齐 `readLevel` 及缺失记录，同帖同小时不同 `recordId` 严格不误并）；`fetchUserRulingRecords` 升级至缓存 `v: 2`（自动迁移旧版单源缓存、双源校准 60 分钟 TTL、单源降级 5 分钟 TTL 且非回退保留较新主源记录），并支持 `onPartial` 首源先显渐进校准；
  2. **名片管理记录条渐进校准与弹层防中断**：`08-profile-right/02-space-index-modal.js` 接入 `onPartial` 回调实现 CF CDN 主源秒开与后台双源校准，展示紧凑「双源 / 校准中 / 主源 / 备用源」状态及悬停降级原因，支持纯管理类操作（锁定/置顶等）筛选标签，且二次校准回写时不关闭用户已点开的 `#nsc-profile-ruling-dialog`；
  3. **移除已停更网页版查询鸣谢并新增 Kingrz 鸣谢**：在 `src/plugins/core-workbench-base.js` 与 `README.md` 移除去年已停更下线的 `nodeseek-rulings` 网页版查询参考项，修正 `slugger` 描述为 `api.xxboxx.de` 查询接口，并优雅新增 **Kingrz**（UID `26917`，直显真实头像、原帖 `post-1128386-1` 与作者空间直链）。（已对 `ns-helper.z1rconium.com` 与 `api.xxboxx.de` 实测接口响应，离线全量单元测试与 Lint 门禁全部通过；因本机 `chrome-inspector` 扩展桥本次响应超时，浏览器的名片与工作台鸣谢实机视觉待覆盖更新后复核。）
- `v7.29.57` 管理记录查询收敛为「`ns-helper.z1rconium.com` 主源单发 + `api.xxboxx.de` 故障兜底」，并确立社区鸣谢只增不删原则：
  1. **主源单发 + 故障兜底（零浪费备用源配额）**：核实 `api.xxboxx.de`（`/v1/user` `freshness`）数据停更于 `2026-12-21` 且存在每分钟 10 次 / 每日 200 次配额限制，将 `02-utils-api/05-feed-search-rulings.js` 的 `fetchUserRulingRecords` 从双源并发收敛为平时仅单发请求 `ns-helper.z1rconium.com`（60 分钟缓存 TTL，零消耗 `api.xxboxx.de` 配额）；仅当主源触发 `403`/`429`/`503` 冷却、超时或网络异常时自动故障回退至 `api.xxboxx.de`（5 分钟降级 TTL，并与既有本地缓存做非回退增量合并防止覆盖主源较新记录）；同步精简 `08-profile-right/02-space-index-modal.js` 移除不再需要的 `onPartial` / 双源竞态状态，正常主源态保持极简无多余角标，仅在触发故障兜底时展示「兜底源」及主源失败原因提示；
  2. **恢复完整社区鸣谢并固化只增不删护栏**：在 `src/plugins/core-workbench-base.js` 与 `README.md` 恢复 `昶-`（UID `24766`，`nodeseek-rulings` 网页查询思路与结构参考），保留 `slugger`（历史灵感与故障兜底源）与 `Kingrz`（UID `26917`，`ns-helper.z1rconium.com` 主源 API）三方贡献者鸣谢，并在 `AGENTS.md` §3 新增「社区鸣谢只增不删」永久约束。（离线全量单元测试与 Lint 门禁全部通过；浏览器覆盖安装后的实机界面待刷新复核。）
- `v7.29.58` 右侧信息区隐私打码升级为两档循环切换，并全面降低涂层饱和度为轻透磨砂玻璃质感：
  1. **小眼睛按钮两档隐私切换（`关闭 → 全量隐藏 → 仅隐藏用户名 → 关闭`）**：扩展 `01-config-icons.js` 与 `06-channels-messages/01-nav-shell-search.js` 中 `LS.NICK_PRIVACY` 持久化状态（兼容旧值 `"1"` 为第 1 档全量隐藏，新增 `"2"` 为第 2 档仅隐藏用户名，`"0"` 为关闭），新增 `getRightNickPrivacyMode()`；切至第 2 档（`name`）时通过 `unwrapUserCardStatValues(card, { keepUsername: true })` 即时解包下方 8 项账号数据并卸载对应 Canvas（仅在 `.Username` 保留 1 个遮罩画布，下方统计恢复明文直跳），并为按钮新增 `.is-active.is-name-only` 虚线边框与右上角主题色微点以区分两档，`restoreNativeWidgets()` 同步清理全部新增类与 `dataset.privacyMode`；
  2. **轻透磨砂玻璃视觉降重**：在 `03-styles/04-right-hub-mobile.js` 将浅色 / 黄昏 / 暗黑三套主题的 `.nsc-spoiler-target.is-spoiler-masked` 由不透明实色渐变重构为低饱和半透明 `rgba(...)` 磨砂玻璃（`backdrop-filter: blur(8px) saturate(112%)` + 细腻轻斜纹 + 低透明边框与投影），同步降低中心星芒 SVG、扫光反光与 `06.01` Canvas 萤火虫光晕不透明度（已通过 `chrome-inspector` 18047 临时预览验证计算样式生效并清理预览，离线全量单元测试与 Lint 门禁全部通过；两档实际点击手感待覆盖更新后实机复核）。
- `v7.29.59` 借鉴社区「NodeSeek 用户“画像”生成器 v3.0」并发查询架构，全面重构空间 / 右栏「粉丝 / 关注」最后发言查询引擎，并新增社区鸣谢：
  1. **两阶段并发最后发言查询引擎（告别逐个串行慢查）**：在 `02-utils-api/01-storage-net.js` 为 `fetchJsonWithTimeout` 错误对象补充解析 `Retry-After`（`err.retryAfterMs`）；在 `08-profile-right/01-profile-fans-spacetime.js` 为 `fetchUserLastSpeak` 扩展 `skipPageTime`、`throwOnRateLimit` 与 `signal` 选项并新增 `applySpaceTimeToLastSpeak` / `getSpaceTimeCooldownUntil`；在 `08-profile-right/03-right-panel-bookmarks.js` 将 `runBatchLastSpeakQuery` 重构为两阶段并发管线——第 1 阶段按速率档位启动最多 3 并发 API Worker 池（默认档升级为 `极速 3并发·100ms`，同时兼容并自动迁移旧版 `180/350/650` 本地设置至 `100/250/500`）高速并行拉取 `/api/content/list-comments?uid=&page=1`，触发 HTTP `429/403` 自动按 `max(5200ms, Retry-After)` 全局冷却并重入队列重试（最多 2 次），已含 `created_at`、已命中房间/页面缓存或「暂无发言」用户零额外页面请求直接落盘；第 2 阶段将缺失精确时间的用户按帖子页 URL 去重合并（多粉丝同帖同页仅抓取 1 次 HTML），2 并发补齐时间并支持 429 冷却单次重试；查询过程中通过 `[data-nsc-speak-uid]` 与 `[data-nsc-batch-btn]` 原位局部更新卡片与双阶段进度（`API x/y` → `时间 x/y` → `冷却 x/y`），消除每 4 条整屏销毁重绘闪烁；
  2. **打开个人空间「粉丝 / 关注」自动并发查询与生命周期收口**：在 `08-profile-right/04-hub-analytics-bridge.js` 新增 `maybeAutoQueryHubFans()`，打开个人中心「粉丝 / 关注」标签页、切换子页或刷新列表后自动对未缓存条目（自动上限 60 条，30 分钟本地缓存命中 0 请求，手动点击「查询」扫描全量）发起两阶段并发查询；点击进度按钮立即中止并在本次会话暂停自动续查，切换至其他 Hub 标签页、关闭个人中心、`restoreNativeWidgets()` 或账号切换均通过 `abortBatchLastSpeakQuery()` 立即释放 `AbortController` 与在途定时；
  3. **社区鸣谢新增 Tune（只增不删）**：在 `src/plugins/core-workbench-base.js` 与 `README.md` 新增 **Tune**（UID `16533`，原帖 `post-543992-1` 与作者空间直链），保留全部既有贡献者鸣谢。（离线全量单元测试与 6 项 Lint 门禁全部通过；浏览器覆盖安装后的真实并发速率、429 冷却提示与卡片流畅刷新手感待实机复核。）
- `v7.29.60` 收敛空间「粉丝 / 关注」最后发言查询为纯手动触发并将默认速率调整为「温和 2 并发」：
  1. **移除打开/切换标签自动查询**：移除 `08-profile-right/04-hub-analytics-bridge.js` 的 `maybeAutoQueryHubFans` / `isHubFansScopeActive` 与 `03-right-panel-bookmarks.js` 的 `auto` 模式逻辑，打开个人中心「粉丝 / 关注」、切换子标签或刷新列表不再自动触发任何 API 扫描请求，改为仅在用户手动点击「查询」时启动并可随时点击停止；
  2. **默认速率回调至「温和 2并发·250ms」**：将 `01-config-icons.js` 与 `03-right-panel-bookmarks.js` 默认档位设为 `250`（`温和 2并发·250ms`，排序置于首位，保留 `稳妥 1并发·500ms` 与 `极速 3并发·100ms` 可按需切换，旧缓存 `180/350/650` 自动映射至 `100/250/500`）。（离线全量单元测试与 6 项 Lint 门禁全部通过；实机覆盖更新后的手动并发查询体验待用户复核。）

- **编辑器与阅读区回归约定**：统一编辑器和原生编辑器的增强预览共用 `renderUnifiedPreview`（传入 `allowVideo: true` 经 `sanitizePostHtml` 净化、兼容 `getEffectiveStickerGroups()` 自定义分组，并运行除 `nsapp` 外已启用 `preview: true` 的 `cf-email`/`markdown-alerts`/`floor-ref`/`magic-tabs`/`ansi-blocks`/`tables`/`code-blocks`/`videos`/`images` 增强器），签名与私信仍默认走 `sanitizeSignatureHtml`；预览不加载可操作的投票或收款卡片。阅读区由 `enhanceNsApps` 处理普通锚点、纯文本和原生面板，白名单通过 `parseNsAppLink` 只保留有效协议目标作为 `data-href`，不作为浏览器导航地址。两个卡片共用 `loadNsAppData` 的限量缓存与在途合并，回归需覆盖实际数据读取，不能只断言卡片节点存在。
- **沉浸式操作适配器**：`02.runNativeToggle` 统一复用隐藏、不可交互的 `withHiddenIframe`，前台只保留 SeekChat 控件；按明确目标状态执行一次，实际状态匹配后才回写，超时/切换目标/账号变化释放资源，不自动重试写操作。`07.toggleCommentPin` 严格匹配原帖路径和楼层，以 `readNativePinState` 核对结果；置顶按钮明确标注消耗 5 鸡腿，用户点击即发起操作，仅处理已核实的唯一可见扣费确认（“是否置顶评论，这将消耗你5个鸡腿”），未知确认不提交。尚未验证直接写接口及取消置顶确认文案。
- **名片关注**：`08.toggleNativeFollow` 直接调用已登记的官方写接口 `POST /api/fans/add` / `POST /api/fans/del`（载荷 `{ followed_member_id: number }`，响应 `{ success: boolean }`），提交成功后经独立 `GET /api/fans/follow` 回读确认并同步 `state.followData`，不弹出原版界面、不混用本地好友写入；首屏读取未完成时单次点击直接串联等待后发起关注/取关，同步提示 `正在同步官方关注状态...` 仅走无障碍区与按钮 `title`/`aria-label`，关窗/切号干净中止且写前失败保留既有关注态。名片七项核心操作统一在用户名上方 `.nsc-profile-actions`，等宽 macOS 线性图标，悬停/无障碍标签、选中与忙碌状态完整；插件扩展仍使用 `.nsc-profile-btns`。`.nsc-role-pill` 仅从原生 `.nsk-badge` / `.role-tag` 提取并过滤第三方 `.nsx-*` 与等级/楼主标签。
- **公共工具栏样式**：紧凑操作组统一复用 `.nsc-mac-toolbar-group`，单独标题操作用 `.nsc-chrome-btn`；`--nsc-control-radius` 控制操作按钮圆角，禁止另建胶囊版操作按钮，保留头像、红绿灯、开关旋钮等圆形语义控件。
- **空间内容与额度**：自己及他人空间的主题、评论列表共用 `08.renderSpaceContentRow` / `getContentRowTime`；时间在右侧且兼容历史缓存，日期解析仍由 `02` 提供。登录态实测主题 API 仅返回 rank/title/post_id，无日期；缺失时间时按可见行从对应原帖页的主楼或目标楼层时间节点补全，优先复用已加载帖子及页面时间缓存，页面级共享在途及有界缓存，最多双并发且请求起始间隔 350ms，429 按冷却时间暂停调度，切页或关闭取消无消费者任务；右侧 ID 与时间固定独立列，未加载时显示占位符，禁止全量索引逐条访问原帖或猜测发布时间。发帖奖励每日 4 帖 × 5 鸡腿 = 20，视觉固定四格（每格代表 1 帖 / 5 鸡腿）。外链使用「在 NodeSeek 查看」与外链图标，不使用 ⌘ 作为装饰。
- **搜索交互**：搜索范围入口固定在输入区；输入筛本地，回车查官方。最近 8 条在单行浮层横向滚动，视觉仅显示关键词与单删按钮；空列表不占位，重搜沿用记录中的搜索类型和范围。账号切换时仍清理上一账号的搜索数据。

### 6.2 待开发路线图（Backlog）

- [ ] **卡网聚合 API 接入（`卡网` 标签页扩展）**
  - **现状与约束**：`v7.24.0` 已完成 `监控`、`邮箱`、`中介` 及全套 UI 预设体系；`卡网` 目前维持自定义书签面板，待确定稳定安全的聚合卡网 API 后进一步自动接入。

- [ ] **快捷关注/屏蔽按钮扩展（名片直接写接口已落地）**
  - **现状与约束**：名片端 Step B 直接写接口已于 `v7.29.21` 落地（`POST /api/fans/add` / `POST /api/fans/del`，经 `GET /api/fans/follow` 回读确认）；`toggleFriend` 仍为本地好友管理；名片、空间和右栏共用 `setOfficialBlock`。待将快捷「关注 / 屏蔽」入口扩展至楼层头部、私信头部或右栏列表行内。
  - **目标范围**：在楼层头部、私信头部或右栏行内补充防误触快捷「关注 / 屏蔽」按钮，并复用 `toggleNativeFollow` 与 `setOfficialBlock`。
  - **实现方式（待补充）**：
    - 服务端接口：已接入 `POST /api/fans/(add|del)` 与 `POST /api/block-list/(add|del)`
    - 挂载位置：`<待补充：气泡作者旁 / 悬停条 / 右栏列表行内>`

- [x] **名片赠送星辰**：在名片确认收款人、金额后调用官方赠送接口；不依赖官方弹窗，也不动收款码付款。用户样本提供准备与发送参数；脚本覆盖离线替身的确认、成功、拒绝、不明结果和切号，不代做登录态扣款。

- [x] **纯函数回归测试套件（`node:test`）基础落地（`tests/core.test.mjs`）**
  - **已实现**：通过 `node:test` + `node:vm` 沙箱直接对 `src/02-utils-api/`、`05-shell-composer/`、`06-channels-messages/`、`07-post-chat/`、`08-profile-right/` 等模块运行回归测试（`npm test`），已覆盖分页窗口、索引锚点、虚拟窗口与高楼去水合、名片赠礼与身份识别、安全净化等核心逻辑。

<!--
新增待办模板（复制后填入 6.2 节）：
- [ ] **功能标题**
  - **现状与约束**：<现有实现或边界限制>
  - **目标范围**：<预期交付效果>
  - **实现方式（待补充）**：
    - 接口/数据源：<待补充>
    - 挂载位置与交互：<待补充>
-->
