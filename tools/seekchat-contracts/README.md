# NodeSeek 接口样本

独立 Chrome MV3 DevTools 面板与 Node.js stdio MCP，零 npm 依赖。不接入 SeekChat 用户脚本或现有 inspector。

## 启用面板

1. 打开 `chrome://extensions`，开启开发者模式，加载已解压的扩展，选择本目录下的 `extension/`。
2. 在 `https://www.nodeseek.com` 或 `https://nodeseek.com` 标签页打开 DevTools，选中「NodeSeek 接口样本」，再手动使用要观察的站点功能。付款弹窗是单独的标签页目标；若要观察其后续请求，需要在该目标中单独打开面板。面板不补采启动前、隐藏期间或其他标签页的请求，也不会自动重载。
3. 通过「复制 JSON」或「导出 JSON」显式保存脱敏样本。「清空」同时重置样本和发现计数；关闭 DevTools 或切换受检源也会清除两者。

## 发现：只计数

面板显示在观察期间完成的、未匹配白名单方法和路径的同源 `/api` 或 `/api/…` 请求总数（不是不同路由数）。不读取未知请求的正文，不显示其方法、URL 或字段名，计数也不进入复制、导出或 MCP 样本。需要定位时，到同一标签页的 DevTools Network 本地查看；人工核实静态路由后，再将固定方法和规范路径加入 `extension/policy.mjs`。不要把实际 URL、动态段的值或未经核实的字段名复制进策略。不要为发现而重放请求。

## 验证：仅白名单形状

记录最近 64 次同源、已完成的白名单方法/路径匹配，保留状态、已知媒体类型（请求与响应分开，不含参数），以及白名单查询键（线上类型均为 `string`）和 JSON 字段路径与类型。`extension/policy.mjs` 列出基于仓库已知契约的范围；未知接口不进入样本，动态键及未知层级不会显示，账号和私信等无审核 schema 的方向只显示元数据。仅对符合 schema、明确为 JSON 且大小已知且不超过 16 KiB 的回包读取 Chrome 已缓存内容（最多 4 个在途；不发请求）；编码不支持、不可用、超限或非 JSON 时字段摘要为空。数组仅采样前 4 项。样本不含原始 URL、Cookie、令牌、正文、任意字段名或字段值，但仍反映你使用过哪些接口，请按需分享。

- `GET /api/fans/follow`：观察现有解析器支持的 `success`、`memberList`、`list`、`data` 和列表项的固定 ID/名称字段别名，仅输出路径与类型，不输出 ID 或名称值。空数组只显示数组类型，不会出现元素路径；没有字段摘要不代表关注列表为空。
- `POST /api/fans/add` / `POST /api/fans/del`：根据用户手动关注/取消关注观测登记。请求 JSON 仅汇总 `followed_member_id`（`number`）类型，响应 JSON 仅汇总 `success`（`boolean`）类型，不导出目标 UID 或任何凭据。
- `GET /stardust/payment`：打开官方付款页；`callback-origin`、`description` 仅报告允许的查询键是否出现（类型标记 `string`），不输出回调源或描述，也不读取付款页正文。
- `POST /api/stardust/payment-prepare`：根据用户手动观测登记的付款准备请求。请求 JSON 仅汇总 `receiver_id`、`origin` 的类型，响应 JSON 仅汇总 `success`、`allowedOrigin`、`receiver_name` 的类型；不导出字段值、凭据、未知字段或原始 URL。付款准备只用于校验收款人与来源，不等于扣款。
- `POST /api/stardust/send`：根据用户手动观测登记的扣款／转账请求。请求 JSON 仅汇总 `member_id`（样本为 `number`）、`diff`（`string`）、`ref_id`（`number`）的类型；响应 JSON 仅汇总 `success`、`message`、`stardust` 的类型，不导出消息内容或任何字段值。该手工样本只证明本次观察到的请求和响应形状，不证明扣款成功，也不是 SeekChat 脚本的真实验收；工具不会发起或重放此请求。

## MCP（可选）

在你选择的 MCP 客户端中手动配置 stdio 命令；启动参数中的绝对路径只指定一份导出的本地 `.json` 文件：

```text
node /absolute/repo/tools/seekchat-contracts/mcp.mjs --sample /absolute/path/nodeseek-contracts.json
```

Windows 可使用 `C:/...` 路径；含空格时用客户端的独立 `args` 项或 shell 引号。调用 `read_contract_sample`，参数为 `{}`。工具以只读模式读取该路径，严格校验同一份路径及字段策略，拒绝超 128 KiB 的文件和不合规样本，不接受工具参数指定路径、不扫描目录、不监听端口、不回放请求。仅在可信本地目录中使用样本。

## 离线验证

从仓库根目录执行 `node --test tools/seekchat-contracts/contracts.test.mjs`。测试使用模拟 HAR/DevTools 事件与临时本地文件，不启动 Chrome 或访问网络。
