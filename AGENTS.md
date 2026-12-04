# SeekChat Coding Agent Guidelines

> 本文件为所有接入 SeekChat 仓库的 Coding Agent 提供强制性架构护栏与 DDD（文档驱动开发）行为准则。任何改动必须遵守以下铁律，禁止“最小 diff 打补丁”或将同一功能散落到多个模块。

## 0. DDD 开发前置门禁（动手前必做）

1. **先查骨架，再写代码**：每次接受新需求或修 Bug 前，**必须**先查阅 `DEVELOPMENT.md` 第 3 节（分层边界、单一权威实现表、四栏通信契约、DOM 挂载点骨架图）与第 4 节（已验证 NodeSeek 接口契约），禁止未核对骨架即盲目覆写核心逻辑。
2. **先核代码图谱**：涉及跨模块流转或异步状态时，先用 `code_explore` / `read` 确认现有原语，禁止另起炉灶。

## 1. 核心架构红线

1. **零运行时外部依赖**：严禁引入 npm 运行时包、外部图标库或前端框架；构建仅用 `node build.mjs`。
2. **有序词法模块化**：源码按 `src/00-*.js` 至 `src/09-*.js` + `src/themes/*.js` + `src/plugins/*.js` 拼接。低编号模块不得强依赖高编号模块或插件，跨层调用必须使用注册表、生命周期钩子、`CustomEvent` 或 `typeof fn === "function"` 晚绑定。
3. **禁止“最小补丁”与重复造轮子**：
   - 发现 2 处及以上同类逻辑（请求封装、UID 解析、日期解析、URL/CSS/HTML 净化、分页/并发控制、搜索调度与多词高亮）必须下沉至 `src/02-utils-api.js`；
   - 禁止在 `04`–`09` 或 `plugins/` 中定义私有 `safeUrl`、`parseDate`、`resolveUid*`、`parseSearchTerms` 等重复工具函数；
   - 禁止在业务逻辑中裸写 `"nsc_v7_*"` 存储键字符串，所有键名必须先在 `src/01-config-icons.js` 的 `LS` 中声明。
4. **单一职责与单一权威源（Single Source of Truth）**：
   - **存储键与全局状态**：`src/01-config-icons.js` (`LS`, `state`)
   - **网络/并发/超时/容错**：`src/02-utils-api.js` (`fetchJsonWithTimeout`, `apiGetJson`, `apiPostJson`, `gmHttpRequest`, `createKeyedInFlight`, `createLatestGuard`, `createActionLock`)
   - **全局搜索与多词匹配**：`src/02-utils-api.js` (`createSearchDispatcher`, `parseSearchTerms`, `matchSearchTarget`, `highlightSearchMatch`)
   - **日期解析**：`src/02-utils-api.js` (`parseFlexibleDate`, `formatChineseTime`) —— 禁止直接对 `"YYYY-MM-DD HH:mm:ss"` 或 `"/"` 替换调用 `new Date()`（Safari 兼容）
   - **用户名转 UID**：`src/02-utils-api.js` (`resolveUidByUsername`) —— 严禁从 `.user-card` / 顶栏 / 右侧栏抓取 UID
   - **安全净化**：`src/02-utils-api.js` (`escHtml`, `safeUrl`, `sanitizeExternalHttpUrl`, `sanitizePluginCss`, `scanMarkdownFences`) & `src/07-post-chat.js` (`_sanitizeHtmlWithWhitelist`)
   - **账号生命周期重置**：`src/02-utils-api.js` (`registerAuthResetHook` / `registerAuthLoginHook`)，由 `src/09-main.js` 统一调度

## 2. 异步、并发与状态机规范

- **禁止静默吞请求**：切换频道、榜单、搜索词、目标用户时，禁止使用 `if (loading) return` 丢弃用户最新意图；必须使用 `createLatestGuard()`（序号校验 + `AbortController`）或 `createKeyedInFlight()`（同目标合并）。
- **防连点与真实状态闭环**：带副作用的写操作（投票、拉黑、发帖、私信、建群）必须加锁并在 `finally` 中恢复；重绘 DOM 时按钮禁用态不得与旧异步闭包脱节；远端失败绝不假装成功。
- **持久化完整性不变量**：禁止用不完整数据（前几页、中断拉取、LS 500 条镜像）覆盖已水合或全量的 IDB/本地权威缓存。
- **资源必释放**：所有 `setInterval`、定时器、`AbortController`、`MutationObserver`、`IntersectionObserver`、隐藏 `iframe`、全局事件监听必须在销毁/切页/关闭弹窗时清理。

## 3. 开发地雷区清单（Minefield Checklist）

- **顶栏 `#nsk-head` 易变与共存**：`<header>` 内含原站 Vue 事件与外部脚本按钮（`.search-box`、`.nav-menu`、`Max-iSen` 等）。向 `#nsk-head` 注入控件必须做 `id` / `dataset` 幂等检查，严禁破坏原有表单节点层级或误伤 `.search-hint` 外观。
- **顶部折叠防失联**：全局折叠 `<header>`（`body.nsc-head-collapsed`）时，必须在 `#nsc-app-shell` 内（如 `.nsc-mac-traffic` 与阅读区工具栏兜底）提供可见的恢复展开按钮与原版切换入口，严禁“折叠顶栏后既展不开也切不回原版”。
- **动态工具栏防重复绑定**：`#nsc-list-toolbar`、`#nsc-chat-actions`、`#nsc-right-scroll` 每次切频道/切态都会重绘；事件必须绑定在新建节点上或委托至持久父容器，严禁在每次渲染时向 `document` / `window` 重复挂匿名监听器。
- **编辑器观察器性能死循环**：原生 `.md-editor` 的 `MutationObserver` 只能监听 `.tab-select.window_header` / `.mde-toolbar` 等工具栏容器，严禁对 `.CodeMirror` 内部子树使用 `subtree: true` 观测。
- **搜索会话数据隔离**：官方搜索（`/search?q=...`、`/member?q=...`）结果必须写入独立的瞬态 `state.searchSession`，严禁混入 `state.channelData[chId].items` 或污染 `readMap`。

## 4. 浏览器调试与 MCP 使用红线

- **唯一已登录浏览器 MCP**：本项目页面调试与实测 DOM 采集统一使用 **Browser Inspector Bridge / JeikCode Inspector MCP（18047，即 `chrome-inspector` 工具集：`list_tabs`、`inspect_dom`、`preview_css`、`remove_preview`）**，该通道直接连接用户日常已登录且带 Cloudflare 会话的 Chrome 标签页。
- **禁止无用功折腾无头浏览器**：`puppeteer` 既无本地持久化 Chrome 缓存，也不具备 NodeSeek 登录态与 CF 凭据，严禁在调试 NodeSeek 页面或接口时反复尝试启动 `puppeteer` 或外网直连 `curl`/`web_fetch`；需验证真实现场 DOM 或接口返回时，优先通过 `chrome-inspector` 检查已打开的 Chrome 标签页。

## 5. 验证门禁（不可跳过）

任何 `src/`、`tests/` 或 `build.mjs` 修改完成后，必须运行并通过：
```bash
node build.mjs && npm test && npm run lint
```
- 严禁手改 `dist/` 产物，所有发布产物必须由 `node build.mjs` 生成。
- 必须同时符合 Tampermonkey 静态规则（零 `no-useless-call`、`no-control-regex`、`no-loop-func`、`no-dupe-keys`）。
