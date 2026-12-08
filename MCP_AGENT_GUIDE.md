# SeekChat 浏览器调试路引

**查已打开页面的 DOM / 样式 → 用现有 `chrome-inspector`（18047）；核实接口契约 → 走脱敏样本流转（`tools/seekchat-contracts`、已授权脱敏抓取或用户直接提供的脱敏结构）。** 严禁泄露 Cookie、令牌、密码、正文或真实用户 ID，也不得未经授权代用户重放扣费/写入请求。

## 1. DOM 与临时 CSS：已连接的 18047

工作区的 Browser Inspector Bridge / JeikCode Inspector MCP 已对接用户日常登录的 Chrome，工具前缀为 `mcp__chrome-inspector__*`。会话中以实际挂载的工具及参数 schema 为准。

| 工具 | 参数 | 用途与限制 |
| --- | --- | --- |
| `list_tabs` | `url_filter?`（如 `"nodeseek.com"`） | 从已打开标签页获取 `tab_id`；核对 URL、标题和目标页面，不猜 ID。 |
| `inspect_dom` | `tab_id`, `selector`, `styles?`（属性名数组）, `include_html?`, `max_elements?` | 只读检查指定 CSS 选择器，查看匹配、矩形和所需计算样式；匹配数量设小，仅在结构确有需要时请求截断 HTML。 |
| `preview_css` | `tab_id`, `css`, `style_id?` | 仅在目标页临时预览样式；指定本次唯一的 `style_id` 便于撤回。样式限相关容器，不引用外部资源，不作为实现或上线证据。 |
| `remove_preview` | `tab_id`, `style_id?` | 检查结束后，用同一 `tab_id` 和 `style_id` 清理本次预览，不碰其他预览。 |

先从源码或 [DEVELOPMENT §3.5](DEVELOPMENT.md#35-dom-挂载点骨架图与插槽位置) 确定挂载点，再用 `list_tabs` → `inspect_dom` 做定点检查。当前版本的 `chrome-inspector` 工具集本身仅提供只读 DOM 与临时 CSS 接口（无导航、点击、网络读取或 Console 求值）；若后续宿主为其或其它 MCP 挂载了只读网络观察能力，在**用户明确授权且结果仅保留脱敏形状（不含凭据与字段值）**时可直接使用，无需强行绕路。目标页未打开或视口不对时，请用户准备环境或标记未实测。

## 2. 网络契约与脱敏采样流转

为避免每次排查都卡在「缺少 stdio 样本文件」，允许以下三种方式任选其一获取接口契约（均必须满足**只落盘脱敏结构、不落盘凭据与实值**）：

1. **Chrome 面板被动采样（推荐批量沉淀）**：按 [`tools/seekchat-contracts/README.md`](tools/seekchat-contracts/README.md) 加载 `extension/`。用户在目标 NodeSeek 标签页打开 DevTools、选中「NodeSeek 接口样本」并手动操作要观察的功能。仅观察用户主动执行的操作；面板自动剥离原始 URL、Cookie、令牌、正文与字段值。
2. **可选本地 stdio MCP（免反复贴 JSON）**：在客户端配置 stdio 命令，将其指向固定本地脱敏导出文件（推荐 `tools/seekchat-contracts/sample.local.json`，已在 `.gitignore` 中忽略，不会推上 GitHub）：

   ```text
   node /absolute/repo/tools/seekchat-contracts/mcp.mjs --sample /absolute/repo/tools/seekchat-contracts/sample.local.json
   ```

   工具以只读模式读取并校验该文件（上限 128 KiB），调用 `read_contract_sample({})` 即可读取脱敏摘要。
3. **用户直接提供脱敏/原始抓包摘要（即时解除阻塞）**：若新接口尚未录入 `extension/policy.mjs`、或本地尚未挂载 `seekchat-contracts` stdio MCP，用户在会话中直接提供 DevTools Network 观察到的请求/响应结构时，Agent **应立即脱敏处理**（将载荷中的真实 UID、用户名、Token 等具体值替换为 `number` / `string` / `boolean` 等类型摘要，丢弃 Cookie/`csrf-token` 等请求头），并同步写入 `extension/policy.mjs`（含 `contracts.test.mjs` 单测）与 `DEVELOPMENT.md` §4，随后直接修复实现。

**脱敏与最小权限底线**：任何情况下不得将 Cookie、`csrf-token`、Authorization、API Key、真实 UID/用户名或私信/帖子正文写入 `policy.mjs`、文档、测试或 Git 提交；未知写接口在未获得上述任一途径的证据前不得猜测或盲测。写契约证据分级见 [DEVELOPMENT §4](DEVELOPMENT.md#4-nodeseek-接口契约与证据级别)。
