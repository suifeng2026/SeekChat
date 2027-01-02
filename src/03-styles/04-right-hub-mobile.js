  _STYLE_CHUNKS.push(`
      .nsc-pane-right {
        width: 288px; flex: 0 0 288px; background: var(--nsc-bg-right); backdrop-filter: blur(22px);
        border-left: 1px solid var(--nsc-border); display: flex; flex-direction: column; min-height: 0;
      }
      .nsc-right-user { flex: 0 0 auto; padding: 10px 10px 8px; border-bottom: 1px solid var(--nsc-border); }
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
        transition: background-color 0.13s ease, color 0.13s ease, border-color 0.13s ease;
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
        display: block !important; visibility: visible !important; opacity: 1 !important;
        position: static !important; height: auto !important; max-height: none !important; overflow: visible !important;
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
        text-decoration: none !important; line-height: 1.3;
        display: inline-block !important; align-self: flex-start !important;
        width: fit-content !important; max-width: 100% !important; box-sizing: border-box !important;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        padding: 1px 0; border: 1px solid transparent; border-radius: 7px; position: relative;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, color 0.24s ease;
      }
      .nsc-right-user .user-card data.nsc-spoiler-val {
        font-style: normal; font-weight: inherit;
        display: inline-block; position: relative; vertical-align: baseline;
        border-radius: 6px;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, color 0.24s ease;
      }
      /* macOS 轻透磨砂隐私涂层 + 萤火虫微光：原地贴合文字宽度遮罩，不移动任何统计排布 */
      #nsc-right-user.is-nick-privacy:not(.is-nick-privacy-name-only) .user-card .stat-block a {
        overflow: visible !important;
      }
      #nsc-right-user.is-nick-privacy .user-card .user-head .Username.is-spoiler-masked,
      #nsc-right-user.is-nick-privacy .user-card .user-head .Username.is-spoiler-dispersing {
        overflow: visible !important;
      }
      #nsc-right-user.is-nick-privacy .user-card .user-head .Username.is-spoiler-masked {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        height: 22px !important;
        padding: 0 6px !important;
        margin: 0 -2px !important;
        border-radius: 7px !important;
      }
      #nsc-right-user.is-nick-privacy .user-card data.nsc-spoiler-val.is-spoiler-masked,
      #nsc-right-user.is-nick-privacy .user-card .notify-count.nsc-spoiler-target.is-spoiler-masked {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        height: 17px !important;
        line-height: 17px !important;
        padding: 0 5px !important;
        margin: 0 -2px !important;
        border-radius: 6px !important;
        min-width: 24px !important;
        box-sizing: border-box !important;
      }
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-dispersing {
        position: relative !important;
      }
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked {
        position: relative !important;
        color: transparent !important;
        text-shadow: none !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        cursor: pointer !important;
        background:
          repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.18) 0 2px, transparent 2px 6px),
          linear-gradient(135deg, rgba(226, 232, 240, 0.42) 0%, rgba(241, 245, 249, 0.54) 50%, rgba(226, 232, 240, 0.38) 100%) !important;
        backdrop-filter: blur(8px) saturate(112%) !important;
        -webkit-backdrop-filter: blur(8px) saturate(112%) !important;
        border: 1px solid rgba(15, 23, 42, 0.07) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 1px 2px rgba(15, 23, 42, 0.025) !important;
      }
      body.nsc-theme-dusk #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked {
        background:
          repeating-linear-gradient(-45deg, rgba(255, 252, 245, 0.16) 0 2px, transparent 2px 6px),
          linear-gradient(135deg, rgba(222, 206, 180, 0.38) 0%, rgba(242, 232, 214, 0.48) 50%, rgba(215, 198, 172, 0.34) 100%) !important;
        border: 1px solid rgba(138, 102, 62, 0.13) !important;
        box-shadow: inset 0 1px 0 rgba(255, 252, 245, 0.56), 0 1px 2px rgba(72, 48, 24, 0.03) !important;
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked {
        background:
          repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.03) 0 2px, transparent 2px 6px),
          linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(226, 232, 240, 0.125) 50%, rgba(255, 255, 255, 0.065) 100%) !important;
        border: 1px solid rgba(255, 255, 255, 0.085) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 1px 2px rgba(0, 0, 0, 0.10) !important;
      }
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked:hover {
        border-color: color-mix(in srgb, var(--nsc-accent) 42%, transparent) !important;
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--nsc-accent) 12%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.68) !important;
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked:hover {
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--nsc-accent) 18%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.15) !important;
      }
      /* 中心极简星芒装饰 SVG（纯 CSS 遮罩着色，零额外 DOM） */
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::before {
        content: "";
        position: absolute;
        inset: 0;
        margin: auto;
        width: 28px;
        max-width: calc(100% - 4px);
        height: 12px;
        pointer-events: none;
        z-index: 1;
        background-color: rgba(71, 85, 105, 0.24);
        -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 14'%3E%3Cpath d='M18 1.5l1.3 4.2 4.2 1.3-4.2 1.3-1.3 4.2-1.3-4.2-4.2-1.3 4.2-1.3zM7.5 4l.7 2.2 2.2.7-2.2.7-.7 2.2-.7-2.2-2.2-.7 2.2-.7zM28.5 4l.7 2.2 2.2.7-2.2.7-.7 2.2-.7-2.2-2.2-.7 2.2-.7z' fill='%23000'/%3E%3C/svg%3E") center / contain no-repeat;
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 14'%3E%3Cpath d='M18 1.5l1.3 4.2 4.2 1.3-4.2 1.3-1.3 4.2-1.3-4.2-4.2-1.3 4.2-1.3zM7.5 4l.7 2.2 2.2.7-2.2.7-.7 2.2-.7-2.2-2.2-.7 2.2-.7zM28.5 4l.7 2.2 2.2.7-2.2.7-.7 2.2-.7-2.2-2.2-.7 2.2-.7z' fill='%23000'/%3E%3C/svg%3E") center / contain no-repeat;
        opacity: 0.55;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      body.nsc-theme-dusk #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::before {
        background-color: rgba(148, 96, 42, 0.30);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::before {
        background-color: rgba(226, 232, 240, 0.28);
      }
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked:hover::before {
        opacity: 0.85;
        transform: scale(1.06);
      }
      /* 轻柔玻璃反光微扫 */
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        z-index: 1;
        background: linear-gradient(112deg, transparent 24%, rgba(255, 255, 255, 0.38) 50%, transparent 76%);
        background-size: 240% 100%;
        background-position: 140% 0;
        opacity: 0.52;
      }
      body.nsc-theme-dusk #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::after {
        background: linear-gradient(112deg, transparent 24%, rgba(255, 251, 240, 0.42) 50%, transparent 76%);
        background-size: 240% 100%;
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::after {
        background: linear-gradient(112deg, transparent 24%, rgba(255, 255, 255, 0.12) 50%, transparent 76%);
        background-size: 240% 100%;
      }
      @keyframes nscFoilSheen {
        0%, 18% { background-position: 145% 0; }
        52%, 100% { background-position: -45% 0; }
      }
      @media (prefers-reduced-motion: no-preference) {
        #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-masked::after {
          animation: nscFoilSheen 4.6s ease-in-out infinite;
        }
      }
      .nsc-spoiler-canvas {
        position: absolute !important;
        inset: -5px -6px !important;
        width: calc(100% + 12px) !important;
        height: calc(100% + 10px) !important;
        pointer-events: none !important;
        display: block !important;
        z-index: 2 !important;
      }
      @keyframes nscSpoilerTextUnblur {
        0% { color: transparent; text-shadow: 0 0 8px var(--nsc-text); }
        45% { color: color-mix(in srgb, var(--nsc-text) 55%, transparent); text-shadow: 0 0 3px var(--nsc-text); }
        100% { text-shadow: none; }
      }
      @keyframes nscSpoilerBadgeBloom {
        0% { color: transparent; opacity: 0.45; transform: scale(0.92); }
        100% { opacity: 1; transform: scale(1); }
      }
      #nsc-right-user.is-nick-privacy .user-card .nsc-spoiler-target.is-spoiler-dispersing:not(.is-spoiler-badge) {
        animation: nscSpoilerTextUnblur 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      #nsc-right-user.is-nick-privacy .user-card .notify-count.nsc-spoiler-target.is-spoiler-dispersing {
        animation: nscSpoilerBadgeBloom 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
      .nsc-right-user .user-card .user-head .menu > div {
        display: flex !important; align-items: center !important; flex-wrap: wrap !important; gap: 5px !important;
        margin: 0 !important; padding: 0 !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > a[title="切换主题模式"],
      .nsc-right-user .user-card .user-head .menu > div > :is(a, span, button)[title*="Block" i],
      .nsc-right-user .user-card .user-head .menu > div > :is(a, span, button)[title*="临时显示"] {
        display: none !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > a,
      .nsc-right-user .user-card .user-head .menu > div > span,
      .nsc-right-user .user-card .user-head .menu > div > button {
        width: 24px !important; height: 24px !important; border-radius: 7px !important;
        border: 1px solid var(--nsc-border) !important; background: var(--nsc-bg-card) !important;
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        padding: 0 !important; margin: 0 !important; box-sizing: border-box !important;
        line-height: 1 !important; font-size: 0 !important; flex: 0 0 24px !important;
        vertical-align: middle !important;
        color: var(--nsc-muted) !important; cursor: pointer;
        transition: background-color 0.13s ease, color 0.13s ease, border-color 0.13s ease, transform 0.13s ease !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > button.is-active {
        border-color: var(--nsc-accent) !important; color: var(--nsc-accent) !important;
        background: var(--nsc-accent-soft) !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > button.is-active.is-name-only {
        position: relative !important;
        border-style: dashed !important;
        background: color-mix(in srgb, var(--nsc-accent) 8%, var(--nsc-bg-card)) !important;
      }
      .nsc-right-user .user-card .user-head .menu > div > button.is-active.is-name-only::after {
        content: "";
        position: absolute;
        top: 2px;
        right: 2px;
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: var(--nsc-accent);
        pointer-events: none;
      }
      .nsc-right-user .user-card .user-head .menu > div > a:hover,
      .nsc-right-user .user-card .user-head .menu > div > span:hover,
      .nsc-right-user .user-card .user-head .menu > div > button:hover {
        border-color: var(--nsc-accent) !important; color: var(--nsc-accent) !important;
        background: var(--nsc-accent-soft) !important; transform: translateY(-1px);
      }
      .nsc-right-user .user-card .user-head .menu > div svg { width: 13px !important; height: 13px !important; }
      .nsc-right-user .user-card .user-head .menu > div svg,
      .nsc-right-user .user-card .user-head .menu > div > a > *,
      .nsc-right-user .user-card .user-head .menu > div > span > *,
      .nsc-right-user .user-card .user-head .menu > div > button > * {
        display: block !important; margin: 0 !important; padding: 0 !important;
        position: static !important; top: auto !important; left: auto !important;
        transform: none !important; flex: 0 0 auto !important;
      }
      .nsc-right-user .user-card .user-stat {
        background: var(--nsc-hover) !important; border: 1px solid var(--nsc-border) !important;
        border-radius: 11px !important; padding: 7px 10px !important; margin: 0 !important;
        display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 6px 10px !important;
      }
      .nsc-right-user .user-card .stat-block { display: flex !important; flex-direction: column !important; gap: 4px !important; min-width: 0 !important; }
      .nsc-right-user .user-card .stat-block a {
        font-size: 11.5px !important; color: var(--nsc-text) !important; text-decoration: none !important;
        display: inline-flex !important; align-items: center !important; gap: 5px !important;
        padding: 1px 0 !important; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      .nsc-right-user .user-card .stat-block a:hover { color: var(--nsc-accent) !important; }
      .nsc-right-user .user-card .stat-block svg { width: 13px !important; height: 13px !important; color: var(--nsc-muted) !important; flex: 0 0 13px; }
      .nsc-right-user .user-card .notify-count {
        background: linear-gradient(135deg, #ff5e7e, #ff2d55) !important; color: #fff !important;
        border-radius: 5px !important; padding: 0 5px !important; font-size: 10px !important;
        font-weight: 700 !important; line-height: 16px !important; height: 16px !important;
        white-space: nowrap !important; flex: 0 0 auto !important; font-variant-numeric: tabular-nums;
      }

      .nsc-right-quickbar {
        flex: 0 0 auto;
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px;
        padding: 7px 10px; border-bottom: 1px solid var(--nsc-border);
      }
      .nsc-quick-btn {
        height: 27px; border-radius: 8px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 11.5px; font-weight: 600; cursor: pointer; touch-action: manipulation;
        display: inline-flex; align-items: center; justify-content: center; gap: 3px;
        text-decoration: none !important; box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        transition: background-color 0.13s ease, color 0.13s ease, border-color 0.13s ease;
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
        flex: 0 0 auto;
        display: flex; gap: 2px; margin: 7px 10px 3px; padding: 2px;
        background: var(--nsc-seg-bg); border-radius: 7px; border: 1px solid var(--nsc-seg-border);
      }
      .nsc-right-tab {
        flex: 1; padding: 3.5px 2px; text-align: center; font-size: 11.5px; font-weight: 600;
        color: var(--nsc-seg-fg); border: none; background: transparent; border-radius: 5px; cursor: pointer;
        transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
      }
      .nsc-right-tab:not(.is-active):hover {
        background: rgba(128, 128, 128, 0.10);
        color: var(--nsc-text);
      }
      .nsc-right-tab.is-active {
        color: var(--nsc-seg-thumb-fg); background: var(--nsc-seg-thumb-bg);
        box-shadow: var(--nsc-seg-thumb-shadow);
      }
      .nsc-right-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px 9px 14px; }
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
      @media (hover: none) {
        .nsc-bm-acts { opacity: 1; pointer-events: auto; position: static; transform: none; margin-left: auto; box-shadow: none; }
        .nsc-bm-pin-mark { display: none; }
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
        transition: background-color 0.12s ease, color 0.12s ease, border-color 0.12s ease;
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

      .nsc-hot-row {
        position: relative;
        display: flex; align-items: flex-start; gap: 7px; padding: 7px 7px 7px 9px; margin-bottom: 2px;
        border-radius: 9px; border: 1px solid transparent; cursor: pointer;
        user-select: none; -webkit-tap-highlight-color: transparent;
        transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.16s ease, transform 0.1s ease;
      }
      .nsc-hot-row::before {
        content: "";
        position: absolute; left: 2px; top: 9px; bottom: 9px; width: 2.5px;
        border-radius: 999px; background: var(--nsc-item-sel-bar);
        opacity: 0; transform: scaleY(0.45); pointer-events: none;
        transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .nsc-hot-row:hover:not(.is-selected) {
        background: var(--nsc-item-hover-bg);
        border-color: var(--nsc-item-hover-bd);
      }
      .nsc-hot-row:active {
        transform: scale(0.992);
      }
      .nsc-hot-row:not(.is-selected):active {
        background: var(--nsc-item-press-bg);
      }
      .nsc-hot-row.is-selected {
        background: var(--nsc-item-sel-bg);
        border-color: var(--nsc-item-sel-bd);
        box-shadow: var(--nsc-item-sel-shadow);
      }
      .nsc-hot-row.is-selected:hover {
        background: var(--nsc-item-sel-hover-bg);
        border-color: var(--nsc-item-sel-bd);
      }
      .nsc-hot-row.is-selected::before {
        opacity: 0.92; transform: scaleY(1);
      }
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
      .nsc-profile-actions button:hover:not(:disabled):not([aria-disabled="true"]) { background: var(--nsc-bg-card); color: var(--nsc-accent); }
      .nsc-profile-actions button[aria-pressed="true"] {
        background: var(--nsc-accent-soft); color: var(--nsc-accent); font-weight: 600;
      }
      .nsc-profile-actions > #nsc-p-follow:not([aria-pressed="true"]):not(:disabled) {
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
      }
      .nsc-profile-actions > #nsc-p-follow:not([aria-pressed="true"]):not(:disabled) .nsc-profile-action-label {
        font-weight: 600;
      }
      .nsc-profile-actions > #nsc-p-follow:not([aria-pressed="true"]):not(:disabled):not([aria-disabled="true"]):hover {
        background: var(--nsc-accent); color: #ffffff;
      }
      .nsc-profile-actions > #nsc-p-black[aria-pressed="true"] {
        background: rgba(255, 59, 48, 0.12); color: var(--nsc-danger);
      }
      .nsc-profile-actions button:disabled { color: var(--nsc-muted); opacity: 0.42; cursor: not-allowed; }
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
        white-space: nowrap; flex: 0 0 auto; font-variant-numeric: tabular-nums;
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
      .nsc-hub-body { flex: 1; overflow-y: auto; padding: 12px 16px; background: var(--nsc-bg-chat); }
      .nsc-hub-row {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 10px 12px; margin-bottom: 6px; border-radius: 11px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.045);
        cursor: pointer; transition: border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease, transform 0.14s ease;
      }
      body.nsc-theme-dusk .nsc-hub-row {
        box-shadow: 0 2px 6px rgba(72, 48, 24, 0.06);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-row {
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.04);
      }
      .nsc-hub-row:hover { border-color: var(--nsc-accent); transform: translateY(-1px); }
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
      .nsc-index-stop-btn {
        color: #dc2626; border-color: rgba(220, 38, 38, 0.35); background: rgba(220, 38, 38, 0.10);
      }
      .nsc-index-stop-btn:hover { background: #dc2626 !important; color: #ffffff !important; border-color: #dc2626 !important; }
      body.dark-layout .nsc-index-stop-btn,
      body[data-nsc-theme="dark"] .nsc-index-stop-btn {
        color: #fca5a5; border-color: rgba(248, 113, 113, 0.42); background: rgba(239, 68, 68, 0.18);
      }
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
        .nsc-mobile-edge-handles { display: block; pointer-events: none; position: absolute; inset: 0; z-index: 58; }
        .nsc-edge-handle {
          display: none; pointer-events: auto; position: absolute;
          width: 24px; height: 48px; min-height: 44px; padding: 0;
          border: 1px solid var(--nsc-border);
          background: rgba(255, 255, 255, 0.78); color: var(--nsc-text);
          backdrop-filter: blur(12px) saturate(160%);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
          align-items: center; justify-content: center; cursor: pointer;
          opacity: 0.86; transition: opacity 0.14s ease, color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
        }
        body.nsc-app-active.dark-layout .nsc-edge-handle,
        body.nsc-app-active[data-nsc-theme="dark"] .nsc-edge-handle {
          background: rgba(38, 41, 49, 0.84);
        }
        body.nsc-app-active.nsc-theme-dusk .nsc-edge-handle {
          background: rgba(250, 244, 232, 0.86);
        }
        .nsc-edge-handle:hover,
        .nsc-edge-handle.is-active,
        .nsc-edge-handle[aria-expanded="true"] {
          opacity: 1; color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-bg-card);
        }
        .nsc-edge-handle svg { width: 13px; height: 13px; }
        .nsc-edge-handle.is-left {
          left: 0; transform: translateY(-50%);
          border-left: none; border-radius: 0 12px 12px 0;
        }
        .nsc-edge-handle.is-right {
          right: 0; transform: translateY(-50%);
          border-right: none; border-radius: 12px 0 0 12px;
        }
        #nsc-edge-nav-btn { top: 44%; }
        #nsc-edge-list-btn { top: 64%; }
        #nsc-edge-right-btn { display: inline-flex; top: 52%; }
        #nsc-app-shell[data-mobile-drawer] .nsc-mobile-scrim {
          display: block; position: absolute; inset: 0; z-index: 55;
          background: rgba(15, 23, 42, 0.28); backdrop-filter: blur(2px);
        }
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right {
          display: flex; position: absolute; top: 0; right: 0; bottom: 0; z-index: 60;
          width: min(320px, 86vw) !important; box-sizing: border-box;
          background: var(--nsc-bg-card); backdrop-filter: none !important; opacity: 1; pointer-events: auto;
          overscroll-behavior: contain;
          border-left: 1px solid var(--nsc-border) !important;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.18);
        }
      }
      @media (max-width: 860px) and (max-height: 540px) {
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right {
          overflow-y: auto !important;
        }
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right .nsc-right-scroll {
          flex: 0 0 auto; overflow-y: visible;
        }
      }
      @media (max-width: 768px) {
        body.nsc-app-active {
          display: flex !important; flex-direction: column !important;
          height: 100vh !important; height: 100dvh !important;
          height: var(--nsc-mobile-vh, 100dvh) !important;
          max-height: var(--nsc-mobile-vh, 100dvh) !important;
        }
        body.nsc-app-active.nsc-mobile-vv-locked {
          position: fixed !important;
          top: var(--nsc-mobile-vt, 0px) !important;
          left: 0 !important; right: 0 !important;
          width: 100% !important;
          height: var(--nsc-mobile-vh, 100dvh) !important;
          max-height: var(--nsc-mobile-vh, 100dvh) !important;
        }
        body.nsc-app-active > header {
          flex: 0 0 auto !important; width: 100% !important;
          height: auto !important; min-height: 40px !important; z-index: 70 !important;
          backdrop-filter: none !important;
        }
        body.nsc-app-active #nsk-head {
          min-height: 40px; padding-inline: 8px; box-sizing: border-box;
        }
        body.nsc-app-active #nsc-app-shell {
          width: 100%; margin: 0; border-radius: 0;
          flex: 1 1 0% !important; height: auto !important; min-height: 0 !important;
        }
        body.nsc-app-active.nsc-head-collapsed #nsc-app-shell {
          height: 100vh; height: 100dvh; height: var(--nsc-mobile-vh, 100dvh) !important;
        }
        .nsc-shell-panes { flex-direction: column; }
        #nsc-app-shell .nsc-shell-panes > :is(.nsc-pane-nav, .nsc-pane-list, .nsc-pane-right, .nsc-pane-divider) { display: none; }
        #nsc-app-shell #nsc-shell-chat {
          width: 100% !important; height: 100% !important; flex: 1 1 0% !important; min-width: 0; min-height: 0;
          opacity: 1; pointer-events: auto; box-sizing: border-box;
        }
        #nsc-app-shell #nsc-shell-chat > :is(.nsc-chat-header, .nsc-chat-stage) { min-width: 0; }
        .nsc-mobile-bar {
          display: flex; align-items: center; justify-content: space-between;
          flex: 0 0 auto; min-height: 38px;
          padding: max(3px, env(safe-area-inset-top, 0px)) max(8px, env(safe-area-inset-right, 0px)) 3px max(8px, env(safe-area-inset-left, 0px));
          gap: 4px; flex-wrap: nowrap;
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
          width: min(320px, 84vw) !important; box-sizing: border-box;
          background: var(--nsc-bg-card); backdrop-filter: none !important; opacity: 1; pointer-events: auto; transition: none;
          overscroll-behavior: contain;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.18);
        }
        #nsc-app-shell[data-mobile-drawer="nav"] #nsc-shell-nav {
          left: 0; padding: 8px 7px 6px !important; border-right: 1px solid var(--nsc-border) !important;
        }
        #nsc-app-shell[data-mobile-drawer="list"] #nsc-shell-list {
          left: 0; width: min(320px, 84%) !important; border-right: 1px solid var(--nsc-border) !important;
        }
        #nsc-app-shell[data-mobile-drawer="right"] #nsc-shell-right {
          right: 0; width: min(320px, 86vw) !important; border-left: 1px solid var(--nsc-border) !important;
        }
        #nsc-edge-nav-btn,
        #nsc-edge-list-btn,
        #nsc-edge-right-btn { display: inline-flex; }
        #nsc-mobile-list-pin-btn { display: inline-flex; }
        #nsc-mobile-list-pin-btn.is-active {
          background: var(--nsc-accent-soft); color: var(--nsc-accent); border-color: var(--nsc-accent);
        }
        #nsc-app-shell.is-mobile-list-pinned #nsc-shell-list {
          display: flex; position: relative; width: 100% !important;
          height: 34dvh; min-height: 150px; max-height: 42dvh;
          flex: 0 0 auto !important; z-index: 20;
          border-right: none !important; border-bottom: 1px solid var(--nsc-border) !important;
          opacity: 1; pointer-events: auto;
        }
        #nsc-app-shell.is-mobile-list-pinned #nsc-shell-chat {
          height: auto !important; flex: 1 1 0% !important; min-height: 0 !important;
        }
        .nsc-chat-header { padding: 6px 8px; }
        .nsc-chat-title { white-space: normal; overflow-wrap: anywhere; }
        .nsc-chat-actions { margin-left: 0; width: 100%; }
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
          flex: 0 0 auto; white-space: nowrap; min-height: 30px; height: 30px !important;
        }
        #nsc-newpost-backdrop .nsc-newpost-foot > :first-child { flex: 1 1 auto; min-width: 0; }
        #nsc-composer-dock { padding: 3px 6px 4px; }
        #nsc-composer-dock .topic-select { flex-wrap: nowrap; gap: 6px; }
        #nsc-composer-dock .nsc-unified-editor > .tab-select.window_header {
          flex-wrap: wrap !important; overflow: visible !important;
          gap: 2px 4px !important; padding: 3px 6px 2px !important;
        }
        #nsc-composer-dock .nsc-unified-editor > .tab-select.window_header > :first-child { order: 0; flex: 0 0 auto; }
        #nsc-composer-dock .nsc-unified-editor > .tab-select.window_header > .nsc-u-top-acts {
          order: 1; margin-left: auto !important; gap: 2px !important; flex: 0 0 auto !important;
        }
        #nsc-composer-dock .nsc-unified-editor > .tab-select.window_header > .nsc-u-exp-tabs {
          order: 2; flex: 1 0 100% !important; min-width: 0; margin: 0 !important;
          padding-top: 2px; border-top: 1px solid var(--nsc-border);
          overflow-x: auto !important; overflow-y: hidden !important; scrollbar-width: none !important;
        }
        #nsc-composer-dock .nsc-unified-editor > .tab-select.window_header > .nsc-u-exp-tabs::-webkit-scrollbar {
          display: none !important;
        }
        #nsc-composer-dock .nsc-u-tab { padding: 2px 5px; font-size: 11px; }
        #nsc-composer-dock .nsc-u-exp-tab { padding: 2px 6px; font-size: 11px; }
        #nsc-composer-dock .nsc-composer-ctrl-wrap { margin-left: 0; margin-right: 0; gap: 0; }
        #nsc-composer-dock .nsc-screen-seg.is-compact { padding: 1px; gap: 1px; }
        #nsc-composer-dock .nsc-screen-seg.is-compact .nsc-ns-switch-item { min-width: 21px; height: 20px; padding: 0 4px; }
        #nsc-composer-dock .md-editor:not(.nsc-unified-editor) > .window_header,
        #nsc-composer-dock .nsc-u-bar {
          flex-wrap: nowrap !important; overflow-x: auto !important; overflow-y: hidden !important;
          scrollbar-width: none !important;
        }
        #nsc-composer-dock :is(.mde-toolbar, .nsc-mde-toolbar) {
          flex-wrap: nowrap !important; overflow-x: auto !important; overflow-y: hidden !important;
          scrollbar-width: none !important; padding: 2px 5px !important;
        }
        #nsc-composer-dock :is(.window_header, .nsc-u-bar, .mde-toolbar, .nsc-mde-toolbar)::-webkit-scrollbar {
          display: none !important;
        }
        #nsc-composer-dock :is(.nsc-fallback-textarea, .CodeMirror) {
          font-size: 16px !important; line-height: 1.45 !important;
        }
        body.nsc-app-active #nsc-composer-dock.is-compact :is(.topic-select, .nsc-composer-footer) { display: flex !important; }
        body.nsc-app-active #nsc-composer-dock.is-compact :is(.mde-toolbar, .nsc-mde-toolbar):not(.is-toolbar-hidden) { display: flex !important; }
        #nsc-composer-dock :is(.topic-select, .nsc-composer-footer) .nsc-ni-status { flex: 1 1 0%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #nsc-composer-dock .topic-select > div:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        /* 移动端支持五档高度步进（xs/sm/md/lg/xl），并收敛默认高度避免聚焦时多余留白 */
        body.nsc-app-active #nsc-composer-dock:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 84px !important; min-height: 84px !important; max-height: 84px !important;
        }
        body.nsc-app-active #nsc-composer-dock:not(.is-compact)[data-nsc-csize="xs"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 50px !important; min-height: 50px !important; max-height: 50px !important;
        }
        body.nsc-app-active #nsc-composer-dock:not(.is-compact)[data-nsc-csize="sm"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 64px !important; min-height: 64px !important; max-height: 64px !important;
        }
        body.nsc-app-active #nsc-composer-dock:not(.is-compact)[data-nsc-csize="lg"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 132px !important; min-height: 132px !important; max-height: 132px !important;
        }
        body.nsc-app-active #nsc-composer-dock:not(.is-compact)[data-nsc-csize="xl"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 188px !important; min-height: 188px !important; max-height: 188px !important;
        }
        /* 移动端中屏/宽屏锚定 visualViewport 变量，避免软键盘弹出后顶出可视区 */
        body.nsc-app-active #nsc-composer-dock :is(.nsc-composer-box, .md-editor)[data-nsc-screen="medium"]:not(.is-fullscreen):not(.fullscreen) {
          height: min(calc(var(--nsc-mobile-vh, 100dvh) * 0.46), 380px) !important;
        }
        body.nsc-app-active #nsc-composer-dock :is(.nsc-composer-box.is-fullscreen, .md-editor.fullscreen, .nsc-composer-box[data-nsc-screen="wide"], .md-editor[data-nsc-screen="wide"]) {
          top: calc(var(--nsc-mobile-vt, 0px) + 6px) !important;
          bottom: auto !important;
          left: 6px !important; right: 6px !important;
          transform: none !important;
          width: calc(100vw - 12px) !important;
          height: calc(var(--nsc-mobile-vh, 100dvh) - 12px) !important;
          max-height: calc(var(--nsc-mobile-vh, 100dvh) - 12px) !important;
        }
        /* 软键盘弹出态：隐藏置顶分栏并压缩顶栏，消除键盘上方多余留白与上弹过高 */
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-app-shell.is-mobile-list-pinned #nsc-shell-list { display: none !important; }
        body.nsc-app-active.nsc-mobile-kbd-open .nsc-chat-header { padding: 3px 8px; }
        body.nsc-app-active.nsc-mobile-kbd-open .nsc-chat-title-main {
          display: flex !important; align-items: center; min-width: 0; gap: 5px;
        }
        body.nsc-app-active.nsc-mobile-kbd-open .nsc-chat-title {
          display: block !important; flex: 0 1 auto; min-width: 0;
          white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important;
        }
        body.nsc-app-active.nsc-mobile-kbd-open .nsc-chat-rank-host { flex: 0 0 auto; margin-left: 0; }
        body.nsc-app-active.nsc-mobile-kbd-open :is(.nsc-chat-subtitle, .nsc-chat-actions, .nsc-mobile-edge-handles) { display: none !important; }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock { padding: 2px 5px 3px; }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 68px !important; min-height: 68px !important; max-height: 68px !important;
        }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock:not(.is-compact)[data-nsc-csize="xs"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 46px !important; min-height: 46px !important; max-height: 46px !important;
        }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock:not(.is-compact)[data-nsc-csize="sm"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 56px !important; min-height: 56px !important; max-height: 56px !important;
        }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock:not(.is-compact)[data-nsc-csize="lg"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 96px !important; min-height: 96px !important; max-height: 96px !important;
        }
        body.nsc-app-active.nsc-mobile-kbd-open #nsc-composer-dock:not(.is-compact)[data-nsc-csize="xl"] .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) :is(.CodeMirror, .nsc-fallback-textarea, .nsc-u-preview:not(.nsc-native-preview), .markHtml-wrapper:not([style*="display: none"])) {
          height: 128px !important; min-height: 128px !important; max-height: 128px !important;
        }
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
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03);
        transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
      }
      body.nsc-theme-dusk .nsc-hub-kpi-chip {
        box-shadow: 0 2px 8px rgba(72, 48, 24, 0.07);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-kpi-chip {
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.05);
      }
      .nsc-hub-kpi-chip::before {
        content: ""; position: absolute; top: 0; left: 0; right: 0; height: 2px;
        background: linear-gradient(90deg, var(--nsc-accent), rgba(88, 86, 214, 0.55));
        opacity: 0.78; pointer-events: none;
      }
      body.nsc-theme-dusk .nsc-hub-kpi-chip::before {
        background: linear-gradient(90deg, var(--nsc-accent), rgba(68, 104, 158, 0.65));
      }
      .nsc-hub-kpi-chip:hover {
        transform: translateY(-2px); border-color: var(--nsc-accent);
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-kpi-chip:hover {
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.36);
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

      /* 等级页 & 鸡腿/星辰流水：环境画布与四套美学体系（极简社论台账 / 液态水晶玻璃 / 东京午夜黑曜石霓虹） */
      body[data-nsc-kpi-style="minimal"] .nsc-hub-body:has(> .nsc-progress-card),
      body[data-nsc-feed-style="minimal"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        padding: 16px 20px;
        background: #fafaf8;
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="minimal"] .nsc-hub-body:has(> .nsc-progress-card),
      body.nsc-theme-dusk[data-nsc-feed-style="minimal"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        background: #f6efe3;
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="minimal"] .nsc-hub-body:has(> .nsc-progress-card),
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="minimal"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        background: #14171e;
      }

      body[data-nsc-kpi-style="glass"] .nsc-hub-body:has(> .nsc-progress-card),
      body[data-nsc-feed-style="glass"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        padding: 16px 18px;
        background:
          radial-gradient(62% 52% at 10% 10%, rgba(125, 211, 252, 0.34), transparent 64%),
          radial-gradient(54% 48% at 90% 14%, rgba(196, 181, 253, 0.30), transparent 62%),
          radial-gradient(58% 54% at 48% 96%, rgba(110, 231, 183, 0.22), transparent 62%),
          linear-gradient(148deg, #ebf2fc 0%, #f5f0fb 52%, #eaf6f6 100%);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-hub-body:has(> .nsc-progress-card),
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        background:
          radial-gradient(62% 52% at 12% 10%, rgba(255, 248, 232, 0.72), transparent 64%),
          radial-gradient(54% 48% at 88% 16%, rgba(217, 152, 82, 0.24), transparent 62%),
          radial-gradient(58% 54% at 46% 96%, rgba(100, 134, 182, 0.22), transparent 64%),
          linear-gradient(148deg, #eee2cd 0%, #f5ecdc 50%, #e5d8c2 100%);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-hub-body:has(> .nsc-progress-card),
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        background:
          radial-gradient(60% 50% at 12% 12%, rgba(56, 189, 248, 0.28), transparent 62%),
          radial-gradient(54% 48% at 88% 18%, rgba(168, 85, 247, 0.26), transparent 60%),
          radial-gradient(58% 50% at 50% 96%, rgba(20, 184, 166, 0.20), transparent 62%),
          linear-gradient(158deg, #0d1323 0%, #161328 54%, #0d1a24 100%);
      }

      /* 霓虹模式：跨浅色/护眼/深色统一开启黑曜石午夜赛博舞台，局域重绑定 --nsc-* 令牌避免内联文字与控件对比失衡 */
      body[data-nsc-kpi-style="neon"] .nsc-hub-body:has(> .nsc-progress-card),
      body[data-nsc-feed-style="neon"] .nsc-hub-body:has(> .nsc-hub-feed-list) {
        color-scheme: dark;
        padding: 16px 18px;
        --nsc-text: #f1f5f9;
        --nsc-muted: #94a3b8;
        --nsc-border: rgba(56, 189, 248, 0.24);
        --nsc-hover: rgba(34, 211, 238, 0.12);
        --nsc-bg-card: rgba(11, 17, 32, 0.86);
        --nsc-bg-chat: #070b14;
        --nsc-accent: #22d3ee;
        --nsc-accent-soft: rgba(34, 211, 238, 0.18);
        --nsc-success: #34d399;
        --nsc-danger: #fb7185;
        --nsc-seg-bg: rgba(15, 23, 42, 0.88);
        --nsc-seg-border: rgba(56, 189, 248, 0.34);
        --nsc-seg-fg: #94a3b8;
        --nsc-seg-thumb-bg: rgba(34, 211, 238, 0.22);
        --nsc-seg-thumb-fg: #a5f3fc;
        --nsc-seg-thumb-shadow: 0 0 12px rgba(34, 211, 238, 0.45), inset 0 0 0 1px rgba(103, 232, 249, 0.48);
        --nsc-sel-bg: rgba(34, 211, 238, 0.22);
        --nsc-sel-fg: #e0f2fe;
        color: var(--nsc-text);
        background:
          radial-gradient(56% 46% at 14% 4%, rgba(6, 182, 212, 0.24), transparent 64%),
          radial-gradient(54% 46% at 88% 96%, rgba(217, 70, 239, 0.20), transparent 62%),
          radial-gradient(42% 38% at 62% 28%, rgba(99, 102, 241, 0.13), transparent 65%),
          radial-gradient(rgba(56, 189, 248, 0.11) 1px, transparent 1px),
          linear-gradient(162deg, #060913 0%, #0b1122 52%, #0d0c1d 100%);
        background-size: auto, auto, auto, 22px 22px, auto;
      }

      /* 指标条四套预设：等级页（.nsc-progress-card 内）与流水页（.is-feed-kpi）严格隔离互不串扰 */
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-strip,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi {
        gap: 0;
        border-top: 1px solid color-mix(in srgb, var(--nsc-text) 13%, transparent);
        border-bottom: 1px solid color-mix(in srgb, var(--nsc-text) 13%, transparent);
        background: transparent;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        border: none;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
        padding: 14px 10px 13px;
        gap: 6px;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip::before,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip::before {
        display: block;
        top: 12px; bottom: 12px; left: auto; right: 0; width: 1px; height: auto;
        background: color-mix(in srgb, var(--nsc-text) 10%, transparent);
        opacity: 1;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip:last-child::before,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:last-child::before {
        display: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip-top,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-top {
        font-size: 10.5px; letter-spacing: 0.05em; font-weight: 500; opacity: 0.82;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip-top svg,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-top svg {
        width: 12px; height: 12px; flex-basis: 12px; opacity: 0.78;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip-val,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-val {
        font-size: 18px; font-weight: 500; letter-spacing: -0.025em; line-height: 1.15;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card .nsc-hub-kpi-chip:hover,
      body[data-nsc-feed-style="minimal"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        transform: none;
        background: color-mix(in srgb, var(--nsc-text) 3.5%, transparent);
        box-shadow: inset 0 -2px 0 var(--nsc-accent);
      }

      body[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        padding: 12px 11px 11px;
        border-radius: 14px;
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.56), rgba(255, 255, 255, 0.24));
        backdrop-filter: blur(22px) saturate(190%);
        border: 1px solid rgba(255, 255, 255, 0.76);
        box-shadow:
          0 0 0 1px rgba(15, 23, 42, 0.045),
          0 10px 26px -6px rgba(15, 23, 42, 0.11),
          inset 0 1px 0 rgba(255, 255, 255, 0.96),
          inset 0 -1px 0 rgba(255, 255, 255, 0.34);
      }
      body[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip::before,
      body[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip::before {
        height: 1px; opacity: 1;
        background: linear-gradient(90deg, transparent 6%, rgba(255, 255, 255, 0.98) 50%, transparent 94%);
      }
      body[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip-val,
      body[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-val {
        font-size: 16px; letter-spacing: -0.015em;
      }
      body[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip:hover,
      body[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        transform: translateY(-2px);
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.36));
        border-color: rgba(255, 255, 255, 0.94);
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-accent) 32%, transparent),
          0 14px 32px -6px rgba(15, 23, 42, 0.14),
          inset 0 1px 0 rgba(255, 255, 255, 0.98);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip,
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        background: linear-gradient(155deg, rgba(255, 252, 246, 0.56), rgba(248, 239, 224, 0.24));
        border: 1px solid rgba(255, 252, 246, 0.80);
        box-shadow:
          0 0 0 1px rgba(120, 86, 48, 0.12),
          0 10px 26px -6px rgba(72, 48, 24, 0.13),
          inset 0 1px 0 rgba(255, 255, 255, 0.92),
          inset 0 -1px 0 rgba(255, 248, 236, 0.36);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip:hover,
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        background: linear-gradient(155deg, rgba(255, 253, 248, 0.72), rgba(250, 242, 228, 0.38));
        border-color: rgba(255, 253, 248, 0.94);
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-accent) 36%, transparent),
          0 14px 32px -6px rgba(72, 48, 24, 0.17),
          inset 0 1px 0 rgba(255, 255, 255, 0.96);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip,
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.11), rgba(255, 255, 255, 0.03));
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow:
          0 12px 30px -6px rgba(0, 0, 0, 0.48),
          inset 0 1px 0 rgba(255, 255, 255, 0.24),
          inset 0 -1px 0 rgba(255, 255, 255, 0.05);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip::before,
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip::before {
        background: linear-gradient(90deg, transparent 8%, rgba(255, 255, 255, 0.40) 50%, transparent 92%);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-progress-card .nsc-hub-kpi-chip:hover,
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.17), rgba(255, 255, 255, 0.06));
        border-color: rgba(255, 255, 255, 0.30);
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-accent) 44%, transparent),
          0 14px 34px -6px rgba(0, 0, 0, 0.56),
          inset 0 1px 0 rgba(255, 255, 255, 0.32);
      }

      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip {
        padding: 12px 10px 11px;
        border-radius: 12px;
        border: 1px solid rgba(34, 211, 238, 0.42);
        background: linear-gradient(160deg, rgba(14, 165, 233, 0.14), rgba(168, 85, 247, 0.08) 54%, rgba(9, 14, 27, 0.92));
        box-shadow:
          0 0 0 1px rgba(217, 70, 239, 0.14),
          0 6px 20px -4px rgba(6, 182, 212, 0.28),
          inset 0 1px 0 rgba(165, 243, 252, 0.22),
          inset 0 0 18px rgba(34, 211, 238, 0.08);
      }
      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip::before,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip::before {
        height: 2px; opacity: 1;
        background: linear-gradient(90deg, #22d3ee, #818cf8 52%, #e879f9);
        box-shadow: 0 0 12px rgba(34, 211, 238, 0.88), 0 0 20px rgba(232, 121, 249, 0.46);
      }
      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip-top,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-top {
        color: #94a3b8;
      }
      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip-top svg,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-top svg {
        color: #22d3ee; filter: drop-shadow(0 0 5px rgba(34, 211, 238, 0.72));
      }
      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip-val,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip-val {
        font-size: 16.5px; color: #67e8f9; letter-spacing: -0.01em;
        text-shadow: 0 0 14px rgba(34, 211, 238, 0.65), 0 0 3px rgba(207, 250, 254, 0.55);
      }
      body[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-hub-kpi-chip:hover,
      body[data-nsc-feed-style="neon"] .nsc-hub-kpi-strip.is-feed-kpi .nsc-hub-kpi-chip:hover {
        transform: translateY(-2px);
        border-color: #22d3ee;
        background: linear-gradient(160deg, rgba(34, 211, 238, 0.22), rgba(217, 70, 239, 0.14) 56%, rgba(11, 18, 34, 0.94));
        box-shadow:
          0 0 0 1px rgba(232, 121, 249, 0.36),
          0 0 24px rgba(34, 211, 238, 0.42),
          0 0 10px rgba(217, 70, 239, 0.30),
          inset 0 0 22px rgba(34, 211, 238, 0.16);
      }

      /* 等级页：格子分段进度条 + 四种样式（极简 / 卡片 / 玻璃 / 霓虹）与纯色/渐变严格分层 */
      .nsc-lv-progress-list {
        display: flex; flex-direction: column; gap: 8px;
      }
      .nsc-lv-progress-item {
        padding: 10px 12px;
        border-radius: var(--nsc-kpi-radius, 10px);
        background: var(--nsc-bg-card);
        border: 1px solid var(--nsc-border);
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.045);
        transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
      }
      body.nsc-theme-dusk .nsc-lv-progress-item {
        box-shadow: 0 2px 7px rgba(72, 48, 24, 0.06);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-lv-progress-item {
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.04);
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
        border-radius: 3px;
        transition: transform 0.12s ease, background 0.15s ease, box-shadow 0.15s ease;
      }
      .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: var(--nsc-hover);
        border: 1px solid rgba(128, 128, 128, 0.16);
      }
      .nsc-lv-cell.is-filled {
        background: var(--nsc-accent);
        border: 1px solid transparent;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
      }
      .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-accent) var(--nsc-cell-pct, 50%), var(--nsc-hover) var(--nsc-cell-pct, 50%));
        border: 1px solid color-mix(in srgb, var(--nsc-accent) 28%, transparent);
      }

      /* 1) 极简模式（Kyoto/Swiss 建筑社论风：呼吸感留白、发丝结构线、轻字重等宽数字与 3px 精密微格） */
      body[data-nsc-kpi-style="minimal"] .nsc-progress-card {
        background: transparent; border: none; border-radius: 0; padding: 2px 4px; box-shadow: none; gap: 16px;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-progress-head { padding-bottom: 2px; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-list { gap: 0; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item {
        border: none;
        border-bottom: 1px solid color-mix(in srgb, var(--nsc-text) 10%, transparent);
        border-radius: 0;
        background: transparent;
        padding: 15px 6px;
        box-shadow: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item:last-child { border-bottom: none; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-item:hover {
        background: color-mix(in srgb, var(--nsc-text) 3%, transparent);
        box-shadow: inset 2px 0 0 var(--nsc-accent);
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-progress-top { font-weight: 500; letter-spacing: 0.01em; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cells { gap: 2.5px; margin-top: 10px; }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell {
        height: 3px; border-radius: 1.5px; border: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: color-mix(in srgb, var(--nsc-text) 12%, transparent);
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell.is-filled {
        background: var(--nsc-accent); box-shadow: none;
      }
      body[data-nsc-kpi-style="minimal"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-accent) var(--nsc-cell-pct, 50%), color-mix(in srgb, var(--nsc-text) 12%, transparent) var(--nsc-cell-pct, 50%));
        box-shadow: none;
      }

      /* 2) 玻璃模式（VisionOS Liquid Crystal：通透液态霜化层、顶部镜面折射棱线、背光胶囊进度格） */
      body[data-nsc-kpi-style="glass"] .nsc-progress-card {
        padding: 16px 18px;
        gap: 14px;
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.50), rgba(255, 255, 255, 0.20));
        backdrop-filter: blur(24px) saturate(190%);
        border: 1px solid rgba(255, 255, 255, 0.78);
        border-radius: 18px;
        box-shadow:
          0 0 0 1px rgba(15, 23, 42, 0.045),
          0 16px 40px -10px rgba(15, 23, 42, 0.13),
          inset 0 1px 0 rgba(255, 255, 255, 0.98),
          inset 0 -1px 0 rgba(255, 255, 255, 0.32);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-progress-list { gap: 10px; }
      body[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        padding: 12px 14px;
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.56), rgba(255, 255, 255, 0.24));
        backdrop-filter: blur(18px) saturate(185%);
        border: 1px solid rgba(255, 255, 255, 0.76);
        border-radius: 14px;
        box-shadow:
          0 0 0 1px rgba(15, 23, 42, 0.04),
          0 8px 22px -6px rgba(15, 23, 42, 0.09),
          inset 0 1px 0 rgba(255, 255, 255, 0.95);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-progress-card {
        background: linear-gradient(155deg, rgba(255, 252, 246, 0.52), rgba(247, 236, 218, 0.22));
        border: 1px solid rgba(255, 253, 247, 0.80);
        box-shadow:
          0 0 0 1px rgba(120, 86, 48, 0.12),
          0 16px 40px -10px rgba(72, 48, 24, 0.15),
          inset 0 1px 0 rgba(255, 255, 255, 0.94),
          inset 0 -1px 0 rgba(255, 247, 232, 0.34);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        background: linear-gradient(155deg, rgba(255, 252, 246, 0.58), rgba(248, 239, 224, 0.24));
        border: 1px solid rgba(255, 253, 247, 0.78);
        box-shadow:
          0 0 0 1px rgba(120, 86, 48, 0.10),
          0 8px 22px -6px rgba(72, 48, 24, 0.11),
          inset 0 1px 0 rgba(255, 255, 255, 0.90);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-progress-card {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.03));
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow:
          0 18px 46px -10px rgba(0, 0, 0, 0.55),
          inset 0 1px 0 rgba(255, 255, 255, 0.22),
          inset 0 -1px 0 rgba(255, 255, 255, 0.05);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-lv-progress-item {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.10), rgba(255, 255, 255, 0.03));
        border: 1px solid rgba(255, 255, 255, 0.15);
        box-shadow:
          0 8px 22px -6px rgba(0, 0, 0, 0.40),
          inset 0 1px 0 rgba(255, 255, 255, 0.20);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cells { gap: 4px; margin-top: 9px; }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell {
        height: 10px; border-radius: 999px;
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: rgba(255, 255, 255, 0.34);
        border: 1px solid rgba(15, 23, 42, 0.08);
        box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.07);
      }
      body.nsc-theme-dusk[data-nsc-kpi-style="glass"] .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: rgba(255, 250, 240, 0.38);
        border: 1px solid rgba(120, 86, 48, 0.14);
        box-shadow: inset 0 1px 2px rgba(72, 48, 24, 0.08);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-kpi-style="glass"] .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.13);
        box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell.is-filled {
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.52) 0%, rgba(255, 255, 255, 0.08) 54%, transparent 100%), var(--nsc-accent);
        border: 1px solid rgba(255, 255, 255, 0.46);
        box-shadow: 0 3px 10px color-mix(in srgb, var(--nsc-accent) 42%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.78);
      }
      body[data-nsc-kpi-style="glass"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-accent) var(--nsc-cell-pct, 50%), rgba(255, 255, 255, 0.30) var(--nsc-cell-pct, 50%));
        border: 1px solid rgba(255, 255, 255, 0.55);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
      }

      /* 3) 霓虹模式（Tokyo Midnight Obsidian Cyber-Neon：深邃黑曜石舱体、青紫双光管外辉、炽烈 LED 等离子格） */
      body[data-nsc-kpi-style="neon"] .nsc-progress-card {
        padding: 16px 18px;
        gap: 14px;
        border-radius: 16px;
        border: 1px solid rgba(34, 211, 238, 0.46);
        background: linear-gradient(158deg, rgba(14, 165, 233, 0.11), rgba(168, 85, 247, 0.08) 52%, rgba(8, 13, 25, 0.88));
        backdrop-filter: blur(14px) saturate(140%);
        box-shadow:
          0 0 0 1px rgba(217, 70, 239, 0.16),
          0 0 32px rgba(6, 182, 212, 0.22),
          0 0 14px rgba(217, 70, 239, 0.14),
          inset 0 1px 0 rgba(165, 243, 252, 0.26);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-progress-list { gap: 10px; }
      body[data-nsc-kpi-style="neon"] .nsc-lv-progress-item {
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid rgba(34, 211, 238, 0.36);
        background: linear-gradient(164deg, rgba(14, 165, 233, 0.12), rgba(139, 92, 246, 0.07) 58%, rgba(10, 16, 30, 0.90));
        box-shadow:
          0 4px 18px -4px rgba(6, 182, 212, 0.24),
          inset 0 1px 0 rgba(165, 243, 252, 0.20);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-progress-item:hover {
        border-color: rgba(34, 211, 238, 0.68);
        box-shadow:
          0 0 20px rgba(34, 211, 238, 0.28),
          0 0 8px rgba(217, 70, 239, 0.18),
          inset 0 1px 0 rgba(165, 243, 252, 0.32);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-progress-top > :last-child {
        color: #a5f3fc; text-shadow: 0 0 10px rgba(34, 211, 238, 0.45);
      }
      /* 霓虹黑曜石舞台内的等级徽章荧光覆盖（特异性高于 03-chat-editor.js Dusk 规则，确保所有 Lv1–Lv9 清晰发光） */
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill { color: #67e8f9 !important; text-shadow: 0 0 8px currentColor; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="1"] { color: #fb7185 !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="2"] { color: #fb923c !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="3"] { color: #34d399 !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="4"] { color: #60a5fa !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="5"] { color: #fbbf24 !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="6"] { color: #c084fc !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="7"] { color: #22d3ee !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="8"] { color: #e879f9 !important; }
      body.nsc-app-active[data-nsc-kpi-style="neon"] .nsc-progress-card .nsc-lv-pill[data-lv="9"] { color: #f472b6 !important; }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cells { gap: 3.5px; margin-top: 9px; }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell {
        height: 10px; border-radius: 3px;
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell:not(.is-filled):not(.is-partial) {
        background: rgba(15, 23, 42, 0.86);
        border: 1px solid rgba(56, 189, 248, 0.24);
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.55);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell.is-filled {
        background: linear-gradient(180deg, #a5f3fc 0%, #22d3ee 42%, #0891b2 100%);
        border: 1px solid rgba(207, 250, 254, 0.88);
        box-shadow: 0 0 10px rgba(34, 211, 238, 0.82), 0 0 4px rgba(165, 243, 252, 0.65);
      }
      body[data-nsc-kpi-style="neon"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, #67e8f9 0%, #06b6d4 var(--nsc-cell-pct, 50%), rgba(15, 23, 42, 0.86) var(--nsc-cell-pct, 50%));
        border: 1px solid rgba(34, 211, 238, 0.65);
        box-shadow: 0 0 9px rgba(34, 211, 238, 0.55);
      }

      /* 渐变进度条覆盖（置于四种风格之后，确保在极简/卡片/玻璃/霓虹下均对 .is-filled 与 .is-partial 生效） */
      body[data-nsc-kpi-bar="gradient"] .nsc-progress-card .nsc-hub-kpi div[style*="height:100%"],
      body[data-nsc-kpi-bar="gradient"] .nsc-ana-progress-fill,
      body[data-nsc-kpi-bar="gradient"] .nsc-ana-bar-fill {
        background: linear-gradient(90deg, var(--nsc-accent), #5ac8fa, #34c759) !important;
      }
      body[data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled,
      body[data-nsc-kpi-style="minimal"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled {
        background: linear-gradient(135deg, var(--nsc-cell-c1, var(--nsc-accent)), var(--nsc-cell-c2, #34c759));
      }
      body[data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-partial,
      body[data-nsc-kpi-style="minimal"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-cell-c1, var(--nsc-accent)) 0%, var(--nsc-cell-c2, #34c759) var(--nsc-cell-pct, 50%), var(--nsc-hover) var(--nsc-cell-pct, 50%));
      }
      body[data-nsc-kpi-style="glass"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled {
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.44) 0%, transparent 56%), linear-gradient(135deg, var(--nsc-cell-c1, var(--nsc-accent)), var(--nsc-cell-c2, #34c759));
        box-shadow: 0 3px 10px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.72);
      }
      body[data-nsc-kpi-style="glass"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, var(--nsc-cell-c1, var(--nsc-accent)) 0%, var(--nsc-cell-c2, #34c759) var(--nsc-cell-pct, 50%), rgba(255, 255, 255, 0.30) var(--nsc-cell-pct, 50%));
      }
      body[data-nsc-kpi-style="neon"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-filled {
        background: linear-gradient(135deg, #22d3ee 0%, #818cf8 52%, #f472b6 100%);
        border-color: rgba(232, 244, 255, 0.90);
        box-shadow: 0 0 12px rgba(192, 132, 252, 0.80), 0 0 5px rgba(34, 211, 238, 0.58);
      }
      body[data-nsc-kpi-style="neon"][data-nsc-kpi-bar="gradient"] .nsc-lv-cell.is-partial {
        background: linear-gradient(90deg, #22d3ee 0%, #e879f9 var(--nsc-cell-pct, 50%), rgba(15, 23, 42, 0.86) var(--nsc-cell-pct, 50%));
        border-color: rgba(232, 121, 249, 0.72);
        box-shadow: 0 0 10px rgba(217, 70, 239, 0.62);
      }

      /* 鸡腿 & 星辰：根据内容适配语义风格与排版（使用 --nsc-tone-color 防止样式覆写语义色条） */
      .nsc-hub-feed-list {
        display: flex; flex-direction: column; gap: 6px;
      }
      .nsc-hub-feed-list.is-layout-center { max-width: 720px; margin: 0 auto; }
      .nsc-hub-feed-list.is-layout-compact { max-width: 100%; gap: 3px; }
      .nsc-hub-feed-list.is-layout-compact .nsc-hub-row { padding: 6px 10px; border-radius: 7px; }
      .nsc-hub-feed-list.is-layout-grid {
        max-width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 8px;
      }
      .nsc-hub-row.has-tone {
        border-left-width: 3px;
        border-left-color: var(--nsc-tone-color, var(--nsc-accent));
      }
      .nsc-hub-row.is-tone-checkin { --nsc-tone-color: #f59e0b; }
      .nsc-hub-row.is-tone-reply { --nsc-tone-color: #3b82f6; }
      .nsc-hub-row.is-tone-post { --nsc-tone-color: #8b5cf6; }
      .nsc-hub-row.is-tone-feed-in,
      .nsc-hub-row.is-tone-transfer-in { --nsc-tone-color: #10b981; }
      .nsc-hub-row.is-tone-feed-out,
      .nsc-hub-row.is-tone-transfer-out { --nsc-tone-color: #ef4444; }
      .nsc-hub-row.is-tone-upvote-in { --nsc-tone-color: #06b6d4; }
      .nsc-hub-row.is-tone-upvote-out { --nsc-tone-color: #6366f1; }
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
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-checkin { color: #fbbf24; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-reply { color: #60a5fa; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-post { color: #a78bfa; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-feed-in,
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-transfer-in { color: #34d399; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-feed-out,
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-transfer-out { color: #f87171; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-upvote-in { color: #22d3ee; }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-hub-tone-tag.is-upvote-out { color: #818cf8; }
      .nsc-hub-row-av {
        width: 30px; height: 30px; border-radius: 7px; object-fit: cover; flex: 0 0 30px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-hub-row-av-fb {
        width: 30px; height: 30px; border-radius: 7px; flex: 0 0 30px;
        border: 1px solid var(--nsc-border); background: var(--nsc-accent-soft); color: var(--nsc-accent);
        font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
      }

      /* 鸡腿/星辰流水四套预设：极简社论台账 / 卡片 / 液态水晶玻璃 / 午夜黑曜石霓虹（含防遮挡 z-index 与语义色条保留） */
      .nsc-hub-feed-list .nsc-hub-row { position: relative; }
      .nsc-hub-feed-list .nsc-hub-row:hover { z-index: 2; }

      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list { gap: 0; }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list.is-layout-grid { gap: 0 22px; }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list .nsc-hub-row {
        background: transparent;
        border: none;
        border-left: 2px solid var(--nsc-tone-color, transparent);
        border-bottom: 1px solid color-mix(in srgb, var(--nsc-text) 10%, transparent);
        border-radius: 0;
        padding: 11px 10px 11px 14px;
        margin-bottom: 0;
        box-shadow: none;
      }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list.is-layout-compact .nsc-hub-row {
        padding: 6px 8px 6px 12px;
      }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list .nsc-hub-row-title { font-weight: 500; }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list .nsc-hub-delta { font-weight: 600; letter-spacing: -0.015em; }
      body[data-nsc-feed-style="minimal"] .nsc-hub-feed-list .nsc-hub-row:hover {
        background: color-mix(in srgb, var(--nsc-text) 3.5%, transparent);
        transform: none;
        border-left-color: var(--nsc-tone-color, var(--nsc-accent));
      }

      body[data-nsc-feed-style="glass"] .nsc-hub-feed-list:not(.is-layout-compact) { gap: 8px; }
      body[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        margin-bottom: 0;
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.56), rgba(255, 255, 255, 0.24));
        backdrop-filter: blur(22px) saturate(190%);
        border-top: 1px solid rgba(255, 255, 255, 0.80);
        border-right: 1px solid rgba(255, 255, 255, 0.72);
        border-bottom: 1px solid rgba(255, 255, 255, 0.66);
        border-left: 3.5px solid var(--nsc-tone-color, rgba(255, 255, 255, 0.82));
        border-radius: 14px;
        box-shadow:
          0 0 0 1px rgba(15, 23, 42, 0.045),
          0 10px 24px -6px rgba(15, 23, 42, 0.10),
          inset 0 1px 0 rgba(255, 255, 255, 0.96);
      }
      body[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row:hover {
        transform: translateY(-2px);
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.74), rgba(255, 255, 255, 0.40));
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-tone-color, var(--nsc-accent)) 36%, transparent),
          0 14px 30px -6px rgba(15, 23, 42, 0.14),
          inset 0 1px 0 rgba(255, 255, 255, 0.98);
      }
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        background: linear-gradient(155deg, rgba(255, 252, 246, 0.56), rgba(248, 239, 224, 0.24));
        border-top-color: rgba(255, 253, 247, 0.82);
        border-right-color: rgba(255, 253, 247, 0.74);
        border-bottom-color: rgba(255, 253, 247, 0.68);
        box-shadow:
          0 0 0 1px rgba(120, 86, 48, 0.12),
          0 10px 24px -6px rgba(72, 48, 24, 0.12),
          inset 0 1px 0 rgba(255, 255, 255, 0.90);
      }
      body.nsc-theme-dusk[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row:hover {
        background: linear-gradient(155deg, rgba(255, 253, 248, 0.74), rgba(250, 242, 228, 0.42));
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-tone-color, var(--nsc-accent)) 42%, transparent),
          0 14px 30px -6px rgba(72, 48, 24, 0.16),
          inset 0 1px 0 rgba(255, 255, 255, 0.96);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.10), rgba(255, 255, 255, 0.03));
        border-top-color: rgba(255, 255, 255, 0.17);
        border-right-color: rgba(255, 255, 255, 0.13);
        border-bottom-color: rgba(255, 255, 255, 0.12);
        box-shadow:
          0 10px 26px -6px rgba(0, 0, 0, 0.46),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"])[data-nsc-feed-style="glass"] .nsc-hub-feed-list .nsc-hub-row:hover {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.06));
        border-top-color: rgba(255, 255, 255, 0.28);
        box-shadow:
          0 0 0 1px color-mix(in srgb, var(--nsc-tone-color, var(--nsc-accent)) 44%, transparent),
          0 14px 32px -6px rgba(0, 0, 0, 0.54),
          inset 0 1px 0 rgba(255, 255, 255, 0.30);
      }

      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list:not(.is-layout-compact) { gap: 8px; }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-row {
        margin-bottom: 0;
        border-radius: 12px;
        border-top: 1px solid rgba(34, 211, 238, 0.36);
        border-right: 1px solid rgba(192, 132, 252, 0.30);
        border-bottom: 1px solid rgba(34, 211, 238, 0.28);
        border-left: 3.5px solid var(--nsc-tone-color, #22d3ee);
        background: linear-gradient(158deg, rgba(14, 165, 233, 0.12), rgba(168, 85, 247, 0.07) 56%, rgba(9, 15, 29, 0.90));
        box-shadow:
          0 0 0 1px rgba(217, 70, 239, 0.10),
          0 6px 18px -4px rgba(6, 182, 212, 0.24),
          inset 0 1px 0 rgba(165, 243, 252, 0.16),
          inset 3px 0 14px color-mix(in srgb, var(--nsc-tone-color, #22d3ee) 22%, transparent);
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-row:hover {
        transform: translateY(-2px);
        border-top-color: #22d3ee;
        border-right-color: #e879f9;
        border-bottom-color: #22d3ee;
        background: linear-gradient(158deg, rgba(34, 211, 238, 0.18), rgba(217, 70, 239, 0.12) 58%, rgba(11, 18, 34, 0.94));
        box-shadow:
          0 0 0 1px rgba(232, 121, 249, 0.32),
          0 0 22px rgba(34, 211, 238, 0.36),
          0 0 10px rgba(217, 70, 239, 0.26),
          inset 4px 0 18px color-mix(in srgb, var(--nsc-tone-color, #22d3ee) 30%, transparent);
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-row-av,
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-row-av-fb {
        border-color: rgba(34, 211, 238, 0.36);
        box-shadow: 0 0 10px rgba(34, 211, 238, 0.18);
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-delta {
        text-shadow: 0 0 12px currentColor;
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-delta.pos { color: #34d399; }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-delta.neg { color: #fb7185; }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag {
        border: 1px solid rgba(255, 255, 255, 0.12);
      }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-checkin { background: rgba(251, 191, 36, 0.16); color: #fcd34d; border-color: rgba(251, 191, 36, 0.36); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-reply { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border-color: rgba(56, 189, 248, 0.36); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-post { background: rgba(192, 132, 252, 0.18); color: #d8b4fe; border-color: rgba(192, 132, 252, 0.38); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-feed-in,
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-transfer-in { background: rgba(52, 211, 153, 0.16); color: #6ee7b7; border-color: rgba(52, 211, 153, 0.38); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-feed-out,
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-transfer-out { background: rgba(251, 113, 133, 0.16); color: #fda4af; border-color: rgba(251, 113, 133, 0.38); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-upvote-in { background: rgba(34, 211, 238, 0.16); color: #67e8f9; border-color: rgba(34, 211, 238, 0.38); }
      body[data-nsc-feed-style="neon"] .nsc-hub-feed-list .nsc-hub-tone-tag.is-upvote-out { background: rgba(129, 140, 248, 0.18); color: #a5b4fc; border-color: rgba(129, 140, 248, 0.38); }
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
        flex: 1 1 auto; min-height: 0; max-height: 360px; overflow-y: auto;
        display: flex; flex-direction: column; gap: 6px;
      }
      .nsc-space-star-link {
        border: none; background: transparent; padding: 0 2px; margin: 0;
        color: var(--nsc-accent); font: inherit; font-weight: 600; cursor: pointer;
        text-decoration: none; border-radius: 4px;
      }
      .nsc-space-star-link:hover { text-decoration: underline; background: var(--nsc-accent-soft); }
      .nsc-space-star-link:focus-visible { outline: 2px solid var(--nsc-accent); outline-offset: 1px; }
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

      @keyframes nscFlashBubble {
        0%, 100% {
          box-shadow: var(--nsc-bubble-base-shadow);
        }
        14%, 54% {
          box-shadow:
            inset 0 0 18px var(--nsc-flash-wash),
            0 0 0 1.5px var(--nsc-flash-ring),
            0 0 0 4.5px var(--nsc-flash-halo),
            0 4px 12px var(--nsc-flash-drop);
        }
      }
      @keyframes nscFlashSelfBubble {
        0%, 100% {
          box-shadow: var(--nsc-bubble-self-base-shadow);
        }
        14%, 54% {
          box-shadow:
            inset 0 0 0 1.5px var(--nsc-flash-self-rim),
            0 0 0 3px var(--nsc-flash-self-halo),
            0 4px 12px var(--nsc-flash-self-drop);
        }
      }
      @keyframes nscFlashRowWash {
        0%, 100% {
          background-color: transparent;
        }
        14%, 54% {
          background-color: var(--nsc-flash-row-wash);
        }
      }
      @keyframes nscFlashFloorBadge {
        0%, 100% {
          box-shadow: 0 0 0 0 transparent;
        }
        14%, 54% {
          background: var(--nsc-accent);
          color: #ffffff;
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--nsc-accent) 22%, transparent);
        }
      }
      .nsc-msg.nsc-flash:not(.is-self) > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
      .nsc-thread-item.nsc-flash:not(.is-self-thread) > .nsc-thread-body > .nsc-thread-content {
        animation: nscFlashBubble 1.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .nsc-msg.nsc-flash.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
      .nsc-thread-item.nsc-flash.is-self-thread > .nsc-thread-body > .nsc-thread-content {
        animation: nscFlashSelfBubble 1.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .nsc-thread-item.nsc-flash {
        border-radius: 10px;
        padding-inline: 6px;
        margin-inline: -6px;
        animation: nscFlashRowWash 1.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .nsc-msg.nsc-flash > .nsc-msg-main > .nsc-msg-meta > .nsc-floor-tag,
      .nsc-thread-item.nsc-flash > .nsc-thread-body > .nsc-thread-meta > .nsc-floor-tag {
        animation: nscFlashFloorBadge 1.45s ease;
      }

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
      .nsc-hub-row { contain: layout style; }
      .nsc-hot-rank,
      .nsc-hub-kpi-val,
      .nsc-ruling-time,
      .nsc-react-pill,
      .nsc-sd-amount-pill,
      .nsc-vote-res-meta,
      .nsc-sn-time { font-variant-numeric: tabular-nums; }
      .nsc-wf-refresh-btn {
        appearance: none; background: transparent; border: 1px dashed transparent;
        color: var(--nsc-muted); font-size: 11.5px; padding: 4px 10px; border-radius: 7px;
        cursor: pointer; touch-action: manipulation; transition: color 0.12s ease, border-color 0.12s ease, background-color 0.12s ease;
      }
      .nsc-wf-refresh-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-border); background: var(--nsc-accent-soft); }
      #nsc-app-shell :is(button, a, [tabindex]):focus:not(:focus-visible) {
        outline: none;
      }
      #nsc-app-shell :is(.nsc-nav-item, .nsc-mini-btn, .nsc-ns-switch-item, .nsc-right-tab, .nsc-hub-tab, .nsc-quick-btn, .nsc-mac-btn, .nsc-send-btn, .nsc-pager-btn, .nsc-hb-btn, .nsc-wf-refresh-btn, .nsc-sn-post, .nsc-avatar-btn, .nsc-msg-author, .nsc-react-pill, .nsc-rail-item, .nsc-theme-btn, .nsc-pane-toggle, .nsc-topic-item, .nsc-sn-card, .nsc-hot-row):focus-visible {
        outline: 2px solid var(--nsc-focus-ring); outline-offset: 1px;
      }
      @media (prefers-reduced-motion: reduce) {
        #nsc-app-shell *,
        #nsc-hub-backdrop *,
        #nsc-space-backdrop *,
        #nsc-profile-backdrop *,
        #nsc-edit-backdrop *,
        #nsc-ni-backdrop *,
        #nsc-base-backdrop *,
        #nsc-newpost-backdrop * {
          animation: none !important;
          transition: none !important;
        }
        .nsc-msg.nsc-flash:not(.is-self) > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
        .nsc-thread-item.nsc-flash:not(.is-self-thread) > .nsc-thread-body > .nsc-thread-content {
          box-shadow: inset 0 0 18px var(--nsc-flash-wash), 0 0 0 1.5px var(--nsc-flash-ring), 0 0 0 4px var(--nsc-flash-halo) !important;
        }
        .nsc-msg.nsc-flash.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
        .nsc-thread-item.nsc-flash.is-self-thread > .nsc-thread-body > .nsc-thread-content {
          box-shadow: inset 0 0 0 1.5px var(--nsc-flash-self-rim), 0 0 0 3px var(--nsc-flash-self-halo) !important;
        }
        .nsc-thread-item.nsc-flash {
          background-color: var(--nsc-flash-row-wash) !important;
        }
      }
  `);

  function injectStyles() {
    if (document.getElementById("nsc-v7-styles")) return;
    const style = document.createElement("style");
    style.id = "nsc-v7-styles";
    style.textContent = _STYLE_CHUNKS.join("\n");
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
    const activeThemeId = String(document.body?.dataset?.nscTheme || state.themeMode || "").replace(/[^a-z0-9_-]/gi, "");
    for (const theme of state.registry.themes || []) {
      const safeId = String(theme.id || "").replace(/[^a-z0-9_-]/gi, "");
      if (!safeId) continue;
      const entries = Object.entries(theme.tokens || {});
      if (entries.length > 0) {
        const decls = entries.map(([k, v]) => `${k}: ${v};`).join(" ");
        rules.push(`body.nsc-app-active[data-nsc-theme="${safeId}"] { ${decls} }`);
      }
      if (theme.extraCss && safeId === activeThemeId) {
        const cleanExtra = typeof sanitizePluginCss === "function" ? sanitizePluginCss(theme.extraCss) : "";
        if (cleanExtra) rules.push(cleanExtra);
      }
    }
    st.textContent = rules.join("\n");
  }
