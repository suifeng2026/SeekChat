  _STYLE_CHUNKS.push(`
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
      .nsc-mobile-bar { display: none; }
      .nsc-mobile-edge-handles, .nsc-mobile-scrim, #nsc-mobile-list-pin-btn { display: none; }
      .nsc-chat-title-row .nsc-chrome-btn { flex: 0 0 auto; }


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
      .nsc-pane-nav[style*="--nsc-pane-bg-img: none"]::before,
      .nsc-pane-list[style*="--nsc-pane-bg-img: none"]::before,
      .nsc-pane-chat[style*="--nsc-pane-bg-img: none"]::before,
      .nsc-pane-right[style*="--nsc-pane-bg-img: none"]::before {
        display: none;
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
        display: inline-flex; align-items: stretch; gap: 2px; padding: 2px;
        border-radius: 7px;
        background: var(--nsc-seg-bg);
        border: 1px solid var(--nsc-seg-border);
      }
      .nsc-theme-btn {
        width: 21px; height: 17px; border: none; border-radius: 5px; padding: 0;
        background: transparent; color: var(--nsc-seg-fg); cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
        position: relative;
      }
      .nsc-theme-btn svg { width: 11px; height: 11px; }
      .nsc-theme-btn:not(.is-active):hover { background: rgba(128, 128, 128, 0.10); color: var(--nsc-text); }
      .nsc-theme-btn.is-active {
        background: var(--nsc-seg-thumb-bg);
        color: var(--nsc-accent);
        box-shadow: var(--nsc-seg-thumb-shadow);
      }

      .nsc-nav-main { flex: 1 1 auto; display: flex; flex-direction: column; gap: 2px; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; }
      .nsc-nav-item {
        width: 100%; box-sizing: border-box; flex: 1 1 0; min-height: 24px; max-height: 36px;
        padding: 0 9px; border-radius: 7px;
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        cursor: pointer; color: var(--nsc-muted); font-size: clamp(12.5px, 1.38vh, 13.5px); font-weight: 500;
        user-select: none; touch-action: manipulation;
        transition: background-color 0.12s ease, color 0.12s ease, box-shadow 0.12s ease; border: none; background: transparent;
        text-decoration: none !important;
      }
      .nsc-nav-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
      .nsc-nav-left > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .nsc-nav-item svg { width: 15px; height: 15px; flex: 0 0 15px; }
      .nsc-nav-item:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-nav-item.is-active { background: var(--nsc-accent); color: #fff; font-weight: 600; box-shadow: 0 2px 8px rgba(0,122,255,0.28); }
      .nsc-nav-item.is-active .nsc-nav-badge { background: rgba(255,255,255,0.28) !important; color: #fff !important; }
      .nsc-nav-badge {
        min-width: 17px; height: 15px; padding: 0 5px; border-radius: 5px;
        background: var(--nsc-accent); color: #fff; font-size: 9.5px; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
        white-space: nowrap; font-variant-numeric: tabular-nums;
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
        position: relative;
        display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; margin-bottom: 2px;
        border-radius: 9px; border: 1px solid transparent; cursor: pointer;
        user-select: none; -webkit-tap-highlight-color: transparent;
        contain: layout style; content-visibility: auto;
        contain-intrinsic-height: auto 58px; contain-intrinsic-block-size: auto 58px;
        transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.16s ease, transform 0.1s ease;
      }
      .nsc-sn-card.is-read .nsc-sn-post,
      .nsc-sn-card.is-read .nsc-sn-text { font-weight: 500; opacity: 0.84; }
      .nsc-sn-card.is-selected.is-read .nsc-sn-post,
      .nsc-sn-card.is-selected.is-read .nsc-sn-text { opacity: 1; font-weight: 600; }
      .nsc-sn-avatar {
        width: 34px; height: 34px; border-radius: 50%; object-fit: cover;
        flex: 0 0 34px; margin-top: 1px; background: var(--nsc-hover);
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
      .nsc-sn-time {
        flex: 0 0 auto; font-size: 10.5px; color: var(--nsc-muted);
        display: inline-flex; align-items: center; gap: 4px;
      }
      .nsc-sn-user {
        color: #0066d6; font-weight: 600; background: rgba(0, 122, 255, 0.10);
        padding: 0 4px; border-radius: 4px; display: inline;
      }
      body.nsc-theme-dusk .nsc-sn-user { color: #2b5086; background: rgba(68, 104, 158, 0.14); }
      body.dark-layout .nsc-sn-user { color: #64b5ff; background: rgba(10, 132, 255, 0.20); }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-sn-card.is-selected .nsc-sn-user {
        background: rgba(255, 255, 255, 0.11);
      }
      .nsc-sn-kw-post {
        color: #15803d; font-weight: 600; background: rgba(52, 199, 89, 0.15);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-post { color: #4ade80; background: rgba(48, 209, 88, 0.20); }
      .nsc-sn-kw-comment, .nsc-sn-kw-reward {
        display: inline-flex; align-items: center; flex: 0 0 auto; font-size: 11px;
      }
      .nsc-sn-kw-icon { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
      .nsc-sn-kw-icon svg { width: 12px; height: 12px; display: block; }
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
        display: flex; align-items: center; flex-wrap: wrap; gap: 5px; max-height: 76px; overflow-y: auto; overflow-x: hidden;
      }
      .nsc-search-hist-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        margin-top: 5px; padding-top: 5px; border-top: 1px dashed var(--nsc-border);
        font-size: 10.5px; color: var(--nsc-muted);
      }
      #nsc-search-hist-clear-all {
        border: none; background: transparent; padding: 1px 5px; border-radius: 5px;
        color: var(--nsc-muted); font-size: 10.5px; font-weight: 600; cursor: pointer;
        transition: color 0.12s ease, background 0.12s ease;
      }
      #nsc-search-hist-clear-all:hover { color: #ff3b30; background: rgba(255, 59, 48, 0.10); }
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
      .nsc-search-hist-act svg { width: 11px; height: 11px; display: block; }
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
        background: rgba(250, 204, 21, 0.42); color: inherit;
        padding: 0 2px; border-radius: 3px; font-weight: 600;
      }
      body.dark-layout mark.nsc-hl {
        background: rgba(250, 204, 21, 0.28); color: #fef08a;
      }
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
      .nsc-search-wrap.has-mode-switch {
        border: 1px solid var(--nsc-border); border-radius: 8px; background: var(--nsc-hover);
        padding: 2px 3px 2px 0; box-sizing: border-box; gap: 2px;
        transition: border-color 0.14s ease, background 0.14s ease;
      }
      .nsc-search-wrap.has-mode-switch:focus-within {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card);
      }
      .nsc-search-wrap.has-mode-switch .nsc-search-input {
        border: none; background: transparent; flex: 1; min-width: 0; height: 24px; padding: 0 4px 0 10px;
      }
      .nsc-search-wrap.has-mode-switch .nsc-search-input:focus {
        border: none; background: transparent;
      }
      .nsc-search-clear {
        position: absolute; right: 5px; top: 50%; transform: translateY(-50%);
        width: 20px; height: 20px; padding: 0; border: none; border-radius: 5px;
        background: transparent; color: var(--nsc-muted);
        display: none; align-items: center; justify-content: center;
        cursor: pointer; transition: color 0.12s ease, background 0.12s ease;
      }
      .nsc-search-wrap.has-mode-switch .nsc-search-clear {
        position: static; transform: none; flex: 0 0 auto; margin-right: 2px;
      }
      .nsc-search-wrap.has-mode-switch .nsc-list-mode-switch { flex: 0 0 auto; }
      .nsc-search-clear.is-visible { display: inline-flex; }
      .nsc-search-clear:hover { color: var(--nsc-text); background: var(--nsc-hover); }
      .nsc-search-clear svg { width: 11.5px; height: 11.5px; }
      .nsc-list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 4px; flex-wrap: nowrap; min-width: 0; }
      .nsc-list-action-btns { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; }
      .nsc-btn-ico { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
      .nsc-btn-ico svg { width: 12px; height: 12px; display: block; }
      .nsc-stat-ico { display: inline-flex; align-items: center; justify-content: center; margin-right: 2px; vertical-align: -1.5px; color: var(--nsc-muted); }
      .nsc-stat-ico svg { width: 12px; height: 12px; display: block; }
      .nsc-ns-switch {
        display: inline-flex; align-items: stretch; flex-wrap: nowrap; gap: 2px; padding: 2px;
        border-radius: 7px; overflow: hidden;
        border: 1px solid var(--nsc-seg-border);
        background: var(--nsc-seg-bg);
        flex-shrink: 0; box-sizing: border-box; max-width: 100%;
      }
      .nsc-ns-switch.is-wrap { flex-wrap: wrap; }
      .nsc-ns-switch-item {
        border: none; margin: 0; border-radius: 5px; padding: 2.5px 8px;
        font-size: 11px; font-weight: 600; line-height: 1.35; white-space: nowrap; cursor: pointer;
        background: transparent; color: var(--nsc-seg-fg);
        transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
      }
      .nsc-ns-switch-item:not(.is-active):hover {
        background: rgba(128, 128, 128, 0.10);
        color: var(--nsc-text);
      }
      .nsc-ns-switch-item.is-active {
        background: var(--nsc-seg-thumb-bg);
        color: var(--nsc-seg-thumb-fg);
        box-shadow: var(--nsc-seg-thumb-shadow);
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

      .nsc-topic-scroll { flex: 1; overflow-y: auto; padding: 6px; overscroll-behavior: contain; scrollbar-gutter: stable; }
      .nsc-topic-item {
        position: relative;
        display: flex; align-items: flex-start; gap: 8px; padding: 8px 9px 8px 10px; margin-bottom: 2px;
        border-radius: 9px; border: 1px solid transparent; cursor: pointer;
        user-select: none; -webkit-tap-highlight-color: transparent;
        contain: layout style; content-visibility: auto;
        contain-intrinsic-height: auto 66px; contain-intrinsic-block-size: auto 66px;
        transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.16s ease, transform 0.1s ease;
      }
      .nsc-vlist-host { position: relative; width: 100%; }
      .nsc-vlist-spacer { width: 100%; pointer-events: none; contain: strict; }
      .nsc-vlist-items { width: 100%; }
      .nsc-vlist-items > .nsc-topic-item { content-visibility: visible; }
      /* 左侧克制 2.5px 胶囊指示条与 macOS 轻抬升选中表面 */
      :is(.nsc-topic-item, .nsc-sn-card)::before {
        content: "";
        position: absolute; left: 2px; top: 9px; bottom: 9px; width: 2.5px;
        border-radius: 999px; background: var(--nsc-item-sel-bar);
        opacity: 0; transform: scaleY(0.45); pointer-events: none;
        transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
      }
      :is(.nsc-topic-item, .nsc-sn-card):hover:not(.is-selected) {
        background: var(--nsc-item-hover-bg);
        border-color: var(--nsc-item-hover-bd);
      }
      :is(.nsc-topic-item, .nsc-sn-card):active {
        transform: scale(0.992);
      }
      :is(.nsc-topic-item, .nsc-sn-card):not(.is-selected):active {
        background: var(--nsc-item-press-bg);
      }
      :is(.nsc-topic-item, .nsc-sn-card).is-selected {
        background: var(--nsc-item-sel-bg);
        border-color: var(--nsc-item-sel-bd);
        box-shadow: var(--nsc-item-sel-shadow);
      }
      :is(.nsc-topic-item, .nsc-sn-card).is-selected:hover {
        background: var(--nsc-item-sel-hover-bg);
        border-color: var(--nsc-item-sel-bd);
      }
      :is(.nsc-topic-item, .nsc-sn-card).is-selected::before {
        opacity: 0.92; transform: scaleY(1);
      }
      .nsc-topic-item.is-read .nsc-topic-title { color: var(--nsc-muted); font-weight: 400; }
      .nsc-topic-item.is-selected .nsc-topic-title,
      .nsc-topic-item.is-selected.is-read .nsc-topic-title { color: var(--nsc-text); font-weight: 600; }
      .nsc-topic-item.is-selected .nsc-badge-read {
        border-color: color-mix(in srgb, var(--nsc-accent) 22%, var(--nsc-border));
        background: color-mix(in srgb, var(--nsc-bg-card) 72%, transparent);
      }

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
      .nsc-topic-meta { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; font-size: 11px; color: var(--nsc-muted); gap: 6px; font-variant-numeric: tabular-nums; }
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
      .nsc-badge-delta { padding: 1px 5px; border-radius: 5px; background: var(--nsc-accent); color: #fff; font-size: 10px; font-weight: 700; flex: 0 0 auto; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .nsc-badge-read { padding: 0 5px; border-radius: 4px; border: 1px solid var(--nsc-border); color: var(--nsc-muted); font-size: 10px; flex: 0 0 auto; white-space: nowrap; }
      .nsc-topic-badges { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; }
      .nsc-rank-badge {
        display: inline-flex; align-items: center; gap: 2.5px; vertical-align: middle;
        margin-left: 5px; padding: 1px 5px; border-radius: 5px;
        font-size: 10px; font-weight: 700; line-height: 1.3; letter-spacing: 0.1px;
        white-space: nowrap; flex: 0 0 auto; font-variant-numeric: tabular-nums;
        background: rgba(245, 158, 11, 0.14); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.34);
      }
      .nsc-rank-badge svg { width: 10px; height: 10px; flex: 0 0 10px; }
      .nsc-rank-badge.is-compact { padding: 0 4px; font-size: 9.5px; margin-left: 4px; }
      .nsc-rank-badge.is-compact svg { width: 9px; height: 9px; flex: 0 0 9px; }
      .nsc-rank-badge.is-private {
        background: rgba(239, 68, 68, 0.13); color: #dc2626; border-color: rgba(239, 68, 68, 0.34);
      }
      body.dark-layout .nsc-rank-badge {
        background: rgba(251, 191, 36, 0.18); color: #fcd34d; border-color: rgba(251, 191, 36, 0.36);
      }
      body.dark-layout .nsc-rank-badge.is-private {
        background: rgba(248, 113, 113, 0.18); color: #fca5a5; border-color: rgba(248, 113, 113, 0.36);
      }
      .nsc-chat-rank-host { display: inline-flex; align-items: center; flex: 0 0 auto; }
      .nsc-chat-rank-host .nsc-rank-badge { margin-left: 0; }
      .nsc-load-more-btn {
        width: 100%; margin: 6px 0; padding: 6px; border-radius: 8px;
        border: 1px dashed var(--nsc-border); background: transparent;
        color: var(--nsc-muted); font-size: 11.5px; cursor: pointer;
      }
      .nsc-load-more-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); }

      .nsc-pane-chat {
        flex: 1 1 auto; min-width: 0; background: var(--nsc-bg-chat);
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
      .nsc-chat-title-main { flex: 1 1 auto; min-width: 0; line-height: 1.44; padding: 1px 0; }
      .nsc-chat-title {
        display: inline; margin: 0;
        font-size: 14.5px; font-weight: 700; line-height: inherit;
        color: var(--nsc-text); overflow-wrap: anywhere; word-break: break-word;
        transition: color 0.14s ease;
      }
      .nsc-chat-rank-host {
        display: inline-flex; align-items: center; vertical-align: 1px; margin-left: 6px;
      }
      .nsc-chat-title.is-copyable { cursor: pointer; }
      .nsc-chat-title.is-copyable:hover { color: var(--nsc-accent); }
      .nsc-chat-copy-tip {
        display: none; vertical-align: 1px; margin-left: 6px; font-size: 11px; font-weight: 600;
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
      .nsc-chat-action-group.nsc-mac-toolbar-group {
        border: none; background: transparent; box-shadow: none;
        gap: 4px; flex-wrap: wrap; max-width: 100%; overflow: visible;
      }
      .nsc-chat-action-group.nsc-chat-link-group {
        flex-wrap: nowrap; flex: 0 0 auto;
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > button,
      .nsc-chat-action-group.nsc-mac-toolbar-group > a {
        border: 1px solid var(--nsc-border) !important;
        border-radius: var(--nsc-control-radius) !important;
        background: var(--nsc-bg-card);
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > * + * {
        border-left: 1px solid var(--nsc-border) !important;
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > button:hover:not(:disabled),
      .nsc-chat-action-group.nsc-mac-toolbar-group > a:hover {
        background: var(--nsc-hover); color: var(--nsc-text);
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > button.is-active,
      .nsc-chat-action-group.nsc-mac-toolbar-group > a.is-active {
        background: var(--nsc-accent-soft); color: var(--nsc-accent); border-color: var(--nsc-accent) !important;
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > button.is-collect.is-active {
        background: rgba(245, 158, 11, 0.14); color: #d97706; border-color: rgba(245, 158, 11, 0.40) !important;
      }
      .nsc-chat-action-group.nsc-mac-toolbar-group > .nsc-chat-action-btn {
        flex: 0 0 auto; white-space: nowrap; min-height: 23px; padding: 2px 6px; font-size: 11px;
      }
      #nsc-share-post-btn > .nsc-share-lbl {
        display: inline-flex; flex-direction: column; align-items: center; line-height: 1.25;
      }
      #nsc-share-post-btn > .nsc-share-lbl::after {
        content: "已复制"; display: block; height: 0; visibility: hidden; overflow: hidden;
        pointer-events: none; user-select: none;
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

  `);
