  // 工作台配置中心插件：12 项四字导航（外观主题 / 分区皮肤 / 分区微调 / 栏位布局 / 精选版规 / 排版交互 / 原版样式 / 插件开关 / 动态插槽 / 流水管线 / 环境兼容 / 社区鸣谢）
  (function initWorkbenchBasePlugin() {
    const SECTIONS = [
      { id: "theme", label: "外观主题", desc: "切换配色方案、自定义主题色及悬浮球图标。", icon: () => ICONS.palette },
      { id: "skin", label: "分区皮肤", desc: "为工作台四分区独立设置背景图与透明度。", icon: () => ICONS.photo },
      { id: "navtune", label: "分区微调", desc: "定制左侧导航四大区块配色预设与未读提示点风格。", icon: () => ICONS.sidebarNav },
      { id: "layout", label: "栏位布局", desc: "调整左侧导航与右侧栏页签顺序及显隐。", icon: () => ICONS.layers },
      { id: "rules", label: "精选版规", desc: "管理预置站规并支持智能扫描收纳管理帖。", icon: () => ICONS.ruling },
      { id: "chat", label: "排版交互", desc: "调节卡片风格、排版间距、外链确认与表情包。", icon: () => ICONS.sliders },
      { id: "ext", label: "原版样式", desc: "管理原版论坛自定义 CSS 预设与设置页引导。", icon: () => ICONS.edit },
      { id: "plugins", label: "插件开关", desc: "独立启停内置功能模块与源码打包插件。", icon: () => ICONS.puzzle },
      { id: "sdk", label: "动态插槽", desc: "免源码打包动态挂载并管理运行时自定义插件。", icon: () => ICONS.codeBlock },
      { id: "pipeline", label: "流水管线", desc: "按权重独立开关正文渲染增强能力。", icon: () => ICONS.bolt },
      { id: "compat", label: "环境兼容", desc: "自动识别共存扩展并启用隔离保护。", icon: () => ICONS.shieldCheck },
      { id: "credits", label: "社区鸣谢", desc: "致谢 NodeSeek 官方生态与社区贡献者。", icon: () => ICONS.heart },
    ];

    const DEFAULT_STYLE_PRESETS = [
      {
        id: "preset_kawaii_border",
        title: "原版论坛 · 萌系半透明封边（80hou预留）",
        note: "包含白色圆角头像投影、斜纹滚动条、自定义指针、全屏背景图与 #nsk-body-left 封边；切回原版论坛时依然生效。",
        code: `/* ============================================================
   1. 组件基础样式：统一图标与按钮风格
   ============================================================ */
.avatar { border: 3px solid #fff !important; } /* 给头像增加一圈白色边框，更醒目 */
.avatar + .icon { display: none !important; } /* 隐藏掉头像旁边的小等级图标，让画面更简洁 */
.avatar-normal, .sorter, .btn { box-shadow: 1px 1px 3px #000 !important; } /* 给头像、排序栏、按钮加上淡淡的黑色投影，看起来有立体感 */
.avatar-normal { border-radius: 20px; } /* 设置头像为圆角矩形 */

/* ============================================================
   2. 滚动条美化：让滚动条不再是原生那种丑丑的样子
   ============================================================ */
::-webkit-scrollbar { width: 8px; height: 8px; } /* 设置滚动条的厚度 */
::-webkit-scrollbar-track { background-color: rgba(200, 200, 200, 0.2); border-radius: 2em; } /* 设置滚动条轨道的颜色为浅灰半透明，并带圆角 */
::-webkit-scrollbar-thumb {
    background-color: #ccc; /* 设置滑块本身的颜色 */
    background-image: -webkit-linear-gradient(45deg, rgba(255,255,255,0.4) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.4) 75%, transparent 75%, transparent); /* 给滑块加上漂亮的斜纹装饰 */
    border-radius: 2em; /* 滑块两端变圆润 */
}

/* ============================================================
   3. 自定义鼠标指针：让点击交互更有趣
   ============================================================ */
body { cursor: url('https://npm.elemecdn.com/kang-static/Hexo/img/default.cur'), auto !important; } /* 设置页面空白处的默认鼠标箭头 */
a, button, img, .transition { cursor: url('https://npm.elemecdn.com/kang-static/Hexo/img/pointer.cur'), auto !important; } /* 设置鼠标移到链接、按钮、图片等可点击物体上的指针 */

/* ============================================================
   4. 页面背景与透明度布局：核心视觉美化
   ============================================================ */
body::before {
    content: "";
    position: fixed; /* 把背景图固定住，页面滚动时背景不动 */
    top: 0; left: 0; width: 100%; height: 100%;
    z-index: -1; /* 把背景图放到最底层，确保不遮挡文字 */
    background: #f0f0f0 url(https://cdn.nodeimage.com/i/qAdktUUKq1wrLwlSuYIbhHDiZtf3lXCp.png) center/cover no-repeat; /* 设置自动拉伸的随机背景图 */
}

#nsk-body, header { background-color: rgba(255, 255, 255, 0.7) !important; } /* 设置主体内容区和顶栏为 70% 透明的白色，隐约透出背景 */
footer { background-color: rgba(255, 255, 255, 0.15) !important; } /* 页脚更透一点，只有 15% 透明度 */

/* ============================================================
   5. 帖子列表：自定义可爱封边 (带调试指南)
   ============================================================ */
#nsk-body-left {
    background: rgba(255, 255, 255, 0.2) !important; /* 背景更通透 (0.2透明度) */
    /* backdrop-filter: blur(10px); */ /* 注释掉以防与 Pro 脚本的弹窗层级及渲染冲突 */
    border-radius: 20px; /* 设置帖子区域的大圆角 */
    
    /* 1. 图案厚度：数值越大，边框图案越宽 (觉得太窄就改大这里) */
    border: 25px solid transparent; 
    
    /* 2. 图片设置：55为切片数值，若图案被切断，微调此数字 (每次增减 5-10) */
    border-image: url('https://cdn.nodeimage.com/i/wXSGm50JBUZj8j3wobqzgleqht7Fa2uq.png') 55 round;
    
    /* 3. 偏移距离：图案离帖子内容的距离 (如果图案压到字了，就把 10 改大) */
    border-image-outset: 10px;
    
    /* 设置内容与边缘的空隙 */
    padding: 10px;
    margin-right: 15px;
}`,
      },
    ];

    function getStyleNotes() {
      if (state.customStyleNotes === null) {
        state.customStyleNotes = DEFAULT_STYLE_PRESETS.map((p) => ({ ...p }));
        saveJson(LS.CUSTOM_STYLE_NOTES, state.customStyleNotes);
      } else if (Array.isArray(state.customStyleNotes)) {
        let migrated = false;
        for (const n of state.customStyleNotes) {
          if (n && n.id === "preset_kawaii_border" && n.title === "原版论坛 · 萌系半透明封边（官方扩展预设）") {
            n.title = DEFAULT_STYLE_PRESETS[0].title;
            migrated = true;
          }
        }
        if (migrated) saveJson(LS.CUSTOM_STYLE_NOTES, state.customStyleNotes);
      }
      return Array.isArray(state.customStyleNotes) ? state.customStyleNotes : [];
    }

    let selectedExtId = "";
    let showExtGuideBox = false;

    function buildRangeControl({ label, min, max, step, value, unit = "", onLive, onCommit }) {
      const row = document.createElement("div");
      row.className = "nsc-base-ctrl-row";
      row.innerHTML = `
        <label>${escHtml(label)}</label>
        <input type="range" class="nsc-base-range" min="${min}" max="${max}" step="${step}" value="${value}" />
        <span class="nsc-base-val">${escHtml(String(value))}${escHtml(unit)}</span>
      `;
      const inp = row.querySelector("input");
      const valEl = row.querySelector(".nsc-base-val");
      inp.addEventListener("input", () => {
        valEl.textContent = `${inp.value}${unit}`;
        if (typeof onLive === "function") onLive(Number(inp.value));
      });
      inp.addEventListener("change", () => {
        if (typeof onCommit === "function") onCommit(Number(inp.value));
      });
      return row;
    }

    function buildOrderedListCard({ title, subtitle, items, protectedIds = [], minVisible = 1, onChange, onReset }) {
      const box = document.createElement("div");
      box.className = "nsc-base-section";
      box.innerHTML = `
        <div class="nsc-base-title">
          <span>${escHtml(title)}</span>
          <button type="button" class="nsc-mini-btn nsc-ord-reset">恢复默认</button>
        </div>
        ${subtitle ? `<div class="nsc-base-sub">${escHtml(subtitle)}</div>` : ""}
        <div class="nsc-base-order-list"></div>
      `;
      box.querySelector(".nsc-ord-reset").addEventListener("click", () => onReset());
      const listEl = box.querySelector(".nsc-base-order-list");

      const visibleCount = items.filter((x) => !x.hidden).length;
      items.forEach((it, idx) => {
        const isProtected = protectedIds.includes(it.id);
        const canHide = !isProtected && (it.hidden || visibleCount > minVisible);
        const row = document.createElement("div");
        row.className = "nsc-base-order-row";
        row.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span style="font-size:11px;color:var(--nsc-muted);width:18px;">${idx + 1}.</span>
            <span style="font-weight:600;${it.hidden ? "opacity:0.5;text-decoration:line-through;" : ""}">${escHtml(it.name || it.label || it.id)}</span>
            ${isProtected ? `<span class="nsc-badge-read">必留</span>` : ""}
          </div>
          <div class="nsc-base-order-ops">
            <button type="button" class="nsc-icon-btn" data-dir="-1" title="上移" ${idx === 0 ? "disabled" : ""}>${ICONS.up}</button>
            <button type="button" class="nsc-icon-btn" data-dir="1" title="下移" ${idx === items.length - 1 ? "disabled" : ""}>${ICONS.down}</button>
            <button type="button" class="nsc-switch ${!it.hidden ? "is-on" : ""}" ${!canHide ? "disabled style=\"opacity:0.45;cursor:not-allowed;\"" : ""} title="${!it.hidden ? "点击隐藏" : "点击启用"}"><span class="nsc-switch-knob"></span></button>
          </div>
        `;
        row.querySelectorAll("[data-dir]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const dir = Number(btn.dataset.dir);
            const targetIdx = idx + dir;
            if (targetIdx < 0 || targetIdx >= items.length) return;
            const nextOrder = items.map((x) => x.id);
            const tmp = nextOrder[idx];
            nextOrder[idx] = nextOrder[targetIdx];
            nextOrder[targetIdx] = tmp;
            const nextHidden = items.filter((x) => x.hidden).map((x) => x.id);
            onChange({ order: nextOrder, hidden: nextHidden });
          });
        });
        const sw = row.querySelector(".nsc-switch");
        sw.addEventListener("click", () => {
          if (!canHide) return;
          const nextHiddenSet = new Set(items.filter((x) => x.hidden).map((x) => x.id));
          if (nextHiddenSet.has(it.id)) nextHiddenSet.delete(it.id);
          else nextHiddenSet.add(it.id);
          onChange({ order: items.map((x) => x.id), hidden: Array.from(nextHiddenSet) });
        });
        listEl.appendChild(row);
      });
      return box;
    }

    const CUSTOM_THEME_DEFAULTS = {
      light: {
        bg: "#f5f5f7",
        cardBg: "#ffffff",
        text: "#1d1d1f",
        accent: "#007aff",
        selfBg: "#007aff",
        selfText: "#ffffff",
        codeBg: "#f1f5f9",
        codeText: "#1e293b",
      },
      dusk: {
        bg: "#efe6d6",
        cardBg: "#faf4e8",
        text: "#3a3025",
        accent: "#b8621c",
        selfBg: "#44689e",
        selfText: "#ffffff",
        codeBg: "#e9e4d9",
        codeText: "#2d2926",
      },
      dark: {
        bg: "#181a1f",
        cardBg: "#22252c",
        text: "#e5e7eb",
        accent: "#0a84ff",
        selfBg: "#0a84ff",
        selfText: "#ffffff",
        codeBg: "#0f172a",
        codeText: "#e2e8f0",
      },
    };

    const DEFAULT_LEVEL_CUSTOM = {
      radius: 10,
      align: "center",
      showIcon: true,
      topBar: true,
      barStyle: "solid",
    };

    function normalizeHexColor(val, fallback = "#000000") {
      const s = String(val || "").trim();
      if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
      if (/^#[0-9a-fA-F]{3}$/.test(s)) {
        return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
      }
      if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7).toLowerCase();
      return normalizeHexColor(fallback, "#000000");
    }

    function hexToRgb(hex) {
      const n = normalizeHexColor(hex, "#000000");
      return [
        parseInt(n.slice(1, 3), 16),
        parseInt(n.slice(3, 5), 16),
        parseInt(n.slice(5, 7), 16),
      ];
    }

    function relLuminance(hex) {
      const [r, g, b] = hexToRgb(hex).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function contrastRatio(hex1, hex2) {
      const l1 = relLuminance(hex1);
      const l2 = relLuminance(hex2);
      const hi = Math.max(l1, l2);
      const lo = Math.min(l1, l2);
      return (hi + 0.05) / (lo + 0.05);
    }

    function pickReadableText(bgHex, lightCandidate = "#f8fafc", darkCandidate = "#1d1d1f") {
      const cLight = contrastRatio(bgHex, lightCandidate);
      const cDark = contrastRatio(bgHex, darkCandidate);
      return cLight >= cDark ? normalizeHexColor(lightCandidate) : normalizeHexColor(darkCandidate);
    }

    function ensureUiPresets() {
      if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
      const ui = state.uiPresets;
      if (!["card", "minimal", "glass", "neon"].includes(ui.levelStyle)) ui.levelStyle = "card";
      if (!["minimal", "card", "glass", "neon"].includes(ui.feedStyle)) ui.feedStyle = "minimal";
      if (!["center", "compact", "grid"].includes(ui.feedLayout)) ui.feedLayout = "grid";
      if (!ui.levelCustom || typeof ui.levelCustom !== "object") ui.levelCustom = {};
      const lc = ui.levelCustom;
      lc.radius = Math.min(20, Math.max(0, Number.isFinite(Number(lc.radius)) ? Number(lc.radius) : DEFAULT_LEVEL_CUSTOM.radius));
      lc.align = lc.align === "left" ? "left" : "center";
      lc.showIcon = lc.showIcon !== false;
      lc.topBar = lc.topBar !== false;
      lc.barStyle = lc.barStyle === "gradient" ? "gradient" : "solid";
      if (!["center", "compact", "grid"].includes(ui.boardLayout)) ui.boardLayout = "center";
      if (!["text", "accent", "emerald", "amber", "indigo", "custom"].includes(ui.sysNoticeTitleColor)) {
        ui.sysNoticeTitleColor = "text";
      }
      ui.sysNoticeTitleCustomColor = normalizeHexColor(ui.sysNoticeTitleCustomColor, "#007aff");

      if (!ui.navTuning || typeof ui.navTuning !== "object") ui.navTuning = {};
      const nt = ui.navTuning;
      nt.enabled = Boolean(nt.enabled);
      nt.presetId = String(nt.presetId || "default");
      nt.browseFg = normalizeHexColor(nt.browseFg, "#007aff");
      nt.browseActive = normalizeHexColor(nt.browseActive, "#1f6feb");
      nt.msgFg = normalizeHexColor(nt.msgFg, "#db2777");
      nt.msgActive = normalizeHexColor(nt.msgActive, "#f45b9a");
      nt.boardFg = normalizeHexColor(nt.boardFg, "#5856d6");
      nt.boardActive = normalizeHexColor(nt.boardActive, "#007aff");
      nt.adminFg = normalizeHexColor(nt.adminFg, "#8b7355");
      if (!["auto", "cyan", "emerald", "coral", "amber", "violet", "custom"].includes(nt.unreadDotColor)) {
        nt.unreadDotColor = "auto";
      }
      nt.unreadDotCustom = normalizeHexColor(nt.unreadDotCustom, "#38bdf8");

      if (!ui.customTheme || typeof ui.customTheme !== "object") ui.customTheme = {};
      const ct = ui.customTheme;
      ct.enabled = Boolean(ct.enabled);
      ct.baseScheme = ct.baseScheme === "dark" ? "dark" : ct.baseScheme === "dusk" ? "dusk" : "light";
      const fb = CUSTOM_THEME_DEFAULTS[ct.baseScheme];
      ct.bg = normalizeHexColor(ct.bg, fb.bg);
      ct.cardBg = normalizeHexColor(ct.cardBg, fb.cardBg);
      ct.text = normalizeHexColor(ct.text, fb.text);
      ct.accent = normalizeHexColor(ct.accent, fb.accent);
      ct.selfBg = normalizeHexColor(ct.selfBg, fb.selfBg);
      ct.selfText = normalizeHexColor(ct.selfText, fb.selfText);
      ct.codeBg = normalizeHexColor(ct.codeBg, fb.codeBg);
      ct.codeText = normalizeHexColor(ct.codeText, fb.codeText);
      return ui;
    }

    function blendHexOverBg(bgHex, fgHex, alpha) {
      const b = hexToRgb(bgHex);
      const f = hexToRgb(fgHex);
      const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
      return `#${toHex(b[0] * (1 - alpha) + f[0] * alpha)}${toHex(b[1] * (1 - alpha) + f[1] * alpha)}${toHex(b[2] * (1 - alpha) + f[2] * alpha)}`;
    }

    function evaluateCustomThemeContrast(ct) {
      const bgVsText = contrastRatio(ct.bg, ct.text);
      const cardVsText = contrastRatio(ct.cardBg, ct.text);
      const selfText = ct.selfText || pickReadableText(ct.selfBg, "#ffffff", "#111827");
      const selfVsText = contrastRatio(ct.selfBg, selfText);
      const codeVsText = contrastRatio(ct.codeBg, ct.codeText);
      const cardVsAccent = contrastRatio(ct.cardBg, ct.accent);
      const selAlpha = ct.baseScheme === "dark" ? 0.36 : 0.24;
      const cardSelHex = blendHexOverBg(ct.cardBg, ct.accent, selAlpha);
      const rawSelContrast = contrastRatio(cardSelHex, ct.text);
      const autoSelText = pickReadableText(cardSelHex, "#ffffff", "#111827");
      const selTextContrast = rawSelContrast >= 4.5 ? rawSelContrast : contrastRatio(cardSelHex, autoSelText);
      const selfIsLight = relLuminance(ct.selfBg) > 0.38;
      const selfSelHex = blendHexOverBg(ct.selfBg, "#0f172a", selfIsLight ? 0.18 : 0.44);
      const selfSelContrast = contrastRatio(selfSelHex, pickReadableText(selfSelHex, "#ffffff", "#111827"));
      const selVsText = Math.min(selTextContrast, selfSelContrast);
      const issues = [];
      if (bgVsText < 4.5) issues.push(`页面背景与正文文字对比度过低 (${bgVsText.toFixed(2)}:1 < 4.5:1)`);
      if (cardVsText < 4.5) issues.push(`卡片表面与正文文字对比度过低 (${cardVsText.toFixed(2)}:1 < 4.5:1)`);
      if (selfVsText < 4.5) issues.push(`己方气泡底色与文字对比度过低 (${selfVsText.toFixed(2)}:1 < 4.5:1)`);
      if (codeVsText < 4.5) issues.push(`代码块背景与文字对比度过低 (${codeVsText.toFixed(2)}:1 < 4.5:1)`);
      if (cardVsAccent < 3.0) issues.push(`卡片表面与主题强调色对比度偏低 (${cardVsAccent.toFixed(2)}:1 < 3.0:1)`);
      if (rawSelContrast < 4.5) issues.push(`复选高亮底色与正文原色对比度不足 (${rawSelContrast.toFixed(2)}:1 < 4.5:1，已自动切反色防融色)`);
      if (selVsText < 4.5) issues.push(`复选高亮区域文字对比度过低 (${selVsText.toFixed(2)}:1 < 4.5:1)`);
      return { ok: issues.length === 0, bgVsText, cardVsText, selfVsText, codeVsText, cardVsAccent, selVsText, rawSelContrast, issues };
    }

    function renderThemeSection(body) {
      const themes = state.registry.themes || [];
      const curId = getEffectiveThemeMode();
      const sec = document.createElement("div");
      sec.className = "nsc-base-section";
      sec.innerHTML = `
        <div class="nsc-base-title">
          <span>外观主题注册中心（已识别 ${themes.length} 套）</span>
          <button type="button" class="nsc-mini-btn" id="nsc-base-theme-auto">跟随原站 (${state.themeMode === "auto" ? "当前" : "重置"})</button>
        </div>
        <div class="nsc-base-sub">提供浅色、黄昏护眼、暗黑及 src/themes/*.js 扩展主题。</div>
        <div class="nsc-base-theme-grid"></div>
      `;
      sec.querySelector("#nsc-base-theme-auto").addEventListener("click", () => {
        applyThemeMode("auto");
        renderBaseModalIfOpen();
      });
      const grid = sec.querySelector(".nsc-base-theme-grid");
      for (const th of themes) {
        const isAct = curId === th.id;
        const tk = th.tokens || {};
        const card = document.createElement("button");
        card.type = "button";
        card.className = "nsc-base-theme-card" + (isAct ? " is-active" : "");
        card.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(th.name)}</span>
            <span class="nsc-badge-read">${th.baseScheme === "dark" ? "暗色基调" : "浅色基调"}</span>
          </div>
          <div style="font-size:11px;color:var(--nsc-muted);line-height:1.4;">${escHtml(th.desc || th.id)}</div>
          <div class="nsc-base-swatch-row">
            <span class="nsc-base-swatch" style="background:${escHtml(tk["--nsc-bg-nav"] || "#eee")};"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(tk["--nsc-bg-chat"] || "#f5f5f5")};"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(tk["--nsc-bubble-self"] || "#007aff")};"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(tk["--nsc-accent"] || "#007aff")};"></span>
          </div>
        `;
        card.addEventListener("click", () => {
          applyThemeMode(th.id);
          renderBaseModalIfOpen();
        });
        grid.appendChild(card);
      }
      body.appendChild(sec);

      // 悬浮球个性化外观设置
      const orbApp = (state.baseOrbAppearance && typeof state.baseOrbAppearance === "object")
        ? state.baseOrbAppearance
        : { mode: "icon", uid: "", url: "" };
      if (!["icon", "uid", "url"].includes(orbApp.mode)) orbApp.mode = "icon";
      state.baseOrbAppearance = orbApp;

      const orbBox = document.createElement("div");
      orbBox.className = "nsc-base-section";
      const myUidStr = state.currentUserId ? String(state.currentUserId) : "";
      orbBox.innerHTML = `
        <div class="nsc-base-title">
          <span>悬浮球个性化图标</span>
          <div class="nsc-ns-switch" id="nsc-orb-mode-seg">
            <button type="button" class="nsc-ns-switch-item ${orbApp.mode === "icon" ? "is-active" : ""}" data-orbmode="icon">默认图标</button>
            <button type="button" class="nsc-ns-switch-item ${orbApp.mode === "uid" ? "is-active" : ""}" data-orbmode="uid">UID 头像</button>
            <button type="button" class="nsc-ns-switch-item ${orbApp.mode === "url" ? "is-active" : ""}" data-orbmode="url">自定义图片</button>
          </div>
        </div>
        <div class="nsc-base-sub">支持指定 NodeSeek UID 头像或图片直链作为可拖动悬浮球图标。</div>
        <div id="nsc-orb-cfg-body"></div>
      `;
      const orbCfgBody = orbBox.querySelector("#nsc-orb-cfg-body");
      const saveOrbApp = (rerender = false) => {
        saveJson(LS.BASE_ORB_APPEARANCE, state.baseOrbAppearance);
        syncOrbAppearanceToDom();
        if (rerender) renderBaseModalIfOpen();
      };
      if (orbApp.mode === "uid") {
        const curUid = String(orbApp.uid || myUidStr || "").replace(/[^\d]/g, "");
        orbCfgBody.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="nsc-orb-preview-box">${curUid ? `<img src="/avatar/${escHtml(curUid)}.png" alt="" />` : ICONS.sliders}</span>
            <input type="text" class="nsc-search-input" id="nsc-orb-uid-inp" autocomplete="off" data-lpignore="true" placeholder="输入 NodeSeek 数字 UID..." value="${escHtml(orbApp.uid || "")}" style="flex:1;min-width:140px;height:28px;" />
            ${myUidStr ? `<button type="button" class="nsc-mini-btn" id="nsc-orb-use-mine" style="height:28px;">填入我的 (${escHtml(myUidStr)})</button>` : ""}
            <button type="button" class="nsc-mac-btn primary" id="nsc-orb-uid-apply" style="height:28px;">应用</button>
          </div>
        `;
        const uInp = orbCfgBody.querySelector("#nsc-orb-uid-inp");
        const applyUid = () => {
          state.baseOrbAppearance.uid = uInp.value.trim().replace(/[^\d]/g, "");
          saveOrbApp(true);
        };
        orbCfgBody.querySelector("#nsc-orb-uid-apply").addEventListener("click", applyUid);
        uInp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyUid(); } });
        orbCfgBody.querySelector("#nsc-orb-use-mine")?.addEventListener("click", () => {
          state.baseOrbAppearance.uid = myUidStr;
          saveOrbApp(true);
        });
      } else if (orbApp.mode === "url") {
        const rawUrl = String(orbApp.url || "").trim();
        const curUrl = typeof isSafePaneSkinUrl === "function" && isSafePaneSkinUrl(rawUrl) ? rawUrl : "";
        orbCfgBody.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="nsc-orb-preview-box">${curUrl ? `<img src="${escHtml(curUrl)}" alt="" />` : ICONS.sliders}</span>
            <input type="text" class="nsc-search-input" id="nsc-orb-url-inp" autocomplete="off" data-lpignore="true" placeholder="粘贴图片 URL（https://...）或上传本地小图" value="${escHtml(rawUrl)}" style="flex:1;min-width:160px;height:28px;" />
            <button type="button" class="nsc-mini-btn" id="nsc-orb-pick-file" style="height:28px;">本地图</button>
            <input type="file" accept="image/*" id="nsc-orb-file-inp" style="display:none;" />
            <button type="button" class="nsc-mac-btn primary" id="nsc-orb-url-apply" style="height:28px;">应用</button>
          </div>
        `;
        const urlInp = orbCfgBody.querySelector("#nsc-orb-url-inp");
        const fileInp = orbCfgBody.querySelector("#nsc-orb-file-inp");
        const applyUrl = async () => {
          if (typeof deleteBaseOrbLocalImage === "function") await deleteBaseOrbLocalImage();
          state.baseOrbAppearance.hasLocalImg = false;
          state.baseOrbAppearance.url = urlInp.value.trim();
          saveOrbApp(true);
        };
        orbCfgBody.querySelector("#nsc-orb-url-apply").addEventListener("click", applyUrl);
        urlInp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyUrl(); } });
        orbCfgBody.querySelector("#nsc-orb-pick-file").addEventListener("click", () => fileInp.click());
        fileInp.addEventListener("change", () => {
          const f = fileInp.files && fileInp.files[0];
          fileInp.value = "";
          if (!f || f.size > 600 * 1024) {
            if (f) urlInp.placeholder = "图片建议 ≤ 600KB，大图请先传图床后粘贴直链";
            return;
          }
          const reader = new FileReader();
          reader.onload = async () => {
            if (typeof reader.result === "string") {
              if (typeof saveBaseOrbLocalImage === "function") {
                const ok = await saveBaseOrbLocalImage(reader.result);
                if (!ok) {
                  urlInp.placeholder = "本地存储空间不足，请改用图床直链";
                  return;
                }
                state.baseOrbAppearance.hasLocalImg = true;
                state.baseOrbAppearance.url = "";
              } else {
                state.baseOrbAppearance.hasLocalImg = false;
                state.baseOrbAppearance.url = reader.result;
              }
              saveOrbApp(true);
            }
          };
          reader.readAsDataURL(f);
        });
      }
      orbBox.querySelectorAll("[data-orbmode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = btn.dataset.orbmode || "icon";
          state.baseOrbAppearance.mode = m;
          if (m === "uid" && !state.baseOrbAppearance.uid && myUidStr) {
            state.baseOrbAppearance.uid = myUidStr;
          }
          saveOrbApp(true);
        });
      });
      body.appendChild(orbBox);

      const ui = ensureUiPresets();
      const ct = ui.customTheme;
      const COLOR_FIELDS = [
        { key: "bg", label: "页面背景" },
        { key: "cardBg", label: "卡片表面" },
        { key: "text", label: "正文文字" },
        { key: "accent", label: "主题强调色" },
        { key: "selfBg", label: "己方气泡底色" },
        { key: "codeBg", label: "代码块背景" },
        { key: "codeText", label: "代码块文字" },
      ];

      const ctBox = document.createElement("div");
      ctBox.className = "nsc-base-section";
      ctBox.innerHTML = `
        <div class="nsc-base-title">
          <span>自定义配色组合（含阅读区代码块安全保护）</span>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <span style="font-size:11.5px;font-weight:600;color:var(--nsc-muted);">${ct.enabled ? "已启用" : "未启用"}</span>
            <button type="button" class="nsc-switch ${ct.enabled ? "is-on" : ""}" id="nsc-ct-enable-sw" aria-pressed="${ct.enabled ? "true" : "false"}" title="启用或关闭自定义配色"><span class="nsc-switch-knob"></span></button>
          </div>
        </div>
        <div class="nsc-base-sub">覆写主题颜色并提供对比度检测，保障阅读区与代码块清晰可读。</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">基底明暗方案</span>
          <div class="nsc-ns-switch" id="nsc-ct-scheme-seg">
            <button type="button" class="nsc-ns-switch-item ${ct.baseScheme === "light" ? "is-active" : ""}" data-ct-scheme="light">浅色基底</button>
            <button type="button" class="nsc-ns-switch-item ${ct.baseScheme === "dusk" ? "is-active" : ""}" data-ct-scheme="dusk">黄昏基底</button>
            <button type="button" class="nsc-ns-switch-item ${ct.baseScheme === "dark" ? "is-active" : ""}" data-ct-scheme="dark">暗黑基底</button>
          </div>
        </div>
        <div id="nsc-ct-picker-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:8px;margin-bottom:10px;">
          ${COLOR_FIELDS.map((f) => {
            const hex = normalizeHexColor(ct[f.key], CUSTOM_THEME_DEFAULTS[ct.baseScheme][f.key]);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;border:1px solid var(--nsc-border);background:var(--nsc-hover);cursor:pointer;">
                <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">${escHtml(f.label)}</span>
                <span style="display:inline-flex;align-items:center;gap:6px;">
                  <span data-ct-hex="${escHtml(f.key)}" style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--nsc-muted);font-variant-numeric:tabular-nums;">${escHtml(hex.toUpperCase())}</span>
                  <input type="color" data-ct-key="${escHtml(f.key)}" value="${escHtml(hex)}" style="width:26px;height:22px;padding:0;border:1px solid var(--nsc-border);border-radius:5px;background:transparent;cursor:pointer;" />
                </span>
              </label>
            `;
          }).join("")}
        </div>
        <div id="nsc-ct-live-preview" style="padding:10px;border-radius:9px;margin-bottom:9px;border:1px solid var(--nsc-border);display:flex;flex-direction:column;gap:7px;"></div>
        <div id="nsc-ct-contrast-box" style="padding:8px 10px;border-radius:9px;margin-bottom:10px;font-size:11.5px;line-height:1.5;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" class="nsc-mini-btn" id="nsc-ct-fix-contrast">一键修正安全对比度</button>
            <button type="button" class="nsc-mini-btn" id="nsc-ct-reset">恢复默认配色</button>
          </div>
          <span style="font-size:11px;color:var(--nsc-muted);">建议正文/气泡/代码块 ≥ 4.5:1 · 强调色 ≥ 3.0:1</span>
        </div>
      `;

      const commitCustomTheme = (rerenderModal = false) => {
        saveJson(LS.UI_PRESETS, state.uiPresets);
        if (typeof applyThemeMode === "function") applyThemeMode(state.themeMode || "auto");
        if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
        if (rerenderModal) renderBaseModalIfOpen();
      };

      const renderLivePreview = () => {
        const pv = ctBox.querySelector("#nsc-ct-live-preview");
        if (!pv) return;
        const selfTxt = pickReadableText(ct.selfBg, "#ffffff", "#111827");
        const selfChipBg = selfTxt === "#111827" ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.22)";
        const accentRgb = hexToRgb(ct.accent);
        const accentSoft = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.14)`;
        const selfIsLightPreview = relLuminance(ct.selfBg) > 0.38;
        const selAlphaPreview = ct.baseScheme === "dark" ? 0.36 : 0.24;
        const cardSelHex = blendHexOverBg(ct.cardBg, ct.accent, selAlphaPreview);
        const cardSelFg = contrastRatio(cardSelHex, ct.text) >= 4.5 ? ct.text : pickReadableText(cardSelHex, "#ffffff", "#111827");
        const selfSelHex = blendHexOverBg(ct.selfBg, "#0f172a", selfIsLightPreview ? 0.18 : 0.44);
        const selfSelFg = contrastRatio(selfSelHex, selfTxt) >= 4.5 ? selfTxt : pickReadableText(selfSelHex, "#ffffff", "#111827");
        pv.style.background = ct.bg;
        pv.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div style="padding:6px 10px;border-radius:10px;background:${escHtml(ct.cardBg)};color:${escHtml(ct.text)};border:1px solid rgba(128,128,128,0.18);font-size:12px;">
              普通气泡：<span style="background:${escHtml(accentSoft)};color:${escHtml(ct.accent)};padding:0 4px;border-radius:4px;font-weight:600;">@80hou</span> <span style="background:${escHtml(cardSelHex)};color:${escHtml(cardSelFg)};padding:0 3px;border-radius:3px;">复选高亮</span>
            </div>
            <div style="padding:6px 10px;border-radius:10px;background:${escHtml(ct.selfBg)};color:${escHtml(selfTxt)};font-size:12px;">
              己方气泡：<span style="background:${escHtml(selfChipBg)};color:${escHtml(selfTxt)};padding:0 4px;border-radius:4px;font-weight:600;">#14</span> <span style="background:${escHtml(selfSelHex)};color:${escHtml(selfSelFg)};padding:0 3px;border-radius:3px;">复选高亮</span>
            </div>
          </div>
          <div style="padding:5px 9px;border-radius:7px;background:${escHtml(ct.codeBg)};color:${escHtml(ct.codeText)};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;border:1px solid rgba(128,128,128,0.18);">
            代码块预览：const seekChat = { contrast: "ok" };
          </div>
        `;
      };

      const updateContrastBox = () => {
        renderLivePreview();
        const box = ctBox.querySelector("#nsc-ct-contrast-box");
        const fixBtn = ctBox.querySelector("#nsc-ct-fix-contrast");
        if (!box) return;
        const res = evaluateCustomThemeContrast(ct);
        const isDarkThemeUi = document.body.classList.contains("dark-layout");
        const okTitleColor = isDarkThemeUi ? "#4ade80" : "#15803d";
        const warnTitleColor = isDarkThemeUi ? "#fbbf24" : "#c25900";
        const ratiosText = `页面 ${res.bgVsText.toFixed(1)}:1 · 卡片 ${res.cardVsText.toFixed(1)}:1 · 己方气泡 ${res.selfVsText.toFixed(1)}:1 · 代码块 ${res.codeVsText.toFixed(1)}:1 · 强调色 ${res.cardVsAccent.toFixed(1)}:1 · 复选 ${res.selVsText.toFixed(1)}:1`;
        if (res.ok) {
          box.style.background = "rgba(52, 199, 89, 0.11)";
          box.style.border = "1px solid rgba(52, 199, 89, 0.30)";
          box.style.color = "var(--nsc-text)";
          box.innerHTML = `<div style="font-weight:700;color:${okTitleColor};">对比度检测通过 · 阅读区、己方气泡与代码块安全可读</div><div style="font-size:11px;color:var(--nsc-muted);margin-top:2px;">${escHtml(ratiosText)}</div>`;
          if (fixBtn) {
            fixBtn.style.borderColor = "";
            fixBtn.style.color = "";
          }
        } else {
          box.style.background = "rgba(255, 149, 0, 0.12)";
          box.style.border = "1px solid rgba(255, 149, 0, 0.36)";
          box.style.color = "var(--nsc-text)";
          box.innerHTML = `
            <div style="font-weight:700;color:${warnTitleColor};">安全对比度警告：可能出现文字与底色融色</div>
            <div style="margin-top:2px;">${res.issues.map((m) => `<div>• ${escHtml(m)}</div>`).join("")}</div>
            <div style="font-size:11px;color:var(--nsc-muted);margin-top:2px;">${escHtml(ratiosText)}（点击下方「一键修正安全对比度」可自动拉高可读性）</div>
          `;
          if (fixBtn) {
            fixBtn.style.borderColor = "#ff9500";
            fixBtn.style.color = warnTitleColor;
          }
        }
      };

      updateContrastBox();

      ctBox.querySelector("#nsc-ct-enable-sw").addEventListener("click", () => {
        ct.enabled = !ct.enabled;
        commitCustomTheme(true);
      });

      ctBox.querySelectorAll("[data-ct-scheme]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextScheme = btn.dataset.ctScheme === "dark" ? "dark" : btn.dataset.ctScheme === "dusk" ? "dusk" : "light";
          const prevScheme = ct.baseScheme === "dark" ? "dark" : ct.baseScheme === "dusk" ? "dusk" : "light";
          if (nextScheme === prevScheme) return;
          const prevDef = CUSTOM_THEME_DEFAULTS[prevScheme];
          const isPristine = COLOR_FIELDS.every((f) => normalizeHexColor(ct[f.key]) === normalizeHexColor(prevDef[f.key]));
          ct.baseScheme = nextScheme;
          if (isPristine) {
            Object.assign(ct, CUSTOM_THEME_DEFAULTS[nextScheme]);
          }
          commitCustomTheme(true);
        });
      });

      ctBox.querySelectorAll("input[data-ct-key]").forEach((inp) => {
        const key = inp.dataset.ctKey;
        const hexSpan = ctBox.querySelector(`[data-ct-hex="${key}"]`);
        const onColorUpdate = () => {
          const val = normalizeHexColor(inp.value, CUSTOM_THEME_DEFAULTS[ct.baseScheme][key]);
          ct[key] = val;
          if (key === "selfBg") {
            ct.selfText = pickReadableText(val, "#ffffff", "#111827");
          }
          if (hexSpan) hexSpan.textContent = val.toUpperCase();
          updateContrastBox();
          commitCustomTheme(false);
        };
        inp.addEventListener("input", onColorUpdate);
        inp.addEventListener("change", onColorUpdate);
      });

      ctBox.querySelector("#nsc-ct-fix-contrast").addEventListener("click", () => {
        if (contrastRatio(ct.cardBg, ct.text) < 4.5) {
          ct.text = pickReadableText(ct.cardBg, "#f8fafc", "#1d1d1f");
        }
        if (contrastRatio(ct.bg, ct.text) < 4.5) {
          const textLum = relLuminance(ct.text);
          if (contrastRatio(ct.cardBg, "#f8fafc") >= 4.5 && contrastRatio(ct.bg, "#f8fafc") >= 4.5) {
            ct.text = "#f8fafc";
          } else if (contrastRatio(ct.cardBg, "#1d1d1f") >= 4.5 && contrastRatio(ct.bg, "#1d1d1f") >= 4.5) {
            ct.text = "#1d1d1f";
          } else {
            ct.bg = textLum > 0.35 ? "#181a1f" : "#f5f5f7";
            ct.text = pickReadableText(ct.cardBg, "#f8fafc", "#1d1d1f");
          }
        }
        if (contrastRatio(ct.codeBg, ct.codeText) < 4.5) {
          ct.codeText = pickReadableText(ct.codeBg, "#e2e8f0", "#1e293b");
        }
        ct.selfText = pickReadableText(ct.selfBg, "#ffffff", "#111827");
        if (contrastRatio(ct.cardBg, ct.accent) < 3.0) {
          ct.accent = pickReadableText(ct.cardBg, "#60a5fa", "#0066d6");
        }
        const fixSelAlpha = ct.baseScheme === "dark" ? 0.36 : 0.24;
        const fixCardSelHex = blendHexOverBg(ct.cardBg, ct.accent, fixSelAlpha);
        if (contrastRatio(fixCardSelHex, ct.text) < 4.5) {
          ct.accent = ct.baseScheme === "dark" ? "#0a84ff" : "#007aff";
        }
        commitCustomTheme(true);
      });

      ctBox.querySelector("#nsc-ct-reset").addEventListener("click", () => {
        const scheme = ct.baseScheme === "dark" ? "dark" : ct.baseScheme === "dusk" ? "dusk" : "light";
        Object.assign(ct, CUSTOM_THEME_DEFAULTS[scheme]);
        commitCustomTheme(true);
      });

      body.appendChild(ctBox);
    }

    const NAV_TUNING_PRESETS = [
      {
        id: "default",
        name: "默认生态",
        desc: "访达蓝、樱花粉、清雅靛与暖棕琥珀经典搭配",
        colors: { browseFg: "#007aff", browseActive: "#1f6feb", msgFg: "#db2777", msgActive: "#f45b9a", boardFg: "#5856d6", boardActive: "#007aff", adminFg: "#8b7355" },
      },
      {
        id: "morandi",
        name: "莫兰迪柔光",
        desc: "雾霾蓝、干枯玫瑰与鼠尾草灰，柔和护眼",
        colors: { browseFg: "#5b7fa6", browseActive: "#4a6d94", msgFg: "#b56576", msgActive: "#a35264", boardFg: "#5e8b7e", boardActive: "#4d786b", adminFg: "#8d7b68" },
      },
      {
        id: "macos",
        name: "macOS 虹彩",
        desc: "系统湛蓝、珊瑚橙、翡翠绿与紫罗兰高辨识组合",
        colors: { browseFg: "#007aff", browseActive: "#0066d6", msgFg: "#f97316", msgActive: "#ea580c", boardFg: "#10b981", boardActive: "#059669", adminFg: "#8b5cf6" },
      },
      {
        id: "mono",
        name: "极简同色系",
        desc: "四区统一访达蓝主色调，极净低干扰聚焦阅读",
        colors: { browseFg: "#007aff", browseActive: "#007aff", msgFg: "#007aff", msgActive: "#007aff", boardFg: "#6e6e73", boardActive: "#007aff", adminFg: "#6e6e73" },
      },
      {
        id: "neon",
        name: "赛博霓虹",
        desc: "霓虹青、电光粉、极光紫与琥珀金（暗黑首选）",
        colors: { browseFg: "#22d3ee", browseActive: "#0891b2", msgFg: "#f472b6", msgActive: "#db2777", boardFg: "#a78bfa", boardActive: "#7c3aed", adminFg: "#fbbf24" },
      },
    ];

    function renderNavTuneSection(body) {
      const ui = ensureUiPresets();
      const nt = ui.navTuning;
      const commitNavTune = (rerender = false) => {
        saveJson(LS.UI_PRESETS, state.uiPresets);
        if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
        if (rerender) renderBaseModalIfOpen();
      };

      const presetSec = document.createElement("div");
      presetSec.className = "nsc-base-section";
      presetSec.innerHTML = `
        <div class="nsc-base-title">
          <span>左侧导航四分区配色预设</span>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <span id="nsc-nt-status-text" style="font-size:11.5px;font-weight:600;color:var(--nsc-muted);">${nt.enabled ? "已启用自定义" : "跟随主题默认"}</span>
            <button type="button" class="nsc-switch ${nt.enabled ? "is-on" : ""}" id="nsc-nt-enable-sw" aria-pressed="${nt.enabled ? "true" : "false"}" title="启用或关闭导航四区自定义配色"><span class="nsc-switch-knob"></span></button>
          </div>
        </div>
        <div class="nsc-base-sub">对应左侧栏「浏览 / 消息 / 版块 / 站务」四大分割块，一键套用预设或下方逐项微调。</div>
        <div class="nsc-base-theme-grid" id="nsc-nt-preset-grid"></div>
      `;
      presetSec.querySelector("#nsc-nt-enable-sw").addEventListener("click", () => {
        nt.enabled = !nt.enabled;
        commitNavTune(true);
      });
      const presetGrid = presetSec.querySelector("#nsc-nt-preset-grid");
      NAV_TUNING_PRESETS.forEach((p) => {
        const isAct = nt.enabled && nt.presetId === p.id;
        const c = p.colors;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "nsc-base-theme-card" + (isAct ? " is-active" : "");
        card.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(p.name)}</span>
            ${isAct ? `<span class="nsc-badge-read" style="color:var(--nsc-accent);border-color:var(--nsc-accent);">当前</span>` : ""}
          </div>
          <div style="font-size:11px;color:var(--nsc-muted);line-height:1.4;">${escHtml(p.desc)}</div>
          <div class="nsc-base-swatch-row">
            <span class="nsc-base-swatch" style="background:${escHtml(c.browseFg)};" title="浏览区"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(c.msgFg)};" title="消息区"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(c.boardFg)};" title="版块区"></span>
            <span class="nsc-base-swatch" style="background:${escHtml(c.adminFg)};" title="站务区"></span>
          </div>
        `;
        card.addEventListener("click", () => {
          if (p.id === "default") {
            Object.assign(nt, p.colors, { presetId: "default", enabled: false });
          } else {
            Object.assign(nt, p.colors, { presetId: p.id, enabled: true });
          }
          commitNavTune(true);
        });
        presetGrid.appendChild(card);
      });
      body.appendChild(presetSec);

      const NT_FIELDS = [
        { key: "browseFg", label: "浏览区 · 文字图标" },
        { key: "browseActive", label: "浏览区 · 激活底色" },
        { key: "msgFg", label: "消息区 · 文字图标" },
        { key: "msgActive", label: "消息区 · 激活底色" },
        { key: "boardFg", label: "版块区 · 角标文字" },
        { key: "boardActive", label: "版块区 · 激活底色" },
        { key: "adminFg", label: "站务区 · 文字图标" },
      ];
      const customBox = document.createElement("div");
      customBox.className = "nsc-base-section";
      customBox.innerHTML = `
        <div class="nsc-base-title">
          <span>四分区逐项颜色微调</span>
          <button type="button" class="nsc-mini-btn" id="nsc-nt-reset">恢复默认配色</button>
        </div>
        <div class="nsc-base-sub">调节任意颜色将自动启用自定义配色并实时同步到左侧导航栏。</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:8px;">
          ${NT_FIELDS.map((f) => {
            const hex = normalizeHexColor(nt[f.key], "#007aff");
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;border:1px solid var(--nsc-border);background:var(--nsc-hover);cursor:pointer;">
                <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">${escHtml(f.label)}</span>
                <span style="display:inline-flex;align-items:center;gap:6px;">
                  <span data-nt-hex="${escHtml(f.key)}" style="font-size:11px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--nsc-muted);font-variant-numeric:tabular-nums;">${escHtml(hex.toUpperCase())}</span>
                  <input type="color" data-nt-key="${escHtml(f.key)}" value="${escHtml(hex)}" style="width:26px;height:22px;padding:0;border:1px solid var(--nsc-border);border-radius:5px;background:transparent;cursor:pointer;" />
                </span>
              </label>
            `;
          }).join("")}
        </div>
      `;
      customBox.querySelector("#nsc-nt-reset").addEventListener("click", () => {
        Object.assign(nt, NAV_TUNING_PRESETS[0].colors, { presetId: "default", enabled: false });
        commitNavTune(true);
      });
      customBox.querySelectorAll("input[data-nt-key]").forEach((inp) => {
        const key = inp.dataset.ntKey;
        const hexSpan = customBox.querySelector(`[data-nt-hex="${key}"]`);
        const onPick = () => {
          const val = normalizeHexColor(inp.value, "#007aff");
          nt[key] = val;
          nt.enabled = true;
          nt.presetId = "custom";
          if (hexSpan) hexSpan.textContent = val.toUpperCase();
          const sw = presetSec.querySelector("#nsc-nt-enable-sw");
          if (sw) {
            sw.classList.add("is-on");
            sw.setAttribute("aria-pressed", "true");
          }
          const statusEl = presetSec.querySelector("#nsc-nt-status-text");
          if (statusEl) statusEl.textContent = "已启用自定义";
          if (presetGrid) {
            presetGrid.querySelectorAll(".nsc-base-theme-card.is-active").forEach((cardEl) => {
              cardEl.classList.remove("is-active");
            });
            presetGrid.querySelectorAll(".nsc-badge-read").forEach((badgeEl) => {
              if (badgeEl.textContent.trim() === "当前") badgeEl.remove();
            });
          }
          commitNavTune(false);
        };
        inp.addEventListener("input", onPick);
        inp.addEventListener("change", onPick);
      });
      body.appendChild(customBox);

      const dotBox = document.createElement("div");
      dotBox.className = "nsc-base-section";
      dotBox.innerHTML = `
        <div class="nsc-base-title">
          <span>未读提示圆点风格（帖子列表 & 通知中心）</span>
        </div>
        <div class="nsc-base-sub">默认随三套外观自动适配（暗黑模式下默认启用清透青蓝微光），也可指定专属点缀色。</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div class="nsc-ns-switch" id="nsc-nt-dot-seg">
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "auto" ? "is-active" : ""}" data-dot-mode="auto">随主题默认</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "cyan" ? "is-active" : ""}" data-dot-mode="cyan">青蓝微光</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "emerald" ? "is-active" : ""}" data-dot-mode="emerald">翡翠荧光</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "coral" ? "is-active" : ""}" data-dot-mode="coral">珊瑚红</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "amber" ? "is-active" : ""}" data-dot-mode="amber">琥珀金</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "violet" ? "is-active" : ""}" data-dot-mode="violet">极光紫</button>
            <button type="button" class="nsc-ns-switch-item ${nt.unreadDotColor === "custom" ? "is-active" : ""}" data-dot-mode="custom">自定义</button>
          </div>
          ${nt.unreadDotColor === "custom" ? `<input type="color" id="nsc-nt-dot-picker" value="${escHtml(nt.unreadDotCustom || "#38bdf8")}" style="width:28px;height:24px;padding:0;border:1px solid var(--nsc-border);border-radius:5px;background:transparent;cursor:pointer;" />` : ""}
        </div>
      `;
      dotBox.querySelectorAll("[data-dot-mode]").forEach((b) => {
        b.addEventListener("click", () => {
          nt.unreadDotColor = b.dataset.dotMode || "auto";
          commitNavTune(true);
        });
      });
      dotBox.querySelector("#nsc-nt-dot-picker")?.addEventListener("input", (e) => {
        nt.unreadDotCustom = normalizeHexColor(e.target.value, "#38bdf8");
        commitNavTune(false);
      });
      body.appendChild(dotBox);
    }

    function renderSkinSection(body) {
      const intro = document.createElement("div");
      intro.className = "nsc-base-section";
      intro.innerHTML = `
        <div class="nsc-base-title">
          <span>四分区背景皮肤与透明度调节</span>
          <button type="button" class="nsc-mini-btn" id="nsc-skin-clear-all">一键还原默认磨砂</button>
        </div>
        <div class="nsc-base-sub">为四分区设置图片 URL 或本地图并调节透明度与模糊度。</div>
      `;
      intro.querySelector("#nsc-skin-clear-all").addEventListener("click", async () => {
        if (typeof deletePaneSkinLocalImage === "function") {
          await Promise.all(PANE_SKIN_SPECS.map((s) => deletePaneSkinLocalImage(s.id)));
        }
        state.paneSkins = {};
        saveJson(LS.PANE_SKINS, state.paneSkins);
        applyPaneSkinsToDom();
        renderBaseModalIfOpen();
      });
      body.appendChild(intro);

      const grid = document.createElement("div");
      grid.className = "nsc-base-grid-2";

      for (const spec of PANE_SKIN_SPECS) {
        const cfg = state.paneSkins[spec.id] || {};
        const opVal = Math.round(Math.min(1, Math.max(0, Number(cfg.opacity ?? 0.25))) * 100);
        const blurVal = Math.min(24, Math.max(0, Number(cfg.blur ?? 0)));
        const fitVal = cfg.fit || "cover";

        const card = document.createElement("div");
        card.className = "nsc-base-section";
        card.style.marginBottom = "0";
        const urlPlaceholder = cfg.hasLocalImg
          ? "已使用本地图片 (IndexedDB)，可输入 URL 覆盖或点清除"
          : "输入背景图 URL（支持图床直链）...";
        card.innerHTML = `
          <div class="nsc-base-title">
            <span>${escHtml(spec.label)}</span>
            <span class="nsc-badge-read" title="推荐图片尺寸与比例">${escHtml(spec.ratio)} · ${escHtml(spec.recSize)}</span>
          </div>
          <div style="display:flex;gap:5px;align-items:center;">
            <input type="text" class="nsc-search-input nsc-skin-url" placeholder="${escHtml(urlPlaceholder)}" value="${escHtml(cfg.hasLocalImg ? "" : (cfg.url || ""))}" style="flex:1;height:27px;" />
            <button type="button" class="nsc-mini-btn nsc-skin-pick">本地图</button>
            <button type="button" class="nsc-mini-btn nsc-skin-clear">清除</button>
            <input type="file" accept="image/*" class="nsc-skin-file" style="display:none;" />
          </div>
          <div class="nsc-base-ctrl-row" style="margin-top:8px;">
            <label>填充方式</label>
            <div class="nsc-ns-switch">
              <button type="button" class="nsc-ns-switch-item ${fitVal === "cover" ? "is-active" : ""}" data-fit="cover">铺满</button>
              <button type="button" class="nsc-ns-switch-item ${fitVal === "contain" ? "is-active" : ""}" data-fit="contain">完整</button>
              <button type="button" class="nsc-ns-switch-item ${fitVal === "repeat" ? "is-active" : ""}" data-fit="repeat">平铺</button>
            </div>
            <span class="nsc-base-val"></span>
          </div>
        `;

        const updatePaneSkin = (patch, rerender = false) => {
          state.paneSkins[spec.id] = { opacity: 0.25, blur: 0, fit: "cover", ...(state.paneSkins[spec.id] || {}), ...patch };
          saveJson(LS.PANE_SKINS, state.paneSkins);
          applyPaneSkinsToDom();
          if (rerender) renderBaseModalIfOpen();
        };

        const urlInp = card.querySelector(".nsc-skin-url");
        urlInp.addEventListener("change", async () => {
          if (typeof deletePaneSkinLocalImage === "function") {
            await deletePaneSkinLocalImage(spec.id);
          }
          updatePaneSkin({ url: urlInp.value.trim(), hasLocalImg: false });
        });

        const fileInp = card.querySelector(".nsc-skin-file");
        card.querySelector(".nsc-skin-pick").addEventListener("click", () => fileInp.click());
        fileInp.addEventListener("change", () => {
          const f = fileInp.files && fileInp.files[0];
          fileInp.value = "";
          if (!f) return;
          if (f.size > 3 * 1024 * 1024) {
            urlInp.value = "";
            urlInp.placeholder = "图片超过 3MB，建议压缩后重试或粘贴图床直链";
            return;
          }
          const reader = new FileReader();
          reader.onload = async () => {
            if (typeof reader.result === "string") {
              let savedOk = true;
              if (typeof savePaneSkinLocalImage === "function") {
                savedOk = await savePaneSkinLocalImage(spec.id, reader.result);
              }
              if (!savedOk) {
                urlInp.placeholder = "本地 IndexedDB 写入失败，请重试或改用图床链接";
                return;
              }
              const cur = state.paneSkins[spec.id] || {};
              state.paneSkins[spec.id] = {
                hasLocalImg: true,
                url: "",
                opacity: cur.opacity ?? 0.25,
                blur: cur.blur ?? 0,
                fit: cur.fit || "cover",
              };
              saveJson(LS.PANE_SKINS, state.paneSkins);
              applyPaneSkinsToDom();
              renderBaseModalIfOpen();
            }
          };
          reader.readAsDataURL(f);
        });

        card.querySelector(".nsc-skin-clear").addEventListener("click", async () => {
          if (typeof deletePaneSkinLocalImage === "function") {
            await deletePaneSkinLocalImage(spec.id);
          }
          delete state.paneSkins[spec.id];
          saveJson(LS.PANE_SKINS, state.paneSkins);
          applyPaneSkinsToDom();
          renderBaseModalIfOpen();
        });

        card.querySelectorAll("[data-fit]").forEach((fb) => {
          fb.addEventListener("click", () => {
            updatePaneSkin({ fit: fb.dataset.fit }, true);
          });
        });

        card.appendChild(
          buildRangeControl({
            label: "图片透明度",
            min: 0,
            max: 100,
            step: 2,
            value: opVal,
            unit: "%",
            onLive: (v) => {
              state.paneSkins[spec.id] = { ...(state.paneSkins[spec.id] || {}), opacity: v / 100 };
              applyPaneSkinsToDom();
            },
            onCommit: (v) => updatePaneSkin({ opacity: v / 100 }),
          })
        );

        card.appendChild(
          buildRangeControl({
            label: "背景模糊度",
            min: 0,
            max: 24,
            step: 1,
            value: blurVal,
            unit: "px",
            onLive: (v) => {
              state.paneSkins[spec.id] = { ...(state.paneSkins[spec.id] || {}), blur: v };
              applyPaneSkinsToDom();
            },
            onCommit: (v) => updatePaneSkin({ blur: v }),
          })
        );

        grid.appendChild(card);
      }
      body.appendChild(grid);
    }

    function renderLayoutSection(body) {
      const rightItems = getOrderedRightTabs(true);
      body.appendChild(
        buildOrderedListCard({
          title: "右侧栏标签顺序与显隐控制",
          subtitle: "调整右侧栏页签顺序或隐藏暂不需要的面板（至少保留一项）。",
          items: rightItems,
          minVisible: 1,
          onChange: (cfg) => {
            state.rightConfig = cfg;
            saveJson(LS.RIGHT_CONFIG, cfg);
            renderRightTabs();
            renderRightBody();
            renderBaseModalIfOpen();
          },
          onReset: () => {
            state.rightConfig = { order: [], hidden: [] };
            saveJson(LS.RIGHT_CONFIG, state.rightConfig);
            renderRightTabs();
            renderRightBody();
            renderBaseModalIfOpen();
          },
        })
      );

      const navItems = getOrderedChannels(true);
      body.appendChild(
        buildOrderedListCard({
          title: "左侧导航功能顺序与显隐控制",
          subtitle: "调整左侧导航版块顺序或隐藏不常用入口（「首页」必留）。",
          items: navItems,
          protectedIds: ["home"],
          minVisible: 1,
          onChange: (cfg) => {
            state.navConfig = cfg;
            saveJson(LS.NAV_CONFIG, cfg);
            renderLeftNav();
            renderBaseModalIfOpen();
          },
          onReset: () => {
            state.navConfig = { order: [], hidden: [] };
            saveJson(LS.NAV_CONFIG, state.navConfig);
            renderLeftNav();
            renderBaseModalIfOpen();
          },
        })
      );
    }

    let _rulesFilterQuery = "";
    let _rulesScanStatus = "";

    function renderRulesSection(body) {
      if (typeof ensurePresetRulePostsInit === "function") ensurePresetRulePostsInit();
      const rulePosts = Array.isArray(state.rulePosts) ? state.rulePosts : [];
      const ruleBox = document.createElement("div");
      ruleBox.className = "nsc-base-section";
      ruleBox.innerHTML = `
        <div class="nsc-base-title">
          <span>版规与管理层重要帖（共 ${rulePosts.length} 篇）</span>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button type="button" class="nsc-mac-btn primary" id="nsc-rule-smart-scan" style="height:26px;font-size:11.5px;">智能收纳管理帖</button>
            <button type="button" class="nsc-mini-btn" id="nsc-rule-restore-presets" style="height:26px;">恢复官方预置</button>
          </div>
        </div>
        <div class="nsc-base-sub">预置核心站规，支持一键扫描管理层帖或粘贴链接手动收纳。</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <input type="text" id="nsc-rule-url-input" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="粘贴帖子链接或 ID，如 https://www.nodeseek.com/post-2-1" style="flex:2;min-width:210px;height:28px;" />
          <input type="text" id="nsc-rule-title-input" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="自定义标题（留空自动抓取）" style="flex:1;min-width:130px;height:28px;" />
          <button type="button" class="nsc-mac-btn" id="nsc-rule-add-btn" style="height:28px;">添加</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <input type="text" id="nsc-rule-filter-input" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="筛选已收纳版规标题、作者或版块..." value="${escHtml(_rulesFilterQuery)}" style="flex:1;height:26px;font-size:11.5px;" />
          ${_rulesScanStatus ? `<span id="nsc-rule-scan-msg" style="font-size:11px;color:var(--nsc-accent);flex:0 0 auto;">${escHtml(_rulesScanStatus)}</span>` : ""}
        </div>
        <div id="nsc-rule-err" style="display:none;font-size:11.5px;color:#ff3b30;margin-bottom:8px;"></div>
        <div class="nsc-base-order-list" id="nsc-rule-list"></div>
      `;

      const urlInput = ruleBox.querySelector("#nsc-rule-url-input");
      const titleInput = ruleBox.querySelector("#nsc-rule-title-input");
      const addBtn = ruleBox.querySelector("#nsc-rule-add-btn");
      const errEl = ruleBox.querySelector("#nsc-rule-err");
      const filterInput = ruleBox.querySelector("#nsc-rule-filter-input");
      const ruleListEl = ruleBox.querySelector("#nsc-rule-list");

      const scanBtn = ruleBox.querySelector("#nsc-rule-smart-scan");
      scanBtn.addEventListener("click", async () => {
        if (typeof scanSmartRulePosts !== "function") return;
        scanBtn.disabled = true;
        scanBtn.textContent = "扫描中...";
        try {
          const added = await scanSmartRulePosts({ fetchRemote: true });
          _rulesScanStatus = added.length > 0 ? `已智能收纳 ${added.length} 篇新帖` : "已是最新，暂无新增管理层帖子";
        } catch (_) {
          _rulesScanStatus = "扫描部分失败，请稍后重试";
        }
        renderBaseModalIfOpen();
      });

      ruleBox.querySelector("#nsc-rule-restore-presets").addEventListener("click", () => {
        if (typeof restorePresetRulePosts === "function") {
          const added = restorePresetRulePosts();
          _rulesScanStatus = added > 0 ? `已恢复 ${added} 篇官方预置版规` : "官方预置版规均已在列表中";
          renderBaseModalIfOpen();
        }
      });

      const submitRulePost = async () => {
        const raw = urlInput.value.trim();
        const customTitle = titleInput.value.trim();
        errEl.style.display = "none";
        errEl.textContent = "";
        if (!raw) {
          errEl.textContent = "请输入有效的帖子链接或帖子 ID";
          errEl.style.display = "block";
          return;
        }
        if (typeof addRulePostByInput !== "function") {
          errEl.textContent = "版规添加接口尚未就绪";
          errEl.style.display = "block";
          return;
        }
        addBtn.disabled = true;
        addBtn.textContent = "添加中...";
        urlInput.disabled = true;
        titleInput.disabled = true;
        try {
          await addRulePostByInput(raw, customTitle);
          _rulesScanStatus = "已添加至版规列表";
          renderBaseModalIfOpen();
        } catch (err) {
          addBtn.disabled = false;
          addBtn.textContent = "添加";
          urlInput.disabled = false;
          titleInput.disabled = false;
          errEl.textContent = (err && err.message) ? err.message : "添加失败，请检查链接或 ID";
          errEl.style.display = "block";
        }
      };

      addBtn.addEventListener("click", submitRulePost);
      [urlInput, titleInput].forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submitRulePost();
          }
        });
      });

      const renderFilteredRuleRows = () => {
        const kw = _rulesFilterQuery.trim().toLowerCase();
        const visible = rulePosts.filter((item) => {
          if (!kw) return true;
          const hay = `${item.title || ""} ${item.author || ""} ${item.category || ""} ${item.tag || ""} ${item.postId || ""}`.toLowerCase();
          return hay.includes(kw);
        });
        ruleListEl.innerHTML = "";
        if (visible.length === 0) {
          ruleListEl.innerHTML = `<div style="font-size:11.5px;color:var(--nsc-muted);padding:8px 2px;">${rulePosts.length === 0 ? "暂无收纳的版规帖子，可点击「恢复官方预置」或上方手动添加。" : "没有匹配的版规帖子"}</div>`;
          return;
        }
        visible.forEach((item) => {
          const pid = String((item && item.postId) || "").trim();
          const title = String((item && item.title) || `版规帖 #${pid}`).trim();
          const category = String((item && item.category) || "").trim();
          const author = String((item && item.author) || "").trim();
          const tag = String((item && item.tag) || "").trim();
          const row = document.createElement("div");
          row.className = "nsc-base-order-row";
          row.innerHTML = `
            <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
              ${tag ? `<span class="nsc-compat-tag" style="color:var(--nsc-accent);border-color:var(--nsc-accent-soft);">${escHtml(tag)}</span>` : ""}
              <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;" class="nsc-rule-title-link" title="${escHtml(title)}">${escHtml(title)}</span>
              ${author ? `<span class="nsc-badge-read">${escHtml(author)}</span>` : ""}
              ${category ? `<span class="nsc-badge-read">${escHtml(category)}</span>` : ""}
              <span class="nsc-badge-read">#${escHtml(pid)}</span>
            </div>
            <div class="nsc-base-order-ops">
              <button type="button" class="nsc-mini-btn nsc-rule-open-btn">阅读</button>
              <button type="button" class="nsc-mini-btn nsc-rule-del-btn" style="color:#ff3b30;">移除</button>
            </div>
          `;
          const openRule = () => {
            const bd = document.getElementById("nsc-base-backdrop");
            if (bd) bd.classList.remove("is-open");
            if (typeof openPostInChat === "function") openPostInChat(item);
          };
          row.querySelector(".nsc-rule-open-btn").addEventListener("click", openRule);
          row.querySelector(".nsc-rule-title-link").addEventListener("click", openRule);
          row.querySelector(".nsc-rule-del-btn").addEventListener("click", () => {
            if (typeof toggleRulePost === "function") toggleRulePost(item);
            renderBaseModalIfOpen();
          });
          ruleListEl.appendChild(row);
        });
      };

      filterInput.addEventListener("input", () => {
        _rulesFilterQuery = filterInput.value;
        renderFilteredRuleRows();
      });
      renderFilteredRuleRows();
      body.appendChild(ruleBox);
    }

    function renderChatAndComposerSection(body) {
      const ui = ensureUiPresets();
      const lc = ui.levelCustom;
      const presetBox = document.createElement("div");
      presetBox.className = "nsc-base-section";
      presetBox.innerHTML = `
        <div class="nsc-base-title">
          <span>功能区样式预设与自定义组合</span>
          <button type="button" class="nsc-mini-btn" id="nsc-ui-presets-reset">恢复默认样式</button>
        </div>
        <div class="nsc-base-sub">统一调整等级卡片视觉风格与排行榜布局，改动实时生效。</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">等级与数据卡片风格</span>
          <div class="nsc-ns-switch" id="nsc-ui-kpi-style-seg">
            <button type="button" class="nsc-ns-switch-item ${ui.levelStyle === "minimal" ? "is-active" : ""}" data-kpi-style="minimal">极简</button>
            <button type="button" class="nsc-ns-switch-item ${ui.levelStyle === "card" ? "is-active" : ""}" data-kpi-style="card">卡片</button>
            <button type="button" class="nsc-ns-switch-item ${ui.levelStyle === "glass" ? "is-active" : ""}" data-kpi-style="glass">玻璃</button>
            <button type="button" class="nsc-ns-switch-item ${ui.levelStyle === "neon" ? "is-active" : ""}" data-kpi-style="neon">霓虹</button>
          </div>
        </div>
        <div id="nsc-ui-kpi-custom-host"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px dashed var(--nsc-border);">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">排行榜布局预设（签到榜 / 星辰互动榜）</span>
          <div class="nsc-ns-switch" id="nsc-ui-board-layout-seg">
            <button type="button" class="nsc-ns-switch-item ${ui.boardLayout === "center" ? "is-active" : ""}" data-board-layout="center">居中榜单</button>
            <button type="button" class="nsc-ns-switch-item ${ui.boardLayout === "compact" ? "is-active" : ""}" data-board-layout="compact">紧凑列表</button>
            <button type="button" class="nsc-ns-switch-item ${ui.boardLayout === "grid" ? "is-active" : ""}" data-board-layout="grid">双栏卡片</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px dashed var(--nsc-border);">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">系统通知帖子标题颜色</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="nsc-ns-switch" id="nsc-ui-sn-color-seg">
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "text" ? "is-active" : ""}" data-sn-color="text">跟随正文</button>
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "accent" ? "is-active" : ""}" data-sn-color="accent">主题强调</button>
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "emerald" ? "is-active" : ""}" data-sn-color="emerald">翡翠绿</button>
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "amber" ? "is-active" : ""}" data-sn-color="amber">琥珀橙</button>
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "indigo" ? "is-active" : ""}" data-sn-color="indigo">靛蓝</button>
              <button type="button" class="nsc-ns-switch-item ${ui.sysNoticeTitleColor === "custom" ? "is-active" : ""}" data-sn-color="custom">自定义</button>
            </div>
            ${ui.sysNoticeTitleColor === "custom" ? `<input type="color" id="nsc-ui-sn-custom-picker" value="${escHtml(ui.sysNoticeTitleCustomColor || "#007aff")}" style="width:26px;height:24px;padding:0;border:1px solid var(--nsc-border);border-radius:5px;background:transparent;cursor:pointer;" />` : ""}
          </div>
        </div>
      `;

      const commitUiPresets = (rerenderModal = true) => {
        saveJson(LS.UI_PRESETS, state.uiPresets);
        if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        if (rerenderModal) renderBaseModalIfOpen();
      };

      const customHost = presetBox.querySelector("#nsc-ui-kpi-custom-host");
      customHost.appendChild(buildRangeControl({
        label: "卡片圆角",
        min: 0, max: 20, step: 1, value: Number(lc.radius ?? 10), unit: "px",
        onLive: (v) => {
          lc.radius = v;
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
        },
        onCommit: (v) => {
          lc.radius = v;
          commitUiPresets(false);
        },
      }));

      const extraRows = document.createElement("div");
      extraRows.style.cssText = "display:flex;flex-direction:column;gap:8px;margin-top:9px;";
      extraRows.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:11.5px;color:var(--nsc-muted);">内容对齐</span>
          <div class="nsc-ns-switch" id="nsc-ui-kpi-align-seg">
            <button type="button" class="nsc-ns-switch-item ${lc.align !== "left" ? "is-active" : ""}" data-kpi-align="center">居中</button>
            <button type="button" class="nsc-ns-switch-item ${lc.align === "left" ? "is-active" : ""}" data-kpi-align="left">居左</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:11.5px;color:var(--nsc-muted);">进度条样式</span>
          <div class="nsc-ns-switch" id="nsc-ui-kpi-bar-seg">
            <button type="button" class="nsc-ns-switch-item ${lc.barStyle !== "gradient" ? "is-active" : ""}" data-kpi-bar="solid">纯色</button>
            <button type="button" class="nsc-ns-switch-item ${lc.barStyle === "gradient" ? "is-active" : ""}" data-kpi-bar="gradient">渐变</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-switch ${lc.showIcon !== false ? "is-on" : ""}" id="nsc-ui-kpi-icon-sw" aria-pressed="${lc.showIcon !== false ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
            <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">显示图标</span>
          </div>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-switch ${lc.topBar !== false ? "is-on" : ""}" id="nsc-ui-kpi-topbar-sw" aria-pressed="${lc.topBar !== false ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
            <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">顶部色条</span>
          </div>
        </div>
      `;
      customHost.appendChild(extraRows);

      presetBox.querySelector("#nsc-ui-presets-reset").addEventListener("click", () => {
        ui.levelStyle = "card";
        ui.levelCustom = { ...DEFAULT_LEVEL_CUSTOM };
        ui.boardLayout = "center";
        ui.sysNoticeTitleColor = "text";
        ui.sysNoticeTitleCustomColor = "#007aff";
        commitUiPresets(true);
      });

      presetBox.querySelectorAll("[data-kpi-style]").forEach((btn) => {
        btn.addEventListener("click", () => {
          ui.levelStyle = btn.dataset.kpiStyle || "card";
          commitUiPresets(true);
        });
      });

      presetBox.querySelectorAll("[data-kpi-align]").forEach((btn) => {
        btn.addEventListener("click", () => {
          lc.align = btn.dataset.kpiAlign === "left" ? "left" : "center";
          commitUiPresets(true);
        });
      });

      presetBox.querySelectorAll("[data-kpi-bar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          lc.barStyle = btn.dataset.kpiBar === "gradient" ? "gradient" : "solid";
          commitUiPresets(true);
        });
      });

      presetBox.querySelector("#nsc-ui-kpi-icon-sw").addEventListener("click", () => {
        lc.showIcon = lc.showIcon === false;
        commitUiPresets(true);
      });

      presetBox.querySelector("#nsc-ui-kpi-topbar-sw").addEventListener("click", () => {
        lc.topBar = lc.topBar === false;
        commitUiPresets(true);
      });

      presetBox.querySelectorAll("[data-board-layout]").forEach((btn) => {
        btn.addEventListener("click", () => {
          ui.boardLayout = btn.dataset.boardLayout || "center";
          commitUiPresets(true);
        });
      });

      presetBox.querySelectorAll("[data-sn-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          ui.sysNoticeTitleColor = btn.dataset.snColor || "text";
          commitUiPresets(true);
        });
      });
      presetBox.querySelector("#nsc-ui-sn-custom-picker")?.addEventListener("input", (e) => {
        ui.sysNoticeTitleCustomColor = normalizeHexColor(e.target.value, "#007aff");
        commitUiPresets(false);
      });

      body.appendChild(presetBox);

      const p = state.chatPrefs || { lineHeight: 1.55, msgGap: 12, imgMaxW: 480, imgMaxH: 320 };
      const typoBox = document.createElement("div");
      typoBox.className = "nsc-base-section";
      typoBox.innerHTML = `
        <div class="nsc-base-title">
          <span>聊天区排版与图片尺寸</span>
          <button type="button" class="nsc-mini-btn" id="nsc-chat-pref-reset">恢复默认</button>
        </div>
        <div class="nsc-base-sub">实时调整聊天消息行高、间距及普通图片显示尺寸上限。</div>
      `;
      typoBox.querySelector("#nsc-chat-pref-reset").addEventListener("click", () => {
        state.chatPrefs = { lineHeight: 1.55, msgGap: 12, imgMaxW: 480, imgMaxH: 320 };
        saveJson(LS.CHAT_PREFS, state.chatPrefs);
        applyChatPrefsToDom();
        renderBaseModalIfOpen();
      });

      const commitPref = (patch) => {
        state.chatPrefs = { ...state.chatPrefs, ...patch };
        saveJson(LS.CHAT_PREFS, state.chatPrefs);
        applyChatPrefsToDom();
      };

      typoBox.appendChild(buildRangeControl({
        label: "正文行间距",
        min: 1.25, max: 2.0, step: 0.05, value: Number(p.lineHeight || 1.55),
        onLive: (v) => { state.chatPrefs.lineHeight = v; applyChatPrefsToDom(); },
        onCommit: (v) => commitPref({ lineHeight: v }),
      }));
      typoBox.appendChild(buildRangeControl({
        label: "消息间距",
        min: 4, max: 24, step: 1, value: Number(p.msgGap || 12), unit: "px",
        onLive: (v) => { state.chatPrefs.msgGap = v; applyChatPrefsToDom(); },
        onCommit: (v) => commitPref({ msgGap: v }),
      }));
      typoBox.appendChild(buildRangeControl({
        label: "图片最大宽",
        min: 260, max: 700, step: 20, value: Number(p.imgMaxW || 480), unit: "px",
        onLive: (v) => { state.chatPrefs.imgMaxW = v; applyChatPrefsToDom(); },
        onCommit: (v) => commitPref({ imgMaxW: v }),
      }));
      typoBox.appendChild(buildRangeControl({
        label: "图片最大高",
        min: 180, max: 640, step: 20, value: Number(p.imgMaxH || 320), unit: "px",
        onLive: (v) => { state.chatPrefs.imgMaxH = v; applyChatPrefsToDom(); },
        onCommit: (v) => commitPref({ imgMaxH: v }),
      }));
      body.appendChild(typoBox);

      const stkBox = document.createElement("div");
      stkBox.className = "nsc-base-section";
      stkBox.innerHTML = `
        <div class="nsc-base-title">
          <span>回复区自定义表情分组</span>
          <span class="nsc-badge-read">共 ${state.customStickers.length} 个自定义分组</span>
        </div>
        <div class="nsc-base-sub">自定义表情分组会自动同步至发帖、编辑与回复表情面板。</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <input type="text" id="nsc-stk-grp-name" class="nsc-search-input" placeholder="分组名称（如：常用梗图）" style="flex:1;min-width:140px;height:27px;" />
          <input type="text" id="nsc-stk-item-name" class="nsc-search-input" placeholder="表情名称（可选）" style="width:120px;height:27px;" />
          <input type="text" id="nsc-stk-item-url" class="nsc-search-input" placeholder="粘贴图片 URL（https://...）" style="flex:2;min-width:190px;height:27px;" />
          <button type="button" class="nsc-send-btn" id="nsc-stk-add-btn" style="height:27px;">添加表情</button>
        </div>
        <div id="nsc-stk-list"></div>
      `;
      stkBox.querySelector("#nsc-stk-add-btn").addEventListener("click", () => {
        const gLabel = stkBox.querySelector("#nsc-stk-grp-name").value.trim() || "自定义表情";
        const iName = stkBox.querySelector("#nsc-stk-item-name").value.trim() || "sticker";
        const iUrl = stkBox.querySelector("#nsc-stk-item-url").value.trim();
        if (!/^https?:\/\//i.test(iUrl)) return;
        let grp = state.customStickers.find((g) => g.label === gLabel);
        if (!grp) {
          grp = { id: `custom_${Date.now().toString(36)}`, label: gLabel, items: [] };
          state.customStickers.push(grp);
        }
        grp.items.push({ name: iName, url: iUrl });
        saveJson(LS.CUSTOM_STICKERS, state.customStickers);
        if (typeof refreshAllUnifiedComposerStickers === "function") refreshAllUnifiedComposerStickers();
        renderBaseModalIfOpen();
      });

      const listEl = stkBox.querySelector("#nsc-stk-list");
      if (state.customStickers.length === 0) {
        listEl.innerHTML = `<div style="font-size:11.5px;color:var(--nsc-muted);">暂无自定义表情分组，可在上方输入分组名与图片 URL 添加。</div>`;
      } else {
        state.customStickers.forEach((grp, gIdx) => {
          const gRow = document.createElement("div");
          gRow.className = "nsc-base-section";
          gRow.style.cssText = "padding:8px 10px;margin-bottom:6px;background:var(--nsc-hover);";
          gRow.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <strong style="font-size:12px;">${escHtml(grp.label)} (${grp.items.length})</strong>
              <button type="button" class="nsc-mini-btn nsc-stk-del-grp" style="color:#ff3b30;">删除分组</button>
            </div>
            <div class="nsc-base-sticker-preview"></div>
          `;
          gRow.querySelector(".nsc-stk-del-grp").addEventListener("click", () => {
            state.customStickers.splice(gIdx, 1);
            saveJson(LS.CUSTOM_STICKERS, state.customStickers);
            if (typeof refreshAllUnifiedComposerStickers === "function") refreshAllUnifiedComposerStickers();
            renderBaseModalIfOpen();
          });
          const prevEl = gRow.querySelector(".nsc-base-sticker-preview");
          grp.items.forEach((it, iIdx) => {
            const chip = document.createElement("span");
            chip.className = "nsc-base-sticker-chip";
            chip.innerHTML = `<img src="${escHtml(it.url)}" alt="" /><span>${escHtml(it.name || "贴图")}</span><button type="button" style="border:none;background:transparent;color:var(--nsc-muted);cursor:pointer;padding:0 2px;">✕</button>`;
            chip.querySelector("button").addEventListener("click", () => {
              grp.items.splice(iIdx, 1);
              if (grp.items.length === 0) state.customStickers.splice(gIdx, 1);
              saveJson(LS.CUSTOM_STICKERS, state.customStickers);
              if (typeof refreshAllUnifiedComposerStickers === "function") refreshAllUnifiedComposerStickers();
              renderBaseModalIfOpen();
            });
            prevEl.appendChild(chip);
          });
          listEl.appendChild(gRow);
        });
      }
      body.appendChild(stkBox);

      const interBox = document.createElement("div");
      interBox.className = "nsc-base-section";
      const cachedCount = Object.keys(state.rulingCache || {}).length;
      interBox.innerHTML = `
        <div class="nsc-base-title">
          <span>外链跳转与名片管理记录</span>
        </div>
        <div class="nsc-base-sub">控制 /jump 外链确认弹窗及名片管理记录查询方式。</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">外链跳转提醒方式</span>
          <div class="nsc-ns-switch" id="nsc-jump-mode-seg">
            <button type="button" class="nsc-ns-switch-item ${state.jumpLinkMode === "modal" ? "is-active" : ""}" data-jmode="modal">页内二次确认</button>
            <button type="button" class="nsc-ns-switch-item ${state.jumpLinkMode === "direct" ? "is-active" : ""}" data-jmode="direct">直接跳转（免提醒）</button>
            <button type="button" class="nsc-ns-switch-item ${state.jumpLinkMode === "native" ? "is-active" : ""}" data-jmode="native">跟随原站</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-switch ${state.rulingAutoQuery ? "is-on" : ""}" id="nsc-ruling-auto-sw" aria-pressed="${state.rulingAutoQuery ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
            <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">点击头像打开名片时自动查询该用户管理记录</span>
          </div>
          <button type="button" class="nsc-mini-btn" id="nsc-ruling-clear-cache">清空记录缓存 (${cachedCount})</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px dashed var(--nsc-border);">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <button type="button" class="nsc-switch ${state.autoNativeOnDoubleCollapse ? "is-on" : ""}" id="nsc-auto-native-collapse-sw" aria-pressed="${state.autoNativeOnDoubleCollapse ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:600;color:var(--nsc-text);">左栏双收缩联动原版阅读</div>
              <div style="font-size:11px;color:var(--nsc-muted);margin-top:1px;">当左侧导航与列表栏均收缩且正在看帖时，自动切为原版帖子视图</div>
            </div>
          </div>
        </div>
      `;
      interBox.querySelectorAll("[data-jmode]").forEach((b) => {
        b.addEventListener("click", () => {
          state.jumpLinkMode = b.dataset.jmode || "modal";
          safeSetLs(LS.JUMP_MODE, state.jumpLinkMode);
          renderBaseModalIfOpen();
        });
      });
      interBox.querySelector("#nsc-ruling-auto-sw").addEventListener("click", () => {
        state.rulingAutoQuery = !state.rulingAutoQuery;
        safeSetLs(LS.RULING_AUTO, state.rulingAutoQuery ? "1" : "0");
        renderBaseModalIfOpen();
      });
      interBox.querySelector("#nsc-ruling-clear-cache").addEventListener("click", () => {
        state.rulingCache = {};
        saveJson(LS.RULING_CACHE, {});
        renderBaseModalIfOpen();
      });
      interBox.querySelector("#nsc-auto-native-collapse-sw").addEventListener("click", () => {
        state.autoNativeOnDoubleCollapse = !state.autoNativeOnDoubleCollapse;
        safeSetLs(LS.AUTO_NATIVE_ON_COLLAPSE, state.autoNativeOnDoubleCollapse ? "1" : "0");
        renderBaseModalIfOpen();
      });
      body.appendChild(interBox);
    }

    function renderExtSection(body) {
      const notes = getStyleNotes();
      if (notes.length > 0 && !notes.some((n) => n.id === selectedExtId)) {
        selectedExtId = notes[0].id;
      }
      const cur = notes.find((n) => n.id === selectedExtId) || null;

      const intro = document.createElement("div");
      intro.className = "nsc-base-section";
      intro.innerHTML = `
        <div class="nsc-base-title">
          <span>原版论坛扩展样式备忘录（自定义 style 预设与引导）</span>
          <div style="display:inline-flex;gap:6px;">
            <button type="button" class="nsc-mini-btn" id="nsc-ext-new">+ 新建备忘</button>
            <button type="button" class="nsc-mini-btn" id="nsc-ext-restore">恢复默认预设</button>
          </div>
        </div>
        <div class="nsc-base-sub">收藏并一键复制原版论坛「论坛扩展 → 自定义 style」CSS 代码（受等级限制）。</div>
        <div id="nsc-ext-tabs" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"></div>
      `;

      intro.querySelector("#nsc-ext-new").addEventListener("click", () => {
        const nid = `memo_${Date.now().toString(36)}`;
        notes.push({
          id: nid,
          title: `自定义扩展 #${notes.length + 1}`,
          note: "",
          code: "/* 在此粘贴原版论坛自定义 CSS 代码 */\n",
        });
        state.customStyleNotes = notes;
        selectedExtId = nid;
        showExtGuideBox = false;
        saveJson(LS.CUSTOM_STYLE_NOTES, notes);
        renderBaseModalIfOpen();
      });

      intro.querySelector("#nsc-ext-restore").addEventListener("click", () => {
        const preset = DEFAULT_STYLE_PRESETS[0];
        const idx = notes.findIndex((n) => n.id === preset.id);
        if (idx >= 0) notes[idx] = { ...preset };
        else notes.unshift({ ...preset });
        state.customStyleNotes = notes;
        selectedExtId = preset.id;
        showExtGuideBox = false;
        saveJson(LS.CUSTOM_STYLE_NOTES, notes);
        renderBaseModalIfOpen();
      });

      const tabsEl = intro.querySelector("#nsc-ext-tabs");
      if (notes.length === 0) {
        tabsEl.innerHTML = `<span style="font-size:11.5px;color:var(--nsc-muted);">暂无扩展备忘，点击右上角「+ 新建备忘」或「恢复默认预设」。</span>`;
      } else {
        notes.forEach((n) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-mac-btn" + (cur && cur.id === n.id ? " primary" : "");
          b.style.cssText = "height:26px;font-size:11.5px;";
          b.textContent = n.title || "未命名扩展";
          b.addEventListener("click", () => {
            selectedExtId = n.id;
            showExtGuideBox = false;
            renderBaseModalIfOpen();
          });
          tabsEl.appendChild(b);
        });
      }
      body.appendChild(intro);

      if (!cur) return;

      const edBox = document.createElement("div");
      edBox.className = "nsc-base-section";
      edBox.innerHTML = `
        <div class="nsc-base-title">
          <input type="text" id="nsc-ext-title" class="nsc-search-input" value="${escHtml(cur.title || "")}" placeholder="扩展名称..." style="flex:1;max-width:360px;height:28px;font-weight:600;" />
          <div style="display:inline-flex;gap:6px;">
            <button type="button" class="nsc-mini-btn" id="nsc-ext-save">保存备忘</button>
            <button type="button" class="nsc-mini-btn" id="nsc-ext-del" style="color:#ff3b30;">删除</button>
            <button type="button" class="nsc-send-btn" id="nsc-ext-apply" style="height:26px;">复制并前往配置</button>
          </div>
        </div>
        ${cur.note ? `<div class="nsc-base-sub">${escHtml(cur.note)}</div>` : ""}
        <div id="nsc-ext-guide-slot"></div>
        <textarea id="nsc-ext-code" class="nsc-ext-code" spellcheck="false" placeholder="在此编写或粘贴自定义 CSS..."></textarea>
        <div id="nsc-ext-msg" style="font-size:11.5px;color:var(--nsc-muted);margin-top:6px;">提示：保存后将持久化至本地备忘录，点击「复制并前往配置」一键复制代码并引导跳转至设置页。</div>
      `;

      const titleInp = edBox.querySelector("#nsc-ext-title");
      const codeTa = edBox.querySelector("#nsc-ext-code");
      const msgEl = edBox.querySelector("#nsc-ext-msg");
      const guideSlot = edBox.querySelector("#nsc-ext-guide-slot");
      codeTa.value = cur.code || "";

      const renderGuide = () => {
        if (!showExtGuideBox) {
          guideSlot.innerHTML = "";
          return;
        }
        guideSlot.innerHTML = `
          <div class="nsc-ext-guide-box">
            <div style="font-weight:700;margin-bottom:4px;">CSS 代码已复制到剪贴板</div>
            <div>请点击下方确认按钮进入个人设置，在左侧选择「<strong>论坛扩展</strong>」，将代码粘贴到「<strong>自定义style</strong>」输入框后点击绿色「<strong>确定</strong>」即可生效（该入口受站点社区等级限制，未达等级时原版设置页不会显示该项）。</div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button type="button" class="nsc-send-btn" id="nsc-ext-go-setting" style="display:inline-flex;align-items:center;">确认前往「论坛扩展」配置<span class="nsc-ext-ico">${ICONS.external}</span></button>
              <button type="button" class="nsc-mini-btn" id="nsc-ext-hide-guide">暂不跳转</button>
            </div>
          </div>
        `;
        guideSlot.querySelector("#nsc-ext-go-setting").addEventListener("click", () => {
          showExtGuideBox = false;
          const baseBd = document.getElementById("nsc-base-backdrop");
          if (baseBd) baseBd.classList.remove("is-open");
          state._settingAutoSection = "论坛扩展";
          if (typeof openUserHubModal === "function") openUserHubModal("setting");
        });
        guideSlot.querySelector("#nsc-ext-hide-guide").addEventListener("click", () => {
          showExtGuideBox = false;
          renderGuide();
        });
      };
      renderGuide();

      edBox.querySelector("#nsc-ext-save").addEventListener("click", () => {
        cur.title = titleInp.value.trim() || "未命名扩展";
        cur.code = codeTa.value;
        state.customStyleNotes = notes;
        saveJson(LS.CUSTOM_STYLE_NOTES, notes);
        msgEl.textContent = "已保存至扩展备忘录";
        msgEl.style.color = "var(--nsc-green)";
        renderBaseModalIfOpen();
      });

      edBox.querySelector("#nsc-ext-del").addEventListener("click", () => {
        const idx = notes.findIndex((n) => n.id === cur.id);
        if (idx >= 0) notes.splice(idx, 1);
        state.customStyleNotes = notes;
        selectedExtId = notes[0] ? notes[0].id : "";
        showExtGuideBox = false;
        saveJson(LS.CUSTOM_STYLE_NOTES, notes);
        renderBaseModalIfOpen();
      });

      edBox.querySelector("#nsc-ext-apply").addEventListener("click", async () => {
        cur.title = titleInp.value.trim() || cur.title;
        cur.code = codeTa.value;
        state.customStyleNotes = notes;
        saveJson(LS.CUSTOM_STYLE_NOTES, notes);
        const copied = await copyTextToClipboard(cur.code);
        if (copied) {
          showExtGuideBox = true;
          renderGuide();
          msgEl.textContent = "已复制代码，请确认下方引导前往设置";
          msgEl.style.color = "var(--nsc-accent)";
        } else {
          msgEl.textContent = "自动复制失败，请手动全选文本框内容复制";
          msgEl.style.color = "#ff3b30";
        }
      });

      body.appendChild(edBox);
    }

    const ENHANCER_META = {
      "cf-email": { name: "Cloudflare 邮箱还原", desc: "自动解码并还原动态加载楼层中被 Cloudflare 混淆隐藏的邮箱地址" },
      nsapp: { name: "协议卡片解析", desc: "将星辰打赏与投票链接转为工作台内交互卡片" },
      "floor-ref": { name: "楼层直达引用", desc: "将正文里的 #楼层 与 12# 转为可点击定位链接" },
      "magic-tabs": { name: "测评标签页", desc: "保留并激活测评帖的多标签页切换排版" },
      "ansi-blocks": { name: "终端彩色代码", desc: "解析 ANSI 终端转义序列并渲染彩色高亮块" },
      tables: { name: "表格容器优化", desc: "为 Markdown 表格增加圆角边框与横向滚动" },
      "code-blocks": { name: "代码块一键复制", desc: "在代码块右上角挂载快捷复制按钮" },
      videos: { name: "视频播放器适配", desc: "放大 B站与内嵌视频至 16:9 宽屏并随阅读区自适应" },
      images: { name: "宫格画廊与灯箱", desc: "连续多图自动排列宫格并支持原图缩放灯箱" },
    };

    const PLUGIN_META_MAP = {
      "plugins/core-hub-analytics.js": {
        name: "鸡腿百页统计与星辰账本分析",
        desc: "在个人中心「鸡腿」「星辰」页提供百页明细统计、全量账本分析与互动排行榜",
        toggleable: true,
      },
      "plugins/core-right-services.js": {
        name: "右栏补货监控、Seek.li 邮箱与官方中介",
        desc: "在右侧栏提供库存补货监控、OpenAPI 收件箱及快捷栏官方中介交易助手",
        toggleable: true,
      },
      "plugins/core-workbench-base.js": {
        name: "工作台设置中心与悬浮球",
        desc: "承载主题外观、皮肤、布局、版规、插件与兼容调度界面（工作台核心，不可停用）",
        toggleable: false,
      },
      "themes/mac-default.js": {
        name: "macOS 浅色 / 黄昏 / 暗黑默认主题包",
        desc: "默认三套 macOS 外观视觉令牌",
        toggleable: false,
      },
    };

    const CUSTOM_PLUGIN_TEMPLATES = {
      nav: {
        name: "自定义左侧快捷导航",
        desc: "向左侧导航栏插入自定义入口（支持跳频道或弹窗）",
        code: `// 【作用】向工作台左侧导航栏注册一个自定义快捷入口
// 【用法】修改 id、name、group 与 onClick 回调，保存后立即出现在左侧导航
sdk.registerNavItem({
  id: "my-custom-nav",       // 唯一标识符，避免与其他插件重复
  name: "自选导航",          // 导航栏显示的按钮文字
  group: "browse",           // 所属分组："browse"(浏览) | "msg"(消息) | "board"(版块)
  order: 95,                 // 排序权重，数字越小越靠前
  onClick() {
    // 点击后执行动作：这里演示在新标签页打开推荐阅读页
    sdk.openExternalUrl("https://www.nodeseek.com/award");
  }
});`,
      },
      hub: {
        name: "个人中心自定义页",
        desc: "在个人中心顶部新增一个独立标签页",
        code: `// 【作用】在「个人中心」弹窗顶部标签栏新增一个独立工具页签
// 【用法】renderSubbar 绘制子工具栏，renderBody 绘制主体内容区域
sdk.registerHubTab({
  id: "my-hub-tab",          // 页签唯一 ID
  label: "我的工具",         // 顶部显示的页签名称
  order: 110,                // 排序权重（系统默认页签范围为 10~100）
  renderSubbar(subbar) {
    // 渲染顶部子栏提示或快捷操作按钮
    subbar.innerHTML = '<span style="font-size:12px;color:var(--nsc-muted);">由动态插槽插件渲染</span>';
  },
  renderBody(body) {
    // 读取当前登录用户快照，使用 sdk.escHtml 防止 XSS 后渲染正文
    const user = sdk.escHtml(sdk.getStateSnapshot().currentUser || "Seeker");
    body.innerHTML = '<div class="nsc-empty-state">你好，' + user + '！这里可以自由渲染自定义工具面板。</div>';
  }
});`,
      },
      profile: {
        name: "名片弹窗快捷动作",
        desc: "点击用户头像打开名片时在按钮区增加自定义按钮",
        code: `// 【作用】在点击头像打开的用户资料名片底部按钮区追加自定义动作
// 【用法】通过 visibleFn 控制显示条件，在 onClick(info) 中响应点击
sdk.registerUserAction({
  id: "copy-uid",            // 动作唯一 ID
  places: ["profile"],       // 挂载位置：名片弹窗按钮区
  order: 90,                 // 按钮排序权重
  labelFn: (info) => "复制 UID(" + (info.uid || "-") + ")", // 动态生成按钮文案
  visibleFn: (info) => Boolean(info && info.uid),           // 仅当识别到 UID 时显示
  async onClick(info) {
    // 将目标用户的数字 UID 复制到剪贴板
    await sdk.copyText(String(info.uid));
  }
});`,
      },
    };

    const FEATURE_SWITCH_ITEMS = [
      {
        id: "plugins/core-hub-analytics.js",
        name: "鸡腿百页统计与星辰账本分析",
        tag: "统计分析",
        desc: "在个人中心「鸡腿」「星辰」页提供百页收支聚合、双向流水分析与排行榜导出",
      },
      {
        id: "feature:restock",
        name: "右栏 · 补货监控 (StockPing)",
        tag: "右栏生态",
        desc: "对接 StockPing 库存与 SSE 实时补货流，支持整商家或单品精准订阅",
      },
      {
        id: "feature:mail",
        name: "右栏 · Seek.li 多别名收件箱",
        tag: "右栏生态",
        desc: "通过 OpenAPI Key 拉取多别名收件箱并自动提取 OTP 验证码",
      },
      {
        id: "feature:agent",
        name: "快捷栏 · 官方中介交易助手",
        tag: "社区担保",
        desc: "右栏快捷入口的在线中介筛选、私聊拉交易群与信用查验弹窗",
      },
      {
        id: "feature:jump-guard",
        name: "外链安全跳转二级确认",
        tag: "安全防护",
        desc: "拦截 /jump 外链并提供页内安全域名核对弹窗",
      },
      {
        id: "feature:nodeimage",
        name: "内置 NodeImage 图床",
        tag: "编辑器增强",
        desc: "控制编辑器粘贴/拖拽上传与图库按钮，关闭可兼容外部图床脚本",
      },
    ];

    function syncNodeImageFeatureState() {
      const enabled = typeof isPluginEnabled !== "function" || isPluginEnabled("feature:nodeimage");
      document.documentElement.classList.toggle("nsc-ni-disabled", !enabled);
      if (!document.getElementById("nsc-ni-feature-style")) {
        const st = document.createElement("style");
        st.id = "nsc-ni-feature-style";
        st.textContent = `
          html.nsc-ni-disabled .nsc-mde-ni-btn,
          html.nsc-ni-disabled [data-ni-btn],
          html.nsc-ni-disabled [data-role="ni-btn"] { display: none !important; }
        `;
        (document.head || document.documentElement).appendChild(st);
      }
    }
    syncNodeImageFeatureState();

    let _editingUserPluginId = "";

    function renderPluginsSection(body) {
      const manifest = typeof NSC_DISCOVERED_MODULES !== "undefined" ? NSC_DISCOVERED_MODULES : { mode: "unknown", themes: [], plugins: [] };
      const allMods = [...(manifest.themes || []), ...(manifest.plugins || [])];

      // 1. 独立功能模块与插件开关（支持细粒度剥离启用/停用）
      const featBox = document.createElement("div");
      featBox.className = "nsc-base-section";
      featBox.innerHTML = `
        <div class="nsc-base-title">
          <span>功能插件独立开关（即开即停）</span>
          <span class="nsc-badge-read">共 ${FEATURE_SWITCH_ITEMS.length} 项能力</span>
        </div>
        <div class="nsc-base-sub">按需启停各项核心扩展功能，关闭后立即隐藏入口并释放对应调度。</div>
        <div class="nsc-base-order-list" id="nsc-feature-switch-list"></div>
      `;
      const featListEl = featBox.querySelector("#nsc-feature-switch-list");
      FEATURE_SWITCH_ITEMS.forEach((f) => {
        const on = typeof isPluginEnabled === "function" ? isPluginEnabled(f.id) : true;
        const row = document.createElement("div");
        row.className = "nsc-compat-row";
        row.innerHTML = `
          <div class="nsc-compat-left">
            <div class="nsc-compat-title">
              <span>${escHtml(f.name)}</span>
              <span class="nsc-compat-tag">${escHtml(f.tag)}</span>
            </div>
            <div class="nsc-compat-desc">${escHtml(f.desc)}</div>
          </div>
          <button type="button" class="nsc-switch ${on ? "is-on" : ""}" aria-pressed="${on ? "true" : "false"}" title="${on ? "点击停用" : "点击启用"}"><span class="nsc-switch-knob"></span></button>
        `;
        row.querySelector(".nsc-switch").addEventListener("click", () => {
          if (typeof setPluginEnabled === "function") setPluginEnabled(f.id, !on);
          syncNodeImageFeatureState();
          renderBaseModalIfOpen();
        });
        featListEl.appendChild(row);
      });
      body.appendChild(featBox);

      // 2. 构建期已打包模块清单
      const modBox = document.createElement("div");
      modBox.className = "nsc-base-section";
      modBox.innerHTML = `
        <div class="nsc-base-title">
          <span>源码打包模块清单（src/themes & src/plugins）</span>
          <span class="nsc-badge-read">${escHtml(manifest.mode === "local" ? "本地构建" : "正式构建")} · ${allMods.length} 个模块</span>
        </div>
        <div class="nsc-base-sub">展示随构建脚本打入单文件的内置主题与模块清单，支持按需启停。</div>
        <div class="nsc-base-order-list" id="nsc-plugins-list"></div>
      `;
      const listEl = modBox.querySelector("#nsc-plugins-list");
      allMods.forEach((f) => {
        const meta = PLUGIN_META_MAP[f] || {
          name: f.includes("custom-") ? `自定义模块 (${f})` : f,
          desc: f,
          toggleable: !f.startsWith("themes/"),
        };
        const isTheme = f.startsWith("themes/");
        const enabled = isTheme || (typeof isPluginEnabled === "function" ? isPluginEnabled(f) : true);
        const row = document.createElement("div");
        row.className = "nsc-compat-row";
        row.innerHTML = `
          <div class="nsc-compat-left">
            <div class="nsc-compat-title">
              <span>${escHtml(meta.name)}</span>
              <span class="nsc-compat-tag">${isTheme ? "主题" : "内置模块"}</span>
            </div>
            <div class="nsc-compat-desc">${escHtml(meta.desc)} · ${escHtml(f)}</div>
          </div>
          ${isTheme
            ? `<button type="button" class="nsc-mini-btn nsc-mod-go-theme">切换主题</button>`
            : meta.toggleable
              ? `<button type="button" class="nsc-switch ${enabled ? "is-on" : ""}" aria-pressed="${enabled ? "true" : "false"}" title="${enabled ? "点击停用" : "点击启用"}"><span class="nsc-switch-knob"></span></button>`
              : `<span class="nsc-compat-status">核心常驻</span>`}
        `;
        row.querySelector(".nsc-mod-go-theme")?.addEventListener("click", () => {
          state.workbenchSection = "theme";
          renderBaseModalIfOpen();
        });
        row.querySelector(".nsc-switch")?.addEventListener("click", () => {
          if (typeof setPluginEnabled === "function") setPluginEnabled(f, !enabled);
          renderBaseModalIfOpen();
        });
        listEl.appendChild(row);
      });
      body.appendChild(modBox);
    }

    function renderSdkSection(body) {
      const userPlugins = Array.isArray(state.userPlugins) ? state.userPlugins : [];
      const extPlugins = Array.isArray(state.runtimeUserPlugins) ? state.runtimeUserPlugins : [];
      const editingItem = userPlugins.find((p) => p && p.id === _editingUserPluginId) || null;

      const sdkBox = document.createElement("div");
      sdkBox.className = "nsc-base-section";
      sdkBox.innerHTML = `
        <div class="nsc-base-title">
          <span>运行时动态插件插槽（免源码二开 · 即贴即用）</span>
          <span class="nsc-badge-read">已安装 ${userPlugins.length + extPlugins.length} 个</span>
        </div>
        <div class="nsc-base-sub">直接粘贴基于 sdk 的插件脚本即可动态扩展导航、页签、名片动作与正文能力。</div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="font-size:11.5px;color:var(--nsc-muted);">快速填入示例：</span>
          ${Object.entries(CUSTOM_PLUGIN_TEMPLATES).map(([k, t]) => `<button type="button" class="nsc-mini-btn" data-up-tpl="${escHtml(k)}">${escHtml(t.name)}</button>`).join("")}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <input type="text" id="nsc-up-name" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="插件名称（如：快捷工具）" value="${escHtml(editingItem ? editingItem.name : "")}" style="flex:1;min-width:160px;height:27px;" />
          <input type="text" id="nsc-up-desc" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="插件说明（可选）" value="${escHtml(editingItem ? editingItem.desc : "")}" style="flex:1.5;min-width:200px;height:27px;" />
        </div>
        <textarea id="nsc-up-code" class="nsc-ext-code" spellcheck="false" style="min-height:150px;margin-bottom:8px;" placeholder="编写或粘贴插件脚本（可用 sdk.registerNavItem / registerHubTab / registerBubbleEnhancer / registerUserAction / registerTheme / injectCss）..."></textarea>
        <div id="nsc-up-err" style="display:none;font-size:11.5px;color:#ff3b30;margin-bottom:6px;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--nsc-muted);cursor:pointer;">
            <input type="checkbox" id="nsc-up-trust-chk" style="accent-color:var(--nsc-accent);cursor:pointer;" />
            <span>我已审计上述脚本（与工作台共享同源与扩展权限，无隔离沙箱）</span>
          </label>
          <div style="display:inline-flex;gap:6px;">
            ${editingItem ? `<button type="button" class="nsc-mini-btn" id="nsc-up-cancel-edit">取消编辑</button>` : ""}
            <button type="button" class="nsc-mac-btn primary" id="nsc-up-save" style="height:26px;font-size:11.5px;">${editingItem ? "保存并重载" : "安装并启用"}</button>
          </div>
        </div>
        <div class="nsc-base-order-list" id="nsc-up-list"></div>
      `;

      const upNameInp = sdkBox.querySelector("#nsc-up-name");
      const upDescInp = sdkBox.querySelector("#nsc-up-desc");
      const upCodeTa = sdkBox.querySelector("#nsc-up-code");
      const upErrEl = sdkBox.querySelector("#nsc-up-err");
      const trustChk = sdkBox.querySelector("#nsc-up-trust-chk");
      const origCode = editingItem ? String(editingItem.code || "") : "";
      if (editingItem) {
        upCodeTa.value = origCode;
        if (trustChk) trustChk.checked = true;
      }
      upCodeTa.addEventListener("input", () => {
        if (trustChk && (!editingItem || upCodeTa.value !== origCode)) {
          trustChk.checked = false;
        }
      });

      sdkBox.querySelectorAll("[data-up-tpl]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tpl = CUSTOM_PLUGIN_TEMPLATES[btn.dataset.upTpl];
          if (!tpl) return;
          if (!upNameInp.value.trim()) upNameInp.value = tpl.name;
          if (!upDescInp.value.trim()) upDescInp.value = tpl.desc;
          upCodeTa.value = tpl.code;
          if (trustChk) trustChk.checked = false;
        });
      });

      sdkBox.querySelector("#nsc-up-cancel-edit")?.addEventListener("click", () => {
        _editingUserPluginId = "";
        renderBaseModalIfOpen();
      });

      sdkBox.querySelector("#nsc-up-save").addEventListener("click", () => {
        upErrEl.style.display = "none";
        try {
          const trustChk = sdkBox.querySelector("#nsc-up-trust-chk");
          if (trustChk && !trustChk.checked) {
            throw new Error("请先勾选确认该插件代码来源可信");
          }
          if (typeof upsertUserPlugin !== "function") throw new Error("插件管理器尚未就绪");
          upsertUserPlugin({
            id: editingItem ? editingItem.id : "",
            name: upNameInp.value,
            desc: upDescInp.value,
            code: upCodeTa.value,
            enabled: true,
          });
          _editingUserPluginId = "";
          renderBaseModalIfOpen();
        } catch (err) {
          upErrEl.textContent = (err && err.message) || "安装失败";
          upErrEl.style.display = "block";
        }
      });

      const upListEl = sdkBox.querySelector("#nsc-up-list");
      if (userPlugins.length === 0 && extPlugins.length === 0) {
        upListEl.innerHTML = `<div style="font-size:11.5px;color:var(--nsc-muted);">暂无动态插件，可点击上方示例体验或通过 window.SeekChatSDK 挂载。</div>`;
      } else {
        userPlugins.forEach((p) => {
          const enabled = typeof isPluginEnabled === "function" ? isPluginEnabled(`user-plugin:${p.id}`) : p.enabled !== false;
          const row = document.createElement("div");
          row.className = "nsc-compat-row";
          row.innerHTML = `
            <div class="nsc-compat-left">
              <div class="nsc-compat-title">
                <span>${escHtml(p.name)}</span>
                <span class="nsc-compat-tag">自定义插槽</span>
              </div>
              <div class="nsc-compat-desc">${escHtml(p.desc || p.id)}</div>
            </div>
            <div style="display:inline-flex;align-items:center;gap:6px;">
              <button type="button" class="nsc-mini-btn nsc-up-edit">编辑</button>
              <button type="button" class="nsc-mini-btn nsc-up-del" style="color:#ff3b30;">删除</button>
              <button type="button" class="nsc-switch ${enabled ? "is-on" : ""}" aria-pressed="${enabled ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
            </div>
          `;
          row.querySelector(".nsc-up-edit").addEventListener("click", () => {
            _editingUserPluginId = p.id;
            renderBaseModalIfOpen();
          });
          row.querySelector(".nsc-up-del").addEventListener("click", () => {
            if (_editingUserPluginId === p.id) _editingUserPluginId = "";
            if (typeof removeUserPlugin === "function") removeUserPlugin(p.id);
            renderBaseModalIfOpen();
          });
          row.querySelector(".nsc-switch").addEventListener("click", () => {
            if (typeof setPluginEnabled === "function") setPluginEnabled(`user-plugin:${p.id}`, !enabled);
            renderBaseModalIfOpen();
          });
          upListEl.appendChild(row);
        });
        extPlugins.forEach((p) => {
          const enabled = typeof isPluginEnabled === "function" ? isPluginEnabled(`ext-plugin:${p.id}`) : p.enabled !== false;
          const row = document.createElement("div");
          row.className = "nsc-compat-row";
          row.innerHTML = `
            <div class="nsc-compat-left">
              <div class="nsc-compat-title">
                <span>${escHtml(p.name)}</span>
                <span class="nsc-compat-tag">外部 SDK 接入</span>
              </div>
              <div class="nsc-compat-desc">${escHtml(p.desc || "")} · ${escHtml(p.author || "外部脚本")}</div>
            </div>
            <button type="button" class="nsc-switch ${enabled ? "is-on" : ""}" aria-pressed="${enabled ? "true" : "false"}"><span class="nsc-switch-knob"></span></button>
          `;
          row.querySelector(".nsc-switch").addEventListener("click", () => {
            if (typeof setPluginEnabled === "function") setPluginEnabled(`ext-plugin:${p.id}`, !enabled);
            renderBaseModalIfOpen();
          });
          upListEl.appendChild(row);
        });
      }
      body.appendChild(sdkBox);
    }

    function renderPipelineSection(body) {
      const reg = state.registry;
      const enhBox = document.createElement("div");
      enhBox.className = "nsc-base-section";
      const enhancers = reg.bubbleEnhancers || [];
      enhBox.innerHTML = `
        <div class="nsc-base-title">
          <span>正文增强流水线（按需独立开关）</span>
          <span class="nsc-badge-read">共 ${enhancers.length} 项能力</span>
        </div>
        <div class="nsc-base-sub">按权重顺序独立启停正文增强能力，新打开帖子立即生效。</div>
        <div class="nsc-base-order-list" id="nsc-enh-switch-list"></div>
      `;
      const enhListEl = enhBox.querySelector("#nsc-enh-switch-list");
      for (const enh of enhancers) {
        const meta = ENHANCER_META[enh.id] || { name: enh.id, desc: `自定义增强插件（执行权重 ${enh.priority}）` };
        const on = typeof isBubbleEnhancerEnabled === "function" ? isBubbleEnhancerEnabled(enh.id) : true;
        const row = document.createElement("div");
        row.className = "nsc-compat-row";
        row.innerHTML = `
          <div class="nsc-compat-left">
            <div class="nsc-compat-title">
              <span>${escHtml(meta.name)}</span>
              <span class="nsc-compat-tag">#${enh.priority}</span>
            </div>
            <div class="nsc-compat-desc">${escHtml(meta.desc)}</div>
          </div>
          <button type="button" class="nsc-switch ${on ? "is-on" : ""}" aria-pressed="${on ? "true" : "false"}" title="${on ? "点击停用此项增强" : "点击启用此项增强"}"><span class="nsc-switch-knob"></span></button>
        `;
        row.querySelector(".nsc-switch").addEventListener("click", () => {
          if (typeof setBubbleEnhancerEnabled === "function") {
            setBubbleEnhancerEnabled(enh.id, !on);
          }
          renderBaseModalIfOpen();
        });
        enhListEl.appendChild(row);
      }
      body.appendChild(enhBox);
    }

    function renderCompatSection(body) {
      const extEnv = typeof detectThirdPartyEnv === "function" ? detectThirdPartyEnv() : [];
      const compatBox = document.createElement("div");
      compatBox.className = "nsc-base-section";
      compatBox.innerHTML = `
        <div class="nsc-base-title">
          <span>共存脚本与浏览器扩展兼容状态（自动识别 + 万金油隔离）</span>
          <div style="display:inline-flex;align-items:center;gap:6px;">
            <span class="nsc-badge-read">${extEnv.length > 0 ? `已识别 ${extEnv.length} 项` : "纯净环境"}</span>
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-compat-rescan" title="重新扫描当前页面扩展" aria-label="重新扫描">${ICONS.refresh}</button>
          </div>
        </div>
        <div class="nsc-base-sub">自动探测页面第三方脚本与扩展浮层并在 DOM 与样式层进行隔离保护。</div>
        <div class="nsc-base-order-list">
          ${extEnv.length === 0
            ? `<div class="nsc-compat-row"><div class="nsc-compat-left"><div class="nsc-compat-title">运行环境纯净</div><div class="nsc-compat-desc">当前页面未检测到可能互相干扰的第三方脚本或浏览器扩展浮层。</div></div><span class="nsc-compat-status">正常</span></div>`
            : extEnv.map((it) => `
              <div class="nsc-compat-row" title="${escHtml(it.techHint || "")}">
                <div class="nsc-compat-left">
                  <div class="nsc-compat-title">
                    <span>${escHtml(it.name)}</span>
                    <span class="nsc-compat-tag">${escHtml(it.kind)}</span>
                  </div>
                  <div class="nsc-compat-desc">${escHtml(it.detail)}</div>
                </div>
                <span class="nsc-compat-status">${escHtml(it.status || "已兼容")}</span>
              </div>
            `).join("")}
        </div>
      `;
      compatBox.querySelector("#nsc-compat-rescan")?.addEventListener("click", () => {
        renderBaseModalIfOpen();
      });
      body.appendChild(compatBox);
    }

    async function resolveUidByPostUrl(postUrl, expectedAuthor = "") {
      const m = String(postUrl || "").match(/\/post-(\d+)/);
      if (!m) return "";
      const pid = m[1];
      try {
        const resp = await fetch(`/post-${pid}-1`, { credentials: "include" });
        if (!resp.ok) return "";
        const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
        const opItem = doc.querySelector(".nsk-post .content-item");
        if (!opItem) return "";
        const authorLink = opItem.querySelector('.author-name[href*="/space/"]');
        const avImg = opItem.querySelector('.avatar-wrapper img[src*="/avatar/"]');
        const spaceMatch = (authorLink ? authorLink.getAttribute("href") || "" : "").match(/\/space\/(\d+)/);
        const avMatch = (avImg ? avImg.getAttribute("src") || "" : "").match(/\/avatar\/(\d+)\.png/);
        const uid = (spaceMatch && spaceMatch[1]) || (avMatch && avMatch[1]) || "";
        if (!uid) return "";
        const name = (authorLink ? authorLink.textContent.trim() : "") || expectedAuthor;
        if (name && state.userCache && typeof state.userCache === "object") {
          state.userCache[uid] = {
            ...(state.userCache[uid] || {}),
            v: (state.userCache[uid] && state.userCache[uid].v) || 1,
            uid,
            name,
            avatar: `/avatar/${uid}.png`,
            ts: Date.now(),
          };
          if (typeof pruneTimedCache === "function") pruneTimedCache(state.userCache, 400, 300);
          if (typeof scheduleSaveJson === "function") scheduleSaveJson(LS.USER_CACHE, state.userCache);
        }
        return uid;
      } catch (_) {
        return "";
      }
    }

    const CREDIT_UID_TTL_MS = 30 * 24 * 3600 * 1000;
    const _creditUidCache = new Map();
    const _creditUidInFlight = new Map();
    let _creditUidStoreLoaded = false;

    function loadCreditUidPersistentCache() {
      if (_creditUidStoreLoaded) return;
      _creditUidStoreLoaded = true;
      if (typeof loadJson !== "function" || typeof LS !== "object" || !LS.CREDIT_UID_CACHE) return;
      const saved = loadJson(LS.CREDIT_UID_CACHE, {});
      if (!saved || typeof saved !== "object") return;
      const now = Date.now();
      for (const [authorLower, rec] of Object.entries(saved)) {
        if (!rec || !rec.uid || !/^\d+$/.test(String(rec.uid))) continue;
        if (rec.ts && now - Number(rec.ts) > CREDIT_UID_TTL_MS) continue;
        _creditUidCache.set(String(authorLower).toLowerCase(), String(rec.uid));
      }
    }

    function saveCreditUidPersistentEntry(authorLower, uid) {
      if (!authorLower || !uid || !/^\d+$/.test(String(uid))) return;
      _creditUidCache.set(authorLower, String(uid));
      if (typeof loadJson !== "function" || typeof saveJson !== "function" || typeof LS !== "object" || !LS.CREDIT_UID_CACHE) return;
      const saved = loadJson(LS.CREDIT_UID_CACHE, {});
      const next = saved && typeof saved === "object" ? { ...saved } : {};
      next[authorLower] = { uid: String(uid), ts: Date.now() };
      saveJson(LS.CREDIT_UID_CACHE, next);
    }

    async function resolveCreditItemUid(item, forceRefresh = false) {
      loadCreditUidPersistentCache();
      if (!item || item.isOfficial) return "";
      if (item.uid) return String(item.uid);
      const author = String(item.author || "").trim();
      if (!author) return "";
      const lower = author.toLowerCase();
      if (!forceRefresh && _creditUidCache.has(lower)) return _creditUidCache.get(lower);

      if (state.currentUser && String(state.currentUser).trim().toLowerCase() === lower && state.currentUserId) {
        const selfUid = String(state.currentUserId);
        saveCreditUidPersistentEntry(lower, selfUid);
        return selfUid;
      }
      if (!forceRefresh && state.userCache && typeof state.userCache === "object") {
        for (const [k, v] of Object.entries(state.userCache)) {
          if (v && v.name && String(v.name).trim().toLowerCase() === lower && /^\d+$/.test(String(v.uid || k))) {
            const hit = String(v.uid || k);
            saveCreditUidPersistentEntry(lower, hit);
            return hit;
          }
        }
      }
      if (_creditUidInFlight.has(lower)) return _creditUidInFlight.get(lower);

      const work = (async () => {
        let uid = "";
        const nsPostLink = (item.links || []).find((lk) => lk && /nodeseek\.com\/post-\d+/i.test(lk.url || ""));
        if (nsPostLink) {
          uid = await resolveUidByPostUrl(nsPostLink.url, author);
        }
        if (!uid && typeof resolveUidByUsername === "function") {
          uid = await resolveUidByUsername(author, { allowHtmlFallback: true });
        }
        if (uid && /^\d+$/.test(String(uid))) {
          saveCreditUidPersistentEntry(lower, uid);
        }
        return uid || "";
      })().finally(() => {
        _creditUidInFlight.delete(lower);
      });

      _creditUidInFlight.set(lower, work);
      return work;
    }

    const CREDITS_GROUPS = [
      {
        title: "NodeSeek 官方与生态基建",
        sub: "致谢 NodeSeek 官方生态提供的图床、邮箱与中介授权体系。",
        items: [
          {
            name: "NodeImage 官方图床",
            author: "NodeSeek",
            isOfficial: true,
            tag: "官方图床",
            desc: "提供论坛专用图床服务与 API 鉴权支持。",
            links: [{ label: "图床主页", url: "https://www.nodeimage.com/" }],
          },
          {
            name: "Seek.li 论坛邮箱",
            author: "NodeSeek",
            isOfficial: true,
            tag: "OpenAPI",
            desc: "提供规范完备的 OpenAPI 文档与多别名邮件接口。",
            links: [{ label: "Seek.li", url: "https://seek.li/" }],
          },
          {
            name: "nTrade 中介系统",
            author: "NodeSeek",
            isOfficial: true,
            tag: "中介系统",
            desc: "提供清晰的中介 API 说明与授权体系。",
            links: [{ label: "中介系统", url: "https://agent.nodeseek.org/" }],
          },
        ],
      },
      {
        title: "社区开发者与灵感来源",
        sub: "排名不分先后，按进论坛后安装各类插件与借鉴思路的先后顺序排列。",
        items: [
          {
            name: "「花火」悬浮表情包面板",
            author: "花火",
            tag: "表情灵感",
            desc: "提供悬浮表情面板灵感，并支持编辑区跨脚本协同插入。",
            links: [{ label: "花火原帖", url: "https://www.nodeseek.com/post-472759-1" }],
          },
          {
            name: "NS 综合插件",
            author: "dajie000",
            tag: "综合增强",
            desc: "社区早期综合增强脚本，提供诸多论坛效率交互参考。",
            links: [{ label: "综合原帖", url: "https://www.nodeseek.com/post-680034-1" }],
          },
          {
            name: "萌系封边排查 & Pro/时区建议",
            author: "sss1231",
            tag: "兼容排错",
            desc: "指出封边 CSS 冲突点并提出 Pro Bug 与管理记录时区适配建议。",
            links: [
              { label: "封边排错", url: "https://www.nodeseek.com/post-873573-1" },
              { label: "时区建议", url: "https://www.nodeseek.com/post-954830-1" },
            ],
          },
          {
            name: "NodeSeek 热榜插件",
            author: "小号",
            tag: "热榜数据",
            desc: "提供实时 / 日榜 / 周榜热帖接口思路，启发右栏热榜实现。",
            links: [{ label: "热榜原帖", url: "https://www.nodeseek.com/post-556551-1" }],
          },
          {
            name: "NS 用户管理记录查询脚本",
            author: "slugger",
            tag: "管理记录",
            desc: "提供管理记录查询油猴脚本与 api.xxboxx.de 网页查询源。",
            links: [
              { label: "脚本原帖", url: "https://www.nodeseek.com/post-632572-1" },
              { label: "xxboxx", url: "https://api.xxboxx.de/" },
            ],
          },
          {
            name: "管理记录网页版查询源",
            author: "昶-",
            tag: "备用源",
            desc: "分享 nodeseek-rulings.898252.xyz 网页查询页，组成双源容灾。",
            links: [
              { label: "rulings", url: "https://nodeseek-rulings.898252.xyz/" },
            ],
          },
          {
            name: "主题 / 评论 / 收藏 全量增量检索",
            author: "ceocok",
            tag: "历史检索",
            desc: "提供全量/增量检索思路，启发工作台 IndexedDB 检索设计。",
            links: [{ label: "思路原帖", url: "https://www.nodeseek.com/post-1088483-1" }],
          },
          {
            name: "免费补货监控生态",
            author: "ICMP不可达喵",
            uid: "28302",
            tag: "库存监控",
            desc: "分享免费补货监控 API 与自建方案，支撑右栏实时库存监控。",
            links: [
              { label: "监控原帖", url: "https://www.nodeseek.com/post-1088748-1" },
              { label: "作者空间", url: "https://www.nodeseek.com/space/28302" },
            ],
          },
          {
            name: "鸡腿百页统计 · 星辰账本 · 萌系封边",
            author: "80hou",
            tag: "核心插件",
            desc: "内置百页鸡腿统计、全量星辰流水分析及原版萌系半透明封边样式。",
            links: [{ label: "封边原帖", url: "https://www.nodeseek.com/post-884174-1" }],
          },
        ],
      },
    ];

    function renderCreditsSection(body) {
      loadCreditUidPersistentCache();
      CREDITS_GROUPS.forEach((grp, gIdx) => {
        const box = document.createElement("div");
        box.className = "nsc-base-section";
        box.innerHTML = `
          <div class="nsc-base-title">
            <span>${escHtml(grp.title)}</span>
            <div style="display:inline-flex;align-items:center;gap:6px;">
              <span class="nsc-badge-read">${grp.items.length} 项</span>
              ${gIdx > 0 ? `<button type="button" class="nsc-icon-refresh-btn" id="nsc-credits-refresh-av" title="重新解析并刷新社区开发者头像">${ICONS.refresh}</button>` : ""}
            </div>
          </div>
          <div class="nsc-base-sub">${escHtml(grp.sub)}</div>
          <div class="nsc-base-order-list" id="nsc-credits-list"></div>
        `;
        box.querySelector("#nsc-credits-refresh-av")?.addEventListener("click", () => {
          _creditUidCache.clear();
          if (typeof saveJson === "function" && typeof LS === "object" && LS.CREDIT_UID_CACHE) {
            saveJson(LS.CREDIT_UID_CACHE, {});
          }
          renderBaseModalIfOpen();
        });
        const listEl = box.querySelector("#nsc-credits-list");
        grp.items.forEach((c) => {
          const linksHtml = (c.links || [])
            .map((lk) => `<a class="nsc-mini-btn" href="${escHtml(lk.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;border-radius:6px;">${escHtml(lk.label)}<span class="nsc-ext-ico">${ICONS.external}</span></a>`)
            .join("");

          let initUid = c.uid ? String(c.uid) : "";
          const authorClean = String(c.author || "").trim();
          const authorLower = authorClean.toLowerCase();
          if (!initUid && authorClean && !c.isOfficial) {
            if (state.currentUser && String(state.currentUser).trim().toLowerCase() === authorLower && state.currentUserId) {
              initUid = String(state.currentUserId);
              saveCreditUidPersistentEntry(authorLower, initUid);
            } else if (_creditUidCache.has(authorLower)) {
              initUid = _creditUidCache.get(authorLower) || "";
            } else if (state.userCache && typeof state.userCache === "object") {
              for (const [k, v] of Object.entries(state.userCache)) {
                if (v && v.name && String(v.name).trim().toLowerCase() === authorLower && /^\d+$/.test(String(v.uid || k))) {
                  initUid = String(v.uid || k);
                  saveCreditUidPersistentEntry(authorLower, initUid);
                  break;
                }
              }
            }
          }

          const avatarBoxStyle = "width:34px;height:34px;border-radius:7px;flex:0 0 34px;border:1px solid var(--nsc-border);background:var(--nsc-bg-card);overflow:hidden;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--nsc-accent);";
          const monogram = c.fallbackBadge || (authorClean ? authorClean.slice(0, 1).toUpperCase() : "NS");
          let avatarInnerHtml = "";
          if (c.isOfficial) {
            avatarInnerHtml = `<img src="/static/image/favicon/android-chrome-192x192.png" loading="lazy" decoding="async" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
          } else if (initUid) {
            avatarInnerHtml = `<img src="/avatar/${escHtml(initUid)}.png" loading="lazy" decoding="async" alt="${escHtml(authorClean || c.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
          } else {
            avatarInnerHtml = `<span>${escHtml(monogram)}</span>`;
          }

          const row = document.createElement("div");
          row.className = "nsc-compat-row";
          row.style.alignItems = "center";
          row.innerHTML = `
            <div class="nsc-credit-avatar" style="${avatarBoxStyle}">${avatarInnerHtml}</div>
            <div class="nsc-compat-left">
              <div class="nsc-compat-title" style="flex-wrap:wrap;">
                <span>${escHtml(c.name)}</span>
                ${c.tag ? `<span class="nsc-compat-tag" style="border-radius:5px;">${escHtml(c.tag)}</span>` : ""}
                ${authorClean ? `<span class="nsc-badge-read" style="border-radius:5px;">${escHtml(authorClean)}</span>` : ""}
              </div>
              <div class="nsc-compat-desc">${escHtml(c.desc)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end;flex:0 0 auto;max-width:210px;">
              ${linksHtml}
            </div>
          `;

          const avBox = row.querySelector(".nsc-credit-avatar");
          const bindFallbackOnImg = (imgEl) => {
            if (!imgEl) return;
            imgEl.addEventListener("error", () => {
              if (avBox.isConnected) avBox.innerHTML = `<span>${escHtml(monogram)}</span>`;
            }, { once: true });
          };
          bindFallbackOnImg(avBox.querySelector("img"));

          if (!c.isOfficial && !initUid && authorClean) {
            resolveCreditItemUid(c).then((resolvedUid) => {
              if (!resolvedUid || !avBox.isConnected) return;
              const img = document.createElement("img");
              img.src = `/avatar/${encodeURIComponent(resolvedUid)}.png`;
              img.loading = "lazy";
              img.decoding = "async";
              img.alt = authorClean;
              img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
              bindFallbackOnImg(img);
              avBox.innerHTML = "";
              avBox.appendChild(img);
            });
          }

          listEl.appendChild(row);
        });
        body.appendChild(box);
      });
    }

    function renderBaseModal() {
      const bd = document.getElementById("nsc-base-backdrop");
      if (!bd) return;
      const modal = bd.querySelector(".nsc-base-modal");
      if (!modal) return;
      const curSecId = state.workbenchSection || "theme";
      const curSec = SECTIONS.find((s) => s.id === curSecId) || SECTIONS[0];

      if (!modal.dataset.nscBaseInit) {
        modal.dataset.nscBaseInit = "1";
        modal.innerHTML = `
          <aside class="nsc-base-sidebar">
            <div class="nsc-base-side-head">
              <div class="nsc-mac-dots" aria-hidden="true">
                <span class="nsc-mac-dot red"></span>
                <span class="nsc-mac-dot yellow"></span>
                <span class="nsc-mac-dot green"></span>
              </div>
              <span class="nsc-base-side-title">工作台</span>
            </div>
            <div class="nsc-base-nav-list" id="nsc-base-nav-list"></div>
            <div class="nsc-base-side-foot">
              <div style="display:flex;align-items:center;gap:6px;">
                <button type="button" class="nsc-switch ${state.baseOrbVisible ? "is-on" : ""}" id="nsc-base-orb-sw" title="显示/隐藏桌面可拖动悬浮球"><span class="nsc-switch-knob"></span></button>
                <span>悬浮球</span>
              </div>
              <span>v${escHtml((state.updateInfo && state.updateInfo.current) || "")}</span>
            </div>
          </aside>
          <section class="nsc-base-main">
            <div class="nsc-base-topbar">
              <div style="min-width:0;">
                <div id="nsc-base-sec-title" style="font-size:14px;font-weight:700;color:var(--nsc-text);"></div>
                <div id="nsc-base-sec-desc" style="font-size:11.5px;color:var(--nsc-muted);margin-top:2px;"></div>
              </div>
              <button type="button" class="nsc-mini-btn" id="nsc-base-close" style="padding:3px 9px;">✕</button>
            </div>
            <div class="nsc-base-scroll" id="nsc-base-scroll"></div>
          </section>
        `;
        modal.querySelector("#nsc-base-close").addEventListener("click", () => bd.classList.remove("is-open"));
        const orbSw = modal.querySelector("#nsc-base-orb-sw");
        orbSw.addEventListener("click", () => {
          state.baseOrbVisible = !state.baseOrbVisible;
          safeSetLs(LS.BASE_ORB_VISIBLE, state.baseOrbVisible ? "1" : "0");
          orbSw.classList.toggle("is-on", state.baseOrbVisible);
          syncBaseOrbVisibility();
        });
      }

      const navList = modal.querySelector("#nsc-base-nav-list");
      if (navList) {
        navList.innerHTML = "";
        for (const s of SECTIONS) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "nsc-base-nav-item" + (s.id === curSec.id ? " is-active" : "");
          btn.innerHTML = `${s.icon()}<span>${escHtml(s.label)}</span>`;
          btn.addEventListener("click", () => {
            state.workbenchSection = s.id;
            renderBaseModal();
          });
          navList.appendChild(btn);
        }
      }

      const titleEl = modal.querySelector("#nsc-base-sec-title");
      const descEl = modal.querySelector("#nsc-base-sec-desc");
      if (titleEl) titleEl.textContent = curSec.label;
      if (descEl) descEl.textContent = curSec.desc;

      const orbSw = modal.querySelector("#nsc-base-orb-sw");
      if (orbSw) orbSw.classList.toggle("is-on", Boolean(state.baseOrbVisible));

      const body = modal.querySelector("#nsc-base-scroll");
      if (body) {
        const prevTop = body.dataset.lastSec === curSec.id ? body.scrollTop : 0;
        body.dataset.lastSec = curSec.id;
        body.innerHTML = "";
        if (curSec.id === "theme") renderThemeSection(body);
        else if (curSec.id === "skin") renderSkinSection(body);
        else if (curSec.id === "navtune") renderNavTuneSection(body);
        else if (curSec.id === "layout") renderLayoutSection(body);
        else if (curSec.id === "rules") renderRulesSection(body);
        else if (curSec.id === "chat") renderChatAndComposerSection(body);
        else if (curSec.id === "ext") renderExtSection(body);
        else if (curSec.id === "plugins") renderPluginsSection(body);
        else if (curSec.id === "sdk") renderSdkSection(body);
        else if (curSec.id === "pipeline") renderPipelineSection(body);
        else if (curSec.id === "compat") renderCompatSection(body);
        else renderCreditsSection(body);
        if (prevTop > 0) body.scrollTop = prevTop;
      }
    }

    function renderBaseModalIfOpen() {
      const bd = document.getElementById("nsc-base-backdrop");
      if (bd && bd.classList.contains("is-open")) renderBaseModal();
    }

    function openWorkbenchBaseModal(sectionId = "") {
      if (sectionId) state.workbenchSection = sectionId;
      let bd = document.getElementById("nsc-base-backdrop");
      if (!bd) {
        bd = document.createElement("div");
        bd.id = "nsc-base-backdrop";
        bd.innerHTML = `<div class="nsc-base-modal" role="dialog" aria-label="工作台设置"></div>`;
        if (typeof bindBackdropSafeClose === "function") {
          bindBackdropSafeClose(bd, () => bd.classList.remove("is-open"));
        } else {
          bd.addEventListener("click", (e) => {
            if (e.target === bd) bd.classList.remove("is-open");
          });
        }
        document.body.appendChild(bd);
      }
      bd.classList.add("is-open");
      renderBaseModal();
    }
    state._openWorkbenchBase = openWorkbenchBaseModal;

    function syncOrbAppearanceToDom() {
      const orb = document.getElementById("nsc-base-orb");
      if (!orb) return;
      const app = (state.baseOrbAppearance && typeof state.baseOrbAppearance === "object")
        ? state.baseOrbAppearance
        : { mode: "icon", uid: "", url: "" };
      let imgSrc = "";
      if (app.mode === "uid") {
        const cleanUid = String(app.uid || state.currentUserId || "").replace(/[^\d]/g, "");
        if (cleanUid) imgSrc = `/avatar/${cleanUid}.png`;
      } else if (app.mode === "url") {
        if (app.hasLocalImg && typeof getBaseOrbLocalImage === "function") {
          getBaseOrbLocalImage().then((localData) => {
            if (!localData || !orb.isConnected) return;
            const curApp = state.baseOrbAppearance || {};
            if (curApp.mode !== "url" || !curApp.hasLocalImg) return;
            orb.classList.add("has-custom-avatar");
            orb.innerHTML = `<img class="nsc-orb-avatar" src="${escHtml(localData)}" alt="工作台" />`;
          }).catch(() => {});
          return;
        }
        const raw = String(app.url || "").trim();
        if (typeof isSafePaneSkinUrl === "function" ? isSafePaneSkinUrl(raw) : /^https?:\/\//i.test(raw)) {
          imgSrc = raw;
        }
      }
      if (imgSrc) {
        orb.classList.add("has-custom-avatar");
        orb.innerHTML = `<img class="nsc-orb-avatar" src="${escHtml(imgSrc)}" alt="工作台" />`;
        const imgEl = orb.querySelector("img.nsc-orb-avatar");
        if (imgEl) {
          imgEl.addEventListener("error", () => {
            orb.classList.remove("has-custom-avatar");
            orb.innerHTML = ICONS.sliders;
          }, { once: true });
        }
      } else {
        orb.classList.remove("has-custom-avatar");
        orb.innerHTML = ICONS.sliders;
      }
    }

    function syncBaseOrbVisibility() {
      const orb = document.getElementById("nsc-base-orb");
      if (orb) orb.classList.toggle("is-visible", Boolean(state.baseOrbVisible));
    }

    function mountBaseFloatingOrb() {
      if (document.getElementById("nsc-base-orb")) return;
      if (!document.body) {
        document.addEventListener("DOMContentLoaded", mountBaseFloatingOrb, { once: true });
        return;
      }
      const orb = document.createElement("button");
      orb.id = "nsc-base-orb";
      orb.type = "button";
      orb.title = "工作台设置（按住可拖动位置）";
      orb.innerHTML = ICONS.sliders;
      const saved = state.baseOrbPos || { right: 20, bottom: 136 };
      const rVal = Math.max(10, Math.min((window.innerWidth || 1200) - 52, Number(saved.right) || 20));
      const bVal = Math.max(10, Math.min((window.innerHeight || 800) - 52, Number(saved.bottom) || 136));
      orb.style.right = `${rVal}px`;
      orb.style.bottom = `${bVal}px`;
      orb.classList.toggle("is-visible", Boolean(state.baseOrbVisible));

      let dragging = false;
      let hasMoved = false;
      let startX = 0;
      let startY = 0;
      let initRight = rVal;
      let initBottom = bVal;

      orb.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        dragging = true;
        hasMoved = false;
        startX = e.clientX;
        startY = e.clientY;
        const rect = orb.getBoundingClientRect();
        initRight = window.innerWidth - rect.right;
        initBottom = window.innerHeight - rect.bottom;
        try { orb.setPointerCapture(e.pointerId); } catch (_) {}

        const onMove = (ev) => {
          if (!dragging) return;
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          if (Math.hypot(dx, dy) > 5) hasMoved = true;
          const nr = Math.max(10, Math.min(window.innerWidth - 50, initRight - dx));
          const nb = Math.max(10, Math.min(window.innerHeight - 50, initBottom - dy));
          orb.style.right = `${nr}px`;
          orb.style.bottom = `${nb}px`;
        };
        const onUp = () => {
          if (!dragging) return;
          dragging = false;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          if (hasMoved) {
            const rect = orb.getBoundingClientRect();
            const pos = {
              right: Math.round(window.innerWidth - rect.right),
              bottom: Math.round(window.innerHeight - rect.bottom),
            };
            state.baseOrbPos = pos;
            saveJson(LS.BASE_ORB_POS, pos);
          }
          setTimeout(() => { hasMoved = false; }, 0);
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });

      const clampOrbViewport = () => {
        if (!orb.isConnected) return;
        const rect = orb.getBoundingClientRect();
        const maxR = Math.max(10, (window.innerWidth || 1200) - 52);
        const maxB = Math.max(10, (window.innerHeight || 800) - 52);
        const curR = parseFloat(orb.style.right) || (window.innerWidth - rect.right);
        const curB = parseFloat(orb.style.bottom) || (window.innerHeight - rect.bottom);
        const nr = Math.max(10, Math.min(maxR, curR));
        const nb = Math.max(10, Math.min(maxB, curB));
        orb.style.right = `${Math.round(nr)}px`;
        orb.style.bottom = `${Math.round(nb)}px`;
      };
      window.addEventListener("resize", clampOrbViewport, { passive: true });

      orb.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") hasMoved = false;
      });
      orb.addEventListener("click", () => {
        if (hasMoved) {
          hasMoved = false;
          return;
        }
        openWorkbenchBaseModal();
      });

      document.body.appendChild(orb);
      state._syncOrbAppearance = syncOrbAppearanceToDom;
      syncOrbAppearanceToDom();
    }

    mountBaseFloatingOrb();
  })();
