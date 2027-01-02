  const _STYLE_CHUNKS = [];
  _STYLE_CHUNKS.push(`
      :root {
        --mac-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
        --nsc-control-radius: 6px;
        --nsc-bg: #ffffff;
        --nsc-bg-nav: rgba(242, 244, 247, 0.80);
        --nsc-bg-list: rgba(251, 252, 254, 0.88);
        --nsc-bg-chat: rgba(245, 246, 248, 0.84);
        --nsc-bg-right: rgba(251, 252, 254, 0.88);
        --nsc-bg-card: rgba(255, 255, 255, 0.96);
        --nsc-bubble-other: #ffffff;
        --nsc-bubble-self: #007aff;
        --nsc-bubble-self-text: #ffffff;
        --nsc-bubble-op: #fffdf6;
        --nsc-thread-bg: rgba(238, 241, 246, 0.85);
        --nsc-quote-bg: rgba(0, 0, 0, 0.045);
        --nsc-border: rgba(0, 0, 0, 0.08);
        --nsc-text: #1d1d1f;
        --nsc-muted: #6e6e73;
        --nsc-accent: #007aff;
        --nsc-accent-soft: rgba(0, 122, 255, 0.12);
        --nsc-green: #34c759;
        --nsc-danger: #ff3b30;
        --nsc-success: #16a34a;
        --nsc-hover: rgba(0, 0, 0, 0.045);
        --nsc-active-item: rgba(0, 122, 255, 0.13);
        --nsc-shadow: 0 20px 60px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.06);
        --nsc-seg-bg: rgba(118, 118, 128, 0.12);
        --nsc-seg-border: rgba(0, 0, 0, 0.06);
        --nsc-seg-fg: var(--nsc-muted);
        --nsc-seg-thumb-bg: #ffffff;
        --nsc-seg-thumb-fg: #1d1d1f;
        --nsc-seg-thumb-shadow: 0 1px 2.5px rgba(0, 0, 0, 0.11), 0 0 0 0.5px rgba(0, 0, 0, 0.05);
        --nsc-sel-bg: rgba(0, 122, 255, 0.24);
        --nsc-sel-fg: #1d1d1f;
        --nsc-sel-self-bg: rgba(15, 23, 42, 0.44);
        --nsc-sel-self-fg: #ffffff;
        --nsc-sel-code-bg: rgba(0, 122, 255, 0.24);
        --nsc-sel-code-fg: #1e293b;
      }

      body.dark-layout {
        color-scheme: dark;
        --nsc-bg: #252830;
        --nsc-bg-nav: rgba(42, 45, 53, 0.88);
        --nsc-bg-list: rgba(33, 36, 42, 0.94);
        --nsc-bg-chat: rgba(27, 29, 35, 0.96);
        --nsc-bg-right: rgba(36, 39, 46, 0.94);
        --nsc-bg-card: #2f333d;
        --nsc-bubble-other: #2f333d;
        --nsc-bubble-self: #0a84ff;
        --nsc-bubble-self-text: #ffffff;
        --nsc-bubble-op: #342e23;
        --nsc-thread-bg: rgba(38, 41, 49, 0.92);
        --nsc-quote-bg: rgba(255, 255, 255, 0.075);
        --nsc-border: rgba(255, 255, 255, 0.105);
        --nsc-text: #f2f2f7;
        --nsc-muted: #a8abb4;
        --nsc-accent: #0a84ff;
        --nsc-accent-soft: rgba(10, 132, 255, 0.20);
        --nsc-green: #30d158;
        --nsc-danger: #ff453a;
        --nsc-success: #30d158;
        --nsc-hover: rgba(255, 255, 255, 0.075);
        --nsc-active-item: rgba(10, 132, 255, 0.24);
        --nsc-shadow: 0 26px 74px rgba(0, 0, 0, 0.60), 0 0 0 1px rgba(255, 255, 255, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.07);
        --nsc-seg-bg: rgba(255, 255, 255, 0.09);
        --nsc-seg-border: rgba(255, 255, 255, 0.09);
        --nsc-seg-fg: #a8abb4;
        --nsc-seg-thumb-bg: #3a3f4b;
        --nsc-seg-thumb-fg: #f5f5f7;
        --nsc-seg-thumb-shadow: 0 1px 3px rgba(0, 0, 0, 0.32), inset 0 0 0 0.5px rgba(255, 255, 255, 0.08);
        --nsc-sel-bg: rgba(10, 132, 255, 0.38);
        --nsc-sel-fg: #ffffff;
        --nsc-sel-self-bg: rgba(15, 23, 42, 0.48);
        --nsc-sel-self-fg: #ffffff;
        --nsc-sel-code-bg: rgba(56, 189, 248, 0.34);
        --nsc-sel-code-fg: #ffffff;
      }
      body.nsc-app-active.dark-layout {
        background:
          radial-gradient(ellipse at 18% 0%, rgba(56, 132, 255, 0.10), transparent 52%),
          radial-gradient(ellipse at 86% 92%, rgba(120, 118, 255, 0.08), transparent 52%),
          #13151a !important;
      }
      html:has(> body.dark-layout) { color-scheme: dark; }
      body.nsc-app-active.dark-layout > header {
        background: rgba(30, 32, 38, 0.88) !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      body.nsc-app-active.dark-layout .nsc-bubble code:not(pre code),
      body.nsc-app-active.dark-layout .nsc-thread-content code:not(pre code) {
        background: rgba(255, 255, 255, 0.10); color: #e5e7eb; padding: 1px 5px; border-radius: 5px; font-size: 0.9em;
      }
      .nsc-composer-dock .CodeMirror-cursor,
      #nsc-np-editor-host .CodeMirror-cursor,
      #nsc-edit-editor-host .CodeMirror-cursor { border-left-color: var(--nsc-text) !important; }
      .nsc-composer-dock .CodeMirror-selected,
      #nsc-np-editor-host .CodeMirror-selected,
      #nsc-edit-editor-host .CodeMirror-selected { background: var(--nsc-active-item, rgba(0, 122, 255, 0.24)) !important; }
      body.nsc-app-active.dark-layout .nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
      body.nsc-app-active.dark-layout .nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
      }
      body.nsc-app-active.dark-layout .nsc-op-pill { background: rgba(255, 159, 10, 0.18); color: #ffb340; }
      body.nsc-app-active.dark-layout .nsc-role-pill,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="scammer"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="scammer"] { background: #ef4444; color: #ffffff; border: 1px solid rgba(254, 202, 202, 0.38); }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="muted"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="muted"] { background: rgba(249, 115, 22, 0.22); color: #fdba74; border: 1px solid rgba(251, 146, 60, 0.42); }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="staff"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="staff"] { background: rgba(59, 130, 246, 0.20); color: #93c5fd; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="mediator"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="mediator"] { background: rgba(139, 92, 246, 0.20); color: #c4b5fd; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="dev"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="dev"] { background: rgba(20, 184, 166, 0.20); color: #5eead4; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="verified"],
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-role-pill[data-role-tone="verified"] { background: rgba(16, 185, 129, 0.20); color: #6ee7b7; }
      body.nsc-app-active.dark-layout .nsc-pin-pill { background: rgba(255, 69, 58, 0.18); color: #ff6961; }
      body.nsc-app-active.dark-layout .nsc-hot-pill { background: rgba(251, 146, 60, 0.20); color: #fb923c; }
      body.nsc-app-active.dark-layout .nsc-react-pill.is-leg { color: #ffb340; }
      body.nsc-app-active.dark-layout .nsc-react-pill.is-dislike { color: #ff6961; }

      body.nsc-app-active.nsc-theme-dusk {
        color-scheme: light;
        --nsc-bg: #faf4e8;
        --nsc-bg-nav: rgba(232, 221, 203, 0.92);
        --nsc-bg-list: rgba(244, 236, 223, 0.96);
        --nsc-bg-chat: rgba(239, 230, 214, 0.96);
        --nsc-bg-right: rgba(244, 236, 223, 0.96);
        --nsc-bg-card: #faf4e8;
        --nsc-bubble-other: #faf4e8;
        --nsc-bubble-self: #44689e;
        --nsc-bubble-self-text: #ffffff;
        --nsc-bubble-op: #f9ebd0;
        --nsc-thread-bg: rgba(228, 217, 198, 0.90);
        --nsc-quote-bg: rgba(120, 88, 52, 0.085);
        --nsc-border: rgba(115, 86, 52, 0.14);
        --nsc-text: #3a3025;
        --nsc-muted: #665746;
        --nsc-accent: #b8621c;
        --nsc-accent-soft: rgba(184, 98, 28, 0.13);
        --nsc-green: #2f9e44;
        --nsc-danger: #e03e36;
        --nsc-success: #1f9d55;
        --nsc-hover: rgba(120, 88, 52, 0.075);
        --nsc-active-item: rgba(184, 98, 28, 0.15);
        --nsc-shadow: 0 22px 60px rgba(72, 48, 24, 0.15), 0 0 0 1px rgba(115, 86, 52, 0.12);
        --nsc-seg-bg: rgba(88, 72, 52, 0.10);
        --nsc-seg-border: rgba(0, 0, 0, 0.06);
        --nsc-seg-fg: var(--nsc-muted);
        --nsc-seg-thumb-bg: rgba(255, 252, 245, 0.96);
        --nsc-seg-thumb-fg: #1d1d1f;
        --nsc-seg-thumb-shadow: 0 1px 2.5px rgba(0, 0, 0, 0.11), 0 0 0 0.5px rgba(0, 0, 0, 0.05);
        --nsc-sel-bg: rgba(184, 98, 28, 0.24);
        --nsc-sel-fg: #2a2118;
        --nsc-sel-self-bg: rgba(15, 23, 42, 0.44);
        --nsc-sel-self-fg: #ffffff;
        --nsc-sel-code-bg: rgba(184, 98, 28, 0.24);
        --nsc-sel-code-fg: #2d2926;
        background:
          radial-gradient(ellipse at 20% 0%, rgba(245, 158, 11, 0.10), transparent 55%),
          radial-gradient(ellipse at 85% 92%, rgba(217, 119, 6, 0.07), transparent 55%),
          #ded1bc !important;
        color: #3a3025 !important;
      }
      body.nsc-app-active.nsc-theme-dusk > header {
        background: rgba(236, 225, 207, 0.92) !important;
        border-bottom: 1px solid rgba(115, 86, 52, 0.14) !important;
        color: #3a3025 !important;
      }
      body.nsc-app-active.nsc-theme-dusk #nsk-head a,
      body.nsc-app-active.nsc-theme-dusk #nsk-head .title-text,
      body.nsc-app-active.nsc-theme-dusk #nsk-head .color-theme-switcher {
        color: #4a3d2f !important;
      }
      body.nsc-app-active #nsk-head :is(.search-box, #search-site2, .search-hint) { display: none !important; }
      body.nsc-app-active.nsc-theme-dusk .nsc-msg.is-self .nsc-bubble,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-item.is-self-thread .nsc-thread-content {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
        box-shadow: 0 2px 8px rgba(61, 96, 148, 0.22);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse { color: var(--nsc-nav-browse-fg, #9c4e12); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse:hover { background: rgba(184, 98, 28, 0.11); color: var(--nsc-nav-browse-fg, #84400c); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse.is-active {
        background: var(--nsc-nav-browse-active, linear-gradient(135deg, #c97329, #a85513)); color: #fff;
        box-shadow: 0 2px 8px rgba(184, 98, 28, 0.24);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(184, 98, 28, 0.14); color: var(--nsc-nav-browse-fg, #9c4e12); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg { color: var(--nsc-nav-msg-fg, #b34a2f); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg:hover { background: rgba(179, 74, 47, 0.11); color: var(--nsc-nav-msg-fg, #963820); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(179, 74, 47, 0.14); color: var(--nsc-nav-msg-fg, #a84126); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg.is-active {
        background: var(--nsc-nav-msg-active, linear-gradient(135deg, #cf6749, #b34a2f)); color: #fff;
        box-shadow: 0 2px 8px rgba(179, 74, 47, 0.24);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board { color: var(--nsc-nav-board-fg, #594a3a); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board:hover { background: rgba(120, 88, 52, 0.09); color: var(--nsc-nav-board-fg, #3a3025); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(120, 88, 52, 0.13); color: var(--nsc-nav-board-fg, #785834); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board.is-active { background: var(--nsc-nav-board-active, #b8621c); color: #fff; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-admin { color: var(--nsc-nav-admin-fg, #6e5942); }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-admin:hover { background: rgba(120, 88, 52, 0.10); color: var(--nsc-nav-admin-fg, #9c4e12); }
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill:not([data-lv]) { background: transparent; color: #3d6094; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill { background: rgba(120, 88, 52, 0.13); color: #594a3a; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="scammer"] { background: #dc2626; color: #ffffff; border: 1px solid #b91c1c; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="muted"] { background: rgba(249, 115, 22, 0.16); color: #c2410c; border: 1px solid rgba(234, 88, 12, 0.38); }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="staff"] { background: rgba(59, 130, 246, 0.12); color: #1d4ed8; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="mediator"] { background: rgba(139, 92, 246, 0.12); color: #6d28d9; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="dev"] { background: rgba(13, 148, 136, 0.12); color: #0f766e; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="verified"] { background: rgba(16, 185, 129, 0.12); color: #047857; }


      html:has(> body.nsc-app-active) { overflow: hidden !important; overflow: clip !important; }
      body.nsc-app-active { overflow: hidden !important; overflow: clip !important; height: 100vh !important; margin: 0 !important; padding: 0 !important; font-family: var(--mac-font); }
      body.nsc-app-active > header { position: relative; z-index: 600; box-sizing: border-box !important; height: 40px !important; margin: 0 !important; backdrop-filter: blur(18px); }
      body.nsc-app-active footer,
      body.nsc-app-active #fast-nav-button-group { display: none !important; }
      body.nsc-app-active #nsk-frame:not(:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"])) { display: none !important; }
      body.nsc-app-active #nsk-frame:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"]) {
        position: fixed !important; inset: 0 !important; width: 0 !important; height: 0 !important;
        overflow: visible !important; z-index: 9800 !important;
      }
      body.nsc-app-active #nsk-frame:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"]) > :not(.msc-overlay):not(.msc-confirm):not(.msc-dialog):not(.el-dialog):not([role="dialog"]):not([class*="stardust"][style*="fixed"]):not([class*="vote"][style*="fixed"]):not(:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"])) {
        display: none !important;
      }

      body:not(.nsc-app-active) #user-setting-panel {
        font-family: var(--mac-font);
        background: var(--nsc-bg-card) !important; backdrop-filter: blur(22px);
        border: 1px solid var(--nsc-border) !important; border-radius: 16px !important;
        box-shadow: var(--nsc-shadow) !important; padding: 22px 28px !important;
        margin: 18px auto 40px !important; max-width: 980px !important; color: var(--nsc-text);
      }
      body:not(.nsc-app-active) #user-setting-panel .head-container {
        border-bottom: 1px solid var(--nsc-border); padding-bottom: 16px; margin-bottom: 16px;
        display: flex; align-items: center; gap: 16px;
      }
      body:not(.nsc-app-active) #user-setting-panel .head-container .avatar { border-radius: 14px !important; box-shadow: 0 4px 14px rgba(0,0,0,0.12); }
      body:not(.nsc-app-active) #user-setting-panel .selector { gap: 8px; border-bottom: 1px solid var(--nsc-border); padding-bottom: 10px; margin-bottom: 16px; }
      body:not(.nsc-app-active) #user-setting-panel .selector > div { padding: 6px 12px !important; border-radius: 8px !important; font-weight: 600; }
      body:not(.nsc-app-active) #user-setting-panel input,
      body:not(.nsc-app-active) #user-setting-panel textarea,
      body:not(.nsc-app-active) #user-setting-panel select { border-radius: 8px !important; border: 1px solid var(--nsc-border) !important; padding: 7px 10px !important; }

      /* 原版个人信息/通知/账簿/空间页面 macOS 轻美化 */
      body:not(.nsc-app-active) #nsk-body-left .nsk-panel,
      body:not(.nsc-app-active) #nsk-body-left .credit-table,
      body:not(.nsc-app-active) #nsk-body-left .stardust-list,
      body:not(.nsc-app-active) #nsk-body-left .notification-container,
      body:not(.nsc-app-active) #nsk-body-left .user-info-panel,
      body:not(.nsc-app-active) #nsk-body-left .progress-container {
        font-family: var(--mac-font);
        border-radius: 14px !important;
        border: 1px solid var(--nsc-border) !important;
        box-shadow: 0 8px 28px rgba(0,0,0,0.06) !important;
      }


      .nsc-empty-state.is-danger { color: var(--nsc-danger); }
      .nsc-inline-err { display: none; font-size: 11.5px; color: var(--nsc-danger); }
      .nsc-mini-btn.is-danger { color: var(--nsc-danger); }

      /* macOS 列表选中态 & 楼层微光自适应令牌（壳层解析以继承 body 上所有内置/自定义主题的 --nsc-accent） */
      :is(#nsc-app-shell, #nsc-hub-backdrop) {
        --nsc-item-hover-bg: rgba(15, 23, 42, 0.038);
        --nsc-item-hover-bd: rgba(15, 23, 42, 0.055);
        --nsc-item-press-bg: rgba(15, 23, 42, 0.068);
        --nsc-item-sel-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 7.5%, rgba(255, 255, 255, 0.96)) 0%,
          color-mix(in srgb, var(--nsc-accent) 10.5%, rgba(248, 250, 255, 0.92)) 100%
        );
        --nsc-item-sel-hover-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 9.5%, rgba(255, 255, 255, 0.98)) 0%,
          color-mix(in srgb, var(--nsc-accent) 12.5%, rgba(246, 249, 255, 0.94)) 100%
        );
        --nsc-item-sel-bd: color-mix(in srgb, var(--nsc-accent) 24%, rgba(15, 23, 42, 0.06));
        --nsc-item-sel-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88), 0 1px 3px color-mix(in srgb, var(--nsc-accent) 10%, rgba(15, 23, 42, 0.055));
        --nsc-item-sel-bar: var(--nsc-accent);

        --nsc-bubble-base-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 3px 10px rgba(0, 0, 0, 0.025);
        --nsc-bubble-self-base-shadow: 0 2px 8px color-mix(in srgb, var(--nsc-bubble-self) 22%, transparent);
        --nsc-flash-ring: color-mix(in srgb, var(--nsc-accent) 52%, transparent);
        --nsc-flash-halo: color-mix(in srgb, var(--nsc-accent) 14%, transparent);
        --nsc-flash-wash: color-mix(in srgb, var(--nsc-accent) 9%, transparent);
        --nsc-flash-drop: color-mix(in srgb, var(--nsc-accent) 14%, rgba(15, 23, 42, 0.06));
        --nsc-flash-self-rim: rgba(255, 255, 255, 0.78);
        --nsc-flash-self-halo: color-mix(in srgb, var(--nsc-bubble-self) 28%, transparent);
        --nsc-flash-self-drop: color-mix(in srgb, var(--nsc-bubble-self) 24%, rgba(15, 23, 42, 0.08));
        --nsc-flash-row-wash: color-mix(in srgb, var(--nsc-accent) 7%, transparent);
        --nsc-focus-ring: color-mix(in srgb, var(--nsc-accent) 58%, transparent);
      }

      body:is(.dark-layout, [data-nsc-theme="dark"]) :is(#nsc-app-shell, #nsc-hub-backdrop) {
        --nsc-item-hover-bg: rgba(255, 255, 255, 0.058);
        --nsc-item-hover-bd: rgba(255, 255, 255, 0.075);
        --nsc-item-press-bg: rgba(255, 255, 255, 0.095);
        --nsc-item-sel-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 14%, rgba(255, 255, 255, 0.065)) 0%,
          color-mix(in srgb, var(--nsc-accent) 10.5%, rgba(255, 255, 255, 0.032)) 100%
        );
        --nsc-item-sel-hover-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 17%, rgba(255, 255, 255, 0.085)) 0%,
          color-mix(in srgb, var(--nsc-accent) 13%, rgba(255, 255, 255, 0.048)) 100%
        );
        --nsc-item-sel-bd: color-mix(in srgb, var(--nsc-accent) 34%, rgba(255, 255, 255, 0.11));
        --nsc-item-sel-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 2px 8px rgba(0, 0, 0, 0.26);
        --nsc-item-sel-bar: color-mix(in srgb, var(--nsc-accent) 84%, #ffffff);

        --nsc-bubble-base-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 8px rgba(0, 0, 0, 0.22);
        --nsc-bubble-self-base-shadow: 0 2px 10px color-mix(in srgb, var(--nsc-bubble-self) 28%, rgba(0, 0, 0, 0.30));
        --nsc-flash-ring: color-mix(in srgb, var(--nsc-accent) 62%, rgba(255, 255, 255, 0.18));
        --nsc-flash-halo: color-mix(in srgb, var(--nsc-accent) 18%, transparent);
        --nsc-flash-wash: color-mix(in srgb, var(--nsc-accent) 12%, transparent);
        --nsc-flash-drop: rgba(0, 0, 0, 0.34);
        --nsc-flash-self-rim: rgba(255, 255, 255, 0.68);
        --nsc-flash-self-halo: color-mix(in srgb, var(--nsc-bubble-self) 36%, transparent);
        --nsc-flash-self-drop: color-mix(in srgb, var(--nsc-bubble-self) 28%, rgba(0, 0, 0, 0.36));
        --nsc-flash-row-wash: color-mix(in srgb, var(--nsc-accent) 9%, transparent);
        --nsc-focus-ring: color-mix(in srgb, var(--nsc-accent) 72%, #ffffff);
      }

      body.nsc-app-active.nsc-theme-dusk :is(#nsc-app-shell, #nsc-hub-backdrop) {
        --nsc-item-hover-bg: rgba(120, 88, 52, 0.062);
        --nsc-item-hover-bd: rgba(115, 86, 52, 0.11);
        --nsc-item-press-bg: rgba(120, 88, 52, 0.105);
        --nsc-item-sel-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 7%, rgba(255, 252, 245, 0.96)) 0%,
          color-mix(in srgb, var(--nsc-accent) 10.5%, rgba(250, 243, 230, 0.92)) 100%
        );
        --nsc-item-sel-hover-bg: linear-gradient(
          180deg,
          color-mix(in srgb, var(--nsc-accent) 9%, rgba(255, 253, 248, 0.98)) 0%,
          color-mix(in srgb, var(--nsc-accent) 12.5%, rgba(249, 241, 226, 0.95)) 100%
        );
        --nsc-item-sel-bd: color-mix(in srgb, var(--nsc-accent) 28%, rgba(115, 86, 52, 0.12));
        --nsc-item-sel-shadow: inset 0 1px 0 rgba(255, 253, 247, 0.88), 0 1px 4px rgba(92, 62, 28, 0.09);
        --nsc-item-sel-bar: var(--nsc-accent);

        --nsc-bubble-base-shadow: 0 1px 2px rgba(72, 48, 24, 0.05), 0 3px 10px rgba(72, 48, 24, 0.035);
        --nsc-bubble-self-base-shadow: 0 2px 8px rgba(61, 96, 148, 0.22);
        --nsc-flash-ring: color-mix(in srgb, var(--nsc-accent) 50%, transparent);
        --nsc-flash-halo: color-mix(in srgb, var(--nsc-accent) 15%, transparent);
        --nsc-flash-wash: color-mix(in srgb, var(--nsc-accent) 9%, transparent);
        --nsc-flash-drop: rgba(115, 76, 36, 0.14);
        --nsc-flash-self-rim: rgba(255, 252, 245, 0.82);
        --nsc-flash-self-halo: rgba(68, 104, 158, 0.28);
        --nsc-flash-self-drop: rgba(68, 104, 158, 0.24);
        --nsc-flash-row-wash: color-mix(in srgb, var(--nsc-accent) 7.5%, transparent);
        --nsc-focus-ring: color-mix(in srgb, var(--nsc-accent) 60%, transparent);
      }
  `);
