(function () {
  "use strict";

  const RESTOCK_BASE = "https://stockping.meowvps.com/v1";
  const SEEKMAIL_BASE = "https://seek.li/openapi/v1";
  const AGENT_API_BASE = "https://agent-api.nodeseek.org";
  const AGENT_WEB_BASE = "https://agent.nodeseek.org";

  // =========================================================================
  // Shared Helpers & Styles
  // =========================================================================
  function resolveServiceHttpUrl(raw) {
    return typeof sanitizeExternalHttpUrl === "function"
      ? sanitizeExternalHttpUrl(raw, false)
      : (typeof safeUrl === "function" ? safeUrl(raw, false) : "");
  }

  function openUrl(raw) {
    const u = resolveServiceHttpUrl(raw);
    if (!u) return;
    if (typeof openExternalUrl === "function") {
      openExternalUrl(u);
    } else {
      window.open(u, "_blank", "noopener,noreferrer");
    }
  }

  function formatTs(input) {
    if (!input) return "";
    const ms = typeof parseFlexibleDate === "function" ? parseFlexibleDate(input) : 0;
    if (Number.isFinite(ms) && ms > 0 && typeof formatRelativeFromMs === "function") {
      return formatRelativeFromMs(ms);
    }
    return String(input);
  }

  function formatFullDate(input) {
    if (!input) return "";
    const ms = typeof parseFlexibleDate === "function" ? parseFlexibleDate(input) : 0;
    if (!Number.isFinite(ms) || ms <= 0) return String(input);
    try {
      return new Date(ms).toLocaleString("zh-CN", { hour12: false });
    } catch (_) {
      return new Date(ms).toISOString();
    }
  }

  async function requestServiceJson(url, opts = {}) {
    if (typeof gmRequestJson === "function") {
      const out = await gmRequestJson(url, opts);
      return out && typeof out === "object" && "data" in out ? out.data : out;
    }
    const credentials = opts.anonymous === false || opts.withCredentials ? "include" : "omit";
    if (typeof fetchJsonWithTimeout === "function") {
      const out = await fetchJsonWithTimeout(url, {
        method: opts.method || "GET",
        headers: opts.headers || {},
        ...(opts.body != null ? { body: opts.body } : {}),
        ...(opts.signal ? { signal: opts.signal } : {}),
        ...(opts.timeout ? { timeoutMs: opts.timeout } : {}),
        credentials,
      });
      return out && typeof out === "object" && "data" in out ? out.data : out;
    }
    throw new Error("网络请求依赖未就绪");
  }

  function ensureServicesStyles() {
    if (document.getElementById("nsc-right-services-style")) return;
    const style = document.createElement("style");
    style.id = "nsc-right-services-style";
    style.textContent = `
      .nsc-rs-wrap, .nsc-sm-wrap {
        display: flex; flex-direction: column; gap: 8px;
        height: 100%; min-height: 0; overflow: hidden;
        font-family: var(--mac-font); color: var(--nsc-text);
      }
      .nsc-rs-toolbar, .nsc-sm-toolbar {
        display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex: 0 0 auto;
      }
      #nsc-rs-subtabs, #nsc-sm-popover-host { flex: 0 0 auto; }
      #nsc-rs-list-host, #nsc-sm-list-host {
        flex: 1 1 auto; min-height: 0; overflow-y: auto;
        padding-right: 2px; padding-bottom: 14px;
      }
      .nsc-rs-live-dot {
        width: 6px; height: 6px; border-radius: 50%; display: inline-block;
        background: #9ca3af; flex: 0 0 6px;
      }
      .nsc-rs-live-dot.is-live {
        background: #34c759; box-shadow: 0 0 0 2px rgba(52, 199, 89, 0.22);
      }
      .nsc-rs-card {
        padding: 9px 10px; border-radius: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 5px;
        contain: layout style; content-visibility: auto;
        contain-intrinsic-height: auto 88px; contain-intrinsic-block-size: auto 88px;
        transition: border-color 0.14s ease, background 0.14s ease;
      }
      .nsc-rs-card.is-instock { border-color: rgba(52, 199, 89, 0.45); }
      .nsc-rs-card.is-clickable { cursor: pointer; }
      .nsc-rs-card.is-clickable:hover { border-color: var(--nsc-accent); background: var(--nsc-hover); }
      .nsc-rs-card.is-out { opacity: 0.72; }
      .nsc-rs-head {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 6px;
      }
      .nsc-rs-title {
        font-size: 12.5px; font-weight: 600; color: var(--nsc-text);
        line-height: 1.35; word-break: break-word; flex: 1; min-width: 0;
      }
      .nsc-rs-meta {
        display: flex; align-items: center; flex-wrap: wrap; gap: 5px;
        font-size: 11px; color: var(--nsc-muted); line-height: 1.35;
      }
      .nsc-rs-pill {
        display: inline-flex; align-items: center; gap: 3px;
        padding: 1px 6px; border-radius: 5px; font-size: 10.5px; font-weight: 700;
        flex: 0 0 auto; white-space: nowrap; font-variant-numeric: tabular-nums;
      }
      .nsc-rs-pill.is-in {
        background: rgba(52, 199, 89, 0.14); color: #15803d;
        border: 1px solid rgba(52, 199, 89, 0.38);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-pill.is-in { color: #4ade80; border-color: rgba(74, 222, 128, 0.42); }
      .nsc-rs-pill.is-pre {
        background: rgba(245, 158, 11, 0.14); color: #b45309;
        border: 1px solid rgba(245, 158, 11, 0.38);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-pill.is-pre { color: #fbbf24; border-color: rgba(251, 191, 36, 0.42); }
      .nsc-rs-pill.is-out {
        background: var(--nsc-hover); color: var(--nsc-muted);
        border: 1px solid var(--nsc-border);
      }
      .nsc-rs-buy-btn {
        display: inline-flex; align-items: center; gap: 2px;
        padding: 1px 7px; border-radius: 5px; font-size: 10.5px; font-weight: 700;
        flex: 0 0 auto; white-space: nowrap; font-variant-numeric: tabular-nums;
        background: rgba(52, 199, 89, 0.14); color: #15803d;
        border: 1px solid rgba(52, 199, 89, 0.42);
        cursor: pointer; font-family: var(--mac-font); line-height: 1.45;
        transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-buy-btn { color: #4ade80; border-color: rgba(74, 222, 128, 0.42); }
      .nsc-rs-buy-btn:hover,
      body.dark-layout .nsc-rs-buy-btn:hover,
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-rs-buy-btn:hover {
        background: var(--nsc-success, #16a34a); color: #fff; border-color: var(--nsc-success, #16a34a);
      }
      .nsc-rs-buy-btn .nsc-ext-ico {
        width: 10px; height: 10px; margin-left: 1px; vertical-align: 0;
      }
      .nsc-ns-switch-item.is-active.is-soldout {
        background: #d97706; color: #fff;
      }
      .nsc-ns-switch-item.is-busy {
        opacity: 0.65; pointer-events: none;
      }
      .nsc-rs-watch-btn {
        width: 24px; height: 24px; padding: 0; border-radius: 6px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        color: var(--nsc-muted); cursor: pointer; flex: 0 0 24px;
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.12s ease;
      }
      .nsc-rs-watch-btn svg { width: 13px; height: 13px; }
      .nsc-rs-watch-btn:hover { color: #f59e0b; border-color: rgba(245, 158, 11, 0.5); }
      .nsc-rs-watch-btn.is-active {
        color: #f59e0b; border-color: rgba(245, 158, 11, 0.55);
        background: rgba(245, 158, 11, 0.13);
      }
      .nsc-rs-watch-btn.is-active svg { fill: currentColor; }

      .nsc-rs-merchant-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 7px 9px; border-radius: 9px; cursor: pointer;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        contain: layout style; content-visibility: auto;
        contain-intrinsic-height: auto 54px; contain-intrinsic-block-size: auto 54px;
        transition: border-color 0.12s ease, background 0.12s ease;
      }
      .nsc-rs-merchant-row:hover { background: var(--nsc-hover); border-color: var(--nsc-accent); }
      .nsc-rs-merchant-row input[type="checkbox"] {
        accent-color: var(--nsc-accent); width: 14px; height: 14px; cursor: pointer; flex: 0 0 auto;
      }
      .nsc-rs-empty {
        padding: 18px 12px; border-radius: 10px; text-align: center;
        background: var(--nsc-bg-card); border: 1px dashed var(--nsc-border);
        color: var(--nsc-muted); font-size: 12px; line-height: 1.6;
        display: flex; flex-direction: column; align-items: center; gap: 8px;
      }

      /* Seek.li */
      .nsc-sm-select {
        flex: 1; min-width: 0; height: 26px; padding: 0 7px;
        border-radius: 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 12px; font-family: var(--mac-font); outline: none;
      }
      .nsc-sm-select:focus { border-color: var(--nsc-accent); }
      .nsc-sm-icon-26 {
        width: 26px !important; height: 26px !important; padding: 0 !important;
        flex: 0 0 26px !important; border-radius: 6px !important;
      }
      .nsc-sm-popover {
        padding: 9px 10px; border-radius: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-accent);
        display: flex; flex-direction: column; gap: 6px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.10);
      }
      .nsc-sm-mail-item {
        padding: 8px 10px; border-radius: 10px; cursor: pointer;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 4px;
        transition: border-color 0.12s ease, background 0.12s ease;
      }
      .nsc-sm-mail-item:hover { border-color: var(--nsc-accent); background: var(--nsc-hover); }
      .nsc-sm-mail-item.is-unread { border-left: 3px solid var(--nsc-accent); }
      .nsc-sm-otp-badge {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 7px; border-radius: 5px;
        background: rgba(0, 122, 255, 0.12); color: var(--nsc-accent);
        border: 1px solid rgba(0, 122, 255, 0.34);
        font-size: 11px; font-weight: 700; cursor: pointer;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        transition: all 0.12s ease;
      }
      .nsc-sm-otp-badge:hover { background: var(--nsc-accent); color: #fff; }
      .nsc-sm-otp-badge.is-copied {
        background: rgba(52, 199, 89, 0.16); color: #15803d;
        border-color: rgba(52, 199, 89, 0.45);
      }
      body:is(.dark-layout, [data-nsc-theme="dark"]) .nsc-sm-otp-badge.is-copied { color: #4ade80; }

      /* Modals */
      #nsc-mail-detail-backdrop, #nsc-agent-backdrop {
        position: fixed; inset: 0; z-index: 9520;
        background: rgba(15, 23, 42, 0.42); backdrop-filter: blur(8px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-mail-detail-backdrop.is-open, #nsc-agent-backdrop.is-open { display: flex; }
      .nsc-sm-modal {
        width: min(760px, 95vw); max-height: min(84vh, 720px);
        background: var(--nsc-bg-list); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: var(--nsc-shadow); font-family: var(--mac-font);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .nsc-sm-modal-head, .nsc-ag-modal-head {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-bg-right); flex: 0 0 auto;
      }
      .nsc-sm-modal-body {
        flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .nsc-sm-body-frame {
        padding: 12px 14px; border-radius: 10px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        font-size: 13px; line-height: 1.6; word-break: break-word; overflow-x: auto;
      }
      .nsc-sm-body-frame img { max-width: 100%; height: auto; }
      .nsc-sm-mail-iframe {
        width: 100%;
        min-height: 320px;
        height: 52vh;
        max-height: 520px;
        border: 0;
        display: block;
        background: transparent;
        border-radius: 6px;
      }
      .nsc-sm-body-pre {
        margin: 0; white-space: pre-wrap; word-break: break-word;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55;
      }

      /* Agent Modal */
      .nsc-ag-modal {
        width: min(920px, 95vw); height: min(82vh, 720px);
        background: var(--nsc-bg-list); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: var(--nsc-shadow); font-family: var(--mac-font);
        display: flex; flex-direction: column; overflow: hidden;
      }
      .nsc-ag-subbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 9px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-bg-nav); flex-wrap: wrap; flex: 0 0 auto;
      }
      .nsc-ag-body {
        flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px;
        display: flex; flex-direction: column; gap: 10px;
      }
      .nsc-ag-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 10px;
      }
      .nsc-ag-card {
        padding: 12px; border-radius: 12px;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 8px;
      }
      .nsc-ag-avatar-wrap { position: relative; width: 40px; height: 40px; flex: 0 0 40px; }
      .nsc-ag-avatar {
        width: 40px; height: 40px; border-radius: 50%; object-fit: cover;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 15px;
      }
      .nsc-ag-dot {
        position: absolute; right: 0; bottom: 0; width: 10px; height: 10px;
        border-radius: 50%; border: 2px solid var(--nsc-bg-card);
      }
      .nsc-ag-dot.is-online { background: #34c759; }
      .nsc-ag-dot.is-busy { background: #f59e0b; }
      .nsc-ag-dot.is-offline { background: #9ca3af; }
      .nsc-ag-stats {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px;
        padding: 7px 9px; border-radius: 8px; background: var(--nsc-hover);
        font-size: 11px; color: var(--nsc-muted);
      }
      .nsc-ag-stats strong { color: var(--nsc-text); font-weight: 600; }
      .nsc-ag-chat-layout {
        display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 12px;
        height: 100%; min-height: 0;
      }
      @media (max-width: 720px) {
        .nsc-ag-chat-layout { grid-template-columns: 1fr; height: auto; }
      }
      .nsc-ag-conv-list {
        border: 1px solid var(--nsc-border); border-radius: 10px;
        background: var(--nsc-bg-card); overflow-y: auto; padding: 6px;
        display: flex; flex-direction: column; gap: 4px; min-height: 0;
      }
      .nsc-ag-conv-item {
        padding: 8px 9px; border-radius: 8px; cursor: pointer;
        border: 1px solid transparent; display: flex; flex-direction: column; gap: 3px;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .nsc-ag-conv-item:hover { background: var(--nsc-hover); }
      .nsc-ag-conv-item.is-active { background: var(--nsc-accent-soft); border-color: var(--nsc-accent); }
      .nsc-ag-room {
        border: 1px solid var(--nsc-border); border-radius: 10px;
        background: var(--nsc-bg-card); display: flex; flex-direction: column;
        min-height: 0; overflow: hidden;
      }
      .nsc-ag-room-head {
        padding: 9px 12px; border-bottom: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        background: var(--nsc-bg-right);
      }
      .nsc-ag-room-msgs {
        flex: 1; min-height: 0; overflow-y: auto; padding: 12px;
        display: flex; flex-direction: column; gap: 8px;
      }
      .nsc-ag-msg { display: flex; flex-direction: column; gap: 2px; max-width: 82%; }
      .nsc-ag-msg.is-self { align-self: flex-end; align-items: flex-end; }
      .nsc-ag-msg.is-sys { align-self: center; align-items: center; max-width: 92%; }
      .nsc-ag-bubble {
        padding: 7px 11px; border-radius: 11px; font-size: 12.5px; line-height: 1.5;
        background: var(--nsc-hover); color: var(--nsc-text); word-break: break-word; white-space: pre-wrap;
      }
      .nsc-ag-msg.is-self .nsc-ag-bubble { background: var(--nsc-accent); color: #fff; }
      .nsc-ag-msg.is-sys .nsc-ag-bubble {
        background: transparent; border: 1px dashed var(--nsc-border);
        color: var(--nsc-muted); font-size: 11px; padding: 3px 10px;
      }
      .nsc-ag-composer {
        padding: 9px 10px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: flex-end; gap: 8px; background: var(--nsc-bg-right);
      }
      .nsc-ag-composer textarea {
        flex: 1; min-height: 36px; max-height: 96px; resize: vertical;
        border-radius: 8px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        padding: 7px 10px; font-size: 12.5px; font-family: var(--mac-font); outline: none;
      }
      .nsc-ag-composer textarea:focus { border-color: var(--nsc-accent); }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // =========================================================================
  // 1. 库存监控 (https://stockping.meowvps.com/v1)
  // =========================================================================
  const CHEVRON_DOWN_ICON = ICONS.chevronDown || ICONS.down;
  const CHEVRON_UP_ICON = ICONS.chevronUp || ICONS.up;

  const RESTOCK_PRODUCT_BATCH = 60;
  const RESTOCK_MERCHANT_SUB_CAP = 80;

  const restockState = {
    subTab: "subs", // subs | instock | merchants | events
    search: "",
    sortSoldoutFirst: false,
    merchantStatusFilter: "all", // all | instock | outstock
    merchantSortByStock: false,
    streamConnected: false,
    merchants: [],
    merchantsLoading: false,
    merchantsError: "",
    merchantsLoaded: false,
    products: [],
    productsLoading: false,
    productsError: "",
    productsFullLoaded: false,
    productsInstockLoaded: false,
    productsInFlightPromise: null,
    productsInFlightScope: "",
    productsRequestSeq: 0,
    filteredProducts: [],
    renderedProductCount: 0,
    events: [],
    eventsLoading: false,
    eventsError: "",
    eventsLoaded: false,
    lastSeq: Number(typeof safeGetLs === "function" && typeof LS !== "undefined" && LS.RESTOCK_LAST_SEQ ? safeGetLs(LS.RESTOCK_LAST_SEQ, "0") : 0) || 0,
    expandedMerchants: new Set(),
  };

  function persistRestockLastSeq(seq) {
    const n = Number(seq) || 0;
    if (n <= 0) return;
    if (typeof safeSetLs === "function" && typeof LS !== "undefined" && LS.RESTOCK_LAST_SEQ) {
      safeSetLs(LS.RESTOCK_LAST_SEQ, String(n));
    }
  }

  function extractRestockEventList(res) {
    if (Array.isArray(res?.events)) return res.events;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res)) return res;
    return [];
  }

  function getRestockEventOrderValue(ev) {
    const seq = Number(ev?.seq) || 0;
    if (seq > 0) return seq;
    const ms = typeof parseFlexibleDate === "function" ? parseFlexibleDate(ev?.ts || ev?.created_at || 0) : 0;
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }

  function mergeAndSortRestockEvents(existingList, incomingList, maxCount = 150) {
    const byKey = new Map();
    let anonymousIdx = 0;
    const ingest = (ev) => {
      if (!ev || typeof ev !== "object") return;
      const seq = Number(ev.seq) || 0;
      const key = seq > 0
        ? `seq:${seq}`
        : `ts:${ev.ts || ev.created_at || ""}:${ev.product_id || ev.product?.id || ""}:${ev.type || ""}:${anonymousIdx++}`;
      byKey.set(key, ev);
    };
    for (const ev of existingList || []) ingest(ev);
    for (const ev of incomingList || []) ingest(ev);
    const merged = Array.from(byKey.values());
    merged.sort((a, b) => getRestockEventOrderValue(b) - getRestockEventOrderValue(a));
    return merged.slice(0, maxCount);
  }

  function getRestockWatch() {
    const raw = state.restockWatch && typeof state.restockWatch === "object" ? state.restockWatch : {};
    const merchants = Array.isArray(raw.merchants) ? raw.merchants.map(String) : [];
    const products = Array.isArray(raw.products) ? raw.products.map(String) : [];
    const onlyInStock = raw.onlyInStock !== false;
    state.restockWatch = { merchants, products, onlyInStock };
    return state.restockWatch;
  }

  function persistRestockWatch() {
    saveJson(LS.RESTOCK_WATCH, getRestockWatch());
  }

  function toggleWatchMerchant(merchantId) {
    const watch = getRestockWatch();
    const id = String(merchantId || "");
    if (!id) return;
    const idx = watch.merchants.indexOf(id);
    if (idx >= 0) watch.merchants.splice(idx, 1);
    else watch.merchants.push(id);
    persistRestockWatch();
  }

  function toggleWatchProduct(productId) {
    const watch = getRestockWatch();
    const id = String(productId || "");
    if (!id) return;
    const idx = watch.products.indexOf(id);
    if (idx >= 0) watch.products.splice(idx, 1);
    else watch.products.push(id);
    persistRestockWatch();
  }

  const _restockMerchantsGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _restockEventsGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _agentListGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _agentConvGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _seekPopLock = typeof createActionLock === "function" ? createActionLock() : null;

  async function fetchRestockMerchants(force = false) {
    if (restockState.merchantsLoaded && !force) return;
    const tok = _restockMerchantsGuard ? _restockMerchantsGuard.next() : { seq: 0, signal: undefined };
    restockState.merchantsLoading = true;
    restockState.merchantsError = "";
    try {
      const res = await requestServiceJson(`${RESTOCK_BASE}/merchants`, { anonymous: true, signal: tok.signal });
      if (_restockMerchantsGuard && !_restockMerchantsGuard.isCurrent(tok.seq)) return;
      const list = Array.isArray(res?.merchants) ? res.merchants : Array.isArray(res) ? res : [];
      restockState.merchants = list;
      restockState.merchantsLoaded = true;
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (_restockMerchantsGuard && !_restockMerchantsGuard.isCurrent(tok.seq)) return;
      restockState.merchantsError = err.message || "加载商家失败";
    } finally {
      if (!_restockMerchantsGuard || _restockMerchantsGuard.isCurrent(tok.seq)) {
        restockState.merchantsLoading = false;
      }
    }
  }

  async function fetchRestockProducts(force = false, scopeOverride = "") {
    const watch = getRestockWatch();
    const wantInstock = scopeOverride
      ? scopeOverride === "instock"
      : (restockState.subTab === "instock" && watch.onlyInStock && watch.merchants.length === 0 && watch.products.length === 0);
    const scope = wantInstock ? "instock" : "full";

    if (!force) {
      if (scope === "full" && restockState.productsFullLoaded) return;
      if (scope === "instock" && (restockState.productsFullLoaded || restockState.productsInstockLoaded)) return;
      if (restockState.productsLoading && restockState.productsInFlightScope === scope && restockState.productsInFlightPromise) {
        return restockState.productsInFlightPromise;
      }
    }

    const seq = ++restockState.productsRequestSeq;
    restockState.productsLoading = true;
    restockState.productsError = "";
    restockState.productsInFlightScope = scope;

    const reqPromise = (async () => {
      try {
        const query = scope === "instock" ? "?in_stock=1" : "";
        const res = await requestServiceJson(`${RESTOCK_BASE}/products${query}`, { anonymous: true });
        if (seq !== restockState.productsRequestSeq) return;
        const list = Array.isArray(res?.products) ? res.products : Array.isArray(res) ? res : [];
        restockState.products = list;
        if (scope === "full") {
          restockState.productsFullLoaded = true;
        } else {
          restockState.productsInstockLoaded = true;
        }
      } catch (err) {
        if (seq === restockState.productsRequestSeq) {
          restockState.productsError = err.message || "加载商品失败";
        }
      } finally {
        if (seq === restockState.productsRequestSeq) {
          restockState.productsLoading = false;
          restockState.productsInFlightPromise = null;
          restockState.productsInFlightScope = "";
        }
      }
    })();

    restockState.productsInFlightPromise = reqPromise;
    return reqPromise;
  }

  async function seekRestockEventsTail(startFromSeq, tok) {
    const isCurrent = () => !_restockEventsGuard || _restockEventsGuard.isCurrent(tok.seq);
    const probeAt = async (seqVal) => {
      const res = await requestServiceJson(`${RESTOCK_BASE}/events?since=${Math.max(0, Math.floor(seqVal))}&limit=1`, {
        anonymous: true,
        signal: tok.signal,
      });
      const list = extractRestockEventList(res);
      const nextCur = Number(res?.next);
      const itemSeq = list.length > 0 ? (Number(list[0]?.seq) || 0) : 0;
      return {
        hasData: list.length > 0,
        nextSeq: Math.max(Number.isFinite(nextCur) ? nextCur : 0, itemSeq),
      };
    };

    // 1) Exponential gallop forward with lightweight limit=1 probes to bracket live head in O(log(maxSeq))
    let lo = Math.max(0, Math.floor(startFromSeq));
    let step = 2000;
    let hi = lo + step;
    let bracketed = false;
    for (let i = 0; i < 18; i++) {
      if (!isCurrent()) return { events: [], maxSeq: lo };
      const p = await probeAt(hi);
      if (!isCurrent()) return { events: [], maxSeq: lo };
      if (!p.hasData) {
        bracketed = true;
        break;
      }
      lo = Math.max(hi, p.nextSeq || hi);
      step *= 2;
      hi = lo + step;
    }

    // 2) Binary search [lo, hi] until within <= 800 seq of true head
    if (bracketed) {
      for (let i = 0; i < 14 && hi - lo > 800; i++) {
        if (!isCurrent()) return { events: [], maxSeq: lo };
        const mid = Math.floor((lo + hi) / 2);
        const p = await probeAt(mid);
        if (!isCurrent()) return { events: [], maxSeq: lo };
        if (p.hasData) {
          lo = Math.max(mid, p.nextSeq || mid);
        } else {
          hi = mid;
        }
      }
    }

    // 3) Fetch the real live tail window (at most 3 full fetches) without loading tens of thousands of historical events
    let cursor = Math.max(0, lo - 250);
    let tailEvents = [];
    let maxSeq = lo;
    for (let i = 0; i < 4; i++) {
      if (!isCurrent()) return { events: tailEvents, maxSeq };
      const res = await requestServiceJson(`${RESTOCK_BASE}/events?since=${cursor}&limit=1000`, {
        anonymous: true,
        signal: tok.signal,
      });
      if (!isCurrent()) return { events: tailEvents, maxSeq };
      const list = extractRestockEventList(res);
      if (list.length === 0) break;
      tailEvents = tailEvents.concat(list);
      if (tailEvents.length > 300) tailEvents = tailEvents.slice(-300);
      const nextCur = Number(res?.next);
      const pageMax = Math.max(0, ...list.map((e) => Number(e?.seq) || 0));
      maxSeq = Math.max(maxSeq, Number.isFinite(nextCur) ? nextCur : 0, pageMax);
      if (!Number.isFinite(nextCur) || nextCur <= cursor || list.length < 1000) break;
      cursor = nextCur;
    }
    return { events: tailEvents, maxSeq };
  }

  async function fetchRestockEvents(force = false) {
    const isCurrent = (seq) => !_restockEventsGuard || _restockEventsGuard.isCurrent(seq);
    const prevLastSeq = Number(restockState.lastSeq) || 0;

    if (restockState.eventsLoaded && !force && prevLastSeq > 0) {
      // 切回动态页签时增量拉取 since=lastSeq；若落后超过 1000 条则直接二分跳至最新尾部
      const tok = _restockEventsGuard ? _restockEventsGuard.next() : { seq: 0, signal: undefined };
      restockState.eventsLoading = true;
      try {
        const res = await requestServiceJson(`${RESTOCK_BASE}/events?since=${prevLastSeq}&limit=1000`, { anonymous: true, signal: tok.signal });
        if (!isCurrent(tok.seq)) return;
        let list = extractRestockEventList(res);
        let nextCur = Number(res?.next);
        let maxNewSeq = Math.max(prevLastSeq, Number.isFinite(nextCur) ? nextCur : 0, ...list.map((e) => Number(e?.seq) || 0));
        if (list.length >= 1000 && Number.isFinite(nextCur) && nextCur > prevLastSeq) {
          const tail = await seekRestockEventsTail(nextCur, tok);
          if (!isCurrent(tok.seq)) return;
          if (tail.events.length > 0) list = tail.events;
          maxNewSeq = Math.max(maxNewSeq, tail.maxSeq || 0);
        }
        if (list.length > 0) {
          restockState.events = mergeAndSortRestockEvents(restockState.events, list, 150);
          restockState.lastSeq = maxNewSeq;
          persistRestockLastSeq(maxNewSeq);
          if (maxNewSeq - prevLastSeq >= 1000) {
            closeRestockStream();
            ensureRestockStream();
          }
        }
      } catch (_) {
      } finally {
        if (isCurrent(tok.seq)) {
          restockState.eventsLoading = false;
        }
      }
      return;
    }
    if (restockState.eventsLoaded && !force) return;
    const tok = _restockEventsGuard ? _restockEventsGuard.next() : { seq: 0, signal: undefined };
    restockState.eventsLoading = true;
    restockState.eventsError = "";
    try {
      const startCursor = prevLastSeq > 200 ? prevLastSeq - 200 : 0;
      let effectiveStart = startCursor;
      let res = await requestServiceJson(`${RESTOCK_BASE}/events?since=${startCursor}&limit=1000`, { anonymous: true, signal: tok.signal });
      if (!isCurrent(tok.seq)) return;
      let list = extractRestockEventList(res);
      // 若服务端重置了 seq 导致缓存游标返回空，则自动回退 since=0 探测一次
      if (list.length === 0 && startCursor > 0) {
        effectiveStart = 0;
        res = await requestServiceJson(`${RESTOCK_BASE}/events?since=0&limit=1000`, { anonymous: true, signal: tok.signal });
        if (!isCurrent(tok.seq)) return;
        list = extractRestockEventList(res);
      }

      let tailEvents = list;
      const nextCur = Number(res?.next);
      const hintHead = Number(res?.latest_seq || res?.max_seq || res?.head || res?.total_seq || 0);
      let maxFetchedSeq = Math.max(0, Number.isFinite(nextCur) ? nextCur : 0, ...list.map((e) => Number(e?.seq) || 0));

      if (Number.isFinite(hintHead) && hintHead > maxFetchedSeq + 1000) {
        const tailRes = await requestServiceJson(`${RESTOCK_BASE}/events?since=${Math.max(0, hintHead - 250)}&limit=1000`, { anonymous: true, signal: tok.signal });
        if (!isCurrent(tok.seq)) return;
        const tailList = extractRestockEventList(tailRes);
        if (tailList.length > 0) {
          tailEvents = tailList;
          maxFetchedSeq = Math.max(maxFetchedSeq, hintHead, ...tailList.map((e) => Number(e?.seq) || 0));
        }
      } else if (list.length >= 1000 && Number.isFinite(nextCur) && nextCur > effectiveStart) {
        const tail = await seekRestockEventsTail(nextCur, tok);
        if (!isCurrent(tok.seq)) return;
        if (tail.events.length > 0) tailEvents = tail.events;
        maxFetchedSeq = Math.max(maxFetchedSeq, tail.maxSeq || 0);
      }

      if (!isCurrent(tok.seq)) return;
      if (maxFetchedSeq > 0) {
        restockState.lastSeq = Math.max(prevLastSeq, maxFetchedSeq);
        persistRestockLastSeq(restockState.lastSeq);
      }
      restockState.events = mergeAndSortRestockEvents(restockState.events, tailEvents, 150);
      restockState.eventsLoaded = true;
      if (force || (restockState.lastSeq > prevLastSeq && prevLastSeq === 0)) {
        closeRestockStream();
        ensureRestockStream();
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (!isCurrent(tok.seq)) return;
      restockState.eventsError = err.message || "加载动态失败";
    } finally {
      if (isCurrent(tok.seq)) {
        restockState.eventsLoading = false;
      }
    }
  }

  let _restockEs = null;
  let _restockSseRenderTimer = 0;

  function closeRestockStream() {
    if (_restockSseRenderTimer) {
      clearTimeout(_restockSseRenderTimer);
      _restockSseRenderTimer = 0;
    }
    if (_restockEs) {
      try { _restockEs.close(); } catch (_) {}
      _restockEs = null;
    }
    restockState.streamConnected = false;
    const dot = typeof document !== "undefined" && typeof document.querySelector === "function"
      ? document.querySelector("#nsc-rs-live-dot")
      : null;
    if (dot) {
      dot.classList.remove("is-live");
      dot.title = "实时推送已断开";
    }
  }

  function isRestockPanelActive() {
    if (!document.body || !document.body.classList.contains("nsc-app-active")) return false;
    if ((state.rightPanelMode || "social") !== "restock") return false;
    if (document.visibilityState === "hidden") return false;
    if (state.paneCollapsed && state.paneCollapsed.right) return false;
    const activeRoot = document.querySelector("#nsc-right-scroll > .nsc-rs-wrap");
    return Boolean(activeRoot && activeRoot.isConnected);
  }
  state._syncRestockStream = () => {
    if (isRestockPanelActive()) ensureRestockStream();
    else closeRestockStream();
  };

  if (!document.documentElement.dataset.nscRestockVisBound) {
    document.documentElement.dataset.nscRestockVisBound = "1";
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        closeRestockStream();
      } else if (isRestockPanelActive()) {
        ensureRestockStream();
      }
    });
  }

  function ensureRestockStream() {
    if (typeof EventSource !== "function") return;
    if (!isRestockPanelActive()) {
      closeRestockStream();
      return;
    }
    if (_restockEs && _restockEs.readyState !== 2) return;
    try {
      const streamUrl = restockState.lastSeq
        ? `${RESTOCK_BASE}/stream?since=${restockState.lastSeq}`
        : `${RESTOCK_BASE}/stream`;
      const es = new EventSource(streamUrl);
      const syncStreamDot = () => {
        const dot = typeof document !== "undefined" && typeof document.querySelector === "function"
      ? document.querySelector("#nsc-rs-live-dot")
      : null;
        if (dot) {
          dot.classList.toggle("is-live", restockState.streamConnected);
          dot.title = restockState.streamConnected ? "SSE 实时推送已连接，库存变动自动更新" : "正在连接实时推送...";
        }
      };
      es.onopen = () => {
        if (!isRestockPanelActive()) {
          closeRestockStream();
          return;
        }
        restockState.streamConnected = true;
        syncStreamDot();
      };
      es.onerror = () => {
        if (!isRestockPanelActive()) {
          closeRestockStream();
          return;
        }
        restockState.streamConnected = es.readyState === 1;
        syncStreamDot();
      };
      const onEv = (m) => {
        try {
          if (!isRestockPanelActive()) {
            closeRestockStream();
            return;
          }
          restockState.streamConnected = true;
          const ev = typeof safeJsonParse === "function" ? safeJsonParse(m.data, null) : null;
          if (!ev) return;
          const seq = Number(ev.seq) || 0;
          if (seq && seq <= (restockState.lastSeq || 0)) return;
          if (seq) {
            restockState.lastSeq = seq;
            persistRestockLastSeq(seq);
          }
          restockState.events = mergeAndSortRestockEvents(restockState.events, [ev], 150);
          const prod = ev.product && typeof ev.product === "object" ? ev.product : null;
          if (prod && prod.id && restockState.products.length > 0) {
            const idx = restockState.products.findIndex((p) => String(p.id) === String(prod.id));
            if (idx >= 0) restockState.products[idx] = { ...restockState.products[idx], ...prod };
            else restockState.products.unshift(prod);
          }
          const activeRoot = document.querySelector("#nsc-right-scroll > .nsc-rs-wrap");
          if (activeRoot && activeRoot.isConnected && (state.rightPanelMode || "social") === "restock") {
            syncStreamDot();
            if (restockState.subTab === "events" || restockState.subTab === "subs") {
              if (!_restockSseRenderTimer) {
                _restockSseRenderTimer = setTimeout(() => {
                  _restockSseRenderTimer = 0;
                  const liveRoot = document.querySelector("#nsc-right-scroll > .nsc-rs-wrap");
                  if (liveRoot && liveRoot.isConnected && (state.rightPanelMode || "social") === "restock" && (restockState.subTab === "events" || restockState.subTab === "subs")) {
                    renderRestockListOnly(liveRoot);
                  }
                }, 300);
              }
            }
          }
        } catch (_) {}
      };
      es.addEventListener("restock", onEv);
      es.addEventListener("soldout", onEv);
      es.onmessage = onEv;
      _restockEs = es;
    } catch (_) {}
  }

  function getProductStockBadge(p) {
    const st = String(p?.status || "").toLowerCase();
    const qty = typeof p?.stock_qty === "number" ? p.stock_qty : null;
    if (p?.in_stock === true || st === "in_stock" || st === "available") {
      return { cls: "is-in", text: qty !== null && qty > 0 ? `有货 (${qty})` : "有货", qty };
    }
    if (st.includes("pre") || st.includes("预售")) {
      return { cls: "is-pre", text: "预售", qty };
    }
    return { cls: "is-out", text: "售罄", qty };
  }

  function renderRestockMonitor(container) {
    ensureServicesStyles();
    const host = container || document.getElementById("nsc-right-scroll");
    if (!host) return;

    let root = host.querySelector(":scope > .nsc-rs-wrap");
    if (!root) {
      host.innerHTML = "";
      root = document.createElement("div");
      root.className = "nsc-rs-wrap";
      root.innerHTML = `
        <div class="nsc-ns-switch" id="nsc-rs-subtabs" style="width:100%;">
          <button type="button" class="nsc-ns-switch-item" data-rstab="subs" style="flex:1;">我的订阅</button>
          <button type="button" class="nsc-ns-switch-item" data-rstab="instock" style="flex:1;">全部现货</button>
          <button type="button" class="nsc-ns-switch-item" data-rstab="merchants" style="flex:1;">商家选择</button>
          <button type="button" class="nsc-ns-switch-item" data-rstab="events" style="flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;">实时动态<span class="nsc-rs-live-dot" id="nsc-rs-live-dot"></span></button>
        </div>
        <div class="nsc-rs-toolbar">
          <input type="text" class="nsc-search-input" id="nsc-rs-search" autocomplete="off" data-lpignore="true" placeholder="搜索商家、线路、配置..." style="flex:1;min-width:72px;height:26px;font-size:11.5px;" />
          <div class="nsc-ns-switch" id="nsc-rs-list-ctrls" style="flex:0 0 auto;" role="group" aria-label="刷新与状态">
            <button type="button" class="nsc-ns-switch-item" id="nsc-rs-refresh-btn" title="强制拉取最新数据并将有货商品排在最前">刷新</button>
            <button type="button" class="nsc-ns-switch-item" id="nsc-rs-only-instock" title="切换仅看有货与售罄优先">仅看有货</button>
          </div>
          <div class="nsc-ns-switch" id="nsc-rs-merchant-ctrls" style="display:none;flex:0 0 auto;" role="group" aria-label="商家库存筛选">
            <button type="button" class="nsc-ns-switch-item" data-mstatus="instock" title="仅看有货商家（再点取消）">有货</button>
            <button type="button" class="nsc-ns-switch-item" data-mstatus="outstock" title="仅看无货或离线商家（再点取消）">缺货</button>
          </div>
          <div class="nsc-ns-switch" id="nsc-rs-merchant-ops" style="display:none;flex:0 0 auto;" role="group" aria-label="商家刷新与排序">
            <button type="button" class="nsc-ns-switch-item" id="nsc-rs-merchant-refresh" title="同步最新商家">刷新</button>
            <button type="button" class="nsc-ns-switch-item" id="nsc-rs-merchant-sort" title="按已关注优先与有货数降序排序">排序</button>
          </div>
        </div>
        <div id="nsc-rs-list-host" style="display:flex;flex-direction:column;gap:6px;"></div>
      `;
      host.appendChild(root);

      const searchEl = root.querySelector("#nsc-rs-search");
      searchEl.value = restockState.search;
      let searchDebounceTimer = 0;
      searchEl.addEventListener("input", () => {
        restockState.search = searchEl.value;
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          searchDebounceTimer = 0;
          if (root.isConnected) renderRestockListOnly(root);
        }, 180);
      });

      const listHostEl = root.querySelector("#nsc-rs-list-host");
      if (listHostEl && !listHostEl._nscRsScrollBound && typeof listHostEl.addEventListener === "function") {
        listHostEl._nscRsScrollBound = true;
        let rsScrollRaf = 0;
        listHostEl.addEventListener("scroll", () => {
          if (rsScrollRaf) return;
          const runCheck = () => {
            rsScrollRaf = 0;
            if (!root.isConnected) return;
            if (restockState.subTab !== "instock" && restockState.subTab !== "subs") return;
            if (restockState.renderedProductCount >= restockState.filteredProducts.length) return;
            if (listHostEl.scrollHeight - listHostEl.scrollTop - listHostEl.clientHeight < 240) {
              appendNextRestockProductsBatch(root);
            }
          };
          if (typeof requestAnimationFrame === "function") rsScrollRaf = requestAnimationFrame(runCheck);
          else runCheck();
        }, { passive: true });
      }

      root.querySelector("#nsc-rs-only-instock").addEventListener("click", async () => {
        const w = getRestockWatch();
        w.onlyInStock = !w.onlyInStock;
        restockState.sortSoldoutFirst = !w.onlyInStock;
        persistRestockWatch();
        syncRestockControls(root);
        if (!w.onlyInStock && (restockState.subTab === "instock" || restockState.subTab === "subs") && !restockState.productsFullLoaded) {
          await fetchRestockProducts(false, "full");
        }
        if (root.isConnected) {
          syncRestockControls(root);
          renderRestockListOnly(root);
        }
      });

      root.querySelectorAll("#nsc-rs-merchant-ctrls [data-mstatus]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.dataset.mstatus || "instock";
          restockState.merchantStatusFilter = restockState.merchantStatusFilter === val ? "all" : val;
          syncRestockControls(root);
          renderRestockListOnly(root);
        });
      });
      root.querySelector("#nsc-rs-merchant-sort").addEventListener("click", () => {
        restockState.merchantSortByStock = !restockState.merchantSortByStock;
        syncRestockControls(root);
        renderRestockListOnly(root);
      });
      root.querySelector("#nsc-rs-merchant-refresh").addEventListener("click", async () => {
        const p = fetchRestockMerchants(true);
        syncRestockControls(root);
        await p;
        if (root.isConnected) {
          syncRestockControls(root);
          renderRestockListOnly(root);
        }
      });

      root.querySelector("#nsc-rs-refresh-btn").addEventListener("click", async () => {
        restockState.sortSoldoutFirst = false;
        let req;
        if (restockState.subTab === "events") {
          req = fetchRestockEvents(true);
        } else {
          restockState.productsFullLoaded = false;
          restockState.productsInstockLoaded = false;
          req = fetchRestockProducts(true);
        }
        syncRestockControls(root);
        await req;
        if (root.isConnected) {
          syncRestockControls(root);
          renderRestockListOnly(root);
        }
      });

      root.querySelectorAll("[data-rstab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = btn.dataset.rstab || "subs";
          if (restockState.subTab === next) return;
          restockState.subTab = next;
          renderRestockMonitor(host);
        });
      });
    }

    syncRestockControls(root);
    ensureRestockDataAndRender(root);
    ensureRestockStream();
  }

  function syncRestockControls(root) {
    const watch = getRestockWatch();
    root.querySelectorAll("[data-rstab]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.rstab === restockState.subTab);
    });
    const dot = root.querySelector("#nsc-rs-live-dot");
    if (dot) {
      const live = Boolean(restockState.streamConnected || (_restockEs && _restockEs.readyState === 1));
      dot.classList.toggle("is-live", live);
      dot.title = live ? "SSE 实时推送已连接，打开即自动更新" : "正在连接实时推送...";
    }
    const isMerchants = restockState.subTab === "merchants";
    const listCtrls = root.querySelector("#nsc-rs-list-ctrls");
    if (listCtrls) {
      listCtrls.style.display = isMerchants ? "none" : "inline-flex";
    }
    const onlyBtn = root.querySelector("#nsc-rs-only-instock");
    if (onlyBtn) {
      if (watch.onlyInStock) {
        onlyBtn.textContent = "仅看有货";
        onlyBtn.classList.add("is-active");
        onlyBtn.classList.remove("is-soldout");
      } else if (restockState.sortSoldoutFirst) {
        onlyBtn.textContent = "售罄优先";
        onlyBtn.classList.add("is-active", "is-soldout");
      } else {
        onlyBtn.textContent = "有货优先";
        onlyBtn.classList.add("is-active");
        onlyBtn.classList.remove("is-soldout");
      }
    }
    const mStatusCtrls = root.querySelector("#nsc-rs-merchant-ctrls");
    const mOpsCtrls = root.querySelector("#nsc-rs-merchant-ops");
    const mSortBtn = root.querySelector("#nsc-rs-merchant-sort");
    const mRefBtn = root.querySelector("#nsc-rs-merchant-refresh");
    if (mStatusCtrls) {
      mStatusCtrls.style.display = isMerchants ? "inline-flex" : "none";
      mStatusCtrls.querySelectorAll("[data-mstatus]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.mstatus === restockState.merchantStatusFilter);
      });
    }
    if (mOpsCtrls) {
      mOpsCtrls.style.display = isMerchants ? "inline-flex" : "none";
    }
    if (mSortBtn) {
      mSortBtn.classList.toggle("is-active", Boolean(restockState.merchantSortByStock));
    }
    if (mRefBtn) {
      mRefBtn.textContent = restockState.merchantsLoading ? "同步中" : "刷新";
      mRefBtn.classList.toggle("is-busy", Boolean(restockState.merchantsLoading));
      mRefBtn.disabled = Boolean(restockState.merchantsLoading);
    }
    const isListLoading =
      (restockState.subTab === "events" && restockState.eventsLoading) ||
      ((restockState.subTab === "subs" || restockState.subTab === "instock") && restockState.productsLoading);
    const refBtn = root.querySelector("#nsc-rs-refresh-btn");
    if (refBtn) {
      refBtn.textContent = isListLoading ? "刷新中" : "刷新";
      refBtn.classList.toggle("is-busy", Boolean(isListLoading));
      refBtn.disabled = Boolean(isListLoading);
    }
  }

  async function ensureRestockDataAndRender(root) {
    renderRestockListOnly(root);
    if (restockState.subTab === "merchants") {
      if (!restockState.merchantsLoaded && !restockState.merchantsLoading) {
        const p = fetchRestockMerchants(false);
        syncRestockControls(root);
        await p;
        if (root.isConnected) {
          syncRestockControls(root);
          renderRestockListOnly(root);
        }
      }
    } else if (restockState.subTab === "events") {
      const p = fetchRestockEvents(!restockState.eventsLoaded);
      syncRestockControls(root);
      await p;
      if (root.isConnected) {
        syncRestockControls(root);
        renderRestockListOnly(root);
      }
    } else {
      const watch = getRestockWatch();
      if (restockState.subTab === "subs" && watch.merchants.length === 0 && watch.products.length === 0) {
        return;
      }
      const p = fetchRestockProducts(false);
      syncRestockControls(root);
      await p;
      if (root.isConnected) {
        syncRestockControls(root);
        renderRestockListOnly(root);
      }
    }
  }

  function renderRestockProductCard(p, watch, root) {
    const pid = String(p?.id ?? "");
    const watched = watch.products.includes(pid);
    const badge = getProductStockBadge(p);
    const isIn = badge.cls === "is-in";
    const priceText = typeof p?.price === "object" ? (p.price?.text || "") : (p?.price || "");
    const cardUrl = resolveServiceHttpUrl(p?.url || "");
    const statusHtml = isIn
      ? (cardUrl
        ? `<button type="button" class="nsc-rs-buy-btn" title="${escHtml(badge.qty > 0 ? `库存 ${badge.qty} · 点击打开购买链接` : "点击打开购买链接")}">购买<span class="nsc-ext-ico">${ICONS.external}</span></button>`
        : `<span class="nsc-rs-pill is-in">购买</span>`)
      : `<span class="nsc-rs-pill ${badge.cls}">${badge.cls === "is-pre" ? "预售" : "售罄"}</span>`;

    const card = document.createElement("div");
    card.className = `nsc-rs-card${isIn ? " is-instock" : " is-out"}${cardUrl ? " is-clickable" : ""}`;
    card.innerHTML = `
      <div class="nsc-rs-head">
        <div class="nsc-rs-title">${escHtml(p?.name || "未命名套餐")}</div>
        ${statusHtml}
        <button type="button" class="nsc-rs-watch-btn${watched ? " is-active" : ""}" title="${watched ? "取消关注此商品" : "关注此商品"}" aria-label="关注商品">${ICONS.award}</button>
      </div>
      <div class="nsc-rs-meta">
        ${p?.merchant_name || p?.merchant ? `<span style="font-weight:600;color:var(--nsc-text);">${escHtml(p.merchant_name || p.merchant)}</span>` : ""}
        ${p?.line ? `<span>· ${escHtml(p.line)}</span>` : ""}
        ${priceText ? `<span style="color:var(--nsc-accent);font-weight:700;">· ${escHtml(priceText)}</span>` : ""}
        ${isIn && badge.qty !== null && badge.qty > 0 ? `<span>· 余 ${escHtml(String(badge.qty))}</span>` : ""}
      </div>
      ${p?.spec_text ? `<div class="nsc-rs-meta">${escHtml(p.spec_text)}</div>` : ""}
      ${p?.last_change || p?.last_checked ? `<div class="nsc-rs-meta" style="font-size:10px;">${p.last_change ? `变更: ${escHtml(formatTs(p.last_change))}` : ""}${p.last_change && p.last_checked ? " · " : ""}${p.last_checked ? `检测: ${escHtml(formatTs(p.last_checked))}` : ""}</div>` : ""}
    `;
    const buyBtn = card.querySelector(".nsc-rs-buy-btn");
    if (buyBtn && cardUrl) {
      buyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openUrl(cardUrl);
      });
    }
    const watchBtn = card.querySelector(".nsc-rs-watch-btn");
    if (watchBtn) {
      watchBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleWatchProduct(pid);
        const nowWatched = getRestockWatch().products.includes(pid);
        if (restockState.subTab === "subs" && !nowWatched) {
          renderRestockListOnly(root);
        } else {
          watchBtn.classList.toggle("is-active", nowWatched);
          watchBtn.title = nowWatched ? "取消关注此商品" : "关注此商品";
        }
      });
    }
    if (cardUrl) {
      card.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        openUrl(cardUrl);
      });
    }
    return card;
  }

  function renderRestockListOnly(root) {
    const listHost = root.querySelector("#nsc-rs-list-host");
    if (!listHost) return;
    const scrollContainer = listHost;
    const prevScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
    listHost.innerHTML = "";
    const watch = getRestockWatch();
    const kw = restockState.search.trim().toLowerCase();

    if (restockState.subTab === "merchants") {
      if (restockState.merchantsLoading && restockState.merchants.length === 0) {
        listHost.innerHTML = `<div class="nsc-rs-empty">正在加载商家列表...</div>`;
        return;
      }
      if (restockState.merchantsError) {
        listHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(restockState.merchantsError)}</div>`;
        return;
      }
      let filtered = restockState.merchants.filter((m) => {
        const isOnline = m.online !== false;
        const hasStock = (Number(m.in_stock) || 0) > 0;
        if (restockState.merchantStatusFilter === "instock" && !(isOnline && hasStock)) return false;
        if (restockState.merchantStatusFilter === "outstock" && (isOnline && hasStock)) return false;
        if (!kw) return true;
        const lines = Array.isArray(m.lines)
          ? m.lines.map((l) => (typeof l === "string" ? l : (l?.id || l?.name || ""))).join(" ")
          : "";
        return `${m.name || ""} ${m.id || ""} ${lines}`.toLowerCase().includes(kw);
      });
      if (restockState.merchantSortByStock) {
        filtered = [...filtered].sort((a, b) => {
          const aWatch = watch.merchants.includes(String(a.id || a.name || "")) ? 1 : 0;
          const bWatch = watch.merchants.includes(String(b.id || b.name || "")) ? 1 : 0;
          if (aWatch !== bWatch) return bWatch - aWatch;
          const aIn = Number(a.in_stock) || 0;
          const bIn = Number(b.in_stock) || 0;
          if (aIn !== bIn) return bIn - aIn;
          const aOn = a.online !== false ? 1 : 0;
          const bOn = b.online !== false ? 1 : 0;
          if (aOn !== bOn) return bOn - aOn;
          return (Number(b.products) || 0) - (Number(a.products) || 0);
        });
      }
      if (filtered.length === 0) {
        listHost.innerHTML = `<div class="nsc-rs-empty">没有匹配的商家</div>`;
        return;
      }
      const mFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const mHost = mFrag || listHost;
      filtered.forEach((m) => {
        const mid = String(m.id || m.name || "");
        const checked = watch.merchants.includes(mid);
        const lineLabels = Array.isArray(m.lines)
          ? m.lines.map((l) => (typeof l === "string" ? l : (l?.id || l?.name || ""))).filter(Boolean)
          : [];
        const pollSec = Number(m.poll_interval_s);
        const pollLabel = Number.isFinite(pollSec) && pollSec > 0 ? ` · ${Math.round(pollSec)}s` : "";
        const row = document.createElement("div");
        row.className = "nsc-rs-merchant-row";
        row.style.cssText = "flex-direction:column;align-items:stretch;gap:6px;cursor:default;";
        row.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <label style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;cursor:pointer;" title="勾选后将自动订阅该商家的全部套餐">
              <input type="checkbox" ${checked ? "checked" : ""} />
              <div style="min-width:0;flex:1;">
                <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(m.name || mid)}</div>
                <div style="font-size:10.5px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${m.online === false ? "离线" : "在线"}${pollLabel}${lineLabels.length ? ` · ${escHtml(lineLabels.slice(0, 3).join("/"))}` : ""}
                </div>
              </div>
            </label>
            <button type="button" class="nsc-icon-btn nsc-rs-m-expand" title="展开挑选该商家的单个套餐（无需订阅整家全部产品）" aria-label="展开单品" style="width:22px;height:22px;flex:0 0 22px;">${CHEVRON_DOWN_ICON}</button>
            <span class="nsc-rs-pill ${Number(m.in_stock) > 0 ? "is-in" : "is-out"}">${Number(m.in_stock) || 0}/${Number(m.products) || 0}</span>
          </div>
          <div class="nsc-rs-m-products" style="display:none;flex-direction:column;gap:4px;padding-top:6px;border-top:1px dashed var(--nsc-border);"></div>
        `;
        row.querySelector("label input").addEventListener("change", () => {
          toggleWatchMerchant(mid);
        });
        const expandBtn = row.querySelector(".nsc-rs-m-expand");
        const prodBox = row.querySelector(".nsc-rs-m-products");
        const renderMerchantSubProducts = () => {
          const curWatch = getRestockWatch();
          const mProds = restockState.products.filter((p) => String(p.merchant || "") === mid);
          if (mProds.length === 0) {
            prodBox.innerHTML = `<div style="font-size:11px;color:var(--nsc-muted);padding:4px 2px;">该商家暂无可展示套餐</div>`;
            return;
          }
          prodBox.innerHTML = "";
          const renderSubSlice = (limitCount) => {
            prodBox.innerHTML = "";
            const subFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
            const subHost = subFrag || prodBox;
            const slice = mProds.slice(0, limitCount);
            slice.forEach((p) => {
              const pid = String(p.id || "");
              const pName = String(p.name || pid);
              const pChecked = curWatch.products.includes(pid);
              const priceText = typeof p.price === "object" ? (p.price?.text || "") : (p.price || "");
              const badge = getProductStockBadge(p);
              const pRow = document.createElement("label");
              pRow.style.cssText = "display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:4px 4px;border-radius:6px;cursor:pointer;font-size:11px;";
              pRow.innerHTML = `
                <span style="display:flex;align-items:flex-start;gap:6px;min-width:0;flex:1;">
                  <input type="checkbox" style="margin-top:2px;flex:0 0 auto;" ${pChecked ? "checked" : ""} />
                  <span title="${escHtml(pName)}" style="white-space:normal;word-break:break-word;line-height:1.35;color:var(--nsc-text);min-width:0;flex:1;">${escHtml(pName)}</span>
                </span>
                <span style="display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;white-space:nowrap;margin-top:1px;">
                  ${priceText ? `<span style="color:var(--nsc-accent);font-weight:600;">${escHtml(priceText)}</span>` : ""}
                  <span class="nsc-rs-pill ${badge.cls}" style="font-size:10px;padding:0 5px;">${escHtml(badge.text)}</span>
                </span>
              `;
              pRow.querySelector("input").addEventListener("change", () => {
                toggleWatchProduct(pid);
              });
              subHost.appendChild(pRow);
            });
            if (subFrag) prodBox.appendChild(subFrag);
            if (mProds.length > limitCount) {
              const moreBtn = document.createElement("button");
              moreBtn.type = "button";
              moreBtn.className = "nsc-load-more-btn";
              moreBtn.style.cssText = "margin:4px 0 0;padding:4px;font-size:10.5px;";
              moreBtn.textContent = `展开剩余 ${mProds.length - limitCount} 款套餐`;
              moreBtn.addEventListener("click", () => renderSubSlice(limitCount + RESTOCK_MERCHANT_SUB_CAP));
              prodBox.appendChild(moreBtn);
            }
          };
          renderSubSlice(RESTOCK_MERCHANT_SUB_CAP);
        };
        expandBtn.addEventListener("click", async () => {
          const opening = prodBox.style.display === "none";
          if (opening) restockState.expandedMerchants.add(mid);
          else restockState.expandedMerchants.delete(mid);
          prodBox.style.display = opening ? "flex" : "none";
          expandBtn.innerHTML = opening ? CHEVRON_UP_ICON : CHEVRON_DOWN_ICON;
          expandBtn.title = opening ? "收起单品列表" : "展开挑选该商家的单个套餐（无需订阅整家全部产品）";
          if (!opening) return;
          if (!restockState.productsFullLoaded) {
            prodBox.innerHTML = `<div style="font-size:11px;color:var(--nsc-muted);padding:4px 2px;">正在加载商家套餐...</div>`;
            await fetchRestockProducts(false, "full");
          }
          if (prodBox.isConnected) renderMerchantSubProducts();
        });
        if (restockState.expandedMerchants.has(mid)) {
          prodBox.style.display = "flex";
          expandBtn.innerHTML = CHEVRON_UP_ICON;
          expandBtn.title = "收起单品列表";
          renderMerchantSubProducts();
        }
        mHost.appendChild(row);
      });
      if (mFrag) listHost.appendChild(mFrag);
      if (scrollContainer) scrollContainer.scrollTop = prevScrollTop;
      return;
    }

    if (restockState.subTab === "events") {
      if (restockState.eventsLoading && restockState.events.length === 0) {
        listHost.innerHTML = `<div class="nsc-rs-empty">正在加载实时动态...</div>`;
        return;
      }
      if (restockState.eventsError) {
        listHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(restockState.eventsError)}</div>`;
        return;
      }
      const isEvRestock = (ev) => {
        const prod = ev.product && typeof ev.product === "object" ? ev.product : ev;
        const typeStr = String(ev.type || ev.event || prod.status || "").toLowerCase();
        return typeStr === "restock" || (typeStr !== "soldout" && prod.in_stock === true);
      };
      let filtered = restockState.events.filter((ev) => {
        const prod = ev.product && typeof ev.product === "object" ? ev.product : ev;
        const restockFlag = isEvRestock(ev);
        if (watch.onlyInStock && !restockFlag) return false;
        if (kw) {
          const hay = `${prod.merchant_name || prod.merchant || ev.merchant || ""} ${prod.name || ev.name || ""} ${prod.line || ""} ${prod.spec_text || ""} ${ev.type || ""}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      });
      filtered = [...filtered].sort((a, b) => {
        const aIn = isEvRestock(a) ? 1 : 0;
        const bIn = isEvRestock(b) ? 1 : 0;
        if (aIn !== bIn) return restockState.sortSoldoutFirst ? (aIn - bIn) : (bIn - aIn);
        return getRestockEventOrderValue(b) - getRestockEventOrderValue(a);
      });
      if (filtered.length === 0) {
        listHost.innerHTML = `<div class="nsc-rs-empty">暂无补货/售罄动态</div>`;
        return;
      }
      const evFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const evHost = evFrag || listHost;
      filtered.slice(0, 80).forEach((ev) => {
        const prod = ev.product && typeof ev.product === "object" ? ev.product : ev;
        const isRestock = isEvRestock(ev);
        const evUrl = resolveServiceHttpUrl(prod.url || ev.url || "");
        const pid = String(prod.id ?? ev.product_id ?? ev.id ?? "");
        const mid = String(prod.merchant || ev.merchant || "");
        const isProdWatched = Boolean(pid && watch.products.includes(pid));
        const isMerchWatched = Boolean(mid && watch.merchants.includes(mid));
        const card = document.createElement("div");
        card.className = `nsc-rs-card${isRestock ? " is-instock" : " is-out"}${evUrl ? " is-clickable" : ""}`;
        const priceText = typeof prod.price === "object" ? (prod.price?.text || "") : (prod.price || "");
        const durationText = !isRestock && typeof ev.in_stock_seconds === "number"
          ? `持续 ${ev.in_stock_seconds < 60 ? `${ev.in_stock_seconds}秒` : `${Math.round(ev.in_stock_seconds / 60)}分`}`
          : "";
        const statusHtml = isRestock
          ? (evUrl
            ? `<button type="button" class="nsc-rs-buy-btn" title="点击打开购买链接">购买<span class="nsc-ext-ico">${ICONS.external}</span></button>`
            : `<span class="nsc-rs-pill is-in">购买</span>`)
          : `<span class="nsc-rs-pill is-out"${durationText ? ` title="${escHtml(durationText)}"` : ""}>售罄</span>`;
        card.innerHTML = `
          <div class="nsc-rs-head">
            <div class="nsc-rs-title">${escHtml(prod.name || ev.name || "库存变动")}</div>
            ${statusHtml}
            <button type="button" class="nsc-rs-watch-btn${isProdWatched ? " is-active" : ""}" title="${isProdWatched ? "取消订阅此单品" : (isMerchWatched ? "已关注该商家 · 点击单独订阅此单品" : "订阅此单品")}" aria-label="订阅单品">${ICONS.award}</button>
          </div>
          <div class="nsc-rs-meta">
            ${prod.merchant_name || prod.merchant || ev.merchant ? `<span style="font-weight:600;color:var(--nsc-text);">${escHtml(prod.merchant_name || prod.merchant || ev.merchant)}</span>` : ""}
            ${prod.line ? `<span>· ${escHtml(prod.line)}</span>` : ""}
            ${priceText ? `<span style="color:var(--nsc-accent);font-weight:700;">· ${escHtml(priceText)}</span>` : ""}
            ${durationText ? `<span>· ${escHtml(durationText)}</span>` : ""}
            ${ev.ts || ev.created_at ? `<span>· ${escHtml(formatTs(ev.ts || ev.created_at))}</span>` : ""}
          </div>
          ${prod.spec_text ? `<div class="nsc-rs-meta">${escHtml(prod.spec_text)}</div>` : ""}
        `;
        const buyBtn = card.querySelector(".nsc-rs-buy-btn");
        if (buyBtn && evUrl) {
          buyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openUrl(evUrl);
          });
        }
        const watchBtn = card.querySelector(".nsc-rs-watch-btn");
        if (watchBtn) {
          watchBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (!pid) return;
            toggleWatchProduct(pid);
            const nowW = getRestockWatch().products.includes(pid);
            watchBtn.classList.toggle("is-active", nowW);
            watchBtn.title = nowW ? "取消订阅此单品" : (isMerchWatched ? "已关注该商家 · 点击单独订阅此单品" : "订阅此单品");
          });
        }
        if (evUrl) {
          card.addEventListener("click", (e) => {
            if (e.target.closest("button")) return;
            openUrl(evUrl);
          });
        }
        evHost.appendChild(card);
      });
      if (evFrag) listHost.appendChild(evFrag);
      return;
    }

    // subs or instock
    if (restockState.subTab === "subs" && watch.merchants.length === 0 && watch.products.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nsc-rs-empty";
      empty.innerHTML = `
        <div>尚未订阅任何商家或单品</div>
        <div style="font-size:11px;">勾选常用商家或点亮套餐右上角星标即可在这里追踪补货</div>
        <button type="button" class="nsc-mac-btn primary" id="nsc-rs-go-merchants" style="height:28px;font-size:12px;">去选择关注商家 →</button>
      `;
      empty.querySelector("#nsc-rs-go-merchants").addEventListener("click", () => {
        restockState.subTab = "merchants";
        renderRestockMonitor(root.parentElement);
      });
      listHost.appendChild(empty);
      return;
    }

    if (restockState.productsLoading && restockState.products.length === 0) {
      listHost.innerHTML = `<div class="nsc-rs-empty">正在加载库存商品...</div>`;
      return;
    }
    if (restockState.productsError) {
      listHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(restockState.productsError)}</div>`;
      return;
    }

    let items = restockState.products.filter((p) => {
      const mid = String(p.merchant || "");
      const pid = String(p.id || "");
      if (restockState.subTab === "subs") {
        const matchSub = watch.merchants.includes(mid) || watch.products.includes(pid);
        if (!matchSub) return false;
      }
      if (watch.onlyInStock && !p.in_stock) return false;
      if (kw) {
        const hay = `${p.merchant_name || ""} ${p.merchant || ""} ${p.line || ""} ${p.name || ""} ${p.spec_text || ""}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    items = [...items].sort((a, b) => {
      const aIn = a.in_stock ? 1 : 0;
      const bIn = b.in_stock ? 1 : 0;
      return restockState.sortSoldoutFirst ? (aIn - bIn) : (bIn - aIn);
    });

    if (items.length === 0) {
      restockState.filteredProducts = [];
      restockState.renderedProductCount = 0;
      listHost.innerHTML = `<div class="nsc-rs-empty">${watch.onlyInStock ? (restockState.subTab === "subs" ? "当前关注中暂无有货套餐，可切换「状态」查看含售罄" : "暂无有货套餐，可切换「状态」查看含售罄") : "暂无匹配套餐"}</div>`;
      return;
    }

    restockState.filteredProducts = items;
    restockState.renderedProductCount = 0;
    appendNextRestockProductsBatch(root, true);
    if (scrollContainer) scrollContainer.scrollTop = prevScrollTop;
  }

  function appendNextRestockProductsBatch(root, isInitial = false) {
    const listHost = root && typeof root.querySelector === "function" ? root.querySelector("#nsc-rs-list-host") : null;
    if (!listHost) return 0;
    const items = restockState.filteredProducts || [];
    const startIdx = isInitial ? 0 : (Number(restockState.renderedProductCount) || 0);
    if (startIdx >= items.length) return 0;
    const endIdx = Math.min(items.length, startIdx + RESTOCK_PRODUCT_BATCH);
    const watch = getRestockWatch();

    const oldMore = typeof listHost.querySelector === "function" ? listHost.querySelector("#nsc-rs-load-more") : null;
    if (oldMore && typeof oldMore.remove === "function") oldMore.remove();

    const prodFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const prodHost = prodFrag || listHost;
    for (let i = startIdx; i < endIdx; i++) {
      prodHost.appendChild(renderRestockProductCard(items[i], watch, root));
    }
    if (prodFrag) listHost.appendChild(prodFrag);
    restockState.renderedProductCount = endIdx;

    if (endIdx < items.length) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.id = "nsc-rs-load-more";
      moreBtn.className = "nsc-load-more-btn";
      moreBtn.textContent = `加载更多商品（已显 ${endIdx} / 共 ${items.length} 款）`;
      moreBtn.addEventListener("click", () => appendNextRestockProductsBatch(root, false));
      listHost.appendChild(moreBtn);
    }
    return endIdx - startIdx;
  }

  // =========================================================================
  // 2. Seek.li 轻量多邮箱收件箱 (https://seek.li/openapi/v1)
  // =========================================================================
  const seekMailState = {
    mailboxes: [],
    selectedMailboxId: "",
    mails: [],
    search: "",
    unreadOnly: false,
    loading: false,
    error: "",
    showSettings: false,
    showCreatePopover: false,
    createAddress: "",
    createBusy: false,
    detailMail: null,
    detailViewMode: "html", // html | text
    detailLoading: false,
    detailError: "",
  };

  let _seekMailKeyUid = "";

  function getSeekMailKey() {
    const hasUidField = typeof state === "object" && state !== null && Object.prototype.hasOwnProperty.call(state, "currentUserId");
    const curUid = hasUidField && Number.isInteger(Number(state.currentUserId)) && Number(state.currentUserId) > 0
      ? String(Number(state.currentUserId))
      : "";
    if (hasUidField && _seekMailKeyUid && _seekMailKeyUid !== curUid) {
      state.seekMailKey = "";
      _seekMailKeyUid = "";
    }
    if (!state.seekMailKey) {
      if (typeof secureGetScopedSecret === "function") {
        const stored = secureGetScopedSecret(LS.SEEK_MAIL_KEY);
        if (stored) {
          state.seekMailKey = stored;
          _seekMailKeyUid = curUid;
        }
      } else if ((!hasUidField || curUid) && typeof secureGet === "function") {
        const stored = String(secureGet(LS.SEEK_MAIL_KEY, "") || "").trim();
        if (stored) {
          state.seekMailKey = stored;
          _seekMailKeyUid = curUid;
        }
      }
    } else if (hasUidField && !curUid && _seekMailKeyUid !== "guest") {
      state.seekMailKey = "";
      _seekMailKeyUid = "";
    }
    return String(state.seekMailKey || "").trim();
  }

  async function seekMailFetch(path, { method = "GET", body = null } = {}) {
    const key = getSeekMailKey();
    if (!key) throw new Error("请先配置 Seek.li API Key");
    return requestServiceJson(`${SEEKMAIL_BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}` },
      body,
      anonymous: true,
      withCredentials: false,
    });
  }

  function stripHtmlTags(html) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = String(html);
    tpl.content.querySelectorAll("script, style").forEach((n) => n.remove());
    return (tpl.content.textContent || "").replace(/\s+/g, " ").trim();
  }

  function extractOtpCode(mail) {
    if (!mail || typeof mail !== "object") return "";
    const direct = mail.verificationCode || mail.verification_code || mail.otp || "";
    if (direct && /^[A-Za-z0-9]{4,10}$/.test(String(direct).trim())) {
      return String(direct).trim();
    }
    const text = `${mail.subject || ""}\n${mail.text || mail.bodyText || mail.body_text || mail.snippet || mail.preview || stripHtmlTags(mail.html || mail.bodyHtml || mail.body_html || "")}`;
    if (!text.trim()) return "";

    const kwPattern = "(?:验证码|确认码|校验码|动态码|安全码|verification\\s*code|verify\\s*code|security\\s*code|auth\\s*code|one[- ]time\\s*(?:password|code)|otp|pin|code|verify)";
    const codeToken = "((?=[A-Za-z0-9]*\\d)[A-Za-z0-9]{4,8})";

    const afterKw = new RegExp(`${kwPattern}[\\s:：is为是\\-—]{0,24}${codeToken}\\b`, "i");
    const m1 = text.match(afterKw);
    if (m1 && m1[1]) return m1[1];

    const beforeKw = new RegExp(`\\b${codeToken}\\b[^\\n]{0,24}${kwPattern}`, "i");
    const m2 = text.match(beforeKw);
    if (m2 && m2[1]) return m2[1];

    return "";
  }

  const _seekMailListGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _mailDetailGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

  async function loadSeekMailboxesAndMails() {
    const tok = _seekMailListGuard ? _seekMailListGuard.next() : { seq: 0 };
    seekMailState.loading = true;
    seekMailState.error = "";
    try {
      const mbRes = await seekMailFetch("/mailboxes");
      if (_seekMailListGuard && !_seekMailListGuard.isCurrent(tok.seq)) return;
      const mbs = Array.isArray(mbRes?.mailboxes) ? mbRes.mailboxes : Array.isArray(mbRes?.data) ? mbRes.data : Array.isArray(mbRes) ? mbRes : [];
      seekMailState.mailboxes = mbs;

      const params = new URLSearchParams();
      if (seekMailState.selectedMailboxId) params.set("mailbox_id", seekMailState.selectedMailboxId);
      if (seekMailState.search.trim()) params.set("search", seekMailState.search.trim());
      params.set("limit", "25");

      const mailRes = await seekMailFetch(`/mails?${params.toString()}`);
      if (_seekMailListGuard && !_seekMailListGuard.isCurrent(tok.seq)) return;
      const list = Array.isArray(mailRes?.mails) ? mailRes.mails : Array.isArray(mailRes?.data) ? mailRes.data : Array.isArray(mailRes) ? mailRes : [];
      seekMailState.mails = list;
    } catch (err) {
      if (_seekMailListGuard && !_seekMailListGuard.isCurrent(tok.seq)) return;
      seekMailState.error = err.message || "加载收件箱失败";
    } finally {
      if (!_seekMailListGuard || _seekMailListGuard.isCurrent(tok.seq)) {
        seekMailState.loading = false;
      }
    }
  }

  function renderOtpBadgeInnerHtml(otp, copied = false) {
    const ico = copied
      ? (typeof ICONS !== "undefined" && ICONS.check ? ICONS.check : "✓")
      : (typeof ICONS !== "undefined" && ICONS.copy ? ICONS.copy : "📋");
    return `<span class="nsc-btn-ico">${ico}</span><span>${escHtml(otp)}</span>`;
  }

  function ensureMailDetailModal() {
    let bd = document.getElementById("nsc-mail-detail-backdrop");
    if (bd) return bd;
    bd = document.createElement("div");
    bd.id = "nsc-mail-detail-backdrop";
    bd.innerHTML = `
      <div class="nsc-sm-modal" role="dialog" aria-label="邮件正文">
        <div class="nsc-sm-modal-head">
          <div style="min-width:0;flex:1;">
            <div id="nsc-sm-modal-subj" style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">邮件详情</div>
            <div id="nsc-sm-modal-meta" style="font-size:11px;color:var(--nsc-muted);margin-top:2px;"></div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex:0 0 auto;">
            <span id="nsc-sm-modal-otp-host"></span>
            <div class="nsc-ns-switch" id="nsc-sm-modal-mode">
              <button type="button" class="nsc-ns-switch-item is-active" data-smmode="html">HTML</button>
              <button type="button" class="nsc-ns-switch-item" data-smmode="text">纯文本</button>
            </div>
            <a class="nsc-mini-btn" id="nsc-sm-modal-ext" href="https://seek.li/" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">在 Seek.li 打开<span class="nsc-ext-ico">${ICONS.external}</span></a>
            <button type="button" class="nsc-mini-btn" id="nsc-sm-modal-close" aria-label="关闭" style="padding:3px 9px;">${typeof ICONS !== "undefined" && ICONS.close ? ICONS.close : "✕"}</button>
          </div>
        </div>
        <div class="nsc-sm-modal-body" id="nsc-sm-modal-body"></div>
      </div>
    `;
    document.body.appendChild(bd);

    const closeModal = () => {
      bd.classList.remove("is-open");
    };
    bd._nscCloseModal = closeModal;
    bindBackdropSafeClose(bd, closeModal);
    bd.querySelector("#nsc-sm-modal-close").addEventListener("click", closeModal);
    bd.querySelectorAll("[data-smmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        seekMailState.detailViewMode = btn.dataset.smmode || "html";
        renderMailDetailModalBody();
      });
    });
    return bd;
  }

  function renderMailDetailModalBody() {
    const bd = ensureMailDetailModal();
    const subjEl = bd.querySelector("#nsc-sm-modal-subj");
    const metaEl = bd.querySelector("#nsc-sm-modal-meta");
    const otpHost = bd.querySelector("#nsc-sm-modal-otp-host");
    const bodyEl = bd.querySelector("#nsc-sm-modal-body");
    const extEl = bd.querySelector("#nsc-sm-modal-ext");

    bd.querySelectorAll("[data-smmode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.smmode === seekMailState.detailViewMode);
    });

    if (seekMailState.detailLoading) {
      subjEl.textContent = "正在加载邮件...";
      metaEl.textContent = "";
      otpHost.innerHTML = "";
      bodyEl.innerHTML = `<div class="nsc-rs-empty">正在拉取邮件正文...</div>`;
      return;
    }
    if (seekMailState.detailError) {
      subjEl.textContent = "加载失败";
      metaEl.textContent = "";
      otpHost.innerHTML = "";
      bodyEl.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(seekMailState.detailError)}</div>`;
      return;
    }

    const m = seekMailState.detailMail || {};
    subjEl.textContent = m.subject || "(无主题)";
    const fromName = m.fromName || m.from_name || "";
    const fromAddr = m.fromAddress || m.from_address || m.from || "";
    const fromText = fromName && fromAddr ? `${fromName} <${fromAddr}>` : (fromName || fromAddr);
    const toText = m.toAddress || m.to_address || m.to || m.mailbox_address || "";
    const timeText = formatFullDate(m.receivedAt || m.received_at || m.createdAt || m.created_at || m.date);
    metaEl.textContent = [fromText && `发件: ${fromText}`, toText && `收件: ${toText}`, timeText].filter(Boolean).join(" · ");

    const extUrl = resolveServiceHttpUrl(m.web_url || m.url || "") || "https://seek.li/";
    extEl.href = extUrl;

    otpHost.innerHTML = "";
    const otp = extractOtpCode(m);
    if (otp) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "nsc-sm-otp-badge";
      pill.title = "点击复制验证码";
      pill.innerHTML = renderOtpBadgeInnerHtml(otp, false);
      pill.addEventListener("click", async () => {
        const ok = await copyTextToClipboard(otp);
        if (ok) {
          pill.innerHTML = renderOtpBadgeInnerHtml(otp, true);
          pill.classList.add("is-copied");
          setTimeout(() => {
            if (pill.isConnected) {
              pill.innerHTML = renderOtpBadgeInnerHtml(otp, false);
              pill.classList.remove("is-copied");
            }
          }, 1400);
        }
      });
      otpHost.appendChild(pill);
    }

    const htmlRaw = m.html || m.bodyHtml || m.body_html || "";
    const textRaw = m.text || m.bodyText || m.body_text || (htmlRaw ? stripHtmlTags(htmlRaw) : "");

    bodyEl.innerHTML = "";
    const frame = document.createElement("div");
    frame.className = "nsc-sm-body-frame";
    if (seekMailState.detailViewMode === "html" && htmlRaw) {
      const safeHtml = typeof sanitizeSignatureHtml === "function"
        ? sanitizeSignatureHtml(htmlRaw)
        : escHtml(textRaw);
      const isDark = document.body.classList.contains("dark-layout") || document.body.dataset?.nscTheme === "dark";
      const isDusk = document.body.classList.contains("nsc-theme-dusk");
      const bgCol = isDark ? "#22252c" : isDusk ? "#faf4e8" : "#ffffff";
      const textCol = isDark ? "#f2f2f7" : isDusk ? "#3a3025" : "#1d1d1f";
      const linkCol = isDark ? "#38bdf8" : "#007aff";
      const borderCol = isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)";
      const iframe = document.createElement("iframe");
      iframe.className = "nsc-sm-mail-iframe";
      iframe.setAttribute("sandbox", "allow-popups allow-popups-to-escape-sandbox");
      iframe.setAttribute("referrerpolicy", "no-referrer");
      iframe.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><base target="_blank"><style>html,body{margin:0;padding:4px 2px;background:${bgCol};color:${textCol};font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;font-size:13px;line-height:1.6;word-break:break-word;overflow-wrap:anywhere;}a{color:${linkCol};}img{max-width:100%;height:auto;}table{max-width:100%;border-collapse:collapse;}pre,code{white-space:pre-wrap;word-break:break-word;}blockquote{margin:8px 0;padding-left:10px;border-left:3px solid ${borderCol};}</style></head><body>${safeHtml}</body></html>`;
      frame.appendChild(iframe);
    } else {
      const pre = document.createElement("pre");
      pre.className = "nsc-sm-body-pre";
      pre.textContent = textRaw || "(邮件正文为空)";
      frame.appendChild(pre);
    }
    bodyEl.appendChild(frame);
  }

  async function openMailDetailModal(mailPreview) {
    const tok = _mailDetailGuard ? _mailDetailGuard.next() : { seq: 0 };
    const bd = ensureMailDetailModal();
    bd.classList.add("is-open");
    seekMailState.detailMail = mailPreview || {};
    seekMailState.detailViewMode = "html";
    seekMailState.detailLoading = true;
    seekMailState.detailError = "";
    renderMailDetailModalBody();

    const mailId = mailPreview?.id ?? mailPreview?.mail_id;
    if (!mailId) {
      seekMailState.detailLoading = false;
      renderMailDetailModalBody();
      return;
    }

    try {
      const res = await seekMailFetch(`/mails/${encodeURIComponent(String(mailId))}`);
      if (_mailDetailGuard && !_mailDetailGuard.isCurrent(tok.seq)) return;
      const detail = res?.data?.mail || res?.mail || res?.data || res;
      if (detail && typeof detail === "object") {
        seekMailState.detailMail = { ...mailPreview, ...detail };
      }
    } catch (err) {
      if (_mailDetailGuard && !_mailDetailGuard.isCurrent(tok.seq)) return;
      if (!mailPreview?.text && !mailPreview?.html && !mailPreview?.bodyText && !mailPreview?.bodyHtml) {
        seekMailState.detailError = err.message || "拉取邮件正文失败";
      }
    } finally {
      if (!_mailDetailGuard || _mailDetailGuard.isCurrent(tok.seq)) {
        seekMailState.detailLoading = false;
        renderMailDetailModalBody();
      }
    }
  }

  function renderSeekMailSetupCard(host, isSettingsEdit = false) {
    const curKey = getSeekMailKey();
    const scopeHint = "Seek.li 网页端受雷池保护，站内收件箱固定使用 OpenAPI Key 直连。建议勾选：mail:read + mailbox:read（如需新建邮箱再加 mailbox:write）";
    const card = document.createElement("div");
    card.className = "nsc-rs-card";
    card.innerHTML = `
      <div class="nsc-rs-head" style="align-items:center;">
        <span style="font-size:12.5px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">
          <span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.pm}</span>
          <span>${isSettingsEdit ? "Seek.li API Key" : "Seek.li 收件箱"}</span>
          <button type="button" class="nsc-icon-btn" id="nsc-sm-help-btn" title="${escHtml(scopeHint)}" aria-label="权限说明" style="width:20px;height:20px;color:var(--nsc-muted);">${ICONS.note}</button>
        </span>
        <div style="display:inline-flex;align-items:center;gap:2px;">
          ${curKey ? `<button type="button" class="nsc-icon-btn" id="nsc-sm-clear-key" title="清除 Key" style="width:24px;height:24px;color:var(--nsc-danger, #ff3b30);">${ICONS.trash}</button>` : ""}
          ${isSettingsEdit ? `<button type="button" class="nsc-icon-btn" id="nsc-sm-cancel-cfg" title="返回" style="width:24px;height:24px;">${ICONS.close}</button>` : ""}
        </div>
      </div>
      <div id="nsc-sm-help-box" style="display:none;font-size:11px;color:var(--nsc-muted);line-height:1.5;padding:6px 8px;border-radius:8px;background:var(--nsc-hover);">
        ${escHtml(scopeHint)}
      </div>
      <div style="display:flex;align-items:center;gap:4px;">
        <input type="password" class="nsc-search-input" id="nsc-sm-key-input" name="nsc_seek_openapi_key" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" placeholder="${curKey ? "已保存密钥（留空或粘贴新 Key 覆盖）" : "粘贴 OpenAPI Key..."}" style="flex:1;min-width:0;height:28px;font-size:11.5px;" />
        <button type="button" class="nsc-icon-btn" id="nsc-sm-save-key" title="保存 API Key" aria-label="保存 API Key" style="width:28px;height:28px;color:var(--nsc-accent);background:var(--nsc-accent-soft);border-radius:7px;">${ICONS.check}</button>
        <a class="nsc-icon-btn" href="https://seek.li/manage/developer" target="_blank" rel="noopener noreferrer" title="前往 Seek.li 获取 API Key" aria-label="获取 API Key" style="width:28px;height:28px;border:1px solid var(--nsc-border);border-radius:7px;text-decoration:none;">${ICONS.key}</a>
      </div>
    `;
    const helpBox = card.querySelector("#nsc-sm-help-box");
    card.querySelector("#nsc-sm-help-btn")?.addEventListener("click", () => {
      if (helpBox) helpBox.style.display = helpBox.style.display === "none" ? "block" : "none";
    });
    const keyInp = card.querySelector("#nsc-sm-key-input");
    keyInp.value = "";
    const doSave = () => {
      const next = keyInp.value.trim();
      if (!next && curKey) {
        seekMailState.showSettings = false;
        renderSeekMailPanel(host);
        return;
      }
      const hasUidField = typeof state === "object" && state !== null && Object.prototype.hasOwnProperty.call(state, "currentUserId");
      const curUid = hasUidField && Number.isInteger(Number(state.currentUserId)) && Number(state.currentUserId) > 0
        ? String(Number(state.currentUserId))
        : "";
      state.seekMailKey = next;
      _seekMailKeyUid = next ? (curUid || (hasUidField ? "guest" : "")) : "";
      if (typeof secureSetScopedSecret === "function") {
        secureSetScopedSecret(LS.SEEK_MAIL_KEY, next);
      } else if (next) {
        if (typeof secureSet === "function") secureSet(LS.SEEK_MAIL_KEY, next);
      } else {
        if (typeof secureDelete === "function") secureDelete(LS.SEEK_MAIL_KEY);
      }
      if (typeof safeRemoveLs === "function") safeRemoveLs(LS.SEEK_MAIL_KEY);
      seekMailState.showSettings = false;
      seekMailState.error = "";
      seekMailState.selectedMailboxId = "";
      seekMailState.mails = [];
      seekMailState.mailboxes = [];
      renderSeekMailPanel(host);
    };
    card.querySelector("#nsc-sm-save-key").addEventListener("click", doSave);
    keyInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doSave();
      }
    });
    const clearBtn = card.querySelector("#nsc-sm-clear-key");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.seekMailKey = "";
        _seekMailKeyUid = "";
        if (typeof secureDeleteScopedSecret === "function") secureDeleteScopedSecret(LS.SEEK_MAIL_KEY);
        else if (typeof secureDelete === "function") secureDelete(LS.SEEK_MAIL_KEY);
        if (typeof safeRemoveLs === "function") safeRemoveLs(LS.SEEK_MAIL_KEY);
        seekMailState.showSettings = false;
        seekMailState.mails = [];
        seekMailState.mailboxes = [];
        renderSeekMailPanel(host);
      });
    }
    const cancelBtn = card.querySelector("#nsc-sm-cancel-cfg");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        seekMailState.showSettings = false;
        renderSeekMailPanel(host);
      });
    }
    return card;
  }

  function renderSeekMailPanel(container) {
    ensureServicesStyles();
    const host = container || document.getElementById("nsc-right-scroll");
    if (!host) return;

    const mailKey = getSeekMailKey();
    if (!mailKey || seekMailState.showSettings) {
      host.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "nsc-sm-wrap";
      wrap.appendChild(renderSeekMailSetupCard(host, Boolean(mailKey)));
      host.appendChild(wrap);
      return;
    }

    let root = host.querySelector(":scope > .nsc-sm-wrap");
    if (!root || !root.querySelector("#nsc-sm-mailbox-sel")) {
      host.innerHTML = "";
      root = document.createElement("div");
      root.className = "nsc-sm-wrap";
      root.innerHTML = `
        <div class="nsc-sm-toolbar" style="flex-wrap:nowrap;gap:4px;">
          <select class="nsc-sm-select" id="nsc-sm-mailbox-sel" title="选择邮箱">
            <option value="">全部邮箱</option>
          </select>
          <button type="button" class="nsc-icon-btn nsc-sm-icon-26" id="nsc-sm-copy-addr" title="复制当前邮箱地址" aria-label="复制当前邮箱地址">${ICONS.copy}</button>
          <button type="button" class="nsc-icon-btn nsc-sm-icon-26" id="nsc-sm-new-btn" title="新建临时/别名邮箱" aria-label="新建邮箱">${ICONS.plus}</button>
          <button type="button" class="nsc-icon-refresh-btn nsc-sm-icon-26" id="nsc-sm-refresh-btn" title="刷新收件箱" aria-label="刷新">${ICONS.refresh}</button>
          <button type="button" class="nsc-icon-btn nsc-sm-icon-26" id="nsc-sm-gear-btn" title="API Key 设置" aria-label="设置">${ICONS.tools}</button>
        </div>
        <div id="nsc-sm-popover-host"></div>
        <div class="nsc-sm-toolbar">
          <input type="text" class="nsc-search-input" id="nsc-sm-search" autocomplete="off" data-lpignore="true" placeholder="搜索发件人、主题、验证码..." style="flex:1;min-width:110px;height:28px;font-size:11.5px;" />
          <button type="button" class="nsc-mini-btn" id="nsc-sm-unread-btn" style="height:28px;">未读</button>
        </div>
        <div id="nsc-sm-list-host" style="display:flex;flex-direction:column;gap:6px;"></div>
      `;
      host.appendChild(root);

      const sel = root.querySelector("#nsc-sm-mailbox-sel");
      sel.addEventListener("change", async () => {
        seekMailState.selectedMailboxId = sel.value;
        await loadSeekMailboxesAndMails();
        if (root.isConnected) renderSeekMailBodyOnly(root, host);
      });

      const copyBtn = root.querySelector("#nsc-sm-copy-addr");
      copyBtn.addEventListener("click", async () => {
        const chosen = seekMailState.mailboxes.find((m) => String(m.id ?? m.mailbox_id ?? "") === seekMailState.selectedMailboxId) || seekMailState.mailboxes[0];
        const addr = chosen ? (chosen.address || chosen.email || "") : "";
        if (!addr) return;
        const ok = await copyTextToClipboard(addr);
        if (ok) {
          copyBtn.innerHTML = ICONS.check;
          copyBtn.style.color = "var(--nsc-success, #16a34a)";
          setTimeout(() => {
            if (copyBtn.isConnected) {
              copyBtn.innerHTML = ICONS.copy;
              copyBtn.style.color = "";
            }
          }, 1200);
        }
      });

      root.querySelector("#nsc-sm-new-btn").addEventListener("click", () => {
        seekMailState.showCreatePopover = !seekMailState.showCreatePopover;
        renderSeekMailPopover(root, host);
      });

      root.querySelector("#nsc-sm-gear-btn").addEventListener("click", () => {
        seekMailState.showSettings = true;
        renderSeekMailPanel(host);
      });

      root.querySelector("#nsc-sm-refresh-btn").addEventListener("click", async () => {
        await loadSeekMailboxesAndMails();
        if (root.isConnected) renderSeekMailBodyOnly(root, host);
      });

      const searchEl = root.querySelector("#nsc-sm-search");
      searchEl.value = seekMailState.search;
      let searchTimer = 0;
      searchEl.addEventListener("input", () => {
        seekMailState.search = searchEl.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(async () => {
          if (!searchEl.isConnected || (state.rightPanelMode || "social") !== "mail") return;
          await loadSeekMailboxesAndMails();
          if (root.isConnected && (state.rightPanelMode || "social") === "mail") renderSeekMailBodyOnly(root, host);
        }, 320);
      });

      root.querySelector("#nsc-sm-unread-btn").addEventListener("click", () => {
        seekMailState.unreadOnly = !seekMailState.unreadOnly;
        renderSeekMailBodyOnly(root, host);
      });
    }

    renderSeekMailPopover(root, host);
    renderSeekMailBodyOnly(root, host);
    if (seekMailState.mailboxes.length === 0 && !seekMailState.loading && !seekMailState.error) {
      loadSeekMailboxesAndMails().then(() => {
        if (root.isConnected) renderSeekMailBodyOnly(root, host);
      });
    }
  }

  function renderSeekMailPopover(root, host) {
    const popHost = root.querySelector("#nsc-sm-popover-host");
    if (!popHost) return;
    popHost.innerHTML = "";
    if (!seekMailState.showCreatePopover) return;

    const pop = document.createElement("div");
    pop.className = "nsc-sm-popover";
    pop.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <span style="font-size:11.5px;font-weight:700;">新建临时/别名邮箱</span>
        <button type="button" class="nsc-mini-btn" id="nsc-sm-pop-close" aria-label="关闭" style="padding:1px 6px;">${typeof ICONS !== "undefined" && ICONS.close ? ICONS.close : "✕"}</button>
      </div>
      <div style="display:flex;align-items:center;gap:5px;">
        <input type="text" class="nsc-search-input" id="nsc-sm-new-addr" autocomplete="off" data-lpignore="true" placeholder="前缀或完整地址 (如 test@seek.li)" style="flex:1;height:27px;font-size:11.5px;" />
        <button type="button" class="nsc-mini-btn" id="nsc-sm-check-btn" style="height:27px;">检查</button>
        <button type="button" class="nsc-mac-btn primary" id="nsc-sm-create-btn" style="height:27px;padding:0 10px;font-size:11.5px;">创建</button>
      </div>
      <div id="nsc-sm-pop-msg" style="font-size:11px;color:var(--nsc-muted);"></div>
    `;
    const addrInp = pop.querySelector("#nsc-sm-new-addr");
    const msgEl = pop.querySelector("#nsc-sm-pop-msg");
    addrInp.value = seekMailState.createAddress;
    addrInp.addEventListener("input", () => {
      seekMailState.createAddress = addrInp.value;
    });

    const normalizeAddr = () => {
      let v = addrInp.value.trim();
      if (!v) return "";
      if (!v.includes("@")) v = `${v}@seek.li`;
      return v;
    };

    pop.querySelector("#nsc-sm-pop-close").addEventListener("click", () => {
      seekMailState.showCreatePopover = false;
      renderSeekMailPopover(root, host);
    });

    const checkBtn = pop.querySelector("#nsc-sm-check-btn");
    checkBtn.addEventListener("click", async () => {
      const addr = normalizeAddr();
      if (!addr) {
        msgEl.style.color = "var(--nsc-danger, #ff3b30)";
        msgEl.textContent = "请输入邮箱地址或前缀";
        return;
      }
      const runCheck = async () => {
        checkBtn.disabled = true;
        msgEl.style.color = "var(--nsc-muted)";
        msgEl.textContent = "正在检查可用性...";
        try {
          const res = await seekMailFetch(`/mailboxes/check?address=${encodeURIComponent(addr)}`, {
            method: "POST",
            body: { address: addr },
          });
          if (!msgEl.isConnected) return;
          const available = res?.available ?? res?.ok ?? res?.valid ?? true;
          msgEl.style.color = available ? "var(--nsc-success, #16a34a)" : "var(--nsc-danger, #ff3b30)";
          msgEl.textContent = res?.message || (available ? `✓ ${addr} 可用` : `✕ ${addr} 已被占用或不可用`);
        } catch (err) {
          if (msgEl.isConnected) {
            msgEl.style.color = "var(--nsc-danger, #ff3b30)";
            msgEl.textContent = err.message || "检查失败";
          }
        } finally {
          if (checkBtn.isConnected) checkBtn.disabled = false;
        }
      };
      if (_seekPopLock) await _seekPopLock.run("sm-check", runCheck);
      else await runCheck();
    });

    const createBtn = pop.querySelector("#nsc-sm-create-btn");
    createBtn.addEventListener("click", async () => {
      const addr = normalizeAddr();
      if (!addr || seekMailState.createBusy) {
        if (!addr) {
          msgEl.style.color = "var(--nsc-danger, #ff3b30)";
          msgEl.textContent = "请输入邮箱地址或前缀";
        }
        return;
      }
      seekMailState.createBusy = true;
      createBtn.disabled = true;
      msgEl.style.color = "var(--nsc-muted)";
      msgEl.textContent = "正在创建邮箱...";
      try {
        const res = await seekMailFetch("/mailboxes", {
          method: "POST",
          body: { address: addr },
        });
        const created = res?.mailbox || res?.data || res;
        seekMailState.showCreatePopover = false;
        seekMailState.createAddress = "";
        if (created && (created.id || created.mailbox_id)) {
          seekMailState.selectedMailboxId = String(created.id || created.mailbox_id);
        }
        await loadSeekMailboxesAndMails();
        if (root.isConnected) {
          renderSeekMailPopover(root, host);
          renderSeekMailBodyOnly(root, host);
        }
      } catch (err) {
        if (msgEl.isConnected) {
          msgEl.style.color = "var(--nsc-danger, #ff3b30)";
          msgEl.textContent = err.message || "创建失败";
        }
      } finally {
        seekMailState.createBusy = false;
        if (createBtn.isConnected) createBtn.disabled = false;
      }
    });

    popHost.appendChild(pop);
  }

  function renderSeekMailBodyOnly(root, host) {
    const sel = root.querySelector("#nsc-sm-mailbox-sel");
    if (sel) {
      const cur = seekMailState.selectedMailboxId;
      sel.innerHTML = `<option value="">全部邮箱 (${seekMailState.mailboxes.length})</option>`;
      seekMailState.mailboxes.forEach((mb) => {
        const id = String(mb.id ?? mb.mailbox_id ?? "");
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = mb.address || mb.email || id;
        if (id === cur) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    const unreadBtn = root.querySelector("#nsc-sm-unread-btn");
    if (unreadBtn) unreadBtn.classList.toggle("is-active", seekMailState.unreadOnly);

    const refBtn = root.querySelector("#nsc-sm-refresh-btn");
    if (refBtn) {
      refBtn.classList.toggle("is-spinning", seekMailState.loading);
      refBtn.disabled = seekMailState.loading;
    }

    const listHost = root.querySelector("#nsc-sm-list-host");
    if (!listHost) return;
    listHost.innerHTML = "";

    if (seekMailState.loading && seekMailState.mails.length === 0) {
      listHost.innerHTML = `<div class="nsc-rs-empty">正在加载邮件...</div>`;
      return;
    }
    if (seekMailState.error) {
      const errBox = document.createElement("div");
      errBox.className = "nsc-rs-empty";
      errBox.innerHTML = `<div style="color:var(--nsc-danger, #ff3b30);">${escHtml(seekMailState.error)}</div><button type="button" class="nsc-mini-btn" id="nsc-sm-err-cfg">检查 API Key</button>`;
      errBox.querySelector("#nsc-sm-err-cfg").addEventListener("click", () => {
        seekMailState.showSettings = true;
        renderSeekMailPanel(host);
      });
      listHost.appendChild(errBox);
      return;
    }

    const list = seekMailState.mails.filter((m) => {
      if (!seekMailState.unreadOnly) return true;
      const isRead = m.is_read === true || m.read === true || m.isRead === true || m.status === "read";
      return !isRead;
    });

    if (list.length === 0) {
      listHost.innerHTML = `<div class="nsc-rs-empty">${seekMailState.unreadOnly ? "暂无未读邮件" : "收件箱为空"}</div>`;
      return;
    }

    list.forEach((m) => {
      const isRead = m.is_read === true || m.read === true || m.isRead === true || m.status === "read";
      const otp = extractOtpCode(m);
      const from = m.fromName || m.from_name || m.fromAddress || m.from_address || m.from || "未知发件人";
      const to = m.toAddress || m.to_address || m.mailbox_address || "";
      const timeStr = formatTs(m.receivedAt || m.received_at || m.createdAt || m.created_at || m.date);
      const snippet = m.snippet || m.preview || m.text || m.bodyText || m.body_text || "";

      const item = document.createElement("div");
      item.className = `nsc-sm-mail-item${isRead ? "" : " is-unread"}`;
      item.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:11px;font-weight:600;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(from)}</span>
          <span style="font-size:10.5px;color:var(--nsc-muted);flex:0 0 auto;">${escHtml(timeStr)}</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="font-size:12.5px;font-weight:${isRead ? "500" : "700"};color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;">${escHtml(m.subject || "(无主题)")}</div>
          ${otp ? `<button type="button" class="nsc-sm-otp-badge" title="一键复制验证码">${renderOtpBadgeInnerHtml(otp, false)}</button>` : ""}
        </div>
        ${snippet || to ? `<div style="font-size:11px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(to ? `[${to}] ` : "")}${escHtml(String(snippet).replace(/\s+/g, " ").slice(0, 80))}</div>` : ""}
      `;

      const otpBtn = item.querySelector(".nsc-sm-otp-badge");
      if (otpBtn) {
        otpBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const ok = await copyTextToClipboard(otp);
          if (ok) {
            otpBtn.innerHTML = renderOtpBadgeInnerHtml(otp, true);
            otpBtn.classList.add("is-copied");
            setTimeout(() => {
              if (otpBtn.isConnected) {
                otpBtn.innerHTML = renderOtpBadgeInnerHtml(otp, false);
                otpBtn.classList.remove("is-copied");
              }
            }, 1400);
          }
        });
      }

      item.addEventListener("click", () => {
        openMailDetailModal(m);
      });
      listHost.appendChild(item);
    });
  }

  // =========================================================================
  // 3. 中介系统 (https://agent-api.nodeseek.org) + HMAC-SHA256 Signer
  // =========================================================================
  const agentState = {
    tab: "agents", // agents | chat | credit
    signKey: null, // { kid, cryptoKey, skewMs, isMs }
    me: null,
    cauthTarget: "",
    authBusy: false,
    authError: "",
    agents: [],
    agentsFilter: "all", // all | online | busy
    agentsSearch: "",
    agentsLoading: false,
    agentsError: "",
    tradePopoverAgentId: "",
    conversations: [],
    conversationsLoading: false,
    conversationsError: "",
    activeConversationId: "",
    messages: [],
    messagesLoading: false,
    messagesError: "",
    sendingMsg: false,
    creditQuery: "",
    creditLoading: false,
    creditError: "",
    creditUsers: [],
    creditDetail: null,
    riskResult: null,
  };

  function base64UrlToUint8Array(b64u) {
    const norm = String(b64u || "").replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (norm.length % 4)) % 4;
    const bin = atob(norm + "=".repeat(padLen));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function uint8ArrayToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  const _agentSignKeyCoalescer = typeof createKeyedInFlight === "function" ? createKeyedInFlight() : null;
  const _agentTradeLock = typeof createActionLock === "function" ? createActionLock() : null;
  const _agentCreditGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

  async function fetchAgentSignKey(force = false) {
    if (agentState.signKey && !force) return agentState.signKey;
    const runFetch = async () => {
      if (agentState.signKey && !force) return agentState.signKey;
      const res = await requestServiceJson(`${AGENT_API_BASE}/edge-api/auth/sign-key`, {
        method: "POST",
        headers: { "x-application": "nTrade" },
        anonymous: false,
        withCredentials: true,
      });
      const payload = res?.data && res.data.kid ? res.data : res;
      const kid = String(payload?.kid || "");
      const rawKey = String(payload?.key || "");
      const serverTime = Number(payload?.server_time || 0);
      if (!kid || !rawKey) throw new Error("获取签名密钥失败");

      const keyBytes = base64UrlToUint8Array(rawKey);
      const cryptoKey = await crypto.subtle.importKey(
        "raw",
        keyBytes,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );

      const isMs = serverTime > 1e12;
      const serverMs = serverTime ? (isMs ? serverTime : serverTime * 1000) : Date.now();
      const skewMs = serverMs - Date.now();

      agentState.signKey = { kid, cryptoKey, skewMs, isMs };
      return agentState.signKey;
    };
    return _agentSignKeyCoalescer
      ? _agentSignKeyCoalescer.run(force ? "force" : "cur", runFetch)
      : runFetch();
  }

  async function buildAgentSignedHeaders(method, pathAndQuery, forceRefreshKey = false) {
    const sk = await fetchAgentSignKey(forceRefreshKey);
    const u = new URL(pathAndQuery, AGENT_API_BASE);
    const nowMs = Date.now() + sk.skewMs;
    const ts = String(sk.isMs ? Math.round(nowMs) : Math.floor(nowMs / 1000));
    const upper = String(method || "GET").toUpperCase();
    const msg = `v1\n${upper}\n${u.pathname}${u.search}\n${ts}`;
    const sigBuf = await crypto.subtle.sign("HMAC", sk.cryptoKey, new TextEncoder().encode(msg));
    const sign = uint8ArrayToBase64Url(new Uint8Array(sigBuf));
    return {
      "x-application": "nTrade",
      "x-sign-kid": sk.kid,
      "x-sign-ts": ts,
      "x-sign": sign,
    };
  }

  async function agentSignedRequest(path, { method = "GET", body = null } = {}) {
    const url = new URL(path, AGENT_API_BASE).toString();
    const doCall = async (forceKey) => {
      const signHeaders = await buildAgentSignedHeaders(method, path, forceKey);
      return requestServiceJson(url, {
        method,
        headers: signHeaders,
        body,
        anonymous: false,
        withCredentials: true,
      });
    };

    try {
      return await doCall(false);
    } catch (err) {
      const msg = String(err?.message || "").toLowerCase();
      const code = String(err?.data?.code || err?.data?.error || "").toLowerCase();
      if (msg.includes("sign_invalid") || code.includes("sign_invalid") || err?.status === 401 && code.includes("sign")) {
        agentState.signKey = null;
        return await doCall(true);
      }
      throw err;
    }
  }

  async function refreshAgentAuthStatus() {
    agentState.authError = "";
    try {
      const meRes = await agentSignedRequest("/api/auth/me").catch(() => null);
      const userObj = meRes?.user || (meRes?.id || meRes?.username ? meRes : null);
      agentState.me = userObj;
      if (!userObj) {
        const cfg = await agentSignedRequest("/api/auth/config").catch(() => null);
        agentState.cauthTarget = cfg?.cauthTarget || cfg?.data?.cauthTarget || "";
      }
    } catch (err) {
      agentState.authError = err.message || "";
    }
  }

  let _activeAuthMessageHandler = null;
  let _activeAuthCloseTimer = 0;
  let _agAuthGen = 0;
  let _agMsgFetchSeq = 0;
  function cleanupAuthListener() {
    if (_activeAuthMessageHandler) {
      window.removeEventListener("message", _activeAuthMessageHandler);
      _activeAuthMessageHandler = null;
    }
    if (_activeAuthCloseTimer) {
      clearInterval(_activeAuthCloseTimer);
      _activeAuthCloseTimer = 0;
    }
  }

  function resetAgentSession() {
    _agAuthGen += 1;
    _agMsgFetchSeq += 1;
    cleanupAuthListener();
    agentState.me = null;
    agentState.signKey = null;
    agentState.cauthTarget = "";
    agentState.authBusy = false;
    agentState.authError = "";
    agentState.conversations = [];
    agentState.messages = [];
    agentState.messagesLoading = false;
    agentState.messagesError = "";
    agentState.activeConversationId = "";
    agentState.tradePopoverAgentId = "";
    renderAgentAuthStrip();
    renderAgentModalBody();
  }

  async function startNodeSeekCauthLogin() {
    if (agentState.authBusy) return;
    const authGen = _agAuthGen;
    agentState.authBusy = true;
    agentState.authError = "";
    renderAgentAuthStrip();

    try {
      if (!agentState.cauthTarget) {
        const cfg = await agentSignedRequest("/api/auth/config");
        if (authGen !== _agAuthGen) return;
        agentState.cauthTarget = cfg?.cauthTarget || cfg?.data?.cauthTarget || "";
      }
      if (authGen !== _agAuthGen) return;
      if (!agentState.cauthTarget) throw new Error("未获取到 NodeSeek 授权目标");

      const connectUrl = `https://www.nodeseek.com/connect?target=${encodeURIComponent(agentState.cauthTarget)}`;
      const popup = window.open(connectUrl, "nsc_agent_ns_connect", "width=520,height=640,menubar=no,toolbar=no,status=no");
      if (!popup) throw new Error("浏览器拦截了授权弹窗，请允许弹窗或使用网页登录");

      cleanupAuthListener();
      _activeAuthMessageHandler = async (e) => {
        if (authGen !== _agAuthGen) {
          cleanupAuthListener();
          return;
        }
        if (e.source !== popup) return;
        if (e.origin !== "https://www.nodeseek.com") return;
        if (!e.data || e.data.source !== "ns-connect") return;

        cleanupAuthListener();
        try { popup.close(); } catch (_) {}

        const payload = e.data.payload && typeof e.data.payload === "object" ? e.data.payload : e.data;
        const { data, wtf, sign } = payload || {};
        if (!data || !wtf || !sign) {
          if (authGen !== _agAuthGen) return;
          agentState.authError = "授权回调缺少必要参数";
          agentState.authBusy = false;
          renderAgentAuthStrip();
          return;
        }

        try {
          await agentSignedRequest("/api/auth/cauth", {
            method: "POST",
            body: { data, wtf, sign },
          });
          if (authGen !== _agAuthGen) return;
          await refreshAgentAuthStatus();
          if (authGen !== _agAuthGen) return;
          if (agentState.tab === "chat") await fetchAgentConversations();
        } catch (err) {
          if (authGen !== _agAuthGen) return;
          agentState.authError = err.message || "NodeSeek 授权登录失败";
        } finally {
          if (authGen === _agAuthGen) {
            agentState.authBusy = false;
            renderAgentModalBody();
          }
        }
      };
      window.addEventListener("message", _activeAuthMessageHandler);
      _activeAuthCloseTimer = setInterval(() => {
        if (authGen !== _agAuthGen) {
          cleanupAuthListener();
          return;
        }
        let isClosed = false;
        try {
          isClosed = Boolean(!popup || popup.closed);
        } catch (_) {
          isClosed = true;
        }
        if (isClosed) {
          cleanupAuthListener();
          if (agentState.authBusy) {
            agentState.authBusy = false;
            renderAgentAuthStrip();
          }
        }
      }, 400);
    } catch (err) {
      if (authGen !== _agAuthGen) return;
      agentState.authError = err.message || "启动授权失败";
      agentState.authBusy = false;
      renderAgentAuthStrip();
    }
  }

  async function fetchAgentList() {
    const tok = _agentListGuard ? _agentListGuard.next() : { seq: 0 };
    agentState.agentsLoading = true;
    agentState.agentsError = "";
    renderAgentModalBody();
    try {
      const res = await agentSignedRequest("/api/common/agents");
      if (_agentListGuard && !_agentListGuard.isCurrent(tok.seq)) return;
      const list = Array.isArray(res?.agents) ? res.agents : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      agentState.agents = list;
    } catch (err) {
      if (_agentListGuard && !_agentListGuard.isCurrent(tok.seq)) return;
      agentState.agentsError = err.message || "加载中介列表失败";
    } finally {
      if (!_agentListGuard || _agentListGuard.isCurrent(tok.seq)) {
        agentState.agentsLoading = false;
        renderAgentModalBody();
      }
    }
  }

  async function fetchAgentConversations() {
    const tok = _agentConvGuard ? _agentConvGuard.next() : { seq: 0 };
    agentState.conversationsLoading = true;
    agentState.conversationsError = "";
    renderAgentModalBody();
    try {
      const res = await agentSignedRequest("/api/common/conversations");
      if (_agentConvGuard && !_agentConvGuard.isCurrent(tok.seq)) return;
      const list = Array.isArray(res?.conversations) ? res.conversations : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      agentState.conversations = list;
      if (!agentState.activeConversationId && list.length > 0) {
        const firstId = String(list[0].id ?? list[0].conversation_id ?? "");
        if (firstId) {
          agentState.activeConversationId = firstId;
          fetchConversationMessages(firstId);
        }
      }
    } catch (err) {
      if (_agentConvGuard && !_agentConvGuard.isCurrent(tok.seq)) return;
      agentState.conversationsError = err.message || "加载会话列表失败";
    } finally {
      if (!_agentConvGuard || _agentConvGuard.isCurrent(tok.seq)) {
        agentState.conversationsLoading = false;
        renderAgentModalBody();
      }
    }
  }

  async function fetchConversationMessages(convId) {
    if (!convId) return;
    const seq = ++_agMsgFetchSeq;
    agentState.messagesLoading = true;
    agentState.messagesError = "";
    renderAgentModalBody();
    try {
      const res = await agentSignedRequest(`/api/common/conversations/${encodeURIComponent(String(convId))}/messages?limit=50`);
      if (seq !== _agMsgFetchSeq || String(agentState.activeConversationId) !== String(convId)) return;
      const list = Array.isArray(res?.messages) ? res.messages : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      agentState.messages = list;
    } catch (err) {
      if (seq !== _agMsgFetchSeq || String(agentState.activeConversationId) !== String(convId)) return;
      agentState.messagesError = err.message || "加载消息失败";
    } finally {
      if (seq === _agMsgFetchSeq) {
        agentState.messagesLoading = false;
        renderAgentModalBody();
        const msgBox = document.getElementById("nsc-ag-room-msgs");
        if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;
      }
    }
  }

  async function openPrivateChatWithAgent(agent) {
    if (!agentState.me) {
      agentState.authError = "请先点击上方「使用 NodeSeek 一键授权登录」后再发起私聊";
      renderAgentAuthStrip();
      return;
    }
    const aid = agent.id ?? agent.agent_id ?? agent.user_id;
    const run = async () => {
      try {
        if (agentState.conversations.length === 0) {
          const convRes = await agentSignedRequest("/api/common/conversations").catch(() => null);
          if (convRes) {
            agentState.conversations = Array.isArray(convRes?.conversations) ? convRes.conversations : Array.isArray(convRes?.data) ? convRes.data : Array.isArray(convRes) ? convRes : [];
          }
        }
        const existing = agentState.conversations.find((c) => {
          const type = String(c.type || c.kind || "").toLowerCase();
          const peerId = c.peer_id ?? c.agent_id ?? c.target_id;
          return (type === "private" || type === "dm" || !type) && String(peerId) === String(aid);
        });
        if (existing && (existing.id || existing.conversation_id)) {
          agentState.tab = "chat";
          agentState.activeConversationId = String(existing.id || existing.conversation_id);
          renderAgentModalBody();
          await fetchConversationMessages(agentState.activeConversationId);
          return;
        }

        const res = await agentSignedRequest("/api/common/private/requests", {
          method: "POST",
          body: { to_user_id: Number(aid) || aid },
        });
        const cid = res?.conversation_id ?? res?.conversation?.id ?? res?.room_id ?? res?.data?.conversation_id ?? res?.id;
        agentState.tab = "chat";
        if (cid) agentState.activeConversationId = String(cid);
        await fetchAgentConversations();
        if (cid) await fetchConversationMessages(String(cid));
      } catch (err) {
        agentState.agentsError = err.message || "发起私聊失败";
        renderAgentModalBody();
      }
    };
    if (_agentTradeLock) await _agentTradeLock.run(`dm:${aid}`, run);
    else await run();
  }

  async function createTradeGroupWithAgent(agent, role, title) {
    if (!agentState.me) {
      agentState.authError = "请先点击上方「使用 NodeSeek 一键授权登录」后再拉交易群";
      renderAgentAuthStrip();
      return;
    }
    const aid = agent.id ?? agent.agent_id ?? agent.user_id;
    const run = async () => {
      const res = await agentSignedRequest("/api/common/trades", {
        method: "POST",
        body: {
          role: role || "buyer",
          agent_user_id: Number(aid) || aid,
          ...(title ? { title } : {}),
        },
      });
      const cid =
        res?.conversation_id ??
        res?.room_id ??
        res?.trade?.conversation_id ??
        res?.data?.conversation_id ??
        res?.conversation?.id ??
        res?.id;
      const bd = document.getElementById("nsc-agent-backdrop");
      if (!bd || !bd.classList.contains("is-open")) return;
      agentState.tradePopoverAgentId = "";
      agentState.tab = "chat";
      if (cid) agentState.activeConversationId = String(cid);
      await fetchAgentConversations();
      if (cid) await fetchConversationMessages(String(cid));
    };
    if (_agentTradeLock) await _agentTradeLock.run(`trade:${aid}`, run);
    else await run();
  }

  function ensureAgentModal() {
    let bd = document.getElementById("nsc-agent-backdrop");
    if (bd) return bd;
    bd = document.createElement("div");
    bd.id = "nsc-agent-backdrop";
    bd.innerHTML = `
      <div class="nsc-ag-modal" role="dialog" aria-label="NodeSeek 中介系统">
        <div class="nsc-ag-modal-head">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span style="display:inline-flex;width:18px;height:18px;color:var(--nsc-accent);">${ICONS.shieldCheck}</span>
            <span style="font-size:14.5px;font-weight:700;">NodeSeek 中介交易系统</span>
            <div class="nsc-ns-switch" id="nsc-ag-tabs">
              <button type="button" class="nsc-ns-switch-item is-active" data-agtab="agents">在线中介</button>
              <button type="button" class="nsc-ns-switch-item" data-agtab="chat">轻量聊天</button>
              <button type="button" class="nsc-ns-switch-item" data-agtab="credit">信用查验</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <a class="nsc-mini-btn" href="${AGENT_WEB_BASE}/" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">完整网页版<span class="nsc-ext-ico">${ICONS.external}</span></a>
            <button type="button" class="nsc-mini-btn" id="nsc-ag-close" aria-label="关闭" style="padding:3px 9px;">${typeof ICONS !== "undefined" && ICONS.close ? ICONS.close : "✕"}</button>
          </div>
        </div>
        <div class="nsc-ag-subbar" id="nsc-ag-auth-strip"></div>
        <div class="nsc-ag-body" id="nsc-ag-body"></div>
      </div>
    `;
    document.body.appendChild(bd);

    const closeModal = () => {
      cleanupAuthListener();
      agentState.authBusy = false;
      renderAgentAuthStrip();
      bd.classList.remove("is-open");
    };
    bd._nscCloseModal = closeModal;
    bindBackdropSafeClose(bd, closeModal);
    bd.querySelector("#nsc-ag-close").addEventListener("click", closeModal);
    bd.querySelectorAll("[data-agtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.agtab || "agents";
        if (agentState.tab === next) return;
        agentState.tab = next;
        renderAgentModalBody();
        if (next === "agents" && agentState.agents.length === 0) fetchAgentList();
        if (next === "chat" && agentState.me && agentState.conversations.length === 0) fetchAgentConversations();
      });
    });

    return bd;
  }

  function renderAgentAuthStrip() {
    const strip = document.getElementById("nsc-ag-auth-strip");
    if (!strip) return;
    strip.innerHTML = "";

    if (agentState.me) {
      const uname = agentState.me.username || agentState.me.name || agentState.me.nickname || `UID #${agentState.me.id || ""}`;
      strip.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;">
          <span class="nsc-rs-pill is-in">已授权登录</span>
          <span style="font-weight:600;">${escHtml(uname)}</span>
          ${agentState.me.uid ? `<span style="color:var(--nsc-muted);">NS #${escHtml(agentState.me.uid)}</span>` : ""}
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="nsc-mini-btn" id="nsc-ag-recheck-auth">刷新登录态</button>
          <button type="button" class="nsc-mini-btn" id="nsc-ag-logout-btn" style="color:var(--nsc-danger, #ff3b30);">退出</button>
        </div>
      `;
      strip.querySelector("#nsc-ag-recheck-auth").addEventListener("click", async () => {
        await refreshAgentAuthStatus();
        renderAgentAuthStrip();
        renderAgentModalBody();
      });
      strip.querySelector("#nsc-ag-logout-btn").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          await agentSignedRequest("/api/auth/logout", { method: "POST" }).catch(() => null);
        } catch (_) {}
        agentState.me = null;
        agentState.signKey = "";
        agentState.conversations = [];
        agentState.messages = [];
        agentState.activeConversationId = "";
        renderAgentAuthStrip();
        renderAgentModalBody();
      });
      return;
    }

    strip.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
        <span class="nsc-rs-pill is-out">未登录中介系统</span>
        <span style="color:var(--nsc-muted);">浏览在线中介无需登录；私聊、拉交易群与查看消息需先授权</span>
        ${agentState.authError ? `<span style="color:var(--nsc-danger, #ff3b30);">${escHtml(agentState.authError)}</span>` : ""}
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button type="button" class="nsc-mac-btn primary" id="nsc-ag-cauth-btn" style="height:28px;font-size:12px;" ${agentState.authBusy ? "disabled" : ""}>${agentState.authBusy ? "等待授权中..." : "使用 NodeSeek 一键授权登录"}</button>
        <a class="nsc-mini-btn" href="${AGENT_WEB_BASE}/login" target="_blank" rel="noopener noreferrer" style="text-decoration:none;height:28px;display:inline-flex;align-items:center;">前往网页登录<span class="nsc-ext-ico">${ICONS.external}</span></a>
      </div>
    `;
    strip.querySelector("#nsc-ag-cauth-btn").addEventListener("click", startNodeSeekCauthLogin);
  }

  function getAgentStatusInfo(ag) {
    const raw = String(ag?.profile?.online_status || ag?.status || (ag?.online === true ? "online" : ag?.online === false ? "offline" : "")).toLowerCase();
    if (raw === "online" || raw === "available") return { key: "online", label: "在线", dot: "is-online" };
    if (raw === "busy" || raw === "away") return { key: "busy", label: "忙碌", dot: "is-busy" };
    return { key: "offline", label: "离线", dot: "is-offline" };
  }

  function renderAgentModalBody() {
    const bd = document.getElementById("nsc-agent-backdrop");
    if (!bd) return;
    bd.querySelectorAll("[data-agtab]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.agtab === agentState.tab);
    });
    const body = bd.querySelector("#nsc-ag-body");
    if (!body) return;

    if (agentState.tab === "agents") {
      renderAgentListTab(body);
    } else if (agentState.tab === "chat") {
      renderAgentChatTab(body);
    } else {
      renderAgentCreditTab(body);
    }
  }

  function renderAgentListTab(body) {
    let toolbar = body.querySelector("#nsc-ag-agents-bar");
    let gridHost = body.querySelector("#nsc-ag-agents-host");
    if (!toolbar || !gridHost) {
      body.innerHTML = `
        <div id="nsc-ag-agents-bar" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div class="nsc-ns-switch" id="nsc-ag-status-filter">
            <button type="button" class="nsc-ns-switch-item" data-st="all">全部</button>
            <button type="button" class="nsc-ns-switch-item" data-st="online">在线</button>
            <button type="button" class="nsc-ns-switch-item" data-st="busy">忙碌</button>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex:1;max-width:340px;">
            <input type="text" class="nsc-search-input" id="nsc-ag-search" autocomplete="off" data-lpignore="true" placeholder="搜索中介昵称、TG、介绍..." style="flex:1;height:28px;" />
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-ag-refresh-list" title="刷新中介列表" aria-label="刷新">${ICONS.refresh}</button>
          </div>
        </div>
        <div id="nsc-ag-agents-host"></div>
      `;
      toolbar = body.querySelector("#nsc-ag-agents-bar");
      gridHost = body.querySelector("#nsc-ag-agents-host");

      const searchEl = toolbar.querySelector("#nsc-ag-search");
      searchEl.value = agentState.agentsSearch;
      searchEl.addEventListener("input", () => {
        agentState.agentsSearch = searchEl.value;
        renderAgentCardsOnly(gridHost);
      });
      toolbar.querySelectorAll("[data-st]").forEach((btn) => {
        btn.addEventListener("click", () => {
          agentState.agentsFilter = btn.dataset.st || "all";
          renderAgentModalBody();
        });
      });
      toolbar.querySelector("#nsc-ag-refresh-list").addEventListener("click", fetchAgentList);
    }

    toolbar.querySelectorAll("[data-st]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.st === agentState.agentsFilter);
    });
    const refBtn = toolbar.querySelector("#nsc-ag-refresh-list");
    if (refBtn) {
      refBtn.classList.toggle("is-spinning", agentState.agentsLoading);
      refBtn.disabled = agentState.agentsLoading;
    }
    renderAgentCardsOnly(gridHost);
  }

  function renderAgentCardsOnly(gridHost) {
    if (!gridHost) return;
    gridHost.innerHTML = "";
    if (agentState.agentsLoading && agentState.agents.length === 0) {
      gridHost.innerHTML = `<div class="nsc-rs-empty">正在加载在线中介...</div>`;
      return;
    }
    if (agentState.agentsError) {
      gridHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(agentState.agentsError)}</div>`;
      return;
    }

    const kw = agentState.agentsSearch.trim().toLowerCase();
    const filtered = agentState.agents.filter((ag) => {
      const st = getAgentStatusInfo(ag);
      if (agentState.agentsFilter !== "all" && st.key !== agentState.agentsFilter) return false;
      if (kw) {
        const hay = `${ag.username || ""} ${ag.name || ""} ${ag.nickname || ""} ${ag.tg || ag.telegram || ""} ${ag.bio || ag.description || ""}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      gridHost.innerHTML = `<div class="nsc-rs-empty">暂无符合条件的中介</div>`;
      return;
    }

    const grid = document.createElement("div");
    grid.className = "nsc-ag-grid";

    filtered.forEach((ag) => {
      const aid = String(ag.id ?? ag.agent_id ?? ag.user_id ?? "");
      const st = getAgentStatusInfo(ag);
      const prof = ag.profile && typeof ag.profile === "object" ? ag.profile : {};
      const rep = ag.reputation && typeof ag.reputation === "object" ? ag.reputation : {};
      const name = ag.nickname || ag.name || ag.username || `中介 #${aid}`;
      const avatar = resolveServiceHttpUrl(ag.avatar || ag.avatar_url || "");
      const completed = ag.completed ?? ag.completed_count ?? ag.trade_count ?? 0;
      const rating = rep.reviews ? `${Number(rep.score || 0).toFixed(1)}星(${rep.reviews})` : (ag.rating ?? ag.score ?? "--");
      const rawCancel = rep.agent?.cancel_rate ?? ag.cancel_rate;
      const cancelRate = rawCancel !== undefined && rawCancel !== null ? `${Math.round(Number(rawCancel) * 100)}%` : "--";
      const rawResp = rep.agent?.response_seconds ?? ag.response_time;
      const respTime = typeof rawResp === "number" ? (rawResp < 60 ? `${rawResp}秒` : `${Math.round(rawResp / 60)}分钟`) : (rawResp || "--");
      const onlineHours = (prof.online_from && prof.online_to) ? `${prof.online_from}–${prof.online_to}` : (ag.online_hours || "未填写");
      const feeParts = [];
      if (prof.fee_rate != null) feeParts.push(`${Number(prof.fee_rate)}%`);
      if (prof.fee_min != null) feeParts.push(`低${prof.fee_min}`);
      if (prof.fee_cap != null) feeParts.push(`顶${prof.fee_cap}`);
      const feeRate = feeParts.length ? feeParts.join("/") : (ag.fee_rate ?? "未填写");
      const tgRaw = String(ag.telegram_username ? `@${ag.telegram_username}` : (prof.telegram || ag.tg || "")).trim();
      const tgClean = tgRaw.replace(/^@+/, "").replace(/^https?:\/\/t\.me\//i, "");
      const tgHtml = tgClean && tgClean !== "--"
        ? `<a href="https://t.me/${encodeURIComponent(tgClean)}" target="_blank" rel="noopener noreferrer" style="color:var(--nsc-accent);font-weight:600;text-decoration:none;display:inline-flex;align-items:center;" title="点击打开 Telegram 对话">@${escHtml(tgClean)}<span class="nsc-ext-ico">${ICONS.external}</span></a>`
        : `<strong>--</strong>`;

      const card = document.createElement("div");
      card.className = "nsc-ag-card";
      card.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          <div class="nsc-ag-avatar-wrap">
            ${avatar ? `<img class="nsc-ag-avatar" src="${escHtml(avatar)}" alt="" />` : `<div class="nsc-ag-avatar">${escHtml(name.slice(0, 1).toUpperCase())}</div>`}
            <span class="nsc-ag-dot ${st.dot}" title="${escHtml(st.label)}"></span>
          </div>
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(name)}</span>
              <span class="nsc-badge-read">${escHtml(st.label)}</span>
            </div>
            <div style="font-size:11px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${ag.username && ag.username !== name ? `@${escHtml(ag.username)} · ` : ""}完成 ${escHtml(String(completed))} 单
            </div>
          </div>
        </div>
        <div class="nsc-ag-stats">
          <div>评分: <strong>${escHtml(String(rating))}</strong></div>
          <div>取消率: <strong>${escHtml(String(cancelRate))}</strong></div>
          <div>响应: <strong>${escHtml(String(respTime))}</strong></div>
          <div>费率: <strong>${escHtml(String(feeRate))}</strong></div>
          <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">在线: <strong>${escHtml(String(onlineHours))}</strong></div>
          <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">TG: ${tgHtml}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="nsc-mini-btn nsc-ag-pm-btn" style="flex:1;height:28px;">私聊</button>
          <button type="button" class="nsc-mac-btn primary nsc-ag-trade-btn" style="flex:1;height:28px;font-size:12px;">拉交易群</button>
        </div>
        <div class="nsc-ag-trade-pop" style="display:${agentState.tradePopoverAgentId === aid ? "flex" : "none"};flex-direction:column;gap:6px;padding:8px;border-radius:8px;background:var(--nsc-hover);border:1px solid var(--nsc-border);">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:11px;font-weight:600;">我的身份:</span>
            <select class="nsc-sm-select nsc-ag-role-sel" style="height:26px;font-size:11.5px;">
              <option value="buyer">买家</option>
              <option value="seller">卖家</option>
            </select>
          </div>
          <input type="text" class="nsc-search-input nsc-ag-trade-title" autocomplete="off" data-lpignore="true" placeholder="交易标题（可选，如 某鸡交易）" style="height:26px;font-size:11.5px;" />
          <div style="display:flex;justify-content:flex-end;gap:5px;">
            <button type="button" class="nsc-mini-btn nsc-ag-trade-cancel">取消</button>
            <button type="button" class="nsc-mac-btn primary nsc-ag-trade-confirm" style="height:25px;font-size:11.5px;padding:0 10px;">创建并进群</button>
          </div>
        </div>
      `;

      card.querySelector(".nsc-ag-pm-btn").addEventListener("click", () => openPrivateChatWithAgent(ag));
      card.querySelector(".nsc-ag-trade-btn").addEventListener("click", () => {
        agentState.tradePopoverAgentId = agentState.tradePopoverAgentId === aid ? "" : aid;
        renderAgentCardsOnly(gridHost);
      });
      card.querySelector(".nsc-ag-trade-cancel").addEventListener("click", () => {
        agentState.tradePopoverAgentId = "";
        renderAgentCardsOnly(gridHost);
      });
      card.querySelector(".nsc-ag-trade-confirm").addEventListener("click", async () => {
        const role = card.querySelector(".nsc-ag-role-sel").value || "buyer";
        const title = card.querySelector(".nsc-ag-trade-title").value.trim();
        try {
          await createTradeGroupWithAgent(ag, role, title);
        } catch (err) {
          agentState.agentsError = err.message || "创建交易群失败";
          renderAgentModalBody();
        }
      });

      grid.appendChild(card);
    });

    gridHost.appendChild(grid);
  }

  function renderAgentChatTab(body) {
    if (!agentState.me) {
      body.innerHTML = `
        <div class="nsc-rs-empty" style="margin:auto;max-width:420px;">
          <div style="font-size:13px;font-weight:700;color:var(--nsc-text);">登录后查看会话与发送消息</div>
          <div>请点击上方「使用 NodeSeek 一键授权登录」完成授权。</div>
          <button type="button" class="nsc-mac-btn primary" id="nsc-ag-chat-login">立即授权登录</button>
        </div>
      `;
      body.querySelector("#nsc-ag-chat-login").addEventListener("click", startNodeSeekCauthLogin);
      return;
    }

    body.innerHTML = `
      <div class="nsc-ag-chat-layout">
        <div class="nsc-ag-conv-list" id="nsc-ag-conv-list">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:4px 4px 6px;border-bottom:1px solid var(--nsc-border);margin-bottom:2px;">
            <span style="font-size:12px;font-weight:700;">会话列表</span>
            <button type="button" class="nsc-icon-refresh-btn${agentState.conversationsLoading ? " is-spinning" : ""}" id="nsc-ag-conv-ref" title="刷新会话" aria-label="刷新">${ICONS.refresh}</button>
          </div>
          <div id="nsc-ag-conv-items" style="display:flex;flex-direction:column;gap:4px;"></div>
        </div>
        <div class="nsc-ag-room" id="nsc-ag-room"></div>
      </div>
    `;

    body.querySelector("#nsc-ag-conv-ref").addEventListener("click", fetchAgentConversations);
    const convItemsHost = body.querySelector("#nsc-ag-conv-items");
    if (agentState.conversationsLoading && agentState.conversations.length === 0) {
      convItemsHost.innerHTML = `<div style="padding:14px;text-align:center;font-size:11.5px;color:var(--nsc-muted);">加载会话中...</div>`;
    } else if (agentState.conversationsError) {
      convItemsHost.innerHTML = `<div style="padding:14px;text-align:center;font-size:11.5px;color:var(--nsc-danger, #ff3b30);">${escHtml(agentState.conversationsError)}</div>`;
    } else if (agentState.conversations.length === 0) {
      convItemsHost.innerHTML = `<div style="padding:14px;text-align:center;font-size:11.5px;color:var(--nsc-muted);">暂无会话</div>`;
    } else {
      agentState.conversations.forEach((c) => {
        const cid = String(c.id ?? c.conversation_id ?? "");
        const title = c.title || c.name || c.peer_name || c.agent_name || `会话 #${cid}`;
        const lastMsg = c.last_message?.content || c.last_message_text || c.last_content || "";
        const item = document.createElement("div");
        item.className = `nsc-ag-conv-item${cid === agentState.activeConversationId ? " is-active" : ""}`;
        item.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
            <span style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(title)}</span>
            ${c.unread_count > 0 ? `<span class="nsc-rs-pill is-in" style="padding:0 5px;">${Number(c.unread_count)}</span>` : ""}
          </div>
          ${lastMsg ? `<div style="font-size:10.5px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(String(lastMsg))}</div>` : ""}
        `;
        item.addEventListener("click", () => {
          agentState.activeConversationId = cid;
          agentState.messages = [];
          fetchConversationMessages(cid);
        });
        convItemsHost.appendChild(item);
      });
    }

    const roomEl = body.querySelector("#nsc-ag-room");
    const activeConv = agentState.conversations.find((c) => String(c.id ?? c.conversation_id ?? "") === agentState.activeConversationId);
    if (!agentState.activeConversationId) {
      roomEl.innerHTML = `<div class="nsc-rs-empty" style="margin:auto;">请从左侧选择一个会话，或在「在线中介」发起私聊 / 拉交易群</div>`;
      return;
    }

    const roomTitle = activeConv ? (activeConv.title || activeConv.name || activeConv.peer_name || `房间 #${agentState.activeConversationId}`) : `房间 #${agentState.activeConversationId}`;
    roomEl.innerHTML = `
      <div class="nsc-ag-room-head">
        <div style="min-width:0;">
          <div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(roomTitle)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex:0 0 auto;">
          <button type="button" class="nsc-icon-refresh-btn${agentState.messagesLoading ? " is-spinning" : ""}" id="nsc-ag-msg-ref" title="刷新消息" aria-label="刷新">${ICONS.refresh}</button>
          <a class="nsc-mini-btn" href="${AGENT_WEB_BASE}/chat/room/${encodeURIComponent(agentState.activeConversationId)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">完整版<span class="nsc-ext-ico">${ICONS.external}</span></a>
        </div>
      </div>
      <div class="nsc-ag-room-msgs" id="nsc-ag-room-msgs"></div>
      <div class="nsc-ag-composer">
        <textarea id="nsc-ag-msg-input" placeholder="输入消息内容，Ctrl+Enter 发送..."></textarea>
        <button type="button" class="nsc-mac-btn primary" id="nsc-ag-msg-send" style="height:34px;" ${agentState.sendingMsg ? "disabled" : ""}>${agentState.sendingMsg ? "发送中" : "发送"}</button>
      </div>
    `;

    roomEl.querySelector("#nsc-ag-msg-ref").addEventListener("click", () => fetchConversationMessages(agentState.activeConversationId));
    const msgsHost = roomEl.querySelector("#nsc-ag-room-msgs");
    if (agentState.messagesLoading && agentState.messages.length === 0) {
      msgsHost.innerHTML = `<div class="nsc-rs-empty">加载消息中...</div>`;
    } else if (agentState.messagesError) {
      msgsHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(agentState.messagesError)}</div>`;
    } else if (agentState.messages.length === 0) {
      msgsHost.innerHTML = `<div class="nsc-rs-empty">暂无聊天记录</div>`;
    } else {
      const myId = String(agentState.me?.id ?? "");
      const myName = String(agentState.me?.username ?? "");
      agentState.messages.forEach((m) => {
        const isSys = m.type === "system" || m.is_system === true;
        const senderId = String(m.sender_id ?? m.user_id ?? "");
        const senderName = m.sender_name || m.sender?.username || m.username || "";
        const isSelf = !isSys && (m.is_self === true || (myId && senderId === myId) || (myName && senderName === myName));

        const row = document.createElement("div");
        row.className = `nsc-ag-msg${isSys ? " is-sys" : isSelf ? " is-self" : ""}`;
        const timeText = formatTs(m.created_at || m.ts);
        row.innerHTML = `
          ${!isSys ? `<div style="font-size:10.5px;color:var(--nsc-muted);padding:0 4px;">${escHtml(senderName || (isSelf ? "我" : "对方"))}${timeText ? ` · ${escHtml(timeText)}` : ""}</div>` : ""}
          <div class="nsc-ag-bubble">${escHtml(m.content || m.text || m.message || "")}</div>
        `;
        msgsHost.appendChild(row);
      });
    }

    const inputEl = roomEl.querySelector("#nsc-ag-msg-input");
    const sendBtn = roomEl.querySelector("#nsc-ag-msg-send");
    const doSend = async () => {
      const text = inputEl.value.trim();
      const targetConvId = agentState.activeConversationId;
      if (!text || !targetConvId || agentState.sendingMsg) return;
      agentState.sendingMsg = true;
      agentState.messagesError = "";
      sendBtn.disabled = true;
      sendBtn.textContent = "发送中";
      try {
        await agentSignedRequest(`/api/common/conversations/${encodeURIComponent(targetConvId)}/messages`, {
          method: "POST",
          body: { content: text },
        });
        inputEl.value = "";
        agentState.sendingMsg = false;
        await fetchConversationMessages(targetConvId);
      } catch (err) {
        agentState.sendingMsg = false;
        agentState.messagesError = err.message || "发送失败";
        renderAgentModalBody();
      } finally {
        agentState.sendingMsg = false;
        if (sendBtn && sendBtn.isConnected) {
          sendBtn.disabled = false;
          sendBtn.textContent = "发送";
        }
      }
    };
    sendBtn.addEventListener("click", doSend);
    inputEl.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        doSend();
      }
    });
  }

  function renderAgentCreditTab(body) {
    let topBar = body.querySelector("#nsc-ag-credit-bar");
    let resHost = body.querySelector("#nsc-ag-credit-host");
    if (!topBar || !resHost) {
      body.innerHTML = `
        <div id="nsc-ag-credit-bar" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="text" class="nsc-search-input" id="nsc-ag-credit-input" autocomplete="off" data-lpignore="true" placeholder="输入用户名、UID、TG 或账号信息进行查验..." style="flex:1;min-width:220px;height:30px;" />
          <button type="button" class="nsc-mac-btn primary" id="nsc-ag-credit-search" style="height:30px;">用户信用检索</button>
          <button type="button" class="nsc-mini-btn" id="nsc-ag-risk-btn" style="height:30px;">风险核验</button>
        </div>
        <div id="nsc-ag-credit-host" style="display:flex;flex-direction:column;gap:10px;"></div>
      `;
      topBar = body.querySelector("#nsc-ag-credit-bar");
      resHost = body.querySelector("#nsc-ag-credit-host");

      const inp = topBar.querySelector("#nsc-ag-credit-input");
      inp.value = agentState.creditQuery;
      inp.addEventListener("input", () => {
        agentState.creditQuery = inp.value;
      });
      const doSearchUsers = async () => {
        const q = inp.value.trim();
        if (!q) return;
        const tok = _agentCreditGuard ? _agentCreditGuard.next() : { seq: 0 };
        agentState.creditLoading = true;
        agentState.creditError = "";
        agentState.creditDetail = null;
        renderCreditResultOnly(resHost);
        try {
          const [uRes, rRes] = await Promise.all([
            agentSignedRequest(`/api/common/users/search?q=${encodeURIComponent(q)}`),
            agentSignedRequest(`/api/common/risk/check?value=${encodeURIComponent(q)}`).catch(() => null),
          ]);
          if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
          agentState.creditUsers = Array.isArray(uRes?.users) ? uRes.users : Array.isArray(uRes?.data) ? uRes.data : Array.isArray(uRes) ? uRes : [];
          agentState.riskResult = rRes;
        } catch (err) {
          if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
          agentState.creditError = err.message || "查询失败";
        } finally {
          if (!_agentCreditGuard || _agentCreditGuard.isCurrent(tok.seq)) {
            agentState.creditLoading = false;
            renderCreditResultOnly(resHost);
          }
        }
      };
      const doRiskOnly = async () => {
        const q = inp.value.trim();
        if (!q) return;
        const tok = _agentCreditGuard ? _agentCreditGuard.next() : { seq: 0 };
        agentState.creditLoading = true;
        agentState.creditError = "";
        renderCreditResultOnly(resHost);
        try {
          const rRes = await agentSignedRequest(`/api/common/risk/check?value=${encodeURIComponent(q)}`);
          if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
          agentState.riskResult = rRes;
        } catch (err) {
          if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
          agentState.creditError = err.message || "风险核验失败";
        } finally {
          if (!_agentCreditGuard || _agentCreditGuard.isCurrent(tok.seq)) {
            agentState.creditLoading = false;
            renderCreditResultOnly(resHost);
          }
        }
      };
      topBar.querySelector("#nsc-ag-credit-search").addEventListener("click", doSearchUsers);
      topBar.querySelector("#nsc-ag-risk-btn").addEventListener("click", doRiskOnly);
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSearchUsers();
        }
      });
    }
    renderCreditResultOnly(resHost);
  }

  async function loadCreditUserDetail(uid, resHost) {
    const tok = _agentCreditGuard ? _agentCreditGuard.next() : { seq: 0 };
    agentState.creditLoading = true;
    agentState.creditError = "";
    renderCreditResultOnly(resHost);
    try {
      const res = await agentSignedRequest(`/api/common/users/${encodeURIComponent(String(uid))}`);
      if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
      agentState.creditDetail = res?.user || res?.data || res;
    } catch (err) {
      if (_agentCreditGuard && !_agentCreditGuard.isCurrent(tok.seq)) return;
      agentState.creditError = err.message || "获取用户信用详情失败";
    } finally {
      if (!_agentCreditGuard || _agentCreditGuard.isCurrent(tok.seq)) {
        agentState.creditLoading = false;
        renderCreditResultOnly(resHost);
      }
    }
  }

  function renderCreditResultOnly(resHost) {
    if (!resHost) return;
    resHost.innerHTML = "";
    if (agentState.creditLoading) {
      resHost.innerHTML = `<div class="nsc-rs-empty">正在查询信用与风控档案...</div>`;
      return;
    }
    if (agentState.creditError) {
      resHost.innerHTML = `<div class="nsc-rs-empty" style="color:var(--nsc-danger, #ff3b30);">${escHtml(agentState.creditError)}</div>`;
      return;
    }

    if (agentState.riskResult) {
      const rr = agentState.riskResult?.data || agentState.riskResult;
      const risky = Boolean(rr.hit || rr.risky || rr.is_risk || rr.matched || (rr.level && rr.level !== "safe" && rr.level !== "low" && rr.level !== "none") || (Array.isArray(rr.records) && rr.records.length > 0));
      const box = document.createElement("div");
      box.className = "nsc-ag-card";
      box.style.borderColor = risky ? "rgba(255,59,48,0.45)" : "rgba(52,199,89,0.4)";
      box.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:13px;font-weight:700;">风险核验结果</span>
          <span class="nsc-rs-pill ${risky ? "is-pre" : "is-in"}">${risky ? escHtml(rr.kind_label || rr.level || "存在风险提示") : "未发现风险记录"}</span>
        </div>
        ${rr.reason || rr.message || rr.summary || rr.created_at ? `<div style="font-size:12px;color:var(--nsc-muted);">${escHtml(rr.reason || rr.message || rr.summary || (rr.created_at ? `记录时间: ${formatTs(rr.created_at)}` : ""))}</div>` : ""}
      `;
      resHost.appendChild(box);
    }

    if (agentState.creditDetail) {
      const rawD = agentState.creditDetail;
      const u = rawD.user || rawD;
      const st = rawD.stats || rawD;
      const rep = rawD.reputation || rawD;
      const risk = rawD.risk || {};
      const box = document.createElement("div");
      box.className = "nsc-ag-card";
      box.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:14px;font-weight:700;">${escHtml(u.nickname || u.username || u.name || `用户 #${u.id || ""}`)}</div>
          <button type="button" class="nsc-mini-btn" id="nsc-ag-credit-back"><span class="nsc-btn-ico">${typeof ICONS !== "undefined" && ICONS.arrowLeft ? ICONS.arrowLeft : "←"}</span><span>返回列表</span></button>
        </div>
        ${risk.flagged ? `<div style="font-size:12px;color:var(--nsc-danger, #ff3b30);font-weight:600;">⚠ 风险用户：${escHtml(risk.reason || "交易前请咨询中介")}</div>` : ""}
        <div class="nsc-ag-stats">
          <div>完成交易: <strong>${escHtml(String(st.trades ?? st.completed_count ?? 0))} 场</strong></div>
          <div>累计金额: <strong>${escHtml(String(st.amount ?? "--"))}</strong></div>
          <div>交易评分: <strong>${escHtml(rep.reviews ? `${Number(rep.score || 0).toFixed(1)}星(${rep.reviews})` : (rep.score ?? "--"))}</strong></div>
          <div>用户评价: <strong>${escHtml(rep.user_reviews ? `${Number(rep.user_score || 0).toFixed(1)}星(${rep.user_reviews})` : "--")}</strong></div>
        </div>
        ${u.bio || u.remark ? `<div style="font-size:12px;color:var(--nsc-muted);">${escHtml(u.bio || u.remark)}</div>` : ""}
      `;
      box.querySelector("#nsc-ag-credit-back").addEventListener("click", () => {
        agentState.creditDetail = null;
        renderCreditResultOnly(resHost);
      });
      resHost.appendChild(box);
      return;
    }

    if (agentState.creditUsers.length === 0 && !agentState.riskResult) {
      resHost.innerHTML = `<div class="nsc-rs-empty">输入交易对象用户名、NS UID 或 TG 句柄，即可检索信用档案与风险记录</div>`;
      return;
    }

    if (agentState.creditUsers.length > 0) {
      const grid = document.createElement("div");
      grid.className = "nsc-ag-grid";
      agentState.creditUsers.forEach((u) => {
        const uid = u.id ?? u.user_id;
        const card = document.createElement("div");
        card.className = "nsc-ag-card";
        card.style.cursor = "pointer";
        card.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:13px;font-weight:700;">${escHtml(u.nickname || u.username || u.name || `用户 #${uid}`)}</span>
            <span class="nsc-badge-read">查看详情</span>
          </div>
          <div style="font-size:11.5px;color:var(--nsc-muted);">
            完成 ${escHtml(String(u.completed_count ?? u.trade_count ?? 0))} 单 · 评分 ${escHtml(String(u.rating ?? u.score ?? "--"))}
          </div>
        `;
        card.addEventListener("click", () => {
          if (uid) loadCreditUserDetail(uid, resHost);
        });
        grid.appendChild(card);
      });
      resHost.appendChild(grid);
    }
  }

  async function openAgentModal(initialTab = "agents") {
    ensureServicesStyles();
    if (initialTab === "agents" || initialTab === "chat" || initialTab === "credit") {
      agentState.tab = initialTab;
    }
    const bd = ensureAgentModal();
    bd.classList.add("is-open");
    renderAgentAuthStrip();
    renderAgentModalBody();

    await refreshAgentAuthStatus();
    if (!bd.classList.contains("is-open")) return;
    renderAgentAuthStrip();

    if (agentState.tab === "agents") {
      await fetchAgentList();
    } else if (agentState.tab === "chat" && agentState.me) {
      await fetchAgentConversations();
    } else {
      renderAgentModalBody();
    }
  }

  window.nscRenderRestockMonitor = renderRestockMonitor;
  window.nscRenderSeekMailPanel = renderSeekMailPanel;
  window.nscOpenAgentModal = openAgentModal;
  window.nscCloseRestockStream = closeRestockStream;
  window.nscResetAgentSession = resetAgentSession;
  if (typeof state === "object" && state) {
    state._closeRestockStream = closeRestockStream;
    state._resetAgentSession = resetAgentSession;
  }
  function resetSeekMailSession() {
    state.seekMailKey = "";
    _seekMailKeyUid = "";
    const mailBd = typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-mail-detail-backdrop")
      : null;
    if (mailBd) {
      if (typeof mailBd._nscCloseModal === "function") mailBd._nscCloseModal();
      else if (mailBd.classList) mailBd.classList.remove("is-open");
    }
    seekMailState.mailboxes = [];
    seekMailState.selectedMailboxId = "";
    seekMailState.mails = [];
    seekMailState.search = "";
    seekMailState.unreadOnly = false;
    seekMailState.loading = false;
    seekMailState.error = "";
    seekMailState.showSettings = false;
    seekMailState.showCreatePopover = false;
    seekMailState.createAddress = "";
    seekMailState.createBusy = false;
    seekMailState.detailMail = null;
    seekMailState.detailViewMode = "html";
    seekMailState.detailLoading = false;
    seekMailState.detailError = "";
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("right-services", () => {
      if (_restockMerchantsGuard) _restockMerchantsGuard.abort();
      if (_restockEventsGuard) _restockEventsGuard.abort();
      if (_agentListGuard) _agentListGuard.abort();
      if (_agentConvGuard) _agentConvGuard.abort();
      if (_seekMailListGuard) _seekMailListGuard.abort();
      if (_mailDetailGuard) _mailDetailGuard.abort();
      if (_agentCreditGuard) _agentCreditGuard.abort();
      resetSeekMailSession();
      resetAgentSession();
      closeRestockStream();
    });
  }
})();
