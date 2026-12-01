// ==UserScript==
// @name         SeekChat
// @namespace    https://www.nodeseek.com/
// @version      7.23.0
// @description  将 NodeSeek 重构为零依赖 macOS 四栏群聊工作台：频道瀑布流、居中楼中楼、消息中心、热榜社交、星辰与投票卡片及个人中心悬浮窗。
// @author       80hou
// @match        https://www.nodeseek.com/*
// @match        https://nodeseek.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_info
// @grant        GM_openInTab
// @grant        unsafeWindow
// @connect      api.nodeimage.com
// @connect      nodeimage.com
// @connect      www.nodeimage.com
// @connect      cdn.nodeimage.com
// @connect      raw.githubusercontent.com
// @connect      api.github.com
// @connect      github.com
// @connect      api.xxboxx.de
// @connect      nodeseek-rulings.898252.xyz
// @connect      seek.li
// @updateURL    https://raw.githubusercontent.com/suifeng2026/SeekChat/main/dist/nodeseek-chat-ui.meta.js
// @downloadURL  https://raw.githubusercontent.com/suifeng2026/SeekChat/main/dist/nodeseek-chat-ui.user.js
// ==/UserScript==

(function () {
  "use strict";

  // ==========================================================================
  // Module: 01-config-icons.js
  // ==========================================================================
  const LS = {
    ENABLED: "nsc_v7_enabled",
    THEME: "nsc_v7_theme",
    ACTIVE_CHANNEL: "nsc_v7_channel",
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
    CUSTOM_STYLE_NOTES: "nsc_v7_custom_style_notes",
    JUMP_MODE: "nsc_v7_jump_mode",
    RULING_AUTO: "nsc_v7_ruling_auto",
    RULING_CACHE: "nsc_v7_ruling_cache",
    SEEK_VIEWER_CACHE: "nsc_v7_seek_viewer_cache",
    PANE_COLLAPSED: "nsc_v7_pane_collapsed",
    COMPOSER_PREFS: "nsc_v7_composer_prefs",
    BASE_ORB_POS: "nsc_v7_base_orb_pos",
    BASE_ORB_VISIBLE: "nsc_v7_base_orb_visible",
    DISABLED_ENHANCERS: "nsc_v7_disabled_enhancers",
    SYS_NOTICE_FILTER: "nsc_v7_sys_notice_filter",
    AUTO_NATIVE_ON_COLLAPSE: "nsc_v7_auto_native_collapse",
    RIGHT_PANEL_MODE: "nsc_v7_right_panel_mode",
    RESTOCK_API_URL: "nsc_v7_restock_api_url",
    CARD_SHOPS: "nsc_v7_card_shops",
  };

  function isBrowsePath(pathname) {
    const p = String(pathname || location.pathname);
    return p === "/" || /^\/page-\d+/.test(p) || /^\/categories\//.test(p) || /^\/post-\d+/.test(p);
  }

  // 防闪屏：document-start 阶段预先隐藏原生 #nsk-frame（排除双收缩临时原版看帖跳转）
  let _isTempNativePostInit = false;
  try {
    _isTempNativePostInit = Boolean(sessionStorage.getItem("nsc_temp_native_pid") && /^\/post-\d+/.test(location.pathname));
  } catch (_) {}
  if (localStorage.getItem(LS.ENABLED) !== "0" && isBrowsePath(location.pathname) && window.self === window.top && !_isTempNativePostInit) {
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

  const ICONS = {
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
    history: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    daily: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/></svg>`,
    tech: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg>`,
    review: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>`,
    trade: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/></svg>`,
    carpool: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    promotion: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 13v-2z"/><path d="M11 14v5a2 2 0 0 1-4 0v-4"/></svg>`,
    life: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    dev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 10l3 2-3 2"/><line x1="12" y1="14" x2="17" y2="14"/></svg>`,
    photo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    expose: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    inside: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    sandbox: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    atMe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>`,
    replyMe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    pm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
    quote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.2-4 5"/><path d="M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4.2-4 5"/></svg>`,
    like: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v10"/><path d="M14 9V5.5a2.5 2.5 0 0 0-2.5-2.5l-4 7v10h9.4a2 2 0 0 0 2-1.6l1.3-6.5A2 2 0 0 0 18.2 9H14z"/></svg>`,
    dislike: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14V4"/><path d="M10 15v3.5a2.5 2.5 0 0 0 2.5 2.5l4-7V4H7.1a2 2 0 0 0-2 1.6l-1.3 6.5A2 2 0 0 0 5.8 15H10z"/></svg>`,
    leg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 14.5c2.7-2.7 3.9-6.6 1.6-8.9-2.3-2.3-6.2-1.1-8.9 1.6-1.9 1.9-2.4 4.5-1.5 6.3l-2.9 2.9a1.8 1.8 0 0 0-.4 2.1 1.8 1.8 0 0 0 2.1.4l2.9-2.9c1.8.9 4.4.4 7.1-1.5z"/><circle cx="3.8" cy="18.2" r="1.1"/><circle cx="5.8" cy="20.2" r="1.1"/></svg>`,
    pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
    reply: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
    dusk: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10a4 4 0 0 0-4 4h8a4 4 0 0 0-4-4Z"/><path d="M2 18h20"/><path d="M5 21h14"/><path d="M12 3v3"/><path d="m5.6 7.6 2.1 2.1"/><path d="m18.4 7.6-2.1 2.1"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    ruling: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    partner: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    links: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    theme: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M6.34 17.66l-1.41 1.41"/><path d="M19.07 4.93l-1.41 1.41"/></svg>`,
    smile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    opOnly: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    update: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    stardust: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="9.5" ry="3.7" transform="rotate(-24 12 12)"/><circle cx="18.6" cy="6.2" r="1" fill="currentColor" stroke="none"/><circle cx="5.8" cy="17.8" r="0.9" fill="currentColor" stroke="none"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
    sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/></svg>`,
    up: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
    down: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,
    redo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>`,
    fullscreen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    eraser: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 21h10"/><path d="M5.5 13.5l8-8a2.1 2.1 0 0 1 3 0l3 3a2.1 2.1 0 0 1 0 3l-6.5 6.5a2 2 0 0 1-1.4.6H7.2a2 2 0 0 1-1.4-.6l-1.3-1.3a2.1 2.1 0 0 1 0-3z"/><path d="M10.5 8.5l5 5"/></svg>`,
    bold: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>`,
    italic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>`,
    strike: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><line x1="4" y1="12" x2="20" y2="12"/></svg>`,
    heading: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v16"/><path d="M18 4v16"/><path d="M6 12h12"/></svg>`,
    listUl: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="5" cy="6" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="18" r="1" fill="currentColor"/></svg>`,
    listOl: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>`,
    codeInline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="13.5" y1="5" x2="10.5" y2="19"/></svg>`,
    codeBlock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="9 9 6.5 12 9 15"/><polyline points="15 9 17.5 12 15 15"/></svg>`,
    terminal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7 9 10.5 12 7 15"/><line x1="12.5" y1="15" x2="17" y2="15"/></svg>`,
    table: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="12" y1="4" x2="12" y2="20"/></svg>`,
    hr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="8" y2="12"/><circle cx="12" cy="12" r="1" fill="currentColor"/><line x1="16" y1="12" x2="20" y2="12"/></svg>`,
    tip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`,
    note: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.8" fill="currentColor"/></svg>`,
    details: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="9 13 12 16 15 13"/></svg>`,
    tabs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="4" x2="9" y2="9"/><line x1="15" y1="4" x2="15" y2="9"/></svg>`,
    imgHost: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    tools: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    insert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 19h14"/></svg>`,
    zoomIn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
    minus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="12" x2="18" y2="12"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="6" x2="12" y2="18"/><line x1="6" y1="12" x2="18" y2="12"/></svg>`,
    pinSolid: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
    imgLink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="M4 17l4.5-4.5a1.5 1.5 0 0 1 2.1 0L13 15"/><path d="M14 14l2-2a2 2 0 0 1 2.8 2.8l-1.8 1.8"/></svg>`,
    chevronLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    server: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><line x1="6" y1="7" x2="6.01" y2="7"/><line x1="6" y1="17" x2="6.01" y2="17"/></svg>`,
    creditCard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
  };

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
    enabled: localStorage.getItem(LS.ENABLED) !== "0",
    themeMode: localStorage.getItem(LS.THEME) || "auto",
    activeChannel: "home",
    sortMode: localStorage.getItem(LS.SORT) || "reply",
    hotTab: localStorage.getItem(LS.HOT_TAB) || "realtime",
    readMap: loadJson(LS.READ_MAP, {}),
    friends: loadJson(LS.FRIENDS, []),
    removedFriends: new Set(loadJson(LS.REMOVED_FRIENDS, [])),
    blacklist: loadJson(LS.BLACKLIST, []),
    blacklistNameSet: new Set(),
    rightTab: localStorage.getItem(LS.RIGHT_TAB) || "hot",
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
    batchQuery: { running: false, done: 0, total: 0, stopRequested: false },
    removedFans: new Set(),
    searchKeyword: "",
    readFilterMode: "all",
    lastBrowseChannel: "home",
    currentPostId: null,
    currentPostUrl: null,
    nativePostId: null,
    opAuthor: "",
    currentUser: "",
    currentUserId: 0,
    totalMessageUnread: 0,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 0 },
    unreadLoaded: false,
    _markingNotif: {},
    readNotifs: loadJson(LS.READ_NOTIFS, {}),
    notifData: {
      "at-me": { items: [], loading: false, loaded: false, error: null },
      "reply-me": { items: [], loading: false, loaded: false, error: null },
    },
    pmList: { items: [], loading: false, loaded: false, error: null },
    sysNoticeList: { items: [], loading: false, loaded: false, error: null },
    sysNoticeFilter: localStorage.getItem(LS.SYS_NOTICE_FILTER) || "all",
    autoNativeOnDoubleCollapse: localStorage.getItem(LS.AUTO_NATIVE_ON_COLLAPSE) === "1",
    rightPanelMode: localStorage.getItem(LS.RIGHT_PANEL_MODE) || "social",
    restockApiUrl: localStorage.getItem(LS.RESTOCK_API_URL) || "",
    restockData: { items: [], loading: false, error: null, ts: 0 },
    cardShops: loadJson(LS.CARD_SHOPS, [
      { name: "NodeSeek 交易版", url: "https://www.nodeseek.com/categories/trade" },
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
    baseOrbVisible: localStorage.getItem(LS.BASE_ORB_VISIBLE) !== "0",
    disabledEnhancers: new Set(loadJson(LS.DISABLED_ENHANCERS, [])),
    navConfig: loadJson(LS.NAV_CONFIG, { order: [], hidden: [] }),
    rightConfig: loadJson(LS.RIGHT_CONFIG, { order: [], hidden: [] }),
    chatPrefs: loadJson(LS.CHAT_PREFS, { lineHeight: 1.55, msgGap: 12, imgMaxW: 480, imgMaxH: 320 }),
    customStickers: loadJson(LS.CUSTOM_STICKERS, []),
    customStyleNotes: loadJson(LS.CUSTOM_STYLE_NOTES, null),
    jumpLinkMode: localStorage.getItem(LS.JUMP_MODE) || "modal",
    rulingAutoQuery: localStorage.getItem(LS.RULING_AUTO) !== "0",
    rulingCache: loadJson(LS.RULING_CACHE, {}),
    seekViewerCache: loadJson(LS.SEEK_VIEWER_CACHE, { username: "", uid: "" }),
    registry: {
      themes: [],
      hubTabs: [],
      hubSubViews: {},
      bubbleEnhancers: [],
      userActions: [],
      navItems: [],
    },
    autoCheckin: localStorage.getItem(LS.AUTO_CHECKIN) === "1",
    autoCheckinMode: localStorage.getItem(LS.AUTO_CHECKIN_MODE) || "fixed",
    autoCheckinDate: localStorage.getItem(LS.AUTO_CHECKIN_DATE) || "",
    checkinToday: loadJson(LS.CHECKIN_TODAY, { date: "", gain: null, current: null, mode: "" }),
    _autoCheckinAttempted: false,
    updateInfo: {
      current: (typeof GM_info !== "undefined" && GM_info.script && GM_info.script.version) || "7.23.0",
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

  // ==========================================================================
  // Module: 02-utils-api.js
  // ==========================================================================
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  const _saveJsonTimers = new Map();
  function scheduleSaveJson(key, val, delayMs = 600) {
    if (_saveJsonTimers.has(key)) clearTimeout(_saveJsonTimers.get(key));
    _saveJsonTimers.set(key, setTimeout(() => {
      _saveJsonTimers.delete(key);
      saveJson(key, val);
    }, delayMs));
  }

  // IndexedDB 轻量持久化存储（用于已读足迹 10000+ 条、空间全量索引、星辰账本缓存）
  let _nscIdbPromise = null;
  function openNscIdb() {
    if (_nscIdbPromise) return _nscIdbPromise;
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    _nscIdbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open("nsc_seekchat_db_v1", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return _nscIdbPromise;
  }

  async function nscIdbGet(key) {
    const db = await openNscIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction("kv", "readonly");
        const req = tx.objectStore("kv").get(String(key));
        req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function nscIdbSet(key, val) {
    const db = await openNscIdb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(val, String(key));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function nscIdbDelete(key) {
    const db = await openNscIdb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").delete(String(key));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function sanitizeMarkdownBeforeSubmit(md) {
    let text = String(md || "");
    if (!text) return "";
    text = text.replace(/\r\n?/g, "\n").replace(/[\u200B-\u200D\uFEFF]/g, "");
    const lines = text.split("\n");
    const out = [];
    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(?:`{3,}|~{3,})\s*$/.test(line)) {
          inFence = false;
        }
        out.push(line.replace(/[ \t]+$/, ""));
        continue;
      }
      if (inFence) {
        out.push(line);
        continue;
      }
      // 保留 Markdown 双空格硬换行，其余行尾多余空白清理
      if (!/  $/.test(line)) {
        line = line.replace(/[ \t]+$/, "");
      }
      // 修正 htmlToMarkdown 可能误转义的常见符号（仅非反斜杠转义场景）
      line = line.replace(/\\([_*~`\[\]])/g, "$1");
      out.push(line);
    }
    if (inFence) {
      out.push(fenceChar.repeat(Math.max(3, fenceLen)));
    }
    let cleaned = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return cleaned;
  }

  function pruneTimedCache(mapObj, maxKeys = 400, keepKeys = 300) {
    if (!mapObj || typeof mapObj !== "object") return;
    const keys = Object.keys(mapObj);
    if (keys.length <= maxKeys) return;
    keys
      .sort((a, b) => ((mapObj[a] && mapObj[a].ts) || 0) - ((mapObj[b] && mapObj[b].ts) || 0))
      .slice(0, keys.length - keepKeys)
      .forEach((k) => delete mapObj[k]);
  }

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function withHiddenIframe(url, { pollMs = 220, timeoutMs = 6000, onPoll } = {}) {
    return new Promise((resolve) => {
      const iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:900px;height:600px;opacity:0;pointer-events:none;border:0;";
      iframe.src = url;
      let done = false;
      let poll = null;
      let timer = null;
      const finish = (res) => {
        if (done) return;
        done = true;
        if (poll) { clearInterval(poll); poll = null; }
        if (timer) { clearTimeout(timer); timer = null; }
        try { iframe.remove(); } catch (_) {}
        resolve(res);
      };
      timer = setTimeout(() => finish(null), timeoutMs);
      iframe.addEventListener("load", () => {
        let attempts = 0;
        poll = setInterval(() => {
          attempts++;
          try {
            const idoc = iframe.contentDocument;
            if (!idoc) return;
            if (typeof onPoll === "function") {
              onPoll(idoc, attempts, finish);
            }
          } catch (_) {}
        }, pollMs);
      });
      document.body.appendChild(iframe);
    });
  }

  async function apiGetJson(url) {
    const resp = await fetch(url, {
      headers: { Accept: "application/json, text/plain, */*" },
      credentials: "include",
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  async function apiPostJson(url, bodyObj) {
    const resp = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: getNodeSeekPostHeaders(),
      body: JSON.stringify(bodyObj || {}),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json.success === false) {
      throw new Error(json.message || `HTTP ${resp.status}`);
    }
    return json;
  }

  async function computeDynamicSign(method, absUrl, bodyText = "") {
    try {
      if (!(window.crypto && window.crypto.subtle)) return "";
      const raw = [
        String(method || "GET").toUpperCase(),
        String(absUrl || ""),
        navigator.userAgent || "",
        String(bodyText || ""),
      ].join("\n\n");
      const digest = await window.crypto.subtle.digest("SHA-1", new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    } catch (_) {
      return "";
    }
  }

  async function signedApiFetchJson(path, { method = "GET", bodyObj = null } = {}) {
    const absUrl = new URL(path, location.origin).href;
    const upperMethod = String(method || "GET").toUpperCase();
    const hasBody = upperMethod !== "GET" && bodyObj !== null && bodyObj !== undefined;
    const bodyText = hasBody ? JSON.stringify(bodyObj) : "";
    const sign = await computeDynamicSign(upperMethod, absUrl, bodyText);
    const headers = upperMethod === "GET"
      ? {
          Accept: "application/json, text/plain, */*",
          "X-Requested-With": "XMLHttpRequest",
          ...(sign ? { "x-dynamic-sign": sign } : {}),
        }
      : {
          ...getNodeSeekPostHeaders(),
          Accept: "application/json, text/plain, */*",
          "X-Requested-With": "XMLHttpRequest",
          ...(sign ? { "x-dynamic-sign": sign } : {}),
        };
    const resp = await fetch(absUrl, {
      method: upperMethod,
      credentials: "include",
      cache: "no-store",
      headers,
      ...(hasBody ? { body: bodyText } : {}),
    });
    const json = await resp.json().catch(() => null);
    if (!resp.ok || !json || json.success === false) {
      const msg = (json && json.message) || (resp.status === 401 ? "请先登录后操作" : `HTTP ${resp.status}`);
      const err = new Error(msg);
      err.status = resp.status;
      throw err;
    }
    return json;
  }

  function genCsrfToken(len = 16) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let out = "";
    for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function parseTempScriptConfig(doc) {
    const el = doc && doc.getElementById("temp-script");
    if (!el || !el.textContent) return null;
    const raw = el.textContent.trim();
    if (!raw) return null;
    try {
      if (raw.startsWith("{")) return JSON.parse(raw);
      const bin = atob(raw);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder("utf-8").decode(bytes));
    } catch (_) {
      return null;
    }
  }

  function extractPostMetaFromTempScript(doc) {
    const map = new Map();
    const cfg = parseTempScriptConfig(doc);
    const comments = cfg && cfg.postData && Array.isArray(cfg.postData.comments) ? cfg.postData.comments : [];
    for (const c of comments) {
      const floorNum = c.floorIndex !== undefined && c.floorIndex !== null ? Number(c.floorIndex) : NaN;
      const floorKey = Number.isFinite(floorNum) ? String(floorNum) : "";
      if (!floorKey) continue;
      map.set(floorKey, {
        commentId: String(c.commentId || c.id || ""),
        likes: Number(c.upvoteCount) || 0,
        legs: Number(c.likeCount) || 0,
        dislikes: Number(c.dislikeCount) || 0,
        pinned: Boolean(c.pined === true || c.pined === 1 || c.pinned === true || c.pinned === 1),
        upvoted: Boolean(c.upvoted),
        liked: Boolean(c.liked),
        disliked: Boolean(c.disliked),
      });
    }
    return map;
  }

  function bindBackdropSafeClose(backdropEl, onClose) {
    if (!backdropEl || typeof onClose !== "function") return;
    let downOnBackdrop = false;
    backdropEl.addEventListener("mousedown", (e) => {
      downOnBackdrop = e.target === backdropEl;
    });
    backdropEl.addEventListener("pointercancel", () => {
      downOnBackdrop = false;
    });
    backdropEl.addEventListener("click", (e) => {
      const shouldClose = downOnBackdrop && e.target === backdropEl;
      downOnBackdrop = false;
      if (shouldClose) onClose(e);
    });
  }

  function extractPostRankFromDoc(doc) {
    if (!doc) return 0;
    const cfg = parseTempScriptConfig(doc);
    const rawRank = cfg?.postData?.rank ?? cfg?.postData?.readRank ?? cfg?.postData?.readLevel;
    if (rawRank !== undefined && rawRank !== null && rawRank !== "") {
      const n = Number(rawRank);
      if (Number.isInteger(n) && ((n >= 0 && n <= 6) || n === 255)) {
        return n;
      }
    }
    const titleWrap = doc.querySelector && doc.querySelector(".nsk-post .post-title");
    if (titleWrap) {
      const candidates = [];
      titleWrap.querySelectorAll('span, [class*="lock"], [class*="rank"], [class*="badge"]').forEach((el) => {
        const t = (el.textContent || "").trim();
        if (t) candidates.push(t);
      });
      for (const node of Array.from(titleWrap.childNodes || [])) {
        if (node.nodeType === 1 && node.tagName === "H1") continue;
        const t = (node.textContent || "").trim();
        if (t) candidates.push(t);
      }
      for (const text of candidates) {
        if (text.includes("私有")) return 255;
        const m = text.match(/Lv\.?\s*(\d+)/i);
        if (m) {
          const lv = Number(m[1]);
          if (Number.isInteger(lv) && ((lv >= 0 && lv <= 6) || lv === 255)) return lv;
        }
      }
    }
    return 0;
  }

  function getNodeSeekPostHeaders() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    const cookieMatch = document.cookie.match(/(?:^|;\s*)(?:csrf_token|csrfToken)=([^;]+)/i);
    const token = (meta && meta.getAttribute("content")) || (cookieMatch && cookieMatch[1]) || genCsrfToken(16);
    return {
      "Content-Type": "application/json",
      "csrf-token": token,
    };
  }


  function formatRelativeFromMs(tsMs) {
    if (!tsMs || Number.isNaN(tsMs)) return "";
    const sec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
    if (sec < 60) return "刚刚";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}分钟前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}小时前`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day}天前`;
    const mon = Math.floor(day / 30);
    if (mon < 12) return `${mon}个月前`;
    return `${Math.floor(day / 365)}年前`;
  }

  function formatChineseTime(rawText, datetimeAttr, titleAttr) {
    if (datetimeAttr) {
      const ms = new Date(datetimeAttr).getTime();
      if (!Number.isNaN(ms) && ms > 0) return formatRelativeFromMs(ms);
    }
    if (titleAttr) {
      const norm = titleAttr.replace(/\//g, "-").trim();
      const ms = new Date(norm).getTime();
      if (!Number.isNaN(ms) && ms > 0) return formatRelativeFromMs(ms);
    }
    const s = String(rawText || "").trim();
    if (!s) return "";
    if (/just\s*now/i.test(s)) return "刚刚";

    let totalSec = 0;
    let matched = false;
    const re = /(\d+)\s*(y|yr|years?|mo|mon|months?|w|weeks?|d|days?|h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)/gi;
    let m;
    while ((m = re.exec(s)) !== null) {
      matched = true;
      const val = Number(m[1]);
      const unit = m[2].toLowerCase();
      if (unit.startsWith("y")) totalSec += val * 31536000;
      else if (unit.startsWith("mo")) totalSec += val * 2592000;
      else if (unit.startsWith("w")) totalSec += val * 604800;
      else if (unit.startsWith("d")) totalSec += val * 86400;
      else if (unit.startsWith("h")) totalSec += val * 3600;
      else if (unit.startsWith("m")) totalSec += val * 60;
      else if (unit.startsWith("s")) totalSec += val;
    }
    if (matched) {
      if (totalSec < 60) return "刚刚";
      if (totalSec < 3600) return `${Math.floor(totalSec / 60)}分钟前`;
      if (totalSec < 86400) return `${Math.floor(totalSec / 3600)}小时前`;
      if (totalSec < 2592000) return `${Math.floor(totalSec / 86400)}天前`;
      if (totalSec < 31536000) return `${Math.floor(totalSec / 2592000)}个月前`;
      return `${Math.floor(totalSec / 31536000)}年前`;
    }
    return s;
  }

  function getTimeFromEl(timeEl) {
    if (!timeEl) return { text: "", title: "" };
    const title = timeEl.getAttribute("title") || "";
    const dt = timeEl.getAttribute("datetime") || "";
    const text = formatChineseTime(timeEl.textContent, dt, title);
    return { text, title };
  }

  function getPostIdFromPath(pathname) {
    const m = String(pathname || "").match(/\/post-(\d+)/);
    return m ? m[1] : null;
  }

  function isPostPath(pathname) {
    return /^\/post-\d+/.test(String(pathname || ""));
  }

  function isForumBrowseRoute() {
    if (document.getElementById("user-setting-panel")) return false;
    return isBrowsePath(location.pathname);
  }

  function detectCurrentUser() {
    const el = document.querySelector("#nsk-right-panel-container .user-card .Username, .nsc-right-user .Username, .menu a.Username[href*=\"/space/\"]");
    if (el) {
      const name = el.textContent.trim();
      const m = (el.getAttribute("href") || "").match(/\/space\/(\d+)/);
      if (name) state.currentUser = name;
      if (m) state.currentUserId = Number(m[1]);
      if (name || m) {
        const nextViewer = { username: state.currentUser || "", uid: state.currentUserId ? String(state.currentUserId) : "" };
        if (
          !state.seekViewerCache ||
          state.seekViewerCache.username !== nextViewer.username ||
          state.seekViewerCache.uid !== nextViewer.uid
        ) {
          state.seekViewerCache = nextViewer;
          scheduleSaveJson(LS.SEEK_VIEWER_CACHE, nextViewer);
        }
      }
    }
  }

  function getSeekViewerIdentity() {
    detectCurrentUser();
    if (state.currentUser || state.currentUserId) {
      return {
        username: state.currentUser || "",
        uid: state.currentUserId ? String(state.currentUserId) : "",
      };
    }
    const exact = document.querySelector('.menu a.Username[href*="/space/"]');
    if (exact) {
      const username = (exact.textContent || "").trim();
      const m = (exact.getAttribute("href") || "").match(/\/space\/(\d+)/);
      const v = { username, uid: m ? m[1] : "" };
      if (v.username || v.uid) {
        state.seekViewerCache = v;
        scheduleSaveJson(LS.SEEK_VIEWER_CACHE, v);
        return v;
      }
    }
    const cached = state.seekViewerCache || loadJson(LS.SEEK_VIEWER_CACHE, {});
    if (cached && (cached.username || cached.uid)) {
      return { username: String(cached.username || ""), uid: String(cached.uid || "") };
    }
    return { username: "", uid: "" };
  }

  function getCurrentUserRank() {
    const uid = state.currentUserId !== undefined && state.currentUserId !== null && state.currentUserId !== ""
      ? String(state.currentUserId)
      : "";
    const cachedLevel = uid && state.userCache ? state.userCache[uid]?.level : null;
    if (cachedLevel !== undefined && cachedLevel !== null) {
      const m = String(cachedLevel).match(/(\d+)/);
      if (m) {
        const lv = Number(m[1]);
        if (Number.isInteger(lv) && lv >= 0 && lv <= 6) return lv;
      }
    }
    const cards = document.querySelectorAll(".nsc-right-user .user-card, #nsk-right-panel-container .user-card");
    for (const card of cards) {
      const text = card.textContent || "";
      const m = text.match(/Lv\.?\s*(\d+)/i);
      if (m) {
        const lv = Number(m[1]);
        if (Number.isInteger(lv) && lv >= 0 && lv <= 6) return lv;
      }
    }
    return null;
  }

  function isFriend(name) {
    if (!name) return false;
    if (state.friends.some((f) => f.name === name)) return true;
    return state.followData.items.some((f) => f.name === name) && !state.removedFriends.has(name);
  }

  function rebuildBlacklistSet() {
    state.blacklistNameSet = new Set((state.blacklist || []).map((b) => b.name).filter(Boolean));
  }
  rebuildBlacklistSet();

  function isBlacklisted(name) {
    return Boolean(name && state.blacklistNameSet.has(name));
  }

  function isMemberHidden(name) {
    return isBlacklisted(name) || state.removedFans.has(name);
  }

  function toggleFriend(member) {
    if (!member || !member.name) return;
    if (isFriend(member.name)) {
      state.friends = state.friends.filter((f) => f.name !== member.name);
      state.removedFriends.add(member.name);
      saveJson(LS.REMOVED_FRIENDS, Array.from(state.removedFriends));
    } else {
      state.removedFriends.delete(member.name);
      saveJson(LS.REMOVED_FRIENDS, Array.from(state.removedFriends));
      if (!state.friends.some((f) => f.name === member.name)) {
        state.friends.unshift({ uid: member.uid || "", name: member.name, avatar: member.avatar || "" });
      }
      state.blacklist = state.blacklist.filter((b) => b.name !== member.name);
      rebuildBlacklistSet();
      saveJson(LS.BLACKLIST, state.blacklist);
    }
    saveJson(LS.FRIENDS, state.friends);
    renderRightBody();
  }

  async function fetchServerBlockList(silent = false, force = false) {
    if (state.blockListState.loading) return state.blacklist;
    const lastSyncTs = Number(localStorage.getItem(LS.BLACKLIST_TS)) || 0;
    if (silent && !force && lastSyncTs > 0 && Date.now() - lastSyncTs < 30 * 60 * 1000) {
      state.blockListState.items = state.blacklist;
      state.blockListState.loaded = true;
      return state.blacklist;
    }
    state.blockListState.loading = true;
    state.blockListState.error = null;
    if (!silent && state.rightTab === "blacklist") renderRightBody();

    try {
      const resp = await fetch("/api/block-list/list", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const raw =
        (json && Array.isArray(json.data) && json.data) ||
        (json && Array.isArray(json.list) && json.list) ||
        [];
      const mapped = [];
      const seen = new Set();
      for (const it of raw) {
        const uid = String(it.block_member_id || it.member_id || it.uid || "").trim();
        const name = String(it.block_member_name || it.member_name || it.username || it.name || "").trim();
        if (!name && !uid) continue;
        const key = name || uid;
        if (seen.has(key)) continue;
        seen.add(key);
        mapped.push({
          uid,
          name: name || `用户#${uid}`,
          avatar: uid ? `/avatar/${uid}.png` : "",
        });
      }
      state.blockListState.items = mapped;
      state.blockListState.loaded = true;
      state.blacklist = mapped;
      rebuildBlacklistSet();
      saveJson(LS.BLACKLIST, state.blacklist);
      localStorage.setItem(LS.BLACKLIST_TS, String(Date.now()));
      renderTopicList();
      applyMessageFilters();
    } catch (err) {
      state.blockListState.error = err.message;
    } finally {
      state.blockListState.loading = false;
      if (state.rightTab === "blacklist") renderRightBody();
    }
    return state.blacklist;
  }

  async function toggleBlacklist(member) {
    if (!member || (!member.name && !member.uid)) return { ok: false, message: "无效用户" };
    const name = String(member.name || "").trim();
    const currentlyBlocked = isBlacklisted(name) || (member.uid && state.blacklist.some((b) => String(b.uid) === String(member.uid)));

    if (currentlyBlocked) {
      let targetUid = member.uid;
      if (!targetUid) {
        const hit = state.blacklist.find((b) => b.name === name);
        if (hit && hit.uid) targetUid = hit.uid;
      }
      if (!targetUid) {
        await fetchServerBlockList(true, true);
        const hit = state.blacklist.find((b) => b.name === name);
        if (hit && hit.uid) targetUid = hit.uid;
      }
      if (targetUid) {
        try {
          const resp = await fetch("/api/block-list/del", {
            method: "POST",
            credentials: "include",
            headers: getNodeSeekPostHeaders(),
            body: JSON.stringify({ block_member_id: Number(targetUid) }),
          });
          const resJson = await resp.json().catch(() => ({}));
          if (!resp.ok || resJson.success === false) {
            return { ok: false, message: resJson.message || `HTTP ${resp.status}` };
          }
        } catch (err) {
          return { ok: false, message: err.message };
        }
      }
      state.blacklist = state.blacklist.filter((b) => b.name !== name && (!targetUid || String(b.uid) !== String(targetUid)));
      rebuildBlacklistSet();
      state.removedFans.delete(name);
      saveJson(LS.BLACKLIST, state.blacklist);
      renderRightBody();
      renderTopicList();
      applyMessageFilters();
      return { ok: true, action: "removed" };
    }

    if (!name) return { ok: false, message: "请输入用户名" };
    try {
      const resp = await fetch("/api/block-list/add", {
        method: "POST",
        credentials: "include",
        headers: getNodeSeekPostHeaders(),
        body: JSON.stringify({ block_member_name: name }),
      });
      const resJson = await resp.json().catch(() => ({}));
      if (!resp.ok || resJson.success === false) {
        return { ok: false, message: resJson.message || `HTTP ${resp.status}` };
      }
    } catch (err) {
      return { ok: false, message: err.message };
    }

    state.friends = state.friends.filter((f) => f.name !== name);
    saveJson(LS.FRIENDS, state.friends);
    if (!state.blacklist.some((b) => b.name === name)) {
      state.blacklist.unshift({ uid: member.uid || "", name, avatar: member.avatar || (member.uid ? `/avatar/${member.uid}.png` : "") });
      rebuildBlacklistSet();
      saveJson(LS.BLACKLIST, state.blacklist);
    }
    await fetchServerBlockList(true, true);
    renderRightBody();
    renderTopicList();
    applyMessageFilters();
    return { ok: true, action: "added" };
  }

  const READ_MAP_IDB_KEY = "read_map_v1";
  const READ_MAP_MAX_ITEMS = 10000;
  const READ_MAP_KEEP_ITEMS = 8000;
  const READ_MAP_TTL_MS = 365 * 24 * 60 * 60 * 1000;
  let _readMapIdbHydrated = false;

  function pruneReadMapInPlace(mapObj) {
    if (!mapObj || typeof mapObj !== "object") return;
    const cutoff = Date.now() - READ_MAP_TTL_MS;
    const keys = Object.keys(mapObj);
    for (const k of keys) {
      const rec = mapObj[k];
      if (!rec || (rec.ts && rec.ts < cutoff)) delete mapObj[k];
    }
    const rem = Object.keys(mapObj);
    if (rem.length > READ_MAP_MAX_ITEMS) {
      rem
        .sort((a, b) => ((mapObj[a] && mapObj[a].ts) || 0) - ((mapObj[b] && mapObj[b].ts) || 0))
        .slice(0, rem.length - READ_MAP_KEEP_ITEMS)
        .forEach((k) => delete mapObj[k]);
    }
  }

  function buildReadMapLsMirror(mapObj) {
    const entries = Object.entries(mapObj || {})
      .sort((a, b) => ((b[1] && b[1].ts) || 0) - ((a[1] && a[1].ts) || 0))
      .slice(0, 500);
    const out = {};
    for (const [k, v] of entries) out[k] = v;
    return out;
  }

  async function hydrateReadMapFromIdb() {
    if (_readMapIdbHydrated) return state.readMap;
    _readMapIdbHydrated = true;
    const idbData = await nscIdbGet(READ_MAP_IDB_KEY);
    if (idbData && typeof idbData === "object") {
      let merged = false;
      for (const [k, v] of Object.entries(idbData)) {
        if (!v) continue;
        const cur = state.readMap[k];
        if (!cur || (v.ts || 0) > (cur.ts || 0)) {
          state.readMap[k] = { ...cur, ...v, replies: Math.max(Number(cur?.replies) || 0, Number(v.replies) || 0) };
          merged = true;
        }
      }
      pruneReadMapInPlace(state.readMap);
      if (merged && typeof renderLeftNav === "function") renderLeftNav();
    } else if (Object.keys(state.readMap).length > 0) {
      nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
    }
    return state.readMap;
  }

  function clearReadMapAll() {
    state.readMap = {};
    saveJson(LS.READ_MAP, {});
    nscIdbDelete(READ_MAP_IDB_KEY);
  }

  function markPostOpenedAsRead(meta) {
    if (!meta || !meta.postId) return;
    const prev = state.readMap[meta.postId] || {};
    const replies = Math.max(Number(prev.replies) || 0, Number(meta.replies) || 0);
    state.readMap[meta.postId] = {
      postId: meta.postId,
      url: meta.url || prev.url || `/post-${meta.postId}-1`,
      title: meta.title || prev.title || `帖子 #${meta.postId}`,
      author: meta.author || prev.author || "",
      avatar: meta.avatar || prev.avatar || "",
      category: meta.category || prev.category || "",
      replies,
      ts: Date.now(),
    };
    pruneReadMapInPlace(state.readMap);
    scheduleSaveJson(LS.READ_MAP, buildReadMapLsMirror(state.readMap), 400);
    nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
    renderLeftNav();
  }

  function getReadStatus(postId, repliesCount) {
    const rec = state.readMap[postId];
    if (!rec) return { status: "unread", delta: 0 };
    const delta = (Number(repliesCount) || 0) - (Number(rec.replies) || 0);
    if (delta > 0) return { status: "updated", delta };
    return { status: "read", delta: 0 };
  }

  function syncUserCardNotifyBadge() {
    const total =
      (Number(state.unreadCounts.atMe) || 0) +
      (Number(state.unreadCounts.reply) || 0) +
      (Number(state.unreadCounts.message) || 0) +
      (Number(state.unreadCounts.sysNotice) || 0);
    for (const el of document.querySelectorAll(".user-card .notify-count")) {
      el.textContent = String(total);
      el.style.display = total > 0 ? "inline" : "none";
    }
  }

  let _collectionsPromise = null;
  async function ensureCollectionsLoaded(force = false) {
    if (state.collectionsLoaded && !force) return;
    if (_collectionsPromise) return _collectionsPromise;
    _collectionsPromise = (async () => {
      try {
        const nextSet = new Set();
        for (let page = 1; page <= 3; page++) {
          const resp = await fetch(`/api/statistics/list-collection?page=${page}`, {
            headers: { Accept: "application/json, text/plain, */*" },
            credentials: "include",
          });
          if (!resp.ok) break;
          const json = await resp.json().catch(() => null);
          const rows = (json && (json.collections || json.data || json.list)) || [];
          if (!Array.isArray(rows) || rows.length === 0) break;
          for (const it of rows) {
            const pid = String(it.post_id || it.postId || it.id || "").trim();
            if (pid) nextSet.add(pid);
          }
          if (rows.length < 15) break;
        }
        state.collectedSet = nextSet;
        state.collectionsLoaded = true;
        saveJson(LS.COLLECTIONS, Array.from(nextSet).slice(0, 300));
        if (state.currentRoom && state.currentPostId) {
          const colBtn = document.getElementById("nsc-collect-post-btn");
          if (colBtn) {
            const on = state.collectedSet.has(String(state.currentPostId));
            colBtn.classList.toggle("is-active", on);
            colBtn.innerHTML = `${ICONS.bookmark}<span>${on ? "已收藏" : "收藏"}</span>`;
          }
        }
      } catch (_) {
      } finally {
        _collectionsPromise = null;
      }
    })();
    return _collectionsPromise;
  }

  async function togglePostCollection(postId, btnEl = null) {
    const pid = String(postId || "").trim();
    if (!pid) return { ok: false };
    if (btnEl) btnEl.disabled = true;
    try {
      if (!state.collectionsLoaded) {
        await ensureCollectionsLoaded(false);
      }
      const isCollected = state.collectedSet.has(pid);
      const action = isCollected ? "remove" : "add";
      const resp = await fetch("/api/statistics/collection", {
        method: "POST",
        credentials: "include",
        headers: getNodeSeekPostHeaders(),
        body: JSON.stringify({ action, postId: Number(pid) }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || json.success === false) {
        throw new Error(json.message || `HTTP ${resp.status}`);
      }
      if (action === "add") state.collectedSet.add(pid);
      else state.collectedSet.delete(pid);
      saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 300));
      state.hubData.collections = { items: [], page: 0, loading: false, noMore: false, error: null };

      if (btnEl) {
        const on = state.collectedSet.has(pid);
        btnEl.classList.toggle("is-active", on);
        btnEl.innerHTML = `${ICONS.bookmark}<span>${on ? "已收藏" : "收藏"}</span>`;
      }
      const colStatSpan = document.querySelector('.user-card .user-stat a[href*="#collections"] span');
      if (colStatSpan) {
        const m = colStatSpan.textContent.match(/(\d+)/);
        if (m) {
          const nextCnt = Math.max(0, Number(m[1]) + (action === "add" ? 1 : -1));
          colStatSpan.textContent = `收藏 ${nextCnt}`;
        }
      }
      return { ok: true, collected: action === "add" };
    } catch (err) {
      return { ok: false, message: err.message };
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  function getScriptUpdateTargets() {
    const script = typeof GM_info !== "undefined" && GM_info.script ? GM_info.script : null;
    const metaStr = typeof GM_info !== "undefined" && GM_info.scriptMetaStr ? GM_info.scriptMetaStr : "";
    const parseMetaField = (field) => {
      const m = metaStr.match(new RegExp(`^\\s*//\\s*@${field}\\s+([^\\s]+)`, "im"));
      return m ? m[1].trim() : "";
    };
    const updateUrl = String((script && script.updateURL) || parseMetaField("updateURL") || "").trim();
    const downloadUrl = String((script && script.downloadURL) || parseMetaField("downloadURL") || updateUrl || "").trim();
    const isHttp = (u) => /^https?:\/\//i.test(u);
    return {
      metaUrl: isHttp(updateUrl) ? updateUrl : (isHttp(downloadUrl) ? downloadUrl : ""),
      downloadUrl: isHttp(downloadUrl) ? downloadUrl : (isHttp(updateUrl) ? updateUrl : ""),
    };
  }

  function compareSemver(a, b) {
    const pa = String(a || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }

  function renderUpdateButton() {
    const btn = document.getElementById("nsc-update-btn");
    if (!btn) return;
    const targets = getScriptUpdateTargets();
    const u = state.updateInfo;
    if (!targets.metaUrl) {
      btn.classList.remove("has-update");
      btn.disabled = true;
      btn.style.opacity = "0.72";
      btn.style.cursor = "default";
      btn.title = `当前 v${u.current} · 未配置 @updateURL（本地/独立构建模式，已禁用远程覆盖更新）`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>本地 v${escHtml(u.current)}</span></span>`;
      return;
    }
    btn.disabled = false;
    btn.style.opacity = "";
    btn.style.cursor = "";
    btn.classList.toggle("has-update", Boolean(u.hasUpdate));
    if (u.checking) {
      btn.title = `正在检查更新（当前 v${u.current}）...`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检测中...</span></span>`;
      return;
    }
    if (u.hasUpdate && u.latest) {
      btn.title = `发现新版本 v${u.latest}（当前 v${u.current}），点击一键更新`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>更新 v${escHtml(u.latest)}</span></span><span class="nsc-nav-badge">新</span>`;
      return;
    }
    if (u.error) {
      btn.title = `检测失败 (${u.error})，点击重试`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检测失败</span></span>`;
      return;
    }
    if (u.justChecked) {
      btn.title = `当前已是最新版本 v${u.current}`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.check}<span>已是最新</span></span>`;
      return;
    }
    btn.title = `当前 v${u.current} · 每小时自动检测一次，点击立即检查更新`;
    btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检查更新</span></span>`;
  }

  function parseRawGithubUrl(rawUrl) {
    const m = String(rawUrl || "").trim().match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i);
    if (!m) return null;
    return {
      owner: m[1],
      repo: m[2],
      branch: m[3],
      restPath: m[4].replace(/[?#].*$/, ""),
    };
  }

  async function resolveLatestGithubSha(owner, repo, branch) {
    try {
      const refsText = await fetchRemoteMetaText(
        `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}.git/info/refs?service=git-upload-pack`
      );
      const safeBranch = String(branch || "main").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const m = refsText.match(new RegExp(`([0-9a-f]{40})\\s+refs/heads/${safeBranch}(?:\\r|\\n|$)`, "i"));
      if (m && m[1]) return m[1];
    } catch (_) {}

    try {
      const apiText = await fetchRemoteMetaText(`https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`);
      const json = JSON.parse(apiText);
      return (json && json.sha) ? String(json.sha) : "";
    } catch (_) {
      return "";
    }
  }

  async function resolveFreshGithubInstallUrl(downloadUrl, latestVersion, knownSha = "") {
    const rawUrl = String(downloadUrl || "").trim();
    if (!rawUrl) return "";
    const parsed = parseRawGithubUrl(rawUrl);
    if (!parsed) return rawUrl;
    const { owner, repo, branch, restPath } = parsed;
    const cleanVer = String(latestVersion || "").replace(/^v/i, "").trim();

    if (cleanVer) {
      for (const tagRef of [`v${cleanVer}`, cleanVer]) {
        const tagUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${tagRef}/${restPath}`;
        try {
          const text = await fetchRemoteMetaText(tagUrl);
          const vm = text.match(/\/\/\s*@version\s+([^\s]+)/i);
          if (vm && compareSemver(vm[1].trim(), cleanVer) >= 0) {
            return tagUrl;
          }
        } catch (_) {}
      }
    }

    const sha = knownSha || await resolveLatestGithubSha(owner, repo, branch);
    if (sha) {
      return `https://raw.githubusercontent.com/${owner}/${repo}/${sha}/${restPath}`;
    }

    return rawUrl;
  }

  async function openSeekChatUpdateInstall() {
    const targets = getScriptUpdateTargets();
    if (!targets.downloadUrl) return;
    const u = state.updateInfo;
    let url = u.installUrl || "";
    if (!url || url === targets.downloadUrl) {
      url = await resolveFreshGithubInstallUrl(targets.downloadUrl, u.latest);
      u.installUrl = url;
    }
    if (!url) url = targets.downloadUrl;
    try {
      if (typeof GM_openInTab === "function") {
        GM_openInTab(url, { active: true, insert: true, setParent: true });
        return;
      }
    } catch (_) {}
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function fetchRemoteMetaText(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest === "function") {
        GM_xmlhttpRequest({
          method: "GET",
          url,
          headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
          timeout: 10000,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) resolve(res.responseText || "");
            else reject(new Error(`HTTP ${res.status}`));
          },
          onerror: () => reject(new Error("网络请求失败")),
          ontimeout: () => reject(new Error("请求超时")),
        });
        return;
      }
      fetch(url, { cache: "no-store" })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then(resolve, reject);
    });
  }

  const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

  async function checkSeekChatUpdate(manual = false) {
    const u = state.updateInfo;
    const targets = getScriptUpdateTargets();
    if (!targets.metaUrl) {
      u.hasUpdate = false;
      u.checking = false;
      renderUpdateButton();
      return;
    }
    if (u.checking) return;
    if (!manual) {
      const cached = loadJson(LS.UPDATE_CHECK, null);
      if (
        cached &&
        cached.ts &&
        cached.metaUrl === targets.metaUrl &&
        Date.now() - cached.ts < UPDATE_CHECK_INTERVAL_MS &&
        cached.latest
      ) {
        u.latest = cached.latest;
        u.installUrl = cached.installUrl || "";
        u.hasUpdate = compareSemver(cached.latest, u.current) > 0;
        renderUpdateButton();
        return;
      }
    }
    u.checking = true;
    u.error = "";
    u.justChecked = false;
    renderUpdateButton();
    try {
      let text = "";
      let knownSha = "";
      const ghMeta = parseRawGithubUrl(targets.metaUrl);
      if (manual && ghMeta) {
        knownSha = await resolveLatestGithubSha(ghMeta.owner, ghMeta.repo, ghMeta.branch);
        if (knownSha) {
          const shaMetaUrl = `https://raw.githubusercontent.com/${ghMeta.owner}/${ghMeta.repo}/${knownSha}/${ghMeta.restPath}`;
          try {
            text = await fetchRemoteMetaText(shaMetaUrl);
          } catch (_) {
            text = "";
          }
        }
      }
      if (!text) {
        const sep = targets.metaUrl.includes("?") ? "&" : "?";
        const url = manual ? `${targets.metaUrl}${sep}_t=${Date.now()}` : targets.metaUrl;
        text = await fetchRemoteMetaText(url);
      }
      const m = text.match(/\/\/\s*@version\s+([^\s]+)/i);
      const latest = m ? m[1].trim() : "";
      if (!latest) throw new Error("未解析到版本号");
      u.latest = latest;
      u.hasUpdate = compareSemver(latest, u.current) > 0;
      u.installUrl = u.hasUpdate
        ? await resolveFreshGithubInstallUrl(targets.downloadUrl, latest, knownSha)
        : targets.downloadUrl;
      u.justChecked = manual && !u.hasUpdate;
      saveJson(LS.UPDATE_CHECK, { latest, metaUrl: targets.metaUrl, installUrl: u.installUrl, ts: Date.now() });
      if (u.justChecked) {
        setTimeout(() => {
          u.justChecked = false;
          renderUpdateButton();
        }, 2000);
      }
    } catch (err) {
      u.error = err.message || "检测失败";
    } finally {
      u.checking = false;
      renderUpdateButton();
    }
  }

  function getChannelUnreadCount(channelId) {
    if (channelId === "history") return 0;
    if (channelId === "at-me") return Number(state.unreadCounts.atMe) || 0;
    if (channelId === "reply-me") return Number(state.unreadCounts.reply) || 0;
    if (channelId === "pm") return Number(state.unreadCounts.message) || 0;
    if (channelId === "sys-notice") return Number(state.unreadCounts.sysNotice) || 0;
    const data = state.channelData[channelId];
    if (!data || !data.items) return 0;
    let count = 0;
    for (const it of data.items) {
      if (isBlacklisted(it.author)) continue;
      const st = getReadStatus(it.postId, it.replies).status;
      if (st === "unread" || st === "updated") count++;
    }
    return count;
  }

  // =========================================================================
  // 扩展插槽注册表与共享 FeedEngine 底座
  // =========================================================================
  function upsertRegistryItem(list, item, sortFn = null) {
    if (!item || !item.id) return;
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) list[idx] = { ...list[idx], ...item };
    else list.push(item);
    if (typeof sortFn === "function") list.sort(sortFn);
  }

  function registerTheme(manifest) {
    if (!manifest || !manifest.id || !manifest.name) return;
    upsertRegistryItem(state.registry.themes, {
      baseScheme: "light",
      tokens: {},
      extraCss: "",
      order: 50,
      ...manifest,
    }, (a, b) => (a.order ?? 50) - (b.order ?? 50));
    if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
  }

  function registerHubTab(tabSpec) {
    if (!tabSpec || !tabSpec.id || !tabSpec.label) return;
    upsertRegistryItem(state.registry.hubTabs, { order: 80, ...tabSpec }, (a, b) => (a.order ?? 80) - (b.order ?? 80));
  }

  function registerHubSubView(tabId, handler) {
    if (!tabId || !handler) return;
    state.registry.hubSubViews[tabId] = handler;
  }

  async function copyTextToClipboard(text) {
    const val = String(text || "");
    if (!val) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function registerBubbleEnhancer(spec) {
    if (!spec || !spec.id || typeof spec.run !== "function") return;
    upsertRegistryItem(state.registry.bubbleEnhancers, { priority: 50, ...spec }, (a, b) => (a.priority ?? 50) - (b.priority ?? 50));
  }

  function registerUserAction(spec) {
    if (!spec || !spec.id || typeof spec.onClick !== "function") return;
    upsertRegistryItem(state.registry.userActions, { order: 50, places: ["profile"], ...spec }, (a, b) => (a.order ?? 50) - (b.order ?? 50));
  }

  function registerNavItem(spec) {
    if (!spec || !spec.id || !spec.name) return;
    upsertRegistryItem(state.registry.navItems, { order: 90, group: "board", ...spec }, (a, b) => (a.order ?? 90) - (b.order ?? 90));
  }

  function isBubbleEnhancerEnabled(id) {
    return !(state.disabledEnhancers && state.disabledEnhancers.has(String(id || "")));
  }

  function setBubbleEnhancerEnabled(id, enabled) {
    const key = String(id || "");
    if (!key) return;
    if (!state.disabledEnhancers) state.disabledEnhancers = new Set();
    if (enabled) state.disabledEnhancers.delete(key);
    else state.disabledEnhancers.add(key);
    saveJson(LS.DISABLED_ENHANCERS, Array.from(state.disabledEnhancers));
  }

  function runBubbleEnhancers(containerEl, ctx = {}) {
    if (!containerEl) return;
    for (const enh of state.registry.bubbleEnhancers) {
      if (!isBubbleEnhancerEnabled(enh.id)) continue;
      try {
        enh.run(containerEl, ctx);
      } catch (_) {}
    }
  }

  function applyOrderedConfig(baseList, cfg, protectedIds = []) {
    const order = Array.isArray(cfg && cfg.order) ? cfg.order : [];
    const hiddenSet = new Set(Array.isArray(cfg && cfg.hidden) ? cfg.hidden : []);
    for (const pid of protectedIds) hiddenSet.delete(pid);
    const rankMap = new Map(order.map((id, idx) => [id, idx]));
    const sorted = [...baseList].sort((a, b) => {
      const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 10000 + baseList.indexOf(a);
      const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 10000 + baseList.indexOf(b);
      return ra - rb;
    });
    return sorted.map((item) => ({ ...item, hidden: hiddenSet.has(item.id) }));
  }

  function getOrderedChannels(includeHidden = false) {
    const merged = [...CHANNELS, ...state.registry.navItems];
    const items = applyOrderedConfig(merged, state.navConfig, ["home"]);
    return includeHidden ? items : items.filter((x) => !x.hidden);
  }

  function getOrderedRightTabs(includeHidden = false) {
    const items = applyOrderedConfig(RIGHT_TABS, state.rightConfig, []);
    if (includeHidden) return items;
    const visible = items.filter((x) => !x.hidden);
    return visible.length > 0 ? visible : [items[0]].filter(Boolean);
  }

  function getEffectiveStickerGroups() {
    const custom = Array.isArray(state.customStickers) ? state.customStickers : [];
    const validCustom = custom
      .filter((g) => g && g.id && g.label && Array.isArray(g.items) && g.items.length > 0)
      .map((g) => ({ ...g, isCustom: true }));
    return [...STICKER_GROUPS, ...validCustom];
  }

  const _feedMutexLocks = new Map();
  const _feedEngines = new Map();

  function createFeedEngine(spec) {
    if (!spec || !spec.key || typeof spec.fetchPage !== "function") {
      throw new Error("createFeedEngine requires key and fetchPage");
    }
    if (_feedEngines.has(spec.key)) return _feedEngines.get(spec.key);

    const st = {
      items: [],
      seenKeys: new Set(),
      page: 0,
      cursor: null,
      hasMore: true,
      loading: false,
      running: false,
      error: null,
      progress: { done: 0, total: 0 },
      runSeq: 0,
      abortCtrl: null,
      lastDoneAt: 0,
    };

    const notify = () => {
      if (typeof spec.onUpdate === "function") {
        try { spec.onUpdate(getSnapshot()); } catch (_) {}
      }
    };

    const getSnapshot = () => ({
      items: st.items,
      page: st.page,
      cursor: st.cursor,
      hasMore: st.hasMore,
      loading: st.loading,
      running: st.running,
      error: st.error,
      progress: { ...st.progress },
      lastDoneAt: st.lastDoneAt,
    });

    const abort = () => {
      st.runSeq += 1;
      if (st.abortCtrl) {
        try { st.abortCtrl.abort(); } catch (_) {}
        st.abortCtrl = null;
      }
      st.loading = false;
      st.running = false;
      if (spec.mutexGroup && _feedMutexLocks.get(spec.mutexGroup) === spec.key) {
        _feedMutexLocks.delete(spec.mutexGroup);
      }
      notify();
    };

    const reset = () => {
      abort();
      st.items = [];
      st.seenKeys.clear();
      st.page = 0;
      st.cursor = null;
      st.hasMore = true;
      st.error = null;
      st.progress = { done: 0, total: 0 };
      st.lastDoneAt = 0;
      notify();
    };

    const appendRows = (rows) => {
      let added = 0;
      for (const r of rows || []) {
        const k = typeof spec.keyOf === "function" ? spec.keyOf(r) : null;
        if (k !== null && k !== undefined) {
          const sk = String(k);
          if (st.seenKeys.has(sk)) continue;
          st.seenKeys.add(sk);
        }
        st.items.push(r);
        added++;
      }
      return added;
    };

    const loadNext = async () => {
      if (st.loading || !st.hasMore) return getSnapshot();
      const seq = ++st.runSeq;
      st.loading = true;
      st.error = null;
      st.abortCtrl = new AbortController();
      notify();
      try {
        const nextPage = st.page + 1;
        const res = await spec.fetchPage({ page: nextPage, cursor: st.cursor, signal: st.abortCtrl.signal });
        if (seq !== st.runSeq) return getSnapshot();
        const rows = (res && Array.isArray(res.rows)) ? res.rows : [];
        const added = appendRows(rows);
        st.page = nextPage;
        st.cursor = res && res.nextCursor !== undefined ? res.nextCursor : st.cursor;
        st.hasMore = Boolean(res && res.hasMore) && rows.length > 0 && (typeof spec.keyOf !== "function" || added > 0);
      } catch (err) {
        if (seq !== st.runSeq || (err && err.name === "AbortError")) return getSnapshot();
        st.error = err && err.message ? err.message : "加载失败";
      } finally {
        if (seq === st.runSeq) {
          st.loading = false;
          st.abortCtrl = null;
          notify();
        }
      }
      return getSnapshot();
    };

    const runBatch = async ({ maxPages = 100, delayMs = spec.delayMs ?? 150 } = {}) => {
      if (st.running) return getSnapshot();
      if (spec.mutexGroup) {
        const holder = _feedMutexLocks.get(spec.mutexGroup);
        if (holder && holder !== spec.key) {
          st.error = `已有同类扫描任务运行中 (${holder})，请稍候`;
          notify();
          return getSnapshot();
        }
        _feedMutexLocks.set(spec.mutexGroup, spec.key);
      }
      const seq = ++st.runSeq;
      st.items = [];
      st.seenKeys.clear();
      st.page = 0;
      st.cursor = null;
      st.hasMore = true;
      st.running = true;
      st.loading = true;
      st.error = null;
      st.progress = { done: 0, total: maxPages };
      st.abortCtrl = new AbortController();
      notify();

      try {
        for (let p = 1; p <= maxPages; p++) {
          if (seq !== st.runSeq) break;
          const res = await spec.fetchPage({ page: p, cursor: st.cursor, signal: st.abortCtrl.signal });
          if (seq !== st.runSeq) break;
          const rows = (res && Array.isArray(res.rows)) ? res.rows : [];
          if (rows.length === 0) {
            st.hasMore = false;
            st.progress.done = p;
            break;
          }
          appendRows(rows);
          st.page = p;
          st.cursor = res && res.nextCursor !== undefined ? res.nextCursor : st.cursor;
          st.hasMore = Boolean(res && res.hasMore);
          st.progress.done = p;
          notify();
          if (!st.hasMore || p >= maxPages) break;
          if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
        }
        if (seq === st.runSeq) st.lastDoneAt = Date.now();
      } catch (err) {
        if (seq === st.runSeq && !(err && err.name === "AbortError")) {
          st.error = err && err.message ? err.message : "批量拉取失败";
        }
      } finally {
        if (seq === st.runSeq) {
          st.loading = false;
          st.running = false;
          st.abortCtrl = null;
          if (spec.mutexGroup && _feedMutexLocks.get(spec.mutexGroup) === spec.key) {
            _feedMutexLocks.delete(spec.mutexGroup);
          }
          notify();
        }
      }
      return getSnapshot();
    };

    const api = { loadNext, runBatch, abort, reset, getState: getSnapshot };
    _feedEngines.set(spec.key, api);
    return api;
  }

  function bindWaterfallScroll(scrollEl, getEngineFn, thresholdPx = 200) {
    if (!scrollEl || scrollEl.dataset.nscWfBound === "1") return;
    scrollEl.dataset.nscWfBound = "1";
    let rafId = 0;
    scrollEl.addEventListener("scroll", () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const eng = typeof getEngineFn === "function" ? getEngineFn() : getEngineFn;
        if (!eng) return;
        if (scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < thresholdPx) {
          eng.loadNext();
        }
      });
    });
  }

  function applyPaneSkinsToDom() {
    const skins = state.paneSkins || {};
    for (const spec of PANE_SKIN_SPECS) {
      const el = document.querySelector(spec.selector);
      if (!el) continue;
      const cfg = skins[spec.id] || {};
      const url = String(cfg.url || "").trim();
      const safeCssUrl = url && !/[()"'\n\r]/.test(url) ? `url("${url}")` : (url ? `url("${url.replace(/"/g, "%22")}")` : "none");
      const opacity = url ? Math.min(1, Math.max(0, Number(cfg.opacity ?? 0.25))) : 0;
      const blur = Math.min(24, Math.max(0, Number(cfg.blur ?? 0)));
      const fit = cfg.fit === "contain" ? "contain" : cfg.fit === "repeat" ? "auto" : "cover";
      const rep = cfg.fit === "repeat" ? "repeat" : "no-repeat";
      el.classList.toggle("has-pane-skin", Boolean(url && opacity > 0));
      el.style.setProperty("--nsc-pane-bg-img", url ? safeCssUrl : "none");
      el.style.setProperty("--nsc-pane-bg-opacity", String(opacity));
      el.style.setProperty("--nsc-pane-bg-blur", `${blur}px`);
      el.style.setProperty("--nsc-pane-bg-size", fit);
      el.style.setProperty("--nsc-pane-bg-repeat", rep);
    }
  }

  function applyChatPrefsToDom() {
    const p = state.chatPrefs || {};
    const root = document.documentElement;
    if (!root) return;
    const lh = Math.min(2.2, Math.max(1.2, Number(p.lineHeight || 1.55)));
    const gap = Math.min(28, Math.max(4, Number(p.msgGap || 12)));
    const mw = Math.min(720, Math.max(220, Number(p.imgMaxW || 480)));
    const mh = Math.min(680, Math.max(160, Number(p.imgMaxH || 320)));
    root.style.setProperty("--nsc-chat-line-height", String(lh));
    root.style.setProperty("--nsc-chat-msg-gap", `${gap}px`);
    root.style.setProperty("--nsc-chat-img-max-w", `${mw}px`);
    root.style.setProperty("--nsc-chat-img-max-h", `${mh}px`);
  }

  function detectThirdPartyEnv() {
    const items = [];
    if (document.getElementById("hanabi-toggle-btn") || document.getElementById("hanabi-emoji-panel") || document.getElementById("hanabi-custom-styles")) {
      items.push({
        id: "hanabi",
        name: "花火表情面板",
        kind: "脚本共存",
        status: "已兼容",
        detail: "支持直接向回复框插入表情，引用正文自动过滤冗余节点",
        techHint: "检测到 #hanabi-toggle-btn / #hanabi-emoji-panel",
      });
    }
    const userCss = Array.from(document.querySelectorAll('link[rel="stylesheet"][href*="/userstyle/"]'));
    if (userCss.length > 0) {
      items.push({
        id: "userstyle",
        name: "论坛自定义样式",
        kind: "站内扩展",
        status: "已协同",
        detail: "原版页面继续生效，群聊工作台保持独立外观",
        techHint: `已加载 ${userCss.length} 个 /userstyle/ 样式表`,
      });
    }
    if (document.querySelector("read-frog, [data-read-frog-select-all-protected]")) {
      items.push({
        id: "read-frog",
        name: "陪读蛙翻译插件",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已屏蔽翻译浮层对列表刷新与引用抓取的干扰",
        techHint: "已过滤 <read-frog> 浮层与辅助样式表",
      });
    } else if (document.querySelector("[wxt-shadow-root-document-styles], [data-wxt-shadow-root]")) {
      items.push({
        id: "browser-ext",
        name: "页面划词 / 翻译扩展",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已屏蔽扩展悬浮层对正文排版与引用的干扰",
        techHint: "检测到 Shadow DOM 扩展注入节点",
      });
    }
    const extScripts = Array.from(document.querySelectorAll('script[src^="http"]'))
      .map((s) => s.getAttribute("src") || "")
      .filter((src) => (
        src &&
        !src.includes("nodeseek.com") &&
        !src.includes("stat.nodeseek.org") &&
        !src.includes("cloudflareinsights.com") &&
        !src.includes("fog.22112211.xyz")
      ));
    if (extScripts.length > 0) {
      const hosts = Array.from(new Set(extScripts.map((u) => { try { return new URL(u).hostname; } catch (_) { return u; } })));
      items.push({
        id: "ext-scripts",
        name: `外部功能脚本 (${hosts.length})`,
        kind: "外部脚本",
        status: "已观测",
        detail: hosts.join(" · "),
        techHint: extScripts.join("\n"),
      });
    }
    return items;
  }

  function stripThirdPartyArtifacts(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll(
      '[id^="hanabi-"], [class*="hanabi-"], read-frog, [data-wxt-shadow-root], .nsc-hover-bar, .nsc-copy-code-btn'
    ).forEach((n) => n.remove());
  }

  const JUMP_WHITELIST = new Set([
    "github.com",
    "gitlab.com",
    "docker.com",
    "mozilla.org",
    "stackoverflow.com",
    "t.me",
    "bilibili.com",
    "youtube.com",
    "twitter.com",
    "facebook.com",
    "wikipedia.org",
    "google.com",
    "nodeseek.com",
    "nodehatch.com",
    "namatra.de",
    "deepflood.com",
    "nodequality.com",
  ]);

  function isJumpWhitelisted(targetUrl) {
    try {
      const host = new URL(targetUrl).hostname.toLowerCase();
      const parts = host.split(".");
      const rootDomain = parts.length >= 2 ? parts.slice(-2).join(".") : host;
      return JUMP_WHITELIST.has(host) || JUMP_WHITELIST.has(rootDomain);
    } catch (_) {
      return false;
    }
  }

  function parseJumpTargetUrl(rawHref) {
    if (!rawHref) return null;
    try {
      const parsed = new URL(rawHref, location.origin);
      const host = parsed.hostname.toLowerCase();
      const isNodeSeek = host === "www.nodeseek.com" || host === "nodeseek.com";
      if (!isNodeSeek || parsed.pathname !== "/jump") return null;
      let to = parsed.searchParams.get("to") || "";
      if (!to) return null;
      if (/^https?%3A/i.test(to)) {
        try { to = decodeURIComponent(to); } catch (_) {}
      }
      const targetParsed = new URL(to);
      if (targetParsed.protocol !== "http:" && targetParsed.protocol !== "https:") return null;
      return {
        rawHref,
        targetUrl: targetParsed.toString(),
        host: targetParsed.hostname,
        isWhitelisted: isJumpWhitelisted(targetParsed.toString()),
      };
    } catch (_) {
      return null;
    }
  }

  function formatUtcMsToBeijingStr(utcMs) {
    if (!utcMs || Number.isNaN(utcMs)) return "";
    const bj = new Date(utcMs + 8 * 3600000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}:${pad(bj.getUTCSeconds())}`;
  }

  function parseRulingPostTarget(postUrl) {
    if (!postUrl || typeof postUrl !== "string") return null;
    const m = postUrl.match(/\/post-(\d+)(?:-(\d+))?(?:#(-?\d+))?/);
    if (!m) return null;
    const pid = m[1];
    if (!pid || Number(pid) <= 0) return null;
    const page = m[2] && Number(m[2]) > 0 ? m[2] : "1";
    const floorRaw = m[3];
    const floorId = floorRaw !== undefined && Number(floorRaw) >= 0 ? String(floorRaw) : "";
    const isCommentRef = floorId !== "" && Number(floorId) >= 100000;
    const href = `/post-${pid}-${page}${floorId !== "" ? `#${floorId}` : ""}`;
    return {
      postId: pid,
      page,
      floorId,
      href,
      label: isCommentRef
        ? `帖子 #${pid} · 评论 #${floorId}`
        : (floorId !== "" ? `帖子 #${pid} · #${floorId}` : `帖子 #${pid}`),
    };
  }

  function normalizeRulingRow(row) {
    const rawActions = String((row && row.actions_text) || "").replace(/\s*\n+\s*/g, " ").trim();
    const timeRe = /(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)/i;
    const tm = rawActions.match(timeRe);
    let utcMs = 0;
    let beijingTime = "";
    let relTime = "";
    let cleanActions = rawActions;
    if (tm) {
      const month = Number(tm[1]);
      const day = Number(tm[2]);
      const year = Number(tm[3]);
      let hour = Number(tm[4]);
      const minute = Number(tm[5]);
      const second = Number(tm[6]);
      const ampm = tm[7].toUpperCase();
      if (ampm === "PM" && hour < 12) hour += 12;
      if (ampm === "AM" && hour === 12) hour = 0;
      utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
      beijingTime = formatUtcMsToBeijingStr(utcMs);
      relTime = formatRelativeFromMs(utcMs);
      cleanActions = rawActions.replace(tm[0], "").replace(/\s{2,}/g, " ").trim();
    }
    const delta = typeof (row && row.action_points_delta) === "number" ? row.action_points_delta : null;
    const cat = String((row && row.action_category) || "");
    let kind = "other";
    let kindLabel = "管理";
    if (cat === "punish" || (delta !== null && delta < 0) || (row && row.action_mute_days > 0)) {
      kind = "punish";
      kindLabel = "处罚";
    } else if (cat === "reward" || (delta !== null && delta > 0)) {
      kind = "reward";
      kindLabel = "奖励";
    }
    return {
      recordId: row && row.record_id ? String(row.record_id) : "",
      reasonText: String((row && row.reason_text) || "-").trim(),
      cleanActions: cleanActions || "-",
      pointsDelta: delta,
      muteDays: typeof (row && row.action_mute_days) === "number" ? row.action_mute_days : 0,
      moveTo: row && row.action_move_to ? String(row.action_move_to) : "",
      readLevel: row && row.action_read_level !== null && row.action_read_level !== undefined ? row.action_read_level : null,
      postTarget: parseRulingPostTarget(row && row.post_url),
      utcMs,
      beijingTime,
      relTime,
      kind,
      kindLabel,
    };
  }

  function summarizeRulingRows(rows) {
    const list = Array.isArray(rows) ? rows : [];
    let punishCount = 0;
    let rewardCount = 0;
    let otherCount = 0;
    let muteCount = 0;
    let muteDaysTotal = 0;
    let moveCount = 0;
    let pointsDeltaNet = 0;
    let hasPoints = false;

    for (const r of list) {
      if (r.kind === "punish") punishCount += 1;
      else if (r.kind === "reward") rewardCount += 1;
      else otherCount += 1;
      if (r.muteDays > 0) {
        muteCount += 1;
        muteDaysTotal += r.muteDays;
      }
      if (r.moveTo) moveCount += 1;
      if (typeof r.pointsDelta === "number") {
        hasPoints = true;
        pointsDeltaNet += r.pointsDelta;
      }
    }

    const tags = [];
    if (punishCount > 0) tags.push({ key: "punish", label: `处罚 ${punishCount}`, tone: "danger", filter: "punish" });
    if (muteCount > 0) tags.push({ key: "mute", label: muteDaysTotal > 0 ? `禁言 ${muteCount} (${muteDaysTotal}天)` : `禁言 ${muteCount}`, tone: "warn", filter: "mute" });
    if (moveCount > 0) tags.push({ key: "move", label: `移版 ${moveCount}`, tone: "indigo", filter: "move" });
    if (rewardCount > 0) tags.push({ key: "reward", label: `奖励 ${rewardCount}`, tone: "success", filter: "reward" });
    if (otherCount > 0 && punishCount === 0 && rewardCount === 0) {
      tags.push({ key: "other", label: `记录 ${otherCount}`, tone: "neutral", filter: "all" });
    }
    if (hasPoints && pointsDeltaNet !== 0) {
      tags.push({
        key: "points",
        label: `鸡腿 ${pointsDeltaNet > 0 ? "+" : ""}${pointsDeltaNet}`,
        tone: pointsDeltaNet < 0 ? "warn" : "success",
        filter: "all",
      });
    }
    return {
      total: list.length,
      punishCount,
      rewardCount,
      otherCount,
      muteCount,
      muteDaysTotal,
      moveCount,
      pointsDeltaNet,
      tags,
    };
  }

  const RULING_CAT_MAP = {
    inside: "内板",
    trade: "交易",
    meaningless: "无意义",
    promotion: "推广",
    info: "情报",
    tech: "技术",
    dev: "Dev",
    carpool: "拼车",
    review: "测评",
    daily: "日常",
    expose: "曝光",
    life: "生活",
    sandbox: "沙盒",
    "photo-share": "贴图",
  };

  function normalizeRulingsWebRecord(rec) {
    const req = (rec && rec.request && typeof rec.request === "object") ? rec.request : {};
    const actions = [];
    const reasonParts = [];
    let pointsDelta = null;
    let muteDays = 0;
    let moveTo = "";
    let readLevel = null;

    if (req.coin && typeof req.coin === "object") {
      const diff = Number(req.coin.coin_diff);
      if (Number.isFinite(diff)) {
        pointsDelta = diff;
        actions.push(`${diff > 0 ? "+" : ""}${diff}鸡腿`);
      }
      if (req.coin.reason) reasonParts.push(String(req.coin.reason).trim());
    }
    if (req.stardust && typeof req.stardust === "object") {
      const sd = Number(req.stardust.stardust_diff);
      if (Number.isFinite(sd)) actions.push(`${sd > 0 ? "+" : ""}${sd}星辰`);
    }
    if (req.postSummary && typeof req.postSummary === "object") {
      if (req.postSummary.category) {
        const rawCat = String(req.postSummary.category).trim();
        moveTo = RULING_CAT_MAP[rawCat] || rawCat;
        actions.push(`移动到 ${moveTo} 版块`);
      }
      if (req.postSummary.award === true) actions.push("设为推荐阅读");
      if (req.postSummary.locked === true) actions.push("锁定修改");
      else if (req.postSummary.locked === false) actions.push("解除锁定");
      if (req.postSummary.rank !== undefined && req.postSummary.rank !== null) {
        readLevel = req.postSummary.rank;
        actions.push(`阅读等级 ${req.postSummary.rank}`);
      }
    }
    if (req.suspend && typeof req.suspend === "object") {
      const st = req.suspend.status;
      const val = Number(req.suspend.value);
      if (st === false) {
        actions.push("解除禁言");
      } else if (Number.isFinite(val) && val > 0) {
        muteDays = val;
        actions.push(`用户被禁言${val}天`);
      } else if (st === true) {
        actions.push("用户禁言");
      }
    }
    if (req.hideComment && typeof req.hideComment === "object" && typeof req.hideComment.status === "boolean") {
      actions.push(req.hideComment.status ? "隐藏内容" : "恢复内容");
    }
    if (req.pinComment !== undefined) {
      const pinned = (req.pinComment && typeof req.pinComment === "object") ? req.pinComment.status : req.pinComment;
      if (typeof pinned === "boolean") actions.push(pinned ? "置顶评论" : "取消置顶");
    }
    if (req.reason) reasonParts.push(String(req.reason).trim());
    if (rec && rec.adminName) actions.push(String(rec.adminName).trim());

    const utcMs = rec && rec.createdAt ? new Date(rec.createdAt).getTime() : 0;
    const validMs = utcMs && !Number.isNaN(utcMs) ? utcMs : 0;
    const pidNum = Number(rec && rec.postId);
    const floorRaw = rec && rec.floorIndex;
    const hasFloor = typeof floorRaw === "number" && floorRaw >= 0;
    let postTarget = null;
    if (Number.isFinite(pidNum) && pidNum > 0) {
      const pidStr = String(pidNum);
      const floorStr = hasFloor ? String(floorRaw) : "";
      const pageNum = hasFloor && floorRaw > 0 ? String(Math.floor((floorRaw - 1) / 10) + 1) : "1";
      postTarget = {
        postId: pidStr,
        page: pageNum,
        floorId: floorStr,
        href: `/post-${pidStr}-${pageNum}${floorStr !== "" ? `#${floorStr}` : ""}`,
        label: floorStr !== "" ? `帖子 #${pidStr} · #${floorStr}` : `帖子 #${pidStr}`,
      };
    }

    let kind = "other";
    let kindLabel = "管理";
    if ((pointsDelta !== null && pointsDelta < 0) || muteDays > 0 || (req.hideComment && req.hideComment.status === true)) {
      kind = "punish";
      kindLabel = "处罚";
    } else if ((pointsDelta !== null && pointsDelta > 0) || (req.postSummary && req.postSummary.award === true)) {
      kind = "reward";
      kindLabel = "奖励";
    }

    return {
      recordId: rec && rec.id ? String(rec.id) : "",
      reasonText: reasonParts.filter(Boolean).join(" / ") || "-",
      cleanActions: actions.join(" ") || "-",
      pointsDelta,
      muteDays,
      moveTo,
      readLevel,
      postTarget,
      utcMs: validMs,
      beijingTime: formatUtcMsToBeijingStr(validMs),
      relTime: formatRelativeFromMs(validMs),
      kind,
      kindLabel,
    };
  }

  let _xxboxxCooldownUntil = 0;
  let _rulingsWebCooldownUntil = 0;
  let _rulingsWebSession = { csrfToken: "", cookiePair: "", ts: 0 };
  const _rulingInFlight = new Map();
  const RULING_CACHE_TTL_MS = 60 * 60 * 1000;

  function gmHttpRequest(opts) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest 不可用"));
        return;
      }
      GM_xmlhttpRequest({
        method: opts.method || "GET",
        url: opts.url,
        headers: opts.headers || {},
        data: opts.data,
        timeout: opts.timeout || 12000,
        anonymous: false,
        onload: (res) => resolve(res),
        onerror: () => reject(new Error("网络请求失败")),
        ontimeout: () => reject(new Error("请求超时")),
      });
    });
  }

  function extractCookiePairFromHeaders(rawHeaders, cookieName) {
    if (!rawHeaders) return "";
    const lines = String(rawHeaders).split(/\r?\n/);
    for (const ln of lines) {
      const m = ln.match(new RegExp(`^set-cookie:\\s*(${cookieName}=[^;\\s]+)`, "i"));
      if (m) return m[1];
    }
    return "";
  }

  async function ensureRulingsWebSession(forceRefresh = false) {
    if (!forceRefresh && _rulingsWebSession.csrfToken && Date.now() - _rulingsWebSession.ts < 8 * 60 * 1000) {
      return _rulingsWebSession;
    }
    const res = await gmHttpRequest({
      method: "POST",
      url: "https://nodeseek-rulings.898252.xyz/api/v1/search/session",
      headers: {
        Accept: "application/json",
        "X-Requested-With": "NodeSeek-Rulings-Web",
        Origin: "https://nodeseek-rulings.898252.xyz",
        Referer: "https://nodeseek-rulings.898252.xyz/",
        "Sec-Fetch-Site": "same-origin",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Dest": "empty",
      },
    });
    if (res.status === 429) {
      throw Object.assign(new Error("rate_limited"), { retryAfter: 60 });
    }
    const json = JSON.parse(res.responseText || "{}");
    if (res.status < 200 || res.status >= 300 || !json.success || !json.csrfToken) {
      throw new Error(json.message || `HTTP ${res.status}`);
    }
    const cookiePair = extractCookiePairFromHeaders(res.responseHeaders, "ns_search_session");
    _rulingsWebSession = {
      csrfToken: String(json.csrfToken),
      cookiePair,
      ts: Date.now(),
    };
    return _rulingsWebSession;
  }

  async function fetchFromRulingsWeb(username) {
    if (_rulingsWebCooldownUntil > Date.now()) {
      return {
        ok: false,
        error: "rate_limited",
        retryAfter: Math.max(1, Math.ceil((_rulingsWebCooldownUntil - Date.now()) / 1000)),
      };
    }
    let sess = await ensureRulingsWebSession(false);
    const doSearch = async (s) => {
      const headers = {
        Accept: "application/json",
        "Content-Type": "application/json; charset=utf-8",
        "X-CSRF-Token": s.csrfToken,
        "X-Requested-With": "NodeSeek-Rulings-Web",
        Origin: "https://nodeseek-rulings.898252.xyz",
        Referer: "https://nodeseek-rulings.898252.xyz/",
        "Sec-Fetch-Site": "same-origin",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Dest": "empty",
      };
      if (s.cookiePair) headers.Cookie = s.cookiePair;
      return gmHttpRequest({
        method: "POST",
        url: "https://nodeseek-rulings.898252.xyz/api/v1/search",
        headers,
        data: JSON.stringify({ target: username }),
      });
    };

    let res = await doSearch(sess);
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      sess = await ensureRulingsWebSession(true);
      res = await doSearch(sess);
    }
    if (res.status === 429) {
      const retryAfter = 60;
      _rulingsWebCooldownUntil = Date.now() + retryAfter * 1000;
      return { ok: false, error: "rate_limited", retryAfter };
    }
    const json = JSON.parse(res.responseText || "{}");
    if (res.status < 200 || res.status >= 300 || !json.success || !json.data) {
      throw new Error(json.message || `HTTP ${res.status}`);
    }
    const list = Array.isArray(json.data.records) ? json.data.records : [];
    return { ok: true, rows: list.map(normalizeRulingsWebRecord), source: "rulings-web" };
  }

  async function fetchFromXxboxxSeek(username) {
    if (_xxboxxCooldownUntil > Date.now()) {
      return {
        ok: false,
        error: "rate_limited",
        retryAfter: Math.max(1, Math.ceil((_xxboxxCooldownUntil - Date.now()) / 1000)),
      };
    }
    const viewer = getSeekViewerIdentity();
    const url = `https://api.xxboxx.de/api/seek?username=${encodeURIComponent(username)}&limit=100000&viewer=${encodeURIComponent(viewer.username)}&viewer_uid=${encodeURIComponent(viewer.uid)}`;
    let data = null;
    try {
      const resp = await fetch(url, { cache: "no-store" });
      data = await resp.json();
    } catch (_) {
      const res = await gmHttpRequest({ method: "GET", url, headers: { Accept: "application/json" } });
      data = JSON.parse(res.responseText || "{}");
    }
    if (!data || !data.ok) {
      if (data && data.error === "rate_limited") {
        const retryAfter = Math.max(5, Number(data.retry_after) || 60);
        _xxboxxCooldownUntil = Date.now() + retryAfter * 1000;
        return { ok: false, error: "rate_limited", retryAfter };
      }
      throw new Error((data && data.error) || "query_failed");
    }
    return { ok: true, rows: (Array.isArray(data.rows) ? data.rows : []).map(normalizeRulingRow), source: "xxboxx" };
  }

  async function fetchUserRulingRecords(username, force = false) {
    const cleanName = String(username || "").trim();
    if (!cleanName || cleanName === "Seeker") {
      return { ok: false, error: "invalid_username", rows: [] };
    }
    const cacheKey = cleanName.toLowerCase();
    const cached = state.rulingCache && state.rulingCache[cacheKey];
    if (!force && cached && Array.isArray(cached.rows) && Date.now() - (cached.ts || 0) < RULING_CACHE_TTL_MS) {
      return { ok: true, rows: cached.rows, fromCache: true, ts: cached.ts, source: cached.source || "cache" };
    }

    if (!force && _rulingInFlight.has(cacheKey)) {
      return _rulingInFlight.get(cacheKey);
    }

    const reqPromise = (async () => {
      let lastErr = "query_failed";
      let lastRetryAfter = 0;

      const trySource = async (fn) => {
        try {
          const res = await fn(cleanName);
          if (res && res.ok) return res;
          if (res && res.error === "rate_limited") {
            lastErr = "rate_limited";
            lastRetryAfter = Math.max(lastRetryAfter, Number(res.retryAfter) || 60);
          } else if (res && res.error) {
            lastErr = res.error;
          }
        } catch (err) {
          if (err && err.message === "rate_limited") {
            lastErr = "rate_limited";
            lastRetryAfter = Math.max(lastRetryAfter, Number(err.retryAfter) || 60);
          } else {
            lastErr = (err && err.message) || "query_failed";
          }
        }
        return null;
      };

      const res = (await trySource(fetchFromXxboxxSeek)) || (await trySource(fetchFromRulingsWeb));
      if (res && res.ok) {
        state.rulingCache[cacheKey] = {
          ts: Date.now(),
          username: cleanName,
          source: res.source || "xxboxx",
          rows: res.rows,
        };
        pruneTimedCache(state.rulingCache, 180, 120);
        scheduleSaveJson(LS.RULING_CACHE, state.rulingCache);
        return { ok: true, rows: res.rows, fromCache: false, ts: Date.now(), source: res.source };
      }

      const staleRows = cached && Array.isArray(cached.rows) ? cached.rows : [];
      return {
        ok: false,
        error: lastErr,
        retryAfter: lastRetryAfter,
        rows: staleRows,
        fromCache: staleRows.length > 0,
        source: (cached && cached.source) || "",
      };
    })().finally(() => {
      _rulingInFlight.delete(cacheKey);
    });

    _rulingInFlight.set(cacheKey, reqPromise);
    return reqPromise;
  }

  // ==========================================================================
  // Module: 03-styles.js
  // ==========================================================================
  function injectStyles() {
    if (document.getElementById("nsc-v7-styles")) return;
    const style = document.createElement("style");
    style.id = "nsc-v7-styles";
    style.textContent = `
      :root {
        --mac-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;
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
      }

      body.nsc-app-active.dark-layout {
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
      body.nsc-app-active.dark-layout .CodeMirror-cursor { border-left-color: #f2f2f7 !important; }
      body.nsc-app-active.dark-layout .CodeMirror-selected { background: rgba(10, 132, 255, 0.30) !important; }
      body.nsc-app-active.dark-layout .nsc-msg.is-self .nsc-bubble,
      body.nsc-app-active.dark-layout .nsc-thread-item.is-self-thread .nsc-thread-content {
        background: linear-gradient(180deg, #1a8cff 0%, #006ee6 100%);
      }
      body.nsc-app-active.dark-layout .nsc-op-pill { background: rgba(255, 159, 10, 0.18); color: #ffb340; }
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
        --nsc-muted: #7b6b59;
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
      body.nsc-app-active.nsc-theme-dusk #nsk-head .search-box input {
        background: rgba(250, 244, 232, 0.85) !important;
        border-color: rgba(115, 86, 52, 0.18) !important;
        color: #3a3025 !important;
      }
      body.nsc-app-active.nsc-theme-dusk #nsk-head .search-hint,
      body.nsc-app-active.dark-layout #nsk-head .search-hint {
        background: var(--nsc-bg-card) !important;
        border: 1px solid var(--nsc-border) !important;
        color: var(--nsc-text) !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-msg.is-self .nsc-bubble,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-item.is-self-thread .nsc-thread-content {
        background: linear-gradient(180deg, #5177ad 0%, #3d6094 100%);
        box-shadow: 0 2px 8px rgba(61, 96, 148, 0.22);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse { color: #9c4e12; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse:hover { background: rgba(184, 98, 28, 0.11); color: #84400c; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse.is-active {
        background: linear-gradient(135deg, #c97329, #a85513); color: #fff;
        box-shadow: 0 2px 8px rgba(184, 98, 28, 0.24);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(184, 98, 28, 0.14); color: #9c4e12; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg { color: #b34a2f; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg:hover { background: rgba(179, 74, 47, 0.11); color: #963820; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(179, 74, 47, 0.14); color: #a84126; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-msg.is-active {
        background: linear-gradient(135deg, #cf6749, #b34a2f); color: #fff;
        box-shadow: 0 2px 8px rgba(179, 74, 47, 0.24);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board { color: #594a3a; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board:hover { background: rgba(120, 88, 52, 0.09); color: #3a3025; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(120, 88, 52, 0.13); color: #785834; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-board.is-active { background: #b8621c; color: #fff; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-admin { color: #7b6750; }
      body.nsc-app-active.nsc-theme-dusk .nsc-nav-item.group-admin:hover { background: rgba(120, 88, 52, 0.10); color: #9c4e12; }
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill { background: rgba(68, 104, 158, 0.12); color: #3d6094; }

      #nsc-mode-switch-btn {
        font-family: var(--mac-font);
        display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px; margin-left: 8px;
        border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
        font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
      }
      #nsc-mode-switch-btn:hover { filter: brightness(1.06); }
      body:not(.nsc-app-active) #nsc-mode-switch-btn { background: rgba(128,128,128,0.12); color: inherit; }

      body.nsc-app-active { overflow: hidden !important; height: 100vh !important; font-family: var(--mac-font); }
      body.nsc-app-active header { position: relative; z-index: 600; height: 40px !important; backdrop-filter: blur(18px); }
      body.nsc-app-active footer,
      body.nsc-app-active #fast-nav-button-group,
      body.nsc-app-active #nsk-frame { display: none !important; }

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
        display: none; box-sizing: border-box; width: min(1600px, 98.5vw); height: calc(100vh - 48px);
        margin: 4px auto; border-radius: 16px;
        box-shadow: var(--nsc-shadow); overflow: hidden; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      body.nsc-app-active #nsc-app-shell { display: flex; }

      #nsc-app-shell ::-webkit-scrollbar { width: 6px; height: 6px; }
      #nsc-app-shell ::-webkit-scrollbar-thumb { background: rgba(128,128,128,0.28); border-radius: 999px; }
      #nsc-app-shell ::-webkit-scrollbar-track { background: transparent; }

      .nsc-pane-nav {
        width: 154px; flex: 0 0 154px; box-sizing: border-box;
        background: var(--nsc-bg-nav); backdrop-filter: blur(28px) saturate(180%);
        border-right: 1px solid var(--nsc-border);
        display: flex; flex-direction: column;
        padding: 8px 7px 6px; gap: 2px; overflow: hidden;
        position: relative; isolation: isolate;
      }
      .nsc-pane-list,
      .nsc-pane-chat,
      .nsc-pane-right {
        position: relative; isolation: isolate; overflow: hidden;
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
        display: inline-flex; align-items: center; gap: 1px; padding: 2px;
        border-radius: 7px; background: var(--nsc-hover); border: 1px solid var(--nsc-border);
      }
      .nsc-theme-btn {
        width: 19px; height: 17px; border: none; border-radius: 5px; padding: 0;
        background: transparent; color: var(--nsc-muted); cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.12s ease;
      }
      .nsc-theme-btn svg { width: 11px; height: 11px; }
      .nsc-theme-btn:hover { color: var(--nsc-text); }
      .nsc-theme-btn.is-active {
        background: var(--nsc-bg-card); color: var(--nsc-accent);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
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
        min-width: 17px; height: 15px; padding: 0 5px; border-radius: 999px;
        background: var(--nsc-accent); color: #fff; font-size: 9.5px; font-weight: 700;
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
      }
      /* macOS 分区色彩搭配：浏览(访达蓝) / 消息中心(樱花粉) / 版块(清雅靛蓝) / 站务(暖琥珀) */
      .nsc-nav-item.group-browse { color: #007aff; }
      body.dark-layout .nsc-nav-item.group-browse { color: #7bc0ff; }
      .nsc-nav-item.group-browse:hover { background: rgba(0, 122, 255, 0.09); color: #0066d6; }
      body.dark-layout .nsc-nav-item.group-browse:hover { background: rgba(56, 139, 253, 0.14); color: #a8d7ff; }
      .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(0, 122, 255, 0.13); color: #007aff; }
      body.dark-layout .nsc-nav-item.group-browse .nsc-nav-badge { background: rgba(56, 139, 253, 0.20); color: #8ac9ff; }
      .nsc-nav-item.group-browse.is-active,
      body.dark-layout .nsc-nav-item.group-browse.is-active {
        background: linear-gradient(135deg, #2b7de9, #1f6feb); color: #fff;
        box-shadow: 0 2px 10px rgba(31, 111, 235, 0.30);
      }

      .nsc-nav-item.group-msg { color: #f45b9a; font-weight: 600; }
      body.dark-layout .nsc-nav-item.group-msg { color: #f592ba; }
      .nsc-nav-item.group-msg:hover { background: rgba(244, 114, 182, 0.13); color: #ec4899; }
      body.dark-layout .nsc-nav-item.group-msg:hover { background: rgba(244, 114, 182, 0.14); color: #ffb3d1; }
      .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(244, 114, 182, 0.18); color: #ec4899; }
      body.dark-layout .nsc-nav-item.group-msg .nsc-nav-badge { background: rgba(244, 114, 182, 0.20); color: #ffaad0; }
      .nsc-nav-item.group-msg.is-active,
      body.dark-layout .nsc-nav-item.group-msg.is-active {
        background: linear-gradient(135deg, #ff7eb3, #f45b9a); color: #fff;
        box-shadow: 0 2px 8px rgba(244, 91, 154, 0.30);
      }

      .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(88, 86, 214, 0.11); color: #5856d6; }
      body.dark-layout .nsc-nav-item.group-board .nsc-nav-badge { background: rgba(120, 118, 255, 0.22); color: #a5a3ff; }

      .nsc-nav-item.group-admin { color: #8b7355; }
      body.dark-layout .nsc-nav-item.group-admin { color: #c4a47c; }
      .nsc-nav-item.group-admin:hover { background: rgba(245, 158, 11, 0.10); color: #d97706; }
      body.dark-layout .nsc-nav-item.group-admin:hover { background: rgba(245, 158, 11, 0.12); color: #fbbf24; }

      .nsc-sn-card {
        display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; margin-bottom: 2px;
        border-radius: 8px; border: 1px solid transparent; cursor: pointer;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .nsc-sn-card:hover { background: var(--nsc-hover); border-color: var(--nsc-border); }
      .nsc-sn-card.is-selected { background: var(--nsc-active-item); }
      .nsc-sn-card.is-read { opacity: 0.78; }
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
        color: #007aff; font-weight: 600; background: rgba(0, 122, 255, 0.10);
        padding: 0 4px; border-radius: 4px; display: inline;
      }
      body.dark-layout .nsc-sn-user { color: #64b5ff; background: rgba(10, 132, 255, 0.20); }
      .nsc-sn-kw-post {
        color: #15803d; font-weight: 600; background: rgba(52, 199, 89, 0.15);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-post { color: #4ade80; background: rgba(48, 209, 88, 0.20); }
      .nsc-sn-kw-comment {
        color: #c2410c; font-weight: 600; background: rgba(255, 149, 0, 0.16);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-comment { color: #fbbf24; background: rgba(255, 159, 10, 0.22); }
      .nsc-sn-kw-reward {
        color: #be185d; font-weight: 600; background: rgba(255, 45, 85, 0.13);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      body.dark-layout .nsc-sn-kw-reward { color: #ff7aa8; background: rgba(255, 55, 95, 0.22); }
      .nsc-sn-kw-warn {
        color: #dc2626; font-weight: 600; background: rgba(255, 59, 48, 0.14);
        padding: 0 4px; border-radius: 4px; display: inline; font-size: 11px;
      }
      .nsc-sn-post { color: #5856d6; font-weight: 600; text-decoration: none; }
      body.dark-layout .nsc-sn-post { color: #9c9aff; }
      .nsc-sn-post:hover { text-decoration: underline; }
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
      .nsc-list-head { padding: 10px 10px 8px; border-bottom: 1px solid var(--nsc-border); display: flex; flex-direction: column; gap: 7px; }
      .nsc-list-title-row { display: flex; align-items: center; justify-content: space-between; font-size: 14px; font-weight: 700; }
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
      .nsc-search-clear svg { width: 13px; height: 13px; }
      .nsc-list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 4px; flex-wrap: nowrap; min-width: 0; }
      .nsc-seg-tabs { display: inline-flex; background: var(--nsc-hover); border-radius: 8px; padding: 2px; gap: 2px; }
      .nsc-seg-btn {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 6px; cursor: pointer;
      }
      .nsc-seg-btn.is-active { background: var(--nsc-bg-card); color: var(--nsc-text); box-shadow: 0 1px 3px rgba(0,0,0,0.10); }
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
      .nsc-mini-btn {
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-muted);
        font-size: 11px; padding: 3px 7px; border-radius: 6px; cursor: pointer; white-space: nowrap;
        display: inline-flex; align-items: center; justify-content: center; gap: 3px; flex-shrink: 0;
      }
      .nsc-mini-btn:hover, .nsc-mini-btn.is-active { color: var(--nsc-accent); border-color: var(--nsc-accent); }

      .nsc-topic-scroll { flex: 1; overflow-y: auto; padding: 6px; }
      .nsc-topic-item {
        display: flex; align-items: flex-start; gap: 8px; padding: 8px 9px; margin-bottom: 2px;
        border-radius: 9px; cursor: pointer; transition: background 0.12s ease;
      }
      .nsc-topic-item:hover { background: var(--nsc-hover); }
      .nsc-topic-item.is-selected { background: var(--nsc-active-item); }
      .nsc-topic-item.is-read .nsc-topic-title { color: var(--nsc-muted); font-weight: 400; }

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
      .nsc-badge-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--nsc-accent); flex: 0 0 7px; margin-top: 5px; }
      .nsc-badge-delta { padding: 1px 5px; border-radius: 999px; background: var(--nsc-accent); color: #fff; font-size: 10px; font-weight: 700; flex: 0 0 auto; }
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
        width: 14px; height: 42px; padding: 0; border-radius: 5px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center;
        font-size: 11px; font-weight: 700; line-height: 1; cursor: pointer;
        opacity: 0.42; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        transition: opacity 0.14s ease, color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
      }
      .nsc-pane-toggle:hover,
      .nsc-pane-toggle.is-collapsed {
        opacity: 0.96; color: var(--nsc-accent); border-color: var(--nsc-accent);
      }
      .nsc-pane-divider.for-nav .nsc-pane-toggle.is-collapsed {
        left: 2px; transform: translate(0, -50%);
      }
      #nsc-app-shell.is-nav-collapsed.is-list-collapsed .nsc-pane-divider.for-nav .nsc-pane-toggle {
        top: 42%;
      }
      #nsc-app-shell.is-nav-collapsed.is-list-collapsed .nsc-pane-divider.for-list .nsc-pane-toggle {
        top: 58%;
      }
      .nsc-pane-divider.for-list .nsc-pane-toggle.is-collapsed {
        left: 2px; transform: translate(0, -50%);
      }
      .nsc-pane-divider.for-right .nsc-pane-toggle.is-collapsed {
        left: auto; right: 2px; transform: translate(0, -50%);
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
        flex: 0 0 auto;
        padding: 8px 16px; border-bottom: 1px solid var(--nsc-border); background: var(--nsc-bg-right);
        display: flex; flex-direction: column; gap: 5px;
      }
      .nsc-chat-title-row { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; min-width: 0; width: 100%; }
      .nsc-chat-title {
        display: block; flex: 1 1 auto; min-width: 0;
        font-size: 14.5px; font-weight: 700; line-height: 1.44; padding: 1px 0;
        color: var(--nsc-text); overflow-wrap: anywhere; word-break: break-word;
        transition: color 0.14s ease;
      }
      .nsc-chat-title.is-copyable { cursor: pointer; }
      .nsc-chat-title.is-copyable:hover { color: var(--nsc-accent); }
      .nsc-chat-copy-tip {
        display: none; flex: 0 0 auto; font-size: 11px; font-weight: 600;
        padding: 1px 7px; border-radius: 999px;
        background: rgba(52, 199, 89, 0.16); color: #16a34a;
      }
      .nsc-chat-copy-tip.is-show { display: inline-flex; align-items: center; }
      .nsc-chat-meta-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; min-width: 0;
      }
      .nsc-chat-subtitle { font-size: 11px; color: var(--nsc-muted); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .nsc-chat-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 3px; margin-left: auto; }
      .nsc-pill-btn {
        padding: 4px 8px; border-radius: 7px; border: 1px solid transparent;
        background: transparent; color: var(--nsc-muted); font-size: 11.5px; font-weight: 500; cursor: pointer;
        display: inline-flex; align-items: center; gap: 4px; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-pill-btn svg { width: 12.5px; height: 12.5px; flex: 0 0 12.5px; }
      .nsc-pill-btn:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-pill-btn.is-active { background: var(--nsc-accent-soft); color: var(--nsc-accent); font-weight: 600; }
      .nsc-pill-btn.is-collect.is-active { background: rgba(245, 158, 11, 0.15); color: #d97706; font-weight: 600; }
      .nsc-pill-btn.is-collect.is-active svg { fill: currentColor; }

      .nsc-floor-jump-box {
        display: inline-flex; align-items: center; border: 1px solid var(--nsc-border);
        border-radius: 7px; background: var(--nsc-hover); padding: 1px 3px 1px 8px; gap: 3px;
        margin-right: 2px;
      }
      .nsc-floor-jump-input { width: 44px; border: none; background: transparent; color: var(--nsc-text); font-size: 11px; outline: none; }
      .nsc-floor-jump-btn {
        border: none; background: transparent; color: var(--nsc-accent);
        font-size: 11px; font-weight: 600; border-radius: 5px; padding: 2px 6px; cursor: pointer;
      }
      .nsc-floor-jump-btn:hover { background: var(--nsc-accent-soft); }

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
      .nsc-lv-pill { font-size: 10px; padding: 1px 6px; border-radius: 5px; background: rgba(0, 122, 255, 0.09); color: var(--nsc-accent); font-weight: 600; }
      .nsc-op-pill { font-size: 10px; padding: 1px 6px; border-radius: 5px; background: rgba(245, 158, 11, 0.14); color: #d97706; font-weight: 700; }
      .nsc-pin-pill {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: rgba(255, 59, 48, 0.13); color: #ff3b30; font-weight: 700;
        display: inline-flex; align-items: center; gap: 3px;
      }
      .nsc-pin-pill svg { width: 10px; height: 10px; }
      .nsc-floor-tag { font-size: 10px; padding: 1px 6px; border-radius: 5px; background: var(--nsc-hover); color: var(--nsc-muted); font-weight: 600; cursor: pointer; }
      .nsc-floor-tag:hover { color: var(--nsc-accent); }
      .nsc-floor-tag.is-op-floor { background: rgba(245, 158, 11, 0.12); color: #d97706; }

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
      .nsc-msg.is-self .nsc-bubble {
        background: linear-gradient(180deg, #1686ff 0%, #007aff 100%);
        color: var(--nsc-bubble-self-text);
        border-radius: 14px 14px 4px 14px; border-color: transparent;
        box-shadow: 0 2px 8px rgba(0, 122, 255, 0.22);
      }

      /* 帖子/评论正文超链接绿色高亮（排除楼层引用、卡片与图片链接） */
      .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link),
      .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link) {
        color: #059669;
        background: rgba(16, 185, 129, 0.10);
        padding: 0 4px;
        border-radius: 5px;
        text-decoration: underline;
        text-underline-offset: 2px;
        text-decoration-color: rgba(5, 150, 105, 0.45);
        font-weight: 500;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover,
      .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover {
        color: #047857;
        background: rgba(16, 185, 129, 0.18);
      }
      body.nsc-app-active.dark-layout .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link),
      body.nsc-app-active.dark-layout .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link) {
        color: #34d399;
        background: rgba(52, 211, 153, 0.14);
        text-decoration-color: rgba(52, 211, 153, 0.45);
      }
      body.nsc-app-active.dark-layout .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover,
      body.nsc-app-active.dark-layout .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover {
        color: #6ee7b7;
        background: rgba(52, 211, 153, 0.24);
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link),
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link) {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.18);
        text-decoration-color: rgba(255, 255, 255, 0.72);
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover,
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content a[href]:not(.nsc-floor-ref):not(.nsc-sn-post):not(.nsc-sd-link):hover {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.28);
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble .nsc-table-wrap a[href],
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content .nsc-table-wrap a[href] {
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
        width: 22px; height: 22px; padding: 0; border-radius: 999px;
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

      /* 帖子多图自适应宫格画廊（按图片比例动态适配 1/2/3 列与容器比例，完整缩放不裁切、不变形） */
      .nsc-img-grid {
        display: grid; grid-template-columns: repeat(3, 1fr);
        gap: 7px; margin: 6px 0; width: min(100%, 580px);
        --nsc-grid-ar: 4 / 3;
      }
      .nsc-img-grid.cols-1 {
        grid-template-columns: 1fr;
        width: min(100%, 580px);
      }
      .nsc-img-grid.cols-2 {
        grid-template-columns: repeat(2, 1fr);
        width: min(100%, 560px);
      }
      .nsc-img-grid.ratio-wide { --nsc-grid-ar: 16 / 10; }
      .nsc-img-grid.ratio-landscape { --nsc-grid-ar: 4 / 3; }
      .nsc-img-grid.ratio-square { --nsc-grid-ar: 1 / 1; width: min(100%, 520px); }
      .nsc-img-grid.cols-2.ratio-square { width: min(100%, 440px); }
      .nsc-img-grid.ratio-portrait { --nsc-grid-ar: 3 / 4; width: min(100%, 520px); }
      .nsc-img-grid.cols-2.ratio-portrait { width: min(100%, 440px); }

      .nsc-img-grid img.nsc-zoomable-img {
        width: 100% !important; height: auto !important;
        aspect-ratio: var(--nsc-grid-ar, 4 / 3);
        max-width: none !important; max-height: none !important;
        object-fit: contain !important; margin: 0 !important; border-radius: 9px;
        background: rgba(128, 128, 128, 0.06);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .nsc-img-grid.ratio-banner img.nsc-zoomable-img {
        aspect-ratio: auto !important;
        max-height: 280px !important;
      }
      .nsc-img-grid img.nsc-zoomable-img:hover {
        transform: scale(1.015); box-shadow: 0 5px 16px rgba(0,0,0,0.16);
      }

      /* 测评帖魔术标签页 (.nsk-magic-tabs) 适配与交互样式（保持原生直系结构，避免触发站点校验提示） */
      .nsc-bubble .nsk-magic-tabs,
      .nsc-thread-content .nsk-magic-tabs {
        display: flex !important; flex-wrap: wrap !important; align-items: center; gap: 4px;
        width: 100%; box-sizing: border-box;
        margin: 8px 0; padding: 8px 10px 10px !important;
        border: 1px solid var(--nsc-border) !important; border-radius: 12px !important;
        background: var(--nsc-bg-card) !important; color: var(--nsc-text) !important;
        overflow: hidden;
      }
      .nsc-bubble .nsk-magic-tab-title,
      .nsc-thread-content .nsk-magic-tab-title {
        display: inline-flex !important; align-items: center; order: 0 !important;
        padding: 4px 10px !important; margin: 0 !important;
        border-radius: 7px !important; border: 1px solid transparent !important;
        font-size: 12px !important; font-weight: 500;
        color: var(--nsc-muted) !important; background: transparent !important;
        cursor: pointer; user-select: none; transition: all 0.13s ease;
      }
      .nsc-bubble .nsk-magic-tab-title:hover,
      .nsc-thread-content .nsk-magic-tab-title:hover {
        color: var(--nsc-text) !important; background: var(--nsc-hover) !important;
      }
      .nsc-bubble .nsk-magic-tab-title.is-active,
      .nsc-bubble .nsk-magic-tab-title.active,
      .nsc-thread-content .nsk-magic-tab-title.is-active,
      .nsc-thread-content .nsk-magic-tab-title.active {
        color: var(--nsc-accent) !important; background: var(--nsc-accent-soft) !important;
        border-color: rgba(0, 122, 255, 0.22) !important; font-weight: 600 !important;
        box-shadow: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body,
      .nsc-thread-content .nsk-magic-tab-body {
        order: 100 !important; flex: 0 0 100% !important; width: 100% !important;
        box-sizing: border-box !important; margin: 6px 0 0 !important;
        padding: 10px 2px 2px !important;
        border-top: 1px solid var(--nsc-border) !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img {
        margin: 4px auto !important;
        width: auto !important; max-width: 100% !important;
        height: auto !important; max-height: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full {
        width: 100% !important;
      }

      .nsc-bubble pre {
        position: relative; max-width: 100%; overflow-x: auto;
        padding: 12px 12px 10px; border-radius: 9px; background: rgba(0,0,0,0.05);
        border: 1px solid var(--nsc-border);
      }
      body.dark-layout .nsc-bubble pre { background: rgba(0,0,0,0.34); }
      .nsc-bubble pre.has-copy-btn { padding-top: 28px; }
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
      .nsc-thread-content pre:hover .nsc-copy-code-btn { opacity: 1; }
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
      .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: #f1f5f9 !important;
        color: #1e293b !important;
        border: 1px solid var(--nsc-border);
      }
      body.nsc-theme-dusk .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-theme-dusk .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: #e9e4d9 !important;
        color: #2d2926 !important;
      }
      body.dark-layout .nsc-bubble pre:not(.nsc-ansi-pre),
      body.dark-layout .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: rgba(15, 23, 42, 0.72) !important;
        color: #e2e8f0 !important;
      }
      .nsc-bubble pre:not(.nsc-ansi-pre) code,
      .nsc-thread-content pre:not(.nsc-ansi-pre) code,
      .nsc-bubble pre:not(.nsc-ansi-pre) .hljs,
      .nsc-thread-content pre:not(.nsc-ansi-pre) .hljs {
        background: transparent !important;
        color: inherit !important;
        padding: 0 !important;
      }

      /* ANSI 终端代码块渲染样式 */
      .nsc-bubble pre.nsc-ansi-pre,
      .nsc-thread-content pre.nsc-ansi-pre {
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
      .nsc-thread-content pre.nsc-ansi-pre code {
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
        background: var(--nsc-quote-bg); border-radius: 6px; font-size: 12px; color: var(--nsc-muted);
        max-height: 68px; overflow: hidden; cursor: pointer;
      }
      .nsc-msg.is-op-card .nsc-bubble blockquote,
      .nsc-bubble blockquote.is-expanded,
      .nsc-thread-content blockquote.is-expanded { max-height: none; overflow: visible; }
      .nsc-msg.is-op-card .nsc-bubble blockquote { cursor: default; }

      /* NodeSeek .post-content Markdown 语法样式（标题/分割线/列表/行内代码） */
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3, .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3, .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6 {
        margin: 10px 0 6px; font-weight: 700; line-height: 1.42;
      }
      .nsc-bubble h1, .nsc-thread-content h1 { font-size: 1.28em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h2, .nsc-thread-content h2 { font-size: 1.15em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h3, .nsc-thread-content h3 { font-size: 1.06em; }
      .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6 {
        font-size: 1em; color: var(--nsc-text);
      }
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3 { color: #0e8a4d; }
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h1,
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h2,
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble h3,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h1,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h2,
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content h3 { color: #15803d; }
      body.nsc-app-active.dark-layout .nsc-bubble h1,
      body.nsc-app-active.dark-layout .nsc-bubble h2,
      body.nsc-app-active.dark-layout .nsc-bubble h3,
      body.nsc-app-active.dark-layout .nsc-thread-content h1,
      body.nsc-app-active.dark-layout .nsc-thread-content h2,
      body.nsc-app-active.dark-layout .nsc-thread-content h3 { color: #34d399; }
      .nsc-msg.is-self .nsc-bubble h1,
      .nsc-msg.is-self .nsc-bubble h2,
      .nsc-msg.is-self .nsc-bubble h3,
      .nsc-msg.is-self .nsc-bubble h4,
      .nsc-msg.is-self .nsc-bubble h5,
      .nsc-msg.is-self .nsc-bubble h6,
      .nsc-thread-item.is-self-thread .nsc-thread-content h1,
      .nsc-thread-item.is-self-thread .nsc-thread-content h2,
      .nsc-thread-item.is-self-thread .nsc-thread-content h3,
      .nsc-thread-item.is-self-thread .nsc-thread-content h4,
      .nsc-thread-item.is-self-thread .nsc-thread-content h5,
      .nsc-thread-item.is-self-thread .nsc-thread-content h6 { color: #ffffff !important; }
      .nsc-msg.is-self .nsc-bubble h1,
      .nsc-msg.is-self .nsc-bubble h2,
      .nsc-thread-item.is-self-thread .nsc-thread-content h1,
      .nsc-thread-item.is-self-thread .nsc-thread-content h2 {
        border-bottom-color: rgba(255, 255, 255, 0.28);
      }
      .nsc-bubble hr, .nsc-thread-content hr {
        border: none; border-top: 1px solid var(--nsc-border); margin: 10px 0;
      }
      .nsc-msg.is-self .nsc-bubble hr,
      .nsc-thread-item.is-self-thread .nsc-thread-content hr {
        border-top-color: rgba(255, 255, 255, 0.28);
      }
      .nsc-bubble ul, .nsc-bubble ol,
      .nsc-thread-content ul, .nsc-thread-content ol {
        margin: 6px 0; padding-left: 20px;
      }
      .nsc-bubble li, .nsc-thread-content li { margin: 2px 0; }
      .nsc-bubble code:not(pre code),
      .nsc-thread-content code:not(pre code) {
        background: rgba(0, 0, 0, 0.055); color: #c7254e;
        padding: 1px 5px; border-radius: 5px; font-size: 0.9em;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble code:not(pre code),
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content code:not(pre code) {
        background: rgba(120, 88, 52, 0.11); color: #9a3412;
      }
      .nsc-msg.is-self .nsc-bubble blockquote,
      .nsc-thread-item.is-self-thread .nsc-thread-content blockquote {
        color: rgba(255, 255, 255, 0.92);
        background: rgba(255, 255, 255, 0.14);
        border-left-color: rgba(255, 255, 255, 0.72);
      }
      .nsc-msg.is-self .nsc-bubble code:not(pre code),
      .nsc-thread-item.is-self-thread .nsc-thread-content code:not(pre code) {
        background: rgba(255, 255, 255, 0.20) !important;
        color: #ffffff !important;
        padding: 1px 5px;
        border-radius: 5px;
      }
      .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre),
      .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: rgba(15, 23, 42, 0.42) !important;
        color: #f8fafc !important;
        border-color: rgba(255, 255, 255, 0.16);
      }
      .nsc-msg.is-self .nsc-bubble ::selection,
      .nsc-thread-item.is-self-thread .nsc-thread-content ::selection {
        background: rgba(255, 255, 255, 0.32);
        color: #ffffff;
      }
      a.nsc-floor-ref {
        display: inline-block; padding: 0 5px; margin: 0 1px; border-radius: 5px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent) !important;
        font-weight: 600; font-size: 12px; text-decoration: none !important; cursor: pointer;
      }
      .nsc-msg.is-self a.nsc-floor-ref,
      .nsc-thread-item.is-self-thread a.nsc-floor-ref {
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff !important;
      }
      a.nsc-floor-ref:hover { text-decoration: underline !important; }

      /* TG / macOS 风格：赞/鸡腿/踩/评论有数据时直接显示轻质紧凑徽章 */
      .nsc-reactions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .nsc-reactions:empty { display: none; }
      .nsc-react-pill {
        display: inline-flex; align-items: center; gap: 3.5px;
        padding: 2px 7px; border-radius: 7px;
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
        height: 21px; width: 22px; padding: 0; border-radius: 6px;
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
      .nsc-thread-toggle {
        align-self: flex-start; border: none; background: var(--nsc-accent-soft); color: var(--nsc-accent);
        font-size: 11px; font-weight: 600; padding: 2px 9px; border-radius: 999px; cursor: pointer; margin-top: 2px;
      }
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
      .nsc-thread-item.is-self-thread .nsc-thread-content {
        background: linear-gradient(180deg, #1686ff 0%, #007aff 100%);
        color: #fff; border-color: transparent;
      }
      .nsc-thread-item.is-self-thread .nsc-thread-content a { color: #ffffff; }
      .nsc-thread-content p { margin: 3px 0; }
      .nsc-thread-content > p:first-child { margin-top: 0; }
      .nsc-thread-content > p:last-child { margin-bottom: 0; }

      .nsc-chat-pager { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 0; flex-wrap: wrap; }
      .nsc-chat-pager .nsc-pager-btn {
        padding: 3px 9px; border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted);
        font-size: 11.5px; font-weight: 500; cursor: pointer;
        transition: border-color 0.12s ease, color 0.12s ease, background 0.12s ease;
      }
      .nsc-chat-pager .nsc-pager-btn:hover {
        border-color: var(--nsc-accent); color: var(--nsc-text);
      }
      .nsc-chat-pager .nsc-pager-btn.is-loaded {
        background: var(--nsc-accent-soft); border-color: rgba(0, 122, 255, 0.28);
        color: var(--nsc-accent); font-weight: 600;
      }
      body.nsc-app-active.dark-layout .nsc-chat-pager .nsc-pager-btn.is-loaded {
        color: #7cc0ff; border-color: rgba(10, 132, 255, 0.42);
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-chat-pager .nsc-pager-btn.is-loaded {
        border-color: rgba(184, 98, 28, 0.34);
      }
      .nsc-chat-pager .nsc-pager-btn.is-current,
      body.nsc-app-active .nsc-chat-pager .nsc-pager-btn.is-current {
        background: var(--nsc-accent) !important; border-color: var(--nsc-accent) !important;
        color: #ffffff !important; font-weight: 600;
      }

      .nsc-composer-dock {
        border-top: 1px solid var(--nsc-border);
        background: var(--nsc-bg-right);
        padding: 4px 6px 5px;
        flex: 0 0 auto;
        position: relative;
        overflow-anchor: none;
      }
      .nsc-composer-box,
      .nsc-composer-dock .md-editor,
      #nsc-np-editor-host .md-editor {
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
      #nsc-np-editor-host .md-editor:focus-within {
        border-color: var(--nsc-accent) !important;
        box-shadow: 0 0 0 2.5px var(--nsc-accent-soft) !important;
      }
      .nsc-composer-dock #editor-body,
      #nsc-np-editor-host #editor-body { background: transparent !important; position: static !important; margin: 0 !important; padding: 0 !important; }
      .nsc-composer-dock #cm-editor-wrapper,
      .nsc-composer-dock .content-area,
      .nsc-composer-dock .split-view-container,
      #nsc-np-editor-host #cm-editor-wrapper,
      #nsc-np-editor-host .content-area,
      #nsc-np-editor-host .split-view-container {
        min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 0 !important;
      }

      .nsc-composer-header,
      .nsc-composer-dock .tab-select.window_header,
      #nsc-np-editor-host .tab-select.window_header {
        display: flex !important; align-items: center !important; flex-wrap: nowrap !important; gap: 3px !important;
        width: 100% !important; box-sizing: border-box !important;
        padding: 2px 8px !important; height: auto !important; min-height: 25px !important;
        overflow-x: auto !important; scrollbar-width: none !important;
        background: var(--nsc-hover) !important; border-bottom: 1px solid var(--nsc-border) !important;
        border-radius: 10px 10px 0 0 !important;
      }
      .nsc-composer-dock .tab-select.window_header .editor-top-button,
      #nsc-np-editor-host .tab-select.window_header .editor-top-button {
        padding: 2px 5px !important; margin: 0 1px !important; flex: 0 0 auto !important;
        border-radius: 5px !important;
      }
      .nsc-composer-dock .tab-select.window_header::-webkit-scrollbar,
      .nsc-composer-dock .mde-toolbar::-webkit-scrollbar,
      #nsc-np-editor-host .tab-select.window_header::-webkit-scrollbar,
      #nsc-np-editor-host .mde-toolbar::-webkit-scrollbar { display: none !important; }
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

      .nsc-nodeimage-btn {
        display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 6px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        color: var(--nsc-text) !important; font-size: 11px; font-weight: 600; text-decoration: none !important;
        cursor: pointer; margin-left: 0;
      }
      .nsc-nodeimage-btn:hover { border-color: var(--nsc-accent); color: var(--nsc-accent) !important; background: var(--nsc-accent-soft); }

      .nsc-mde-toolbar,
      .nsc-composer-dock .mde-toolbar,
      #nsc-np-editor-host .mde-toolbar {
        display: flex; align-items: center !important; flex-wrap: nowrap !important; gap: 2px !important;
        padding: 3px 6px !important; height: auto !important; min-height: 26px !important;
        background: rgba(0, 122, 255, 0.035) !important;
        overflow-x: auto !important; scrollbar-width: none !important;
        border-bottom: 1px solid var(--nsc-border) !important;
      }
      .nsc-mde-toolbar.is-toolbar-hidden,
      .nsc-composer-dock .mde-toolbar.is-toolbar-hidden,
      #nsc-np-editor-host .mde-toolbar.is-toolbar-hidden {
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
      #nsc-np-editor-host .md-editor:not(.fullscreen) .CodeMirror {
        height: 220px !important; min-height: 200px !important; max-height: 44vh !important;
        font-size: 13.5px !important; line-height: 1.55 !important;
        background: transparent !important; color: var(--nsc-text) !important;
      }
      .nsc-composer-dock .CodeMirror-lines,
      #nsc-np-editor-host .CodeMirror-lines { padding: 4px 0 !important; }
      #nsc-np-editor-host .nsc-fallback-textarea {
        height: 220px; min-height: 200px; max-height: 44vh; resize: vertical; padding: 10px 12px; font-size: 13.5px; line-height: 1.55;
      }
      #nsc-np-editor-host .nsc-u-preview { height: 220px; min-height: 200px; max-height: 44vh; }
      #nsc-np-editor-host .md-editor .topic-select .submit.btn { display: none !important; }
      .nsc-fallback-textarea {
        width: 100%; box-sizing: border-box; height: 132px; min-height: 132px; max-height: 132px;
        border: none; outline: none; resize: none;
        padding: 7px 10px; font-size: 13px; line-height: 1.5; background: transparent; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      /* 表情面板：48px 大表情，严格单行高度（68px，row-gap 14px 杜绝第二行露头），自适应铺满宽度并下拉滚动 */
      .nsc-composer-dock .exp-container.cur-sticker-group-null,
      .nsc-composer-dock .exp-container:empty,
      #nsc-np-editor-host .exp-container.cur-sticker-group-null,
      #nsc-np-editor-host .exp-container:empty {
        display: none !important;
      }
      .nsc-composer-dock .exp-container,
      #nsc-np-editor-host .exp-container {
        position: absolute !important; bottom: calc(100% + 4px) !important; left: 6px !important; right: 6px !important;
        z-index: 260 !important; box-sizing: border-box !important;
        display: grid !important; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr)) !important;
        column-gap: 6px !important; row-gap: 14px !important; justify-items: center !important; align-items: center !important;
        padding: 6px 8px !important;
        height: 68px !important; min-height: 68px !important; max-height: 68px !important;
        overflow-y: auto !important; overflow-x: hidden !important;
        background: var(--nsc-bg-card) !important; border: 1px solid var(--nsc-border) !important;
        border-radius: 12px !important; box-shadow: 0 12px 32px rgba(0,0,0,0.18) !important;
        backdrop-filter: blur(20px) !important; animation: none !important; transition: none !important;
      }
      #nsc-np-editor-host .exp-container,
      #nsc-np-editor-host .nsc-u-app-pop {
        top: 32px !important; bottom: auto !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app {
        left: var(--nsc-app-pop-left, auto) !important;
        right: var(--nsc-app-pop-right, 12px) !important;
        width: fit-content !important; min-width: 0 !important; max-width: calc(100% - 12px) !important;
        height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important;
        display: inline-flex !important; align-items: center !important; flex-wrap: nowrap !important;
        gap: 6px !important; padding: 5px 8px !important; border-radius: 12px !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app > *,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app > * {
        margin: 0 !important; flex: 0 0 auto !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) img,
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) video,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) img,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) video {
        width: 48px !important; height: 48px !important; max-width: 48px !important; max-height: 48px !important;
        object-fit: contain !important; display: block !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) > *,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) > * {
        width: 54px !important; height: 54px !important; box-sizing: border-box !important;
        padding: 3px !important; margin: 0 !important; border-radius: 8px !important; cursor: pointer !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) > *:hover,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) > *:hover {
        background: var(--nsc-accent-soft) !important;
      }
      /* 阅读区回复框五档高度（xs/sm/md/lg/xl，-/+ 步进）与自动紧凑态 */
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .nsc-u-preview {
        height: 56px !important; min-height: 56px !important; max-height: 56px !important;
      }
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .nsc-u-preview {
        height: 84px !important; min-height: 84px !important; max-height: 84px !important;
      }
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .nsc-u-preview {
        height: 188px !important; min-height: 188px !important; max-height: 188px !important;
      }
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .nsc-u-preview {
        height: 256px !important; min-height: 256px !important; max-height: 256px !important;
      }
      #nsc-composer-dock.is-compact .mde-toolbar,
      #nsc-composer-dock.is-compact .nsc-mde-toolbar,
      #nsc-composer-dock.is-compact .topic-select,
      #nsc-composer-dock.is-compact .nsc-composer-footer {
        display: none !important;
      }
      #nsc-composer-dock.is-compact .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-composer-dock.is-compact .nsc-fallback-textarea {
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
      .nsc-u-preview p { margin: 3px 0; }
      .nsc-u-preview pre { padding: 7px 9px; border-radius: 7px; background: rgba(0,0,0,0.06); overflow-x: auto; }
      body.dark-layout .nsc-u-preview pre { background: rgba(0,0,0,0.34); }
      .nsc-u-preview img { max-width: 100%; max-height: 110px; object-fit: contain; border-radius: 6px; }
      .nsc-u-preview img.sticker { height: 30px; width: auto; vertical-align: middle; }
      .nsc-u-preview blockquote { margin: 3px 0; padding: 3px 9px; border-left: 3px solid var(--nsc-accent); background: var(--nsc-quote-bg); border-radius: 4px; }
      .nsc-u-preview table { width: 100%; border-collapse: collapse; font-size: 12px; }
      .nsc-u-preview th, .nsc-u-preview td { border: 1px solid var(--nsc-border); padding: 4px 7px; }
      body.nsc-app-active #nsc-app-shell:has(.fullscreen, .is-fullscreen),
      body.nsc-app-active .nsc-pane-chat:has(.fullscreen, .is-fullscreen),
      body.nsc-app-active .nsc-composer-dock:has(.fullscreen, .is-fullscreen) {
        backdrop-filter: none !important;
        overflow: visible !important;
      }
      .nsc-composer-box.is-fullscreen,
      .nsc-composer-dock .md-editor.fullscreen {
        position: fixed !important; top: 54px !important; left: 50% !important; right: auto !important; bottom: auto !important;
        transform: translateX(-50%) !important;
        width: min(880px, 88vw) !important; height: min(76vh, 640px) !important;
        z-index: 9500 !important; border-radius: 14px !important;
        display: flex !important; flex-direction: column !important;
        box-shadow: var(--nsc-shadow) !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #editor-body {
        flex: 1 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #cm-editor-wrapper,
      .nsc-composer-dock .md-editor.fullscreen .content-area,
      .nsc-composer-dock .md-editor.fullscreen .split-view-container {
        flex: 1 !important; min-height: 0 !important; height: 100% !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .CodeMirror {
        height: 100% !important; min-height: 0 !important; max-height: none !important;
      }
      .nsc-composer-box.is-fullscreen .nsc-u-body { flex: 1; min-height: 0; }
      .nsc-composer-box.is-fullscreen .nsc-fallback-textarea,
      .nsc-composer-box.is-fullscreen .nsc-u-preview { height: 100% !important; min-height: 0 !important; max-height: none !important; }
      .nsc-u-app-pop {
        position: absolute; bottom: calc(100% + 4px); right: 12px; z-index: 265;
        display: none; flex-direction: column; gap: 6px; width: fit-content; min-width: 196px; max-width: 300px;
        padding: 8px 10px; border-radius: 12px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); box-shadow: 0 12px 32px rgba(0,0,0,0.18);
        backdrop-filter: blur(20px);
      }
      .nsc-u-app-pop.is-open { display: flex; }
      .nsc-u-app-row { display: inline-flex; align-items: center; gap: 6px; }
      .nsc-u-app-btn {
        display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px;
        border-radius: 8px; border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        color: var(--nsc-text); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
      }
      .nsc-u-app-btn svg { width: 14px; height: 14px; color: var(--nsc-accent); }
      .nsc-u-app-btn:hover { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-u-sd-form {
        display: none; flex-direction: column; gap: 6px; padding-top: 6px;
        border-top: 1px dashed var(--nsc-border); font-size: 11.5px;
      }
      .nsc-u-sd-form.is-open { display: flex; }
      .nsc-u-sd-form input[type="text"],
      .nsc-u-sd-form input[type="number"] {
        width: 100%; box-sizing: border-box; height: 26px; padding: 0 8px; border-radius: 7px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover); color: var(--nsc-text); font-size: 12px; outline: none;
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
        column-gap: 6px; row-gap: 14px; justify-items: center; align-items: center;
        padding: 6px 8px; height: 66px; min-height: 66px; max-height: 66px;
        overflow-y: auto; overflow-x: hidden;
      }
      .nsc-fb-exp-item {
        width: 54px; height: 54px; padding: 3px; border: none; border-radius: 8px; box-sizing: border-box;
        background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center;
      }
      .nsc-fb-exp-item:hover { background: var(--nsc-accent-soft); }
      .nsc-fb-exp-item img { width: 48px; height: 48px; object-fit: contain; display: block; }
      .nsc-composer-footer,
      .nsc-composer-dock .topic-select,
      #nsc-np-editor-host .topic-select {
        display: flex !important; align-items: center !important; justify-content: space-between !important;
        padding: 3px 8px !important; min-height: 26px !important; border-top: 1px solid var(--nsc-border) !important;
        background: var(--nsc-hover) !important; border-radius: 0 0 10px 10px !important;
      }
      .nsc-send-btn,
      .nsc-composer-dock .topic-select .submit.btn,
      #nsc-np-editor-host .topic-select .submit.btn {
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
        border-radius: 999px !important; padding: 0 6px !important; font-size: 10px !important;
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
      .nsc-quick-btn.is-primary:hover { filter: brightness(1.06); color: #fff; }
      .nsc-pm-preview { font-size: 11px; color: var(--nsc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .nsc-right-modebar {
        padding: 6px 10px 0; display: flex; align-items: center; justify-content: space-between; gap: 6px;
        flex: 0 0 auto;
      }
      .nsc-right-ext-panel {
        flex: 1; min-height: 0; overflow-y: auto; padding: 8px 10px 14px;
        display: flex; flex-direction: column; gap: 8px;
      }
      .nsc-ext-card {
        padding: 10px 11px; border-radius: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 7px;
        font-size: 12px; color: var(--nsc-text);
      }
      .nsc-ext-card-head {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 12.5px; font-weight: 700; color: var(--nsc-text);
      }
      .nsc-ext-card-sub { font-size: 11px; color: var(--nsc-muted); line-height: 1.45; }
      .nsc-ext-form {
        display: flex; flex-direction: column; gap: 7px;
      }
      .nsc-ext-form input,
      .nsc-ext-form select,
      .nsc-ext-form textarea {
        width: 100%; box-sizing: border-box; min-height: 28px; padding: 4px 9px;
        border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text);
        font-size: 12px; font-family: var(--mac-font); outline: none;
      }
      .nsc-ext-form input:focus,
      .nsc-ext-form select:focus,
      .nsc-ext-form textarea:focus {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card);
      }
      .nsc-ext-form-row { display: flex; align-items: center; gap: 6px; }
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
      .nsc-right-scroll { flex: 1; overflow-y: auto; padding: 8px 9px 14px; }

      .nsc-qq-item {
        display: flex; flex-direction: column; gap: 4px; padding: 7px; border-radius: 10px;
        transition: background 0.12s ease; border: 1px solid transparent; margin-bottom: 3px;
      }
      .nsc-qq-item:hover { background: var(--nsc-hover); border-color: var(--nsc-border); }
      .nsc-qq-main { display: flex; align-items: center; gap: 7px; cursor: pointer; }
      .nsc-qq-avatar { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex: 0 0 32px; }
      .nsc-qq-info { flex: 1; min-width: 0; }
      .nsc-qq-name { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-qq-sub { font-size: 10.5px; color: var(--nsc-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-eye-btn,
      .nsc-icon-btn {
        width: 24px; height: 24px; padding: 0; border-radius: 6px; border: 1px solid var(--nsc-border);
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

      .nsc-pm-mode-btn {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 6px; cursor: pointer;
      }
      .nsc-pm-mode-btn.is-active { background: var(--nsc-bg-card); color: var(--nsc-accent); box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
      .nsc-pm-preview-pane {
        display: none; min-height: 54px; max-height: 150px; overflow-y: auto;
        padding: 8px 12px; font-size: 13px; line-height: 1.55; color: var(--nsc-text); word-break: break-word;
      }
      .nsc-pm-preview-pane.is-open { display: block; }
      .nsc-pm-preview-pane img { max-width: 100%; max-height: 120px; border-radius: 8px; object-fit: contain; display: block; margin: 4px 0; }
      .nsc-pm-preview-pane pre { padding: 8px; border-radius: 8px; background: rgba(0,0,0,0.06); overflow-x: auto; }
      .nsc-pm-preview-pane blockquote { margin: 4px 0; padding: 4px 10px; border-left: 3px solid var(--nsc-accent); background: var(--nsc-quote-bg); border-radius: 4px; }
      .nsc-pm-emoji-pop {
        position: absolute; bottom: calc(100% + 4px); left: 10px; z-index: 260;
        display: none; flex-wrap: wrap; gap: 4px; width: min(320px, 90%);
        padding: 8px; border-radius: 12px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); box-shadow: 0 12px 30px rgba(0,0,0,0.18);
      }
      .nsc-pm-emoji-pop.is-open { display: flex; }
      .nsc-pm-emoji-item {
        width: 28px; height: 28px; border: none; border-radius: 7px; background: transparent;
        font-size: 16px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      }
      .nsc-pm-emoji-item:hover { background: var(--nsc-accent-soft); }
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
      .nsc-hot-rank.rank2 { background: #ff9500; color: #fff; }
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
      #nsc-lb-img { cursor: zoom-out; }
      #nsc-lb-img.is-pannable { cursor: grab; }
      #nsc-lb-img.is-pannable:active,
      #nsc-lb-img.is-dragging { cursor: grabbing; }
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
        border-radius: 999px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(10px);
        box-shadow: 0 6px 22px rgba(0, 0, 0, 0.32);
      }
      .nsc-lightbox-icon-btn {
        min-width: 30px; height: 30px; padding: 0 6px; border-radius: 999px;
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
        padding: 4px 14px; border-radius: 999px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255,255,255,0.18);
        color: #fff; font-size: 12.5px; font-weight: 600; letter-spacing: 0.3px;
        pointer-events: none;
      }
      .nsc-lb-top-badge:empty { display: none; }
      .nsc-lightbox-bar {
        flex: 0 0 auto; margin-top: 10px;
        display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap;
      }
      .nsc-lightbox-btn {
        padding: 6px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.22);
        background: rgba(255,255,255,0.12); color: #fff !important; font-size: 12px;
        text-decoration: none !important; cursor: pointer;
      }
      .nsc-lightbox-btn:hover { background: rgba(255,255,255,0.22); }
      .nsc-lightbox-btn.is-active { background: var(--nsc-accent); border-color: var(--nsc-accent); }
      .nsc-lightbox-count { font-size: 12px; color: rgba(255,255,255,0.78); font-weight: 600; padding: 0 4px; }

      #nsc-profile-backdrop {
        position: fixed; inset: 0; z-index: 9000;
        background: rgba(15, 23, 42, 0.35); backdrop-filter: blur(4px);
        display: none; align-items: center; justify-content: center;
      }
      #nsc-profile-backdrop.is-open { display: flex; }
      .nsc-profile-modal {
        width: min(440px, 92vw); max-height: 88vh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25); overflow: hidden;
        display: flex; flex-direction: column;
      }
      .nsc-profile-banner { height: 54px; flex-shrink: 0; background: linear-gradient(135deg, #007aff, #5ac8fa); position: relative; }
      .nsc-profile-close {
        position: absolute; right: 10px; top: 10px; width: 24px; height: 24px; border-radius: 6px;
        border: none; background: rgba(0,0,0,0.28); color: #fff; cursor: pointer; font-size: 13px;
      }
      .nsc-profile-body { padding: 0 18px 16px; margin-top: -24px; position: relative; overflow-y: auto; flex: 1; min-height: 0; }
      .nsc-profile-head { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 10px; }
      .nsc-profile-head img {
        width: 58px; height: 58px; border-radius: 50%; object-fit: cover;
        border: 3px solid var(--nsc-bg-card); background: var(--nsc-bg-card);
      }
      .nsc-profile-stats {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
        margin: 10px 0; padding: 9px 6px; border-radius: 10px; background: var(--nsc-hover); text-align: center;
      }
      .nsc-stat-clickable {
        cursor: pointer; border-radius: 8px; padding: 3px 2px; transition: background 0.12s ease;
      }
      .nsc-stat-clickable:hover { background: var(--nsc-accent-soft); }
      .nsc-stat-clickable:hover .nsc-stat-val { color: var(--nsc-accent); }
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
        max-height: 190px; overflow-y: auto; word-break: break-word;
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
        flex: 1 1 44%; padding: 7px 10px; border-radius: 8px; font-size: 12px; font-weight: 600;
        text-align: center; text-decoration: none; cursor: pointer;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
      }
      .nsc-profile-btns button.primary { background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent); }
      .nsc-profile-btns button.danger { color: #ff3b30; border-color: rgba(255,59,48,0.35); }

      .nsc-newpost-btn {
        border: none; border-radius: 7px;
        background: var(--nsc-accent); color: #fff;
        font-size: 11.5px; font-weight: 600; padding: 3px 9px;
        cursor: pointer; display: inline-flex; align-items: center; gap: 3px;
        box-shadow: 0 1px 4px rgba(0, 122, 255, 0.22); transition: filter 0.14s ease;
      }
      .nsc-newpost-btn:hover { filter: brightness(1.08); }

      #nsc-newpost-backdrop {
        position: fixed; inset: 0; z-index: 9500;
        background: rgba(15, 23, 42, 0.40); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-newpost-backdrop.is-open { display: flex; }
      .nsc-newpost-modal {
        width: min(740px, 94vw); max-height: 90vh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 16px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        display: flex; flex-direction: column; overflow: visible;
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
      .nsc-ni-overlay-btn {
        position: absolute; z-index: 2; width: 24px; height: 24px; padding: 0;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; opacity: 0.88; transition: all 0.12s ease;
      }
      .nsc-ni-overlay-btn svg { width: 13px; height: 13px; }
      .nsc-ni-overlay-btn:hover { opacity: 1; }
      .nsc-ni-del { top: 6px; right: 6px; }
      .nsc-ni-del:hover { color: #ff3b30; border-color: rgba(255, 59, 48, 0.45); background: rgba(255, 59, 48, 0.10); }
      .nsc-ni-zoom { bottom: 6px; left: 6px; }
      .nsc-ni-zoom:hover { color: var(--nsc-text); border-color: var(--nsc-accent); }
      .nsc-ni-ins {
        bottom: 6px; right: 6px;
        color: var(--nsc-accent); border-color: rgba(0, 122, 255, 0.30);
      }
      .nsc-ni-ins:hover { background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent); }
      .nsc-ni-meta {
        padding: 6px 8px 7px; border-top: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 4px;
      }
      .nsc-ni-fname {
        font-size: 11px; font-weight: 600; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .nsc-ni-sub {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        font-size: 10px; color: var(--nsc-muted);
      }
      .nsc-ni-fmts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-top: 1px; }
      .nsc-ni-fmt-btn {
        height: 21px; padding: 0; border-radius: 5px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover); color: var(--nsc-muted);
        font-size: 10.5px; font-weight: 600; cursor: pointer;
      }
      .nsc-ni-fmt-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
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
        width: 24px; height: 24px; border-radius: 50%; object-fit: cover; flex: 0 0 24px;
        background: var(--nsc-hover);
      }
      .nsc-hub-head {
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 12px 16px; background: var(--nsc-bg-nav); border-bottom: 1px solid var(--nsc-border);
      }
      .nsc-hub-user { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .nsc-hub-user img { width: 34px; height: 34px; border-radius: 9px; object-fit: cover; border: 1px solid var(--nsc-border); }
      .nsc-hub-tabs {
        display: flex; align-items: center; gap: 4px; padding: 8px 14px;
        background: var(--nsc-bg-right); border-bottom: 1px solid var(--nsc-border);
        overflow-x: auto; flex: 0 0 auto;
      }
      .nsc-hub-tab {
        border: none; background: transparent; color: var(--nsc-muted);
        font-size: 12px; font-weight: 600; padding: 5px 11px; border-radius: 8px;
        cursor: pointer; white-space: nowrap; transition: all 0.12s ease;
        display: inline-flex; align-items: center; gap: 5px;
      }
      .nsc-hub-tab:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-hub-tab.is-active { background: var(--nsc-accent); color: #fff; box-shadow: 0 2px 6px rgba(0, 122, 255, 0.25); }
      .nsc-hub-tab-cnt {
        font-size: 10px; padding: 0 5px; border-radius: 999px;
        background: rgba(255, 59, 48, 0.16); color: #ff3b30; font-weight: 700;
      }
      .nsc-hub-tab.is-active .nsc-hub-tab-cnt { background: rgba(255,255,255,0.28); color: #fff; }
      .nsc-hub-subbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-bg-chat); flex-wrap: wrap;
      }
      .nsc-subbar-search {
        display: flex; align-items: center; gap: 6px;
        flex: 1 1 240px; min-width: 200px; max-width: 460px;
      }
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
      .nsc-hub-row-title { font-size: 13px; font-weight: 600; color: var(--nsc-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-hub-row-sub { font-size: 11.5px; color: var(--nsc-muted); margin-top: 3px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .nsc-hub-delta {
        font-size: 12px; font-weight: 700; padding: 2px 9px; border-radius: 999px; flex: 0 0 auto;
      }
      .nsc-hub-delta.pos { background: rgba(52, 199, 89, 0.15); color: #16a34a; }
      .nsc-hub-delta.neg { background: rgba(255, 59, 48, 0.14); color: #ff3b30; }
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
      .nsc-hub-kpi-strip {
        display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px;
      }
      @media (max-width: 720px) {
        .nsc-hub-kpi-strip { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); }
      }
      .nsc-hub-kpi-chip {
        position: relative; overflow: hidden;
        display: flex; flex-direction: column; gap: 4px;
        padding: 10px 10px 9px; border-radius: 10px;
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
        display: flex; align-items: center; gap: 5px; min-width: 0;
        font-size: 11px; color: var(--nsc-muted); font-weight: 500;
      }
      .nsc-hub-kpi-chip-top svg { width: 13px; height: 13px; flex: 0 0 13px; color: var(--nsc-accent); }
      .nsc-hub-kpi-chip-lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .nsc-hub-kpi-chip-val {
        font-size: 15px; font-weight: 700; color: var(--nsc-text);
        line-height: 1.2; font-variant-numeric: tabular-nums;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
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

      /* 原生弹框（如 Stardust 转账 / mscDialog）macOS 视觉兼容与层级抬升 */
      body.nsc-app-active #nsc-app-shell:has(.msc-overlay, .msc-dialog, .el-dialog, [class*="transfer"], [class*="stardust"][style*="fixed"]),
      body.nsc-app-active .nsc-pane-right:has(.msc-overlay, .msc-dialog, .el-dialog, [class*="transfer"], [class*="stardust"][style*="fixed"]) {
        overflow: visible !important;
        backdrop-filter: none !important;
      }
      body.nsc-app-active .msc-overlay,
      body.nsc-app-active .el-overlay,
      body.nsc-app-active [class*="stardust"][style*="fixed"],
      body.nsc-app-active [class*="modal"][style*="fixed"] {
        z-index: 9800 !important;
      }
      body.nsc-app-active .msc-dialog {
        font-family: var(--mac-font) !important;
        border-radius: 14px !important;
        background: var(--nsc-bg-card) !important;
        color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important;
        box-shadow: var(--nsc-shadow) !important;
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
      .nsc-sd-state.is-paid { color: var(--nsc-green); }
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
        font-size: 10.5px; font-weight: 600; padding: 1px 7px; border-radius: 999px;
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

      /* 工作台独立 macOS 双栏基座面板与可拖动悬浮球 */
      #nsc-base-orb {
        position: fixed; z-index: 9380; width: 40px; height: 40px; border-radius: 50%;
        border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-accent);
        backdrop-filter: blur(14px) saturate(160%);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.45);
        display: none; align-items: center; justify-content: center;
        cursor: grab; user-select: none; touch-action: none;
        opacity: 0.84; transition: opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
      }
      body.nsc-app-active #nsc-base-orb.is-visible { display: flex; }
      #nsc-base-orb:hover { opacity: 1; transform: scale(1.06); box-shadow: 0 10px 26px rgba(0, 122, 255, 0.24); }
      #nsc-base-orb:active { cursor: grabbing; transform: scale(0.98); }
      #nsc-base-orb svg { width: 18px; height: 18px; pointer-events: none; }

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
        display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px;
        font-size: 11px; font-weight: 600;
      }
      .nsc-ana-badge.in { background: rgba(52, 199, 89, 0.14); color: #16a34a; }
      .nsc-ana-badge.out { background: rgba(255, 59, 48, 0.14); color: #ff3b30; }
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
        width: 24px; height: 24px; border-radius: 6px; border: none;
        background: transparent; color: var(--nsc-muted); cursor: pointer; font-size: 14px;
      }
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
        height: 28px; padding: 0 12px; border-radius: 6px;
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

      /* 名片管理记录条（macOS 纯文字染色标签 + 悬停预览 + 展开详情，非胶囊） */
      .nsc-ruling-strip {
        margin: 8px 0 4px; padding: 7px 10px; border-radius: 7px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
        position: relative;
      }
      .nsc-ruling-row {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; flex-wrap: nowrap;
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
      .nsc-ruling-tag:hover, .nsc-ruling-tag.is-active { background: rgba(128, 128, 128, 0.14); }
      .nsc-ruling-tag.tone-danger { color: #d93025; }
      .nsc-ruling-tag.tone-warn { color: #c25900; }
      .nsc-ruling-tag.tone-indigo { color: #4f46e5; }
      .nsc-ruling-tag.tone-success { color: #15803d; }
      .nsc-ruling-tag.tone-neutral { color: var(--nsc-muted); }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-danger { color: #ff5a52; }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-warn { color: #ff9f0a; }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-tag.tone-indigo { color: #818cf8; }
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
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-empty-ok {
        color: #30d158; background: rgba(48, 209, 88, 0.14);
      }
      .nsc-ruling-warn-text {
        font-size: 11.5px; font-weight: 600; color: #c25900;
      }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-warn-text { color: #ff9f0a; }
      .nsc-ruling-hover-tip {
        position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 30;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 8px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
        padding: 8px 10px; font-size: 11.5px; line-height: 1.5;
        max-height: 258px; overflow-y: auto;
        display: none;
      }
      .nsc-ruling-hover-tip::before {
        content: ""; position: absolute; left: 0; right: 0; top: -6px; height: 6px;
      }
      .nsc-ruling-hover-tip.is-open { display: block; }
      .nsc-ruling-hover-tip.is-pinned { border-color: var(--nsc-accent); }
      .nsc-ruling-hover-item {
        padding: 6px 0; border-bottom: 1px dashed var(--nsc-border);
      }
      .nsc-ruling-hover-item:last-child { border-bottom: none; padding-bottom: 0; }
      .nsc-ruling-hover-item:first-child { padding-top: 0; }
      .nsc-rk-warn {
        color: #c2410c; background: rgba(234, 88, 12, 0.11);
        padding: 0 3px; border-radius: 3px; font-weight: 600;
      }
      .nsc-rk-pos {
        color: #15803d; background: rgba(21, 128, 61, 0.11);
        padding: 0 3px; border-radius: 3px; font-weight: 600;
      }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-rk-warn {
        color: #fb923c; background: rgba(251, 146, 60, 0.16);
      }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-rk-pos {
        color: #4ade80; background: rgba(74, 222, 128, 0.16);
      }
      .nsc-last-speak-inline {
        margin-top: 8px; padding-top: 6px; border-top: 1px dashed var(--nsc-border);
        color: var(--nsc-accent); border-radius: 4px; transition: background 0.25s ease;
      }
      .nsc-last-speak-inline.is-clickable { cursor: pointer; }
      .nsc-last-speak-inline.is-clickable:hover { text-decoration: underline; }
      .nsc-last-speak-inline.is-highlight { background: var(--nsc-accent-soft); padding: 6px; }
      .nsc-ruling-kind { font-weight: 700; }
      .nsc-ruling-kind.punish { color: #d93025; }
      .nsc-ruling-kind.reward { color: #15803d; }
      .nsc-ruling-kind.other { color: var(--nsc-muted); }
      body.nsc-app-active[data-nsc-theme="dark"] .nsc-ruling-kind.punish { color: #ff5a52; }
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
        rules.push(String(theme.extraCss));
      }
    }
    st.textContent = rules.join("\n");
  }

  // ==========================================================================
  // Module: 04-nodeimage.js
  // ==========================================================================
  const NodeImage = {
    getKey() {
      try {
        if (typeof GM_getValue === "function") return GM_getValue("nsc_nodeimage_api_key", "") || "";
      } catch (_) {}
      return localStorage.getItem("nsc_nodeimage_api_key") || "";
    },
    setKey(key) {
      const k = String(key || "").trim();
      try {
        if (typeof GM_setValue === "function") GM_setValue("nsc_nodeimage_api_key", k);
      } catch (_) {}
      try { localStorage.setItem("nsc_nodeimage_api_key", k); } catch (_) {}
      NodeImage.syncDots();
    },
    syncDots() {
      const ok = Boolean(NodeImage.getKey());
      document.querySelectorAll(".nsc-ni-dot").forEach((d) => d.classList.toggle("is-ok", ok));
    },
    gmRequest({ url, method = "GET", data = null, headers = {}, withAuth = false }) {
      return new Promise((resolve, reject) => {
        const key = NodeImage.getKey();
        const hdrs = {
          Accept: "application/json",
          ...(withAuth && key ? { "X-API-Key": key } : {}),
          ...headers,
        };
        if (typeof GM_xmlhttpRequest === "function") {
          GM_xmlhttpRequest({
            method,
            url,
            headers: hdrs,
            data,
            withCredentials: true,
            responseType: "json",
            onload: (resp) => {
              let body = resp.response;
              if (!body && resp.responseText) {
                try { body = JSON.parse(resp.responseText); } catch (_) {}
              }
              if (resp.status >= 200 && resp.status < 300 && body) resolve(body);
              else reject(new Error((body && (body.error || body.message)) || `HTTP ${resp.status}`));
            },
            onerror: () => reject(new Error("网络请求失败")),
          });
        } else {
          fetch(url, { method, headers: hdrs, body: data, credentials: "include" })
            .then((r) => r.json().then((j) => (r.ok ? resolve(j) : reject(new Error(j.error || `HTTP ${r.status}`)))))
            .catch(reject);
        }
      });
    },
    async checkAuth() {
      try {
        const res = await NodeImage.gmRequest({ url: "https://api.nodeimage.com/api/user/api-key" });
        if (res && res.api_key) {
          NodeImage.setKey(res.api_key);
          return res.api_key;
        }
      } catch (_) {}
      return "";
    },
    async uploadFile(file) {
      if (!NodeImage.getKey()) {
        await NodeImage.checkAuth();
      }
      if (!NodeImage.getKey()) {
        throw new Error("未关联 NodeImage 授权，请点击下方「图床」完成授权");
      }
      const fd = new FormData();
      fd.append("image", file);
      const res = await NodeImage.gmRequest({
        url: "https://api.nodeimage.com/api/upload",
        method: "POST",
        data: fd,
        withAuth: true,
      });
      if (res && res.success && res.links) {
        return res.links.markdown || `![image](${res.links.direct})`;
      }
      throw new Error((res && res.error) || "上传失败");
    },
    async listImages() {
      const res = await NodeImage.gmRequest({
        url: "https://api.nodeimage.com/api/v1/list",
        method: "GET",
        withAuth: true,
      });
      return (res && res.success && Array.isArray(res.images)) ? res.images : [];
    },
    async deleteImage(imageId) {
      const res = await NodeImage.gmRequest({
        url: `https://api.nodeimage.com/api/v1/delete/${encodeURIComponent(imageId)}`,
        method: "DELETE",
        withAuth: true,
      });
      return Boolean(res && res.success);
    },
    insertToTarget(targetMode, markdown) {
      const smartWrapTa = (ta) => {
        const s = ta.selectionStart || 0;
        const e = ta.selectionEnd || 0;
        const before = ta.value.slice(0, s);
        const prefix = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
        const text = `${prefix}${markdown}\n`;
        ta.setRangeText(text, s, e, "end");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        ta.focus({ preventScroll: true });
      };
      if (targetMode === "newpost") {
        const npWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
        const npCmEl =
          (npWin.document && npWin.document.querySelector("#nsc-np-editor-host .md-editor .CodeMirror")) ||
          document.querySelector("#nsc-np-editor-host .md-editor .CodeMirror");
        if (npCmEl && npCmEl.offsetParent !== null) {
          const npCm = npCmEl.CodeMirror || (npCmEl.wrappedJSObject && npCmEl.wrappedJSObject.CodeMirror);
          if (npCm && typeof npCm.replaceSelection === "function") {
            const cur = npCm.getCursor();
            const lineTxt = npCm.getLine(cur.line) || "";
            const prefix = cur.ch > 0 && lineTxt.slice(0, cur.ch).trim() !== "" ? "\n" : "";
            npCm.replaceSelection(`${prefix}${markdown}\n`);
            if (typeof npCm.refresh === "function") npCm.refresh();
            npCm.focus();
            return;
          }
        }
        const ta = document.getElementById("nsc-np-unified-ta") || document.getElementById("nsc-np-content");
        if (ta) smartWrapTa(ta);
        return;
      }
      if (targetMode === "edit") {
        const ta = document.getElementById("nsc-edit-content");
        if (ta) smartWrapTa(ta);
        return;
      }
      const npBd = document.getElementById("nsc-newpost-backdrop");
      if (npBd && npBd.classList.contains("is-open")) {
        NodeImage.insertToTarget("newpost", markdown);
        return;
      }
      const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const cmEl =
        (pageWin.document && pageWin.document.querySelector("#nsc-composer-body .md-editor .CodeMirror")) ||
        document.querySelector("#nsc-composer-body .md-editor .CodeMirror");
      if (cmEl && cmEl.offsetParent !== null) {
        const cm = cmEl.CodeMirror || (cmEl.wrappedJSObject && cmEl.wrappedJSObject.CodeMirror);
        if (cm && typeof cm.replaceSelection === "function") {
          const cur = cm.getCursor();
          const lineTxt = cm.getLine(cur.line) || "";
          const prefix = cur.ch > 0 && lineTxt.slice(0, cur.ch).trim() !== "" ? "\n" : "";
          cm.replaceSelection(`${prefix}${markdown}\n`);
          if (typeof cm.refresh === "function") cm.refresh();
          cm.focus();
          return;
        }
        const cmTa = cmEl.querySelector("textarea");
        if (cmTa) {
          cmTa.focus({ preventScroll: true });
          try {
            if (document.execCommand("insertText", false, `${markdown}\n`)) return;
          } catch (_) {}
          smartWrapTa(cmTa);
          return;
        }
      }
      const uTa = document.getElementById("nsc-unified-ta") || document.getElementById("nsc-pm-ta") || document.getElementById("nsc-fallback-ta");
      if (uTa) smartWrapTa(uTa);
    },
    bindPasteAndDrop(containerEl, targetMode, statusSelector) {
      if (!containerEl || containerEl.dataset.nscNiBound === "1") return;
      containerEl.dataset.nscNiBound = "1";
      const resolveMode = () => {
        const npBd = document.getElementById("nsc-newpost-backdrop");
        if (npBd && npBd.classList.contains("is-open") && containerEl.closest("#nsc-newpost-backdrop")) return "newpost";
        if (targetMode === "chat" && state.activePmPeer) return "pm";
        return targetMode;
      };
      const getStatusEl = (effMode) => {
        if (effMode === "newpost") return document.getElementById("nsc-np-status") || document.getElementById("nsc-np-unified-status");
        if (effMode === "edit") return document.getElementById("nsc-edit-status");
        return (
          document.querySelector("#nsc-composer-body .nsc-ni-status") ||
          document.getElementById("nsc-unified-status") ||
          (statusSelector && document.querySelector(statusSelector)) ||
          document.getElementById("nsc-composer-status")
        );
      };
      const handleFiles = async (files) => {
        const imgs = Array.from(files || []).filter((f) => f && f.type && f.type.startsWith("image/"));
        if (imgs.length === 0) return false;
        const effMode = resolveMode();
        const statusEl = getStatusEl(effMode);
        for (const f of imgs) {
          if (statusEl) statusEl.textContent = "正在上传图片到 NodeImage...";
          try {
            const md = await NodeImage.uploadFile(f);
            NodeImage.insertToTarget(effMode, md);
            if (statusEl) statusEl.textContent = "图片已上传并插入";
          } catch (err) {
            if (statusEl) statusEl.textContent = err.message;
            openNodeImageModal(effMode);
            break;
          }
        }
        return true;
      };
      containerEl.addEventListener("paste", (e) => {
        const cd = e.clipboardData;
        if (!cd) return;
        const files = [];
        if (cd.files && cd.files.length > 0) {
          for (const f of cd.files) {
            if (f && f.type && f.type.startsWith("image/")) files.push(f);
          }
        }
        if (files.length === 0 && cd.items) {
          for (const it of cd.items) {
            if (it.kind === "file" && it.type && it.type.startsWith("image/")) {
              const f = it.getAsFile();
              if (f) files.push(f);
            }
          }
        }
        if (files.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          handleFiles(files);
        }
      }, true);
      containerEl.addEventListener("drop", (e) => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && Array.from(files).some((f) => f.type && f.type.startsWith("image/"))) {
          e.preventDefault();
          e.stopPropagation();
          handleFiles(files);
        }
      }, true);
    },
  };

  let niBackdrop = null;
  let niTargetMode = "chat";
  let niFileInput = null;

  function formatNiBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatNiDate(raw) {
    if (!raw) return "";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
  }

  function openNodeImageModal(targetMode = "chat") {
    niTargetMode = targetMode;
    if (!niBackdrop) {
      niBackdrop = document.createElement("div");
      niBackdrop.id = "nsc-ni-backdrop";
      niBackdrop.innerHTML = `
        <div class="nsc-ni-modal" role="dialog" aria-label="NodeImage 图床管理">
          <div class="nsc-newpost-head">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:14px;font-weight:700;">NodeImage 图床</span>
              <span class="nsc-badge-read" id="nsc-ni-auth-pill" style="font-weight:600;">检测中</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="nsc-mini-btn" id="nsc-ni-toggle-settings">设置</button>
              <button type="button" class="nsc-mini-btn" id="nsc-ni-load-list">刷新</button>
              <button type="button" id="nsc-ni-close" style="border:none;background:transparent;color:var(--nsc-muted);font-size:16px;cursor:pointer;padding:0 4px;">✕</button>
            </div>
          </div>
          <div class="nsc-newpost-body" style="gap:9px;overflow:hidden;">
            <div class="nsc-ni-settings" id="nsc-ni-settings">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12px;">状态：<strong id="nsc-ni-auth-state">检测中...</strong></span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="nsc-mini-btn" id="nsc-ni-detect">自动检测授权</button>
                  <a class="nsc-mini-btn" href="https://www.nodeimage.com/" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">去 NodeImage 登录授权 ↗</a>
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <input type="password" id="nsc-ni-key-input" class="nsc-search-input" placeholder="或直接粘贴 NodeImage API Key..." style="flex:1;" />
                <button type="button" class="nsc-mini-btn" id="nsc-ni-save-key">保存 Key</button>
              </div>
            </div>
            <div class="nsc-ni-toolbar">
              <span id="nsc-ni-tip" style="font-size:11.5px;color:var(--nsc-muted);">支持拖拽或 Ctrl+V 粘贴传图，默认仅加载最近 12 张</span>
              <button type="button" class="nsc-mini-btn" id="nsc-ni-pick-btn">选择图片上传</button>
            </div>
            <div class="nsc-ni-batch-bar" id="nsc-ni-batch-bar">
              <span id="nsc-ni-batch-count" style="font-weight:600;color:var(--nsc-text);">已选 0 张</span>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button type="button" class="nsc-mini-btn" id="nsc-ni-sel-all">全选已加载</button>
                <button type="button" class="nsc-mac-btn primary" id="nsc-ni-batch-ins" style="height:24px;padding:0 10px;font-size:11.5px;">批量插入</button>
                <button type="button" class="nsc-mini-btn" id="nsc-ni-batch-del" style="color:#ff3b30;border-color:rgba(255,59,48,0.35);">批量删除</button>
                <button type="button" class="nsc-mini-btn" id="nsc-ni-sel-clear">取消</button>
              </div>
            </div>
            <div class="nsc-ni-grid" id="nsc-ni-grid"></div>
          </div>
        </div>
      `;
      document.body.appendChild(niBackdrop);
      niFileInput = document.createElement("input");
      niFileInput.type = "file";
      niFileInput.accept = "image/*";
      niFileInput.multiple = true;
      niFileInput.style.display = "none";
      document.body.appendChild(niFileInput);

      const closeNi = () => niBackdrop.classList.remove("is-open");
      if (typeof bindBackdropSafeClose === "function") bindBackdropSafeClose(niBackdrop, closeNi);
      else niBackdrop.addEventListener("click", (e) => { if (e.target === niBackdrop) closeNi(); });
      niBackdrop.querySelector("#nsc-ni-close").addEventListener("click", closeNi);

      const settingsPanel = niBackdrop.querySelector("#nsc-ni-settings");
      const toggleSettingsBtn = niBackdrop.querySelector("#nsc-ni-toggle-settings");
      const batchBar = niBackdrop.querySelector("#nsc-ni-batch-bar");
      const batchCountEl = niBackdrop.querySelector("#nsc-ni-batch-count");
      const batchDelBtn = niBackdrop.querySelector("#nsc-ni-batch-del");
      const grid = niBackdrop.querySelector("#nsc-ni-grid");
      const tip = niBackdrop.querySelector("#nsc-ni-tip");

      let _niImages = [];
      let _niDisplayCount = 12;
      const _niSelected = new Set();
      let _batchDelConfirm = false;

      const syncBatchBar = () => {
        const cnt = _niSelected.size;
        batchBar.classList.toggle("is-open", cnt > 0);
        if (batchCountEl) batchCountEl.textContent = `已选 ${cnt} 张`;
        if (cnt === 0) {
          _batchDelConfirm = false;
          if (batchDelBtn) batchDelBtn.textContent = "批量删除";
        }
      };

      const refreshAuthUi = (forceShowSettings = false) => {
        const k = NodeImage.getKey();
        const stEl = niBackdrop.querySelector("#nsc-ni-auth-state");
        const pillEl = niBackdrop.querySelector("#nsc-ni-auth-pill");
        const inp = niBackdrop.querySelector("#nsc-ni-key-input");
        if (stEl) {
          stEl.textContent = k ? "已关联授权（支持 Ctrl+V 粘贴上传）" : "未授权（请先登录 NodeImage 后点自动检测）";
          stEl.style.color = k ? "var(--nsc-green)" : "#ff3b30";
        }
        if (pillEl) {
          pillEl.textContent = k ? "已授权" : "未授权";
          pillEl.style.color = k ? "var(--nsc-green)" : "#ff3b30";
          pillEl.style.borderColor = k ? "rgba(52,199,89,0.45)" : "rgba(255,59,48,0.4)";
        }
        if (settingsPanel) {
          settingsPanel.classList.toggle("is-open", forceShowSettings || !k);
        }
        if (inp && k && !inp.value) inp.value = k;
        NodeImage.syncDots();
      };

      toggleSettingsBtn.addEventListener("click", () => {
        settingsPanel.classList.toggle("is-open");
      });

      const getImgUrls = (im) => {
        const directUrl = (im.links && im.links.direct) || im.url || `https://cdn.nodeimage.com/i/${im.image_id}.png`;
        const apiThumb = (im.links && (im.links.thumb || im.links.thumbnail)) || im.thumbnail_url || im.thumb_url || "";
        const md = (im.links && im.links.markdown) || `![image](${directUrl})`;
        const htmlTag = (im.links && im.links.html) || `<img src="${directUrl}" alt="image" />`;
        return { directUrl, apiThumb, md, htmlTag };
      };

      const renderNiGrid = () => {
        grid.innerHTML = "";

        const dropCard = document.createElement("button");
        dropCard.type = "button";
        dropCard.className = "nsc-ni-dropcard";
        dropCard.innerHTML = `
          ${ICONS.imgHost}
          <span style="font-size:12px;font-weight:700;">上传或拖拽图片</span>
          <span style="font-size:10.5px;opacity:0.85;">支持多选 · Ctrl+V 粘贴直传</span>
        `;
        dropCard.addEventListener("click", () => niFileInput.click());
        grid.appendChild(dropCard);

        const visible = _niImages.slice(0, _niDisplayCount);
        const galleryUrls = visible.map((im) => getImgUrls(im).directUrl);

        for (const im of visible) {
          const idKey = String(im.image_id || "");
          const { directUrl, apiThumb, md, htmlTag } = getImgUrls(im);
          const isSel = _niSelected.has(idKey);
          const fname = im.filename || im.name || `${idKey || "image"}`;
          const sizeStr = formatNiBytes(im.size || im.file_size || 0);
          const dateStr = formatNiDate(im.created_at || im.uploaded_at || "");

          const card = document.createElement("div");
          card.className = "nsc-ni-card" + (isSel ? " is-selected" : "");
          card.innerHTML = `
            <div class="nsc-ni-thumb-wrap" title="点击直接插入到编辑器">
              <input type="checkbox" class="nsc-ni-chk" ${isSel ? "checked" : ""} title="多选" />
              <button type="button" class="nsc-ni-overlay-btn nsc-ni-del" title="删除图片">${ICONS.trash}</button>
              <img src="${escHtml(apiThumb || directUrl)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" />
              <button type="button" class="nsc-ni-overlay-btn nsc-ni-zoom" title="查看大图">${ICONS.zoomIn}</button>
              <button type="button" class="nsc-ni-overlay-btn nsc-ni-ins" title="插入 Markdown">${ICONS.insert}</button>
            </div>
            <div class="nsc-ni-meta">
              <div class="nsc-ni-fname" title="${escHtml(fname)}">${escHtml(fname)}</div>
              <div class="nsc-ni-sub">
                <span>${escHtml(dateStr || "NodeImage")}</span>
                <span>${escHtml(sizeStr || "")}</span>
              </div>
              <div class="nsc-ni-fmts">
                <button type="button" class="nsc-ni-fmt-btn" data-fmt="md" title="复制 Markdown">MD</button>
                <button type="button" class="nsc-ni-fmt-btn" data-fmt="url" title="复制图片直链">URL</button>
                <button type="button" class="nsc-ni-fmt-btn" data-fmt="html" title="复制 HTML 代码">HTML</button>
              </div>
            </div>
          `;

          const chk = card.querySelector(".nsc-ni-chk");
          chk.addEventListener("click", (e) => e.stopPropagation());
          chk.addEventListener("change", () => {
            if (!idKey) return;
            if (chk.checked) _niSelected.add(idKey);
            else _niSelected.delete(idKey);
            card.classList.toggle("is-selected", chk.checked);
            syncBatchBar();
          });

          const insFn = () => {
            NodeImage.insertToTarget(niTargetMode, md);
            closeNi();
          };
          card.querySelector(".nsc-ni-thumb-wrap").addEventListener("click", (e) => {
            if (e.target.closest("button, input")) return;
            insFn();
          });
          card.querySelector(".nsc-ni-ins").addEventListener("click", (e) => {
            e.stopPropagation();
            insFn();
          });
          card.querySelector(".nsc-ni-zoom").addEventListener("click", (e) => {
            e.stopPropagation();
            if (typeof openLightbox === "function") openLightbox(directUrl, galleryUrls);
          });

          const delBtn = card.querySelector(".nsc-ni-del");
          let delConfirmTimer = 0;
          delBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            if (!idKey) return;
            if (delBtn.dataset.armed !== "1") {
              delBtn.dataset.armed = "1";
              delBtn.style.width = "auto";
              delBtn.style.padding = "0 6px";
              delBtn.style.fontSize = "10.5px";
              delBtn.style.fontWeight = "700";
              delBtn.style.color = "#ff3b30";
              delBtn.textContent = "删?";
              clearTimeout(delConfirmTimer);
              delConfirmTimer = setTimeout(() => {
                if (!delBtn.isConnected) return;
                delBtn.dataset.armed = "";
                delBtn.style.width = "";
                delBtn.style.padding = "";
                delBtn.innerHTML = ICONS.trash;
              }, 2600);
              return;
            }
            delBtn.disabled = true;
            const ok = await NodeImage.deleteImage(idKey).catch(() => false);
            if (ok) {
              _niImages = _niImages.filter((x) => String(x.image_id || "") !== idKey);
              _niSelected.delete(idKey);
              syncBatchBar();
              renderNiGrid();
              if (tip) tip.textContent = `已删除图片，当前共 ${_niImages.length} 张`;
            } else {
              delBtn.disabled = false;
              if (tip) tip.textContent = "删除失败，请稍后重试";
            }
          });

          card.querySelectorAll(".nsc-ni-fmt-btn").forEach((fb) => {
            fb.addEventListener("click", async () => {
              const fmt = fb.dataset.fmt;
              const txt = fmt === "url" ? directUrl : fmt === "html" ? htmlTag : md;
              const copied = await copyTextToClipboard(txt);
              if (copied) {
                const orig = fb.textContent;
                fb.textContent = "已复制";
                setTimeout(() => { fb.textContent = orig; }, 1000);
              }
            });
          });

          grid.appendChild(card);
        }

        if (_niImages.length > _niDisplayCount) {
          const remain = _niImages.length - _niDisplayCount;
          const moreRow = document.createElement("div");
          moreRow.className = "nsc-ni-more-row";
          moreRow.innerHTML = `<button type="button" class="nsc-mini-btn" id="nsc-ni-more-btn">显示更多（再加载 ${Math.min(12, remain)} 张 · 剩余 ${remain} 张）</button>`;
          moreRow.querySelector("#nsc-ni-more-btn").addEventListener("click", () => {
            _niDisplayCount += 12;
            renderNiGrid();
          });
          grid.appendChild(moreRow);
        }
      };

      const loadNiImages = async () => {
        grid.innerHTML = `<div style="padding:18px;font-size:12px;color:var(--nsc-muted);">正在加载图床列表...</div>`;
        try {
          _niImages = await NodeImage.listImages();
          _niDisplayCount = 12;
          _niSelected.clear();
          syncBatchBar();
          renderNiGrid();
          if (tip) {
            tip.textContent = _niImages.length > 0
              ? `共 ${_niImages.length} 张 · 默认仅预览最近 ${Math.min(12, _niImages.length)} 张（点击图片插入，右上角垃圾桶删除）`
              : "暂无图片，点击首格卡片或 Ctrl+V 即可上传";
          }
        } catch (err) {
          grid.innerHTML = `<div style="padding:18px;font-size:12px;color:#ff3b30;">加载失败: ${escHtml(err.message)}</div>`;
        }
      };

      const handleUploadFiles = async (files) => {
        const imgs = Array.from(files || []).filter((f) => f && f.type && f.type.startsWith("image/"));
        if (imgs.length === 0) return;
        const insertedMds = [];
        for (const f of imgs) {
          if (tip) tip.textContent = `正在上传 ${f.name}...`;
          try {
            const md = await NodeImage.uploadFile(f);
            insertedMds.push(md);
          } catch (err) {
            if (tip) tip.textContent = "上传失败: " + err.message;
          }
        }
        if (insertedMds.length > 0) {
          NodeImage.insertToTarget(niTargetMode, insertedMds.join("\n"));
          if (tip) tip.textContent = `已上传并插入 ${insertedMds.length} 张图片`;
          closeNi();
        }
      };

      niBackdrop.querySelector(".nsc-ni-modal").addEventListener("drop", (e) => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          handleUploadFiles(files);
        }
      });
      niBackdrop.querySelector(".nsc-ni-modal").addEventListener("dragover", (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
          e.preventDefault();
        }
      });

      niBackdrop.querySelector("#nsc-ni-detect").addEventListener("click", async () => {
        if (tip) tip.textContent = "正在连接 api.nodeimage.com 获取授权...";
        const k = await NodeImage.checkAuth();
        refreshAuthUi(!k);
        if (tip) tip.textContent = k ? "授权关联成功！" : "未检测到登录态，请先点击「去 NodeImage 登录授权」完成关联";
        if (k) loadNiImages();
      });

      niBackdrop.querySelector("#nsc-ni-save-key").addEventListener("click", () => {
        const val = niBackdrop.querySelector("#nsc-ni-key-input").value.trim();
        NodeImage.setKey(val);
        refreshAuthUi(!val);
        if (val) loadNiImages();
      });

      niBackdrop.querySelector("#nsc-ni-pick-btn").addEventListener("click", () => niFileInput.click());
      niFileInput.addEventListener("change", () => {
        const files = Array.from(niFileInput.files || []);
        niFileInput.value = "";
        handleUploadFiles(files);
      });

      niBackdrop.querySelector("#nsc-ni-load-list").addEventListener("click", loadNiImages);

      niBackdrop.querySelector("#nsc-ni-sel-all").addEventListener("click", () => {
        const visible = _niImages.slice(0, _niDisplayCount);
        for (const im of visible) {
          if (im.image_id) _niSelected.add(String(im.image_id));
        }
        syncBatchBar();
        renderNiGrid();
      });
      niBackdrop.querySelector("#nsc-ni-sel-clear").addEventListener("click", () => {
        _niSelected.clear();
        syncBatchBar();
        renderNiGrid();
      });
      niBackdrop.querySelector("#nsc-ni-batch-ins").addEventListener("click", () => {
        const mds = _niImages
          .filter((im) => _niSelected.has(String(im.image_id || "")))
          .map((im) => getImgUrls(im).md);
        if (mds.length === 0) return;
        NodeImage.insertToTarget(niTargetMode, mds.join("\n"));
        _niSelected.clear();
        syncBatchBar();
        closeNi();
      });
      batchDelBtn.addEventListener("click", async () => {
        if (_niSelected.size === 0) return;
        if (!_batchDelConfirm) {
          _batchDelConfirm = true;
          batchDelBtn.textContent = `确认删除 ${_niSelected.size} 张?`;
          return;
        }
        const ids = Array.from(_niSelected);
        batchDelBtn.disabled = true;
        batchDelBtn.textContent = "删除中...";
        let deleted = 0;
        for (const id of ids) {
          const ok = await NodeImage.deleteImage(id).catch(() => false);
          if (ok) {
            deleted += 1;
            _niSelected.delete(id);
            _niImages = _niImages.filter((x) => String(x.image_id || "") !== id);
          }
        }
        batchDelBtn.disabled = false;
        _batchDelConfirm = false;
        batchDelBtn.textContent = "批量删除";
        syncBatchBar();
        renderNiGrid();
        if (tip) tip.textContent = `已批量删除 ${deleted} 张图片`;
      });

      niBackdrop._refreshAuthUi = refreshAuthUi;
      niBackdrop._loadNiImages = loadNiImages;
    }

    const k = NodeImage.getKey();
    if (niBackdrop._refreshAuthUi) niBackdrop._refreshAuthUi(!k);
    niBackdrop.classList.add("is-open");
    const gridEl = niBackdrop.querySelector("#nsc-ni-grid");
    if (k && gridEl && !gridEl.hasChildNodes() && niBackdrop._loadNiImages) {
      niBackdrop._loadNiImages();
    }
    if (!k) {
      NodeImage.checkAuth().then((newK) => {
        if (newK) {
          if (niBackdrop._refreshAuthUi) niBackdrop._refreshAuthUi(false);
          if (niBackdrop._loadNiImages) niBackdrop._loadNiImages();
        }
      });
    }
  }

  function initNodeImageUi(npBackdropEl) {
    if (!NodeImage.getKey()) {
      NodeImage.checkAuth();
    } else {
      NodeImage.syncDots();
    }
    if (npBackdropEl) {
      const npHost = npBackdropEl.querySelector("#nsc-np-editor-host");
      if (npHost) NodeImage.bindPasteAndDrop(npHost, "newpost", "#nsc-np-status");
    }
    const dock = document.getElementById("nsc-composer-dock");
    if (dock) NodeImage.bindPasteAndDrop(dock, "chat", "#nsc-composer-status");
  }

  // ==========================================================================
  // Module: 05-shell-composer.js
  // ==========================================================================
  const EDITOR_EXTRA_SNIPPETS = [
    {
      id: "tip",
      title: "提示框 (> [!TIP])",
      icon: () => ICONS.tip,
      tpl: "> [!TIP]\n> @@CURSOR@@",
    },
    {
      id: "note",
      title: "信息框 (> [!NOTE])",
      icon: () => ICONS.note,
      tpl: "> [!NOTE]\n> @@CURSOR@@",
    },
    {
      id: "warn",
      title: "警告框 (> [!WARNING])",
      icon: () => ICONS.expose,
      tpl: "> [!WARNING]\n> @@CURSOR@@",
    },
    {
      id: "details",
      title: "折叠内容 (:::details)",
      icon: () => ICONS.details,
      tpl: ":::details 点击展开\n@@CURSOR@@\n:::",
    },
    {
      id: "tabs",
      title: "标签模板 (:::: tabs)",
      icon: () => ICONS.tabs,
      tpl: ":::: tabs\n::: tab-item 1.\n@@CURSOR@@\n:::\n::: tab-item 2.\n\n:::\n::: tab-item 3.\n\n:::\n::: tab-item 4.\n\n:::\n::: tab-item 5\n\n:::\n::::",
    },
    {
      id: "terminal",
      title: "终端代码块 (```bash)",
      icon: () => ICONS.terminal,
      tpl: "```bash\n@@CURSOR@@\n```",
    },
  ];

  function insertSnippetIntoTextarea(ta, rawTpl) {
    if (!ta) return;
    const s = ta.selectionStart || 0;
    const e = ta.selectionEnd || 0;
    const raw = String(rawTpl || "");
    const before = ta.value.slice(0, s);
    const selMatch = raw.match(/@@SEL@@([\s\S]*?)@@\/SEL@@/);
    let clean = raw;
    let selStartOffset = -1;
    let selEndOffset = -1;
    if (selMatch) {
      selStartOffset = selMatch.index;
      const inner = selMatch[1];
      selEndOffset = selStartOffset + inner.length;
      clean = raw.slice(0, selMatch.index) + inner + raw.slice(selMatch.index + selMatch[0].length);
      clean = clean.replace(/@@CURSOR@@/g, "");
    } else {
      const markerIdx = raw.indexOf("@@CURSOR@@");
      clean = raw.replace(/@@CURSOR@@/g, "");
      if (markerIdx >= 0) {
        selStartOffset = markerIdx;
        selEndOffset = markerIdx;
      }
    }
    const needLeadNl = !clean.startsWith("\n") && clean.includes("\n") && before.length > 0 && !before.endsWith("\n") ? "\n" : "";
    const full = `${needLeadNl}${clean}`;
    ta.setRangeText(full, s, e, "end");
    if (selStartOffset >= 0) {
      const base = s + needLeadNl.length;
      ta.setSelectionRange(base + selStartOffset, base + selEndOffset);
    }
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.focus({ preventScroll: true });
  }

  function insertSnippetIntoNativeCm(cm, rawTpl) {
    if (!cm || typeof cm.replaceSelection !== "function") return;
    const raw = String(rawTpl || "");
    const selMatch = raw.match(/@@SEL@@([\s\S]*?)@@\/SEL@@/);
    let clean = raw;
    let selStartOffset = -1;
    let selEndOffset = -1;
    if (selMatch) {
      selStartOffset = selMatch.index;
      const inner = selMatch[1];
      selEndOffset = selStartOffset + inner.length;
      clean = raw.slice(0, selMatch.index) + inner + raw.slice(selMatch.index + selMatch[0].length);
      clean = clean.replace(/@@CURSOR@@/g, "");
    } else {
      const markerIdx = raw.indexOf("@@CURSOR@@");
      clean = raw.replace(/@@CURSOR@@/g, "");
      if (markerIdx >= 0) {
        selStartOffset = markerIdx;
        selEndOffset = markerIdx;
      }
    }
    let cur = { line: 0, ch: 0 };
    let lineTxt = "";
    try {
      cur = (typeof cm.getCursor === "function" && (cm.getCursor("from") || cm.getCursor())) || { line: 0, ch: 0 };
      lineTxt = cm.getLine(cur.line) || "";
    } catch (_) {}
    const needLeadNl = !clean.startsWith("\n") && clean.includes("\n") && cur.ch > 0 && lineTxt.slice(0, cur.ch).trim() !== "" ? "\n" : "";
    const full = `${needLeadNl}${clean}`;
    try {
      if (typeof cm.focus === "function") cm.focus();
    } catch (_) {}
    cm.replaceSelection(full);
    if (selStartOffset >= 0) {
      const offsetToPos = (offset) => {
        const beforeCursor = full.slice(0, needLeadNl.length + offset);
        const lines = beforeCursor.split("\n");
        const targetLine = (cur.line || 0) + lines.length - 1;
        const targetCh = lines.length === 1 ? (cur.ch || 0) + lines[0].length : lines[lines.length - 1].length;
        return { line: targetLine, ch: targetCh };
      };
      const startPos = offsetToPos(selStartOffset);
      if (selEndOffset > selStartOffset) {
        const endPos = offsetToPos(selEndOffset);
        try {
          if (typeof cm.setSelection === "function") cm.setSelection(startPos, endPos);
          else if (typeof cm.getDoc === "function") cm.getDoc().setSelection(startPos, endPos);
        } catch (_) {}
      } else {
        try {
          cm.setCursor(startPos.line, startPos.ch);
        } catch (_) {
          try {
            if (typeof cm.getDoc === "function") cm.getDoc().setCursor(startPos.line, startPos.ch);
          } catch (_) {}
        }
      }
    }
    if (typeof cm.refresh === "function") cm.refresh();
    const inputField = typeof cm.getInputField === "function" ? cm.getInputField() : null;
    if (inputField && typeof inputField.focus === "function") inputField.focus({ preventScroll: true });
    else if (typeof cm.focus === "function") cm.focus();
  }

  function buildMarkdownToolbarHtml({ id = "", expBtnId = "", niTarget = "", includeList = true } = {}) {
    const extraBtns = EDITOR_EXTRA_SNIPPETS.map(
      (it) => `<button type="button" class="nsc-mde-btn" data-snip="${escHtml(it.id)}" data-tpl="${escHtml(it.tpl)}" title="${escHtml(it.title)}">${it.icon()}</button>`
    ).join("");
    return `
      <div class="nsc-mde-toolbar"${id ? ` id="${id}"` : ""}>
        <button type="button" class="nsc-mde-btn" data-wrap="**" title="加粗">${ICONS.bold}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="*" title="斜体">${ICONS.italic}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="~~" title="删除线">${ICONS.strike}</button>
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-prefix="## " title="标题">${ICONS.heading}</button>
        ${includeList ? `<button type="button" class="nsc-mde-btn" data-prefix="- " title="无序列表">${ICONS.listUl}</button>` : ""}
        <button type="button" class="nsc-mde-btn" data-prefix="1. " title="有序列表">${ICONS.listOl}</button>
        <button type="button" class="nsc-mde-btn" data-prefix="> " title="引用">${ICONS.quote}</button>
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-action="link" title="链接">${ICONS.links}</button>
        <button type="button" class="nsc-mde-btn" data-action="image" title="图片">${ICONS.photo}</button>
        <button type="button" class="nsc-mde-btn" data-action="img-link" title="图片按钮超链接">${ICONS.imgLink}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="\`" title="行内代码">${ICONS.codeInline}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\`\`\`\n@@CURSOR@@\n\`\`\`" title="代码块">${ICONS.codeBlock}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\n| 列1 | 列2 |\n| :--- | :--- |\n| @@SEL@@内容@@/SEL@@ | 内容 |\n" title="表格">${ICONS.table}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\n---\n@@CURSOR@@" title="分割线">${ICONS.hr}</button>
        <span class="nsc-mde-sep"></span>
        ${extraBtns}
        ${expBtnId ? `<button type="button" class="nsc-mde-btn" id="${expBtnId}" title="插入贴图表情">${ICONS.smile}</button>` : ""}
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-role="undo" title="撤销">${ICONS.undo}</button>
        <button type="button" class="nsc-mde-btn" data-role="redo" title="重做">${ICONS.redo}</button>
        <button type="button" class="nsc-mde-btn" data-role="clear" title="清空内容">${ICONS.eraser}</button>
        ${niTarget ? `<button type="button" class="nsc-mde-btn nsc-mde-ni-btn" data-ni-btn="${niTarget}" title="NodeImage 图床上传与管理" style="margin-left:auto;">${ICONS.imgHost}<span class="nsc-ni-dot"></span></button>` : ""}
      </div>
    `;
  }

  function bindMarkdownToolbar(toolbarEl, textareaEl) {
    if (!toolbarEl || !textareaEl) return;
    toolbarEl.querySelectorAll(".nsc-mde-btn[data-wrap], .nsc-mde-btn[data-prefix], .nsc-mde-btn[data-tpl], .nsc-mde-btn[data-action]").forEach((b) => {
      b.addEventListener("click", () => {
        const s = textareaEl.selectionStart || 0;
        const e = textareaEl.selectionEnd || 0;
        const sel = textareaEl.value.slice(s, e);
        const trimmedSel = sel.trim();
        const isUrl = /^https?:\/\/\S+$/i.test(trimmedSel);

        if (b.dataset.action === "link") {
          const tpl = isUrl
            ? `[@@SEL@@链接文字@@/SEL@@](${trimmedSel})`
            : sel
              ? `[${sel}](@@SEL@@https://@@/SEL@@)`
              : `[@@SEL@@链接文字@@/SEL@@](https://)`;
          insertSnippetIntoTextarea(textareaEl, tpl);
          return;
        }
        if (b.dataset.action === "image") {
          const tpl = isUrl
            ? `![](${trimmedSel})`
            : sel
              ? `![${sel}](@@SEL@@https://@@/SEL@@)`
              : `![](@@SEL@@https://@@/SEL@@)`;
          insertSnippetIntoTextarea(textareaEl, tpl);
          return;
        }
        if (b.dataset.action === "img-link") {
          let tpl;
          if (isUrl) {
            if (/\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i.test(trimmedSel)) {
              tpl = `[![按钮描述](${trimmedSel})](@@SEL@@按钮跳转链接@@/SEL@@)`;
            } else {
              tpl = `[![@@SEL@@按钮描述@@/SEL@@](按钮图片链接)](${trimmedSel})`;
            }
          } else {
            tpl = `[![${sel || "按钮描述"}](@@SEL@@按钮图片链接@@/SEL@@)](按钮跳转链接)`;
          }
          insertSnippetIntoTextarea(textareaEl, tpl);
          return;
        }
        if (b.dataset.tpl) {
          insertSnippetIntoTextarea(textareaEl, b.dataset.tpl);
          return;
        }
        if (b.dataset.wrap) {
          const marker = b.dataset.wrap;
          const isOuterWrapped =
            sel &&
            sel.startsWith(marker) &&
            sel.endsWith(marker) &&
            sel.length >= marker.length * 2 &&
            !(marker === "*" && sel.startsWith("**") && sel.endsWith("**"));
          const isInnerWrapped =
            s >= marker.length &&
            textareaEl.value.slice(s - marker.length, s) === marker &&
            textareaEl.value.slice(e, e + marker.length) === marker &&
            !(marker === "*" && textareaEl.value.slice(s - 2, s) === "**" && textareaEl.value.slice(e, e + 2) === "**");

          if (isOuterWrapped) {
            const inner = sel.slice(marker.length, sel.length - marker.length);
            textareaEl.setRangeText(inner, s, e, "end");
            textareaEl.setSelectionRange(s, s + inner.length);
          } else if (isInnerWrapped) {
            textareaEl.setRangeText(sel, s - marker.length, e + marker.length, "end");
            textareaEl.setSelectionRange(s - marker.length, s - marker.length + sel.length);
          } else if (sel) {
            const ins = `${marker}${sel}${marker}`;
            textareaEl.setRangeText(ins, s, e, "end");
            textareaEl.setSelectionRange(s + marker.length, s + marker.length + sel.length);
          } else {
            const ph = "文本";
            const ins = `${marker}${ph}${marker}`;
            textareaEl.setRangeText(ins, s, e, "end");
            textareaEl.setSelectionRange(s + marker.length, s + marker.length + ph.length);
          }
          textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
          textareaEl.focus({ preventScroll: true });
          return;
        }
        if (b.dataset.prefix) {
          const prefix = b.dataset.prefix;
          if (sel.includes("\n")) {
            let num = 1;
            const prefixed = sel
              .split("\n")
              .map((line) => (prefix === "1. " ? `${num++}. ${line}` : `${prefix}${line}`))
              .join("\n");
            textareaEl.setRangeText(prefixed, s, e, "end");
            textareaEl.setSelectionRange(s, s + prefixed.length);
          } else {
            const ins = `${prefix}${sel}`;
            textareaEl.setRangeText(ins, s, e, "end");
            if (sel) textareaEl.setSelectionRange(s, s + ins.length);
            else textareaEl.setSelectionRange(s + prefix.length, s + prefix.length);
          }
          textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
          textareaEl.focus({ preventScroll: true });
        }
      });
    });

    if (toolbarEl.dataset.nscCustomHistory !== "1") {
      const undoBtn = toolbarEl.querySelector('[data-role="undo"]');
      const redoBtn = toolbarEl.querySelector('[data-role="redo"]');
      const clearBtn = toolbarEl.querySelector('[data-role="clear"]');
      if (undoBtn || redoBtn || clearBtn) {
        const undoStack = [textareaEl.value || ""];
        const redoStack = [];
        let lastSnap = textareaEl.value || "";
        let snapTimer = 0;
        const pushSnap = (v) => {
          if (v === lastSnap) return;
          undoStack.push(v);
          if (undoStack.length > 60) undoStack.shift();
          redoStack.length = 0;
          lastSnap = v;
        };
        textareaEl.addEventListener("input", () => {
          clearTimeout(snapTimer);
          snapTimer = setTimeout(() => pushSnap(textareaEl.value), 260);
        });
        if (undoBtn) {
          undoBtn.addEventListener("click", () => {
            pushSnap(textareaEl.value);
            if (undoStack.length <= 1) return;
            const cur = undoStack.pop();
            redoStack.push(cur);
            const prev = undoStack[undoStack.length - 1] || "";
            lastSnap = prev;
            textareaEl.value = prev;
            textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
            textareaEl.focus({ preventScroll: true });
          });
        }
        if (redoBtn) {
          redoBtn.addEventListener("click", () => {
            if (redoStack.length === 0) return;
            const nxt = redoStack.pop();
            undoStack.push(nxt);
            lastSnap = nxt;
            textareaEl.value = nxt;
            textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
            textareaEl.focus({ preventScroll: true });
          });
        }
        if (clearBtn) {
          clearBtn.addEventListener("click", () => {
            if (!textareaEl.value) return;
            pushSnap(textareaEl.value);
            textareaEl.value = "";
            pushSnap("");
            textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
            textareaEl.focus({ preventScroll: true });
          });
        }
      }
    }

    toolbarEl.querySelectorAll("[data-ni-btn]").forEach((b) => {
      b.addEventListener("click", () => {
        openNodeImageModal(b.dataset.niBtn || "edit");
      });
    });
  }

  function triggerNativePostView(pid) {
    const safePid = String(pid || "").trim();
    if (!safePid) return;
    try {
      sessionStorage.setItem("nsc_temp_native_pid", safePid);
    } catch (_) {}
    const curPostId = isPostPath(location.pathname) ? getPostIdFromPath(location.pathname) : "";
    if (curPostId && String(curPostId) === safePid) {
      toggleAppMode(false);
      ensureHeaderSwitch();
      return;
    }
    location.href = `/post-${encodeURIComponent(safePid)}-1`;
  }
  if (typeof window !== "undefined") {
    window.nscTriggerNativePostView = triggerNativePostView;
  }

  function syncHeaderNativePostBtn() {
    const nativeBtn = document.getElementById("nsc-head-native-post-btn");
    if (!nativeBtn) return;
    const show = Boolean(
      state.enabled &&
      document.body.classList.contains("nsc-app-active") &&
      state.currentPostId &&
      !state.activePmPeer
    );
    nativeBtn.style.display = show ? "inline-flex" : "none";
  }

  function ensureHeaderSwitch() {
    const head = document.getElementById("nsk-head");
    if (!head) return;

    const existingBtn = document.getElementById("nsc-mode-switch-btn");
    if (existingBtn) {
      if (typeof existingBtn._nscSyncLabel === "function") existingBtn._nscSyncLabel();
      syncHeaderNativePostBtn();
      return;
    }

    const btn = document.createElement("button");
    btn.id = "nsc-mode-switch-btn";
    btn.type = "button";
    const syncLabel = () => {
      if (!isForumBrowseRoute()) {
        btn.textContent = "返回群聊";
      } else {
        const active = state.enabled && document.body.classList.contains("nsc-app-active");
        btn.textContent = active ? "群聊模式" : "原版论坛";
      }
    };
    btn._nscSyncLabel = syncLabel;
    syncLabel();

    btn.addEventListener("click", () => {
      if (!isForumBrowseRoute()) {
        state.enabled = true;
        localStorage.setItem(LS.ENABLED, "1");
        location.href = "/";
        return;
      }
      const isAppActive = document.body.classList.contains("nsc-app-active");
      state.enabled = !isAppActive;
      localStorage.setItem(LS.ENABLED, state.enabled ? "1" : "0");
      toggleAppMode(state.enabled);
      syncLabel();
      syncHeaderNativePostBtn();
    });

    const nativeBtn = document.createElement("button");
    nativeBtn.id = "nsc-head-native-post-btn";
    nativeBtn.type = "button";
    nativeBtn.title = "在原版论坛打开当前帖子";
    nativeBtn.style.cssText =
      "font-family:var(--mac-font);display:none;align-items:center;gap:4px;height:24px;padding:0 9px;margin-left:6px;border-radius:7px;border:1px solid var(--nsc-border);background:var(--nsc-hover);color:var(--nsc-text);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;";
    nativeBtn.innerHTML = `<span style="display:inline-flex;width:12px;height:12px;">${ICONS.external}</span><span>原帖</span>`;
    nativeBtn.addEventListener("click", () => {
      if (state.currentPostId) triggerNativePostView(state.currentPostId);
    });

    const colorBtn = head.querySelector(".color-theme-switcher");
    if (colorBtn && colorBtn.parentNode) {
      colorBtn.parentNode.insertBefore(btn, colorBtn);
      colorBtn.parentNode.insertBefore(nativeBtn, colorBtn);
    } else {
      head.appendChild(btn);
      head.appendChild(nativeBtn);
    }
    syncHeaderNativePostBtn();
  }

  function getEffectiveThemeMode() {
    if (state.themeMode && state.themeMode !== "auto") return state.themeMode;
    return document.body.classList.contains("dark-layout") ? "dark" : "light";
  }

  function syncThemeButtons() {
    const cur = getEffectiveThemeMode();
    document.querySelectorAll("#nsc-theme-seg .nsc-theme-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.theme === cur);
    });
  }

  function applyThemeMode(mode) {
    const targetMode = String(mode || "auto");
    state.themeMode = targetMode;
    localStorage.setItem(LS.THEME, targetMode);
    const headThemeBtn = document.querySelector("#nsk-head .color-theme-switcher");
    const isDark = document.body.classList.contains("dark-layout");
    const regTheme = (state.registry.themes || []).find((t) => t.id === targetMode);
    const effId = targetMode === "auto" ? (isDark ? "dark" : "light") : targetMode;

    document.body.dataset.nscTheme = effId;
    document.body.classList.toggle("nsc-theme-dusk", effId === "dusk");

    const wantDark = regTheme ? regTheme.baseScheme === "dark" : effId === "dark";
    if (targetMode !== "auto" && wantDark !== isDark) {
      state._suppressThemeObsUntil = Date.now() + 260;
      if (headThemeBtn) headThemeBtn.click();
      else {
        document.body.classList.toggle("dark-layout", wantDark);
        document.body.classList.toggle("light-layout", !wantDark);
      }
    }
    syncThemeButtons();
    if (typeof renderUserHubIfOpen === "function" && state.hubTab === "workbench") {
      renderUserHubIfOpen();
    }
  }

  function openWorkbenchBase(section = "theme") {
    state.workbenchSection = section || "theme";
    if (typeof openUserHubModal === "function") openUserHubModal("workbench");
  }

  function renderRightTabs() {
    const host = document.getElementById("nsc-right-tabs");
    if (!host) return;
    host.style.display = (state.rightPanelMode || "social") === "social" ? "" : "none";
    const tabs = getOrderedRightTabs(false);
    if (tabs.length > 0 && !tabs.some((t) => t.id === state.rightTab)) {
      state.rightTab = tabs[0].id;
      localStorage.setItem(LS.RIGHT_TAB, state.rightTab);
    }
    host.innerHTML = tabs
      .map((t) => `<button type="button" class="nsc-right-tab ${state.rightTab === t.id ? "is-active" : ""}" data-rtab="${escHtml(t.id)}">${escHtml(t.name)}</button>`)
      .join("");
    host.querySelectorAll(".nsc-right-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.rightTab = b.dataset.rtab;
        localStorage.setItem(LS.RIGHT_TAB, state.rightTab);
        host.querySelectorAll(".nsc-right-tab").forEach((x) => x.classList.toggle("is-active", x === b));
        if (state.rightTab === "hot" && !state.hotCache[state.hotTab] && !state.hotLoading) {
          fetchHotPosts(state.hotTab);
        } else if (state.rightTab === "friends" && !state.followData.loaded && !state.followData.loading) {
          fetchFansOrFollow("follow");
        } else if (state.rightTab === "fans" && !state.fansData.loaded && !state.fansData.loading) {
          fetchFansOrFollow("fans");
        } else if (state.rightTab === "blacklist" && !state.blockListState.loaded && !state.blockListState.loading) {
          fetchServerBlockList(false);
        } else {
          renderRightBody();
        }
      });
    });
  }

  function buildShellIfNeeded() {
    if (state.shellBuilt) return;
    state.shellBuilt = true;

    const shell = document.createElement("div");
    shell.id = "nsc-app-shell";
    shell.innerHTML = `
      <nav class="nsc-pane-nav">
        <div class="nsc-mac-traffic">
          <div class="nsc-mac-dots" aria-hidden="true">
            <span class="nsc-mac-dot red"></span>
            <span class="nsc-mac-dot yellow"></span>
            <span class="nsc-mac-dot green"></span>
          </div>
          <div class="nsc-theme-seg" id="nsc-theme-seg" title="切换外观模式">
            <button type="button" class="nsc-theme-btn" data-theme="light" title="浅色模式">${ICONS.sun}</button>
            <button type="button" class="nsc-theme-btn" data-theme="dusk" title="黄昏护眼模式">${ICONS.dusk}</button>
            <button type="button" class="nsc-theme-btn" data-theme="dark" title="macOS 暗黑模式">${ICONS.moon}</button>
          </div>
        </div>
        <div id="nsc-pane-nav" class="nsc-nav-main"></div>
        <div class="nsc-nav-bottom" id="nsc-nav-footer">
          <div class="nsc-nav-divider"></div>
          <a class="nsc-nav-item group-admin" id="nsc-nf-ruling" href="/ruling" target="_blank" rel="noopener noreferrer" title="管理记录">
            <span class="nsc-nav-left">${ICONS.ruling}<span>管理</span></span>
          </a>
          <a class="nsc-nav-item group-admin" id="nsc-nf-partner" href="/categories/promotion" target="_blank" rel="noopener noreferrer" title="合作商家">
            <span class="nsc-nav-left">${ICONS.partner}<span>商家</span></span>
          </a>
          <a class="nsc-nav-item group-admin" id="nsc-nf-links" href="/award" target="_blank" rel="noopener noreferrer" title="友站链接">
            <span class="nsc-nav-left">${ICONS.links}<span>友链</span></span>
          </a>
          <button type="button" class="nsc-nav-item nsc-update-btn" id="nsc-update-btn" title="检查脚本更新">
            <span class="nsc-nav-left">${ICONS.update}<span>检查更新</span></span>
          </button>
        </div>
      </nav>
      <div class="nsc-pane-divider for-nav"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-nav" title="收缩/展开左侧导航">‹</button></div>

      <aside class="nsc-pane-list">
        <div class="nsc-list-head">
          <div class="nsc-list-title-row">
            <span id="nsc-channel-title">首页</span>
            <div style="display:inline-flex;align-items:center;gap:6px;">
              <span id="nsc-channel-sub" style="font-size:11px;color:var(--nsc-muted);font-weight:500;"></span>
              <button type="button" class="nsc-newpost-btn" id="nsc-newpost-open-btn" title="发布新主题帖">+ 发帖</button>
            </div>
          </div>
          <div class="nsc-search-wrap">
            <input type="text" class="nsc-search-input" id="nsc-feed-search" placeholder="搜索当前列表标题或作者..." />
            <button type="button" class="nsc-search-clear" id="nsc-feed-search-clear" title="清空搜索">${ICONS.eraser}</button>
          </div>
          <div class="nsc-list-toolbar" id="nsc-list-toolbar"></div>
        </div>
        <div class="nsc-topic-scroll" id="nsc-topic-scroll"></div>
      </aside>
      <div class="nsc-pane-divider for-list"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-list" title="收缩/展开帖子列表">‹</button></div>

      <main class="nsc-pane-chat">
        <div class="nsc-chat-header">
          <div class="nsc-chat-title-row">
            <div class="nsc-chat-title" id="nsc-chat-title">NodeSeek 群聊阅读</div>
            <span class="nsc-chat-copy-tip" id="nsc-chat-copy-tip">已复制链接</span>
          </div>
          <div class="nsc-chat-meta-bar">
            <div class="nsc-chat-subtitle" id="nsc-chat-subtitle">点击左侧帖子主题开始阅读</div>
            <div class="nsc-chat-actions" id="nsc-chat-actions"></div>
          </div>
        </div>
        <div class="nsc-chat-messages" id="nsc-chat-messages">
          <div class="nsc-empty-state">点击左侧任意版块与帖子主题，即可在中间窗口阅读与讨论</div>
        </div>
        <div class="nsc-composer-dock" id="nsc-composer-dock">
          <div id="nsc-composer-body"></div>
        </div>
      </main>
      <div class="nsc-pane-divider for-right"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-right" title="收缩/展开右侧信息区">›</button></div>

      <aside class="nsc-pane-right">
        <div class="nsc-right-user" id="nsc-right-user"></div>
        <div class="nsc-right-quickbar" id="nsc-right-quickbar" style="grid-template-columns: 1.15fr 28px 1fr 1fr 1fr;">
          <button type="button" class="nsc-quick-btn is-primary" id="nsc-qb-post" title="发布新主题帖">+ 发帖</button>
          <a id="nsc-qb-mail" class="nsc-quick-btn nsc-qb-btn" href="https://seek.li/" target="_blank" rel="noopener noreferrer" title="Seek.li 邮箱" style="padding:0;"><span style="display:inline-flex;width:14px;height:14px;">${ICONS.pm}</span></a>
          <button type="button" class="nsc-quick-btn" id="nsc-qb-checkin" title="每日签到与自动签到设置">签到</button>
          <a class="nsc-quick-btn" id="nsc-qb-lucky" href="/lucky" target="_blank" rel="noopener noreferrer" title="幸运抽奖">抽奖</a>
          <a class="nsc-quick-btn" id="nsc-qb-invite" href="/invite" target="_blank" rel="noopener noreferrer" title="邀请好友">邀请</a>
        </div>
        <div class="nsc-right-modebar">
          <div class="nsc-ns-switch" id="nsc-right-mode-switch" style="width:100%;">
            <button type="button" class="nsc-ns-switch-item" data-rmode="social" style="flex:1;">社交</button>
            <button type="button" class="nsc-ns-switch-item" data-rmode="restock" style="flex:1;">补货</button>
            <button type="button" class="nsc-ns-switch-item" data-rmode="cards" style="flex:1;">卡网</button>
            <button type="button" class="nsc-ns-switch-item" data-rmode="mail" style="flex:1;">邮箱</button>
          </div>
        </div>
        <div class="nsc-right-tabs" id="nsc-right-tabs"></div>
        <div class="nsc-right-scroll" id="nsc-right-scroll"></div>
      </aside>
    `;

    const frame = document.getElementById("nsk-frame");
    document.body.insertBefore(shell, frame);

    const applyPaneCollapsedToDom = (triggerAutoNative = false) => {
      const pc = state.paneCollapsed || {};
      const navCol = Boolean(pc.nav);
      const listCol = Boolean(pc.list);
      const rightCol = Boolean(pc.right);
      shell.classList.toggle("is-nav-collapsed", navCol);
      shell.classList.toggle("is-list-collapsed", listCol);
      shell.classList.toggle("is-right-collapsed", rightCol);

      const navBtn = shell.querySelector("#nsc-pane-toggle-nav");
      const listBtn = shell.querySelector("#nsc-pane-toggle-list");
      const rightBtn = shell.querySelector("#nsc-pane-toggle-right");
      if (navBtn) {
        navBtn.classList.toggle("is-collapsed", navCol);
        navBtn.textContent = navCol ? "›" : "‹";
        navBtn.title = navCol ? "展开左侧导航" : "收缩左侧导航";
      }
      if (listBtn) {
        listBtn.classList.toggle("is-collapsed", listCol);
        listBtn.textContent = listCol ? "›" : "‹";
        listBtn.title = listCol ? "展开帖子列表" : "收缩帖子列表";
      }
      if (rightBtn) {
        rightBtn.classList.toggle("is-collapsed", rightCol);
        rightBtn.textContent = rightCol ? "‹" : "›";
        rightBtn.title = rightCol ? "展开右侧信息区" : "收缩右侧信息区";
      }
      syncHeaderNativePostBtn();
      if (
        triggerAutoNative &&
        navCol &&
        listCol &&
        state.autoNativeOnDoubleCollapse &&
        state.currentPostId &&
        isBrowsePath(location.pathname)
      ) {
        triggerNativePostView(state.currentPostId);
      }
    };
    const bindPaneToggle = (sel, key) => {
      const btn = shell.querySelector(sel);
      if (!btn) return;
      btn.addEventListener("click", () => {
        const nextVal = !(state.paneCollapsed && state.paneCollapsed[key]);
        state.paneCollapsed = { ...(state.paneCollapsed || {}), [key]: nextVal };
        saveJson(LS.PANE_COLLAPSED, state.paneCollapsed);
        applyPaneCollapsedToDom((key === "nav" || key === "list") && nextVal);
      });
    };
    bindPaneToggle("#nsc-pane-toggle-nav", "nav");
    bindPaneToggle("#nsc-pane-toggle-list", "list");
    bindPaneToggle("#nsc-pane-toggle-right", "right");
    applyPaneCollapsedToDom(false);

    const dockEl = shell.querySelector("#nsc-composer-dock");
    if (dockEl) {
      applyComposerPrefsToDom();
      dockEl.addEventListener("pointerdown", () => {
        _composerEngaged = true;
        syncComposerCompactState(true);
      }, true);
      dockEl.addEventListener("focusin", () => {
        _composerEngaged = true;
        syncComposerCompactState(true);
      });
      document.addEventListener("pointerdown", (e) => {
        if (!dockEl.isConnected || dockEl.style.display === "none") return;
        const t = e.target;
        if (t && t.closest && (
          t.closest("#nsc-composer-dock") ||
          t.closest("#nsc-ni-backdrop") ||
          t.closest("#nsc-lightbox") ||
          t.closest("#nsc-jump-backdrop") ||
          t.closest("#nsc-base-backdrop") ||
          t.closest("#nsc-base-orb")
        )) {
          return;
        }
        _composerEngaged = false;
        syncComposerCompactState(false);
      });
    }

    const lightbox = document.createElement("div");
    lightbox.id = "nsc-lightbox";
    lightbox.innerHTML = `
      <div id="nsc-lb-top-badge" class="nsc-lb-top-badge"></div>
      <div id="nsc-lb-topbar">
        <button type="button" id="nsc-lb-zoom" class="nsc-lightbox-icon-btn" title="当前缩放比例（点击重置适应窗口）">100%</button>
        <button type="button" id="nsc-lb-orig" class="nsc-lightbox-icon-btn" title="切换原图 1:1 / 适应窗口">1:1</button>
        <button type="button" id="nsc-lb-reset" class="nsc-lightbox-icon-btn" title="重置适应窗口">${ICONS.refresh}</button>
        <button type="button" id="nsc-lb-copy" class="nsc-lightbox-icon-btn" title="复制图片链接">${ICONS.copy}</button>
        <a id="nsc-lightbox-raw" class="nsc-lightbox-icon-btn" href="" target="_blank" rel="noopener noreferrer" title="新窗口打开原图">${ICONS.external}</a>
        <button type="button" id="nsc-lightbox-close" class="nsc-lightbox-icon-btn is-close" title="关闭 (Esc)">${ICONS.close}</button>
      </div>
      <div class="nsc-lightbox-stage" id="nsc-lb-stage">
        <button type="button" id="nsc-lb-prev" class="nsc-lb-nav prev" title="上一张 (←)"><span style="display:inline-flex;width:22px;height:22px;">${ICONS.chevronLeft}</span></button>
        <div class="nsc-lb-frame" id="nsc-lb-frame">
          <img id="nsc-lightbox-img" src="" alt="原图" />
        </div>
        <button type="button" id="nsc-lb-next" class="nsc-lb-nav next" title="下一张 (→)"><span style="display:inline-flex;width:22px;height:22px;">${ICONS.chevronRight}</span></button>
      </div>
    `;
    const lbImg = lightbox.querySelector("#nsc-lightbox-img");
    const lbStage = lightbox.querySelector("#nsc-lb-stage");
    const lbFrame = lightbox.querySelector("#nsc-lb-frame");
    const getFitScale = () => {
      const nw = lbImg.naturalWidth || 0;
      const nh = lbImg.naturalHeight || 0;
      if (!nw || !nh) return 1;
      const sr = lbStage.getBoundingClientRect();
      const maxW = Math.max(200, (sr.width || window.innerWidth) - 136);
      const maxH = Math.max(200, (sr.height || window.innerHeight - 60) - 16);
      return Math.min(1, maxW / nw, maxH / nh);
    };
    const updateLbNavPositions = (dispW) => {
      const prevBtn = document.getElementById("nsc-lb-prev");
      const nextBtn = document.getElementById("nsc-lb-next");
      if (!prevBtn || !nextBtn) return;
      const sr = lbStage.getBoundingClientRect();
      const stageW = sr.width || window.innerWidth;
      if (!dispW || dispW <= 0) {
        prevBtn.style.left = "";
        nextBtn.style.right = "";
        return;
      }
      const btnW = 44;
      const gap = 18;
      const leftPos = Math.max(14, Math.round(stageW / 2 - dispW / 2 + _lbTx - gap - btnW));
      const rightPos = Math.max(14, Math.round(stageW / 2 - dispW / 2 - _lbTx - gap - btnW));
      const maxPos = Math.max(14, Math.round(stageW / 2 - btnW - gap));
      prevBtn.style.left = `${Math.min(maxPos, leftPos)}px`;
      nextBtn.style.right = `${Math.min(maxPos, rightPos)}px`;
    };
    const applyLbTransform = () => {
      const nw = lbImg.naturalWidth || 0;
      const nh = lbImg.naturalHeight || 0;
      const fitScale = getFitScale();
      const zBtn = document.getElementById("nsc-lb-zoom");
      const origBtn = document.getElementById("nsc-lb-orig");

      if (_lbZoomMode === "fit" || !nw || !nh) {
        _lbScale = fitScale;
        _lbTx = 0;
        _lbTy = 0;
        lbImg.classList.remove("is-zoomed-raw", "is-pannable");
        if (lbFrame) lbFrame.classList.remove("is-zoomed");
        lbImg.style.width = "";
        lbImg.style.height = "";
        lbImg.style.transform = "";
        lbImg.style.setProperty("cursor", "zoom-out", "important");
        if (zBtn) zBtn.textContent = `${nw > 0 ? Math.round(fitScale * 100) : 100}%`;
        if (origBtn) {
          origBtn.classList.remove("is-active");
          origBtn.title = "原图 1:1";
        }
        updateLbNavPositions(nw > 0 ? Math.round(nw * fitScale) : 0);
        return;
      }

      const targetW = Math.max(24, Math.round(nw * _lbScale));
      const targetH = Math.max(24, Math.round(nh * _lbScale));
      lbImg.classList.add("is-zoomed-raw");
      if (lbFrame) lbFrame.classList.add("is-zoomed");
      lbImg.style.width = `${targetW}px`;
      lbImg.style.height = `${targetH}px`;

      const sr = lbStage.getBoundingClientRect();
      const canPan = targetW > (sr.width - 12) || targetH > (sr.height - 12) || _lbScale > fitScale + 0.02;
      lbImg.classList.toggle("is-pannable", canPan);
      lbImg.style.transform = `translate3d(${_lbTx}px, ${_lbTy}px, 0)`;
      lbImg.style.setProperty("cursor", canPan ? (_lbDragging ? "grabbing" : "grab") : "zoom-out", "important");
      if (zBtn) zBtn.textContent = `${Math.round(_lbScale * 100)}%`;
      if (origBtn) {
        const isOrig = Math.abs(_lbScale - 1) < 0.02;
        origBtn.classList.toggle("is-active", isOrig);
        origBtn.title = isOrig ? "适应窗口" : "原图 1:1";
      }
      updateLbNavPositions(targetW);
    };
    _applyLbTransform = applyLbTransform;
    lbImg.addEventListener("load", () => {
      if (lightbox.classList.contains("is-open")) applyLbTransform();
    });
    window.addEventListener("resize", () => {
      if (lightbox.classList.contains("is-open")) applyLbTransform();
    });

    lightbox.addEventListener("click", (e) => {
      if (_lbMoved) {
        _lbMoved = false;
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#nsc-lightbox-close")) {
        closeLightbox();
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#nsc-lb-topbar, .nsc-lb-nav, .nsc-lightbox-btn")) {
        return;
      }
      closeLightbox();
    });
    lbStage.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!lbImg.naturalWidth) return;
      const fitScale = getFitScale();
      const baseScale = _lbZoomMode === "fit" ? fitScale : _lbScale;
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const minScale = Math.min(0.25, fitScale);
      const next = Math.min(5, Math.max(minScale, Number((baseScale * factor).toFixed(3))));
      if (e.deltaY > 0 && next <= fitScale + 0.015) {
        _lbZoomMode = "fit";
        _lbTx = 0;
        _lbTy = 0;
      } else {
        _lbZoomMode = Math.abs(next - 1) < 0.02 ? "orig" : "custom";
        _lbScale = next;
      }
      applyLbTransform();
    }, { passive: false });

    lbImg.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      _lbDragging = true;
      _lbMoved = false;
      _lbStartX = e.clientX - _lbTx;
      _lbStartY = e.clientY - _lbTy;
      applyLbTransform();
    });
    window.addEventListener("mousemove", (e) => {
      if (!_lbDragging) return;
      const nx = e.clientX - _lbStartX;
      const ny = e.clientY - _lbStartY;
      if (Math.abs(nx - _lbTx) > 3 || Math.abs(ny - _lbTy) > 3) _lbMoved = true;
      if (lbImg.classList.contains("is-pannable")) {
        _lbTx = nx;
        _lbTy = ny;
        applyLbTransform();
      }
    });
    window.addEventListener("mouseup", () => {
      if (_lbDragging) {
        _lbDragging = false;
        applyLbTransform();
        if (_lbMoved) {
          setTimeout(() => { _lbMoved = false; }, 0);
        }
      }
    });
    lbImg.addEventListener("click", (e) => {
      e.stopPropagation();
      if (_lbMoved) {
        _lbMoved = false;
        return;
      }
      closeLightbox();
    });
    const resetLbZoomToFit = () => {
      _lbZoomMode = "fit";
      _lbTx = 0;
      _lbTy = 0;
      applyLbTransform();
    };
    lightbox.querySelector("#nsc-lb-zoom").addEventListener("click", (e) => {
      e.stopPropagation();
      resetLbZoomToFit();
    });
    const resetBtn = lightbox.querySelector("#nsc-lb-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        resetLbZoomToFit();
      });
    }
    lightbox.querySelector("#nsc-lb-orig").addEventListener("click", (e) => {
      e.stopPropagation();
      if (_lbZoomMode !== "fit" && Math.abs(_lbScale - 1) < 0.02) {
        _lbZoomMode = "fit";
      } else {
        _lbZoomMode = "orig";
        _lbScale = 1;
      }
      _lbTx = 0;
      _lbTy = 0;
      applyLbTransform();
    });
    lightbox.querySelector("#nsc-lb-prev").addEventListener("click", (e) => {
      e.stopPropagation();
      stepLightbox(-1);
    });
    lightbox.querySelector("#nsc-lb-next").addEventListener("click", (e) => {
      e.stopPropagation();
      stepLightbox(1);
    });
    const copyLbBtn = lightbox.querySelector("#nsc-lb-copy");
    if (copyLbBtn) {
      copyLbBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const src = lbImg.getAttribute("src") || "";
        if (src && navigator.clipboard) {
          navigator.clipboard.writeText(src).then(() => {
            copyLbBtn.innerHTML = ICONS.check;
            copyLbBtn.classList.add("is-active");
            setTimeout(() => {
              copyLbBtn.innerHTML = ICONS.copy;
              copyLbBtn.classList.remove("is-active");
            }, 1200);
          }).catch(() => {});
        }
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeLightbox();
        backdrop.classList.remove("is-open");
        if (npBackdrop.classList.contains("is-open")) closeNp();
        const editBd = document.getElementById("nsc-edit-backdrop");
        if (editBd) {
          if (typeof editBd._nscCloseEdit === "function") editBd._nscCloseEdit();
          else {
            editBd.style.display = "none";
            editBd.classList.remove("is-open");
          }
        }
        const hubBd = document.getElementById("nsc-hub-backdrop");
        if (hubBd) hubBd.classList.remove("is-open");
        const baseBd = document.getElementById("nsc-base-backdrop");
        if (baseBd) baseBd.classList.remove("is-open");
        document.querySelectorAll(".nsc-composer-box.is-fullscreen").forEach((el) => el.classList.remove("is-fullscreen"));
        const spaceBd = document.getElementById("nsc-space-backdrop");
        if (spaceBd) spaceBd.classList.remove("is-open");
        const jumpBd = document.getElementById("nsc-jump-backdrop");
        if (jumpBd) jumpBd.classList.remove("is-open");
        if (niBackdrop) niBackdrop.classList.remove("is-open");
      } else if (lightbox.classList.contains("is-open")) {
        if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
      }
    });
    document.body.appendChild(lightbox);

    const backdrop = document.createElement("div");
    backdrop.id = "nsc-profile-backdrop";
    backdrop.innerHTML = `<div class="nsc-profile-modal" id="nsc-profile-modal"></div>`;
    const closeProfileBackdrop = () => backdrop.classList.remove("is-open");
    if (typeof bindBackdropSafeClose === "function") {
      bindBackdropSafeClose(backdrop, closeProfileBackdrop);
    } else {
      let _pDownOnBd = false;
      backdrop.addEventListener("mousedown", (e) => { _pDownOnBd = e.target === backdrop; });
      backdrop.addEventListener("click", (e) => {
        const down = _pDownOnBd;
        _pDownOnBd = false;
        if (down && e.target === backdrop) closeProfileBackdrop();
      });
    }
    document.body.appendChild(backdrop);

    const jumpBackdrop = document.createElement("div");
    jumpBackdrop.id = "nsc-jump-backdrop";
    jumpBackdrop.innerHTML = `
      <div class="nsc-jump-modal" role="dialog" aria-label="外链跳转提醒">
        <div class="nsc-jump-head">
          <span class="nsc-jump-title">外链跳转提醒</span>
          <button type="button" class="nsc-jump-close" id="nsc-jump-close" title="关闭 (Esc)">✕</button>
        </div>
        <div class="nsc-jump-body">
          <div class="nsc-jump-hint">即将离开 NodeSeek 前往以下外部站点，请确认目标域名与地址安全：</div>
          <div class="nsc-jump-host">
            <span class="nsc-jump-host-name" id="nsc-jump-host-name"></span>
            <button type="button" class="nsc-mac-btn" id="nsc-jump-copy" style="height:24px;padding:0 9px;font-size:11px;">复制链接</button>
          </div>
          <div class="nsc-jump-url-box" id="nsc-jump-url-box"></div>
        </div>
        <div class="nsc-jump-foot">
          <label class="nsc-jump-skip-label">
            <input type="checkbox" id="nsc-jump-skip-chk" />
            <span>以后直接跳转，不再提醒</span>
          </label>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-mac-btn" id="nsc-jump-cancel">取消</button>
            <button type="button" class="nsc-mac-btn primary" id="nsc-jump-go">立即前往</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(jumpBackdrop);

    let _pendingJumpUrl = "";
    const closeJumpModal = () => {
      jumpBackdrop.classList.remove("is-open");
      _pendingJumpUrl = "";
    };
    const openJumpConfirmModal = (parsed) => {
      if (!parsed || !parsed.targetUrl) return;
      _pendingJumpUrl = parsed.targetUrl;
      const hostEl = jumpBackdrop.querySelector("#nsc-jump-host-name");
      const urlEl = jumpBackdrop.querySelector("#nsc-jump-url-box");
      const skipChk = jumpBackdrop.querySelector("#nsc-jump-skip-chk");
      const copyBtn = jumpBackdrop.querySelector("#nsc-jump-copy");
      if (hostEl) hostEl.textContent = parsed.host || parsed.targetUrl;
      if (urlEl) urlEl.textContent = parsed.targetUrl;
      if (skipChk) skipChk.checked = false;
      if (copyBtn) copyBtn.textContent = "复制链接";
      jumpBackdrop.classList.add("is-open");
    };

    if (typeof bindBackdropSafeClose === "function") {
      bindBackdropSafeClose(jumpBackdrop, closeJumpModal);
    } else {
      let _jDownOnBd = false;
      jumpBackdrop.addEventListener("mousedown", (e) => { _jDownOnBd = e.target === jumpBackdrop; });
      jumpBackdrop.addEventListener("click", (e) => {
        const down = _jDownOnBd;
        _jDownOnBd = false;
        if (down && e.target === jumpBackdrop) closeJumpModal();
      });
    }
    jumpBackdrop.querySelector("#nsc-jump-close").addEventListener("click", closeJumpModal);
    jumpBackdrop.querySelector("#nsc-jump-cancel").addEventListener("click", closeJumpModal);
    jumpBackdrop.querySelector("#nsc-jump-copy").addEventListener("click", async (e) => {
      if (!_pendingJumpUrl) return;
      const ok = await copyTextToClipboard(_pendingJumpUrl);
      if (ok) {
        e.target.textContent = "已复制";
        setTimeout(() => { e.target.textContent = "复制链接"; }, 1200);
      }
    });
    jumpBackdrop.querySelector("#nsc-jump-go").addEventListener("click", () => {
      const target = _pendingJumpUrl;
      const skip = Boolean(jumpBackdrop.querySelector("#nsc-jump-skip-chk")?.checked);
      if (skip) {
        state.jumpLinkMode = "direct";
        localStorage.setItem(LS.JUMP_MODE, "direct");
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
      closeJumpModal();
      if (target) window.open(target, "_blank", "noopener,noreferrer");
    });

    if (!document.documentElement.dataset.nscJumpBound) {
      document.documentElement.dataset.nscJumpBound = "1";
      document.addEventListener("click", (e) => {
        if (!state.enabled || !document.body.classList.contains("nsc-app-active")) return;
        if (state.jumpLinkMode === "native") return;
        const a = e.target && e.target.closest ? e.target.closest('a[href*="/jump"]') : null;
        if (!a) return;
        if (!a.closest("#nsc-app-shell, #nsc-profile-backdrop, #nsc-space-backdrop, #nsc-hub-backdrop")) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const parsed = parseJumpTargetUrl(a.getAttribute("href") || a.href);
        if (!parsed) return;
        e.preventDefault();
        e.stopPropagation();
        if (state.jumpLinkMode === "direct" || parsed.isWhitelisted) {
          window.open(parsed.targetUrl, "_blank", "noopener,noreferrer");
          return;
        }
        openJumpConfirmModal(parsed);
      });
    }

    const npBackdrop = document.createElement("div");
    npBackdrop.id = "nsc-newpost-backdrop";
    const postableChannels = CHANNELS.filter((c) => c.path.startsWith("/categories/"));
    npBackdrop.innerHTML = `
      <div class="nsc-newpost-modal" role="dialog" aria-label="发表新主题">
        <div class="nsc-newpost-head">
          <span style="font-size:14.5px;font-weight:700;">发表新主题</span>
          <div style="display:flex;align-items:center;gap:10px;">
            <a id="nsc-np-native-link" href="/new-discussion?category=daily" style="font-size:12px;color:var(--nsc-accent);text-decoration:none;font-weight:600;">原版编辑器 ↗</a>
            <button type="button" id="nsc-np-close" style="border:none;background:transparent;color:var(--nsc-muted);font-size:16px;cursor:pointer;padding:0 4px;">✕</button>
          </div>
        </div>
        <div class="nsc-newpost-body">
          <div class="nsc-newpost-row">
            <select class="nsc-newpost-select" id="nsc-np-cat">
              ${postableChannels.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
            </select>
            <select class="nsc-newpost-rank" id="nsc-np-rank" title="设置阅读权限"></select>
            <input type="text" class="nsc-newpost-title" id="nsc-np-title" placeholder="请输入帖子标题..." />
          </div>
          <div class="nsc-np-editor-host" id="nsc-np-editor-host"></div>
        </div>
        <div class="nsc-newpost-foot">
          <span id="nsc-np-status" style="font-size:11.5px;color:var(--nsc-muted);">无刷新直发社区，支持完整 Markdown / 表情 / 图床</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="nsc-pill-btn" id="nsc-np-cancel">取消</button>
            <button type="button" class="nsc-send-btn" id="nsc-np-submit">发布帖子</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(npBackdrop);

    const npCat = npBackdrop.querySelector("#nsc-np-cat");
    const npRank = npBackdrop.querySelector("#nsc-np-rank");
    const npTitle = npBackdrop.querySelector("#nsc-np-title");
    const npHost = npBackdrop.querySelector("#nsc-np-editor-host");
    const npNativeLink = npBackdrop.querySelector("#nsc-np-native-link");
    const npStatus = npBackdrop.querySelector("#nsc-np-status");
    const npSubmit = npBackdrop.querySelector("#nsc-np-submit");

    const syncNpRankOptions = (selectedVal = 0) => {
      if (!npRank) return;
      const rawRank = typeof getCurrentUserRank === "function" ? getCurrentUserRank() : null;
      const userRank = typeof rawRank === "number" && Number.isFinite(rawRank) && rawRank >= 0 ? rawRank : null;
      const opts = [
        { value: 0, label: "公开" },
        { value: 1, label: "Lv.1" },
        { value: 2, label: "Lv.2" },
        { value: 3, label: "Lv.3" },
        { value: 4, label: "Lv.4" },
        { value: 5, label: "Lv.5" },
        { value: 6, label: "Lv.6" },
        { value: 255, label: "私有" },
      ];
      npRank.innerHTML = opts.map((opt) => {
        const disabled = userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank;
        const text = disabled ? `Lv.${opt.value} (需Lv.${opt.value})` : opt.label;
        return `<option value="${opt.value}"${disabled ? " disabled" : ""}>${text}</option>`;
      }).join("");
      const targetVal = Number(selectedVal);
      const canSelect = opts.some((opt) => opt.value === targetVal && !(userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank));
      npRank.value = String(canSelect ? targetVal : 0);
    };
    syncNpRankOptions(0);

    const getNpEditorVal = () => {
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) return getNativeEditorValue(nat);
      const uTa = npHost.querySelector("#nsc-np-unified-ta");
      return uTa ? uTa.value : "";
    };
    const clearNpEditorVal = () => {
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) setNativeEditorValue(nat, "");
      const uTa = npHost.querySelector("#nsc-np-unified-ta");
      if (uTa) {
        uTa.value = "";
        uTa.dispatchEvent(new Event("input", { bubbles: true }));
      }
      _composerDrafts.delete("newpost");
    };
    const mountNpEditor = () => {
      const nat =
        document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") ||
        document.querySelector("#nsk-frame .md-editor:not(.nsc-unified-editor)") ||
        npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      let npUni = npHost.querySelector("#nsc-np-unified-composer");
      if (nat) {
        if (!npHost.contains(nat)) {
          const curCtx = getActiveComposerContextKey();
          if (curCtx) _composerDrafts.set(curCtx, getNativeEditorValue(nat));
          npHost.appendChild(nat);
          enhanceNativeEditor(nat);
        }
        nat.style.display = "block";
        if (npUni) npUni.style.display = "none";
        setNativeEditorValue(nat, _composerDrafts.get("newpost") || "");
        syncNativeEditorContextUi(nat);
        requestAnimationFrame(() => {
          const cm = getNativeCodeMirror(nat);
          if (cm && typeof cm.refresh === "function") cm.refresh();
        });
        return;
      }
      if (!npUni) {
        npUni = buildUnifiedComposer({
          prefix: "nsc-np",
          hideFooterSubmit: true,
          placeholder: "支持完整 Markdown 语法、Ctrl+V 粘贴图片 · Ctrl+Enter 发布...",
          onCtrlEnter: () => submitNewPost(),
        });
        npHost.appendChild(npUni);
      }
      npUni.style.display = "block";
      const uTa = npUni.querySelector("#nsc-np-unified-ta");
      if (uTa) {
        uTa.value = _composerDrafts.get("newpost") || "";
        uTa.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    const closeNp = () => {
      if (!npBackdrop.classList.contains("is-open")) return;
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) {
        _composerDrafts.set("newpost", getNativeEditorValue(nat));
        const composerBody = document.getElementById("nsc-composer-body");
        if (composerBody) composerBody.appendChild(nat);
        const dockMode = state.activePmPeer
          ? "pm"
          : (state.currentPostId || isPostPath(location.pathname)) ? "post" : "none";
        syncComposerMode(dockMode);
      } else {
        const uTa = npHost.querySelector("#nsc-np-unified-ta");
        if (uTa) _composerDrafts.set("newpost", uTa.value);
      }
      npBackdrop.classList.remove("is-open");
    };
    npBackdrop._nscCloseNp = closeNp;

    let _npDownOnBackdrop = false;
    let _npGuardTimer = 0;
    npBackdrop.addEventListener("mousedown", (e) => {
      _npDownOnBackdrop = e.target === npBackdrop;
    });
    npBackdrop.addEventListener("click", (e) => {
      const downOnBackdrop = _npDownOnBackdrop;
      _npDownOnBackdrop = false;
      if (downOnBackdrop && e.target === npBackdrop) {
        const modal = npBackdrop.querySelector(".nsc-newpost-modal");
        if (modal) {
          modal.classList.remove("is-guard-shake");
          void modal.offsetWidth;
          modal.classList.add("is-guard-shake");
          clearTimeout(_npGuardTimer);
          _npGuardTimer = setTimeout(() => {
            modal.classList.remove("is-guard-shake");
          }, 420);
        }
        if (npStatus) {
          npStatus.textContent = "为防误触已禁用点空白关闭，请点击右上角 ✕ 或「取消」（草稿自动保留）";
        }
      }
    });
    npBackdrop.querySelector("#nsc-np-close").addEventListener("click", closeNp);
    npBackdrop.querySelector("#nsc-np-cancel").addEventListener("click", closeNp);

    npCat.addEventListener("change", () => {
      npNativeLink.href = `/new-discussion?category=${encodeURIComponent(npCat.value)}`;
    });

    const submitNewPost = async () => {
      const category = npCat.value || "daily";
      const title = npTitle.value.trim();
      const rawContent = getNpEditorVal();
      const content = typeof sanitizeMarkdownBeforeSubmit === "function"
        ? sanitizeMarkdownBeforeSubmit(rawContent)
        : String(rawContent || "").trim();
      if (!title) {
        npStatus.textContent = "请输入帖子标题";
        npTitle.focus();
        return;
      }
      if (!content) {
        npStatus.textContent = "请输入帖子内容";
        return;
      }
      npSubmit.disabled = true;
      npSubmit.textContent = "发布中...";
      npStatus.textContent = "正在提交到 NodeSeek...";
      try {
        const resp = await fetch("/api/content/new-discussion", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ content, mode: "new-discussion", title, category, rank: Number(npRank ? npRank.value : 0) || 0 }),
        });
        const resJson = await resp.json().catch(() => ({}));
        if (!resp.ok || resJson.success === false) {
          throw new Error(resJson.message || `HTTP ${resp.status}`);
        }
        npTitle.value = "";
        if (npRank) npRank.value = "0";
        clearNpEditorVal();
        npStatus.textContent = "发布成功！";
        closeNp();
        const targetCh = state.activeChannel === "home" ? "home" : category;
        switchChannel(targetCh, true);
        const redirect = resJson.redirect || "";
        const m = redirect.match(/\/post-(\d+)/);
        if (m) {
          openPostInChat({
            postId: m[1],
            url: redirect,
            title,
            author: state.currentUser || "我",
            category,
            replies: 0,
          });
        }
      } catch (err) {
        npStatus.textContent = "发布失败: " + err.message;
      } finally {
        npSubmit.disabled = false;
        npSubmit.textContent = "发布帖子";
      }
    };

    npSubmit.addEventListener("click", submitNewPost);

    shell.querySelector("#nsc-newpost-open-btn").addEventListener("click", () => {
      const defCat = postableChannels.some((c) => c.id === state.activeChannel) ? state.activeChannel : "daily";
      npCat.value = defCat;
      syncNpRankOptions(0);
      npNativeLink.href = `/new-discussion?category=${encodeURIComponent(defCat)}`;
      npStatus.textContent = "无刷新直发社区，支持完整 Markdown / 表情 / 图床";
      npBackdrop.classList.add("is-open");
      mountNpEditor();
      setTimeout(() => npTitle.focus(), 40);
    });

    shell.querySelector("#nsc-qb-post").addEventListener("click", () => {
      shell.querySelector("#nsc-newpost-open-btn").click();
    });
    const qbCheckin = shell.querySelector("#nsc-qb-checkin");
    if (qbCheckin) {
      qbCheckin.addEventListener("click", () => {
        if (typeof openUserHubModal === "function") openUserHubModal("attendance");
      });
    }
    const qbLucky = shell.querySelector("#nsc-qb-lucky");
    if (qbLucky) {
      qbLucky.addEventListener("click", (e) => {
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          openUserHubModal("lucky");
        }
      });
    }
    const qbInvite = shell.querySelector("#nsc-qb-invite");
    if (qbInvite) {
      qbInvite.addEventListener("click", (e) => {
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          openUserHubModal("invite");
        }
      });
    }

    initNodeImageUi(npBackdrop);

    let searchTimer = null;
    const feedSearchInput = shell.querySelector("#nsc-feed-search");
    const feedSearchClearBtn = shell.querySelector("#nsc-feed-search-clear");
    if (feedSearchInput) {
      feedSearchInput.addEventListener("input", (e) => {
        if (feedSearchClearBtn) {
          feedSearchClearBtn.classList.toggle("is-visible", Boolean(feedSearchInput.value));
        }
        const val = e.target.value.trim().toLowerCase();
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.searchKeyword = val;
          renderTopicList();
        }, 140);
      });
    }
    if (feedSearchClearBtn && feedSearchInput) {
      feedSearchClearBtn.addEventListener("click", () => {
        feedSearchInput.value = "";
        feedSearchClearBtn.classList.remove("is-visible");
        clearTimeout(searchTimer);
        state.searchKeyword = "";
        renderTopicList();
        feedSearchInput.focus();
      });
    }

    renderRightTabs();

    const rightModeSwitch = shell.querySelector("#nsc-right-mode-switch");
    const syncRightPanelModeUi = () => {
      const mode = state.rightPanelMode || "social";
      if (rightModeSwitch) {
        rightModeSwitch.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.rmode === mode);
        });
      }
      const tabsEl = shell.querySelector("#nsc-right-tabs");
      if (tabsEl) {
        tabsEl.style.display = mode === "social" ? "" : "none";
      }
    };
    if (rightModeSwitch) {
      rightModeSwitch.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.addEventListener("click", () => {
          const nextMode = b.dataset.rmode || "social";
          if (state.rightPanelMode === nextMode) return;
          state.rightPanelMode = nextMode;
          localStorage.setItem(LS.RIGHT_PANEL_MODE, nextMode);
          syncRightPanelModeUi();
          if (typeof renderRightBody === "function") renderRightBody();
        });
      });
      syncRightPanelModeUi();
    }

    const chatTitleEl = shell.querySelector("#nsc-chat-title");
    const chatCopyTip = shell.querySelector("#nsc-chat-copy-tip");
    let chatCopyTimer = 0;
    if (chatTitleEl) {
      chatTitleEl.addEventListener("click", async () => {
        if (state.activePmPeer) return;
        const pid = state.currentPostId || (isPostPath(location.pathname) ? getPostIdFromPath(location.pathname) : null);
        if (!pid) return;
        const postUrl = `${location.origin}/post-${pid}-1`;
        const ok = await copyTextToClipboard(postUrl);
        if (ok && chatCopyTip) {
          chatCopyTip.classList.add("is-show");
          clearTimeout(chatCopyTimer);
          chatCopyTimer = setTimeout(() => chatCopyTip.classList.remove("is-show"), 1500);
        }
      });
    }

    const topicScroll = shell.querySelector("#nsc-topic-scroll");
    let topicScrollRaf = 0;
    topicScroll.addEventListener("scroll", () => {
      if (topicScrollRaf) return;
      topicScrollRaf = requestAnimationFrame(() => {
        topicScrollRaf = 0;
        if (topicScroll.scrollHeight - topicScroll.scrollTop - topicScroll.clientHeight < 240) {
          tryAutoLoadNextTopicPage();
        }
      });
    });

    const msgsEl = shell.querySelector("#nsc-chat-messages");
    let chatScrollRaf = 0;
    msgsEl.addEventListener("scroll", () => {
      if (state.activePmPeer || !state.currentRoom) return;
      if (chatScrollRaf) return;
      chatScrollRaf = requestAnimationFrame(() => {
        chatScrollRaf = 0;
        if (state.activePmPeer || !state.currentRoom) return;
        if (Date.now() < (state._suppressWaterfallUntil || 0)) return;
        if (msgsEl.scrollTop < 120) {
          tryAutoLoadPrevPage();
        }
        if (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 220) {
          tryAutoLoadNextPage();
        }
      });
    });
    msgsEl.addEventListener("wheel", (e) => {
      if (state.activePmPeer || !state.currentRoom) return;
      if (e.deltaY < 0 && msgsEl.scrollTop <= 2) {
        tryAutoLoadPrevPage();
      }
    }, { passive: true });

    shell.querySelectorAll("#nsc-theme-seg .nsc-theme-btn").forEach((b) => {
      b.addEventListener("click", () => applyThemeMode(b.dataset.theme));
    });
    if (state.themeMode && state.themeMode !== "auto") {
      applyThemeMode(state.themeMode);
    } else {
      syncThemeButtons();
    }
    applyPaneSkinsToDom();
    applyChatPrefsToDom();

    const updBtn = shell.querySelector("#nsc-update-btn");
    if (updBtn) {
      updBtn.addEventListener("click", () => {
        if (state.updateInfo.hasUpdate) {
          openSeekChatUpdateInstall();
        } else {
          checkSeekChatUpdate(true);
        }
      });
      renderUpdateButton();
    }

    renderLeftNav();
  }


  function attachStickerPicker(btnEl, textareaEl, hostEl) {
    if (!btnEl || !textareaEl || !hostEl) return;
    const pop = document.createElement("div");
    pop.className = "nsc-fb-exp-pop";
    pop.innerHTML = `<div class="nsc-fb-exp-tabs"></div><div class="nsc-fb-exp-grid"></div>`;
    const tabsEl = pop.querySelector(".nsc-fb-exp-tabs");
    const grid = pop.querySelector(".nsc-fb-exp-grid");
    let activeId = "";

    const renderStickers = (gid) => {
      const groups = getEffectiveStickerGroups();
      const grp = groups.find((g) => g.id === gid) || groups[0];
      if (!grp) return;
      activeId = grp.id;
      tabsEl.innerHTML = groups
        .map((g) => `<button type="button" class="nsc-fb-exp-tab ${g.id === activeId ? "is-active" : ""}" data-sg="${escHtml(g.id)}">${escHtml(g.label)}</button>`)
        .join("");
      tabsEl.querySelectorAll(".nsc-fb-exp-tab").forEach((t) => {
        t.addEventListener("click", (e) => {
          e.stopPropagation();
          renderStickers(t.dataset.sg);
        });
      });
      grid.innerHTML = "";
      if (Array.isArray(grp.items)) {
        for (const it of grp.items) {
          if (!it || !it.url) continue;
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-fb-exp-item";
          b.title = it.name || it.url;
          b.innerHTML = `<img src="${escHtml(it.url)}" loading="lazy" alt="" />`;
          b.addEventListener("click", () => {
            const md = `![${it.name || "sticker"}](${it.url})`;
            const s = textareaEl.selectionStart || 0;
            const e = textareaEl.selectionEnd || 0;
            textareaEl.setRangeText(md, s, e, "end");
            textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
            pop.classList.remove("is-open");
            textareaEl.focus({ preventScroll: true });
          });
          grid.appendChild(b);
        }
        return;
      }
      for (const file of grp.files || []) {
        const codeNum = file.replace(/\.[^.]+$/, "");
        const shortcode = `:${grp.id}${codeNum}:`;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-fb-exp-item";
        b.title = shortcode;
        b.innerHTML = `<img src="/static/image/sticker/${grp.id}/${file}" loading="lazy" alt="${shortcode}" />`;
        b.addEventListener("click", () => {
          const s = textareaEl.selectionStart || 0;
          const e = textareaEl.selectionEnd || 0;
          textareaEl.setRangeText(shortcode, s, e, "end");
          textareaEl.dispatchEvent(new Event("input", { bubbles: true }));
          pop.classList.remove("is-open");
          textareaEl.focus({ preventScroll: true });
        });
        grid.appendChild(b);
      }
    };
    btnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      renderStickers(activeId);
      pop.classList.toggle("is-open");
    });
    document.addEventListener("pointerdown", (e) => {
      if (!pop.classList.contains("is-open")) return;
      if (!pop.contains(e.target) && e.target !== btnEl && !btnEl.contains(e.target)) {
        pop.classList.remove("is-open");
      }
    }, true);
    hostEl.appendChild(pop);
  }

  let _activeComposerCtxKey = "";
  const _composerDrafts = new Map();

  function getActiveComposerContextKey() {
    if (state.activePmPeer && state.activePmPeer.uid) return `pm:${state.activePmPeer.uid}`;
    if (state.currentPostId) return `post:${state.currentPostId}`;
    return "";
  }

  function getNativeCodeMirror(editor) {
    if (!editor) return null;
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    const inNp = Boolean(editor.closest && editor.closest("#nsc-np-editor-host"));
    const sel = inNp ? "#nsc-np-editor-host .md-editor .CodeMirror" : "#nsc-composer-body .md-editor .CodeMirror";
    const cmEl =
      (pageWin.document && pageWin.document.querySelector(sel)) ||
      editor.querySelector(".CodeMirror");
    if (!cmEl) return null;
    return cmEl.CodeMirror || (cmEl.wrappedJSObject && cmEl.wrappedJSObject.CodeMirror) || null;
  }

  function getNativeEditorValue(editor) {
    const cm = getNativeCodeMirror(editor);
    if (cm && typeof cm.getValue === "function") return cm.getValue();
    const ta = editor && editor.querySelector(".CodeMirror textarea, textarea");
    return ta ? ta.value : "";
  }

  let _composerEngaged = false;

  const COMPOSER_SIZE_STEPS = ["xs", "sm", "md", "lg", "xl"];
  const COMPOSER_SIZE_NAMES = { xs: "迷你", sm: "矮", md: "标准", lg: "高", xl: "超高" };

  function applyComposerPrefsToDom() {
    const prefs = state.composerPrefs || { pinned: false, size: "md" };
    const size = COMPOSER_SIZE_STEPS.includes(prefs.size) ? prefs.size : "md";
    const idx = COMPOSER_SIZE_STEPS.indexOf(size);
    const pinned = Boolean(prefs.pinned);
    const dock = document.getElementById("nsc-composer-dock");
    if (dock) {
      dock.dataset.nscCsize = size;
      const decBtn = dock.querySelector(".nsc-ch-dec");
      const incBtn = dock.querySelector(".nsc-ch-inc");
      if (decBtn) {
        decBtn.disabled = idx <= 0;
        decBtn.title = `减小高度（当前：${COMPOSER_SIZE_NAMES[size]}）`;
      }
      if (incBtn) {
        incBtn.disabled = idx >= COMPOSER_SIZE_STEPS.length - 1;
        incBtn.title = `增大高度（当前：${COMPOSER_SIZE_NAMES[size]}）`;
      }
      dock.querySelectorAll(".nsc-cpin-btn").forEach((b) => {
        b.classList.toggle("is-pinned", pinned);
        b.innerHTML = pinned ? ICONS.pinSolid : ICONS.pin;
        b.title = pinned ? "已固定高度不自动收缩（点击取消固定）" : "自动收缩模式（点击固定展开高度）";
      });
      const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
      const cm = nat ? getNativeCodeMirror(nat) : null;
      if (cm && typeof cm.refresh === "function") requestAnimationFrame(() => cm.refresh());
    }
    syncComposerCompactState(false);
  }

  function createComposerCtrlWrap() {
    const prefs = state.composerPrefs || { pinned: false, size: "md" };
    const pinned = Boolean(prefs.pinned);
    const wrap = document.createElement("div");
    wrap.className = "nsc-composer-ctrl-wrap";
    wrap.innerHTML = `
      <button type="button" class="nsc-ch-btn nsc-ch-dec" title="减小高度">${ICONS.minus}</button>
      <button type="button" class="nsc-ch-btn nsc-ch-inc" title="增大高度">${ICONS.plus}</button>
      <button type="button" class="nsc-cpin-btn ${pinned ? "is-pinned" : ""}" title="${pinned ? "已固定高度不自动收缩（点击取消固定）" : "自动收缩模式（点击固定展开高度）"}">${pinned ? ICONS.pinSolid : ICONS.pin}</button>
    `;
    wrap.addEventListener("mousedown", (e) => e.preventDefault());
    const stepSize = (delta) => {
      const cur = (state.composerPrefs && state.composerPrefs.size) || "md";
      const idx = Math.max(0, COMPOSER_SIZE_STEPS.indexOf(cur));
      const nextIdx = Math.max(0, Math.min(COMPOSER_SIZE_STEPS.length - 1, idx + delta));
      _composerEngaged = true;
      state.composerPrefs = { ...(state.composerPrefs || {}), size: COMPOSER_SIZE_STEPS[nextIdx] };
      saveJson(LS.COMPOSER_PREFS, state.composerPrefs);
      applyComposerPrefsToDom();
      syncComposerCompactState(true);
    };
    wrap.querySelector(".nsc-ch-dec").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      stepSize(-1);
    });
    wrap.querySelector(".nsc-ch-inc").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      stepSize(1);
    });
    wrap.querySelector(".nsc-cpin-btn").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nextPinned = !(state.composerPrefs && state.composerPrefs.pinned);
      state.composerPrefs = { ...(state.composerPrefs || {}), pinned: nextPinned };
      saveJson(LS.COMPOSER_PREFS, state.composerPrefs);
      if (nextPinned) _composerEngaged = true;
      applyComposerPrefsToDom();
    });
    return wrap;
  }

  function syncComposerCompactState(forceExpand = false) {
    const dock = document.getElementById("nsc-composer-dock");
    if (!dock) return;
    const prevCompact = dock.classList.contains("is-compact");
    const prefs = state.composerPrefs || { pinned: false, size: "md" };
    const niOpen = Boolean(document.getElementById("nsc-ni-backdrop")?.classList.contains("is-open"));
    if (forceExpand) _composerEngaged = true;
    if (forceExpand || prefs.pinned || niOpen) {
      dock.classList.remove("is-compact");
      if (prevCompact) {
        const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
        const cm = nat ? getNativeCodeMirror(nat) : null;
        if (cm && typeof cm.refresh === "function") requestAnimationFrame(() => cm.refresh());
      }
      return;
    }

    const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
    const unified = dock.querySelector("#nsc-unified-composer");
    let hasText = false;
    let isNonWrite = false;

    if (nat && nat.style.display !== "none") {
      hasText = Boolean(getNativeEditorValue(nat).trim());
      if (nat.classList.contains("fullscreen")) isNonWrite = true;
      const exp = nat.querySelector(".exp-container");
      if (exp && !exp.classList.contains("cur-sticker-group-null") && exp.children.length > 0) {
        isNonWrite = true;
      }
      const prevTab = nat.querySelector(".tab-select.window_header .tab-option-item-1");
      const splitTab = nat.querySelector(".tab-select.window_header .tab-option-item-2");
      if (
        (prevTab && prevTab.style && prevTab.style.borderBottomStyle === "solid") ||
        (splitTab && splitTab.style && splitTab.style.borderBottomStyle === "solid")
      ) {
        isNonWrite = true;
      }
    } else if (unified && unified.style.display !== "none") {
      const uTa = unified.querySelector("#nsc-unified-ta");
      hasText = Boolean(uTa && uTa.value.trim());
      if (unified.classList.contains("is-fullscreen")) isNonWrite = true;
      const uBody = unified.querySelector(".nsc-u-body");
      if (uBody && (uBody.classList.contains("is-preview-only") || uBody.classList.contains("is-split"))) {
        isNonWrite = true;
      }
      if (unified.querySelector(".nsc-fb-exp-pop.is-open, .nsc-u-app-pop.is-open")) {
        isNonWrite = true;
      }
    }

    let focused = _composerEngaged;
    if (!focused) {
      try {
        focused = dock.matches(":focus-within");
      } catch (_) {}
    }
    if (!focused && nat && nat.style.display !== "none") {
      const cm = getNativeCodeMirror(nat);
      if (cm && typeof cm.hasFocus === "function" && cm.hasFocus()) focused = true;
    }

    const nextCompact = !hasText && !focused && !isNonWrite;
    dock.classList.toggle("is-compact", nextCompact);
    if (prevCompact !== nextCompact && nat) {
      const cm = getNativeCodeMirror(nat);
      if (cm && typeof cm.refresh === "function") requestAnimationFrame(() => cm.refresh());
    }
  }

  function setNativeEditorValue(editor, val) {
    const cm = getNativeCodeMirror(editor);
    if (cm && typeof cm.setValue === "function") {
      cm.setValue(String(val || ""));
      if (typeof cm.clearHistory === "function" && !val) {
        try { cm.clearHistory(); } catch (_) {}
      }
      if (editor && editor.closest && editor.closest("#nsc-composer-dock")) {
        syncComposerCompactState(Boolean(String(val || "").trim()));
      }
      return;
    }
    const ta = editor && editor.querySelector(".CodeMirror textarea, textarea");
    if (ta) {
      ta.value = String(val || "");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (editor && editor.closest && editor.closest("#nsc-composer-dock")) {
      syncComposerCompactState(Boolean(String(val || "").trim()));
    }
  }

  function ensureNativeEditorWriteTab(editor) {
    if (!editor) return;
    const prevTab = editor.querySelector(".tab-select.window_header .tab-option-item-1");
    const editTab = editor.querySelector(".tab-select.window_header .tab-option-item-0");
    const splitTab = editor.querySelector(".tab-select.window_header .tab-option-item-2");
    const cmWrap = editor.querySelector("#cm-editor-wrapper, .CodeMirror");
    const isPrevActive = prevTab && prevTab.style && prevTab.style.borderBottomStyle === "solid";
    const isSplitActive = splitTab && splitTab.style && splitTab.style.borderBottomStyle === "solid";
    if (!isSplitActive && (isPrevActive || (cmWrap && cmWrap.offsetParent === null)) && editTab) {
      editTab.click();
    }
  }

  function insertTextToActiveComposer(snippet, { asLine = true } = {}) {
    const text = String(snippet || "");
    if (!text) return false;
    syncComposerCompactState(true);
    const nativeEditor = document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)");
    if (nativeEditor && nativeEditor.style.display !== "none") {
      ensureNativeEditorWriteTab(nativeEditor);
      const cm = getNativeCodeMirror(nativeEditor);
      if (cm && typeof cm.getValue === "function") {
        cm.operation(() => {
          const curVal = cm.getValue();
          if (asLine && curVal && !curVal.endsWith("\n")) {
            const last = cm.lastLine();
            cm.replaceRange("\n", { line: last, ch: cm.getLine(last).length });
          }
          const endLine = cm.lastLine();
          const endCh = cm.getLine(endLine).length;
          cm.replaceRange(text, { line: endLine, ch: endCh });
          const nextEnd = cm.lastLine();
          cm.setCursor({ line: nextEnd, ch: cm.getLine(nextEnd).length });
          cm.scrollIntoView({ line: nextEnd, ch: 0 }, 8);
        });
        if (typeof cm.refresh === "function") cm.refresh();
        const inputField = typeof cm.getInputField === "function" ? cm.getInputField() : null;
        if (inputField && typeof inputField.focus === "function") {
          inputField.focus({ preventScroll: true });
        } else if (typeof cm.focus === "function") {
          cm.focus();
        }
        return true;
      }
    }

    const uBox = document.getElementById("nsc-unified-composer");
    const uTa = document.getElementById("nsc-unified-ta");
    if (uBox && uTa && uBox.style.display !== "none") {
      if (typeof uBox._ensureWriteMode === "function") uBox._ensureWriteMode();
      const curVal = uTa.value || "";
      const prefix = asLine && curVal && !curVal.endsWith("\n") ? "\n" : "";
      const ins = prefix + text;
      const pos = curVal.length;
      uTa.setRangeText(ins, pos, pos, "end");
      uTa.dispatchEvent(new Event("input", { bubbles: true }));
      uTa.focus({ preventScroll: true });
      return true;
    }
    return false;
  }

  async function submitUnifiedComposerContent(rawContent, { clearFn, setStatusFn, setBusyFn } = {}) {
    const content = typeof sanitizeMarkdownBeforeSubmit === "function"
      ? sanitizeMarkdownBeforeSubmit(rawContent)
      : String(rawContent || "").trim();
    if (!content) return;
    const submitCtxKey = getActiveComposerContextKey();
    const isSameCtx = () => getActiveComposerContextKey() === submitCtxKey;

    if (state.activePmPeer) {
      const peer = state.activePmPeer;
      const seq = state.chatViewSeq;
      if (setBusyFn) setBusyFn(true, "发送中...");
      if (setStatusFn) setStatusFn("正在发送私信...");
      try {
        await apiPostJson("/api/notification/message/send", {
          receiverUid: Number(peer.uid),
          content,
          markdown: true,
        });
        _composerDrafts.delete(`pm:${peer.uid}`);
        if (isSameCtx()) {
          if (clearFn) clearFn();
          _composerEngaged = false;
          syncComposerCompactState(false);
          if (setStatusFn) setStatusFn("私信发送成功");
        }
        if (seq === state.chatViewSeq && state.activePmPeer && state.activePmPeer.uid === peer.uid) {
          if (typeof openPmConversation === "function") await openPmConversation(peer, { silent: true });
        }
        if (typeof fetchPmList === "function") fetchPmList();
      } catch (err) {
        if (isSameCtx() && setStatusFn) setStatusFn("发送失败: " + err.message);
      } finally {
        if (setBusyFn) setBusyFn(false, state.activePmPeer ? "发送私信" : "发布评论");
      }
      return;
    }

    const pid = state.currentPostId;
    if (!pid) return;
    const room = state.currentRoom;
    if (setBusyFn) setBusyFn(true, "发送中...");
    if (setStatusFn) setStatusFn("正在发布评论...");
    try {
      await apiPostJson("/api/content/new-comment", {
        content,
        mode: "new-comment",
        postId: Number(pid),
      });
      _composerDrafts.delete(`post:${pid}`);
      if (isSameCtx()) {
        if (clearFn) clearFn();
        _composerEngaged = false;
        syncComposerCompactState(false);
        if (setStatusFn) setStatusFn("评论已发布，正在同步楼层...");
      }
      if (!state.activePmPeer && room && room.pid === pid && state.currentPostId === pid) {
        const lastPage = Math.max(1, (room.pages && room.pages.length) || 1);
        let pDoc = await fetchPostPageDoc(`/post-${pid}-${lastPage}`);
        if (!state.activePmPeer && state.currentRoom === room && state.currentPostId === pid) {
          let added = typeof appendRoomCommentsIncrementally === "function"
            ? appendRoomCommentsIncrementally(room, pDoc, lastPage)
            : 0;
          const totalAfter = room.pages.length || 1;
          if (added === 0 && totalAfter > lastPage) {
            pDoc = await fetchPostPageDoc(`/post-${pid}-${totalAfter}`);
            if (!state.activePmPeer && state.currentRoom === room && state.currentPostId === pid) {
              added = typeof appendRoomCommentsIncrementally === "function"
                ? appendRoomCommentsIncrementally(room, pDoc, totalAfter)
                : 0;
            }
          }
          if (added === 0 && typeof appendRoomCommentsIncrementally !== "function") {
            mergePostPageComments(room, pDoc, lastPage);
            renderChatRoom(room, true);
          }
          const msgsEl = document.getElementById("nsc-chat-messages");
          if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
        }
      }
      if (isSameCtx() && setStatusFn) setStatusFn("发布成功");
    } catch (err) {
      if (isSameCtx() && setStatusFn) setStatusFn("发送失败: " + err.message);
    } finally {
      if (setBusyFn) setBusyFn(false, state.activePmPeer ? "发送私信" : "发布评论");
    }
  }

  function renderUnifiedPreviewHtml(md) {
    const raw = String(md || "").trim();
    if (!raw) return `<span style="color:var(--nsc-muted);">（暂无预览内容）</span>`;
    let html = renderSimpleMarkdown(raw);
    html = html.replace(/:(ac|yct|xhj|emoji)(\d{2,3}):/gi, (full, grp, num) => {
      const g = STICKER_GROUPS.find((x) => x.id === grp.toLowerCase());
      if (!g) return full;
      const hit = (g.files || []).find((f) => f.replace(/\.[^.]+$/, "") === num);
      if (!hit) return full;
      return `<img class="sticker" src="/static/image/sticker/${g.id}/${hit}" alt="${escHtml(full)}" />`;
    });
    return html;
  }

  function buildUnifiedComposer(opts = {}) {
    const prefix = opts.prefix || "nsc";
    const box = document.createElement("div");
    box.className = "nsc-composer-box md-editor nsc-unified-editor";
    box.id = `${prefix}-unified-composer`;
    box.style.position = "relative";

    const groups = getEffectiveStickerGroups();
    box.innerHTML = `
      <div class="tab-select window_header">
        <div style="display:flex;align-items:center;">
          <button type="button" class="nsc-u-tab is-active" data-umode="write">内容</button>
          <button type="button" class="nsc-u-tab" data-umode="preview">预览</button>
          <button type="button" class="nsc-u-tab" data-umode="split">对照</button>
        </div>
        <div class="nsc-u-exp-tabs">
          ${groups.map((g) => `<button type="button" class="nsc-u-exp-tab" data-ugroup="${escHtml(g.id)}">${escHtml(g.label)}</button>`).join("")}
          <button type="button" class="nsc-u-exp-tab sticker-group-app" data-ugroup="app">App</button>
        </div>
        <div class="nsc-u-top-acts">
          <button type="button" class="nsc-mde-btn" data-role="toggle-tb" title="显示/隐藏工具栏">${ICONS.tools}</button>
          <button type="button" class="nsc-mde-btn" data-role="toggle-fs" title="全屏编辑">${ICONS.fullscreen}</button>
        </div>
      </div>
      <div class="nsc-mde-toolbar">
        <button type="button" class="nsc-mde-btn" data-wrap="**" title="加粗">${ICONS.bold}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="*" title="斜体">${ICONS.italic}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="~~" title="删除线">${ICONS.strike}</button>
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-prefix="## " title="标题">${ICONS.heading}</button>
        <button type="button" class="nsc-mde-btn" data-prefix="- " title="无序列表">${ICONS.listUl}</button>
        <button type="button" class="nsc-mde-btn" data-prefix="1. " title="有序列表">${ICONS.listOl}</button>
        <button type="button" class="nsc-mde-btn" data-prefix="> " title="引用">${ICONS.quote}</button>
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-action="link" title="链接">${ICONS.links}</button>
        <button type="button" class="nsc-mde-btn" data-action="image" title="图片">${ICONS.photo}</button>
        <button type="button" class="nsc-mde-btn" data-action="img-link" title="图片按钮超链接">${ICONS.imgLink}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="\`" title="行内代码">${ICONS.codeInline}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\`\`\`\n@@CURSOR@@\n\`\`\`" title="代码块">${ICONS.codeBlock}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\n| 列1 | 列2 |\n| :--- | :--- |\n| @@SEL@@内容@@/SEL@@ | 内容 |\n" title="表格">${ICONS.table}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\n---\n@@CURSOR@@" title="分割线">${ICONS.hr}</button>
        <span class="nsc-mde-sep"></span>
        ${EDITOR_EXTRA_SNIPPETS.map((it) => `<button type="button" class="nsc-mde-btn" data-snip="${escHtml(it.id)}" data-tpl="${escHtml(it.tpl)}" title="${escHtml(it.title)}">${it.icon()}</button>`).join("")}
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-role="undo" title="撤销">${ICONS.undo}</button>
        <button type="button" class="nsc-mde-btn" data-role="redo" title="重做">${ICONS.redo}</button>
        <button type="button" class="nsc-mde-btn" data-role="clear" title="清空内容">${ICONS.eraser}</button>
        <button type="button" class="nsc-mde-btn nsc-mde-ni-btn" data-role="ni-btn" title="NodeImage 图床上传与管理" style="margin-left:auto;">${ICONS.imgHost}<span class="nsc-ni-dot"></span></button>
      </div>
      <div class="nsc-u-body">
        <textarea class="nsc-fallback-textarea" id="${prefix}-unified-ta" placeholder="${escHtml(opts.placeholder || "支持完整 Markdown 语法、Ctrl+V 粘贴图片 · Ctrl+Enter 发送")}"></textarea>
        <div class="nsc-u-preview"></div>
      </div>
      <div class="exp-container cur-sticker-group-null"></div>
      <div class="nsc-u-app-pop">
        <div class="nsc-u-app-row">
          <button type="button" class="nsc-u-app-btn" data-role="app-stardust">${ICONS.stardust}<span>星辰收款</span></button>
          <button type="button" class="nsc-u-app-btn" data-role="app-vote">${ICONS.review}<span>发起投票</span></button>
        </div>
        <div class="nsc-u-sd-form">
          <div style="display:flex;gap:5px;align-items:center;">
            <input type="number" data-role="sd-diff" min="1" max="1000" value="1" placeholder="星辰数" style="width:74px;" />
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--nsc-muted);white-space:nowrap;">
              <input type="checkbox" data-role="sd-once" />一次性
            </label>
          </div>
          <input type="text" data-role="sd-desc" placeholder="收款说明（可选）..." />
          <div style="display:flex;justify-content:flex-end;gap:6px;">
            <button type="button" class="nsc-mini-btn" data-role="sd-cancel">取消</button>
            <button type="button" class="nsc-send-btn" data-role="sd-ins">插入收款码</button>
          </div>
        </div>
      </div>
      <div class="topic-select nsc-composer-footer">
        <div style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
          <span id="${prefix}-unified-status" class="nsc-ni-status" style="font-size:11px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">支持完整 Markdown · Ctrl+V 贴图 · 工具栏右上角可打开图床</span>
        </div>
        <button type="button" class="submit btn nsc-send-btn" id="${prefix}-unified-send" ${opts.hideFooterSubmit ? 'style="display:none;"' : ""}>发布评论</button>
      </div>
    `;

    const ta = box.querySelector(`#${prefix}-unified-ta`);
    const bodyEl = box.querySelector(".nsc-u-body");
    const previewEl = box.querySelector(".nsc-u-preview");
    const toolbarEl = box.querySelector(".nsc-mde-toolbar");
    const stickerPop = box.querySelector(".exp-container");
    const appPop = box.querySelector(".nsc-u-app-pop");
    const sdForm = box.querySelector(".nsc-u-sd-form");
    const statusEl = box.querySelector(`#${prefix}-unified-status`);
    const sendBtn = box.querySelector(`#${prefix}-unified-send`);
    if (prefix === "nsc") {
      const topActs = box.querySelector(".nsc-u-top-acts");
      if (topActs) {
        topActs.insertBefore(createComposerCtrlWrap(), topActs.firstChild);
        applyComposerPrefsToDom();
      }
    }

    const undoStack = [""];
    const redoStack = [];
    let lastSnap = "";
    const pushSnap = (v) => {
      if (v === lastSnap) return;
      undoStack.push(v);
      if (undoStack.length > 60) undoStack.shift();
      redoStack.length = 0;
      lastSnap = v;
    };

    const syncPreview = () => {
      if (bodyEl.classList.contains("is-preview-only") || bodyEl.classList.contains("is-split")) {
        previewEl.innerHTML = renderUnifiedPreviewHtml(ta.value);
      }
    };

    let snapTimer = 0;
    ta.addEventListener("input", () => {
      syncPreview();
      if (box.closest("#nsc-composer-dock")) syncComposerCompactState(Boolean(ta.value.trim()));
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => pushSnap(ta.value), 260);
    });

    box.querySelector('[data-role="undo"]').addEventListener("click", () => {
      pushSnap(ta.value);
      if (undoStack.length <= 1) return;
      const cur = undoStack.pop();
      redoStack.push(cur);
      const prev = undoStack[undoStack.length - 1] || "";
      lastSnap = prev;
      ta.value = prev;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      syncPreview();
      ta.focus({ preventScroll: true });
    });
    box.querySelector('[data-role="redo"]').addEventListener("click", () => {
      if (redoStack.length === 0) return;
      const nxt = redoStack.pop();
      undoStack.push(nxt);
      lastSnap = nxt;
      ta.value = nxt;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      syncPreview();
      ta.focus({ preventScroll: true });
    });
    box.querySelector('[data-role="clear"]').addEventListener("click", () => {
      if (!ta.value) return;
      pushSnap(ta.value);
      ta.value = "";
      pushSnap("");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      syncPreview();
      ta.focus({ preventScroll: true });
    });

    let tbHiddenByUser = false;
    const setMode = (mode) => {
      box.querySelectorAll("[data-umode]").forEach((b) => b.classList.toggle("is-active", b.dataset.umode === mode));
      bodyEl.classList.toggle("is-preview-only", mode === "preview");
      bodyEl.classList.toggle("is-split", mode === "split");
      toolbarEl.classList.toggle("is-toolbar-hidden", mode === "preview" || tbHiddenByUser);
      toolbarEl.style.display = "";
      syncPreview();
      if (mode !== "preview") ta.focus({ preventScroll: true });
    };
    box._ensureWriteMode = () => {
      if (bodyEl.classList.contains("is-preview-only")) setMode("write");
    };
    box.querySelectorAll("[data-umode]").forEach((b) => {
      b.addEventListener("click", () => setMode(b.dataset.umode));
    });

    box.querySelector('[data-role="toggle-tb"]').addEventListener("click", () => {
      const nextHidden = !toolbarEl.classList.contains("is-toolbar-hidden");
      tbHiddenByUser = nextHidden;
      toolbarEl.classList.toggle("is-toolbar-hidden", nextHidden);
      toolbarEl.style.display = "";
      const nativeTb = box.closest(".md-editor, #nsc-composer-body, #nsc-np-editor-host")?.querySelector(".mde-toolbar");
      if (nativeTb && nativeTb !== toolbarEl) {
        nativeTb.classList.toggle("is-toolbar-hidden", nextHidden);
      }
    });
    box.querySelector('[data-role="toggle-fs"]').addEventListener("click", () => {
      box.classList.toggle("is-fullscreen");
      ta.focus({ preventScroll: true });
    });

    toolbarEl.dataset.nscCustomHistory = "1";
    bindMarkdownToolbar(toolbarEl, ta);

    let activeStickerGroup = "";
    const closePopovers = () => {
      activeStickerGroup = "";
      stickerPop.className = "exp-container cur-sticker-group-null";
      stickerPop.innerHTML = "";
      appPop.classList.remove("is-open");
      box.querySelectorAll(".nsc-u-exp-tab").forEach((t) => t.classList.remove("active"));
    };

    const renderGroupPop = (gid, tabBtn) => {
      if (activeStickerGroup === gid) {
        closePopovers();
        return;
      }
      closePopovers();
      activeStickerGroup = gid;
      if (tabBtn) tabBtn.classList.add("active");
      if (gid === "app") {
        const dockRect = box.getBoundingClientRect();
        const btnRect = tabBtn ? tabBtn.getBoundingClientRect() : null;
        if (btnRect && dockRect.width > 0) {
          const leftPx = Math.max(8, Math.min(btnRect.left - dockRect.left, dockRect.width - 220));
          appPop.style.left = `${Math.round(leftPx)}px`;
          appPop.style.right = "auto";
        }
        sdForm.classList.remove("is-open");
        appPop.classList.add("is-open");
        return;
      }
      const grp = getEffectiveStickerGroups().find((g) => g.id === gid);
      if (!grp) return;
      stickerPop.className = `exp-container cur-sticker-group-${escHtml(gid)}`;
      stickerPop.innerHTML = "";
      const list = Array.isArray(grp.items)
        ? grp.items.map((it) => ({ src: it.url, ins: `![${it.name || "sticker"}](${it.url})`, title: it.name || it.url }))
        : (grp.files || []).slice(0, gid === "ac" ? 32 : 99).map((file) => {
            const codeNum = file.replace(/\.[^.]+$/, "");
            const sc = `:${grp.id}${codeNum}:`;
            return { src: `/static/image/sticker/${grp.id}/${file}`, ins: sc, title: sc };
          });
      for (const item of list) {
        const b = document.createElement("button");
        b.type = "button";
        b.style.cssText = "border:none;background:transparent;cursor:pointer;";
        b.title = item.title;
        b.innerHTML = `<img src="${escHtml(item.src)}" loading="lazy" alt="" />`;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          pushSnap(ta.value);
          const s = ta.selectionStart || 0;
          const end = ta.selectionEnd || 0;
          ta.setRangeText(item.ins, s, end, "end");
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          closePopovers();
          ta.focus({ preventScroll: true });
        });
        stickerPop.appendChild(b);
      }
    };

    box.querySelectorAll(".nsc-u-exp-tab").forEach((tb) => {
      tb.addEventListener("click", (e) => {
        e.stopPropagation();
        renderGroupPop(tb.dataset.ugroup, tb);
      });
    });

    box.querySelector('[data-role="app-stardust"]').addEventListener("click", (e) => {
      e.stopPropagation();
      sdForm.classList.toggle("is-open");
    });
    box.querySelector('[data-role="sd-cancel"]').addEventListener("click", (e) => {
      e.stopPropagation();
      sdForm.classList.remove("is-open");
    });
    box.querySelector('[data-role="sd-ins"]').addEventListener("click", (e) => {
      e.stopPropagation();
      detectCurrentUser();
      const uid = state.currentUserId;
      if (!uid) {
        if (statusEl) statusEl.textContent = "请先登录后生成星辰收款码";
        return;
      }
      const diff = Math.min(1000, Math.max(1, parseInt(box.querySelector('[data-role="sd-diff"]').value, 10) || 1));
      const desc = box.querySelector('[data-role="sd-desc"]').value.trim() || "Pay with Stardust";
      const onetime = box.querySelector('[data-role="sd-once"]').checked;
      const refId = Math.floor(10000000 + Math.random() * 89999999);
      const url = `nsapp://stardust-receive?member_id=${uid}&ref_id=${refId}&description=${encodeURIComponent(desc)}&diff=${diff}&onetime=${onetime}`;
      pushSnap(ta.value);
      const s = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      const prefixStr = s > 0 && !ta.value.slice(0, s).endsWith("\n") ? "\n" : "";
      ta.setRangeText(`${prefixStr}${url}\n`, s, end, "end");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      closePopovers();
      ta.focus({ preventScroll: true });
    });
    box.querySelector('[data-role="app-vote"]').addEventListener("click", (e) => {
      e.stopPropagation();
      closePopovers();
      if (prefix === "nsc-np") {
        const lnk = document.getElementById("nsc-np-native-link");
        if (statusEl) {
          statusEl.innerHTML = `点击右上角 <a href="${escHtml((lnk && lnk.href) || "/new-discussion")}" style="color:var(--nsc-accent);font-weight:600;">原版编辑器 ↗</a> 可在发帖页发起官方投票`;
        }
        return;
      }
      if (state.activePmPeer) {
        if (statusEl) statusEl.textContent = "私信暂不支持创建帖子投票，请在帖子页使用投票卡片";
        return;
      }
      if (state.currentPostId && statusEl) {
        statusEl.innerHTML = `在当前标签直接打开 <a href="/post-${escHtml(state.currentPostId)}-1" style="color:var(--nsc-accent);font-weight:600;">原帖页</a> 可使用官方投票向导`;
      }
    });

    document.addEventListener("pointerdown", (e) => {
      if (!activeStickerGroup) return;
      const t = e.target;
      if (t && t.closest && (t.closest(".nsc-u-exp-tabs") || t.closest(".exp-container") || t.closest(".nsc-u-app-pop"))) {
        if (box.contains(t)) return;
      }
      closePopovers();
    }, true);

    box.querySelector('[data-role="ni-btn"]').addEventListener("click", () => {
      openNodeImageModal(prefix === "nsc-np" ? "newpost" : (state.activePmPeer ? "pm" : "chat"));
    });
    NodeImage.syncDots();

    const doSubmit = () => {
      if (typeof opts.onCtrlEnter === "function") {
        opts.onCtrlEnter();
        return;
      }
      if (sendBtn.disabled) return;
      box.classList.remove("is-fullscreen");
      setMode("write");
      submitUnifiedComposerContent(ta.value, {
        clearFn: () => {
          ta.value = "";
          pushSnap("");
          syncPreview();
        },
        setStatusFn: (msg) => {
          if (statusEl) statusEl.textContent = msg;
        },
        setBusyFn: (busy, label) => {
          sendBtn.disabled = busy;
          if (label) sendBtn.textContent = label;
        },
      });
    };
    sendBtn.addEventListener("click", doSubmit);
    ta.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        doSubmit();
      }
    });
    return box;
  }

  function syncNativeEditorContextUi(editor) {
    if (!editor) return;
    const submitBtn = editor.querySelector("button.submit.btn");
    const statusEl = editor.querySelector(".topic-select .nsc-ni-status");
    if (editor.closest("#nsc-newpost-backdrop")) {
      if (statusEl) statusEl.textContent = "发帖模式 · 支持完整 Markdown / 贴图 / App · Ctrl+Enter 发布";
      return;
    }
    if (state.activePmPeer) {
      if (submitBtn && !submitBtn.disabled) submitBtn.textContent = "发送私信";
      if (statusEl) {
        statusEl.textContent = `私信 ${state.activePmPeer.name} · 支持完整 Markdown / 贴图 / 对照 · Ctrl+Enter 发送`;
      }
    } else {
      if (submitBtn && !submitBtn.disabled) submitBtn.textContent = "发布评论";
      if (statusEl) {
        statusEl.textContent = "支持 Ctrl+V 粘贴图片 · Ctrl+Enter 发布";
      }
    }
  }

  function syncComposerMode(modeOrNative) {
    syncHeaderNativePostBtn();
    const dock = document.getElementById("nsc-composer-dock");
    const composerBody = document.getElementById("nsc-composer-body");
    if (!composerBody) return;
    if (modeOrNative === "none") {
      if (dock) dock.style.display = "none";
      return;
    }
    if (dock) dock.style.display = "";

    const nativeEditor = composerBody.querySelector(".md-editor:not(.nsc-unified-editor)") || document.querySelector("#nsk-frame .md-editor");
    let unified = document.getElementById("nsc-unified-composer");

    const nextCtxKey = getActiveComposerContextKey();
    if (_activeComposerCtxKey && nextCtxKey !== _activeComposerCtxKey) {
      if (nativeEditor && nativeEditor.style.display !== "none") {
        _composerDrafts.set(_activeComposerCtxKey, getNativeEditorValue(nativeEditor));
      } else if (unified && unified.style.display !== "none") {
        const uTa = unified.querySelector("#nsc-unified-ta");
        if (uTa) _composerDrafts.set(_activeComposerCtxKey, uTa.value);
      }
    }
    const ctxChanged = nextCtxKey !== _activeComposerCtxKey;
    _activeComposerCtxKey = nextCtxKey;

    if (nativeEditor) {
      if (!composerBody.contains(nativeEditor)) {
        composerBody.appendChild(nativeEditor);
      }
      enhanceNativeEditor(nativeEditor);
      ensureNativeToolbarEnhanced(nativeEditor);
      nativeEditor.style.display = "block";
      if (unified) unified.style.display = "none";
      syncNativeEditorContextUi(nativeEditor);
      if (ctxChanged && nextCtxKey && _composerDrafts.has(nextCtxKey)) {
        setNativeEditorValue(nativeEditor, _composerDrafts.get(nextCtxKey) || "");
      } else if (ctxChanged && state.activePmPeer) {
        setNativeEditorValue(nativeEditor, "");
      }
      requestAnimationFrame(() => {
        const cm = getNativeCodeMirror(nativeEditor);
        if (cm && typeof cm.refresh === "function") cm.refresh();
        syncComposerCompactState(false);
      });
      return;
    }

    if (!unified) {
      unified = buildUnifiedComposer();
      composerBody.appendChild(unified);
    }
    unified.style.display = "block";
    const uSend = unified.querySelector("#nsc-unified-send");
    const uStatus = unified.querySelector("#nsc-unified-status");
    const uTa = unified.querySelector("#nsc-unified-ta");
    if (state.activePmPeer) {
      if (uSend && !uSend.disabled) uSend.textContent = "发送私信";
      if (uStatus) uStatus.textContent = `私信 ${state.activePmPeer.name} · 支持完整 Markdown / 贴图 / 对照 · Ctrl+Enter 发送`;
    } else {
      if (uSend && !uSend.disabled) uSend.textContent = "发布评论";
      if (uStatus) uStatus.textContent = "支持完整 Markdown · Ctrl+V 贴图 · Ctrl+Enter 发送";
    }
    if (ctxChanged && uTa) {
      uTa.value = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
      uTa.dispatchEvent(new Event("input", { bubbles: true }));
    }
    syncComposerCompactState(false);
  }

  function positionAppPopover(editor) {
    if (!editor) return;
    const dock = editor.closest("#nsc-np-editor-host, #nsc-composer-dock") || document.getElementById("nsc-composer-dock") || editor;
    const pop = editor.querySelector(".exp-container.cur-sticker-group-app");
    const appBtn = editor.querySelector(".expression .sticker-group-app");
    if (!pop || !appBtn || !dock) return;
    requestAnimationFrame(() => {
      const dockRect = dock.getBoundingClientRect();
      const btnRect = appBtn.getBoundingClientRect();
      const popW = pop.offsetWidth || 130;
      if (dockRect.width <= 0 || btnRect.width <= 0) return;
      const centerLeft = (btnRect.left - dockRect.left) + (btnRect.width - popW) / 2;
      const clampedLeft = Math.max(8, Math.min(centerLeft, dockRect.width - popW - 8));
      pop.style.setProperty("--nsc-app-pop-left", `${Math.round(clampedLeft)}px`);
      pop.style.setProperty("--nsc-app-pop-right", "auto");
    });
  }

  function ensureNativeToolbarEnhanced(editor) {
    if (!editor) return;
    const header = editor.querySelector(".tab-select.window_header");
    if (header && editor.closest("#nsc-composer-dock") && !header.querySelector(".nsc-composer-ctrl-wrap")) {
      const ctrlWrap = createComposerCtrlWrap();
      const firstTopBtn = header.querySelector(".editor-top-button");
      if (firstTopBtn) header.insertBefore(ctrlWrap, firstTopBtn);
      else header.appendChild(ctrlWrap);
      applyComposerPrefsToDom();
    }
    const mdeToolbar = editor.querySelector(".mde-toolbar");
    if (mdeToolbar && !mdeToolbar.querySelector(".nsc-mde-extra-sep")) {
      if (!mdeToolbar.dataset.nscNoBlur) {
        mdeToolbar.dataset.nscNoBlur = "1";
        mdeToolbar.addEventListener("mousedown", (e) => {
          e.preventDefault();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
        });
      }
      const sep1 = document.createElement("div");
      sep1.className = "sep nsc-mde-extra-sep";
      mdeToolbar.appendChild(sep1);
      for (const snip of EDITOR_EXTRA_SNIPPETS) {
        const b = document.createElement("span");
        b.className = "toolbar-item nsc-mde-extra-btn";
        b.dataset.snip = snip.id;
        b.title = snip.title;
        b.innerHTML = snip.icon();
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
          ensureNativeEditorWriteTab(editor);
          const cm = getNativeCodeMirror(editor);
          if (cm) insertSnippetIntoNativeCm(cm, snip.tpl);
        });
        mdeToolbar.appendChild(b);
      }
      const sep2 = document.createElement("div");
      sep2.className = "sep";
      mdeToolbar.appendChild(sep2);

      const clearBtn = document.createElement("span");
      clearBtn.className = "toolbar-item";
      clearBtn.title = "清空内容";
      clearBtn.innerHTML = ICONS.eraser;
      clearBtn.addEventListener("mousedown", (e) => e.preventDefault());
      clearBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        setNativeEditorValue(editor, "");
      });
      mdeToolbar.appendChild(clearBtn);

      const niBtn = document.createElement("span");
      niBtn.className = "toolbar-item nsc-mde-ni-btn";
      niBtn.title = "NodeImage 图床上传与管理";
      niBtn.style.marginLeft = "auto";
      niBtn.innerHTML = `${ICONS.imgHost}<span class="nsc-ni-dot"></span>`;
      niBtn.addEventListener("mousedown", (e) => e.preventDefault());
      niBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (editor.closest("#nsc-composer-dock")) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
        const mode = editor.closest("#nsc-newpost-backdrop") ? "newpost" : (state.activePmPeer ? "pm" : "chat");
        openNodeImageModal(mode);
      });
      mdeToolbar.appendChild(niBtn);
      NodeImage.syncDots();
    }

    const topicFooter = editor.querySelector(".topic-select");
    if (topicFooter && !topicFooter.querySelector(".nsc-ni-status")) {
      const leftSlot = topicFooter.querySelector("div:first-child");
      if (leftSlot) {
        leftSlot.style.cssText = "display:inline-flex;align-items:center;gap:8px;font-size:11px;color:var(--nsc-muted);min-width:0;";
        leftSlot.innerHTML = "";
        const hint = document.createElement("span");
        hint.className = "nsc-ni-status";
        hint.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        hint.textContent = "支持 Ctrl+V 粘贴图片 · Ctrl+Enter 发布";
        leftSlot.appendChild(hint);
      }
    }
  }

  function enhanceNativeEditor(editor) {
    if (!editor) return;
    ensureNativeToolbarEnhanced(editor);
    if (editor.dataset.nscEnhanced === "1") return;
    editor.dataset.nscEnhanced = "1";

    if (editor.dataset.nscTbObs !== "1") {
      editor.dataset.nscTbObs = "1";
      let tbRaf = 0;
      const tbObs = new MutationObserver(() => {
        if (tbRaf) return;
        tbRaf = requestAnimationFrame(() => {
          tbRaf = 0;
          ensureNativeToolbarEnhanced(editor);
        });
      });
      tbObs.observe(editor, { childList: true, subtree: true });
    }

    const header = editor.querySelector(".tab-select.window_header");
    const expr = editor.querySelector("#editor-body > .expression, .expression");
    if (header && expr && !header.contains(expr)) {
      const firstTopBtn = header.querySelector(".editor-top-button");
      if (firstTopBtn) header.insertBefore(expr, firstTopBtn);
      else header.appendChild(expr);
    }

    const expContainer = editor.querySelector(".exp-container");
    if (expContainer) {
      const appObs = new MutationObserver(() => {
        if (expContainer.classList.contains("cur-sticker-group-app")) {
          positionAppPopover(editor);
        }
      });
      appObs.observe(expContainer, { attributes: true, attributeFilter: ["class"] });

      document.addEventListener("pointerdown", (e) => {
        if (!editor.isConnected || editor.style.display === "none") return;
        const m = (expContainer.className || "").match(/\bcur-sticker-group-([a-z0-9_-]+)/i);
        const grp = m ? m[1] : "";
        if (!grp || grp === "null") return;
        const t = e.target;
        if (t && t.closest && (
          t.closest(".expression") ||
          t.closest(".exp-container") ||
          t.closest(".vote-panel, .stardust-panel")
        )) {
          return;
        }
        const activeTab =
          editor.querySelector(`.expression .exp-item.sticker-group-${grp}`) ||
          editor.querySelector(".expression .exp-item.active");
        if (activeTab) activeTab.click();
      }, true);
    }
    const appTabBtn = editor.querySelector(".expression .sticker-group-app");
    if (appTabBtn) {
      appTabBtn.addEventListener("click", () => positionAppPopover(editor));
    }

    editor.addEventListener("keydown", (e) => {
      if (!document.body.classList.contains("nsc-app-active")) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (editor.closest("#nsc-newpost-backdrop")) {
          const npBtn = document.getElementById("nsc-np-submit");
          if (npBtn) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            npBtn.click();
          }
          return;
        }
        const btn = editor.querySelector("button.submit.btn");
        if (btn) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          btn.click();
        }
      }
    }, true);

    const submitBtn = editor.querySelector("button.submit.btn");
    if (submitBtn) {
      submitBtn.addEventListener("click", (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (submitBtn.disabled) return;
        const val = getNativeEditorValue(editor);
        const statusEl = editor.querySelector(".topic-select .nsc-ni-status");
        submitUnifiedComposerContent(val, {
          clearFn: () => setNativeEditorValue(editor, ""),
          setStatusFn: (msg) => {
            if (statusEl) statusEl.textContent = msg;
          },
          setBusyFn: (busy, label) => {
            submitBtn.disabled = busy;
            if (label) submitBtn.textContent = label;
          },
        });
      }, true);
    }

    const topicLeft = editor.querySelector(".topic-select > div:first-child");
    if (topicLeft && !topicLeft.textContent.trim()) {
      topicLeft.style.cssText = "font-size:11px;color:var(--nsc-muted);";
      topicLeft.textContent = "Ctrl + Enter 快捷发布";
    }
    const dock = document.getElementById("nsc-composer-dock");
    if (dock) NodeImage.bindPasteAndDrop(dock, "chat", "#nsc-composer-status");
    const cmInst = getNativeCodeMirror(editor);
    if (cmInst && typeof cmInst.on === "function") {
      cmInst.on("focus", () => {
        if (editor.closest("#nsc-composer-dock")) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      });
      cmInst.on("change", () => {
        if (editor.closest("#nsc-composer-dock") && cmInst.getValue().trim()) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      });
    }
    syncNativeEditorContextUi(editor);
    if (editor.closest("#nsc-composer-dock")) syncComposerCompactState(false);
  }

  let _lbGallery = [];
  let _lbIndex = 0;
  let _lbZoomMode = "fit";
  let _lbScale = 1;
  let _lbTx = 0;
  let _lbTy = 0;
  let _lbDragging = false;
  let _lbMoved = false;
  let _lbStartX = 0;
  let _lbStartY = 0;
  let _applyLbTransform = null;

  function closeLightbox() {
    const lb = document.getElementById("nsc-lightbox");
    if (lb) lb.classList.remove("is-open");
  }

  function showLightboxAt(idx) {
    const lb = document.getElementById("nsc-lightbox");
    const img = document.getElementById("nsc-lightbox-img");
    const raw = document.getElementById("nsc-lightbox-raw");
    const cnt = document.getElementById("nsc-lb-count");
    const topBadge = document.getElementById("nsc-lb-top-badge");
    const prevBtn = document.getElementById("nsc-lb-prev");
    const nextBtn = document.getElementById("nsc-lb-next");
    const barPrev = document.getElementById("nsc-lb-bar-prev");
    const barNext = document.getElementById("nsc-lb-bar-next");
    if (!lb || !img || !raw || _lbGallery.length === 0) return;
    _lbIndex = Math.max(0, Math.min(idx, _lbGallery.length - 1));
    const src = _lbGallery[_lbIndex];
    _lbZoomMode = "fit";
    _lbScale = 1;
    _lbTx = 0;
    _lbTy = 0;
    img.src = src;
    raw.href = src;
    const multi = _lbGallery.length > 1;
    const countStr = multi ? `第 ${_lbIndex + 1} 张 / 共 ${_lbGallery.length} 张` : "";
    if (cnt) cnt.textContent = multi ? `${_lbIndex + 1} / ${_lbGallery.length}` : "";
    if (topBadge) topBadge.textContent = countStr;
    if (prevBtn) { prevBtn.style.display = multi ? "flex" : "none"; prevBtn.disabled = _lbIndex <= 0; }
    if (nextBtn) { nextBtn.style.display = multi ? "flex" : "none"; nextBtn.disabled = _lbIndex >= _lbGallery.length - 1; }
    if (barPrev) { barPrev.style.display = multi ? "inline-block" : "none"; barPrev.disabled = _lbIndex <= 0; }
    if (barNext) { barNext.style.display = multi ? "inline-block" : "none"; barNext.disabled = _lbIndex >= _lbGallery.length - 1; }
    lb.classList.add("is-open");
    if (typeof _applyLbTransform === "function") _applyLbTransform();
  }

  function stepLightbox(delta) {
    if (_lbGallery.length <= 1) return;
    const next = _lbIndex + delta;
    if (next >= 0 && next < _lbGallery.length) showLightboxAt(next);
  }

  function openLightbox(src, scopeUrls = null) {
    if (Array.isArray(scopeUrls) && scopeUrls.length > 0) {
      _lbGallery = Array.from(new Set(scopeUrls));
    } else {
      const imgs = Array.from(document.querySelectorAll("#nsc-chat-messages img.nsc-zoomable-img")).map(
        (el) => el.currentSrc || el.getAttribute("src") || ""
      ).filter(Boolean);
      const uniqueImgs = Array.from(new Set(imgs));
      _lbGallery = uniqueImgs.includes(src) ? uniqueImgs : [src];
    }
    const idx = _lbGallery.indexOf(src);
    showLightboxAt(idx >= 0 ? idx : 0);
  }

  function enhanceMagicTabs(containerEl) {
    if (!containerEl) return;
    for (const tabBox of containerEl.querySelectorAll(".nsk-magic-tabs")) {
      if (tabBox.dataset.nscTabsInit === "1") continue;
      tabBox.dataset.nscTabsInit = "1";

      for (const oldBar of Array.from(tabBox.querySelectorAll(":scope > .nsc-magic-tab-bar"))) {
        while (oldBar.firstChild) tabBox.insertBefore(oldBar.firstChild, oldBar);
        oldBar.remove();
      }
      for (const child of Array.from(tabBox.children)) {
        if (
          !child.classList.contains("nsk-magic-tab-title") &&
          !child.classList.contains("nsk-magic-tab-body") &&
          (child.tagName === "BR" || (child.tagName === "P" && (child.textContent || "").trim() === "" && !child.querySelector("img")))
        ) {
          child.remove();
        }
      }

      const titles = Array.from(tabBox.querySelectorAll(":scope > .nsk-magic-tab-title"));
      const bodies = Array.from(tabBox.querySelectorAll(":scope > .nsk-magic-tab-body"));
      if (titles.length === 0 || bodies.length === 0) continue;

      let activeIdx = titles.findIndex((t) => t.classList.contains("active") || t.classList.contains("is-active"));
      if (activeIdx < 0) activeIdx = 0;

      const activate = (idx) => {
        titles.forEach((t, i) => {
          const on = i === idx;
          t.classList.toggle("is-active", on);
          t.classList.toggle("active", on);
        });
        bodies.forEach((b, i) => {
          b.style.display = i === idx ? "block" : "none";
        });
      };

      titles.forEach((t, i) => {
        t.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          activate(i);
        });
      });
      activate(activeIdx);
    }
  }

  function processBubbleImages(containerEl) {
    if (!containerEl) return;
    const gridImgs = [];
    for (const img of containerEl.querySelectorAll("img")) {
      if (img.closest(".nsc-sd-card, .nsc-vote-card")) continue;
      const src = img.getAttribute("src") || "";
      if (
        src.includes("/emotion/") ||
        src.includes("/sticker") ||
        src.includes("emoji") ||
        img.classList.contains("emoji") ||
        (img.width > 0 && img.width <= 48 && img.height > 0 && img.height <= 48)
      ) {
        continue;
      }
      const anchor = img.closest("a[href]");
      const href = anchor ? (anchor.getAttribute("href") || "").trim() : "";
      const isNonImageLink = Boolean(
        anchor &&
        href &&
        !/^javascript:/i.test(href) &&
        !/\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i.test(href)
      );
      img.classList.add("nsc-zoomable-img");
      if (isNonImageLink) {
        img.dataset.nscLinkedImg = "1";
        img.title = anchor.getAttribute("title") || `点击打开链接：${href}`;
      } else {
        img.title = "点击打开画廊（支持 ←/→ 切换与滚轮缩放）";
      }
      if (img.closest(".nsk-magic-tab-body")) {
        const markFullTabImg = () => {
          if (/\.svg(?:[?#]|$)/i.test(src) || img.naturalWidth >= 320) {
            img.classList.add("nsc-magic-tab-img-full");
          }
        };
        if (/\.svg(?:[?#]|$)/i.test(src) || (img.complete && img.naturalWidth > 0)) {
          markFullTabImg();
        } else {
          img.addEventListener("load", markFullTabImg, { once: true });
        }
      }
      if (!img.closest('blockquote, pre, code, table, .nsc-table-wrap, details, .nsk-magic-tabs, .nsk-magic-tab-body, [class*="magic-tab"], [class*="tab-content"], [class*="tab-body"], [class*="tab-pane"], [role="tabpanel"]')) {
        gridImgs.push(img);
      }
    }

    const scopeUrls = gridImgs.map((el) => el.currentSrc || el.getAttribute("src") || "").filter(Boolean);
    const openImgInLightbox = (img) => {
      const src = img.getAttribute("src") || "";
      const tabBox = img.closest(".nsk-magic-tabs");
      if (tabBox) {
        const tabUrls = Array.from(tabBox.querySelectorAll("img.nsc-zoomable-img"))
          .map((el) => el.currentSrc || el.getAttribute("src") || "")
          .filter(Boolean);
        openLightbox(img.currentSrc || src, tabUrls.length >= 2 ? tabUrls : null);
        return;
      }
      openLightbox(img.currentSrc || src, scopeUrls.length >= 2 ? scopeUrls : null);
    };

    for (const img of containerEl.querySelectorAll("img.nsc-zoomable-img")) {
      if (img.dataset.nscLinkedImg === "1") {
        const anchor = img.closest("a[href]");
        if (anchor && !anchor.closest(".nsc-img-link-wrap")) {
          const wrap = document.createElement("span");
          wrap.className = "nsc-img-link-wrap";
          anchor.parentNode.insertBefore(wrap, anchor);
          wrap.appendChild(anchor);
          const zoomBtn = document.createElement("button");
          zoomBtn.type = "button";
          zoomBtn.className = "nsc-img-zoom-pill";
          zoomBtn.title = "查看大图";
          zoomBtn.innerHTML = ICONS.zoomIn;
          zoomBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            openImgInLightbox(img);
          });
          wrap.appendChild(zoomBtn);
        }
        continue;
      }
      img.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openImgInLightbox(img);
      });
    }

    // 仅合并「连续相邻的无文字纯图块」为朋友圈宫格，绝不跨文字段落抽图，完整保留图文混排原始顺序
    const isPureImgBlock = (el) => {
      if (!el || el.nodeType !== 1) return false;
      if (el.matches('blockquote, pre, code, table, .nsc-table-wrap, details, .nsk-magic-tabs, .nsk-magic-tab-body, [class*="magic-tab"], [class*="tab-content"], [class*="tab-body"], [class*="tab-pane"], [role="tabpanel"], .nsc-img-grid, .nsc-sd-card, .nsc-vote-card')) {
        return false;
      }
      if (el.tagName === "IMG") return el.classList.contains("nsc-zoomable-img");
      if (
        el.tagName !== "P" &&
        el.tagName !== "FIGURE" &&
        el.tagName !== "A" &&
        el.tagName !== "DIV" &&
        !el.classList.contains("nsc-img-link-wrap")
      ) {
        return false;
      }
      const imgs = Array.from(el.querySelectorAll("img.nsc-zoomable-img")).filter(
        (im) => !im.closest("blockquote, pre, code")
      );
      return imgs.length > 0 && (el.textContent || "").trim() === "" && !el.querySelector("video, iframe");
    };

    let run = [];
    const flushRun = () => {
      if (run.length === 0) return;
      const imgsInRun = [];
      for (const el of run) {
        if (el.tagName === "IMG") imgsInRun.push(el);
        else imgsInRun.push(...el.querySelectorAll("img.nsc-zoomable-img"));
      }
      if (imgsInRun.length >= 2) {
        const grid = document.createElement("div");
        grid.className = "nsc-img-grid";
        const cnt = imgsInRun.length;
        const applyGridAspectLayout = () => {
          const ratios = imgsInRun
            .map((im) => (im.naturalWidth > 0 && im.naturalHeight > 0 ? im.naturalWidth / im.naturalHeight : 0))
            .filter((r) => r > 0)
            .sort((a, b) => a - b);
          const medianRatio = ratios.length > 0 ? ratios[Math.floor(ratios.length / 2)] : 1.33;

          grid.classList.remove("cols-1", "cols-2", "ratio-banner", "ratio-wide", "ratio-landscape", "ratio-square", "ratio-portrait");
          if (medianRatio >= 2.2) {
            grid.classList.add("cols-1", "ratio-banner");
          } else {
            if (cnt === 2 || cnt === 4) grid.classList.add("cols-2");
            if (medianRatio >= 1.55) grid.classList.add("ratio-wide");
            else if (medianRatio >= 1.15) grid.classList.add("ratio-landscape");
            else if (medianRatio >= 0.82) grid.classList.add("ratio-square");
            else grid.classList.add("ratio-portrait");
          }
        };

        containerEl.insertBefore(grid, run[0]);
        for (const el of run) {
          if (el.tagName === "IMG") {
            grid.appendChild(el);
          } else if (el.classList.contains("nsc-img-link-wrap")) {
            grid.appendChild(el);
          } else if (
            el.tagName === "A" &&
            el.getAttribute("href") &&
            !/\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i.test(el.getAttribute("href") || "")
          ) {
            grid.appendChild(el);
          } else {
            for (const im of el.querySelectorAll("img.nsc-zoomable-img")) {
              const linkWrap = im.closest(".nsc-img-link-wrap");
              if (linkWrap && el.contains(linkWrap)) {
                if (linkWrap.parentNode !== grid) grid.appendChild(linkWrap);
                continue;
              }
              const anchor = im.closest("a[href]");
              const href = anchor ? (anchor.getAttribute("href") || "").trim() : "";
              if (anchor && el.contains(anchor) && href && !/\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i.test(href)) {
                if (anchor.parentNode !== grid) grid.appendChild(anchor);
              } else {
                grid.appendChild(im);
              }
            }
            if (el.parentNode !== grid) el.remove();
          }
        }
        applyGridAspectLayout();
        for (const im of imgsInRun) {
          if (!(im.complete && im.naturalWidth > 0)) {
            im.addEventListener("load", applyGridAspectLayout, { once: true });
          }
        }
      }
      run = [];
    };

    for (const node of Array.from(containerEl.childNodes)) {
      if (node.nodeType === 3 && !node.nodeValue.trim()) continue;
      if (isPureImgBlock(node)) {
        run.push(node);
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  function ansi256ToCssColor(n) {
    const std16 = [
      "#4b5563", "#ef4444", "#22c55e", "#eab308", "#3b82f6", "#d946ef", "#06b6d4", "#e5e7eb",
      "#9ca3af", "#f87171", "#4ade80", "#facc15", "#60a5fa", "#e879f9", "#22d3ee", "#ffffff",
    ];
    if (n < 0 || n > 255) return "";
    if (n < 16) return std16[n];
    if (n >= 232) {
      const g = 8 + (n - 232) * 10;
      return `rgb(${g}, ${g}, ${g})`;
    }
    const idx = n - 16;
    const r = Math.floor(idx / 36);
    const g = Math.floor((idx % 36) / 6);
    const b = idx % 6;
    const ch = (v) => (v === 0 ? 0 : 55 + v * 40);
    return `rgb(${ch(r)}, ${ch(g)}, ${ch(b)})`;
  }

  function renderAnsiToFragment(rawText) {
    const frag = document.createDocumentFragment();
    let plainOut = "";
    let stateStyle = { fg: "", bg: "", bold: false, dim: false, italic: false, underline: false };
    const fgStd = ["#4b5563", "#ef4444", "#22c55e", "#eab308", "#3b82f6", "#d946ef", "#06b6d4", "#e5e7eb"];
    const fgBright = ["#9ca3af", "#f87171", "#4ade80", "#facc15", "#60a5fa", "#e879f9", "#22d3ee", "#ffffff"];
    const bgStd = ["#111827", "#b91c1c", "#15803d", "#a16207", "#1d4ed8", "#a21caf", "#0e7490", "#d1d5db"];
    const bgBright = ["#4b5563", "#ef4444", "#22c55e", "#eab308", "#3b82f6", "#d946ef", "#06b6d4", "#f9fafb"];

    const pushSegment = (txt) => {
      if (!txt) return;
      plainOut += txt;
      const hasStyle = stateStyle.fg || stateStyle.bg || stateStyle.bold || stateStyle.dim || stateStyle.italic || stateStyle.underline;
      if (!hasStyle) {
        frag.appendChild(document.createTextNode(txt));
        return;
      }
      const sp = document.createElement("span");
      if (stateStyle.fg) sp.style.color = stateStyle.fg;
      if (stateStyle.bg) sp.style.backgroundColor = stateStyle.bg;
      if (stateStyle.bold) sp.style.fontWeight = "700";
      if (stateStyle.dim) sp.style.opacity = "0.7";
      if (stateStyle.italic) sp.style.fontStyle = "italic";
      if (stateStyle.underline) sp.style.textDecoration = "underline";
      sp.textContent = txt;
      frag.appendChild(sp);
    };

    const re = /\x1b\[([0-9;]*)m/g;
    let lastIdx = 0;
    let m;
    while ((m = re.exec(rawText)) !== null) {
      if (m.index > lastIdx) pushSegment(rawText.slice(lastIdx, m.index));
      const codes = m[1] === "" ? [0] : m[1].split(";").map((x) => parseInt(x, 10));
      for (let i = 0; i < codes.length; i++) {
        const c = Number.isFinite(codes[i]) ? codes[i] : 0;
        if (c === 0) {
          stateStyle = { fg: "", bg: "", bold: false, dim: false, italic: false, underline: false };
        } else if (c === 1) stateStyle.bold = true;
        else if (c === 2) stateStyle.dim = true;
        else if (c === 3) stateStyle.italic = true;
        else if (c === 4) stateStyle.underline = true;
        else if (c === 22) { stateStyle.bold = false; stateStyle.dim = false; }
        else if (c === 23) stateStyle.italic = false;
        else if (c === 24) stateStyle.underline = false;
        else if (c === 39) stateStyle.fg = "";
        else if (c === 49) stateStyle.bg = "";
        else if (c >= 30 && c <= 37) stateStyle.fg = fgStd[c - 30];
        else if (c >= 90 && c <= 97) stateStyle.fg = fgBright[c - 90];
        else if (c >= 40 && c <= 47) stateStyle.bg = bgStd[c - 40];
        else if (c >= 100 && c <= 107) stateStyle.bg = bgBright[c - 100];
        else if (c === 38 || c === 48) {
          const isBg = c === 48;
          const mode = codes[i + 1];
          if (mode === 5 && i + 2 < codes.length) {
            const col = ansi256ToCssColor(codes[i + 2]);
            if (isBg) stateStyle.bg = col;
            else stateStyle.fg = col;
            i += 2;
          } else if (mode === 2 && i + 4 < codes.length) {
            const r = Math.min(255, Math.max(0, codes[i + 2] || 0));
            const g = Math.min(255, Math.max(0, codes[i + 3] || 0));
            const b = Math.min(255, Math.max(0, codes[i + 4] || 0));
            const col = `rgb(${r}, ${g}, ${b})`;
            if (isBg) stateStyle.bg = col;
            else stateStyle.fg = col;
            i += 4;
          }
        }
      }
      lastIdx = re.lastIndex;
    }
    if (lastIdx < rawText.length) pushSegment(rawText.slice(lastIdx));
    return { frag, plainText: plainOut };
  }

  function enhanceAnsiBlocks(containerEl) {
    if (!containerEl) return;
    for (const pre of containerEl.querySelectorAll("pre")) {
      if (pre.dataset.nscAnsiInit === "1") continue;
      const codeEl = pre.querySelector("code");
      const target = codeEl || pre;
      const hasMarker =
        (codeEl && codeEl.classList.contains("language-ansi")) ||
        Boolean(target.querySelector("[data-ansicode]")) ||
        /\x1b\[[0-9;]*m/.test(target.textContent || "");
      if (!hasMarker) continue;
      pre.dataset.nscAnsiInit = "1";

      const clone = target.cloneNode(true);
      for (const sp of clone.querySelectorAll("[data-ansicode]")) {
        const ch = Number(sp.getAttribute("data-ansicode"));
        sp.replaceWith(document.createTextNode(Number.isFinite(ch) ? String.fromCharCode(ch) : ""));
      }
      const rawText = clone.textContent || "";
      if (!/\x1b\[[0-9;]*m/.test(rawText)) continue;

      const { frag, plainText } = renderAnsiToFragment(rawText);
      pre.dataset.nscPlainText = plainText;
      target.innerHTML = "";
      target.appendChild(frag);
      pre.classList.add("nsc-ansi-pre");
    }
  }

  function enhanceTables(containerEl) {
    if (!containerEl) return;
    for (const tbl of Array.from(containerEl.querySelectorAll("table"))) {
      if (tbl.closest(".nsc-table-wrap, pre, code")) continue;
      const wrap = document.createElement("div");
      wrap.className = "nsc-table-wrap";
      tbl.parentNode.insertBefore(wrap, tbl);
      wrap.appendChild(tbl);
    }
  }

  function enhanceVideos(containerEl) {
    if (!containerEl) return;
    for (const el of Array.from(containerEl.querySelectorAll("iframe, video"))) {
      if (el.closest("pre, code, .nsc-video-box, .nsc-sd-card, .nsc-vote-card, .nsc-hub-iframe")) continue;
      if (el.tagName === "VIDEO") {
        const src =
          el.getAttribute("src") ||
          el.currentSrc ||
          (el.querySelector("source") && el.querySelector("source").getAttribute("src")) ||
          "";
        const wAttr = parseFloat(el.getAttribute("width") || "0") || 0;
        const hAttr = parseFloat(el.getAttribute("height") || "0") || 0;
        const wStyle = parseFloat((el.style && el.style.width) || "0") || 0;
        const hStyle = parseFloat((el.style && el.style.height) || "0") || 0;
        const isSmallStickerAttr =
          (wAttr > 0 && wAttr <= 80) ||
          (hAttr > 0 && hAttr <= 80) ||
          (wStyle > 0 && wStyle <= 80) ||
          (hStyle > 0 && hStyle <= 80);
        if (
          el.classList.contains("sticker") ||
          el.classList.contains("emoji") ||
          el.closest(".sticker, .emoji") ||
          /\/sticker\/|\/emotion\//i.test(src) ||
          isSmallStickerAttr
        ) {
          continue;
        }
      }
      if (el.tagName === "IFRAME") {
        el.removeAttribute("onload");
        el.removeAttribute("width");
        el.removeAttribute("height");
        el.style.width = "";
        el.style.height = "";
        const rawSrc = el.getAttribute("src") || "";
        if (rawSrc.startsWith("//player.bilibili.com/")) {
          el.setAttribute("src", `https:${rawSrc}`);
        }
        el.setAttribute("allowfullscreen", "true");
        if (!el.getAttribute("allow")) {
          el.setAttribute("allow", "autoplay; fullscreen; encrypted-media; picture-in-picture");
        }
      } else {
        el.style.width = "";
        el.style.height = "";
      }
      const wrap = document.createElement("div");
      wrap.className = "nsc-video-box";
      const parent = el.parentElement;
      if (parent && parent.tagName === "P" && parent.children.length === 1 && (parent.textContent || "").trim() === "") {
        parent.replaceWith(wrap);
        wrap.appendChild(el);
      } else if (el.parentNode) {
        el.parentNode.insertBefore(wrap, el);
        wrap.appendChild(el);
      }
    }
  }

  function enhanceCodeBlocks(containerEl) {
    if (!containerEl) return;
    for (const pre of containerEl.querySelectorAll("pre")) {
      if (pre.dataset.nscCopyInit === "1") continue;
      pre.dataset.nscCopyInit = "1";
      const codeEl = pre.querySelector("code");
      const rawText = (pre.dataset.nscPlainText || (codeEl ? codeEl.textContent : pre.textContent) || "").replace(/\n+$/, "");
      if (!rawText.trim()) continue;
      pre.classList.add("has-copy-btn");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nsc-copy-code-btn";
      btn.title = "复制代码";
      btn.innerHTML = `${ICONS.copy}<span>复制</span>`;
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(rawText);
          } else {
            const ta = document.createElement("textarea");
            ta.value = rawText;
            ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          btn.classList.add("is-copied");
          btn.innerHTML = `${ICONS.check}<span>已复制</span>`;
          setTimeout(() => {
            btn.classList.remove("is-copied");
            btn.innerHTML = `${ICONS.copy}<span>复制</span>`;
          }, 1500);
        } catch (_) {}
      });
      pre.appendChild(btn);
    }
  }

  const _nsVoteCache = new Map();
  const _nsStardustCache = new Map();

  function parseStardustReceiveUrl(rawUrl) {
    try {
      let s = String(rawUrl || "").trim();
      if (!/^nsapp:\/\/stardust-receive\?/i.test(s)) return null;
      s = s.replace(/([&?]onetime=(?:true|false))[^&\s]*$/i, "$1");
      const qIdx = s.indexOf("?");
      if (qIdx < 0) return null;
      const params = new URLSearchParams(s.slice(qIdx + 1));
      const memberId = Number(params.get("member_id"));
      const refId = Number(params.get("ref_id"));
      if (!Number.isSafeInteger(memberId) || memberId <= 0) return null;
      if (!Number.isSafeInteger(refId) || refId <= 0) return null;
      const rawDiff = params.get("diff");
      const diffNum = rawDiff === null || rawDiff === "" || rawDiff === "null" ? NaN : Number(rawDiff);
      const validDiff = Number.isSafeInteger(diffNum) && diffNum > 0 && diffNum <= 1000 ? diffNum : null;
      return {
        memberId: String(memberId),
        refId: String(refId),
        diff: validDiff,
        rawDiff: rawDiff || "",
        description: String(params.get("description") || "").trim(),
        onetime: String(params.get("onetime") || "").toLowerCase() === "true",
        rawUrl: s,
      };
    } catch (_) {
      return null;
    }
  }

  function parseVoteUrl(rawUrl) {
    try {
      const s = String(rawUrl || "").trim();
      const m = s.match(/^nsapp:\/\/vote\?id=(\d+)/i);
      if (!m) return null;
      const id = Number(m[1]);
      return Number.isSafeInteger(id) && id > 0 ? id : null;
    } catch (_) {
      return null;
    }
  }

  function extractStardustFromNativePanel(panelEl) {
    if (!panelEl) return null;
    const link = panelEl.querySelector('a[href^="nsapp://stardust-receive"], a[data-href^="nsapp://stardust-receive"]');
    if (link) {
      const parsed = parseStardustReceiveUrl(link.getAttribute("data-href") || link.getAttribute("href"));
      if (parsed) return parsed;
    }
    const svg = panelEl.querySelector("svg.stardust-pay-abstract");
    if (!svg) return null;
    const img = svg.querySelector("image");
    const imgHref = (img && (img.getAttribute("href") || img.getAttribute("xlink:href"))) || "";
    const mm = imgHref.match(/\/avatar\/(\d+)/);
    const texts = Array.from(svg.querySelectorAll("text")).map((t) => (t.textContent || "").trim()).filter(Boolean);
    let refId = "";
    let onetime = false;
    let diff = null;
    const descParts = [];
    for (const t of texts) {
      const rm = t.match(/^Ref\s*ID\s*(\d+)$/i);
      if (rm) { refId = rm[1]; continue; }
      if (/^Onetime$/i.test(t)) { onetime = true; continue; }
      if (diff === null && /^\d+$/.test(t)) { diff = Number(t); continue; }
      descParts.push(t);
    }
    if (!mm || !refId) return null;
    return {
      memberId: mm[1],
      refId,
      diff: diff && diff > 0 && diff <= 1000 ? diff : null,
      rawDiff: diff ? String(diff) : "",
      description: descParts.join(" ").trim(),
      onetime,
      rawUrl: `nsapp://stardust-receive?member_id=${mm[1]}&ref_id=${refId}&description=${encodeURIComponent(descParts.join(" ").trim())}&diff=${diff || 1}&onetime=${onetime}`,
    };
  }

  function extractVoteIdFromNativePanel(panelEl) {
    if (!panelEl) return null;
    const rawId = panelEl.dataset.xnsVoteId || panelEl.dataset.voteId || "";
    if (/^\d+$/.test(rawId)) return Number(rawId);
    const link = panelEl.querySelector('a[href^="nsapp://vote"], a[data-href^="nsapp://vote"]');
    if (link) {
      const id = parseVoteUrl(link.getAttribute("data-href") || link.getAttribute("href"));
      if (id) return id;
    }
    const textMatch = (panelEl.textContent || "").match(/nsapp:\/\/vote\?id=(\d+)/i);
    if (textMatch) return Number(textMatch[1]);
    for (const inp of panelEl.querySelectorAll("input[id]")) {
      const m = (inp.id || "").match(/^vote-item-(\d+)-(\d+)$/);
      if (m) return Number(m[1]);
    }
    return null;
  }

  async function fetchStardustReceiptStatus(memberId, refId, force = false) {
    const key = `${memberId}:${refId}`;
    const existing = _nsStardustCache.get(key);
    if (!force && existing) {
      if (existing.promise) return existing.promise;
      if (existing.data && Date.now() - existing.ts < 20000) return existing.data;
    }
    const work = (async () => {
      detectCurrentUser();
      const myUid = Number(state.currentUserId) || 0;
      let count = 0;
      let total = 0;
      let cursor = "";
      let paid = false;
      for (let page = 0; page < 5; page++) {
        const qs = new URLSearchParams({ member_id: memberId, ref_id: refId, count: "100" });
        if (cursor) qs.set("before_id", cursor);
        const json = await apiGetJson(`/api/stardust/list?${qs.toString()}`);
        const rows = Array.isArray(json.records) ? json.records : [];
        for (const r of rows) {
          const amt = Number(r.diff ?? r.amount ?? r.stardust ?? 0);
          if (amt > 0) {
            total += amt;
            count += 1;
          }
          if (myUid && Number(r.peer_id) === myUid) paid = true;
        }
        if (!json.exist_more || !json.cursor || json.cursor === cursor) break;
        cursor = String(json.cursor);
      }
      if (!paid && myUid > 0 && count >= 100) {
        try {
          const pJson = await apiGetJson(`/api/stardust/list?member_id=${encodeURIComponent(memberId)}&ref_id=${encodeURIComponent(refId)}&peer_id=${myUid}&count=5`);
          if (Array.isArray(pJson.records) && pJson.records.length > 0) paid = true;
        } catch (_) {}
      }
      const res = { count, total, paid, guest: !myUid };
      _nsStardustCache.set(key, { ts: Date.now(), data: res });
      return res;
    })();
    _nsStardustCache.set(key, { ts: Date.now(), promise: work });
    try {
      return await work;
    } catch (err) {
      _nsStardustCache.delete(key);
      throw err;
    }
  }

  function createStardustCardElement(receipt) {
    const card = document.createElement("div");
    card.className = "nsc-sd-card";
    card.addEventListener("click", (e) => e.stopPropagation());

    const ledgerHref = `/stardust/list?member_id=${encodeURIComponent(receipt.memberId)}&ref_id=${encodeURIComponent(receipt.refId)}`;
    const cachedUser = state.userCache[receipt.memberId];
    const initName = (cachedUser && cachedUser.name) || `用户 #${receipt.memberId}`;
    const validAmount = receipt.diff !== null;
    const isSelfReceiver = Boolean(state.currentUserId && String(state.currentUserId) === receipt.memberId);

    card.innerHTML = `
      <div class="nsc-sd-head">
        <div class="nsc-sd-peer">
          <img class="nsc-sd-avatar" src="/avatar/${escHtml(receipt.memberId)}.png" alt="" loading="lazy" decoding="async" />
          <div class="nsc-sd-peer-info">
            <div class="nsc-sd-name-row">
              <span class="nsc-sd-name">${escHtml(initName)}</span>
              ${receipt.onetime ? `<span class="nsc-sd-tag">一次性</span>` : ""}
            </div>
            <div class="nsc-sd-ref">星辰收款 · #${escHtml(receipt.refId)}</div>
          </div>
        </div>
        <div class="nsc-sd-amount-pill${validAmount ? "" : " is-invalid"}">
          ${validAmount ? `${ICONS.stardust}<span>${escHtml(String(receipt.diff))} 星辰</span>` : `<span>数额未定</span>`}
        </div>
      </div>
      ${receipt.description ? `<div class="nsc-sd-desc">${escHtml(receipt.description)}</div>` : ""}
      <div class="nsc-sd-foot">
        <div class="nsc-sd-status">
          <span class="nsc-sd-status-text">正在读取收款记录...</span>
          <a class="nsc-sd-link" href="${ledgerHref}" target="_blank" rel="noopener noreferrer" title="查看此 Ref ID 星辰流水">明细 ↗</a>
          <button type="button" class="nsc-sd-refresh" title="刷新收款状态">${ICONS.refresh}</button>
        </div>
        <button type="button" class="nsc-sd-pay-btn"${validAmount ? "" : " disabled"}>
          ${validAmount ? `打赏 ${receipt.diff} 星辰` : "暂不可付"}
        </button>
      </div>
    `;

    const nameEl = card.querySelector(".nsc-sd-name");
    const statusTextEl = card.querySelector(".nsc-sd-status-text");
    const refreshBtn = card.querySelector(".nsc-sd-refresh");
    const payBtn = card.querySelector(".nsc-sd-pay-btn");

    if (!cachedUser && typeof fetchUserProfile === "function") {
      fetchUserProfile(receipt.memberId, "").then((u) => {
        if (card.isConnected && u && u.name && nameEl) nameEl.textContent = u.name;
      }).catch(() => {});
    }

    card.querySelector(".nsc-sd-peer").addEventListener("click", (e) => {
      e.stopPropagation();
      if (typeof openUserProfileModal === "function") {
        openUserProfileModal({ uid: receipt.memberId, name: (nameEl && nameEl.textContent) || initName });
      }
    });

    const loadStatus = async (force = false) => {
      if (refreshBtn) refreshBtn.classList.add("is-spinning");
      try {
        const st = await fetchStardustReceiptStatus(receipt.memberId, receipt.refId, force);
        if (!card.isConnected) return;
        card.classList.toggle("is-empty", st.count === 0);
        if (st.guest) {
          statusTextEl.innerHTML = `<span class="nsc-sd-dot"></span><span class="nsc-sd-state">未登录</span> · ${st.count} 人共 ${st.total} 星辰`;
        } else if (st.paid) {
          statusTextEl.innerHTML = `<span class="nsc-sd-dot is-paid"></span><span class="nsc-sd-state is-paid">已打赏</span> · ${st.count} 人共 ${st.total} 星辰`;
        } else if (st.count === 0) {
          statusTextEl.innerHTML = `<span class="nsc-sd-dot"></span><span class="nsc-sd-state">待付款</span> · 暂无打赏`;
        } else {
          statusTextEl.innerHTML = `<span class="nsc-sd-dot is-pending"></span><span class="nsc-sd-state">未付款</span> · ${st.count} 人共 ${st.total} 星辰`;
        }
        if (validAmount) {
          if (receipt.onetime && st.count > 0) {
            payBtn.textContent = st.paid ? "已付款 (一次性)" : "已被支付";
            payBtn.classList.add("is-done");
            payBtn.disabled = true;
          } else if (isSelfReceiver) {
            payBtn.textContent = "本人收款码";
            payBtn.classList.add("is-done");
            payBtn.disabled = true;
          } else if (st.paid) {
            payBtn.textContent = `再次打赏 ${receipt.diff}`;
            payBtn.classList.add("is-paid");
            payBtn.disabled = false;
          } else {
            payBtn.textContent = `打赏 ${receipt.diff} 星辰`;
            payBtn.classList.remove("is-paid", "is-done");
            payBtn.disabled = false;
          }
        }
      } catch (_) {
        if (!card.isConnected) return;
        statusTextEl.textContent = "状态读取失败，点击刷新重试";
      } finally {
        if (refreshBtn) refreshBtn.classList.remove("is-spinning");
      }
    };

    refreshBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      loadStatus(true);
    });

    payBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!validAmount || payBtn.disabled) return;
      const payUrl = new URL("/stardust/payment", location.origin);
      payUrl.searchParams.set("member_id", receipt.memberId);
      payUrl.searchParams.set("ref_id", receipt.refId);
      payUrl.searchParams.set("diff", String(receipt.diff));
      payUrl.searchParams.set("onetime", String(receipt.onetime));
      payUrl.searchParams.set("description", receipt.description || "Pay with Stardust");
      payUrl.searchParams.set("callback-origin", location.origin);

      const w = 500;
      const h = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
      const popup = window.open(
        payUrl.toString(),
        "nsc_stardust_pay",
        `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
      if (popup) {
        const startedAt = Date.now();
        const timer = setInterval(() => {
          if (popup.closed || Date.now() - startedAt > 180000) {
            clearInterval(timer);
            if (card.isConnected) loadStatus(true);
          }
        }, 550);
      }
    });

    loadStatus(false);
    return card;
  }

  async function fetchVoteDetail(voteId, force = false) {
    const existing = _nsVoteCache.get(voteId);
    if (!force && existing) {
      if (existing.promise) return existing.promise;
      if (existing.data && Date.now() - existing.ts < 30000) return existing.data;
    }
    const work = (async () => {
      const json = await signedApiFetchJson(`/api/vote/info/${voteId}`, { method: "GET" });
      if (!json || !json.vote || !Array.isArray(json.vote.items)) {
        throw new Error((json && json.message) || "投票数据格式异常");
      }
      _nsVoteCache.set(voteId, { ts: Date.now(), data: json.vote });
      return json.vote;
    })();
    _nsVoteCache.set(voteId, { ts: Date.now(), promise: work });
    try {
      return await work;
    } catch (err) {
      _nsVoteCache.delete(voteId);
      throw err;
    }
  }

  function createVoteCardElement(voteId) {
    const card = document.createElement("div");
    card.className = "nsc-vote-card";
    card.dataset.voteId = String(voteId);
    card.addEventListener("click", (e) => e.stopPropagation());

    const selectedIds = new Set();
    let confirming = false;
    let submitting = false;
    let statusMsg = "";

    const renderState = (vote, loading = false, errorMsg = "") => {
      if (loading && !vote) {
        card.innerHTML = `
          <div class="nsc-vote-head">
            <div class="nsc-vote-title">正在读取投票 #${escHtml(String(voteId))}...</div>
          </div>
          <div class="nsc-vote-note">正在同步实时选项与票数</div>
        `;
        return;
      }
      if (errorMsg && !vote) {
        const postHref = state.currentPostId ? `/post-${state.currentPostId}-1` : "/";
        card.innerHTML = `
          <div class="nsc-vote-head">
            <div class="nsc-vote-title">投票 #${escHtml(String(voteId))} 加载失败</div>
            <button type="button" class="nsc-sd-refresh" title="重试">${ICONS.refresh}</button>
          </div>
          <div class="nsc-vote-note is-error">${escHtml(errorMsg)}</div>
          <div class="nsc-vote-foot">
            <button type="button" class="nsc-mini-btn nsc-vote-retry">重试加载</button>
            <a class="nsc-mini-btn" href="${postHref}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">原帖查看 ↗</a>
          </div>
        `;
        card.querySelector(".nsc-sd-refresh").addEventListener("click", () => loadVote(true));
        card.querySelector(".nsc-vote-retry").addEventListener("click", () => loadVote(true));
        return;
      }

      const items = Array.isArray(vote.items) ? vote.items : [];
      const hasVoted = items.some((it) => Boolean(it.voted));
      const hasCounts = items.some((it) => typeof it.count === "number");
      const showResults = hasVoted || hasCounts;
      const canSubmit = !vote.locked && !hasVoted && items.length > 0;
      const totalVotes = items.reduce((sum, it) => sum + (typeof it.count === "number" ? it.count : 0), 0);
      const modeText = `${vote.isPublic ? "公开投票" : "匿名投票"} · ${vote.multiple ? "多选" : "单选"}${vote.locked ? " · 已结束" : ""}`;

      card.innerHTML = `
        <div class="nsc-vote-head">
          <div class="nsc-vote-title-wrap">
            <div class="nsc-vote-title">${escHtml(vote.title || `投票 #${voteId}`)}</div>
            <div class="nsc-vote-badges">
              <span class="nsc-vote-badge">${escHtml(modeText)}</span>
              <span class="nsc-vote-id">#${escHtml(String(vote.id || voteId))}</span>
            </div>
          </div>
          <button type="button" class="nsc-sd-refresh" title="刷新投票状态">${ICONS.refresh}</button>
        </div>
        <div class="nsc-vote-body"></div>
        <div class="nsc-vote-foot"></div>
      `;
      card.querySelector(".nsc-sd-refresh").addEventListener("click", () => loadVote(true));

      const bodyEl = card.querySelector(".nsc-vote-body");
      const footEl = card.querySelector(".nsc-vote-foot");

      if (showResults) {
        items.forEach((it) => {
          const cnt = typeof it.count === "number" ? it.count : null;
          const pct = cnt !== null && totalVotes > 0 ? Math.round((cnt / totalVotes) * 100) : 0;
          const row = document.createElement("div");
          row.className = "nsc-vote-res-row" + (it.voted ? " is-mine" : "");
          row.innerHTML = `
            <div class="nsc-vote-res-top">
              <span class="nsc-vote-opt-text">${escHtml(it.text || "")}</span>
              <span class="nsc-vote-res-meta">
                ${it.voted ? `<span class="nsc-vote-mine-tag">已选</span>` : ""}
                ${cnt !== null ? `<span>${cnt} 票 (${pct}%)</span>` : ""}
              </span>
            </div>
            ${cnt !== null ? `
              <div class="nsc-vote-bar-track">
                <div class="nsc-vote-bar-fill${it.voted ? " is-mine" : ""}" style="width:${pct}%"></div>
              </div>
            ` : ""}
          `;
          bodyEl.appendChild(row);
        });
        footEl.innerHTML = `
          <span class="nsc-vote-note">
            ${hasCounts ? (vote.multiple ? `累计 ${totalVotes} 票次` : `共 ${totalVotes} 票`) : ""}
            ${hasVoted ? (hasCounts ? " · 你已参与投票" : "你已参与投票") : vote.locked ? " · 投票已截止" : ""}
          </span>
        `;
      } else {
        items.forEach((it) => {
          const itemId = Number(it.vote_item_id);
          const isSelected = selectedIds.has(itemId);
          const row = document.createElement("button");
          row.type = "button";
          row.className = "nsc-vote-opt" + (isSelected ? " is-selected" : "") + (vote.multiple ? " is-multi" : "");
          row.disabled = !canSubmit || submitting;
          row.innerHTML = `
            <span class="nsc-vote-indicator">${isSelected ? (vote.multiple ? ICONS.check : `<span class="nsc-vote-dot"></span>`) : ""}</span>
            <span class="nsc-vote-opt-text">${escHtml(it.text || "")}</span>
          `;
          row.addEventListener("click", () => {
            if (!canSubmit || submitting) return;
            confirming = false;
            statusMsg = "";
            if (vote.multiple) {
              if (selectedIds.has(itemId)) selectedIds.delete(itemId);
              else selectedIds.add(itemId);
            } else {
              selectedIds.clear();
              selectedIds.add(itemId);
            }
            renderState(vote);
          });
          bodyEl.appendChild(row);
        });

        if (confirming && canSubmit) {
          const pickedLabels = items.filter((it) => selectedIds.has(Number(it.vote_item_id))).map((it) => it.text).join("、");
          footEl.innerHTML = `
            <div class="nsc-vote-confirm-bar">
              <div class="nsc-vote-note">确认投给「${escHtml(pickedLabels)}」？${vote.isPublic ? "公开投票，" : ""}提交后不可修改。</div>
              <div class="nsc-vote-confirm-btns">
                <button type="button" class="nsc-mini-btn nsc-vote-cancel">取消</button>
                <button type="button" class="nsc-send-btn nsc-vote-do-submit">${submitting ? "提交中..." : "确认提交"}</button>
              </div>
            </div>
          `;
          footEl.querySelector(".nsc-vote-cancel").addEventListener("click", () => {
            confirming = false;
            renderState(vote);
          });
          footEl.querySelector(".nsc-vote-do-submit").addEventListener("click", async () => {
            if (submitting || selectedIds.size === 0) return;
            submitting = true;
            statusMsg = "";
            renderState(vote);
            try {
              await signedApiFetchJson("/api/vote/voteforitem", {
                method: "POST",
                bodyObj: { ids: Array.from(selectedIds) },
              });
              confirming = false;
              await loadVote(true);
            } catch (err) {
              submitting = false;
              confirming = false;
              statusMsg = err.message || "投票提交失败";
              renderState(vote);
            }
          });
        } else if (canSubmit) {
          const tip = statusMsg || (vote.isPublic ? "公开投票，选项对他人可见 · 提交后不可修改" : "提交后不可修改");
          footEl.innerHTML = `
            <span class="nsc-vote-note${statusMsg ? " is-error" : ""}">${escHtml(tip)}</span>
            <button type="button" class="nsc-send-btn nsc-vote-submit-btn"${selectedIds.size === 0 || submitting ? " disabled" : ""}>投票</button>
          `;
          footEl.querySelector(".nsc-vote-submit-btn").addEventListener("click", () => {
            if (selectedIds.size === 0 || submitting) return;
            confirming = true;
            renderState(vote);
          });
        } else {
          footEl.innerHTML = `<span class="nsc-vote-note">${vote.locked ? "投票已结束" : "当前不可投票"}</span>`;
        }
      }
    };

    const loadVote = async (force = false) => {
      renderState(null, true);
      try {
        const vote = await fetchVoteDetail(voteId, force);
        submitting = false;
        if (card.isConnected) renderState(vote);
      } catch (err) {
        submitting = false;
        if (card.isConnected) renderState(null, false, err.message || "加载失败");
      }
    };

    loadVote(false);
    return card;
  }

  function enhanceNsApps(containerEl) {
    if (!containerEl) return;

    for (const panel of Array.from(containerEl.querySelectorAll(".stardust-panel"))) {
      if (panel.dataset.nscNsappInit === "1") continue;
      const receipt = extractStardustFromNativePanel(panel);
      if (receipt) {
        const card = createStardustCardElement(receipt);
        card.dataset.nscNsappInit = "1";
        panel.replaceWith(card);
      }
    }

    for (const panel of Array.from(containerEl.querySelectorAll(".vote-panel"))) {
      if (panel.dataset.nscNsappInit === "1") continue;
      const voteId = extractVoteIdFromNativePanel(panel);
      if (voteId) {
        const card = createVoteCardElement(voteId);
        card.dataset.nscNsappInit = "1";
        panel.replaceWith(card);
      }
    }

    const replaceLinkWithCard = (linkEl, card) => {
      const parent = linkEl.parentElement;
      if (
        parent &&
        parent.tagName === "P" &&
        parent.children.length === 1 &&
        (parent.textContent || "").trim() === (linkEl.textContent || "").trim()
      ) {
        parent.replaceWith(card);
      } else {
        linkEl.replaceWith(card);
      }
    };

    for (const a of Array.from(containerEl.querySelectorAll('a[href^="nsapp://"], a[data-href^="nsapp://"]'))) {
      if (a.closest("pre, code, script, style, textarea, .nsc-sd-card, .nsc-vote-card")) continue;
      const rawUrl = a.getAttribute("data-href") || a.getAttribute("href") || "";
      const receipt = parseStardustReceiveUrl(rawUrl);
      if (receipt) {
        replaceLinkWithCard(a, createStardustCardElement(receipt));
        continue;
      }
      const voteId = parseVoteUrl(rawUrl);
      if (voteId) {
        replaceLinkWithCard(a, createVoteCardElement(voteId));
      }
    }

    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/nsapp:\/\/(?:stardust-receive|vote)\?/i.test(node.nodeValue)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (
          node.parentElement &&
          node.parentElement.closest("a, pre, code, script, style, textarea, .nsc-sd-card, .nsc-vote-card, .stardust-panel, .vote-panel")
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const tn of textNodes) {
      const text = tn.nodeValue;
      const re = /(nsapp:\/\/(?:stardust-receive|vote)\?[^\s<>"'`\u3000]+)/gi;
      let m;
      let lastIdx = 0;
      const frag = document.createDocumentFragment();
      let replacedAny = false;
      while ((m = re.exec(text)) !== null) {
        const rawMatch = m[1];
        const receipt = parseStardustReceiveUrl(rawMatch);
        const voteId = !receipt ? parseVoteUrl(rawMatch.replace(/[),.;!?。，；！？]+$/, "")) : null;
        if (!receipt && !voteId) continue;
        replacedAny = true;
        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        }
        frag.appendChild(receipt ? createStardustCardElement(receipt) : createVoteCardElement(voteId));
        lastIdx = m.index + rawMatch.length;
      }
      if (replacedAny) {
        if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        const parent = tn.parentElement;
        if (parent && parent.tagName === "P" && parent.childNodes.length === 1 && frag.childNodes.length === 1) {
          parent.replaceWith(frag);
        } else {
          tn.parentNode.replaceChild(frag, tn);
        }
      }
    }
  }

  registerBubbleEnhancer({ id: "nsapp", priority: 10, run: enhanceNsApps });
  registerBubbleEnhancer({ id: "magic-tabs", priority: 30, run: enhanceMagicTabs });
  registerBubbleEnhancer({ id: "ansi-blocks", priority: 35, run: enhanceAnsiBlocks });
  registerBubbleEnhancer({ id: "tables", priority: 38, run: enhanceTables });
  registerBubbleEnhancer({ id: "code-blocks", priority: 40, run: enhanceCodeBlocks });
  registerBubbleEnhancer({ id: "videos", priority: 45, run: enhanceVideos });
  registerBubbleEnhancer({ id: "images", priority: 50, run: processBubbleImages });

  // ==========================================================================
  // Module: 06-channels-messages.js
  // ==========================================================================
  function renderLeftNav() {
    const nav = document.getElementById("nsc-pane-nav");
    if (!nav) return;
    nav.innerHTML = "";

    const items = getOrderedChannels(false);
    let lastGroup = null;
    items.forEach((ch, idx) => {
      const grp = ch.group || "board";
      if (idx > 0 && grp !== lastGroup && (grp === "msg" || lastGroup === "msg")) {
        const div = document.createElement("div");
        div.className = "nsc-nav-divider";
        nav.appendChild(div);
      }
      lastGroup = grp;
      const btn = document.createElement("button");
      btn.type = "button";
      const grpCls = `group-${grp}`;
      btn.className = `nsc-nav-item ${grpCls}` + (state.activeChannel === ch.id ? " is-active" : "");
      const unread = getChannelUnreadCount(ch.id);
      btn.innerHTML = `
        <span class="nsc-nav-left">${ch.icon || ICONS.layers}<span>${escHtml(ch.name)}</span></span>
        ${unread > 0 ? `<span class="nsc-nav-badge">${unread > 99 ? "99+" : unread}</span>` : ""}
      `;
      btn.addEventListener("click", () => {
        if (typeof ch.onClick === "function") ch.onClick();
        else switchChannel(ch.id);
      });
      nav.appendChild(btn);
    });
  }

  let _unreadFetchSeq = 0;
  let _unreadPollerStarted = false;
  let _lastUnreadTriggerAt = 0;

  function startUnreadPoller() {
    if (_unreadPollerStarted) return;
    _unreadPollerStarted = true;
    const triggerPoll = (minGapMs) => {
      if (!state.enabled || !(state.currentUserId > 0)) return;
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - _lastUnreadTriggerAt < minGapMs) return;
      _lastUnreadTriggerAt = now;
      fetchUnreadCounts();
    };
    setInterval(() => {
      if (state.enabled && state.currentUserId > 0 && document.visibilityState === "visible") {
        _lastUnreadTriggerAt = Date.now();
        fetchUnreadCounts();
      }
    }, 45000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") triggerPoll(15000);
    });
    window.addEventListener("focus", () => {
      triggerPoll(15000);
    });
  }

  async function fetchUnreadCounts() {
    detectCurrentUser();
    if (!state.currentUserId) return;
    _lastUnreadTriggerAt = Date.now();
    const seq = ++_unreadFetchSeq;
    try {
      const resp = await fetch("/api/notification/unread-count", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        cache: "no-store",
      });
      if (!resp.ok || seq !== _unreadFetchSeq) return;
      const data = await resp.json().catch(() => null);
      if (seq !== _unreadFetchSeq) return;
      if (data && data.unreadCount) {
        const wasLoaded = state.unreadLoaded;
        const prev = {
          atMe: Number(state.unreadCounts.atMe) || 0,
          reply: Number(state.unreadCounts.reply) || 0,
          message: Number(state.unreadCounts.message) || 0,
          sysNotice: Number(state.unreadCounts.sysNotice) || 0,
          totalMsg: Number(state.totalMessageUnread) || 0,
        };
        const totalMsg = Number(data.unreadCount.message) || 0;
        state.totalMessageUnread = totalMsg;
        const sysUnread = state.sysNoticeList.loaded ? Number(state.unreadCounts.sysNotice) || 0 : 0;
        const nextCounts = {
          atMe: Number(data.unreadCount.atMe) || 0,
          reply: Number(data.unreadCount.reply) || 0,
          message: Math.max(0, totalMsg - sysUnread),
          sysNotice: sysUnread,
        };
        state.unreadCounts = nextCounts;
        state.unreadLoaded = true;
        renderLeftNav();
        syncUserCardNotifyBadge();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();

        if (wasLoaded && document.visibilityState === "visible") {
          if (nextCounts.atMe > prev.atMe) fetchNotifications("at-me", true);
          if (nextCounts.reply > prev.reply) fetchNotifications("reply-me", true);
          if (nextCounts.message > prev.message || totalMsg > prev.totalMsg) {
            fetchPmList(true);
            fetchSysNotices(true);
          } else if (nextCounts.sysNotice > prev.sysNotice) {
            fetchSysNotices(true);
          }
        }
      }
    } catch (_) {}
  }

  function bindUserCardStatLinks(userCard) {
    if (!userCard) return;
    for (const a of userCard.querySelectorAll(".user-stat a")) {
      if (a.dataset.nscHubBound === "1") continue;
      a.dataset.nscHubBound = "1";
      a.addEventListener("click", (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        const href = a.getAttribute("href") || "";
        let tab = "";
        if (href.includes("/notification")) tab = "notif";
        else if (href.includes("#discussions")) tab = "posts";
        else if (href.includes("#comments")) tab = "comments";
        else if (href.includes("#collections")) tab = "collections";
        else if (href.includes("/credit")) tab = "credit";
        else if (href.includes("/stardust")) tab = "stardust";
        else if (href.includes("/fans")) tab = "fans";
        else if (href.includes("/progress")) tab = "progress";
        if (tab && typeof openUserHubModal === "function") {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          openUserHubModal(tab);
        }
      }, true);
    }
    const signBtn = userCard.querySelector('.menu span[title="签到"]');
    if (signBtn && signBtn.dataset.nscHubBound !== "1") {
      signBtn.dataset.nscHubBound = "1";
      signBtn.addEventListener("click", (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          openUserHubModal("attendance");
        }
      }, true);
    }
    const setBtn = userCard.querySelector('.menu a[title="设置"]');
    if (setBtn && setBtn.dataset.nscHubBound !== "1") {
      setBtn.dataset.nscHubBound = "1";
      setBtn.addEventListener("click", (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          openUserHubModal("setting");
        }
      }, true);
    }
  }

  function mountNativeWidgetsIntoApp() {
    const rightUserHost = document.getElementById("nsc-right-user");
    const nativeUserCard = document.querySelector("#nsk-right-panel-container .user-card");
    if (rightUserHost && nativeUserCard && !rightUserHost.contains(nativeUserCard)) {
      rightUserHost.innerHTML = "";
      rightUserHost.appendChild(nativeUserCard);
      detectCurrentUser();
    }
    const mountedUserCard = document.querySelector("#nsc-right-user .user-card");
    if (mountedUserCard) {
      bindUserCardStatLinks(mountedUserCard);
      const menuRow = mountedUserCard.querySelector(".user-head .menu > div");
      if (menuRow && !menuRow.querySelector(".nsc-menu-mail-btn")) {
        const mailBtn = document.createElement("a");
        mailBtn.className = "nsc-menu-mail-btn";
        mailBtn.href = "https://seek.li/";
        mailBtn.target = "_blank";
        mailBtn.rel = "noopener noreferrer";
        mailBtn.title = "Seek.li 邮箱";
        mailBtn.innerHTML = ICONS.pm;
        const signSpan = menuRow.querySelector('span[title="签到"]');
        if (signSpan) menuRow.insertBefore(mailBtn, signSpan);
        else menuRow.appendChild(mailBtn);
      }
    } else if (rightUserHost && !state.currentUserId) {
      if (typeof renderUnloggedRightCard === "function") {
        renderUnloggedRightCard(rightUserHost);
      } else if (!rightUserHost.querySelector(".nsc-guest-card")) {
        const signInSrc = document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]');
        const regSrc = document.querySelector('#nsk-right-panel-container a[href*="register"], header a[href*="register"]');
        const signInHref = (signInSrc && signInSrc.getAttribute("href")) || "/signIn.html";
        const regHref = (regSrc && regSrc.getAttribute("href")) || "/register.html";
        rightUserHost.innerHTML = `
          <div class="nsc-guest-card">
            <div class="nsc-guest-head">
              <div class="nsc-guest-avatar">${ICONS.opOnly}</div>
              <div class="nsc-guest-info">
                <div class="nsc-guest-title">未登录访客</div>
                <div class="nsc-guest-desc">登录后可使用消息、好友、发帖与互动功能</div>
              </div>
            </div>
            <div class="nsc-guest-actions">
              <a class="nsc-guest-btn is-primary" href="${escHtml(signInHref)}">登录</a>
              <a class="nsc-guest-btn" href="${escHtml(regHref)}">注册</a>
            </div>
          </div>
        `;
      }
    }

    const headThemeBtn = document.querySelector("#nsk-head .color-theme-switcher");
    if (headThemeBtn && headThemeBtn.dataset.nscThemeObs !== "1") {
      headThemeBtn.dataset.nscThemeObs = "1";
      headThemeBtn.addEventListener("click", () => {
        if (Date.now() < (state._suppressThemeObsUntil || 0)) return;
        setTimeout(() => {
          if (Date.now() < (state._suppressThemeObsUntil || 0)) return;
          document.body.classList.remove("nsc-theme-dusk");
          const nextMode = document.body.classList.contains("dark-layout") ? "dark" : "light";
          state.themeMode = nextMode;
          document.body.dataset.nscTheme = nextMode;
          localStorage.setItem(LS.THEME, nextMode);
          syncThemeButtons();
        }, 40);
      });
    }

    if (state.themeMode && state.themeMode !== "auto") {
      applyThemeMode(state.themeMode);
    } else {
      syncThemeButtons();
    }
    applyPaneSkinsToDom();
    applyChatPrefsToDom();
    if (typeof renderRightTabs === "function") renderRightTabs();
    syncUserCardNotifyBadge();

    const syncPanelLink = (panelSelector, targetId, fallbackHref) => {
      const src = document.querySelector(panelSelector);
      const dst = document.getElementById(targetId);
      if (dst) dst.href = (src && src.getAttribute("href")) || fallbackHref;
    };
    syncPanelLink('#nsk-right-panel-container a[href*="ruling"]', "nsc-nf-ruling", "/ruling");
    syncPanelLink('#nsk-right-panel-container a[href*="partner"], #nsk-right-panel-container a[href*="merchant"]', "nsc-nf-partner", "/categories/promotion");
    syncPanelLink('#nsk-right-panel-container a[href*="friend"], #nsk-right-panel-container a[href*="link"]', "nsc-nf-links", "/award");
    for (const a of document.querySelectorAll("#nsk-right-panel-container a")) {
      const txt = (a.textContent || "").trim();
      const href = a.getAttribute("href") || "";
      if (!href) continue;
      if (txt.includes("管理记录") && document.getElementById("nsc-nf-ruling")) document.getElementById("nsc-nf-ruling").href = href;
      if (txt.includes("合作商家") && document.getElementById("nsc-nf-partner")) document.getElementById("nsc-nf-partner").href = href;
      if (txt.includes("友站链接") && document.getElementById("nsc-nf-links")) document.getElementById("nsc-nf-links").href = href;
      if (txt.includes("幸运抽奖") && document.getElementById("nsc-qb-lucky")) document.getElementById("nsc-qb-lucky").href = href;
      if (txt.includes("邀请好友") && document.getElementById("nsc-qb-invite")) document.getElementById("nsc-qb-invite").href = href;
    }

    if (state.activePmPeer) {
      syncComposerMode("pm");
    } else if (!state.currentPostId && !isPostPath(location.pathname)) {
      syncComposerMode("none");
    } else {
      syncComposerMode("post");
    }
    if (typeof refreshNativeFloorCountsIfNeeded === "function") {
      refreshNativeFloorCountsIfNeeded();
    }

    const rightScroll = document.getElementById("nsc-right-scroll");
    const rightHasContent = Boolean(rightScroll && rightScroll.children.length > 0);
    if (state.rightTab === "hot") {
      const hc = state.hotCache[state.hotTab];
      const hotFresh = Boolean(hc && hc.fetchedAt && Date.now() - hc.fetchedAt < 5 * 60 * 1000);
      if (hc && hc.items && !rightHasContent) renderRightBody();
      if (!hotFresh) fetchHotPosts(state.hotTab, false);
    } else if (state.rightTab === "friends" && !state.followData.loaded) {
      if (state.currentUserId > 0) fetchFansOrFollow("follow");
      else if (!rightHasContent) renderRightBody();
    } else if (state.rightTab === "fans" && !state.fansData.loaded) {
      if (state.currentUserId > 0) fetchFansOrFollow("fans");
      else if (!rightHasContent) renderRightBody();
    } else if (state.rightTab === "blacklist" && !state.blockListState.loaded) {
      if (state.currentUserId > 0) fetchServerBlockList(false, true);
      else if (!rightHasContent) renderRightBody();
    } else if (!rightHasContent) {
      renderRightBody();
    }
  }

  function restoreNativeWidgets() {
    document.body.classList.remove("nsc-theme-dusk");
    delete document.body.dataset.nscTheme;
    const rightPanel = document.getElementById("nsk-right-panel-container");
    const userCard = document.querySelector("#nsc-right-user .user-card");
    if (rightPanel && userCard) {
      const legacyThemeBtn = userCard.querySelector('a[title="切换主题模式"][data-nsc-theme-fixed="1"]');
      if (legacyThemeBtn) {
        legacyThemeBtn.removeAttribute("data-nsc-theme-fixed");
        legacyThemeBtn.innerHTML = "";
      }
      rightPanel.insertBefore(userCard, rightPanel.firstChild);
    }
    const npBd = document.getElementById("nsc-newpost-backdrop");
    if (npBd && typeof npBd._nscCloseNp === "function") npBd._nscCloseNp();
    const commentContainer = document.querySelector("#nsk-frame .comment-container");
    const nativeEditor = document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor), #nsc-np-editor-host .md-editor:not(.nsc-unified-editor)");
    if (commentContainer && nativeEditor) {
      const submitBtn = nativeEditor.querySelector("button.submit.btn");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "发布评论";
      }
      nativeEditor.style.display = "block";
      commentContainer.appendChild(nativeEditor);
    }
  }

  let _tempNativeSwitchHooked = false;
  function ensureTempNativeModeSwitchHook() {
    if (_tempNativeSwitchHooked) return;
    _tempNativeSwitchHooked = true;
    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("#nsc-mode-switch-btn") : null;
      if (!btn) return;
      if (sessionStorage.getItem("nsc_temp_native_pid") && isPostPath(location.pathname)) {
        sessionStorage.removeItem("nsc_temp_native_pid");
        if (state.enabled) state.enabled = false;
      }
    }, true);
  }

  function toggleAppMode(enable) {
    ensureTempNativeModeSwitchHook();
    if (!isPostPath(location.pathname)) {
      sessionStorage.removeItem("nsc_temp_native_pid");
    }
    const isTempNativePost = Boolean(sessionStorage.getItem("nsc_temp_native_pid") && isPostPath(location.pathname));
    const canShowApp = enable && isForumBrowseRoute() && !isTempNativePost;
    const wasActive = document.body.classList.contains("nsc-app-active");
    document.body.classList.toggle("nsc-app-active", canShowApp);
    document.documentElement.classList.remove("nsc-prehide");

    if (canShowApp) {
      const firstInit = !state.shellBuilt;
      buildShellIfNeeded();
      detectCurrentUser();
      if (typeof hydrateReadMapFromIdb === "function") {
        Promise.resolve(hydrateReadMapFromIdb()).then(() => {
          if (document.body.classList.contains("nsc-app-active") && (state.activeChannel === "history" || state.readFilterMode === "read" || state.channelData[state.activeChannel])) {
            renderTopicList();
          }
        }).catch(() => {});
      }
      mountNativeWidgetsIntoApp();
      startUnreadPoller();
      if (firstInit || !wasActive) {
        switchChannel("home", false);
        if (state.currentUserId > 0) {
          fetchUnreadCounts().then(() => {
            if (state.totalMessageUnread > 0 && !state.sysNoticeList.loaded) {
              setTimeout(() => fetchSysNotices(true), 400);
            }
          });
          setTimeout(() => fetchServerBlockList(true, false), 900);
          setTimeout(() => {
            if (typeof maybeRunAutoCheckin === "function") maybeRunAutoCheckin();
          }, 1600);
        }
        if (firstInit) {
          setTimeout(() => {
            if (typeof checkSeekChatUpdate === "function") checkSeekChatUpdate(false);
          }, 5000);
        }
      }

      if (isPostPath(location.pathname)) {
        const pid = getPostIdFromPath(location.pathname);
        state.nativePostId = pid;
        if (!state.activePmPeer && (!state.currentPostId || (firstInit && state.currentPostId === pid))) {
          renderPostDocument(document, location.pathname, true);
        } else if (state.currentPostId === pid && typeof refreshNativeFloorCountsIfNeeded === "function") {
          refreshNativeFloorCountsIfNeeded();
        }
      }
    } else {
      restoreNativeWidgets();
    }
  }

  const HOME_SWR_KEY = "nsc_v7_home_swr";
  function saveHomeSwrSnapshot(items) {
    if (!Array.isArray(items) || items.length === 0 || state.sortMode !== "reply") return;
    try {
      sessionStorage.setItem(HOME_SWR_KEY, JSON.stringify({ ts: Date.now(), items: items.slice(0, 30) }));
    } catch (_) {}
  }

  function loadHomeSwrSnapshot() {
    if (state.sortMode !== "reply") return null;
    try {
      const raw = sessionStorage.getItem(HOME_SWR_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && Array.isArray(obj.items) && obj.items.length > 0) return obj;
    } catch (_) {}
    return null;
  }

  function switchChannel(channelId, forceRefresh = false) {
    if (channelId !== "history") {
      state.lastBrowseChannel = channelId;
    }
    if (state.activeChannel !== channelId) {
      state.readFilterMode = "all";
    }
    state.activeChannel = channelId;
    localStorage.setItem(LS.ACTIVE_CHANNEL, channelId);
    renderLeftNav();
    renderListToolbar();

    const topicScroll = document.getElementById("nsc-topic-scroll");
    if (topicScroll) topicScroll.scrollTop = 0;

    const ch = CHANNELS.find((c) => c.id === channelId) || CHANNELS[0];
    const titleEl = document.getElementById("nsc-channel-title");
    if (titleEl) titleEl.textContent = ch.name;

    if (channelId === "history") {
      renderTopicList();
      return;
    }

    if (channelId === "at-me" || channelId === "reply-me") {
      const st = state.notifData[channelId];
      const countKey = channelId === "at-me" ? "atMe" : "reply";
      const markInflight = state._markingNotif[channelId];
      const syncThenCheck = async () => {
        if (markInflight) {
          try { await markInflight; } catch (_) {}
        }
        await fetchUnreadCounts();
        const srvCnt = Number(state.unreadCounts[countKey]) || 0;
        const localCnt = st.items.filter((x) => !x.viewed).length;
        if (forceRefresh || !st.loaded || (srvCnt > 0 && localCnt === 0)) {
          fetchNotifications(channelId);
        }
      };
      if (forceRefresh || !st.loaded) fetchNotifications(channelId);
      else renderTopicList();
      syncThenCheck();
      return;
    }

    if (channelId === "pm") {
      fetchUnreadCounts();
      if (forceRefresh || !state.pmList.loaded) fetchPmList();
      else renderTopicList();
      return;
    }

    if (channelId === "sys-notice") {
      fetchUnreadCounts();
      if (forceRefresh || !state.sysNoticeList.loaded) {
        fetchSysNotices(false);
      } else {
        renderTopicList();
        setTimeout(() => enrichSysNoticeTitles(), 120);
      }
      return;
    }

    if (channelId === "home" && !forceRefresh && !state.channelData.home && !isPostPath(location.pathname) && document.querySelector(".post-list-item")) {
      const parsed = parsePostListFromDoc(document);
      state.channelData.home = {
        items: parsed,
        page: 1,
        loading: false,
        error: null,
      };
      saveHomeSwrSnapshot(parsed);
      renderLeftNav();
      renderTopicList();
      return;
    }

    if (channelId === "home" && !forceRefresh && !state.channelData.home) {
      const snap = loadHomeSwrSnapshot();
      if (snap) {
        state.channelData.home = {
          items: snap.items,
          page: 1,
          loading: false,
          error: null,
        };
        renderLeftNav();
        renderTopicList();
        if (Date.now() - snap.ts >= 60 * 1000) {
          fetchChannelData("home", 1, true, true);
        }
        return;
      }
    }

    if (forceRefresh || !state.channelData[channelId]) {
      fetchChannelData(channelId, 1, true, false);
    } else {
      renderTopicList();
    }
  }

  async function fetchNotifications(kind, silent = false) {
    const store = state.notifData[kind];
    if (!store || store.loading) return;
    store.loading = true;
    store.error = null;
    if (!silent && state.activeChannel === kind) renderTopicList();

    const endpointBase = kind === "at-me" ? "/api/notification/at-me/list" : "/api/notification/reply-to-me/list";
    const countKey = kind === "at-me" ? "atMe" : "reply";
    if (!state.unreadLoaded) {
      await fetchUnreadCounts();
    }
    const mapItems = (raw) =>
      raw.map((it) => {
        const uid = String(it.commenter_id || it.member_id || it.uid || "");
        const postId = String(it.post_id || it.postId || "");
        const floorId = Number(it.floor_id ?? it.floorId ?? it.floor_index ?? it.floorIndex ?? it.floor ?? 0) || 0;
        const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
        const rawId = Number(
          it.id || it.notification_id || it.notify_id || it.nid || it.msg_id || it.reply_id || it.comment_id || it.commentId || 0
        ) || 0;
        const srvViewed = it.viewed === 1 || it.viewed === "1" || it.viewed === true || it.viewed === "true";
        const localKey = `${kind}:${rawId}:${postId}:${floorId}`;
        if (srvViewed && state.readNotifs[localKey]) {
          delete state.readNotifs[localKey];
        }
        return {
          id: rawId,
          commentId: Number(it.comment_id || it.commentId || 0) || 0,
          postId,
          floorId,
          localKey,
          url: `/post-${postId}-${pageIndex}`,
          title: it.title || `帖子 #${postId}`,
          author: it.commenter_name || it.member_name || "Seeker",
          uid,
          avatar: uid ? `/avatar/${uid}.png` : "",
          timeText: formatChineseTime("", it.created_at, ""),
          viewed: srvViewed || Boolean(state.readNotifs[localKey]),
          serverViewed: srvViewed,
        };
      });

    try {
      const merged = [];
      const seenKeys = new Set();
      for (let page = 1; page <= 8; page++) {
        const resp = await fetch(`${endpointBase}${page > 1 ? `?page=${page}` : ""}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
        });
        if (!resp.ok) {
          if (page === 1) throw new Error(`HTTP ${resp.status}`);
          break;
        }
        const json = await resp.json();
        const raw = Array.isArray(json.data) ? json.data : Array.isArray(json.notifications) ? json.notifications : [];
        if (raw.length === 0) break;
        const pageItems = mapItems(raw);
        let added = 0;
        for (const it of pageItems) {
          const k = `${it.id}:${it.postId}:${it.floorId}`;
          if (!seenKeys.has(k)) {
            seenKeys.add(k);
            merged.push(it);
            added++;
          }
        }
        const localUnread = merged.filter((x) => !x.viewed).length;
        const serverUnread = Number(state.unreadCounts[countKey]) || 0;
        if (added === 0 || serverUnread === 0 || localUnread >= serverUnread || raw.length < 20) break;
      }
      store.items = merged;
      store.loaded = true;
    } catch (err) {
      store.error = err.message;
    } finally {
      store.loading = false;
      if (state.activeChannel === kind) renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    }
  }

  async function readServerUnreadCountFor(countKey) {
    try {
      const resp = await fetch("/api/notification/unread-count", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        cache: "no-store",
      });
      if (!resp.ok) return null;
      const data = await resp.json().catch(() => null);
      if (data && data.unreadCount) {
        return Number(data.unreadCount[countKey]) || 0;
      }
    } catch (_) {}
    return null;
  }

  async function markNotificationViewed(kind, itemOrId, all = false) {
    const api = kind === "at-me" ? "/api/notification/at-me/markViewed" : "/api/notification/reply-to-me/markViewed";
    const countKey = kind === "at-me" ? "atMe" : "reply";
    const store = state.notifData[kind];
    const item = typeof itemOrId === "object" && itemOrId !== null ? itemOrId : null;
    const numId = item ? (Number(item.id) || 0) : (Number(itemOrId) || 0);
    const postIdNum = item ? (Number(item.postId) || 0) : 0;
    const floorIdNum = item ? (Number(item.floorId) || 0) : 0;
    const commentIdNum = item ? (Number(item.commentId) || 0) : 0;

    if (store) {
      if (all) {
        store.items.forEach((x) => {
          x.viewed = true;
          if (x.localKey) delete state.readNotifs[x.localKey];
        });
        saveJson(LS.READ_NOTIFS, state.readNotifs);
        state.unreadCounts[countKey] = 0;
      } else {
        const hit = item || (numId > 0 ? store.items.find((x) => x.id === numId) : null);
        if (hit && !hit.viewed) {
          hit.viewed = true;
          if (hit.localKey) {
            state.readNotifs[hit.localKey] = Date.now();
            const rk = Object.keys(state.readNotifs);
            if (rk.length > 300) {
              rk.sort((a, b) => state.readNotifs[a] - state.readNotifs[b]).slice(0, rk.length - 200).forEach((k) => delete state.readNotifs[k]);
            }
            saveJson(LS.READ_NOTIFS, state.readNotifs);
          }
          state.unreadCounts[countKey] = Math.max(0, (Number(state.unreadCounts[countKey]) || 0) - 1);
        }
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (state.activeChannel === kind) renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    }

    const workPromise = (async () => {
      try {
        const serverBefore = await readServerUnreadCountFor(countKey);
        const beforeCount = serverBefore !== null ? serverBefore : (Number(state.unreadCounts[countKey]) || 0);
        let ok = false;

        if (all) {
          const attempts = [
            () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: "{}" }),
            () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }),
            () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ all: true }) }),
            () => fetch(`${api}?all=true`, { method: "GET", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }),
          ];
          for (const run of attempts) {
            try {
              const resp = await run();
              const resJson = await resp.json().catch(() => null);
              if (!resp.ok || (resJson && resJson.success === false)) continue;
              const after = await readServerUnreadCountFor(countKey);
              if (after === 0 || after === null) {
                ok = true;
                break;
              }
            } catch (_) {}
          }
        } else {
          const strategyKey = `nsc_v7_mv_strategy_${kind}`;
          const candidates = [];
          if (numId > 0) {
            if (kind === "at-me") {
              candidates.push({ name: "atMeArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ atMe: [numId] }) }) });
              candidates.push({ name: "atMesArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ atMes: [numId] }) }) });
            } else {
              candidates.push({ name: "replyToMeArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ replyToMe: [numId] }) }) });
              candidates.push({ name: "replyArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ reply: [numId] }) }) });
              candidates.push({ name: "repliesArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ replies: [numId] }) }) });
            }
            candidates.push({ name: "notificationsArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ notifications: [numId] }) }) });
            candidates.push({ name: "idListArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ idList: [numId] }) }) });
            candidates.push({ name: "idsArr", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ ids: [numId] }) }) });
            candidates.push({ name: "idScalar", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ id: numId }) }) });
            candidates.push({ name: "idQueryPost", run: () => fetch(`${api}?id=${numId}`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders() }) });
            candidates.push({ name: "idQueryGet", run: () => fetch(`${api}?id=${numId}`, { method: "GET", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }) });
          }
          if (commentIdNum > 0 && commentIdNum !== numId) {
            candidates.push({ name: "commentId", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ commentId: commentIdNum }) }) });
          }
          if (postIdNum > 0) {
            candidates.push({ name: "postFloorCamel", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ postId: postIdNum, floorId: floorIdNum }) }) });
            candidates.push({ name: "postFloorSnake", run: () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ post_id: postIdNum, floor_id: floorIdNum }) }) });
            candidates.push({ name: "postFloorQuery", run: () => fetch(`${api}?postId=${postIdNum}&floorId=${floorIdNum}`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders() }) });
          }

          const cachedName = localStorage.getItem(strategyKey) || "";
          if (cachedName) {
            const hitCand = candidates.find((c) => c.name === cachedName);
            if (hitCand) {
              try {
                const resp = await hitCand.run();
                const resJson = await resp.json().catch(() => null);
                if (resp.ok && (!resJson || resJson.success !== false) && beforeCount > 0) {
                  const after = await readServerUnreadCountFor(countKey);
                  if (after !== null && after < beforeCount) {
                    ok = true;
                  } else {
                    localStorage.removeItem(strategyKey);
                  }
                } else {
                  localStorage.removeItem(strategyKey);
                }
              } catch (_) {
                localStorage.removeItem(strategyKey);
              }
            }
          }

          if (!ok && beforeCount > 0) {
            for (const cand of candidates) {
              if (cand.name === cachedName) continue;
              try {
                const resp = await cand.run();
                const resJson = await resp.json().catch(() => null);
                if (!resp.ok || (resJson && resJson.success === false)) continue;
                const after = await readServerUnreadCountFor(countKey);
                if (after !== null && after < beforeCount) {
                  localStorage.setItem(strategyKey, cand.name);
                  ok = true;
                  break;
                }
              } catch (_) {}
            }
          }
        }

        if (!ok && !all && store) {
          const allLocallyRead = store.items.every((x) => x.viewed);
          if (allLocallyRead && beforeCount > 0 && beforeCount <= store.items.length) {
            const attempts = [
              () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: "{}" }),
              () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }),
            ];
            for (const run of attempts) {
              try {
                const r = await run();
                if (r && r.ok) {
                  const after = await readServerUnreadCountFor(countKey);
                  if (after === 0) { ok = true; break; }
                }
              } catch (_) {}
            }
          }
        }

        await fetchUnreadCounts();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      } catch (_) {}
    })();

    state._markingNotif[kind] = workPromise;
    await workPromise;
    if (state._markingNotif[kind] === workPromise) delete state._markingNotif[kind];
  }

  async function fetchPmList(silent = false) {
    if (state.pmList.loading) return;
    state.pmList.loading = true;
    state.pmList.error = null;
    if (!silent && state.activeChannel === "pm") renderTopicList();

    detectCurrentUser();
    try {
      const resp = await fetch("/api/notification/message/list?page=1", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
      const myId = state.currentUserId;
      const map = new Map();
      for (const r of rows) {
        const sid = Number(r.sender_id);
        const rid = Number(r.receiver_id);
        const peerId = myId && sid === myId ? rid : myId && rid === myId ? sid : sid || rid;
        if (!peerId || peerId === 5230 || (myId && peerId === myId)) continue;
        const peerName = (sid === peerId ? r.sender_name : r.receiver_name) || `用户 ${peerId}`;
        if (String(peerName).trim() === "系统通知") continue;
        const isUnread = (!myId || rid === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0");
        const prev = map.get(peerId);
        const ts = new Date(r.created_at || 0).getTime() || 0;
        if (!prev || ts >= prev.ts) {
          map.set(peerId, {
            uid: String(peerId),
            name: String(peerName).trim(),
            avatar: `/avatar/${peerId}.png`,
            content: String(r.content || ""),
            timeText: formatChineseTime("", r.created_at, ""),
            ts,
            unread: isUnread || (prev ? prev.unread : false),
          });
        }
      }
      state.pmList.items = Array.from(map.values()).sort((a, b) => b.ts - a.ts);
      state.pmList.loaded = true;
    } catch (err) {
      state.pmList.error = err.message;
    } finally {
      state.pmList.loading = false;
      if (state.activeChannel === "pm") renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    }
  }

  function clearPostRoomState() {
    state.currentRoom = null;
    state.loadedPages.clear();
    state.loadingNextPage = false;
    state.loadingPrevPage = false;
    state.currentPostId = null;
    state.currentPostUrl = null;
    state.opAuthor = "";
    state.members = [];
  }

  function updateTopicListSelection(postId) {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    if (!scrollEl) return;
    const pid = String(postId || "");
    for (const row of scrollEl.querySelectorAll(".nsc-topic-item")) {
      const rpid = row.dataset.postId || "";
      const isSel = Boolean(pid && rpid === pid);
      row.classList.toggle("is-selected", isSel);
      if (isSel) {
        row.classList.add("is-read");
        const dot = row.querySelector(".nsc-badge-dot, .nsc-badge-delta");
        if (dot) {
          const readSpan = document.createElement("span");
          readSpan.className = "nsc-badge-read";
          readSpan.textContent = "已读";
          dot.replaceWith(readSpan);
        }
      }
    }
  }

  async function openPmConversation(peer, { silent = false } = {}) {
    if (!peer || !peer.uid) return;
    detectCurrentUser();
    const reqSeq = ++state.chatViewSeq;
    const peerUid = String(peer.uid);
    const samePeer = Boolean(state.activePmPeer && state.activePmPeer.uid === peerUid);
    clearPostRoomState();
    state.activePmPeer = {
      uid: peerUid,
      name: peer.name || peer.author || `用户 ${peerUid}`,
      avatar: peer.avatar || `/avatar/${peerUid}.png`,
    };
    if (!silent) renderTopicList();
    syncComposerMode("pm");

    const titleEl = document.getElementById("nsc-chat-title");
    const subEl = document.getElementById("nsc-chat-subtitle");
    const actionsEl = document.getElementById("nsc-chat-actions");
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!silent || !samePeer) {
      if (titleEl) {
        titleEl.textContent = `私信：${state.activePmPeer.name}`;
        titleEl.classList.remove("is-copyable");
        titleEl.removeAttribute("title");
      }
      const copyTipEl = document.getElementById("nsc-chat-copy-tip");
      if (copyTipEl) copyTipEl.classList.remove("is-show");
      if (subEl) subEl.innerHTML = `<span>UID: ${escHtml(state.activePmPeer.uid)}</span><span>与 ${escHtml(state.activePmPeer.name)} 的站内对话</span>`;
      if (actionsEl) {
        actionsEl.innerHTML = "";
        const refBtn = document.createElement("button");
        refBtn.type = "button";
        refBtn.className = "nsc-pill-btn";
        refBtn.textContent = "刷新记录";
        refBtn.addEventListener("click", () => {
          if (state.activePmPeer) openPmConversation(state.activePmPeer);
        });
        const profBtn = document.createElement("button");
        profBtn.type = "button";
        profBtn.className = "nsc-pill-btn";
        profBtn.textContent = "TA的名片";
        profBtn.addEventListener("click", () => {
          if (state.activePmPeer) openUserProfileModal(state.activePmPeer);
        });
        actionsEl.appendChild(refBtn);
        actionsEl.appendChild(profBtn);
      }
      if (msgsEl) {
        if (msgsEl.children.length > 0) msgsEl.classList.add("is-switching");
        else msgsEl.innerHTML = `<div class="nsc-empty-state">正在读取私信聊天记录...</div>`;
      }
    }

    try {
      const json = await apiGetJson(`/api/notification/message/with/${peerUid}`);
      if (reqSeq !== state.chatViewSeq || !state.activePmPeer || state.activePmPeer.uid !== peerUid) return;
      if (json.talkTo && json.talkTo.member_name) {
        state.activePmPeer.name = json.talkTo.member_name;
        if (titleEl) titleEl.textContent = `私信：${state.activePmPeer.name}`;
      }
      const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
      rows.sort((a, b) => (new Date(a.created_at).getTime() || 0) - (new Date(b.created_at).getTime() || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));
      state.pmMessages = rows;
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderPmMessages(silent && samePeer);

      const myId = state.currentUserId;
      const unreadIds = rows
        .filter((r) => (!myId || Number(r.receiver_id) === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0") && r.id)
        .map((r) => Number(r.id));
      if (unreadIds.length > 0) {
        fetch("/api/notification/message/markViewed", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ messages: unreadIds }),
        }).then(() => {
          const hit = state.pmList.items.find((x) => x.uid === peerUid);
          if (hit) hit.unread = false;
          fetchUnreadCounts();
          if (state.activeChannel === "pm") renderTopicList();
        }).catch(() => {});
      }
    } catch (err) {
      if (reqSeq !== state.chatViewSeq || !state.activePmPeer || state.activePmPeer.uid !== peerUid) return;
      if (msgsEl) {
        msgsEl.classList.remove("is-switching");
        if (!silent) msgsEl.innerHTML = `<div class="nsc-empty-state">读取私信失败：${escHtml(err.message)}</div>`;
      }
    }
  }

  function createPmMessageNode(m, peer, myId) {
    const isMine = myId ? Number(m.sender_id) === myId : Number(m.sender_id) !== Number(peer.uid);
    const wrap = document.createElement("div");
    wrap.className = "nsc-msg" + (isMine ? " is-self" : "");
    if (m.id) wrap.dataset.pmId = String(m.id);
    const av = isMine ? (myId ? `/avatar/${myId}.png` : "/static/image/favicon/android-chrome-192x192.png") : peer.avatar;
    const nm = isMine ? (state.currentUser || "我") : peer.name;
    const tm = formatChineseTime("", m.created_at, "");
    wrap.innerHTML = `
      <div class="nsc-avatar-col">
        <button type="button" class="nsc-avatar-btn"><img src="${av}" loading="lazy" decoding="async" alt="" /></button>
      </div>
      <div class="nsc-msg-main">
        <div class="nsc-msg-meta">
          <button type="button" class="nsc-msg-author"></button>
          ${tm ? `<span>${tm}</span>` : ""}
        </div>
        <div class="nsc-bubble-row">
          <div class="nsc-bubble">${renderSimpleMarkdown(m.content || "")}</div>
        </div>
      </div>
    `;
    wrap.querySelector(".nsc-msg-author").textContent = nm;
    wrap.querySelector(".nsc-avatar-btn").addEventListener("click", () => {
      if (!isMine) openUserProfileModal(peer);
    });
    const pmBubble = wrap.querySelector(".nsc-bubble");
    if (pmBubble) {
      runBubbleEnhancers(pmBubble, { isPm: true });
    }
    return wrap;
  }

  function renderPmMessages(incremental = false) {
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl || !state.activePmPeer) return;
    if (state.pmMessages.length === 0) {
      msgsEl.innerHTML = `<div class="nsc-empty-state">暂无私信记录，发一条消息开始对话吧</div>`;
      return;
    }
    const myId = state.currentUserId;
    const peer = state.activePmPeer;
    if (incremental && msgsEl.querySelector(".nsc-msg[data-pm-id]")) {
      const existingIds = new Set(
        Array.from(msgsEl.querySelectorAll(".nsc-msg[data-pm-id]")).map((el) => el.dataset.pmId)
      );
      let appended = false;
      for (const m of state.pmMessages) {
        if (m.id && existingIds.has(String(m.id))) continue;
        msgsEl.appendChild(createPmMessageNode(m, peer, myId));
        appended = true;
      }
      if (appended) msgsEl.scrollTop = msgsEl.scrollHeight;
      return;
    }
    msgsEl.innerHTML = "";
    for (const m of state.pmMessages) {
      msgsEl.appendChild(createPmMessageNode(m, peer, myId));
    }
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function resolveKnownPostTitle(postId) {
    if (!postId) return "";
    const pid = String(postId);
    if (state.postTitleCache[pid]) return state.postTitleCache[pid];
    if (state.readMap[pid] && state.readMap[pid].title) return state.readMap[pid].title;
    for (const ch of Object.values(state.channelData)) {
      const hit = ch && ch.items && ch.items.find((x) => x.postId === pid && x.title);
      if (hit) return hit.title;
    }
    for (const h of Object.values(state.hotCache)) {
      const hit = h && h.items && h.items.find((x) => x.postId === pid && x.title);
      if (hit) return hit.title;
    }
    return "";
  }

  function formatSysNoticeHtml(rawContent) {
    const src = String(rawContent || "").trim();
    const tokenRe = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)|((?:https?:\/\/(?:www\.)?nodeseek\.com)?\/(?:post-\d+(?:-\d+)?(?:#\d+)?|space\/\d+))/g;

    let userInfo = null;
    let firstPost = null;
    let plain = "";
    let last = 0;
    let m;

    while ((m = tokenRe.exec(src)) !== null) {
      plain += src.slice(last, m.index);
      const rawLabel = (m[1] || m[3] || "").trim();
      const url = (m[2] || m[3] || "").trim();
      const spaceMatch = url.match(/\/space\/(\d+)/);
      const postMatch = url.match(/\/post-(\d+)(?:-(\d+))?(?:#(\d+))?/);

      if (spaceMatch) {
        if (!userInfo) userInfo = { uid: spaceMatch[1], name: rawLabel };
        plain += rawLabel;
      } else if (postMatch) {
        const pid = postMatch[1];
        const postHref = `/post-${pid}-${postMatch[2] || 1}`;
        const isGeneric = /^(?:新的帖子|新帖子|帖子|评论|点击查看|https?:\/\/|\/post-)/.test(rawLabel);
        const cleanRawTitle = rawLabel.replace(/^[#『《\s]+|[』》\s]+$/g, "").trim();
        const resolvedTitle = isGeneric ? resolveKnownPostTitle(pid) : cleanRawTitle;
        if (!firstPost) {
          firstPost = {
            postId: pid,
            url: postHref,
            title: resolvedTitle || (isGeneric ? `帖子 #${pid}` : cleanRawTitle),
            needsTitle: !resolvedTitle && isGeneric,
            targetFloor: postMatch[3] || "",
          };
        }
        plain += isGeneric ? rawLabel : cleanRawTitle;
      } else {
        plain += rawLabel;
      }
      last = tokenRe.lastIndex;
    }
    plain += src.slice(last);

    const makeUserHtml = (name, uid) =>
      uid
        ? `<span class="nsc-sn-user" data-uid="${escHtml(uid)}">${escHtml(name)}</span>`
        : `<span class="nsc-sn-user">${escHtml(name)}</span>`;
    const makePostHtml = (post) =>
      `<a class="nsc-sn-post" href="${escHtml(post.url)}" data-pid="${escHtml(post.postId)}">${escHtml(post.title)}</a>`;

    // 模板 1：关注的人发了新帖
    if (/新的帖子|发布了?一篇新/.test(src)) {
      let uname = userInfo ? userInfo.name : "";
      if (!uname) {
        const um = plain.match(/(?:[您你]关注的用户\s*)?([^\s，,:：]+)\s*发布了/);
        if (um) uname = um[1];
      }
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = uname || "Seeker";
      const actorAvatar = actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png";
      const userPart = uname ? makeUserHtml(uname, actorUid) : "";
      const hasResolvedTitle = firstPost && !firstPost.needsTitle;
      const html = hasResolvedTitle
        ? `${userPart} 发布 ${makePostHtml(firstPost)}`
        : `${userPart} 发布了新帖`;
      return {
        html: html.trim(),
        firstPost,
        tag: { label: "新帖", cls: "nsc-sn-kw-post" },
        actorUid,
        actorName,
        actorAvatar,
        categoryKey: "post",
        postTitle: firstPost ? firstPost.title : "",
        postId: firstPost ? firstPost.postId : "",
        floorId: firstPost ? firstPost.targetFloor : "",
        summaryText: firstPost ? firstPost.title : "发布了新帖",
      };
    }

    // 模板 2：投喂鸡腿 / 星辰点赞（评论或帖子）
    const isChicken = /投喂鸡腿/.test(src);
    const isStarLike = /星辰点赞/.test(src);
    if (isChicken || isStarLike) {
      const tag = isChicken
        ? { label: "🍗 鸡腿", cls: "nsc-sn-kw-reward" }
        : { label: "⭐ 点赞", cls: "nsc-sn-kw-comment" };
      let uname = userInfo ? userInfo.name : "";
      if (!uname) {
        const um = plain.match(/被用户\s*([^\s，。]+)\s*(?:投喂鸡腿|星辰点赞)/);
        if (um) uname = um[1];
      }
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = uname || "Seeker";
      const actorAvatar = actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png";
      const categoryKey = isChicken ? "reward" : "upvote";
      const userPart = uname ? makeUserHtml(uname, actorUid) : "";
      const isCommentTarget = /您的\s*评论\s*被用户/.test(plain);
      const summaryText = firstPost
        ? firstPost.title
        : (isCommentTarget ? (isChicken ? "投喂了你的评论" : "赞了你的评论") : (isChicken ? "投喂了鸡腿" : "点赞了你"));
      if (isCommentTarget && !firstPost) {
        const verb = isChicken ? "投喂了评论" : "赞了评论";
        return {
          html: `${userPart} ${verb}`.trim(),
          firstPost,
          tag,
          actorUid,
          actorName,
          actorAvatar,
          categoryKey,
          postTitle: "",
          postId: "",
          floorId: "",
          summaryText,
        };
      }
      if (firstPost) {
        return {
          html: `${userPart} · ${makePostHtml(firstPost)}`.trim(),
          firstPost,
          tag,
          actorUid,
          actorName,
          actorAvatar,
          categoryKey,
          postTitle: firstPost.title,
          postId: firstPost.postId,
          floorId: firstPost.targetFloor,
          summaryText,
        };
      }
      return {
        html: `${userPart} ${isChicken ? "投喂了鸡腿" : "点赞了你"}`.trim(),
        firstPost,
        tag,
        actorUid,
        actorName,
        actorAvatar,
        categoryKey,
        postTitle: "",
        postId: "",
        floorId: "",
        summaryText,
      };
    }

    // 模板 3：管理扣分 / 违规警告
    if (/警告|封禁|禁言|违规|删除|-\d+\s*鸡腿/.test(src)) {
      let clean = plain
        .replace(/您的帖子『#?\s*/g, "")
        .replace(/』\s*/g, " ")
        .replace(/详细信息\s*$/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const summaryText = clean;
      if (firstPost && firstPost.title && clean.includes(firstPost.title)) {
        clean = escHtml(clean).replace(escHtml(firstPost.title), makePostHtml(firstPost));
      } else {
        clean = escHtml(clean);
      }
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = (userInfo && userInfo.name) || "系统通知";
      return {
        html: clean,
        firstPost,
        tag: { label: "⚠️ 管理", cls: "nsc-sn-kw-warn" },
        actorUid,
        actorName,
        actorAvatar: actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png",
        categoryKey: "other",
        postTitle: firstPost ? firstPost.title : "",
        postId: firstPost ? firstPost.postId : "",
        floorId: firstPost ? firstPost.targetFloor : "",
        summaryText,
      };
    }

    // 模板 4：其他通用通知
    let clean = plain
      .replace(/您的帖子『#?\s*/g, "")
      .replace(/』\s*/g, " ")
      .replace(/[您你]关注的用户\s*/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const summaryText = clean;
    let html = escHtml(clean);
    if (userInfo && userInfo.name) {
      html = html.replace(escHtml(userInfo.name), makeUserHtml(userInfo.name, userInfo.uid));
    }
    if (firstPost && firstPost.title && !firstPost.needsTitle) {
      html = html.replace(escHtml(firstPost.title), makePostHtml(firstPost));
    }
    const actorUid = userInfo ? userInfo.uid : "";
    const actorName = (userInfo && userInfo.name) || "系统通知";
    return {
      html,
      firstPost,
      tag: { label: "通知", cls: "nsc-sn-user" },
      actorUid,
      actorName,
      actorAvatar: actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png",
      categoryKey: "other",
      postTitle: firstPost ? firstPost.title : "",
      postId: firstPost ? firstPost.postId : "",
      floorId: firstPost ? firstPost.targetFloor : "",
      summaryText,
    };
  }

  let _snTitleQueueRunning = false;
  async function enrichSysNoticeTitles() {
    if (_snTitleQueueRunning) return;
    const targets = state.sysNoticeList.items
      .filter((it) => it.firstPost && it.firstPost.needsTitle && it.firstPost.postId && !resolveKnownPostTitle(it.firstPost.postId))
      .slice(0, 35);
    if (targets.length === 0) return;
    _snTitleQueueRunning = true;
    try {
      const seenPids = new Set();
      let resolvedBatch = 0;
      for (const it of targets) {
        if (state.activeChannel !== "sys-notice") break;
        const pid = it.firstPost.postId;
        if (seenPids.has(pid)) continue;
        seenPids.add(pid);
        try {
          const resp = await fetch(`/post-${pid}-1`, { credentials: "include" });
          if (resp.ok) {
            const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            const h1 = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
            const title = (h1 ? h1.textContent.trim() : (doc.title || "").replace(/\s*-\s*NodeSeek.*$/i, "").trim());
            if (title) {
              state.postTitleCache[pid] = title;
              for (const item of state.sysNoticeList.items) {
                if (item.firstPost && item.firstPost.postId === pid) {
                  const reParsed = formatSysNoticeHtml(item.content);
                  item.html = reParsed.html;
                  item.firstPost = reParsed.firstPost;
                  item.tag = reParsed.tag;
                  item.actorUid = reParsed.actorUid;
                  item.actorName = reParsed.actorName;
                  item.actorAvatar = reParsed.actorAvatar;
                  item.categoryKey = reParsed.categoryKey;
                  item.postTitle = reParsed.postTitle;
                  item.postId = reParsed.postId;
                  item.floorId = reParsed.floorId;
                  item.summaryText = reParsed.summaryText;
                }
              }
              resolvedBatch++;
              if (resolvedBatch % 5 === 0 && state.activeChannel === "sys-notice") {
                renderTopicList();
              }
            }
          }
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 260));
      }
      if (resolvedBatch > 0) {
        const ptKeys = Object.keys(state.postTitleCache);
        if (ptKeys.length > 500) {
          ptKeys.slice(0, ptKeys.length - 350).forEach((k) => delete state.postTitleCache[k]);
        }
        scheduleSaveJson(LS.POST_TITLE_CACHE, state.postTitleCache);
        if (state.activeChannel === "sys-notice") renderTopicList();
      }
    } finally {
      _snTitleQueueRunning = false;
    }
  }

  async function fetchSysNotices(silent = false) {
    if (state.sysNoticeList.loading) return;
    state.sysNoticeList.loading = true;
    state.sysNoticeList.error = null;
    if (!silent && state.activeChannel === "sys-notice") renderTopicList();

    detectCurrentUser();
    try {
      const resp = await fetch("/api/notification/message/with/5230", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
      const myId = state.currentUserId;
      const items = rows.map((r) => {
        const parsed = formatSysNoticeHtml(r.content || "");
        const isUnread = (!myId || Number(r.receiver_id) === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0");
        return {
          id: Number(r.id) || 0,
          content: String(r.content || ""),
          html: parsed.html,
          firstPost: parsed.firstPost,
          tag: parsed.tag,
          actorUid: parsed.actorUid,
          actorName: parsed.actorName,
          actorAvatar: parsed.actorAvatar,
          categoryKey: parsed.categoryKey,
          postTitle: parsed.postTitle,
          postId: parsed.postId,
          floorId: parsed.floorId,
          summaryText: parsed.summaryText,
          timeText: formatChineseTime("", r.created_at, ""),
          ts: new Date(r.created_at || 0).getTime() || 0,
          unread: isUnread,
        };
      });
      items.sort((a, b) => b.ts - a.ts || b.id - a.id);
      state.sysNoticeList.items = items;
      state.sysNoticeList.loaded = true;
      const sysCnt = items.filter((x) => x.unread).length;
      state.unreadCounts.sysNotice = sysCnt;
      if (state.totalMessageUnread > 0) {
        state.unreadCounts.message = Math.max(0, state.totalMessageUnread - sysCnt);
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (!silent && state.activeChannel === "sys-notice") {
        setTimeout(() => enrichSysNoticeTitles(), 120);
      }
    } catch (err) {
      state.sysNoticeList.error = err.message;
    } finally {
      state.sysNoticeList.loading = false;
      if (state.activeChannel === "sys-notice") renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    }
  }

  function groupAndFilterSysNotices(items, filterKey = "all") {
    const src = Array.isArray(items) ? [...items] : [];
    src.sort((a, b) => (b.ts || 0) - (a.ts || 0) || (b.id || 0) - (a.id || 0));

    const pairBuckets = new Map();
    for (const it of src) {
      if (!it) continue;
      const cat = it.categoryKey || "other";
      const actorKey = it.actorUid
        ? `u:${it.actorUid}`
        : (it.actorName && it.actorName !== "系统通知" ? `n:${it.actorName}` : "");
      if ((cat === "upvote" || cat === "reward") && actorKey && it.postId) {
        const key = `${actorKey}::${it.postId}::${it.floorId || ""}`;
        if (!pairBuckets.has(key)) pairBuckets.set(key, []);
        pairBuckets.get(key).push(it);
      }
    }

    const mergedKeysDone = new Set();
    const grouped = [];
    for (const it of src) {
      if (!it) continue;
      const cat = it.categoryKey || "other";
      const actorKey = it.actorUid
        ? `u:${it.actorUid}`
        : (it.actorName && it.actorName !== "系统通知" ? `n:${it.actorName}` : "");
      const key = (cat === "upvote" || cat === "reward") && actorKey && it.postId
        ? `${actorKey}::${it.postId}::${it.floorId || ""}`
        : "";
      if (key && pairBuckets.has(key)) {
        const bucket = pairBuckets.get(key);
        const hasUpvote = bucket.some((x) => x.categoryKey === "upvote");
        const hasReward = bucket.some((x) => x.categoryKey === "reward");
        if (hasUpvote && hasReward) {
          if (mergedKeysDone.has(key)) continue;
          mergedKeysDone.add(key);
          const latest = bucket[0];
          const withPost = bucket.find((x) => x.firstPost && !x.firstPost.needsTitle) || bucket.find((x) => x.firstPost) || latest;
          const ids = [];
          const idSeen = new Set();
          for (const b of bucket) {
            if (b.id && !idSeen.has(b.id)) {
              idSeen.add(b.id);
              ids.push(b.id);
            }
          }
          grouped.push({
            ...latest,
            firstPost: withPost.firstPost || latest.firstPost,
            postTitle: withPost.postTitle || latest.postTitle,
            postId: withPost.postId || latest.postId,
            floorId: withPost.floorId || latest.floorId,
            summaryText: withPost.summaryText || latest.summaryText,
            ids,
            mergedKinds: ["upvote", "reward"],
            unread: bucket.some((x) => x.unread),
            ts: Math.max(...bucket.map((x) => x.ts || 0)),
          });
          continue;
        }
      }
      grouped.push({
        ...it,
        ids: it.id ? [it.id] : [],
        mergedKinds: [cat],
      });
    }

    const fk = filterKey || "all";
    if (fk === "all") return grouped;
    return grouped.filter((it) => {
      if (Array.isArray(it.mergedKinds) && it.mergedKinds.includes(fk)) return true;
      return it.categoryKey === fk;
    });
  }

  async function markSysNoticesRead(ids) {
    const validIds = (ids || []).filter((id) => Number(id) > 0).map(Number);
    if (validIds.length === 0) return;
    try {
      await fetch("/api/notification/message/markViewed", {
        method: "POST",
        credentials: "include",
        headers: getNodeSeekPostHeaders(),
        body: JSON.stringify({ messages: validIds }),
      });
      const idSet = new Set(validIds);
      state.sysNoticeList.items.forEach((x) => {
        if (idSet.has(x.id)) x.unread = false;
      });
      const sysCnt = state.sysNoticeList.items.filter((x) => x.unread).length;
      state.unreadCounts.sysNotice = sysCnt;
      if (state.totalMessageUnread > 0) {
        state.unreadCounts.message = Math.max(0, state.totalMessageUnread - sysCnt);
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (state.activeChannel === "sys-notice") renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      await fetchUnreadCounts();
    } catch (_) {}
  }

  function renderListToolbar() {
    const bar = document.getElementById("nsc-list-toolbar");
    if (!bar) return;
    bar.innerHTML = "";

    if (state.activeChannel === "history") {
      const backChId = state.lastBrowseChannel && state.lastBrowseChannel !== "history" ? state.lastBrowseChannel : "home";
      const backCh = CHANNELS.find((c) => c.id === backChId) || CHANNELS[0];
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "nsc-mini-btn";
      backBtn.title = `返回 ${backCh.name}`;
      backBtn.textContent = `← 返回${backCh.name}`;
      backBtn.addEventListener("click", () => switchChannel(backCh.id, false));

      const tip = document.createElement("span");
      tip.style.cssText = "font-size:11px;color:var(--nsc-muted);";
      tip.textContent = "全站按最近阅读倒序";

      const clr = document.createElement("button");
      clr.type = "button";
      clr.className = "nsc-mini-btn";
      clr.textContent = "清空足迹";
      clr.addEventListener("click", () => {
        if (typeof clearReadMapAll === "function") clearReadMapAll();
        else {
          state.readMap = {};
          saveJson(LS.READ_MAP, {});
        }
        renderLeftNav();
        renderTopicList();
      });
      bar.appendChild(backBtn);
      bar.appendChild(tip);
      bar.appendChild(clr);
      return;
    }

    if (state.activeChannel === "at-me" || state.activeChannel === "reply-me") {
      const kind = state.activeChannel;
      const btnAll = document.createElement("button");
      btnAll.type = "button";
      btnAll.className = "nsc-mini-btn";
      btnAll.textContent = "全部标为已读";
      btnAll.addEventListener("click", () => markNotificationViewed(kind, 0, true));

      const btnRef = document.createElement("button");
      btnRef.type = "button";
      btnRef.className = "nsc-mini-btn";
      btnRef.textContent = "刷新";
      btnRef.addEventListener("click", () => {
        fetchNotifications(kind);
        fetchUnreadCounts();
      });
      bar.appendChild(btnAll);
      bar.appendChild(btnRef);
      return;
    }

    if (state.activeChannel === "pm") {
      const btnRef = document.createElement("button");
      btnRef.type = "button";
      btnRef.className = "nsc-mini-btn";
      btnRef.textContent = "刷新会话";
      btnRef.addEventListener("click", () => {
        fetchPmList();
        fetchUnreadCounts();
      });
      const linkOrig = document.createElement("a");
      linkOrig.className = "nsc-mini-btn";
      linkOrig.style.textDecoration = "none";
      linkOrig.href = "/notification#/message";
      linkOrig.target = "_blank";
      linkOrig.textContent = "原版私信 ↗";
      bar.appendChild(btnRef);
      bar.appendChild(linkOrig);
      return;
    }

    if (state.activeChannel === "sys-notice") {
      const curFilter = ["all", "post", "upvote", "reward"].includes(state.sysNoticeFilter)
        ? state.sysNoticeFilter
        : "all";
      const sw = document.createElement("div");
      sw.className = "nsc-ns-switch";
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", "通知分类筛选");
      [
        { id: "all", label: "综合" },
        { id: "post", label: "新帖" },
        { id: "upvote", label: "点赞" },
        { id: "reward", label: "鸡腿" },
      ].forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curFilter === opt.id ? " is-active" : "");
        b.style.padding = "3px 6px";
        b.textContent = opt.label;
        b.addEventListener("click", () => {
          state.sysNoticeFilter = opt.id;
          localStorage.setItem(LS.SYS_NOTICE_FILTER, opt.id);
          renderListToolbar();
          renderTopicList();
        });
        sw.appendChild(b);
      });

      const btnAll = document.createElement("button");
      btnAll.type = "button";
      btnAll.className = "nsc-mini-btn";
      btnAll.textContent = "全部标为已读";
      btnAll.addEventListener("click", () => {
        const unreadIds = state.sysNoticeList.items.filter((x) => x.unread && x.id).map((x) => x.id);
        markSysNoticesRead(unreadIds);
      });
      bar.appendChild(sw);
      bar.appendChild(btnAll);
      return;
    }

    const seg = document.createElement("div");
    seg.className = "nsc-ns-switch";
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "排序方式");
    seg.title = "点击切换排序：最新回复 / 最新帖子";
    [
      { id: "reply", label: "最新回复" },
      { id: "post", label: "最新帖子" },
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nsc-ns-switch-item" + (state.sortMode === opt.id ? " is-active" : "");
      b.textContent = opt.label;
      b.title = "点击切换排序：最新回复 / 最新帖子";
      b.addEventListener("click", () => {
        const nextMode = state.sortMode === opt.id ? (opt.id === "reply" ? "post" : "reply") : opt.id;
        state.sortMode = nextMode;
        localStorage.setItem(LS.SORT, nextMode);
        state.readFilterMode = "all";
        renderListToolbar();
        fetchChannelData(state.activeChannel, 1, true, false);
      });
      seg.appendChild(b);
    });

    const rightBtns = document.createElement("div");
    rightBtns.className = "nsc-ns-switch";
    rightBtns.setAttribute("role", "group");
    rightBtns.setAttribute("aria-label", "阅读状态筛选");

    const btnUnread = document.createElement("button");
    btnUnread.type = "button";
    btnUnread.className = "nsc-ns-switch-item" + (state.readFilterMode === "unread" ? " is-active" : "");
    btnUnread.title = "刷新当前版块并将未读/有新回复帖子排在最前（再次点击取消）";
    btnUnread.textContent = "未读";
    btnUnread.addEventListener("click", () => {
      if (state.readFilterMode === "unread") {
        state.readFilterMode = "all";
        renderListToolbar();
        renderTopicList();
        return;
      }
      state.readFilterMode = "unread";
      renderListToolbar();
      fetchChannelData(state.activeChannel, 1, true, false);
    });

    const btnReadHistory = document.createElement("button");
    btnReadHistory.type = "button";
    btnReadHistory.className = "nsc-ns-switch-item" + (state.readFilterMode === "read" ? " is-active" : "");
    btnReadHistory.title = "仅看当前版块已读帖子足迹（不离开当前版块，再次点击返回）";
    btnReadHistory.textContent = "已读";
    btnReadHistory.addEventListener("click", () => {
      state.readFilterMode = state.readFilterMode === "read" ? "all" : "read";
      renderListToolbar();
      renderTopicList();
    });

    rightBtns.appendChild(btnUnread);
    rightBtns.appendChild(btnReadHistory);

    bar.appendChild(seg);
    bar.appendChild(rightBtns);
  }

  function parsePostListFromDoc(doc) {
    const items = [];
    const nodes = doc.querySelectorAll(".post-list-item, ul.post-list > li");
    for (const li of nodes) {
      const titleLink = li.querySelector(".post-title a[href*='/post-'], a[href*='/post-']");
      if (!titleLink) continue;
      const href = titleLink.getAttribute("href") || "";
      const m = href.match(/\/post-(\d+)/);
      if (!m) continue;
      const postId = m[1];
      const title = titleLink.textContent.trim();

      const img = li.querySelector("img[src*='/avatar/'], img.avatar-normal, img");
      const avatar = img ? img.getAttribute("src") : "";

      const authorLink = li.querySelector(".post-info a[href*='/space/'], .info-author a, a[href*='/space/'], a[href*='/member']");
      let author = authorLink ? authorLink.textContent.trim() : "";
      let uid = "";
      if (authorLink) {
        const um = (authorLink.getAttribute("href") || "").match(/\/space\/(\d+)/);
        if (um) uid = um[1];
      }
      if (!author) {
        const authorSpan = li.querySelector(".info-author");
        if (authorSpan) author = authorSpan.textContent.trim();
      }

      const catEl = li.querySelector("a[href*='/categories/']");
      const category = catEl ? catEl.textContent.trim() : "";

      const timeEl = li.querySelector("time");
      const { text: timeText } = getTimeFromEl(timeEl);

      let replies = 0;
      let views = 0;
      const infoEl = li.querySelector(".post-info") || li;
      const commentUse = infoEl.querySelector('use[href*="comment"], use[xlink\\:href*="comment"]');
      if (commentUse) {
        const sp = commentUse.closest("span, div, a");
        if (sp) {
          const nm = sp.textContent.match(/(\d+)/);
          if (nm) replies = Number(nm[1]);
        }
      }
      const viewUse = infoEl.querySelector('use[href*="eye"], use[href*="preview"], use[xlink\\:href*="eye"]');
      if (viewUse) {
        const sp = viewUse.closest("span, div, a");
        if (sp) {
          const nm = sp.textContent.match(/(\d+)/);
          if (nm) views = Number(nm[1]);
        }
      }
      if (replies === 0 && views === 0) {
        const nums = Array.from(infoEl.querySelectorAll("span")).map((s) => s.textContent.trim()).filter((t) => /^\d+$/.test(t));
        if (nums.length >= 2) {
          views = Number(nums[0]);
          replies = Number(nums[1]);
        } else if (nums.length === 1) {
          replies = Number(nums[0]);
        }
      }

      items.push({
        postId,
        url: href,
        title,
        avatar: avatar || (uid ? `/avatar/${uid}.png` : ""),
        author: author || "Seeker",
        uid,
        category,
        timeText,
        replies,
        views,
      });
    }
    return items;
  }

  async function fetchChannelData(channelId, page = 1, reset = false, silent = false) {
    const ch = CHANNELS.find((c) => c.id === channelId);
    if (!ch || ch.path.startsWith("__")) return;

    const cur = state.channelData[channelId] || { items: [], page: 0, loading: false, error: null, noMore: false };
    if (cur.loading) return;
    cur.loading = true;
    cur.error = null;
    if (reset || page === 1) cur.noMore = false;
    state.channelData[channelId] = cur;
    if (!silent && state.activeChannel === channelId) renderTopicList();

    const topicScroll = document.getElementById("nsc-topic-scroll");
    const prevTop = topicScroll && page > 1 ? topicScroll.scrollTop : 0;

    try {
      const base = ch.path === "/" ? "" : ch.path;
      const pagePart = page > 1 ? `${base}/page-${page}` : ch.path;
      const sortQuery = ch.id === "award" ? "" : state.sortMode === "post" ? "?sortBy=postTime" : "";
      const resp = await fetch(pagePart + sortQuery, { credentials: "include" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
      const parsed = parsePostListFromDoc(doc);
      if (parsed.length === 0) cur.noMore = true;
      if (reset || page === 1) {
        cur.items = parsed;
        if (channelId === "home") saveHomeSwrSnapshot(parsed);
      } else {
        const seen = new Set(cur.items.map((x) => x.postId));
        let added = 0;
        for (const it of parsed) {
          if (!seen.has(it.postId)) {
            cur.items.push(it);
            added++;
          }
        }
        if (added === 0) cur.noMore = true;
      }
      cur.page = page;
    } catch (err) {
      cur.error = err.message;
    } finally {
      cur.loading = false;
      renderLeftNav();
      if (state.activeChannel === channelId) {
        renderTopicList();
        if (topicScroll && page > 1) topicScroll.scrollTop = prevTop;
      }
    }
  }

  function tryAutoLoadNextTopicPage() {
    if (state.readFilterMode === "read") return;
    const chId = state.activeChannel;
    const ch = CHANNELS.find((c) => c.id === chId);
    if (!ch || ch.path.startsWith("__")) return;
    const data = state.channelData[chId];
    if (!data || data.loading || data.noMore) return;
    const nextPage = (data.page || 1) + 1;
    fetchChannelData(chId, nextPage, false, false);
  }

  async function fetchHotPosts(tabType = state.hotTab, force = false) {
    const cached = state.hotCache[tabType];
    if (!force && cached && cached.fetchedAt && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
      if (state.rightTab === "hot") renderRightBody();
      return;
    }
    if (state.hotLoading) return;
    state.hotLoading = true;
    state.hotError = null;
    if (state.rightTab === "hot" && !(cached && cached.items && cached.items.length > 0)) renderRightBody();

    const apiMap = {
      realtime: "https://api.bimg.eu.org/hot.json",
      daily: "https://api.bimg.eu.org/daily.json",
      weekly: "https://api.bimg.eu.org/weekly.json",
    };

    try {
      const url = `${apiMap[tabType] || apiMap.realtime}?t=${Date.now()}`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const resp = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (json && Array.isArray(json.posts)) {
        const items = json.posts.map((item) => {
          const p = item.post || item;
          return {
            postId: String(p.id),
            url: `/post-${p.id}-1`,
            title: p.title || "",
            author: p.author || "Seeker",
            uid: p.author_id ? String(p.author_id) : "",
            avatar: p.author_id ? `/avatar/${p.author_id}.png` : "",
            views: Number(p.views) || 0,
            replies: Number(p.comments) || 0,
            score: Math.floor(Number(item.score) || 0),
          };
        });
        state.hotCache[tabType] = { items, updatedAt: json.updated_at || Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
        scheduleSaveJson(LS.HOT_CACHE, state.hotCache);
      } else {
        throw new Error("Invalid hot json");
      }
    } catch (err) {
      try {
        const map = new Map();
        for (const pUrl of ["/", "/page-2"]) {
          const r = await fetch(pUrl, { credentials: "include" });
          if (!r.ok) continue;
          const doc = new DOMParser().parseFromString(await r.text(), "text/html");
          for (const it of parsePostListFromDoc(doc)) {
            if (!map.has(it.postId)) {
              it.score = it.replies * 4 + Math.round(it.views / 25);
              map.set(it.postId, it);
            }
          }
        }
        const items = Array.from(map.values()).sort((a, b) => b.score - a.score);
        state.hotCache[tabType] = { items, updatedAt: Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
        scheduleSaveJson(LS.HOT_CACHE, state.hotCache);
      } catch (_) {
        state.hotError = err.message;
      }
    } finally {
      state.hotLoading = false;
      if (state.rightTab === "hot") renderRightBody();
    }
  }

  function renderTopicList() {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    const subEl = document.getElementById("nsc-channel-sub");
    if (!scrollEl) return;

    const prevScrollTop = scrollEl.scrollTop;
    const restoreScroll = () => {
      if (prevScrollTop > 0) scrollEl.scrollTop = prevScrollTop;
    };
    const kw = state.searchKeyword;

    if (state.activeChannel === "at-me" || state.activeChannel === "reply-me") {
      const kind = state.activeChannel;
      const st = state.notifData[kind];
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在同步消息通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${st.error}</div>`;
        return;
      }
      const list = st.items
        .filter((it) => {
          if (isMemberHidden(it.author)) return false;
          if (!kw) return true;
          return (it.title || "").toLowerCase().includes(kw) || (it.author || "").toLowerCase().includes(kw);
        })
        .sort((a, b) => (a.viewed ? 1 : 0) - (b.viewed ? 1 : 0));
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无${kind === "at-me" ? "@我的通知" : "回复我的消息"}</div>`;
        return;
      }
      scrollEl.innerHTML = "";
      const srvUnread = Number(state.unreadCounts[kind === "at-me" ? "atMe" : "reply"]) || 0;
      const visibleUnread = list.filter((x) => !x.viewed).length;
      if (srvUnread > 0 && visibleUnread === 0) {
        const hint = document.createElement("div");
        hint.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;margin:2px 2px 5px;border-radius:7px;background:var(--nsc-accent-soft);font-size:11px;color:var(--nsc-accent);";
        hint.innerHTML = `<span>仍有 ${srvUnread} 条较早未读</span>`;
        const clrBtn = document.createElement("button");
        clrBtn.type = "button";
        clrBtn.className = "nsc-mini-btn";
        clrBtn.textContent = "一键清零";
        clrBtn.addEventListener("click", () => markNotificationViewed(kind, 0, true));
        hint.appendChild(clrBtn);
        scrollEl.appendChild(hint);
      }
      list.forEach((it) => {
        const rowKey = `${kind}:${it.id}:${it.postId}:${it.floorId}`;
        const row = document.createElement("div");
        row.className = "nsc-topic-item" + (it.viewed ? " is-read" : "") + (state.selectedNotifKey === rowKey ? " is-selected" : "");
        row.innerHTML = `
          ${it.avatar ? `<img class="nsc-topic-avatar" src="${it.avatar}" loading="lazy" decoding="async" alt="" />` : `<div class="nsc-topic-avatar-fb">${(it.author || "S").slice(0, 1).toUpperCase()}</div>`}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title"></div>
              ${!it.viewed ? `<span class="nsc-badge-dot" title="未读"></span>` : `<span class="nsc-badge-read">已读</span>`}
            </div>
            <div class="nsc-topic-meta">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;"></span>
              <span>#${it.floorId || 0}楼${it.timeText ? " · " + it.timeText : ""}</span>
            </div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.title;
        row.querySelector(".nsc-topic-meta span:first-child").textContent = `${it.author} ${kind === "at-me" ? "@了你" : "回复了你"}`;
        row.addEventListener("click", () => {
          state.selectedNotifKey = rowKey;
          if (!it.viewed) {
            markNotificationViewed(kind, it, false);
          }
          openPostInChat({
            postId: it.postId,
            url: it.url,
            title: it.title,
            author: it.author,
            avatar: it.avatar,
            targetFloor: it.floorId ? String(it.floorId) : (it.commentId ? String(it.commentId) : ""),
          });
        });
        scrollEl.appendChild(row);
      });
      restoreScroll();
      return;
    }

    if (state.activeChannel === "pm") {
      const st = state.pmList;
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${st.error}</div>`;
        return;
      }
      const list = st.items
        .filter((it) => {
          if (isMemberHidden(it.name)) return false;
          if (!kw) return true;
          return (it.name || "").toLowerCase().includes(kw) || (it.content || "").toLowerCase().includes(kw);
        })
        .sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0));
      if (subEl) subEl.textContent = `${list.length} 位`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无站内私信会话</div>`;
        return;
      }
      scrollEl.innerHTML = "";
      list.forEach((it) => {
        const row = document.createElement("div");
        const isSel = state.activePmPeer && state.activePmPeer.uid === it.uid;
        row.className = "nsc-topic-item" + (isSel ? " is-selected" : "");
        row.innerHTML = `
          <img class="nsc-topic-avatar" src="${it.avatar}" loading="lazy" decoding="async" alt="" />
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title" style="-webkit-line-clamp:1;"></div>
              ${it.unread ? `<span class="nsc-badge-dot" title="未读私信"></span>` : `<span class="nsc-badge-read">${it.timeText || ""}</span>`}
            </div>
            <div class="nsc-pm-preview"></div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.name;
        row.querySelector(".nsc-pm-preview").textContent = it.content || "(无正文)";
        row.addEventListener("click", () => openPmConversation(it));
        scrollEl.appendChild(row);
      });
      restoreScroll();
      return;
    }

    if (state.activeChannel === "sys-notice") {
      const st = state.sysNoticeList;
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${st.error}</div>`;
        return;
      }
      const grouped = groupAndFilterSysNotices(st.items, state.sysNoticeFilter);
      const list = grouped
        .filter((it) => {
          if (!kw) return true;
          return (
            (it.content || "").toLowerCase().includes(kw) ||
            (it.actorName || "").toLowerCase().includes(kw) ||
            (it.postTitle || "").toLowerCase().includes(kw)
          );
        })
        .sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0) || (b.id || 0) - (a.id || 0));
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">${st.items.length > 0 ? "暂无匹配的系统通知" : "暂无系统通知"}</div>`;
        return;
      }
      scrollEl.innerHTML = "";
      list.forEach((it) => {
        const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
        const rowKey = `sys:${ids.join(",") || it.id}`;
        const actorAvatar = it.actorAvatar || "/avatar/5230.png";
        const actorName = it.actorName || "系统通知";
        const isMergedLikeLeg = Array.isArray(it.mergedKinds) && it.mergedKinds.includes("upvote") && it.mergedKinds.includes("reward");
        const badgesHtml = isMergedLikeLeg
          ? `<span class="nsc-sn-kw-comment">⭐ 点赞</span><span class="nsc-sn-kw-reward">🍗 鸡腿</span>`
          : `<span class="${it.tag.cls}">${it.tag.label}</span>`;
        const actorHtml = it.actorUid
          ? `<span class="nsc-sn-user" data-uid="${escHtml(it.actorUid)}" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`
          : `<span class="nsc-sn-user" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`;
        const bottomHtml = it.firstPost
          ? `<a class="nsc-sn-post" href="${escHtml(it.firstPost.url)}" data-pid="${escHtml(it.firstPost.postId)}">${escHtml(it.firstPost.title)}</a>${it.floorId ? ` <span style="color:var(--nsc-muted);font-size:11px;">#${escHtml(it.floorId)}</span>` : ""}`
          : `<span class="nsc-sn-text">${escHtml(it.summaryText || "") || it.html}</span>`;

        const card = document.createElement("div");
        card.className =
          "nsc-sn-card" +
          (!it.unread ? " is-read" : "") +
          (state.selectedNotifKey === rowKey ? " is-selected" : "");
        card.style.cssText = "flex-direction:row;align-items:flex-start;gap:8px;padding:7px 8px;";
        card.innerHTML = `
          <img class="nsc-sn-avatar" src="${escHtml(actorAvatar)}" loading="lazy" decoding="async" alt="" style="width:32px;height:32px;border-radius:50%;flex:0 0 32px;object-fit:cover;background:var(--nsc-hover);" />
          <div class="nsc-sn-body" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;">
            <div class="nsc-sn-top" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <div class="nsc-sn-actor-group" style="flex:1;min-width:0;display:flex;align-items:center;gap:4px;overflow:hidden;white-space:nowrap;">
                ${actorHtml}
                ${badgesHtml}
              </div>
              <span class="nsc-sn-time">
                ${escHtml(it.timeText || "")}
                ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>` : ""}
              </span>
            </div>
            <div class="nsc-sn-bottom" style="font-size:12px;line-height:1.38;color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${bottomHtml}
            </div>
          </div>
        `;
        const avatarEl = card.querySelector(".nsc-sn-avatar");
        if (avatarEl && it.actorUid) {
          avatarEl.style.cursor = "pointer";
          avatarEl.addEventListener("click", (e) => {
            e.stopPropagation();
            openUserProfileModal({ uid: it.actorUid, name: actorName });
          });
        }
        card.querySelectorAll(".nsc-sn-user[data-uid]").forEach((uEl) => {
          uEl.style.cursor = "pointer";
          uEl.addEventListener("click", (e) => {
            e.stopPropagation();
            openUserProfileModal({ uid: uEl.dataset.uid, name: uEl.textContent.trim() });
          });
        });
        card.querySelectorAll(".nsc-sn-post[data-pid]").forEach((pEl) => {
          pEl.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.selectedNotifKey = rowKey;
            if (it.unread && ids.length) markSysNoticesRead(ids);
            openPostInChat({
              postId: pEl.dataset.pid,
              url: pEl.getAttribute("href"),
              title: pEl.textContent.trim(),
              targetFloor: it.floorId ? String(it.floorId) : "",
            });
          });
        });
        card.addEventListener("click", () => {
          state.selectedNotifKey = rowKey;
          if (it.unread && ids.length) markSysNoticesRead(ids);
          if (it.firstPost) {
            openPostInChat(it.firstPost);
          } else {
            ++state.chatViewSeq;
            state.activePmPeer = null;
            clearPostRoomState();
            syncComposerMode("none");
            renderTopicList();
            const titleEl = document.getElementById("nsc-chat-title");
            const subChat = document.getElementById("nsc-chat-subtitle");
            const actionsEl = document.getElementById("nsc-chat-actions");
            const msgsEl = document.getElementById("nsc-chat-messages");
            if (titleEl) {
              titleEl.textContent = `系统通知 · ${it.tag.label}`;
              titleEl.classList.remove("is-copyable");
              titleEl.removeAttribute("title");
            }
            const copyTipEl = document.getElementById("nsc-chat-copy-tip");
            if (copyTipEl) copyTipEl.classList.remove("is-show");
            if (subChat) subChat.textContent = it.timeText || "UID 5230";
            if (actionsEl) actionsEl.innerHTML = "";
            if (msgsEl) {
              msgsEl.innerHTML = `
                <div class="nsc-msg">
                  <div class="nsc-avatar-col"><button type="button" class="nsc-avatar-btn"><img src="${escHtml(actorAvatar)}" alt="${escHtml(actorName)}" /></button></div>
                  <div class="nsc-msg-main">
                    <div class="nsc-msg-meta"><span class="nsc-msg-author">${escHtml(actorName)}</span>${badgesHtml}<span>${escHtml(it.timeText || "")}</span></div>
                    <div class="nsc-bubble-row"><div class="nsc-bubble">${it.html}</div></div>
                  </div>
                </div>
              `;
            }
          }
        });
        scrollEl.appendChild(card);
      });
      restoreScroll();
      return;
    }

    let items = [];
    let isLoading = false;
    let error = null;
    let page = 1;
    const isHistoryChannel = state.activeChannel === "history";
    const isBoardReadView = !isHistoryChannel && state.readFilterMode === "read";

    if (isHistoryChannel) {
      items = Object.values(state.readMap).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else if (isBoardReadView) {
      const curCh = CHANNELS.find((c) => c.id === state.activeChannel);
      const data = state.channelData[state.activeChannel];
      const byPid = new Map();
      if (data && Array.isArray(data.items)) {
        for (const it of data.items) {
          const rec = state.readMap[it.postId];
          if (rec) {
            byPid.set(it.postId, { ...it, ts: rec.ts || 0 });
          }
        }
      }
      for (const rec of Object.values(state.readMap)) {
        if (!rec || !rec.postId || byPid.has(rec.postId)) continue;
        if (state.activeChannel === "home" || state.activeChannel === "award" || (curCh && rec.category === curCh.name)) {
          byPid.set(rec.postId, rec);
        }
      }
      items = Array.from(byPid.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else {
      const data = state.channelData[state.activeChannel];
      if (!data) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">加载中...</div>`;
        return;
      }
      isLoading = data.loading;
      error = data.error;
      page = data.page || 1;
      if (kw && state.activeChannel === "home") {
        const seenPids = new Set();
        items = [];
        for (const it of (data.items || [])) {
          if (it && it.postId && !seenPids.has(it.postId)) {
            seenPids.add(it.postId);
            items.push(it);
          }
        }
        for (const [chId, chStore] of Object.entries(state.channelData)) {
          if (chId === "home" || !chStore || !Array.isArray(chStore.items)) continue;
          for (const it of chStore.items) {
            if (it && it.postId && !seenPids.has(it.postId)) {
              seenPids.add(it.postId);
              items.push(it);
            }
          }
        }
      } else {
        items = [...(data.items || [])];
      }
    }

    if (isLoading && items.length === 0) {
      scrollEl.innerHTML = `<div class="nsc-empty-state">正在加载列表...</div>`;
      return;
    }
    if (error && items.length === 0) {
      scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${error}</div>`;
      return;
    }

    items = items.filter((it) => {
      if (isMemberHidden(it.author)) return false;
      if (!kw) return true;
      return (it.title || "").toLowerCase().includes(kw) || (it.author || "").toLowerCase().includes(kw);
    });

    if (state.readFilterMode === "unread" && !isHistoryChannel) {
      items.sort((a, b) => {
        const ra = getReadStatus(a.postId, a.replies).status === "read" ? 1 : 0;
        const rb = getReadStatus(b.postId, b.replies).status === "read" ? 1 : 0;
        return ra - rb;
      });
    }

    if (subEl) subEl.textContent = `${items.length} 条`;

    if (items.length === 0) {
      scrollEl.innerHTML = `<div class="nsc-empty-state">${
        isHistoryChannel
          ? "暂无已读足迹，点击打开任意帖子后会记录在这里"
          : isBoardReadView
            ? "当前版块暂无已读记录，点击「已读」或打开任意帖子后可在此回溯"
            : "暂无匹配帖子"
      }</div>`;
      return;
    }

    scrollEl.innerHTML = "";
    items.forEach((it) => {
      const rs = (isHistoryChannel || isBoardReadView) ? { status: "read", delta: 0 } : getReadStatus(it.postId, it.replies);
      const row = document.createElement("div");
      row.dataset.postId = it.postId;
      row.className =
        "nsc-topic-item" +
        (rs.status === "read" && !isHistoryChannel && !isBoardReadView ? " is-read" : "") +
        (state.currentPostId === it.postId ? " is-selected" : "");

      const avatarHtml = it.avatar
        ? `<img class="nsc-topic-avatar" src="${it.avatar}" loading="lazy" decoding="async" alt="" />`
        : `<div class="nsc-topic-avatar-fb">${(it.author || "S").slice(0, 1).toUpperCase()}</div>`;

      let badgeHtml = "";
      if (isHistoryChannel || isBoardReadView) {
        badgeHtml = `<span class="nsc-badge-read">${formatRelativeFromMs(it.ts)}</span>`;
      } else if (rs.status === "unread") {
        badgeHtml = `<span class="nsc-badge-dot" title="未读"></span>`;
      } else if (rs.status === "updated") {
        badgeHtml = `<span class="nsc-badge-delta" title="有 ${rs.delta} 条新回复">+${rs.delta}</span>`;
      } else {
        badgeHtml = `<span class="nsc-badge-read">已读</span>`;
      }

      row.innerHTML = `
        ${avatarHtml}
        <div class="nsc-topic-body">
          <div class="nsc-topic-top">
            <div class="nsc-topic-title"></div>
            ${badgeHtml}
          </div>
          <div class="nsc-topic-meta">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;"></span>
            <span>回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}</span>
          </div>
        </div>
      `;
      row.querySelector(".nsc-topic-title").textContent = it.title;
      row.querySelector(".nsc-topic-meta span:first-child").textContent =
        `${it.author || "Seeker"}${it.category ? " · " + it.category : ""}`;

      row.addEventListener("click", () => openPostInChat(it));
      scrollEl.appendChild(row);
    });

    if (!isHistoryChannel && !isBoardReadView) {
      const chData = state.channelData[state.activeChannel];
      const wf = document.createElement("div");
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px;";
      if (chData && chData.noMore) {
        wf.textContent = "已加载全部帖子";
      } else if (isLoading) {
        wf.textContent = `正在瀑布流加载第 ${page + 1} 页...`;
      } else {
        wf.textContent = `下滑自动加载第 ${page + 1} 页`;
      }
      scrollEl.appendChild(wf);

      // 搜索过滤结果较少时自动向下瀑布流预拉（首页最多至第 10 页，分类版块最多至第 6 页）
      const maxSearchPage = state.activeChannel === "home" ? 10 : 6;
      if (kw && items.length < 10 && chData && !chData.loading && !chData.noMore && !chData.error && page < maxSearchPage) {
        setTimeout(() => tryAutoLoadNextTopicPage(), 80);
      }
    }
    restoreScroll();
  }

  // ==========================================================================
  // Module: 07-post-chat.js
  // ==========================================================================
  async function fetchPostPageDoc(url) {
    const resp = await fetch(url, { credentials: "include" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return new DOMParser().parseFromString(await resp.text(), "text/html");
  }

  function mergePostPageComments(room, doc, pageNum, outAdded = null) {
    if (!room || !doc) return 0;
    const tempMetaMap = extractPostMetaFromTempScript(doc);
    if (pageNum === 1 && !room.opObj) {
      const opNode = doc.querySelector(".nsk-post .content-item");
      if (opNode) {
        room.opObj = extractCommentObject(opNode, true, 1, tempMetaMap);
        state.opAuthor = room.opObj.author;
      }
    }
    const seenFloors = new Set(room.flatComments.map((c) => c.floorId));
    let added = 0;
    for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && seenFloors.has(obj.floorId)) continue;
      if (obj.floorId) seenFloors.add(obj.floorId);
      if (state.opAuthor && obj.author === state.opAuthor) obj.isOp = true;
      room.flatComments.push(obj);
      if (Array.isArray(outAdded)) outAdded.push(obj);
      added++;
    }
    state.loadedPages.add(pageNum);
    for (const np of parsePagesFromDoc(doc, room.pid)) {
      if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
    }
    room.pages.sort((a, b) => a.num - b.num);
    return added;
  }

  function appendRoomCommentsIncrementally(room, doc, pageNum) {
    if (!room || !doc || state.activePmPeer || state.currentRoom !== room) return 0;
    const newObjs = [];
    const added = mergePostPageComments(room, doc, pageNum, newObjs);
    if (added <= 0) return 0;

    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl || !msgsEl.querySelector(".nsc-msg")) {
      renderChatRoom(room, true);
      return added;
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(room.flatComments);
    const rootByFloor = new Map(roots.map((r) => [String(r.floorId), r]));
    const pagerEl = msgsEl.querySelector(".nsc-chat-pager");
    const insertBeforeEl = pagerEl || msgsEl.querySelector("#nsc-waterfall-status") || null;

    const existingDividers = new Set(
      Array.from(msgsEl.querySelectorAll(".nsc-page-divider")).map((d) => d.textContent.trim())
    );

    const updatedRoots = new Set();
    for (const obj of newObjs) {
      if (rootByFloor.has(String(obj.floorId))) {
        if (room.pages.length > 1 && obj.pageNum) {
          const divTxt = `第 ${obj.pageNum} 页`;
          if (!existingDividers.has(divTxt)) {
            existingDividers.add(divTxt);
            const div = document.createElement("div");
            div.className = "nsc-page-divider";
            div.textContent = divTxt;
            msgsEl.insertBefore(div, insertBeforeEl);
          }
        }
        if (!document.getElementById(`nsc-floor-${obj.floorId}`)) {
          msgsEl.insertBefore(createMessageNode(obj, false, room.isNativePage), insertBeforeEl);
        }
      } else {
        const parentRoot = roots.find((r) => r.children && r.children.some((ch) => String(ch.floorId) === String(obj.floorId)));
        if (parentRoot && !updatedRoots.has(parentRoot.floorId)) {
          updatedRoots.add(parentRoot.floorId);
          const oldEl = document.getElementById(`nsc-floor-${parentRoot.floorId}`);
          if (oldEl) oldEl.replaceWith(createMessageNode(parentRoot, false, room.isNativePage));
        }
      }
    }

    const totalPages = room.pages.length || 1;
    const subEl = document.getElementById("nsc-chat-subtitle");
    if (subEl) {
      subEl.innerHTML = `
        ${room.catName ? `<span>版块: ${escHtml(room.catName)}</span>` : ""}
        <span>楼主: ${escHtml(state.opAuthor || "查看首楼")}</span>
        <span>已加载 ${room.flatComments.length} 条回复 (${state.loadedPages.size}/${totalPages} 页)</span>
      `;
    }
    const wfTip = document.getElementById("nsc-waterfall-status");
    if (wfTip) {
      const maxLoaded = Math.max(...Array.from(state.loadedPages));
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层";
    }
    applyMessageFilters();
    syncChatPagerUi(room);
    enrichVisibleMemberBadges();
    return added;
  }

  function syncChatPagerUi(room) {
    if (!room) return;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;
    const pager = msgsEl.querySelector(".nsc-chat-pager");
    if (!pager) return;
    const curPage = room.currentPageNum || parsePageNumFromUrl(room.url);
    pager.querySelectorAll("button[data-page]").forEach((pb) => {
      const pageNum = Number(pb.dataset.page);
      if (!pageNum) return;
      const isLoaded = state.loadedPages.has(pageNum);
      const isCurrent = pageNum === curPage;
      pb.className = "nsc-pager-btn" + (isCurrent ? " is-current" : "") + (isLoaded ? " is-loaded" : "");
    });
  }

  const _postRoomCache = new Map();
  const MAX_POST_ROOM_CACHE = 10;
  const _expandedThreadFloors = new Set();
  let _activeJumpTarget = { pid: "", floorId: "", ts: 0 };

  function isThreadCollapsedForFloor(floorId) {
    return Boolean(state.threadsCollapsed && !_expandedThreadFloors.has(String(floorId)));
  }

  async function ensureThreadParentLoadedForFloor(room, targetFloorId, reqSeq) {
    if (!room || !targetFloorId) return;
    let curId = String(targetFloorId);
    for (let hop = 0; hop < 3; hop++) {
      const curObj = room.flatComments.find((c) => String(c.floorId) === curId);
      if (!curObj || !curObj.replyToFloor || curObj.replyToFloor === "0") break;
      const parentId = String(curObj.replyToFloor);
      const parentLoaded = room.flatComments.some((c) => String(c.floorId) === parentId);
      if (parentLoaded) {
        curId = parentId;
        continue;
      }
      const pPage = Math.max(1, Math.ceil(Number(parentId) / 10));
      if (state.loadedPages.has(pPage)) break;
      try {
        const pDoc = await fetchPostPageDoc(`/post-${room.pid}-${pPage}`);
        if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== room.pid || state.currentRoom !== room) return;
        mergePostPageComments(room, pDoc, pPage);
        room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
        curId = parentId;
      } catch (_) {
        break;
      }
    }
  }

  function saveCurrentRoomToCache() {
    if (state.activePmPeer || !state.currentRoom || !state.currentRoom.pid) return;
    const pid = String(state.currentRoom.pid);
    const msgsEl = document.getElementById("nsc-chat-messages");
    const scrollTop = msgsEl ? msgsEl.scrollTop : 0;
    if (_postRoomCache.has(pid)) _postRoomCache.delete(pid);
    _postRoomCache.set(pid, {
      room: state.currentRoom,
      loadedPages: Array.from(state.loadedPages),
      opAuthor: state.opAuthor,
      scrollTop,
      ts: Date.now(),
    });
    while (_postRoomCache.size > MAX_POST_ROOM_CACHE) {
      const oldestKey = _postRoomCache.keys().next().value;
      if (oldestKey === undefined) break;
      _postRoomCache.delete(oldestKey);
    }
  }

  async function openPostInChat(itemMeta) {
    saveCurrentRoomToCache();
    const prevPid = state.currentPostId;
    const reqSeq = ++state.chatViewSeq;
    state.activePmPeer = null;
    const url = itemMeta.url || `/post-${itemMeta.postId}-1`;
    const pid = String(itemMeta.postId || getPostIdFromPath(url) || "");
    if (pid !== prevPid) _expandedThreadFloors.clear();
    const reqPage = parsePageNumFromUrl(url);
    state.currentRoom = null;
    state.loadedPages.clear();
    state.loadingNextPage = false;
    state.loadingPrevPage = false;
    state.currentPostId = pid;
    state.currentPostUrl = url;
    state.onlyOp = false;
    state.onlyMember = "";

    markPostOpenedAsRead({
      postId: pid,
      url,
      title: itemMeta.title,
      author: itemMeta.author,
      avatar: itemMeta.avatar,
      category: itemMeta.category,
      replies: itemMeta.replies || 0,
    });
    if (typeof updateTopicListSelection === "function") updateTopicListSelection(pid);

    const msgsEl = document.getElementById("nsc-chat-messages");
    const subEl = document.getElementById("nsc-chat-subtitle");

    const cached = !itemMeta.forceRefresh && !itemMeta.targetFloor && pid ? _postRoomCache.get(pid) : null;
    if (cached && cached.room && cached.loadedPages.includes(reqPage)) {
      _postRoomCache.delete(pid);
      _postRoomCache.set(pid, cached);
      cached.room.isNativePage = (pid === state.nativePostId);
      cached.room.currentPageNum = reqPage;
      state.currentRoom = cached.room;
      state.loadedPages = new Set(cached.loadedPages);
      state.opAuthor = cached.opAuthor || "";
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderChatRoom(cached.room, true);
      if (msgsEl) msgsEl.scrollTop = cached.scrollTop || 0;
      if (Date.now() - cached.ts > 20000) {
        const lastPage = Math.max(1, (cached.room.pages && cached.room.pages.length) || 1);
        fetchPostPageDoc(`/post-${pid}-${lastPage}`).then((pDoc) => {
          if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid || state.currentRoom !== cached.room) return;
          const prevTop = msgsEl ? msgsEl.scrollTop : 0;
          const added = appendRoomCommentsIncrementally(cached.room, pDoc, lastPage);
          cached.ts = Date.now();
          cached.loadedPages = Array.from(state.loadedPages);
          if (added > 0 && msgsEl) msgsEl.scrollTop = prevTop;
        }).catch(() => {});
      }
      return;
    }

    if (subEl) subEl.innerHTML = `<span>正在载入帖子...</span>`;
    if (msgsEl) {
      if (msgsEl.children.length > 0 && !msgsEl.querySelector(".nsc-empty-state")) {
        msgsEl.classList.add("is-switching");
      } else {
        msgsEl.innerHTML = `<div class="nsc-empty-state">正在载入帖子群聊内容...</div>`;
      }
    }

    try {
      const doc = await fetchPostPageDoc(url);
      if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderPostDocument(doc, url, pid === state.nativePostId, itemMeta, { bumpSeq: false });
      if (itemMeta.targetFloor && state.currentRoom) {
        state._suppressWaterfallUntil = Date.now() + 900;
        const beforePages = state.loadedPages.size;
        await ensureThreadParentLoadedForFloor(state.currentRoom, itemMeta.targetFloor, reqSeq);
        if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
        if (state.loadedPages.size > beforePages) {
          renderChatRoom(state.currentRoom, true);
        }
        await jumpToFloor(itemMeta.targetFloor, { instant: true });
      }
      saveCurrentRoomToCache();
    } catch (err) {
      if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
      if (msgsEl) {
        msgsEl.classList.remove("is-switching");
        msgsEl.innerHTML = `<div class="nsc-empty-state">加载失败：${escHtml(err.message)}</div>`;
      }
    }
  }

  // triggerNativePostView 统一由 05-shell-composer.js 定义并挂载 window.nscTriggerNativePostView

  function extractCommentObject(el, isOpFloor = false, pageNum = 1, tempMetaMap = null) {
    const floorId = isOpFloor ? "0" : String(el.id || "").trim();
    const tempMeta = tempMetaMap ? tempMetaMap.get(floorId) : null;
    const commentId = String(el.getAttribute("data-comment-id") || (tempMeta && tempMeta.commentId) || "").trim();
    const meta = el.querySelector(".nsk-content-meta-info");
    const authorEl = meta ? meta.querySelector(".author-name") : null;
    const author = authorEl ? authorEl.textContent.trim() : "匿名";
    const authorHref = authorEl ? authorEl.getAttribute("href") || "" : "";
    const uidMatch = authorHref.match(/\/space\/(\d+)/);
    const uid = uidMatch ? uidMatch[1] : "";

    const avatarImg = meta ? meta.querySelector(".avatar-wrapper img") : null;
    const avatar = avatarImg ? avatarImg.getAttribute("src") : uid ? `/avatar/${uid}.png` : "";

    let level = "";
    if (uid && state.userCache[uid]) {
      const uc = state.userCache[uid];
      level = uc.days && uc.days !== "--" ? `${uc.level} · ${uc.days}` : uc.level;
    }

    const hasOpBadge = meta
      ? Array.from(meta.querySelectorAll(".nsk-badge, .role-tag, span")).some((s) => s.textContent.trim() === "楼主")
      : false;

    const timeEl = meta ? meta.querySelector(".date-created time") : null;
    const { text: timeText, title: timeTitle } = getTimeFromEl(timeEl);

    const article = el.querySelector(":scope > article.post-content, article.post-content");
    let bodyHtml = "";
    if (article) {
      const artClone = article.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(artClone);
      bodyHtml = artClone.innerHTML;
    }

    const sigEl = el.querySelector(":scope > .signature, .signature");
    let signatureHtml = "";
    if (sigEl) {
      const sigClone = sigEl.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(sigClone);
      signatureHtml = sigClone.innerHTML.trim();
    }
    if (signatureHtml) {
      if (uid) state.signatureCache[`uid:${uid}`] = signatureHtml;
      if (author) state.signatureCache[`name:${author}`] = signatureHtml;
    }

    const menu = el.querySelector(":scope > .comment-menu, .comment-menu");
    let domLikes = 0;
    let domLegs = 0;
    let domDislikes = 0;
    let domUpvoted = false;
    let domLiked = false;
    let domDisliked = false;
    let domPinned = Boolean(
      meta && meta.querySelector('.pined-comment-badge, .floor-link-wrapper use[href="#pin"]')
    );
    if (menu) {
      const likeMenu = menu.querySelector('.menu-item[title="点赞"]');
      const legMenu = menu.querySelector('.menu-item[title="加鸡腿"]');
      const dislikeMenu = menu.querySelector('.menu-item[title="反对"]');
      const likeItem = likeMenu && likeMenu.querySelector("span");
      const legItem = legMenu && legMenu.querySelector("span");
      const dislikeItem = dislikeMenu && dislikeMenu.querySelector("span");
      if (likeItem) domLikes = Number(likeItem.textContent.trim()) || 0;
      if (legItem) domLegs = Number(legItem.textContent.trim()) || 0;
      if (dislikeItem) domDislikes = Number(dislikeItem.textContent.trim()) || 0;
      if (likeMenu && likeMenu.classList.contains("clicked")) domUpvoted = true;
      if (legMenu && legMenu.classList.contains("clicked")) domLiked = true;
      if (dislikeMenu && dislikeMenu.classList.contains("clicked")) domDisliked = true;
      if (!domPinned) {
        domPinned = Array.from(menu.querySelectorAll(".menu-item")).some(
          (m) => (m.textContent || "").trim() === "取消置顶"
        );
      }
    }
    const likes = Math.max(domLikes, (tempMeta && tempMeta.likes) || 0);
    const legs = Math.max(domLegs, (tempMeta && tempMeta.legs) || 0);
    const dislikes = Math.max(domDislikes, (tempMeta && tempMeta.dislikes) || 0);
    const upvoted = domUpvoted || Boolean(tempMeta && tempMeta.upvoted);
    const liked = domLiked || Boolean(tempMeta && tempMeta.liked);
    const disliked = domDisliked || Boolean(tempMeta && tempMeta.disliked);
    const pinned = domPinned || Boolean(tempMeta && tempMeta.pinned);

    let replyToFloor = null;
    if (!isOpFloor && article) {
      const refLinks = article.querySelectorAll('blockquote a[href*="#"], p:first-child a[href*="#"]');
      for (const a of refLinks) {
        const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
        if (m && m[1] !== floorId) {
          replyToFloor = m[1];
          break;
        }
      }
      if (!replyToFloor) {
        const txt = (article.textContent || "").slice(0, 120);
        const m = txt.match(/(?:@\S+\s+#(\d+))|(?:^|[^\d#])(\d{1,4})#|#(\d{1,4})/);
        const matchedFloor = m && (m[1] || m[2] || m[3]);
        if (matchedFloor && matchedFloor !== floorId) replyToFloor = matchedFloor;
      }
    }

    return {
      floorId,
      commentId,
      pageNum,
      author,
      uid,
      avatar,
      level,
      isOp: isOpFloor || hasOpBadge,
      timeText,
      timeTitle,
      bodyHtml,
      signatureHtml,
      likes,
      legs,
      dislikes,
      upvoted,
      liked,
      disliked,
      pinned,
      replyToFloor,
      children: [],
    };
  }

  function parsePageNumFromUrl(url) {
    const m = String(url || "").match(/\/post-\d+-(\d+)/);
    return m ? Number(m[1]) : 1;
  }

  function parsePagesFromDoc(doc, pid) {
    const pages = [];
    const seen = new Set();
    for (const a of doc.querySelectorAll(".post-top-pager a.pager-pos, .post-top-pager span.pager-pos")) {
      const label = a.textContent.trim();
      if (!/^\d+$/.test(label)) continue;
      const num = Number(label);
      if (seen.has(num)) continue;
      seen.add(num);
      const href = a.getAttribute("href") || `/post-${pid}-${num}`;
      pages.push({ num, label, href, cur: a.classList.contains("pager-cur") });
    }
    pages.sort((a, b) => a.num - b.num);
    return pages;
  }

  function renderPostDocument(doc, url, isNativePage, itemHint = null, opts = {}) {
    if (opts.bumpSeq !== false) ++state.chatViewSeq;
    state.activePmPeer = null;
    const pid = getPostIdFromPath(url);
    const pageNum = parsePageNumFromUrl(url);
    state.currentPostId = pid;
    state.currentPostUrl = url;
    state.loadedPages = new Set([pageNum]);
    state.loadingNextPage = false;
    state.loadingPrevPage = false;

    const titleEl = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
    const title = titleEl ? titleEl.textContent.trim() : (itemHint && itemHint.title) || doc.title || "帖子详情";
    const catEl = doc.querySelector(".nsk-post .content-category a");
    const catName = catEl ? catEl.textContent.trim() : (itemHint && itemHint.category) || "";

    const pages = parsePagesFromDoc(doc, pid);
    const tempMetaMap = extractPostMetaFromTempScript(doc);

    const opNode = doc.querySelector(".nsk-post .content-item");
    const opObj = opNode ? extractCommentObject(opNode, true, 1, tempMetaMap) : null;
    if (opObj) state.opAuthor = opObj.author;
    else if (itemHint && itemHint.author) state.opAuthor = itemHint.author;

    const allCommentEls = Array.from(doc.querySelectorAll("ul.comments li.content-item"));
    const flatComments = [];
    const seenFloors = new Set();
    for (const el of allCommentEls) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && seenFloors.has(obj.floorId)) continue;
      if (obj.floorId) seenFloors.add(obj.floorId);
      if (!state.opAuthor && obj.isOp) state.opAuthor = obj.author;
      flatComments.push(obj);
    }

    for (const c of flatComments) {
      if (state.opAuthor && c.author === state.opAuthor) c.isOp = true;
    }

    let maxFloor = (itemHint && itemHint.replies) || 0;
    for (const c of flatComments) {
      const n = Number(c.floorId);
      if (!Number.isNaN(n) && n > maxFloor) maxFloor = n;
    }

    markPostOpenedAsRead({
      postId: pid,
      url,
      title,
      author: (opObj && opObj.author) || state.opAuthor || (itemHint && itemHint.author) || "",
      avatar: (opObj && opObj.avatar) || (itemHint && itemHint.avatar) || "",
      category: catName,
      replies: maxFloor,
    });
    if (state.activeChannel === "history" || state.readFilterMode === "read") {
      renderTopicList();
    } else if (typeof updateTopicListSelection === "function") {
      updateTopicListSelection(pid);
    }

    const rank = typeof extractPostRankFromDoc === "function" ? extractPostRankFromDoc(doc) : 0;
    state.currentRoom = { pid, url, title, catName, pages, opObj, flatComments, isNativePage, currentPageNum: pageNum, rank };
    renderChatRoom(state.currentRoom);
  }

  async function tryAutoLoadNextPage() {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid || state.loadingNextPage || !room.pages || room.pages.length <= 1) return;

    const maxLoaded = Math.max(...Array.from(state.loadedPages));
    const nextPageObj = room.pages.find((p) => p.num === maxLoaded + 1);
    if (!nextPageObj) return;

    state.loadingNextPage = true;
    const footerTip = document.getElementById("nsc-waterfall-status");
    if (footerTip) footerTip.textContent = `正在瀑布流预加载第 ${nextPageObj.num} 页...`;

    try {
      const doc = await fetchPostPageDoc(nextPageObj.href);
      if (state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const added = appendRoomCommentsIncrementally(room, doc, nextPageObj.num);
      if (added === 0 && footerTip) {
        footerTip.textContent = `已加载第 ${Array.from(state.loadedPages).join("/")} 页`;
      }
    } catch (_) {
      if (!state.activePmPeer && state.currentRoom === room && footerTip) footerTip.textContent = "加载下一页失败";
    } finally {
      state.loadingNextPage = false;
    }
  }

  async function tryAutoLoadPrevPage() {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid || state.loadingPrevPage || !room.pages || room.pages.length <= 1) return;

    const minLoaded = Math.min(...Array.from(state.loadedPages));
    if (minLoaded <= 1) return;
    const prevPageObj = room.pages.find((p) => p.num === minLoaded - 1) || {
      num: minLoaded - 1,
      href: `/post-${room.pid}-${minLoaded - 1}`,
    };

    state.loadingPrevPage = true;
    const prevTip = document.getElementById("nsc-prev-waterfall-status");
    if (prevTip) prevTip.textContent = `正在瀑布流加载第 ${prevPageObj.num} 页...`;

    try {
      const doc = await fetchPostPageDoc(prevPageObj.href);
      if (state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const hadOp = Boolean(room.opObj);
      const added = mergePostPageComments(room, doc, prevPageObj.num);
      room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
      if (added > 0 || (prevPageObj.num === 1 && !hadOp && room.opObj)) {
        const msgsEl = document.getElementById("nsc-chat-messages");
        let anchorFloorId = "";
        let anchorOffset = 0;
        if (msgsEl) {
          const cTop = msgsEl.getBoundingClientRect().top;
          for (const node of msgsEl.querySelectorAll(".nsc-msg[data-floor]")) {
            const r = node.getBoundingClientRect();
            if (r.bottom > cTop + 8) {
              anchorFloorId = node.dataset.floor || "";
              anchorOffset = r.top - cTop;
              break;
            }
          }
        }
        const prevH = msgsEl ? msgsEl.scrollHeight : 0;
        const prevTop = msgsEl ? msgsEl.scrollTop : 0;
        renderChatRoom(room, true);
        if (msgsEl) {
          if (_activeJumpTarget.floorId && _activeJumpTarget.pid === room.pid && Date.now() - _activeJumpTarget.ts < 3000) {
            jumpToFloor(_activeJumpTarget.floorId, { instant: true });
          } else {
            const anchorEl = anchorFloorId ? document.getElementById(`nsc-floor-${anchorFloorId}`) : null;
            if (anchorEl) {
              const curOffset = anchorEl.getBoundingClientRect().top - msgsEl.getBoundingClientRect().top;
              msgsEl.scrollTop = Math.max(0, msgsEl.scrollTop + (curOffset - anchorOffset));
            } else {
              const delta = msgsEl.scrollHeight - prevH;
              msgsEl.scrollTop = Math.max(0, prevTop + delta);
            }
          }
        }
      } else if (prevTip) {
        prevTip.textContent = `已加载至第 ${prevPageObj.num} 页`;
      }
    } catch (_) {
      if (!state.activePmPeer && state.currentRoom === room && prevTip) prevTip.textContent = "加载上一页失败，点击重试";
    } finally {
      state.loadingPrevPage = false;
    }
  }

  async function jumpToFloor(floorNumStr, { instant = false } = {}) {
    const targetId = String(floorNumStr || "").replace(/[^\d]/g, "");
    if (!targetId || state.activePmPeer) return;

    state._suppressWaterfallUntil = Date.now() + 900;
    _activeJumpTarget = { pid: String(state.currentPostId || ""), floorId: targetId, ts: Date.now() };

    const msgsEl = document.getElementById("nsc-chat-messages");
    let target =
      (msgsEl && (msgsEl.querySelector(`[data-floor="${targetId}"]`) || msgsEl.querySelector(`[data-comment-id="${targetId}"]`))) ||
      document.getElementById(`nsc-floor-${targetId}`);

    if (!target && state.currentRoom) {
      const room = state.currentRoom;
      const jumpSeq = state.chatViewSeq;
      const expectedPage = Number(targetId) < 100000 ? Math.max(1, Math.ceil(Number(targetId) / 10)) : 0;
      let foundDuringLoad = false;

      if (expectedPage > 0 && !state.loadedPages.has(expectedPage)) {
        try {
          const doc = await fetchPostPageDoc(`/post-${room.pid}-${expectedPage}`);
          if (jumpSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
          mergePostPageComments(room, doc, expectedPage);
          foundDuringLoad = room.flatComments.some((c) => String(c.floorId) === targetId || String(c.commentId || "") === targetId);
        } catch (_) {}
      }

      if (!foundDuringLoad && room.pages.length > 1) {
        for (const p of room.pages) {
          if (jumpSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
          if (state.loadedPages.has(p.num)) continue;
          try {
            const doc = await fetchPostPageDoc(p.href);
            if (jumpSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
            mergePostPageComments(room, doc, p.num);
            if (room.flatComments.some((c) => String(c.floorId) === targetId || String(c.commentId || "") === targetId)) break;
          } catch (_) {}
        }
      }

      if (jumpSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
      await ensureThreadParentLoadedForFloor(room, targetId, jumpSeq);
      if (jumpSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      renderChatRoom(room, true);
      target =
        (msgsEl && (msgsEl.querySelector(`[data-floor="${targetId}"]`) || msgsEl.querySelector(`[data-comment-id="${targetId}"]`))) ||
        document.getElementById(`nsc-floor-${targetId}`);
    }

    if (!target) return;
    const hiddenThread = target.closest(".nsc-thread-wrap.is-collapsed");
    if (hiddenThread) {
      hiddenThread.classList.remove("is-collapsed");
      const parentMsg = hiddenThread.closest(".nsc-msg");
      if (parentMsg) {
        if (parentMsg.dataset.floor) _expandedThreadFloors.add(String(parentMsg.dataset.floor));
        const pill = parentMsg.querySelector('.nsc-react-pill.is-reply[data-thread-toggle="1"]');
        const sp = pill && pill.querySelector("span");
        if (sp) sp.textContent = `${pill.dataset.count} 条回复 ▾`;
      }
    }
    const hiddenMsg = target.closest(".nsc-msg.is-hidden-filter");
    if (hiddenMsg || target.classList.contains("is-hidden-filter")) {
      state.onlyOp = false;
      state.onlyMember = "";
      applyMessageFilters();
    }
    const scrollToTarget = (behaviorMode) => {
      if (!msgsEl || !target.isConnected) return;
      const cRect = msgsEl.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const targetTop = msgsEl.scrollTop + (tRect.top - cRect.top) - Math.max(24, (msgsEl.clientHeight - tRect.height) / 2);
      msgsEl.scrollTo({ top: Math.max(0, targetTop), behavior: behaviorMode });
    };
    state._suppressWaterfallUntil = Date.now() + 900;
    scrollToTarget(instant ? "auto" : "smooth");
    if (instant) {
      requestAnimationFrame(() => scrollToTarget("auto"));
    }
    target.classList.remove("nsc-flash");
    void target.offsetWidth;
    target.classList.add("nsc-flash");
  }

  function linkifyFloorReferences(containerEl) {
    if (!containerEl) return;
    for (const a of containerEl.querySelectorAll('a[href*="#"]')) {
      const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
      if (m) {
        a.classList.add("nsc-floor-ref");
        a.addEventListener("click", (e) => {
          e.preventDefault();
          jumpToFloor(m[1]);
        });
      }
    }
    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/(\d{1,4}#|#\d{1,4})/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest("a, pre, code, script, style, .nsc-sd-card, .nsc-vote-card")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const tn of textNodes) {
      const text = tn.nodeValue;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      const re = /(^|[^\d#])(\d{1,4}#|#\d{1,4})(?!\d)/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const prefix = m[1];
        const token = m[2];
        const num = token.replace("#", "");
        const start = m.index + prefix.length;
        if (start > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, start)));
        const link = document.createElement("a");
        link.className = "nsc-floor-ref";
        link.href = `#${num}`;
        link.textContent = token;
        link.title = `点击直达 ${num} 楼`;
        link.addEventListener("click", (e) => {
          e.preventDefault();
          jumpToFloor(num);
        });
        frag.appendChild(link);
        lastIdx = start + token.length;
      }
      if (lastIdx > 0) {
        if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        tn.parentNode.replaceChild(frag, tn);
      }
    }
  }

  function buildThreadedComments(flatComments) {
    const byFloor = new Map();
    for (const c of flatComments) {
      c.children = [];
      if (c.floorId) byFloor.set(c.floorId, c);
    }
    const roots = [];
    for (const c of flatComments) {
      if (c.replyToFloor && c.replyToFloor !== "0" && byFloor.has(c.replyToFloor)) {
        let parent = byFloor.get(c.replyToFloor);
        let guard = 0;
        while (parent.replyToFloor && parent.replyToFloor !== "0" && byFloor.has(parent.replyToFloor) && guard < 10) {
          parent = byFloor.get(parent.replyToFloor);
          guard++;
        }
        if (parent !== c) {
          parent.children.push(c);
          continue;
        }
      }
      roots.push(c);
    }
    return roots;
  }

  let _nativeFloorMap = null;
  function buildNativeFloorIndex() {
    const map = new Map();
    for (const el of document.querySelectorAll("#nsk-frame ul.comments li.content-item[id]")) {
      map.set(String(el.id), el);
    }
    const opEl = document.querySelector("#nsk-frame .nsk-post .content-item");
    if (opEl) map.set("0", opEl);
    return map;
  }

  function renderChatRoom(room, preserveScroll = false) {
    if (!room || state.activePmPeer) return;
    _nativeFloorMap = room.isNativePage ? buildNativeFloorIndex() : null;
    const titleEl = document.getElementById("nsc-chat-title");
    const subEl = document.getElementById("nsc-chat-subtitle");
    const actionsEl = document.getElementById("nsc-chat-actions");
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!titleEl || !msgsEl) return;

    titleEl.textContent = room.title;
    titleEl.classList.add("is-copyable");
    titleEl.title = `点击复制帖子链接 (${location.origin}/post-${room.pid}-1)`;
    const copyTipEl = document.getElementById("nsc-chat-copy-tip");
    if (copyTipEl) copyTipEl.classList.remove("is-show");
    const totalPages = room.pages.length || 1;
    subEl.innerHTML = `
      ${room.catName ? `<span>版块: ${escHtml(room.catName)}</span>` : ""}
      <span>楼主: ${escHtml(state.opAuthor || "查看首楼")}</span>
      <span>已加载 ${room.flatComments.length} 条回复 (${state.loadedPages.size}/${totalPages} 页)</span>
    `;

    actionsEl.innerHTML = "";

    const jumpBox = document.createElement("div");
    jumpBox.className = "nsc-floor-jump-box";
    jumpBox.innerHTML = `<input type="text" class="nsc-floor-jump-input" placeholder="楼层#" title="输入楼层号回车直达（如 4）" /><button type="button" class="nsc-floor-jump-btn">直达</button>`;
    const jInput = jumpBox.querySelector("input");
    const jBtn = jumpBox.querySelector("button");
    jBtn.addEventListener("click", () => jumpToFloor(jInput.value));
    jInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") jumpToFloor(jInput.value);
    });
    actionsEl.appendChild(jumpBox);

    const addBtn = (text, active, onClick, iconHtml = "") => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nsc-pill-btn" + (active ? " is-active" : "");
      b.innerHTML = `${iconHtml}<span>${text}</span>`;
      b.addEventListener("click", () => onClick(b));
      actionsEl.appendChild(b);
      return b;
    };

    if (!room.opObj && room.pages.length > 0 && room.pages[0].href) {
      addBtn("展开首楼", false, async (b) => {
        b.disabled = true;
        b.textContent = "加载中...";
        try {
          const doc = await fetchPostPageDoc(room.pages[0].href);
          if (state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
          const tempMetaMap = extractPostMetaFromTempScript(doc);
          const opNode = doc.querySelector(".nsk-post .content-item");
          if (opNode) {
            room.opObj = extractCommentObject(opNode, true, 1, tempMetaMap);
            state.opAuthor = room.opObj.author;
            renderChatRoom(room, true);
          }
        } catch (_) {
          b.textContent = "加载失败";
        }
      });
    }

    if (room.opObj && state.currentUser && room.opObj.author === state.currentUser) {
      addBtn("编辑主题", false, () => openEditModal(room.opObj, true), ICONS.edit);
    }

    addBtn("只看楼主", state.onlyOp, (b) => {
      state.onlyOp = !state.onlyOp;
      state.onlyMember = "";
      b.classList.toggle("is-active", state.onlyOp);
      applyMessageFilters();
    }, ICONS.opOnly);

    addBtn(state.threadsCollapsed ? "展开楼中楼" : "收起楼中楼", state.threadsCollapsed, (b) => {
      state.threadsCollapsed = !state.threadsCollapsed;
      _expandedThreadFloors.clear();
      const lbl = b.querySelector("span");
      if (lbl) lbl.textContent = state.threadsCollapsed ? "展开楼中楼" : "收起楼中楼";
      b.classList.toggle("is-active", state.threadsCollapsed);
      for (const w of msgsEl.querySelectorAll(".nsc-thread-wrap")) {
        w.classList.toggle("is-collapsed", state.threadsCollapsed);
      }
      for (const t of msgsEl.querySelectorAll(".nsc-react-pill.is-reply[data-thread-toggle='1']")) {
        const sp = t.querySelector("span");
        if (sp) sp.textContent = `${t.dataset.count} 条回复 ${state.threadsCollapsed ? "▸" : "▾"}`;
      }
    }, ICONS.layers);

    const isCollected = state.collectedSet.has(String(room.pid));
    const colBtn = document.createElement("button");
    colBtn.type = "button";
    colBtn.id = "nsc-collect-post-btn";
    colBtn.className = "nsc-pill-btn is-collect" + (isCollected ? " is-active" : "");
    colBtn.innerHTML = `${ICONS.bookmark}<span>${isCollected ? "已收藏" : "收藏"}</span>`;
    colBtn.title = isCollected ? "点击取消收藏该帖子" : "点击收藏该帖子";
    colBtn.addEventListener("click", () => togglePostCollection(room.pid, colBtn));
    actionsEl.appendChild(colBtn);

    syncComposerMode("post");

    const memberMap = new Map();
    const recordMember = (obj) => {
      if (!obj || !obj.author) return;
      const cur = memberMap.get(obj.author) || {
        name: obj.author,
        uid: obj.uid,
        avatar: obj.avatar,
        level: obj.level,
        isOp: obj.isOp,
        count: 0,
      };
      cur.count += 1;
      if (obj.isOp) cur.isOp = true;
      if (!cur.level && obj.level) cur.level = obj.level;
      memberMap.set(obj.author, cur);
    };
    if (room.opObj) recordMember(room.opObj);
    for (const c of room.flatComments) recordMember(c);
    state.members = Array.from(memberMap.values()).sort((a, b) => (b.isOp - a.isOp) || (b.count - a.count));

    msgsEl.innerHTML = "";
    const minLoaded = state.loadedPages.size > 0 ? Math.min(...Array.from(state.loadedPages)) : 1;
    if (room.pages.length > 1 && minLoaded > 1) {
      const prevTip = document.createElement("button");
      prevTip.type = "button";
      prevTip.id = "nsc-prev-waterfall-status";
      prevTip.className = "nsc-load-more-btn";
      prevTip.style.marginTop = "0";
      prevTip.textContent = `↑ 向上滚动或点击加载第 ${minLoaded - 1} 页`;
      prevTip.addEventListener("click", () => tryAutoLoadPrevPage());
      msgsEl.appendChild(prevTip);
    }
    if (room.opObj) {
      msgsEl.appendChild(createMessageNode(room.opObj, true, room.isNativePage));
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(room.flatComments);
    let lastPageShown = room.opObj ? 1 : 0;
    for (const r of roots) {
      if (r.pageNum && r.pageNum !== lastPageShown && room.pages.length > 1) {
        const div = document.createElement("div");
        div.className = "nsc-page-divider";
        div.textContent = `第 ${r.pageNum} 页`;
        msgsEl.appendChild(div);
        lastPageShown = r.pageNum;
      }
      msgsEl.appendChild(createMessageNode(r, false, room.isNativePage));
    }

    if (room.pages.length > 1) {
      const pager = document.createElement("div");
      pager.className = "nsc-chat-pager";
      for (const p of room.pages) {
        const pb = document.createElement("button");
        pb.type = "button";
        pb.dataset.page = String(p.num);
        const isLoaded = state.loadedPages.has(p.num);
        const isCurrent = p.num === (room.currentPageNum || parsePageNumFromUrl(room.url));
        pb.className = "nsc-pager-btn" + (isCurrent ? " is-current" : "") + (isLoaded ? " is-loaded" : "");
        pb.textContent = `第 ${p.label} 页`;
        pb.addEventListener("click", () => {
          openPostInChat({
            postId: room.pid,
            url: p.href,
            title: room.title,
            author: state.opAuthor,
            category: room.catName,
            replies: room.flatComments.length,
          });
        });
        pager.appendChild(pb);
      }
      const wfTip = document.createElement("div");
      wfTip.id = "nsc-waterfall-status";
      wfTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding-bottom:4px;";
      const maxLoaded = Math.max(...Array.from(state.loadedPages));
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层";
      msgsEl.appendChild(pager);
      msgsEl.appendChild(wfTip);
      syncChatPagerUi(room);
    }

    applyMessageFilters();
    if (!preserveScroll) msgsEl.scrollTop = 0;
    enrichVisibleMemberBadges();
  }

  let _badgeIo = null;
  let _badgeQueue = [];
  let _badgeActive = 0;
  const _badgeQueuedSet = new Set();

  function pumpBadgeQueue(room, seq) {
    if (state.activePmPeer || state.currentRoom !== room || seq !== state.chatViewSeq) {
      _badgeQueue = [];
      _badgeQueuedSet.clear();
      return;
    }
    while (_badgeActive < 2 && _badgeQueue.length > 0) {
      const uid = _badgeQueue.shift();
      _badgeQueuedSet.delete(uid);
      if (!uid) continue;
      if (state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
        syncUserBadgeToChatDom(uid, state.userCache[uid]);
        continue;
      }
      _badgeActive++;
      fetchUserProfile(uid, "").then((info) => {
        if (!state.activePmPeer && state.currentRoom === room && seq === state.chatViewSeq && info) {
          syncUserBadgeToChatDom(uid, info);
        }
      }).catch(() => {}).finally(() => {
        _badgeActive = Math.max(0, _badgeActive - 1);
        setTimeout(() => pumpBadgeQueue(room, seq), 120);
      });
    }
  }

  function enrichVisibleMemberBadges() {
    if (_badgeIo) {
      _badgeIo.disconnect();
      _badgeIo = null;
    }
    _badgeQueue = [];
    _badgeQueuedSet.clear();

    const room = state.currentRoom;
    const seq = state.chatViewSeq;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!room || !msgsEl) return;

    const nodes = Array.from(msgsEl.querySelectorAll(".nsc-msg[data-uid], .nsc-thread-item[data-uid]"));
    const pendingNodes = [];
    const seenCached = new Set();
    for (const node of nodes) {
      const uid = node.dataset.uid;
      if (!uid) continue;
      const uc = state.userCache[uid];
      if (uc && Date.now() - uc.ts < 12 * 3600000) {
        if (!seenCached.has(uid)) {
          seenCached.add(uid);
          syncUserBadgeToChatDom(uid, uc);
        }
        continue;
      }
      if (!node.querySelector(".nsc-lv-pill")) {
        pendingNodes.push(node);
      }
    }
    if (pendingNodes.length === 0) return;

    const enqueueUid = (uid) => {
      if (!uid || _badgeQueuedSet.has(uid)) return;
      if (state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
        syncUserBadgeToChatDom(uid, state.userCache[uid]);
        return;
      }
      _badgeQueuedSet.add(uid);
      _badgeQueue.push(uid);
      pumpBadgeQueue(room, seq);
    };

    if (typeof IntersectionObserver !== "function") {
      for (const n of pendingNodes.slice(0, 8)) enqueueUid(n.dataset.uid);
      return;
    }

    _badgeIo = new IntersectionObserver((entries) => {
      if (state.activePmPeer || state.currentRoom !== room || seq !== state.chatViewSeq) {
        if (_badgeIo) { _badgeIo.disconnect(); _badgeIo = null; }
        return;
      }
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const uid = entry.target.dataset.uid;
        if (_badgeIo) _badgeIo.unobserve(entry.target);
        enqueueUid(uid);
      }
    }, { root: msgsEl, rootMargin: "120px 0px" });

    for (const node of pendingNodes) {
      _badgeIo.observe(node);
    }
  }

  function syncUserBadgeToChatDom(uid, info) {
    if (!uid || !info || !info.level || info.level === "--") return;
    const text = info.days && info.days !== "--" ? `${info.level} · ${info.days}` : info.level;
    for (const node of document.querySelectorAll(`.nsc-msg[data-uid="${uid}"], .nsc-thread-item[data-uid="${uid}"]`)) {
      const meta = node.querySelector(".nsc-msg-meta, .nsc-thread-meta");
      if (!meta) continue;
      let pill = meta.querySelector(".nsc-lv-pill");
      if (!pill) {
        pill = document.createElement("span");
        pill.className = "nsc-lv-pill";
        const authorBtn = meta.querySelector(".nsc-msg-author");
        if (authorBtn && authorBtn.nextSibling) meta.insertBefore(pill, authorBtn.nextSibling);
        else meta.appendChild(pill);
      }
      pill.textContent = text;
    }
  }

  function sanitizeSignatureHtml(html) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    tpl.content.querySelectorAll("script, iframe, object, embed, style").forEach((n) => n.remove());
    tpl.content.querySelectorAll("*").forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const nm = attr.name.toLowerCase();
        const val = (attr.value || "").trim().toLowerCase();
        if (nm.startsWith("on") || ((nm === "href" || nm === "src") && val.startsWith("javascript:"))) {
          el.removeAttribute(attr.name);
        }
      }
      if (el.tagName === "A") {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
    });
    return tpl.innerHTML.trim();
  }

  let _nscMdParser = null;
  function renderSimpleMarkdown(md) {
    if (!md) return "";
    const src = String(md);
    try {
      const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const mdCtor = pageWin.markdownit || window.markdownit;
      if (typeof mdCtor === "function") {
        if (!_nscMdParser) _nscMdParser = mdCtor({ html: false, linkify: true, breaks: true });
        return sanitizeSignatureHtml(_nscMdParser.render(src));
      }
    } catch (_) {}
    let s = src
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    s = s.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.replace(/^\n+|\n+$/g, "")}</code></pre>`);
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    s = s.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    s = s.replace(/^&gt;\s?(.*)$/gm, "<blockquote>$1</blockquote>");
    s = s.replace(/\n/g, "<br>");
    return s;
  }

  function renderReactionPills(reactionsEl, obj, isNativePage, isOpCard = false) {
    if (!reactionsEl) return;
    reactionsEl.innerHTML = "";
    if (obj.likes > 0) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "nsc-react-pill is-like" + (obj.upvoted ? " is-voted" : "");
      p.title = "点击点赞";
      p.innerHTML = `${ICONS.like}<span>${obj.likes}</span>`;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerReplyOrVote(obj, "点赞", isNativePage, reactionsEl);
      });
      reactionsEl.appendChild(p);
    }
    if (obj.legs > 0) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "nsc-react-pill is-leg" + (obj.liked ? " is-voted" : "");
      p.title = "点击加鸡腿";
      p.innerHTML = `${ICONS.leg}<span>${obj.legs}</span>`;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerReplyOrVote(obj, "加鸡腿", isNativePage, reactionsEl);
      });
      reactionsEl.appendChild(p);
    }
    if (obj.dislikes > 0) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "nsc-react-pill is-dislike" + (obj.disliked ? " is-voted" : "");
      p.title = "点击踩（反对）";
      p.innerHTML = `${ICONS.dislike}<span>${obj.dislikes}</span>`;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerReplyOrVote(obj, "反对", isNativePage, reactionsEl);
      });
      reactionsEl.appendChild(p);
    }
    const replyCnt = isOpCard
      ? (state.currentRoom && state.currentRoom.flatComments ? state.currentRoom.flatComments.length : 0)
      : (obj.children ? obj.children.length : 0);
    if (replyCnt > 0) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "nsc-react-pill is-reply";
      if (!isOpCard) {
        p.dataset.threadToggle = "1";
        p.dataset.count = String(replyCnt);
      }
      p.title = isOpCard ? `共 ${replyCnt} 条评论` : `${replyCnt} 条楼中楼回复（点击展开/收起）`;
      p.innerHTML = isOpCard
        ? `${ICONS.reply}<span>${replyCnt}</span>`
        : `${ICONS.reply}<span>${replyCnt} 条回复 ${isThreadCollapsedForFloor(obj.floorId) ? "▸" : "▾"}</span>`;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isOpCard) {
          const firstReply = document.querySelector("#nsc-chat-messages .nsc-msg:not(.is-op-card)");
          if (firstReply) firstReply.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        const msgWrap = reactionsEl.closest(".nsc-msg");
        const threadWrap = msgWrap && msgWrap.querySelector(".nsc-thread-wrap");
        if (threadWrap) {
          const collapsed = threadWrap.classList.toggle("is-collapsed");
          if (collapsed) _expandedThreadFloors.delete(String(obj.floorId));
          else _expandedThreadFloors.add(String(obj.floorId));
          const sp = p.querySelector("span");
          if (sp) sp.textContent = `${replyCnt} 条回复 ${collapsed ? "▸" : "▾"}`;
        }
      });
      reactionsEl.appendChild(p);
    }
  }

  function htmlToMarkdown(html) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const isBlockEl = (el) =>
      Boolean(
        el &&
          el.nodeType === 1 &&
          /^(p|div|blockquote|pre|ul|ol|li|h[1-6]|hr|table|thead|tbody|tfoot|tr|details|figure|section|article)$/.test(
            el.tagName.toLowerCase()
          )
      );
    const walk = (node) => {
      if (!node) return "";
      if (node.nodeType === 3) {
        let val = (node.nodeValue || "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r\n?/g, "\n");
        const parentTag = node.parentElement ? node.parentElement.tagName.toLowerCase() : "";
        if (
          /^(ul|ol|table|thead|tbody|tfoot|tr|blockquote)$/.test(parentTag) &&
          !/[^\s]/.test(val)
        ) {
          return "";
        }
        const prev = node.previousSibling;
        const next = node.nextSibling;
        const prevIsBreak = (prev && prev.nodeType === 1 && prev.tagName.toLowerCase() === "br") || isBlockEl(prev);
        const nextIsBreak = (next && next.nodeType === 1 && next.tagName.toLowerCase() === "br") || isBlockEl(next);
        if (!/[^\s]/.test(val) && (prevIsBreak || nextIsBreak || !parentTag)) {
          return "";
        }
        if (prevIsBreak) val = val.replace(/^[ \t\n]+/, "");
        if (nextIsBreak) val = val.replace(/[ \t\n]+$/, "");
        return val;
      }
      if (node.nodeType !== 1) return "";
      const tag = node.tagName.toLowerCase();
      if (tag === "br") return "\n";
      if (tag === "hr") return "\n---\n\n";
      if (tag === "img") {
        const src = (node.getAttribute("src") || "").trim();
        if (!src) return "";
        const stickerMatch = src.match(/\/static\/image\/sticker\/([a-z]+)\/([0-9]+)\./i);
        if (stickerMatch) return `:${stickerMatch[1]}${stickerMatch[2]}:`;
        const alt = (node.getAttribute("alt") || "").replace(/[\r\n]+/g, " ").trim();
        return `![${alt}](${src})`;
      }
      if (tag === "pre") {
        const preClone = node.cloneNode(true);
        preClone.querySelectorAll(".nsc-copy-code-btn").forEach((b) => b.remove());
        const codeEl = preClone.querySelector("code");
        const cls = `${(codeEl && codeEl.className) || ""} ${preClone.className || ""}`;
        const langMatch = cls.match(/(?:^|\s)language-([a-z0-9_+-]+)/i);
        const lang = langMatch ? langMatch[1] : "";
        const code = (preClone.textContent || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        let fence = "```";
        while (code.includes(fence)) fence += "`";
        return `\n${fence}${lang}\n${code}\n${fence}\n\n`;
      }
      if (tag === "code") {
        if (node.parentElement && node.parentElement.tagName.toLowerCase() === "pre") return node.textContent || "";
        const codeTxt = (node.textContent || "").replace(/[\r\n]+/g, " ");
        if (!codeTxt.includes("`")) return `\`${codeTxt}\``;
        let ticks = "``";
        while (codeTxt.includes(ticks)) ticks += "`";
        const pad = codeTxt.startsWith("`") || codeTxt.endsWith("`") ? " " : "";
        return `${ticks}${pad}${codeTxt}${pad}${ticks}`;
      }
      if (tag === "a") {
        let href = (node.getAttribute("href") || "").trim();
        if (typeof parseJumpTargetUrl === "function") {
          const jumpInfo = parseJumpTargetUrl(href);
          if (jumpInfo && jumpInfo.targetUrl) href = jumpInfo.targetUrl;
        }
        const childEls = Array.from(node.children || []);
        const onlyImg =
          childEls.length === 1 &&
          childEls[0].tagName &&
          childEls[0].tagName.toLowerCase() === "img" &&
          !(node.textContent || "").trim();
        if (onlyImg) {
          const imgMd = walk(childEls[0]);
          if (!href || href.startsWith("#")) return imgMd;
          return `[${imgMd}](${href})`;
        }
        const inner = Array.from(node.childNodes).map(walk).join("");
        const txt = inner.trim() || href;
        if (!href || href.startsWith("#")) return txt;
        return `[${txt}](${href})`;
      }
      if (tag === "table") {
        const rowEls = Array.from(node.querySelectorAll("tr"));
        if (rowEls.length === 0) return "";
        const rows = rowEls
          .map((tr) => {
            const cells = Array.from(tr.children || []).filter((c) => c.tagName && /^(th|td)$/i.test(c.tagName));
            return cells.map((cell) =>
              Array.from(cell.childNodes).map(walk).join("").replace(/\s*\n+\s*/g, " ").trim().replace(/\|/g, "\\|")
            );
          })
          .filter((r) => r.length > 0);
        if (rows.length === 0) return "";
        const colCount = Math.max(...rows.map((r) => r.length));
        const padRow = (r) => {
          const copy = r.slice();
          while (copy.length < colCount) copy.push("");
          return `| ${copy.join(" | ")} |`;
        };
        const outRows = [padRow(rows[0]), `| ${Array(colCount).fill("---").join(" | ")} |`];
        for (let i = 1; i < rows.length; i++) outRows.push(padRow(rows[i]));
        return `\n${outRows.join("\n")}\n\n`;
      }
      const inner = Array.from(node.childNodes).map(walk).join("");
      if (tag === "strong" || tag === "b") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}**${m[2]}**${m[3]}` : inner;
      }
      if (tag === "em" || tag === "i") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}*${m[2]}*${m[3]}` : inner;
      }
      if (tag === "del" || tag === "s") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}~~${m[2]}~~${m[3]}` : inner;
      }
      if (/^h([1-6])$/.test(tag)) {
        const txt = inner.trim();
        return txt ? `\n${"#".repeat(Number(RegExp.$1))} ${txt}\n\n` : "";
      }
      if (tag === "blockquote") {
        const trimmed = inner.trim();
        if (!trimmed) return "";
        const lines = trimmed.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n");
        return `\n${lines}\n\n`;
      }
      if (tag === "li") {
        const parentEl = node.parentElement;
        const parentTag = parentEl && parentEl.tagName.toLowerCase();
        let prefix = "- ";
        if (parentTag === "ol") {
          const siblings = Array.from(parentEl.children || []).filter((c) => c.tagName && c.tagName.toLowerCase() === "li");
          const idx = Math.max(0, siblings.indexOf(node)) + 1;
          prefix = `${idx}. `;
        }
        const cleaned = inner.replace(/^\n+|\n+$/g, "");
        if (!cleaned.trim()) return "";
        const liLines = cleaned.split("\n");
        const first = liLines[0].trim();
        const rest = liLines.slice(1).map((l) => (l ? `  ${l}` : "")).join("\n");
        return rest ? `${prefix}${first}\n${rest}\n` : `${prefix}${first}\n`;
      }
      if (tag === "ul" || tag === "ol") {
        const trimmed = inner.replace(/^\n+|\n+$/g, "");
        return trimmed ? `\n${trimmed}\n\n` : "";
      }
      if (tag === "p" || tag === "div") {
        const trimmed = inner.trim();
        return trimmed ? `${trimmed}\n\n` : "";
      }
      return inner;
    };

    const rawMd = Array.from(tpl.content.childNodes).map(walk).join("");
    const lines = rawMd.split("\n");
    const out = [];
    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    for (const line of lines) {
      const fm = line.match(/^\s*(`{3,}|~{3,})/);
      if (fm) {
        const marker = fm[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(?:`{3,}|~{3,})\s*$/.test(line)) {
          inFence = false;
        }
        out.push(line.replace(/[ \t]+$/, ""));
        continue;
      }
      out.push(inFence ? line : line.replace(/[ \t]+$/, ""));
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  let _editModalCtx = null;
  function openEditModal(obj, isTopic = false) {
    if (!obj || !state.currentPostId) return;
    const pid = state.currentPostId;
    const room = state.currentRoom;
    let bd = document.getElementById("nsc-edit-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-edit-backdrop";
      bd.style.cssText =
        "position:fixed;inset:0;z-index:9550;background:rgba(15,23,42,0.40);backdrop-filter:blur(5px);display:none;align-items:center;justify-content:center;padding:16px;";
      bd.innerHTML = `
        <div class="nsc-newpost-modal" role="dialog" aria-label="编辑内容">
          <div class="nsc-newpost-head">
            <span id="nsc-edit-head-title" style="font-size:14.5px;font-weight:700;">编辑内容</span>
            <div style="display:flex;align-items:center;gap:10px;">
              <a id="nsc-edit-orig-link" href="#" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:var(--nsc-accent);text-decoration:none;font-weight:600;">原帖查看 ↗</a>
              <button type="button" id="nsc-edit-close" style="border:none;background:transparent;color:var(--nsc-muted);font-size:16px;cursor:pointer;padding:0 4px;">✕</button>
            </div>
          </div>
          <div class="nsc-newpost-body">
            <div class="nsc-newpost-row" id="nsc-edit-title-row">
              <select class="nsc-newpost-rank" id="nsc-edit-rank" title="设置阅读权限"></select>
              <input type="text" class="nsc-newpost-title" id="nsc-edit-title" placeholder="请输入帖子标题..." />
            </div>
            <div class="nsc-newpost-editor" style="position:relative;">
              ${buildMarkdownToolbarHtml({ id: "nsc-edit-toolbar", expBtnId: "nsc-edit-exp-btn", niTarget: "edit", includeList: true })}
              <textarea class="nsc-newpost-ta" id="nsc-edit-content" placeholder="支持 Markdown 语法，Ctrl+V 可直接粘贴传图，Ctrl+Enter 保存..."></textarea>
            </div>
          </div>
          <div class="nsc-newpost-foot">
            <span id="nsc-edit-status" style="font-size:11.5px;color:var(--nsc-muted);">由原贴 HTML 还原为 Markdown，保存前请核对格式</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="nsc-pill-btn" id="nsc-edit-cancel">取消</button>
              <button type="button" class="nsc-send-btn" id="nsc-edit-submit">保存修改</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(bd);

      const closeEdit = () => { bd.style.display = "none"; bd.classList.remove("is-open"); };
      bd._nscCloseEdit = closeEdit;
      let _editDownOnBackdrop = false;
      let _editGuardTimer = 0;
      bd.addEventListener("mousedown", (e) => {
        _editDownOnBackdrop = e.target === bd;
      });
      bd.addEventListener("click", (e) => {
        const downOnBackdrop = _editDownOnBackdrop;
        _editDownOnBackdrop = false;
        if (downOnBackdrop && e.target === bd) {
          const modal = bd.querySelector(".nsc-newpost-modal");
          if (modal) {
            modal.classList.remove("is-guard-shake");
            void modal.offsetWidth;
            modal.classList.add("is-guard-shake");
            clearTimeout(_editGuardTimer);
            _editGuardTimer = setTimeout(() => {
              modal.classList.remove("is-guard-shake");
            }, 420);
          }
          if (edStatus) {
            edStatus.textContent = "为防误触已禁用点空白关闭，请点击右上角 ✕ 或「取消」";
          }
        }
      });
      bd.querySelector("#nsc-edit-close").addEventListener("click", closeEdit);
      bd.querySelector("#nsc-edit-cancel").addEventListener("click", closeEdit);

      const edContent = bd.querySelector("#nsc-edit-content");
      const edTitle = bd.querySelector("#nsc-edit-title");
      const edRank = bd.querySelector("#nsc-edit-rank");
      const edStatus = bd.querySelector("#nsc-edit-status");
      const edSubmit = bd.querySelector("#nsc-edit-submit");

      bindMarkdownToolbar(bd.querySelector("#nsc-edit-toolbar"), edContent);

      attachStickerPicker(bd.querySelector("#nsc-edit-exp-btn"), edContent, bd.querySelector(".nsc-newpost-editor"));
      initNodeImageUi(bd);
      NodeImage.bindPasteAndDrop(edContent, "edit", "#nsc-edit-status");

      const doSaveEdit = async () => {
        if (!_editModalCtx) return;
        const { obj: curObj, isTopic: curIsTopic, pid: curPid } = _editModalCtx;
        const newContent = typeof sanitizeMarkdownBeforeSubmit === "function"
          ? sanitizeMarkdownBeforeSubmit(edContent.value)
          : edContent.value.trim();
        const newTitle = edTitle.value.trim();
        if (!newContent) {
          edStatus.textContent = "正文内容不能为空";
          edContent.focus();
          return;
        }
        if (curIsTopic && !newTitle) {
          edStatus.textContent = "主题标题不能为空";
          edTitle.focus();
          return;
        }
        if (!curIsTopic && !curObj.commentId) {
          edStatus.textContent = "未获取到 commentId，请点击右上角「原帖查看」修改";
          return;
        }
        edSubmit.disabled = true;
        edSubmit.textContent = "保存中...";
        edStatus.textContent = "正在提交修改...";
        try {
          const endpoint = curIsTopic ? "/api/content/edit-discussion" : "/api/content/edit-comment";
          const nextRank = Number(edRank ? edRank.value : 0) || 0;
          const payload = curIsTopic
            ? { content: newContent, mode: "edit-discussion", title: newTitle, postId: Number(curPid), rank: nextRank }
            : { content: newContent, mode: "edit-comment", commentId: Number(curObj.commentId) };
          const resp = await fetch(endpoint, {
            method: "POST",
            credentials: "include",
            headers: getNodeSeekPostHeaders(),
            body: JSON.stringify(payload),
          });
          const resJson = await resp.json().catch(() => ({}));
          if (!resp.ok || resJson.success === false) {
            throw new Error(resJson.message || `HTTP ${resp.status}`);
          }
          if (curIsTopic && state.currentRoom && state.currentRoom.pid === curPid) {
            state.currentRoom.rank = nextRank;
          }
          edStatus.textContent = "修改成功，正在刷新内容...";
          const targetPage = curIsTopic ? 1 : curObj.pageNum || 1;
          const pDoc = await fetchPostPageDoc(`/post-${curPid}-${targetPage}`);
          if (!state.activePmPeer && state.currentRoom && state.currentRoom.pid === curPid && state.currentPostId === curPid) {
            const tempMetaMap = extractPostMetaFromTempScript(pDoc);
            if (curIsTopic) {
              state.currentRoom.title = newTitle;
              const opEl = pDoc.querySelector(".nsk-post .content-item");
              if (opEl) {
                const updatedOp = extractCommentObject(opEl, true, 1, tempMetaMap);
                state.currentRoom.opObj = updatedOp;
              }
            } else {
              const updatedEl = pDoc.querySelector(`ul.comments li.content-item[id="${curObj.floorId}"]`) ||
                pDoc.querySelector(`ul.comments li.content-item[data-comment-id="${curObj.commentId}"]`);
              if (updatedEl) {
                const updatedObj = extractCommentObject(updatedEl, false, targetPage, tempMetaMap);
                const idx = state.currentRoom.flatComments.findIndex((c) => c.floorId === curObj.floorId);
                if (idx >= 0) {
                  updatedObj.isOp = state.currentRoom.flatComments[idx].isOp;
                  state.currentRoom.flatComments[idx] = updatedObj;
                }
              }
            }
            const msgsEl = document.getElementById("nsc-chat-messages");
            const prevTop = msgsEl ? msgsEl.scrollTop : 0;
            renderChatRoom(state.currentRoom, true);
            if (msgsEl) msgsEl.scrollTop = prevTop;
          }
          closeEdit();
        } catch (err) {
          edStatus.textContent = "保存失败: " + err.message;
        } finally {
          edSubmit.disabled = false;
          edSubmit.textContent = "保存修改";
        }
      };

      edSubmit.addEventListener("click", doSaveEdit);
      edContent.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          doSaveEdit();
        }
      });
    }

    _editModalCtx = { obj, isTopic, pid };
    bd.querySelector("#nsc-edit-head-title").textContent = isTopic ? `编辑主题 #${pid}` : `编辑 #${obj.floorId}楼 评论`;
    bd.querySelector("#nsc-edit-orig-link").href = isTopic ? `/post-${pid}-1` : `/post-${pid}-${obj.pageNum || 1}#${obj.floorId}`;
    const titleRow = bd.querySelector("#nsc-edit-title-row");
    const titleInp = bd.querySelector("#nsc-edit-title");
    const edRankEl = bd.querySelector("#nsc-edit-rank");
    titleRow.style.display = isTopic ? "flex" : "none";
    titleInp.value = isTopic ? (room && room.title) || "" : "";
    if (edRankEl) {
      edRankEl.style.display = isTopic ? "" : "none";
      if (isTopic) {
        const curRank = room && room.rank !== undefined ? Number(room.rank) : 0;
        const rawUserRank = typeof getCurrentUserRank === "function" ? getCurrentUserRank() : null;
        const userRank = typeof rawUserRank === "number" && Number.isFinite(rawUserRank) && rawUserRank >= 0 ? rawUserRank : null;
        const opts = [
          { value: 0, label: "公开" },
          { value: 1, label: "Lv.1" },
          { value: 2, label: "Lv.2" },
          { value: 3, label: "Lv.3" },
          { value: 4, label: "Lv.4" },
          { value: 5, label: "Lv.5" },
          { value: 6, label: "Lv.6" },
          { value: 255, label: "私有" },
        ];
        edRankEl.innerHTML = opts.map((opt) => {
          const aboveUser = userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank;
          const disabled = aboveUser && opt.value !== curRank;
          const text = disabled ? `Lv.${opt.value} (需Lv.${opt.value})` : opt.label;
          return `<option value="${opt.value}"${disabled ? " disabled" : ""}>${text}</option>`;
        }).join("");
        edRankEl.value = String(opts.some((opt) => opt.value === curRank) ? curRank : 0);
      }
    }
    bd.querySelector("#nsc-edit-content").value = htmlToMarkdown(obj.bodyHtml || "");
    bd.querySelector("#nsc-edit-status").textContent = "由原贴 HTML 还原为 Markdown，保存前请核对格式";
    NodeImage.syncDots();
    bd.style.display = "flex";
    bd.classList.add("is-open");
    setTimeout(() => bd.querySelector(isTopic ? "#nsc-edit-title" : "#nsc-edit-content").focus(), 40);
  }

  function findNativePinMenuItem(nativeLi) {
    if (!nativeLi) return null;
    return Array.from(nativeLi.querySelectorAll(".comment-menu .menu-item")).find((m) => {
      const txt = (m.textContent || "").trim();
      const ttl = (m.getAttribute("title") || "").trim();
      const hasPushpin = Boolean(m.querySelector('use[href*="pushpin"], use[xlink\\:href*="pushpin"], use[href="#pin"], use[xlink\\:href="#pin"]'));
      return hasPushpin || txt === "置顶" || txt === "取消置顶" || ttl.includes("置顶");
    }) || null;
  }

  function syncPinBadgeInDom(floorId, isPinned) {
    const node = document.getElementById(`nsc-floor-${floorId}`);
    if (!node) return;
    const meta = node.querySelector(".nsc-msg-meta, .nsc-thread-meta");
    if (meta) {
      let pill = meta.querySelector(".nsc-pin-pill");
      if (isPinned && !pill) {
        pill = document.createElement("span");
        pill.className = "nsc-pin-pill";
        pill.innerHTML = `${ICONS.pin}<span>置顶</span>`;
        const floorTag = meta.querySelector(".nsc-floor-tag");
        if (floorTag && floorTag.nextSibling) meta.insertBefore(pill, floorTag.nextSibling);
        else meta.appendChild(pill);
      } else if (!isPinned && pill) {
        pill.remove();
      }
    }
    const barBtn = node.querySelector(".nsc-hover-bar .nsc-hb-btn.is-pin");
    if (barBtn) {
      barBtn.classList.toggle("is-active", isPinned);
      barBtn.title = isPinned ? `取消置顶 #${floorId}楼` : `置顶 #${floorId}楼`;
    }
  }

  function triggerPinViaHiddenIframe(postId, pageNum, floorId) {
    return withHiddenIframe(`/post-${postId}-${pageNum || 1}`, {
      pollMs: 220,
      timeoutMs: 7000,
      onPoll(idoc, attempts, finish) {
        const li = idoc.querySelector(`[id="${floorId}"].content-item`);
        const pinItem = findNativePinMenuItem(li);
        if (pinItem) {
          const wasPinned = (pinItem.textContent || "").trim() === "取消置顶";
          pinItem.click();
          setTimeout(() => finish({ ok: true, nextPinned: !wasPinned }), 750);
        } else if (attempts > 16) {
          finish({ ok: false, nextPinned: null });
        }
      },
    }).then((res) => res || { ok: false, nextPinned: null });
  }

  async function togglePinComment(obj, isNativePage, pinBtn) {
    if (!obj || !obj.floorId || obj.floorId === "0") return;
    if (isNativePage) {
      const nativeLi = document.querySelector(`#nsk-frame [id="${obj.floorId}"].content-item`);
      const pinItem = findNativePinMenuItem(nativeLi);
      if (pinItem) {
        const wasPinned = (pinItem.textContent || "").trim() === "取消置顶" || obj.pinned;
        pinItem.click();
        setTimeout(() => {
          const afterItem = findNativePinMenuItem(nativeLi);
          const nowPinned = afterItem ? (afterItem.textContent || "").trim() === "取消置顶" : !wasPinned;
          obj.pinned = nowPinned;
          syncPinBadgeInDom(obj.floorId, obj.pinned);
        }, 450);
        return;
      }
    }
    if (state.currentPostId && pinBtn) {
      pinBtn.disabled = true;
      pinBtn.style.opacity = "0.5";
      const res = await triggerPinViaHiddenIframe(state.currentPostId, obj.pageNum || 1, obj.floorId);
      pinBtn.disabled = false;
      pinBtn.style.opacity = "";
      if (res.ok && res.nextPinned !== null) {
        obj.pinned = res.nextPinned;
        syncPinBadgeInDom(obj.floorId, obj.pinned);
      } else if (state.currentPostUrl) {
        location.href = `/post-${state.currentPostId}-${obj.pageNum || 1}#${obj.floorId}`;
      }
    }
  }

  function buildHoverBar(obj, isNativePage, reactionsEl, isThread = false, isOpCard = false) {
    const bar = document.createElement("div");
    bar.className = "nsc-hover-bar" + (isThread ? " is-thread-bar" : "");

    const btnLike = document.createElement("button");
    btnLike.type = "button";
    btnLike.className = "nsc-hb-btn" + (obj.upvoted ? " is-active" : "");
    btnLike.title = "点赞";
    btnLike.innerHTML = ICONS.like;
    btnLike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "点赞", isNativePage, reactionsEl, bar);
    });

    const btnLeg = document.createElement("button");
    btnLeg.type = "button";
    btnLeg.className = "nsc-hb-btn is-leg" + (obj.liked ? " is-active" : "");
    btnLeg.title = "加鸡腿";
    btnLeg.innerHTML = ICONS.leg;
    btnLeg.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "加鸡腿", isNativePage, reactionsEl, bar);
    });

    const btnDislike = document.createElement("button");
    btnDislike.type = "button";
    btnDislike.className = "nsc-hb-btn is-dislike" + (obj.disliked ? " is-active" : "");
    btnDislike.title = "踩（反对）";
    btnDislike.innerHTML = ICONS.dislike;
    btnDislike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "反对", isNativePage, reactionsEl, bar);
    });

    const isMyPost = Boolean(state.currentUser && state.opAuthor && state.currentUser === state.opAuthor && !isOpCard && obj.floorId !== "0");
    let hasNativePin = false;
    if (isNativePage && !isOpCard && obj.floorId !== "0") {
      const nativeLi = (_nativeFloorMap && _nativeFloorMap.get(String(obj.floorId))) || document.querySelector(`#nsk-frame [id="${obj.floorId}"].content-item`);
      hasNativePin = Boolean(findNativePinMenuItem(nativeLi));
    }

    const btnQuote = document.createElement("button");
    btnQuote.type = "button";
    btnQuote.className = "nsc-hb-btn";
    btnQuote.title = `引用 #${obj.floorId}楼`;
    btnQuote.innerHTML = ICONS.quote;
    btnQuote.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "引用", isNativePage, reactionsEl, bar);
    });

    const btnReply = document.createElement("button");
    btnReply.type = "button";
    btnReply.className = "nsc-hb-btn";
    btnReply.title = `回复 #${obj.floorId}楼`;
    btnReply.innerHTML = ICONS.reply;
    btnReply.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "回复", isNativePage, reactionsEl, bar);
    });

    bar.appendChild(btnLike);
    bar.appendChild(btnLeg);
    bar.appendChild(btnDislike);
    if (hasNativePin || isMyPost) {
      const btnPin = document.createElement("button");
      btnPin.type = "button";
      btnPin.className = "nsc-hb-btn is-pin" + (obj.pinned ? " is-active" : "");
      btnPin.title = obj.pinned ? `取消置顶 #${obj.floorId}楼` : `置顶 #${obj.floorId}楼`;
      btnPin.innerHTML = ICONS.pin;
      btnPin.addEventListener("click", (e) => {
        e.stopPropagation();
        togglePinComment(obj, isNativePage, btnPin);
      });
      bar.appendChild(btnPin);
    }
    bar.appendChild(btnQuote);
    bar.appendChild(btnReply);

    const isMine = state.currentUser && obj.author === state.currentUser;
    if (isMine) {
      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "nsc-hb-btn";
      btnEdit.title = isOpCard || obj.floorId === "0" ? "编辑主题" : `编辑 #${obj.floorId}楼`;
      btnEdit.innerHTML = ICONS.edit;
      btnEdit.addEventListener("click", (e) => {
        e.stopPropagation();
        openEditModal(obj, isOpCard || obj.floorId === "0");
      });
      bar.appendChild(btnEdit);
    }

    return bar;
  }

  function createMessageNode(obj, isOpCard, isNativePage) {
    const wrap = document.createElement("div");
    const isSelf = state.currentUser && obj.author === state.currentUser;
    const isOpSide = isOpCard || obj.isOp;
    const hasOpInThread = obj.isOp || (obj.children && obj.children.some((c) => c.isOp));
    wrap.className =
      "nsc-msg" +
      (isSelf && !isOpCard ? " is-self" : "") +
      (isOpCard ? " is-op-card" : "") +
      (isOpSide && !isOpCard ? " is-op-bubble" : "") +
      (hasOpInThread ? " nsc-has-op" : "");
    wrap.id = `nsc-floor-${obj.floorId}`;
    wrap.dataset.floor = obj.floorId;
    if (obj.commentId) wrap.dataset.commentId = String(obj.commentId);
    wrap.dataset.author = obj.author;
    wrap.dataset.uid = obj.uid || "";

    const avatarCol = document.createElement("div");
    avatarCol.className = "nsc-avatar-col";
    const avBtn = document.createElement("button");
    avBtn.type = "button";
    avBtn.className = "nsc-avatar-btn";
    avBtn.title = `查看 ${obj.author} 的名片与签名`;
    avBtn.innerHTML = `<img src="${obj.avatar || "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" alt="${obj.author}" />`;
    avBtn.addEventListener("click", () => openUserProfileModal(obj));
    avatarCol.appendChild(avBtn);

    const mainCol = document.createElement("div");
    mainCol.className = "nsc-msg-main";

    const meta = document.createElement("div");
    meta.className = "nsc-msg-meta";
    meta.innerHTML = `
      <button type="button" class="nsc-msg-author"></button>
      ${obj.level ? `<span class="nsc-lv-pill">${obj.level}</span>` : ""}
      ${obj.isOp ? `<span class="nsc-op-pill">楼主</span>` : ""}
      <span class="nsc-floor-tag ${obj.isOp ? "is-op-floor" : ""}">#${obj.floorId}楼</span>
      ${obj.pinned ? `<span class="nsc-pin-pill">${ICONS.pin}<span>置顶</span></span>` : ""}
      ${obj.timeText ? `<span title="${obj.timeTitle}">${obj.timeText}</span>` : ""}
    `;
    const authorBtn = meta.querySelector(".nsc-msg-author");
    authorBtn.textContent = obj.author;
    authorBtn.addEventListener("click", () => openUserProfileModal(obj));
    meta.querySelector(".nsc-floor-tag").addEventListener("click", () => jumpToFloor(obj.floorId));

    const bubbleRow = document.createElement("div");
    bubbleRow.className = "nsc-bubble-row";

    const bubble = document.createElement("div");
    bubble.className = "nsc-bubble";
    bubble.innerHTML = obj.bodyHtml;
    for (const bq of bubble.querySelectorAll("blockquote")) {
      bq.title = "点击展开/收起引用内容";
      bq.addEventListener("click", (e) => {
        if (e.target && e.target.closest("a")) return;
        bq.classList.toggle("is-expanded");
      });
    }
    runBubbleEnhancers(bubble, { isThread: false, isOpCard, obj });

    const reactionsEl = document.createElement("div");
    reactionsEl.className = "nsc-reactions";
    renderReactionPills(reactionsEl, obj, isNativePage, isOpCard);

    const hoverBar = buildHoverBar(obj, isNativePage, reactionsEl, false, isOpCard);
    meta.appendChild(hoverBar);
    bubbleRow.appendChild(bubble);

    mainCol.appendChild(meta);
    mainCol.appendChild(bubbleRow);
    mainCol.appendChild(reactionsEl);

    if (obj.children && obj.children.length > 0) {
      wrap.classList.add("has-thread");
      const threadWrap = document.createElement("div");
      threadWrap.className = "nsc-thread-wrap" + (isThreadCollapsedForFloor(obj.floorId) ? " is-collapsed" : "");

      for (const ch of obj.children) {
        const chIsSelf = state.currentUser && ch.author === state.currentUser;
        const chIsRight = !ch.isOp;
        const ti = document.createElement("div");
        ti.className =
          "nsc-thread-item" +
          (chIsRight ? " is-right" : "") +
          (ch.isOp ? " is-op-thread" : "") +
          (chIsSelf && chIsRight ? " is-self-thread" : "");
        ti.id = `nsc-floor-${ch.floorId}`;
        ti.dataset.floor = ch.floorId;
        if (ch.commentId) ti.dataset.commentId = String(ch.commentId);
        ti.dataset.author = ch.author;
        ti.dataset.uid = ch.uid || "";
        ti.innerHTML = `
          <img class="nsc-t-avatar" src="${ch.avatar || "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" alt="${ch.author}" />
          <div class="nsc-thread-body">
            <div class="nsc-thread-meta">
              <button type="button" class="nsc-msg-author"></button>
              ${ch.level ? `<span class="nsc-lv-pill">${ch.level}</span>` : ""}
              ${ch.isOp ? `<span class="nsc-op-pill">楼主</span>` : ""}
              <span class="nsc-floor-tag">#${ch.floorId}楼</span>
              ${ch.pinned ? `<span class="nsc-pin-pill">${ICONS.pin}<span>置顶</span></span>` : ""}
              <span>${ch.timeText || ""}</span>
            </div>
            <div class="nsc-thread-content">${ch.bodyHtml}</div>
            <div class="nsc-reactions" style="margin-top:3px;"></div>
          </div>
        `;
        ti.querySelector(".nsc-msg-author").textContent = ch.author;
        ti.querySelector(".nsc-t-avatar").addEventListener("click", () => openUserProfileModal(ch));
        ti.querySelector(".nsc-msg-author").addEventListener("click", () => openUserProfileModal(ch));
        ti.querySelector(".nsc-floor-tag").addEventListener("click", () => jumpToFloor(ch.floorId));
        const tc = ti.querySelector(".nsc-thread-content");
        runBubbleEnhancers(tc, { isThread: true, isOpCard: false, obj: ch });
        const chReactions = ti.querySelector(".nsc-reactions");
        renderReactionPills(chReactions, ch, isNativePage);
        const chBar = buildHoverBar(ch, isNativePage, chReactions, true);
        const chMeta = ti.querySelector(".nsc-thread-meta");
        if (chMeta) chMeta.appendChild(chBar);
        threadWrap.appendChild(ti);
      }

      mainCol.appendChild(threadWrap);
    }

    wrap.appendChild(avatarCol);
    wrap.appendChild(mainCol);
    return wrap;
  }

  function refreshNativeFloorCountsIfNeeded() {
    if (state.activePmPeer || !state.currentRoom || !state.currentPostId || state.currentPostId !== state.nativePostId) return;
    const room = state.currentRoom;
    const floorIdx = buildNativeFloorIndex();
    _nativeFloorMap = floorIdx;
    const syncObjFromEl = (obj, el) => {
      if (!obj || !el) return;
      const menu = el.querySelector(":scope > .comment-menu, .comment-menu");
      if (!menu) return;
      const likeMenu = menu.querySelector('.menu-item[title="点赞"]');
      const legMenu = menu.querySelector('.menu-item[title="加鸡腿"]');
      const dislikeMenu = menu.querySelector('.menu-item[title="反对"]');
      const nextLikes = likeMenu && likeMenu.querySelector("span") ? Number(likeMenu.querySelector("span").textContent.trim()) || 0 : obj.likes;
      const nextLegs = legMenu && legMenu.querySelector("span") ? Number(legMenu.querySelector("span").textContent.trim()) || 0 : obj.legs;
      const nextDislikes = dislikeMenu && dislikeMenu.querySelector("span") ? Number(dislikeMenu.querySelector("span").textContent.trim()) || 0 : obj.dislikes;
      const nextUpvoted = Boolean(likeMenu && likeMenu.classList.contains("clicked"));
      const nextLiked = Boolean(legMenu && legMenu.classList.contains("clicked"));
      const nextDisliked = Boolean(dislikeMenu && dislikeMenu.classList.contains("clicked"));
      const pinItem = findNativePinMenuItem(el);
      const nextPinned = Boolean(
        el.querySelector('.pined-comment-badge, .floor-link-wrapper use[href="#pin"]') ||
        (pinItem && (pinItem.textContent || "").trim() === "取消置顶")
      );
      if (
        nextLikes !== obj.likes ||
        nextLegs !== obj.legs ||
        nextDislikes !== obj.dislikes ||
        nextUpvoted !== obj.upvoted ||
        nextLiked !== obj.liked ||
        nextDisliked !== obj.disliked
      ) {
        obj.likes = Math.max(obj.likes, nextLikes);
        obj.legs = Math.max(obj.legs, nextLegs);
        obj.dislikes = Math.max(obj.dislikes, nextDislikes);
        obj.upvoted = obj.upvoted || nextUpvoted;
        obj.liked = obj.liked || nextLiked;
        obj.disliked = obj.disliked || nextDisliked;
        const floorNode = document.getElementById(`nsc-floor-${obj.floorId}`);
        const reactEl = floorNode && floorNode.querySelector(":scope > .nsc-msg-main > .nsc-reactions, :scope > .nsc-thread-body > .nsc-reactions");
        if (reactEl) renderReactionPills(reactEl, obj, room.isNativePage, obj.floorId === "0");
      }
      if (nextPinned !== obj.pinned) {
        obj.pinned = nextPinned;
        syncPinBadgeInDom(obj.floorId, obj.pinned);
      }
    };
    if (room.opObj) syncObjFromEl(room.opObj, floorIdx.get("0") || document.querySelector("#nsk-frame .nsk-post .content-item"));
    for (const c of room.flatComments) {
      syncObjFromEl(c, floorIdx.get(String(c.floorId)) || document.querySelector(`#nsk-frame ul.comments li.content-item[id="${c.floorId}"]`));
    }
  }

  const _origScrollIntoView = Element.prototype.scrollIntoView;
  let _suppressComposerScrollUntil = 0;
  if (typeof _origScrollIntoView === "function" && !Element.prototype._nscScrollGuardInstalled) {
    Element.prototype._nscScrollGuardInstalled = true;
    Element.prototype.scrollIntoView = function () {
      if (Date.now() < _suppressComposerScrollUntil) {
        const dockEl = document.getElementById("nsc-composer-dock");
        if (dockEl && dockEl.contains(this)) return;
      }
      return _origScrollIntoView.apply(this, arguments);
    };
  }

  function buildQuoteSnippetForFloor(obj, actionTitle) {
    if (!obj) return "";
    if (actionTitle === "回复") {
      return `@${obj.author} #${obj.floorId} `;
    }
    const tpl = document.createElement("template");
    tpl.innerHTML = obj.bodyHtml || "";
    tpl.content.querySelectorAll("blockquote, script, style, .nsc-sd-card, .nsc-vote-card").forEach((n) => n.remove());

    const lines = [{ text: "", isCode: false, isPre: false }];
    const pushNewline = () => {
      lines.push({ text: "", isCode: false, isPre: false });
    };
    const ensureLineStart = () => {
      if (lines[lines.length - 1].text !== "") {
        pushNewline();
      }
    };
    const appendText = (str, isCode, isPre) => {
      const normalized = String(str || "").replace(/\r\n?/g, "\n");
      const parts = normalized.split("\n");
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) pushNewline();
        const cur = lines[lines.length - 1];
        if (isCode) cur.isCode = true;
        if (isPre) cur.isPre = true;
        cur.text += isCode ? parts[i] : parts[i].replace(/[ \t]+/g, " ");
      }
    };
    const walk = (node, inCode = false, inPre = false) => {
      if (!node) return;
      if (node.nodeType === 3) {
        const val = node.nodeValue || "";
        if (inCode || inPre) {
          appendText(val, inCode, inPre);
        } else {
          appendText(val.replace(/[\r\n]+/g, " "), false, false);
        }
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (tag === "br") {
        pushNewline();
        return;
      }
      if (tag === "hr") {
        ensureLineStart();
        appendText("---", false, false);
        pushNewline();
        return;
      }
      if (tag === "pre") {
        ensureLineStart();
        const preClone = node.cloneNode(true);
        preClone.querySelectorAll(".nsc-copy-code-btn").forEach((b) => b.remove());
        const codeText = (preClone.textContent || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        if (codeText) {
          appendText(codeText, true, true);
          pushNewline();
        }
        return;
      }
      if (tag === "code") {
        appendText(node.textContent || "", true, inPre);
        return;
      }
      if (tag === "p" || /^h[1-6]$/.test(tag)) {
        ensureLineStart();
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        ensureLineStart();
        pushNewline();
        return;
      }
      if (tag === "div" || tag === "li" || tag === "tr") {
        ensureLineStart();
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        ensureLineStart();
        return;
      }
      if (tag === "td" || tag === "th") {
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        appendText(" ", false, false);
        return;
      }
      for (const ch of node.childNodes) walk(ch, inCode, inPre);
    };

    for (const ch of tpl.content.childNodes) walk(ch, false, false);

    const cleanedLines = [];
    let blankRun = 0;
    for (const ln of lines) {
      const txt = ln.isPre
        ? ln.text.replace(/[ \t]+$/, "")
        : (ln.isCode ? ln.text.trim() : ln.text.replace(/[ \t]+/g, " ").trim());
      if (!txt) {
        if (cleanedLines.length === 0) continue;
        blankRun++;
        if (blankRun <= 1) cleanedLines.push("");
      } else {
        blankRun = 0;
        cleanedLines.push(txt);
      }
    }
    while (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] === "") {
      cleanedLines.pop();
    }

    const rawText = cleanedLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const excerpt = rawText.length > 2000 ? `${rawText.slice(0, 2000)}...` : rawText;
    if (!excerpt) return `> @${obj.author} #${obj.floorId}\n\n`;
    const quotedLines = excerpt.split("\n").map((ln) => `> ${ln}`).join("\n");
    return `> @${obj.author} #${obj.floorId}\n${quotedLines}\n\n`;
  }

  async function triggerReplyOrVote(obj, actionTitle, isNativePage, reactionsEl, hoverBar) {
    const syncBarCnt = () => {
      if (reactionsEl) renderReactionPills(reactionsEl, obj, isNativePage, obj.floorId === "0");
    };

    if (actionTitle === "引用" || actionTitle === "回复") {
      syncComposerMode("post");
      const snippet = buildQuoteSnippetForFloor(obj, actionTitle);
      if (typeof insertTextToActiveComposer === "function" && insertTextToActiveComposer(snippet, { asLine: true })) {
        return;
      }
    }

    if (isNativePage) {
      const nativeLi = (_nativeFloorMap && _nativeFloorMap.get(String(obj.floorId))) || document.querySelector(`#nsk-frame [id="${obj.floorId}"].content-item`);
      if (nativeLi) {
        const menuItems = Array.from(nativeLi.querySelectorAll(".comment-menu .menu-item"));
        const target = menuItems.find(
          (m) => (m.getAttribute("title") || "") === actionTitle || (m.textContent || "").includes(actionTitle)
        );
        if (target) {
          target.click();
          if (actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对") {
            setTimeout(() => {
              const likeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="点赞"]');
              const legMenu = nativeLi.querySelector('.comment-menu .menu-item[title="加鸡腿"]');
              const dislikeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="反对"]');
              const likeSpan = likeMenu && likeMenu.querySelector("span");
              const legSpan = legMenu && legMenu.querySelector("span");
              const dislikeSpan = dislikeMenu && dislikeMenu.querySelector("span");
              if (likeSpan) obj.likes = Number(likeSpan.textContent.trim()) || obj.likes;
              if (legSpan) obj.legs = Number(legSpan.textContent.trim()) || obj.legs;
              if (dislikeSpan) obj.dislikes = Number(dislikeSpan.textContent.trim()) || obj.dislikes;
              if (likeMenu && likeMenu.classList.contains("clicked")) obj.upvoted = true;
              if (legMenu && legMenu.classList.contains("clicked")) obj.liked = true;
              if (dislikeMenu && dislikeMenu.classList.contains("clicked")) obj.disliked = true;
              syncBarCnt();
            }, 350);
          }
          return;
        }
      }
    }

    if ((actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对") && obj.commentId) {
      if (actionTitle === "反对" && !window.confirm("确定要踩（反对）该楼层吗？NodeSeek 将消耗 2 个鸡腿")) {
        return;
      }
      const apiPath =
        actionTitle === "点赞"
          ? "/api/statistics/upvote"
          : actionTitle === "加鸡腿"
            ? "/api/statistics/like"
            : "/api/statistics/dislike";
      try {
        const resp = await fetch(apiPath, {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ commentId: Number(obj.commentId), action: "add" }),
        });
        const resJson = await resp.json().catch(() => ({}));
        if (resp.ok && resJson.success !== false) {
          if (actionTitle === "点赞") {
            obj.upvoted = true;
            obj.likes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.likes + 1;
          } else if (actionTitle === "加鸡腿") {
            obj.liked = true;
            obj.legs = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.legs + 1;
          } else {
            obj.disliked = true;
            obj.dislikes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.dislikes + 1;
          }
          syncBarCnt();
        }
      } catch (_) {}
      return;
    }

    if (state.currentPostUrl) {
      location.href = `${state.currentPostUrl}#${obj.floorId}`;
    }
  }

  function applyMessageFilters() {
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;
    for (const msg of msgsEl.querySelectorAll(".nsc-msg")) {
      if (isMemberHidden(msg.dataset.author)) {
        msg.classList.add("is-hidden-filter");
        continue;
      }
      if (msg.classList.contains("is-op-card")) {
        msg.classList.remove("is-hidden-filter");
        continue;
      }
      let hide = false;
      if (state.onlyOp && !msg.classList.contains("nsc-has-op")) hide = true;
      if (state.onlyMember) {
        const hasMember =
          msg.dataset.author === state.onlyMember ||
          Array.from(msg.querySelectorAll(".nsc-thread-item")).some((t) => t.dataset.author === state.onlyMember);
        if (!hasMember) hide = true;
      }
      msg.classList.toggle("is-hidden-filter", hide);
    }
  }

  registerBubbleEnhancer({ id: "floor-ref", priority: 20, run: linkifyFloorReferences });

  // ==========================================================================
  // Module: 08-profile-right.js
  // ==========================================================================
  async function fetchUserProfile(uid, nameFallback) {
    const cached = uid ? state.userCache[uid] : null;
    if (cached && cached.v >= 2 && Date.now() - cached.ts < 12 * 3600000) {
      return cached;
    }
    const info = {
      v: 2,
      uid: uid || "",
      name: nameFallback || "Seeker",
      avatar: uid ? `/avatar/${uid}.png` : "",
      level: "--",
      days: "--",
      legs: "--",
      stars: "--",
      posts: "--",
      comments: "--",
      fans: "--",
      bio: "",
      signature: "",
      readme: "",
      ts: Date.now(),
    };
    if (!uid) return info;

    try {
      const resp = await fetch(`/api/account/getInfo/${uid}?readme=1`, { credentials: "include" });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.success && data.detail) {
          const d = data.detail;
          info.name = d.member_name || info.name;
          info.level = d.rank !== undefined ? `Lv ${d.rank}` : "--";
          info.legs = d.coin !== undefined ? String(d.coin) : "--";
          info.stars = d.stardust !== undefined ? String(d.stardust) : "--";
          info.posts = d.nPost !== undefined ? String(d.nPost) : "--";
          info.comments = d.nComment !== undefined ? String(d.nComment) : "--";
          info.fans = d.fans !== undefined ? String(d.fans) : "--";
          info.bio = d.bio || "";
          info.signature = d.signature || d.sign || "";
          info.readme = d.readme || "";
          if (d.created_at) {
            const days = Math.max(1, Math.floor((Date.now() - new Date(d.created_at).getTime()) / 86400000));
            info.days = `${days}天`;
          }
          state.userCache[uid] = info;
          pruneTimedCache(state.userCache, 400, 300);
          scheduleSaveJson(LS.USER_CACHE, state.userCache);
          return info;
        }
      }
    } catch (_) {}

    return info;
  }

  function extractUsersFromTempScript(doc) {
    const out = [];
    const seen = new Set();
    const cfg = parseTempScriptConfig(doc);
    if (!cfg) return out;
    try {

      const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        const uid = node.member_id || node.uid || node.user_id || node.follow_id || node.fan_id;
        const name = node.member_name || node.username || node.name || node.nick;
        if (uid && name && typeof name === "string" && String(uid) !== String(cfg.user && cfg.user.member_id)) {
          const suid = String(uid);
          if (!seen.has(suid)) {
            seen.add(suid);
            out.push({ uid: suid, name: name.trim(), avatar: `/avatar/${suid}.png` });
          }
        }
        for (const k of Object.keys(node)) {
          if (k === "user") continue;
          walk(node[k]);
        }
      };
      walk(cfg);
    } catch (_) {}
    return out;
  }

  function extractUsersFromDom(doc) {
    const out = [];
    const seen = new Set();
    const scopes = doc.querySelectorAll("#nsk-frame-block a[href*='/space/'], #nsk-body-left a[href*='/space/'], .nsk-container a[href*='/space/']");
    for (const a of scopes) {
      if (a.closest(".user-card, header, .hover-user-card, .nsk-new-member-board")) continue;
      const m = (a.getAttribute("href") || "").match(/\/space\/(\d+)/);
      if (!m) continue;
      const uid = m[1];
      if (seen.has(uid)) continue;
      const card = a.closest("li, .fan-item, .follow-item, .item, div") || a.parentElement;
      const img = card ? card.querySelector("img") : null;
      const avatar = img ? img.getAttribute("src") : `/avatar/${uid}.png`;
      let name = a.textContent.trim();
      if (!name && card) {
        const nmEl = card.querySelector("a[href*='/space/']:not(:empty), .username, .Username");
        if (nmEl) name = nmEl.textContent.trim();
      }
      if (!name) name = a.getAttribute("title") || `用户#${uid}`;
      seen.add(uid);
      out.push({ uid, name, avatar });
    }
    return out;
  }

  function fetchFansViaHiddenIframe(url) {
    return withHiddenIframe(url, {
      pollMs: 250,
      timeoutMs: 4500,
      onPoll(idoc, attempts, finish) {
        const found = extractUsersFromDom(idoc);
        if (found.length > 0 || attempts > 16) finish(found);
      },
    }).then((res) => res || []);
  }

  async function fetchFansOrFollow(type) {
    const store = type === "follow" ? state.followData : state.fansData;
    if (store.loading) return;
    store.loading = true;
    store.error = null;
    renderRightBody();

    try {
      let list = [];
      // 首选 NodeSeek 官方 JSON 接口：/api/fans/follow 与 /api/fans/fans
      const apiResp = await fetch(`/api/fans/${type}`, {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (apiResp.ok) {
        const data = await apiResp.json().catch(() => null);
        const rawList =
          (data && Array.isArray(data.memberList) && data.memberList) ||
          (data && Array.isArray(data.list) && data.list) ||
          (data && Array.isArray(data.data) && data.data) ||
          [];
        if (rawList.length > 0) {
          const seen = new Set();
          for (const m of rawList) {
            const uid = String(m.member_id || m.uid || m.user_id || m.id || "").trim();
            const name = String(m.member_name || m.username || m.name || m.nick || "").trim();
            if (!uid && !name) continue;
            const key = uid || name;
            if (seen.has(key)) continue;
            seen.add(key);
            list.push({
              uid,
              name: name || `用户#${uid}`,
              avatar: uid ? `/avatar/${uid}.png` : "",
            });
          }
        }
      }

      if (list.length === 0) {
        const url = `/fans?type=${type}`;
        const resp = await fetch(url, { credentials: "include" });
        if (resp.ok) {
          const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
          list = extractUsersFromDom(doc);
          if (list.length === 0) {
            list = extractUsersFromTempScript(doc);
          }
        }
        if (list.length === 0) {
          list = await fetchFansViaHiddenIframe(url);
        }
      }
      store.items = list;
      store.loaded = true;
    } catch (err) {
      store.error = err.message;
    } finally {
      store.loading = false;
      renderRightBody();
    }
  }

  async function fetchUserLastSpeak(uid) {
    if (!uid) return null;
    const cached = state.lastSpeakCache[uid];
    if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
      return cached;
    }

    try {
      const res = await fetch(`/api/content/list-comments?uid=${uid}&page=1`, {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !data.success || !Array.isArray(data.comments) || data.comments.length === 0) {
        const emptyObj = { timeStr: "暂无发言", timestampMs: 0, title: "", link: "", postId: "", ts: Date.now() };
        state.lastSpeakCache[uid] = emptyObj;
        pruneTimedCache(state.lastSpeakCache, 500, 350);
        scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
        return emptyObj;
      }

      const first = data.comments[0];
      const postId = String(first.post_id || "");
      const floorId = Number(first.floor_id) || 0;
      const title = first.title || `帖子 #${postId}`;
      const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
      const postUrl = `/post-${postId}-${pageIndex}`;

      let timeStr = "近期发言";
      let timestampMs = 0;

      if (first.created_at || first.createdAt) {
        const ms = new Date(first.created_at || first.createdAt).getTime();
        if (!Number.isNaN(ms) && ms > 0) {
          timestampMs = ms;
          timeStr = formatRelativeFromMs(ms);
        }
      }

      if (!timestampMs && postId) {
        const pRes = await fetch(postUrl, { credentials: "include" });
        if (pRes.ok) {
          const pDoc = new DOMParser().parseFromString(await pRes.text(), "text/html");
          const targetLi = floorId > 0 ? pDoc.getElementById(String(floorId)) : null;
          const timeEl = targetLi ? targetLi.querySelector(".date-created time") : null;
          if (timeEl) {
            const dt = timeEl.getAttribute("datetime") || "";
            const ttl = timeEl.getAttribute("title") || "";
            const ms = dt ? new Date(dt).getTime() : ttl ? new Date(ttl.replace(/\//g, "-")).getTime() : 0;
            if (ms > 0 && !Number.isNaN(ms)) timestampMs = ms;
            timeStr = formatChineseTime(timeEl.textContent, dt, ttl) || "近期发言";
          }
        }
      }

      const result = {
        timeStr,
        timestampMs,
        title,
        postId,
        floorId,
        link: `${postUrl}#${floorId}`,
        postUrl,
        ts: Date.now(),
      };
      state.lastSpeakCache[uid] = result;
      pruneTimedCache(state.lastSpeakCache, 500, 350);
      scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
      return result;
    } catch (_) {
      return { timeStr: "查询失败", timestampMs: 0, title: "", link: "", postId: "", ts: 0 };
    }
  }

  function highlightSearchMatch(text, terms) {
    const raw = String(text || "");
    if (!raw) return "";
    const cleanTerms = Array.isArray(terms)
      ? terms.map((t) => String(t || "").trim()).filter(Boolean)
      : [];
    if (cleanTerms.length === 0) return escHtml(raw);
    const uniqueTerms = Array.from(new Set(cleanTerms)).sort((a, b) => b.length - a.length);
    const escaped = uniqueTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const re = new RegExp(`(${escaped.join("|")})`, "gi");
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      if (m.index > last) out += escHtml(raw.slice(last, m.index));
      out += `<mark class="nsc-hl">${escHtml(m[0])}</mark>`;
      last = m.index + m[0].length;
    }
    if (last < raw.length) out += escHtml(raw.slice(last));
    return out;
  }

  function parseSearchTerms(query) {
    return String(query || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }

  function matchSpaceOrHubItem(it, terms) {
    if (!terms || terms.length === 0) return true;
    const hay = `${it.title || ""} ${it.text || ""} ${it.category || ""} ${it.author || it.member_name || ""}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  }

  function getContentItemKey(it, kind) {
    if (!it) return "";
    if (kind === "comments") {
      const pid = String(it.post_id || "");
      const hasFloor = it.floor_id !== undefined && it.floor_id !== null && it.floor_id !== "";
      const fid = hasFloor ? Number(it.floor_id) : (it.id || it.created_at || "");
      return `${pid}_${fid}`;
    }
    return String(it.post_id || it.postId || it.id || "");
  }

  const IDX_IDB_TTL_MS = 7 * 24 * 3600 * 1000;
  function getIdxIdbKey(uid, kind) {
    return `idx_${uid}_${kind}`;
  }

  async function saveContentIndexToIdb(uid, kind, st) {
    if (!uid || !kind || !st || typeof nscIdbSet !== "function") return;
    try {
      await nscIdbSet(getIdxIdbKey(uid, kind), {
        items: Array.isArray(st.items) ? st.items : [],
        page: Number(st.page) || 0,
        noMore: Boolean(st.noMore),
        fullIndexed: Boolean(st.fullIndexed),
        ts: Date.now(),
      });
    } catch (_) {}
  }

  async function hydrateContentIndexFromIdb(uid, kind, st) {
    if (!uid || !kind || !st || st._idbHydrated || st._idbHydrating || typeof nscIdbGet !== "function") return false;
    st._idbHydrating = true;
    try {
      const cached = await nscIdbGet(getIdxIdbKey(uid, kind));
      st._idbHydrated = true;
      if (!cached || !Array.isArray(cached.items)) return false;
      if (cached.ts && Date.now() - cached.ts > IDX_IDB_TTL_MS) return false;
      if (cached.items.length === 0 && !cached.fullIndexed && !cached.noMore) return false;
      const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
      for (const r of cached.items) {
        const k = getContentItemKey(r, kind);
        if (k && !seen.has(k)) {
          seen.add(k);
          st.items.push(r);
        }
      }
      st.page = Math.max(Number(st.page) || 0, Number(cached.page) || 0);
      if (cached.noMore) st.noMore = true;
      if (cached.fullIndexed) st.fullIndexed = true;
      if (kind === "collections") {
        for (const r of st.items) {
          const pid = String(r.post_id || r.postId || r.id || "");
          if (pid) state.collectedSet.add(pid);
        }
        state.collectionsLoaded = true;
      }
      return true;
    } catch (_) {
      st._idbHydrated = true;
      return false;
    } finally {
      st._idbHydrating = false;
    }
  }

  function buildContentListUrl(uid, kind, page) {
    if (kind === "comments") return `/api/content/list-comments?uid=${encodeURIComponent(uid)}&page=${page}`;
    if (kind === "collections") return `/api/statistics/list-collection?page=${page}`;
    return `/api/content/list-discussions?uid=${encodeURIComponent(uid)}&page=${page}`;
  }

  function extractContentRows(json, kind) {
    if (!json) return [];
    if (kind === "comments") return json.comments || json.data || json.list || [];
    if (kind === "collections") return json.collections || json.data || json.list || [];
    return json.discussions || json.data || json.list || [];
  }

  function syncCollectionsCacheIfNeeded(kind, items) {
    if (kind !== "collections") return;
    for (const r of items || []) {
      const pid = String(r.post_id || r.postId || r.id || "");
      if (pid) state.collectedSet.add(pid);
    }
    state.collectionsLoaded = true;
    saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 300));
  }

  async function runControlledContentIndex({ st, uid, kind, mode = "auto", isStale, onUpdate }) {
    if (!st || !uid || st.fullLoading || st.loading) return;
    if (st.searchQuery === undefined) st.searchQuery = "";
    const runMode = mode === "sync" ? "sync" : mode === "full" ? "full" : (st.fullIndexed || st.noMore ? "sync" : "full");
    st._indexMode = runMode;
    st.fullLoading = true;
    st.error = null;
    st.fullProgress = runMode === "sync" ? "增量同步中..." : "正在准备全量索引...";
    if (typeof onUpdate === "function") onUpdate();

    try {
      if (runMode === "sync") {
        const existingKeys = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        let insertOffset = 0;
        let newlyTotal = 0;
        let page = 1;
        while (!isStale()) {
          const json = await apiGetJson(buildContentListUrl(uid, kind, page));
          const rows = extractContentRows(json, kind);
          if (!Array.isArray(rows) || rows.length === 0) {
            if (existingKeys.size === 0 && !isStale()) {
              st.noMore = true;
              st.fullIndexed = true;
            }
            break;
          }
          let hitExisting = false;
          const pageNew = [];
          for (const r of rows) {
            const k = getContentItemKey(r, kind);
            if (!k) continue;
            if (existingKeys.has(k)) {
              hitExisting = true;
            } else {
              existingKeys.add(k);
              pageNew.push(r);
            }
          }
          if (pageNew.length > 0) {
            st.items.splice(insertOffset, 0, ...pageNew);
            insertOffset += pageNew.length;
            newlyTotal += pageNew.length;
            syncCollectionsCacheIfNeeded(kind, pageNew);
          }
          await saveContentIndexToIdb(uid, kind, st);
          st.fullProgress = `增量同步第 ${page} 页 (+${newlyTotal})`;
          if (!isStale() && typeof onUpdate === "function") onUpdate();
          if (hitExisting || rows.length < 15 || isStale()) {
            if (existingKeys.size === 0 && rows.length < 15 && !isStale()) {
              st.noMore = true;
              st.fullIndexed = true;
            }
            break;
          }
          page++;
          await new Promise((r) => setTimeout(r, 150));
        }
        await saveContentIndexToIdb(uid, kind, st);
      } else {
        if (mode === "full" && (st.fullIndexed || st.noMore)) {
          st.page = 0;
          st.noMore = false;
          st.fullIndexed = false;
        }
        let nextPage = Math.max(1, (st.page || 0) + 1);
        let contiguousPage = st.page || 0;
        const completedPages = new Set();
        let done = false;
        let hasError = false;
        const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        const hadInitialItems = seen.size > 0;
        let prependOffset = 0;
        let hitExistingOnEarly = false;

        const worker = async () => {
          while (!done && !isStale()) {
            const curPage = nextPage++;
            try {
              const json = await apiGetJson(buildContentListUrl(uid, kind, curPage));
              const rows = extractContentRows(json, kind);
              if (!Array.isArray(rows) || rows.length === 0) {
                done = true;
                break;
              }
              const pageNew = [];
              for (const r of rows) {
                const k = getContentItemKey(r, kind);
                if (!k) continue;
                if (seen.has(k)) {
                  hitExistingOnEarly = true;
                } else {
                  seen.add(k);
                  pageNew.push(r);
                }
              }
              if (pageNew.length > 0) {
                if (hadInitialItems && !hitExistingOnEarly && curPage <= 3) {
                  st.items.splice(prependOffset, 0, ...pageNew);
                  prependOffset += pageNew.length;
                } else {
                  st.items.push(...pageNew);
                }
                syncCollectionsCacheIfNeeded(kind, pageNew);
              }
              completedPages.add(curPage);
              while (completedPages.has(contiguousPage + 1)) {
                contiguousPage++;
              }
              st.page = Math.max(st.page || 0, contiguousPage);
              await saveContentIndexToIdb(uid, kind, st);
              st.fullProgress = `全量索引第 ${curPage} 页 · 已获取 ${st.items.length} 条`;
              if (!isStale() && typeof onUpdate === "function") onUpdate();
              if (rows.length < 15) {
                done = true;
                break;
              }
              if (isStale()) break;
              await new Promise((r) => setTimeout(r, 150));
            } catch (err) {
              hasError = true;
              done = true;
              throw err;
            }
          }
        };

        await Promise.all([worker(), worker()]);
        if (!hasError && done && !isStale()) {
          st.noMore = true;
          st.fullIndexed = true;
          await saveContentIndexToIdb(uid, kind, st);
        }
      }
    } catch (err) {
      if (!isStale()) st.error = err.message || "索引失败";
    } finally {
      st.fullLoading = false;
      st.fullProgress = "";
      st._indexMode = "";
      if (!isStale() && typeof onUpdate === "function") onUpdate();
    }
  }

  function runSpaceFullIndex(store, kind, mode = "auto") {
    if (!store || !store.uid) return Promise.resolve();
    const st = kind === "comments" ? store.comments : store.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-space-backdrop");
      return !bd || !bd.classList.contains("is-open") || String(_spaceModalState.uid) !== String(store.uid);
    };
    return runControlledContentIndex({
      st,
      uid: store.uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserSpaceIfOpen(store.uid);
      },
    });
  }

  function runHubFullIndex(kind, mode = "auto") {
    detectCurrentUser();
    const uid = state.currentUserId;
    if (!uid) return Promise.resolve();
    const st = kind === "comments"
      ? state.hubData.comments
      : kind === "collections"
        ? state.hubData.collections
        : state.hubData.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-hub-backdrop");
      return !bd || !bd.classList.contains("is-open") || state.hubTab !== kind;
    };
    return runControlledContentIndex({
      st,
      uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserHubIfOpen();
      },
    });
  }

  const _userSpaceCache = new Map();
  const MAX_SPACE_CACHE = 15;
  const SPACE_CACHE_TTL_MS = 5 * 60 * 1000;
  const _spaceModalState = { uid: "", info: null, tab: "posts", sigHtml: "" };

  function getOrCreateUserSpaceStore(infoOrUid, nameFallback) {
    const info =
      infoOrUid && typeof infoOrUid === "object"
        ? infoOrUid
        : { uid: String(infoOrUid || "").trim(), name: nameFallback || `用户 #${infoOrUid}`, avatar: infoOrUid ? `/avatar/${infoOrUid}.png` : "" };
    const uid = String((info && info.uid) || "").trim();
    if (!uid) return null;
    const now = Date.now();
    let entry = _userSpaceCache.get(uid);
    if (entry && now - entry.ts < SPACE_CACHE_TTL_MS) {
      _userSpaceCache.delete(uid);
      _userSpaceCache.set(uid, entry);
      if (info && info.name && info.name !== "Seeker" && !/^用户 #/.test(info.name)) {
        entry.info = { ...entry.info, ...info };
      }
      return entry;
    }
    entry = {
      uid,
      info: info || { uid, name: `用户 #${uid}`, avatar: `/avatar/${uid}.png` },
      posts: { items: [], page: 0, loading: false, noMore: Number(info && info.posts) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      comments: { items: [], page: 0, loading: false, noMore: Number(info && info.comments) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      ts: now,
    };
    _userSpaceCache.set(uid, entry);
    while (_userSpaceCache.size > MAX_SPACE_CACHE) {
      const oldest = _userSpaceCache.keys().next().value;
      if (oldest === undefined) break;
      _userSpaceCache.delete(oldest);
    }
    return entry;
  }

  async function ensureSpaceContentLoaded(store, kind) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (!st._idbHydrated) {
      const hit = await hydrateContentIndexFromIdb(store.uid, kind, st);
      if (hit) renderUserSpaceIfOpen(store.uid);
    }
    if (st.page === 0 && st.items.length === 0 && !st.loading && !st.fullLoading && !st.noMore && !st.fullIndexed) {
      loadSpaceTabPage(store, kind, false);
    }
  }

  async function loadSpaceTabPage(store, kind, reset = false) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (st.loading || st.fullLoading) return;
    if (reset) {
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      st.fullIndexed = false;
      st.fullProgress = "";
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserSpaceIfOpen(store.uid);
    try {
      const nextPage = st.page + 1;
      const endpoint = buildContentListUrl(store.uid, kind, nextPage);
      const json = await apiGetJson(endpoint);
      const rows = extractContentRows(json, kind);
      if (!Array.isArray(rows) || rows.length === 0) {
        st.noMore = true;
      } else {
        const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        for (const r of rows) {
          const k = getContentItemKey(r, kind);
          if (k && !seen.has(k)) {
            st.items.push(r);
            seen.add(k);
          }
        }
        st.page = nextPage;
        store.ts = Date.now();
        if (rows.length < 15) st.noMore = true;
      }
      await saveContentIndexToIdb(store.uid, kind, st);
    } catch (err) {
      st.error = err.message;
    } finally {
      st.loading = false;
      renderUserSpaceIfOpen(store.uid);
    }
  }

  function preloadUserSpace(info) {
    const store = getOrCreateUserSpaceStore(info);
    if (!store) return;
    ensureSpaceContentLoaded(store, "posts");
    ensureSpaceContentLoaded(store, "comments");
  }

  function renderUserSpaceIfOpen(uid) {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd || !bd.classList.contains("is-open")) return;
    if (uid && String(uid) !== String(_spaceModalState.uid)) return;
    renderUserSpaceModal();
  }

  function renderSpaceListResults(store, kind, bodyEl, subbar, closeAllModals, prevTop = 0) {
    if (!store || !bodyEl) return;
    const st = kind === "comments" ? store.comments : store.posts;
    const info = store.info || _spaceModalState.info || {};
    if (st.searchQuery === undefined) st.searchQuery = "";
    const terms = parseSearchTerms(st.searchQuery);
    const isSearching = terms.length > 0;
    const filtered = isSearching ? st.items.filter((it) => matchSpaceOrHubItem(it, terms)) : st.items;

    const statusEl = subbar && subbar.querySelector("#nsc-space-subbar-status");
    if (statusEl) {
      if (st.fullLoading && st.fullProgress) {
        statusEl.textContent = st.fullProgress;
      } else if (isSearching) {
        statusEl.textContent = `匹配 ${filtered.length} / 已载 ${st.items.length} ${kind === "comments" ? "条评论" : "篇主题"}${st.fullIndexed || st.noMore ? "（全量）" : ""}`;
      } else {
        statusEl.textContent = kind === "comments"
          ? `已载入 ${st.items.length} 条历史回复（点击可直达对应楼层）`
          : `已载入 ${st.items.length} 篇主题帖（点击可在工作台阅读）`;
      }
    }

    bodyEl.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载 TA 的历史评论..." : "正在加载 TA 的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "TA 暂无公开评论记录" : "TA 暂未发布主题帖"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      bodyEl.innerHTML = `
        <div class="nsc-empty-state">
          <div>未找到匹配「${escHtml(st.searchQuery.trim())}」的${kind === "comments" ? "评论" : "主题帖"}</div>
          ${!st.fullIndexed && !st.noMore ? `<div style="margin-top:6px;font-size:11.5px;color:var(--nsc-muted);">仅搜索已加载内容，点击「全量索引」或按回车检索全部历史</div>` : ""}
        </div>
      `;
      return;
    }

    const ROW_CAP = 300;
    const truncated = filtered.length > ROW_CAP;
    const displayItems = truncated ? filtered.slice(0, ROW_CAP) : filtered;

    displayItems.forEach((it) => {
      if (kind === "posts") {
        const pid = String(it.post_id || it.id || "");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              ${it.category ? `<span>版块: ${highlightSearchMatch(it.category, terms)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-badge-read">#${escHtml(pid)}</span>
        `;
        row.addEventListener("click", () => {
          closeAllModals();
          openPostInChat({
            postId: pid,
            url: `/post-${pid}-1`,
            title: it.title || `帖子 #${pid}`,
            author: info.name,
            avatar: info.avatar,
          });
        });
        bodyEl.appendChild(row);
      } else {
        const pid = String(it.post_id || "");
        const rawFloor = it.floor_id !== undefined && it.floor_id !== null && it.floor_id !== "" ? Number(it.floor_id) : 1;
        const floor = Number.isFinite(rawFloor) && rawFloor >= 0 ? rawFloor : 1;
        const pageIdx = Math.max(1, Math.ceil(Math.max(1, floor) / 10));
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              <span>#${floor}楼</span>
              ${it.text ? `<span style="max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${highlightSearchMatch(it.text, terms)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-badge-read">直达 #${floor}</span>
        `;
        row.addEventListener("click", () => {
          closeAllModals();
          openPostInChat({
            postId: pid,
            url: `/post-${pid}-${pageIdx}`,
            title: it.title || `帖子 #${pid}`,
            targetFloor: String(floor),
          });
        });
        bodyEl.appendChild(row);
      }
    });

    if (truncated) {
      const capTip = document.createElement("div");
      capTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px 2px;";
      capTip.textContent = isSearching
        ? `仅展示前 ${ROW_CAP} 条匹配结果（共 ${filtered.length} 条），请输入更多关键词缩小范围`
        : `仅展示前 ${ROW_CAP} 条记录（共 ${filtered.length} 条），请输入关键词搜索全部`;
      bodyEl.appendChild(capTip);
    }

    const wf = document.createElement("div");
    wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
    if (isSearching) {
      wf.textContent = !st.fullIndexed && !st.noMore
        ? "仅搜索已加载内容，点击「全量索引」或按回车检索全部历史"
        : `已检索全部已索引内容（共 ${st.items.length} 条）`;
    } else {
      wf.textContent = st.noMore
        ? (kind === "comments" ? "已加载全部评论" : "已加载全部主题帖")
        : st.loading || st.fullLoading
          ? "正在加载更多..."
          : (kind === "comments" ? "下滑自动加载更多评论" : "下滑自动加载更多主题帖");
    }
    bodyEl.appendChild(wf);
    if (prevTop > 0) bodyEl.scrollTop = prevTop;
  }

  function renderUserSpaceModal() {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd) return;
    const modal = bd.querySelector(".nsc-space-modal");
    if (!modal) return;
    const store = getOrCreateUserSpaceStore(_spaceModalState.info);
    if (!store) return;
    const info = store.info || _spaceModalState.info;
    const uid = store.uid;
    const tab = _spaceModalState.tab || "posts";

    if (!modal.dataset.nscSpaceInit) {
      modal.dataset.nscSpaceInit = "1";
      modal.innerHTML = `
        <div class="nsc-hub-head">
          <div class="nsc-hub-user" style="gap:9px;">
            <button type="button" class="nsc-mini-btn" id="nsc-space-back" title="返回用户名片">← 返回名片</button>
            <img id="nsc-space-avatar" src="" loading="lazy" decoding="async" alt="" />
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
                <span id="nsc-space-uname"></span>
                <span class="nsc-lv-pill" id="nsc-space-ulv" style="display:none;"></span>
              </div>
              <div id="nsc-space-usub" style="font-size:11px;color:var(--nsc-muted);"></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex:0 0 auto;">
            <a class="nsc-mini-btn" id="nsc-space-native-link" href="/space/${escHtml(uid)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">访问原版 ↗</a>
            <button type="button" class="nsc-mini-btn" id="nsc-space-close" style="padding:3px 9px;">✕</button>
          </div>
        </div>
        <div class="nsc-hub-tabs" id="nsc-space-tabs"></div>
        <div class="nsc-hub-subbar" id="nsc-space-subbar"></div>
        <div class="nsc-hub-body" id="nsc-space-body"></div>
      `;
      modal.querySelector("#nsc-space-close").addEventListener("click", () => bd.classList.remove("is-open"));
      modal.querySelector("#nsc-space-back").addEventListener("click", () => {
        bd.classList.remove("is-open");
        const pBd = document.getElementById("nsc-profile-backdrop");
        if (pBd) pBd.classList.add("is-open");
      });
      const bodyEl = modal.querySelector("#nsc-space-body");
      let spaceScrollRaf = 0;
      bodyEl.addEventListener("scroll", () => {
        if (spaceScrollRaf) return;
        spaceScrollRaf = requestAnimationFrame(() => {
          spaceScrollRaf = 0;
          if (bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 180) {
            const curStore = _userSpaceCache.get(String(_spaceModalState.uid));
            if (!curStore) return;
            if (_spaceModalState.tab === "posts") loadSpaceTabPage(curStore, "posts", false);
            else if (_spaceModalState.tab === "comments") loadSpaceTabPage(curStore, "comments", false);
          }
        });
      });
    }

    const sameTab = modal.dataset.nscSpaceLastTab === tab && modal.dataset.nscSpaceLastUid === uid;
    const bodyEl = modal.querySelector("#nsc-space-body");
    if (sameTab && tab === "native" && bodyEl && bodyEl.querySelector(".nsc-hub-iframe")) {
      return;
    }
    const prevTop = sameTab && bodyEl ? bodyEl.scrollTop : 0;
    modal.dataset.nscSpaceLastTab = tab;
    modal.dataset.nscSpaceLastUid = uid;

    const avImg = modal.querySelector("#nsc-space-avatar");
    if (avImg) avImg.src = info.avatar || `/avatar/${uid}.png`;
    const unameEl = modal.querySelector("#nsc-space-uname");
    if (unameEl) unameEl.textContent = info.name || `用户 #${uid}`;
    const ulvEl = modal.querySelector("#nsc-space-ulv");
    if (ulvEl) {
      if (info.level && info.level !== "--") {
        ulvEl.textContent = info.level;
        ulvEl.style.display = "inline-block";
      } else {
        ulvEl.style.display = "none";
      }
    }
    const usubEl = modal.querySelector("#nsc-space-usub");
    if (usubEl) {
      usubEl.textContent = `UID: ${uid} · 加入 ${info.days || "--"} · 鸡腿 ${info.legs || "--"} · 星辰 ${info.stars || "--"}`;
    }
    const nativeHrefMap = {
      overview: `/space/${uid}#/general`,
      posts: `/space/${uid}#/discussions`,
      comments: `/space/${uid}#/comments`,
      native: `/space/${uid}`,
    };
    const nativeLnk = modal.querySelector("#nsc-space-native-link");
    if (nativeLnk) nativeLnk.href = nativeHrefMap[tab] || `/space/${uid}`;

    const tabsHost = modal.querySelector("#nsc-space-tabs");
    const tabDefs = [
      { id: "posts", label: `主题帖${info.posts !== "--" && info.posts !== undefined ? ` (${info.posts})` : ""}` },
      { id: "comments", label: `历史评论${info.comments !== "--" && info.comments !== undefined ? ` (${info.comments})` : ""}` },
      { id: "overview", label: "主页资料 / README" },
      { id: "native", label: "原版空间 (换肤)" },
    ];
    tabsHost.innerHTML = tabDefs
      .map((t) => `<button type="button" class="nsc-hub-tab ${tab === t.id ? "is-active" : ""}" data-stab="${escHtml(t.id)}">${escHtml(t.label)}</button>`)
      .join("");
    tabsHost.querySelectorAll("[data-stab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _spaceModalState.tab = btn.dataset.stab;
        const curStore = getOrCreateUserSpaceStore(uid, (_spaceModalState.info && _spaceModalState.info.name) || info.name);
        if (curStore && (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments")) {
          ensureSpaceContentLoaded(curStore, _spaceModalState.tab);
        }
        renderUserSpaceModal();
      });
    });

    const subbar = modal.querySelector("#nsc-space-subbar");
    const isListTab = tab === "posts" || tab === "comments";
    if (!isListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
    }
    bodyEl.style.padding = "";
    bodyEl.style.overflow = "";

    const closeAllModals = () => {
      bd.classList.remove("is-open");
      const pBd = document.getElementById("nsc-profile-backdrop");
      if (pBd) pBd.classList.remove("is-open");
    };

    if (tab === "overview") {
      bodyEl.innerHTML = "";
      const friendActive = isFriend(info.name);
      const blackActive = isBlacklisted(info.name);
      const lastSp = state.lastSpeakCache[uid];
      const domSig = sanitizeSignatureHtml(_spaceModalState.sigHtml || "");
      const apiSig = info.signature ? renderSimpleMarkdown(info.signature) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio ? renderSimpleMarkdown(info.readme) : "";
      const sigContent = domSig || apiSig || apiReadme;

      subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">TA 的社区资料、签名与 README</span>`;
      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;";
      const pmBtn = document.createElement("button");
      pmBtn.type = "button";
      pmBtn.className = "nsc-mini-btn";
      pmBtn.textContent = "发私信";
      pmBtn.addEventListener("click", () => {
        closeAllModals();
        switchChannel("pm", false);
        openPmConversation(info);
      });
      const frBtn = document.createElement("button");
      frBtn.type = "button";
      frBtn.className = "nsc-mini-btn" + (friendActive ? " is-active" : "");
      frBtn.textContent = friendActive ? "已是好友" : "加为好友";
      frBtn.addEventListener("click", () => {
        toggleFriend(info);
        renderUserSpaceModal();
      });
      const bkBtn = document.createElement("button");
      bkBtn.type = "button";
      bkBtn.className = "nsc-mini-btn";
      bkBtn.style.color = "#ff3b30";
      bkBtn.textContent = blackActive ? "移出黑名单" : "加入黑名单";
      bkBtn.addEventListener("click", async () => {
        bkBtn.disabled = true;
        await toggleBlacklist(info);
        renderUserSpaceModal();
      });
      ops.appendChild(pmBtn);
      ops.appendChild(frBtn);
      ops.appendChild(bkBtn);
      subbar.appendChild(ops);

      bodyEl.innerHTML = `
        <div class="nsc-hub-kpi-grid">
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">等级</div><div class="nsc-hub-kpi-val">${escHtml(info.level || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">加入天数</div><div class="nsc-hub-kpi-val">${escHtml(info.days || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">鸡腿 / 星辰</div><div class="nsc-hub-kpi-val">${escHtml(info.legs || "--")} / ${escHtml(info.stars || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">粉丝数</div><div class="nsc-hub-kpi-val">${escHtml(info.fans || "--")}</div></div>
        </div>
        ${info.bio ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人简介</div><div style="font-size:13px;line-height:1.6;">${escHtml(info.bio)}</div></div>` : ""}
        <div class="nsc-space-overview-card">
          <div class="nsc-profile-sig-label">个性签名</div>
          <div class="nsc-profile-sig-body" style="font-size:13px;line-height:1.6;">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
        </div>
        ${apiReadme && (domSig || apiSig) ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人主页 README</div><div style="font-size:13px;line-height:1.6;">${apiReadme}</div></div>` : ""}
        ${lastSp ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">最后发言记录</div><div style="font-size:12.5px;color:var(--nsc-accent);">${escHtml(lastSp.timeStr)}${lastSp.title ? ` · ${escHtml(lastSp.title)}` : ""}</div></div>` : ""}
      `;
      return;
    }

    if (tab === "posts" || tab === "comments") {
      const st = tab === "comments" ? store.comments : store.posts;
      if (st.searchQuery === undefined) st.searchQuery = "";
      const subbarKey = `${uid}:${tab}`;
      if (subbar.dataset.nscSubbarKey !== subbarKey || !subbar.querySelector(".nsc-search-input")) {
        subbar.dataset.nscSubbarKey = subbarKey;
        subbar.innerHTML = `
          <span id="nsc-space-subbar-status" style="font-size:12px;color:var(--nsc-muted);"></span>
          <div class="nsc-subbar-search" style="max-width:560px;">
            <div class="nsc-search-wrap">
              <input type="text" class="nsc-search-input" placeholder="搜索标题${tab === "comments" ? "或评论内容" : ""}（支持空格多词）..." />
              <button type="button" class="nsc-search-clear" title="清空搜索">${ICONS.eraser}</button>
            </div>
            <div class="nsc-ns-switch" role="group" aria-label="索引模式">
              <button type="button" class="nsc-ns-switch-item" id="nsc-space-full-btn" title="从头或断点全量索引全部历史">全量索引</button>
              <button type="button" class="nsc-ns-switch-item" id="nsc-space-sync-btn" title="从第1页增量同步最新内容">增量同步</button>
            </div>
            <button type="button" class="nsc-mini-btn" id="nsc-space-ref-btn"></button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-space-full-btn");
        const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
        const refBtn = subbar.querySelector("#nsc-space-ref-btn");
        inputEl.value = st.searchQuery || "";
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));

        const resolveCurrent = () => {
          const curName = (_spaceModalState.info && _spaceModalState.info.name) || info.name;
          const curStore = getOrCreateUserSpaceStore(uid, curName);
          const curSt = curStore ? (tab === "comments" ? curStore.comments : curStore.posts) : null;
          return { curStore, curSt };
        };

        let isComposing = false;
        const applyQuery = () => {
          const { curStore, curSt } = resolveCurrent();
          if (!curStore || !curSt) return;
          curSt.searchQuery = inputEl.value;
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
        };
        inputEl.addEventListener("compositionstart", () => { isComposing = true; });
        inputEl.addEventListener("compositionend", () => {
          isComposing = false;
          applyQuery();
        });
        inputEl.addEventListener("input", () => {
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          if (isComposing) return;
          applyQuery();
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !isComposing) {
            const { curStore, curSt } = resolveCurrent();
            if (!curStore || !curSt || curSt.fullLoading) return;
            e.preventDefault();
            runSpaceFullIndex(curStore, tab, curSt.fullIndexed || curSt.noMore ? "sync" : "full");
          }
        });
        clearBtn.addEventListener("click", () => {
          inputEl.value = "";
          const { curStore, curSt } = resolveCurrent();
          if (curSt) curSt.searchQuery = "";
          clearBtn.classList.remove("is-visible");
          if (curStore) renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
          inputEl.focus();
        });
        fullBtn.addEventListener("click", () => {
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "full");
        });
        syncBtn.addEventListener("click", () => {
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "sync");
        });
        refBtn.addEventListener("click", () => {
          const { curStore } = resolveCurrent();
          if (curStore) loadSpaceTabPage(curStore, tab, true);
        });
      }

      const inputEl = subbar.querySelector(".nsc-search-input");
      const clearBtn = subbar.querySelector(".nsc-search-clear");
      if (inputEl && document.activeElement !== inputEl && inputEl.value !== (st.searchQuery || "")) {
        inputEl.value = st.searchQuery || "";
      }
      if (clearBtn && inputEl) {
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
      }
      const fullBtn = subbar.querySelector("#nsc-space-full-btn");
      const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
      const isIndexed = Boolean(st.fullIndexed || st.noMore);
      if (fullBtn) {
        fullBtn.textContent = st.fullLoading && st._indexMode !== "sync" ? "索引中..." : "全量索引";
        fullBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode !== "sync" : !isIndexed);
        fullBtn.disabled = Boolean(st.fullLoading);
      }
      if (syncBtn) {
        syncBtn.textContent = st.fullLoading && st._indexMode === "sync" ? "同步中..." : "增量同步";
        syncBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode === "sync" : isIndexed);
        syncBtn.disabled = Boolean(st.fullLoading);
      }
      const refBtn = subbar.querySelector("#nsc-space-ref-btn");
      if (refBtn) {
        refBtn.textContent = st.loading ? "加载中..." : "刷新";
      }

      renderSpaceListResults(store, tab, bodyEl, subbar, closeAllModals, prevTop);
      return;
    }

    bodyEl.innerHTML = "";
    subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">原版空间页面（已套用 macOS 主题）</span>`;
    const reloadBtn = document.createElement("button");
    reloadBtn.type = "button";
    reloadBtn.className = "nsc-mini-btn";
    reloadBtn.textContent = "重新加载";
    reloadBtn.addEventListener("click", () => mountHubThemedIframe(bodyEl, `/space/${uid}`));
    subbar.appendChild(reloadBtn);
    mountHubThemedIframe(bodyEl, `/space/${uid}`);
  }

  function openUserSpaceModal(info, initialTab = "posts", sigHtml = "") {
    if (!info || !info.uid) return;
    let bd = document.getElementById("nsc-space-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-space-backdrop";
      bd.innerHTML = `<div class="nsc-space-modal" role="dialog" aria-label="用户空间主页"></div>`;
      if (typeof bindBackdropSafeClose === "function") {
        bindBackdropSafeClose(bd, () => bd.classList.remove("is-open"));
      } else {
        bd.addEventListener("click", (e) => {
          if (e.target === bd) bd.classList.remove("is-open");
        });
      }
      document.body.appendChild(bd);
    }
    const pBd = document.getElementById("nsc-profile-backdrop");
    if (pBd) pBd.classList.remove("is-open");

    _spaceModalState.uid = String(info.uid);
    _spaceModalState.info = info;
    _spaceModalState.tab = initialTab || "posts";
    if (sigHtml) _spaceModalState.sigHtml = sigHtml;

    const store = getOrCreateUserSpaceStore(info);
    if (store) {
      if (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments") {
        ensureSpaceContentLoaded(store, _spaceModalState.tab);
      }
    }
    bd.classList.add("is-open");
    renderUserSpaceModal();
  }

  let _profileModalSeq = 0;

  async function openUserProfileModal(userObj) {
    const backdrop = document.getElementById("nsc-profile-backdrop");
    const modal = document.getElementById("nsc-profile-modal");
    if (!backdrop || !modal) return;
    const modalSeq = ++_profileModalSeq;

    const cachedSigHtml =
      userObj.signatureHtml ||
      (userObj.uid && state.signatureCache[`uid:${userObj.uid}`]) ||
      ((userObj.author || userObj.name) && state.signatureCache[`name:${userObj.author || userObj.name}`]) ||
      "";

    const rulingState = {
      status: "idle",
      targetName: "",
      rows: [],
      source: "",
      error: "",
      retryAfter: 0,
      pinned: false,
      filter: "all",
    };

    const highlightRulingText = (rawText) => escHtml(String(rawText || "").trim()) || "-";

    const filterRulingRows = (rows, filterKey) => {
      const list = Array.isArray(rows) ? rows : [];
      if (filterKey === "punish") return list.filter((r) => r.kind === "punish");
      if (filterKey === "reward") return list.filter((r) => r.kind === "reward");
      if (filterKey === "mute") return list.filter((r) => r.muteDays > 0);
      if (filterKey === "move") return list.filter((r) => Boolean(r.moveTo));
      return list;
    };

    const renderRulingStrip = (info) => {
      const strip = modal.querySelector("#nsc-p-ruling-strip");
      if (!strip) return;
      const targetName = String((info && info.name) || "").trim();
      const hasValidName = Boolean(targetName && targetName !== "Seeker");

      if (!hasValidName) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-status">管理记录 待识别用户名</span></div>`;
        return;
      }

      if (rulingState.status === "idle" && !state.rulingAutoQuery) {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="nsc-ruling-status">管理记录（已关闭自动查询）</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-manual-btn">查询该用户</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-manual-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, false);
        });
        return;
      }

      if (rulingState.status === "loading" && rulingState.rows.length === 0) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-prefix">管理记录</span><span class="nsc-ruling-status">读取中...</span></div>`;
        return;
      }

      if (rulingState.status === "error" && rulingState.rows.length === 0) {
        const isLimited = rulingState.error === "rate_limited";
        const msg = isLimited
          ? `双源均限流中 (${rulingState.retryAfter || 60}s)`
          : "双源均暂不可用";
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="${isLimited ? "nsc-ruling-warn-text" : "nsc-ruling-status"}"><span class="nsc-ruling-prefix">管理记录</span>${escHtml(msg)}</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-retry-btn">重试</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-retry-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const rows = rulingState.rows || [];
      if (rows.length === 0) {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <div class="nsc-ruling-tags">
              <span class="nsc-ruling-prefix">管理记录</span>
              <span class="nsc-ruling-empty-ok">无管理记录</span>
            </div>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录">${ICONS.refresh}</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const summary = summarizeRulingRows(rows);
      const tagsHtml = summary.tags
        .map((t) => {
          const isAct = rulingState.pinned && rulingState.filter === t.filter;
          return `<button type="button" class="nsc-ruling-tag tone-${escHtml(t.tone)}${isAct ? " is-active" : ""}" data-rfilter="${escHtml(t.filter)}">${escHtml(t.label)}</button>`;
        })
        .join("");

      const srcLabel = rulingState.source === "rulings-web" ? "备用源 nodeseek-rulings" : rulingState.source === "xxboxx" ? "主源 api.xxboxx.de" : "";
      strip.innerHTML = `
        <div class="nsc-ruling-row">
          <div class="nsc-ruling-tags">
            <span class="nsc-ruling-prefix" title="${escHtml(srcLabel || "管理记录")}">管理记录</span>
            ${tagsHtml}
          </div>
          <div class="nsc-ruling-ops">
            ${rulingState.source === "rulings-web" ? `<span class="nsc-ruling-status" style="font-size:10.5px;">备用源</span>` : ""}
            ${rulingState.error === "rate_limited" ? `<span class="nsc-ruling-status" style="font-size:10.5px;">冷却 ${rulingState.retryAfter}s</span>` : ""}
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录">${rulingState.status === "loading" ? "..." : ICONS.refresh}</button>
          </div>
        </div>
        <div class="nsc-ruling-hover-tip" id="nsc-ruling-hover-tip"></div>
      `;

      const hoverTip = strip.querySelector("#nsc-ruling-hover-tip");
      const openPopover = (filterKey, isPinned) => {
        if (!hoverTip) return;
        const previewList = filterRulingRows(rows, filterKey);
        if (previewList.length === 0) return;
        hoverTip.innerHTML = previewList.map((r, idx) => `
          <div class="nsc-ruling-hover-item">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <span><span class="nsc-ruling-kind ${escHtml(r.kind)}">${escHtml(r.kindLabel)}</span> <span style="color:var(--nsc-muted);">#${escHtml(r.recordId || "-")}</span></span>
              <span class="nsc-ruling-time">${escHtml(r.beijingTime || r.relTime || "")}</span>
            </div>
            <div>原因：${highlightRulingText(r.reasonText)}</div>
            <div style="color:var(--nsc-muted);">处理：${highlightRulingText(r.cleanActions)}</div>
            <div class="nsc-ruling-post-row">
              ${r.postTarget
                ? `<button type="button" class="nsc-ruling-post-btn" data-rpost-idx="${idx}">关联内容：${escHtml(r.postTarget.label)}</button>
                   <a href="${escHtml(r.postTarget.href)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:var(--nsc-muted);text-decoration:none;">原帖 ↗</a>`
                : `<span style="font-size:11px;color:var(--nsc-muted);">无关联内容</span>`}
            </div>
          </div>
        `).join("");
        hoverTip.classList.add("is-open");
        hoverTip.classList.toggle("is-pinned", Boolean(isPinned));
        hoverTip.querySelectorAll("[data-rpost-idx]").forEach((b) => {
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            const item = previewList[Number(b.dataset.rpostIdx)];
            if (!item || !item.postTarget) return;
            backdrop.classList.remove("is-open");
            openPostInChat({
              postId: item.postTarget.postId,
              url: item.postTarget.href,
              title: `帖子 #${item.postTarget.postId}`,
              targetFloor: item.postTarget.floorId,
            });
          });
        });
      };
      const closePopover = () => {
        if (hoverTip) hoverTip.classList.remove("is-open", "is-pinned");
      };

      if (rulingState.pinned) {
        openPopover(rulingState.filter, true);
      }

      strip.querySelectorAll(".nsc-ruling-tag").forEach((btn) => {
        const fKey = btn.dataset.rfilter || "all";
        btn.addEventListener("mouseenter", () => {
          if (!rulingState.pinned) openPopover(fKey, false);
        });
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (rulingState.pinned && rulingState.filter === fKey) {
            rulingState.pinned = false;
            closePopover();
          } else {
            rulingState.pinned = true;
            rulingState.filter = fKey;
            openPopover(fKey, true);
          }
          strip.querySelectorAll(".nsc-ruling-tag").forEach((tBtn) => {
            tBtn.classList.toggle("is-active", rulingState.pinned && tBtn.dataset.rfilter === rulingState.filter);
          });
        });
      });
      strip.addEventListener("mouseleave", () => {
        if (!rulingState.pinned) closePopover();
      });

      strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        rulingState.pinned = false;
        closePopover();
        triggerRulingQuery(targetName, true);
      });
    };

    const triggerRulingQuery = async (targetName, force = false) => {
      const cleanName = String(targetName || "").trim();
      if (!cleanName || cleanName === "Seeker") return;
      if (!force && rulingState.targetName === cleanName && rulingState.status !== "idle") return;
      rulingState.targetName = cleanName;
      rulingState.status = "loading";
      rulingState.error = "";
      renderRulingStrip({ name: cleanName });

      const res = await fetchUserRulingRecords(cleanName, force);
      if (modalSeq !== _profileModalSeq || !backdrop.classList.contains("is-open")) return;
      if (res && res.ok) {
        rulingState.status = "ready";
        rulingState.rows = Array.isArray(res.rows) ? res.rows : [];
        rulingState.source = res.source || "";
        rulingState.error = "";
      } else {
        rulingState.error = (res && res.error) || "query_failed";
        rulingState.retryAfter = (res && res.retryAfter) || 0;
        rulingState.rows = Array.isArray(res && res.rows) ? res.rows : [];
        rulingState.source = (res && res.source) || "";
        rulingState.status = rulingState.rows.length > 0 ? "ready" : "error";
      }
      renderRulingStrip({ name: cleanName });
    };

    const renderModal = (info, loading, { scrollToLastSpeak = false } = {}) => {
      const friendActive = isFriend(info.name);
      const blackActive = isBlacklisted(info.name);
      const lastSp = info.uid ? state.lastSpeakCache[info.uid] : null;
      const domSig = sanitizeSignatureHtml(cachedSigHtml);
      const apiSig = info.signature ? renderSimpleMarkdown(info.signature) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio ? renderSimpleMarkdown(info.readme) : "";
      const sigContent = domSig || apiSig || apiReadme;

      modal.innerHTML = `
        <div class="nsc-profile-banner">
          <button type="button" class="nsc-profile-close" id="nsc-p-close">✕</button>
        </div>
        <div class="nsc-profile-body">
          <div class="nsc-profile-head">
            <img src="${info.avatar || "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" />
            <div>
              <div style="font-size:16px;font-weight:700;"></div>
              <div style="font-size:12px;color:var(--nsc-muted);">ID: ${info.uid || "-"} · ${info.level} · 加入 ${info.days}${loading ? " (读取中...)" : ""}</div>
            </div>
          </div>
          <div class="nsc-ruling-strip" id="nsc-p-ruling-strip"></div>
          <div class="nsc-profile-stats">
            <div><div class="nsc-stat-val">${info.legs}</div><div class="nsc-stat-lbl">鸡腿</div></div>
            <div><div class="nsc-stat-val">${info.stars}</div><div class="nsc-stat-lbl">星辰</div></div>
            <div class="${info.uid ? "nsc-stat-clickable" : ""}" id="nsc-p-stat-posts" title="${info.uid ? "点击查看 TA 的主题帖" : ""}"><div class="nsc-stat-val">${info.posts}</div><div class="nsc-stat-lbl">主题</div></div>
            <div class="${info.uid ? "nsc-stat-clickable" : ""}" id="nsc-p-stat-comments" title="${info.uid ? "点击查看 TA 的历史评论" : ""}"><div class="nsc-stat-val">${info.comments}</div><div class="nsc-stat-lbl">评论</div></div>
          </div>
          ${info.bio ? `<div class="nsc-profile-bio">简介：${info.bio.replace(/</g, "&lt;")}</div>` : ""}
          <div class="nsc-profile-sig">
            <div class="nsc-profile-sig-label">个性签名</div>
            <div class="nsc-profile-sig-body">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
            ${apiReadme && (domSig || apiSig) ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed var(--nsc-border);"><div class="nsc-profile-sig-label">个人主页 README</div><div>${apiReadme}</div></div>` : ""}
            ${lastSp ? `<div id="nsc-p-last-speak" class="nsc-last-speak-inline${lastSp.postUrl ? " is-clickable" : ""}" title="${lastSp.postUrl ? "点击在聊天窗口打开该帖子" : ""}">最后发言：${escHtml(lastSp.timeStr)}${lastSp.title ? ` (${escHtml(lastSp.title)})` : ""}</div>` : ""}
          </div>
          <div class="nsc-profile-btns">
            <button type="button" class="${friendActive ? "primary" : ""}" id="nsc-p-friend">${friendActive ? "已是好友" : "加为好友"}</button>
            <button type="button" class="danger" id="nsc-p-black">${blackActive ? "移出黑名单" : "加入黑名单"}</button>
            <button type="button" id="nsc-p-only">本帖只看TA</button>
            <button type="button" id="nsc-p-last">查最后发言</button>
            ${info.uid ? `<button type="button" id="nsc-p-pm">发私信</button>` : `<button type="button" disabled>发私信</button>`}
            ${info.uid ? `<button type="button" id="nsc-p-space">空间主页</button>` : `<button type="button" disabled>空间主页</button>`}
          </div>
        </div>
      `;
      const btnsEl = modal.querySelector(".nsc-profile-btns");
      for (const act of state.registry.userActions || []) {
        if (!act.places || !act.places.includes("profile")) continue;
        if (typeof act.visibleFn === "function" && !act.visibleFn(info)) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = typeof act.labelFn === "function" ? act.labelFn(info) : (act.label || act.id);
        b.addEventListener("click", () => act.onClick(info, { refresh: () => renderModal(info, false) }));
        btnsEl.appendChild(b);
      }
      modal.querySelector(".nsc-profile-head div div:first-child").textContent = info.name;
      modal.querySelector("#nsc-p-close").addEventListener("click", () => backdrop.classList.remove("is-open"));
      const pmBtn = modal.querySelector("#nsc-p-pm");
      if (pmBtn && info.uid) {
        pmBtn.addEventListener("click", () => {
          backdrop.classList.remove("is-open");
          switchChannel("pm", false);
          openPmConversation(info);
        });
      }
      const spaceBtn = modal.querySelector("#nsc-p-space");
      if (spaceBtn && info.uid) {
        spaceBtn.addEventListener("click", () => openUserSpaceModal(info, "posts", cachedSigHtml));
      }
      const statPosts = modal.querySelector("#nsc-p-stat-posts");
      if (statPosts && info.uid) {
        statPosts.addEventListener("click", () => openUserSpaceModal(info, "posts", cachedSigHtml));
      }
      const statComments = modal.querySelector("#nsc-p-stat-comments");
      if (statComments && info.uid) {
        statComments.addEventListener("click", () => openUserSpaceModal(info, "comments", cachedSigHtml));
      }
      modal.querySelector("#nsc-p-friend").addEventListener("click", () => {
        toggleFriend(info);
        renderModal(info, false);
      });
      modal.querySelector("#nsc-p-black").addEventListener("click", async (e) => {
        e.target.disabled = true;
        await toggleBlacklist(info);
        renderModal(info, false);
      });
      modal.querySelector("#nsc-p-only").addEventListener("click", () => {
        state.onlyMember = state.onlyMember === info.name ? "" : info.name;
        state.onlyOp = false;
        applyMessageFilters();
        backdrop.classList.remove("is-open");
      });
      modal.querySelector("#nsc-p-last").addEventListener("click", async (e) => {
        if (!info.uid) return;
        e.target.textContent = "查询中...";
        await fetchUserLastSpeak(info.uid);
        renderModal(info, false, { scrollToLastSpeak: true });
        renderRightBody();
      });
      const lastSpeakEl = modal.querySelector("#nsc-p-last-speak");
      if (lastSpeakEl) {
        if (lastSp && lastSp.postUrl) {
          lastSpeakEl.addEventListener("click", () => {
            backdrop.classList.remove("is-open");
            openPostInChat({
              postId: lastSp.postId,
              url: lastSp.postUrl,
              title: lastSp.title || `帖子 #${lastSp.postId}`,
              author: info.name,
              avatar: info.avatar,
              targetFloor: lastSp.floorId ? String(lastSp.floorId) : "",
            });
          });
        }
        if (scrollToLastSpeak) {
          requestAnimationFrame(() => {
            const sigBox = modal.querySelector(".nsc-profile-sig");
            if (sigBox) sigBox.scrollTop = sigBox.scrollHeight;
            lastSpeakEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
            lastSpeakEl.classList.add("is-highlight");
            setTimeout(() => { if (lastSpeakEl.isConnected) lastSpeakEl.classList.remove("is-highlight"); }, 1400);
          });
        }
      }
      modal.onclick = (e) => {
        if (rulingState.pinned && !e.target.closest("#nsc-p-ruling-strip")) {
          rulingState.pinned = false;
          const ht = modal.querySelector("#nsc-ruling-hover-tip");
          if (ht) ht.classList.remove("is-open", "is-pinned");
          modal.querySelectorAll(".nsc-ruling-tag.is-active").forEach((b) => b.classList.remove("is-active"));
        }
      };
      renderRulingStrip(info);
    };

    backdrop.classList.add("is-open");
    const initName = userObj.author || userObj.name || "Seeker";
    renderModal(
      {
        uid: userObj.uid || "",
        name: initName,
        avatar: userObj.avatar || "",
        level: userObj.level || "--",
        days: "--",
        legs: "--",
        stars: "--",
        posts: "--",
        comments: "--",
        bio: "",
        signature: "",
        readme: "",
      },
      true
    );
    if (state.rulingAutoQuery && initName && initName !== "Seeker") {
      triggerRulingQuery(initName, false);
    }

    const fullInfo = await fetchUserProfile(userObj.uid, initName);
    if (modalSeq !== _profileModalSeq) return;
    if (fullInfo && userObj.uid) {
      syncUserBadgeToChatDom(userObj.uid, fullInfo);
    }
    if (backdrop.classList.contains("is-open")) {
      renderModal(fullInfo, false);
      if (state.rulingAutoQuery && fullInfo && fullInfo.name && fullInfo.name !== "Seeker" && rulingState.status === "idle") {
        triggerRulingQuery(fullInfo.name, false);
      }
      if (fullInfo && fullInfo.uid) {
        preloadUserSpace(fullInfo);
      }
    } else if (fullInfo && fullInfo.uid && String(_spaceModalState.uid) === String(fullInfo.uid)) {
      getOrCreateUserSpaceStore(fullInfo);
      _spaceModalState.info = fullInfo;
      renderUserSpaceIfOpen(fullInfo.uid);
    }
  }

  async function runBatchLastSpeakQuery(items) {
    if (state.batchQuery.running) {
      state.batchQuery.stopRequested = true;
      return;
    }
    const targets = (items || []).filter((u) => {
      if (!u.uid) return false;
      const c = state.lastSpeakCache[u.uid];
      return !(c && Date.now() - c.ts < 30 * 60 * 1000);
    });
    if (targets.length === 0) {
      renderRightBody();
      renderUserHubIfOpen();
      return;
    }
    state.batchQuery = { running: true, done: 0, total: targets.length, stopRequested: false };
    renderRightBody();
    renderUserHubIfOpen();

    for (const u of targets) {
      if (state.batchQuery.stopRequested) break;
      await fetchUserLastSpeak(u.uid);
      state.batchQuery.done += 1;
      if (state.batchQuery.done % 4 === 0 || state.batchQuery.done === state.batchQuery.total) {
        renderRightBody();
        renderUserHubIfOpen();
      }
      if (!state.batchQuery.stopRequested && state.batchQuery.done < state.batchQuery.total) {
        await new Promise((r) => setTimeout(r, 260));
      }
    }
    state.batchQuery.running = false;
    state.batchQuery.stopRequested = false;
    renderRightBody();
    renderUserHubIfOpen();
  }

  function renderUserListPane(container, listItems, storeObj, typeLabel, onRemove) {
    const toolbar = document.createElement("div");
    toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:5px;";
    const sortBtn = document.createElement("button");
    sortBtn.type = "button";
    sortBtn.className = "nsc-mini-btn" + (storeObj.sortByActive ? " is-active" : "");
    sortBtn.style.flex = "1";
    sortBtn.title = "按最后发言时间排序";
    sortBtn.textContent = "排序";
    sortBtn.addEventListener("click", () => {
      storeObj.sortByActive = !storeObj.sortByActive;
      renderRightBody();
    });

    const batchBtn = document.createElement("button");
    batchBtn.type = "button";
    batchBtn.className = "nsc-mini-btn" + (state.batchQuery.running ? " is-active" : "");
    batchBtn.style.flex = "1";
    batchBtn.title = state.batchQuery.running ? "点击停止批量查询" : "一键查询当前列表全部用户的最后发言时间";
    batchBtn.textContent = state.batchQuery.running ? `${state.batchQuery.done}/${state.batchQuery.total}` : "查询";
    batchBtn.addEventListener("click", () => runBatchLastSpeakQuery(listItems));

    const refBtn = document.createElement("button");
    refBtn.type = "button";
    refBtn.className = "nsc-mini-btn";
    refBtn.style.flex = "1";
    refBtn.title = `刷新${typeLabel}列表`;
    refBtn.textContent = storeObj.loading ? "同步" : "刷新";
    refBtn.addEventListener("click", () => {
      fetchFansOrFollow(typeLabel === "好友" ? "follow" : "fans");
    });

    toolbar.appendChild(sortBtn);
    toolbar.appendChild(batchBtn);
    toolbar.appendChild(refBtn);
    container.appendChild(toolbar);

    if (storeObj.loading && listItems.length === 0) {
      const tip = document.createElement("div");
      tip.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      tip.textContent = `正在同步${typeLabel}列表...`;
      container.appendChild(tip);
      return;
    }

    let items = [...listItems];
    if (storeObj.sortByActive) {
      items.sort((a, b) => {
        const ta = (state.lastSpeakCache[a.uid] && state.lastSpeakCache[a.uid].timestampMs) || 0;
        const tb = (state.lastSpeakCache[b.uid] && state.lastSpeakCache[b.uid].timestampMs) || 0;
        return tb - ta;
      });
    }

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      empty.textContent = typeLabel === "好友" ? "暂无关注好友，可在名片中加好友或点刷新" : "暂无粉丝记录，可点刷新";
      container.appendChild(empty);
      return;
    }

    for (const u of items) {
      const cachedSpeak = u.uid ? state.lastSpeakCache[u.uid] : null;
      const row = document.createElement("div");
      row.className = "nsc-qq-item";
      row.innerHTML = `
        <div class="nsc-qq-main">
          <img class="nsc-qq-avatar" src="${u.avatar || (u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png")}" loading="lazy" decoding="async" />
          <div class="nsc-qq-info">
            <div class="nsc-qq-name"></div>
            <div class="nsc-qq-sub">${cachedSpeak ? `最后发言: ${cachedSpeak.timeStr}` : "点右侧眼睛查最后发言"}</div>
          </div>
          <button type="button" class="nsc-eye-btn" title="查询最后发言时间">${ICONS.eye}</button>
          <button type="button" class="nsc-icon-btn nsc-u-pm" title="发送私信">${ICONS.pm}</button>
          <button type="button" class="nsc-icon-btn danger nsc-u-rm" title="移除">${ICONS.trash}</button>
        </div>
        ${cachedSpeak && cachedSpeak.title ? `<div class="nsc-last-speak-box" title="点击在聊天窗口打开该帖子"><div class="nsc-last-speak-title">${cachedSpeak.title}</div></div>` : ""}
      `;
      row.querySelector(".nsc-qq-name").textContent = u.name;

      row.querySelector(".nsc-qq-main").addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        openUserProfileModal(u);
      });

      const eyeBtn = row.querySelector(".nsc-eye-btn");
      eyeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!u.uid || eyeBtn.classList.contains("is-loading")) return;
        eyeBtn.classList.add("is-loading");
        delete state.lastSpeakCache[u.uid];
        await fetchUserLastSpeak(u.uid);
        renderRightBody();
      });

      row.querySelector(".nsc-u-pm").addEventListener("click", (e) => {
        e.stopPropagation();
        if (u.uid) {
          switchChannel("pm", false);
          openPmConversation(u);
        }
      });

      row.querySelector(".nsc-u-rm").addEventListener("click", (e) => {
        e.stopPropagation();
        onRemove(u);
      });

      const speakBox = row.querySelector(".nsc-last-speak-box");
      if (speakBox && cachedSpeak && cachedSpeak.postUrl) {
        speakBox.addEventListener("click", () => {
          openPostInChat({
            postId: cachedSpeak.postId,
            url: cachedSpeak.postUrl,
            title: cachedSpeak.title,
            author: u.name,
            avatar: u.avatar,
            targetFloor: cachedSpeak.floorId ? String(cachedSpeak.floorId) : "",
          });
        });
      }

      container.appendChild(row);
    }
  }

  function renderUnloggedRightCard(containerEl) {
    if (!containerEl) return;
    if (containerEl.querySelector(".nsc-guest-card")) return;
    const signInSrc = document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]');
    const regSrc = document.querySelector('#nsk-right-panel-container a[href*="register"], header a[href*="register"]');
    const signInHref = (signInSrc && signInSrc.getAttribute("href")) || "/signIn.html";
    const regHref = (regSrc && regSrc.getAttribute("href")) || "/register.html";
    containerEl.innerHTML = `
      <div class="nsc-guest-card">
        <div class="nsc-guest-head">
          <div class="nsc-guest-avatar">${ICONS.opOnly}</div>
          <div class="nsc-guest-info">
            <div class="nsc-guest-title">未登录 NodeSeek</div>
            <div class="nsc-guest-desc">登录后可使用消息、好友、签到与发帖等功能</div>
          </div>
        </div>
        <div class="nsc-guest-actions">
          <a class="nsc-guest-btn is-primary" href="${escHtml(signInHref)}">登录</a>
          <a class="nsc-guest-btn" href="${escHtml(regHref)}">注册</a>
        </div>
      </div>
    `;
  }

  function sanitizeExternalHttpUrl(rawUrl, allowRelative = false) {
    const raw = String(rawUrl || "").trim();
    if (!raw) return "";
    if (/^(?:javascript|data|vbscript):/i.test(raw)) return "";
    if (allowRelative && raw.startsWith("/")) return raw;
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const u = new URL(withProto);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.toString();
    } catch (_) {
      return "";
    }
  }

  function requestRemoteText(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest === "function") {
        GM_xmlhttpRequest({
          method: "GET",
          url,
          headers: { Accept: "application/json, text/plain, */*", "Cache-Control": "no-cache" },
          timeout: 12000,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) resolve(res.responseText || "");
            else reject(new Error(`HTTP ${res.status}`));
          },
          onerror: () => reject(new Error("网络请求失败")),
          ontimeout: () => reject(new Error("请求超时")),
        });
        return;
      }
      fetch(url, { cache: "no-store" })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then(resolve, reject);
    });
  }

  function normalizeRestockItems(payload) {
    let rawList = [];
    if (Array.isArray(payload)) {
      rawList = payload;
    } else if (payload && typeof payload === "object") {
      const candidate =
        payload.items ||
        payload.list ||
        payload.data ||
        payload.products ||
        payload.stocks ||
        payload.plans ||
        payload.records;
      if (Array.isArray(candidate)) {
        rawList = candidate;
      } else if (candidate && typeof candidate === "object") {
        rawList = Object.values(candidate);
      } else {
        const vals = Object.values(payload).filter((v) => v && typeof v === "object");
        if (vals.length > 0) rawList = vals;
      }
    }
    return rawList
      .filter((x) => x && typeof x === "object")
      .map((it) => {
        const name = String(it.name || it.title || it.product || it.plan || it.server || it.model || "未命名商品").trim();
        const provider = String(it.provider || it.merchant || it.vendor || it.host || it.shop || "").trim();
        const price = String(it.price || it.cost || it.amount || "").trim();
        const region = String(it.region || it.datacenter || it.location || it.dc || it.node || "").trim();
        const url = sanitizeExternalHttpUrl(it.url || it.link || it.buy_url || it.href || "", true);
        const updated = String(it.updated_at || it.updatedAt || it.time || it.checked_at || "").trim();
        let inStock = null;
        const boolVal = it.in_stock ?? it.inStock ?? it.available ?? it.is_available;
        if (typeof boolVal === "boolean") {
          inStock = boolVal;
        } else if (typeof it.stock === "number" || typeof it.qty === "number" || typeof it.count === "number") {
          const n = Number(it.stock ?? it.qty ?? it.count);
          if (!Number.isNaN(n)) inStock = n > 0;
        } else {
          const stText = String(it.status ?? it.stock ?? it.state ?? "").trim();
          if (/in.?stock|available|有货|充足|现货|true|yes|ok/i.test(stText)) inStock = true;
          else if (/out|sold.?out|unavail|无货|缺货|售罄|false|no|0/i.test(stText)) inStock = false;
        }
        const stockLabel =
          it.stock_label ||
          (typeof it.stock === "number" && it.stock > 0 ? `余 ${it.stock}` : inStock === true ? "有货" : inStock === false ? "缺货" : String(it.status || "未知"));
        return { name, provider, price, region, url, updated, inStock, stockLabel };
      });
  }

  async function fetchRestockMonitorData() {
    const apiUrl = sanitizeExternalHttpUrl(state.restockApiUrl, true);
    if (!apiUrl) {
      state.restockData = { items: [], loading: false, error: null, ts: 0 };
      if ((state.rightPanelMode || "social") === "restock") renderRightBody();
      return;
    }
    if (state.restockData.loading) return;
    state.restockData.loading = true;
    state.restockData.error = null;
    if ((state.rightPanelMode || "social") === "restock") renderRightBody();
    try {
      const txt = await requestRemoteText(apiUrl);
      const parsed = JSON.parse(txt);
      state.restockData.items = normalizeRestockItems(parsed);
      state.restockData.ts = Date.now();
    } catch (err) {
      state.restockData.error = err.message || "拉取失败";
    } finally {
      state.restockData.loading = false;
      if ((state.rightPanelMode || "social") === "restock") renderRightBody();
    }
  }

  function loadSeekMailAliases() {
    const raw = loadJson("nsc_v7_seekli_aliases", null);
    if (Array.isArray(raw)) return raw.map((s) => String(s || "").trim()).filter(Boolean);
    return state.currentUser ? [`${state.currentUser}@seek.li`] : [];
  }

  function saveSeekMailAliases(list) {
    saveJson("nsc_v7_seekli_aliases", list);
  }

  function renderRightPanelModeContent(mode, tabsEl, scrollEl) {
    if (!scrollEl) return;
    if (tabsEl) tabsEl.style.display = "none";
    scrollEl.innerHTML = "";

    if (mode === "restock") {
      const cfgCard = document.createElement("div");
      cfgCard.style.cssText = "padding:10px;border-radius:11px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);margin-bottom:9px;display:flex;flex-direction:column;gap:7px;";
      cfgCard.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--nsc-text);display:inline-flex;align-items:center;gap:5px;">
            <span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.server}</span>
            补货监控
          </span>
          <button type="button" class="nsc-mini-btn" id="nsc-rs-doc-btn" title="查看参考接口说明">post-1088748-1</button>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <input type="text" class="nsc-search-input" id="nsc-rs-url" placeholder="配置补货 JSON API 地址..." style="flex:1;height:27px;font-size:11.5px;" />
          <button type="button" class="nsc-mini-btn" id="nsc-rs-save" style="height:27px;">保存</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:10.5px;color:var(--nsc-muted);" id="nsc-rs-meta">${state.restockData.ts ? `更新于 ${formatRelativeFromMs(state.restockData.ts)}` : "支持标准 JSON 列表接口"}</span>
          <button type="button" class="nsc-mini-btn" id="nsc-rs-refresh">${state.restockData.loading ? "拉取中..." : "刷新"}</button>
        </div>
      `;
      const urlInput = cfgCard.querySelector("#nsc-rs-url");
      urlInput.value = state.restockApiUrl || "";
      cfgCard.querySelector("#nsc-rs-doc-btn").addEventListener("click", () => {
        openPostInChat({ postId: "1088748", url: "/post-1088748-1", title: "补货监控接口参考 #1088748" });
      });
      const saveAndFetch = () => {
        const nextUrl = sanitizeExternalHttpUrl(urlInput.value, true);
        if (urlInput.value.trim() && !nextUrl) {
          const metaEl = cfgCard.querySelector("#nsc-rs-meta");
          if (metaEl) {
            metaEl.textContent = "请输入有效的 http(s):// 地址";
            metaEl.style.color = "#ff3b30";
          }
          return;
        }
        state.restockApiUrl = nextUrl;
        localStorage.setItem(LS.RESTOCK_API_URL, nextUrl);
        state.restockData = { items: [], loading: false, error: null, ts: 0 };
        fetchRestockMonitorData();
      };
      cfgCard.querySelector("#nsc-rs-save").addEventListener("click", saveAndFetch);
      urlInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveAndFetch();
        }
      });
      cfgCard.querySelector("#nsc-rs-refresh").addEventListener("click", () => fetchRestockMonitorData());
      scrollEl.appendChild(cfgCard);

      if (!state.restockApiUrl) {
        const tip = document.createElement("div");
        tip.style.cssText = "padding:18px 10px;text-align:center;font-size:12px;color:var(--nsc-muted);line-height:1.6;";
        tip.innerHTML = `<div>尚未配置补货监控 API 地址</div><div style="font-size:11px;margin-top:4px;">可参考 <span style="color:var(--nsc-accent);font-weight:600;">post-1088748-1</span> 填入 JSON 数据源</div>`;
        scrollEl.appendChild(tip);
        return;
      }

      if (!state.restockData.ts && !state.restockData.loading && !state.restockData.error) {
        fetchRestockMonitorData();
        return;
      }

      if (state.restockData.loading && state.restockData.items.length === 0) {
        const tip = document.createElement("div");
        tip.style.cssText = "padding:20px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        tip.textContent = "正在拉取补货监控数据...";
        scrollEl.appendChild(tip);
        return;
      }

      if (state.restockData.error) {
        const errEl = document.createElement("div");
        errEl.style.cssText = "padding:14px 10px;text-align:center;font-size:12px;color:#ff3b30;";
        errEl.textContent = `拉取失败：${state.restockData.error}`;
        scrollEl.appendChild(errEl);
        return;
      }

      if (state.restockData.items.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:18px 10px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        empty.textContent = "接口未返回商品库存条目";
        scrollEl.appendChild(empty);
        return;
      }

      const sortedItems = [...state.restockData.items].sort((a, b) => (a.inStock === true ? 0 : 1) - (b.inStock === true ? 0 : 1));
      sortedItems.forEach((it) => {
        const card = document.createElement("div");
        const isIn = it.inStock === true;
        const isOut = it.inStock === false;
        card.style.cssText = `padding:9px 10px;border-radius:10px;margin-bottom:6px;background:var(--nsc-bg-card);border:1px solid ${isIn ? "rgba(52,199,89,0.45)" : "var(--nsc-border)"};opacity:${isOut ? "0.66" : "1"};cursor:${it.url ? "pointer" : "default"};transition:border-color 0.13s ease;`;
        const badgeStyle = isIn
          ? "background:rgba(52,199,89,0.14);color:#16a34a;border:1px solid rgba(52,199,89,0.38);"
          : "background:var(--nsc-hover);color:var(--nsc-muted);border:1px solid var(--nsc-border);";
        const metaParts = [it.provider, it.region, it.price].filter(Boolean);
        card.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="font-size:12.5px;font-weight:600;color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(it.name)}</div>
            <span style="font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;flex:0 0 auto;${badgeStyle}">${escHtml(it.stockLabel)}</span>
          </div>
          ${metaParts.length > 0 ? `<div style="font-size:11px;color:var(--nsc-muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(metaParts.join(" · "))}</div>` : ""}
        `;
        if (it.url) {
          card.addEventListener("click", () => {
            if (it.url.startsWith("/")) {
              const postMatch = it.url.match(/^\/post-(\d+)/);
              if (postMatch) openPostInChat({ postId: postMatch[1], url: it.url, title: it.name });
              else openExternalUrl(it.url);
            } else {
              openExternalUrl(it.url);
            }
          });
        }
        scrollEl.appendChild(card);
      });
      return;
    }

    if (mode === "cards") {
      const shops = Array.isArray(state.cardShops) ? state.cardShops : [];
      const formBox = document.createElement("div");
      formBox.style.cssText = "padding:10px;border-radius:11px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);margin-bottom:9px;display:flex;flex-direction:column;gap:6px;";
      formBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--nsc-text);display:inline-flex;align-items:center;gap:5px;">
            <span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.creditCard}</span>
            卡网 / VPS 书签
          </span>
          <span style="font-size:10.5px;color:var(--nsc-muted);">共 ${shops.length} 个</span>
        </div>
        <input type="text" class="nsc-search-input" id="nsc-card-name" placeholder="站点名称（如 某发卡网 / VPS）" style="height:26px;font-size:11.5px;" />
        <div style="display:flex;align-items:center;gap:5px;">
          <input type="text" class="nsc-search-input" id="nsc-card-url" placeholder="https://..." style="flex:1;height:26px;font-size:11.5px;" />
          <button type="button" class="nsc-mini-btn" id="nsc-card-add" style="height:26px;">添加</button>
        </div>
        <div id="nsc-card-err" style="display:none;font-size:11px;color:#ff3b30;"></div>
      `;
      const nameInput = formBox.querySelector("#nsc-card-name");
      const urlInput = formBox.querySelector("#nsc-card-url");
      const errEl = formBox.querySelector("#nsc-card-err");
      const doAddShop = () => {
        const nm = nameInput.value.trim();
        const cleanUrl = sanitizeExternalHttpUrl(urlInput.value, true);
        if (!cleanUrl) {
          errEl.textContent = "请输入有效的 http(s):// 链接";
          errEl.style.display = "block";
          return;
        }
        errEl.style.display = "none";
        let hostLabel = nm;
        if (!hostLabel) {
          try { hostLabel = new URL(cleanUrl, location.origin).hostname; } catch (_) { hostLabel = cleanUrl; }
        }
        state.cardShops = [{ name: hostLabel, url: cleanUrl }, ...shops];
        saveJson(LS.CARD_SHOPS, state.cardShops);
        renderRightBody();
      };
      formBox.querySelector("#nsc-card-add").addEventListener("click", doAddShop);
      urlInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doAddShop();
        }
      });
      scrollEl.appendChild(formBox);

      if (shops.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        empty.textContent = "暂无收藏站点，可在上方快速添加";
        scrollEl.appendChild(empty);
        return;
      }

      shops.forEach((shop, idx) => {
        const safeUrl = sanitizeExternalHttpUrl(shop.url, true);
        if (!safeUrl) return;
        const row = document.createElement("div");
        row.className = "nsc-qq-item";
        row.style.cursor = "pointer";
        row.innerHTML = `
          <div class="nsc-qq-main">
            <span style="width:28px;height:28px;border-radius:8px;background:var(--nsc-accent-soft);color:var(--nsc-accent);display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;">
              <span style="display:inline-flex;width:14px;height:14px;">${ICONS.links}</span>
            </span>
            <div class="nsc-qq-info">
              <div class="nsc-qq-name"></div>
              <div class="nsc-qq-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
            </div>
            <a class="nsc-icon-btn" href="${escHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" title="新标签页打开" style="text-decoration:none;">${ICONS.external}</a>
            <button type="button" class="nsc-icon-btn danger" title="删除书签">${ICONS.trash}</button>
          </div>
        `;
        row.querySelector(".nsc-qq-name").textContent = shop.name || safeUrl;
        row.querySelector(".nsc-qq-sub").textContent = safeUrl;
        row.querySelector(".danger").addEventListener("click", (e) => {
          e.stopPropagation();
          state.cardShops = shops.filter((_, i) => i !== idx);
          saveJson(LS.CARD_SHOPS, state.cardShops);
          renderRightBody();
        });
        row.addEventListener("click", (e) => {
          if (e.target.closest("a, button")) return;
          openExternalUrl(safeUrl);
        });
        scrollEl.appendChild(row);
      });
      return;
    }

    if (mode === "mail") {
      const aliases = loadSeekMailAliases();
      const launcher = document.createElement("div");
      launcher.style.cssText = "padding:11px;border-radius:11px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);margin-bottom:9px;display:flex;flex-direction:column;gap:8px;";
      launcher.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--nsc-text);display:inline-flex;align-items:center;gap:5px;">
            <span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.pm}</span>
            Seek.li 邮箱
          </span>
          <span style="font-size:10.5px;color:var(--nsc-muted);">@seek.li</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <a class="nsc-guest-btn is-primary" href="https://seek.li/" target="_blank" rel="noopener noreferrer" style="height:28px;font-size:11.5px;">打开收件箱</a>
          <a class="nsc-guest-btn" href="https://seek.li/login" target="_blank" rel="noopener noreferrer" style="height:28px;font-size:11.5px;">登录 Seek.li</a>
        </div>
      `;
      scrollEl.appendChild(launcher);

      const aliasBox = document.createElement("div");
      aliasBox.style.cssText = "padding:10px;border-radius:11px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);margin-bottom:9px;display:flex;flex-direction:column;gap:7px;";
      aliasBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">常用别名（点击即复制）</span>
          <span style="font-size:10.5px;color:var(--nsc-muted);">${aliases.length} 个</span>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <input type="text" class="nsc-search-input" id="nsc-mail-alias-input" placeholder="输入前缀或完整邮箱..." style="flex:1;height:26px;font-size:11.5px;" />
          <button type="button" class="nsc-mini-btn" id="nsc-mail-alias-add" style="height:26px;">添加</button>
        </div>
        <div id="nsc-mail-alias-tags" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
      `;
      const aliasInput = aliasBox.querySelector("#nsc-mail-alias-input");
      const tagsHost = aliasBox.querySelector("#nsc-mail-alias-tags");
      const addAlias = () => {
        let val = aliasInput.value.trim();
        if (!val) return;
        if (!val.includes("@")) val = `${val}@seek.li`;
        if (!aliases.includes(val)) {
          const next = [val, ...aliases];
          saveSeekMailAliases(next);
        }
        renderRightBody();
      };
      aliasBox.querySelector("#nsc-mail-alias-add").addEventListener("click", addAlias);
      aliasInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addAlias();
        }
      });

      aliases.forEach((email, idx) => {
        const chip = document.createElement("div");
        chip.style.cssText = "display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:8px;background:var(--nsc-hover);border:1px solid var(--nsc-border);font-size:11.5px;color:var(--nsc-text);cursor:pointer;max-width:100%;transition:border-color 0.12s ease;";
        chip.title = `点击复制 ${email}`;
        const label = document.createElement("span");
        label.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        label.textContent = email;
        const del = document.createElement("button");
        del.type = "button";
        del.title = "移除别名";
        del.textContent = "×";
        del.style.cssText = "border:none;background:transparent;color:var(--nsc-muted);cursor:pointer;font-size:13px;line-height:1;padding:0 2px;";
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          saveSeekMailAliases(aliases.filter((_, i) => i !== idx));
          renderRightBody();
        });
        chip.addEventListener("click", async () => {
          const ok = await copyTextToClipboard(email);
          if (ok) {
            label.textContent = `✓ 已复制 ${email}`;
            chip.style.borderColor = "var(--nsc-green)";
            setTimeout(() => {
              if (label.isConnected) label.textContent = email;
              if (chip.isConnected) chip.style.borderColor = "var(--nsc-border)";
            }, 1300);
          }
        });
        chip.appendChild(label);
        chip.appendChild(del);
        tagsHost.appendChild(chip);
      });
      scrollEl.appendChild(aliasBox);

      const noteBox = document.createElement("div");
      noteBox.style.cssText = "padding:10px;border-radius:11px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);display:flex;flex-direction:column;gap:6px;";
      noteBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12px;font-weight:600;color:var(--nsc-text);">邮箱备忘</span>
          <span style="font-size:10.5px;color:var(--nsc-muted);">自动本地保存</span>
        </div>
        <textarea id="nsc-mail-memo" rows="4" placeholder="记录各个别名用途、绑定账号或验证码备注..." style="width:100%;box-sizing:border-box;resize:vertical;border-radius:8px;border:1px solid var(--nsc-border);background:var(--nsc-bg);color:var(--nsc-text);padding:7px 8px;font-size:11.5px;line-height:1.45;outline:none;"></textarea>
      `;
      const memoEl = noteBox.querySelector("#nsc-mail-memo");
      memoEl.value = localStorage.getItem("nsc_v7_seekli_notes") || "";
      memoEl.addEventListener("input", () => {
        try { localStorage.setItem("nsc_v7_seekli_notes", memoEl.value); } catch (_) {}
      });
      scrollEl.appendChild(noteBox);
      return;
    }
  }

  function renderRightBody() {
    const container = document.getElementById("nsc-right-scroll");
    if (!container) return;
    const panelMode = state.rightPanelMode || "social";
    const tabsEl = document.getElementById("nsc-right-tabs");
    if (tabsEl) tabsEl.style.display = panelMode === "social" ? "" : "none";
    if (panelMode !== "social") {
      renderRightPanelModeContent(panelMode, tabsEl, container);
      return;
    }
    container.innerHTML = "";

    if (state.rightTab === "hot") {
      const toolbar = document.createElement("div");
      toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:4px;";
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "realtime", label: "实时" },
        { id: "daily", label: "日榜" },
        { id: "weekly", label: "周榜" },
      ].forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (state.hotTab === opt.id ? " is-active" : "");
        b.textContent = opt.label;
        b.addEventListener("click", () => {
          state.hotTab = opt.id;
          localStorage.setItem(LS.HOT_TAB, opt.id);
          if (!state.hotCache[opt.id]) fetchHotPosts(opt.id);
          else renderRightBody();
        });
        seg.appendChild(b);
      });
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-mini-btn";
      refBtn.textContent = state.hotLoading ? "刷新中" : "刷新";
      refBtn.addEventListener("click", () => fetchHotPosts(state.hotTab, true));
      toolbar.appendChild(seg);
      toolbar.appendChild(refBtn);
      container.appendChild(toolbar);

      const cached = state.hotCache[state.hotTab];
      if (state.hotLoading && !cached) {
        const tip = document.createElement("div");
        tip.style.cssText = "padding:20px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        tip.textContent = "正在加载 NodeSeek 热榜...";
        container.appendChild(tip);
        return;
      }

      const list = ((cached && cached.items) || []).filter((x) => !isMemberHidden(x.author));
      if (list.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        empty.textContent = state.hotError ? `热榜加载失败 (${state.hotError})` : "暂无热榜数据，点击刷新";
        container.appendChild(empty);
        return;
      }

      list.forEach((it, idx) => {
        const row = document.createElement("div");
        row.className = "nsc-hot-row" + (state.currentPostId === it.postId ? " is-selected" : "");
        const rankCls = idx === 0 ? "rank1" : idx === 1 ? "rank2" : idx === 2 ? "rank3" : "";
        row.innerHTML = `
          <span class="nsc-hot-rank ${rankCls}">${idx + 1}</span>
          <div style="flex:1;min-width:0;">
            <div class="nsc-hot-title"></div>
            <div style="font-size:10.5px;color:var(--nsc-muted);margin-top:2px;">${it.author} · 回复 ${it.replies} · 热度 ${it.score}</div>
          </div>
        `;
        row.querySelector(".nsc-hot-title").textContent = it.title;
        row.addEventListener("click", () => openPostInChat(it));
        container.appendChild(row);
      });
      return;
    }

    if (state.rightTab === "friends") {
      const mergedMap = new Map();
      for (const f of state.friends) {
        if (!isBlacklisted(f.name)) mergedMap.set(f.name, f);
      }
      for (const f of state.followData.items) {
        if (!state.removedFriends.has(f.name) && !isBlacklisted(f.name) && !mergedMap.has(f.name)) {
          mergedMap.set(f.name, f);
        }
      }
      renderUserListPane(container, Array.from(mergedMap.values()), state.followData, "好友", (u) => {
        toggleFriend(u);
      });
      return;
    }

    if (state.rightTab === "fans") {
      const visibleFans = state.fansData.items.filter((u) => !isMemberHidden(u.name));
      renderUserListPane(container, visibleFans, state.fansData, "粉丝", (u) => {
        state.removedFans.add(u.name);
        applyMessageFilters();
        renderRightBody();
      });
      return;
    }

    const addBox = document.createElement("div");
    addBox.style.cssText = "display:flex;align-items:center;gap:5px;margin-bottom:7px;";
    addBox.innerHTML = `
      <input type="text" class="nsc-search-input" id="nsc-blk-input" placeholder="输入用户名添加屏蔽..." style="flex:1;height:26px;" />
      <button type="button" class="nsc-mini-btn" id="nsc-blk-add-btn" style="height:26px;padding:0 10px;">屏蔽</button>
    `;
    container.appendChild(addBox);

    const toolbar = document.createElement("div");
    toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:5px;";
    toolbar.innerHTML = `
      <span id="nsc-blk-status" style="font-size:11px;color:var(--nsc-muted);">共 ${state.blacklist.length} 人</span>
      <div style="display:inline-flex;gap:5px;">
        <button type="button" class="nsc-mini-btn" id="nsc-blk-ref">${state.blockListState.loading ? "同步" : "刷新"}</button>
        <a class="nsc-mini-btn" href="/setting#block" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">设置 ↗</a>
      </div>
    `;
    container.appendChild(toolbar);

    const blkInput = addBox.querySelector("#nsc-blk-input");
    const blkAddBtn = addBox.querySelector("#nsc-blk-add-btn");
    const blkStatus = toolbar.querySelector("#nsc-blk-status");
    const doAddBlock = async () => {
      const targetName = blkInput.value.trim();
      if (!targetName) return;
      blkAddBtn.disabled = true;
      blkAddBtn.textContent = "提交";
      const res = await toggleBlacklist({ name: targetName });
      blkAddBtn.disabled = false;
      blkAddBtn.textContent = "屏蔽";
      if (res && !res.ok) {
        blkStatus.textContent = res.message || "屏蔽失败";
        blkStatus.style.color = "#ff3b30";
      } else {
        blkInput.value = "";
      }
    };
    blkAddBtn.addEventListener("click", doAddBlock);
    blkInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doAddBlock();
      }
    });
    toolbar.querySelector("#nsc-blk-ref").addEventListener("click", () => fetchServerBlockList(false));

    if (state.blockListState.loading && state.blacklist.length === 0) {
      const tip = document.createElement("div");
      tip.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      tip.textContent = "正在同步服务器黑名单...";
      container.appendChild(tip);
      return;
    }

    if (state.blockListState.error && state.blacklist.length === 0) {
      const errTip = document.createElement("div");
      errTip.style.cssText = "padding:14px 8px;text-align:center;font-size:12px;color:#ff3b30;";
      errTip.textContent = `加载黑名单失败: ${state.blockListState.error}`;
      container.appendChild(errTip);
      return;
    }

    if (state.blacklist.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      empty.textContent = "黑名单为空，可上方输入用户名或在名片中添加屏蔽";
      container.appendChild(empty);
      return;
    }
    for (const b of state.blacklist) {
      const row = document.createElement("div");
      row.className = "nsc-qq-item";
      row.innerHTML = `
        <div class="nsc-qq-main">
          <img class="nsc-qq-avatar" src="${b.avatar || (b.uid ? `/avatar/${b.uid}.png` : "/static/image/favicon/android-chrome-192x192.png")}" loading="lazy" decoding="async" />
          <div class="nsc-qq-info">
            <div class="nsc-qq-name"></div>
            <div class="nsc-qq-sub">${b.uid ? `UID: ${b.uid} · 已屏蔽` : "已屏蔽"}</div>
          </div>
          <button type="button" class="nsc-mini-btn">解除</button>
        </div>
      `;
      row.querySelector(".nsc-qq-name").textContent = b.name;
      const unblkBtn = row.querySelector("button");
      unblkBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        unblkBtn.disabled = true;
        unblkBtn.textContent = "...";
        const res = await toggleBlacklist(b);
        if (res && !res.ok) {
          unblkBtn.disabled = false;
          unblkBtn.textContent = "解除";
          blkStatus.textContent = res.message || "移出失败";
          blkStatus.style.color = "#ff3b30";
        }
      });
      row.querySelector(".nsc-qq-main").addEventListener("click", (e) => {
        if (!e.target.closest("button")) openUserProfileModal(b);
      });
      container.appendChild(row);
    }
  }

  function renderUserHubIfOpen() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (bd && bd.classList.contains("is-open")) renderUserHub();
  }

  async function loadPaginatedHubStore(st, buildUrl, extractRows, onRows, reset = false, needUid = false, idbKind = "") {
    detectCurrentUser();
    const uid = state.currentUserId;
    if ((needUid && !uid) || st.loading || st.fullLoading) return;
    if (reset) {
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      if ("fullIndexed" in st) st.fullIndexed = false;
      if ("fullProgress" in st) st.fullProgress = "";
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserHubIfOpen();
    try {
      const nextPage = st.page + 1;
      const json = await apiGetJson(buildUrl(uid, nextPage));
      const rows = extractRows(json);
      if (rows === null) {
        st.noMore = true;
      } else if (!Array.isArray(rows) || rows.length === 0) {
        st.noMore = true;
      } else {
        onRows(rows, st);
        st.page = nextPage;
        if (rows.length < 15) st.noMore = true;
      }
      if (idbKind && uid) {
        await saveContentIndexToIdb(uid, idbKind, st);
      }
    } catch (err) {
      st.error = err.message;
    } finally {
      st.loading = false;
      renderUserHubIfOpen();
    }
  }

  async function ensureHubContentLoaded(kind) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData[kind];
    if (!uid || !st) return;
    if (!st._idbHydrated) {
      const hit = await hydrateContentIndexFromIdb(uid, kind, st);
      if (hit) renderUserHubIfOpen();
    }
    if (st.items.length === 0 && !st.loading && !st.fullLoading && !st.noMore && !st.fullIndexed) {
      if (kind === "posts") loadHubPosts(true);
      else if (kind === "comments") loadHubComments(true);
      else if (kind === "collections") loadHubCollections(true);
    }
  }

  function loadHubPosts(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.posts,
      (uid, p) => `/api/content/list-discussions?uid=${uid}&page=${p}`,
      (json) => (json && (json.discussions || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => String(x.post_id || x.id)));
        for (const r of rows) {
          const pid = String(r.post_id || r.id || "");
          if (pid && !seen.has(pid)) { st.items.push(r); seen.add(pid); }
        }
      },
      reset,
      true,
      "posts"
    );
  }

  function loadHubComments(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.comments,
      (uid, p) => `/api/content/list-comments?uid=${uid}&page=${p}`,
      (json) => (json && (json.comments || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => getContentItemKey(x, "comments")).filter(Boolean));
        for (const r of rows) {
          const k = getContentItemKey(r, "comments");
          if (k && !seen.has(k)) { st.items.push(r); seen.add(k); }
        }
      },
      reset,
      true,
      "comments"
    );
  }

  function loadHubCollections(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.collections,
      (_, p) => `/api/statistics/list-collection?page=${p}`,
      (json) => (json && (json.collections || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => String(x.post_id || x.postId || x.id)));
        for (const r of rows) {
          const pid = String(r.post_id || r.postId || r.id || "");
          if (pid) {
            state.collectedSet.add(pid);
            if (!seen.has(pid)) { st.items.push(r); seen.add(pid); }
          }
        }
        state.collectionsLoaded = true;
        saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 300));
      },
      reset,
      false,
      "collections"
    );
  }

  function loadHubCredit(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.credit,
      (_, p) => `/api/account/credit/page-${p}`,
      (json) => {
        if (json && json.success === false && /max page/i.test(json.message || "")) return null;
        return (json && (Array.isArray(json.data) ? json.data : json.data?.list || json.data?.records)) || [];
      },
      (rows, st) => { st.items.push(...rows); },
      reset,
      false
    );
  }

  async function loadHubStardust(reset = false, modeOverride = null) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData.stardust;
    if (modeOverride) st.mode = modeOverride;
    if (!uid || st.loading) return;
    if (reset) { st.items = []; st.cursor = null; st.noMore = false; st.error = null; }
    if (st.noMore) return;
    st.loading = true;
    renderUserHubIfOpen();
    try {
      const paramKey = st.mode === "sent" ? "peer_id" : "member_id";
      const url = `/api/stardust/list?${paramKey}=${uid}&count=40${st.cursor ? `&before_id=${encodeURIComponent(st.cursor)}` : ""}`;
      const resp = await fetch(url, {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const rows = (json && Array.isArray(json.records) && json.records) || [];
      if (rows.length === 0) st.noMore = true;
      else {
        st.items.push(...rows);
        st.cursor = json.cursor || null;
        if (!json.exist_more) st.noMore = true;
      }
    } catch (err) {
      st.error = err.message;
    } finally {
      st.loading = false;
      renderUserHubIfOpen();
    }
  }

  function parseExtraProgressItems(quotaResp, probeMap, htmlText) {
    const extras = [];
    const seenLabels = new Set();
    const addItem = (label, used, max, text = "") => {
      const cleanLbl = String(label || "").trim();
      if (!cleanLbl || seenLabels.has(cleanLbl)) return;
      seenLabels.add(cleanLbl);
      extras.push({ label: cleanLbl, used, max, text });
    };

    const scopeLabelMap = {
      post: "今日发帖额度",
      comment: "今日评论额度",
      credit: "今日鸡腿获取",
      like: "今日点赞额度",
    };

    if (probeMap && typeof probeMap === "object") {
      for (const [scope, data] of Object.entries(probeMap)) {
        if (!data || typeof data !== "object") continue;
        const used = Number(
          data.used ??
          data[`${scope}Used`] ??
          data.count ??
          data.today ??
          data.current
        );
        const max = Number(
          data.max ??
          data[`max${scope.charAt(0).toUpperCase()}${scope.slice(1)}`] ??
          data.limit ??
          data.total
        );
        if (Number.isFinite(max) && max > 0 && Number.isFinite(used)) {
          addItem(scopeLabelMap[scope] || `今日 ${scope}`, used, max);
        } else if (Number.isFinite(used) && used >= 0 && Object.keys(data).some((k) => /used|count|today|current/i.test(k))) {
          addItem(scopeLabelMap[scope] || `今日 ${scope}`, used, 0, `今日已用 ${used}`);
        }
      }
    }

    if (htmlText) {
      try {
        const doc = new DOMParser().parseFromString(htmlText, "text/html");
        const cfg = typeof parseTempScriptConfig === "function" ? parseTempScriptConfig(doc) : null;
        if (cfg && typeof cfg === "object") {
          const walk = (obj) => {
            if (!obj || typeof obj !== "object") return;
            if (Array.isArray(obj)) {
              for (const x of obj) walk(x);
              return;
            }
            if (typeof obj.title === "string" && (obj.max !== undefined || obj.limit !== undefined || obj.total !== undefined)) {
              const u = Number(obj.used ?? obj.current ?? obj.count ?? 0);
              const m = Number(obj.max ?? obj.limit ?? obj.total ?? 0);
              if (Number.isFinite(m) && m > 0) addItem(obj.title, Number.isFinite(u) ? u : 0, m);
            }
            for (const k of Object.keys(obj)) {
              if (k !== "user") walk(obj[k]);
            }
          };
          walk(cfg);
        }

        const blocks = doc.querySelectorAll("#nsk-body-left li, #nsk-body-left .nsk-panel > div, #nsk-body-left tr, .progress-item");
        for (const el of blocks) {
          const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 90) continue;
          const m = txt.match(/^(.{2,24}?)[:：\s]+(\d+)\s*\/\s*(\d+)$/);
          if (m) {
            const lbl = m[1].trim();
            if (/免费投喂|freelike/i.test(lbl)) continue;
            const u = Number(m[2]);
            const mx = Number(m[3]);
            if (mx > 0) addItem(lbl, u, mx);
          }
        }
      } catch (_) {}
    }

    if (quotaResp && typeof quotaResp === "object") {
      for (const [k, v] of Object.entries(quotaResp)) {
        if (k === "maxFreeLike" || k === "freeLikeUsed" || k === "success" || k === "message") continue;
        if (v && typeof v === "object" && (v.max !== undefined || v.limit !== undefined)) {
          const u = Number(v.used ?? v.current ?? 0);
          const m = Number(v.max ?? v.limit ?? 0);
          if (m > 0) addItem(v.label || k, Number.isFinite(u) ? u : 0, m);
        }
      }
    }

    return extras;
  }

  async function loadHubProgress(force = false) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData.progress;
    if (!uid || st.loading) return;
    if (st.data && !force) return;
    st.loading = true;
    st.error = null;
    renderUserHubIfOpen();
    try {
      const fetchScope = (scope) =>
        fetch(`/api/progress/today?scope=${encodeURIComponent(scope)}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

      const [info, quotaResp, postScope, commentScope, creditScope, likeScope, progressHtml] = await Promise.all([
        fetchUserProfile(String(uid), state.currentUser),
        fetchScope("freelike"),
        fetchScope("post"),
        fetchScope("comment"),
        fetchScope("credit"),
        fetchScope("like"),
        fetch("/progress", { credentials: "include" })
          .then((r) => (r.ok ? r.text() : ""))
          .catch(() => ""),
      ]);
      const extras = parseExtraProgressItems(
        quotaResp,
        { post: postScope, comment: commentScope, credit: creditScope, like: likeScope },
        progressHtml
      );
      st.data = { info, quota: quotaResp, extras };
    } catch (err) {
      st.error = err.message;
    } finally {
      st.loading = false;
      renderUserHubIfOpen();
    }
  }

  function loadHubAttendanceBoard(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.board,
      (_, p) => `/api/attendance/board?page=${p}`,
      (json) => (json && (json.list || json.data || json.records)) || [],
      (rows, st) => { st.items.push(...rows); },
      reset,
      false
    );
  }

  function getBeijingDateStr(dateInput = new Date()) {
    const base = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(base.getTime())) return "";
    const d = new Date(base.getTime() + (base.getTimezoneOffset() + 480) * 60000);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }

  let _todayCheckinSyncDate = "";
  function extractTodayCheckinFromCreditRows(rows, todayStr) {
    for (const row of rows || []) {
      const delta = Number(Array.isArray(row) ? row[0] : (row.amount ?? row.change ?? row.delta ?? 0));
      const bal = Array.isArray(row) ? row[1] : (row.balance ?? null);
      const reason = String(Array.isArray(row) ? row[2] : (row.reason ?? row.description ?? "")).trim();
      const tm = Array.isArray(row) ? row[3] : (row.created_at || "");
      if (!reason.includes("签到") || !(delta > 0) || !tm) continue;
      if (getBeijingDateStr(tm) === todayStr) {
        return {
          date: todayStr,
          gain: delta,
          current: bal !== null && bal !== undefined && bal !== "" ? Number(bal) : null,
          mode: reason.includes("随机") ? "随机签到" : "签到",
        };
      }
    }
    return null;
  }

  async function syncTodayCheckinGainIfNeeded() {
    const today = getBeijingDateStr();
    if (state.checkinToday && state.checkinToday.date === today && state.checkinToday.gain !== null) {
      return state.checkinToday;
    }
    const localHit = extractTodayCheckinFromCreditRows(state.hubData.credit.items, today);
    if (localHit) {
      state.checkinToday = localHit;
      saveJson(LS.CHECKIN_TODAY, localHit);
      state.autoCheckinDate = today;
      localStorage.setItem(LS.AUTO_CHECKIN_DATE, today);
      renderUserHubIfOpen();
      return localHit;
    }
    if (_todayCheckinSyncDate === today) return null;
    _todayCheckinSyncDate = today;
    try {
      const json = await apiGetJson("/api/account/credit/page-1");
      const rows = (json && (Array.isArray(json.data) ? json.data : json.data?.list || json.data?.records)) || [];
      const hit = extractTodayCheckinFromCreditRows(rows, today);
      if (hit) {
        state.checkinToday = hit;
        saveJson(LS.CHECKIN_TODAY, hit);
        state.autoCheckinDate = today;
        localStorage.setItem(LS.AUTO_CHECKIN_DATE, today);
        renderUserHubIfOpen();
        return hit;
      }
    } catch (_) {}
    return null;
  }

  async function maybeRunAutoCheckin() {
    if (!state.autoCheckin || state._autoCheckinAttempted) return;
    detectCurrentUser();
    if (!state.currentUserId) return;
    const today = getBeijingDateStr();
    if (state.autoCheckinDate === today) return;
    state._autoCheckinAttempted = true;
    await performAttendance(state.autoCheckinMode === "random", true);
  }

  async function performAttendance(randomMode = false, silent = false) {
    if (state.hubData.checkinLoading) return;
    state.hubData.checkinLoading = true;
    if (!silent) renderUserHubIfOpen();
    try {
      const resp = await fetch(`/api/attendance?random=${randomMode ? "true" : "false"}`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json, text/plain, */*", "Content-Type": "application/json" },
      });
      const json = await resp.json().catch(() => ({}));
      const msg = (json && json.message) || (resp.ok ? "签到请求已处理" : `HTTP ${resp.status}`);
      const ok = Boolean(resp.ok && json && json.success !== false);
      const alreadyDone = /已完成|已经签到|重复/.test(msg);
      if (ok || alreadyDone) {
        const today = getBeijingDateStr();
        state.autoCheckinDate = today;
        localStorage.setItem(LS.AUTO_CHECKIN_DATE, today);
        if (ok && json && json.gain !== undefined) {
          state.checkinToday = {
            date: today,
            gain: Number(json.gain),
            current: json.current !== undefined ? Number(json.current) : null,
            mode: randomMode ? "随机签到" : "固定签到",
          };
          saveJson(LS.CHECKIN_TODAY, state.checkinToday);
        } else if (alreadyDone) {
          syncTodayCheckinGainIfNeeded();
        }
      }
      state.hubData.checkinResult = {
        ok,
        message: msg,
        gain: json && json.gain,
        current: json && json.current,
        mode: randomMode ? "随机签到" : "固定签到",
      };
      if (json && json.current !== undefined) {
        const legSpan = document.querySelector('.user-card .user-stat a[href="/credit"] span');
        if (legSpan) legSpan.textContent = `鸡腿 ${json.current}`;
      }
      if (ok && !silent) {
        loadHubAttendanceBoard(true);
      }
    } catch (err) {
      state.hubData.checkinResult = { ok: false, message: err.message, mode: randomMode ? "随机签到" : "固定签到" };
    } finally {
      state.hubData.checkinLoading = false;
      renderUserHubIfOpen();
    }
  }

  function mountHubThemedIframe(bodyEl, srcPath) {
    if (!bodyEl) return;
    bodyEl.style.padding = "8px 10px";
    bodyEl.style.overflow = "hidden";
    bodyEl.style.position = "relative";

    const loadingTip = document.createElement("div");
    loadingTip.className = "nsc-empty-state";
    loadingTip.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;margin:0;";
    loadingTip.textContent = "正在载入页面...";

    const iframe = document.createElement("iframe");
    iframe.className = "nsc-hub-iframe";
    iframe.style.opacity = "0";
    iframe.style.transition = "opacity 0.14s ease";
    iframe.src = srcPath;

    let revealed = false;
    const revealIframe = () => {
      if (revealed) return;
      revealed = true;
      try { loadingTip.remove(); } catch (_) {}
      requestAnimationFrame(() => {
        iframe.style.opacity = "1";
      });
    };
    setTimeout(revealIframe, 3500);

    iframe.addEventListener("load", () => {
      try {
        const idoc = iframe.contentDocument;
        if (!idoc) { revealIframe(); return; }
        if (!idoc.getElementById("nsc-hub-iframe-style")) {
          const isDark = document.body.classList.contains("dark-layout");
          const isDusk = document.body.classList.contains("nsc-theme-dusk");
          if (isDark) {
            idoc.body.classList.remove("light-layout");
            idoc.body.classList.add("dark-layout");
          } else {
            idoc.body.classList.remove("dark-layout");
            idoc.body.classList.add("light-layout");
          }
          const st = idoc.createElement("style");
          st.id = "nsc-hub-iframe-style";
          st.textContent = `
            header, footer, #nsk-right-panel-container, #fast-nav-button-group, #nsc-app-shell { display: none !important; }
            html, body {
              background: transparent !important;
              color: ${isDark ? "#f2f2f7" : isDusk ? "#3a3025" : "#1d1d1f"} !important;
              font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif !important;
              margin: 0 !important; padding: 6px !important;
            }
            body > section#nsk-frame { opacity: 1 !important; }
            #nsk-frame, #nsk-body, #nsk-body-left {
              width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important;
              float: none !important;
            }
            #user-setting-panel, .nsk-panel, .board-container, .lucky-container, .invite-container {
              background: ${isDark ? "#2f333d" : isDusk ? "#faf4e8" : "#ffffff"} !important;
              color: ${isDark ? "#f2f2f7" : isDusk ? "#3a3025" : "#1d1d1f"} !important;
              border: 1px solid ${isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)"} !important;
              border-radius: 12px !important;
              box-shadow: none !important;
              margin: 0 auto !important;
              padding: 16px 20px !important;
            }
            input, textarea, select {
              border-radius: 8px !important;
              border: 1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)"} !important;
              background: ${isDark ? "#22252c" : isDusk ? "#f4ecdf" : "#f8f9fb"} !important;
              color: ${isDark ? "#f2f2f7" : "#1d1d1f"} !important;
            }
            .btn, button[type="submit"] { border-radius: 8px !important; }
          `;
          (idoc.head || idoc.documentElement).appendChild(st);
          const preHide = idoc.getElementById("nsc-hub-iframe-prehide");
          if (preHide) preHide.remove();
        }
        if (state._settingAutoSection) {
          const targetSec = String(state._settingAutoSection);
          state._settingAutoSection = "";
          const trySelectSection = () => {
            const items = Array.from(idoc.querySelectorAll("#user-setting-panel .selector > div, .selector > div"));
            const secEl = items.find((el) => (el.textContent || "").trim().includes(targetSec));
            if (secEl) {
              secEl.click();
              const panel = idoc.getElementById("user-setting-panel");
              if (panel && typeof panel.scrollIntoView === "function") {
                panel.scrollIntoView({ behavior: "auto", block: "start" });
              }
              return true;
            }
            return false;
          };
          if (trySelectSection()) {
            revealIframe();
          } else {
            setTimeout(() => {
              try {
                if (!trySelectSection()) {
                  const subbarTip = document.querySelector("#nsc-hub-subbar span");
                  if (subbarTip) {
                    subbarTip.textContent = `当前账号可能暂未达到「${targetSec}」所需社区等级，未检测到该入口`;
                    subbarTip.style.color = "#f59e0b";
                  }
                }
              } catch (_) {}
              revealIframe();
            }, 320);
          }
        } else {
          revealIframe();
        }
      } catch (_) {
        revealIframe();
      }
    });
    bodyEl.innerHTML = "";
    bodyEl.appendChild(loadingTip);
    bodyEl.appendChild(iframe);
  }

  function renderHubListResults(kind, body, subbar, closeHub, prevScrollTop = 0) {
    if (!body) return;
    const st = kind === "comments"
      ? state.hubData.comments
      : kind === "collections"
        ? state.hubData.collections
        : state.hubData.posts;
    if (st.searchQuery === undefined) st.searchQuery = "";
    const terms = parseSearchTerms(st.searchQuery);
    const isSearching = terms.length > 0;
    const filtered = isSearching ? st.items.filter((it) => matchSpaceOrHubItem(it, terms)) : st.items;
    const unitLabel = kind === "comments" ? "条评论" : kind === "collections" ? "条收藏" : "篇主题";
    const kindName = kind === "comments" ? "评论" : kind === "collections" ? "收藏" : "主题帖";

    const statusEl = subbar && subbar.querySelector("#nsc-hub-subbar-status");
    if (statusEl) {
      if (st.fullLoading && st.fullProgress) {
        statusEl.textContent = st.fullProgress;
      } else if (isSearching) {
        statusEl.textContent = `匹配 ${filtered.length} / 已载 ${st.items.length} ${unitLabel}${st.fullIndexed || st.noMore ? "（全量）" : ""}`;
      } else {
        statusEl.textContent = `已加载 ${st.items.length} ${unitLabel}`;
      }
    }

    body.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载我的评论..." : kind === "collections" ? "正在读取收藏夹..." : "正在加载我的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "暂无评论记录" : kind === "collections" ? "暂无收藏帖子" : "暂无主题帖记录"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      body.innerHTML = `
        <div class="nsc-empty-state">
          <div>未找到匹配「${escHtml(st.searchQuery.trim())}」的${kindName}</div>
          ${!st.fullIndexed && !st.noMore ? `<div style="margin-top:6px;font-size:11.5px;color:var(--nsc-muted);">仅搜索已加载内容，点击「全量索引」或按回车检索全部历史</div>` : ""}
        </div>
      `;
      return;
    }

    const ROW_CAP = 300;
    const truncated = filtered.length > ROW_CAP;
    const displayItems = truncated ? filtered.slice(0, ROW_CAP) : filtered;

    displayItems.forEach((it) => {
      if (kind === "posts") {
        const pid = String(it.post_id || it.id || "");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              ${it.category ? `<span>版块: ${highlightSearchMatch(it.category, terms)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-badge-read">#${escHtml(pid)}</span>
        `;
        row.addEventListener("click", () => {
          closeHub();
          openPostInChat({ postId: pid, url: `/post-${pid}-1`, title: it.title || `帖子 #${pid}`, author: state.currentUser });
        });
        body.appendChild(row);
      } else if (kind === "collections") {
        const pid = String(it.post_id || it.postId || it.id || "");
        const authorName = it.author || it.member_name || "";
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              ${authorName ? `<span>作者: ${highlightSearchMatch(authorName, terms)}</span>` : ""}
              ${it.category ? `<span>${highlightSearchMatch(it.category, terms)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <button type="button" class="nsc-mini-btn" data-uncol="${escHtml(pid)}">取消收藏</button>
        `;
        row.querySelector("[data-uncol]").addEventListener("click", async (e) => {
          e.stopPropagation();
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = "...";
          const res = await togglePostCollection(pid);
          if (res.ok) {
            st.items = st.items.filter((x) => String(x.post_id || x.postId || x.id) !== pid);
            if (state.currentUserId) {
              await saveContentIndexToIdb(state.currentUserId, "collections", st);
            }
            renderUserHub();
          } else {
            btn.disabled = false;
            btn.textContent = "取消收藏";
          }
        });
        row.addEventListener("click", () => {
          closeHub();
          openPostInChat({ postId: pid, url: `/post-${pid}-1`, title: it.title || `帖子 #${pid}` });
        });
        body.appendChild(row);
      } else {
        const pid = String(it.post_id || "");
        const rawFloor = it.floor_id !== undefined && it.floor_id !== null && it.floor_id !== "" ? Number(it.floor_id) : 1;
        const floor = Number.isFinite(rawFloor) && rawFloor >= 0 ? rawFloor : 1;
        const pageIdx = Math.max(1, Math.ceil(Math.max(1, floor) / 10));
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              <span>#${floor}楼</span>
              ${it.text ? `<span style="max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${highlightSearchMatch(it.text, terms)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-badge-read">直达 #${floor}</span>
        `;
        row.addEventListener("click", () => {
          closeHub();
          openPostInChat({
            postId: pid,
            url: `/post-${pid}-${pageIdx}`,
            title: it.title || `帖子 #${pid}`,
            targetFloor: String(floor),
          });
        });
        body.appendChild(row);
      }
    });

    if (truncated) {
      const capTip = document.createElement("div");
      capTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px 2px;";
      capTip.textContent = isSearching
        ? `仅展示前 ${ROW_CAP} 条匹配结果（共 ${filtered.length} 条），请输入更多关键词缩小范围`
        : `仅展示前 ${ROW_CAP} 条记录（共 ${filtered.length} 条），请输入关键词搜索全部`;
      body.appendChild(capTip);
    }

    const wf = document.createElement("div");
    wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
    if (isSearching) {
      wf.textContent = !st.fullIndexed && !st.noMore
        ? "仅搜索已加载内容，点击「全量索引」或按回车检索全部历史"
        : `已检索全部已索引内容（共 ${st.items.length} 条）`;
    } else if (!st.noMore) {
      wf.textContent = st.loading || st.fullLoading
        ? "正在瀑布流加载更多..."
        : `下滑自动加载更多${kindName}`;
    } else {
      wf.textContent = `已加载全部${kindName}`;
    }
    body.appendChild(wf);
    if (prevScrollTop > 0) body.scrollTop = prevScrollTop;
  }

  function renderUserHub() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) return;
    const modal = bd.querySelector(".nsc-hub-modal");
    if (!modal) return;

    const sameTab = state._lastRenderedHubTab === state.hubTab;
    const oldBody = modal.querySelector("#nsc-hub-body");
    if (sameTab && oldBody && oldBody.querySelector(".nsc-hub-iframe")) {
      return;
    }
    const prevScrollTop = sameTab && oldBody ? oldBody.scrollTop : 0;
    state._lastRenderedHubTab = state.hubTab;

    detectCurrentUser();
    const uid = state.currentUserId || "";
    const avatarUrl = uid ? `/avatar/${uid}.png` : "/static/image/favicon/android-chrome-192x192.png";
    const totalNotif =
      (Number(state.unreadCounts.atMe) || 0) +
      (Number(state.unreadCounts.reply) || 0) +
      (Number(state.unreadCounts.message) || 0) +
      (Number(state.unreadCounts.sysNotice) || 0);

    const nativeHrefMap = {
      notif: "/notification",
      posts: `/space/${uid}#discussions`,
      comments: `/space/${uid}#comments`,
      collections: `/space/${uid}#collections`,
      credit: "/credit",
      stardust: `/stardust/list?member_id=${uid}`,
      fans: "/fans?type=fans",
      progress: "/progress",
      attendance: "/board",
      setting: "/setting",
      lucky: "/lucky",
      invite: "/invite",
    };

    const baseTabs = [
      { id: "notif", label: "通知", order: 10, cnt: totalNotif },
      { id: "posts", label: "主题帖", order: 20 },
      { id: "comments", label: "评论", order: 30 },
      { id: "collections", label: "收藏", order: 40 },
      { id: "credit", label: "鸡腿", order: 50 },
      { id: "stardust", label: "星辰", order: 60 },
      { id: "fans", label: "粉丝", order: 70 },
      { id: "attendance", label: "签到", order: 80 },
      { id: "progress", label: "等级", order: 90 },
      { id: "setting", label: "设置", order: 100 },
    ];
    const tabs = [...baseTabs, ...(state.registry.hubTabs || [])].sort((a, b) => (a.order ?? 80) - (b.order ?? 80));
    const tabSig = tabs.map((t) => t.id).join(",");

    const uInfo = uid && state.userCache[String(uid)];
    if (!modal.dataset.nscShellInit) {
      modal.dataset.nscShellInit = "1";
      modal.innerHTML = `
        <div class="nsc-hub-head">
          <div class="nsc-hub-user">
            <img id="nsc-hub-avatar" src="${avatarUrl}" alt="" />
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
                <span id="nsc-hub-uname"></span>
                <span class="nsc-lv-pill" id="nsc-hub-ulv" style="display:none;"></span>
              </div>
              <div id="nsc-hub-usub" style="font-size:11px;color:var(--nsc-muted);"></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-mini-btn" id="nsc-hub-open-base" title="打开工作台基座设置">工作台设置</button>
            <a class="nsc-mini-btn" id="nsc-hub-native-link" href="/notification" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">原版页面 ↗</a>
            <button type="button" class="nsc-mini-btn" id="nsc-hub-close" style="padding:3px 9px;">✕</button>
          </div>
        </div>
        <div class="nsc-hub-tabs" id="nsc-hub-tabs"></div>
        <div class="nsc-hub-subbar" id="nsc-hub-subbar"></div>
        <div class="nsc-hub-body" id="nsc-hub-body"></div>
      `;
      modal.querySelector("#nsc-hub-close").addEventListener("click", () => bd.classList.remove("is-open"));
      modal.querySelector("#nsc-hub-open-base")?.addEventListener("click", () => {
        bd.classList.remove("is-open");
        if (typeof state._openWorkbenchBase === "function") state._openWorkbenchBase();
      });
      const persistentBody = modal.querySelector("#nsc-hub-body");
      let hubScrollRaf = 0;
      persistentBody.addEventListener("scroll", () => {
        if (hubScrollRaf) return;
        hubScrollRaf = requestAnimationFrame(() => {
          hubScrollRaf = 0;
          if (persistentBody.scrollHeight - persistentBody.scrollTop - persistentBody.clientHeight < 180) {
            if (state.hubTab === "posts") loadHubPosts(false);
            else if (state.hubTab === "comments") loadHubComments(false);
            else if (state.hubTab === "collections") loadHubCollections(false);
            else if (state.hubTab === "credit") loadHubCredit(false);
            else if (state.hubTab === "stardust") {
              if (state.hubStardustView === "analytics") {
                const sv = state.registry.hubSubViews && state.registry.hubSubViews.stardust;
                if (sv && typeof sv.onScrollEnd === "function") sv.onScrollEnd(persistentBody);
              } else {
                loadHubStardust(false);
              }
            }
            else if (state.hubTab === "attendance") loadHubAttendanceBoard(false);
            else {
              const regTab = (state.registry.hubTabs || []).find((t) => t.id === state.hubTab);
              if (regTab && typeof regTab.onScrollEnd === "function") regTab.onScrollEnd(persistentBody);
            }
          }
        });
      });
    }

    if (modal.dataset.nscTabSig !== tabSig) {
      modal.dataset.nscTabSig = tabSig;
      const tabsHost = modal.querySelector("#nsc-hub-tabs");
      if (tabsHost) {
        tabsHost.innerHTML = tabs
          .map(
            (t) => `
            <button type="button" class="nsc-hub-tab" data-htab="${escHtml(t.id)}">
              <span>${escHtml(t.label)}</span>
              <span class="nsc-hub-tab-cnt" style="display:none;"></span>
            </button>
          `
          )
          .join("");
        tabsHost.querySelectorAll("[data-htab]").forEach((btn) => {
          btn.addEventListener("click", () => openUserHubModal(btn.dataset.htab));
        });
      }
    }

    const closeHub = () => bd.classList.remove("is-open");
    const avImg = modal.querySelector("#nsc-hub-avatar");
    if (avImg) avImg.src = avatarUrl;
    const uNameEl = modal.querySelector("#nsc-hub-uname");
    if (uNameEl) uNameEl.textContent = state.currentUser || "个人中心";
    const uLvEl = modal.querySelector("#nsc-hub-ulv");
    if (uLvEl) {
      if (uInfo && uInfo.level) { uLvEl.textContent = uInfo.level; uLvEl.style.display = "inline-block"; }
      else uLvEl.style.display = "none";
    }
    const uSubEl = modal.querySelector("#nsc-hub-usub");
    if (uSubEl) uSubEl.textContent = `UID: ${uid || "-"} · macOS 工作台个人空间`;
    const nativeLnk = modal.querySelector("#nsc-hub-native-link");
    const customHubTab = (state.registry.hubTabs || []).find((t) => t.id === state.hubTab);
    if (nativeLnk) nativeLnk.href = (customHubTab && customHubTab.nativeHref) || nativeHrefMap[state.hubTab] || "/notification";

    modal.querySelectorAll("[data-htab]").forEach((btn) => {
      const tid = btn.dataset.htab;
      const tSpec = tabs.find((t) => t.id === tid);
      btn.classList.toggle("is-active", state.hubTab === tid);
      const cntEl = btn.querySelector(".nsc-hub-tab-cnt");
      if (cntEl) {
        const cntVal = tid === "notif" ? totalNotif : (tSpec && typeof tSpec.badgeFn === "function" ? Number(tSpec.badgeFn()) || 0 : 0);
        if (cntVal > 0) {
          cntEl.textContent = cntVal > 99 ? "99+" : String(cntVal);
          cntEl.style.display = "inline-block";
        } else {
          cntEl.style.display = "none";
        }
      }
    });

    const subbar = modal.querySelector("#nsc-hub-subbar");
    const body = modal.querySelector("#nsc-hub-body");
    const isHubListTab = state.hubTab === "posts" || state.hubTab === "comments" || state.hubTab === "collections";
    subbar.style.display = (state.hubTab === "attendance" || state.hubTab === "progress") ? "none" : "";
    if (!isHubListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
      body.innerHTML = "";
    }
    body.style.padding = "";
    body.style.overflow = "";

    const restoreHubScroll = () => {
      if (prevScrollTop > 0) body.scrollTop = prevScrollTop;
    };
    const appendWaterfallFooter = (stObj, loadFn, label = "记录") => {
      const wf = document.createElement("div");
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
      if (stObj.noMore) wf.textContent = `已加载全部${label}`;
      else if (stObj.loading) wf.textContent = "正在瀑布流加载更多...";
      else wf.textContent = `下滑自动加载更多${label}`;
      body.appendChild(wf);
    };

    if (state.hubTab === "notif") {
      const subTabs = [
        { id: "reply-me", label: "回复我", cnt: Number(state.unreadCounts.reply) || 0 },
        { id: "at-me", label: "@我", cnt: Number(state.unreadCounts.atMe) || 0 },
        { id: "pm", label: "私信", cnt: Number(state.unreadCounts.message) || 0 },
        { id: "sys-notice", label: "系统通知", cnt: Number(state.unreadCounts.sysNotice) || 0 },
      ];
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      subTabs.forEach((st) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (state.hubNotifSub === st.id ? " is-active" : "");
        b.textContent = st.cnt > 0 ? `${st.label} (${st.cnt})` : st.label;
        b.addEventListener("click", () => {
          state.hubNotifSub = st.id;
          if ((st.id === "at-me" || st.id === "reply-me") && !state.notifData[st.id].loaded) fetchNotifications(st.id);
          else if (st.id === "pm" && !state.pmList.loaded) fetchPmList();
          else if (st.id === "sys-notice" && !state.sysNoticeList.loaded) fetchSysNotices(false);
          renderUserHub();
        });
        seg.appendChild(b);
      });
      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;";
      if (state.hubNotifSub === "sys-notice") {
        const curFilter = ["all", "post", "upvote", "reward"].includes(state.sysNoticeFilter)
          ? state.sysNoticeFilter
          : "all";
        const filterSeg = document.createElement("div");
        filterSeg.className = "nsc-ns-switch";
        filterSeg.setAttribute("role", "group");
        filterSeg.setAttribute("aria-label", "通知分类筛选");
        [
          { id: "all", label: "综合" },
          { id: "post", label: "新帖" },
          { id: "upvote", label: "点赞" },
          { id: "reward", label: "鸡腿" },
        ].forEach((opt) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + (curFilter === opt.id ? " is-active" : "");
          b.textContent = opt.label;
          b.addEventListener("click", () => {
            state.sysNoticeFilter = opt.id;
            localStorage.setItem(LS.SYS_NOTICE_FILTER, opt.id);
            renderUserHub();
          });
          filterSeg.appendChild(b);
        });
        ops.appendChild(filterSeg);

        const readAllBtn = document.createElement("button");
        readAllBtn.type = "button";
        readAllBtn.className = "nsc-mini-btn";
        readAllBtn.textContent = "全部标为已读";
        readAllBtn.addEventListener("click", () => {
          const ids = state.sysNoticeList.items.filter((x) => x.unread && x.id).map((x) => x.id);
          markSysNoticesRead(ids);
        });
        ops.appendChild(readAllBtn);
      } else {
        if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
          const readAllBtn = document.createElement("button");
          readAllBtn.type = "button";
          readAllBtn.className = "nsc-mini-btn";
          readAllBtn.textContent = "全部标为已读";
          readAllBtn.addEventListener("click", () => markNotificationViewed(state.hubNotifSub, 0, true));
          ops.appendChild(readAllBtn);
        }
        const refBtn = document.createElement("button");
        refBtn.type = "button";
        refBtn.className = "nsc-mini-btn";
        refBtn.textContent = "刷新";
        refBtn.addEventListener("click", () => {
          fetchUnreadCounts();
          if (state.hubNotifSub === "pm") fetchPmList();
          else fetchNotifications(state.hubNotifSub);
        });
        ops.appendChild(refBtn);
      }
      subbar.appendChild(seg);
      subbar.appendChild(ops);

      if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
        const st = state.notifData[state.hubNotifSub];
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在加载通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">暂无通知记录</div>`;
          return;
        }
        const srvUnread = Number(state.unreadCounts[state.hubNotifSub === "at-me" ? "atMe" : "reply"]) || 0;
        const visUnread = st.items.filter((x) => !x.viewed).length;
        if (srvUnread > 0 && visUnread === 0) {
          const hint = document.createElement("div");
          hint.style.cssText =
            "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;margin-bottom:8px;border-radius:9px;background:var(--nsc-accent-soft);font-size:12px;color:var(--nsc-accent);";
          hint.innerHTML = `<span>服务端仍有 ${srvUnread} 条较早未读（超出列表展示范围）</span>`;
          const clrBtn = document.createElement("button");
          clrBtn.type = "button";
          clrBtn.className = "nsc-mini-btn";
          clrBtn.textContent = "全部标为已读";
          clrBtn.addEventListener("click", () => markNotificationViewed(state.hubNotifSub, 0, true));
          hint.appendChild(clrBtn);
          body.appendChild(hint);
        }
        const sortedNotifs = [...st.items].sort((a, b) => (a.viewed ? 1 : 0) - (b.viewed ? 1 : 0));
        sortedNotifs.forEach((it) => {
          const row = document.createElement("div");
          row.className = "nsc-hub-row" + (it.viewed ? " is-read" : "");
          row.innerHTML = `
            <img src="${it.avatar || "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.title)}</div>
              <div class="nsc-hub-row-sub">
                <span>${escHtml(it.author)} ${state.hubNotifSub === "at-me" ? "@了你" : "回复了你"}</span>
                <span>#${it.floorId || 0}楼</span>
                ${it.timeText ? `<span>${escHtml(it.timeText)}</span>` : ""}
              </div>
            </div>
            ${!it.viewed ? `<span class="nsc-badge-dot" style="margin-top:0;"></span>` : `<span class="nsc-badge-read">已读</span>`}
          `;
          row.addEventListener("click", () => {
            if (!it.viewed) markNotificationViewed(state.hubNotifSub, it, false);
            closeHub();
            switchChannel(state.hubNotifSub, false);
            openPostInChat({
              postId: it.postId,
              url: it.url,
              title: it.title,
              author: it.author,
              avatar: it.avatar,
              targetFloor: it.floorId ? String(it.floorId) : (it.commentId ? String(it.commentId) : ""),
            });
          });
          body.appendChild(row);
        });
      } else if (state.hubNotifSub === "pm") {
        const st = state.pmList;
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
          return;
        }
        if (st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">暂无私信记录</div>`;
          return;
        }
        const sortedPms = [...st.items].sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0));
        sortedPms.forEach((it) => {
          const row = document.createElement("div");
          row.className = "nsc-hub-row" + (!it.unread ? " is-read" : "");
          row.innerHTML = `
            <img src="${it.avatar}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.name)}</div>
              <div class="nsc-hub-row-sub"><span>${escHtml(it.content || "(无正文)")}</span><span>${escHtml(it.timeText || "")}</span></div>
            </div>
            ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;"></span>` : `<span class="nsc-badge-read">已读</span>`}
          `;
          row.addEventListener("click", () => {
            closeHub();
            switchChannel("pm", false);
            openPmConversation(it);
          });
          body.appendChild(row);
        });
      } else {
        const st = state.sysNoticeList;
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">暂无系统通知</div>`;
          return;
        }
        const grouped = typeof groupAndFilterSysNotices === "function"
          ? groupAndFilterSysNotices(st.items, state.sysNoticeFilter)
          : [...st.items];
        const sortedSys = [...grouped].sort(
          (a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0) || (b.id || 0) - (a.id || 0)
        );
        if (sortedSys.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">当前筛选下暂无系统通知</div>`;
          return;
        }
        sortedSys.slice(0, 100).forEach((it) => {
          const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
          const actorAvatar = it.actorAvatar || "/avatar/5230.png";
          const actorName = it.actorName || "系统通知";
          const isMergedLikeLeg = Array.isArray(it.mergedKinds) && it.mergedKinds.includes("upvote") && it.mergedKinds.includes("reward");
          const badgesHtml = isMergedLikeLeg
            ? `<span class="nsc-sn-kw-comment">⭐ 点赞</span><span class="nsc-sn-kw-reward">🍗 鸡腿</span>`
            : `<span class="${it.tag.cls}">${it.tag.label}</span>`;
          const actorHtml = it.actorUid
            ? `<span class="nsc-sn-user" data-uid="${escHtml(it.actorUid)}" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`
            : `<span class="nsc-sn-user" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`;
          const bottomHtml = it.firstPost
            ? `<a class="nsc-sn-post" href="${escHtml(it.firstPost.url)}" data-pid="${escHtml(it.firstPost.postId)}">${escHtml(it.firstPost.title)}</a>${it.floorId ? ` <span style="color:var(--nsc-muted);font-size:11px;">#${escHtml(it.floorId)}</span>` : ""}`
            : `<span class="nsc-sn-text">${escHtml(it.summaryText || "") || it.html}</span>`;

          const card = document.createElement("div");
          card.className = "nsc-sn-card" + (!it.unread ? " is-read" : "");
          card.style.cssText = "flex-direction:row;align-items:flex-start;gap:10px;padding:9px 11px;margin-bottom:6px;";
          card.innerHTML = `
            <img class="nsc-sn-avatar" src="${escHtml(actorAvatar)}" loading="lazy" decoding="async" alt="" style="width:34px;height:34px;border-radius:50%;flex:0 0 34px;object-fit:cover;background:var(--nsc-hover);" />
            <div class="nsc-sn-body" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
              <div class="nsc-sn-top" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div class="nsc-sn-actor-group" style="flex:1;min-width:0;display:flex;align-items:center;gap:5px;overflow:hidden;white-space:nowrap;">
                  ${actorHtml}
                  ${badgesHtml}
                </div>
                <span class="nsc-sn-time" style="display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;">
                  <span>${escHtml(it.timeText || "")}</span>
                  ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>` : `<span class="nsc-badge-read">已读</span>`}
                </span>
              </div>
              <div class="nsc-sn-bottom" style="font-size:12.5px;line-height:1.4;color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${bottomHtml}
              </div>
            </div>
          `;
          const avatarEl = card.querySelector(".nsc-sn-avatar");
          if (avatarEl && it.actorUid) {
            avatarEl.style.cursor = "pointer";
            avatarEl.addEventListener("click", (e) => {
              e.stopPropagation();
              openUserProfileModal({ uid: it.actorUid, name: actorName });
            });
          }
          card.querySelectorAll(".nsc-sn-user[data-uid]").forEach((uEl) => {
            uEl.style.cursor = "pointer";
            uEl.addEventListener("click", (e) => {
              e.stopPropagation();
              openUserProfileModal({ uid: uEl.dataset.uid, name: uEl.textContent.trim() });
            });
          });
          card.querySelectorAll(".nsc-sn-post[data-pid]").forEach((pEl) => {
            pEl.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (it.unread && ids.length) markSysNoticesRead(ids);
              closeHub();
              switchChannel("sys-notice", false);
              openPostInChat({
                postId: pEl.dataset.pid,
                url: pEl.getAttribute("href"),
                title: pEl.textContent.trim(),
                targetFloor: it.floorId ? String(it.floorId) : "",
              });
            });
          });
          card.addEventListener("click", () => {
            if (it.unread && ids.length) markSysNoticesRead(ids);
            if (it.firstPost) {
              closeHub();
              switchChannel("sys-notice", false);
              openPostInChat({
                postId: it.firstPost.postId,
                url: it.firstPost.url,
                title: it.firstPost.title,
                targetFloor: it.floorId ? String(it.floorId) : "",
              });
            }
          });
          body.appendChild(card);
        });
      }
      return;
    }

    if (state.hubTab === "posts" || state.hubTab === "comments" || state.hubTab === "collections") {
      const kind = state.hubTab;
      const st = kind === "comments"
        ? state.hubData.comments
        : kind === "collections"
          ? state.hubData.collections
          : state.hubData.posts;
      if (st.searchQuery === undefined) st.searchQuery = "";
      if (subbar.dataset.nscSubbarKey !== kind || !subbar.querySelector(".nsc-search-input")) {
        subbar.dataset.nscSubbarKey = kind;
        const placeholderText = kind === "collections"
          ? "搜索收藏标题、作者或版块（支持空格多词）..."
          : `搜索标题${kind === "comments" ? "或评论内容" : ""}（支持空格多词）...`;
        subbar.innerHTML = `
          <span id="nsc-hub-subbar-status" style="font-size:12px;color:var(--nsc-muted);"></span>
          <div class="nsc-subbar-search" style="max-width:560px;">
            <div class="nsc-search-wrap">
              <input type="text" class="nsc-search-input" placeholder="${escHtml(placeholderText)}" />
              <button type="button" class="nsc-search-clear" title="清空搜索">${ICONS.eraser}</button>
            </div>
            <div class="nsc-ns-switch" role="group" aria-label="索引模式">
              <button type="button" class="nsc-ns-switch-item" id="nsc-hub-full-btn" title="从头或断点全量索引全部历史">全量索引</button>
              <button type="button" class="nsc-ns-switch-item" id="nsc-hub-sync-btn" title="从第1页增量同步最新内容">增量同步</button>
            </div>
            <button type="button" class="nsc-mini-btn" id="nsc-hub-ref-btn"></button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-hub-full-btn");
        const syncBtn = subbar.querySelector("#nsc-hub-sync-btn");
        const refBtn = subbar.querySelector("#nsc-hub-ref-btn");
        inputEl.value = st.searchQuery || "";
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));

        const getHubKindSt = () => (
          kind === "comments"
            ? state.hubData.comments
            : kind === "collections"
              ? state.hubData.collections
              : state.hubData.posts
        );

        let isComposing = false;
        const applyQuery = () => {
          const curSt = getHubKindSt();
          curSt.searchQuery = inputEl.value;
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          renderHubListResults(kind, body, subbar, closeHub, 0);
        };
        inputEl.addEventListener("compositionstart", () => { isComposing = true; });
        inputEl.addEventListener("compositionend", () => {
          isComposing = false;
          applyQuery();
        });
        inputEl.addEventListener("input", () => {
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          if (isComposing) return;
          applyQuery();
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !isComposing) {
            const curSt = getHubKindSt();
            if (curSt.fullLoading) return;
            e.preventDefault();
            runHubFullIndex(kind, curSt.fullIndexed || curSt.noMore ? "sync" : "full");
          }
        });
        clearBtn.addEventListener("click", () => {
          inputEl.value = "";
          getHubKindSt().searchQuery = "";
          clearBtn.classList.remove("is-visible");
          renderHubListResults(kind, body, subbar, closeHub, 0);
          inputEl.focus();
        });
        fullBtn.addEventListener("click", () => runHubFullIndex(kind, "full"));
        syncBtn.addEventListener("click", () => runHubFullIndex(kind, "sync"));
        refBtn.addEventListener("click", () => {
          if (kind === "comments") loadHubComments(true);
          else if (kind === "collections") loadHubCollections(true);
          else loadHubPosts(true);
        });
      }

      const inputEl = subbar.querySelector(".nsc-search-input");
      const clearBtn = subbar.querySelector(".nsc-search-clear");
      if (inputEl && document.activeElement !== inputEl && inputEl.value !== (st.searchQuery || "")) {
        inputEl.value = st.searchQuery || "";
      }
      if (clearBtn && inputEl) {
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
      }
      const fullBtn = subbar.querySelector("#nsc-hub-full-btn");
      const syncBtn = subbar.querySelector("#nsc-hub-sync-btn");
      const isIndexed = Boolean(st.fullIndexed || st.noMore);
      if (fullBtn) {
        fullBtn.textContent = st.fullLoading && st._indexMode !== "sync" ? "索引中..." : "全量索引";
        fullBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode !== "sync" : !isIndexed);
        fullBtn.disabled = Boolean(st.fullLoading);
      }
      if (syncBtn) {
        syncBtn.textContent = st.fullLoading && st._indexMode === "sync" ? "同步中..." : "增量同步";
        syncBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode === "sync" : isIndexed);
        syncBtn.disabled = Boolean(st.fullLoading);
      }
      const refBtn = subbar.querySelector("#nsc-hub-ref-btn");
      if (refBtn) {
        refBtn.textContent = st.loading ? "加载中..." : "刷新";
      }

      renderHubListResults(kind, body, subbar, closeHub, prevScrollTop);
      return;
    }

    if (state.hubTab === "credit") {
      const st = state.hubData.credit;
      const creditSubView = state.registry.hubSubViews && state.registry.hubSubViews.credit;
      const isAnalytics = Boolean(creditSubView && state.hubCreditView === "analytics");

      if (creditSubView) {
        const seg = document.createElement("div");
        seg.className = "nsc-ns-switch";
        [
          { id: "list", label: "明细流水" },
          { id: "analytics", label: "100页深度统计" },
        ].forEach((m) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + ((isAnalytics ? "analytics" : "list") === m.id ? " is-active" : "");
          b.textContent = m.label;
          b.addEventListener("click", () => {
            state.hubCreditView = m.id;
            renderUserHub();
          });
          seg.appendChild(b);
        });
        subbar.appendChild(seg);
      }

      if (isAnalytics) {
        if (typeof creditSubView.render === "function") creditSubView.render(body, subbar);
        else if (typeof creditSubView === "function") creditSubView(body, subbar);
        restoreHubScroll();
        return;
      }

      const infoSpan = document.createElement("span");
      infoSpan.style.cssText = "font-size:12px;color:var(--nsc-muted);";
      infoSpan.textContent = `已加载 ${st.items.length} 条鸡腿明细（第 ${st.page || 1} 页）`;
      subbar.appendChild(infoSpan);

      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-mini-btn";
      refBtn.textContent = st.loading ? "加载中..." : "刷新";
      refBtn.addEventListener("click", () => loadHubCredit(true));
      subbar.appendChild(refBtn);

      if (st.loading && st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取鸡腿账簿...</div>`;
        return;
      }
      if (st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">${st.error ? escHtml(st.error) : "暂无鸡腿记录"}</div>`;
        return;
      }
      let gain = 0;
      let spend = 0;
      let latestBal = "--";
      st.items.forEach((row, idx) => {
        const delta = Number(Array.isArray(row) ? row[0] : (row.amount ?? row.change ?? row.delta ?? 0));
        const bal = Array.isArray(row) ? row[1] : (row.balance ?? "--");
        if (idx === 0 && bal !== undefined) latestBal = String(bal);
        if (delta > 0) gain += delta;
        else if (delta < 0) spend += Math.abs(delta);
      });
      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-grid";
      kpi.innerHTML = `
        <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">当前余额</div><div class="nsc-hub-kpi-val">${escHtml(latestBal)}</div></div>
        <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">已载收入</div><div class="nsc-hub-kpi-val" style="color:#16a34a;">+${gain}</div></div>
        <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">已载支出</div><div class="nsc-hub-kpi-val" style="color:#ff3b30;">-${spend}</div></div>
      `;
      body.appendChild(kpi);

      st.items.forEach((it) => {
        const delta = Number(Array.isArray(it) ? it[0] : (it.amount ?? it.change ?? it.delta ?? 0));
        const bal = Array.isArray(it) ? it[1] : (it.balance ?? "--");
        const reason = String(Array.isArray(it) ? it[2] : (it.reason ?? it.description ?? "明细")).trim();
        const tm = Array.isArray(it) ? it[3] : (it.created_at || "");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.style.cursor = "default";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${escHtml(reason)}</div>
            <div class="nsc-hub-row-sub"><span>余额 ${escHtml(String(bal))}</span>${tm ? `<span>${escHtml(formatChineseTime("", tm, ""))}</span>` : ""}</div>
          </div>
          <span class="nsc-hub-delta ${delta >= 0 ? "pos" : "neg"}">${delta >= 0 ? `+${delta}` : delta}</span>
        `;
        body.appendChild(row);
      });
      appendWaterfallFooter(st, loadHubCredit, "账簿明细");
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "stardust") {
      const st = state.hubData.stardust;
      const stardustSubView = state.registry.hubSubViews && state.registry.hubSubViews.stardust;
      const isAnalytics = Boolean(stardustSubView && state.hubStardustView === "analytics");

      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "recv", label: "我收到的" },
        { id: "sent", label: "我送出的" },
      ].forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (!isAnalytics && st.mode === m.id ? " is-active" : "");
        b.textContent = m.label;
        b.addEventListener("click", () => {
          state.hubStardustView = "list";
          loadHubStardust(true, m.id);
        });
        seg.appendChild(b);
      });
      if (stardustSubView) {
        const ab = document.createElement("button");
        ab.type = "button";
        ab.className = "nsc-ns-switch-item" + (isAnalytics ? " is-active" : "");
        ab.textContent = "全量分析";
        ab.addEventListener("click", () => {
          state.hubStardustView = "analytics";
          renderUserHub();
        });
        seg.appendChild(ab);
      }
      subbar.appendChild(seg);

      if (isAnalytics) {
        if (typeof stardustSubView.render === "function") stardustSubView.render(body, subbar);
        else if (typeof stardustSubView === "function") stardustSubView(body, subbar);
        restoreHubScroll();
        return;
      }

      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-mini-btn";
      refBtn.textContent = st.loading ? "加载中..." : "刷新";
      refBtn.addEventListener("click", () => loadHubStardust(true));
      subbar.appendChild(refBtn);

      if (st.loading && st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取星辰记录...</div>`;
        return;
      }
      if (st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">${st.error ? escHtml(st.error) : "暂无星辰明细"}</div>`;
        return;
      }
      st.items.forEach((it) => {
        const amt = Number(it.amount || it.stardust || it.count || 1);
        const isRecv = st.mode === "recv";
        const peerId = String(isRecv ? (it.peer_id || "") : (it.member_id || ""));
        const peerName = (isRecv ? it.peer_name : it.member_name) || (peerId ? `用户 #${peerId}` : "系统");
        const typeLbl = it.type === "upvote" ? "点赞互动" : it.type === "transfer" ? "星辰转账" : (it.type || "星辰变动");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${escHtml(typeLbl)} · ${escHtml(peerName)}</div>
            <div class="nsc-hub-row-sub">
              ${it.post_id ? `<span>帖子 #${escHtml(String(it.post_id))}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-hub-delta ${isRecv ? "pos" : "neg"}">${isRecv ? `+${amt}` : `-${amt}`}</span>
        `;
        row.addEventListener("click", () => {
          if (it.post_id) {
            closeHub();
            openPostInChat({ postId: String(it.post_id), url: `/post-${it.post_id}-1`, title: `帖子 #${it.post_id}` });
          } else if (peerId) {
            openUserProfileModal({ uid: peerId, name: peerName });
          }
        });
        body.appendChild(row);
      });
      appendWaterfallFooter(st, loadHubStardust, "星辰记录");
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "fans") {
      const subMode = state._hubFansMode || "fans";
      const store = subMode === "follow" ? state.followData : state.fansData;
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "fans", label: `我的粉丝 (${state.fansData.items.length})` },
        { id: "follow", label: `我的关注 (${state.followData.items.length})` },
      ].forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (subMode === m.id ? " is-active" : "");
        b.textContent = m.label;
        b.addEventListener("click", () => {
          state._hubFansMode = m.id;
          const tStore = m.id === "follow" ? state.followData : state.fansData;
          if (!tStore.loaded && !tStore.loading) fetchFansOrFollow(m.id).then(() => renderUserHubIfOpen());
          renderUserHub();
        });
        seg.appendChild(b);
      });

      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;";

      const sortBtn = document.createElement("button");
      sortBtn.type = "button";
      sortBtn.className = "nsc-mini-btn" + (state._hubFansSortByActive ? " is-active" : "");
      sortBtn.title = "按最后发言时间排序";
      sortBtn.textContent = "排序";
      sortBtn.addEventListener("click", () => {
        state._hubFansSortByActive = !state._hubFansSortByActive;
        renderUserHub();
      });

      const batchBtn = document.createElement("button");
      batchBtn.type = "button";
      batchBtn.className = "nsc-mini-btn" + (state.batchQuery.running ? " is-active" : "");
      batchBtn.title = state.batchQuery.running ? "点击停止批量查询" : "一键查询当前列表全部用户的最后发言时间";
      batchBtn.textContent = state.batchQuery.running ? `${state.batchQuery.done}/${state.batchQuery.total}` : "查询";
      batchBtn.addEventListener("click", () => runBatchLastSpeakQuery(store.items));

      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-mini-btn";
      refBtn.textContent = store.loading ? "同步中..." : "刷新";
      refBtn.addEventListener("click", () => fetchFansOrFollow(subMode).then(() => renderUserHubIfOpen()));

      ops.appendChild(sortBtn);
      ops.appendChild(batchBtn);
      ops.appendChild(refBtn);
      subbar.appendChild(seg);
      subbar.appendChild(ops);

      if (store.loading && store.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在同步列表...</div>`;
        return;
      }
      if (store.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">暂无记录</div>`;
        return;
      }
      let items = [...store.items];
      if (state._hubFansSortByActive) {
        items.sort((a, b) => {
          const ta = (a.uid && state.lastSpeakCache[a.uid] && state.lastSpeakCache[a.uid].timestampMs) || 0;
          const tb = (b.uid && state.lastSpeakCache[b.uid] && state.lastSpeakCache[b.uid].timestampMs) || 0;
          return tb - ta;
        });
      }
      const grid = document.createElement("div");
      grid.className = "nsc-hub-fan-grid";
      items.forEach((u) => {
        const cachedSpeak = u.uid ? state.lastSpeakCache[u.uid] : null;
        const card = document.createElement("div");
        card.className = "nsc-hub-row";
        card.style.marginBottom = "0";
        card.style.flexDirection = "column";
        card.style.alignItems = "stretch";
        card.style.gap = "6px";
        const avatarSrc = u.avatar || (u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png");
        card.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <img src="${escHtml(avatarSrc)}" loading="lazy" decoding="async" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex:0 0 36px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(u.name)}</div>
              <div class="nsc-hub-row-sub">${cachedSpeak ? `发言: ${escHtml(cachedSpeak.timeStr)}` : `UID: ${escHtml(u.uid)}`}</div>
            </div>
            <button type="button" class="nsc-eye-btn" title="查询最后发言时间">${ICONS.eye}</button>
            <button type="button" class="nsc-icon-btn nsc-fan-pm" title="发私信">${ICONS.pm}</button>
          </div>
          ${cachedSpeak && cachedSpeak.title ? `<div class="nsc-last-speak-box" style="margin-left:0;" title="点击在聊天窗口打开该帖子"><div class="nsc-last-speak-title">${escHtml(cachedSpeak.title)}</div></div>` : ""}
        `;
        const eyeBtn = card.querySelector(".nsc-eye-btn");
        eyeBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!u.uid || eyeBtn.classList.contains("is-loading")) return;
          eyeBtn.classList.add("is-loading");
          delete state.lastSpeakCache[u.uid];
          await fetchUserLastSpeak(u.uid);
          renderUserHubIfOpen();
        });
        card.querySelector(".nsc-fan-pm").addEventListener("click", (e) => {
          e.stopPropagation();
          closeHub();
          switchChannel("pm", false);
          openPmConversation(u);
        });
        const speakBox = card.querySelector(".nsc-last-speak-box");
        if (speakBox && cachedSpeak && cachedSpeak.postUrl) {
          speakBox.addEventListener("click", (e) => {
            e.stopPropagation();
            closeHub();
            openPostInChat({
              postId: cachedSpeak.postId,
              url: cachedSpeak.postUrl,
              title: cachedSpeak.title,
              author: u.name,
              avatar: u.avatar,
              targetFloor: cachedSpeak.floorId ? String(cachedSpeak.floorId) : "",
            });
          });
        }
        card.addEventListener("click", () => openUserProfileModal(u));
        grid.appendChild(card);
      });
      body.appendChild(grid);
      return;
    }

    if (state.hubTab === "attendance") {
      const st = state.hubData.board;
      const res = state.hubData.checkinResult;
      const todayStr = getBeijingDateStr();
      const signedToday = state.autoCheckinDate === todayStr || (state.checkinToday && state.checkinToday.date === todayStr);
      const todayGain =
        state.checkinToday && state.checkinToday.date === todayStr && state.checkinToday.gain !== null
          ? state.checkinToday.gain
          : (res && res.gain !== undefined ? Number(res.gain) : null);
      const todayCurrent =
        state.checkinToday && state.checkinToday.date === todayStr && state.checkinToday.current !== null
          ? state.checkinToday.current
          : (res && res.current !== undefined ? Number(res.current) : null);
      const isLoadingCk = Boolean(state.hubData.checkinLoading);
      const subText = signedToday
        ? `今日已签到${todayGain !== null ? ` · +${todayGain} 鸡腿` : ""}${todayCurrent !== null ? ` · 当前余额 ${todayCurrent} 鸡腿` : ""}`
        : (res && !res.ok ? `${res.mode}：${res.message}` : "点击右侧按钮立即签到");
      const subColor = signedToday ? "var(--nsc-green)" : (res && !res.ok ? "#ff9f0a" : "var(--nsc-muted)");
      const ckCard = document.createElement("div");
      ckCard.className = "nsc-checkin-card";
      ckCard.style.cssText = "max-width:660px;margin:0 auto 12px;";
      ckCard.innerHTML = `
        <div style="min-width:0;">
          <div style="font-size:13.5px;font-weight:700;color:var(--nsc-text);">每日签到</div>
          <div style="font-size:11.5px;color:${subColor};margin-top:3px;">${escHtml(subText)}</div>
        </div>
        <div class="nsc-checkin-actions">
          ${signedToday
            ? `<button type="button" class="nsc-checkin-btn" disabled>今日已签到</button>`
            : `<button type="button" class="nsc-checkin-btn primary ${isLoadingCk ? "is-loading" : ""}" id="nsc-ck-fixed" ${isLoadingCk ? "disabled" : ""}>固定 +5</button>
               <button type="button" class="nsc-checkin-btn ${isLoadingCk ? "is-loading" : ""}" id="nsc-ck-random" ${isLoadingCk ? "disabled" : ""}>试试手气</button>`}
        </div>
        <div class="nsc-checkin-auto-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-switch ${state.autoCheckin ? "is-on" : ""}" id="nsc-auto-ck-toggle" aria-pressed="${state.autoCheckin ? "true" : "false"}" title="开启后每日首次访问自动执行签到"><span class="nsc-switch-knob"></span></button>
            <span style="font-weight:600;">自动签到</span>
            <span style="font-size:11px;color:var(--nsc-muted);">每日首次访问</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="nsc-mini-btn" id="nsc-board-ref-btn">${st.loading ? "同步中..." : "刷新榜单"}</button>
            <div class="nsc-ns-switch nsc-checkin-auto-seg ${state.autoCheckin ? "" : "is-dim"}" id="nsc-auto-ck-mode">
              <button type="button" class="nsc-ns-switch-item ${state.autoCheckinMode !== "random" ? "is-active" : ""}" data-ckmode="fixed">固定 +5</button>
              <button type="button" class="nsc-ns-switch-item ${state.autoCheckinMode === "random" ? "is-active" : ""}" data-ckmode="random">拼手气</button>
            </div>
          </div>
        </div>
      `;
      ckCard.querySelector("#nsc-ck-fixed")?.addEventListener("click", () => performAttendance(false));
      ckCard.querySelector("#nsc-ck-random")?.addEventListener("click", () => performAttendance(true));
      ckCard.querySelector("#nsc-board-ref-btn")?.addEventListener("click", () => loadHubAttendanceBoard(true));
      ckCard.querySelector("#nsc-auto-ck-toggle").addEventListener("click", () => {
        state.autoCheckin = !state.autoCheckin;
        localStorage.setItem(LS.AUTO_CHECKIN, state.autoCheckin ? "1" : "0");
        renderUserHub();
        if (state.autoCheckin) maybeRunAutoCheckin();
      });
      ckCard.querySelectorAll("[data-ckmode]").forEach((b) => {
        b.addEventListener("click", () => {
          const curMode = state.autoCheckinMode === "random" ? "random" : "fixed";
          state.autoCheckinMode = curMode === "random" ? "fixed" : "random";
          localStorage.setItem(LS.AUTO_CHECKIN_MODE, state.autoCheckinMode);
          renderUserHub();
        });
      });
      body.appendChild(ckCard);

      const boardWrap = document.createElement("div");
      boardWrap.className = "nsc-board-list";
      body.appendChild(boardWrap);

      if (st.loading && st.items.length === 0) {
        const tip = document.createElement("div");
        tip.className = "nsc-empty-state";
        tip.textContent = "正在加载今日签到排行榜...";
        boardWrap.appendChild(tip);
        return;
      }
      if (st.items.length === 0) {
        const tip = document.createElement("div");
        tip.className = "nsc-empty-state";
        tip.textContent = st.error ? `加载失败: ${st.error}` : "暂无今日签到排行数据";
        boardWrap.appendChild(tip);
        return;
      }
      st.items.forEach((it, idx) => {
        const rank = idx + 1;
        const rankCls = rank === 1 ? "rank1" : rank === 2 ? "rank2" : rank === 3 ? "rank3" : "";
        const uidStr = String(it.member_id || "");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.style.marginBottom = "0";
        row.innerHTML = `
          <span class="nsc-hot-rank ${rankCls}" style="margin-top:0;">${rank}</span>
          <img src="${uidStr ? `/avatar/${uidStr}.png` : "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" style="width:30px;height:30px;border-radius:50%;object-fit:cover;flex:0 0 30px;" />
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${escHtml(it.member_name || `用户 #${uidStr}`)}</div>
            <div class="nsc-hub-row-sub">${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}</div>
          </div>
          <span class="nsc-hub-delta pos">+${Number(it.gain) || 0} 🍗</span>
        `;
        row.addEventListener("click", () => {
          if (uidStr) openUserProfileModal({ uid: uidStr, name: it.member_name || `用户 #${uidStr}` });
        });
        boardWrap.appendChild(row);
      });
      const boardWf = document.createElement("div");
      boardWf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
      boardWf.textContent = st.noMore ? "已加载全部排行榜" : st.loading ? "正在瀑布流加载更多..." : "下滑自动加载更多排行榜";
      boardWrap.appendChild(boardWf);
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "setting" || state.hubTab === "lucky" || state.hubTab === "invite") {
      const titleMap = {
        setting: "账号设置（已套用 macOS 主题，含签名/README/安全/偏好）",
        lucky: "幸运抽奖（已套用 macOS 主题）",
        invite: "邀请好友与邀请码（已套用 macOS 主题）",
      };
      subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">${titleMap[state.hubTab]}</span>`;
      const reloadBtn = document.createElement("button");
      reloadBtn.type = "button";
      reloadBtn.className = "nsc-mini-btn";
      reloadBtn.textContent = "重新加载";
      reloadBtn.addEventListener("click", () => mountHubThemedIframe(body, nativeHrefMap[state.hubTab]));
      subbar.appendChild(reloadBtn);
      mountHubThemedIframe(body, nativeHrefMap[state.hubTab]);
      return;
    }

    if (state.hubTab === "progress") {
      const st = state.hubData.progress;
      if (st.loading && !st.data) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取账号进度...</div>`;
        return;
      }
      const info = (st.data && st.data.info) || {};
      const quota = (st.data && st.data.quota) || {};
      const extras = (st.data && Array.isArray(st.data.extras) && st.data.extras) || [];
      const maxFree = Number(quota.maxFreeLike) || 0;
      const usedFree = Number(quota.freeLikeUsed) || 0;
      const quotaBars = [];
      if (maxFree > 0) {
        quotaBars.push({ label: "今日免费投喂鸡腿额度", used: usedFree, max: maxFree });
      }
      for (const ex of extras) {
        quotaBars.push(ex);
      }

      const kpis = [
        { lbl: "当前等级", val: info.level || "--", icon: ICONS.award },
        { lbl: "加入天数", val: info.days || "--", icon: ICONS.history },
        { lbl: "鸡腿余额", val: info.legs || "--", icon: ICONS.leg },
        { lbl: "星辰余额", val: info.stars || "--", icon: ICONS.stardust },
        { lbl: "主题帖", val: info.posts || "--", icon: ICONS.edit },
        { lbl: "评论数", val: info.comments || "--", icon: ICONS.reply },
        { lbl: "粉丝数", val: info.fans || "--", icon: ICONS.carpool },
      ];

      const barsHtml = quotaBars.map((bar) => {
        const m = Number(bar.max) || 0;
        const u = Number(bar.used) || 0;
        const pct = m > 0 ? Math.min(100, Math.round((u / m) * 100)) : 0;
        const rightText = m > 0 ? `${u} / ${m}` : (bar.text || `${u}`);
        return `
          <div class="nsc-hub-kpi" style="padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;color:var(--nsc-text);">
              <span>${escHtml(bar.label)}</span>
              <span style="font-variant-numeric:tabular-nums;">${escHtml(rightText)}</span>
            </div>
            ${m > 0 ? `
              <div style="height:7px;border-radius:999px;background:var(--nsc-hover);overflow:hidden;margin-top:7px;">
                <div style="height:100%;width:${pct}%;background:var(--nsc-accent);border-radius:999px;transition:width 0.2s ease;"></div>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      body.innerHTML = `
        <div class="nsc-progress-card">
          <div class="nsc-progress-head">
            <span style="font-size:13.5px;font-weight:700;color:var(--nsc-text);">账号等级与每日互动额度</span>
            <button type="button" class="nsc-corner-icon-btn" id="nsc-progress-ref-btn" title="${st.loading ? "读取中..." : "刷新"}" ${st.loading ? "disabled" : ""}>${ICONS.refresh}</button>
          </div>
          <div class="nsc-hub-kpi-strip">
            ${kpis.map((k) => `
              <div class="nsc-hub-kpi-chip">
                <div class="nsc-hub-kpi-chip-top">${k.icon}<span class="nsc-hub-kpi-chip-lbl">${escHtml(k.lbl)}</span></div>
                <div class="nsc-hub-kpi-chip-val">${escHtml(k.val)}</div>
              </div>
            `).join("")}
          </div>
          ${barsHtml ? `<div style="display:flex;flex-direction:column;gap:8px;">${barsHtml}</div>` : ""}
        </div>
      `;
      body.querySelector("#nsc-progress-ref-btn")?.addEventListener("click", () => loadHubProgress(true));
      return;
    }

    if (customHubTab) {
      if (typeof customHubTab.renderSubbar === "function") customHubTab.renderSubbar(subbar, body);
      if (typeof customHubTab.renderBody === "function") customHubTab.renderBody(body, subbar);
      restoreHubScroll();
    }
  }

  function openUserHubModal(tab = "notif") {
    let bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-hub-backdrop";
      bd.innerHTML = `<div class="nsc-hub-modal" role="dialog" aria-label="个人中心"></div>`;
      if (typeof bindBackdropSafeClose === "function") {
        bindBackdropSafeClose(bd, () => bd.classList.remove("is-open"));
      } else {
        bd.addEventListener("click", (e) => {
          if (e.target === bd) bd.classList.remove("is-open");
        });
      }
      document.body.appendChild(bd);
    }
    state.hubTab = tab;
    bd.classList.add("is-open");

    if (tab === "notif") {
      if ((Number(state.unreadCounts.reply) || 0) > 0) state.hubNotifSub = "reply-me";
      else if ((Number(state.unreadCounts.atMe) || 0) > 0) state.hubNotifSub = "at-me";
      else if ((Number(state.unreadCounts.message) || 0) > 0) state.hubNotifSub = "pm";
      else if ((Number(state.unreadCounts.sysNotice) || 0) > 0) state.hubNotifSub = "sys-notice";
      fetchUnreadCounts();
      if (!state.notifData["reply-me"].loaded) fetchNotifications("reply-me");
      if (!state.notifData["at-me"].loaded) fetchNotifications("at-me");
      if (!state.pmList.loaded) fetchPmList();
      if (!state.sysNoticeList.loaded) fetchSysNotices(false);
    } else if (tab === "posts" || tab === "comments" || tab === "collections") {
      ensureHubContentLoaded(tab);
    } else if (tab === "credit" && state.hubData.credit.items.length === 0) {
      loadHubCredit(true);
    } else if (tab === "stardust" && state.hubData.stardust.items.length === 0) {
      loadHubStardust(true);
    } else if (tab === "fans") {
      if (!state.fansData.loaded && !state.fansData.loading) fetchFansOrFollow("fans").then(() => renderUserHubIfOpen());
      if (!state.followData.loaded && !state.followData.loading) fetchFansOrFollow("follow").then(() => renderUserHubIfOpen());
    } else if (tab === "attendance") {
      if (state.hubData.board.items.length === 0) loadHubAttendanceBoard(true);
      syncTodayCheckinGainIfNeeded();
    } else if (tab === "progress") {
      loadHubProgress(false);
    } else {
      const customTab = (state.registry.hubTabs || []).find((t) => t.id === tab);
      if (customTab && typeof customTab.onOpen === "function") customTab.onOpen();
    }

    renderUserHub();
  }

  // ==========================================================================
  // Module: themes/mac-default.js
  // ==========================================================================
  // 内置默认 macOS 主题包（作为 ThemeRegistry 的标准范例，外部主题可放入 src/themes/*.js 自动发现）
  registerTheme({
    id: "light",
    name: "macOS 浅色",
    desc: "经典通透白玻璃与访达蓝点缀",
    baseScheme: "light",
    order: 10,
    tokens: {
      "--nsc-bg-nav": "rgba(242, 244, 247, 0.80)",
      "--nsc-bg-list": "rgba(251, 252, 254, 0.88)",
      "--nsc-bg-chat": "rgba(245, 246, 248, 0.84)",
      "--nsc-bg-right": "rgba(251, 252, 254, 0.88)",
      "--nsc-bg-card": "rgba(255, 255, 255, 0.96)",
      "--nsc-bubble-other": "#ffffff",
      "--nsc-bubble-self": "#007aff",
      "--nsc-bubble-op": "#fffdf6",
      "--nsc-text": "#1d1d1f",
      "--nsc-accent": "#007aff",
    },
  });

  registerTheme({
    id: "dusk",
    name: "黄昏护眼",
    desc: "暖羊皮纸色调，降低夜间阅读对比刺激",
    baseScheme: "light",
    order: 20,
    tokens: {
      "--nsc-bg-nav": "rgba(232, 221, 203, 0.92)",
      "--nsc-bg-list": "rgba(244, 236, 223, 0.96)",
      "--nsc-bg-chat": "rgba(239, 230, 214, 0.96)",
      "--nsc-bg-right": "rgba(244, 236, 223, 0.96)",
      "--nsc-bg-card": "#faf4e8",
      "--nsc-bubble-other": "#faf4e8",
      "--nsc-bubble-self": "#44689e",
      "--nsc-bubble-op": "#f9ebd0",
      "--nsc-text": "#3a3025",
      "--nsc-accent": "#b8621c",
    },
  });

  registerTheme({
    id: "dark",
    name: "macOS 暗黑",
    desc: "分层深灰毛玻璃，拒绝死黑高对比压迫感",
    baseScheme: "dark",
    order: 30,
    tokens: {
      "--nsc-bg-nav": "rgba(42, 45, 53, 0.88)",
      "--nsc-bg-list": "rgba(33, 36, 42, 0.94)",
      "--nsc-bg-chat": "rgba(27, 29, 35, 0.96)",
      "--nsc-bg-right": "rgba(36, 39, 46, 0.94)",
      "--nsc-bg-card": "#2f333d",
      "--nsc-bubble-other": "#2f333d",
      "--nsc-bubble-self": "#0a84ff",
      "--nsc-bubble-op": "#342e23",
      "--nsc-text": "#f2f2f7",
      "--nsc-accent": "#0a84ff",
    },
  });

  // ==========================================================================
  // Module: plugins/core-hub-analytics.js
  // ==========================================================================
  // 个人中心统计分析插件：鸡腿 100 页统计 / 全量星辰账本分析器
  (function initHubAnalyticsPlugin() {
    const CREDIT_MAX_PAGES = 100;
    const STARDUST_PAGE_SIZE = 50;
    const STARDUST_BATCH_CONCURRENCY = 5;

    // =========================================================================
    // 1. 鸡腿 100 页账簿统计
    // =========================================================================
    function extractCreditRows(json) {
      if (!json || json.success === false) return [];
      if (Array.isArray(json.data)) return json.data;
      if (json.data && Array.isArray(json.data.list)) return json.data.list;
      if (json.data && Array.isArray(json.data.records)) return json.data.records;
      if (Array.isArray(json.list)) return json.list;
      if (Array.isArray(json.records)) return json.records;
      return [];
    }

    function aggregateCreditStats(items) {
      const stats = {
        totalGain: 0,
        totalSpend: 0,
        net: 0,
        replyReward: 0,
        replyCount: 0,
        postReward: 0,
        postCount: 0,
        signReward: 0,
        signDays: 0,
        avgSign: "0",
        signAmounts: {},
        feedReceived: 0,
        feedSent: 0,
        otherGain: 0,
        feeders: {},
      };

      for (const item of items || []) {
        const val = Number(
          Array.isArray(item)
            ? item[0]
            : (item && (item.amount ?? item.change ?? item.delta))
        );
        const reason = String(
          Array.isArray(item)
            ? (item[2] ?? "")
            : ((item && (item.reason ?? item.description ?? item.note)) ?? "")
        ).trim();

        if (Number.isNaN(val)) continue;

        if (val > 0) {
          stats.totalGain += val;
          if (reason.includes("回帖")) {
            stats.replyReward += val;
            stats.replyCount += 1;
          } else if (reason.includes("发帖")) {
            stats.postReward += val;
            stats.postCount += 1;
          } else if (reason.includes("签到")) {
            stats.signReward += val;
            stats.signDays += 1;
            stats.signAmounts[val] = (stats.signAmounts[val] || 0) + 1;
          } else if (reason.includes("投喂")) {
            stats.feedReceived += val;
            const m = reason.match(/^被(.+?)投喂鸡腿$/);
            const sender = m ? m[1] : reason;
            stats.feeders[sender] = (stats.feeders[sender] || 0) + val;
          } else {
            stats.otherGain += val;
          }
        } else {
          stats.totalSpend += Math.abs(val);
          if (reason.includes("投喂")) {
            stats.feedSent += Math.abs(val);
          }
        }
      }

      stats.net = stats.totalGain - stats.totalSpend;
      stats.avgSign = stats.signDays > 0 ? (stats.signReward / stats.signDays).toFixed(2) : "0";
      return stats;
    }

    function findCachedUidByName(name) {
      if (!name || !state.userCache) return "";
      const target = String(name).trim();
      const lower = target.toLowerCase();
      let ciMatch = "";
      for (const [uid, info] of Object.entries(state.userCache)) {
        if (!info || !info.name) continue;
        if (info.name === target) return String(uid);
        if (!ciMatch && info.name.toLowerCase() === lower) ciMatch = String(uid);
      }
      return ciMatch;
    }

    const creditEngine = createFeedEngine({
      key: "hub-credit-100p",
      mutexGroup: "nodeseek-heavy-scan",
      delayMs: 150,
      async fetchPage({ page, signal }) {
        const resp = await fetch(`/api/account/credit/page-${page}`, {
          credentials: "include",
          signal,
        });
        if (!resp.ok) return { rows: [], hasMore: false };
        const json = await resp.json().catch(() => null);
        if (!json || json.success === false) return { rows: [], hasMore: false };
        const rows = extractCreditRows(json);
        if (!rows || rows.length === 0) return { rows: [], hasMore: false };
        return { rows, hasMore: rows.length >= 15 };
      },
      onUpdate() {
        if (state.hubTab === "credit" && state.hubCreditView === "analytics") {
          renderUserHubIfOpen();
        }
      },
    });

    function renderCreditAnalytics(body, subbar) {
      const snap = creditEngine.getState();
      const items = snap.items || [];
      const donePages = snap.progress ? snap.progress.done : snap.page;
      const totalPages = (snap.progress && snap.progress.total) || CREDIT_MAX_PAGES;
      const pct = totalPages > 0 ? Math.min(100, Math.round((donePages / totalPages) * 100)) : 0;

      const banner = document.createElement("div");
      banner.className = "nsc-ana-banner";

      const leftInfo = document.createElement("div");
      leftInfo.style.cssText = "flex:1;min-width:220px;";
      const statusTitle = snap.running
        ? `正在拉取第 ${donePages} / ${totalPages} 页...（已获取 ${items.length} 条明细）`
        : items.length > 0
          ? `已汇总 ${snap.page} 页 · 共 ${items.length} 条明细`
          : "点击右侧按钮拉取最多 100 页鸡腿账簿明细并生成统计报告";
      leftInfo.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(statusTitle)}</div>
        ${snap.error ? `<div style="font-size:11.5px;color:#ff3b30;margin-top:4px;">${escHtml(snap.error)}</div>` : ""}
        ${snap.running ? `
          <div class="nsc-ana-progress-track">
            <div class="nsc-ana-progress-fill" style="width:${pct}%;"></div>
          </div>
        ` : ""}
      `;

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";
      if (snap.running) {
        const stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.className = "nsc-checkin-btn";
        stopBtn.style.color = "#ff3b30";
        stopBtn.textContent = "停止";
        stopBtn.addEventListener("click", () => creditEngine.abort());
        actions.appendChild(stopBtn);
      } else {
        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.className = "nsc-checkin-btn primary";
        startBtn.textContent = items.length > 0 ? "重新统计" : "开始 100 页统计";
        startBtn.addEventListener("click", () => {
          creditEngine.runBatch({ maxPages: CREDIT_MAX_PAGES, delayMs: 150 });
        });
        actions.appendChild(startBtn);
      }

      banner.appendChild(leftInfo);
      banner.appendChild(actions);
      body.appendChild(banner);

      if (items.length === 0) {
        if (!snap.running) {
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "尚未拉取统计数据，点击「开始 100 页统计」即可在后台快速汇总。";
          body.appendChild(empty);
        }
        return;
      }

      const stats = aggregateCreditStats(items);
      const netColor = stats.net >= 0 ? "#16a34a" : "#ff3b30";
      const netText = stats.net >= 0 ? `+${stats.net}` : String(stats.net);

      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-grid";
      kpi.innerHTML = `
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">总计获得鸡腿</div>
          <div class="nsc-hub-kpi-val" style="color:#16a34a;">+${stats.totalGain}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">总计消耗鸡腿</div>
          <div class="nsc-hub-kpi-val" style="color:#ff3b30;">-${stats.totalSpend}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">净增鸡腿</div>
          <div class="nsc-hub-kpi-val" style="color:${netColor};">${escHtml(netText)}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">回帖奖励 (${stats.replyCount}次)</div>
          <div class="nsc-hub-kpi-val">+${stats.replyReward}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">发帖奖励 (${stats.postCount}次)</div>
          <div class="nsc-hub-kpi-val">+${stats.postReward}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">签到累计 (${stats.signDays}天 · 均${escHtml(stats.avgSign)})</div>
          <div class="nsc-hub-kpi-val">+${stats.signReward}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">被投喂总计</div>
          <div class="nsc-hub-kpi-val" style="color:#16a34a;">+${stats.feedReceived}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">投喂支出总计</div>
          <div class="nsc-hub-kpi-val" style="color:#ff3b30;">-${stats.feedSent}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">其他收入</div>
          <div class="nsc-hub-kpi-val">+${stats.otherGain}</div>
        </div>
      `;
      body.appendChild(kpi);

      const split = document.createElement("div");
      split.className = "nsc-ana-split";

      // 左卡片：签到手气分布
      const signCard = document.createElement("div");
      signCard.className = "nsc-ana-card";
      const signEntries = Object.entries(stats.signAmounts).sort((a, b) => Number(b[0]) - Number(a[0]));
      const maxSignTimes = signEntries.reduce((mx, [, t]) => Math.max(mx, t), 1);

      let signBodyHtml = "";
      if (signEntries.length === 0) {
        signBodyHtml = `<div style="font-size:12px;color:var(--nsc-muted);padding:12px 0;">暂无签到记录</div>`;
      } else {
        signBodyHtml = signEntries.map(([legs, times]) => {
          const sharePct = stats.signDays > 0 ? ((times / stats.signDays) * 100).toFixed(1) : "0.0";
          const barPct = Math.max(4, Math.round((times / maxSignTimes) * 100));
          return `
            <div class="nsc-ana-bar-row">
              <div class="nsc-ana-bar-top">
                <span style="font-weight:600;color:var(--nsc-text);">+${escHtml(legs)} 鸡腿</span>
                <span style="color:var(--nsc-muted);font-variant-numeric:tabular-nums;">${times} 天 (${sharePct}%)</span>
              </div>
              <div class="nsc-ana-bar-track">
                <div class="nsc-ana-bar-fill" style="width:${barPct}%;"></div>
              </div>
            </div>
          `;
        }).join("");
      }

      signCard.innerHTML = `
        <div class="nsc-ana-card-title">
          <span>🎲 签到手气分布</span>
          <span style="font-size:11.5px;font-weight:500;color:var(--nsc-muted);">共 ${stats.signDays} 天 · 均 ${escHtml(stats.avgSign)}/天</span>
        </div>
        <div>${signBodyHtml}</div>
      `;

      // 右卡片：投喂大佬排行榜
      const feederCard = document.createElement("div");
      feederCard.className = "nsc-ana-card";
      const sortedFeeders = Object.entries(stats.feeders).sort((a, b) => b[1] - a[1]);
      const topFeeders = sortedFeeders.slice(0, 20);

      feederCard.innerHTML = `
        <div class="nsc-ana-card-title">
          <span>🏆 投喂大佬排行榜</span>
          <span style="font-size:11.5px;font-weight:500;color:var(--nsc-muted);">共 ${sortedFeeders.length} 位${sortedFeeders.length > 20 ? " (Top 20)" : ""}</span>
        </div>
        <div class="nsc-ana-feeder-list"></div>
      `;

      const feederListEl = feederCard.querySelector(".nsc-ana-feeder-list");
      if (topFeeders.length === 0) {
        feederListEl.innerHTML = `<div style="font-size:12px;color:var(--nsc-muted);padding:12px 0;">暂无投喂收入记录</div>`;
      } else {
        topFeeders.forEach(([user, count], idx) => {
          const rank = idx + 1;
          const rankLabel = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
          const row = document.createElement("div");
          row.className = "nsc-hub-row";
          row.style.marginBottom = "0";
          row.style.padding = "7px 10px";
          row.title = "点击查看资料或复制用户名";
          row.innerHTML = `
            <span style="width:28px;text-align:center;font-weight:700;font-size:12px;flex:0 0 28px;">${rankLabel}</span>
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(user)}</div>
            </div>
            <span class="nsc-hub-delta pos" data-feeder-amt>+${count} 🍗</span>
          `;
          row.addEventListener("click", async () => {
            const cachedUid = findCachedUidByName(user);
            if (cachedUid && typeof openUserProfileModal === "function") {
              openUserProfileModal({ uid: cachedUid, name: user });
              return;
            }
            const ok = await copyTextToClipboard(user);
            if (ok) {
              const badge = row.querySelector("[data-feeder-amt]");
              if (badge) {
                const orig = badge.textContent;
                badge.textContent = "已复制用户名";
                setTimeout(() => {
                  badge.textContent = orig;
                }, 1400);
              }
            }
          });
          feederListEl.appendChild(row);
        });
      }

      split.appendChild(signCard);
      split.appendChild(feederCard);
      body.appendChild(split);

      requestAnimationFrame(() => {
        const h = signCard.clientHeight;
        if (h > 180) {
          feederListEl.style.maxHeight = `${Math.max(240, h - 54)}px`;
        }
      });
    }

    registerHubSubView("credit", {
      render(body, subbar) {
        renderCreditAnalytics(body, subbar);
      },
    });

    // =========================================================================
    // 2. 全量星辰账本分析器（支持任意用户查询 + 分 UID 缓存 + 双向转账分类 + 侧滑预览抽屉）
    // =========================================================================
    const _stardustUidCache = new Map();
    const _sdIdbChecked = new Set();
    const _sdIdbLoading = new Set();

    const stardustUi = {
      filter: "all",
      search: "",
      sortKey: "time",
      sortDir: "desc",
      visibleCount: STARDUST_PAGE_SIZE,
      rankCat: "upvote_in",
      showRank: true,
      failedUids: new Set(),
      resolveQueue: [],
      pendingResolveSet: new Set(),
      resolvingWorker: false,
      myUid: null,
      resolvingSelfUid: false,
      targetUid: "",
      targetInput: "",
      targetError: "",
      resolvingTarget: false,
      runCtx: null,
      lastTableHost: null,
      lastRecords: [],
      drawerSeq: 0,
    };

    function formatExactTime(val) {
      if (!val) return "-";
      const d = typeof val === "number"
        ? new Date(val > 1e11 ? val : val * 1000)
        : new Date(val);
      if (Number.isNaN(d.getTime())) return String(val);

      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }

    function extractAmount(r) {
      const priorityKeys = [
        "diff", "amount", "stardust", "stardusts", "count", "delta", "value", "points",
        "num", "quantity", "change", "trade_stardust", "credit", "score", "gain",
      ];
      for (const k of priorityKeys) {
        if (r[k] !== undefined && r[k] !== null && r[k] !== "") {
          const num = parseFloat(String(r[k]).replace(/[^\d.-]/g, ""));
          if (!Number.isNaN(num) && num !== 0) return num;
        }
      }

      const ignoreKeys = new Set([
        "id", "_id", "member_id", "peer_id", "ref_id", "post_id", "comment_id",
        "created_at", "updated_at", "timestamp", "time", "status", "code",
        "floor", "balance", "remain", "type", "_querySide",
      ]);
      for (const [k, v] of Object.entries(r)) {
        if (!ignoreKeys.has(k)) {
          if (typeof v === "number" && v !== 0) return v;
          if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) {
            const parsed = parseFloat(v.trim());
            if (!Number.isNaN(parsed) && parsed !== 0) return parsed;
          }
        }
      }
      return 0;
    }

    function extractBalance(r) {
      const keys = [
        "balance", "current_balance", "remain", "remain_stardust", "after_balance",
        "user_balance", "stardust_balance", "current_stardust", "after", "current",
        "user_stardust", "total", "cur_balance", "post_balance", "remained", "available",
        "total_stardust",
      ];
      for (const k of keys) {
        if (r[k] !== undefined && r[k] !== null && r[k] !== "") {
          const num = parseFloat(String(r[k]).replace(/[^\d.-]/g, ""));
          if (!Number.isNaN(num) && num >= 0) return num;
        }
      }
      return null;
    }

    function stardustRecordKey(r) {
      const side = r._querySide || "recv";
      const rawCreatedAt = typeof r.created_at === "number"
        ? (r.created_at > 1e11 ? r.created_at : r.created_at * 1000)
        : new Date(r.created_at).getTime();
      const base = (r.id !== undefined && r.id !== null && r.id !== "")
        ? String(r.id)
        : `${rawCreatedAt || 0}_${r.peer_id || ""}_${r.member_id || ""}`;
      return `${side}:${base}`;
    }

    function normalizeStardustRecords(rawRows, selfUid) {
      const uidNum = Number(selfUid) || 0;
      const list = [];
      const seenKeys = new Set();

      for (const r of rawRows || []) {
        const rawId = (r.id !== undefined && r.id !== null && r.id !== "") ? String(r.id) : "";
        const dedupId = rawId ? `raw:${rawId}` : stardustRecordKey(r);
        if (seenKeys.has(dedupId)) continue;
        seenKeys.add(dedupId);

        const rawCreatedAt = typeof r.created_at === "number"
          ? (r.created_at > 1e11 ? r.created_at : r.created_at * 1000)
          : new Date(r.created_at).getTime();
        const mId = r.member_id ? parseInt(r.member_id, 10) : 0;
        const pId = r.peer_id ? parseInt(r.peer_id, 10) : 0;
        const rawType = String(r.type || "").toLowerCase();
        const refId = parseInt(r.ref_id || r.refId || 0, 10);
        const extractedNum = extractAmount(r);
        const isUpvote = (refId === 10) || rawType.includes("upvote") || rawType.includes("like") || Boolean(r.comment_id);
        const absAmt = Math.abs(extractedNum || 1);
        const side = r._querySide || "recv";

        // 先依据 _querySide 与 peer_id(发送方)/member_id(接收方) 判定方向，再看数额正负
        let isOutgoing = false;
        if (uidNum > 0 && pId === uidNum && mId !== uidNum) {
          isOutgoing = true;
        } else if (uidNum > 0 && mId === uidNum && pId > 0 && pId !== uidNum) {
          isOutgoing = false;
        } else if (side === "sent") {
          isOutgoing = true;
        } else if (extractedNum < 0 || rawType.includes("out") || rawType.includes("send") || rawType.includes("pay")) {
          isOutgoing = true;
        } else {
          isOutgoing = false;
        }

        let category;
        let finalAmount;
        if (isUpvote) {
          category = isOutgoing ? "upvote_out" : "upvote_in";
          finalAmount = absAmt;
        } else {
          category = isOutgoing ? "transfer_out" : "transfer_in";
          finalAmount = isOutgoing ? -absAmt : absAmt;
        }

        let peerUid = 0;
        if (uidNum > 0) {
          if (isOutgoing) {
            peerUid = (mId && mId !== uidNum) ? mId : ((pId && pId !== uidNum) ? pId : (mId || pId || 0));
          } else {
            peerUid = (pId && pId !== uidNum) ? pId : ((mId && mId !== uidNum) ? mId : (pId || mId || 0));
          }
        } else {
          peerUid = side === "sent" ? (mId || pId || 0) : (pId || mId || 0);
        }

        list.push({
          id: stardustRecordKey(r),
          rawId,
          side,
          rawCreatedAt: rawCreatedAt || 0,
          amount: finalAmount,
          targetUid: peerUid ? String(peerUid) : "",
          memo: r.memo || r.reason || r.description || r.note || "",
          balance: extractBalance(r),
          category,
          postId: r.post_id ? String(r.post_id) : "",
          commentId: r.comment_id ? String(r.comment_id) : "",
          refId: refId > 0 ? String(refId) : "",
          time: formatExactTime(r.created_at),
        });
      }

      list.sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));
      return list;
    }

    function mergeStardustRecords(freshList, cachedList) {
      const map = new Map();
      const dedupKey = (r) => (r.rawId ? `raw:${r.rawId}` : `key:${r.id}`);
      for (const r of cachedList || []) {
        map.set(dedupKey(r), r);
      }
      for (const r of freshList || []) {
        map.set(dedupKey(r), r);
      }
      const merged = Array.from(map.values());
      merged.sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));
      return merged;
    }

    function getResolvedStardustUserName(uid) {
      const key = String(uid || "");
      if (!key) return "";
      const cached = state.userCache && state.userCache[key];
      if (cached && cached.name && cached.name !== "Seeker") {
        return cached.name;
      }
      const uidEntry = _stardustUidCache.get(key);
      if (uidEntry && uidEntry.name) return uidEntry.name;
      if (key === String(state.currentUserId || stardustUi.myUid || "") && state.currentUser) {
        return state.currentUser;
      }
      return "";
    }

    function getDisplayUserHandle(uid) {
      const name = getResolvedStardustUserName(uid);
      return name ? `@${name}` : `@UID:${uid}`;
    }

    function getBalanceFallback(targetUid) {
      const uid = String(targetUid || stardustUi.myUid || state.currentUserId || "");
      if (uid && state.userCache && state.userCache[uid]) {
        const parsed = Number(state.userCache[uid].stars);
        if (!Number.isNaN(parsed) && parsed > 0) return parsed;
      }
      const selfUid = String(stardustUi.myUid || state.currentUserId || "");
      if (uid && selfUid && uid === selfUid) {
        try {
          const card = document.querySelector("#nsk-right-panel-container .user-card, .nsc-right-user .user-card");
          const text = card ? card.innerText : "";
          const m = text.match(/星辰\s*[:：]?\s*([0-9]+)/);
          if (m && m[1]) {
            const num = parseInt(m[1], 10);
            if (!Number.isNaN(num) && num > 0) return num;
          }
        } catch (_) {}
      }
      return 0;
    }

    function computeStardustSummary(records, targetUid) {
      let totalIncome = 0;
      let totalExpense = 0;
      let upvoteInCount = 0;
      let upvoteInStardust = 0;
      let upvoteOutCount = 0;
      let transferOutCount = 0;
      let transferOutStardust = 0;
      let transferInCount = 0;
      let transferInStardust = 0;

      for (const item of records) {
        if (item.category === "upvote_in") {
          upvoteInCount += 1;
          upvoteInStardust += item.amount;
          totalIncome += item.amount;
        } else if (item.category === "upvote_out") {
          upvoteOutCount += 1;
        } else if (item.category === "transfer_in") {
          transferInCount += 1;
          transferInStardust += item.amount;
          totalIncome += item.amount;
        } else if (item.category === "transfer_out") {
          const absVal = Math.abs(item.amount);
          transferOutCount += 1;
          transferOutStardust += absVal;
          totalExpense += absVal;
        }
      }

      const netCalculated = totalIncome - totalExpense;
      const displayBal = netCalculated > 0 ? netCalculated : (getBalanceFallback(targetUid) || netCalculated);

      return {
        displayBal,
        totalIncome,
        totalExpense,
        upvoteInCount,
        upvoteInStardust,
        upvoteOutCount,
        transferOutCount,
        transferOutStardust,
        transferInCount,
        transferInStardust,
      };
    }

    async function ensureStardustUid(signal) {
      detectCurrentUser();
      if (state.currentUserId) {
        stardustUi.myUid = Number(state.currentUserId);
        return stardustUi.myUid;
      }
      if (stardustUi.myUid) return stardustUi.myUid;

      const resp = await fetch("/api/account/getInfo", { credentials: "include", signal });
      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (data && data.success && data.detail) {
          const parsed = parseInt(data.detail.member_id || data.detail.id || data.detail.uid, 10);
          if (parsed) {
            stardustUi.myUid = parsed;
            state.currentUserId = parsed;
            if (data.detail.member_name) state.currentUser = data.detail.member_name;
            return parsed;
          }
        }
      }
      throw new Error("未能识别当前登录 UID，请先登录或刷新页面");
    }

    function getActiveStardustUid() {
      if (stardustUi.targetUid) return String(stardustUi.targetUid);
      detectCurrentUser();
      if (state.currentUserId) {
        stardustUi.myUid = Number(state.currentUserId);
        return String(state.currentUserId);
      }
      if (stardustUi.myUid) return String(stardustUi.myUid);
      return "";
    }

    async function loadStardustCacheFromIdb(uid) {
      const suid = String(uid || "");
      if (!suid || _stardustUidCache.has(suid) || _sdIdbChecked.has(suid) || _sdIdbLoading.has(suid)) return;
      if (typeof nscIdbGet !== "function") {
        _sdIdbChecked.add(suid);
        return;
      }
      _sdIdbLoading.add(suid);
      try {
        const stored = await nscIdbGet("sd_ledger_" + suid);
        _sdIdbChecked.add(suid);
        if (stored && Array.isArray(stored.records) && !_stardustUidCache.has(suid)) {
          const normalized = stored.records.map((r) => ({
            ...r,
            id: String(r.id || ""),
            rawId: r.rawId ? String(r.rawId) : "",
            side: r.side || (r.category === "upvote_out" || r.category === "transfer_out" ? "sent" : "recv"),
            targetUid: r.targetUid ? String(r.targetUid) : "",
            postId: r.postId ? String(r.postId) : "",
            commentId: r.commentId ? String(r.commentId) : "",
            refId: r.refId ? String(r.refId) : "",
          }));
          _stardustUidCache.set(suid, {
            uid: suid,
            name: stored.name || getResolvedStardustUserName(suid) || "",
            records: normalized,
            lastSyncTs: Number(stored.lastSyncTs) || 0,
            fullFetched: Boolean(stored.fullFetched),
          });
          if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
            renderUserHubIfOpen();
          }
        }
      } catch (_) {
        _sdIdbChecked.add(suid);
      } finally {
        _sdIdbLoading.delete(suid);
      }
    }

    function saveStardustCache(uid, records, fullFetched) {
      const suid = String(uid || "");
      if (!suid) return;
      const entry = {
        uid: suid,
        name: getResolvedStardustUserName(suid) || "",
        records: Array.isArray(records) ? records : [],
        lastSyncTs: Date.now(),
        fullFetched: Boolean(fullFetched),
      };
      _stardustUidCache.set(suid, entry);
      _sdIdbChecked.add(suid);
      if (typeof nscIdbSet === "function") {
        nscIdbSet("sd_ledger_" + suid, entry);
      }
    }

    async function resolveTargetStardustUser(rawInput) {
      const cleaned = String(rawInput || "").trim().replace(/^@+/, "").trim();
      stardustUi.targetInput = rawInput;
      stardustUi.targetError = "";

      if (!cleaned) {
        stardustUi.resolvingTarget = true;
        renderUserHubIfOpen();
        try {
          const selfUid = String(await ensureStardustUid());
          if (stardustUi.runCtx && stardustUi.runCtx.uid !== selfUid) {
            stardustEngine.abort();
            stardustUi.runCtx = null;
          }
          stardustUi.targetUid = selfUid;
          stardustUi.targetInput = "";
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          closeStardustDrawer();
          loadStardustCacheFromIdb(selfUid);
        } catch (err) {
          stardustUi.targetError = err && err.message ? err.message : "未能识别当前用户";
        } finally {
          stardustUi.resolvingTarget = false;
          renderUserHubIfOpen();
        }
        return;
      }

      if (/^\d+$/.test(cleaned)) {
        const uid = String(parseInt(cleaned, 10) || cleaned);
        if (stardustUi.runCtx && stardustUi.runCtx.uid !== uid) {
          stardustEngine.abort();
          stardustUi.runCtx = null;
        }
        stardustUi.targetUid = uid;
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        closeStardustDrawer();
        loadStardustCacheFromIdb(uid);
        if (!getResolvedStardustUserName(uid) && typeof fetchUserProfile === "function") {
          fetchUserProfile(uid, "").then(() => {
            if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
              renderUserHubIfOpen();
            }
          });
        }
        renderUserHubIfOpen();
        return;
      }

      stardustUi.resolvingTarget = true;
      renderUserHubIfOpen();

      let resolvedUid = findCachedUidByName(cleaned);

      if (!resolvedUid) {
        try {
          const resp = await fetch(`/api/account/getInfo/${encodeURIComponent(cleaned)}`, { credentials: "include" });
          if (resp.ok) {
            const data = await resp.json().catch(() => null);
            if (data && data.success && data.detail) {
              const d = data.detail;
              const parsed = parseInt(d.member_id || d.id || d.uid, 10);
              if (parsed) {
                resolvedUid = String(parsed);
                if (state.userCache) {
                  state.userCache[resolvedUid] = {
                    ...(state.userCache[resolvedUid] || {}),
                    v: 2,
                    uid: resolvedUid,
                    name: d.member_name || cleaned,
                    avatar: `/avatar/${resolvedUid}.png`,
                    stars: d.stardust !== undefined ? String(d.stardust) : "--",
                    ts: Date.now(),
                  };
                }
              }
            }
          }
        } catch (_) {}
      }

      if (!resolvedUid) {
        try {
          const resp = await fetch(`/space/${encodeURIComponent(cleaned)}`, { credentials: "include" });
          if (resp.ok) {
            const urlM = String(resp.url || "").match(/\/space\/(\d+)/);
            if (urlM && urlM[1]) {
              resolvedUid = urlM[1];
            } else {
              const html = await resp.text();
              const doc = new DOMParser().parseFromString(html, "text/html");
              const metaUrl = doc.querySelector('link[rel="canonical"], meta[property="og:url"]');
              const metaHref = metaUrl ? (metaUrl.getAttribute("href") || metaUrl.getAttribute("content") || "") : "";
              const metaM = metaHref.match(/\/space\/(\d+)/);
              if (metaM && metaM[1]) {
                resolvedUid = metaM[1];
              }
              if (!resolvedUid) {
                const avatarEl = doc.querySelector('.user-card img[src*="/avatar/"], #nsk-body-left img[src*="/avatar/"], .nsk-container img[src*="/avatar/"]');
                const avSrc = avatarEl ? (avatarEl.getAttribute("src") || "") : "";
                const avM = avSrc.match(/\/avatar\/(\d+)\.png/);
                if (avM && avM[1]) resolvedUid = avM[1];
              }
              if (!resolvedUid) {
                const spaceLink = doc.querySelector('.user-card a[href*="/space/"], #nsk-body-left a[href*="/space/"]');
                const spHref = spaceLink ? (spaceLink.getAttribute("href") || "") : "";
                const spM = spHref.match(/\/space\/(\d+)/);
                if (spM && spM[1]) resolvedUid = spM[1];
              }
              if (!resolvedUid && typeof parseTempScriptConfig === "function") {
                const cfg = parseTempScriptConfig(doc);
                if (cfg) {
                  const walkFind = (node) => {
                    if (!node || typeof node !== "object" || resolvedUid) return;
                    if (Array.isArray(node)) {
                      for (const x of node) walkFind(x);
                      return;
                    }
                    const nm = node.member_name || node.username || node.name;
                    const idVal = node.member_id || node.uid || node.user_id;
                    if (nm && idVal && String(nm).toLowerCase() === cleaned.toLowerCase()) {
                      resolvedUid = String(idVal);
                      return;
                    }
                    for (const k of Object.keys(node)) {
                      walkFind(node[k]);
                    }
                  };
                  walkFind(cfg);
                }
              }
              if (!resolvedUid) {
                const escaped = cleaned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const nearRe = new RegExp(`"(?:member_id|uid)"\\s*:\\s*(\\d+)[^}]{0,180}"(?:member_name|username|name)"\\s*:\\s*"${escaped}"`, "i");
                const revRe = new RegExp(`"(?:member_name|username|name)"\\s*:\\s*"${escaped}"[^}]{0,180}"(?:member_id|uid)"\\s*:\\s*(\\d+)`, "i");
                const m1 = html.match(nearRe) || html.match(revRe);
                if (m1 && m1[1]) resolvedUid = m1[1];
              }
            }
          }
        } catch (_) {}
      }

      stardustUi.resolvingTarget = false;
      if (!resolvedUid) {
        stardustUi.targetError = `未找到用户「${cleaned}」，请核对用户名或直接输入数字 UID`;
        renderUserHubIfOpen();
        return;
      }

      if (stardustUi.runCtx && stardustUi.runCtx.uid !== resolvedUid) {
        stardustEngine.abort();
        stardustUi.runCtx = null;
      }
      stardustUi.targetUid = resolvedUid;
      stardustUi.visibleCount = STARDUST_PAGE_SIZE;
      closeStardustDrawer();
      if (!getResolvedStardustUserName(resolvedUid) && typeof fetchUserProfile === "function") {
        await fetchUserProfile(resolvedUid, cleaned);
      }
      loadStardustCacheFromIdb(resolvedUid);
      renderUserHubIfOpen();
    }

    const stardustEngine = createFeedEngine({
      key: "hub-stardust-full",
      mutexGroup: "nodeseek-heavy-scan",
      delayMs: 300,
      keyOf: stardustRecordKey,
      async fetchPage({ cursor, signal }) {
        const ctx = stardustUi.runCtx;
        const uid = (ctx && ctx.uid) || String(await ensureStardustUid(signal));
        const isInc = Boolean(ctx && ctx.mode === "incremental");

        const fetchSidePage = async (side, beforeId) => {
          const paramKey = side === "sent" ? "peer_id" : "member_id";
          let url = `/api/stardust/list?count=1000&${paramKey}=${encodeURIComponent(String(uid))}`;
          if (beforeId) url += `&before_id=${encodeURIComponent(beforeId)}`;

          const resp = await fetch(url, { credentials: "include", signal });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const data = await resp.json().catch(() => null);
          const rawRows = (data && data.success !== false && Array.isArray(data.records))
            ? data.records.map((r) => ({ ...r, _querySide: side }))
            : [];

          let hitCached = false;
          let outRows = rawRows;
          if (isInc && rawRows.length > 0) {
            const keySet = side === "sent" ? ctx.cachedSentKeys : ctx.cachedRecvKeys;
            if (keySet && keySet.size > 0) {
              const freshOnly = [];
              for (const row of rawRows) {
                const rk = (row.id !== undefined && row.id !== null && row.id !== "")
                  ? `raw:${row.id}`
                  : `key:${stardustRecordKey(row)}`;
                if (keySet.has(rk)) {
                  hitCached = true;
                  break;
                }
                freshOnly.push(row);
              }
              outRows = freshOnly;
            }
          }

          const hasMoreSide = Boolean(data && data.exist_more && data.cursor && rawRows.length > 0 && !hitCached);
          return {
            rows: outRows,
            cursor: data && data.cursor ? String(data.cursor) : "",
            hasMore: hasMoreSide,
          };
        };

        let side = "recv";
        let beforeId = "";
        if (typeof cursor === "string" && cursor.includes(":")) {
          const idx = cursor.indexOf(":");
          side = cursor.slice(0, idx) === "sent" ? "sent" : "recv";
          beforeId = cursor.slice(idx + 1);
        }

        if (side === "recv") {
          const recvRes = await fetchSidePage("recv", beforeId);
          if (recvRes.hasMore) {
            return { rows: recvRes.rows, nextCursor: `recv:${recvRes.cursor}`, hasMore: true };
          }
          if (recvRes.rows.length === 0) {
            // 避免 createFeedEngine 在 recv 返回空数组时提前终止而跳过 peer_id 查询
            const sentRes = await fetchSidePage("sent", "");
            return {
              rows: sentRes.rows,
              nextCursor: sentRes.hasMore ? `sent:${sentRes.cursor}` : null,
              hasMore: sentRes.hasMore,
            };
          }
          return { rows: recvRes.rows, nextCursor: "sent:", hasMore: true };
        }

        const sentRes = await fetchSidePage("sent", beforeId);
        return {
          rows: sentRes.rows,
          nextCursor: sentRes.hasMore ? `sent:${sentRes.cursor}` : null,
          hasMore: sentRes.hasMore,
        };
      },
      onUpdate(snap) {
        const ctx = stardustUi.runCtx;
        if (ctx && !snap.running && !snap.error) {
          if (snap.lastDoneAt > 0) {
            const freshRecords = normalizeStardustRecords(snap.items || [], ctx.uid);
            const merged = ctx.mode === "incremental"
              ? mergeStardustRecords(freshRecords, ctx.baseRecords)
              : freshRecords;
            saveStardustCache(ctx.uid, merged, true);
            stardustUi.runCtx = null;
          } else if (snap.items && snap.items.length > 0) {
            // 用户手动停止时也保留已拉取部分至缓存，避免进度丢失
            const freshRecords = normalizeStardustRecords(snap.items, ctx.uid);
            const merged = ctx.mode === "incremental"
              ? mergeStardustRecords(freshRecords, ctx.baseRecords)
              : freshRecords;
            const prevEntry = _stardustUidCache.get(ctx.uid);
            saveStardustCache(ctx.uid, merged, Boolean(prevEntry && prevEntry.fullFetched));
          }
        }
        if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
          renderUserHubIfOpen();
        }
      },
    });

    function startStardustSync(uid, mode) {
      const suid = String(uid || "");
      if (!suid) return;
      const cached = _stardustUidCache.get(suid);
      const effectiveMode = (mode === "incremental" && cached && cached.records && cached.records.length > 0)
        ? "incremental"
        : "full";

      const cachedRecvKeys = new Set();
      const cachedSentKeys = new Set();
      if (effectiveMode === "incremental" && cached) {
        for (const r of cached.records) {
          const k = r.rawId ? `raw:${r.rawId}` : `key:${r.id}`;
          if (r.side === "sent" || r.category === "upvote_out" || r.category === "transfer_out") {
            cachedSentKeys.add(k);
          }
          if (r.side === "recv" || r.category === "upvote_in" || r.category === "transfer_in") {
            cachedRecvKeys.add(k);
          }
        }
      }

      stardustUi.runCtx = {
        uid: suid,
        mode: effectiveMode,
        baseRecords: (effectiveMode === "incremental" && cached) ? cached.records : [],
        cachedRecvKeys,
        cachedSentKeys,
      };
      stardustUi.visibleCount = STARDUST_PAGE_SIZE;
      stardustEngine.runBatch({ maxPages: 300, delayMs: 300 });
    }

    async function processStardustUidResolveQueue() {
      if (stardustUi.resolvingWorker) return;
      stardustUi.resolvingWorker = true;
      try {
        while (stardustUi.resolveQueue.length > 0) {
          if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") break;
          const bd = document.getElementById("nsc-hub-backdrop");
          if (!bd || !bd.classList.contains("is-open")) break;

          const uid = stardustUi.resolveQueue.shift();
          stardustUi.pendingResolveSet.delete(uid);
          if (!uid || getResolvedStardustUserName(uid) || stardustUi.failedUids.has(uid)) continue;

          await fetchUserProfile(uid, "");
          if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") break;

          const name = getResolvedStardustUserName(uid);
          if (!name) {
            stardustUi.failedUids.add(uid);
          } else {
            document.querySelectorAll(`[data-nsc-sd-uid="${CSS.escape(uid)}"]`).forEach((el) => {
              el.textContent = `@${name}`;
            });
          }
          await new Promise((r) => setTimeout(r, 80));
        }
      } finally {
        stardustUi.resolvingWorker = false;
      }
    }

    function resolveVisibleStardustUids(uids) {
      for (const rawId of uids || []) {
        const uid = String(rawId || "");
        if (!uid || getResolvedStardustUserName(uid) || stardustUi.failedUids.has(uid) || stardustUi.pendingResolveSet.has(uid)) {
          continue;
        }
        stardustUi.pendingResolveSet.add(uid);
        stardustUi.resolveQueue.push(uid);
      }
      if (stardustUi.resolveQueue.length > 0) {
        processStardustUidResolveQueue();
      }
    }

    function buildStardustRankList(records, category) {
      const map = new Map();
      for (const item of records) {
        if (item.category !== category || !item.targetUid) continue;
        const cur = map.get(item.targetUid) || {
          uid: item.targetUid,
          count: 0,
          totalAmount: 0,
          latestTs: 0,
        };
        cur.count += 1;
        cur.totalAmount += Math.abs(item.amount);
        if (item.rawCreatedAt > cur.latestTs) cur.latestTs = item.rawCreatedAt;
        map.set(item.targetUid, cur);
      }
      return Array.from(map.values()).sort(
        (a, b) => b.totalAmount - a.totalAmount || b.count - a.count || b.latestTs - a.latestTs
      );
    }

    function buildMarkdownTopRankTable(rankList, category, limit = 20) {
      if (!rankList || rankList.length === 0) return "*(暂无排行记录)*\n\n";
      const totalAmt = rankList.reduce((s, u) => s + u.totalAmount, 0);
      const isTransfer = category === "transfer_in" || category === "transfer_out";
      const actionHdr = isTransfer ? "转账笔数" : "点赞次数";
      const top = rankList.slice(0, limit);

      let md = `| 排名 | 用户 | UID | ${actionHdr} | 累计星辰 | 占比 |\n`;
      md += "| :--- | :--- | :--- | :--- | :--- | :--- |\n";
      top.forEach((u, idx) => {
        const rank = idx + 1;
        const rankLabel = rank === 1 ? "🥇 1" : rank === 2 ? "🥈 2" : rank === 3 ? "🥉 3" : String(rank);
        const handle = getDisplayUserHandle(u.uid);
        const pct = totalAmt > 0 ? `${((u.totalAmount / totalAmt) * 100).toFixed(1)}%` : "0%";
        md += `| ${rankLabel} | [${handle}](https://www.nodeseek.com/space/${u.uid}#/general) | ${u.uid} | ${u.count} 次 | **${u.totalAmount}** | ${pct} |\n`;
      });
      md += `\n`;
      return md;
    }

    async function exportStardustSummaryMarkdown(records, btnEl, activeUid) {
      if (!records || records.length === 0) return;
      const origText = btnEl ? btnEl.textContent : "📋 复制统计排行";

      const rankUpIn = buildStardustRankList(records, "upvote_in");
      const rankUpOut = buildStardustRankList(records, "upvote_out");
      const rankTrIn = buildStardustRankList(records, "transfer_in");
      const rankTrOut = buildStardustRankList(records, "transfer_out");

      const topUids = Array.from(new Set([
        ...rankUpIn.slice(0, 20).map((u) => u.uid),
        ...rankUpOut.slice(0, 20).map((u) => u.uid),
        ...rankTrIn.slice(0, 20).map((u) => u.uid),
        ...rankTrOut.slice(0, 20).map((u) => u.uid),
      ])).filter((uid) => uid && !getResolvedStardustUserName(uid));

      if (topUids.length > 0) {
        if (btnEl) btnEl.disabled = true;
        let done = 0;
        for (let i = 0; i < topUids.length; i += STARDUST_BATCH_CONCURRENCY) {
          const batch = topUids.slice(i, i + STARDUST_BATCH_CONCURRENCY);
          await Promise.all(batch.map((uid) => fetchUserProfile(String(uid), "")));
          done += batch.length;
          if (btnEl) btnEl.textContent = `⏳ 补全榜上昵称 (${done}/${topUids.length})...`;
          await new Promise((r) => setTimeout(r, 60));
        }
        if (btnEl) btnEl.disabled = false;
      }

      const summary = computeStardustSummary(records, activeUid);
      let fullMd = ":::: tabs\n";

      fullMd += "::: tab-item 📊 统计总览\n";
      fullMd += "| 统计维度 | 笔数 / 次数 | 合计星辰 |\n";
      fullMd += "| :--- | :--- | :--- |\n";
      fullMd += `| 当前核算余额 | - | **${summary.displayBal}** |\n`;
      fullMd += `| 收到点赞（他人赠予） | ${summary.upvoteInCount} 次 | **+${summary.upvoteInStardust}** |\n`;
      fullMd += `| 送出点赞（赞赏他人） | ${summary.upvoteOutCount} 次 | - |\n`;
      fullMd += `| 收到转账 | ${summary.transferInCount} 笔 | **+${summary.transferInStardust}** |\n`;
      fullMd += `| 送出转账 | ${summary.transferOutCount} 笔 | **-${summary.transferOutStardust}** |\n`;
      fullMd += `| 累计净收支 | ${summary.upvoteInCount + summary.transferInCount + summary.transferOutCount} 笔 | +${summary.totalIncome} / -${summary.totalExpense} |\n\n`;
      fullMd += ":::\n";

      fullMd += `::: tab-item 💖 获赞排行 Top 20\n`;
      fullMd += `共 ${rankUpIn.length} 位社区好友点赞（合计 +${summary.upvoteInStardust} 星辰）\n\n`;
      fullMd += buildMarkdownTopRankTable(rankUpIn, "upvote_in", 20);
      fullMd += ":::\n";

      fullMd += `::: tab-item 👍 送赞排行 Top 20\n`;
      fullMd += `共为 ${rankUpOut.length} 位用户送出点赞（合计 ${summary.upvoteOutCount} 次）\n\n`;
      fullMd += buildMarkdownTopRankTable(rankUpOut, "upvote_out", 20);
      fullMd += ":::\n";

      fullMd += `::: tab-item 💰 收到转账 Top 20\n`;
      fullMd += `共 ${rankTrIn.length} 位用户转入星辰（合计 +${summary.transferInStardust} 星辰）\n\n`;
      fullMd += buildMarkdownTopRankTable(rankTrIn, "transfer_in", 20);
      fullMd += ":::\n";

      fullMd += `::: tab-item 💸 送出转账 Top 20\n`;
      fullMd += `共向 ${rankTrOut.length} 位用户转出星辰（合计 -${summary.transferOutStardust} 星辰）\n\n`;
      fullMd += buildMarkdownTopRankTable(rankTrOut, "transfer_out", 20);
      fullMd += ":::\n";

      fullMd += "::::\n";

      const ok = await copyTextToClipboard(fullMd);
      if (btnEl) {
        btnEl.textContent = ok ? "✅ 已复制统计排行" : "❌ 复制失败";
        setTimeout(() => {
          btnEl.textContent = origText;
        }, 2400);
      }

      document.querySelectorAll("[data-nsc-sd-uid]").forEach((el) => {
        const u = el.getAttribute("data-nsc-sd-uid");
        const name = getResolvedStardustUserName(u);
        if (name) el.textContent = `@${name}`;
      });
    }

    function ensureStardustDrawer() {
      const modal = document.querySelector("#nsc-hub-backdrop .nsc-hub-modal");
      if (!modal) return null;
      let drawer = modal.querySelector("#nsc-sd-drawer");
      if (!drawer) {
        drawer = document.createElement("aside");
        drawer.id = "nsc-sd-drawer";
        drawer.setAttribute("aria-label", "星辰流水预览");
        drawer.innerHTML = `
          <div class="nsc-sd-drawer-head">
            <div style="min-width:0;flex:1;">
              <div id="nsc-sd-drawer-title" style="font-size:13.5px;font-weight:700;color:var(--nsc-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
              <div id="nsc-sd-drawer-sub" style="font-size:11px;color:var(--nsc-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
            </div>
            <div id="nsc-sd-drawer-actions" style="display:flex;align-items:center;gap:6px;flex:0 0 auto;"></div>
          </div>
          <div class="nsc-sd-drawer-body" id="nsc-sd-drawer-body"></div>
        `;
        modal.appendChild(drawer);

        if (!modal.dataset.nscSdDrawerTabWatch) {
          modal.dataset.nscSdDrawerTabWatch = "1";
          const tabsEl = modal.querySelector("#nsc-hub-tabs");
          if (tabsEl) {
            tabsEl.addEventListener("click", () => {
              if (state.hubTab !== "stardust") closeStardustDrawer();
            });
          }
          const closeBtn = modal.querySelector("#nsc-hub-close");
          if (closeBtn) {
            closeBtn.addEventListener("click", () => closeStardustDrawer());
          }
        }
      }
      return drawer;
    }

    function closeStardustDrawer() {
      const drawer = document.querySelector("#nsc-hub-backdrop .nsc-hub-modal #nsc-sd-drawer");
      if (drawer) drawer.classList.remove("is-open");
    }

    function formatCategoryMeta(category) {
      if (category === "upvote_in") return { badge: `<span class="nsc-ana-badge in">💖 收到点赞</span>` };
      if (category === "upvote_out") return { badge: `<span class="nsc-ana-badge star">👍 送出点赞</span>` };
      if (category === "transfer_in") return { badge: `<span class="nsc-ana-badge star">💰 收到转账</span>` };
      return { badge: `<span class="nsc-ana-badge out">💸 送出转账</span>` };
    }

    function formatAmountHtml(item) {
      if (item.category === "upvote_out") {
        return `<span style="color:var(--nsc-muted);font-weight:600;">👍 赞</span>`;
      }
      if (item.amount > 0) {
        return `<span style="color:#16a34a;font-weight:700;">+${item.amount}</span>`;
      }
      if (item.amount < 0) {
        return `<span style="color:#ff3b30;font-weight:700;">${item.amount}</span>`;
      }
      return `<span>0</span>`;
    }

    async function openStardustPreviewDrawer({ item = null, peerUid = "", activeUid = "", records = [] }) {
      const drawer = ensureStardustDrawer();
      if (!drawer) return;

      const seq = ++stardustUi.drawerSeq;
      const postId = item && item.postId ? String(item.postId) : "";
      const pUid = String(peerUid || (item && item.targetUid) || "");
      const qUid = String(activeUid || getActiveStardustUid() || "");

      const titleEl = drawer.querySelector("#nsc-sd-drawer-title");
      const subEl = drawer.querySelector("#nsc-sd-drawer-sub");
      const actionsEl = drawer.querySelector("#nsc-sd-drawer-actions");
      const bodyEl = drawer.querySelector("#nsc-sd-drawer-body");

      const peerHandle = pUid ? getDisplayUserHandle(pUid) : "";
      if (postId) {
        titleEl.textContent = `帖子 #${postId} · 流水预览`;
        subEl.textContent = pUid ? `互动对象：${peerHandle} (UID: ${pUid})` : (item && item.time ? item.time : "");
      } else {
        titleEl.textContent = pUid ? `${peerHandle} · 星辰往来明细` : "星辰流水预览";
        subEl.textContent = pUid ? `查询 UID: ${qUid || "-"} ↔ 对方 UID: ${pUid}` : "";
      }

      actionsEl.innerHTML = "";
      if (qUid && pUid) {
        const ledgerHref = `/stardust/list?member_id=${encodeURIComponent(qUid)}&peer_id=${encodeURIComponent(pUid)}${item && item.refId ? `&ref_id=${encodeURIComponent(item.refId)}` : ""}`;
        const extLink = document.createElement("a");
        extLink.className = "nsc-mini-btn";
        extLink.href = ledgerHref;
        extLink.target = "_blank";
        extLink.rel = "noopener noreferrer";
        extLink.style.textDecoration = "none";
        extLink.textContent = "原版流水 ↗";
        actionsEl.appendChild(extLink);
      }
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "nsc-mini-btn";
      closeBtn.style.padding = "3px 8px";
      closeBtn.textContent = "✕";
      closeBtn.addEventListener("click", () => closeStardustDrawer());
      actionsEl.appendChild(closeBtn);

      bodyEl.innerHTML = "";
      drawer.classList.add("is-open");

      // 1. 帖子/楼层摘录卡片（若存在 postId）
      if (postId) {
        const postCard = document.createElement("div");
        postCard.className = "nsc-ana-card";
        postCard.style.marginBottom = "12px";
        const nativePostHref = `https://www.nodeseek.com/post-${encodeURIComponent(postId)}-1`;
        postCard.innerHTML = `
          <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
            <span id="nsc-sd-drawer-post-title">📄 帖子 #${escHtml(postId)}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="nsc-checkin-btn primary" id="nsc-sd-drawer-open-chat" style="padding:3px 9px;font-size:11px;">在群聊中打开</button>
              <a class="nsc-mini-btn" href="${nativePostHref}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">原版链接 ↗</a>
            </div>
          </div>
          <div id="nsc-sd-drawer-post-content" style="font-size:12px;color:var(--nsc-muted);line-height:1.55;">正在加载帖子与楼层摘要...</div>
        `;
        let loadedTitle = `帖子 #${postId}`;
        postCard.querySelector("#nsc-sd-drawer-open-chat").addEventListener("click", () => {
          closeStardustDrawer();
          const bd = document.getElementById("nsc-hub-backdrop");
          if (bd) bd.classList.remove("is-open");
          if (typeof openPostInChat === "function") {
            openPostInChat({
              postId,
              url: `/post-${postId}-1`,
              title: loadedTitle,
              targetFloor: item && item.commentId ? String(item.commentId) : "",
            });
          }
        });
        bodyEl.appendChild(postCard);

        const contentSlot = postCard.querySelector("#nsc-sd-drawer-post-content");
        const postTitleSlot = postCard.querySelector("#nsc-sd-drawer-post-title");
        if (typeof fetchPostPageDoc === "function" && typeof extractCommentObject === "function") {
          fetchPostPageDoc(`/post-${encodeURIComponent(postId)}-1`)
            .then((doc) => {
              if (seq !== stardustUi.drawerSeq || !drawer.classList.contains("is-open")) return;
              const tEl = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
              if (tEl && tEl.textContent.trim()) {
                loadedTitle = tEl.textContent.trim();
                postTitleSlot.textContent = loadedTitle;
              }
              const tempMetaMap = typeof extractPostMetaFromTempScript === "function"
                ? extractPostMetaFromTempScript(doc)
                : null;
              const opNode = doc.querySelector(".nsk-post .content-item");
              const opObj = opNode ? extractCommentObject(opNode, true, 1, tempMetaMap) : null;

              let commentObj = null;
              const targetCid = item && item.commentId ? String(item.commentId) : "";
              if (targetCid) {
                for (const cEl of doc.querySelectorAll("ul.comments li.content-item")) {
                  if (String(cEl.getAttribute("data-comment-id") || "").trim() === targetCid) {
                    commentObj = extractCommentObject(cEl, false, 1, tempMetaMap);
                    break;
                  }
                }
              }

              const renderObjExcerpt = (label, obj) => {
                if (!obj) return "";
                const tmp = document.createElement("div");
                tmp.innerHTML = obj.bodyHtml || "";
                const plain = (tmp.textContent || "").replace(/\s+/g, " ").trim();
                const snippet = plain.length > 360 ? `${plain.slice(0, 360)}...` : (plain || "（无纯文本正文，可点击「在群聊中打开」查看完整内容）");
                return `
                  <div style="padding:8px 10px;border-radius:8px;background:var(--nsc-hover);border:1px solid var(--nsc-border);margin-top:6px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;font-size:11px;color:var(--nsc-muted);">
                      <strong style="color:var(--nsc-text);">${escHtml(label)} · ${escHtml(obj.author || "匿名")}</strong>
                      <span>${escHtml(obj.timeText || "")}</span>
                    </div>
                    <div style="font-size:12px;color:var(--nsc-text);line-height:1.55;word-break:break-word;">${escHtml(snippet)}</div>
                  </div>
                `;
              };

              let html = "";
              if (commentObj) {
                html += renderObjExcerpt(`命中评论 #${commentObj.floorId || targetCid}`, commentObj);
              } else if (targetCid) {
                html += `<div style="font-size:11px;color:var(--nsc-muted);margin-bottom:4px;">关联评论 ID #${escHtml(targetCid)}（未在第 1 页找到，可点击「在群聊中打开」定位）</div>`;
              }
              if (opObj) {
                html += renderObjExcerpt("主帖摘要", opObj);
              }
              contentSlot.innerHTML = html || `<div style="font-size:12px;color:var(--nsc-muted);">未能提取正文摘要，请点击上方按钮打开查看。</div>`;
            })
            .catch((err) => {
              if (seq !== stardustUi.drawerSeq) return;
              contentSlot.innerHTML = `<div style="font-size:12px;color:#ff3b30;">加载帖子失败：${escHtml((err && err.message) || "网络异常")}</div>`;
            });
        } else {
          contentSlot.textContent = "当前环境未加载帖子解析器，请使用上方「在群聊中打开」或「原版链接 ↗」查看。";
        }
      }

      // 2. 双方星辰往来明细列表
      if (pUid) {
        const bilateral = (records || [])
          .filter((r) => String(r.targetUid || "") === pUid)
          .sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));

        let upIn = 0;
        let upInAmt = 0;
        let upOut = 0;
        let trIn = 0;
        let trInAmt = 0;
        let trOut = 0;
        let trOutAmt = 0;
        for (const r of bilateral) {
          if (r.category === "upvote_in") { upIn++; upInAmt += Math.abs(r.amount); }
          else if (r.category === "upvote_out") { upOut++; }
          else if (r.category === "transfer_in") { trIn++; trInAmt += Math.abs(r.amount); }
          else if (r.category === "transfer_out") { trOut++; trOutAmt += Math.abs(r.amount); }
        }

        const biCard = document.createElement("div");
        biCard.className = "nsc-ana-card";
        biCard.innerHTML = `
          <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
            <span>🤝 双向星辰往来记录（共 ${bilateral.length} 条）</span>
            <button type="button" class="nsc-mini-btn" id="nsc-sd-drawer-profile">查看名片</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;font-size:11px;">
            ${upIn > 0 ? `<span class="nsc-ana-badge in">收到赞 ${upIn}次 (+${upInAmt})</span>` : ""}
            ${upOut > 0 ? `<span class="nsc-ana-badge star">送出赞 ${upOut}次</span>` : ""}
            ${trIn > 0 ? `<span class="nsc-ana-badge star">收到转账 ${trIn}笔 (+${trInAmt})</span>` : ""}
            ${trOut > 0 ? `<span class="nsc-ana-badge out">送出转账 ${trOut}笔 (-${trOutAmt})</span>` : ""}
          </div>
          <div id="nsc-sd-drawer-bi-list" style="display:flex;flex-direction:column;gap:6px;"></div>
        `;
        biCard.querySelector("#nsc-sd-drawer-profile").addEventListener("click", () => {
          if (typeof openUserProfileModal === "function") {
            openUserProfileModal({ uid: pUid, name: getResolvedStardustUserName(pUid) || `用户 #${pUid}` });
          }
        });

        const biListEl = biCard.querySelector("#nsc-sd-drawer-bi-list");
        if (bilateral.length === 0) {
          biListEl.innerHTML = `<div style="font-size:12px;color:var(--nsc-muted);padding:8px 0;">暂无与该用户的缓存往来记录</div>`;
        } else {
          bilateral.forEach((r) => {
            const isCurrent = Boolean(item && r.id === item.id);
            const rowEl = document.createElement("div");
            rowEl.className = "nsc-hub-row";
            rowEl.style.marginBottom = "0";
            rowEl.style.padding = "8px 10px";
            rowEl.style.cursor = "default";
            if (isCurrent) {
              rowEl.style.borderColor = "var(--nsc-accent)";
              rowEl.style.background = "var(--nsc-accent-soft)";
            }
            const meta = formatCategoryMeta(r.category);
            rowEl.innerHTML = `
              <div class="nsc-hub-row-main">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${meta.badge}
                    <span style="font-family:ui-monospace,monospace;font-size:11px;color:var(--nsc-muted);">${escHtml(r.time)}</span>
                  </div>
                  <div>${formatAmountHtml(r)}</div>
                </div>
                <div class="nsc-hub-row-sub" style="margin-top:4px;flex-wrap:wrap;">
                  ${r.refId ? `<span>Ref #${escHtml(r.refId)}</span>` : ""}
                  ${r.postId ? `<button type="button" class="nsc-mini-btn" data-sd-bi-post="${escHtml(r.postId)}" style="padding:0 5px;font-size:10.5px;">帖子 #${escHtml(r.postId)}</button>` : ""}
                  ${r.memo ? `<span style="color:var(--nsc-text);">📝 ${escHtml(r.memo)}</span>` : ""}
                </div>
              </div>
            `;
            const postBtn = rowEl.querySelector("[data-sd-bi-post]");
            if (postBtn) {
              postBtn.addEventListener("click", () => {
                openStardustPreviewDrawer({ item: r, peerUid: pUid, activeUid: qUid, records });
              });
            }
            biListEl.appendChild(rowEl);
          });
        }
        bodyEl.appendChild(biCard);
      }
    }

    function sortStardustList(list) {
      const dir = stardustUi.sortDir === "asc" ? 1 : -1;
      const key = stardustUi.sortKey || "time";
      return [...list].sort((a, b) => {
        if (key === "time") return (a.rawCreatedAt - b.rawCreatedAt) * dir;
        if (key === "category") return a.category.localeCompare(b.category) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "amount") return (a.amount - b.amount) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "uid") return ((Number(a.targetUid) || 0) - (Number(b.targetUid) || 0)) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "detail") {
          const da = `${getDisplayUserHandle(a.targetUid)} ${a.memo || ""}`;
          const db = `${getDisplayUserHandle(b.targetUid)} ${b.memo || ""}`;
          return da.localeCompare(db, "zh-CN") * dir || (b.rawCreatedAt - a.rawCreatedAt);
        }
        return (b.rawCreatedAt - a.rawCreatedAt);
      });
    }

    function getEmptyFilterText(filterId, hasAnyRecords, activeUid) {
      const labelMap = {
        all: "星辰流水",
        upvote_in: "收到点赞",
        upvote_out: "送出点赞",
        transfer_out: "送出转账",
        transfer_in: "收到转账",
      };
      const lbl = labelMap[filterId] || "星辰流水";
      if (!hasAnyRecords) {
        return filterId === "all"
          ? `尚未拉取${activeUid ? ` UID:${activeUid} 的` : ""}星辰账本数据，点击「开始全量拉取」即可分析双向点赞与转账排行。`
          : `当前暂无「${lbl}」记录（尚未拉取数据或尚无此类流水）。`;
      }
      return filterId === "all"
        ? "未找到符合搜索条件的星辰流水记录"
        : `未找到符合条件的「${lbl}」记录`;
    }

    function renderStardustTableSection(hostEl, records, activeUid) {
      stardustUi.lastTableHost = hostEl;
      stardustUi.lastRecords = records;
      const kw = stardustUi.search.trim().toLowerCase();
      const filtered = sortStardustList(
        records.filter((item) => {
          if (stardustUi.filter !== "all" && item.category !== stardustUi.filter) return false;
          if (kw) {
            const uidStr = String(item.targetUid || "");
            const nameStr = getResolvedStardustUserName(item.targetUid).toLowerCase();
            const memoStr = String(item.memo || "").toLowerCase();
            const timeStr = String(item.time || "").toLowerCase();
            return (
              uidStr.includes(kw) ||
              nameStr.includes(kw) ||
              memoStr.includes(kw) ||
              timeStr.includes(kw)
            );
          }
          return true;
        })
      );

      hostEl.innerHTML = "";

      if (filtered.length === 0) {
        hostEl.innerHTML = `<div class="nsc-empty-state">${escHtml(getEmptyFilterText(stardustUi.filter, records.length > 0, activeUid))}</div>`;
        return;
      }

      const sliceCount = Math.min(filtered.length, stardustUi.visibleCount);
      const visibleRecords = filtered.slice(0, sliceCount);
      const qUid = String(activeUid || getActiveStardustUid() || "");

      const wrap = document.createElement("div");
      wrap.className = "nsc-ana-table-wrap";

      const sortInd = (key) => {
        if (stardustUi.sortKey !== key) return `<span class="nsc-ana-sort-ind">↕</span>`;
        return `<span class="nsc-ana-sort-ind">${stardustUi.sortDir === "asc" ? "↑" : "↓"}</span>`;
      };
      const sortCls = (key) => "nsc-ana-sort-th" + (stardustUi.sortKey === key ? " is-sorted" : "");

      const visibleUids = [];
      const itemByRowIdx = new Map();
      const rowsHtml = visibleRecords.map((item, idx) => {
        itemByRowIdx.set(String(idx), item);
        const amountHtml = formatAmountHtml(item);
        const badgeHtml = formatCategoryMeta(item.category).badge;

        let uidCellHtml = "-";
        const detailParts = [];
        if (item.targetUid) {
          visibleUids.push(item.targetUid);
          const handle = getDisplayUserHandle(item.targetUid);
          const spaceUrl = `https://www.nodeseek.com/space/${encodeURIComponent(item.targetUid)}#/general`;
          uidCellHtml = `<a href="${spaceUrl}" target="_blank" rel="noopener noreferrer" data-sd-profile="${escHtml(item.targetUid)}" style="color:var(--nsc-accent);text-decoration:none;font-family:ui-monospace,monospace;">UID: ${escHtml(item.targetUid)}</a>`;
          detailParts.push(`<a href="${spaceUrl}" target="_blank" rel="noopener noreferrer" data-sd-profile="${escHtml(item.targetUid)}" data-nsc-sd-uid="${escHtml(item.targetUid)}" style="color:var(--nsc-accent);font-weight:600;text-decoration:none;">${escHtml(handle)}</a>`);
        }
        if (item.balance !== null && item.balance !== undefined) {
          detailParts.push(`<span class="nsc-badge-read">余额: ${escHtml(String(item.balance))}</span>`);
        }
        if (item.postId) {
          detailParts.push(`<button type="button" class="nsc-mini-btn" data-sd-preview-idx="${idx}" style="padding:0 6px;font-size:10.5px;">帖子 #${escHtml(item.postId)} ▸</button>`);
        } else if (item.targetUid) {
          detailParts.push(`<button type="button" class="nsc-mini-btn" data-sd-preview-idx="${idx}" style="padding:0 6px;font-size:10.5px;">流水预览 ▸</button>`);
        }
        if (item.memo) {
          detailParts.push(`<span style="color:var(--nsc-text);">📝 ${escHtml(item.memo)}</span>`);
        }

        return `
          <tr>
            <td style="font-family:ui-monospace,monospace;font-size:11.5px;color:var(--nsc-muted);white-space:nowrap;">${escHtml(item.time)}</td>
            <td>${badgeHtml}</td>
            <td>${amountHtml}</td>
            <td>${uidCellHtml}</td>
            <td style="line-height:1.5;">${detailParts.length > 0 ? detailParts.join(" ") : "-"}</td>
          </tr>
        `;
      }).join("");

      wrap.innerHTML = `
        <div style="overflow-x:auto;">
          <table class="nsc-ana-table">
            <thead>
              <tr>
                <th class="${sortCls("time")}" data-sd-sort="time" style="width:155px;" title="按时间排序">时间${sortInd("time")}</th>
                <th class="${sortCls("category")}" data-sd-sort="category" style="width:105px;" title="按类型排序">类型${sortInd("category")}</th>
                <th class="${sortCls("amount")}" data-sd-sort="amount" style="width:78px;" title="按数额排序">数额${sortInd("amount")}</th>
                <th class="${sortCls("uid")}" data-sd-sort="uid" style="width:98px;" title="按 UID 排序">对方 UID${sortInd("uid")}</th>
                <th class="${sortCls("detail")}" data-sd-sort="detail" title="按用户名/明细排序">明细信息${sortInd("detail")}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;

      wrap.querySelectorAll("[data-sd-sort]").forEach((th) => {
        th.addEventListener("click", () => {
          const k = th.getAttribute("data-sd-sort");
          if (stardustUi.sortKey === k) {
            stardustUi.sortDir = stardustUi.sortDir === "desc" ? "asc" : "desc";
          } else {
            stardustUi.sortKey = k;
            stardustUi.sortDir = (k === "uid" || k === "detail" || k === "category") ? "asc" : "desc";
          }
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          renderStardustTableSection(hostEl, records, qUid);
        });
      });

      wrap.querySelectorAll("[data-sd-profile]").forEach((lnk) => {
        lnk.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          const uid = lnk.getAttribute("data-sd-profile");
          if (uid && typeof openUserProfileModal === "function") {
            e.preventDefault();
            const resolved = getResolvedStardustUserName(uid);
            openUserProfileModal({ uid, name: resolved || `用户 #${uid}` });
          }
        });
      });

      wrap.querySelectorAll("[data-sd-preview-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = btn.getAttribute("data-sd-preview-idx");
          const item = itemByRowIdx.get(String(idx));
          if (!item) return;
          openStardustPreviewDrawer({
            item,
            peerUid: item.targetUid,
            activeUid: qUid,
            records,
          });
        });
      });

      const wfFoot = document.createElement("div");
      wfFoot.style.cssText = "text-align:center;font-size:11.5px;color:var(--nsc-muted);padding:10px 4px;";
      if (sliceCount < filtered.length) {
        wfFoot.textContent = `继续下滑自动瀑布流加载更多（当前显示 ${sliceCount} / ${filtered.length} 条）`;
      } else {
        wfFoot.textContent = `已加载全部 ${filtered.length} 条流水`;
      }

      hostEl.appendChild(wrap);
      hostEl.appendChild(wfFoot);

      resolveVisibleStardustUids(visibleUids);
    }

    function renderStardustAnalytics(body, subbar) {
      let activeUid = getActiveStardustUid();
      if (!activeUid && !stardustUi.resolvingSelfUid) {
        stardustUi.resolvingSelfUid = true;
        ensureStardustUid()
          .then((uid) => {
            stardustUi.myUid = uid;
            if (!stardustUi.targetUid) stardustUi.targetUid = String(uid);
            loadStardustCacheFromIdb(stardustUi.targetUid);
            if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
              renderUserHubIfOpen();
            }
          })
          .catch(() => {})
          .finally(() => {
            stardustUi.resolvingSelfUid = false;
          });
      }
      if (activeUid) {
        loadStardustCacheFromIdb(activeUid);
      }

      const snap = stardustEngine.getState();
      const isRunningForTarget = Boolean(snap.running && stardustUi.runCtx && stardustUi.runCtx.uid === activeUid);
      const cached = activeUid ? _stardustUidCache.get(activeUid) : null;

      let records = [];
      if (isRunningForTarget) {
        const freshRecords = normalizeStardustRecords(snap.items || [], activeUid);
        records = stardustUi.runCtx.mode === "incremental"
          ? mergeStardustRecords(freshRecords, stardustUi.runCtx.baseRecords)
          : freshRecords;
      } else if (cached && Array.isArray(cached.records)) {
        records = cached.records;
      }

      const banner = document.createElement("div");
      banner.className = "nsc-ana-banner";

      // 任意用户查询栏
      const queryRow = document.createElement("div");
      queryRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;padding-bottom:8px;border-bottom:1px dashed var(--nsc-border);";

      const targetQueryWrap = document.createElement("div");
      targetQueryWrap.style.cssText = "display:flex;align-items:center;gap:6px;flex:1;min-width:240px;flex-wrap:wrap;";
      targetQueryWrap.innerHTML = `
        <input type="text" id="nsc-sd-target-input" class="nsc-search-input" placeholder="UID 或用户名（留空查自己）" style="flex:1;min-width:190px;max-width:280px;height:28px;" />
        <button type="button" class="nsc-checkin-btn primary" id="nsc-sd-target-btn" ${stardustUi.resolvingTarget ? "disabled" : ""}>${stardustUi.resolvingTarget ? "查询中..." : "查询"}</button>
      `;
      const targetInp = targetQueryWrap.querySelector("#nsc-sd-target-input");
      targetInp.value = stardustUi.targetInput || "";
      const triggerTargetQuery = () => {
        resolveTargetStardustUser(targetInp.value);
      };
      targetInp.addEventListener("input", () => {
        stardustUi.targetInput = targetInp.value;
      });
      targetInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          triggerTargetQuery();
        }
      });
      targetQueryWrap.querySelector("#nsc-sd-target-btn").addEventListener("click", triggerTargetQuery);

      const targetBadge = document.createElement("div");
      targetBadge.style.cssText = "display:flex;align-items:center;gap:6px;font-size:12px;color:var(--nsc-muted);";
      if (activeUid) {
        const activeHandle = getDisplayUserHandle(activeUid);
        const selfFlag = (String(activeUid) === String(stardustUi.myUid || state.currentUserId || "")) ? "（自己）" : "";
        targetBadge.innerHTML = `
          <img class="nsc-sd-rank-avatar" src="/avatar/${escHtml(activeUid)}.png" alt="" loading="lazy" />
          <span style="font-weight:600;color:var(--nsc-text);" data-nsc-sd-uid="${escHtml(activeUid)}">${escHtml(activeHandle)}</span>
          <span>UID:${escHtml(activeUid)}${selfFlag}</span>
        `;
      } else {
        targetBadge.textContent = "正在识别当前用户...";
      }

      queryRow.appendChild(targetQueryWrap);
      queryRow.appendChild(targetBadge);
      banner.appendChild(queryRow);

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;width:100%;";

      const statusBox = document.createElement("div");
      statusBox.style.cssText = "min-width:200px;flex:1;";
      const cacheTimeText = (cached && cached.lastSyncTs)
        ? ` · 缓存于 ${formatExactTime(cached.lastSyncTs)}`
        : "";
      const statusText = isRunningForTarget
        ? `正在${stardustUi.runCtx.mode === "incremental" ? "增量更新" : "全量拉取"}第 ${snap.page + 1} 批（已汇总 ${records.length} 条记录）...`
        : records.length > 0
          ? `已就绪 · 共分析 ${records.length} 条交互与转账记录${cacheTimeText}`
          : "点击「开始全量拉取」获取完整星辰收支与双向点赞统计";
      statusBox.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(statusText)}</div>
        ${stardustUi.targetError ? `<div style="font-size:11.5px;color:#ff3b30;margin-top:3px;">${escHtml(stardustUi.targetError)}</div>` : ""}
        ${snap.error ? `<div style="font-size:11.5px;color:#ff3b30;margin-top:3px;">${escHtml(snap.error)}</div>` : ""}
      `;

      const btnGroup = document.createElement("div");
      btnGroup.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";

      if (isRunningForTarget) {
        const stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.className = "nsc-checkin-btn";
        stopBtn.style.color = "#ff3b30";
        stopBtn.textContent = "停止";
        stopBtn.addEventListener("click", () => stardustEngine.abort());
        btnGroup.appendChild(stopBtn);
      } else if (records.length > 0) {
        const incBtn = document.createElement("button");
        incBtn.type = "button";
        incBtn.className = "nsc-checkin-btn primary";
        incBtn.textContent = "⚡ 增量更新";
        incBtn.disabled = !activeUid || snap.running;
        incBtn.addEventListener("click", () => startStardustSync(activeUid, "incremental"));
        btnGroup.appendChild(incBtn);

        const fullBtn = document.createElement("button");
        fullBtn.type = "button";
        fullBtn.className = "nsc-checkin-btn";
        fullBtn.textContent = "🔄 重新全量";
        fullBtn.disabled = !activeUid || snap.running;
        fullBtn.addEventListener("click", () => startStardustSync(activeUid, "full"));
        btnGroup.appendChild(fullBtn);
      } else {
        const fetchBtn = document.createElement("button");
        fetchBtn.type = "button";
        fetchBtn.className = "nsc-checkin-btn primary";
        fetchBtn.textContent = "开始全量拉取";
        fetchBtn.disabled = !activeUid || snap.running;
        fetchBtn.addEventListener("click", async () => {
          const uid = activeUid || String(await ensureStardustUid());
          startStardustSync(uid, "full");
        });
        btnGroup.appendChild(fetchBtn);
      }

      const exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "nsc-checkin-btn";
      exportBtn.textContent = "📋 复制统计排行";
      exportBtn.disabled = records.length === 0 || isRunningForTarget;
      exportBtn.addEventListener("click", () => exportStardustSummaryMarkdown(records, exportBtn, activeUid));
      btnGroup.appendChild(exportBtn);

      topRow.appendChild(statusBox);
      topRow.appendChild(btnGroup);
      banner.appendChild(topRow);

      // 筛选栏与搜索框
      const filterRow = document.createElement("div");
      filterRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;padding-top:8px;border-top:1px dashed var(--nsc-border);";

      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      const filterDefs = [
        { id: "all", label: "全部" },
        { id: "upvote_in", label: "收到点赞" },
        { id: "upvote_out", label: "送出点赞" },
        { id: "transfer_out", label: "送出转账" },
        { id: "transfer_in", label: "收到转账" },
      ];
      const tableHost = document.createElement("div");

      filterDefs.forEach((f) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (stardustUi.filter === f.id ? " is-active" : "");
        b.textContent = f.label;
        b.addEventListener("click", () => {
          stardustUi.filter = f.id;
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          seg.querySelectorAll(".nsc-ns-switch-item").forEach((el) => el.classList.remove("is-active"));
          b.classList.add("is-active");
          renderStardustTableSection(tableHost, records, activeUid);
        });
        seg.appendChild(b);
      });

      const searchWrap = document.createElement("div");
      searchWrap.className = "nsc-search-wrap";
      searchWrap.style.cssText = "width:auto;min-width:220px;";
      searchWrap.innerHTML = `<input type="text" class="nsc-search-input" placeholder="搜索 UID / 用户名 / 留言 / 时间..." /><button type="button" class="nsc-search-clear" title="清空搜索">${ICONS.eraser}</button>`;
      const searchInput = searchWrap.querySelector(".nsc-search-input");
      const searchClearBtn = searchWrap.querySelector(".nsc-search-clear");
      const syncSearchClear = () => {
        searchClearBtn.classList.toggle("is-visible", Boolean(searchInput.value));
      };
      searchInput.value = stardustUi.search;
      syncSearchClear();
      searchInput.addEventListener("input", () => {
        syncSearchClear();
        stardustUi.search = searchInput.value;
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        renderStardustTableSection(tableHost, records, activeUid);
      });
      searchClearBtn.addEventListener("click", () => {
        searchInput.value = "";
        syncSearchClear();
        stardustUi.search = "";
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        renderStardustTableSection(tableHost, records, activeUid);
        searchInput.focus();
      });

      filterRow.appendChild(seg);
      filterRow.appendChild(searchWrap);
      banner.appendChild(filterRow);
      body.appendChild(banner);

      if (records.length === 0) {
        if (!isRunningForTarget) {
          body.appendChild(tableHost);
          renderStardustTableSection(tableHost, records, activeUid);
        }
        return;
      }

      const summary = computeStardustSummary(records, activeUid);
      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-grid";
      kpi.innerHTML = `
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">核算余额</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${escHtml(String(summary.displayBal))}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">累计收入</div>
          <div class="nsc-hub-kpi-val" style="color:#16a34a;">+${summary.totalIncome}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">累计支出</div>
          <div class="nsc-hub-kpi-val" style="color:#ff3b30;">-${summary.totalExpense}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">收到点赞</div>
          <div class="nsc-hub-kpi-val" style="color:#16a34a;">${summary.upvoteInCount} 次 (+${summary.upvoteInStardust})</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">送出点赞</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${summary.upvoteOutCount} 次</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">送出转账</div>
          <div class="nsc-hub-kpi-val" style="color:#ff3b30;">${summary.transferOutCount} 笔 (-${summary.transferOutStardust})</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">收到转账</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${summary.transferInCount} 笔 (+${summary.transferInStardust})</div>
        </div>
      `;
      body.appendChild(kpi);

      // 星辰互动排行榜卡片
      const rankCard = document.createElement("div");
      rankCard.className = "nsc-ana-card";
      rankCard.style.marginBottom = "12px";
      const rankCats = [
        { id: "upvote_in", label: "💖 获赞排行", unit: "星辰", sign: "+" },
        { id: "upvote_out", label: "👍 送赞排行", unit: "次", sign: "" },
        { id: "transfer_in", label: "💰 收到转账", unit: "星辰", sign: "+" },
        { id: "transfer_out", label: "💸 送出转账", unit: "星辰", sign: "-" },
      ];
      const activeRankDef = rankCats.find((c) => c.id === stardustUi.rankCat) || rankCats[0];
      const rankList = buildStardustRankList(records, activeRankDef.id);
      const topRank = rankList.slice(0, 20);

      rankCard.innerHTML = `
        <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
          <span>🏆 星辰互动排行榜（点击用户直达其明细记录）</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="nsc-ns-switch" id="nsc-sd-rank-tabs"></div>
            <button type="button" class="nsc-mini-btn" id="nsc-sd-rank-toggle">${stardustUi.showRank ? "收起" : "展开"}</button>
          </div>
        </div>
        <div id="nsc-sd-rank-list" style="display:${stardustUi.showRank ? "grid" : "none"};grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px;"></div>
      `;
      const rTabs = rankCard.querySelector("#nsc-sd-rank-tabs");
      rankCats.forEach((rc) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (activeRankDef.id === rc.id ? " is-active" : "");
        b.textContent = rc.label;
        b.addEventListener("click", () => {
          stardustUi.rankCat = rc.id;
          stardustUi.showRank = true;
          renderUserHub();
        });
        rTabs.appendChild(b);
      });
      rankCard.querySelector("#nsc-sd-rank-toggle").addEventListener("click", () => {
        stardustUi.showRank = !stardustUi.showRank;
        renderUserHub();
      });

      const rListEl = rankCard.querySelector("#nsc-sd-rank-list");
      if (stardustUi.showRank) {
        if (topRank.length === 0) {
          rListEl.innerHTML = `<div style="font-size:12px;color:var(--nsc-muted);padding:8px 2px;">暂无该分类排行数据</div>`;
        } else {
          const rankUidsToResolve = [];
          topRank.forEach((u, idx) => {
            rankUidsToResolve.push(u.uid);
            const rank = idx + 1;
            const rankLabel = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `#${rank}`;
            const handle = getDisplayUserHandle(u.uid);
            const valText = activeRankDef.id === "upvote_out"
              ? `${u.count} 次`
              : `${activeRankDef.sign}${u.totalAmount} (${u.count}次)`;
            const badgeCls = activeRankDef.sign === "-" ? "neg" : "pos";

            const row = document.createElement("div");
            row.className = "nsc-hub-row";
            row.style.marginBottom = "0";
            row.style.padding = "7px 10px";
            row.title = "点击筛选并跳转到该用户的星辰往来明细";
            row.innerHTML = `
              <span style="width:26px;text-align:center;font-weight:700;font-size:12px;flex:0 0 26px;">${rankLabel}</span>
              <img class="nsc-sd-rank-avatar" src="/avatar/${escHtml(u.uid)}.png" alt="" loading="lazy" decoding="async" />
              <div class="nsc-hub-row-main">
                <div class="nsc-hub-row-title" data-nsc-sd-uid="${escHtml(u.uid)}">${escHtml(handle)}</div>
                <div class="nsc-hub-row-sub"><span>UID: ${escHtml(u.uid)}</span><button type="button" class="nsc-mini-btn" data-sd-rank-preview="${escHtml(u.uid)}" style="padding:0 6px;font-size:10.5px;">流水预览 ▸</button></div>
              </div>
              <span class="nsc-hub-delta ${badgeCls}">${escHtml(valText)}</span>
            `;
            row.querySelector("[data-sd-rank-preview]").addEventListener("click", (e) => {
              e.stopPropagation();
              openStardustPreviewDrawer({
                item: null,
                peerUid: u.uid,
                activeUid,
                records,
              });
            });
            row.addEventListener("click", () => {
              stardustUi.search = String(u.uid);
              stardustUi.filter = activeRankDef.id;
              stardustUi.visibleCount = STARDUST_PAGE_SIZE;
              searchInput.value = String(u.uid);
              syncSearchClear();
              seg.querySelectorAll(".nsc-ns-switch-item").forEach((el, sIdx) => {
                el.classList.toggle("is-active", filterDefs[sIdx] && filterDefs[sIdx].id === activeRankDef.id);
              });
              renderStardustTableSection(tableHost, records, activeUid);
              tableHost.scrollIntoView({ behavior: "smooth", block: "start" });
            });
            rListEl.appendChild(row);
          });
          resolveVisibleStardustUids(rankUidsToResolve);
        }
      }
      body.appendChild(rankCard);
      body.appendChild(tableHost);

      renderStardustTableSection(tableHost, records, activeUid);
    }

    registerHubSubView("stardust", {
      render(body, subbar) {
        renderStardustAnalytics(body, subbar);
      },
      onScrollEnd() {
        if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") return;
        const host = stardustUi.lastTableHost;
        const recs = stardustUi.lastRecords;
        if (!host || !host.isConnected || !recs || recs.length === 0) return;
        const kw = stardustUi.search.trim().toLowerCase();
        const totalFiltered = recs.filter((item) => {
          if (stardustUi.filter !== "all" && item.category !== stardustUi.filter) return false;
          if (!kw) return true;
          return (
            String(item.targetUid || "").includes(kw) ||
            getResolvedStardustUserName(item.targetUid).toLowerCase().includes(kw) ||
            String(item.memo || "").toLowerCase().includes(kw) ||
            String(item.time || "").toLowerCase().includes(kw)
          );
        }).length;
        if (stardustUi.visibleCount < totalFiltered) {
          stardustUi.visibleCount += STARDUST_PAGE_SIZE;
          const hubBody = document.getElementById("nsc-hub-body");
          const prevTop = hubBody ? hubBody.scrollTop : 0;
          renderStardustTableSection(host, recs, getActiveStardustUid());
          if (hubBody) hubBody.scrollTop = prevTop;
        }
      },
    });
  })();

  // ==========================================================================
  // Module: plugins/core-workbench-base.js
  // ==========================================================================
  // 官方内置基座配置中心插件：主题中心 / 四区皮肤透明度基座 / 组件调序基座 / 排版与自定义表情基座 / 插槽探测
  (function initWorkbenchBasePlugin() {
    const SECTIONS = [
      { id: "theme", label: "外观主题", desc: "切换浅色、黄昏护眼、分层暗黑及自定义主题包", icon: () => ICONS.palette },
      { id: "skin", label: "分区皮肤", desc: "为工作台四个分区独立设置背景图、透明度与模糊度", icon: () => ICONS.photo },
      { id: "layout", label: "导航与栏位", desc: "自定义左侧导航及右侧热榜/好友/粉丝/黑名单排序与显隐", icon: () => ICONS.layers },
      { id: "chat", label: "排版与交互", desc: "调节阅读行高、图片上限、外链跳转、名片记录与自定义表情", icon: () => ICONS.sliders },
      { id: "ext", label: "原版扩展", desc: "管理原版论坛「自定义 style」CSS 预设与一键引导", icon: () => ICONS.edit },
      { id: "slots", label: "扩展与兼容", desc: "按需开关正文增强功能，查看共存插件与运行环境兼容状态", icon: () => ICONS.tools },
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
        <div class="nsc-base-sub">默认提供 macOS 浅色、黄昏护眼与分层暗黑三套主题；后续放入 src/themes/*.js 的自定义主题会自动出现在下方列表中。</div>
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
    }

    function renderSkinSection(body) {
      const intro = document.createElement("div");
      intro.className = "nsc-base-section";
      intro.innerHTML = `
        <div class="nsc-base-title">
          <span>四分区背景皮肤与透明度调节基座</span>
          <button type="button" class="nsc-mini-btn" id="nsc-skin-clear-all">一键还原默认磨砂</button>
        </div>
        <div class="nsc-base-sub">未设置背景图时保持原版 macOS 半透明磨砂效果；支持为导航、帖子、聊天底图、个人信息四个区域分别输入图片 URL 或上传本地图片，并独立微调透明度与模糊度。</div>
      `;
      intro.querySelector("#nsc-skin-clear-all").addEventListener("click", () => {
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
        card.innerHTML = `
          <div class="nsc-base-title">
            <span>${escHtml(spec.label)}</span>
            <span class="nsc-badge-read" title="推荐图片尺寸与比例">${escHtml(spec.ratio)} · ${escHtml(spec.recSize)}</span>
          </div>
          <div style="display:flex;gap:5px;align-items:center;">
            <input type="text" class="nsc-search-input nsc-skin-url" placeholder="输入背景图 URL（支持图床直链）..." value="${escHtml(cfg.url || "")}" style="flex:1;height:27px;" />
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
        urlInp.addEventListener("change", () => updatePaneSkin({ url: urlInp.value.trim() }));

        const fileInp = card.querySelector(".nsc-skin-file");
        card.querySelector(".nsc-skin-pick").addEventListener("click", () => fileInp.click());
        fileInp.addEventListener("change", () => {
          const f = fileInp.files && fileInp.files[0];
          fileInp.value = "";
          if (!f) return;
          if (f.size > 1.5 * 1024 * 1024) {
            urlInp.value = "";
            urlInp.placeholder = "图片超过 1.5MB，建议先上传图床后粘贴直链";
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              urlInp.value = reader.result;
              updatePaneSkin({ url: reader.result });
            }
          };
          reader.readAsDataURL(f);
        });

        card.querySelector(".nsc-skin-clear").addEventListener("click", () => {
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
          subtitle: "调整右侧栏（热榜 / 好友 / 粉丝 / 黑名单）排列位置或关闭暂不需要的面板（至少保留一项）。",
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
          subtitle: "支持调整版块与消息入口排序，或隐藏不常逛的版块（「首页」保持必留）。",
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

    function renderChatAndComposerSection(body) {
      const p = state.chatPrefs || { lineHeight: 1.55, msgGap: 12, imgMaxW: 480, imgMaxH: 320 };
      const typoBox = document.createElement("div");
      typoBox.className = "nsc-base-section";
      typoBox.innerHTML = `
        <div class="nsc-base-title">
          <span>聊天区排版与图片尺寸基座</span>
          <button type="button" class="nsc-mini-btn" id="nsc-chat-pref-reset">恢复默认</button>
        </div>
        <div class="nsc-base-sub">实时调整消息行高、楼层间距及聊天框内普通图片显示上限（不影响灯箱原图查看与魔术标签页长图）。</div>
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
          <span>回复区自定义表情分组基座</span>
          <span class="nsc-badge-read">共 ${state.customStickers.length} 个自定义分组</span>
        </div>
        <div class="nsc-base-sub">新增的表情分组会自动同步至发帖、编辑与评论回复表情选择器中（格式为标准 Markdown 图片，支持外链贴图与 NodeImage 图床链接）。</div>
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
          <span>外链跳转与名片管理记录基座</span>
        </div>
        <div class="nsc-base-sub">控制 /jump 外链的页内确认交互，以及点击头像打开单个用户名片时的管理记录查询行为（仅按次按人查询，不作批量预拉取）。</div>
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
          localStorage.setItem(LS.JUMP_MODE, state.jumpLinkMode);
          renderBaseModalIfOpen();
        });
      });
      interBox.querySelector("#nsc-ruling-auto-sw").addEventListener("click", () => {
        state.rulingAutoQuery = !state.rulingAutoQuery;
        localStorage.setItem(LS.RULING_AUTO, state.rulingAutoQuery ? "1" : "0");
        renderBaseModalIfOpen();
      });
      interBox.querySelector("#nsc-ruling-clear-cache").addEventListener("click", () => {
        state.rulingCache = {};
        saveJson(LS.RULING_CACHE, {});
        renderBaseModalIfOpen();
      });
      interBox.querySelector("#nsc-auto-native-collapse-sw").addEventListener("click", () => {
        state.autoNativeOnDoubleCollapse = !state.autoNativeOnDoubleCollapse;
        localStorage.setItem(LS.AUTO_NATIVE_ON_COLLAPSE, state.autoNativeOnDoubleCollapse ? "1" : "0");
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
        <div class="nsc-base-sub">
          用于收藏和切换 NodeSeek 原站「设置 → 论坛扩展 → 自定义style」CSS 代码（切换回原版论坛模式时同样生效）。
          注：NodeSeek 对「论坛扩展」功能存在社区等级限制，部分未达对应等级的账号可能无法在设置页看到该入口。
        </div>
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
          b.className = "nsc-pill-btn" + (cur && cur.id === n.id ? " is-active" : "");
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
              <button type="button" class="nsc-send-btn" id="nsc-ext-go-setting">确认前往「论坛扩展」配置 ↗</button>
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
      nsapp: { name: "协议卡片解析", desc: "将星辰打赏与投票链接转为工作台内交互卡片" },
      "floor-ref": { name: "楼层直达引用", desc: "将正文里的 #楼层 与 12# 转为可点击定位链接" },
      "magic-tabs": { name: "测评标签页", desc: "保留并激活测评帖的多标签页切换排版" },
      "ansi-blocks": { name: "终端彩色代码", desc: "解析 ANSI 终端转义序列并渲染彩色高亮块" },
      tables: { name: "表格容器优化", desc: "为 Markdown 表格增加圆角边框与横向滚动" },
      "code-blocks": { name: "代码块一键复制", desc: "在代码块右上角挂载快捷复制按钮" },
      videos: { name: "视频播放器适配", desc: "放大 B站与内嵌视频至 16:9 宽屏并随阅读区自适应" },
      images: { name: "宫格画廊与灯箱", desc: "连续多图自动排列宫格并支持原图缩放灯箱" },
    };

    const PLUGIN_NAME_MAP = {
      "plugins/core-hub-analytics.js": "鸡腿百页统计与星辰账本分析",
      "plugins/core-workbench-base.js": "工作台基座与独立悬浮设置",
      "themes/mac-default.js": "macOS 浅色 / 黄昏 / 暗黑默认主题包",
    };

    function renderSlotsSection(body) {
      const manifest = typeof NSC_DISCOVERED_MODULES !== "undefined" ? NSC_DISCOVERED_MODULES : { mode: "unknown", themes: [], plugins: [] };
      const reg = state.registry;
      const extEnv = typeof detectThirdPartyEnv === "function" ? detectThirdPartyEnv() : [];

      const modBox = document.createElement("div");
      modBox.className = "nsc-base-section";
      const allMods = [...(manifest.themes || []), ...(manifest.plugins || [])];
      modBox.innerHTML = `
        <div class="nsc-base-title">
          <span>已挂载主题与扩展模块</span>
          <span class="nsc-badge-read">${escHtml(manifest.mode === "local" ? "本地构建" : "正式构建")} · ${allMods.length} 个模块</span>
        </div>
        <div class="nsc-base-sub">二开或自研文件放入 src/themes/custom-*.js 或 src/plugins/custom-*.js 后打包即可自动识别挂载，升级主线时不冲突。</div>
        <div class="nsc-base-order-list">
          ${allMods.map((f) => {
            const label = PLUGIN_NAME_MAP[f] || (f.includes("custom-") ? "自定义扩展模块" : f);
            const isTheme = f.startsWith("themes/");
            return `
              <div class="nsc-compat-row">
                <div class="nsc-compat-left">
                  <div class="nsc-compat-title">
                    <span>${escHtml(label)}</span>
                    <span class="nsc-compat-tag">${isTheme ? "主题" : "插件"}</span>
                  </div>
                  <div class="nsc-compat-desc">${escHtml(f)}</div>
                </div>
                ${isTheme
                  ? `<button type="button" class="nsc-mini-btn nsc-mod-go-theme">切换主题</button>`
                  : `<span class="nsc-compat-status">已启用</span>`}
              </div>
            `;
          }).join("")}
        </div>
      `;
      modBox.querySelectorAll(".nsc-mod-go-theme").forEach((b) => {
        b.addEventListener("click", () => {
          state.workbenchSection = "theme";
          renderBaseModalIfOpen();
        });
      });
      body.appendChild(modBox);

      const enhBox = document.createElement("div");
      enhBox.className = "nsc-base-section";
      const enhancers = reg.bubbleEnhancers || [];
      enhBox.innerHTML = `
        <div class="nsc-base-title">
          <span>正文增强流水线（按需独立开关）</span>
          <span class="nsc-badge-read">共 ${enhancers.length} 项能力</span>
        </div>
        <div class="nsc-base-sub">每一项正文处理能力按顺序依次执行；关闭暂不需要的模块可进一步降低渲染开销，新打开帖子立即生效。</div>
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

      const compatBox = document.createElement("div");
      compatBox.className = "nsc-base-section";
      compatBox.innerHTML = `
        <div class="nsc-base-title">
          <span>共存脚本与浏览器扩展兼容状态</span>
          <span class="nsc-badge-read">${extEnv.length > 0 ? `已识别 ${extEnv.length} 项` : "纯净环境"}</span>
        </div>
        <div class="nsc-base-sub">仅在打开此面板时按需检测当前页面上的其他扩展与样式特征，自动隔离干扰节点，不在后台轮询占用资源。</div>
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
      body.appendChild(compatBox);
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
              <span class="nsc-base-side-title">工作台基座</span>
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
          localStorage.setItem(LS.BASE_ORB_VISIBLE, state.baseOrbVisible ? "1" : "0");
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
        else if (curSec.id === "layout") renderLayoutSection(body);
        else if (curSec.id === "chat") renderChatAndComposerSection(body);
        else if (curSec.id === "ext") renderExtSection(body);
        else renderSlotsSection(body);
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
        bd.innerHTML = `<div class="nsc-base-modal" role="dialog" aria-label="工作台基座设置"></div>`;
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
      orb.title = "工作台基座设置（按住可拖动位置）";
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
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });

      orb.addEventListener("click", () => {
        if (hasMoved) return;
        openWorkbenchBaseModal();
      });

      document.body.appendChild(orb);
    }

    mountBaseFloatingOrb();
  })();

  // ==========================================================================
  // Build Manifest
  // ==========================================================================
  const NSC_DISCOVERED_MODULES = {"mode":"release","themes":["themes/mac-default.js"],"plugins":["plugins/core-hub-analytics.js","plugins/core-workbench-base.js"]};

  // ==========================================================================
  // Module: 09-main.js
  // ==========================================================================
  function hookSpaRouteDetection() {
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    let lastPath = location.pathname;
    const onRouteCheck = () => {
      setTimeout(() => {
        ensureHeaderSwitch();
        if (location.pathname !== lastPath) {
          lastPath = location.pathname;
          toggleAppMode(state.enabled);
        }
      }, 120);
    };
    window.addEventListener("popstate", onRouteCheck);
    const origPush = pageWin.history.pushState;
    const origReplace = pageWin.history.replaceState;
    pageWin.history.pushState = function () {
      const r = origPush.apply(this, arguments);
      onRouteCheck();
      return r;
    };
    pageWin.history.replaceState = function () {
      const r = origReplace.apply(this, arguments);
      onRouteCheck();
      return r;
    };
  }

  function startApp() {
    injectStyles();
    hookSpaRouteDetection();
    ensureHeaderSwitch();
    toggleAppMode(state.enabled);

    setTimeout(() => {
      if (!state.enabled || !isForumBrowseRoute()) return;
      const needUserCard = !document.querySelector("#nsc-right-user .user-card") && Boolean(document.querySelector("#nsk-right-panel-container .user-card"));
      const needEditor = !document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") && Boolean(document.querySelector("#nsk-frame .md-editor"));
      if (needUserCard || needEditor) {
        mountNativeWidgetsIntoApp();
      }
    }, 450);

    const isIgnoredMutationNode = (node) => {
      if (!node || node.nodeType !== 1) return true;
      const id = node.id || "";
      if (id.startsWith("nsc-") || id.startsWith("hanabi-")) return true;
      const tag = node.tagName ? node.tagName.toLowerCase() : "";
      if (tag === "read-frog" || tag === "script" || tag === "style") return true;
      if (node.classList && (node.classList.contains("hover-user-card") || node.classList.contains("image-box"))) return true;
      return false;
    };

    let t = null;
    const obs = new MutationObserver((mutations) => {
      const hasRelevant = mutations.some((m) => {
        for (const n of m.addedNodes) { if (!isIgnoredMutationNode(n)) return true; }
        for (const n of m.removedNodes) { if (!isIgnoredMutationNode(n)) return true; }
        return false;
      });
      if (!hasRelevant) return;
      clearTimeout(t);
      t = setTimeout(() => {
        if (!document.getElementById("nsc-mode-switch-btn")) ensureHeaderSwitch();
        let isTempNative = false;
        try {
          isTempNative = Boolean(sessionStorage.getItem("nsc_temp_native_pid") && isPostPath(location.pathname));
        } catch (_) {}
        const shouldActive = state.enabled && isForumBrowseRoute() && !isTempNative;
        if (document.body.classList.contains("nsc-app-active") !== shouldActive) {
          toggleAppMode(state.enabled);
        } else if (shouldActive) {
          const needUserCard = !document.querySelector("#nsc-right-user .user-card") && Boolean(document.querySelector("#nsk-right-panel-container .user-card"));
          const needEditor = !document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") && Boolean(document.querySelector("#nsk-frame .md-editor"));
          if (needUserCard || needEditor) mountNativeWidgetsIntoApp();
        }
      }, 180);
    });
    obs.observe(document.body, { childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startApp, { once: true });
  } else {
    startApp();
  }
})();
