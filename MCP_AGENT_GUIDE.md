# SeekChat 浏览器调试路引

**查已打开页面的 DOM / 样式 → 用现有 `chrome-inspector`（18047）；查网络契约 → 用仓库的脱敏样本面板。** 两条路径互不替代，不需要另建桥接或开通用浏览器控制权限。

## 1. DOM 与临时 CSS：已连接的 18047

工作区的 Browser Inspector Bridge / JeikCode Inspector MCP 已对接用户日常登录的 Chrome，工具前缀为 `mcp__chrome-inspector__*`。会话中以实际挂载的工具及参数 schema 为准。

| 工具 | 参数 | 用途与限制 |
| --- | --- | --- |
| `list_tabs` | `url_filter?`（如 `"nodeseek.com"`） | 从已打开标签页获取 `tab_id`；核对 URL、标题和目标页面，不猜 ID。 |
| `inspect_dom` | `tab_id`, `selector`, `styles?`（属性名数组）, `include_html?`, `max_elements?` | 只读检查指定 CSS 选择器，查看匹配、矩形和所需计算样式；匹配数量设小，仅在结构确有需要时请求截断 HTML。 |
| `preview_css` | `tab_id`, `css`, `style_id?` | 仅在目标页临时预览样式；指定本次唯一的 `style_id` 便于撤回。样式限相关容器，不引用外部资源，不作为实现或上线证据。 |
| `remove_preview` | `tab_id`, `style_id?` | 检查结束后，用同一 `tab_id` 和 `style_id` 清理本次预览，不碰其他预览。 |

先从源码或 [DEVELOPMENT §3.5](DEVELOPMENT.md#35-dom-挂载点骨架图与插槽位置) 确定挂载点，再用 `list_tabs` → `inspect_dom` 做定点检查。这里**没有导航、点击、网络读取/发请求或任意 JS/Console 求值**。目标页未打开、视口不对或工具未挂载时，请用户手动准备环境，或标记未实测；不要盲扫标签、DOM、端口，不换用无登录态的 Puppeteer 或外部 `curl` / `web_fetch` 碰运气。最终核对要看用户加载的新实现，而非残留的临时预览。

## 2. 网络契约：脱敏面板 → 显式导出 → 指定文件 stdio

1. 按 [`tools/seekchat-contracts/README.md`](tools/seekchat-contracts/README.md) 加载已有扩展。用户在目标 NodeSeek 标签页打开 DevTools、选中「NodeSeek 接口样本」并手动操作要观察的功能。面板仅被动观察当时可见面板所在标签页已完成的同源请求，不补采历史或其他标签页；付款弹窗需在其自身页面观察。涉及提交、扣费等写入，仅观察用户明确选择执行的操作，不为采样代操作或重放。
2. 用户点「导出 JSON」显式保存一份脱敏文件（也可显式复制 JSON 后保存）。只分享必要样本；不提交原始 HAR、请求头、Cookie、令牌、签名、API Key 或正文。未知 `/api` 请求只计数，不记录方法、路由或字段，也不导出；如需扩展白名单，由用户在本地 Network 面板核实静态路由，按工具文档审查，禁止用 Console 随意试发 `fetch()`。
3. 在客户端手动注册可选的 stdio 工具，启动时只绑定这一份可信本地文件：

   ```text
   node /absolute/repo/tools/seekchat-contracts/mcp.mjs --sample /absolute/path/nodeseek-contracts.json
   ```

   工具实际挂载后调用 `read_contract_sample({})`。它只读并校验启动时指定的文件（上限 128 KiB），不接受调用时传路径，不扫目录、不监听端口、不连浏览器、不抓包或回放。未挂载或无用户提供的导出文件，不得假装调用或填造样本；如实报告证据缺口。

**最小权限**：面板的主机权限限 `https://www.nodeseek.com/*` 和 `https://nodeseek.com/*`，采集还要求与受检页面同源；仅保留白名单方法、规范路径、状态、已知媒体类型及允许的查询键/JSON 字段路径与类型，不输出原始 URL、凭据、正文或字段值。不扩大站点权限、不增设远程调试端口或通用 Console/Network 桥。样本证明的是观察到的形状，不是业务成功；写契约证据要求见 [DEVELOPMENT §4](DEVELOPMENT.md#4-nodeseek-接口契约与证据级别)。
