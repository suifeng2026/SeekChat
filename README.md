<div align="center">

# 💬 SeekChat

**面向 NodeSeek 的零依赖、插槽化、macOS 原生桌面级四栏群聊工作台。**

[![Version](https://img.shields.io/badge/Version-v7.29.46-007aff.svg)](https://github.com/suifeng2026/SeekChat/releases)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-34c759.svg)](https://github.com/suifeng2026/SeekChat)
[![Platform](https://img.shields.io/badge/Platform-NodeSeek-ff6b4a.svg)](https://www.nodeseek.com/)
[![Themes](https://img.shields.io/badge/Appearance-Light%20%7C%20Dusk%20%7C%20Dark%20%7C%20Custom-5856d6.svg)](https://github.com/suifeng2026/SeekChat)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/suifeng2026/SeekChat/blob/main/LICENSE)

[一键安装脚本](https://raw.githubusercontent.com/suifeng2026/SeekChat/main/dist/nodeseek-chat-ui.user.js) · [设计初衷与架构概览](#设计初衷与核心哲学) · [二次开发规范 (DEVELOPMENT.md)](https://github.com/suifeng2026/SeekChat/blob/main/DEVELOPMENT.md) · [MCP 联调指南 (MCP_AGENT_GUIDE.md)](https://github.com/suifeng2026/SeekChat/blob/main/MCP_AGENT_GUIDE.md)

</div>

---

## 设计初衷与核心哲学

传统的论坛信息流在高频交流与多任务并行时存在天然的视觉割裂：**看帖必须频繁跳转刷新、回复树状关系难以直观追踪、消息提醒与个人资产分散在不同路由、工具栏与第三方扩展彼此抢占样式**。

**SeekChat** 并非简单的样式表覆盖，而是以 **桌面即时通讯客户端（IM Workbench）** 的信息密度与交互直觉，对 NodeSeek 浏览体验进行的非破坏性重构：

- **即开即用，零残留退场**：全量脚本严格隔离于独立工作台容器与 `nsc-` 命名空间，点击顶栏即可在「群聊工作台」与「原版论坛」之间秒级切换，原生部件无损归位。
- **零运行时依赖，纯粹原生工程**：不引入 React/Vue 或任何外部 CDN 图标库，完全依托原生 DOM、WebCrypto、IndexedDB 与线性 SVG 驱动，确保冷启动迅捷与长期稳定。
- **高并发安全与流畅视窗**：内置 `document-start` 防闪屏守卫、SWR 首屏快照、10 篇帖子 LRU 缓存、IndexedDB 万级已读足迹存储，以及基于递增序列号的异步防串台机制。
- **可插拔开放底座**：内置工作台设置中心、主题注册表、五大标准扩展插槽以及 **`window.SeekChatSDK` 免源码运行时插件系统**，支持功能模块独立开关与即贴即用的动态扩展。

---

## 核心能力矩阵

### 1. 四栏可收缩桌面与外观体系
- **macOS 四栏协同**：左侧版块与消息导航、中间双序列表瀑布流、主阅读区与编辑器、右侧生态面板自由伸缩，支持顶部主导航栏全局收起/展开以获得更大沉浸式阅读空间，双收缩左侧栏支持联动原版视图。
- **混合全局搜索与 `[搜索 | 用户]` 内嵌切换**：中栏搜索框右侧内嵌 `[搜索 | 用户]` 模式胶囊，输入即时筛选本地缓存与已读足迹，回车直出结果并自动收起历史弹层；支持最多 8 条可换行胶囊与「清空」按钮，支持 `Escape` 退出与 `[当前分区 | 全站]` 切换。
- **三态外观与自由定制**：内置浅色（Light）、黄昏护眼（Dusk）与分层暗黑（Dark），支持四分区独立背景图/透明度/模糊度调节、左侧导航四分区配色预设与微调，以及带 6 维 WCAG 对比度安全保护与实时预览的自定义配色编辑器。
- **桌面个性化悬浮球**：支持按住拖拽记忆位置，并可切换默认图标、任意 UID 头像或自定义图片。
- **独立十二栏工作台**：采用统一四字类目导航——`外观主题` / `分区皮肤` / `分区微调` / `栏位布局` / `精选版规` / `排版交互` / `原版样式` / `插件开关` / `动态插槽` / `流水管线` / `环境兼容` / `社区鸣谢`，全面收口高级配置与扩展开关，并支持帖子区右上角「版规 / 隐藏」快速切换阅读。

- **手机阅读**：`<= 768px` 时默认 100% 全屏展示阅读区，支持顶部抽屉按钮与左/右侧中部浮动拇指抓手切换导航、列表、右信息抽屉（`769–860px` 窄平板同步支持右栏抽屉），列表支持顶部分栏「固定」模式边看列表边切帖。
- **顶栏与模式**：用尖括号收起或展开顶栏，不额外占桌面一行；门图标在 SeekChat 中是「切回原版」，在原版中是「回到 SeekChat」。阅读区「分享」右侧的「↗ 原帖」打开当前帖子，不是全局模式开关；切帖与翻页同步更新浏览器地址，刷新保留当前帖子。私信工具栏门图标直接在当前页返回 `https://www.nodeseek.com/notification#/message?mode=list`。原站顶栏搜索只在原版显示；SeekChat 用帖子列表上方的搜索。详见 [DEVELOPMENT §3.6](DEVELOPMENT.md#36-窄屏顶栏与回复定位契约)。

### 2. 群聊级沉浸阅读与智能编辑器
- **智能楼中楼、楼层追踪与站内直跳**：双向瀑布流无反弹加载，并在气泡时间旁同步显示修改时间（`编辑于 ...`）；置顶回复优先展示在主楼下方第 1 条，获赞/鸡腿最多的活跃回复（最多 5 条、带 `Hot` 火焰标记）优先排在 `1#` 之前（无点赞/鸡腿不展示）；发帖人打开自己帖子无需刷新即可直接对回复操作「置顶」并即时重排；点击当前页码或尾页按钮即可绕过缓存实时刷新最新楼层（若新增回复溢出至下一页会自动跳转至新尾页）；同主题楼层引用（`#N` / `N#`）与所在楼层标签自动分配 8 色语义色板，悬停即联动高亮上下文对话链；引用回复完整保留图片、贴纸、超链接、加粗、代码块与表格 Markdown 语法，超长引用默认展示紧凑预览并带渐隐与「展开完整引用 ▾ / 收起引用 ▴」按钮一键切换（私信同享）；阅读区内帖子、分区与用户空间同站链接左键直接在工作台内切换阅读或打开名片（中键/快捷键或 `/jump` 外链保持新标签页打开）；阅读区配备 macOS 首页/纯数字/尾页分页栏与超过 5 页自适应右侧磨砂页码快速索引条。
- **全语法与富媒体增强流水线**：完整兼容有序/无序列表、任务清单、折叠详情、警示块（Callout，含自定义标题、`info`/`danger`/`tip`/`success` 等多语义类型及 `+/-` 折叠形态）、ANSI 终端彩色块、魔术标签页（`.nsk-magic-tabs`）、16:9 自适应视频（白名单与沙箱内置净化）、圆角铺满宫格画廊与像素级灯箱缩放，并原生渲染 `nsapp://` 星辰打赏与实时投票卡片。
- **双路由统一编辑器**：PC 端智能复接官方编辑器与统一编辑器（深度兼容 `Nodeseek Max-iSen` 等扩展），移动端（`<= 768px`）默认优先使用 SeekChat 统一编辑器，保持工具栏默认展开与完整控制组（`-`/`+` 五档高度步进、`📌` 固定、默认/中屏/宽屏三态切换，双行折行顶栏不挤出屏幕），并锁定软键盘可视视口（`visualViewport.offsetTop`）与单行横向滚动工具栏，避免软键盘上弹过高与工具栏换行跳变；支持默认 / 中屏 / 宽屏三态切换（适合「对照」分栏）、与阅读区一致的增强预览（`:::details` 折叠、警示块、魔术标签页、ANSI 终端块、代码复制、自适应视频与图片灯箱，自动隔离交互协议卡片）、2 行整行对齐表情面板（含「大黄鸡」GitHub 远端清单 `stickers/dhj.txt` 永久缓存与轻量 SHA 增量同步）、五档高度步进、Markdown 提交清洗与 NodeImage 图床（默认首屏 `50` 张 + `7 / 11 / 17 / 50` 四档切换 + 滚轮/触控/点击瀑布流加载更多 + 拖拽/粘贴直传）。
- **等级锁标、纯净分享与私有/404 提示**：带阅读等级限制或私有的帖子在列表与阅读区标题文字后紧贴行内展示锁符号与等级徽章（`🔒 Lv.N` / `🔒 私有`），点击「分享」自动复制纯净 `[标题](链接)` Markdown 格式且零宽度跳动不与「原帖」拆行；遇到私有或 404 不可访问帖子时在阅读区展示极简友好提示卡片。

- **原地回复**：回复某楼后回到该楼中楼，能确认新回复时直接定位，不能确认时停在被回复楼层；普通评论仍定位到尾页。

### 3. 全通道消息、社交名片与个人空间
- **消息中心与已读增量**：整合 `@我`、`回复我`、`私信` 与系统通知，未读角标完整展示具体数量（不再截断 `99+`）；点击左侧频道或个人中心子页自动强制刷新并原位保活行节点防吞击，默认按「未读优先、时间倒序」排列；点击 `@我` / `回复我` 单击即可打开帖子并自动校正删楼偏移、同帖直达目标楼层。点开 `@我` / `回复我` 或点击分类「官方标为全部已读」均直接同步官方已读状态并回读确认（失败保持未读并提示）；私信和系统通知分开显示（全清时同步回读双端状态），未核实归属的未读与名片/个人中心总角标保持一致。版块信息流与「已读足迹」基于真实回复基线自动叠加最新回复数，准确提示 `+N` 新增回复。
- **用户名片、二次空间与真实等级**：点击头像自动查最后一条评论的正文和时间，不用帖子标题顶替，并在气泡、楼中楼、名片、空间、个人中心与右侧名片全面支持按 `(N×10)²` 公式计算的超 Lv 6 真实等级展示（如 4900 鸡腿起展示 `Lv 7`、6400 鸡腿起 `Lv 8`，不影响官方发帖等级门槛）；同时展示分级角色徽章（`骗子/封禁/禁言中` 高危醒目色，管理/中介/开发者/认证账号柔和区分）。管理记录在指标上方，点处罚标签查看详情；名片与他人空间中的「星辰」支持直接点击跳转进入该用户的星辰全量分析视图。右侧个人信息区底部栏新增 Telegram 风格昵称隐私打码开关（小眼睛按钮，替换原站无作用的「临时显示 Block 内容」槽位），点击即可对昵称施加紧贴文字宽度的磨砂微光胶囊遮罩，不影响账号识别且切回原版无残留。名片可单次点击一键关注（加载中自动衔接同步）、加本地好友、屏蔽或赠送星辰，并在用户空间「主页资料 / README」提供「转账」直达入口。点「转账」时会自动核验当前登录身份与收款人 UID（未登录、未识别或本人名片将禁用并提示原因），核对收款人、填写金额，再点「确认转账」。若结果未确认，请先查账单，不要重复转账；帖子内的星辰收款卡不受影响。空间列表右侧只留时间（自动解析并持久化缓存），评论楼层保留在帖子标题下；全量/增量索引支持随时「停止」中断。
- **资产统计与自动签到**：支持 100 页鸡腿账簿汇总、全量星辰复式账簿双向流水分析与排行榜导出（准确区分获赞/送赞与收到转账/送出转账，明细默认极简双栏并支持头像/用户名实时解析），以及每日固定/随机自动签到；等级进度与鸡腿/星辰流水均提供「极简 / 卡片 / 玻璃 / 霓虹」四套独立高亮区分视觉风格（三主题全适配）；发帖奖励与其它进度共用格子卡，按 `4 帖 × 5 鸡腿`、四格展示（每格代表 1 帖 / 5 鸡腿），读不到时显示 `— / 20`。

### 4. 右栏社区生态集成
- **监控（StockPing）**：对接实时补货流（SSE 自动推送）、在线/离线商家筛选、排序与单品/商家勾选订阅。
- **邮箱（Seek.li OpenAPI）**：无感拉取多别名收件箱、一键切换/创建别名、正则自动提取 OTP 验证码与净化正文弹窗。
- **中介助手（nTrade）**：内置 `HMAC-SHA256` 动态签名与 NodeSeek 一键授权，支持在线中介状态筛选、TG 直连、站内轻量聊天与信用/风险核验。
- **书签管理**：支持 `全部 | 常用 | 教程 | 工具 | 其他` 分组筛选、置顶/取消置顶、网址自动去重及悬停精简操作条。把「分享」复制的 `[标题](https://链接)` 粘贴到网址栏即可拆分；已填写的名称不覆盖。

---

## 快速安装

1. 安装浏览器脚本管理器：[Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)（Chromium 浏览器请在扩展管理页开启开发者模式 / 允许运行用户脚本）。
2. 点击直链安装：**[安装 SeekChat（GitHub Raw）](https://raw.githubusercontent.com/suifeng2026/SeekChat/main/dist/nodeseek-chat-ui.user.js)**。
3. 刷新任意 NodeSeek 页面即自动启用；如需切换回原生布局，点击门图标。

验证新功能可从 [dev 全量版直链](https://raw.githubusercontent.com/suifeng2026/SeekChat/dev/dist/nodeseek-chat-ui.user.js) 或 [dev 精简核心版直链 (`Core`)](https://raw.githubusercontent.com/suifeng2026/SeekChat/dev/dist/nodeseek-chat-ui.core.user.js) 手动覆盖安装；脚本内置自动更新源仍为 `main`。

---

## 架构目录与本地构建

```text
├── build.mjs                      # 零依赖打包器：按序合并核心模块、主题、插件与构建清单
├── package.json                   # 版本元信息与脚本入口
├── DEVELOPMENT.md                 # 架构分层规范、接口契约与演进路线图
├── MCP_AGENT_GUIDE.md             # 已有 DOM 检查与脱敏接口样本路引
├── dist/
│   ├── nodeseek-chat-ui.meta.js      # 全量版更新检测元文件
│   ├── nodeseek-chat-ui.user.js      # 正式发布单文件产物（Full）
│   ├── nodeseek-chat-ui.core.meta.js # 核心精简版更新检测元文件
│   └── nodeseek-chat-ui.core.user.js # 精简核心版单文件产物（不含右栏生态服务与 Hub 统计扩展）
├── stickers/
│   └── dhj.txt                       # 大黄鸡远端表情清单（客户端按 Git SHA 轻量比对与增量同步，免升版热更新）
└── src/
    ├── 00-meta.js                 # UserScript 元信息与 @connect 权限白名单
    ├── 01-config-icons.js         # 存储键、全局状态、统一 1.75 线宽 SVG 图标集与防闪屏守卫
    ├── 02-utils-api/              # 按域拆分的底层基建（存储网络/安全净化/社交已读/规则更新/搜索裁决）
    ├── 03-styles/                 # 按域拆分的 macOS CSS 变量令牌、三主题与组件样式
    ├── 04-nodeimage.js            # NodeImage 图床鉴权、剪贴板/拖拽直传与批量图库
    ├── 05-shell-composer/         # 四栏桌面骨架、统一编辑器、灯箱与正文增强管线
    ├── 06-channels-messages/      # 按域拆分的频道瀑布流、虚拟列表、已读足迹与全通道消息中心
    ├── 07-post-chat/              # 按域拆分的帖子解析、高楼分页分块渲染、楼中楼与悬停互动
    ├── 08-profile-right/          # 名片空间、管理记录查询、右栏生态面板与个人中心
    ├── themes/                    # 主题插槽目录（支持 custom-*.js 后置无冲突加载）
    ├── plugins/                   # 功能插件插槽目录（支持 custom-*.js 与独立启停开关）
    └── 09-main.js                 # SPA 路由劫持、万能外部扩展隔离观察器与启动入口
```

```bash
# 正式发布构建（生成 dist/nodeseek-chat-ui.user.js 与 .meta.js 并执行语法校验）
node build.mjs

# 精简核心版构建（仅包含工作台设置基座，不含右栏生态服务与个人中心百页统计，生成 dist/nodeseek-chat-ui.core.user.js）
node build.mjs --core

# 本地二开防覆盖构建（移除远程更新源并隔离命名空间）
node build.mjs --local

# 运行零依赖纯函数与安全清洗单元测试
npm test

# 运行 Tampermonkey 静态规则与架构单一权威门禁检查
npm run lint

# 检查正式构建产物 JS 语法
npm run check
```

---

## 社区生态与大佬鸣谢

### NodeSeek 官方与生态基建
- **NodeImage 官方图床**：提供论坛专用图床服务与 API 鉴权支持（[nodeimage.com](https://www.nodeimage.com/)）
- **Seek.li 论坛邮箱**：提供规范完备的 OpenAPI 文档与多别名邮件接口（[seek.li](https://seek.li/)）
- **nTrade 中介系统**：提供清晰的中介 API 说明与授权体系（[agent.nodeseek.org](https://agent.nodeseek.org/)）

### 社区开发者与灵感来源
> 排名不分先后，纯粹按进论坛后安装各类插件与借鉴思路的先后顺序来排。

- **花火**：[「花火」悬浮表情包面板灵感](https://www.nodeseek.com/post-472759-1)
- **dajie000**：[NS 综合插件](https://www.nodeseek.com/post-680034-1)
- **sss1231**：[萌系封边 CSS 与 Pro/X 冲突排查注释](https://www.nodeseek.com/post-873573-1) · [Pro 脚本 Bug 与管理处罚记录时区适配建议](https://www.nodeseek.com/post-954830-1)
- **小号**：[NodeSeek 热榜插件](https://www.nodeseek.com/post-556551-1)
- **slugger**：[NS 用户管理记录查询油猴脚本](https://www.nodeseek.com/post-632572-1) · [api.xxboxx.de](https://api.xxboxx.de/)
- **昶-**：分享 [nodeseek-rulings 管理记录网页查询页](https://nodeseek-rulings.898252.xyz/)
- **ceocok**：[主题 / 评论 / 收藏全量增量检索方案](https://www.nodeseek.com/post-1088483-1)
- **ICMP不可达喵**：[免费补货监控生态](https://www.nodeseek.com/post-1088748-1)（[个人主页](https://www.nodeseek.com/space/28302)）
- **80hou**：鸡腿百页统计 · 星辰账本分析 · [原版论坛萌系半透明封边 CSS](https://www.nodeseek.com/post-884174-1)

---

## 开源许可证

本项目基于 [MIT License](https://github.com/suifeng2026/SeekChat/blob/main/LICENSE) 协议开源。
