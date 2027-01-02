# SeekChat Coding Agent Guidelines

> 本文件为所有接入 SeekChat 仓库的 Coding Agent 提供强制性架构护栏与 DDD（文档驱动开发）行为准则。任何改动必须遵守以下铁律，禁止“最小 diff 打补丁”或将同一功能散落到多个模块。

## 0. DDD 开发前置门禁（动手前必做）

1. **先查骨架，再写代码**：每次接受新需求或修 Bug 前，**必须**先查阅 `DEVELOPMENT.md` 第 3 节（分层边界、单一权威实现表、四栏通信契约、DOM 挂载点骨架图）与第 4 节（NodeSeek 接口契约与证据级别），禁止未核对骨架即盲目覆写核心逻辑。
2. **先核代码图谱**：涉及跨模块流转或异步状态时，先用 `code_explore` / `read` 确认现有原语，禁止另起炉灶。
3. **以根因和权威入口交付**：修改跨模块功能前列出状态所有者、现有入口、调用方和失效的旧实现；变更后收敛旧路径及无用样式，不得仅凭新节点存在或最小 diff 宣称修复。测试必须覆盖实际状态变化、失败及过期响应；未实测的接口与交互明确标注。

## 1. 核心架构红线

1. **零运行时外部依赖**：严禁引入 npm 运行时包、外部图标库或前端框架；构建仅用 `node build.mjs`。
2. **有序词法模块化**：源码按 `src/00-*.js` 至 `src/09-*.js` + `src/themes/*.js` + `src/plugins/*.js` 拼接。低编号模块不得强依赖高编号模块或插件，跨层调用必须使用注册表、生命周期钩子、`CustomEvent` 或 `typeof fn === "function"` 晚绑定。
3. **禁止“最小补丁”与重复造轮子**：
   - 发现 2 处及以上同类逻辑（请求封装、UID 解析、日期解析、URL/CSS/HTML 净化、分页/并发控制、搜索调度与多词高亮）必须下沉至 `src/02-utils-api.js`；
   - 禁止在 `04`–`09` 或 `plugins/` 中定义私有 `safeUrl`、`parseDate`、`resolveUid*`、`parseSearchTerms` 等重复工具函数；
   - 禁止在业务逻辑中裸写 `"nsc_v7_*"` 存储键字符串，所有键名必须先在 `src/01-config-icons.js` 的 `LS` 中声明。
4. **单一权威入口**：能力所有者与入口以 `DEVELOPMENT.md` §3.3 登记表为准，不在各模块重写。禁止用 `new Date()` 直接解析非标准站点时间（包括用 `/` 替换的变体），禁止从 `.user-card`、顶栏或右栏推断用户名对应的 UID；HTML 必须走所属渲染链的白名单。

## 2. 异步、并发与状态机规范

- **禁止静默吞请求**：切换频道、榜单、搜索词、目标用户时，禁止使用 `if (loading) return` 丢弃用户最新意图；必须使用 `createLatestGuard()`（序号校验 + `AbortController`）或 `createKeyedInFlight()`（同目标合并）。
- **防连点与真实状态闭环**：带副作用的写操作（投票、拉黑、发帖、私信、建群）必须加锁并在 `finally` 中恢复；重绘 DOM 时按钮禁用态不得与旧异步闭包脱节；远端失败绝不假装成功。
- **持久化完整性不变量**：禁止用不完整数据（前几页、中断拉取、LS 500 条镜像）覆盖已水合或全量的 IDB/本地权威缓存。
- **资源必释放**：所有 `setInterval`、定时器、`AbortController`、`MutationObserver`、`IntersectionObserver`、隐藏 `iframe`、全局事件监听必须在销毁/切页/关闭弹窗时清理。

## 3. 开发地雷区清单（Minefield Checklist）

- **顶栏 `#nsk-head` 易变与共存**：`<header>` 内含原站 Vue 事件与外部脚本按钮（`.search-box`、`.nav-menu`、`Max-iSen` 等）。向 `#nsk-head` 注入控件必须做 `id` / `dataset` 幂等检查，严禁破坏原有表单节点层级或误伤 `.search-hint` 外观。
- **顶部折叠防失联**：全局折叠 `<header>`（`body.nsc-head-collapsed`）后，恢复顶栏和切回原版的入口必须在工作台内可达，不能依赖已隐藏的顶栏或侧栏；窄屏与顶栏验收见 `DEVELOPMENT.md` §3.6。
- **沉浸式操作优先**：普通关注、置顶等操作优先复用已验证 API；未确认写接口时可使用 `02.runNativeToggle` 后台适配已验证官方控件，禁止猜接口或退化成原版页面弹窗。明确目标及成本，真实状态匹配才成功，不自动重试写请求，不确认未知弹窗。前台交互、后台适配与结果状态各有唯一责任方。
- **动态工具栏防重复绑定**：`#nsc-list-toolbar`、`#nsc-chat-actions`、`#nsc-right-scroll` 每次切频道/切态都会重绘；事件必须绑定在新建节点上或委托至持久父容器，严禁在每次渲染时向 `document` / `window` 重复挂匿名监听器。
- **编辑器观察器性能死循环**：原生 `.md-editor` 的 `MutationObserver` 只能监听 `.tab-select.window_header` / `.mde-toolbar` 等工具栏容器，严禁对 `.CodeMirror` 内部子树使用 `subtree: true` 观测。
- **搜索会话数据隔离**：官方搜索（`/search?q=...`、`/member?q=...`）结果必须写入独立的瞬态 `state.searchSession`，严禁混入 `state.channelData[chId].items` 或污染 `readMap`。
- **社区鸣谢只增不删**：工作台 `src/plugins/core-workbench-base.js` 的 `CREDITS_GROUPS` 与 `README.md` 社区鸣谢列表中的既有贡献者与历史灵感条目一律**只增不删**；即使后续对应接口或网页停更、下线或改为兜底方案，也必须保留原贡献者鸣谢（可更新说明文案，严禁移除条目）。

