  const LS = {
    ENABLED: "nsc_v7_enabled",
    THEME: "nsc_v7_theme",
    SORT: "nsc_v7_sort",
    HOT_TAB: "nsc_v7_hot_tab",
    HOT_CACHE: "nsc_v7_hot_cache",
    READ_MAP: "nsc_v7_read_map",
    FRIENDS: "nsc_v7_friends",
    REMOVED_FRIENDS: "nsc_v7_removed_friends",
    BLACKLIST: "nsc_v7_blacklist",
    BLACKLIST_TS: "nsc_v7_blacklist_ts",
    COLLECTIONS: "nsc_v7_collections",
    RIGHT_TAB: "nsc_v7_right_tab",
    USER_CACHE: "nsc_v7_user_cache",
    LAST_SPEAK_CACHE: "nsc_v7_last_speak_cache",
    POST_TITLE_CACHE: "nsc_v7_post_title_cache",
    READ_NOTIFS: "nsc_v7_read_notifs",
    AUTO_CHECKIN: "nsc_v7_auto_checkin",
    AUTO_CHECKIN_MODE: "nsc_v7_auto_checkin_mode",
    AUTO_CHECKIN_DATE: "nsc_v7_auto_checkin_date",
    CHECKIN_TODAY: "nsc_v7_checkin_today",
    UPDATE_CHECK: "nsc_v7_update_check",
    PANE_SKINS: "nsc_v7_pane_skins",
    NAV_CONFIG: "nsc_v7_nav_config",
    RIGHT_CONFIG: "nsc_v7_right_config",
    CHAT_PREFS: "nsc_v7_chat_prefs",
    CUSTOM_STICKERS: "nsc_v7_custom_stickers",
    REMOTE_DHJ_STICKERS: "nsc_v7_remote_dhj_stickers",
    CUSTOM_STYLE_NOTES: "nsc_v7_custom_style_notes",
    JUMP_MODE: "nsc_v7_jump_mode",
    RULING_AUTO: "nsc_v7_ruling_auto",
    RULING_CACHE: "nsc_v7_ruling_cache",
    SEEK_VIEWER_CACHE: "nsc_v7_seek_viewer_cache",
    PANE_COLLAPSED: "nsc_v7_pane_collapsed",
    COMPOSER_PREFS: "nsc_v7_composer_prefs",
    BASE_ORB_POS: "nsc_v7_base_orb_pos",
    BASE_ORB_VISIBLE: "nsc_v7_base_orb_visible",
    BASE_ORB_APPEARANCE: "nsc_v7_base_orb_appearance",
    DISABLED_ENHANCERS: "nsc_v7_disabled_enhancers",
    DISABLED_PLUGINS: "nsc_v7_disabled_plugins",
    USER_PLUGINS: "nsc_v7_user_plugins",
    SYS_NOTICE_FILTER: "nsc_v7_sys_notice_filter",
    AUTO_NATIVE_ON_COLLAPSE: "nsc_v7_auto_native_collapse",
    RIGHT_PANEL_MODE: "nsc_v7_right_panel_mode",
    RESTOCK_WATCH: "nsc_v7_restock_watch",
    RESTOCK_LAST_SEQ: "nsc_v7_restock_last_seq",
    SEEK_MAIL_KEY: "nsc_v7_seek_mail_key",
    CARD_SHOPS: "nsc_v7_card_shops",
    RULE_POSTS: "nsc_v7_rule_posts",
    RULE_PRESETS_INIT: "nsc_v7_rule_presets_init",
    UI_PRESETS: "nsc_v7_ui_presets",
    BATCH_QUERY_DELAY: "nsc_v7_batch_query_delay",
    CREDIT_UID_CACHE: "nsc_v7_credit_uid_cache",
    NODEIMAGE_API_KEY: "nsc_nodeimage_api_key",
    NODEIMAGE_PAGE_SIZE: "nsc_v7_nodeimage_page_size",
    HOME_SWR: "nsc_v7_home_swr",
    MOBILE_LIST_PINNED: "nsc_v7_mobile_list_pinned",
    HEAD_COLLAPSED: "nsc_v7_head_collapsed",
    SEARCH_HISTORY: "nsc_v7_search_history",
    TEMP_NATIVE_PID: "nsc_temp_native_pid",
    NICK_PRIVACY: "nsc_v7_nick_privacy",
  };

  function safeGetLs(key, fallback = "") {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function isBrowsePath(pathname) {
    const p = String(pathname || location.pathname);
    return p === "/" || /^\/page-\d+/.test(p) || /^\/categories\//.test(p) || /^\/post-\d+/.test(p);
  }

  // 防闪屏：document-start 阶段预先隐藏原生 #nsk-frame（排除双收缩临时原版看帖跳转）
  let _isTempNativePostInit = false;
  try {
    _isTempNativePostInit = Boolean(sessionStorage.getItem(LS.TEMP_NATIVE_PID) && /^\/post-\d+/.test(location.pathname));
  } catch (_) {}
  if (safeGetLs(LS.ENABLED) !== "0" && isBrowsePath(location.pathname) && window.self === window.top && !_isTempNativePostInit) {
    const preStyle = document.createElement("style");
    preStyle.id = "nsc-preflash-guard";
    preStyle.textContent = `
      html.nsc-prehide body > section#nsk-frame,
      html.nsc-prehide footer,
      html.nsc-prehide #fast-nav-button-group {
        opacity: 0 !important;
        pointer-events: none !important;
      }
    `;
    document.documentElement.classList.add("nsc-prehide");
    (document.head || document.documentElement).appendChild(preStyle);
    setTimeout(() => {
      if (document.documentElement.classList.contains("nsc-prehide") && !document.getElementById("nsc-app-shell")) {
        document.documentElement.classList.remove("nsc-prehide");
      }
    }, 4500);
  }

  // 在隐藏 iframe 中用于提取动态渲染数据时不运行外层外壳；若为个人中心同源换肤 iframe，则在 document-start 预设防闪屏隐藏
  if (window.self !== window.top) {
    try {
      if (window.frameElement && window.frameElement.classList && window.frameElement.classList.contains("nsc-hub-iframe")) {
        const iframePre = document.createElement("style");
        iframePre.id = "nsc-hub-iframe-prehide";
        iframePre.textContent = `
          header, footer, #nsk-right-panel-container, #fast-nav-button-group, #nsc-app-shell { display: none !important; }
          html, body { background: transparent !important; }
          body > section#nsk-frame { opacity: 0 !important; }
        `;
        (document.head || document.documentElement).appendChild(iframePre);
      }
    } catch (_) {}
    return;
  }

  const svgIcon = (body, vb = "0 0 24 24", sw = 1.75, fill = "none", attrs = "") =>
    `<svg${attrs ? ` ${attrs}` : ""} viewBox="${vb}" fill="${fill}" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

  const _SVG_HEART_BODY = `<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/>`;
  const _SVG_PIN_BODY = `<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>`;
  const _SVG_CHEVRON_UP_BODY = `<polyline points="18 15 12 9 6 15"/>`;
  const _SVG_CHEVRON_DOWN_BODY = `<polyline points="6 9 12 15 18 9"/>`;
  const _SVG_LOCK_BODY = `<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>`;

  const ICONS = Object.freeze({
    home: svgIcon(`<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>`),
    history: svgIcon(`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`),
    daily: svgIcon(`<path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>`),
    tech: svgIcon(`<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>`),
    info: svgIcon(`<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>`),
    review: svgIcon(`<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>`),
    trade: svgIcon(`<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/>`),
    carpool: svgIcon(`<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`),
    promotion: svgIcon(`<path d="M3 11l18-5v12L3 13v-2z"/><path d="M11 14v5a2 2 0 0 1-4 0v-4"/>`),
    life: svgIcon(_SVG_HEART_BODY),
    dev: svgIcon(`<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 10l3 2-3 2"/><line x1="12" y1="14" x2="17" y2="14"/>`),
    photo: svgIcon(`<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>`),
    expose: svgIcon(`<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>`),
    inside: svgIcon(_SVG_LOCK_BODY),
    lock: svgIcon(_SVG_LOCK_BODY),
    sandbox: svgIcon(`<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/>`),
    eye: svgIcon(`<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`),
    eyeOff: svgIcon(`<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`),
    award: svgIcon(`<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>`),
    atMe: svgIcon(`<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>`),
    replyMe: svgIcon(`<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>`),
    pm: svgIcon(`<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>`),
    quote: svgIcon(`<path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.2-4 5"/><path d="M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.2-4 5"/>`),
    like: svgIcon(`<path d="M7 10v10"/><path d="M14 9V5.5a2.5 2.5 0 0 0-2.5-2.5l-4 7v10h9.4a2 2 0 0 0 2-1.6l1.3-6.5A2 2 0 0 0 18.2 9H14z"/>`),
    dislike: svgIcon(`<path d="M17 14V4"/><path d="M10 15v3.5a2.5 2.5 0 0 0 2.5 2.5l4-7V4H7.1a2 2 0 0 0-2 1.6l-1.3 6.5A2 2 0 0 0 5.8 15H10z"/>`),
    leg: svgIcon(`<path d="M15.5 14.5c2.7-2.7 3.9-6.6 1.6-8.9-2.3-2.3-6.2-1.1-8.9 1.6-1.9 1.9-2.4 4.5-1.5 6.3l-2.9 2.9a1.8 1.8 0 0 0-.4 2.1 1.8 1.8 0 0 0 2.1.4l2.9-2.9c1.8.9 4.4.4 7.1-1.5z"/><circle cx="3.8" cy="18.2" r="1.1"/><circle cx="5.8" cy="20.2" r="1.1"/>`),
    pin: svgIcon(_SVG_PIN_BODY),
    reply: svgIcon(`<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>`),
    sun: svgIcon(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>`),
    dusk: svgIcon(`<path d="M12 10a4 4 0 0 0-4 4h8a4 4 0 0 0-4-4Z"/><path d="M2 18h20"/><path d="M5 21h14"/><path d="M12 3v3"/><path d="m5.6 7.6 2.1 2.1"/><path d="m18.4 7.6-2.1 2.1"/>`),
    moon: svgIcon(`<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>`),
    ruling: svgIcon(`<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>`),
    partner: svgIcon(`<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>`),
    links: svgIcon(`<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`),
    bell: svgIcon(`<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`),
    trash: svgIcon(`<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>`),
    edit: svgIcon(`<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>`),
    bookmark: svgIcon(`<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>`),
    opOnly: svgIcon(`<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`),
    layers: svgIcon(`<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`),
    copy: svgIcon(`<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`),
    check: svgIcon(`<polyline points="20 6 9 17 4 12"/>`),
    update: svgIcon(`<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>`),
    stardust: svgIcon(`<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="9.5" ry="3.7" transform="rotate(-24 12 12)"/><circle cx="18.6" cy="6.2" r="1" fill="currentColor" stroke="none"/><circle cx="5.8" cy="17.8" r="0.9" fill="currentColor" stroke="none"/>`),
    refresh: svgIcon(`<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>`),
    sliders: svgIcon(`<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>`),
    palette: svgIcon(`<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>`),
    up: svgIcon(_SVG_CHEVRON_UP_BODY),
    down: svgIcon(_SVG_CHEVRON_DOWN_BODY),
    undo: svgIcon(`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`),
    redo: svgIcon(`<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`),
    screenDefault: svgIcon(`<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>`),
    screenMedium: svgIcon(`<rect x="5" y="3" width="14" height="18" rx="2"/><polyline points="9 9 12 6 15 9"/><polyline points="9 15 12 18 15 15"/>`),
    screenWide: svgIcon(`<rect x="2" y="5" width="20" height="14" rx="2"/><polyline points="8 9 5 12 8 15"/><polyline points="16 9 19 12 16 15"/>`),
    sidebarNav: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="5.5" y1="9" x2="6.8" y2="9"/><line x1="5.5" y1="12" x2="6.8" y2="12"/><line x1="5.5" y1="15" x2="6.8" y2="15"/>`),
    sidebarList: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="12.5" x2="16" y2="12.5"/><line x1="8" y1="16" x2="13" y2="16"/>`),
    sidebarRight: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2.5"/><line x1="15" y1="4" x2="15" y2="20"/><line x1="17.2" y1="9.5" x2="18.5" y2="9.5"/><line x1="17.2" y1="13" x2="18.5" y2="13"/>`),
    eraser: svgIcon(`<path d="M7 21h10"/><path d="M5.5 13.5l8-8a2.1 2.1 0 0 1 3 0l3 3a2.1 2.1 0 0 1 0 3l-6.5 6.5a2 2 0 0 1-1.4.6H7.2a2 2 0 0 1-1.4-.6l-1.3-1.3a2.1 2.1 0 0 1 0-3z"/><path d="M10.5 8.5l5 5"/>`),
    bold: svgIcon(`<path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/>`),
    italic: svgIcon(`<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>`),
    strike: svgIcon(`<path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><line x1="4" y1="12" x2="20" y2="12"/>`),
    heading: svgIcon(`<path d="M6 4v16"/><path d="M18 4v16"/><path d="M6 12h12"/>`),
    listUl: svgIcon(`<line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="5" cy="6" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="18" r="1" fill="currentColor"/>`),
    listOl: svgIcon(`<line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>`),
    codeInline: svgIcon(`<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="13.5" y1="5" x2="10.5" y2="19"/>`),
    codeBlock: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="9 9 6.5 12 9 15"/><polyline points="15 9 17.5 12 15 15"/>`),
    terminal: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7 9 10.5 12 7 15"/><line x1="12.5" y1="15" x2="17" y2="15"/>`),
    table: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="12" y1="4" x2="12" y2="20"/>`),
    hr: svgIcon(`<line x1="4" y1="12" x2="8" y2="12"/><circle cx="12" cy="12" r="1" fill="currentColor"/><line x1="16" y1="12" x2="20" y2="12"/>`),
    tip: svgIcon(`<path d="M9 18h6"/><path d="M10 21h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>`),
    note: svgIcon(`<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.8" fill="currentColor"/>`),
    details: svgIcon(`<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="9 13 12 16 15 13"/>`),
    tabs: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="4" x2="9" y2="9"/><line x1="15" y1="4" x2="15" y2="9"/>`),
    imgHost: svgIcon(`<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>`),
    tools: svgIcon(`<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`),
    insert: svgIcon(`<path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 19h14"/>`),
    zoomIn: svgIcon(`<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>`),
    minus: svgIcon(`<line x1="6" y1="12" x2="18" y2="12"/>`),
    plus: svgIcon(`<line x1="12" y1="6" x2="12" y2="18"/><line x1="6" y1="12" x2="18" y2="12"/>`),
    pinSolid: svgIcon(_SVG_PIN_BODY, "0 0 24 24", 1.4, "currentColor"),
    imgLink: svgIcon(`<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="M4 17l4.5-4.5a1.5 1.5 0 0 1 2.1 0L13 15"/><path d="M14 14l2-2a2 2 0 0 1 2.8 2.8l-1.8 1.8"/>`),
    arrowLeft: svgIcon(`<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>`),
    chevronLeft: svgIcon(`<polyline points="15 18 9 12 15 6"/>`),
    chevronRight: svgIcon(`<polyline points="9 18 15 12 9 6"/>`),
    chevronDown: svgIcon(_SVG_CHEVRON_DOWN_BODY),
    chevronUp: svgIcon(_SVG_CHEVRON_UP_BODY),
    share: svgIcon(`<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>`),
    close: svgIcon(`<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`),
    doorOut: svgIcon(`<path d="M11 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h6M10 12h10m-4-4 4 4-4 4"/>`, "0 0 24 24", 1.75, "none", `aria-hidden="true"`),
    doorIn: svgIcon(`<path d="M13 4h6a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-6M4 12h11m-4-4 4 4-4 4"/>`, "0 0 24 24", 1.75, "none", `aria-hidden="true"`),
    external: svgIcon(`<path d="M19 13.5v5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/><path d="M13.5 3.5h7v7m0-7L10 14"/>`, "0 0 24 24", 1.75, "none", `aria-hidden="true"`),
    shieldCheck: svgIcon(`<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>`),
    key: svgIcon(`<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>`),
    puzzle: svgIcon(`<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>`),
    bolt: svgIcon(`<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`),
    heart: svgIcon(_SVG_HEART_BODY),
    search: svgIcon(`<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>`),
    userFollow: svgIcon(`<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>`),
    userFollowing: svgIcon(`<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>`),
    shieldOff: svgIcon(`<circle cx="12" cy="12" r="9"/><line x1="5.64" y1="5.64" x2="18.36" y2="18.36"/>`),
    flame: svgIcon(`<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>`),
    checkin: svgIcon(`<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/>`),
  });

  const DHJ_STICKER_BASE_URL = "https://img.170705.xyz/images/小黄鸡/";

  const STICKER_GROUPS = [
    {
      id: "ac",
      label: "AC娘",
      files: Array.from({ length: 54 }, (_, i) => `${String(i + 1).padStart(2, "0")}.png`),
    },
    {
      id: "yct",
      label: "洋葱头",
      files: Array.from({ length: 22 }, (_, i) => `${String(i + 1).padStart(3, "0")}.gif`),
    },
    {
      id: "xhj",
      label: "小黄鸡",
      files: [
        "001.png","002.png","003.png","004.gif","005.png","006.png","007.png","008.gif",
        "009.gif","010.gif","011.png","012.gif","013.gif","014.gif","015.gif","016.gif",
        "017.gif","018.gif","019.gif","020.gif","021.gif","022.png","023.gif","024.png",
        "025.png","026.gif","027.gif","028.gif","029.gif","030.gif","031.png","032.png",
      ],
    },
    {
      id: "dhj",
      label: "大黄鸡",
      items: [
        "277cced07e1d05765b748c6a5f5306d1f45aef78.png",
        "8942007840d9065f348ab7cab42788472ae222e2.png",
        "8922a3522ab0c3a91ec24cb3ac1b84c01abbf7a3.png",
        "7bfedad02f73a99bc0f61a4e5c78c6dc90c841e6.png",
        "6491c2c8ac1c2220eb6b9d74ebb7c36a435a65b2.png",
        "302d58ea482bd24ca5479e31c8df2385241b2d0c.png",
        "6d62afbc7e3b1a288b027443b2f3a42025547bc8.png",
        "061303073309eb217f07def2e75e198924e1bfdd.png",
        "4acd06f0f6c6a38ec97da9a2a4ef0c7f23202f4e.png",
        "1e58263febdbb9f8656a2a3a32fe6abd169f71db.png",
        "91e251f7a2c77b7c5a244546a4e0ece7409f3d52.png",
        "a6a9f167f981f3fd8dab62a70dd3c5d2f9ace61c.png",
        "4f0a93b28fb6894ddbeacb3ac766f7a76d8d0143.png",
        "66db46f1e6fe9d6ddecb65e445517ce9b23fe75a.png",
        "961ba9e9cc30333b7233076a91a4500340251eb7.png",
        "29b1a922e372f4a9c9eb02faa2db1167602ddd3d.png",
        "6a092b14a7d07c2b6b829cd5c03a7f12fbfc4ada.png",
        "1f06bab59a710c26f232504102deb8d27ca4a820.png",
        "4bc46027fc45b077b0c5b5451a29ee39ebb5d5f0.png",
        "0c930a5afd7c5a0c055244234dbe1bc409ae1246.png",
        "16cd6978352252abaf67b55360cc330836a0aa50.png",
        "089b280c75ac4bdfc2987d5b5cef373005f1e51b.png",
        "6c691010aa9e72d359f0b598ea666ecf01991745.png",
        "3fa2e4e7947cc443ec4c1dd4f3d46b1b1843ee68.png",
        "51c8aa73d10bf4e7e2ceaecf48ca39690f0a26c2.png",
        "9bd40cbacf5bd56e03e486a8422e5699156e3cb1.png",
        "3d3704d8dd88103208d26379b8d510bbdefb2d64.png",
        "5da3449aeb84ee3691b41f9bb53030ef28edab4c.png",
        "71f9c4088b7cfe58a506561d6929fd9d9d22361e.png",
        "984461659a522becce17d64a040dcf09bf0e0c8e.png",
        "a10b976a546cf4d0b459b2afb244701f2c964b1d.png",
        "32bf748b5a58e8f8506a1ca1c0126e9be2905507.png",
        "66e8e7030e99420028cde81893fbeacea2eb203c.png",
        "8d1929340c6e71d5d8343b963bdb43cce6db7f15.png",
        "728f0df472d39170a8ace92f7c1007abaf90195c.png",
        "9199cdbb312e93d24b3d63956afd7a68704159d9.png",
        "49972ea950d7c3716a3c77f38cf0464a5990e41b.png",
        "35a4e61d5c49459f4e4f89ea456f5f5ae4856b20.png",
        "509bc98b1d34bf888ad1fe898a991efdb351368c.png",
        "29009f93dc5d5c3261ff312ebc2f6a971ad31410.png",
        "601f1fef2060ff66dac0e197fdaf4c4af4c045d7.png",
        "6d0aa3d6a12fe6b279eec5d822b94b0d421eb208.png",
        "492e74656b09348b5bc29299ece4ff2ad0da060f.png",
        "6a1167eaad2970442d5b1f7e9969a51c9a43b729.png",
        "6bbb1ee8f5dc3c89be622c444a76d97569e2238b.png",
        "158485cb10326c91b4080f74f3be12eeac42ecdf.png",
        "402964d7035a5b241005e15d731cbe14a805a22f.png",
        "8c455c8f0bb9d25c85c3936c00bd2e69d7bb4de2.png",
        "9245b24826a962e8f17d2355554b56556697c4bd.png",
        "7504b2acce7833862dfa10dde8eb5442a906aa6c.png",
        "8e2ab5152298c9db692e393f2d6372ab4dc661b7.png",
        "28dae54bbde8906b45f7abbbba980c6bbcc69ee1.png",
        "3197d24d55ab23e3152972286244a60d7d4a10f5.png",
        "68f22a92cde76cd4f4dc37da6ad460941352bb73.png",
        "269cbeeb05fc9213ddecc0b115cde9708b69635b.png",
        "955fd74a0b9afebd3b0b8f780210d72db7f1e8dd.png",
        "63a7e5a227418b4110f1b0969ce72c445584cb4f.png",
        "8151394579c17930e932bc6a68fb62b1709096c6.png",
        "97989dc7e15cfffdebcc03d87e30d784d539a110.png",
        "4b4351f9654585efea510fd60a7686fec2d0a0e0.png",
        "528482a80d11566c8e10b20269ace899c9269f1a.png",
        "a9245bd0b7cbf5b98db14d9713dd151b72c4a6e8.png",
        "8d2bf9745ffa0c64ec69356dbe0cb1bebf6260e8.png",
        "232f91f7f945e2913a3f4005ad1c161d3eff2ef8.png",
        "321e6870fffbe26cef920d0cfaf7a85cd67dc52d.png",
        "026830b7f58f1c9d99c34fb5e42390764806f434.png",
        "8bf5160f14829aeec0b4d9b00a00c71c8775fce4.png",
        "038272b47bf108d53f5c9202161563bc57183974.png",
        "1c1f65da995f9a987d9dd5f05a700cc26a0e844e.png",
        "17c4a561a9d573da39a9b5b1cc7bdbd7f3f7bf26.png",
        "8698f388938b1d2bb2677dffeddace3223e2510a.png",
        "1719d841cd13d1953a355a485eaa8b8dd550d0ea.png",
        "7356426a09683649b398c2b2c1e10468c390ca4d.png",
        "759b5740faa0d3260168252bcb2c5474d3d827b1.png",
        "2540e1d6655725504d889dd7a1c13a33c519df71.png",
        "972d088bdce954cfad33c234c41ee6dd9e03d949.png",
        "6a57845026aea7b1c7715c9363f46c3b73d5837e.png",
        "56d4c0bdfc8db55d087245f15a227faf92a66b7e.png",
        "57d3dc565cd594c9aaa181850c8723858f7ebbae.png",
        "3e6725ee60c8673672aa85c5859801e32acee230.png",
        "4240b243ee5ca3d2150ffa1663be9bcd340e902e.png",
        "7b5dc636a6e91687c422b2652209bae33480beaf.png",
        "024e23bfe7d16884a065b3f133b66eb820da4c95.png",
        "1938228c2cb20dec8ea01b9f2dba11dc1d89b4d0.png",
        "5272c666251a53708a1e3c33e105a7bd060bb662.png",
        "5c4afb1728dd6deaa729ffcc62d9b262cec2cc54.png",
        "48a3d1040cec762560d09140147e5fea64683c0b.png",
        "1bd6c4cd0279732cae1b32577655f881db7fdae6.png",
        "41eab813c602e520831f794c333edc9dd2c92030.png",
        "7f91006adf198144d64c16898e1824846a3e7af1.png",
        "910af637d7ce340114381a07b5c81ff27c24a483.png",
        "8dcd4fb63cf48fdaf1ae3be48dd5620c58ecbd14.png",
        "4cc1549c89bd2ec7cdf7cf7a17970a6f85031c64.png",
        "73025f7c1af7b4a3375f806bfe3f0766106f9765.png",
        "57ed5327a28b818b4d962f6de25c0ae05e80bf02.png",
        "9959f2f75e70e5ddc71635a48d1fc2bb4462ff90.png",
        "9105400cebbf84bafb32fb52e6e2ff78b0cefbb7.png",
        "57418f1ade9c5089bc301cb532367b45768cdb02.png",
        "57d21c8dee4ca6448f0efad9a949411f76f4fda9.png",
        "e73d7303364e9879e7d816a1629ba319540ec3c4.png",
        "bd9e7a3125e5f1bf3f4929c9bd24a55e7dd821ee.png",
        "cba7095e869dce3f40c02ebc924a788fa840ae1b.png",
        "f23de1f8a5fe312002244caa82e02a27b1368819.png",
        "acf3ba8632467f8db6d70ab4b5e9a8d88570dee5.png",
        "ac3d94c6741167d7da9991a3392e95236acfe13f.png",
        "ec32a59e16306740e7279a3bb346f87f7347c8bd.png",
        "fabb102fb8023f9288b2b4d434de44651d3f00d6.png",
        "ebb9506ded00be4188375fb96804e19f88ffd813.png",
        "fe30ccc6d0b5a3aa491f50b81e009f2035fa0688.png",
        "d682b617866284e857e8bff3567c920089e79160.png",
        "fc494aad7ed815032c81128444c6dbd195243497.png",
        "ba4968997a82f7642743e55e4aefeecf01d847c2.png",
        "d48b29b4de6a6bedaad66ac3bd6c9c61f107a692.png",
        "f630a685b27f95bfaac4d090292152ff551bba71.png",
        "d5b27034053fd52df4e4f5bf3ab7811b6120f4e0.png",
        "de181427cfad795bd6fb610b4bd345b3af4b6568.png",
        "be883af6928bf1a25030615bdcbe9b0f605fad4c.png",
        "b5b5a4e15f8f7c9e5ec6109040bc392c1bfb0756.png",
        "cd0f56b4d5aad6bfa9810f3bd5e2a57e2fb44b40.png",
        "fe5ad62a6e6063a63c25e0b6eb23f8832ef11448.png",
        "fbda158f2874f986974386283873e430c7474c2d.png",
        "e0b08afa4d7b81d2a90bc3d2b555c5f44d44946d.png",
        "b5ee78ea45067a3f0a88c38d1061f83fd2d1ecd2.png",
        "f6ef59b54c84c07c99fb602a9d55c9eb804b1b62.png",
        "e56b7fc1bb790e1410a6004f70210cdd1ac5c76c.png",
        "f00356593227f90718227916723db8dc661e670c.png",
        "c7f42ae4ff3009be5468120f95e41ea45b6e08fb.png",
        "b060c7ba93c1a5ccc834e52255f371cb17b5909f.png",
        "c798c6d27b5270e11f5dc0b1d5143e8d194e009d.png",
        "ce51c09c54a2a0e731f3e9e2d038c1c167122cdc.png",
        "bc09381aabde73649c80ee1d2eba4da2be53ff15.png",
        "aaf4f5249b35c3521fc0744168154406dbd64940.png",
        "b71a68fd0a812d4f0189a18c8e6c53d8ae1b90d7.png",
        "d4937988a3e7b0cf17a21a4205046f5fb7f932c8.png",
        "f5895c372cebf57f59a70cf5743e559357cae560.png",
        "e7a2865e21d7bbf5159528e7b8f8a0837eb2b289.png",
        "d0c06391cf91bf0b239e97323d33e343523721f9.png",
        "aef11f40f2d78271fb98c5a633ae3eab98019b8a.png",
        "ebf63fe73d81eb71b31d8d442eedd4c07c9b4654.png",
        "efcee213288449bd5254f2969e6d23a8cd6892ff.png",
        "ac5fb55e0f9348e7769f16c8309066d08e8ad4ab.png",
        "d9d1302aaeb1e18c2563a94008c669237747d679.png",
        "ae363f2b2f0f49760fafd6f1ad1fb63c6e2db912.png",
        "bdfdb66cbc8f17e68ddb2c01a8009769b4b7cd62.png",
        "aa8f7cb054f9238b31b762eea7cf13c0f4dd3d40.png",
        "c4cd0e4c59392b359a59f9cdf2cb947ffb1a8055.png",
        "d9c3502f408aa0cca51dd1ab1c6b5daab9b98b9f.png",
        "d1855ab8c29ce1996714f65b19494947e6d7aa8a.png",
        "c698d0de09c5b3a4d05372ab4fb203fd8efe2ef8.png",
        "d1f0872d403450b26534b0243c1444902ab94e5c.png",
        "f752a1f9a5ee0f527ef4de37ddae4a729dc9bf5f.png",
        "dcc37136a2c1f0915c22bcd1326462ceb3d72fdd.png",
        "ac61a570afc8e730e8f4343485f4be7d3b2db5f2.png",
        "b81fd53145dcd226a1094e7aacfb46d29ae4cdff.png",
        "b1983a120028798d2a4013960387407cfd69eb1a.png",
        "f2beb67a1360e2f0de01df26f4f2fa1d56b81d61.png",
        "fb0e236db6c0d6f2a447d5b04bd906c5fc6b0ed2.png",
        "f0968b13031c5a2a3adb31190ff9732e80d142c7.png",
        "c805fe5e84a10deaadc9a32c5c6c6db83decbcbd.png",
        "b13a9f15517dbe3edc5b48c1988c37dd473ee7f1.png",
        "de6d29e30288206a7f5b5d05fe87639c116933c0.png",
        "f9c3f01ab7dfbe6b96c0e0e7c186b10161572895.png",
        "c4c51c5df83c16558206a6aaa98f4be4f67c18ef.png",
        "e308deb93e026804cd9dc39373dfe10e8a4e3d4f.png",
        "b2e8e3926ecbad4d1514927532ea6c34a0807871.png",
        "baae13a6cddb495e14ac7b9e497d9afda6b42e7d.png",
        "dc08f081bbf446479938cf2fcbb1675edbf4e0fb.png",
        "c8313a60c5d5adb34c850f0aee9f3e4f0d38481a.png",
        "b829080434b6ea7c183e2df1089279dd99a0bbdd.png",
        "ca34536273973202939e2219904ac80b928090cc.png",
        "ef04ed2f57bc96231e79e7d771911aa0c296847b.png",
        "b88db74db98a69e0b3d69b3ff73bf8110199404c.png",
      ].map((f, i) => ({
        name: `大黄鸡${String(i + 1).padStart(2, "0")}`,
        url: `https://img.170705.xyz/images/小黄鸡/${f}`,
      })),
    },
    {
      id: "emoji",
      label: "Fluent",
      files: Array.from({ length: 49 }, (_, i) => `${String(i).padStart(2, "0")}.png`),
    },
  ];

  const CHANNELS = [
    { id: "home", name: "首页", icon: ICONS.home, path: "/", group: "browse" },
    { id: "history", name: "已读足迹", icon: ICONS.history, path: "__HISTORY__", group: "browse" },
    { id: "award", name: "推荐阅读", icon: ICONS.award, path: "/award", group: "browse" },
    { id: "at-me", name: "@我", icon: ICONS.atMe, path: "__AT_ME__", group: "msg" },
    { id: "reply-me", name: "回复我", icon: ICONS.replyMe, path: "__REPLY_ME__", group: "msg" },
    { id: "pm", name: "私信", icon: ICONS.pm, path: "__PM__", group: "msg" },
    { id: "sys-notice", name: "通知", icon: ICONS.bell, path: "__SYS_NOTICE__", group: "msg" },
    { id: "daily", name: "日常", icon: ICONS.daily, path: "/categories/daily", group: "board" },
    { id: "tech", name: "技术", icon: ICONS.tech, path: "/categories/tech" },
    { id: "info", name: "情报", icon: ICONS.info, path: "/categories/info" },
    { id: "review", name: "测评", icon: ICONS.review, path: "/categories/review" },
    { id: "trade", name: "交易", icon: ICONS.trade, path: "/categories/trade" },
    { id: "carpool", name: "拼车", icon: ICONS.carpool, path: "/categories/carpool" },
    { id: "promotion", name: "推广", icon: ICONS.promotion, path: "/categories/promotion" },
    { id: "life", name: "生活", icon: ICONS.life, path: "/categories/life" },
    { id: "dev", name: "Dev", icon: ICONS.dev, path: "/categories/dev" },
    { id: "photo-share", name: "贴图", icon: ICONS.photo, path: "/categories/photo-share" },
    { id: "expose", name: "曝光", icon: ICONS.expose, path: "/categories/expose" },
    { id: "inside", name: "内版", icon: ICONS.inside, path: "/categories/inside" },
    { id: "sandbox", name: "沙盒", icon: ICONS.sandbox, path: "/categories/sandbox" },
  ];

  const RIGHT_TABS = [
    { id: "hot", name: "热榜" },
    { id: "friends", name: "好友" },
    { id: "fans", name: "粉丝" },
    { id: "blacklist", name: "黑名单" },
  ];

  const PANE_SKIN_SPECS = [
    { id: "nav", label: "导航区", selector: ".nsc-pane-nav", recSize: "360×1080 ~ 450×1440", ratio: "1:3 竖版" },
    { id: "list", label: "帖子区", selector: ".nsc-pane-list", recSize: "600×1200 ~ 720×1440", ratio: "1:2 竖版" },
    { id: "chat", label: "聊天底图", selector: ".nsc-pane-chat", recSize: "1600×1080 ~ 1920×1080", ratio: "16:9 / 3:2 宽幅" },
    { id: "right", label: "个人信息区", selector: ".nsc-pane-right", recSize: "600×1200 ~ 720×1440", ratio: "1:2 竖版" },
  ];


  const state = {
    enabled: safeGetLs(LS.ENABLED) !== "0",
    themeMode: safeGetLs(LS.THEME) || "auto",
    activeChannel: "home",
    sortMode: safeGetLs(LS.SORT) === "post" ? "post" : "reply",
    hotTab: (function () {
      const raw = safeGetLs(LS.HOT_TAB);
      return ["realtime", "daily", "weekly"].includes(raw) ? raw : "realtime";
    })(),
    readMap: loadJson(LS.READ_MAP, {}),
    friends: loadJson(LS.FRIENDS, []),
    removedFriends: new Set(loadJson(LS.REMOVED_FRIENDS, [])),
    blacklist: loadJson(LS.BLACKLIST, []),
    blacklistNameSet: new Set(),
    rightTab: safeGetLs(LS.RIGHT_TAB) || "hot",
    userCache: loadJson(LS.USER_CACHE, {}),
    lastSpeakCache: loadJson(LS.LAST_SPEAK_CACHE, {}),
    postTitleCache: loadJson(LS.POST_TITLE_CACHE, {}),
    signatureCache: {},
    channelData: {},
    hotCache: loadJson(LS.HOT_CACHE, {}),
    hotLoading: false,
    hotError: null,
    followData: { items: [], loading: false, loaded: false, error: null, sortByActive: false },
    fansData: { items: [], loading: false, loaded: false, error: null, sortByActive: false },
    blockListState: { items: [], loading: false, loaded: false, error: null },
    batchQuery: { running: false, done: 0, total: 0, phase: "", cooling: false, auto: false, scopeKey: "", stopRequested: false },
    batchQueryDelayMs: (function () {
      const raw = safeGetLs(LS.BATCH_QUERY_DELAY, "");
      const n = Number(raw);
      if ([100, 250, 500].includes(n)) return n;
      if (n === 180) return 100;
      if (n === 350) return 250;
      if (n === 650) return 500;
      return 100;
    })(),
    removedFans: new Set(),
    searchKeyword: "",
    listSearchMode: "post",
    searchScope: "board",
    searchHistory: loadJson(LS.SEARCH_HISTORY, []),
    searchSession: {
      active: false,
      kind: "post",
      scope: "all",
      query: "",
      sortBy: "reply",
      items: [],
      userItems: [],
      page: 0,
      noMore: false,
      loading: false,
      error: null,
      fromCache: false,
    },
    headCollapsed: safeGetLs(LS.HEAD_COLLAPSED) === "1",
    readFilterMode: "all",
    boardUnreadTopChannel: "",
    _unreadBtnRefreshing: "",
    _latestBtnRefreshing: "",
    lastBrowseChannel: "home",
    currentPostId: null,
    currentPostUrl: null,
    nativePostId: null,
    nativeDomPath: "",
    _internalRouteSync: false,
    opAuthor: "",
    currentUser: "",
    currentUserId: 0,
    totalMessageUnread: null,
    messageCountGeneration: null,
    unassignedMessageUnread: 0,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    unreadLoaded: false,
    nickPrivacy: (function () {
      const raw = safeGetLs(LS.NICK_PRIVACY);
      if (raw === "2" || raw === "name") return "name";
      if (raw === "1" || raw === "all") return "all";
      return false;
    })(),
    readNotifs: loadJson(LS.READ_NOTIFS, {}),
    notifData: {
      "at-me": { items: [], loading: false, loaded: false, error: null },
      "reply-me": { items: [], loading: false, loaded: false, error: null },
    },
    pmList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null },
    sysNoticeList: { items: [], unreadMsgIds: [], loading: false, loaded: false, error: null },
    sysNoticeFilter: (function () {
      const raw = safeGetLs(LS.SYS_NOTICE_FILTER, "all") || "all";
      return raw === "upvote" || raw === "reward" ? "feed" : raw;
    })(),
    notifFilterReadOnly: false,
    _sessionReadAnchorKeys: new Set(),
    rulePosts: loadJson(LS.RULE_POSTS, []),
    ruleBannerOpen: false,
    autoNativeOnDoubleCollapse: safeGetLs(LS.AUTO_NATIVE_ON_COLLAPSE) === "1",
    rightPanelMode: safeGetLs(LS.RIGHT_PANEL_MODE) || "social",
    restockWatch: loadJson(LS.RESTOCK_WATCH, { merchants: [], products: [], onlyInStock: true }),
    seekMailKey: "",
    uiPresets: loadJson(LS.UI_PRESETS, {
      levelStyle: "card",
      levelCustom: { radius: 10, align: "center", showIcon: true, topBar: true, barStyle: "solid" },
      feedStyle: "minimal",
      feedLayout: "grid",
      boardLayout: "center",
      sysNoticeTitleColor: "text",
      sysNoticeTitleCustomColor: "#007aff",
      navTuning: {
        enabled: false,
        presetId: "default",
        browseFg: "#007aff",
        browseActive: "#1f6feb",
        msgFg: "#db2777",
        msgActive: "#f45b9a",
        boardFg: "#5856d6",
        boardActive: "#007aff",
        adminFg: "#8b7355",
        unreadDotColor: "auto",
        unreadDotCustom: "#38bdf8",
      },
      customTheme: {
        enabled: false,
        baseScheme: "light",
        bg: "#f5f5f7",
        cardBg: "#ffffff",
        text: "#1d1d1f",
        accent: "#007aff",
        selfBg: "#007aff",
        selfText: "#ffffff",
        codeBg: "#f1f5f9",
        codeText: "#1e293b",
      },
    }),
    cardShops: loadJson(LS.CARD_SHOPS, [
      { name: "NodeSeek 交易版", url: "https://www.nodeseek.com/categories/trade", group: "common", pinned: false },
    ]),
    activePmPeer: null,
    pmMessages: [],
    selectedNotifKey: "",
    onlyOp: false,
    onlyMember: "",
    threadsCollapsed: false,
    members: [],
    shellBuilt: false,
    chatViewSeq: 0,
    currentRoom: null,
    loadedPages: new Set(),
    loadingNextPage: false,
    loadingPrevPage: false,
    collectedSet: new Set(loadJson(LS.COLLECTIONS, [])),
    collectionsLoaded: false,
    hubTab: "notif",
    hubNotifSub: "reply-me",
    _lastRenderedHubTab: "",
    _hubFansMode: "fans",
    _hubFansSortByActive: false,
    _settingAutoSection: "",
    hubCreditView: "list",
    hubStardustView: "list",
    workbenchSection: "theme",
    paneSkins: loadJson(LS.PANE_SKINS, {}),
    paneCollapsed: loadJson(LS.PANE_COLLAPSED, { nav: false, list: false, right: false }),
    composerPrefs: loadJson(LS.COMPOSER_PREFS, { pinned: false, size: "md" }),
    baseOrbPos: loadJson(LS.BASE_ORB_POS, { right: 20, bottom: 136 }),
    baseOrbVisible: safeGetLs(LS.BASE_ORB_VISIBLE) !== "0",
    baseOrbAppearance: loadJson(LS.BASE_ORB_APPEARANCE, { mode: "icon", uid: "", url: "" }),
    disabledEnhancers: new Set(loadJson(LS.DISABLED_ENHANCERS, [])),
    disabledPlugins: new Set(loadJson(LS.DISABLED_PLUGINS, [])),
    userPlugins: [],
    runtimeUserPlugins: [],
    navConfig: loadJson(LS.NAV_CONFIG, { order: [], hidden: [] }),
    rightConfig: loadJson(LS.RIGHT_CONFIG, { order: [], hidden: [] }),
    chatPrefs: loadJson(LS.CHAT_PREFS, { lineHeight: 1.55, msgGap: 12, imgMaxW: 480, imgMaxH: 320 }),
    customStickers: loadJson(LS.CUSTOM_STICKERS, []),
    remoteDhjStickers: loadJson(LS.REMOTE_DHJ_STICKERS, null),
    dhjSyncStatus: { syncing: false, text: "", error: "", lastResult: null },
    customStyleNotes: loadJson(LS.CUSTOM_STYLE_NOTES, null),
    jumpLinkMode: safeGetLs(LS.JUMP_MODE) || "modal",
    rulingAutoQuery: safeGetLs(LS.RULING_AUTO) !== "0",
    rulingCache: loadJson(LS.RULING_CACHE, {}),
    seekViewerCache: loadJson(LS.SEEK_VIEWER_CACHE, { username: "", uid: "" }),
    nodeImagePageSize: (function () {
      let raw = safeGetLs(LS.NODEIMAGE_PAGE_SIZE, "");
      let fromLegacyUndef = false;
      if (!raw) {
        const legacyUndef = safeGetLs("undefined", "");
        if (["6", "9", "12", "7", "11", "17"].includes(legacyUndef)) {
          raw = legacyUndef;
          fromLegacyUndef = true;
          try {
            localStorage.removeItem("undefined");
          } catch (_) {}
        }
      }
      const legacyMap = { 6: 7, 9: 11, 12: 17, 50: 7 };
      const parsed = Number(raw);
      const mapped = legacyMap[parsed] || ([7, 11, 17].includes(parsed) ? parsed : 7);
      if (raw && (legacyMap[parsed] || fromLegacyUndef)) {
        if (typeof safeSetLs === "function") safeSetLs(LS.NODEIMAGE_PAGE_SIZE, String(mapped));
        else {
          try { localStorage.setItem(LS.NODEIMAGE_PAGE_SIZE, String(mapped)); } catch (_) {}
        }
      }
      return mapped;
    })(),
    registry: {
      themes: [],
      hubTabs: [],
      hubSubViews: Object.create(null),
      bubbleEnhancers: [],
      userActions: [],
      navItems: [],
    },
    autoCheckin: safeGetLs(LS.AUTO_CHECKIN) === "1",
    autoCheckinMode: safeGetLs(LS.AUTO_CHECKIN_MODE) || "fixed",
    autoCheckinDate: safeGetLs(LS.AUTO_CHECKIN_DATE) || "",
    checkinToday: loadJson(LS.CHECKIN_TODAY, { date: "", gain: null, current: null, mode: "" }),
    _autoCheckinAttempted: false,
    updateInfo: {
      current: (typeof GM_info !== "undefined" && GM_info.script && GM_info.script.version) || "7.29.59",
      latest: "",
      installUrl: "",
      hasUpdate: false,
      checking: false,
      error: "",
      justChecked: false,
    },
    hubData: {
      posts: { items: [], page: 0, loading: false, noMore: false, error: null },
      comments: { items: [], page: 0, loading: false, noMore: false, error: null },
      collections: { items: [], page: 0, loading: false, noMore: false, error: null },
      credit: { items: [], page: 0, loading: false, noMore: false, error: null },
      stardust: { items: [], cursor: null, mode: "recv", loading: false, noMore: false, error: null },
      progress: { data: null, loading: false, error: null },
      board: { items: [], page: 0, loading: false, noMore: false, error: null },
      checkinResult: null,
      checkinLoading: false,
    },
  };
