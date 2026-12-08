  function injectStyles() {
    if (document.getElementById("nsc-v7-styles")) return;
    const style = document.createElement("style");
    style.id = "nsc-v7-styles";
    style.textContent = `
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
        --nsc-hover: rgba(0, 0, 0, 0.045);
        --nsc-active-item: rgba(0, 122, 255, 0.13);
        --nsc-shadow: 0 20px 60px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.06);
        --nsc-switch-track: #8b9098;
        --nsc-switch-border: rgba(0, 0, 0, 0.24);
        --nsc-switch-inactive: #ffffff;
        --nsc-switch-active-bg: #ffffff;
        --nsc-switch-active-text: #1d1d1f;
        --nsc-switch-divider: rgba(255, 255, 255, 0.25);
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
        --nsc-hover: rgba(255, 255, 255, 0.075);
        --nsc-active-item: rgba(10, 132, 255, 0.24);
        --nsc-shadow: 0 26px 74px rgba(0, 0, 0, 0.60), 0 0 0 1px rgba(255, 255, 255, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.07);
        --nsc-switch-track: #1c1f26;
        --nsc-switch-border: rgba(255, 255, 255, 0.16);
        --nsc-switch-inactive: #9ca3af;
        --nsc-switch-active-bg: #3a3f4b;
        --nsc-switch-active-text: #f5f5f7;
        --nsc-switch-divider: rgba(255, 255, 255, 0.12);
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
      body.nsc-app-active.dark-layout header {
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
      body.nsc-app-active.dark-layout .nsc-role-pill { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="staff"] { background: rgba(248, 113, 113, 0.18); color: #fca5a5; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="mediator"] { background: rgba(167, 139, 250, 0.18); color: #c4b5fd; }
      body.nsc-app-active.dark-layout .nsc-role-pill[data-role-tone="verified"] { background: rgba(52, 211, 153, 0.18); color: #6ee7b7; }
      body.nsc-app-active.dark-layout .nsc-pin-pill { background: rgba(255, 69, 58, 0.18); color: #ff6961; }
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
        --nsc-hover: rgba(120, 88, 52, 0.075);
        --nsc-active-item: rgba(184, 98, 28, 0.15);
        --nsc-shadow: 0 22px 60px rgba(72, 48, 24, 0.15), 0 0 0 1px rgba(115, 86, 52, 0.12);
        --nsc-switch-track: #8c7b67;
        --nsc-switch-border: rgba(90, 68, 42, 0.28);
        --nsc-switch-inactive: #faf4e8;
        --nsc-switch-active-bg: #faf4e8;
        --nsc-switch-active-text: #3a3025;
        --nsc-switch-divider: rgba(250, 244, 232, 0.25);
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
      body.nsc-app-active.nsc-theme-dusk header {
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
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="staff"] { background: rgba(194, 59, 43, 0.14); color: #b91c1c; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="mediator"] { background: rgba(109, 40, 217, 0.13); color: #6d28d9; }
      body.nsc-app-active.nsc-theme-dusk .nsc-role-pill[data-role-tone="verified"] { background: rgba(4, 120, 87, 0.13); color: #047857; }

      .nsc-chrome-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        height: 24px; padding: 0 8px; border: 1px solid var(--nsc-border); border-radius: var(--nsc-control-radius);
        background: var(--nsc-bg-card); color: var(--nsc-text); font: 600 11.5px var(--mac-font);
        cursor: pointer; white-space: nowrap; transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
      }
      .nsc-chrome-btn[hidden] { display: none; }
      .nsc-chrome-btn:is(:hover, :focus-visible):not([aria-disabled="true"]) { color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-chrome-btn svg { width: 12px; height: 12px; flex: 0 0 12px; }
      #nsk-head .nsc-chrome-btn { margin-inline-start: 6px; }
      #nsc-mode-switch-btn { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      body:not(.nsc-app-active) #nsc-mode-switch-btn { background: rgba(128,128,128,0.12); color: inherit; }
      .nsc-chrome-icon {
        box-sizing: border-box; inline-size: 25px; flex: 0 0 auto; padding: 0;
        display: inline-flex; align-items: center; justify-content: center; text-decoration: none;
      }
      .nsc-chrome-icon > svg { width: 13px; height: 13px; flex: 0 0 13px; }
      .nsc-chrome-icon[aria-disabled="true"] { opacity: 0.55; cursor: default; }
      .nsc-chrome-icon[aria-busy="true"] { cursor: progress; }
      .nsc-chrome-icon:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      @media (prefers-reduced-motion: no-preference) {
        .nsc-chrome-icon.is-spinning > svg { animation: nscSpin 0.8s linear infinite; }
      }
      .nsc-chrome-btn:active { background: var(--nsc-active-item); }
      .nsc-chrome-btn:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      .nsc-head-chevron:not(:is(:hover, :focus-visible, :active)) { background: transparent; border-color: transparent; }

      body.nsc-app-active.nsc-head-collapsed :is(#nsk-head, header:has(#nsk-head)) { display: none !important; }
      body.nsc-app-active.nsc-head-collapsed #nsc-app-shell { height: calc(100vh - 8px); height: calc(100dvh - 8px); }
      .nsc-mobile-bar, #nsc-mobile-compose-btn { display: none; }
      .nsc-chat-title-row .nsc-chrome-btn { flex: 0 0 auto; }

      html:has(> body.nsc-app-active) { overflow: hidden !important; overflow: clip !important; }
      body.nsc-app-active { overflow: hidden !important; overflow: clip !important; height: 100vh !important; margin: 0 !important; padding: 0 !important; font-family: var(--mac-font); }
      body.nsc-app-active header { position: relative; z-index: 600; box-sizing: border-box !important; height: 40px !important; margin: 0 !important; backdrop-filter: blur(18px); }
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

      #nsc-app-shell {
        display: none; flex-direction: column; box-sizing: border-box; width: min(1600px, 98.5vw);
        height: calc(100vh - 48px); height: calc(100dvh - 48px);
        margin: 4px auto; border-radius: 16px;
        box-shadow: var(--nsc-shadow); overflow: hidden; overflow: clip; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      body.nsc-app-active #nsc-app-shell { display: flex; }
      .nsc-shell-panes { position: relative; display: flex; flex: 1 1 auto; min-height: 0; min-width: 0; }

      #nsc-app-shell ::-webkit-scrollbar { width: 6px; height: 6px; }
      #nsc-app-shell ::-webkit-scrollbar-thumb { background: rgba(128,128,128,0.28); border-radius: 999px; }
      #nsc-app-shell ::-webkit-scrollbar-track { background: transparent; }

      .nsc-pane-nav {
        width: 154px; flex: 0 0 154px; box-sizing: border-box;
        background: var(--nsc-bg-nav); backdrop-filter: blur(28px) saturate(180%);
        border-right: 1px solid var(--nsc-border);
        display: flex; flex-direction: column;
        padding: 8px 7px 6px; gap: 2px; overflow: hidden; overflow: clip;
        position: relative; isolation: isolate;
      }
      .nsc-pane-list,
      .nsc-pane-chat,
      .nsc-pane-right {
        position: relative; isolation: isolate; overflow: hidden; overflow: clip;
      }
      .nsc-pane-nav::before,
      .nsc-pane-list::before,
      .nsc-pane-chat::before,
      .nsc-pane-right::before {
        content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
        background-image: var(--nsc-pane-bg-img, none);
        background-size: var(--nsc-pane-bg-size, cover);
        background-position: center center;
        background-repeat: var(--nsc-pane-bg-repeat, no-repeat);
        opacity: var(--nsc-pane-bg-opacity, 0);
        filter: blur(var(--nsc-pane-bg-blur, 0px));
        transform: scale(1.03);
        transition: opacity 0.18s ease;
      }
      .nsc-mac-traffic {
        display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 1px 4px 6px 6px; flex: 0 0 auto;
      }
      .nsc-mac-dots { display: inline-flex; align-items: center; gap: 6px; }
      .nsc-mac-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; box-shadow: inset 0 0 0 0.5px rgba(0,0,0,0.15); }
      .nsc-mac-dot.red { background: #ff5f56; }
      .nsc-mac-dot.yellow { background: #ffbd2e; }
      .nsc-mac-dot.green { background: #27c93f; }
      .nsc-theme-seg {
        display: inline-flex; align-items: stretch; gap: 0; padding: 2px;
        border-radius: 6px;
        background: var(--nsc-switch-track, #8c9198);
        border: 1px solid var(--nsc-switch-border, rgba(0, 0, 0, 0.22));
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      }
      .nsc-theme-btn {
        width: 21px; height: 17px; border: none; border-radius: 4px; padding: 0;
        background: transparent; color: var(--nsc-switch-inactive, #ffffff); cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: background 0.14s ease, color 0.14s ease;
        position: relative;
      }
      .nsc-theme-btn + .nsc-theme-btn::before {
        content: ""; position: absolute; left: 0; top: 3px; bottom: 3px; width: 1px;
        background: var(--nsc-switch-divider, rgba(255, 255, 255, 0.25));
      }
      .nsc-theme-btn.is-active::before,
      .nsc-theme-btn.is-active + .nsc-theme-btn::before { display: none; }
      .nsc-theme-btn svg { width: 11px; height: 11px; }
      .nsc-theme-btn:not(.is-active):hover { background: rgba(255, 255, 255, 0.14); }
      .nsc-theme-btn.is-active {
        background: var(--nsc-switch-active-bg, #ffffff);
        color: var(--nsc-accent);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
      }

      .nsc-nav-main { flex: 1 1 auto; display: flex; flex-direction: column; gap: 2px; min-height: 0; overflow-y: auto; overflow-x: hidden; }
      .nsc-nav-item {
        width: 100%; box-sizing: border-box; flex: 1 1 0; min-height: 24px; max-height: 36px;
        padding: 0 9px; border-radius: 7px;
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        cursor: pointer; color: var(--nsc-muted); font-size: clamp(12.5px, 1.38vh, 13.5px); font-weight: 500;
        user-select: none; transition: all 0.12s ease; border: none; background: transparent;
        text-decoration: none !important;
      }
      .nsc-nav-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
      .nsc-nav-item svg { width: 15px; height: 15px; flex: 0 0 15px; }
      .nsc-nav-item:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-nav-item.is-active { background: var(--nsc-accent); color: #fff; font-weight: 600; box-shadow: 0 2px 8px rgba(0,122,255,0.28); }
      .nsc-nav-item.is-active .nsc-nav-badge { background: rgba(255,255,255,0.28) !important; color: #fff !important; }
      .nsc-nav-badge {
        min-width: 17px; height: 15px; padding: 0 5px; border-radius: 5px;
        background: var(--nsc-accent); color: #fff; font-size: 9.5px; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
        font-variant-numeric: tabular-nums;
      }
      /* macOS 分区色彩搭配：支持四分区变量与自定义微调 */
      .nsc-nav-item.group-browse { color: var(--nsc-nav-browse-fg, #007aff); }
      body.dark-layout .nsc-nav-item.group-browse { color: var(--nsc-nav-browse-fg, #7bc0ff); }
      .nsc-nav-item.group-browse:hover { background: rgba(0, 122, 255, 0.09); color: var(--nsc-nav-browse-fg, #0066d6); }
      body.dark-layout .nsc-nav-item.group-browse:hover { background: rgba(56, 139, 253, 0.14); color: var(--nsc-nav-browse-fg, #a8d7ff); }
      .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(0, 122, 255, 0.13); color: var(--nsc-nav-browse-fg, #007aff); }
      body.dark-layout .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(56, 139, 253, 0.20); color: var(--nsc-nav-browse-fg, #8ac9ff); }
      .nsc-nav-item.group-browse.is-active,
      body.dark-layout .nsc-nav-item.group-browse.is-active {
        background: var(--nsc-nav-browse-active, linear-gradient(135deg, #2b7de9, #1f6feb)); color: #fff;
        box-shadow: 0 2px 10px rgba(31, 111, 235, 0.30);
      }

      .nsc-nav-item.group-msg { color: var(--nsc-nav-msg-fg, #db2777); font-weight: 600; }
      body.dark-layout .nsc-nav-item.group-msg { color: var(--nsc-nav-msg-fg, #f592ba); }
      .nsc-nav-item.group-msg:hover { background: rgba(244, 114, 182, 0.13); color: var(--nsc-nav-msg-fg, #be185d); }
      body.dark-layout .nsc-nav-item.group-msg:hover { background: rgba(244, 114, 182, 0.14); color: var(--nsc-nav-msg-fg, #ffb3d1); }
      .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(244, 114, 182, 0.18); color: var(--nsc-nav-msg-fg, #db2777); }
      body.dark-layout .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(244, 114, 182, 0.20); color: var(--nsc-nav-msg-fg, #ffaad0); }
      .nsc-nav-item.group-msg.is-active,
      body.dark-layout .nsc-nav-item.group-msg.is-active {
        background: var(--nsc-nav-msg-active, linear-gradient(135deg, #ff7eb3, #f45b9a)); color: #fff;
        box-shadow: 0 2px 8px rgba(244, 91, 154, 0.30);
      }

      body.nsc-nav-tuning-on .nsc-nav-item.group-board { color: var(--nsc-nav-board-fg, var(--nsc-muted)); }
      .nsc-nav-item.group-board.is-active,
      body.dark-layout .nsc-nav-item.group-board.is-active {
        background: var(--nsc-nav-board-active, var(--nsc-accent)); color: #fff;
      }
      .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(88, 86, 214, 0.11); color: var(--nsc-nav-board-fg, #5856d6); }
      body.dark-layout .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(120, 118, 255, 0.22); color: var(--nsc-nav-board-fg, #a5a3ff); }

      .nsc-nav-item.group-admin { color: var(--nsc-nav-admin-fg, #8b7355); }
      body.dark-layout .nsc-nav-item.group-admin { color: var(--nsc-nav-admin-fg, #c4a47c); }
      .nsc-nav-item.group-admin:hover { background: rgba(245, 158, 11, 0.10); color: var(--nsc-nav-admin-fg, #b45309); }
      body.dark-layout .nsc-nav-item.group-admin:hover { background: rgba(245, 158, 11, 0.12); color: var(--nsc-nav-admin-fg, #fbbf24); }

      .nsc-sn-card {
        display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; margin-bottom: 2px;
        border-radius: 8px; border: 1px solid transparent; cursor: pointer;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .nsc-sn-card:hover { background: var(--nsc-hover); border-color: var(--nsc-border); }
      .nsc-sn-card.is-selected { background: var(--nsc-active-item); }
      .nsc-sn-card.is-read .nsc-sn-post,
      .nsc-sn-card.is-read .nsc-sn-text { font-weight: 500; opacity: 0.84; }
      .nsc-sn-avatar {
        width: 34px; height: 34px; border-radius: 50%; object-fit: cover;
        flex: 0 0 34px; margin-top: 1px; background: var(--nsc-hover);
      }
      .nsc-sn-avatar-fb {
        width: 34px; height: 34px; border-radius: 50%; flex: 0 0 34px; margin-top: 1px;
        background: linear-gradient(135deg, #007aff, #5ac8fa); color: #fff;
        font-size: 13px; font-weight: 700; display: flex; align-items: center; justify-content: center;
      }
      body.nsc-theme-dusk .nsc-sn-avatar-fb {
        background: linear-gradient(135deg, #c97329, #44689e);
      }
      .nsc-sn-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
      .nsc-sn-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .nsc-sn-actor-group {
        display: flex; align-items: center; gap: 5px; min-width: 0; flex: 1; overflow: hidden;
        font-size: 12px; line-height: 1.4; color: var(--nsc-text);
      }
      .nsc-sn-bottom {
        font-size: 12.5px; color: var(--nsc-text); line-height: 1.4;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .nsc-sn-row1 {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        font-size: 12px; line-height: 1.4; color: var(--nsc-text);
      }
      .nsc-sn-line {
        flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .nsc-sn-time {
        flex: 0 0 auto; font-size: 10.5px; color: var(--nsc-muted);
        display: inline-flex; align-items: center; gap: 4px;
      }
      .nsc-sn-title-row {
        font-size: 11.5px; color: var(--nsc-muted); white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis; padding-left: 2px;
      }
      .nsc-sn-user {
        color: #0066d6; font-weight: 600; background: rgba(0, 122, 255, 0.10);
        padding: 0 4px; border-radius: 4px; display: inline;
      }
      body.nsc-theme-dusk .nsc-sn-user { color: #2b5086; background: rgba(68, 104, 158, 0.14); }
      body.dark-layout .nsc-sn-user { color: #64b5ff; background: rgba(10, 132, 255, 0.20); }
      .nsc-sn-kw-post {
        color: #15803d; font-weight: 600; background: rgba(52, 199, 89, 0.15);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-post { color: #4ade80; background: rgba(48, 209, 88, 0.20); }
      .nsc-sn-kw-comment, .nsc-sn-kw-reward {
        display: inline; flex: 0 0 auto; font-size: 11px;
      }
      .nsc-notification-status {
        padding: 7px 10px; margin: 4px 2px 2px; font-size: 11px; line-height: 1.45;
        color: var(--nsc-muted); text-align: center; border-top: 1px dashed var(--nsc-border);
      }
      .nsc-notification-status a { color: var(--nsc-accent); text-decoration: none; }
      .nsc-notification-status a:hover { text-decoration: underline; }
      .nsc-sn-kw-warn {
        color: #dc2626; font-weight: 600; background: rgba(255, 59, 48, 0.14);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-warn { color: #ff6961; background: rgba(255, 69, 58, 0.22); }
      .nsc-sn-text { color: var(--nsc-text); }
      .nsc-sn-post { color: var(--nsc-sn-post-color, var(--nsc-text)); font-weight: 600; text-decoration: none; }
      .nsc-sn-post:hover { color: var(--nsc-accent); text-decoration: underline; }
      body[data-nsc-sn-color="text"] { --nsc-sn-post-color: var(--nsc-text); }
      body[data-nsc-sn-color="accent"] { --nsc-sn-post-color: var(--nsc-accent); }
      body[data-nsc-sn-color="emerald"] { --nsc-sn-post-color: #047857; }
      body.dark-layout[data-nsc-sn-color="emerald"] { --nsc-sn-post-color: #34d399; }
      body[data-nsc-sn-color="amber"] { --nsc-sn-post-color: #b45309; }
      body.dark-layout[data-nsc-sn-color="amber"] { --nsc-sn-post-color: #fbbf24; }
      body[data-nsc-sn-color="indigo"] { --nsc-sn-post-color: #4f46e5; }
      body.dark-layout[data-nsc-sn-color="indigo"] { --nsc-sn-post-color: #9c9aff; }
      .nsc-nav-divider { width: 100%; height: 1px; background: var(--nsc-border); margin: 4px 0; flex: 0 0 1px; }
      .nsc-nav-bottom { flex: 0 0 auto; display: flex; flex-direction: column; gap: 2px; margin-top: 2px; }
      .nsc-nav-bottom .nsc-nav-item { flex: 0 0 auto; height: clamp(26px, 3.2vh, 34px); }
      .nsc-update-btn { color: var(--nsc-muted); font-size: 11.5px; }
      .nsc-update-btn.has-update {
        background: var(--nsc-accent-soft); color: var(--nsc-accent); font-weight: 600;
      }
      .nsc-update-btn.has-update .nsc-nav-badge {
        background: var(--nsc-accent); color: #fff; font-size: 9px; padding: 0 4px;
      }

      .nsc-pane-list {
        width: 294px; flex: 0 0 294px; background: var(--nsc-bg-list); backdrop-filter: blur(22px);
        border-right: 1px solid var(--nsc-border); display: flex; flex-direction: column; min-height: 0;
      }
      .nsc-list-head { position: relative; padding: 10px 10px 8px; border-bottom: 1px solid var(--nsc-border); display: flex; flex-direction: column; gap: 7px; z-index: 20; }
      .nsc-list-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 14px; font-weight: 700; min-width: 0; }
      #nsc-channel-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      .nsc-list-title-right { display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto; min-width: 0; }
      .nsc-list-mode-switch .nsc-ns-switch-item {
        display: inline-flex; align-items: center; gap: 3px; padding: 2px 6px; font-size: 11px; line-height: 1.3;
      }
      .nsc-list-mode-switch .nsc-ns-switch-item svg { width: 11px; height: 11px; flex: 0 0 auto; }
      .nsc-search-history-bar {
        display: none; padding: 5px 9px; border-radius: 10px;
        position: absolute; top: calc(100% + 4px); left: 8px; right: 8px; z-index: 45;
        background: var(--nsc-bg-card); backdrop-filter: blur(20px);
        border: 1px solid var(--nsc-border);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.16);
      }
      .nsc-search-history-bar.is-open { display: block; }
      .nsc-search-hist-chips {
        display: flex; align-items: center; flex-wrap: nowrap; gap: 5px; overflow-x: auto; overflow-y: hidden;
      }
      .nsc-search-hist-chip-wrap {
        display: inline-flex; align-items: center; flex: 0 0 auto; max-width: 100%; border-radius: 7px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        overflow: hidden; transition: border-color 0.12s ease, background 0.12s ease;
      }
      .nsc-search-hist-chip-wrap:is(:hover, :focus-within) { border-color: var(--nsc-accent); }
      .nsc-search-hist-chip-wrap button:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      .nsc-search-hist-chip {
        display: block; min-width: 0; max-width: 185px; padding: 2px 6px;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        border: none; background: transparent; color: var(--nsc-text); font-size: 11px; cursor: pointer;
      }
      .nsc-search-hist-chip:hover { color: var(--nsc-accent); }
      .nsc-search-hist-act {
        display: inline-flex; align-items: center; justify-content: center;
        width: 18px; height: 20px; padding: 0; border: none; border-left: 1px solid var(--nsc-border);
        background: transparent; color: var(--nsc-muted); font-size: 10.5px; cursor: pointer; flex: 0 0 auto;
        transition: color 0.12s ease, background 0.12s ease;
      }
      .nsc-search-hist-act:hover { color: #ff3b30; background: rgba(255, 59, 48, 0.12); }
      .nsc-search-source-badge {
        display: inline-flex; align-items: center; padding: 0 4px; border-radius: 4px;
        font-size: 9.5px; font-weight: 600; background: var(--nsc-accent-soft); color: var(--nsc-accent);
        flex: 0 0 auto;
      }
      .nsc-search-source-badge.is-local {
        background: rgba(52, 199, 89, 0.14); color: #15803d;
      }
      body.dark-layout .nsc-search-source-badge.is-local { color: #4ade80; }
      mark.nsc-hl {
        background: rgba(250, 204, 21, 0.35); color: inherit; padding: 0 1px; border-radius: 2px;
      }
      body.dark-layout mark.nsc-hl { background: rgba(250, 204, 21, 0.28); }
      .nsc-search-user-meta {
        display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 10.5px; color: var(--nsc-muted);
      }
      .nsc-search-wrap {
        position: relative; display: flex; align-items: center; width: 100%; min-width: 0;
      }
      .nsc-search-input {
        width: 100%; box-sizing: border-box; height: 28px; padding: 0 10px; border-radius: 8px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover); color: var(--nsc-text); font-size: 12px; outline: none;
      }
      .nsc-search-wrap .nsc-search-input {
        width: 100%; padding-right: 28px;
      }
      .nsc-search-input:focus { border-color: var(--nsc-accent); background: var(--nsc-bg-card); }
      .nsc-search-clear {
        position: absolute; right: 5px; top: 50%; transform: translateY(-50%);
        width: 20px; height: 20px; padding: 0; border: none; border-radius: 5px;
        background: transparent; color: var(--nsc-muted);
        display: none; align-items: center; justify-content: center;
        cursor: pointer; transition: color 0.12s ease, background 0.12s ease;
      }
      .nsc-search-clear.is-visible { display: inline-flex; }
      .nsc-search-clear:hover { color: var(--nsc-text); background: var(--nsc-hover); }
      .nsc-search-clear svg { width: 11.5px; height: 11.5px; }
      .nsc-list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 4px; flex-wrap: nowrap; min-width: 0; }
      .nsc-ns-switch {
        display: inline-flex; align-items: stretch; flex-wrap: nowrap; border-radius: 6px; overflow: hidden;
        border: 1px solid var(--nsc-switch-border, rgba(0, 0, 0, 0.22));
        background: var(--nsc-switch-track, #8c9198);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08); flex-shrink: 0; box-sizing: border-box; max-width: 100%;
      }
      .nsc-ns-switch.is-wrap { flex-wrap: wrap; }
      .nsc-ns-switch-item {
        border: none; margin: 0; border-radius: 0; padding: 3px 8px;
        font-size: 11px; font-weight: 600; line-height: 1.35; white-space: nowrap; cursor: pointer;
        background: transparent; color: var(--nsc-switch-inactive, #ffffff);
        transition: background 0.14s ease, color 0.14s ease;
      }
      .nsc-ns-switch-item + .nsc-ns-switch-item {
        border-left: 1px solid var(--nsc-switch-divider, rgba(255, 255, 255, 0.22));
      }
      .nsc-ns-switch-item.is-active,
      .nsc-ns-switch-item.is-active + .nsc-ns-switch-item {
        border-left-color: transparent;
      }
      .nsc-ns-switch-item:not(.is-active):hover {
        background: rgba(255, 255, 255, 0.12);
      }
      .nsc-ns-switch-item.is-active {
        background: var(--nsc-switch-active-bg, #ffffff);
        color: var(--nsc-switch-active-text, #1d1d1f);
        box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.06);
      }
      .nsc-ext-ico {
        display: inline-flex; align-items: center; justify-content: center;
        width: 11px; height: 11px; margin-left: 3px; vertical-align: -1.5px;
        opacity: 0.85; flex: 0 0 auto;
      }
      .nsc-ext-ico svg { width: 100%; height: 100%; display: block; }
      .nsc-mini-btn {
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-muted);
        font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: var(--nsc-control-radius); cursor: pointer; white-space: nowrap;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex-shrink: 0;
        transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
      }
      .nsc-mini-btn:hover, .nsc-mini-btn.is-active { color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-mac-toolbar-group {
        display: inline-flex; align-items: stretch; border-radius: var(--nsc-control-radius); overflow: hidden;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04); flex-shrink: 0;
      }
      .nsc-mac-toolbar-group > button,
      .nsc-mac-toolbar-group > a {
        border: none !important; border-radius: 0 !important; margin: 0 !important;
        background: transparent; color: var(--nsc-muted); font-size: 11.5px; font-weight: 600;
        padding: 4px 9px; min-height: 25px; box-sizing: border-box;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        cursor: pointer; text-decoration: none !important; white-space: nowrap;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-mac-toolbar-group > button + button,
      .nsc-mac-toolbar-group > button + a,
      .nsc-mac-toolbar-group > a + button,
      .nsc-mac-toolbar-group > a + a {
        border-left: 1px solid var(--nsc-border) !important;
      }
      .nsc-mac-toolbar-group > button:hover:not(:disabled),
      .nsc-mac-toolbar-group > a:hover {
        background: var(--nsc-hover); color: var(--nsc-text);
      }
      .nsc-mac-toolbar-group > button.is-active,
      .nsc-mac-toolbar-group > a.is-active {
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
      }
      .nsc-mac-toolbar-group > button.is-collect.is-active {
        background: rgba(245, 158, 11, 0.14); color: #d97706;
      }
      .nsc-mac-toolbar-group > button svg,
      .nsc-mac-toolbar-group > a svg { width: 12.5px; height: 12.5px; flex: 0 0 12.5px; }
      .nsc-mac-toolbar-group > .nsc-chrome-icon,
      .nsc-ns-switch > .nsc-chrome-icon { padding-inline: 0; min-block-size: 25px; }
      .nsc-mac-toolbar-group > .nsc-chrome-icon > svg,
      .nsc-ns-switch > .nsc-chrome-icon > svg { width: 13px; height: 13px; flex: 0 0 13px; }

      .nsc-topic-scroll { flex: 1; overflow-y: auto; padding: 6px; }
      .nsc-topic-item {
        display: flex; align-items: flex-start; gap: 8px; padding: 8px 9px; margin-bottom: 2px;
        border-radius: 9px; cursor: pointer; transition: background 0.12s ease;
      }
      .nsc-topic-item:hover { background: var(--nsc-hover); }
      .nsc-topic-item.is-selected { background: var(--nsc-active-item); }
      .nsc-topic-item.is-read .nsc-topic-title { color: var(--nsc-muted); font-weight: 400; }
      .nsc-topic-item.is-selected.is-read .nsc-topic-title { color: var(--nsc-text); font-weight: 500; }

      .nsc-topic-avatar { width: 32px; height: 32px; border-radius: 50%; flex: 0 0 32px; object-fit: cover; background: var(--nsc-hover); }
      .nsc-topic-avatar-fb {
        width: 32px; height: 32px; border-radius: 50%; flex: 0 0 32px;
        background: linear-gradient(135deg, #007aff, #5ac8fa);
        color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center;
      }
      .nsc-topic-body { flex: 1; min-width: 0; }
      .nsc-topic-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 5px; }
      .nsc-topic-title {
        font-size: 12.5px; font-weight: 600; line-height: 1.38; color: var(--nsc-text);
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .nsc-topic-meta { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; font-size: 11px; color: var(--nsc-muted); gap: 6px; }
      .nsc-badge-dot {
        width: 7px; height: 7px; border-radius: 50%; flex: 0 0 7px; margin-top: 5px;
        background: var(--nsc-unread-dot-bg, var(--nsc-accent));
        box-shadow: 0 0 0 2px var(--nsc-unread-dot-glow, rgba(0, 122, 255, 0.14));
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-badge-dot {
        background: var(--nsc-unread-dot-bg, #d97706);
        box-shadow: 0 0 0 2px var(--nsc-unread-dot-glow, rgba(217, 119, 6, 0.18));
      }
      body.nsc-app-active.dark-layout .nsc-badge-dot {
        background: var(--nsc-unread-dot-bg, #38bdf8);
        box-shadow: 0 0 6px var(--nsc-unread-dot-glow, rgba(56, 189, 248, 0.58));
      }
      .nsc-badge-delta { padding: 1px 5px; border-radius: 5px; background: var(--nsc-accent); color: #fff; font-size: 10px; font-weight: 700; flex: 0 0 auto; font-variant-numeric: tabular-nums; }
      .nsc-badge-read { padding: 0 5px; border-radius: 4px; border: 1px solid var(--nsc-border); color: var(--nsc-muted); font-size: 10px; flex: 0 0 auto; }
      .nsc-load-more-btn {
        width: 100%; margin: 6px 0; padding: 6px; border-radius: 8px;
        border: 1px dashed var(--nsc-border); background: transparent;
        color: var(--nsc-muted); font-size: 11.5px; cursor: pointer;
      }
      .nsc-load-more-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); }

      .nsc-pane-chat {
        flex: 1 1 auto; min-width: 0; background: var(--nsc-bg-chat); backdrop-filter: blur(22px);
        display: flex; flex-direction: column; min-height: 0; position: relative;
      }
      .nsc-pane-nav,
      .nsc-pane-list,
      .nsc-pane-right {
        transition: width 0.16s ease, flex-basis 0.16s ease, opacity 0.14s ease, padding 0.16s ease;
      }
      #nsc-app-shell.is-nav-collapsed .nsc-pane-nav,
      #nsc-app-shell.is-list-collapsed .nsc-pane-list,
      #nsc-app-shell.is-right-collapsed .nsc-pane-right {
        width: 0 !important; flex-basis: 0 !important; min-width: 0 !important;
        padding-left: 0 !important; padding-right: 0 !important;
        border-left-width: 0 !important; border-right-width: 0 !important;
        opacity: 0; pointer-events: none;
      }
      .nsc-pane-divider {
        width: 0; flex: 0 0 0; position: relative; z-index: 45; overflow: visible;
      }
      .nsc-pane-toggle {
        position: absolute; top: 50%; left: 0; transform: translate(-50%, -50%);
        width: 18px; height: 48px; padding: 4px 0; border-radius: 7px;
        border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted);
        backdrop-filter: blur(12px);
        display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
        font-size: 10px; font-weight: 700; line-height: 1; cursor: pointer;
        opacity: 0.54; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
        transition: opacity 0.14s ease, color 0.14s ease, border-color 0.14s ease, background 0.14s ease, transform 0.14s ease;
      }
      .nsc-pane-toggle svg { width: 11px; height: 11px; flex: 0 0 11px; }
      .nsc-pane-toggle-arrow { font-size: 10.5px; line-height: 1; font-weight: 700; }
      .nsc-pane-toggle:hover,
      .nsc-pane-toggle.is-collapsed {
        opacity: 0.98; color: var(--nsc-accent); border-color: var(--nsc-accent);
        background: var(--nsc-bg-card);
      }
      .nsc-pane-toggle.is-collapsed {
        background: var(--nsc-accent-soft);
      }
      /* 错开左侧导航与帖子列表收缩按钮位置，任何折叠组合下均不重叠 */
      .nsc-pane-divider.for-nav .nsc-pane-toggle {
        top: 34%;
      }
      .nsc-pane-divider.for-list .nsc-pane-toggle {
        top: 66%;
      }
      .nsc-pane-divider.for-nav .nsc-pane-toggle.is-collapsed,
      .nsc-pane-divider.for-list .nsc-pane-toggle.is-collapsed {
        left: 4px; transform: translate(0, -50%);
      }
      .nsc-pane-divider.for-right .nsc-pane-toggle.is-collapsed {
        left: auto; right: 4px; transform: translate(0, -50%);
      }
      #nsc-app-shell.is-list-collapsed .nsc-msg-main,
      #nsc-app-shell.is-right-collapsed .nsc-msg-main {
        max-width: min(86%, 920px);
      }
      #nsc-app-shell.is-list-collapsed.is-right-collapsed .nsc-msg-main {
        max-width: min(92%, 1080px);
      }
      #nsc-app-shell.is-list-collapsed .nsc-thread-wrap,
      #nsc-app-shell.is-right-collapsed .nsc-thread-wrap {
        width: min(94%, 820px);
      }
      .nsc-chat-header {
        flex: 0 0 auto; position: relative; z-index: 2; box-sizing: border-box;
        padding: 9px 16px; border-bottom: 1px solid var(--nsc-border); background: var(--nsc-bg-right);
        display: flex; flex-direction: column; gap: 5px;
      }
      .nsc-chat-title-row { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; min-width: 0; width: 100%; }
      .nsc-chat-title {
        display: block; flex: 1 1 auto; min-width: 0; margin: 0;
        font-size: 14.5px; font-weight: 700; line-height: 1.44; padding: 1px 0;
        color: var(--nsc-text); overflow-wrap: anywhere; word-break: break-word;
        transition: color 0.14s ease;
      }
      .nsc-chat-title.is-copyable { cursor: pointer; }
      .nsc-chat-title.is-copyable:hover { color: var(--nsc-accent); }
      .nsc-chat-copy-tip {
        display: none; flex: 0 0 auto; font-size: 11px; font-weight: 600;
        padding: 1px 6px; border-radius: 5px;
        background: rgba(52, 199, 89, 0.16); color: #15803d;
      }
      body.dark-layout .nsc-chat-copy-tip { color: #4ade80; }
      .nsc-chat-copy-tip.is-show { display: inline-flex; align-items: center; }
      .nsc-chat-meta-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 4px 8px; flex-wrap: wrap; min-width: 0;
      }
      .nsc-chat-sub-group {
        display: flex; align-items: center; flex-wrap: wrap; gap: 3px 6px; min-width: 0;
      }
      .nsc-chat-subtitle { font-size: 11px; color: var(--nsc-muted); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .nsc-chat-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin-left: auto; min-width: 0; max-width: 100%; }
      .nsc-chat-action-group.nsc-mac-toolbar-group { flex-wrap: wrap; max-width: 100%; }
      .nsc-chat-action-group.nsc-mac-toolbar-group > .nsc-chat-action-btn {
        min-height: 23px; padding: 2px 6px; font-size: 11px;
      }
      #nsc-open-original-post-btn:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      .nsc-chat-action-btn.is-collect.is-active svg { fill: currentColor; }
      .nsc-vote-tip { align-self: center; font-size: 11px; line-height: 1.4; color: var(--nsc-text); }

      .nsc-floor-jump-box {
        display: inline-flex; align-items: center; height: 23px; box-sizing: border-box;
        border: 1px solid var(--nsc-border); border-radius: 6px;
        background: var(--nsc-bg-card); padding: 0 2px 0 6px; gap: 2px;
        box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.03);
      }
      .nsc-floor-jump-box:focus-within { border-color: var(--nsc-accent); }
      .nsc-floor-jump-input {
        width: 30px; border: none; background: transparent; color: var(--nsc-text);
        font-size: 11px; outline: none; font-variant-numeric: tabular-nums;
      }
      .nsc-floor-jump-btn {
        height: 17px; border: none; background: var(--nsc-accent-soft); color: var(--nsc-accent);
        font-size: 10.5px; font-weight: 600; border-radius: 4px; padding: 0 6px; cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-floor-jump-btn:hover { background: var(--nsc-accent); color: #fff; }

      .nsc-chat-messages {
        flex: 1; overflow-y: auto; padding: 14px 18px 18px;
        display: flex; flex-direction: column; gap: var(--nsc-chat-msg-gap, 12px); position: relative;
        transition: opacity 0.12s ease;
      }
      .nsc-chat-messages.is-switching {
        opacity: 0.52;
        pointer-events: none;
      }
      .nsc-empty-state { margin: auto; text-align: center; color: var(--nsc-muted); padding: 26px; font-size: 13px; }

      .nsc-page-divider {
        display: flex; align-items: center; justify-content: center; gap: 10px;
        margin: 6px 0; font-size: 11px; color: var(--nsc-muted);
      }
      .nsc-page-divider::before, .nsc-page-divider::after { content: ""; flex: 1; height: 1px; background: var(--nsc-border); }

      .nsc-msg { display: flex; align-items: flex-start; gap: 10px; max-width: 100%; position: relative; }
      .nsc-msg.is-right,
      .nsc-msg.is-self { flex-direction: row-reverse; }
      .nsc-msg.is-hidden-filter { display: none !important; }

      .nsc-avatar-col { flex: 0 0 38px; display: flex; flex-direction: column; align-items: center; }
      .nsc-avatar-btn { padding: 0; border: none; background: transparent; cursor: pointer; border-radius: 50%; overflow: hidden; display: block; }
      .nsc-avatar-btn img {
        width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block;
        box-shadow: 0 2px 6px rgba(0,0,0,0.10); transition: transform 0.14s ease;
      }
      .nsc-avatar-btn:hover img { transform: scale(1.06); }

      .nsc-msg-main { flex: 0 1 auto; min-width: 0; max-width: min(82%, 740px); display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
      .nsc-msg:has(.nsc-video-box) .nsc-msg-main { width: 100%; max-width: min(86%, 760px); }
      #nsc-app-shell.is-list-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main,
      #nsc-app-shell.is-right-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main {
        max-width: min(90%, 940px);
      }
      #nsc-app-shell.is-list-collapsed.is-right-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main {
        max-width: min(94%, 1080px);
      }
      .nsc-msg.is-op-card .nsc-msg-main { flex: 1 1 auto; max-width: calc(100% - 46px) !important; }
      .nsc-bubble-row:has(.nsc-video-box),
      .nsc-bubble:has(.nsc-video-box),
      .nsc-msg.is-op-card .nsc-bubble-row:has(.nsk-magic-tabs, table, pre, .nsc-video-box),
      .nsc-msg.is-op-card .nsc-bubble:has(.nsk-magic-tabs, table, pre, .nsc-video-box) {
        width: 100%; box-sizing: border-box;
      }
      .nsc-thread-item:has(.nsc-video-box) .nsc-thread-body { width: min(92%, 680px); max-width: 100%; }
      .nsc-thread-content:has(.nsc-video-box) { width: 100%; box-sizing: border-box; }
      .nsc-video-box {
        position: relative; width: 100%; max-width: 1040px; aspect-ratio: 16 / 9;
        margin: 6px 0; border-radius: 10px; overflow: hidden;
        background: #000; border: 1px solid var(--nsc-border); box-sizing: border-box;
      }
      .nsc-video-box iframe,
      .nsc-video-box video {
        display: block !important; width: 100% !important; height: 100% !important;
        min-height: 0 !important; max-height: none !important;
        border: 0 !important; margin: 0 !important;
      }
      .nsc-msg.is-right .nsc-msg-main,
      .nsc-msg.is-self .nsc-msg-main { align-items: flex-end; }
      .nsc-msg-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11px; color: var(--nsc-muted); }
      .nsc-msg.is-right .nsc-msg-meta,
      .nsc-msg.is-self .nsc-msg-meta { flex-direction: row-reverse; }
      .nsc-msg-author { font-weight: 600; color: var(--nsc-text); cursor: pointer; border: none; background: transparent; padding: 0; font-size: 12.5px; }
      .nsc-msg-author:hover { color: var(--nsc-accent); text-decoration: underline; }
      .nsc-lv-pill { font-size: 11px; padding: 0 2px; border-radius: 0; background: transparent; color: var(--nsc-accent); font-weight: 600; white-space: nowrap; }
      .nsc-lv-pill[data-lv="1"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="1"] { background: transparent !important; color: #dc2626 !important; }
      .nsc-lv-pill[data-lv="2"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="2"] { background: transparent !important; color: #ea580c !important; }
      .nsc-lv-pill[data-lv="3"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="3"] { background: transparent !important; color: #059669 !important; }
      .nsc-lv-pill[data-lv="4"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="4"] { background: transparent !important; color: #2563eb !important; }
      .nsc-lv-pill[data-lv="5"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="5"] { background: transparent !important; color: #b45309 !important; }
      .nsc-lv-pill[data-lv="6"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="6"] { background: transparent !important; color: #7c3aed !important; }
      body.dark-layout .nsc-lv-pill[data-lv="1"] { color: #f87171 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="2"] { color: #fb923c !important; }
      body.dark-layout .nsc-lv-pill[data-lv="3"] { color: #34d399 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="4"] { color: #60a5fa !important; }
      body.dark-layout .nsc-lv-pill[data-lv="5"] { color: #fbbf24 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="6"] { color: #a78bfa !important; }
      .nsc-op-pill { font-size: 10px; padding: 1px 6px; border-radius: 5px; background: rgba(245, 158, 11, 0.14); color: #d97706; font-weight: 700; }
      .nsc-role-pill {
        display: inline-flex; align-items: center; font-size: 10px; line-height: 1.35;
        padding: 1px 6px; border-radius: 5px; font-weight: 700; white-space: nowrap;
        background: rgba(100, 116, 139, 0.13); color: #475569;
      }
      .nsc-role-pill[data-role-tone="staff"] { background: rgba(220, 38, 38, 0.12); color: #dc2626; }
      .nsc-role-pill[data-role-tone="mediator"] { background: rgba(124, 58, 237, 0.12); color: #7c3aed; }
      .nsc-role-pill[data-role-tone="verified"] { background: rgba(5, 150, 105, 0.13); color: #059669; }
      .nsc-pin-pill {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: rgba(255, 59, 48, 0.13); color: #ff3b30; font-weight: 700;
        display: inline-flex; align-items: center; gap: 3px;
      }
      .nsc-pin-pill svg { width: 10px; height: 10px; }
      .nsc-floor-tag {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: var(--nsc-hover); color: var(--nsc-muted); font-weight: 600; cursor: pointer;
        transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
      }
      .nsc-floor-tag:hover { color: var(--nsc-accent); }
      .nsc-floor-tag.is-op-floor { background: rgba(245, 158, 11, 0.14); color: #d97706; }

      /* 智能楼层#颜色适配（8 色 macOS 语义色板 + 楼主琥珀色，楼层标签与 @楼层# 引用同色联动） */
      [data-floor-color="0"] { --nsc-fc-fg: #007aff; --nsc-fc-bg: rgba(0, 122, 255, 0.12); --nsc-fc-bd: rgba(0, 122, 255, 0.30); }
      [data-floor-color="1"] { --nsc-fc-fg: #059669; --nsc-fc-bg: rgba(16, 185, 129, 0.13); --nsc-fc-bd: rgba(16, 185, 129, 0.32); }
      [data-floor-color="2"] { --nsc-fc-fg: #7c3aed; --nsc-fc-bg: rgba(124, 58, 237, 0.12); --nsc-fc-bd: rgba(124, 58, 237, 0.30); }
      [data-floor-color="3"] { --nsc-fc-fg: #e11d48; --nsc-fc-bg: rgba(225, 29, 72, 0.12); --nsc-fc-bd: rgba(225, 29, 72, 0.30); }
      [data-floor-color="4"] { --nsc-fc-fg: #0891b2; --nsc-fc-bg: rgba(8, 145, 178, 0.12); --nsc-fc-bd: rgba(8, 145, 178, 0.30); }
      [data-floor-color="5"] { --nsc-fc-fg: #ea580c; --nsc-fc-bg: rgba(234, 88, 12, 0.12); --nsc-fc-bd: rgba(234, 88, 12, 0.30); }
      [data-floor-color="6"] { --nsc-fc-fg: #4f46e5; --nsc-fc-bg: rgba(79, 70, 229, 0.12); --nsc-fc-bd: rgba(79, 70, 229, 0.30); }
      [data-floor-color="7"] { --nsc-fc-fg: #0d9488; --nsc-fc-bg: rgba(13, 148, 136, 0.13); --nsc-fc-bd: rgba(13, 148, 136, 0.32); }
      [data-floor-color="op"] { --nsc-fc-fg: #d97706; --nsc-fc-bg: rgba(245, 158, 11, 0.14); --nsc-fc-bd: rgba(245, 158, 11, 0.32); }
      body.dark-layout [data-floor-color="0"] { --nsc-fc-fg: #60a5fa; --nsc-fc-bg: rgba(59, 130, 246, 0.20); --nsc-fc-bd: rgba(96, 165, 250, 0.38); }
      body.dark-layout [data-floor-color="1"] { --nsc-fc-fg: #34d399; --nsc-fc-bg: rgba(16, 185, 129, 0.20); --nsc-fc-bd: rgba(52, 211, 153, 0.38); }
      body.dark-layout [data-floor-color="2"] { --nsc-fc-fg: #a78bfa; --nsc-fc-bg: rgba(139, 92, 246, 0.22); --nsc-fc-bd: rgba(167, 139, 250, 0.38); }
      body.dark-layout [data-floor-color="3"] { --nsc-fc-fg: #fb7185; --nsc-fc-bg: rgba(244, 63, 94, 0.20); --nsc-fc-bd: rgba(251, 113, 133, 0.38); }
      body.dark-layout [data-floor-color="4"] { --nsc-fc-fg: #22d3ee; --nsc-fc-bg: rgba(6, 182, 212, 0.20); --nsc-fc-bd: rgba(34, 211, 238, 0.38); }
      body.dark-layout [data-floor-color="5"] { --nsc-fc-fg: #fb923c; --nsc-fc-bg: rgba(249, 115, 22, 0.20); --nsc-fc-bd: rgba(251, 146, 60, 0.38); }
      body.dark-layout [data-floor-color="6"] { --nsc-fc-fg: #818cf8; --nsc-fc-bg: rgba(99, 102, 241, 0.22); --nsc-fc-bd: rgba(129, 140, 248, 0.38); }
      body.dark-layout [data-floor-color="7"] { --nsc-fc-fg: #2dd4bf; --nsc-fc-bg: rgba(20, 184, 166, 0.20); --nsc-fc-bd: rgba(45, 212, 191, 0.38); }
      body.dark-layout [data-floor-color="op"] { --nsc-fc-fg: #fbbf24; --nsc-fc-bg: rgba(245, 158, 11, 0.20); --nsc-fc-bd: rgba(251, 191, 36, 0.38); }

      .nsc-floor-tag[data-floor-color]:not(.is-op-floor) {
        background: var(--nsc-fc-bg);
        color: var(--nsc-fc-fg);
      }
      .nsc-floor-tag[data-floor-color]:hover,
      .nsc-floor-tag.is-floor-hover {
        box-shadow: 0 0 0 1.5px var(--nsc-fc-bd, var(--nsc-accent));
      }
      .nsc-msg.is-floor-hover > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
      .nsc-thread-item.is-floor-hover > .nsc-thread-body > .nsc-thread-content {
        box-shadow: 0 0 0 2px var(--nsc-accent-soft), 0 4px 14px rgba(0, 0, 0, 0.08);
      }

      .nsc-bubble-row { display: inline-flex; align-items: flex-end; gap: 6px; max-width: 100%; position: relative; }
      .nsc-msg.is-right .nsc-bubble-row,
      .nsc-msg.is-self .nsc-bubble-row { flex-direction: row-reverse; }

      .nsc-bubble {
        background: var(--nsc-bubble-other); color: var(--nsc-text);
        border: 1px solid rgba(0, 0, 0, 0.06); border-radius: 14px 14px 14px 4px;
        padding: 8px 13px; font-size: 13.5px; line-height: var(--nsc-chat-line-height, 1.55); word-break: break-word;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 3px 10px rgba(0, 0, 0, 0.025);
        width: fit-content; max-width: 100%;
      }
      body.nsc-app-active.dark-layout .nsc-bubble { border-color: rgba(255, 255, 255, 0.10); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 8px rgba(0, 0, 0, 0.22); }
      .nsc-bubble p { margin: 4px 0; }
      .nsc-bubble > p:first-child { margin-top: 0; }
      .nsc-bubble > p:last-child { margin-bottom: 0; }
      .nsc-msg.is-right .nsc-bubble {
        border-radius: 14px 14px 4px 14px;
      }
      .nsc-msg.is-op-bubble .nsc-bubble {
        background: var(--nsc-bubble-op); color: var(--nsc-text);
        border-color: rgba(245, 158, 11, 0.26);
        border-radius: 14px 14px 14px 4px; width: fit-content;
      }
      .nsc-msg.is-op-card .nsc-bubble-row { display: block; width: 100%; }
      .nsc-msg.is-op-card .nsc-bubble,
      body.nsc-app-active.dark-layout .nsc-msg.is-op-card .nsc-bubble {
        width: 100%; max-width: 100%; box-sizing: border-box;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 10px;
        padding: 14px 18px; box-shadow: none;
      }
      .nsc-msg.is-op-card .nsc-bubble.has-img-grid-only,
      .nsc-msg.is-op-bubble .nsc-bubble.has-img-grid-only,
      .nsc-bubble.has-img-grid-only {
        width: fit-content !important; max-width: 100%;
        padding: 6px !important; border-radius: 12px;
      }
      .nsc-msg.is-op-card .nsc-bubble-row:has(> .nsc-bubble.has-img-grid-only) {
        display: inline-flex; width: fit-content; max-width: 100%;
      }
      .nsc-msg.is-self .nsc-bubble {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
        color: var(--nsc-bubble-self-text);
        border-radius: 14px 14px 4px 14px; border-color: transparent;
        box-shadow: 0 2px 8px rgba(0, 122, 255, 0.22);
      }

      /* 帖子/评论正文超链接绿色高亮（排除楼层引用、卡片与图片链接） */
      .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #047857;
        background: rgba(16, 185, 129, 0.11);
        padding: 0 4px;
        border-radius: 5px;
        text-decoration: underline;
        text-underline-offset: 2px;
        text-decoration-color: rgba(4, 120, 87, 0.45);
        font-weight: 500;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: #065f46;
        background: rgba(16, 185, 129, 0.18);
      }
      body.nsc-app-active.dark-layout .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #34d399;
        background: rgba(52, 211, 153, 0.14);
        text-decoration-color: rgba(52, 211, 153, 0.45);
      }
      body.nsc-app-active.dark-layout .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active.dark-layout .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: #6ee7b7;
        background: rgba(52, 211, 153, 0.24);
      }
      .nsc-bubble a.nsc-mention-link,
      .nsc-thread-content a.nsc-mention-link {
        display: inline-block; padding: 0 4px; margin: 0 1px; border-radius: 5px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent) !important;
        font-weight: 600; text-decoration: none !important; cursor: pointer;
        transition: background 0.12s ease;
      }
      .nsc-bubble a.nsc-mention-link:hover,
      .nsc-thread-content a.nsc-mention-link:hover {
        background: color-mix(in srgb, var(--nsc-accent) 22%, transparent); text-decoration: underline !important;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a.nsc-mention-link,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a.nsc-mention-link {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.20));
        color: var(--nsc-bubble-self-text, #ffffff) !important;
      }
      .nsc-bubble a.nsc-decoded-email,
      .nsc-thread-content a.nsc-decoded-email {
        color: var(--nsc-accent);
        text-decoration: none;
        font-weight: 500;
      }
      .nsc-bubble a.nsc-decoded-email:hover,
      .nsc-thread-content a.nsc-decoded-email:hover {
        text-decoration: underline;
      }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: var(--nsc-bubble-self-text, #ffffff);
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.18));
        text-decoration-color: currentColor;
      }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active.dark-layout .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active.dark-layout .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: var(--nsc-bubble-self-text, #ffffff);
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.28));
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href],
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href],
      body.nsc-app-active.dark-layout .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href],
      body.nsc-app-active.dark-layout .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href] {
        color: var(--nsc-accent);
        background: var(--nsc-accent-soft);
        text-decoration-color: currentColor;
      }
      .nsc-bubble a:has(> img),
      .nsc-thread-content a:has(> img) {
        background: transparent !important;
        padding: 0 !important;
        text-decoration: none !important;
      }

      .nsc-bubble img,
      .nsc-bubble img.nsc-zoomable-img,
      .nsc-thread-content img,
      .nsc-thread-content img.nsc-zoomable-img {
        max-width: min(100%, var(--nsc-chat-img-max-w, 480px)) !important; max-height: var(--nsc-chat-img-max-h, 320px) !important;
        width: auto !important; height: auto !important; object-fit: contain;
        border-radius: 10px; display: block; margin: 6px 0; cursor: zoom-in;
        border: 1px solid var(--nsc-border); background: rgba(0, 0, 0, 0.02);
      }
      .nsc-bubble img.emoji,
      .nsc-bubble img.sticker,
      .nsc-bubble img[class*="emoji"],
      .nsc-bubble img[alt^=":"][alt$=":"],
      .nsc-thread-content img.emoji,
      .nsc-thread-content img.sticker,
      .nsc-thread-content img[class*="emoji"],
      .nsc-thread-content img[alt^=":"][alt$=":"],
      .nsc-bubble img[src*="/emotion/"],
      .nsc-bubble img[src*="/sticker"],
      .nsc-thread-content img[src*="/emotion/"],
      .nsc-thread-content img[src*="/sticker"] {
        height: 34px !important; width: auto !important;
        max-width: 48px !important; max-height: 36px !important;
        display: inline-block !important; vertical-align: middle !important;
        margin: 0 2px !important; border: none !important; border-radius: 0 !important;
        background: transparent; cursor: default;
      }
      .nsc-bubble video.sticker,
      .nsc-bubble video.emoji,
      .nsc-bubble video[src*="/sticker"],
      .nsc-bubble video[src*="/emotion"],
      .nsc-thread-content video.sticker,
      .nsc-thread-content video.emoji,
      .nsc-thread-content video[src*="/sticker"],
      .nsc-thread-content video[src*="/emotion"] {
        height: 34px !important; max-width: 48px !important; max-height: 36px !important;
        width: auto !important; background: transparent !important; border-radius: 4px;
        vertical-align: middle; object-fit: contain; display: inline-block;
        margin: 0 2px; border: none;
      }
      .nsc-img-link-wrap {
        position: relative; display: inline-block; max-width: 100%;
        line-height: 0; border-radius: 8px; margin: 6px 0;
      }
      .nsc-img-link-wrap img,
      .nsc-img-link-wrap img.nsc-zoomable-img {
        margin: 0 !important;
      }
      .nsc-img-zoom-pill {
        position: absolute; right: 6px; bottom: 6px; z-index: 3;
        width: 22px; height: 22px; padding: 0; border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.24);
        background: rgba(15, 23, 42, 0.72); color: #ffffff;
        backdrop-filter: blur(6px);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: zoom-in; opacity: 0;
        transition: opacity 0.14s ease, background 0.14s ease, transform 0.14s ease;
      }
      .nsc-img-zoom-pill svg { width: 13px; height: 13px; pointer-events: none; }
      .nsc-img-link-wrap:hover .nsc-img-zoom-pill,
      .nsc-img-zoom-pill:focus-visible {
        opacity: 1;
      }
      .nsc-img-zoom-pill:hover {
        background: rgba(0, 122, 255, 0.88);
        transform: scale(1.06);
      }

      /* 帖子多图自适应宫格画廊（统一圆角缩略图裁切铺满，消除异形长宽留白与直角溢出，点击灯箱看完整原图） */
      .nsc-img-grid {
        display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px; margin: 2px 0; width: min(100%, 540px); box-sizing: border-box;
        --nsc-grid-ar: 4 / 3;
      }
      .nsc-img-grid.cols-1 {
        grid-template-columns: minmax(0, 1fr);
        width: min(100%, 540px);
      }
      .nsc-img-grid.cols-2 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        width: min(100%, 440px);
      }
      .nsc-img-grid.ratio-wide { --nsc-grid-ar: 16 / 10; }
      .nsc-img-grid.ratio-landscape { --nsc-grid-ar: 4 / 3; }
      .nsc-img-grid.ratio-square { --nsc-grid-ar: 1 / 1; width: min(100%, 460px); }
      .nsc-img-grid.cols-2.ratio-square { width: min(100%, 400px); }
      .nsc-img-grid.ratio-portrait { --nsc-grid-ar: 3 / 4; width: min(100%, 450px); }
      .nsc-img-grid.cols-2.ratio-portrait { width: min(100%, 380px); }

      .nsc-img-grid > a,
      .nsc-img-grid > .nsc-img-link-wrap {
        display: block; width: 100%; height: 100%; margin: 0 !important;
        border-radius: 9px; overflow: hidden; box-sizing: border-box;
      }
      .nsc-img-grid img.nsc-zoomable-img {
        width: 100% !important; height: auto !important;
        aspect-ratio: var(--nsc-grid-ar, 4 / 3);
        max-width: none !important; max-height: none !important;
        object-fit: cover !important; object-position: center 22%;
        margin: 0 !important; border-radius: 9px !important;
        border: 1px solid var(--nsc-border); box-sizing: border-box;
        background: var(--nsc-hover); display: block;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .nsc-img-grid.ratio-banner img.nsc-zoomable-img {
        aspect-ratio: auto !important;
        max-height: 280px !important;
        object-fit: contain !important;
      }
      .nsc-img-grid img.nsc-zoomable-img:hover {
        transform: scale(1.015); box-shadow: 0 5px 16px rgba(0,0,0,0.16);
      }

      /* 测评帖魔术标签页 (.nsk-magic-tabs) 适配与交互样式（保持原生直系结构，避免触发站点校验提示） */
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tabs {
        display: flex !important; flex-wrap: wrap !important; align-items: center; gap: 4px;
        width: 100%; box-sizing: border-box;
        margin: 4px 0; padding: 7px 9px 8px !important;
        border: 1px solid var(--nsc-border) !important; border-radius: 12px !important;
        background: var(--nsc-bg-card) !important; color: var(--nsc-text) !important;
        overflow: hidden;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title {
        display: inline-flex !important; align-items: center; order: 0 !important;
        padding: 4px 10px !important; margin: 0 !important;
        border-radius: 7px !important; border: 1px solid transparent !important;
        font-size: 12px !important; font-weight: 500;
        color: var(--nsc-muted) !important; background: transparent !important;
        cursor: pointer; user-select: none; transition: all 0.13s ease;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title:hover {
        color: var(--nsc-text) !important; background: var(--nsc-hover) !important;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title:is(.is-active, .active) {
        color: var(--nsc-accent) !important; background: var(--nsc-accent-soft) !important;
        border-color: color-mix(in srgb, var(--nsc-accent) 30%, transparent) !important; font-weight: 600 !important;
        box-shadow: none !important;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-body {
        order: 100 !important; flex: 0 0 100% !important; width: 100% !important;
        box-sizing: border-box !important; margin: 5px 0 0 !important;
        padding: 6px 0 0 !important;
        border-top: 1px solid var(--nsc-border) !important;
      }
      .nsc-bubble .nsk-magic-tab-body > :first-child,
      .nsc-thread-content .nsk-magic-tab-body > :first-child,
      .nsc-u-preview .nsk-magic-tab-body > :first-child {
        margin-top: 0 !important;
      }
      .nsc-bubble .nsk-magic-tab-body > :last-child,
      .nsc-thread-content .nsk-magic-tab-body > :last-child,
      .nsc-u-preview .nsk-magic-tab-body > :last-child {
        margin-bottom: 0 !important;
      }
      .nsc-bubble .nsk-magic-tab-body > p:empty,
      .nsc-thread-content .nsk-magic-tab-body > p:empty,
      .nsc-u-preview .nsk-magic-tab-body > p:empty {
        display: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img,
      .nsc-u-preview .nsk-magic-tab-body img.nsc-zoomable-img {
        margin: 4px auto !important;
        width: auto !important; max-width: 100% !important;
        height: auto !important; max-height: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full,
      .nsc-u-preview .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full {
        width: 100% !important;
      }

      .nsc-bubble pre {
        position: relative; max-width: 100%; overflow-x: auto;
        margin: 6px 0; padding: 12px 12px 10px; border-radius: 9px; background: rgba(0,0,0,0.05);
        border: 1px solid var(--nsc-border);
      }
      body.dark-layout .nsc-bubble pre { background: rgba(0,0,0,0.34); }
      .nsc-bubble pre.has-copy-btn,
      .nsc-u-preview pre.has-copy-btn { padding-top: 28px; }
      .nsc-copy-code-btn {
        position: absolute; top: 6px; right: 6px; z-index: 2;
        display: inline-flex; align-items: center; gap: 4px;
        height: 20px; padding: 0 7px; border-radius: 6px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        color: var(--nsc-muted); font-size: 10.5px; font-weight: 600;
        cursor: pointer; opacity: 0.78; transition: all 0.14s ease;
        font-family: var(--mac-font);
      }
      .nsc-copy-code-btn svg { width: 11px; height: 11px; }
      .nsc-bubble pre:hover .nsc-copy-code-btn,
      .nsc-thread-content pre:hover .nsc-copy-code-btn,
      .nsc-u-preview pre:hover .nsc-copy-code-btn { opacity: 1; }
      .nsc-copy-code-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); }
      .nsc-copy-code-btn.is-copied { color: var(--nsc-green); border-color: var(--nsc-green); opacity: 1; }
      .nsc-thread-content pre {
        position: relative; max-width: 100%; overflow-x: auto;
        padding: 10px 10px 8px; border-radius: 8px; background: rgba(0,0,0,0.05);
        border: 1px solid var(--nsc-border);
      }
      body.dark-layout .nsc-thread-content pre { background: rgba(0,0,0,0.34); }
      .nsc-thread-content pre.has-copy-btn { padding-top: 26px; }

      .nsc-bubble pre:not(.nsc-ansi-pre),
      .nsc-thread-content pre:not(.nsc-ansi-pre),
      .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #f1f5f9) !important;
        color: var(--nsc-code-text, #1e293b) !important;
        border: 1px solid var(--nsc-border);
      }
      body.nsc-theme-dusk .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-theme-dusk .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.nsc-theme-dusk .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #e9e4d9) !important;
        color: var(--nsc-code-text, #2d2926) !important;
      }
      body.dark-layout .nsc-bubble pre:not(.nsc-ansi-pre),
      body.dark-layout .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.dark-layout .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, rgba(15, 23, 42, 0.72)) !important;
        color: var(--nsc-code-text, #e2e8f0) !important;
      }
      body.nsc-custom-theme-on .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-u-preview pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #f1f5f9) !important;
        color: var(--nsc-code-text, #1e293b) !important;
      }
      .nsc-bubble pre:not(.nsc-ansi-pre) code,
      .nsc-thread-content pre:not(.nsc-ansi-pre) code,
      .nsc-u-preview pre:not(.nsc-ansi-pre) code,
      .nsc-bubble pre:not(.nsc-ansi-pre) .hljs,
      .nsc-thread-content pre:not(.nsc-ansi-pre) .hljs,
      .nsc-u-preview pre:not(.nsc-ansi-pre) .hljs {
        background: transparent !important;
        color: inherit !important;
        padding: 0 !important;
      }
      .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) .hljs *,
      .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) .hljs * {
        color: inherit !important;
      }

      /* ANSI 终端代码块渲染样式 */
      .nsc-bubble pre.nsc-ansi-pre,
      .nsc-thread-content pre.nsc-ansi-pre,
      .nsc-u-preview pre.nsc-ansi-pre {
        position: relative;
        padding: 10px 10px 8px;
        background: #181b22 !important;
        color: #e5e7eb !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        border-radius: 10px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 12.5px;
        line-height: 1.48;
        white-space: pre;
        overflow-x: auto;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      }
      .nsc-bubble pre.nsc-ansi-pre code,
      .nsc-thread-content pre.nsc-ansi-pre code,
      .nsc-u-preview pre.nsc-ansi-pre code {
        background: transparent !important;
        color: inherit;
        padding: 0;
        white-space: pre;
        font-family: inherit;
      }
      .nsc-ansi-pre .nsc-copy-code-btn {
        background: rgba(42, 46, 56, 0.92);
        border-color: rgba(255, 255, 255, 0.16);
        color: #cbd5e1;
      }
      .nsc-ansi-pre .nsc-copy-code-btn:hover {
        color: #60a5fa;
        border-color: #60a5fa;
      }

      /* Markdown 表格边框、间距与横向滚动包装器 */
      .nsc-table-wrap {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        margin: 8px 0;
        border: 1px solid var(--nsc-border);
        border-radius: 10px;
        background: var(--nsc-bg-card);
        color: var(--nsc-text);
      }
      .nsc-table-wrap table,
      .nsc-bubble table,
      .nsc-thread-content table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        line-height: 1.48;
        color: var(--nsc-text);
        margin: 0;
      }
      .nsc-bubble th,
      .nsc-bubble td,
      .nsc-thread-content th,
      .nsc-thread-content td {
        padding: 7px 11px;
        border-bottom: 1px solid var(--nsc-border);
        border-right: 1px solid var(--nsc-border);
        text-align: left;
        vertical-align: top;
      }
      .nsc-bubble tr th:last-child,
      .nsc-bubble tr td:last-child,
      .nsc-thread-content tr th:last-child,
      .nsc-thread-content tr td:last-child {
        border-right: none;
      }
      .nsc-bubble tbody tr:last-child td,
      .nsc-thread-content tbody tr:last-child td {
        border-bottom: none;
      }
      .nsc-bubble thead th,
      .nsc-thread-content thead th {
        background: var(--nsc-hover);
        font-weight: 700;
        color: var(--nsc-text);
        white-space: nowrap;
      }
      .nsc-bubble tbody tr:nth-child(even) td,
      .nsc-thread-content tbody tr:nth-child(even) td {
        background: rgba(128, 128, 128, 0.035);
      }
      .nsc-bubble blockquote,
      .nsc-thread-content blockquote {
        margin: 0 0 8px; padding: 6px 10px; border-left: 3px solid var(--nsc-accent);
        background: var(--nsc-quote-bg); border-radius: 6px; font-size: 12px;
        color: var(--nsc-muted);
        color: color-mix(in srgb, var(--nsc-text) 80%, var(--nsc-muted));
        max-height: 68px; overflow: hidden; cursor: pointer;
      }
      .nsc-msg.is-op-card .nsc-bubble blockquote,
      .nsc-bubble blockquote.markdown-alert,
      .nsc-thread-content blockquote.markdown-alert,
      .nsc-bubble blockquote:has(.markdown-alert),
      .nsc-thread-content blockquote:has(.markdown-alert),
      .nsc-bubble blockquote.is-expanded,
      .nsc-thread-content blockquote.is-expanded { max-height: none; overflow: visible; }
      .nsc-msg.is-op-card .nsc-bubble blockquote,
      .nsc-bubble blockquote.markdown-alert,
      .nsc-thread-content blockquote.markdown-alert { cursor: default; }

      /* NodeSeek .post-content 完整 Markdown 语法样式（有序/无序列表/任务列表/折叠/警示块/行内元素） */
      .nsc-bubble details,
      .nsc-thread-content details,
      .nsc-u-preview details {
        margin: 8px 0; padding: 8px 12px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-bubble summary,
      .nsc-thread-content summary,
      .nsc-u-preview summary {
        cursor: pointer; font-weight: 600; color: var(--nsc-text); user-select: none;
      }
      .nsc-bubble details[open] > summary,
      .nsc-thread-content details[open] > summary,
      .nsc-u-preview details[open] > summary { margin-bottom: 6px; }
      .nsc-bubble .markdown-alert,
      .nsc-thread-content .markdown-alert,
      .nsc-u-preview .markdown-alert {
        margin: 8px 0; padding: 8px 12px; border-radius: 8px;
        border-left: 3px solid var(--nsc-accent); background: var(--nsc-accent-soft);
        color: var(--nsc-text); font-size: 13px;
      }
      .nsc-bubble .markdown-alert.markdown-alert-tip,
      .nsc-thread-content .markdown-alert.markdown-alert-tip,
      .nsc-u-preview .markdown-alert.markdown-alert-tip { border-left-color: #16a34a; background: rgba(22, 163, 74, 0.10); }
      .nsc-bubble .markdown-alert.markdown-alert-warning,
      .nsc-thread-content .markdown-alert.markdown-alert-warning,
      .nsc-u-preview .markdown-alert.markdown-alert-warning { border-left-color: #ea580c; background: rgba(234, 88, 12, 0.11); }
      .nsc-bubble .markdown-alert.markdown-alert-caution,
      .nsc-thread-content .markdown-alert.markdown-alert-caution,
      .nsc-u-preview .markdown-alert.markdown-alert-caution { border-left-color: #dc2626; background: rgba(220, 38, 38, 0.10); }
      .nsc-bubble .markdown-alert.markdown-alert-important,
      .nsc-thread-content .markdown-alert.markdown-alert-important,
      .nsc-u-preview .markdown-alert.markdown-alert-important { border-left-color: #7c3aed; background: rgba(124, 58, 237, 0.10); }
      .nsc-bubble kbd,
      .nsc-thread-content kbd,
      .nsc-u-preview kbd {
        display: inline-block; padding: 1px 5px; font-size: 11px; font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        border: 1px solid var(--nsc-border); border-bottom-width: 2px;
        border-radius: 5px; background: var(--nsc-bg-card); color: var(--nsc-text);
      }
      .nsc-bubble mark,
      .nsc-thread-content mark,
      .nsc-u-preview mark {
        padding: 0 3px; border-radius: 3px;
        background: rgba(250, 204, 21, 0.38); color: inherit;
      }
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3, .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3, .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6,
      .nsc-u-preview h1, .nsc-u-preview h2, .nsc-u-preview h3, .nsc-u-preview h4, .nsc-u-preview h5, .nsc-u-preview h6 {
        margin: 8px 0 5px; font-weight: 700; line-height: 1.42;
      }
      .nsc-bubble h1, .nsc-thread-content h1, .nsc-u-preview h1 { font-size: 1.28em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h2, .nsc-thread-content h2, .nsc-u-preview h2 { font-size: 1.15em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h3, .nsc-thread-content h3, .nsc-u-preview h3 { font-size: 1.06em; }
      .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6,
      .nsc-u-preview h4, .nsc-u-preview h5, .nsc-u-preview h6 {
        font-size: 1em; color: var(--nsc-text);
      }
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3,
      .nsc-u-preview h1, .nsc-u-preview h2, .nsc-u-preview h3 { color: #0e8a4d; }
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h1,
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h2,
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h3,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h1,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h2,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h3,
      body.nsc-app-active.nsc-theme-dusk .nsc-u-preview h1,
      body.nsc-app-active.nsc-theme-dusk .nsc-u-preview h2,
      body.nsc-app-active.nsc-theme-dusk .nsc-u-preview h3 { color: #15803d; }
      body.nsc-app-active.dark-layout .nsc-bubble h1,
      body.nsc-app-active.dark-layout .nsc-bubble h2,
      body.nsc-app-active.dark-layout .nsc-bubble h3,
      body.nsc-app-active.dark-layout .nsc-thread-content h1,
      body.nsc-app-active.dark-layout .nsc-thread-content h2,
      body.nsc-app-active.dark-layout .nsc-thread-content h3,
      body.nsc-app-active.dark-layout .nsc-u-preview h1,
      body.nsc-app-active.dark-layout .nsc-u-preview h2,
      body.nsc-app-active.dark-layout .nsc-u-preview h3 { color: #34d399; }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h1,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h2,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h3,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h4,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h5,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h6,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h1,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h2,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h3,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h4,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h5,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h6 { color: var(--nsc-bubble-self-text, #ffffff) !important; }
      .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3, h4, h5, h6),
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3, h4, h5, h6) {
        color: var(--nsc-text) !important;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h1,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h2,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h1,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h2 {
        border-bottom-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.28));
      }
      .nsc-bubble hr, .nsc-thread-content hr, .nsc-u-preview hr {
        border: none; border-top: 1px solid var(--nsc-border); margin: 10px 0;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) hr,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) hr {
        border-top-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.28));
      }
      .nsc-bubble ul, .nsc-thread-content ul,
      .nsc-u-preview ul {
        margin: 6px 0; padding-left: 22px; list-style: disc outside !important;
      }
      .nsc-bubble ol, .nsc-thread-content ol,
      .nsc-u-preview ol {
        margin: 6px 0; padding-left: 22px; list-style: decimal outside !important;
      }
      .nsc-bubble ul ul, .nsc-thread-content ul ul, .nsc-u-preview ul ul { list-style-type: circle !important; }
      .nsc-bubble ul ul ul, .nsc-thread-content ul ul ul, .nsc-u-preview ul ul ul { list-style-type: square !important; }
      .nsc-bubble li, .nsc-thread-content li,
      .nsc-u-preview li {
        display: list-item !important; margin: 3px 0;
      }
      .nsc-bubble li:has(> input[type="checkbox"]),
      .nsc-thread-content li:has(> input[type="checkbox"]),
      .nsc-u-preview li:has(> input[type="checkbox"]) {
        list-style: none !important; margin-left: -14px;
      }
      .nsc-bubble li > input[type="checkbox"],
      .nsc-thread-content li > input[type="checkbox"],
      .nsc-u-preview li > input[type="checkbox"] {
        accent-color: var(--nsc-accent); margin-right: 6px; vertical-align: -1px;
      }
      .nsc-bubble code:not(pre code),
      .nsc-thread-content code:not(pre code),
      .nsc-u-preview code:not(pre code) {
        background: rgba(0, 0, 0, 0.055); color: #c7254e;
        padding: 1px 5px; border-radius: 5px; font-size: 0.9em;
      }
      body.dark-layout .nsc-u-preview code:not(pre code) {
        background: rgba(255, 255, 255, 0.10); color: #e5e7eb;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble code:not(pre code),
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content code:not(pre code),
      body.nsc-app-active.nsc-theme-dusk .nsc-u-preview code:not(pre code) {
        background: rgba(120, 88, 52, 0.11); color: #9a3412;
      }
      .nsc-msg.is-self .nsc-bubble details,
      .nsc-thread-item.is-self-thread .nsc-thread-content details,
      .nsc-msg.is-self .nsc-bubble .markdown-alert,
      .nsc-thread-item.is-self-thread .nsc-thread-content .markdown-alert {
        background: var(--nsc-bg-card); color: var(--nsc-text); border-color: var(--nsc-border);
      }
      .nsc-msg.is-self .nsc-bubble table:not(.nsc-table-wrap table),
      .nsc-thread-item.is-self-thread .nsc-thread-content table:not(.nsc-table-wrap table) {
        background: var(--nsc-bg-card); color: var(--nsc-text); border-radius: 8px; overflow: hidden;
      }
      .nsc-msg.is-self .nsc-bubble mark,
      .nsc-thread-item.is-self-thread .nsc-thread-content mark {
        background: #fde047; color: #1d1d1f;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) blockquote,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) blockquote {
        color: var(--nsc-bubble-self-text, #ffffff);
        background: var(--nsc-bubble-self-quote-bg, rgba(0, 0, 0, 0.18));
        border-left-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.85));
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) code:not(pre code),
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) code:not(pre code) {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.20)) !important;
        color: var(--nsc-bubble-self-text, #ffffff) !important;
        padding: 1px 5px;
        border-radius: 5px;
      }
      .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) code:not(pre code),
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) code:not(pre code) {
        background: var(--nsc-hover) !important;
        color: var(--nsc-text) !important;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) pre:not(.nsc-ansi-pre),
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) pre:not(.nsc-ansi-pre) {
        background: rgba(15, 23, 42, 0.42) !important;
        color: #f8fafc !important;
        border-color: rgba(255, 255, 255, 0.16);
      }
      body.nsc-app-active #nsc-app-shell ::selection,
      body.nsc-app-active .nsc-base-modal ::selection,
      body.nsc-app-active .nsc-profile-modal ::selection,
      body.nsc-app-active .nsc-space-modal ::selection,
      body.nsc-app-active .nsc-hub-modal ::selection,
      body.nsc-app-active .nsc-newpost-modal ::selection,
      body.nsc-app-active .nsc-app-modal ::selection {
        background: var(--nsc-sel-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-fg, #1d1d1f);
      }
      body.nsc-app-active .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: var(--nsc-sel-code-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-code-fg, #1e293b);
      }
      body.nsc-app-active .nsc-bubble pre.nsc-ansi-pre ::selection,
      body.nsc-app-active .nsc-thread-content pre.nsc-ansi-pre ::selection {
        background: rgba(56, 189, 248, 0.36);
        color: #ffffff;
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble ::selection,
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content ::selection {
        background: var(--nsc-sel-self-bg, rgba(15, 23, 42, 0.44));
        color: var(--nsc-sel-self-fg, #ffffff);
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, table, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) ::selection,
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, table, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) ::selection {
        background: var(--nsc-sel-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-fg, #1d1d1f);
      }
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: rgba(56, 189, 248, 0.36);
        color: #ffffff;
      }
      body.nsc-app-active.nsc-custom-theme-on .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active.nsc-custom-theme-on .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: var(--nsc-sel-code-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-code-fg, #1e293b);
      }
      .nsc-floor-ref-dot { display: none !important; }
      a.nsc-floor-ref {
        display: inline-block; padding: 0 5px; margin: 0 1px; border-radius: 5px;
        background: var(--nsc-fc-bg, var(--nsc-accent-soft));
        color: var(--nsc-fc-fg, var(--nsc-accent)) !important;
        font-weight: 600; font-size: 12px; text-decoration: none !important; cursor: pointer;
        transition: box-shadow 0.14s ease, filter 0.14s ease;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a.nsc-floor-ref,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a.nsc-floor-ref {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.22));
        color: var(--nsc-bubble-self-text, #ffffff) !important;
      }
      .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a.nsc-floor-ref,
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a.nsc-floor-ref {
        background: var(--nsc-fc-bg, var(--nsc-accent-soft));
        color: var(--nsc-fc-fg, var(--nsc-accent)) !important;
      }
      a.nsc-floor-ref:hover,
      a.nsc-floor-ref.is-floor-hover {
        text-decoration: underline !important;
        box-shadow: 0 0 0 1.5px var(--nsc-fc-bd, var(--nsc-accent));
      }

      /* TG / macOS 风格：赞/鸡腿/踩/评论有数据时直接显示轻质紧凑徽章 */
      .nsc-reactions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .nsc-reactions:empty { display: none; }
      .nsc-react-pill {
        display: inline-flex; align-items: center; gap: 3.5px;
        padding: 2px 7px; border-radius: var(--nsc-control-radius);
        border: 1px solid transparent; background: var(--nsc-hover);
        color: var(--nsc-muted); font-size: 11px; font-weight: 600; cursor: pointer;
        transition: all 0.14s ease;
      }
      .nsc-react-pill svg { width: 11.5px; height: 11.5px; flex: 0 0 11.5px; }
      .nsc-react-pill.is-like { color: var(--nsc-accent); }
      .nsc-react-pill.is-leg { color: #d97706; }
      .nsc-react-pill.is-dislike { color: #ff3b30; }
      .nsc-react-pill.is-reply { color: var(--nsc-muted); }
      .nsc-react-pill.is-voted { background: var(--nsc-accent-soft); border-color: var(--nsc-accent); }
      .nsc-react-pill.is-leg.is-voted { background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.45); }
      .nsc-react-pill.is-dislike.is-voted { background: rgba(255, 59, 48, 0.12); border-color: rgba(255, 59, 48, 0.35); }
      .nsc-react-pill:hover { border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-react-pill.is-dislike:hover { border-color: rgba(255, 59, 48, 0.45); color: #ff3b30; background: rgba(255, 59, 48, 0.10); }

      /* 无外框 macOS SF Symbols 悬停操作条：悬停 0.5 秒后自然淡入 */
      .nsc-hover-bar {
        display: inline-flex; align-items: center; gap: 2px; padding: 0; margin-left: 4px;
        background: transparent; border: none; box-shadow: none;
        opacity: 0; visibility: hidden; pointer-events: none;
        transition: opacity 0.12s ease 0s, visibility 0s linear 0.12s;
        white-space: nowrap; flex: 0 0 auto;
      }
      .nsc-msg:hover > .nsc-msg-main > .nsc-msg-meta > .nsc-hover-bar,
      .nsc-msg-meta:hover > .nsc-hover-bar,
      .nsc-thread-item:hover > .nsc-thread-body > .nsc-thread-meta > .nsc-hover-bar,
      .nsc-thread-meta:hover > .nsc-hover-bar {
        opacity: 1; visibility: visible; pointer-events: auto;
        transition: opacity 0.18s ease 0.5s, visibility 0s linear 0.5s;
      }
      .nsc-hb-btn {
        border: none; background: transparent; color: var(--nsc-muted);
        height: 21px; width: 22px; padding: 0; border-radius: var(--nsc-control-radius);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; line-height: 1; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-hb-btn svg { width: 12.5px; height: 12.5px; }
      .nsc-hb-btn:hover { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-hb-btn.is-leg:hover { background: rgba(245, 158, 11, 0.15); color: #d97706; }
      .nsc-hb-btn.is-dislike:hover,
      .nsc-hb-btn.is-dislike.is-active { background: rgba(255, 59, 48, 0.12); color: #ff3b30; }
      .nsc-hb-btn.is-pin:hover,
      .nsc-hb-btn.is-pin.is-active { background: rgba(255, 59, 48, 0.13); color: #ff3b30; }
      .nsc-hb-btn.is-active { background: var(--nsc-accent-soft); color: var(--nsc-accent); }

      .nsc-msg.has-thread .nsc-msg-main { flex: 1 1 auto; max-width: calc(100% - 54px); }
      .nsc-thread-wrap {
        margin: 6px auto 2px; padding: 10px 12px; background: var(--nsc-thread-bg);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        display: flex; flex-direction: column; gap: 9px;
        width: min(94%, 640px); box-sizing: border-box; align-self: center;
      }
      .nsc-thread-wrap.is-collapsed { display: none; }
      .nsc-thread-item { display: flex; align-items: flex-start; gap: 8px; position: relative; max-width: 100%; }
      .nsc-thread-item.is-right { flex-direction: row-reverse; }
      .nsc-thread-item img.nsc-t-avatar { width: 28px; height: 28px; border-radius: 50%; flex: 0 0 28px; object-fit: cover; margin-top: 2px; cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.10); }
      .nsc-thread-body { flex: 0 1 auto; max-width: 82%; min-width: 0; font-size: 13px; line-height: 1.5; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
      .nsc-thread-item.is-right .nsc-thread-body { align-items: flex-end; }
      .nsc-thread-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11px; color: var(--nsc-muted); }
      .nsc-thread-item.is-right .nsc-thread-meta { flex-direction: row-reverse; }
      .nsc-thread-content {
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 12px 12px 12px 4px;
        padding: 6px 10px; width: fit-content; max-width: 100%; word-break: break-word;
      }
      .nsc-thread-item.is-op-thread .nsc-thread-content { background: var(--nsc-bubble-op); border-color: rgba(245, 158, 11, 0.26); }
      .nsc-thread-item.is-right .nsc-thread-content { border-radius: 12px 12px 4px 12px; }
      .nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
        color: var(--nsc-bubble-self-text, #fff); border-color: transparent;
      }
      :where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a { color: var(--nsc-bubble-self-text, #ffffff); }
      .nsc-thread-content p { margin: 3px 0; }
      .nsc-thread-content > p:first-child { margin-top: 0; }
      .nsc-thread-content > p:last-child { margin-bottom: 0; }

      .nsc-chat-stage {
        position: relative; flex: 1; min-height: 0;
        display: flex; flex-direction: column; overflow: hidden; overflow: clip;
      }
      .nsc-chat-stage.has-page-rail .nsc-chat-messages {
        padding-right: 48px;
      }
      #nsc-app-shell.is-right-collapsed .nsc-chat-stage.has-page-rail .nsc-chat-messages {
        padding-right: 58px;
      }

      /* macOS 阅读区顶部去胶囊纯数字分页控件（页: ‹ [1] 2 3 4 5 ... 9 ›；单页自动隐藏） */
      .nsc-header-pager-host {
        display: inline-flex; align-items: center; gap: 3px; max-width: 100%; flex: 0 0 auto;
      }
      .nsc-header-pager-lbl {
        font-size: 11px; color: var(--nsc-muted); white-space: nowrap;
      }
      .nsc-chat-pager {
        display: inline-flex; align-items: center; flex-wrap: nowrap; gap: 2px;
        height: 22px; box-sizing: border-box; padding: 0;
        background: transparent;
        font-variant-numeric: tabular-nums;
        max-width: 100%; overflow-x: auto; scrollbar-width: none;
      }
      .nsc-chat-pager::-webkit-scrollbar { display: none; }
      .nsc-chat-pager .nsc-pager-btn,
      .nsc-chat-pager .nsc-pager-ellipsis {
        height: 20px; min-width: 18px; padding: 0 4px; border: 1px solid transparent; border-radius: 4px; margin: 0;
        background: transparent; color: var(--nsc-muted);
        font-size: 11px; font-weight: 500;
        display: inline-flex; align-items: center; justify-content: center;
        white-space: nowrap; transition: color 0.12s ease, border-color 0.12s ease, background 0.12s ease;
      }
      .nsc-chat-pager .nsc-pager-btn { cursor: pointer; position: relative; }
      .nsc-chat-pager .nsc-pager-btn.is-step { min-width: 15px; padding: 0 2px; font-size: 12px; }
      .nsc-chat-pager .nsc-pager-ellipsis { cursor: default; min-width: 12px; padding: 0 1px; font-size: 10.5px; letter-spacing: -0.5px; opacity: 0.7; }
      .nsc-chat-pager .nsc-pager-btn:hover:not(:disabled) {
        background: transparent; color: var(--nsc-accent);
      }
      .nsc-chat-pager .nsc-pager-btn:disabled {
        opacity: 0.32; cursor: default;
      }
      .nsc-chat-pager .nsc-pager-btn.is-loaded:not(.is-current) {
        background: transparent;
        color: var(--nsc-text);
        font-weight: 600;
      }
      .nsc-chat-pager .nsc-pager-btn.is-loaded:not(.is-current)::after {
        content: ""; position: absolute; bottom: 1px; left: 50%; transform: translateX(-50%);
        width: 6px; height: 1.5px; border-radius: 1px; background: var(--nsc-accent); opacity: 0.78;
      }
      .nsc-chat-pager .nsc-pager-btn.is-current,
      body.nsc-app-active .nsc-chat-pager .nsc-pager-btn.is-current {
        background: var(--nsc-bg-card) !important;
        border-color: var(--nsc-border) !important;
        color: var(--nsc-text) !important; font-weight: 700;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
      }
      body.nsc-app-active.dark-layout .nsc-chat-pager .nsc-pager-btn.is-current {
        border-color: rgba(255, 255, 255, 0.20) !important;
      }

      /* macOS 右侧悬浮磨砂页码索引条（>5 页自动出现，支持点击与按住滑动速览） */
      .nsc-page-rail {
        position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
        z-index: 42;
        display: flex; flex-direction: column; align-items: center; gap: 2px;
        padding: 5px 3px; border-radius: 10px;
        border: 1px solid var(--nsc-border);
        background: rgba(255, 255, 255, 0.76);
        backdrop-filter: blur(18px) saturate(180%);
        box-shadow: 0 6px 22px rgba(0, 0, 0, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.65);
        user-select: none; touch-action: none;
        opacity: 0.74; transition: opacity 0.16s ease, right 0.16s ease, box-shadow 0.16s ease;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-page-rail {
        background: rgba(250, 244, 232, 0.84);
        border-color: rgba(115, 86, 52, 0.20);
        box-shadow: 0 6px 22px rgba(72, 48, 24, 0.14), inset 0 1px 0 rgba(255, 252, 244, 0.72);
      }
      body.nsc-app-active.dark-layout .nsc-page-rail {
        background: rgba(42, 45, 53, 0.78);
        border-color: rgba(255, 255, 255, 0.13);
        box-shadow: 0 8px 26px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
      .nsc-page-rail:hover,
      .nsc-page-rail.is-scrubbing {
        opacity: 1;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.65);
      }
      #nsc-app-shell.is-right-collapsed .nsc-page-rail {
        right: 26px;
      }
      .nsc-rail-item {
        min-width: 22px; height: 18px; padding: 0 4px; border: none; border-radius: 5px;
        background: transparent; color: var(--nsc-muted);
        font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; transition: background 0.12s ease, color 0.12s ease, transform 0.12s ease;
      }
      .nsc-rail-item:hover {
        background: var(--nsc-hover); color: var(--nsc-text); transform: scale(1.08);
      }
      .nsc-rail-item.is-loaded:not(.is-current) {
        color: var(--nsc-accent);
      }
      .nsc-rail-item.is-current {
        background: var(--nsc-accent); color: #ffffff; font-weight: 700;
        box-shadow: 0 1px 4px rgba(0, 122, 255, 0.30);
      }

      .nsc-composer-dock {
        border-top: 1px solid var(--nsc-border);
        background: var(--nsc-bg-right);
        padding: 4px 6px 5px;
        flex: 0 0 auto;
        position: relative;
        z-index: 50;
        overflow-anchor: none;
      }
      .nsc-composer-box,
      .nsc-composer-dock .md-editor,
      #nsc-np-editor-host .md-editor,
      #nsc-edit-editor-host .md-editor {
        border: 1px solid var(--nsc-border) !important;
        border-radius: 10px !important;
        background: var(--nsc-bg-card) !important;
        overflow: visible !important;
        box-shadow: 0 1px 3px rgba(0,0,0,0.03);
        transition: border-color 0.16s ease, box-shadow 0.16s ease !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        box-sizing: border-box !important;
        position: relative !important;
      }
      .nsc-composer-box:focus-within,
      .nsc-composer-dock .md-editor:focus-within,
      #nsc-np-editor-host .md-editor:focus-within,
      #nsc-edit-editor-host .md-editor:focus-within {
        border-color: var(--nsc-accent) !important;
        box-shadow: 0 0 0 2.5px var(--nsc-accent-soft) !important;
      }
      .nsc-composer-dock #editor-body,
      #nsc-np-editor-host #editor-body,
      #nsc-edit-editor-host #editor-body { background: transparent !important; position: static !important; margin: 0 !important; padding: 0 !important; }
      .nsc-composer-dock #cm-editor-wrapper,
      .nsc-composer-dock .content-area,
      .nsc-composer-dock .split-view-container,
      #nsc-np-editor-host #cm-editor-wrapper,
      #nsc-np-editor-host .content-area,
      #nsc-np-editor-host .split-view-container,
      #nsc-edit-editor-host #cm-editor-wrapper,
      #nsc-edit-editor-host .content-area,
      #nsc-edit-editor-host .split-view-container {
        min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 0 !important;
      }

      .nsc-composer-dock .tab-select.window_header,
      #nsc-np-editor-host .tab-select.window_header,
      #nsc-edit-editor-host .tab-select.window_header {
        display: flex !important; align-items: center !important; flex-wrap: nowrap !important; gap: 3px !important;
        width: 100% !important; box-sizing: border-box !important;
        padding: 2px 8px !important; height: auto !important; min-height: 25px !important;
        overflow-x: auto !important; scrollbar-width: none !important;
        background: var(--nsc-hover) !important; border-bottom: 1px solid var(--nsc-border) !important;
        border-radius: 10px 10px 0 0 !important;
      }
      .nsc-composer-dock .tab-select.window_header .editor-top-button,
      #nsc-np-editor-host .tab-select.window_header .editor-top-button,
      #nsc-edit-editor-host .tab-select.window_header .editor-top-button {
        padding: 2px 5px !important; margin: 0 1px !important; flex: 0 0 auto !important;
        border-radius: 5px !important;
      }
      .nsc-composer-dock .tab-select.window_header::-webkit-scrollbar,
      .nsc-composer-dock .mde-toolbar::-webkit-scrollbar,
      #nsc-np-editor-host .tab-select.window_header::-webkit-scrollbar,
      #nsc-np-editor-host .mde-toolbar::-webkit-scrollbar,
      #nsc-edit-editor-host .tab-select.window_header::-webkit-scrollbar,
      #nsc-edit-editor-host .mde-toolbar::-webkit-scrollbar { display: none !important; }
      .nsc-composer-dock .tab-select.window_header .tab-option,
      #nsc-np-editor-host .tab-select.window_header .tab-option { padding: 2px 7px !important; font-size: 11.5px !important; cursor: pointer; white-space: nowrap !important; flex: 0 0 auto !important; }
      .nsc-composer-dock .tab-select.window_header > div[style*="margin-left: auto"],
      #nsc-np-editor-host .tab-select.window_header > div[style*="margin-left: auto"] { display: none !important; }

      .nsc-composer-dock .tab-select.window_header .expression,
      #nsc-np-editor-host .tab-select.window_header .expression {
        display: inline-flex !important; align-items: center !important; flex-wrap: nowrap !important; gap: 2px !important;
        background: transparent !important; border: none !important; padding: 0 !important; margin: 0 auto 0 8px !important;
        flex: 0 0 auto !important;
      }
      .nsc-composer-dock .tab-select.window_header .expression .exp-item,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item {
        padding: 2px 7px !important;
        border: none !important;
        background: transparent !important;
        border-radius: 0 !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        color: var(--nsc-muted) !important;
        cursor: pointer !important;
        border-bottom: 2px solid transparent !important;
        transition: none !important;
        white-space: nowrap !important;
        flex: 0 0 auto !important;
      }
      .nsc-composer-dock .tab-select.window_header .expression .exp-item:hover,
      .nsc-composer-dock .tab-select.window_header .expression .exp-item.active,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item:hover,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item.active {
        color: var(--nsc-accent) !important;
        background: transparent !important;
        border-bottom-color: var(--nsc-accent) !important;
        font-weight: 600 !important;
      }

      .nsc-mde-toolbar,
      .nsc-composer-dock .mde-toolbar,
      #nsc-np-editor-host .mde-toolbar {
        display: flex; align-items: center !important; flex-wrap: wrap !important; gap: 2px !important; row-gap: 3px !important;
        padding: 3px 6px !important; height: auto !important; min-height: 26px !important;
        background: rgba(0, 122, 255, 0.035) !important;
        overflow: visible !important; position: relative !important;
        border-bottom: 1px solid var(--nsc-border) !important;
      }
      /* 外部 NodeImage 与 Nodeseek Max-iSen 工具栏兼容：单行整洁对齐 + 下拉防裁切 */
      .nsc-composer-dock .mde-toolbar .nodeimage-toolbar-container,
      #nsc-np-editor-host .mde-toolbar .nodeimage-toolbar-container {
        margin-left: auto !important; flex: 0 0 auto !important;
        display: inline-flex !important; align-items: center !important; gap: 4px !important;
        height: 22px !important; width: auto !important; padding: 0 6px !important;
        border-radius: 5px !important; font-size: 11px !important; line-height: 1 !important;
        white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar .nodeimage-toolbar-container #nodeimage-status,
      #nsc-np-editor-host .mde-toolbar .nodeimage-toolbar-container #nodeimage-status,
      .nsc-composer-dock .mde-toolbar .nodeimage-login-btn,
      #nsc-np-editor-host .mde-toolbar .nodeimage-login-btn {
        font-size: 11px !important; line-height: 1 !important; padding: 2px 5px !important;
        margin: 0 !important; white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar.has-ext-ni .nsc-mde-ni-btn,
      #nsc-np-editor-host .mde-toolbar.has-ext-ni .nsc-mde-ni-btn {
        margin-left: 2px !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-wrapper.toolbar-item,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-wrapper.toolbar-item {
        width: 24px !important; height: 22px !important; margin-left: 2px !important;
        position: relative !important; display: inline-flex !important;
        align-items: center !important; justify-content: center !important; flex: 0 0 auto !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-btn,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-btn {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: 100% !important; height: 100% !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-dropdown,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-dropdown {
        left: auto !important; right: 0 !important; top: calc(100% + 4px) !important;
        z-index: 9700 !important; min-width: 152px !important; max-width: 220px !important;
        background: var(--nsc-bg-card) !important; color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important; border-radius: 8px !important;
        box-shadow: var(--nsc-shadow) !important; padding: 4px !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-dropdown {
        top: auto !important; bottom: calc(100% + 4px) !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-item,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-item {
        color: var(--nsc-text) !important; border-radius: 5px !important; padding: 5px 8px !important;
        font-size: 12px !important; white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-item:hover,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-item:hover {
        background: var(--nsc-hover) !important; color: var(--nsc-accent) !important;
      }
      .nsc-mde-toolbar.is-toolbar-hidden,
      .nsc-composer-dock .mde-toolbar.is-toolbar-hidden,
      #nsc-np-editor-host .mde-toolbar.is-toolbar-hidden,
      #nsc-edit-editor-host .mde-toolbar.is-toolbar-hidden {
        display: none !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-toolbar,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar {
        background: rgba(184, 98, 28, 0.055) !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-toolbar,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar {
        background: rgba(255, 255, 255, 0.035) !important;
      }
      .nsc-mde-btn,
      .nsc-composer-dock .mde-toolbar .toolbar-item,
      #nsc-np-editor-host .mde-toolbar .toolbar-item {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: 24px !important; height: 22px !important; padding: 0 !important; border-radius: 6px !important;
        flex: 0 0 auto !important; position: relative;
        border: none; background: transparent;
        color: rgba(0, 110, 230, 0.88) !important; transition: background 0.12s ease, color 0.12s ease !important; cursor: pointer; font-size: 11.5px; font-weight: 700;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-btn,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar .toolbar-item,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar .toolbar-item {
        color: #a85513 !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-btn,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar .toolbar-item,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar .toolbar-item {
        color: #60a5fa !important;
      }
      .nsc-mde-btn:hover,
      .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(0, 122, 255, 0.12) !important; color: #0055cc !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-btn:hover,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(184, 98, 28, 0.15) !important; color: #84400c !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-btn:hover,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(56, 139, 253, 0.20) !important; color: #93c5fd !important;
      }
      .nsc-mde-btn[data-snip="tip"],
      .toolbar-item[data-snip="tip"] { color: #16a34a !important; }
      .nsc-mde-btn[data-snip="note"],
      .toolbar-item[data-snip="note"] { color: #0284c7 !important; }
      .nsc-mde-btn[data-snip="warn"],
      .toolbar-item[data-snip="warn"] { color: #ea580c !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="tip"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="tip"] { color: #4ade80 !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="note"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="note"] { color: #38bdf8 !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="warn"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="warn"] { color: #fb923c !important; }
      .nsc-composer-dock .mde-toolbar .toolbar-item svg,
      #nsc-np-editor-host .mde-toolbar .toolbar-item svg,
      .nsc-mde-btn svg { width: 14px !important; height: 14px !important; }
      .nsc-composer-dock .mde-toolbar .sep,
      #nsc-np-editor-host .mde-toolbar .sep {
        width: 1px; height: 13px; background: var(--nsc-border); margin: 0 3px; flex: 0 0 1px;
      }
      .nsc-mde-ni-btn .nsc-ni-dot {
        position: absolute; top: 2px; right: 2px; width: 5px; height: 5px;
        border-radius: 50%; border: 1px solid var(--nsc-bg-card);
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .CodeMirror {
        height: 132px !important; min-height: 132px !important; max-height: 132px !important;
        font-size: 13px !important; line-height: 1.5 !important;
        background: transparent !important; color: var(--nsc-text) !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .split-view-container {
        display: flex !important; flex-direction: row !important; align-items: stretch !important; width: 100% !important; min-width: 0 !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; overflow: hidden !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important;
        height: 132px !important; min-height: 132px !important; max-height: 132px !important;
        overflow-y: auto !important; overflow-x: hidden !important; padding: 7px 11px !important; box-sizing: border-box !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .CodeMirror {
        height: 220px !important; min-height: 200px !important; max-height: 44vh !important;
        font-size: 13.5px !important; line-height: 1.55 !important;
        background: transparent !important; color: var(--nsc-text) !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .split-view-container,
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .split-view-container {
        display: flex !important; flex-direction: row !important; align-items: stretch !important; width: 100% !important; min-width: 0 !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; overflow: hidden !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important;
        min-height: 200px !important; max-height: 44vh !important;
        overflow-y: auto !important; overflow-x: hidden !important; padding: 10px 12px !important; box-sizing: border-box !important;
      }
      .nsc-composer-dock .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]),
      #nsc-np-editor-host .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]) {
        border-left: 1px solid var(--nsc-border) !important;
      }
      .nsc-composer-dock .CodeMirror-lines,
      #nsc-np-editor-host .CodeMirror-lines,
      #nsc-edit-editor-host .CodeMirror-lines { padding: 4px 0 !important; }
      #nsc-np-editor-host .nsc-fallback-textarea,
      #nsc-edit-editor-host .nsc-fallback-textarea {
        height: 220px; min-height: 200px; max-height: 44vh; resize: vertical; padding: 10px 12px; font-size: 13.5px; line-height: 1.55;
      }
      #nsc-np-editor-host .nsc-u-preview,
      #nsc-edit-editor-host .nsc-u-preview { height: 220px; min-height: 200px; max-height: 44vh; }
      #nsc-np-editor-host .md-editor .topic-select .submit.btn,
      #nsc-edit-editor-host .md-editor .topic-select .submit.btn { display: none !important; }
      .nsc-fallback-textarea {
        width: 100%; box-sizing: border-box; height: 132px; min-height: 132px; max-height: 132px;
        border: none; outline: none; resize: none;
        padding: 7px 10px; font-size: 13px; line-height: 1.5; background: transparent; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      /* 表情面板：48px 大表情，严格 2 行显示（128px 含 1px 边框与 6px 内边距，row-gap 6px 整行步进 60px + scroll-snap 杜绝半截露头） */
      .nsc-composer-dock .exp-container.cur-sticker-group-null,
      .nsc-composer-dock .exp-container:empty,
      #nsc-np-editor-host .exp-container.cur-sticker-group-null,
      #nsc-np-editor-host .exp-container:empty,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-null,
      #nsc-edit-editor-host .exp-container:empty {
        display: none !important;
      }
      .nsc-composer-dock .exp-container,
      #nsc-np-editor-host .exp-container,
      #nsc-edit-editor-host .exp-container {
        position: absolute !important; bottom: calc(100% + 4px) !important; left: 6px !important; right: 6px !important;
        z-index: 260 !important; box-sizing: border-box !important;
        display: grid !important; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr)) !important;
        column-gap: 6px !important; row-gap: 6px !important; justify-items: center !important; align-items: center !important;
        padding: 6px 8px !important;
        height: 128px !important; min-height: 128px !important; max-height: 128px !important;
        overflow-y: auto !important; overflow-x: hidden !important;
        scroll-snap-type: y mandatory !important; scroll-padding-top: 6px !important;
        background: var(--nsc-bg-card) !important; border: 1px solid var(--nsc-border) !important;
        border-radius: 12px !important; box-shadow: 0 12px 32px rgba(0,0,0,0.18) !important;
        backdrop-filter: blur(20px) !important; animation: none !important; transition: none !important;
      }
      #nsc-np-editor-host .exp-container {
        bottom: calc(100% + 4px) !important; top: auto !important;
      }
      .nsc-newpost-modal:not([data-nsc-screen="wide"]) #nsc-edit-editor-host .exp-container {
        bottom: calc(100% + 4px) !important; top: auto !important;
      }
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host .exp-container {
        top: 32px !important; bottom: auto !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-app {
        left: var(--nsc-app-pop-left, auto) !important;
        right: var(--nsc-app-pop-right, 12px) !important;
        width: fit-content !important; min-width: 0 !important; max-width: calc(100% - 12px) !important;
        height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important;
        scroll-snap-type: none !important;
        display: inline-flex !important; align-items: center !important; flex-wrap: nowrap !important;
        gap: 6px !important; padding: 5px 8px !important; border-radius: 12px !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app > *,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app > *,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-app > * {
        margin: 0 !important; flex: 0 0 auto !important;
      }
      .nsc-u-app-sticker {
        width: 48px; height: 48px; padding: 4px; border: none; border-radius: 9px;
        background: transparent; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: background 0.12s ease, transform 0.12s ease;
      }
      .nsc-u-app-sticker:hover {
        background: var(--nsc-accent-soft);
        transform: translateY(-1px);
      }
      .nsc-u-app-sticker img,
      .nsc-u-app-sticker svg {
        width: 40px; height: 40px; object-fit: contain; display: block;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) img,
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) video,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) img,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) video,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app) img,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app) video {
        width: 48px !important; height: 48px !important; max-width: 48px !important; max-height: 48px !important;
        object-fit: contain !important; display: block !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) > *,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) > *,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app) > * {
        width: 54px !important; height: 54px !important; box-sizing: border-box !important;
        padding: 3px !important; margin: 0 !important; border-radius: 8px !important; cursor: pointer !important;
        scroll-snap-align: start !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) > *:hover,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) > *:hover {
        background: var(--nsc-accent-soft) !important;
      }
      /* 阅读区回复框五档高度（xs/sm/md/lg/xl，-/+ 步进）与自动紧凑态 */
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 56px !important; min-height: 56px !important; max-height: 56px !important;
      }
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 84px !important; min-height: 84px !important; max-height: 84px !important;
      }
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 188px !important; min-height: 188px !important; max-height: 188px !important;
      }
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 256px !important; min-height: 256px !important; max-height: 256px !important;
      }
      #nsc-composer-dock.is-compact .mde-toolbar,
      #nsc-composer-dock.is-compact .nsc-mde-toolbar,
      #nsc-composer-dock.is-compact .topic-select,
      #nsc-composer-dock.is-compact .nsc-composer-footer {
        display: none !important;
      }
      #nsc-composer-dock.is-compact .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock.is-compact .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea {
        height: 36px !important; min-height: 36px !important; max-height: 36px !important;
      }
      .nsc-composer-ctrl-wrap {
        display: inline-flex; align-items: center; gap: 1px; margin-left: auto; margin-right: 2px; flex: 0 0 auto;
      }
      .nsc-ch-btn,
      .nsc-cpin-btn {
        width: 21px; height: 21px; padding: 0; border-radius: 5px;
        border: none; background: transparent; color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease, opacity 0.12s ease;
      }
      .nsc-ch-btn svg,
      .nsc-cpin-btn svg { width: 13px; height: 13px; }
      .nsc-ch-btn:hover:not(:disabled),
      .nsc-cpin-btn:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-ch-btn:disabled { opacity: 0.28; cursor: default; }
      .nsc-cpin-btn { opacity: 0.62; }
      .nsc-cpin-btn:hover { opacity: 1; }
      .nsc-cpin-btn.is-pinned {
        opacity: 1; color: var(--nsc-accent);
        box-shadow: inset 0 -2px 0 var(--nsc-accent);
      }
      .nsc-mde-btn svg { width: 14px; height: 14px; }
      .nsc-mde-sep { width: 1px; height: 14px; background: var(--nsc-border); margin: 0 3px; flex: 0 0 1px; }
      .nsc-u-tab {
        padding: 2px 7px; font-size: 11.5px; font-weight: 500; color: var(--nsc-muted);
        border: none; border-bottom: 2px solid transparent; background: transparent; cursor: pointer;
      }
      .nsc-u-tab:hover { color: var(--nsc-text); }
      .nsc-u-tab.is-active { color: var(--nsc-text); font-weight: 700; border-bottom-color: var(--nsc-text); }
      .nsc-u-exp-tabs { display: inline-flex; align-items: center; flex-wrap: nowrap; gap: 2px; margin: 0 auto 0 8px; flex: 0 0 auto; }
      .nsc-u-exp-tab {
        padding: 2px 7px; border: none; border-bottom: 2px solid transparent; background: transparent;
        font-size: 11.5px; font-weight: 500; color: var(--nsc-muted); cursor: pointer; white-space: nowrap; flex: 0 0 auto;
      }
      .nsc-u-exp-tab:hover,
      .nsc-u-exp-tab.is-active { color: var(--nsc-accent); border-bottom-color: var(--nsc-accent); font-weight: 600; }
      .nsc-u-top-acts { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; flex: 0 0 auto; }
      .nsc-u-body { display: block; position: relative; }
      .nsc-u-body.is-split { display: grid; grid-template-columns: 1fr 1fr; }
      .nsc-u-body.is-split .nsc-u-preview { border-left: 1px solid var(--nsc-border); display: block; }
      .nsc-u-body.is-preview-only .nsc-fallback-textarea { display: none; }
      .nsc-u-body.is-preview-only .nsc-u-preview { display: block; }
      .nsc-u-preview {
        display: none; height: 132px; min-height: 132px; max-height: 132px; overflow-y: auto;
        padding: 7px 11px; font-size: 13px; line-height: 1.5; color: var(--nsc-text); word-break: break-word;
      }
      .markHtml-wrapper > .nsc-u-preview.nsc-native-preview {
        display: block; height: auto; min-height: 0; max-height: none;
        width: 100%; box-sizing: border-box; margin: 0; padding: 0; overflow: visible;
      }
      .nsc-u-preview p { margin: 3px 0; }
      .nsc-u-preview pre:not(.nsc-ansi-pre) { position: relative; max-width: 100%; padding: 7px 9px; border-radius: 7px; background: rgba(0,0,0,0.06); overflow-x: auto; }
      body.dark-layout .nsc-u-preview pre:not(.nsc-ansi-pre) { background: rgba(0,0,0,0.34); }
      .nsc-u-preview img { max-width: 100%; max-height: 110px; object-fit: contain; border-radius: 6px; }
      .nsc-u-preview img.sticker { height: 30px; width: auto; vertical-align: middle; }
      .nsc-u-preview blockquote { margin: 3px 0; padding: 3px 9px; border-left: 3px solid var(--nsc-accent); background: var(--nsc-quote-bg); border-radius: 4px; }
      body.nsc-app-active .markHtml-wrapper:has(> .nsc-native-preview) > :not(.nsc-native-preview) { display: none !important; }
      .nsc-u-preview .nsc-table-wrap { max-width: 100%; overflow-x: auto; }
      .nsc-u-preview table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 6px 0; }
      .nsc-u-preview th, .nsc-u-preview td { border: 1px solid var(--nsc-border); padding: 4px 7px; }
      .nsc-u-preview th { background: var(--nsc-hover); font-weight: 600; }
      body.nsc-app-active #nsc-app-shell:has(.nsc-composer-dock .fullscreen, .nsc-composer-dock .is-fullscreen, .nsc-composer-dock [data-nsc-screen="wide"]) {
        overflow: visible !important;
      }
      body.nsc-app-active .nsc-pane-chat:has(.nsc-composer-dock .fullscreen, .nsc-composer-dock .is-fullscreen, .nsc-composer-dock [data-nsc-screen="wide"]),
      body.nsc-app-active .nsc-composer-dock:has(.fullscreen, .is-fullscreen, [data-nsc-screen="wide"]) {
        backdrop-filter: none !important;
        isolation: auto !important;
        overflow: visible !important;
        z-index: 9350 !important;
      }
      .nsc-composer-dock :is(.nsc-composer-box, .md-editor):not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) {
        position: relative !important;
        top: auto !important; bottom: auto !important; left: auto !important; right: auto !important;
        transform: none !important;
        width: 100% !important; height: auto !important; min-height: 0 !important; max-height: none !important;
        display: block !important;
        box-shadow: 0 1px 3px rgba(0,0,0,0.03) !important;
        border-radius: 10px !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) #editor-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor #editor-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor #editor-body {
        height: auto !important; min-height: 0 !important; max-height: none !important;
        flex: 0 0 auto !important; display: block !important; overflow: visible !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .content-area,
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .split-view-container,
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) #code-mirror-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor .content-area,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor .split-view-container,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor #code-mirror-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor .content-area,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor .split-view-container,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor #code-mirror-editor {
        flex: 0 0 auto !important; height: auto !important; min-height: 0 !important;
      }
      /* 阅读区底栏「中」屏：保持在原阅读栏原地增高（不飞跃居中） */
      .nsc-composer-dock .nsc-composer-box[data-nsc-screen="medium"]:not(.is-fullscreen),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"]:not(.fullscreen) {
        position: relative !important;
        width: 100% !important;
        height: min(48vh, 460px) !important;
        display: flex !important; flex-direction: column !important;
      }
      /* 阅读区底栏「宽」屏：以原底栏位置为基准原地向上向两侧展开 */
      .nsc-composer-dock .nsc-composer-box.is-fullscreen,
      .nsc-composer-dock .md-editor.fullscreen,
      .nsc-composer-dock .nsc-composer-box[data-nsc-screen="wide"],
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] {
        position: fixed !important; top: auto !important;
        bottom: var(--nsc-wide-bottom, 10px) !important;
        left: var(--nsc-wide-left, 50%) !important; right: auto !important;
        transform: var(--nsc-wide-tx, translateX(-50%)) !important;
        width: var(--nsc-wide-w, min(1320px, 94vw)) !important;
        height: min(74vh, 680px) !important;
        z-index: 9350 !important; border-radius: 14px !important;
        display: flex !important; flex-direction: column !important;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.28) !important;
      }
      .nsc-composer-dock .nsc-composer-box.is-fullscreen.is-wide,
      .nsc-composer-dock .md-editor.fullscreen.is-wide {
        height: min(78vh, 720px) !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #editor-body,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #editor-body,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #editor-body,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .md-editor #editor-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .md-editor #editor-body {
        flex: 1 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; min-height: 0 !important; height: 100% !important;
        overflow: hidden !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .content-area,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .content-area,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .content-area,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .content-area,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .content-area {
        flex: 1 !important; min-height: 0 !important; height: auto !important;
        display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #code-mirror-editor,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #code-mirror-editor,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #code-mirror-editor,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host #code-mirror-editor,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host #code-mirror-editor {
        flex: 1 !important; min-height: 0 !important; height: 100% !important;
        display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .split-view-container,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .split-view-container,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .split-view-container,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .split-view-container,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .split-view-container {
        flex: 1 !important; min-height: 0 !important; height: auto !important; width: 100% !important; min-width: 0 !important;
        display: flex !important; flex-direction: row !important; align-items: stretch !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .CodeMirror,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .CodeMirror,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .CodeMirror,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .CodeMirror,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .CodeMirror {
        flex: 1 !important; height: 100% !important; min-height: 0 !important; max-height: none !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .markHtml-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .markHtml-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .markHtml-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .markHtml-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important; min-height: 0 !important;
        height: 100% !important; max-height: none !important; overflow-y: auto !important; overflow-x: hidden !important;
        padding: 10px 12px !important; box-sizing: border-box !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .topic-select,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .topic-select,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .topic-select,
      .nsc-newpost-modal[data-nsc-screen="medium"] .topic-select,
      .nsc-newpost-modal[data-nsc-screen="wide"] .topic-select {
        flex: 0 0 auto !important; margin-top: auto !important;
      }
      .nsc-composer-box.is-fullscreen .nsc-u-body,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-body,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-body,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-body {
        flex: 1; min-height: 0; display: flex; flex-direction: column;
      }
      .nsc-composer-box.is-fullscreen .nsc-u-body.is-split,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-body.is-split,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-body.is-split,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-body.is-split,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-body.is-split {
        display: grid; grid-template-columns: 1fr 1fr;
      }
      .nsc-composer-box.is-fullscreen .nsc-fallback-textarea,
      .nsc-composer-box.is-fullscreen .nsc-u-preview,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-fallback-textarea,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-preview,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-fallback-textarea,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-preview,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-fallback-textarea,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-preview,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-fallback-textarea,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-preview {
        flex: 1 !important; height: 100% !important; min-height: 0 !important; max-height: none !important;
      }
      .editor-top-button[data-nsc-screen="medium"],
      .nsc-mde-btn[data-nsc-screen="medium"] {
        background: var(--nsc-accent-soft) !important; color: var(--nsc-accent) !important;
      }
      .editor-top-button[data-nsc-screen="wide"],
      .nsc-mde-btn[data-nsc-screen="wide"] {
        background: var(--nsc-accent) !important; color: #fff !important;
      }
      .nsc-screen-badge {
        font-size: 9.5px; font-weight: 700; margin-left: 2px; line-height: 1;
      }
      .nsc-fb-exp-pop {
        position: absolute; bottom: calc(100% + 4px); left: 0; right: 0; z-index: 260;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.18);
        display: none; flex-direction: column; overflow: hidden;
      }
      .nsc-fb-exp-pop.is-open { display: flex; }
      .nsc-fb-exp-tabs {
        display: flex; align-items: center; gap: 4px; padding: 5px 10px;
        border-bottom: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-fb-exp-tab {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 6px; cursor: pointer;
      }
      .nsc-fb-exp-tab.is-active { color: var(--nsc-accent); background: var(--nsc-bg-card); }
      .nsc-fb-exp-grid {
        box-sizing: border-box;
        display: grid; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr));
        column-gap: 6px; row-gap: 6px; justify-items: center; align-items: center;
        padding: 6px 8px; height: 126px; min-height: 126px; max-height: 126px;
        overflow-y: auto; overflow-x: hidden;
        scroll-snap-type: y mandatory; scroll-padding-top: 6px;
      }
      .nsc-fb-exp-item {
        width: 54px; height: 54px; padding: 3px; border: none; border-radius: 8px; box-sizing: border-box;
        background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center;
        scroll-snap-align: start;
      }
      .nsc-fb-exp-item:hover { background: var(--nsc-accent-soft); }
      .nsc-fb-exp-item img { width: 48px; height: 48px; object-fit: contain; display: block; }
      .nsc-composer-footer,
      .nsc-composer-dock .topic-select,
      #nsc-np-editor-host .topic-select,
      #nsc-edit-editor-host .topic-select {
        display: flex !important; align-items: center !important; justify-content: space-between !important;
        padding: 3px 8px !important; min-height: 26px !important; border-top: 1px solid var(--nsc-border) !important;
        background: var(--nsc-hover) !important; border-radius: 0 0 10px 10px !important;
      }
      .nsc-send-btn,
      .nsc-composer-dock .topic-select .submit.btn,
      #nsc-np-editor-host .topic-select .submit.btn,
      #nsc-edit-editor-host .topic-select .submit.btn {
        height: 23px !important; padding: 0 12px !important; font-size: 11.5px !important; font-weight: 600 !important;
        border-radius: 7px !important; background: var(--nsc-accent) !important; color: #fff !important;
        border: none !important; cursor: pointer;
      }
      .nsc-send-btn:disabled { opacity: 0.5; cursor: wait; }

      .nsc-pane-right {
        width: 288px; flex: 0 0 288px; background: var(--nsc-bg-right); backdrop-filter: blur(22px);
        border-left: 1px solid var(--nsc-border); display: flex; flex-direction: column; min-height: 0;
      }
      .nsc-right-user { padding: 10px 10px 8px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-guest-card {
        display: flex; flex-direction: column; gap: 10px;
        padding: 10px; border-radius: 11px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
      }
      .nsc-guest-head { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .nsc-guest-avatar {
        width: 40px; height: 40px; border-radius: 11px; flex: 0 0 40px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
        border: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: center;
      }
      .nsc-guest-avatar svg { width: 20px; height: 20px; }
      .nsc-guest-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      .nsc-guest-title { font-size: 13px; font-weight: 700; color: var(--nsc-text); }
      .nsc-guest-desc { font-size: 11px; color: var(--nsc-muted); line-height: 1.4; }
      .nsc-guest-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .nsc-guest-btn {
        height: 28px; padding: 0 10px; border-radius: 8px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none !important;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        transition: all 0.13s ease;
      }
      .nsc-guest-btn:hover { border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-guest-btn.is-primary {
        background: linear-gradient(180deg, #1a8cff 0%, #007aff 100%);
        color: #fff !important; border-color: transparent;
        box-shadow: 0 2px 6px rgba(0, 122, 255, 0.24);
      }
      body.nsc-theme-dusk .nsc-guest-btn.is-primary {
        background: linear-gradient(180deg, #c97329 0%, #b8621c 100%);
        box-shadow: 0 2px 6px rgba(184, 98, 28, 0.24);
      }
      .nsc-guest-btn.is-primary:hover { filter: brightness(1.06); color: #fff !important; }
      .nsc-right-user .user-card {
        border: none !important; box-shadow: none !important; background: transparent !important;
        padding: 0 !important; margin: 0 !important; width: 100% !important;
      }
      .nsc-right-user .user-card .user-head {
        display: flex !important; align-items: center !important; gap: 10px !important;
        background: transparent !important; padding: 0 0 8px !important; margin: 0 !important;
      }
      .nsc-right-user .user-card .user-head .avatar-normal {
        width: 44px !important; height: 44px !important; border-radius: 12px !important;
        border: 2px solid var(--nsc-bg-card) !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.10) !important; object-fit: cover;
      }
      .nsc-right-user .user-card .user-head .menu {
        flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px;
        margin: 0 !important; padding: 0 !important;
      }
      .nsc-right-user .user-card .user-head .Username {
        font-size: 14.5px !important; font-weight: 700 !important; color: var(--nsc-text) !important;
        text-decoration: none !important; line-height: 1.2;
      }
      .nsc-right-user .user-card .user-head .menu > div {
        display: flex !important; align-items: center !important; gap: 5px !important;
        margin: 0 !important; padding: 0 !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > a[title="切换主题模式"] {
        display: none !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > a,
      .nsc-right-user .user-card .user-head .menu > div > span {
        width: 24px !important; height: 24px !important; border-radius: 7px !important;
        border: 1px solid var(--nsc-border) !important; background: var(--nsc-bg-card) !important;
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        padding: 0 !important; margin: 0 !important; box-sizing: border-box !important;
        line-height: 1 !important; font-size: 0 !important; flex: 0 0 24px !important;
        vertical-align: middle !important;
        color: var(--nsc-muted) !important; cursor: pointer; transition: all 0.13s ease !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > a:hover,
      .nsc-right-user .user-card .user-head .menu > div > span:hover {
        border-color: var(--nsc-accent) !important; color: var(--nsc-accent) !important;
        background: var(--nsc-accent-soft) !important; transform: translateY(-1px);
      }
      .nsc-right-user .user-card .user-head .menu > div svg { width: 13px !important; height: 13px !important; }
      .nsc-right-user .user-card .user-head .menu > div svg,
      .nsc-right-user .user-card .user-head .menu > div > a > *,
      .nsc-right-user .user-card .user-head .menu > div > span > * {
        display: block !important; margin: 0 !important; padding: 0 !important;
        position: static !important; top: auto !important; left: auto !important;
        transform: none !important; flex: 0 0 auto !important;
      }
      .nsc-right-user .user-card .user-stat {
        background: var(--nsc-hover) !important; border: 1px solid var(--nsc-border) !important;
        border-radius: 11px !important; padding: 7px 10px !important; margin: 0 !important;
        display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 6px 10px !important;
      }
      .nsc-right-user .user-card .stat-block { display: flex !important; flex-direction: column !important; gap: 4px !important; }
      .nsc-right-user .user-card .stat-block a {
        font-size: 11.5px !important; color: var(--nsc-text) !important; text-decoration: none !important;
        display: inline-flex !important; align-items: center !important; gap: 5px !important;
        padding: 1px 0 !important;
      }
      .nsc-right-user .user-card .stat-block a:hover { color: var(--nsc-accent) !important; }
      .nsc-right-user .user-card .stat-block svg { width: 13px !important; height: 13px !important; color: var(--nsc-muted) !important; flex: 0 0 13px; }
      .nsc-right-user .user-card .notify-count {
        background: linear-gradient(135deg, #ff5e7e, #ff2d55) !important; color: #fff !important;
        border-radius: 5px !important; padding: 0 5px !important; font-size: 10px !important;
        font-weight: 700 !important; line-height: 16px !important; height: 16px !important;
      }

      .nsc-right-quickbar {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px;
        padding: 7px 10px; border-bottom: 1px solid var(--nsc-border);
      }
      .nsc-quick-btn {
        height: 27px; border-radius: 8px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 11.5px; font-weight: 600; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center; gap: 3px;
        text-decoration: none !important; box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        transition: all 0.13s ease;
      }
      .nsc-quick-btn:hover { border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-quick-btn.is-primary {
        background: linear-gradient(180deg, #1a8cff 0%, #007aff 100%);
        color: #fff; border-color: transparent; box-shadow: 0 2px 6px rgba(0, 122, 255, 0.26);
      }
      body.nsc-theme-dusk .nsc-quick-btn.is-primary {
        background: linear-gradient(180deg, #c97329 0%, #b8621c 100%);
        box-shadow: 0 2px 6px rgba(184, 98, 28, 0.24);
      }
      .nsc-quick-btn.is-primary:hover { filter: brightness(1.06); color: #fff; }
      .nsc-pm-preview { font-size: 11px; color: var(--nsc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .nsc-right-modebar {
        padding: 6px 10px 0; display: flex; align-items: center; justify-content: space-between; gap: 6px;
        flex: 0 0 auto;
      }
      .nsc-ext-card {
        padding: 10px 11px; border-radius: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 7px;
        font-size: 12px; color: var(--nsc-text);
      }
      .nsc-right-tabs {
        display: flex; gap: 3px; margin: 7px 10px 3px; padding: 3px;
        background: var(--nsc-hover); border-radius: 9px; border: 1px solid var(--nsc-border);
      }
      .nsc-right-tab {
        flex: 1; padding: 4px 2px; text-align: center; font-size: 11.5px; font-weight: 600;
        color: var(--nsc-muted); border: none; background: transparent; border-radius: 6px; cursor: pointer;
        transition: all 0.13s ease;
      }
      .nsc-right-tab.is-active {
        color: var(--nsc-text); background: var(--nsc-bg-card);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.10);
      }
      .nsc-right-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 9px 14px; }
      .nsc-right-scroll:has(> .nsc-rs-wrap),
      .nsc-right-scroll:has(> .nsc-sm-wrap) {
        overflow: hidden; display: flex; flex-direction: column; padding: 8px 9px 0;
      }

      .nsc-qq-item {
        display: flex; flex-direction: column; gap: 4px; padding: 7px; border-radius: 10px;
        transition: background 0.12s ease; border: 1px solid transparent; margin-bottom: 3px;
      }
      .nsc-qq-item:hover { background: var(--nsc-hover); border-color: var(--nsc-border); }
      .nsc-qq-main { display: flex; align-items: center; gap: 7px; cursor: pointer; }
      .nsc-qq-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex: 0 0 32px; }
      .nsc-qq-info { flex: 1; min-width: 0; }
      .nsc-qq-name { font-size: 12.5px; font-weight: 600; color: var(--nsc-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-qq-sub { font-size: 10.5px; color: var(--nsc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-bm-item {
        position: relative;
        display: flex; flex-direction: column; gap: 4px; padding: 7px 8px;
        border-radius: 9px; border: 1px solid transparent; margin-bottom: 3px;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .nsc-bm-item:hover { background: var(--nsc-hover); border-color: var(--nsc-border); }
      .nsc-bm-item.is-pinned {
        border-left: 2.5px solid var(--nsc-accent);
        background: var(--nsc-accent-soft);
      }
      .nsc-bm-main { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .nsc-bm-ico-wrap {
        width: 24px; height: 24px; border-radius: 6px; flex: 0 0 24px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
        display: inline-flex; align-items: center; justify-content: center;
      }
      .nsc-bm-ico-wrap svg { width: 12.5px; height: 12.5px; }
      .nsc-bm-pin-mark {
        color: var(--nsc-accent); display: inline-flex; align-items: center; flex: 0 0 auto;
        opacity: 0.85;
      }
      .nsc-bm-pin-mark svg { width: 11px; height: 11px; }
      .nsc-bm-item:hover .nsc-bm-pin-mark,
      .nsc-bm-item:focus-within .nsc-bm-pin-mark { opacity: 0; }
      .nsc-bm-acts {
        position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
        display: inline-flex; align-items: center; gap: 2px; padding: 2px 3px;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12);
        opacity: 0; pointer-events: none; transition: opacity 0.14s ease;
      }
      .nsc-bm-item:hover .nsc-bm-acts,
      .nsc-bm-item:focus-within .nsc-bm-acts {
        opacity: 1; pointer-events: auto;
      }
      .nsc-bm-act-btn {
        width: 20px; height: 20px; padding: 0; border: none; border-radius: 4px;
        background: transparent; color: var(--nsc-muted); cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        text-decoration: none !important; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-bm-act-btn svg { width: 11.5px; height: 11.5px; }
      .nsc-bm-act-btn:hover { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-bm-act-btn.is-pinned { color: var(--nsc-accent); }
      .nsc-bm-act-btn.danger:hover { background: rgba(255, 59, 48, 0.14); color: #ff3b30; }
      .nsc-eye-btn,
      .nsc-icon-btn {
        width: 24px; height: 24px; padding: 0; border-radius: var(--nsc-control-radius); border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted); cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 24px;
        transition: all 0.12s ease;
      }
      .nsc-eye-btn svg,
      .nsc-icon-btn svg { width: 13px; height: 13px; }
      .nsc-eye-btn:hover,
      .nsc-icon-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-icon-btn.danger:hover { color: #ff3b30; border-color: rgba(255, 59, 48, 0.45); background: rgba(255, 59, 48, 0.10); }
      .nsc-eye-btn.is-loading { opacity: 0.5; cursor: wait; }

      .nsc-last-speak-box {
        margin-left: 39px; padding: 4px 8px; border-radius: 7px;
        background: var(--nsc-accent-soft); font-size: 11px; color: var(--nsc-text);
        cursor: pointer; line-height: 1.4;
      }
      .nsc-last-speak-title { color: var(--nsc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 10.5px; }

      .nsc-hot-row { display: flex; align-items: flex-start; gap: 7px; padding: 7px 6px; border-radius: 9px; cursor: pointer; transition: background 0.12s ease; margin-bottom: 2px; }
      .nsc-hot-row:hover { background: var(--nsc-hover); }
      .nsc-hot-row.is-selected { background: var(--nsc-active-item); }
      .nsc-hot-rank {
        min-width: 22px; width: auto; height: 18px; padding: 0 5px; box-sizing: border-box;
        border-radius: 5px; font-size: 10.5px; font-weight: 700;
        background: var(--nsc-hover); color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; margin-top: 2px;
      }
      .nsc-hot-rank.rank1 { background: #ff3b30; color: #fff; }
      .nsc-hot-rank.rank2 { background: #d97706; color: #fff; }
      .nsc-hot-rank.rank3 { background: #ffcc00; color: #1d1d1f; }
      .nsc-hot-title {
        font-size: 12.5px; font-weight: 500; line-height: 1.38; color: var(--nsc-text);
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }

      #nsc-lightbox {
        position: fixed; inset: 0; z-index: 10000; box-sizing: border-box;
        background: rgba(12, 14, 18, 0.88); backdrop-filter: blur(14px);
        display: none; flex-direction: column; align-items: center; justify-content: center; padding: 14px 16px;
        user-select: none; overflow: hidden;
      }
      #nsc-lightbox.is-open { display: flex; }
      .nsc-lightbox-stage {
        position: relative; display: flex; align-items: center; justify-content: center;
        flex: 1 1 auto; width: 100%; min-height: 0; overflow: hidden;
      }
      .nsc-lb-frame {
        position: relative; display: inline-flex; align-items: center; justify-content: center;
        max-width: calc(100% - 136px); max-height: 100%;
      }
      .nsc-lb-frame.is-zoomed { max-width: none; max-height: none; }
      #nsc-lightbox img {
        width: auto; height: auto; min-width: 0; min-height: 0; padding: 0; border: none; margin: 0;
        max-width: 100%; max-height: calc(100vh - 110px); object-fit: contain;
        border-radius: 10px; box-shadow: 0 22px 64px rgba(0, 0, 0, 0.55); cursor: zoom-out;
        transform-origin: center center; display: block;
      }
      #nsc-lightbox img.is-zoomed-raw {
        max-width: none !important; max-height: none !important;
      }
      .nsc-lb-nav {
        position: absolute; top: 50%; transform: translateY(-50%); z-index: 10002;
        width: 44px; height: 44px; border-radius: 50%; padding: 0; line-height: 1;
        border: 1px solid rgba(255,255,255,0.28); background: rgba(20,22,28,0.72);
        backdrop-filter: blur(8px);
        color: #fff; font-size: 24px; cursor: pointer; display: flex; align-items: center; justify-content: center;
        transition: background 0.14s ease, transform 0.14s ease;
      }
      .nsc-lb-nav:hover:not(:disabled) { background: rgba(0,122,255,0.86); transform: translateY(-50%) scale(1.06); }
      .nsc-lb-nav.prev,
      #nsc-lb-prev { left: 14px; right: auto; }
      .nsc-lb-nav.next,
      #nsc-lb-next { right: 14px; left: auto; }
      .nsc-lb-nav:disabled { opacity: 0.22; cursor: default; }
      #nsc-lb-topbar {
        position: fixed; top: 14px; right: 16px; z-index: 10003;
        display: inline-flex; align-items: center; gap: 4px; padding: 4px 6px;
        border-radius: 9px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(10px);
        box-shadow: 0 6px 22px rgba(0, 0, 0, 0.32);
      }
      .nsc-lightbox-icon-btn {
        min-width: 30px; height: 30px; padding: 0 6px; border-radius: 6px;
        border: none; background: transparent; color: rgba(255, 255, 255, 0.90) !important;
        font-size: 11.5px; font-weight: 600; font-variant-numeric: tabular-nums;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; text-decoration: none !important;
        transition: background 0.14s ease, color 0.14s ease, transform 0.12s ease;
      }
      .nsc-lightbox-icon-btn svg { width: 15px; height: 15px; flex: 0 0 15px; }
      .nsc-lightbox-icon-btn:hover { background: rgba(255, 255, 255, 0.18); color: #fff !important; }
      .nsc-lightbox-icon-btn.is-active { background: var(--nsc-accent); color: #fff !important; }
      .nsc-lightbox-icon-btn.is-close:hover { background: rgba(255, 59, 48, 0.85); color: #fff !important; }
      .nsc-lb-top-badge {
        position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 10002;
        padding: 4px 12px; border-radius: 7px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255,255,255,0.18);
        color: #fff; font-size: 12.5px; font-weight: 600; letter-spacing: 0.3px;
        pointer-events: none;
      }
      .nsc-lb-top-badge:empty { display: none; }

      #nsc-profile-backdrop {
        position: fixed; inset: 0; z-index: 9460;
        background: rgba(15, 23, 42, 0.35); backdrop-filter: blur(4px);
        display: none; align-items: center; justify-content: center;
      }
      #nsc-profile-backdrop.is-open { display: flex; }
      .nsc-profile-modal {
        position: relative;
        width: min(460px, 94vw); height: min(560px, 92vh); height: min(560px, 92dvh);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25); overflow: hidden;
        display: flex; flex-direction: column;
      }
      .nsc-profile-scroll {
        flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; scroll-padding-block: 10px;
      }
      .nsc-profile-banner { height: 54px; flex-shrink: 0; background: linear-gradient(135deg, #007aff, #5ac8fa); position: relative; }
      .nsc-profile-close {
        position: absolute; right: 10px; top: 10px; z-index: 2; width: 24px; height: 24px; border-radius: var(--nsc-control-radius);
        border: none; background: rgba(15, 23, 42, 0.36); backdrop-filter: blur(4px); color: #fff; cursor: pointer; font-size: 13px;
        display: inline-flex; align-items: center; justify-content: center; padding: 0;
      }
      .nsc-profile-close svg { width: 13px; height: 13px; }
      .nsc-profile-body {
        padding: 0 clamp(8px, 3vw, 18px) 20px; margin-top: -24px; position: relative;
      }
      .nsc-profile-head { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 10px; }
      .nsc-profile-head > div { flex: 1; min-width: 0; }
      .nsc-profile-actions {
        display: flex; flex-wrap: wrap; gap: 2px;
        padding: 3px; border-radius: 10px; background: var(--nsc-hover); border: 1px solid var(--nsc-border);
      }
      .nsc-profile-actions > button {
        position: relative; flex: 1 0 36px; min-width: 36px; height: 40px; padding: 0 2px; border: 0; box-shadow: none;
        border-radius: var(--nsc-control-radius); background: transparent; color: var(--nsc-text); cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-profile-actions > button > span { display: flex; flex-direction: column; align-items: center; gap: 3px; }
      .nsc-profile-actions button svg { display: block; width: 14.5px; height: 14.5px; stroke-width: 1.75; pointer-events: none; }
      .nsc-profile-action-label { font-size: 10.5px; font-weight: 500; line-height: 1; white-space: nowrap; }
      .nsc-profile-follow-check { display: none; }
      .nsc-profile-actions button:hover:not(:disabled):not([aria-disabled="true"]) { background: var(--nsc-bg-card); color: var(--nsc-accent); }
      .nsc-profile-actions button[aria-pressed="true"] {
        background: var(--nsc-accent-soft); color: var(--nsc-accent); font-weight: 600;
      }
      .nsc-profile-actions button:disabled { color: var(--nsc-muted); opacity: 0.65; cursor: default; }
      .nsc-profile-actions button[aria-busy="true"] { cursor: progress; }
      .nsc-profile-actions button[aria-busy="true"] > span::before {
        content: ""; width: 14.5px; height: 14.5px; box-sizing: border-box;
        border: 1.75px solid currentColor; border-right-color: transparent; border-radius: 50%;
      }
      .nsc-profile-actions button[aria-busy="true"] svg { display: none; }
      .nsc-profile-sr-status {
        position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
        clip-path: inset(50%); white-space: nowrap;
      }
      .nsc-profile-actions button:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      .nsc-profile-name { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 16px; font-weight: 700; overflow-wrap: anywhere; }
      .nsc-profile-identity { font-size: 12px; color: var(--nsc-muted); }
      .nsc-profile-action-status { font-size: 11px; color: var(--nsc-muted); line-height: 1.4; }
      .nsc-profile-action-status:not(:empty) { margin-top: 6px; }
      .nsc-profile-btns:empty { display: none; }
      .nsc-profile-transfer-form:not([hidden]) { display: grid; gap: 6px; margin: 8px 0; }
      .nsc-profile-transfer-form input { min-width: 0; padding: 6px 8px; border: 1px solid var(--nsc-border); border-radius: var(--nsc-control-radius); background: var(--nsc-bg-card); color: var(--nsc-text); }
      .nsc-profile-transfer-actions { display: flex; justify-content: flex-end; gap: 6px; }
      .nsc-profile-transfer-actions [hidden] { display: none; }
      .nsc-profile-transfer-actions [data-transfer-confirm]:not(:disabled) {
        color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      .nsc-profile-recent-speech {
        margin: 10px 0; padding: 8px 0; border-block: 1px solid var(--nsc-border);
        font-size: 13px; line-height: 1.5; color: var(--nsc-text);
      }
      .nsc-profile-recent-heading { display: flex; align-items: baseline; gap: 8px; }
      .nsc-profile-recent-heading h3 { flex: none; margin: 0; font-size: 13px; font-weight: 700; }
      .nsc-profile-recent-heading [role="status"] {
        color: var(--nsc-muted); font-size: 12px; min-width: 0;
        overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      }
      .nsc-profile-recent-speech button:not([hidden]) {
        display: block; max-width: 100%; padding: 2px 0; border: 0; background: none;
        color: inherit; font: inherit; text-align: start; cursor: pointer;
        overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
      }
      .nsc-profile-recent-speech button:hover { text-decoration: underline; }
      .nsc-profile-recent-speech button:focus-visible { outline: 2px solid var(--nsc-accent); }
      .nsc-profile-head img {
        flex: 0 0 auto;
        width: 58px; height: 58px; border-radius: 50%; object-fit: cover;
        border: 3px solid var(--nsc-bg-card); background: var(--nsc-bg-card);
      }
      .nsc-profile-stats {
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px;
        margin: 10px 0; padding: 5px; border-radius: 10px; background: var(--nsc-hover); text-align: center;
      }
      .nsc-profile-stats > * {
        display: grid; align-content: center; gap: 2px; padding: 5px 2px; border-radius: 7px;
        color: var(--nsc-text); font-size: 12px; overflow-wrap: anywhere;
      }
      .nsc-profile-stats strong { font-size: 15px; font-variant-numeric: tabular-nums; }
      .nsc-profile-stats button { border: 0; background: transparent; }
      .nsc-profile-stats button:not(:disabled) { cursor: pointer; }
      .nsc-profile-stats button:hover:not(:disabled) > span { text-decoration: underline; }
      .nsc-profile-stats button:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: -2px; }
      #nsc-space-backdrop {
        position: fixed; inset: 0; z-index: 9420;
        background: rgba(15, 23, 42, 0.42); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 18px;
      }
      #nsc-space-backdrop.is-open { display: flex; }
      .nsc-space-modal {
        width: min(840px, 94vw); height: min(80vh, 720px);
        background: var(--nsc-bg-list); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 16px;
        box-shadow: var(--nsc-shadow); font-family: var(--mac-font);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .nsc-space-overview-card {
        padding: 13px 15px; border-radius: 12px; margin-bottom: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
      }
      .nsc-space-overview-card img { max-width: 100%; max-height: 220px; border-radius: 8px; object-fit: contain; }
      .nsc-stat-val { font-size: 13.5px; font-weight: 700; color: var(--nsc-text); }
      .nsc-stat-lbl { font-size: 10.5px; color: var(--nsc-muted); margin-top: 2px; }
      .nsc-profile-bio { font-size: 12px; color: var(--nsc-muted); line-height: 1.5; margin-bottom: 10px; }
      .nsc-profile-sig {
        margin-bottom: 12px; padding: 9px 11px; border-radius: 10px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
        font-size: 12px; color: var(--nsc-text); line-height: 1.55;
        overflow-wrap: anywhere;
      }
      .nsc-profile-sig-label { font-size: 10.5px; font-weight: 600; color: var(--nsc-muted); margin-bottom: 4px; }
      .nsc-profile-sig p { margin: 3px 0; }
      .nsc-profile-sig p:first-child { margin-top: 0; }
      .nsc-profile-sig p:last-child { margin-bottom: 0; }
      .nsc-profile-sig img { max-width: 100%; max-height: 120px; border-radius: 6px; object-fit: contain; vertical-align: middle; }
      .nsc-profile-sig a { color: var(--nsc-accent); text-decoration: none; }
      .nsc-profile-sig a:hover { text-decoration: underline; }
      .nsc-profile-btns { display: flex; flex-wrap: wrap; gap: 7px; }
      .nsc-profile-btns button, .nsc-profile-btns a {
        flex: 1 1 44%; padding: 7px 10px; border-radius: var(--nsc-control-radius); font-size: 12px; font-weight: 600;
        text-align: center; text-decoration: none; cursor: pointer;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
      }
      .nsc-profile-btns button.primary { background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent); }
      .nsc-profile-btns button.danger { color: #ff3b30; border-color: rgba(255,59,48,0.35); }

      .nsc-rule-icon-label, #nsc-rules-toggle-btn, #nsc-rule-add-btn { display: inline-flex; align-items: center; gap: 5px; }
      .nsc-rule-icon-label > svg, #nsc-rules-toggle-btn > svg, #nsc-rule-add-btn > svg {
        display: block; width: 13px; height: 13px; flex: 0 0 13px;
      }
      #nsc-rules-toggle-btn, #nsc-rule-add-btn {
        justify-content: center; white-space: nowrap; border: 1px solid var(--nsc-border); border-radius: var(--nsc-control-radius);
        background: var(--nsc-bg-card); color: var(--nsc-text); font-size: 11.5px; font-weight: 600;
        padding: 0 9px; min-height: 24px; box-shadow: none; cursor: pointer;
      }
      #nsc-rule-add-btn { min-height: 28px; }
      #nsc-rules-toggle-btn:hover, #nsc-rules-toggle-btn.is-active, #nsc-rule-add-btn:hover:not(:disabled) {
        border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      #nsc-rule-add-btn:disabled { color: var(--nsc-muted); cursor: progress; }
      #nsc-rules-toggle-btn:focus-visible, #nsc-rule-add-btn:focus-visible {
        outline: 2px solid var(--nsc-accent); outline-offset: -2px;
      }
      @keyframes nscRulesReveal {
        from { opacity: 0; transform: translateY(-6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .nsc-topic-rules-panel {
        margin: 2px 2px 8px; padding: 8px 9px; border-radius: 9px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
        animation: nscRulesReveal 0.16s ease;
      }
      .nsc-topic-rules-head {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        padding-bottom: 6px; margin-bottom: 6px; border-bottom: 1px dashed var(--nsc-border);
        font-size: 11.5px; font-weight: 700; color: var(--nsc-text);
      }
      .nsc-topic-rules-list {
        display: flex; flex-direction: column; gap: 3px; max-height: 220px; overflow-y: auto;
      }
      .nsc-topic-rule-row {
        display: flex; align-items: center; gap: 6px; padding: 5px 7px; border-radius: 6px;
        cursor: pointer; transition: background 0.12s ease; text-align: left; border: none; background: transparent; width: 100%;
      }
      .nsc-topic-rule-row:hover { background: var(--nsc-hover); }
      .nsc-topic-rule-tag {
        font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent); flex: 0 0 auto;
      }
      .nsc-topic-rule-title {
        flex: 1; min-width: 0; font-size: 12px; font-weight: 600; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .nsc-topic-rule-meta {
        font-size: 10.5px; color: var(--nsc-muted); flex: 0 0 auto;
      }

      #nsc-newpost-backdrop {
        position: fixed; inset: 0; z-index: 9500;
        background: rgba(15, 23, 42, 0.40); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-newpost-backdrop.is-open { display: flex; }
      .nsc-newpost-modal {
        width: min(740px, 94vw); height: auto; max-height: 90vh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 16px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        display: flex; flex-direction: column; overflow: visible;
      }
      .nsc-newpost-modal:not([data-nsc-screen]) .nsc-newpost-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host > .md-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host > .md-editor {
        flex: 0 0 auto !important; height: auto !important; min-height: 0 !important;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] {
        width: min(920px, 90vw); height: min(82vh, 740px); max-height: 92vh;
      }
      .nsc-newpost-modal[data-nsc-screen="wide"] {
        width: min(1440px, 96vw); height: min(90vh, 880px); max-height: 94vh;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-body {
        flex: 1; min-height: 0;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-edit-editor-host,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-edit-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-editor,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-editor {
        flex: 1 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-screen-seg .nsc-ns-switch-item {
        display: inline-flex; align-items: center; justify-content: center;
        padding: 3px 7px; line-height: 1;
      }
      .nsc-screen-seg .nsc-ns-switch-item svg {
        width: 13px; height: 13px; display: block;
      }
      .nsc-screen-seg.is-compact .nsc-ns-switch-item {
        padding: 2px 5.5px;
      }
      .nsc-screen-seg.is-compact .nsc-ns-switch-item svg {
        width: 12px; height: 12px;
      }
      .nsc-newpost-modal .nsc-np-editor-host .nsc-screen-seg,
      .nsc-newpost-modal #nsc-edit-editor-host .nsc-screen-seg,
      .nsc-newpost-modal .nsc-np-editor-host .editor-top-button[data-nsc-screen-bound="1"] {
        display: none !important;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-ta,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-ta {
        flex: 1; min-height: 0; max-height: none;
      }
      @keyframes nscGuardPulse {
        0%, 100% { transform: scale(1); border-color: var(--nsc-border); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28); }
        35% { transform: scale(1.006); border-color: var(--nsc-accent); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28), 0 0 0 3px var(--nsc-accent-soft); }
        70% { transform: scale(0.998); border-color: var(--nsc-accent); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28), 0 0 0 2px var(--nsc-accent-soft); }
      }
      .nsc-newpost-modal.is-guard-shake { animation: nscGuardPulse 0.36s ease; }
      .nsc-newpost-head {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-hover); border-radius: 16px 16px 0 0;
      }
      .nsc-newpost-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; overflow: visible; }
      .nsc-newpost-row { display: flex; gap: 8px; align-items: center; }
      .nsc-newpost-select {
        height: 34px; padding: 0 10px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 13px; font-weight: 500; outline: none; flex: 0 0 auto; min-width: 96px; max-width: 126px;
      }
      .nsc-newpost-rank {
        height: 34px; padding: 0 8px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 12.5px; font-weight: 500; outline: none; flex: 0 0 auto; cursor: pointer;
      }
      .nsc-newpost-title {
        flex: 1; min-width: 0; height: 34px; padding: 0 12px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 13.5px; font-weight: 500; outline: none;
      }
      .nsc-newpost-title:focus, .nsc-newpost-select:focus, .nsc-newpost-rank:focus { border-color: var(--nsc-accent); }
      .nsc-newpost-editor {
        border: 1px solid var(--nsc-border); border-radius: 10px; overflow: visible;
        background: var(--nsc-bg-card); position: relative;
      }
      .nsc-newpost-editor .nsc-fb-exp-pop {
        top: 32px; bottom: auto;
      }
      .nsc-np-editor-host {
        position: relative; width: 100%;
      }
      .nsc-newpost-ta {
        width: 100%; box-sizing: border-box; min-height: 210px; max-height: 44vh;
        border: none; outline: none; resize: vertical; padding: 10px 12px;
        font-size: 13.5px; line-height: 1.6; background: transparent; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      .nsc-newpost-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 16px; border-top: 1px solid var(--nsc-border); background: var(--nsc-hover);
        border-radius: 0 0 16px 16px;
      }

      .nsc-ni-dot { width: 6px; height: 6px; border-radius: 50%; background: #ff3b30; display: inline-block; }
      .nsc-ni-dot.is-ok { background: #34c759; }

      #nsc-ni-backdrop {
        position: fixed; inset: 0; z-index: 9600;
        background: rgba(15, 23, 42, 0.40); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-ni-backdrop.is-open { display: flex; }
      .nsc-ni-modal {
        width: min(880px, 95vw); max-height: 88vh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .nsc-ni-settings {
        display: none; flex-direction: column; gap: 8px;
        padding: 10px 12px; border-radius: 9px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
      }
      .nsc-ni-settings.is-open { display: flex; }
      .nsc-ni-toolbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        min-height: 28px;
      }
      .nsc-ni-batch-bar {
        display: none; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding: 6px 10px; border-radius: 8px;
        background: var(--nsc-accent-soft); border: 1px solid rgba(0, 122, 255, 0.22);
        font-size: 12px;
      }
      .nsc-ni-batch-bar.is-open { display: flex; }
      .nsc-ni-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
        gap: 11px; max-height: 58vh; overflow-y: auto; padding: 2px;
        contain: layout style;
      }
      .nsc-ni-dropcard {
        border: 1.5px dashed var(--nsc-border); border-radius: 10px; min-height: 186px;
        background: var(--nsc-hover); color: var(--nsc-muted);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 6px; padding: 12px; text-align: center; cursor: pointer;
        transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
      }
      .nsc-ni-dropcard:hover {
        border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      .nsc-ni-dropcard svg { width: 26px; height: 26px; }
      .nsc-ni-card {
        position: relative; border: 1px solid var(--nsc-border); border-radius: 10px; overflow: hidden;
        background: var(--nsc-bg-card); display: flex; flex-direction: column;
        content-visibility: auto; contain-intrinsic-size: 168px 186px;
        transition: border-color 0.14s ease;
      }
      .nsc-ni-card:hover { border-color: var(--nsc-accent); }
      .nsc-ni-card.is-selected { border-color: var(--nsc-accent); box-shadow: 0 0 0 2px var(--nsc-accent-soft); }
      .nsc-ni-thumb-wrap {
        position: relative; height: 124px; background: rgba(128, 128, 128, 0.06);
        overflow: hidden; cursor: pointer;
      }
      .nsc-ni-thumb-wrap img {
        width: 100%; height: 100%; box-sizing: border-box; padding: 4px;
        object-fit: contain; display: block;
      }
      .nsc-ni-chk {
        position: absolute; top: 6px; left: 6px; z-index: 2;
        width: 16px; height: 16px; margin: 0; cursor: pointer; accent-color: var(--nsc-accent);
      }
      .nsc-ni-top-acts {
        position: absolute; top: 6px; right: 6px; z-index: 2;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .nsc-ni-overlay-btn {
        position: relative; width: 24px; height: 24px; padding: 0;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; opacity: 0.90; transition: all 0.12s ease;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
      }
      .nsc-ni-overlay-btn svg { width: 13px; height: 13px; }
      .nsc-ni-overlay-btn:hover { opacity: 1; }
      .nsc-ni-del {
        color: #ff3b30; border-color: rgba(255, 59, 48, 0.28); background: rgba(255, 59, 48, 0.08);
      }
      .nsc-ni-del:hover { background: #ff3b30; color: #fff; border-color: #ff3b30; }
      .nsc-ni-del.is-armed {
        width: auto; padding: 0 7px; opacity: 1;
        background: #ff3b30; color: #fff; border-color: #ff3b30;
        font-size: 10.5px; font-weight: 700; white-space: nowrap; line-height: 1;
      }
      .nsc-ni-zoom:hover { color: var(--nsc-text); border-color: var(--nsc-accent); }
      .nsc-ni-ins {
        color: var(--nsc-accent); border-color: rgba(0, 122, 255, 0.30);
      }
      .nsc-ni-ins:hover { background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent); }
      .nsc-ni-meta {
        padding: 6px 8px 7px; border-top: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 5px;
      }
      .nsc-ni-fname {
        font-size: 11px; font-weight: 600; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .nsc-ni-sub {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        font-size: 10px; color: var(--nsc-muted);
      }
      .nsc-ni-codebox {
        width: 100%; box-sizing: border-box; height: 24px; padding: 0 8px;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-muted);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10.5px; line-height: 22px;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        cursor: pointer; user-select: none;
        transition: background 0.45s ease, border-color 0.45s ease, color 0.45s ease;
      }
      .nsc-ni-codebox:hover { border-color: var(--nsc-accent); color: var(--nsc-text); }
      .nsc-ni-codebox.is-copied {
        background: rgba(52, 199, 89, 0.22); border-color: rgba(52, 199, 89, 0.65);
        color: #15803d; transition: background 0.08s ease, border-color 0.08s ease, color 0.08s ease;
      }
      body.dark-layout .nsc-ni-codebox.is-copied { color: #4ade80; }
      .nsc-ni-fmts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
      .nsc-ni-fmt-btn {
        height: 22px; padding: 0; border-radius: 5px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-muted);
        font-size: 10.5px; font-weight: 700; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.13s ease;
      }
      .nsc-ni-fmt-btn svg { width: 11.5px; height: 11.5px; }
      .nsc-ni-fmt-btn[data-fmt="url"]:hover,
      .nsc-ni-fmt-btn[data-fmt="url"].is-active {
        background: #65a30d; border-color: #65a30d; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="html"]:hover,
      .nsc-ni-fmt-btn[data-fmt="html"].is-active {
        background: #eab308; border-color: #eab308; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="md"]:hover,
      .nsc-ni-fmt-btn[data-fmt="md"].is-active {
        background: #0ea5e9; border-color: #0ea5e9; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="bb"]:hover,
      .nsc-ni-fmt-btn[data-fmt="bb"].is-active {
        background: #f43f5e; border-color: #f43f5e; color: #fff;
      }
      .nsc-ni-more-row {
        grid-column: 1 / -1; display: flex; align-items: center; justify-content: center;
        padding: 6px 0 2px;
      }

      #nsc-hub-backdrop {
        position: fixed; inset: 0; z-index: 9400;
        background: rgba(15, 23, 42, 0.42); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 18px;
      }
      #nsc-hub-backdrop.is-open { display: flex; }
      .nsc-hub-modal {
        width: min(880px, 95vw); height: min(82vh, 760px);
        background: var(--nsc-bg-list); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 16px;
        box-shadow: var(--nsc-shadow); font-family: var(--mac-font);
        display: flex; flex-direction: column; overflow: hidden; position: relative;
      }
      #nsc-sd-drawer {
        position: absolute; top: 0; right: 0; bottom: 0; width: min(460px, 92%);
        background: var(--nsc-bg); border-left: 1px solid var(--nsc-border);
        box-shadow: -12px 0 36px rgba(0, 0, 0, 0.22);
        z-index: 20; transform: translateX(100%); transition: transform 0.2s ease;
        display: flex; flex-direction: column;
      }
      body.dark-layout #nsc-sd-drawer {
        box-shadow: -14px 0 42px rgba(0, 0, 0, 0.52);
      }
      body.nsc-theme-dusk #nsc-sd-drawer {
        box-shadow: -12px 0 36px rgba(72, 48, 24, 0.20);
      }
      #nsc-sd-drawer.is-open { transform: translateX(0); }
      .nsc-sd-drawer-head {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-bg-nav); flex: 0 0 auto;
      }
      .nsc-sd-drawer-body {
        flex: 1; min-height: 0; overflow-y: auto; padding: 12px 16px;
      }
      .nsc-sd-rank-avatar {
        width: 24px; height: 24px; border-radius: 7px; object-fit: cover; flex: 0 0 24px;
        background: var(--nsc-hover);
      }
      .nsc-hub-head {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 16px; background: var(--nsc-bg-nav); border-bottom: 1px solid var(--nsc-border);
      }
      .nsc-hub-user { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .nsc-hub-user img { width: 34px; height: 34px; border-radius: 9px; object-fit: cover; border: 1px solid var(--nsc-border); }
      .nsc-hub-tabs {
        display: flex; align-items: center; gap: 3px; margin: 8px 14px 0; padding: 3px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
        border-radius: 8px; overflow-x: auto; flex: 0 0 auto; scrollbar-width: none;
      }
      .nsc-hub-tabs::-webkit-scrollbar { display: none; }
      .nsc-hub-tab {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 6px;
        cursor: pointer; white-space: nowrap; transition: background 0.12s ease, color 0.12s ease, box-shadow 0.12s ease;
        display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto;
      }
      .nsc-hub-tab:hover { background: rgba(128, 128, 128, 0.10); color: var(--nsc-text); }
      .nsc-hub-tab.is-active {
        background: var(--nsc-bg-card); color: var(--nsc-text);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), inset 0 -2px 0 var(--nsc-accent);
      }
      body.dark-layout .nsc-hub-tab.is-active {
        background: #3a3f4b; color: #f5f5f7;
      }
      .nsc-hub-tab-cnt {
        font-size: 10px; padding: 0 4px; border-radius: 4px;
        background: rgba(255, 59, 48, 0.15); color: #ff3b30; font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .nsc-hub-tab.is-active .nsc-hub-tab-cnt { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-hub-subbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-bg-chat); flex-wrap: wrap;
      }
      .nsc-hub-notif-tools {
        display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0;
      }
      .nsc-subbar-search {
        display: flex; align-items: center; gap: 6px;
        flex: 1 1 240px; min-width: 0; max-width: 560px;
      }
      .nsc-subbar-search > .nsc-search-wrap { flex: 1 1 0; }
      mark.nsc-hl {
        background: rgba(250, 204, 21, 0.45); color: inherit;
        padding: 0 2px; border-radius: 3px; font-weight: 600;
      }
      body.nsc-app-active.dark-layout mark.nsc-hl {
        background: rgba(250, 204, 21, 0.28); color: #fef08a;
      }
      .nsc-hub-body { flex: 1; overflow-y: auto; padding: 12px 16px; background: var(--nsc-bg-chat); }
      .nsc-hub-row {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 10px 12px; margin-bottom: 6px; border-radius: 11px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        cursor: pointer; transition: border-color 0.12s ease, transform 0.12s ease;
      }
      .nsc-hub-row:hover { border-color: var(--nsc-accent); }
      .nsc-hub-row.is-read { opacity: 0.72; }
      .nsc-hub-row-main { flex: 1; min-width: 0; }
      .nsc-space-content-time {
        flex: 0 0 auto; max-width: 28%; text-align: right; white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums;
        font-size: 10.5px; color: var(--nsc-muted);
      }
      .nsc-hub-row-title { font-size: 13px; font-weight: 600; color: var(--nsc-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-hub-row-sub { font-size: 11.5px; color: var(--nsc-muted); margin-top: 3px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .nsc-hub-delta {
        font-size: 12.5px; font-weight: 700; padding: 0 2px; border-radius: 0; flex: 0 0 auto;
        font-variant-numeric: tabular-nums; background: transparent;
      }
      .nsc-hub-delta.pos { color: #16a34a; }
      .nsc-hub-delta.neg { color: #ff3b30; }
      body.dark-layout .nsc-hub-delta.pos { color: #34d399; }
      body.dark-layout .nsc-hub-delta.neg { color: #f87171; }
      .nsc-hub-kpi-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; margin-bottom: 14px;
      }
      .nsc-hub-kpi {
        padding: 12px 14px; border-radius: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
      }
      .nsc-hub-kpi-val { font-size: 20px; font-weight: 700; color: var(--nsc-text); margin-top: 4px; }
      .nsc-hub-kpi-lbl { font-size: 11.5px; color: var(--nsc-muted); }
      .nsc-board-list {
        max-width: 660px; margin: 0 auto;
        display: flex; flex-direction: column; gap: 6px;
      }
      .nsc-board-list.is-layout-center {
        max-width: 660px; margin: 0 auto;
      }
      .nsc-board-list.is-layout-compact {
        max-width: 100%; gap: 2px;
      }
      .nsc-board-list.is-layout-compact .nsc-hub-row,
      #nsc-sd-rank-list.is-layout-compact .nsc-hub-row {
        padding: 5px 10px !important; border-radius: 7px;
      }
      .nsc-board-list.is-layout-grid {
        max-width: 100%; display: grid;
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 8px;
      }
      .nsc-board-rank { min-width: 20px; text-align: center; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--nsc-muted); flex: 0 0 auto; }
      .nsc-board-rank.rank1 { color: #ef4444; }
      .nsc-board-rank.rank2 { color: #f97316; }
      .nsc-board-rank.rank3 { color: #eab308; }
      .nsc-board-gain { font-size: 13px; font-weight: 700; color: var(--nsc-text); font-variant-numeric: tabular-nums; flex: 0 0 auto; }
      .nsc-board-gain.rank1 { color: #ef4444; }
      .nsc-board-gain.rank2 { color: #f97316; }
      .nsc-board-gain.rank3 { color: #eab308; }
      .nsc-progress-card {
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        border-radius: 12px; padding: 12px 14px;
        display: flex; flex-direction: column; gap: 12px;
      }
      .nsc-progress-head {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .nsc-corner-icon-btn {
        width: 28px; height: 28px; border-radius: 8px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg);
        color: var(--nsc-muted); display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; transition: all 0.13s ease; flex: 0 0 auto;
      }
      .nsc-corner-icon-btn svg { width: 14px; height: 14px; }
      .nsc-corner-icon-btn:hover {
        color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      @keyframes nsc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .nsc-icon-refresh-btn {
        width: 26px; height: 26px; padding: 0; border: none !important; background: transparent !important;
        color: var(--nsc-muted); border-radius: var(--nsc-control-radius);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; flex: 0 0 auto; box-shadow: none !important;
        transition: background 0.14s ease, color 0.14s ease, transform 0.14s ease;
      }
      .nsc-icon-refresh-btn svg { width: 13.5px; height: 13.5px; }
      .nsc-icon-refresh-btn:hover:not(:disabled) { background: var(--nsc-hover) !important; color: var(--nsc-accent); }
      .nsc-icon-refresh-btn:active:not(:disabled) { transform: scale(0.92); }
      .nsc-icon-refresh-btn:disabled { opacity: 0.7; cursor: wait; }
      .nsc-icon-refresh-btn.is-spinning svg,
      .nsc-icon-refresh-btn:disabled svg { animation: nsc-spin 0.8s linear infinite; color: var(--nsc-accent); }
      .nsc-hub-kpi-strip {
        display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px;
      }
      @media (max-width: 1120px) {
        .nsc-pane-nav { width: 138px; flex: 0 0 138px; }
        .nsc-pane-list { width: 256px; flex: 0 0 256px; }
        .nsc-pane-right { width: 252px; flex: 0 0 252px; }
      }
      @media (max-width: 860px) {
        .nsc-pane-nav { width: 124px; flex: 0 0 124px; }
        .nsc-pane-list { width: 224px; flex: 0 0 224px; }
        .nsc-pane-right { display: none; }
        .nsc-pane-divider.for-right { display: none; }
      }
      @media (max-width: 768px) {
        body.nsc-app-active {
          display: flex !important; flex-direction: column !important;
          height: 100vh !important; height: 100dvh !important;
        }
        body.nsc-app-active header {
          flex: 0 0 auto !important; width: 100% !important;
          height: auto !important; min-height: 40px !important; z-index: 70 !important;
        }
        body.nsc-app-active #nsk-head {
          min-height: 40px; padding-inline: 8px; box-sizing: border-box;
        }
        body.nsc-app-active #nsc-app-shell {
          width: 100%; margin: 0; border-radius: 0;
          flex: 1 1 0% !important; height: auto !important; min-height: 0 !important;
        }
        body.nsc-app-active.nsc-head-collapsed #nsc-app-shell { height: 100vh; height: 100dvh; }
        .nsc-shell-panes { flex-direction: column; }
        #nsc-app-shell .nsc-shell-panes > :is(.nsc-pane-nav, .nsc-pane-list, .nsc-pane-right, .nsc-pane-divider) { display: none; }
        #nsc-app-shell #nsc-shell-chat {
          width: 100% !important; height: 100% !important; flex: 1 1 0% !important; min-width: 0; min-height: 0;
          opacity: 1; pointer-events: auto; box-sizing: border-box;
        }
        #nsc-app-shell #nsc-shell-chat > :is(.nsc-chat-header, .nsc-chat-stage) { min-width: 0; }
        .nsc-mobile-bar {
          display: flex; align-items: center; justify-content: space-between;
          flex: 0 0 auto; min-height: 38px; padding: 3px 8px; gap: 4px; flex-wrap: nowrap;
          background: var(--nsc-bg-right); border-bottom: 1px solid var(--nsc-border);
          position: relative; z-index: 30;
        }
        .nsc-mobile-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
        #nsc-app-shell :is(#nsc-chat-head-expand-btn, #nsc-head-native-fallback-btn),
        body.nsc-app-active #nsk-head :is(#nsc-mode-switch-btn, #nsc-head-collapse-btn) { display: none; }
        #nsc-mobile-post-btn { background: var(--nsc-accent-soft); color: var(--nsc-accent); padding: 0 9px; }
        .nsc-mobile-bar .nsc-chrome-btn { height: 30px; min-width: 30px; border-radius: 7px; }
        .nsc-mobile-bar .nsc-chrome-icon { width: 32px; padding: 0; }
        .nsc-mobile-bar .nsc-chrome-icon > svg { width: 14px; height: 14px; flex: 0 0 14px; }
        #nsc-app-shell .nsc-mobile-bar [aria-expanded="true"]:is(#nsc-mobile-nav-btn, #nsc-mobile-list-btn, #nsc-mobile-right-btn) {
          background: var(--nsc-accent-soft); color: var(--nsc-accent); border-color: var(--nsc-accent);
        }
        #nsc-app-shell[data-mobile-drawer="nav"] #nsc-shell-nav,
        #nsc-app-shell[data-mobile-drawer="list"] #nsc-shell-list,
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right {
          display: flex; position: absolute; top: 0; bottom: 0; z-index: 60;
          width: min(320px, 78%) !important; box-sizing: border-box;
          background: var(--nsc-bg-card); opacity: 1; pointer-events: auto; transition: none;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.18);
        }
        #nsc-app-shell[data-mobile-drawer="nav"] #nsc-shell-nav {
          left: 0; padding: 8px 7px 6px !important; border-right: 1px solid var(--nsc-border) !important;
        }
        #nsc-app-shell[data-mobile-drawer="list"] #nsc-shell-list {
          left: 0; width: min(320px, 84%) !important; border-right: 1px solid var(--nsc-border) !important;
        }
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right {
          right: 0; border-left: 1px solid var(--nsc-border) !important;
        }
        #nsc-mobile-compose-btn:not([hidden]) { display: inline-flex; min-height: 28px; }
        .nsc-chat-header { padding: 6px 8px; }
        .nsc-chat-title { white-space: normal; overflow-wrap: anywhere; }
        #nsc-app-shell .nsc-chat-messages { padding-inline: 8px; }
        #nsc-app-shell .nsc-chat-stage .nsc-page-rail { display: none !important; }
        #nsc-app-shell .nsc-chat-stage.has-page-rail .nsc-chat-messages { padding-right: 8px; }
        #nsc-newpost-backdrop { padding: 8px; box-sizing: border-box; }
        #nsc-newpost-backdrop .nsc-newpost-modal { width: 100%; max-height: 100%; max-height: calc(100dvh - 16px); }
        #nsc-newpost-backdrop :is(.nsc-newpost-head, .nsc-newpost-foot) { flex: 0 0 auto; padding: 8px; flex-wrap: wrap; }
        #nsc-newpost-backdrop .nsc-newpost-body { min-height: 0; padding: 8px; overflow: auto; }
        #nsc-newpost-backdrop .nsc-newpost-row { flex-wrap: wrap; }
        #nsc-newpost-backdrop .nsc-newpost-title { flex: 1 0 100%; box-sizing: border-box; }
        #nsc-np-submit, #nsc-composer-dock :is(.topic-select .submit.btn, .nsc-composer-footer .nsc-send-btn) {
          flex: 0 0 auto; white-space: nowrap; min-height: 40px;
        }
        #nsc-newpost-backdrop .nsc-newpost-foot > :first-child { flex: 1 1 auto; min-width: 0; }
        #nsc-composer-dock .topic-select { flex-wrap: wrap; }
        body.nsc-app-active #nsc-composer-dock.is-compact :is(.topic-select, .nsc-composer-footer) { display: flex !important; }
        #nsc-composer-dock :is(.topic-select, .nsc-composer-footer) .nsc-ni-status { flex: 1 1 0%; min-width: 0; overflow-wrap: anywhere; }
        #nsc-composer-dock .topic-select > div:first-child { min-width: 0; }
      }
      @media (max-width: 720px) {
        .nsc-hub-kpi-strip { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); }
      }
      .nsc-hub-kpi-chip {
        position: relative; overflow: hidden;
        display: flex; flex-direction: column;
        align-items: var(--nsc-kpi-align, center);
        text-align: var(--nsc-kpi-text-align, center);
        gap: 4px;
        padding: 10px 10px 9px;
        border-radius: var(--nsc-kpi-radius, 10px);
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
      }
      .nsc-hub-kpi-chip::before {
        content: ""; position: absolute; top: 0; left: 0; right: 0; height: 2px;
        background: linear-gradient(90deg, var(--nsc-accent), rgba(88, 86, 214, 0.55));
        opacity: 0.72; pointer-events: none;
      }
      body.nsc-theme-dusk .nsc-hub-kpi-chip::before {
        background: linear-gradient(90deg, var(--nsc-accent), rgba(68, 104, 158, 0.65));
      }
      .nsc-hub-kpi-chip:hover {
        transform: translateY(-2px); border-color: var(--nsc-accent);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
      }
      body.dark-layout .nsc-hub-kpi-chip:hover {
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.34);
      }
      .nsc-hub-kpi-chip-top {
        display: flex; align-items: center; justify-content: var(--nsc-kpi-align, center); gap: 5px; min-width: 0;
        font-size: 11px; color: var(--nsc-muted); font-weight: 500;
      }
      .nsc-hub-kpi-chip-top svg { width: 13px; height: 13px; flex: 0 0 13px; color: var(--nsc-accent); }
      .nsc-hub-kpi-chip-lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-hub-kpi-chip-val {
        font-size: 15px; font-weight: 700; color: var(--nsc-text);
        line-height: 1.2; font-variant-numeric: tabular-nums;
        text-align: var(--nsc-kpi-text-align, center); width: 100%;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      body[data-nsc-kpi-icon="0"] .nsc-hub-kpi-chip-top svg { display: none; }
      body[data-nsc-kpi-topbar="0"] .nsc-hub-kpi-chip::before { display: none; }
      body[data-nsc-kpi-style="minimal"] .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        border: none; border-right: 1px solid var(--nsc-border);
        border-radius: 0; background: transparent; box-shadow: none; padding: 6px 8px;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-hub-kpi-chip::before,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip::before { display: none; }
      body[data-nsc-kpi-style="minimal"] .nsc-hub-kpi-chip:last-child,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:last-child { border-right: none; }
      body[data-nsc-kpi-style="minimal"] .nsc-hub-kpi-chip:hover,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        transform: none; box-shadow: none; background: var(--nsc-hover);
      }
      body[data-nsc-kpi-style="glass"] .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        background: rgba(255, 255, 255, 0.52);
        backdrop-filter: blur(10px);
        border-color: rgba(255, 255, 255, 0.45);
      }
      body.dark-layout[data-nsc-kpi-style="glass"] .nsc-hub-kpi-chip,
      body.dark-layout[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.12);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-hub-kpi-chip,
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip,
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-hub-feed-list .nsc-hub-row,
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        background: rgba(250, 244, 232, 0.62);
        border-color: rgba(184, 98, 28, 0.18);
      }
      body[data-nsc-kpi-style="neon"] .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        border: 1px solid rgba(0, 122, 255, 0.42);
        background: linear-gradient(180deg, rgba(0, 122, 255, 0.08), transparent);
        box-shadow: 0 2px 14px rgba(0, 122, 255, 0.12);
      }
      body[data-nsc-kpi-bar="gradient"] .nsc-progress-card .nsc-hub-kpi div[style*="height:100%"],
      body[data-nsc-kpi-bar="gradient"] .nsc-ana-progress-fill,
      body[data-nsc-kpi-bar="gradient"] .nsc-ana-bar-fill {
        background: linear-gradient(90deg, var(--nsc-accent), #5ac8fa, #34c759) !important;
      }

      /* 等级页：格子分段进度条 + 四种样式（卡片 / 极简 / 玻璃 / 霓虹）全区域联动 */
      .nsc-lv-progress-list {
        display: flex; flex-direction: column; gap: 8px;
      }
      .nsc-lv-progress-item {
        padding: 10px 12px;
        border-radius: var(--nsc-kpi-radius, 10px);
        background: var(--nsc-bg-card);
        border: 1px solid var(--nsc-border);
        transition: all 0.15s ease;
      }
      .nsc-lv-progress-top {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 12px; font-weight: 600; color: var(--nsc-text);
      }
      .nsc-lv-progress-top > :last-child { font-variant-numeric: tabular-nums; white-space: nowrap; }
      .nsc-lv-progress-sub {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 11px; color: var(--nsc-muted); margin-top: 6px;
      }
      .nsc-lv-cells {
        display: grid;
        grid-template-columns: repeat(var(--nsc-lv-cols, 20), minmax(0, 1fr));
        gap: 3px;
        margin-top: 8px;
      }
      .nsc-lv-cell {
        height: 9px;
        border-radius: 2.5px;
        background: var(--nsc-hover);
        border: 1px solid rgba(128, 128, 128, 0.14);
        transition: transform 0.12s ease, background 0.15s ease, box-shadow 0.15s ease;
      }
      .nsc-lv-cell.is-filled {
        background: var(--nsc-accent);
        border-color: transparent;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
      }
      .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-accent) var(--nsc-cell-pct, 50%), var(--nsc-hover) var(--nsc-cell-pct, 50%));
        border-color: rgba(0, 122, 255, 0.22);
      }
      body[data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled {
        background: linear-gradient(135deg, var(--nsc-cell-c1, var(--nsc-accent)), var(--nsc-cell-c2, #34c759));
      }
      body[data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-cell-c1, var(--nsc-accent)) 0%, var(--nsc-cell-c2, #34c759) var(--nsc-cell-pct, 50%), var(--nsc-hover) var(--nsc-cell-pct, 50%));
      }

      /* 极简模式联动 */
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card {
        background: transparent; border: none; padding: 4px 2px; box-shadow: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-list { gap: 0; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item {
        border: none; border-bottom: 1px dashed var(--nsc-border); border-radius: 0;
        background: transparent; padding: 10px 4px; box-shadow: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item:last-child { border-bottom: none; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item:hover { background: var(--nsc-hover); }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell {
        height: 5px; border-radius: 1px; border: none;
        background: rgba(128, 128, 128, 0.18);
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell.is-filled { box-shadow: none; }

      /* 玻璃模式联动 */
      body[data-nsc-kpi-style="glass"] .nsc-progress-card {
        background: rgba(255, 255, 255, 0.44);
        backdrop-filter: blur(16px) saturate(160%);
        border-color: rgba(255, 255, 255, 0.48);
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.65);
      }
      body.dark-layout[data-nsc-kpi-style="glass"] .nsc-progress-card {
        background: rgba(34, 38, 46, 0.62);
        border-color: rgba(255, 255, 255, 0.12);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        background: rgba(255, 255, 255, 0.56);
        backdrop-filter: blur(12px);
        border-color: rgba(255, 255, 255, 0.55);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
      }
      body.dark-layout[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.13);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-progress-card,
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        background: rgba(250, 244, 232, 0.62);
        border-color: rgba(184, 98, 28, 0.18);
        box-shadow: inset 0 1px 0 rgba(255, 252, 244, 0.72);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell {
        height: 10px; border-radius: 4px;
        background: rgba(128, 128, 128, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.35);
      }
      body.dark-layout[data-nsc-kpi-style="glass"] .nsc-lv-cell {
        border-color: rgba(255, 255, 255, 0.10);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell.is-filled {
        background: linear-gradient(180deg, rgba(255,255,255,0.32), transparent), var(--nsc-accent);
        box-shadow: 0 2px 6px rgba(0, 122, 255, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.48);
      }

      /* 霓虹模式联动 */
      body[data-nsc-kpi-style="neon"] .nsc-progress-card {
        border: 1px solid rgba(0, 122, 255, 0.38);
        background: linear-gradient(160deg, rgba(0, 122, 255, 0.06), rgba(88, 86, 214, 0.04) 55%, transparent);
        box-shadow: 0 0 22px rgba(0, 122, 255, 0.10);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-progress-item {
        border: 1px solid rgba(0, 122, 255, 0.36);
        background: linear-gradient(180deg, rgba(0, 122, 255, 0.065), rgba(88, 86, 214, 0.025));
        box-shadow: 0 2px 12px rgba(0, 122, 255, 0.11), inset 0 1px 0 rgba(125, 211, 252, 0.20);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell {
        height: 10px; border-radius: 3px;
        background: rgba(0, 122, 255, 0.06);
        border: 1px solid rgba(0, 122, 255, 0.22);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell.is-filled {
        background: linear-gradient(180deg, #38bdf8, #007aff);
        border-color: rgba(125, 211, 252, 0.72);
        box-shadow: 0 0 8px rgba(56, 189, 248, 0.55);
      }
      body[data-nsc-kpi-style="neon"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled {
        background: linear-gradient(135deg, var(--nsc-cell-c1, #06b6d4), var(--nsc-cell-c2, #a855f7));
        box-shadow: 0 0 9px rgba(168, 85, 247, 0.45);
      }

      /* 鸡腿 & 星辰：根据内容适配语义风格与排版 */
      .nsc-hub-feed-list {
        display: flex; flex-direction: column; gap: 6px;
      }
      .nsc-hub-feed-list.is-layout-center { max-width: 720px; margin: 0 auto; }
      .nsc-hub-feed-list.is-layout-compact { max-width: 100%; gap: 3px; }
      .nsc-hub-feed-list.is-layout-compact .nsc-hub-row { padding: 6px 10px; border-radius: 7px; }
      .nsc-hub-feed-list.is-layout-grid {
        max-width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 8px;
      }
      .nsc-hub-row.has-tone { border-left-width: 3px; }
      .nsc-hub-row.is-tone-checkin { border-left-color: #f59e0b; }
      .nsc-hub-row.is-tone-reply { border-left-color: #3b82f6; }
      .nsc-hub-row.is-tone-post { border-left-color: #8b5cf6; }
      .nsc-hub-row.is-tone-feed-in,
      .nsc-hub-row.is-tone-transfer-in { border-left-color: #10b981; }
      .nsc-hub-row.is-tone-feed-out,
      .nsc-hub-row.is-tone-transfer-out { border-left-color: #ef4444; }
      .nsc-hub-row.is-tone-upvote-in { border-left-color: #06b6d4; }
      .nsc-hub-row.is-tone-upvote-out { border-left-color: #6366f1; }
      .nsc-hub-tone-tag {
        display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px; border-radius: 4px;
        font-size: 10.5px; font-weight: 700; flex: 0 0 auto; line-height: 1.35;
      }
      .nsc-hub-tone-tag.is-checkin { background: rgba(245, 158, 11, 0.14); color: #d97706; }
      .nsc-hub-tone-tag.is-reply { background: rgba(59, 130, 246, 0.13); color: #2563eb; }
      .nsc-hub-tone-tag.is-post { background: rgba(139, 92, 246, 0.13); color: #7c3aed; }
      .nsc-hub-tone-tag.is-feed-in,
      .nsc-hub-tone-tag.is-transfer-in { background: rgba(16, 185, 129, 0.14); color: #059669; }
      .nsc-hub-tone-tag.is-feed-out,
      .nsc-hub-tone-tag.is-transfer-out { background: rgba(239, 68, 68, 0.13); color: #dc2626; }
      .nsc-hub-tone-tag.is-upvote-in { background: rgba(6, 182, 212, 0.14); color: #0891b2; }
      .nsc-hub-tone-tag.is-upvote-out { background: rgba(99, 102, 241, 0.13); color: #4f46e5; }
      .nsc-hub-tone-tag.is-neutral { background: var(--nsc-hover); color: var(--nsc-muted); }
      body.dark-layout .nsc-hub-tone-tag.is-checkin { color: #fbbf24; }
      body.dark-layout .nsc-hub-tone-tag.is-reply { color: #60a5fa; }
      body.dark-layout .nsc-hub-tone-tag.is-post { color: #a78bfa; }
      body.dark-layout .nsc-hub-tone-tag.is-feed-in,
      body.dark-layout .nsc-hub-tone-tag.is-transfer-in { color: #34d399; }
      body.dark-layout .nsc-hub-tone-tag.is-feed-out,
      body.dark-layout .nsc-hub-tone-tag.is-transfer-out { color: #f87171; }
      body.dark-layout .nsc-hub-tone-tag.is-upvote-in { color: #22d3ee; }
      body.dark-layout .nsc-hub-tone-tag.is-upvote-out { color: #818cf8; }
      .nsc-hub-row-av {
        width: 30px; height: 30px; border-radius: 7px; object-fit: cover; flex: 0 0 30px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-hub-row-av-fb {
        width: 30px; height: 30px; border-radius: 7px; flex: 0 0 30px;
        border: 1px solid var(--nsc-border); background: var(--nsc-accent-soft); color: var(--nsc-accent);
        font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
      }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list .nsc-hub-row {
        background: transparent; border-top: none; border-right: none; border-radius: 0;
        border-bottom: 1px dashed var(--nsc-border); box-shadow: none;
      }
      body[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        background: rgba(255, 255, 255, 0.54); backdrop-filter: blur(10px);
        border-color: rgba(255, 255, 255, 0.48);
      }
      body.dark-layout[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        background: rgba(255, 255, 255, 0.06); border-color: rgba(255, 255, 255, 0.13);
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-row {
        border-color: rgba(0, 122, 255, 0.36);
        background: linear-gradient(180deg, rgba(0, 122, 255, 0.06), transparent);
        box-shadow: 0 2px 10px rgba(0, 122, 255, 0.10);
      }
      .nsc-hub-fan-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 8px; }
      .nsc-hub-iframe {
        width: 100%; height: 100%; min-height: 460px; border: none; border-radius: 10px;
        background: transparent; display: block;
      }
      .nsc-checkin-card {
        display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        padding: 12px 14px; border-radius: 10px; margin-bottom: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
      }
      .nsc-checkin-actions { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .nsc-checkin-btn {
        height: 29px; padding: 0 13px; border-radius: 7px; font-size: 12px; font-weight: 600;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover); color: var(--nsc-text);
        cursor: pointer; transition: all 0.13s ease;
      }
      .nsc-checkin-btn:hover:not(:disabled) { border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-checkin-btn.primary { background: var(--nsc-accent); color: #fff; border-color: transparent; }
      .nsc-checkin-btn.primary:hover:not(:disabled) { filter: brightness(1.07); color: #fff; background: var(--nsc-accent); }
      .nsc-checkin-btn:disabled { opacity: 0.58; cursor: default; }
      .nsc-checkin-btn.is-loading:disabled { cursor: wait; }
      .nsc-checkin-auto-row {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        width: 100%; padding-top: 10px; margin-top: 2px; border-top: 1px dashed var(--nsc-border);
        font-size: 12px; color: var(--nsc-text);
      }
      .nsc-checkin-auto-seg.is-dim,
      .nsc-ns-switch.is-dim { opacity: 0.55; }
      .nsc-switch {
        position: relative; display: inline-flex; align-items: center; width: 34px; height: 19px;
        border-radius: 999px; background: rgba(128, 128, 128, 0.28); border: none; padding: 2px;
        cursor: pointer; transition: background 0.16s ease;
      }
      .nsc-switch.is-on { background: var(--nsc-green); }
      .nsc-switch-knob {
        width: 15px; height: 15px; border-radius: 50%; background: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22); transition: transform 0.16s ease;
      }
      .nsc-switch.is-on .nsc-switch-knob { transform: translateX(15px); }

      /* 原生弹框（如 Stardust 收款 / 发起投票 / mscDialog）macOS 视觉兼容与层级抬升 */
      body.nsc-app-active #nsc-app-shell:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="transfer"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"], [class*="modal"][style*="fixed"], [class*="dialog"][style*="fixed"]),
      body.nsc-app-active .nsc-pane-chat:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="transfer"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"], [class*="modal"][style*="fixed"], [class*="dialog"][style*="fixed"]),
      body.nsc-app-active .nsc-pane-list:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="transfer"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"], [class*="modal"][style*="fixed"], [class*="dialog"][style*="fixed"]),
      body.nsc-app-active .nsc-pane-right:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog, [role="dialog"], [class*="transfer"], [class*="stardust"][style*="fixed"], [class*="vote"][style*="fixed"], [class*="modal"][style*="fixed"], [class*="dialog"][style*="fixed"]) {
        overflow: visible !important;
        backdrop-filter: none !important;
      }
      body.nsc-app-active .msc-overlay,
      body.nsc-app-active .msc-confirm,
      body.nsc-app-active .msc-dialog,
      body.nsc-app-active .el-overlay,
      body.nsc-app-active .el-dialog__wrapper,
      body.nsc-app-active [class*="stardust"][style*="fixed"],
      body.nsc-app-active [class*="vote"][style*="fixed"],
      body.nsc-app-active [class*="modal"][style*="fixed"],
      body.nsc-app-active [class*="dialog"][style*="fixed"] {
        z-index: 9800 !important;
      }
      .nsc-app-modal-backdrop {
        position: fixed; inset: 0; z-index: 9850;
        background: rgba(15, 23, 42, 0.42); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      .nsc-app-modal-backdrop.is-open { display: flex; }
      .nsc-app-modal {
        width: min(440px, 92vw);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 22px 56px rgba(0, 0, 0, 0.28); overflow: hidden;
        font-family: var(--mac-font);
      }
      .nsc-app-modal-body {
        padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
        font-size: 12.5px; color: var(--nsc-text);
      }
      .nsc-app-field {
        display: flex; flex-direction: column; gap: 4px;
      }
      .nsc-app-field label {
        font-size: 11.5px; font-weight: 600; color: var(--nsc-muted);
      }
      .nsc-app-field input[type="text"],
      .nsc-app-field input[type="number"] {
        width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px;
        border-radius: 8px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text); font-size: 12.5px; outline: none;
      }
      .nsc-app-field input:focus {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card);
      }
      .nsc-vote-create-list {
        display: flex; flex-direction: column; gap: 6px;
        max-height: 210px; overflow-y: auto; padding-right: 2px;
      }
      .nsc-vote-create-row {
        display: flex; align-items: stretch; gap: 0;
      }
      .nsc-vote-create-row input[type="text"] {
        flex: 1; min-width: 0; box-sizing: border-box; height: 30px; padding: 0 9px;
        border-radius: 7px 0 0 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text); font-size: 12.5px; outline: none;
      }
      .nsc-vote-create-row input[type="text"]:focus {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card); position: relative; z-index: 1;
      }
      .nsc-vote-row-ops {
        display: inline-flex; align-items: stretch; flex: 0 0 auto;
        border: 1px solid var(--nsc-border); border-left: none;
        border-radius: 0 7px 7px 0; overflow: hidden;
        background: var(--nsc-bg-card);
      }
      .nsc-vote-op-btn {
        width: 26px; height: 28px; padding: 0; border: none; margin: 0;
        background: transparent; color: var(--nsc-muted);
        font-size: 13px; font-weight: 700; line-height: 1;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-vote-op-btn + .nsc-vote-op-btn {
        border-left: 1px solid var(--nsc-border);
      }
      .nsc-vote-op-btn.is-add { color: #16a34a; }
      .nsc-vote-op-btn.is-del { color: #ef4444; }
      body.dark-layout .nsc-vote-op-btn.is-add { color: #4ade80; }
      body.dark-layout .nsc-vote-op-btn.is-del { color: #f87171; }
      .nsc-vote-op-btn:hover:not(:disabled) {
        background: var(--nsc-hover);
      }
      .nsc-vote-op-btn.is-del:hover:not(:disabled) {
        background: rgba(255, 59, 48, 0.12);
      }
      .nsc-vote-op-btn.is-add:hover:not(:disabled) {
        background: rgba(52, 199, 89, 0.13);
      }
      .nsc-vote-op-btn:disabled { opacity: 0.28; cursor: default; }
      .nsc-app-ref-wrap {
        display: flex; align-items: stretch; gap: 6px;
      }
      .nsc-app-ref-wrap input { flex: 1; min-width: 0; font-variant-numeric: tabular-nums; }
      .nsc-app-modal-title-ico {
        display: inline-flex; align-items: center; justify-content: center;
        width: 18px; height: 18px; flex: 0 0 18px;
      }
      .nsc-app-modal-title-ico img,
      .nsc-app-modal-title-ico svg { width: 18px; height: 18px; object-fit: contain; display: block; }
      .nsc-vote-create-opts {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding-top: 2px;
      }
      body.nsc-app-active .msc-dialog {
        font-family: var(--mac-font) !important;
        border-radius: 14px !important;
        background: var(--nsc-bg-card) !important;
        color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important;
        box-shadow: var(--nsc-shadow) !important;
      }
      body.nsc-app-active .msc-dialog input,
      body.nsc-app-active .msc-dialog textarea,
      body.nsc-app-active .msc-dialog select {
        background: var(--nsc-hover) !important;
        color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important;
        border-radius: 7px !important;
      }
      body.nsc-app-active .msc-dialog .msc-action button {
        border-radius: 7px !important;
        font-family: var(--mac-font) !important;
      }

      /* macOS 风格 nsapp:// 星辰收款卡与投票卡片 */
      .nsc-sd-card,
      .nsc-vote-card {
        position: relative; overflow: hidden;
        margin: 8px 0; padding: 13px 15px; border-radius: 15px; box-sizing: border-box;
        background: var(--nsc-bg-card); color: var(--nsc-text); text-align: left;
        border: 1px solid var(--nsc-border);
        box-shadow: 0 3px 14px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.45);
        font-family: var(--mac-font);
      }
      .nsc-sd-card::before {
        content: ""; position: absolute; top: 0; left: 0; right: 0; height: 2.5px;
        background: linear-gradient(90deg, rgba(0, 122, 255, 0.55), rgba(88, 86, 214, 0.55), rgba(52, 199, 89, 0.45));
        opacity: 0.72; pointer-events: none;
      }
      body.nsc-theme-dusk .nsc-sd-card::before {
        background: linear-gradient(90deg, rgba(184, 98, 28, 0.65), rgba(68, 104, 158, 0.55));
      }
      .nsc-sd-card.is-empty::before { opacity: 0.42; }
      body.nsc-app-active.dark-layout .nsc-sd-card,
      body.nsc-app-active.dark-layout .nsc-vote-card {
        box-shadow: 0 5px 18px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      }
      .nsc-sd-card { width: min(100%, 364px); }
      .nsc-vote-card { width: min(100%, 400px); padding: 13px 15px; }
      .nsc-sd-card a,
      .nsc-vote-card a { color: var(--nsc-accent) !important; text-decoration: none; }
      .nsc-sd-card a:hover,
      .nsc-vote-card a:hover { text-decoration: underline; }

      .nsc-sd-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .nsc-sd-peer { display: flex; align-items: center; gap: 10px; min-width: 0; cursor: pointer; }
      .nsc-bubble img.nsc-sd-avatar,
      .nsc-thread-content img.nsc-sd-avatar {
        width: 40px !important; height: 40px !important;
        max-width: 40px !important; max-height: 40px !important;
        margin: 0 !important; border-radius: 11px !important;
        object-fit: cover !important; cursor: pointer !important;
        flex: 0 0 40px; border: 1px solid var(--nsc-border);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
      }
      .nsc-sd-peer-info { min-width: 0; }
      .nsc-sd-name-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .nsc-sd-name {
        font-size: 13.5px; font-weight: 700; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 148px;
      }
      .nsc-sd-tag {
        font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 5px;
        background: rgba(245, 158, 11, 0.14); color: #d97706;
      }
      body.dark-layout .nsc-sd-tag { background: rgba(255, 159, 10, 0.20); color: #ffb340; }
      .nsc-sd-ref { font-size: 11px; color: var(--nsc-muted); margin-top: 2px; }
      .nsc-sd-amount-pill {
        display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px;
        border-radius: 9px; font-size: 12px; font-weight: 700; flex: 0 0 auto;
        background: linear-gradient(135deg, rgba(0, 122, 255, 0.10), rgba(88, 86, 214, 0.12));
        color: var(--nsc-accent); border: 1px solid rgba(0, 122, 255, 0.22);
      }
      .nsc-sd-amount-pill svg { width: 14px; height: 14px; }
      body.dark-layout .nsc-sd-amount-pill {
        background: linear-gradient(135deg, rgba(10, 132, 255, 0.20), rgba(94, 92, 230, 0.22));
        color: #7cc0ff; border-color: rgba(10, 132, 255, 0.34);
      }
      body.nsc-theme-dusk .nsc-sd-amount-pill {
        background: linear-gradient(135deg, rgba(184, 98, 28, 0.13), rgba(68, 104, 158, 0.13));
        border-color: rgba(184, 98, 28, 0.26);
      }
      .nsc-sd-amount-pill.is-invalid {
        background: var(--nsc-hover); color: var(--nsc-muted); border-color: var(--nsc-border);
        font-weight: 600; font-size: 11px;
      }
      .nsc-sd-desc {
        margin-top: 9px; padding: 8px 11px; border-radius: 9px;
        background: var(--nsc-hover); border-left: 2.5px solid var(--nsc-accent);
        font-size: 12.5px; line-height: 1.5; color: var(--nsc-text);
      }
      .nsc-sd-foot {
        margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      }
      .nsc-sd-status {
        display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;
        font-size: 11px; color: var(--nsc-muted); min-width: 0;
      }
      .nsc-sd-dot {
        width: 6px; height: 6px; border-radius: 50%; background: var(--nsc-muted);
        display: inline-block; margin-right: 4px; vertical-align: 1px; opacity: 0.7;
      }
      .nsc-sd-dot.is-paid { background: var(--nsc-green); opacity: 1; }
      .nsc-sd-dot.is-pending { background: #f59e0b; opacity: 1; }
      .nsc-sd-state { font-weight: 600; color: var(--nsc-muted); }
      .nsc-sd-state.is-paid { color: #15803d; }
      body.dark-layout .nsc-sd-state.is-paid { color: #30d158; }
      .nsc-sd-link { font-size: 11px; font-weight: 600; }
      .nsc-sd-refresh {
        width: 22px; height: 22px; padding: 0; border-radius: 6px;
        border: 1px solid transparent; background: transparent; color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
        flex: 0 0 22px; transition: all 0.12s ease;
      }
      .nsc-sd-refresh svg { width: 12px; height: 12px; }
      .nsc-sd-refresh:hover { background: var(--nsc-hover); color: var(--nsc-accent); border-color: var(--nsc-border); }
      @keyframes nscSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .nsc-sd-refresh.is-spinning svg { animation: nscSpin 0.8s linear infinite; }
      .nsc-sd-pay-btn {
        height: 27px; padding: 0 11px; border-radius: 8px; border: none;
        background: var(--nsc-accent); color: #fff; font-size: 11.5px; font-weight: 600;
        cursor: pointer; transition: filter 0.12s ease, opacity 0.12s ease;
        font-family: var(--mac-font);
      }
      .nsc-sd-pay-btn:hover:not(:disabled) { filter: brightness(1.08); }
      .nsc-sd-pay-btn.is-paid {
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
        border: 1px solid rgba(0, 122, 255, 0.26);
      }
      .nsc-sd-pay-btn.is-done,
      .nsc-sd-pay-btn:disabled {
        background: var(--nsc-hover); color: var(--nsc-muted);
        border: 1px solid var(--nsc-border); cursor: default;
      }

      .nsc-vote-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
      .nsc-vote-title-wrap { min-width: 0; flex: 1; }
      .nsc-vote-title { font-size: 13.5px; font-weight: 700; line-height: 1.42; color: var(--nsc-text); }
      .nsc-vote-badges { display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap; }
      .nsc-vote-badge {
        font-size: 10.5px; font-weight: 600; padding: 1px 6px; border-radius: 5px;
        background: var(--nsc-hover); color: var(--nsc-muted); border: 1px solid var(--nsc-border);
      }
      .nsc-vote-id { font-size: 10.5px; color: var(--nsc-muted); font-weight: 500; }
      .nsc-vote-body { display: flex; flex-direction: column; gap: 6px; }
      .nsc-vote-opt {
        width: 100%; display: flex; align-items: center; gap: 9px; padding: 8px 10px;
        border-radius: 10px; border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        color: var(--nsc-text); font-size: 12.5px; font-weight: 500; text-align: left;
        cursor: pointer; transition: all 0.13s ease; font-family: var(--mac-font);
      }
      .nsc-vote-opt:hover:not(:disabled) { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-vote-opt.is-selected { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); font-weight: 600; }
      .nsc-vote-opt:disabled { opacity: 0.68; cursor: default; }
      .nsc-vote-indicator {
        width: 16px; height: 16px; flex: 0 0 16px; border-radius: 50%;
        border: 1.5px solid var(--nsc-muted); background: var(--nsc-bg-card);
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.13s ease;
      }
      .nsc-vote-opt.is-multi .nsc-vote-indicator { border-radius: 5px; }
      .nsc-vote-opt.is-selected .nsc-vote-indicator {
        border-color: var(--nsc-accent); background: var(--nsc-accent); color: #fff;
      }
      .nsc-vote-indicator svg { width: 11px; height: 11px; }
      .nsc-vote-dot { width: 6px; height: 6px; border-radius: 50%; background: #fff; display: block; }
      .nsc-vote-opt-text { flex: 1; min-width: 0; line-height: 1.4; word-break: break-word; }

      .nsc-vote-res-row {
        padding: 7px 10px; border-radius: 10px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-vote-res-row.is-mine { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-vote-res-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 500; }
      .nsc-vote-res-row.is-mine .nsc-vote-opt-text { font-weight: 600; }
      .nsc-vote-res-meta {
        display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto;
        font-size: 11px; color: var(--nsc-muted); font-weight: 600;
      }
      .nsc-vote-mine-tag {
        font-size: 10px; padding: 0 5px; border-radius: 5px;
        background: var(--nsc-accent); color: #fff; font-weight: 600;
      }
      .nsc-vote-bar-track {
        height: 6px; border-radius: 999px; background: rgba(128, 128, 128, 0.16);
        overflow: hidden; margin-top: 6px;
      }
      .nsc-vote-bar-fill {
        height: 100%; border-radius: 999px; background: rgba(128, 128, 128, 0.44);
        transition: width 0.25s ease;
      }
      .nsc-vote-bar-fill.is-mine { background: var(--nsc-accent); }

      .nsc-vote-foot {
        margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      }
      .nsc-vote-note { font-size: 11px; color: var(--nsc-muted); line-height: 1.4; }
      .nsc-vote-note.is-error { color: #ff3b30; font-weight: 600; }
      .nsc-vote-confirm-bar {
        width: 100%; display: flex; align-items: center; justify-content: space-between;
        gap: 8px; flex-wrap: wrap;
      }
      .nsc-vote-confirm-btns { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; }

      /* 工作台独立 macOS 双栏面板与可拖动悬浮球 */
      #nsc-base-orb {
        position: fixed; z-index: 9380; width: 40px; height: 40px; border-radius: 50%;
        border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-accent);
        backdrop-filter: blur(14px) saturate(160%);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.45);
        display: none; align-items: center; justify-content: center; padding: 0; overflow: hidden;
        cursor: grab; user-select: none; touch-action: none;
        opacity: 0.88; transition: opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
      }
      body.nsc-app-active #nsc-base-orb.is-visible { display: flex; }
      #nsc-base-orb:hover { opacity: 1; transform: scale(1.06); box-shadow: 0 10px 26px rgba(0, 122, 255, 0.24); }
      #nsc-base-orb:active { cursor: grabbing; transform: scale(0.98); }
      #nsc-base-orb svg { width: 18px; height: 18px; pointer-events: none; }
      #nsc-base-orb.has-custom-avatar { border: 2px solid var(--nsc-bg-card); }
      #nsc-base-orb .nsc-orb-avatar {
        width: 100%; height: 100%; object-fit: cover; border-radius: 50%;
        display: block; pointer-events: none;
      }
      .nsc-orb-preview-box {
        width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); display: inline-flex; align-items: center; justify-content: center;
        overflow: hidden; flex: 0 0 34px;
      }
      .nsc-orb-preview-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .nsc-orb-preview-box svg { width: 16px; height: 16px; color: var(--nsc-accent); }

      #nsc-base-backdrop {
        position: fixed; inset: 0; z-index: 9440;
        background: rgba(15, 23, 42, 0.38); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-base-backdrop.is-open { display: flex; }
      .nsc-base-modal {
        width: min(860px, 94vw); height: min(78vh, 680px);
        background: var(--nsc-bg-list); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: var(--nsc-shadow); font-family: var(--mac-font);
        display: flex; overflow: hidden;
      }
      .nsc-base-sidebar {
        width: 176px; flex: 0 0 176px; background: var(--nsc-bg-nav);
        border-right: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; padding: 12px 10px; gap: 4px;
      }
      .nsc-base-side-head {
        display: flex; align-items: center; gap: 8px; padding: 2px 6px 10px;
        border-bottom: 1px solid var(--nsc-border); margin-bottom: 6px;
      }
      .nsc-base-side-title { font-size: 13.5px; font-weight: 700; color: var(--nsc-text); }
      .nsc-base-nav-list { flex: 1; display: flex; flex-direction: column; gap: 3px; overflow-y: auto; }
      .nsc-base-nav-item {
        width: 100%; border: none; background: transparent; color: var(--nsc-muted);
        padding: 7px 10px; border-radius: 7px; font-size: 12.5px; font-weight: 600;
        display: flex; align-items: center; gap: 8px; text-align: left; cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-base-nav-item svg { width: 14.5px; height: 14.5px; flex: 0 0 14.5px; }
      .nsc-base-nav-item:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-base-nav-item.is-active { background: var(--nsc-accent); color: #fff; }
      .nsc-base-side-foot {
        padding-top: 8px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        font-size: 11px; color: var(--nsc-muted);
      }
      .nsc-base-main { flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: 0; }
      .nsc-base-topbar {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 11px 16px; border-bottom: 1px solid var(--nsc-border); background: var(--nsc-bg-right);
      }
      .nsc-base-scroll { flex: 1; overflow-y: auto; padding: 14px 16px; }
      .nsc-compat-row {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 8px 11px; border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover);
      }
      .nsc-compat-left { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
      .nsc-compat-title { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--nsc-text); }
      .nsc-compat-desc { font-size: 11.5px; color: var(--nsc-muted); line-height: 1.4; }
      .nsc-compat-tag {
        padding: 1px 6px; border-radius: 4px; font-size: 10.5px; font-weight: 600;
        border: 1px solid var(--nsc-border); color: var(--nsc-muted); background: var(--nsc-bg-card);
      }
      .nsc-compat-status {
        flex: 0 0 auto; font-size: 11.5px; font-weight: 600; color: #15803d; white-space: nowrap;
      }
      body.nsc-app-active.dark-layout .nsc-compat-status { color: #30d158; }
      .nsc-credits-avatar {
        width: 34px; height: 34px; border-radius: 9px; object-fit: cover; flex: 0 0 34px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-credits-avatar-fb {
        width: 34px; height: 34px; border-radius: 9px; flex: 0 0 34px;
        border: 1px solid var(--nsc-border);
        background: linear-gradient(135deg, #007aff, #5ac8fa); color: #fff;
        font-size: 13px; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center;
      }
      body.nsc-theme-dusk .nsc-credits-avatar-fb {
        background: linear-gradient(135deg, #c97329, #44689e);
      }

      .nsc-base-section {
        margin-bottom: 12px; padding: 12px 14px; border-radius: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
      }
      .nsc-base-title {
        font-size: 13px; font-weight: 700; color: var(--nsc-text);
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        margin-bottom: 8px;
      }
      .nsc-base-sub { font-size: 11.5px; color: var(--nsc-muted); line-height: 1.45; margin-bottom: 10px; }
      .nsc-base-grid-2 { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 10px; }
      .nsc-base-theme-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 9px; }
      .nsc-base-theme-card {
        display: flex; flex-direction: column; gap: 6px; padding: 10px 12px;
        border-radius: 11px; border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        cursor: pointer; text-align: left; transition: all 0.13s ease; font-family: var(--mac-font);
      }
      .nsc-base-theme-card:hover { border-color: var(--nsc-accent); }
      .nsc-base-theme-card.is-active {
        border-color: var(--nsc-accent); background: var(--nsc-accent-soft);
        box-shadow: 0 2px 8px rgba(0, 122, 255, 0.14);
      }
      .nsc-base-swatch-row { display: flex; align-items: center; gap: 4px; }
      .nsc-base-swatch {
        width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(128,128,128,0.28);
        display: inline-block;
      }
      .nsc-base-ctrl-row {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        margin-top: 7px; font-size: 12px; color: var(--nsc-text);
      }
      .nsc-base-ctrl-row label { color: var(--nsc-muted); font-size: 11.5px; flex: 0 0 74px; }
      .nsc-base-range { flex: 1; accent-color: var(--nsc-accent); cursor: pointer; }
      .nsc-base-val { width: 46px; text-align: right; font-size: 11px; color: var(--nsc-muted); font-variant-numeric: tabular-nums; }
      .nsc-base-order-list { display: flex; flex-direction: column; gap: 5px; }
      .nsc-base-order-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 7px 10px; border-radius: 9px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); font-size: 12.5px; color: var(--nsc-text);
      }
      .nsc-base-order-ops { display: inline-flex; align-items: center; gap: 5px; }
      .nsc-base-sticker-preview {
        display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px;
      }
      .nsc-base-sticker-chip {
        display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px;
        border-radius: 8px; border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        font-size: 11px; color: var(--nsc-text);
      }
      .nsc-base-sticker-chip img { width: 22px; height: 22px; object-fit: contain; border-radius: 4px; }

      /* 个人中心统计分析面板、进度条、备忘录卡片与全量表格样式 */
      .nsc-ana-banner {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        padding: 11px 14px; border-radius: 12px; margin-bottom: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
      }
      .nsc-ana-progress-track {
        width: 100%; height: 6px; border-radius: 999px; background: var(--nsc-hover);
        overflow: hidden; margin-top: 8px;
      }
      .nsc-ana-progress-fill {
        height: 100%; border-radius: 999px; background: var(--nsc-accent);
        transition: width 0.18s ease;
      }
      .nsc-ana-split {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 10px; margin-bottom: 12px;
      }
      .nsc-ana-card {
        padding: 12px 14px; border-radius: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column;
      }
      .nsc-ana-feeder-list {
        flex: 1 1 auto; min-height: 0; overflow-y: auto;
        display: flex; flex-direction: column; gap: 6px;
      }
      .nsc-ana-card-title {
        font-size: 13px; font-weight: 700; color: var(--nsc-text);
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        margin-bottom: 9px;
      }
      .nsc-ana-bar-row {
        display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; font-size: 12px;
      }
      .nsc-ana-bar-row:last-child { margin-bottom: 0; }
      .nsc-ana-bar-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .nsc-ana-bar-track {
        height: 7px; border-radius: 999px; background: var(--nsc-hover); overflow: hidden;
      }
      .nsc-ana-bar-fill {
        height: 100%; border-radius: 999px; background: var(--nsc-accent); transition: width 0.22s ease;
      }
      .nsc-ana-table-wrap {
        border: 1px solid var(--nsc-border); border-radius: 12px; overflow: hidden;
        background: var(--nsc-bg-card);
      }
      .nsc-ana-table {
        width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;
      }
      .nsc-ana-table th {
        padding: 8px 11px; background: var(--nsc-hover); color: var(--nsc-muted);
        font-weight: 600; border-bottom: 1px solid var(--nsc-border); white-space: nowrap;
      }
      .nsc-ana-sort-th {
        cursor: pointer; user-select: none; transition: color 0.12s ease, background 0.12s ease;
      }
      .nsc-ana-sort-th:hover { color: var(--nsc-text); background: var(--nsc-accent-soft); }
      .nsc-ana-sort-th.is-sorted { color: var(--nsc-accent); }
      .nsc-ana-sort-ind { margin-left: 4px; font-size: 10px; opacity: 0.75; }
      .nsc-ana-table td {
        padding: 8px 11px; border-bottom: 1px solid var(--nsc-border); color: var(--nsc-text);
        vertical-align: middle;
      }
      .nsc-ana-table tbody tr:last-child td { border-bottom: none; }
      .nsc-ana-table tbody tr:hover td { background: var(--nsc-hover); }
      .nsc-ana-badge {
        display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 5px;
        font-size: 11px; font-weight: 600;
      }
      .nsc-ana-badge.in { background: rgba(52, 199, 89, 0.14); color: #15803d; }
      .nsc-ana-badge.out { background: rgba(255, 59, 48, 0.14); color: #dc2626; }
      body.dark-layout .nsc-ana-badge.in { color: #34d399; }
      body.dark-layout .nsc-ana-badge.out { color: #ff6961; }
      .nsc-ana-badge.star { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-ext-code {
        width: 100%; box-sizing: border-box; min-height: 180px; padding: 10px 12px;
        border-radius: 10px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11.5px; line-height: 1.5; resize: vertical; outline: none;
      }
      .nsc-ext-code:focus { border-color: var(--nsc-accent); background: var(--nsc-bg-card); }
      .nsc-ext-guide-box {
        padding: 10px 12px; border-radius: 10px; margin-bottom: 10px;
        background: var(--nsc-accent-soft); border: 1px solid rgba(0, 122, 255, 0.22);
        font-size: 12px; color: var(--nsc-text); line-height: 1.55;
      }

      @keyframes nscFlash {
        0% { box-shadow: 0 0 0 3px var(--nsc-accent); }
        100% { box-shadow: 0 0 0 0 transparent; }
      }
      .nsc-flash .nsc-bubble,
      .nsc-flash > .nsc-thread-body > .nsc-thread-content { animation: nscFlash 1.5s ease; }

      /* 外链跳转提醒二级弹窗（macOS 对话框风格） */
      #nsc-jump-backdrop {
        position: fixed; inset: 0; z-index: 9600;
        background: rgba(15, 23, 42, 0.38); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-jump-backdrop.is-open { display: flex; }
      .nsc-jump-modal {
        width: min(460px, 92vw);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 12px;
        box-shadow: 0 22px 56px rgba(0, 0, 0, 0.28); overflow: hidden;
        font-family: var(--mac-font);
      }
      .nsc-jump-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 11px 15px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-hover);
      }
      .nsc-jump-title { font-size: 13.5px; font-weight: 700; color: var(--nsc-text); }
      .nsc-jump-close {
        width: 24px; height: 24px; border-radius: var(--nsc-control-radius); border: none;
        background: transparent; color: var(--nsc-muted); cursor: pointer; font-size: 14px;
        display: inline-flex; align-items: center; justify-content: center; padding: 0;
      }
      .nsc-jump-close svg { width: 13px; height: 13px; }
      .nsc-jump-close:hover { background: var(--nsc-border); color: var(--nsc-text); }
      .nsc-jump-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
      .nsc-jump-hint { font-size: 12px; color: var(--nsc-muted); line-height: 1.5; }
      .nsc-jump-host {
        padding: 8px 11px; border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .nsc-jump-host-name {
        font-size: 13.5px; font-weight: 700; color: var(--nsc-accent);
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .nsc-jump-url-box {
        padding: 8px 10px; border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-chat); color: var(--nsc-text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11.5px; line-height: 1.5; word-break: break-all; max-height: 108px; overflow-y: auto;
      }
      .nsc-jump-foot {
        padding: 11px 16px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        background: var(--nsc-hover);
      }
      .nsc-jump-skip-label {
        display: inline-flex; align-items: center; gap: 6px; font-size: 12px;
        color: var(--nsc-muted); cursor: pointer; user-select: none;
      }
      .nsc-jump-skip-label input { accent-color: var(--nsc-accent); cursor: pointer; }
      .nsc-mac-btn {
        height: 28px; padding: 0 12px; border-radius: var(--nsc-control-radius);
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 12px; font-weight: 600; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .nsc-mac-btn:hover { background: var(--nsc-hover); }
      .nsc-mac-btn.primary {
        background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent);
      }
      .nsc-mac-btn.primary:hover { filter: brightness(1.06); background: var(--nsc-accent); }

      /* 管理记录使用 top layer，不受名片滚动边缘裁切。 */
      .nsc-ruling-strip {
        margin: 8px 0 4px; padding: 7px 10px; border-radius: 7px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
        position: relative;
      }
      .nsc-ruling-row {
        display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: nowrap;
      }
      .nsc-ruling-tags {
        display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; min-width: 0; flex: 1 1 auto;
      }
      .nsc-ruling-prefix { font-size: 11px; color: var(--nsc-muted); font-weight: 600; margin-right: 2px; }
      .nsc-ruling-tag {
        border: none; background: transparent; padding: 2px 5px; border-radius: 4px;
        font-size: 11.5px; font-weight: 600; line-height: 1.35; cursor: pointer;
        transition: background 0.12s ease;
      }
      .nsc-ruling-tag:hover, .nsc-ruling-tag[aria-expanded="true"] { background: rgba(128, 128, 128, 0.14); }
      .nsc-ruling-tag.tone-danger { color: #d93025; }
      .nsc-ruling-tag.tone-warn { color: #c25900; }
      .nsc-ruling-tag.tone-indigo { color: #4f46e5; }
      .nsc-ruling-tag.tone-success { color: #15803d; }
      .nsc-ruling-tag.tone-neutral { color: var(--nsc-muted); }
      body.nsc-app-active.dark-layout .nsc-ruling-tag.tone-danger,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-danger { color: #ff5a52; }
      body.nsc-app-active.dark-layout .nsc-ruling-tag.tone-warn,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-warn { color: #ff9f0a; }
      body.nsc-app-active.dark-layout .nsc-ruling-tag.tone-indigo,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-indigo { color: #818cf8; }
      body.nsc-app-active.dark-layout .nsc-ruling-tag.tone-success,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-success { color: #30d158; }
      .nsc-ruling-ops { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; white-space: nowrap; padding-top: 1px; }
      .nsc-ruling-link-btn {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 11px; font-weight: 600; padding: 2px 5px; border-radius: 4px; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .nsc-ruling-link-btn svg { width: 12.5px; height: 12.5px; }
      .nsc-ruling-link-btn:hover { background: rgba(128, 128, 128, 0.12); color: var(--nsc-text); }
      .nsc-ruling-status { font-size: 11.5px; color: var(--nsc-muted); }
      .nsc-ruling-empty-ok {
        display: inline-block; padding: 1px 6px; border-radius: 4px;
        font-size: 11.5px; font-weight: 600;
        color: #15803d; background: rgba(21, 128, 61, 0.10);
      }
      body.nsc-app-active.dark-layout .nsc-ruling-empty-ok,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-empty-ok {
        color: #30d158; background: rgba(48, 209, 88, 0.14);
      }
      .nsc-ruling-warn-text {
        font-size: 11.5px; font-weight: 600; color: #c25900;
      }
      body.nsc-app-active.dark-layout .nsc-ruling-warn-text,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-warn-text { color: #ff9f0a; }
      .nsc-profile-ruling-dialog {
        position: fixed; inset: 0; margin: auto; box-sizing: border-box; width: min(420px, 92vw);
        max-height: 80vh; max-height: 80dvh; overflow: hidden;
        padding: 0; border: 1px solid var(--nsc-border); border-radius: 12px;
        background: var(--nsc-bg-card); color: var(--nsc-text); box-shadow: var(--nsc-shadow);
      }
      .nsc-profile-ruling-dialog[open] { display: flex; flex-direction: column; }
      .nsc-profile-ruling-dialog::backdrop { background: rgba(15, 23, 42, .38); }
      .nsc-profile-ruling-dialog > header {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 12px; border-bottom: 1px solid var(--nsc-border);
      }
      .nsc-profile-ruling-dialog h3 { margin: 0; font-size: 14px; }
      .nsc-profile-ruling-dialog [data-ruling-close] {
        padding: 4px 8px; border: 1px solid var(--nsc-border); border-radius: 6px;
        background: var(--nsc-hover); color: var(--nsc-text); cursor: pointer;
      }
      .nsc-profile-ruling-detail {
        min-height: 0; overflow-y: auto; overscroll-behavior: contain;
        padding: 8px 12px; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere;
      }
      .nsc-profile-ruling-item { padding: 6px 0; border-bottom: 1px dashed var(--nsc-border); }
      .nsc-profile-ruling-item:last-child { border-bottom: none; padding-bottom: 0; }
      .nsc-profile-ruling-item:first-child { padding-top: 0; }
      .nsc-ruling-kind { font-weight: 700; }
      .nsc-ruling-kind.punish { color: #d93025; }
      .nsc-ruling-kind.reward { color: #15803d; }
      .nsc-ruling-kind.other { color: var(--nsc-muted); }
      body.nsc-app-active.dark-layout .nsc-ruling-kind.punish,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-kind.punish { color: #ff5a52; }
      body.nsc-app-active.dark-layout .nsc-ruling-kind.reward,
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-kind.reward { color: #30d158; }
      .nsc-ruling-time { font-size: 10.5px; color: var(--nsc-muted); }
      .nsc-ruling-post-row {
        margin-top: 4px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .nsc-ruling-post-btn {
        border: none; background: transparent; padding: 1px 4px; border-radius: 4px;
        color: var(--nsc-accent); font-size: 11px; font-weight: 600; cursor: pointer;
      }
      .nsc-ruling-post-btn:hover { background: var(--nsc-accent-soft); }
    `;
    document.head.appendChild(style);
    if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
  }

  function syncRegisteredThemesCss() {
    if (!document.head) return;
    let st = document.getElementById("nsc-registered-themes-style");
    if (!st) {
      st = document.createElement("style");
      st.id = "nsc-registered-themes-style";
      document.head.appendChild(st);
    }
    const rules = [];
    for (const theme of state.registry.themes || []) {
      const safeId = String(theme.id || "").replace(/[^a-z0-9_-]/gi, "");
      if (!safeId) continue;
      const entries = Object.entries(theme.tokens || {});
      if (entries.length > 0) {
        const decls = entries.map(([k, v]) => `${k}: ${v};`).join(" ");
        rules.push(`body.nsc-app-active[data-nsc-theme="${safeId}"] { ${decls} }`);
      }
      if (theme.extraCss) {
        const cleanExtra = typeof sanitizePluginCss === "function" ? sanitizePluginCss(theme.extraCss) : "";
        if (cleanExtra) rules.push(cleanExtra);
      }
    }
    st.textContent = rules.join("\n");
  }