## 4. 浏览器调试、网络采样与脱敏红线

- **DOM 与样式检查**：走已连接的 `chrome-inspector`（18047）检查已打开的目标页。
- **网络契约采样与脱敏原则（不无故阻塞交付）**：
  1. **严禁猜接口或盲目探测**：未获得脱敏路由/字段证据前，不得靠猜测路由或无授权脚本批量探测写接口；也不得把真实 UID、Cookie、`csrf-token`、Authorization、私信/帖子正文或敏感字段值写入文档、`policy.mjs`、测试或提交记录。
  2. **三条合规采样路径（命中任一即可直接推进落地）**：
     - **本地面板 + MCP 只读采样**：通过 `tools/seekchat-contracts` 面板导出脱敏 JSON，或配合本机配置的 `seekchat-contracts` stdio MCP（绑定被 `.gitignore` 忽略的本地样本文件）直接读取；
     - **用户授权抓包 / 浏览器调试**：若宿主挂载了支持只读网络观察的浏览器工具，且**经用户明确授权操作范围**，可在仅提取「方法、规范路径、状态码、查询键名与 JSON 字段类型」（严格脱敏剥离 Cookie/Token/值）后直接采样并更新 `policy.mjs`；
     - **用户直接提供的脱敏结构**：当用户在对话中直接提供抓包得到的请求/响应结构时，Agent **应立即按脱敏格式**（仅保留字段名与类型，剥离具体 UID/正文等敏感值）登记至 `tools/seekchat-contracts/extension/policy.mjs` 与 `DEVELOPMENT.md` §4 并落地代码，不得因“未挂载 stdio 样本文件”而停滞。
  3. 详见 [MCP_AGENT_GUIDE.md](MCP_AGENT_GUIDE.md)。
- **本地会话文件不上库**：`HANDOFF.md`、`PLAN.md`、`*.local.md` 与 `tools/seekchat-contracts/*.local.json` 已加入 `.gitignore`，仅留存本地，严禁暂存或推送至 GitHub。

## 5. 验证门禁（不可跳过）

任何 `src/`、`tests/` 或 `build.mjs` 修改完成后，必须运行并通过：
```bash
node build.mjs && npm test && npm run lint
```
- 严禁手改 `dist/` 产物，所有发布产物必须由 `node build.mjs` 生成。`npm run lint` 先以内存重建校验正式产物和源码一致（不写文件），再执行用户脚本静态规则。
- 必须同时符合 Tampermonkey 静态规则（零 `no-useless-call`、`no-control-regex`、`no-loop-func`、`no-dupe-keys`）。纯文档改动不触发上述代码门禁。

## 6. `dev` 同批文档同步（强制）

`dev` 上每次拟提交的变更必须在同一提交批次核对相关 Markdown，有实质影响就同步更新，不得先提交实现、事后补文档。按影响选文件（并检查其他直接受影响的 MD）：

| 变更触发 | 应核对的文档与内容 |
| --- | --- |
| 用户可见功能、交互、入口、安装或使用方式 | `README.md` 使用说明；`DEVELOPMENT.md` 验收与回归约定；术语或动作语义变化时核对 `GLOSSARY.md` |
| 模块边界、状态所有者、共享入口、DOM 挂载或接口契约 | `DEVELOPMENT.md` §3/§4 与相关进度；护栏变化时核对 `AGENTS.md` |
| 浏览器调试、接口样本、工具参数或权限边界 | `MCP_AGENT_GUIDE.md`、`tools/seekchat-contracts/README.md`；证据级别变化时核对 `DEVELOPMENT.md` §4 |
| 构建、测试、发布或贡献流程 | `DEVELOPMENT.md`、`AGENTS.md`；安装/构建命令变化时核对 `README.md` |

- 提供给用户覆盖安装的 `dev` 构建必须递增补丁版本。同批同步 `package.json`、`src/00-meta.js`、`src/01-config-icons.js` 回退值、README 徽章及 `DEVELOPMENT.md` 基线，再由构建生成两个 `dist` 产物；重复构建不升版。
- 以实际可核对的实现、行为和证据同步内容，写清未验证项；如果核对后无文档影响，在交付说明或由用户提交时的说明中记下核对过的文档和无影响理由，不要求空改 Markdown。
- 提交前先 `git fetch origin` 同步远端最新提交（例如用户在线编辑的 `stickers/dhj.txt`），用 `git diff --cached --name-status` 和 `git diff --cached` 核对暂存中的实现与相关文档确属同批、内容一致，无遗漏或夹带本地未跟踪文件（严禁 `git add -A`）。除非用户明确要求暂不提交，**每次完成构建、测试与静态门禁校验后直接自动提交并推送至 GitHub 的 `dev` 与 `main` 分支**（供用户直接拉取覆盖测试，不再额外询问）。
