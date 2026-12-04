# SeekChat Coding Agent Guidelines

> 本文件为所有接入 SeekChat 仓库的 Coding Agent 提供强制性架构护栏。任何改动必须遵守以下铁律，禁止“最小 diff 打补丁”或将同一功能散落到多个模块。

## 1. 核心架构红线

1. **零运行时外部依赖**：严禁引入 npm 运行时包、外部图标库或前端框架；构建仅用 `node build.mjs`。
2. **有序词法模块化**：源码按 `src/00-*.js` 至 `src/09-*.js` + `src/themes/*.js` + `src/plugins/*.js` 拼接。低编号模块不得强依赖高编号模块或插件，跨层调用必须使用注册表、生命周期钩子或 `typeof fn === "function"` 晚绑定。
3. **禁止“最小补丁”与重复造轮子**：
   - 发现 2 处及以上同类逻辑（请求封装、UID 解析、日期解析、URL/CSS/HTML 净化、分页/并发控制）必须下沉至 `src/02-utils-api.js`；
   - 禁止在 `04`–`09` 或 `plugins/` 中定义私有 `safeUrl`、`parseDate`、`resolveUid*` 等重复工具函数；
   - 禁止在业务逻辑中裸写 `"nsc_v7_*"` 存储键字符串，所有键名必须先在 `src/01-config-icons.js` 的 `LS` 中声明。
4. **单一职责与单一权威源（Single Source of Truth）**：
   - **存储键**：`src/01-config-icons.js` (`LS`, `state`)
   - **网络/并发/超时/容错**：`src/02-utils-api.js` (`fetchJsonWithTimeout`, `apiGetJson`, `apiPostJson`, `gmHttpRequest`, `createKeyedInFlight`, `createLatestGuard`, `createActionLock`)
   - **日期解析**：`src/02-utils-api.js` (`parseFlexibleDate`, `formatChineseTime`) —— 禁止直接对 `"YYYY-MM-DD HH:mm:ss"` 或 `"/"` 替换调用 `new Date()`（Safari 兼容）
   - **用户名转 UID**：`src/02-utils-api.js` (`resolveUidByUsername`) —— 严禁从 `.user-card` / 顶栏 / 右侧栏抓取 UID
   - **安全净化**：`src/02-utils-api.js` (`escHtml`, `safeUrl`, `sanitizeExternalHttpUrl`, `sanitizePluginCss`, `scanMarkdownFences`) & `src/07-post-chat.js` (`_sanitizeHtmlWithWhitelist`)
   - **账号生命周期重置**：`src/02-utils-api.js` (`registerAuthResetHook` / `registerAuthLoginHook`)，由 `src/09-main.js` 统一调度

## 2. 异步、并发与状态机规范

- **禁止静默吞请求**：切换频道、榜单、搜索词、目标用户时，禁止使用 `if (loading) return` 丢弃用户最新意图；必须使用 `createLatestGuard()`（序号校验 + `AbortController`）或 `createKeyedInFlight()`（同目标合并）。
- **防连点与真实状态闭环**：带副作用的写操作（投票、拉黑、发帖、私信、建群）必须加锁并在 `finally` 中恢复；重绘 DOM 时按钮禁用态不得与旧异步闭包脱节；远端失败绝不假装成功。
- **持久化完整性不变量**：禁止用不完整数据（前几页、中断拉取、LS 500 条镜像）覆盖已水合或全量的 IDB/本地权威缓存。
- **资源必释放**：所有 `setInterval`、定时器、`AbortController`、`MutationObserver`、`IntersectionObserver`、隐藏 `iframe`、全局事件监听必须在销毁/切页/关闭弹窗时清理。

## 3. 验证门禁（不可跳过）

任何 `src/`、`tests/` 或 `build.mjs` 修改完成后，必须运行并通过：
```bash
node build.mjs && npm test && npm run lint
```
- 严禁手改 `dist/` 产物，所有发布产物必须由 `node build.mjs` 生成。
- 必须同时符合 Tampermonkey 静态规则（零 `no-useless-call`、`no-control-regex`、`no-loop-func`、`no-dupe-keys`）。
