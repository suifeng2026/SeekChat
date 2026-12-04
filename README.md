<div align="center">

# 💬 SeekChat

**面向 NodeSeek 的零依赖、插槽化、macOS 原生桌面级四栏群聊工作台。**

[![Version](https://img.shields.io/badge/Version-v7.29.9-007aff.svg)](https://github.com/suifeng2026/SeekChat/releases)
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
- **混合全局搜索与 `[搜索 | 用户]` 二联开关**：中栏标题右侧切换 `[搜索 | 用户]` 模式，本地缓存/已读足迹毫秒秒筛 + 回车/顶栏搜索无感调度 `/search` 与 `/member` 官方结果同屏渲染，并支持最近搜索历史胶囊与 `[当前分区 | 全站]` 一键切换。
- **三态外观与自由定制**：内置浅色（Light）、黄昏护眼（Dusk）与分层暗黑（Dark），支持四分区独立背景图/透明度/模糊度调节、左侧导航四分区配色预设与微调，以及带 6 维 WCAG 对比度安全保护与实时预览的自定义配色编辑器。
- **桌面个性化悬浮球**：支持按住拖拽记忆位置，并可切换默认图标、任意 UID 头像或自定义图片。
- **独立十二栏工作台**：采用统一四字类目导航——`外观主题` / `分区皮肤` / `分区微调` / `栏位布局` / `精选版规` / `排版交互` / `原版样式` / `插件开关` / `动态插槽` / `流水管线` / `环境兼容` / `社区鸣谢`，全面收口高级配置与扩展开关，并支持帖子区右上角「版规 / 隐藏」快速切换阅读。

### 2. 群聊级沉浸阅读与智能编辑器
- **智能楼中楼与楼层#同色追踪**：双向瀑布流无反弹加载，同主题楼层引用（`#N` / `N#`）与所在楼层标签自动分配 8 色语义色板，悬停即联动高亮上下文对话链；阅读区配备 macOS 首页/纯数字/尾页分页栏与超过 5 页自适应右侧磨砂页码快速索引条。
- **全语法与富媒体增强流水线**：完整兼容有序/无序列表、任务清单、折叠详情、警示块、ANSI 终端彩色块、魔术标签页（`.nsk-magic-tabs`）、16:9 自适应视频（白名单与沙箱内置净化）、圆角铺满宫格画廊与像素级灯箱缩放，并原生渲染 `nsapp://` 星辰打赏与实时投票卡片。
- **双路由统一编辑器**：智能复接官方编辑器与兜底统一编辑器（深度兼容 `Nodeseek Max-iSen` 等扩展），支持默认 / 中屏 / 宽屏三态切换（适合「对照」分栏）、2 行整行对齐表情面板、五档高度步进、Markdown 提交清洗与 NodeImage 图床拖拽/粘贴直传。

### 3. 全通道消息、社交名片与个人空间
- **消息中心实时轮询**：整合 `@我`、`回复我`、`私信` 与 `UID 5230` 系统通知（赞赏合并卡片、按类型筛选、标题配色可调与自动标读）。
- **用户名片与二次空间**：点击头像即刻预加载资料，整合双源管理记录检索（自动限流回退与关联楼层直达）、最后发言探测及全量历史全文检索。
- **资产统计与自动签到**：支持 100 页鸡腿账簿汇总、全量星辰双向流水分析与排行榜导出（明细默认极简双栏并支持头像/用户名实时解析），以及每日固定/随机自动签到与 `/progress` 四风格格子进度条同步。

### 4. 右栏社区生态集成
- **监控（StockPing）**：对接实时补货流（SSE 自动推送）、在线/离线商家筛选、排序与单品/商家勾选订阅。
- **邮箱（Seek.li OpenAPI）**：无感拉取多别名收件箱、一键切换/创建别名、正则自动提取 OTP 验证码与净化正文弹窗。
- **中介助手（nTrade）**：内置 `HMAC-SHA256` 动态签名与 NodeSeek 一键授权，支持在线中介状态筛选、TG 直连、站内轻量聊天与信用/风险核验。
- **书签管理**：支持 `全部 | 常用 | 教程 | 工具 | 其他` 分组筛选、置顶/取消置顶、网址自动去重及悬停精简操作条。

---

## 快速安装

1. 安装浏览器脚本管理器：[Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)（Chromium 浏览器请在扩展管理页开启开发者模式 / 允许运行用户脚本）。
2. 点击直链安装：**[安装 SeekChat（GitHub Raw）](https://raw.githubusercontent.com/suifeng2026/SeekChat/main/dist/nodeseek-chat-ui.user.js)**。
3. 刷新任意 NodeSeek 页面即自动启用；如需切换回原生布局，点击顶栏「原版论坛」按钮即可。

---

## 架构目录与本地构建

```text
├── build.mjs                      # 零依赖打包器：按序合并核心模块、主题、插件与构建清单
├── package.json                   # 版本元信息与脚本入口
├── DEVELOPMENT.md                 # 架构分层规范、接口契约与演进路线图
├── MCP_AGENT_GUIDE.md             # Chrome DevTools MCP 调试与 Agent 联调指南
├── dist/
│   ├── nodeseek-chat-ui.meta.js   # 更新检测元文件
│   └── nodeseek-chat-ui.user.js   # 正式发布单文件产物
└── src/
    ├── 00-meta.js                 # UserScript 元信息与 @connect 权限白名单
    ├── 01-config-icons.js         # 存储键、全局状态、线性 SVG 图标集与防闪屏守卫
    ├── 02-utils-api.js            # IndexedDB/缓存治理、签名封装、FeedEngine 与插槽注册表
    ├── 03-styles.js               # macOS CSS 变量令牌、三主题、组件皮肤与去胶囊样式
    ├── 04-nodeimage.js            # NodeImage 图床鉴权、剪贴板/拖拽直传与批量图库
    ├── 05-shell-composer.js       # 四栏桌面骨架、统一编辑器、灯箱与正文增强管线
    ├── 06-channels-messages.js    # 频道瀑布流、已读足迹、未读轮询与全通道消息中心
    ├── 07-post-chat.js            # 帖子解析、楼中楼建树、智能楼层同色与悬停互动
    ├── 08-profile-right.js        # 名片空间、管理记录查询、右栏生态面板与个人中心
    ├── themes/                    # 主题插槽目录（支持 custom-*.js 后置无冲突加载）
    ├── plugins/                   # 功能插件插槽目录（支持 custom-*.js 与独立启停开关）
    └── 09-main.js                 # SPA 路由劫持、万能外部扩展隔离观察器与启动入口
```

```bash
# 正式发布构建（生成 dist/nodeseek-chat-ui.user.js 与 .meta.js 并执行语法校验）
node build.mjs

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
