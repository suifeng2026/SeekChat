  function safeSetLs(key, val) {
    try {
      localStorage.setItem(key, String(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeRemoveLs(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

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
      return safeSetLs(key, JSON.stringify(val));
    } catch (_) {
      return false;
    }
  }

  const _secureMemStore = new Map();

  function secureGet(key, fallback = "") {
    const k = String(key || "");
    if (!k) return fallback;
    try {
      if (typeof GM_getValue === "function") {
        const val = GM_getValue(k, undefined);
        if (val !== undefined && val !== null) return val;
      }
    } catch (_) {}
    if (_secureMemStore.has(k)) return _secureMemStore.get(k);
    return fallback;
  }

  function secureSet(key, val) {
    const k = String(key || "");
    if (!k) return false;
    _secureMemStore.set(k, val);
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(k, val);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function secureDelete(key) {
    const k = String(key || "");
    if (!k) return false;
    _secureMemStore.delete(k);
    try {
      if (typeof GM_deleteValue === "function") {
        GM_deleteValue(k);
        return true;
      }
    } catch (_) {}
    return false;
  }

  let _secureHydrated = false;
  function hydrateSecureStorage(force = false) {
    if (_secureHydrated && !force) return;
    _secureHydrated = true;
    const readLegacyLs = (key) => {
      try {
        return localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    };

    let mailKey = String(secureGet(LS.SEEK_MAIL_KEY, "") || "");
    const legacyMailKey = readLegacyLs(LS.SEEK_MAIL_KEY);
    if (legacyMailKey !== null) {
      const cleanMail = String(legacyMailKey || "").trim();
      if (cleanMail && !mailKey) {
        mailKey = cleanMail;
        secureSet(LS.SEEK_MAIL_KEY, cleanMail);
      }
      safeRemoveLs(LS.SEEK_MAIL_KEY);
    }
    state.seekMailKey = mailKey;

    let niKey = String(secureGet("nsc_nodeimage_api_key", "") || "");
    const legacyNiKey = readLegacyLs("nsc_nodeimage_api_key");
    if (legacyNiKey !== null) {
      const cleanNi = String(legacyNiKey || "").trim();
      if (cleanNi && !niKey) {
        niKey = cleanNi;
        secureSet("nsc_nodeimage_api_key", cleanNi);
      }
      safeRemoveLs("nsc_nodeimage_api_key");
    }

    let plugins = secureGet(LS.USER_PLUGINS, null);
    if (typeof plugins === "string") {
      try { plugins = JSON.parse(plugins); } catch (_) { plugins = null; }
    }
    if (!Array.isArray(plugins)) plugins = [];
    // 安全边界：严禁从站内可写的 localStorage 自动提权迁移可执行 JS 插件至 GM_setValue
    if (readLegacyLs(LS.USER_PLUGINS) !== null) {
      safeRemoveLs(LS.USER_PLUGINS);
    }
    state.userPlugins = plugins;
  }
  hydrateSecureStorage();

  const _CTRL_RANGE = `${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}`;
  const _SVG_CTRL_RANGE = `${String.fromCharCode(0)}-${String.fromCharCode(8)}${String.fromCharCode(11)}${String.fromCharCode(12)}${String.fromCharCode(14)}-${String.fromCharCode(31)}${String.fromCharCode(127)}`;
  const _CTRL_CHARS_RE = new RegExp(`[${_CTRL_RANGE}]+`, "g");
  const _SVG_CTRL_CHARS_RE = new RegExp(`[${_SVG_CTRL_RANGE}]+`, "g");

  function safeJsonParse(text, fallback = null) {
    if (typeof text !== "string" || !text.trim()) return fallback;
    try {
      return JSON.parse(text);
    } catch (_) {
      return fallback;
    }
  }

  function safeUrl(raw, allowRelative = false) {
    const s = String(raw || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!s) return "";
    if (/^(?:javascript|data|vbscript|file|blob):/i.test(s)) return "";
    if (s.startsWith("//") || s.startsWith("/\\")) return "";
    if (allowRelative && s.startsWith("/")) {
      const origin = typeof location !== "undefined" && location?.origin && location.origin !== "null"
        ? location.origin
        : "https://www.nodeseek.com";
      try {
        const u = new URL(s, origin);
        if (u.origin === origin) return `${u.pathname}${u.search}${u.hash}`;
      } catch (_) {
        return "";
      }
      return "";
    }
    try {
      const u = new URL(s);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.toString();
    } catch (_) {
      return "";
    }
  }

  function parseNodeSeekUrl(rawHref) {
    const raw = String(rawHref || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!raw || /^(?:javascript|data|vbscript|file|blob):/i.test(raw) || raw.startsWith("//") || raw.startsWith("/\\")) {
      return null;
    }
    const baseOrigin = (typeof location !== "undefined" && location?.origin && location.origin !== "null")
      ? location.origin
      : "https://www.nodeseek.com";
    let url;
    try {
      url = new URL(raw, baseOrigin);
    } catch (_) {
      return null;
    }
    const isNodeSeekHost = url.origin === baseOrigin || /^https?:\/\/(?:www\.)?nodeseek\.com$/i.test(url.origin);
    if (!isNodeSeekHost) return null;
    const postMatch = url.pathname.match(/^\/post-(\d+)(?:-(\d+))?$/);
    const spaceMatch = url.pathname.match(/^\/space\/(\d+)\/?$/);
    const floorMatch = url.hash ? url.hash.match(/^#(-?\d+)$/) : null;
    const isJump = url.pathname === "/jump" || url.pathname.startsWith("/jump/");
    const isStaticOrDownload = /\.(?:zip|tar|gz|7z|rar|exe|dmg|apk|iso|pdf|png|jpe?g|gif|webp|svg|ico|mp4|webm|mp3|wav|json|xml|txt|csv)$/i.test(url.pathname);
    return {
      url,
      pathname: url.pathname,
      search: url.search,
      searchParams: url.searchParams,
      hash: url.hash,
      isJump,
      isStaticOrDownload,
      isInternalSpa: !isJump && !isStaticOrDownload,
      postId: postMatch ? postMatch[1] : "",
      targetPage: postMatch && postMatch[2] ? Number(postMatch[2]) : 0,
      spaceUid: spaceMatch ? spaceMatch[1] : "",
      memberName: url.pathname === "/member" ? (url.searchParams.get("t") || "").trim() : "",
      floorRef: floorMatch ? floorMatch[1] : "",
    };
  }

  function sanitizeExternalHttpUrl(rawUrl, allowRelative = false) {
    const raw = String(rawUrl || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!raw) return "";
    if (/^(?:javascript|data|vbscript|file|blob):/i.test(raw)) return "";
    if (raw.startsWith("//") || raw.startsWith("/\\")) return "";
    if (allowRelative && raw.startsWith("/")) {
      try {
        const relUrl = new URL(raw, location.origin);
        if (relUrl.origin === location.origin) return raw;
      } catch (_) {}
      return "";
    }
    const deduped = raw.replace(/^(?:https?:\/\/)+/i, (matched) => {
      const m = matched.match(/(https?:\/\/)$/i);
      return m ? m[1].toLowerCase() : "https://";
    });
    const withProto = /^https?:\/\//i.test(deduped) ? deduped : `https://${deduped}`;
    try {
      const u = new URL(withProto);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      if (!u.hostname || (!u.hostname.includes(".") && u.hostname !== "localhost")) return "";
      return u.toString();
    } catch (_) {
      return "";
    }
  }

  // Parse one pasted link, leaving protocol and destination rules to its consumer.
  function parseSingleMarkdownLink(text) {
    const match = /^\[([^\[\]\r\n]*)\]\(([^\s<>\\]+)\)$/.exec(text);
    if (!match || match[0] !== text || /\]\(/.test(match[2])) return null;
    let depth = 0;
    for (const ch of match[2]) {
      if (ch === "(") depth++;
      else if (ch === ")" && --depth < 0) return null;
    }
    return depth === 0 ? { title: match[1].trim(), url: match[2] } : null;
  }

  function syncBrowserUrl(targetPath, { replace = false } = {}) {
    try {
      if (typeof history === "undefined" || typeof location === "undefined") return false;
      const u = new URL(String(targetPath || "/"), location.origin);
      if (u.origin !== location.origin) return false;
      const next = `${u.pathname}${u.search}${u.hash}`;
      const cur = `${location.pathname}${location.search}${location.hash}`;
      if (next === cur) return false;
      state._internalRouteSync = true;
      try {
        if (replace && typeof history.replaceState === "function") {
          history.replaceState(null, "", next);
        } else if (typeof history.pushState === "function") {
          history.pushState(null, "", next);
        }
      } finally {
        state._internalRouteSync = false;
      }
      return true;
    } catch (_) {
      state._internalRouteSync = false;
      return false;
    }
  }

  function openExternalUrl(raw) {
    const url = safeUrl(raw, true);
    if (!url) return false;
    window.open(url, "_blank", "noopener,noreferrer");
    return true;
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
    const p = new Promise((resolve) => {
      try {
        const req = indexedDB.open("nsc_seekchat_db_v1", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        };
        req.onsuccess = () => {
          const db = req.result;
          if (db) {
            db.onversionchange = () => {
              try { db.close(); } catch (_) {}
              if (_nscIdbPromise === p) _nscIdbPromise = null;
            };
            db.onclose = () => {
              if (_nscIdbPromise === p) _nscIdbPromise = null;
            };
          }
          resolve(db || null);
        };
        req.onerror = () => {
          if (_nscIdbPromise === p) _nscIdbPromise = null;
          resolve(null);
        };
        req.onblocked = () => {
          if (_nscIdbPromise === p) _nscIdbPromise = null;
          resolve(null);
        };
      } catch (_) {
        if (_nscIdbPromise === p) _nscIdbPromise = null;
        resolve(null);
      }
    });
    _nscIdbPromise = p;
    return p;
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

  const _paneSkinLocalCache = new Map();

  async function savePaneSkinLocalImage(paneId, dataUrl) {
    const id = String(paneId || "").trim();
    if (!id) return false;
    const val = String(dataUrl || "");
    if (!val) return deletePaneSkinLocalImage(id);
    _paneSkinLocalCache.set(id, val);
    return nscIdbSet(`pane_skin_img_${id}`, val);
  }

  async function deletePaneSkinLocalImage(paneId) {
    const id = String(paneId || "").trim();
    if (!id) return false;
    _paneSkinLocalCache.delete(id);
    return nscIdbDelete(`pane_skin_img_${id}`);
  }

  let _baseOrbLocalCache = "";
  async function saveBaseOrbLocalImage(dataUrl) {
    const val = String(dataUrl || "");
    if (!val) return deleteBaseOrbLocalImage();
    const ok = await nscIdbSet("base_orb_local_img", val);
    if (ok) _baseOrbLocalCache = val;
    return ok;
  }

  async function getBaseOrbLocalImage() {
    if (_baseOrbLocalCache) return _baseOrbLocalCache;
    const val = await nscIdbGet("base_orb_local_img");
    if (typeof val === "string" && val) _baseOrbLocalCache = val;
    return _baseOrbLocalCache;
  }

  async function deleteBaseOrbLocalImage() {
    _baseOrbLocalCache = "";
    return nscIdbDelete("base_orb_local_img");
  }

  function scanMarkdownFences(lines, onLine) {
    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;
    const arr = Array.isArray(lines) ? lines : String(lines || "").split(/\r?\n/);
    for (let i = 0; i < arr.length; i++) {
      const line = arr[i];
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (fenceMatch) {
        const marker = fenceMatch[1];
        const rest = fenceMatch[2] || "";
        if (!inFence) {
          // CommonMark §4.5: 反引号围栏的 info string 不允许出现反引号，如 ```inline``` 属于行内代码
          if (marker[0] === "`" && rest.includes("`")) {
            if (typeof onLine === "function") onLine(line, { index: i, inFence: false, isFenceEdge: false, fenceChar: "", fenceLen: 0 });
            continue;
          }
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
          if (typeof onLine === "function") onLine(line, { index: i, inFence: true, isFenceEdge: true, isOpening: true, fenceChar, fenceLen });
          continue;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*$/.test(rest)) {
          const prevChar = fenceChar;
          const prevLen = fenceLen;
          inFence = false;
          fenceChar = "";
          fenceLen = 0;
          if (typeof onLine === "function") onLine(line, { index: i, inFence: false, isFenceEdge: true, isClosing: true, fenceChar: prevChar, fenceLen: prevLen });
          continue;
        }
      }
      if (typeof onLine === "function") onLine(line, { index: i, inFence, isFenceEdge: false, fenceChar, fenceLen });
    }
    return { inFence, fenceChar, fenceLen };
  }

  function stripUnintendedEscapesOutsideInlineCode(line) {
    let out = "";
    let i = 0;
    const n = line.length;
    while (i < n) {
      if (line[i] === "`") {
        let tickLen = 0;
        while (i + tickLen < n && line[i + tickLen] === "`") tickLen++;
        const closeMarker = "`".repeat(tickLen);
        const closeIdx = line.indexOf(closeMarker, i + tickLen);
        if (closeIdx !== -1 && (closeIdx === i + tickLen || line[closeIdx - 1] !== "`") && line[closeIdx + tickLen] !== "`") {
          out += line.slice(i, closeIdx + tickLen);
          i = closeIdx + tickLen;
          continue;
        }
        out += closeMarker;
        i += tickLen;
        continue;
      }
      if (line[i] === "\\") {
        const next = line[i + 1] || "";
        if (next === "\\") {
          out += "\\\\";
          i += 2;
          continue;
        }
        if ("_*~`[]".includes(next)) {
          out += next;
          i += 2;
          continue;
        }
      }
      out += line[i];
      i++;
    }
    return out;
  }

  function sanitizeMarkdownBeforeSubmit(md) {
    let text = String(md || "");
    if (!text) return "";
    text = text.replace(/\r\n?/g, "\n").replace(/[\u200B-\u200D\uFEFF]/g, "");
    const lines = text.split("\n");
    const out = [];
    const endState = scanMarkdownFences(lines, (rawLine, info) => {
      let line = rawLine;
      if (info.isFenceEdge || info.inFence) {
        out.push(info.isFenceEdge ? line.replace(/[ \t]+$/, "") : line);
        return;
      }
      if (!/  $/.test(line)) {
        line = line.replace(/[ \t]+$/, "");
      }
      line = stripUnintendedEscapesOutsideInlineCode(line);
      out.push(line);
    });
    if (endState.inFence) {
      out.push(endState.fenceChar.repeat(Math.max(3, endState.fenceLen)));
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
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
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function withHiddenIframe(url, { pollMs = 220, timeoutMs = 6000, signal = null, onPoll } = {}) {
    return new Promise((resolve) => {
      if (signal && signal.aborted) {
        resolve(null);
        return;
      }
      const iframe = document.createElement("iframe");
      iframe.className = "nsc-background-frame";
      iframe.title = "后台原站数据";
      iframe.tabIndex = -1;
      if (typeof iframe.setAttribute === "function") iframe.setAttribute("aria-hidden", "true");
      iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:900px;height:600px;opacity:0;pointer-events:none;border:0;";
      iframe.src = url;
      let done = false;
      let poll = null;
      let timer = null;
      let onOuterAbort = null;
      const finish = (res) => {
        if (done) return;
        done = true;
        if (poll) { clearInterval(poll); poll = null; }
        if (timer) { clearTimeout(timer); timer = null; }
        if (signal && onOuterAbort) {
          try { signal.removeEventListener("abort", onOuterAbort); } catch (_) {}
        }
        try { iframe.remove(); } catch (_) {}
        resolve(res);
      };
      if (signal) {
        onOuterAbort = () => finish(null);
        signal.addEventListener("abort", onOuterAbort, { once: true });
      }
      timer = setTimeout(() => finish(null), timeoutMs);
      const onFrameLoad = () => {
        if (done) return;
        if (poll) {
          clearInterval(poll);
          poll = null;
        }
        let attempts = 0;
        poll = setInterval(() => {
          if (done) {
            clearInterval(poll);
            poll = null;
            return;
          }
          attempts++;
          try {
            const idoc = iframe.contentDocument;
            if (!idoc) return;
            if (typeof onPoll === "function") {
              onPoll(idoc, attempts, finish);
            }
          } catch (_) {}
        }, pollMs);
      };
      iframe.addEventListener("load", onFrameLoad);
      document.body.appendChild(iframe);
    });
  }

  // 后台操作适配器：一次意图只触发一次，只有目标状态实际匹配才返回成功。
  async function runNativeToggle(url, { signal, current, locate, desired, confirm, verify, onSubmitted, timeoutMs = 15000, pollMs }) {
    let started = false;
    let verification = null;
    let confirmationSent = false;
    const verifyState = (active, finish) => {
      if (!verify) return finish({ active });
      verification = new AbortController();
      Promise.resolve().then(() => verify({ submitted: started, active, signal: verification.signal }))
        .then(value => finish(current() && typeof value === "boolean" ? { active: value } : null), () => finish(null));
    };
    try {
      return await withHiddenIframe(url, {
        signal, timeoutMs, pollMs,
        onPoll(doc, _attempt, finish) {
          if (!current()) return finish(null);
          if (verification) return;
          const target = locate(doc);
          if (!target || typeof target.active !== "boolean") return;
          if (target.active === desired) return verifyState(target.active, finish);
          if (!started) {
            if (!target.control) return;
            started = true;
            try {
              target.control.click();
              onSubmitted?.();
              if (verify && !confirm) verifyState(target.active, finish);
            } catch (_) { finish(null); }
          } else if (confirm && !confirmationSent) {
            const button = confirm(doc);
            if (button) {
              confirmationSent = true;
              button.click();
            }
          }
        },
      });
    } finally {
      verification?.abort();
    }
  }

  function createKeyedInFlight() {
    const map = new Map();
    return {
      has(key) { return map.has(String(key)); },
      clear() { map.clear(); },
      run(key, factory) {
        const k = String(key);
        if (map.has(k)) return map.get(k);
        const p = Promise.resolve().then(factory).finally(() => {
          if (map.get(k) === p) map.delete(k);
        });
        map.set(k, p);
        return p;
      },
    };
  }

  function createLatestGuard() {
    let seq = 0;
    let ctrl = null;
    return {
      next() {
        seq += 1;
        if (ctrl) {
          try { ctrl.abort(); } catch (_) {}
        }
        ctrl = typeof AbortController === "function" ? new AbortController() : null;
        return { seq, signal: ctrl ? ctrl.signal : undefined };
      },
      isCurrent(s) {
        return s === seq;
      },
      abort() {
        seq += 1;
        if (ctrl) {
          try { ctrl.abort(); } catch (_) {}
          ctrl = null;
        }
      },
    };
  }

  function createActionLock() {
    const locks = new Set();
    return {
      isLocked(key = "default") { return locks.has(String(key)); },
      async run(key, fn) {
        const k = String(key || "default");
        if (locks.has(k)) return { locked: true, skipped: true };
        locks.add(k);
        try {
          return await fn();
        } finally {
          locks.delete(k);
        }
      },
    };
  }

  async function fetchWithTimeout(url, { timeoutMs = 15000, signal = null, ...fetchOpts } = {}) {
    const hasAbort = typeof AbortController === "function";
    const ctrl = hasAbort ? new AbortController() : null;
    let timedOut = false;
    let timer = null;
    let onOuterAbort = null;
    if (ctrl && signal) {
      if (signal.aborted) {
        try { ctrl.abort(); } catch (_) {}
      } else {
        onOuterAbort = () => { try { ctrl.abort(); } catch (_) {} };
        signal.addEventListener("abort", onOuterAbort, { once: true });
      }
    }
    if (ctrl && timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        try { ctrl.abort(); } catch (_) {}
      }, timeoutMs);
    }
    try {
      return await fetch(url, { ...fetchOpts, ...(ctrl ? { signal: ctrl.signal } : {}) });
    } catch (err) {
      if (timedOut) {
        const tErr = new Error("请求超时");
        tErr.name = "TimeoutError";
        throw tErr;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
      if (signal && onOuterAbort) {
        try { signal.removeEventListener("abort", onOuterAbort); } catch (_) {}
      }
    }
  }

  async function fetchJsonWithTimeout(url, opts = {}) {
    const resp = await fetchWithTimeout(url, opts);
    const text = await resp.text().catch(() => "");
    const json = safeJsonParse(text, null);
    if (!resp.ok) {
      const msg = (json && (json.message || json.error || json.msg)) || `HTTP ${resp.status}`;
      const err = new Error(String(msg));
      err.status = resp.status;
      err.data = json;
      throw err;
    }
    if (json === null && text.trim()) {
      const err = new Error("服务端返回非 JSON 响应");
      err.status = resp.status;
      throw err;
    }
    return json !== null ? json : {};
  }

  async function apiGetJson(url, opts = {}) {
    return fetchJsonWithTimeout(url, {
      headers: { Accept: "application/json, text/plain, */*" },
      credentials: "include",
      ...opts,
    });
  }

  async function apiPostJson(url, bodyObj, opts = {}) {
    const json = await fetchJsonWithTimeout(url, {
      method: "POST",
      credentials: "include",
      headers: getNodeSeekPostHeaders(),
      body: JSON.stringify(bodyObj || {}),
      ...opts,
    });
    if (json && json.success === false) {
      throw new Error(json.message || "请求失败");
    }
    return json;
  }

  // ref_id=100 is the direct gift reference in the observed official payload, not a receipt ID.
  const STARDUST_GIFT_REF = 100;

  async function prepareStardustGift(receiverId, { signal } = {}) {
    const result = await apiPostJson("/api/stardust/payment-prepare", {
      receiver_id: receiverId, origin: location.origin,
    }, { signal });
    if (result?.success !== true || result.allowedOrigin !== true ||
        typeof result.receiver_name !== "string" || !result.receiver_name.trim()) {
      throw new Error("无法核实官方收款人");
    }
    return result.receiver_name.trim();
  }

  async function sendStardustGift(receiverId, amount) {
    try {
      const result = await fetchJsonWithTimeout("/api/stardust/send", {
        method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(),
        body: JSON.stringify({ member_id: receiverId, diff: String(amount), ref_id: STARDUST_GIFT_REF }),
      });
      if (result?.success === true) return { status: "sent" };
      if (result?.success === false) return { status: "rejected", message: "转账未成功" };
    } catch (err) {
      if (err?.status >= 400 && err.status < 500 && err.data?.success === false) {
        return { status: "rejected", message: "转账未成功" };
      }
    }
    return { status: "unknown" };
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
    const resp = await fetchWithTimeout(absUrl, {
      method: upperMethod,
      credentials: "include",
      cache: "no-store",
      headers,
      timeoutMs: 15000,
      ...(hasBody ? { body: bodyText } : {}),
    });
    const rawText = await resp.text().catch(() => "");
    const json = safeJsonParse(rawText, null);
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
    try {
      if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const buf = new Uint8Array(len);
        crypto.getRandomValues(buf);
        for (let i = 0; i < len; i++) out += chars.charAt(buf[i] % chars.length);
        return out;
      }
    } catch (_) {}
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
    const pd = cfg && cfg.postData;
    const comments = pd && Array.isArray(pd.comments) ? pd.comments : [];
    const pickRawMd = (obj) => {
      if (!obj || typeof obj !== "object") return "";
      for (const k of ["markdown", "rawMarkdown", "raw", "source", "md"]) {
        if (typeof obj[k] === "string" && obj[k].trim()) return obj[k];
      }
      return "";
    };
    const opRawMd = pickRawMd(pd);
    for (const c of comments) {
      const floorNum = c.floorIndex !== undefined && c.floorIndex !== null ? Number(c.floorIndex) : NaN;
      const floorKey = Number.isFinite(floorNum) ? String(floorNum) : "";
      if (!floorKey) continue;
      const cRawMd = pickRawMd(c) || (floorKey === "0" ? opRawMd : "");
      map.set(floorKey, {
        commentId: String(c.commentId || c.id || ""),
        likes: Number(c.upvoteCount) || 0,
        legs: Number(c.likeCount) || 0,
        dislikes: Number(c.dislikeCount) || 0,
        pinned: Boolean(c.pined === true || c.pined === 1 || c.pinned === true || c.pinned === 1),
        upvoted: Boolean(c.upvoted),
        liked: Boolean(c.liked),
        disliked: Boolean(c.disliked),
        rawMarkdown: cRawMd,
      });
    }
    if (opRawMd && !map.has("0")) {
      map.set("0", {
        commentId: "",
        likes: 0,
        legs: 0,
        dislikes: 0,
        pinned: false,
        upvoted: false,
        liked: false,
        disliked: false,
        rawMarkdown: opRawMd,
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

  function parseFlexibleDate(raw) {
    if (raw === null || raw === undefined || raw === "") return NaN;
    if (raw instanceof Date) {
      const ms = raw.getTime();
      return Number.isFinite(ms) ? ms : NaN;
    }
    if (typeof raw === "number") {
      if (!Number.isFinite(raw) || raw <= 0) return NaN;
      return raw > 1e12 ? raw : raw * 1000;
    }
    const s = String(raw).trim();
    if (!s) return NaN;
    if (/^\d+(?:\.\d+)?$/.test(s)) {
      const n = Number(s);
      if (!Number.isFinite(n) || n <= 0) return NaN;
      return n > 1e12 ? n : n * 1000;
    }
    // 兼容 Safari/WebKit：显式解析 YYYY-MM-DD HH:mm:ss 与 YYYY/MM/DD HH:mm:ss
    const ymdHm = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.(\d{1,3}))?)?(?:Z|([+-]\d{2}):?(\d{2}))?$/i);
    if (ymdHm && !s.endsWith("Z") && !ymdHm[8]) {
      const yr = Number(ymdHm[1]);
      const mo = Number(ymdHm[2]);
      const dy = Number(ymdHm[3]);
      const hr = Number(ymdHm[4] || 0);
      const mn = Number(ymdHm[5] || 0);
      const sc = Number(ymdHm[6] || 0);
      const msPart = Number((ymdHm[7] || "0").padEnd(3, "0"));
      const dt = new Date(yr, mo - 1, dy, hr, mn, sc, msPart);
      return Number.isFinite(dt.getTime()) ? dt.getTime() : NaN;
    }
    const ms = new Date(s).getTime();
    return Number.isFinite(ms) ? ms : NaN;
  }

  function formatChineseTime(rawText, datetimeAttr, titleAttr) {
    if (datetimeAttr) {
      const ms = parseFlexibleDate(datetimeAttr);
      if (!Number.isNaN(ms) && ms > 0) return formatRelativeFromMs(ms);
    }
    if (titleAttr) {
      const ms = parseFlexibleDate(titleAttr);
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

  const _uidResolveCoalescer = createKeyedInFlight();
  const _uidMemLru = new Map();
  const _uidFailCooldown = new Map();
  const UID_LRU_MAX = 400;
  const UID_FAIL_TTL_MS = 5 * 60 * 1000;

  function _cacheUidLru(lowerName, uid) {
    if (!lowerName || !uid) return;
    if (_uidMemLru.has(lowerName)) _uidMemLru.delete(lowerName);
    _uidMemLru.set(lowerName, uid);
    if (_uidMemLru.size > UID_LRU_MAX) {
      const oldest = _uidMemLru.keys().next().value;
      if (oldest !== undefined) _uidMemLru.delete(oldest);
    }
  }

  function findCachedUidByName(name) {
    if (!name) return "";
    const target = String(name).trim();
    const lower = target.toLowerCase();
    if (_uidMemLru.has(lower)) {
      const hit = _uidMemLru.get(lower);
      _cacheUidLru(lower, hit);
      return hit;
    }
    if (!state.userCache) return "";
    let ciMatch = "";
    for (const [uid, info] of Object.entries(state.userCache)) {
      if (!info || !info.name) continue;
      if (info.name === target) return String(uid);
      if (!ciMatch && info.name.toLowerCase() === lower) ciMatch = String(uid);
    }
    if (ciMatch) _cacheUidLru(lower, ciMatch);
    return ciMatch;
  }

  function extractUidFromSpaceDocSafe(doc, html, expectedName) {
    if (!doc) return "";
    const cleanLower = String(expectedName || "").trim().toLowerCase();
    const metaUrl = doc.querySelector('link[rel="canonical"], meta[property="og:url"]');
    const metaHref = metaUrl ? (metaUrl.getAttribute("href") || metaUrl.getAttribute("content") || "") : "";
    const metaM = metaHref.match(/\/space\/(\d+)/);
    if (metaM && metaM[1]) return metaM[1];

    const cfg = parseTempScriptConfig(doc);
    if (cfg) {
      let foundId = "";
      const walkFind = (node) => {
        if (!node || typeof node !== "object" || foundId) return;
        if (Array.isArray(node)) {
          for (const x of node) walkFind(x);
          return;
        }
        const nm = node.member_name || node.username || node.name;
        const idVal = node.member_id || node.uid || node.user_id;
        if (nm && idVal && /^\d+$/.test(String(idVal)) && String(nm).trim().toLowerCase() === cleanLower) {
          foundId = String(idVal);
          return;
        }
        for (const k of Object.keys(node)) {
          walkFind(node[k]);
        }
      };
      walkFind(cfg);
      if (foundId) return foundId;
    }

    // 严格剥离页眉、右侧登录用户卡与全局导航，防止错绑为当前登录者自己
    const scopeSelectors = ["#nsk-body-left", ".nsk-container", "main"];
    const excludedSelector = ".user-card, #nsk-right-panel-container, .nsc-right-user, header, nav, #nsk-head, .hover-user-card, .nsk-new-member-board";
    for (const sel of scopeSelectors) {
      const root = doc.querySelector(sel);
      if (!root) continue;
      const clone = root.cloneNode(true);
      clone.querySelectorAll(excludedSelector).forEach((n) => n.remove());
      const spaceLinks = clone.querySelectorAll('a[href*="/space/"]');
      for (const a of spaceLinks) {
        const sm = (a.getAttribute("href") || "").match(/\/space\/(\d+)/);
        if (sm && sm[1]) {
          const txt = (a.textContent || "").trim().toLowerCase();
          if (!txt || txt === cleanLower) return sm[1];
        }
      }
      const avImg = clone.querySelector('img[src*="/avatar/"]');
      const avM = (avImg ? avImg.getAttribute("src") || "" : "").match(/\/avatar\/(\d+)\.png/);
      if (avM && avM[1]) return avM[1];
    }

    if (html && cleanLower) {
      const escaped = expectedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const nearRe = new RegExp(`"(?:member_id|uid)"\\s*:\\s*(\\d+)[^}]{0,180}"(?:member_name|username|name)"\\s*:\\s*"${escaped}"`, "i");
      const revRe = new RegExp(`"(?:member_name|username|name)"\\s*:\\s*"${escaped}"[^}]{0,180}"(?:member_id|uid)"\\s*:\\s*(\\d+)`, "i");
      const m1 = String(html).match(nearRe) || String(html).match(revRe);
      if (m1 && m1[1]) return m1[1];
    }
    return "";
  }

  async function resolveUidByUsername(username, { allowHtmlFallback = false, force = false } = {}) {
    const clean = String(username || "").trim();
    if (!clean) return "";
    if (/^\d+$/.test(clean)) return clean;
    const lower = clean.toLowerCase();
    if (!force) {
      const cached = findCachedUidByName(clean);
      if (cached) return cached;
      const failTs = _uidFailCooldown.get(lower) || 0;
      if (failTs && Date.now() - failTs < UID_FAIL_TTL_MS) return "";
    }
    return _uidResolveCoalescer.run(`${lower}:${allowHtmlFallback ? 1 : 0}`, async () => {
      let uid = "";
      let name = clean;
      let detailRef = null;
      try {
        const resp = await fetchWithTimeout(`/api/account/getInfo/${encodeURIComponent(clean)}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
        });
        if (resp.ok) {
          const text = await resp.text().catch(() => "");
          const json = safeJsonParse(text, null);
          const detail = json && json.detail;
          if (json && json.success !== false && detail) {
            const rawId = detail.member_id || detail.id || detail.uid;
            if (rawId !== undefined && rawId !== null && /^\d+$/.test(String(rawId).trim())) {
              uid = String(rawId).trim();
              name = String(detail.member_name || detail.username || clean).trim();
              detailRef = detail;
            }
          }
        }
      } catch (_) {}

      if (!uid && allowHtmlFallback) {
        try {
          const resp = await fetchWithTimeout(`/space/${encodeURIComponent(clean)}`, {
            credentials: "include",
            timeoutMs: 12000,
          });
          if (resp.ok) {
            const urlM = String(resp.url || "").match(/\/space\/(\d+)/);
            if (urlM && urlM[1]) {
              uid = urlM[1];
            } else if (typeof DOMParser === "function") {
              const html = await resp.text();
              const doc = new DOMParser().parseFromString(html, "text/html");
              uid = extractUidFromSpaceDocSafe(doc, html, clean);
            }
          }
        } catch (_) {}
      }

      if (!uid) {
        _uidFailCooldown.set(lower, Date.now());
        if (_uidFailCooldown.size > 300) {
          const firstKey = _uidFailCooldown.keys().next().value;
          if (firstKey !== undefined) _uidFailCooldown.delete(firstKey);
        }
        return "";
      }

      _uidFailCooldown.delete(lower);
      _cacheUidLru(lower, uid);
      if (!state.userCache || typeof state.userCache !== "object") state.userCache = {};
      const prev = state.userCache[uid] || {};
      state.userCache[uid] = {
        ...prev,
        v: detailRef ? 2 : (prev.v || 1),
        uid,
        name: name || prev.name || clean,
        avatar: prev.avatar || `/avatar/${uid}.png`,
        ...(detailRef && detailRef.rank !== undefined ? { level: `Lv ${detailRef.rank}` } : {}),
        ...(detailRef && detailRef.coin !== undefined ? { legs: String(detailRef.coin) } : {}),
        ...(detailRef && detailRef.stardust !== undefined ? { stars: String(detailRef.stardust) } : {}),
        ts: Date.now(),
      };
      pruneTimedCache(state.userCache, 400, 300);
      scheduleSaveJson(LS.USER_CACHE, state.userCache);
      return uid;
    });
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

  function toggleFriend(member, { localOnly = false } = {}) {
    if (!member || !member.name) return;
    if (localOnly ? state.friends.some((f) => f.name === member.name) : isFriend(member.name)) {
      state.friends = state.friends.filter((f) => f.name !== member.name);
      if (!localOnly) state.removedFriends.add(member.name);
    } else {
      if (!localOnly) state.removedFriends.delete(member.name);
      if (!state.friends.some((f) => f.name === member.name)) {
        state.friends.unshift({ uid: member.uid || "", name: member.name, avatar: member.avatar || "" });
      }
    }
    // A local friend action must not silently undo an official block.
    if (!localOnly) saveJson(LS.REMOVED_FRIENDS, Array.from(state.removedFriends));
    saveJson(LS.FRIENDS, state.friends);
    renderRightBody();
  }

  const _blockListCoalescer = createKeyedInFlight();
  let _blockListRevision = 0;

  async function fetchServerBlockList(silent = false, force = false, verify = false) {
    const store = state.blockListState;
    const revision = verify ? ++_blockListRevision : _blockListRevision;
    const current = () => store === state.blockListState && revision === _blockListRevision;
    let lastSyncTs = 0;
    try { lastSyncTs = Number(localStorage.getItem(LS.BLACKLIST_TS)) || 0; } catch (_) {}
    if (silent && !force && !verify && lastSyncTs > 0 && Date.now() - lastSyncTs < 30 * 60 * 1000) {
      state.blockListState.items = state.blacklist;
      state.blockListState.loaded = true;
      return state.blacklist;
    }
    return _blockListCoalescer.run(revision, async () => {
      if (!current()) return null;
      store.loading = true;
      store.error = null;
      if (!silent && state.rightTab === "blacklist") renderRightBody();

      try {
        const json = await fetchJsonWithTimeout("/api/block-list/list", {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          cache: "no-store",
        });
        if (!current()) return null;
        const raw = Array.isArray(json?.data) ? json.data : json?.list;
        if (json?.success === false || !Array.isArray(raw) || raw.some((row) => !row || typeof row !== "object")) {
          throw new Error("无法验证官方屏蔽列表");
        }
        const mapped = [];
        const seen = new Set();
        for (const it of raw) {
          const rawUid = it.block_member_id ?? it.member_id ?? it.uid;
          const rawName = it.block_member_name ?? it.member_name ?? it.username ?? it.name;
          const uid = typeof rawUid === "string" || typeof rawUid === "number" ? String(rawUid).trim() : "";
          const name = typeof rawName === "string" ? rawName.trim() : "";
          if ((uid && !/^[1-9]\d*$/.test(uid)) || (!name && !uid)) throw new Error("无法验证官方屏蔽列表");
          const key = uid ? `uid:${uid}` : `name:${name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          mapped.push({
            uid,
            name: name || `用户#${uid}`,
            avatar: uid ? `/avatar/${uid}.png` : "",
          });
        }
        store.items = mapped;
        store.loaded = true;
        state.blacklist = mapped;
        rebuildBlacklistSet();
        saveJson(LS.BLACKLIST, state.blacklist);
        safeSetLs(LS.BLACKLIST_TS, String(Date.now()));
        renderTopicList();
        applyMessageFilters();
        return mapped;
      } catch (err) {
        if (current()) store.error = err.message;
        return null;
      } finally {
        if (current()) {
          store.loading = false;
          if (!silent && state.rightTab === "blacklist") renderRightBody();
        }
      }
    });
  }

  function isOfficiallyBlocked(member, list = state.blacklist) {
    const name = String(member?.name || "").trim();
    const uid = String(member?.uid || "");
    return list.some((b) => uid && b.uid ? String(b.uid) === uid : Boolean(name && b.name === name));
  }

  const _blockAction = createActionLock();

  async function setOfficialBlock(member, desired) {
    const result = await _blockAction.run("official-block", () => applyOfficialBlock(member, desired));
    return result?.locked ? { ok: false, message: "屏蔽操作进行中" } : result;
  }

  async function applyOfficialBlock(member, desired) {
    if (!member || (!member.name && !member.uid)) return { ok: false, message: "无效用户" };
    const name = String(member.name || "").trim();
    const store = state.blockListState;
    const before = await fetchServerBlockList(true, true);
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    if (!before) return { ok: false, message: "未能读取官方屏蔽列表，未提交" };
    const action = desired ? "added" : "removed";
    if (isOfficiallyBlocked(member, before) === desired) return { ok: true, action };
    let targetUid = member.uid;

    if (!desired) {
      if (!targetUid) targetUid = before.find((b) => b.name === name)?.uid;
      if (!targetUid && name) {
        targetUid = await resolveUidByUsername(name);
      }
      if (!/^[1-9]\d*$/.test(String(targetUid || "")) || !Number.isSafeInteger(Number(targetUid))) {
        return { ok: false, message: "未能获取该用户的 UID，无法从服务端移除黑名单" };
      }
    } else if (!name) return { ok: false, message: "请输入用户名" };
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    try {
      if (!desired) await apiPostJson("/api/block-list/del", { block_member_id: Number(targetUid) }, { timeoutMs: 12000 });
      else await apiPostJson("/api/block-list/add", { block_member_name: name }, { timeoutMs: 12000 });
    } catch (err) {
      return { ok: false, message: err.message };
    }
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    const list = await fetchServerBlockList(true, true, true);
    if (store !== state.blockListState || !list) return { ok: false, message: "未能读取官方屏蔽状态，无法确认操作结果" };
    if (isOfficiallyBlocked({ name, uid: targetUid }, list) !== desired) {
      return { ok: false, message: "官方屏蔽列表未确认变更" };
    }
    renderRightBody();
    return { ok: true, action };
  }

  const READ_MAP_IDB_KEY = "read_map_v1";
  const READ_MAP_MAX_ITEMS = 10000;
  const READ_MAP_KEEP_ITEMS = 8000;
  const READ_MAP_TTL_MS = 365 * 24 * 60 * 60 * 1000;
  let _readMapIdbHydrated = false;
  let _readMapHydratePromise = null;
  let _readMapEpoch = 0;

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
    if (_readMapHydratePromise) return _readMapHydratePromise;
    const startEpoch = _readMapEpoch;
    const p = (async () => {
      const idbData = await nscIdbGet(READ_MAP_IDB_KEY);
      if (startEpoch !== _readMapEpoch) return state.readMap;
      if (idbData && typeof idbData === "object") {
        let merged = false;
        for (const [k, v] of Object.entries(idbData)) {
          if (!v) continue;
          const cur = state.readMap[k];
          if (!cur) {
            state.readMap[k] = { ...v, replies: Number(v.replies) || 0 };
            merged = true;
          } else {
            const curTs = Number(cur.ts) || 0;
            const idbTs = Number(v.ts) || 0;
            const maxReplies = Math.max(Number(cur.replies) || 0, Number(v.replies) || 0);
            if (idbTs > curTs) {
              state.readMap[k] = { ...cur, ...v, replies: maxReplies };
              merged = true;
            } else if (maxReplies > (Number(cur.replies) || 0)) {
              state.readMap[k] = { ...v, ...cur, replies: maxReplies };
              merged = true;
            }
          }
        }
        pruneReadMapInPlace(state.readMap);
        _readMapIdbHydrated = true;
        if (merged) {
          scheduleSaveJson(LS.READ_MAP, buildReadMapLsMirror(state.readMap), 400);
          if (typeof renderLeftNav === "function") renderLeftNav();
        }
      } else {
        _readMapIdbHydrated = true;
        if (Object.keys(state.readMap).length > 0) {
          await nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
        }
      }
      return state.readMap;
    })().finally(() => {
      if (_readMapHydratePromise === p) _readMapHydratePromise = null;
    });
    _readMapHydratePromise = p;
    return p;
  }

  let _readMapIdbTimer = 0;
  function scheduleSaveReadMapIdb(delayMs = 1500) {
    if (_readMapIdbTimer) clearTimeout(_readMapIdbTimer);
    const schedEpoch = _readMapEpoch;
    _readMapIdbTimer = setTimeout(async () => {
      _readMapIdbTimer = 0;
      if (!_readMapIdbHydrated && schedEpoch === _readMapEpoch) {
        await hydrateReadMapFromIdb();
      }
      if (schedEpoch !== _readMapEpoch) return;
      await nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
    }, delayMs);
  }

  function clearReadMapAll() {
    _readMapEpoch += 1;
    _readMapHydratePromise = null;
    _readMapIdbHydrated = true;
    if (_readMapIdbTimer) {
      clearTimeout(_readMapIdbTimer);
      _readMapIdbTimer = 0;
    }
    if (_saveJsonTimers.has(LS.READ_MAP)) {
      clearTimeout(_saveJsonTimers.get(LS.READ_MAP));
      _saveJsonTimers.delete(LS.READ_MAP);
    }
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
    scheduleSaveReadMapIdb();
    renderLeftNav();
  }

  function getReadStatus(postId, repliesCount) {
    const rec = state.readMap[postId];
    if (!rec) return { status: "unread", delta: 0 };
    const delta = (Number(repliesCount) || 0) - (Number(rec.replies) || 0);
    if (delta > 0) return { status: "updated", delta };
    return { status: "read", delta: 0 };
  }

  function getLevelTierNumber(levelText) {
    const m = String(levelText || "").match(/(\d+)/);
    if (!m) return 0;
    const n = Number(m[1]);
    return Number.isInteger(n) && n >= 1 && n <= 6 ? n : (n > 6 ? 6 : 0);
  }

  const PRESET_RULE_POSTS = [
    {
      postId: "2",
      url: "/post-2-1",
      title: "论坛内容限制与违规处罚 2.0",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "全站版规",
      isPreset: true,
    },
    {
      postId: "3",
      url: "/post-3-1",
      title: "【新手必看】论坛运行机制",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "新手必看",
      isPreset: true,
    },
    {
      postId: "673",
      url: "/post-673-1",
      title: "交易版块规定及中介索引",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "交易",
      tag: "交易版规",
      isPreset: true,
    },
    {
      postId: "736085",
      url: "/post-736085-1",
      title: "『新规试行』用户交易/拼车等级限制",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "交易/拼车",
      isPreset: true,
    },
    {
      postId: "11214",
      url: "/post-11214-1",
      title: "关于 Aff 推广的规定（试行）",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "推广版规",
      isPreset: true,
    },
    {
      postId: "6800",
      url: "/post-6800-1",
      title: "推广板块规定与合作商家申请说明",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "推广",
      tag: "推广版规",
      isPreset: true,
    },
    {
      postId: "1",
      url: "/post-1-1",
      title: "隐私协议和服务条款",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "站点条款",
      isPreset: true,
    },
  ];

  const OFFICIAL_STAFF_AUTHORS = new Set(["lloyd", "酒神", "dajie000", "admin", "administrator", "nodeseek"]);
  const RULE_TITLE_RE = /(?:版规|规定|规则|新规|处罚|运行机制|违规|公告|声明|中介索引|条款|申诉|新手必看)/i;

  function ensurePresetRulePostsInit() {
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    let isInit = false;
    try { isInit = localStorage.getItem(LS.RULE_PRESETS_INIT) === "1"; } catch (_) {}
    if (isInit) return;
    const existing = new Set(state.rulePosts.map((r) => String(r && r.postId)));
    const merged = [...state.rulePosts];
    for (const p of PRESET_RULE_POSTS) {
      if (!existing.has(p.postId)) {
        merged.push({ ...p, replies: 0, addedAt: Date.now() });
      }
    }
    state.rulePosts = merged;
    saveJson(LS.RULE_POSTS, state.rulePosts);
    safeSetLs(LS.RULE_PRESETS_INIT, "1");
  }
  ensurePresetRulePostsInit();

  function restorePresetRulePosts() {
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const existing = new Set(state.rulePosts.map((r) => String(r && r.postId)));
    let added = 0;
    for (const p of PRESET_RULE_POSTS) {
      if (!existing.has(p.postId)) {
        state.rulePosts.push({ ...p, replies: 0, addedAt: Date.now() });
        added++;
      }
    }
    saveJson(LS.RULE_POSTS, state.rulePosts);
    safeSetLs(LS.RULE_PRESETS_INIT, "1");
    return added;
  }

  function isLikelyOfficialRulePost(it) {
    if (!it || !it.postId) return false;
    const title = String(it.title || "").trim();
    const author = String(it.author || "").trim().toLowerCase();
    const isStaff = Boolean(author && OFFICIAL_STAFF_AUTHORS.has(author));
    const hasRuleKw = RULE_TITLE_RE.test(title);
    if (isStaff && (hasRuleKw || /^(?:Dev|内版|交易|推广|日常)$/i.test(String(it.category || "")))) return true;
    return hasRuleKw && /(?:论坛|板块|版块|社区|交易|拼车|推广|aff|管理|等级|处罚)/i.test(title);
  }

  async function scanSmartRulePosts({ fetchRemote = true } = {}) {
    ensurePresetRulePostsInit();
    const pool = new Map();
    const pushItem = (it) => {
      if (!it || !it.postId) return;
      const pid = String(it.postId);
      if (!pool.has(pid)) pool.set(pid, it);
    };
    for (const ch of Object.values(state.channelData || {})) {
      if (ch && Array.isArray(ch.items)) ch.items.forEach(pushItem);
    }
    for (const h of Object.values(state.hotCache || {})) {
      if (h && Array.isArray(h.items)) h.items.forEach(pushItem);
    }
    for (const rec of Object.values(state.readMap || {})) {
      pushItem(rec);
    }
    if (fetchRemote && typeof parsePostListFromDoc === "function") {
      for (const path of ["/categories/dev", "/categories/inside"]) {
        try {
          const resp = await fetch(path, { credentials: "include" });
          if (resp.ok) {
            const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            parsePostListFromDoc(doc).forEach(pushItem);
          }
        } catch (_) {}
      }
    }
    const existing = new Set((state.rulePosts || []).map((r) => String(r && r.postId)));
    const addedItems = [];
    for (const it of pool.values()) {
      const pid = String(it.postId);
      if (existing.has(pid) || !isLikelyOfficialRulePost(it)) continue;
      const isStaff = OFFICIAL_STAFF_AUTHORS.has(String(it.author || "").trim().toLowerCase());
      const entry = {
        postId: pid,
        url: it.url || `/post-${pid}-1`,
        title: String(it.title || `管理帖 #${pid}`).trim(),
        author: String(it.author || "").trim(),
        avatar: String(it.avatar || "").trim(),
        category: String(it.category || "").trim(),
        tag: isStaff ? "管理层" : "智能收纳",
        replies: Number(it.replies) || 0,
        addedAt: Date.now(),
      };
      state.rulePosts.unshift(entry);
      existing.add(pid);
      addedItems.push(entry);
    }
    if (addedItems.length > 0) {
      saveJson(LS.RULE_POSTS, state.rulePosts);
    }
    return addedItems;
  }

  function toggleRulePost(meta) {
    const pid = String((meta && meta.postId) || "").trim();
    if (!pid) return false;
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const idx = state.rulePosts.findIndex((r) => String(r.postId) === pid);
    let added = false;
    if (idx >= 0) {
      state.rulePosts.splice(idx, 1);
    } else {
      added = true;
      state.rulePosts.unshift({
        postId: pid,
        url: meta.url || `/post-${pid}-1`,
        title: String(meta.title || `版规帖 #${pid}`).trim(),
        author: String(meta.author || "").trim(),
        avatar: String(meta.avatar || "").trim(),
        category: String(meta.category || "").trim(),
        tag: String(meta.tag || "已收藏").trim(),
        replies: Number(meta.replies) || 0,
        addedAt: Date.now(),
      });
    }
    saveJson(LS.RULE_POSTS, state.rulePosts);
    if (typeof renderTopicList === "function") renderTopicList();
    return added;
  }

  async function addRulePostByInput(rawInput, customTitle = "") {
    const raw = String(rawInput || "").trim();
    const m = raw.match(/(?:post-|^#?)(\d+)/i);
    if (!m) throw new Error("请输入有效的帖子链接或帖子 ID（如 /post-12345-1）");
    const pid = m[1];
    let title = String(customTitle || "").trim();
    let author = "";
    let avatar = "";
    let category = "";
    if (!title) {
      try {
        const resp = await fetch(`/post-${pid}-1`, { credentials: "include" });
        if (resp.ok) {
          const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
          const h1 = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
          title = (h1 ? h1.textContent.trim() : (doc.title || "").replace(/\s*-\s*NodeSeek.*$/i, "").trim());
          const opAuthorEl = doc.querySelector(".nsk-post .content-item .author-name");
          if (opAuthorEl) author = opAuthorEl.textContent.trim();
          const opAvEl = doc.querySelector(".nsk-post .content-item .avatar-wrapper img");
          if (opAvEl) avatar = opAvEl.getAttribute("src") || "";
          const catEl = doc.querySelector(".nsk-post a[href*='/categories/']");
          if (catEl) category = catEl.textContent.trim();
        }
      } catch (_) {}
    }
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const existingIdx = state.rulePosts.findIndex((r) => String(r.postId) === pid);
    const entry = {
      postId: pid,
      url: `/post-${pid}-1`,
      title: title || `版规帖 #${pid}`,
      author,
      avatar,
      category,
      tag: OFFICIAL_STAFF_AUTHORS.has(author.toLowerCase()) ? "管理层" : "手动收藏",
      replies: 0,
      addedAt: Date.now(),
    };
    if (existingIdx >= 0) state.rulePosts[existingIdx] = { ...state.rulePosts[existingIdx], ...entry };
    else state.rulePosts.unshift(entry);
    saveJson(LS.RULE_POSTS, state.rulePosts);
    if (typeof renderTopicList === "function") renderTopicList();
    return entry;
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

  const _collectionActionLock = createActionLock();
  let _collectionsPromise = null;
  let _collectionsAbortCtrl = null;
  async function ensureCollectionsLoaded(force = false) {
    const uid = String(state.currentUserId || "");
    if (state.collectionsLoaded && !force) return;
    if (_collectionsPromise && !force) return _collectionsPromise;
    if (force && _collectionsAbortCtrl) {
      try { _collectionsAbortCtrl.abort(); } catch (_) {}
      _collectionsAbortCtrl = null;
      _collectionsPromise = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    _collectionsAbortCtrl = ctrl;
    const myPromise = (async () => {
      try {
        const nextSet = new Set();
        let complete = true;
        for (let page = 1; page <= 50; page++) {
          if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) {
            complete = false;
            return;
          }
          const json = await fetchJsonWithTimeout(`/api/statistics/list-collection?page=${page}`, {
            headers: { Accept: "application/json, text/plain, */*" },
            credentials: "include",
            timeoutMs: 12000,
            ...(ctrl ? { signal: ctrl.signal } : {}),
          }).catch(() => {
            complete = false;
            return null;
          });
          if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) {
            complete = false;
            return;
          }
          if (!json) {
            complete = false;
            break;
          }
          const rows = (json && (json.collections || json.data || json.list)) || [];
          if (!Array.isArray(rows) || rows.length === 0) break;
          let addedOnPage = 0;
          for (const it of rows) {
            const pid = String(it.post_id || it.postId || it.id || "").trim();
            if (pid && !nextSet.has(pid)) {
              nextSet.add(pid);
              addedOnPage++;
            }
          }
          if (rows.length < 15 || addedOnPage === 0) break;
        }
        if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) return;
        if (complete) {
          state.collectedSet = nextSet;
          state.collectionsLoaded = true;
          saveJson(LS.COLLECTIONS, Array.from(nextSet).slice(0, 1000));
        } else if (nextSet.size > 0) {
          for (const pid of nextSet) state.collectedSet.add(pid);
          saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 1000));
        }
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
        if (_collectionsPromise === myPromise) _collectionsPromise = null;
        if (_collectionsAbortCtrl === ctrl) _collectionsAbortCtrl = null;
      }
    })();
    _collectionsPromise = myPromise;
    return myPromise;
  }

  async function togglePostCollection(postId, btnEl = null) {
    const pid = String(postId || "").trim();
    if (!pid) return { ok: false };
    const uid = String(state.currentUserId || "");
    const res = await _collectionActionLock.run(pid, async () => {
      if (btnEl) btnEl.disabled = true;
      try {
        if (!state.collectionsLoaded) {
          await ensureCollectionsLoaded(false);
          if (!state.collectionsLoaded && _collectionsPromise) {
            await _collectionsPromise;
          }
          if (String(state.currentUserId || "") !== uid) {
            return { ok: false, aborted: true };
          }
          if (!state.collectionsLoaded) {
            return { ok: false, message: "收藏列表尚未完成同步，请重试" };
          }
        }
        const isCollected = state.collectedSet.has(pid);
        const action = isCollected ? "remove" : "add";
        const resp = await fetchWithTimeout("/api/statistics/collection", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ action, postId: Number(pid) }),
          timeoutMs: 12000,
        });
        const json = await resp.json().catch(() => ({}));
        if (String(state.currentUserId || "") !== uid) {
          return { ok: false, aborted: true };
        }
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
    });
    return res && res.skipped ? { ok: false, skipped: true } : res;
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

  function extractShaFromGitRefs(refsText, branch) {
    const safeBranch = String(branch || "main").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = String(refsText || "").match(new RegExp(`([0-9a-f]{40})\\s+refs/heads/${safeBranch}(?:\\x00|\\r|\\n|$)`, "i"));
    return (m && m[1]) ? m[1] : "";
  }

  async function resolveLatestGithubSha(owner, repo, branch) {
    try {
      const refsText = await fetchRemoteMetaText(
        `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}.git/info/refs?service=git-upload-pack`
      );
      const sha = extractShaFromGitRefs(refsText, branch);
      if (sha) return sha;
    } catch (_) {}

    try {
      const apiText = await fetchRemoteMetaText(`https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`);
      const json = safeJsonParse(apiText, null);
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

    if (/^\d+\.\d+\.\d+(?:-[0-9a-zA-Z.-]+)?$/.test(cleanVer)) {
      const probePath = /\.user\.js$/i.test(restPath) ? restPath.replace(/\.user\.js$/i, ".meta.js") : restPath;
      for (const tagRef of [`v${cleanVer}`, cleanVer]) {
        const probeUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${tagRef}/${probePath}`;
        const tagUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${tagRef}/${restPath}`;
        try {
          const text = await fetchRemoteMetaText(probeUrl);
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

  function removeRegistryItem(list, id) {
    if (!Array.isArray(list) || !id) return false;
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) {
      list.splice(idx, 1);
      return true;
    }
    return false;
  }

  const BUILTIN_THEME_IDS = new Set(["light", "dusk", "dark"]);

  function sanitizePluginCss(cssText) {
    let s = String(cssText || "").replace(_CTRL_CHARS_RE, "");
    // 1. 迭代剥除 CSS 注释与 CSS 转义（含十六进制 \hh 与非十六进制单字符转义 \i/\r 等），防止拆分绕过
    let prev = "";
    let guardSteps = 0;
    while (s !== prev && guardSteps < 64) {
      prev = s;
      guardSteps++;
      s = s.replace(/\/\*[\s\S]*?\*\//g, "");
      s = s.replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => {
        const cp = parseInt(hex, 16);
        if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return "";
        try { return String.fromCodePoint(cp); } catch (_) { return ""; }
      });
      s = s.replace(/\\([^0-9a-fA-F\r\n])/g, "$1");
    }
    s = s.replace(/\/\*|\*\//g, "").replace(/\\/g, "");
    // 2. 拦截危险指令与外部侧信道资源加载（含 @font-face、src:、image()、cross-fade() 与厂商前缀 image-set）
    s = s
      .replace(/@(?:import|charset|namespace)\b[^;]*(?:;|$)/gi, "/* blocked-at-rule */")
      .replace(/@font-face\b[^{;]*(?:\{[^}]*\}|;|$)/gi, "/* blocked-at-rule */")
      .replace(/@font-face\b/gi, "/* blocked-at-rule */")
      .replace(/url\s*\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/gi, (_, __, qUrl, uUrl) => {
        const inner = String(qUrl !== undefined ? qUrl : uUrl || "").trim();
        if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(inner)) {
          return `url("${inner}")`;
        }
        return "/* blocked-url */none";
      })
      .replace(/expression\s*\(/gi, "/* blocked */(")
      .replace(/(?:behavior|-moz-binding|\bsrc)\s*:/gi, "/* blocked */:")
      .replace(/(?:javascript|vbscript)\s*:/gi, "blocked:")
      .replace(/(?:-[a-z]+-)?image-set\s*\([^)]*\)/gi, "none")
      .replace(/(?:-[a-z]+-)?image-set\s*\(/gi, "/* blocked */(")
      .replace(/\bimage\s*\([^)]*\)/gi, "none")
      .replace(/\bimage\s*\(/gi, "/* blocked */(")
      .replace(/\bcross-fade\s*\(/gi, "/* blocked */(");
    return s;
  }

  var ALLOWED_VIDEO_IFRAME_HOSTS = [
    "player.bilibili.com",
    "www.bilibili.com",
    "www.youtube.com",
    "youtube.com",
    "www.youtube-nocookie.com",
    "youtube-nocookie.com",
    "player.vimeo.com",
    "v.qq.com",
    "open.iqiyi.com",
    "player.youku.com",
    "www.dailymotion.com",
    "player.twitch.tv",
  ];

  function resolveSafeVideoIframeUrl(rawSrc) {
    let cleaned = String(rawSrc || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!cleaned) return "";
    if (cleaned.startsWith("//")) cleaned = `https:${cleaned}`;
    else if (/^http:\/\//i.test(cleaned)) cleaned = `https://${cleaned.slice(7)}`;
    const safe = safeUrl(cleaned, false);
    if (!safe) return "";
    try {
      const parsed = new URL(safe);
      if (parsed.protocol !== "https:") return "";
      const host = parsed.hostname.toLowerCase();
      if (!host) return "";
      const isAllowed = ALLOWED_VIDEO_IFRAME_HOSTS.includes(host);
      return isAllowed ? parsed.toString() : "";
    } catch (_) {
      return "";
    }
  }

  const _SAFE_SVG_TAGS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
  const _SAFE_SVG_ATTRS = new Set([
    "viewbox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", "transform",
    "opacity", "fill-rule", "clip-rule",
  ]);
  const _SVG_ATTR_CANON = {
    viewbox: "viewBox",
    "stroke-width": "stroke-width",
    "stroke-linecap": "stroke-linecap",
    "stroke-linejoin": "stroke-linejoin",
    "fill-rule": "fill-rule",
    "clip-rule": "clip-rule",
  };

  function isSafeSvgAttrVal(val) {
    const v = String(val || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!v || v.length > 2048) return false;
    if (/(?:url\s*\(|javascript\s*:|vbscript\s*:|data\s*:|expression\s*\(|[<>])/i.test(v)) return false;
    return true;
  }

  function sanitizeNavIconHtml(rawIcon) {
    if (typeof rawIcon !== "string") return "";
    const s = rawIcon.replace(_SVG_CTRL_CHARS_RE, "").trim();
    if (!s || s.length > 16384 || !s.startsWith("<")) return "";

    if (typeof DOMParser === "function") {
      try {
        const doc = new DOMParser().parseFromString(s, "image/svg+xml");
        if (!doc || doc.querySelector("parsererror")) return "";
        const root = doc.documentElement;
        if (!root || String(root.tagName || "").toLowerCase() !== "svg") return "";
        const serializeSvgNode = (node) => {
          if (!node || node.nodeType !== 1) return "";
          const tag = String(node.localName || node.tagName || "").toLowerCase();
          if (!_SAFE_SVG_TAGS.has(tag)) return null;
          const attrs = [];
          for (const attr of Array.from(node.attributes || [])) {
            const lname = String(attr.localName || attr.name || "").toLowerCase();
            if (!_SAFE_SVG_ATTRS.has(lname)) continue;
            if (!isSafeSvgAttrVal(attr.value)) continue;
            const outName = _SVG_ATTR_CANON[lname] || lname;
            attrs.push(`${outName}="${escHtml(String(attr.value).trim())}"`);
          }
          const childParts = [];
          for (const ch of Array.from(node.childNodes || [])) {
            if (ch.nodeType === 1) {
              const serialized = serializeSvgNode(ch);
              if (serialized === null) return null;
              childParts.push(serialized);
            }
          }
          return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>${childParts.join("")}</${tag}>`;
        };
        const out = serializeSvgNode(root);
        return out || "";
      } catch (_) {
        return "";
      }
    }

    // 纯词法白名单回退解析器（供无 DOMParser 环境使用）：无黑名单正则绕过
    let idx = 0;
    const len = s.length;
    const stack = [];
    const tokens = [];
    let rootClosed = false;
    while (idx < len) {
      const ch = s[idx];
      if (ch !== "<") {
        const nextLt = s.indexOf("<", idx);
        const textSlice = nextLt === -1 ? s.slice(idx) : s.slice(idx, nextLt);
        if (stack.length === 0 && textSlice.trim() !== "") return "";
        idx = nextLt === -1 ? len : nextLt;
        continue;
      }
      if (rootClosed) return "";
      if (s.startsWith("<!--", idx) || s.startsWith("<!", idx) || s.startsWith("<?", idx)) return "";
      idx += 1;
      const isClose = s[idx] === "/";
      if (isClose) idx += 1;
      const nameStart = idx;
      while (idx < len && /[a-zA-Z0-9_-]/.test(s[idx])) idx += 1;
      const tag = s.slice(nameStart, idx).toLowerCase();
      if (!tag || !_SAFE_SVG_TAGS.has(tag)) return "";
      if (isClose) {
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        if (s[idx] !== ">") return "";
        idx += 1;
        if (stack.pop() !== tag) return "";
        tokens.push(`</${tag}>`);
        if (stack.length === 0) rootClosed = true;
        continue;
      }
      if (stack.length === 0 && tag !== "svg") return "";
      const attrs = [];
      let selfClose = false;
      while (idx < len) {
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        if (s[idx] === "/" && s[idx + 1] === ">") {
          selfClose = true;
          idx += 2;
          break;
        }
        if (s[idx] === ">") {
          idx += 1;
          break;
        }
        const aStart = idx;
        while (idx < len && /[a-zA-Z0-9:_-]/.test(s[idx])) idx += 1;
        const aName = s.slice(aStart, idx).toLowerCase();
        if (!aName) return "";
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        let aVal = "";
        if (s[idx] === "=") {
          idx += 1;
          while (idx < len && /\s/.test(s[idx])) idx += 1;
          const q = s[idx];
          if (q === '"' || q === "'") {
            idx += 1;
            const vStart = idx;
            const qEnd = s.indexOf(q, idx);
            if (qEnd === -1) return "";
            aVal = s.slice(vStart, qEnd);
            idx = qEnd + 1;
          } else {
            const vStart = idx;
            while (idx < len && !/[\s>]/.test(s[idx])) idx += 1;
            aVal = s.slice(vStart, idx);
          }
        }
        if (_SAFE_SVG_ATTRS.has(aName) && !/&\w+;/.test(aVal) && isSafeSvgAttrVal(aVal)) {
          const outName = _SVG_ATTR_CANON[aName] || aName;
          attrs.push(`${outName}="${escHtml(aVal.trim())}"`);
        }
      }
      if (stack.length === 0 && !attrs.some((a) => /^viewBox=/i.test(a))) {
        attrs.unshift(`viewBox="0 0 24 24"`);
      }
      if (selfClose) {
        tokens.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}></${tag}>`);
        if (stack.length === 0) rootClosed = true;
      } else {
        stack.push(tag);
        tokens.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`);
      }
    }
    return rootClosed && stack.length === 0 ? tokens.join("") : "";
  }

  function sanitizeThemeTokens(rawTokens) {
    const out = {};
    if (!rawTokens || typeof rawTokens !== "object") return out;
    const safeColorRe = /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+|1\.0+))?\s*\))$/;
    for (const [k, v] of Object.entries(rawTokens)) {
      const key = String(k || "").trim();
      const val = String(v || "").trim();
      if (/^--[a-z0-9-]+$/i.test(key) && safeColorRe.test(val)) {
        out[key] = val;
      }
    }
    return out;
  }

  function registerTheme(manifest) {
    if (!manifest || !manifest.id || !manifest.name) return;
    const themeId = String(manifest.id).trim();
    if (
      BUILTIN_THEME_IDS.has(themeId.toLowerCase()) &&
      Array.isArray(state.registry.themes) &&
      state.registry.themes.some((t) => t && t.id === themeId)
    ) {
      return;
    }
    upsertRegistryItem(state.registry.themes, {
      baseScheme: manifest.baseScheme === "dark" ? "dark" : "light",
      order: 50,
      ...manifest,
      id: themeId,
      tokens: sanitizeThemeTokens(manifest.tokens),
      extraCss: sanitizePluginCss(manifest.extraCss || ""),
    }, (a, b) => (a.order ?? 50) - (b.order ?? 50));
    if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
  }

  function registerHubTab(tabSpec) {
    if (!tabSpec || !tabSpec.id || !tabSpec.label) return;
    const nextSpec = { order: 80, ...tabSpec };
    if (tabSpec.nativeHref != null && tabSpec.nativeHref !== "") {
      nextSpec.nativeHref = safeUrl(tabSpec.nativeHref, true) || "/notification";
    } else {
      delete nextSpec.nativeHref;
    }
    upsertRegistryItem(state.registry.hubTabs, nextSpec, (a, b) => (a.order ?? 80) - (b.order ?? 80));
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

  function isPluginEnabled(pluginId) {
    const key = String(pluginId || "");
    if (!key || key === "plugins/core-workbench-base.js") return true;
    return !(state.disabledPlugins && state.disabledPlugins.has(key));
  }

  function setPluginEnabled(pluginId, enabled) {
    const key = String(pluginId || "");
    if (!key || key === "plugins/core-workbench-base.js") return;
    if (!state.disabledPlugins) state.disabledPlugins = new Set();
    if (enabled) state.disabledPlugins.delete(key);
    else state.disabledPlugins.add(key);
    saveJson(LS.DISABLED_PLUGINS, Array.from(state.disabledPlugins));
    if (key.startsWith("user-plugin:")) {
      const uid = key.slice("user-plugin:".length);
      const rec = Array.isArray(state.userPlugins) ? state.userPlugins.find((p) => p && p.id === uid) : null;
      if (rec) {
        rec.enabled = Boolean(enabled);
        secureSet(LS.USER_PLUGINS, state.userPlugins);
        if (enabled) activateUserPluginSpec(rec);
        else deactivateUserPluginSpec(rec.id);
      }
    } else if (key.startsWith("ext-plugin:")) {
      const eid = key.slice("ext-plugin:".length);
      const rec = Array.isArray(state.runtimeUserPlugins) ? state.runtimeUserPlugins.find((p) => p && p.id === eid) : null;
      if (rec) {
        rec.enabled = Boolean(enabled);
        if (enabled) activateUserPluginSpec({ ...rec, id: `ext:${eid}` });
        else deactivateUserPluginSpec(`ext:${eid}`);
      }
    }
    if (typeof syncPluginAvailabilityToUi === "function") syncPluginAvailabilityToUi();
    if (typeof renderLeftNav === "function") renderLeftNav();
    if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
  }

  const _userPluginCleanupMap = new Map();

  function normalizeUserPluginId(rawId, fallbackName) {
    const cleaned = String(rawId || fallbackName || `plugin_${Date.now().toString(36)}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return cleaned || `plugin_${Date.now().toString(36)}`;
  }

  function buildScopedSdkApi(pluginId) {
    const cleanups = [];
    const safePrefix = `up_${pluginId}`;
    return {
      cleanups,
      sdk: {
        version: (state.updateInfo && state.updateInfo.current) || "7.26.0",
        pluginId,
        registerTheme(manifest) {
          if (!manifest || !manifest.id || !manifest.name) return;
          const themeId = String(manifest.id).trim();
          if (!themeId || BUILTIN_THEME_IDS.has(themeId.toLowerCase())) return;
          const safeManifest = {
            ...manifest,
            id: themeId,
            tokens: sanitizeThemeTokens(manifest.tokens),
            extraCss: sanitizePluginCss(manifest.extraCss || ""),
          };
          registerTheme(safeManifest);
          cleanups.push(() => {
            if (!BUILTIN_THEME_IDS.has(themeId.toLowerCase())) {
              removeRegistryItem(state.registry.themes, themeId);
              if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
            }
          });
        },
        registerNavItem(spec) {
          if (!spec || !spec.id) return;
          const id = `${safePrefix}:${spec.id}`;
          registerNavItem({ ...spec, id });
          cleanups.push(() => {
            removeRegistryItem(state.registry.navItems, id);
            if (typeof renderLeftNav === "function") renderLeftNav();
          });
          if (typeof renderLeftNav === "function") renderLeftNav();
        },
        registerHubTab(spec) {
          if (!spec || !spec.id) return;
          const id = `${safePrefix}:${spec.id}`;
          registerHubTab({ ...spec, id });
          cleanups.push(() => {
            removeRegistryItem(state.registry.hubTabs, id);
            if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
          });
          if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        },
        registerBubbleEnhancer(spec) {
          if (!spec || !spec.id || typeof spec.run !== "function") return;
          const id = `${safePrefix}:${spec.id}`;
          registerBubbleEnhancer({ ...spec, id });
          cleanups.push(() => removeRegistryItem(state.registry.bubbleEnhancers, id));
        },
        registerUserAction(spec) {
          if (!spec || !spec.id || typeof spec.onClick !== "function") return;
          const id = `${safePrefix}:${spec.id}`;
          registerUserAction({ ...spec, id });
          cleanups.push(() => removeRegistryItem(state.registry.userActions, id));
        },
        injectCss(cssText) {
          const styleEl = document.createElement("style");
          styleEl.dataset.nscUserPluginStyle = pluginId;
          styleEl.textContent = sanitizePluginCss(cssText);
          (document.head || document.documentElement).appendChild(styleEl);
          cleanups.push(() => styleEl.remove());
          return styleEl;
        },
        openPost(meta) {
          if (typeof openPostInChat === "function") openPostInChat(meta);
        },
        openExternalUrl(url) {
          return openExternalUrl(url);
        },
        escHtml,
        copyText: copyTextToClipboard,
        getStateSnapshot() {
          return {
            currentUser: state.currentUser,
            currentUserId: state.currentUserId,
            activeChannel: state.activeChannel,
            currentPostId: state.currentPostId,
            themeMode: state.themeMode,
          };
        },
      },
    };
  }

  function deactivateUserPluginSpec(pluginId) {
    const list = _userPluginCleanupMap.get(pluginId);
    if (Array.isArray(list)) {
      for (const fn of list) {
        try { fn(); } catch (_) {}
      }
      _userPluginCleanupMap.delete(pluginId);
    }
  }

  function activateUserPluginSpec(spec) {
    if (!spec || !spec.id) return { ok: false, error: "插件缺少 id" };
    deactivateUserPluginSpec(spec.id);
    if (spec.enabled === false) return { ok: true, skipped: true };
    const { sdk, cleanups } = buildScopedSdkApi(spec.id);
    const frozenSdk = Object.freeze(sdk);
    const frozenIcons = Object.freeze({ ...ICONS });
    try {
      const code = String(spec.code || "").trim();
      if (code) {
        // 自定义动态插件在已显式信任确认的上下文中运行（非独立安全沙箱）
        const fn = new Function("sdk", "ICONS", `"use strict";\n${code}`);
        const ret = fn(frozenSdk, frozenIcons);
        if (typeof ret === "function") cleanups.push(ret);
      } else if (typeof spec.setup === "function") {
        const ret = spec.setup(frozenSdk, frozenIcons);
        if (typeof ret === "function") cleanups.push(ret);
      }
      _userPluginCleanupMap.set(spec.id, cleanups);
      return { ok: true };
    } catch (err) {
      for (const fn of cleanups) { try { fn(); } catch (_) {} }
      return { ok: false, error: (err && err.message) || "插件执行异常" };
    }
  }

  function mountAllSavedUserPlugins() {
    if (!Array.isArray(state.userPlugins)) state.userPlugins = [];
    for (const p of state.userPlugins) {
      if (p && p.id && p.enabled !== false && isPluginEnabled(`user-plugin:${p.id}`)) {
        activateUserPluginSpec(p);
      }
    }
  }

  function upsertUserPlugin(inputSpec) {
    if (!inputSpec || typeof inputSpec !== "object") throw new Error("插件定义无效");
    const name = String(inputSpec.name || "").trim();
    const id = normalizeUserPluginId(inputSpec.id, name);
    const code = String(inputSpec.code || "").trim();
    if (!name) throw new Error("请填写插件名称");
    if (!code) throw new Error("请填写插件代码");
    const entry = {
      id,
      name,
      version: String(inputSpec.version || "1.0.0").trim(),
      author: String(inputSpec.author || "自定义").trim(),
      desc: String(inputSpec.desc || "用户扩展插件").trim(),
      code,
      enabled: inputSpec.enabled !== false,
      updatedAt: Date.now(),
    };
    if (!Array.isArray(state.userPlugins)) state.userPlugins = [];
    const idx = state.userPlugins.findIndex((p) => p && p.id === id);
    if (idx >= 0) state.userPlugins[idx] = entry;
    else state.userPlugins.push(entry);
    secureSet(LS.USER_PLUGINS, state.userPlugins);
    if (entry.enabled) {
      const res = activateUserPluginSpec(entry);
      if (!res.ok) throw new Error(res.error || "插件运行报错");
    } else {
      deactivateUserPluginSpec(id);
    }
    return entry;
  }

  function removeUserPlugin(pluginId) {
    const id = String(pluginId || "").trim();
    if (!id) return;
    deactivateUserPluginSpec(id);
    if (Array.isArray(state.userPlugins)) {
      state.userPlugins = state.userPlugins.filter((p) => p && p.id !== id);
      secureSet(LS.USER_PLUGINS, state.userPlugins);
    }
    if (state.disabledPlugins && state.disabledPlugins.delete(`user-plugin:${id}`)) {
      saveJson(LS.DISABLED_PLUGINS, Array.from(state.disabledPlugins));
    }
  }

  function initGlobalSeekChatSdk() {
    const sdkObj = {
      version: (state.updateInfo && state.updateInfo.current) || "7.26.0",
      registerTheme(manifest) {
        if (!manifest || !manifest.id || !manifest.name) return;
        const themeId = String(manifest.id).trim();
        if (!themeId || BUILTIN_THEME_IDS.has(themeId.toLowerCase())) return;
        registerTheme({
          ...manifest,
          id: themeId,
          tokens: sanitizeThemeTokens(manifest.tokens),
          extraCss: sanitizePluginCss(manifest.extraCss || ""),
        });
      },
      registerHubTab,
      registerHubSubView,
      registerBubbleEnhancer,
      registerUserAction,
      registerNavItem,
      registerExternalPlugin(manifest) {
        if (!manifest || !manifest.id || typeof manifest.setup !== "function") {
          throw new Error("registerExternalPlugin 需要提供 { id, name, setup(sdk) }");
        }
        const id = normalizeUserPluginId(manifest.id, manifest.name);
        const entry = {
          id,
          name: String(manifest.name || id),
          version: String(manifest.version || "1.0.0"),
          author: String(manifest.author || "外部脚本"),
          desc: String(manifest.desc || "通过 window.SeekChatSDK 挂载的外部插件"),
          setup: manifest.setup,
          enabled: isPluginEnabled(`ext-plugin:${id}`),
        };
        if (!Array.isArray(state.runtimeUserPlugins)) state.runtimeUserPlugins = [];
        upsertRegistryItem(state.runtimeUserPlugins, entry);
        if (entry.enabled) activateUserPluginSpec({ ...entry, id: `ext:${id}` });
        if (typeof renderLeftNav === "function") renderLeftNav();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        return id;
      },
      getRegistryStats() {
        return {
          themes: (state.registry.themes || []).length,
          hubTabs: (state.registry.hubTabs || []).length,
          bubbleEnhancers: (state.registry.bubbleEnhancers || []).length,
          userActions: (state.registry.userActions || []).length,
          navItems: (state.registry.navItems || []).length,
          userPlugins: (state.userPlugins || []).length,
          externalPlugins: (state.runtimeUserPlugins || []).length,
        };
      },
    };
    window.SeekChatSDK = Object.freeze(sdkObj);
    try {
      window.dispatchEvent(new CustomEvent("seekchat:ready", { detail: { version: sdkObj.version } }));
    } catch (_) {}
  }

  function runBubbleEnhancers(containerEl, ctx = {}) {
    if (!containerEl) return;
    for (const enh of state.registry.bubbleEnhancers) {
      if (ctx.preview && enh.preview !== true) continue;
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
      st.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
      notify();
      try {
        const nextPage = st.page + 1;
        const res = await spec.fetchPage({ page: nextPage, cursor: st.cursor, signal: st.abortCtrl ? st.abortCtrl.signal : undefined });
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
      st.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
      notify();

      try {
        for (let p = 1; p <= maxPages; p++) {
          if (seq !== st.runSeq) break;
          const res = await spec.fetchPage({ page: p, cursor: st.cursor, signal: st.abortCtrl ? st.abortCtrl.signal : undefined });
          if (seq !== st.runSeq) break;
          const rows = (res && Array.isArray(res.rows)) ? res.rows : [];
          if (rows.length === 0) {
            st.hasMore = false;
            st.progress.done = p;
            break;
          }
          const prevCursor = st.cursor;
          const added = appendRows(rows);
          st.page = p;
          st.cursor = res && res.nextCursor !== undefined ? res.nextCursor : st.cursor;
          const cursorAdvanced = res && res.nextCursor !== undefined && res.nextCursor !== prevCursor;
          const stagnantPage = typeof spec.keyOf === "function" && added === 0 && !cursorAdvanced;
          st.hasMore = Boolean(res && res.hasMore) && !stagnantPage;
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

  function isSafePaneSkinUrl(raw) {
    const u = String(raw || "").trim();
    if (!u) return false;
    if (/^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|ico);base64,[a-z0-9+/=]+$/i.test(u)) return true;
    return Boolean(safeUrl(u, true));
  }

  function applyPaneSkinCssToEl(el, rawUrl, cfg) {
    if (!el) return;
    const trimmed = String(rawUrl || "").trim();
    const isRasterData = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|ico);base64,[a-z0-9+/=]+$/i.test(trimmed);
    const validUrl = !isSafePaneSkinUrl(trimmed)
      ? ""
      : (isRasterData ? trimmed : safeUrl(trimmed, true));
    const safeCssUrl = validUrl
      ? `url("${validUrl.replace(/["\\\n\r]/g, (ch) => encodeURIComponent(ch))}")`
      : "none";
    const opacity = validUrl ? Math.min(1, Math.max(0, Number(cfg.opacity ?? 0.25))) : 0;
    const blur = Math.min(24, Math.max(0, Number(cfg.blur ?? 0)));
    const fit = cfg.fit === "contain" ? "contain" : cfg.fit === "repeat" ? "auto" : "cover";
    const rep = cfg.fit === "repeat" ? "repeat" : "no-repeat";
    el.classList.toggle("has-pane-skin", Boolean(validUrl && opacity > 0));
    el.style.setProperty("--nsc-pane-bg-img", validUrl ? safeCssUrl : "none");
    el.style.setProperty("--nsc-pane-bg-opacity", String(opacity));
    el.style.setProperty("--nsc-pane-bg-blur", `${blur}px`);
    el.style.setProperty("--nsc-pane-bg-size", fit);
    el.style.setProperty("--nsc-pane-bg-repeat", rep);
  }

  function applyPaneSkinsToDom() {
    const skins = state.paneSkins || {};
    for (const spec of PANE_SKIN_SPECS) {
      const el = document.querySelector(spec.selector);
      if (!el) continue;
      const cfg = skins[spec.id] || {};
      if (cfg.hasLocalImg) {
        const cached = _paneSkinLocalCache.get(spec.id);
        if (cached) {
          applyPaneSkinCssToEl(el, cached, cfg);
          continue;
        }
        applyPaneSkinCssToEl(el, "", cfg);
        nscIdbGet(`pane_skin_img_${spec.id}`).then((dataUrl) => {
          if (typeof dataUrl === "string" && dataUrl) {
            _paneSkinLocalCache.set(spec.id, dataUrl);
            const curCfg = (state.paneSkins && state.paneSkins[spec.id]) || {};
            if (curCfg.hasLocalImg) {
              const targetEl = document.querySelector(spec.selector);
              if (targetEl) applyPaneSkinCssToEl(targetEl, dataUrl, curCfg);
            }
          }
        }).catch(() => {});
        continue;
      }
      const url = String(cfg.url || "").trim();
      applyPaneSkinCssToEl(el, url, cfg);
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

  function syncUiPresetsToDom() {
    const root = document.documentElement;
    const body = document.body;
    if (!root) return;
    const ui = state.uiPresets || {};
    const lc = ui.levelCustom || {};
    const radius = Math.min(20, Math.max(0, Number(lc.radius ?? 10)));
    root.style.setProperty("--nsc-kpi-radius", `${radius}px`);
    root.style.setProperty("--nsc-kpi-align", lc.align === "left" ? "flex-start" : "center");
    root.style.setProperty("--nsc-kpi-text-align", lc.align === "left" ? "left" : "center");
    if (body) {
      body.dataset.nscKpiStyle = ui.levelStyle || "card";
      body.dataset.nscFeedStyle = ui.feedStyle || "minimal";
      body.dataset.nscFeedLayout = ui.feedLayout || "grid";
      body.dataset.nscKpiIcon = lc.showIcon === false ? "0" : "1";
      body.dataset.nscKpiTopbar = lc.topBar === false ? "0" : "1";
      body.dataset.nscKpiBar = lc.barStyle || "solid";
      body.dataset.nscBoardLayout = ui.boardLayout || "center";
      body.dataset.nscSnColor = ui.sysNoticeTitleColor || "text";
    }

    const snColorMode = ui.sysNoticeTitleColor || "text";
    const safeColorRe = /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}(?:\s*,\s*\d{1,3}){2}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;
    const parseRgbTuple = (col, fb = [0, 122, 255]) => {
      const s = String(col || "").trim();
      if (/^#[0-9a-fA-F]{6}$/.test(s)) return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
      if (/^#[0-9a-fA-F]{3}$/.test(s)) return [parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16), parseInt(s[3] + s[3], 16)];
      const m = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
      if (m) return [Math.min(255, Number(m[1])), Math.min(255, Number(m[2])), Math.min(255, Number(m[3]))];
      return fb;
    };
    const safeSnHex = safeColorRe.test(String(ui.sysNoticeTitleCustomColor || "").trim())
      ? String(ui.sysNoticeTitleCustomColor).trim()
      : "#007aff";
    root.style.removeProperty("--nsc-sn-post-color");
    if (body) {
      if (snColorMode === "custom") body.style.setProperty("--nsc-sn-post-color", safeSnHex);
      else body.style.removeProperty("--nsc-sn-post-color");
    }

    let ntStyle = document.getElementById("nsc-nav-tuning-style");
    const nt = ui.navTuning && typeof ui.navTuning === "object" ? ui.navTuning : null;
    if (nt && (nt.enabled || (nt.unreadDotColor && nt.unreadDotColor !== "auto"))) {
      const safeNt = (v, fb) => (safeColorRe.test(String(v || "").trim()) ? String(v).trim() : fb);
      const decls = [];
      if (nt.enabled) {
        decls.push(`--nsc-nav-browse-fg: ${safeNt(nt.browseFg, "#007aff")};`);
        decls.push(`--nsc-nav-browse-active: ${safeNt(nt.browseActive, "#1f6feb")};`);
        decls.push(`--nsc-nav-msg-fg: ${safeNt(nt.msgFg, "#db2777")};`);
        decls.push(`--nsc-nav-msg-active: ${safeNt(nt.msgActive, "#f45b9a")};`);
        decls.push(`--nsc-nav-board-fg: ${safeNt(nt.boardFg, "#5856d6")};`);
        decls.push(`--nsc-nav-board-active: ${safeNt(nt.boardActive, "#007aff")};`);
        decls.push(`--nsc-nav-admin-fg: ${safeNt(nt.adminFg, "#8b7355")};`);
      }
      const dotMode = nt.unreadDotColor || "auto";
      const dotPresetMap = {
        cyan: { bg: "#38bdf8", glow: "rgba(56, 189, 248, 0.50)" },
        emerald: { bg: "#10b981", glow: "rgba(16, 185, 129, 0.48)" },
        coral: { bg: "#fb7185", glow: "rgba(251, 113, 133, 0.48)" },
        amber: { bg: "#f59e0b", glow: "rgba(245, 158, 11, 0.48)" },
        violet: { bg: "#a78bfa", glow: "rgba(167, 139, 250, 0.50)" },
      };
      if (dotMode === "custom") {
        const cHex = safeNt(nt.unreadDotCustom, "#38bdf8");
        const [dr, dg, db] = parseRgbTuple(cHex, [56, 189, 248]);
        decls.push(`--nsc-unread-dot-bg: ${cHex};`);
        decls.push(`--nsc-unread-dot-glow: rgba(${dr}, ${dg}, ${db}, 0.40);`);
      } else if (dotPresetMap[dotMode]) {
        decls.push(`--nsc-unread-dot-bg: ${dotPresetMap[dotMode].bg};`);
        decls.push(`--nsc-unread-dot-glow: ${dotPresetMap[dotMode].glow};`);
      }
      if (!ntStyle && document.head) {
        ntStyle = document.createElement("style");
        ntStyle.id = "nsc-nav-tuning-style";
        document.head.appendChild(ntStyle);
      }
      if (ntStyle) {
        ntStyle.textContent = decls.length > 0
          ? `body.nsc-app-active, body.nsc-app-active.dark-layout, body.nsc-app-active.nsc-theme-dusk { ${decls.join(" ")} }`
          : "";
      }
      if (body) body.classList.toggle("nsc-nav-tuning-on", Boolean(nt.enabled));
    } else {
      if (body) body.classList.remove("nsc-nav-tuning-on");
      if (ntStyle) ntStyle.textContent = "";
    }

    const ct = ui.customTheme || {};
    const customVars = [
      "--nsc-bg", "--nsc-bg-elev", "--nsc-bg-card", "--nsc-bg-nav",
      "--nsc-bg-list", "--nsc-bg-chat", "--nsc-bg-right", "--nsc-bubble-other",
      "--nsc-text", "--nsc-muted", "--nsc-border", "--nsc-hover", "--nsc-accent",
      "--nsc-accent-soft", "--nsc-active-item", "--nsc-thread-bg", "--nsc-quote-bg",
      "--nsc-bubble-self", "--nsc-bubble-self-text", "--nsc-bubble-self-chip-bg",
      "--nsc-bubble-self-quote-bg", "--nsc-bubble-self-border",
      "--nsc-code-bg", "--nsc-code-text",
      "--nsc-sel-bg", "--nsc-sel-fg", "--nsc-sel-self-bg", "--nsc-sel-self-fg",
      "--nsc-sel-code-bg", "--nsc-sel-code-fg",
    ];
    let ctStyle = document.getElementById("nsc-custom-theme-style");
    if (ct.enabled) {
      if (body) body.classList.add("nsc-custom-theme-on");
      const safeColor = (v, fb) => (safeColorRe.test(String(v || "").trim()) ? String(v).trim() : fb);
      const relLum = (rgb) => {
        const [r, g, b] = rgb.map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const baseScheme = ct.baseScheme === "dark" ? "dark" : ct.baseScheme === "dusk" ? "dusk" : "light";
      const schemeDefaults = {
        light: { bg: "#f5f5f7", cardBg: "#ffffff", text: "#1d1d1f", muted: "#6e6e73", border: "rgba(0,0,0,0.08)", hover: "rgba(0,0,0,0.045)", threadBg: "rgba(238,241,246,0.85)", quoteBg: "rgba(0,0,0,0.045)", accent: "#007aff", codeBg: "#f1f5f9", codeText: "#1e293b" },
        dusk: { bg: "#efe6d6", cardBg: "#faf4e8", text: "#3a3025", muted: "#665746", border: "rgba(115,86,52,0.14)", hover: "rgba(120,88,52,0.075)", threadBg: "rgba(228,217,198,0.90)", quoteBg: "rgba(120,88,52,0.085)", accent: "#b8621c", codeBg: "#e9e4d9", codeText: "#2d2926" },
        dark: { bg: "#181a1f", cardBg: "#22252c", text: "#e5e7eb", muted: "#a8abb4", border: "rgba(255,255,255,0.105)", hover: "rgba(255,255,255,0.075)", threadBg: "rgba(38,41,49,0.92)", quoteBg: "rgba(255,255,255,0.075)", accent: "#0a84ff", codeBg: "rgba(15,23,42,0.72)", codeText: "#e2e8f0" },
      }[baseScheme];
      const bg = safeColor(ct.bg, schemeDefaults.bg);
      const cardBg = safeColor(ct.cardBg, schemeDefaults.cardBg);
      const navBg = safeColor(ct.navBg, bg);
      const listBg = safeColor(ct.listBg, cardBg);
      const chatBg = safeColor(ct.chatBg, bg);
      const rightBg = safeColor(ct.rightBg, cardBg);
      const otherBubble = safeColor(ct.otherBg, cardBg);
      const text = safeColor(ct.text, schemeDefaults.text);
      const accent = safeColor(ct.accent, schemeDefaults.accent);
      const [ar, ag, ab] = parseRgbTuple(accent, [0, 122, 255]);
      const accentSoft = `rgba(${ar}, ${ag}, ${ab}, ${baseScheme === "dark" ? "0.21" : "0.13"})`;
      const activeItem = `rgba(${ar}, ${ag}, ${ab}, ${baseScheme === "dark" ? "0.24" : "0.14"})`;
      const selfBg = safeColor(ct.selfBg, accent);
      const selfLum = relLum(parseRgbTuple(selfBg, [0, 122, 255]));
      const selfIsLight = selfLum > 0.38;
      const autoSelfText = selfIsLight ? "#111827" : "#ffffff";
      const selfText = safeColor(ct.selfText, autoSelfText);
      const selfChipBg = selfIsLight ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.20)";
      const selfQuoteBg = selfIsLight ? "rgba(0, 0, 0, 0.065)" : "rgba(0, 0, 0, 0.18)";
      const selfBorder = selfIsLight ? "rgba(0, 0, 0, 0.16)" : "rgba(255, 255, 255, 0.28)";
      const codeBg = safeColor(ct.codeBg, schemeDefaults.codeBg);
      const codeText = safeColor(ct.codeText, schemeDefaults.codeText);
      const blendRgb = (baseRgb, topRgb, alpha) =>
        baseRgb.map((v, idx) => Math.round(v * (1 - alpha) + topRgb[idx] * alpha));
      const contrastRgb = (rgb1, rgb2) => {
        const l1 = relLum(rgb1);
        const l2 = relLum(rgb2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const pickContrastFg = (bgRgb, prefText) => {
        const prefRgb = parseRgbTuple(prefText, [29, 29, 31]);
        if (contrastRgb(bgRgb, prefRgb) >= 4.5) return prefText;
        const cDark = contrastRgb(bgRgb, [17, 24, 39]);
        const cLight = contrastRgb(bgRgb, [255, 255, 255]);
        return cLight >= cDark ? "#ffffff" : "#111827";
      };
      const accentRgb = [ar, ag, ab];
      const cardRgb = parseRgbTuple(otherBubble, baseScheme === "dark" ? [47, 51, 61] : [255, 255, 255]);
      const selAlpha = baseScheme === "dark" ? 0.36 : 0.24;
      const selBg = `rgba(${ar}, ${ag}, ${ab}, ${selAlpha})`;
      const selFg = pickContrastFg(blendRgb(cardRgb, accentRgb, selAlpha), text);
      const selfRgb = parseRgbTuple(selfBg, accentRgb);
      const selfSelAlpha = selfIsLight ? 0.18 : 0.44;
      const selfSelTint = selfIsLight ? [15, 23, 42] : [15, 23, 42];
      const selfSelBg = `rgba(15, 23, 42, ${selfSelAlpha})`;
      const selfSelFg = pickContrastFg(blendRgb(selfRgb, selfSelTint, selfSelAlpha), selfText);
      const codeRgb = parseRgbTuple(codeBg, baseScheme === "dark" ? [15, 23, 42] : [241, 245, 249]);
      const codeIsLight = relLum(codeRgb) > 0.38;
      const codeSelAlpha = codeIsLight ? 0.24 : 0.36;
      const codeSelTint = codeIsLight ? accentRgb : [56, 189, 248];
      const codeSelBg = `rgba(${codeSelTint[0]}, ${codeSelTint[1]}, ${codeSelTint[2]}, ${codeSelAlpha})`;
      const codeSelFg = pickContrastFg(blendRgb(codeRgb, codeSelTint, codeSelAlpha), codeText);
      if (!ctStyle && document.head) {
        ctStyle = document.createElement("style");
        ctStyle.id = "nsc-custom-theme-style";
        document.head.appendChild(ctStyle);
      }
      if (ctStyle) {
        ctStyle.textContent = `
          body.nsc-app-active.nsc-custom-theme-on[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on.dark-layout[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on.nsc-theme-dusk[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on {
            --nsc-bg: ${bg};
            --nsc-bg-elev: ${cardBg};
            --nsc-bg-card: ${cardBg};
            --nsc-bg-nav: ${navBg};
            --nsc-bg-list: ${listBg};
            --nsc-bg-chat: ${chatBg};
            --nsc-bg-right: ${rightBg};
            --nsc-bubble-other: ${otherBubble};
            --nsc-text: ${text};
            --nsc-muted: ${schemeDefaults.muted};
            --nsc-border: ${schemeDefaults.border};
            --nsc-hover: ${schemeDefaults.hover};
            --nsc-thread-bg: ${schemeDefaults.threadBg};
            --nsc-quote-bg: ${schemeDefaults.quoteBg};
            --nsc-accent: ${accent};
            --nsc-accent-soft: ${accentSoft};
            --nsc-active-item: ${activeItem};
            --nsc-bubble-self: ${selfBg};
            --nsc-bubble-self-text: ${selfText};
            --nsc-bubble-self-chip-bg: ${selfChipBg};
            --nsc-bubble-self-quote-bg: ${selfQuoteBg};
            --nsc-bubble-self-border: ${selfBorder};
            --nsc-code-bg: ${codeBg};
            --nsc-code-text: ${codeText};
            --nsc-sel-bg: ${selBg};
            --nsc-sel-fg: ${selFg};
            --nsc-sel-self-bg: ${selfSelBg};
            --nsc-sel-self-fg: ${selfSelFg};
            --nsc-sel-code-bg: ${codeSelBg};
            --nsc-sel-code-fg: ${codeSelFg};
          }
        `;
      }
      for (const v of customVars) root.style.removeProperty(v);
    } else {
      if (body) body.classList.remove("nsc-custom-theme-on");
      if (ctStyle) ctStyle.textContent = "";
      for (const v of customVars) root.style.removeProperty(v);
    }
  }

  function detectThirdPartyEnv() {
    const items = [];
    if (document.getElementById("hanabi-toggle-btn") || document.getElementById("hanabi-emoji-panel") || document.getElementById("hanabi-custom-styles")) {
      items.push({
        id: "hanabi",
        name: "花火表情面板",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "支持向回复框协同输入，正文引用与编辑还原自动剔除注入节点",
        techHint: "检测到 #hanabi-toggle-btn / #hanabi-emoji-panel",
      });
    }
    if (document.querySelector('[id*="ns-pro"], [class*="ns-pro"], [id*="nodeseek-pro"], [id*="nodeseek-plus"], [data-ns-pro]')) {
      items.push({
        id: "ns-pro",
        name: "NodeSeek Pro / 社区增强脚本",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "工作台隔离容器与原站节点独立渲染，互不抢占样式与事件",
        techHint: "检测到 ns-pro / nodeseek-pro 特征节点",
      });
    }
    const maxIsenNodes = Array.from(document.querySelectorAll(
      '.callout-inserter-wrapper, [title*="Max-iSen"], [id*="max-isen"], [class*="max-isen"], script[src*="max-isen"], style[id*="max-isen"]'
    )).filter((el) => !el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop"));
    if (maxIsenNodes.length > 0) {
      items.push({
        id: "max-isen",
        name: "Nodeseek Max-iSen",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "已隔离工具栏 Callout 按钮布局与下拉菜单层级，防止工具栏换行溢出",
        techHint: `检测到 ${maxIsenNodes.length} 个 Max-iSen 特征节点`,
      });
    }
    const niConflictNodes = Array.from(document.querySelectorAll(
      '[id*="nodeimage"]:not([id^="nsc-"]), [class*="nodeimage"]:not([class*="nsc-"]), [data-nodeimage], script[src*="nodeimage"], style[id*="nodeimage"]'
    )).filter((el) => !el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop"));
    const hasNiConflictBtn = Array.from(document.querySelectorAll(
      '.mde-toolbar button, .mde-toolbar .toolbar-item, .editor-toolbar button, #nsk-frame button, #nsk-frame a'
    )).some((el) => {
      if (el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop")) return false;
      const cls = typeof el.className === "string" ? el.className : "";
      if (cls.includes("nsc-") || (el.id && el.id.startsWith("nsc-"))) return false;
      const sig = `${el.id || ""} ${cls} ${el.getAttribute("title") || ""} ${el.getAttribute("aria-label") || ""} ${el.textContent || ""}`.toLowerCase();
      return sig.includes("nodeimage");
    });
    if (niConflictNodes.length > 0 || hasNiConflictBtn) {
      const builtInNiOn = typeof isPluginEnabled === "function" ? isPluginEnabled("feature:nodeimage") : true;
      items.push({
        id: "external-nodeimage",
        name: "外部 NodeImage 图床脚本",
        kind: "油猴脚本",
        status: builtInNiOn ? "已对齐/建议二选一" : "已让位",
        detail: builtInNiOn
          ? "已对工具栏「图床已就绪」控件进行单行对齐保护；如无需重复上传，可在「插件开关」关闭内置 NodeImage 图床。"
          : "已关闭内置 NodeImage 粘贴/拖拽传图，完全让位给外部图床脚本处理。",
        techHint: niConflictNodes.length > 0
          ? `检测到 ${niConflictNodes.length} 个外部 nodeimage 特征节点`
          : "检测到外部编辑器工具栏 nodeimage 按钮",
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
    }
    if (document.querySelector('immersive-translate-root, [class*="immersive-translate"], [data-immersive-translate-walked]')) {
      items.push({
        id: "immersive-translate",
        name: "沉浸式翻译",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已排除翻译标签节点，确保回复引用与 Markdown 还原纯净",
        techHint: "检测到 immersive-translate 节点",
      });
    }
    if (document.querySelector("[wxt-shadow-root-document-styles], [data-wxt-shadow-root], plasmo-csui, [id^='crx-']")) {
      items.push({
        id: "browser-ext",
        name: "Shadow DOM 浏览器扩展",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已忽略 Shadow DOM 挂载与 DOM 变更，避免重复触发重绘",
        techHint: "检测到 WXT / Plasmo / Shadow DOM 扩展容器",
      });
    }
    // 万金油自动扫描：识别未知自定义 Web Components（含连字符标签）与 body 外部浮层
    const unknownCustomTags = new Set();
    try {
      for (const el of document.querySelectorAll("body > *")) {
        if (!el || !el.tagName) continue;
        const tag = el.tagName.toLowerCase();
        const id = el.id || "";
        if (id.startsWith("nsc-") || id.startsWith("nsk-") || id === "fast-nav-button-group") continue;
        if (tag === "read-frog" || tag === "immersive-translate-root" || tag === "plasmo-csui") continue;
        if (tag.includes("-") || el.shadowRoot) {
          unknownCustomTags.add(`<${tag}>`);
        }
      }
    } catch (_) {}
    if (unknownCustomTags.size > 0) {
      const tagList = Array.from(unknownCustomTags);
      items.push({
        id: "generic-custom-elements",
        name: `通用外部扩展组件 (${tagList.length})`,
        kind: "万金油适配",
        status: "已隔离",
        detail: `已自动对 ${tagList.slice(0, 4).join("、")}${tagList.length > 4 ? " 等" : ""} 启用 DOM 变更忽略与层级保护`,
        techHint: tagList.join(", "),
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
        status: "已兼容",
        detail: hosts.join(" · "),
        techHint: extScripts.join("\n"),
      });
    }
    return items;
  }

  function decodeCfEmailHex(hexStr) {
    const s = String(hexStr || "").trim().replace(/[^0-9a-fA-F]/g, "");
    if (s.length < 4 || s.length % 2 !== 0) return "";
    try {
      const key = parseInt(s.slice(0, 2), 16);
      if (Number.isNaN(key)) return "";
      const bytes = [];
      for (let i = 2; i < s.length; i += 2) {
        const b = parseInt(s.slice(i, i + 2), 16);
        if (Number.isNaN(b)) return "";
        bytes.push(b ^ key);
      }
      return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
    } catch (_) {
      return "";
    }
  }

  const _STRICT_EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

  function isSafeMailtoAddress(rawEmail) {
    const clean = String(rawEmail || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!clean || clean.includes("?") || clean.includes("&") || clean.includes("/") || clean.includes("\\")) return false;
    return _STRICT_EMAIL_RE.test(clean);
  }

  function decodeCfEmailsInRoot(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const nodes = rootEl.querySelectorAll('[data-cfemail], .__cf_email__, a[href*="/cdn-cgi/l/email-protection"]');
    for (const el of Array.from(nodes)) {
      let hex = el.getAttribute("data-cfemail") || "";
      if (!hex) {
        const href = el.getAttribute("href") || "";
        const hm = href.match(/\/cdn-cgi\/l\/email-protection#([0-9a-fA-F]+)/i);
        if (hm) hex = hm[1];
      }
      if (!hex) continue;
      const decoded = decodeCfEmailHex(hex);
      if (!decoded) continue;
      const safeEmail = decoded.trim();
      if (!isSafeMailtoAddress(safeEmail)) continue;
      if (el.tagName === "A") {
        el.textContent = safeEmail;
        el.classList.remove("__cf_email__");
        el.classList.add("nsc-decoded-email");
        el.removeAttribute("data-cfemail");
        el.setAttribute("href", `mailto:${safeEmail}`);
        el.removeAttribute("target");
        el.title = `邮箱：${safeEmail}`;
      } else {
        const txt = document.createTextNode(safeEmail);
        el.replaceWith(txt);
      }
    }
  }

  function stripThirdPartyArtifacts(rootEl) {
    if (!rootEl) return;
    decodeCfEmailsInRoot(rootEl);
    rootEl.querySelectorAll(
      '[id^="hanabi-"], [class*="hanabi-"], [id^="ns-pro-"], [class*="ns-pro-"], read-frog, immersive-translate-root, [class*="immersive-translate"], [data-immersive-translate-walked], [data-wxt-shadow-root], plasmo-csui, [id^="crx-"], .nsc-hover-bar, .nsc-copy-code-btn'
    ).forEach((n) => n.remove());
    for (const el of Array.from(rootEl.querySelectorAll("*"))) {
      if (el.shadowRoot) el.remove();
    }
  }

  const JUMP_WHITELIST_EXACT = new Set([
    "github.com",
    "raw.githubusercontent.com",
    "gist.github.com",
    "gitlab.com",
    "www.docker.com",
    "hub.docker.com",
    "developer.mozilla.org",
    "stackoverflow.com",
    "t.me",
    "www.bilibili.com",
    "bilibili.com",
    "www.youtube.com",
    "youtube.com",
    "youtu.be",
    "twitter.com",
    "x.com",
    "www.facebook.com",
    "wikipedia.org",
    "en.wikipedia.org",
    "zh.wikipedia.org",
    "www.google.com",
    "nodeseek.com",
    "www.nodeseek.com",
    "nodehatch.com",
    "www.nodehatch.com",
    "namatra.de",
    "deepflood.com",
    "www.deepflood.com",
    "nodequality.com",
    "www.nodequality.com",
  ]);
  const JUMP_WHITELIST_DOMAIN_SUFFIXES = [
    "nodeseek.com",
    "deepflood.com",
    "bilibili.com",
    "wikipedia.org",
    "mozilla.org",
  ];

  function isJumpWhitelisted(targetUrl) {
    try {
      const u = new URL(targetUrl);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const host = u.hostname.toLowerCase();
      if (JUMP_WHITELIST_EXACT.has(host)) return true;
      return JUMP_WHITELIST_DOMAIN_SUFFIXES.some((d) => host === d || host.endsWith(`.${d}`));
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

    const utcMs = rec && rec.createdAt ? parseFlexibleDate(rec.createdAt) : 0;
    const validMs = Number.isFinite(utcMs) && utcMs > 0 ? utcMs : 0;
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
        anonymous: Boolean(opts.anonymous),
        onload: (res) => resolve(res),
        onerror: () => reject(new Error("网络请求失败")),
        ontimeout: () => reject(new Error("请求超时")),
      });
    });
  }

  function extractCookiePairFromHeaders(rawHeaders, cookieName) {
    if (!rawHeaders) return "";
    const pairs = [];
    const seen = new Set();
    const targetName = cookieName ? String(cookieName).trim().toLowerCase() : "";
    const escName = targetName ? targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "[a-zA-Z0-9_.-]+";
    const pairRe = new RegExp(`^(${escName})=([^;\\s]+)`, "i");
    for (const ln of String(rawHeaders).split(/\r?\n/)) {
      const headerMatch = ln.match(/^set-cookie:\s*(.+)$/i);
      if (!headerMatch) continue;
      const segments = headerMatch[1].split(/,\s*(?=[a-zA-Z0-9_.-]+=)/);
      for (const seg of segments) {
        const m = seg.trim().match(pairRe);
        if (!m) continue;
        const pair = `${m[1]}=${m[2]}`;
        if (!seen.has(pair)) {
          seen.add(pair);
          pairs.push(pair);
        }
      }
    }
    return pairs.join("; ");
  }

  const _rulingSessionCoalescer = createKeyedInFlight();

  async function ensureRulingsWebSession(forceRefresh = false) {
    if (!forceRefresh && _rulingsWebSession.csrfToken && Date.now() - _rulingsWebSession.ts < 8 * 60 * 1000) {
      return _rulingsWebSession;
    }
    return _rulingSessionCoalescer.run(forceRefresh ? "force" : "cur", async () => {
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
        timeout: 12000,
      });
      if (res.status === 429) {
        throw Object.assign(new Error("rate_limited"), { retryAfter: 60 });
      }
      const json = safeJsonParse(res.responseText || "", null);
      if (res.status < 200 || res.status >= 300 || !json || !json.success || !json.csrfToken) {
        throw new Error((json && json.message) || `HTTP ${res.status}`);
      }
      const cookiePair = extractCookiePairFromHeaders(res.responseHeaders, "ns_search_session");
      _rulingsWebSession = {
        csrfToken: String(json.csrfToken),
        cookiePair,
        ts: Date.now(),
      };
      return _rulingsWebSession;
    });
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
        timeout: 12000,
        anonymous: Boolean(s.cookiePair),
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
    const json = safeJsonParse(res.responseText || "", null);
    if (res.status < 200 || res.status >= 300 || !json || !json.success || !json.data) {
      throw new Error((json && json.message) || `HTTP ${res.status}`);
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
    const url = `https://api.xxboxx.de/api/seek?username=${encodeURIComponent(username)}&limit=100000`;
    let data = null;
    try {
      const resp = await fetchWithTimeout(url, { cache: "no-store", credentials: "omit", timeoutMs: 12000 });
      data = safeJsonParse(await resp.text().catch(() => ""), null);
    } catch (_) {
      const res = await gmHttpRequest({ method: "GET", url, headers: { Accept: "application/json" }, anonymous: true, timeout: 12000 });
      data = safeJsonParse(res.responseText || "", null);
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

  function computePagerWindow(currentPage, totalPages) {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    const cur = Math.min(total, Math.max(1, Math.floor(Number(currentPage) || 1)));
    const items = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i++) items.push({ type: "page", page: i });
      return items;
    }
    let start = Math.max(2, cur - 1);
    let end = Math.min(total - 1, cur + 1);
    if (cur <= 3) {
      start = 2;
      end = Math.min(total - 1, 5);
    } else if (cur >= total - 2) {
      start = Math.max(2, total - 4);
      end = total - 1;
    }
    items.push({ type: "page", page: 1 });
    if (start > 2) items.push({ type: "ellipsis", key: "left" });
    for (let i = start; i <= end; i++) items.push({ type: "page", page: i });
    if (end < total - 1) items.push({ type: "ellipsis", key: "right" });
    items.push({ type: "page", page: total });
    return items;
  }

  const _authResetHooks = new Map();
  const _authLoginHooks = new Map();

  function registerAuthResetHook(id, fn) {
    if (!id || typeof fn !== "function") return;
    _authResetHooks.set(String(id), fn);
  }

  function runAuthResetHooks(prevUid, nextUid) {
    for (const fn of _authResetHooks.values()) {
      try { fn(prevUid, nextUid); } catch (_) {}
    }
  }

  function registerAuthLoginHook(id, fn) {
    if (!id || typeof fn !== "function") return;
    _authLoginHooks.set(String(id), fn);
  }

  function runAuthLoginHooks(nextUid, prevUid) {
    for (const fn of _authLoginHooks.values()) {
      try { fn(nextUid, prevUid); } catch (_) {}
    }
  }

  function parseSearchTerms(query) {
    return String(query || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }

  function matchSearchTarget(fields, terms) {
    if (!terms || terms.length === 0) return true;
    const hay = Array.isArray(fields)
      ? fields.filter(Boolean).join(" ").toLowerCase()
      : String(fields || "").toLowerCase();
    return terms.every((t) => hay.includes(t));
  }

  function matchSpaceOrHubItem(it, terms) {
    if (!it) return false;
    return matchSearchTarget([it.title, it.text, it.category, it.author || it.member_name], terms);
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

  const SEARCH_HISTORY_LIMIT = 8;

  function normalizeSearchQuery(query, kind) {
    const q = String(query ?? "").trim();
    return kind === "user" ? q.replace(/^@+/, "").trim() : q;
  }

  function searchHistoryKey(query, kind = "post") {
    const k = kind === "user" ? "user" : "post";
    return `${k}:${normalizeSearchQuery(query, k).toLowerCase()}`;
  }

  function getSearchHistory() {
    const entries = [];
    for (const raw of Array.isArray(state.searchHistory) ? state.searchHistory : []) {
      const entry = typeof raw === "string" ? { q: raw } : raw;
      if (typeof entry?.q !== "string") continue;
      const kind = entry.kind === "user" ? "user" : "post";
      const q = normalizeSearchQuery(entry.q, kind);
      if (!q) continue;
      const scope = kind === "user" ? "all" : resolveSearchScope(entry.scope, "board");
      entries.push({ q, kind, scope, ts: Number(entry.ts) || 0 });
    }
    // Legacy storage could place older entries ahead of newer ones.
    entries.sort((a, b) => b.ts - a.ts);
    const seen = new Set();
    const recent = [];
    for (const entry of entries) {
      const key = searchHistoryKey(entry.q, entry.kind);
      if (seen.has(key)) continue;
      seen.add(key);
      recent.push(entry);
      if (recent.length === SEARCH_HISTORY_LIMIT) break;
    }
    return recent;
  }

  function saveSearchHistory(entries) {
    const list = entries.slice(0, SEARCH_HISTORY_LIMIT);
    state.searchHistory = list;
    saveJson(LS.SEARCH_HISTORY, list);
    return list;
  }

  function addSearchHistoryEntry(query, kind = "post", scope = "all") {
    const k = kind === "user" ? "user" : "post";
    const q = normalizeSearchQuery(query, k);
    if (!q) return state.searchHistory;
    const key = searchHistoryKey(q, k);
    const recent = getSearchHistory().filter((item) => searchHistoryKey(item.q, item.kind) !== key);
    const item = { q, kind: k, scope: k === "user" ? "all" : resolveSearchScope(scope, "board"), ts: Date.now() };
    return saveSearchHistory([item, ...recent]);
  }

  function removeSearchHistoryEntry(query, kind = "post") {
    const key = searchHistoryKey(query, kind);
    return saveSearchHistory(getSearchHistory().filter((item) => searchHistoryKey(item.q, item.kind) !== key));
  }

  function clearSearchHistory() {
    return saveSearchHistory([]);
  }

  function parseUserCardsFromDoc(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return [];
    const cards = doc.querySelectorAll(".member-list .user-card, .user-card-wrapper .user-card");
    const out = [];
    const seen = new Set();
    for (const card of cards) {
      const linkEl = card.querySelector('.user-head a.Username[href*="/space/"], .user-head a[href*="/space/"]');
      const href = linkEl ? (linkEl.getAttribute("href") || "") : "";
      const uidMatch = href.match(/\/space\/(\d+)/);
      const imgEl = card.querySelector('.user-head img[src*="/avatar/"]');
      const avSrc = imgEl ? (imgEl.getAttribute("src") || "") : "";
      const avMatch = avSrc.match(/\/avatar\/(\d+)\.png/);
      const uid = (uidMatch && uidMatch[1]) || (avMatch && avMatch[1]) || "";
      const nameEl = card.querySelector(".user-head .Username");
      const name = ((nameEl && nameEl.textContent) || (linkEl && linkEl.getAttribute("title")) || "").trim();
      if (!uid && !name) continue;
      const key = uid || name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const statText = (card.querySelector(".user-stat")?.textContent || "").replace(/\s+/g, " ").trim();
      const lvM = statText.match(/等级\s*(Lv\.?\s*\d+)/i) || statText.match(/(Lv\.?\s*\d+)/i);
      const legM = statText.match(/鸡腿\s*(\d+)/);
      const starM = statText.match(/星辰\s*(\d+)/);
      const postM = statText.match(/主题帖?\s*(\d+)/);
      const comM = statText.match(/评论数?\s*(\d+)/);
      const fanM = statText.match(/粉丝\s*(\d+)/);
      const subEl = card.querySelector(".user-head .menu > div");
      const subText = (subEl && subEl.textContent) ? subEl.textContent.replace(/\s+/g, " ").trim() : "";

      const item = {
        uid,
        name: name || `用户 #${uid}`,
        avatar: avSrc || (uid ? `/avatar/${uid}.png` : ""),
        level: lvM ? lvM[1].replace(/\s+/g, " ") : "--",
        legs: legM ? legM[1] : "--",
        stars: starM ? starM[1] : "--",
        posts: postM ? postM[1] : "--",
        comments: comM ? comM[1] : "--",
        fans: fanM ? fanM[1] : "--",
        bio: subText,
        _source: "remote",
      };
      out.push(item);
      if (uid && state.userCache && typeof state.userCache === "object") {
        const prev = state.userCache[uid] || {};
        state.userCache[uid] = {
          ...prev,
          v: prev.v || 1,
          uid,
          name: item.name,
          avatar: item.avatar || prev.avatar,
          ...(item.level !== "--" ? { level: item.level } : {}),
          ...(item.legs !== "--" ? { legs: item.legs } : {}),
          ...(item.stars !== "--" ? { stars: item.stars } : {}),
          ts: Date.now(),
        };
      }
    }
    if (out.length > 0 && state.userCache) {
      pruneTimedCache(state.userCache, 400, 300);
      scheduleSaveJson(LS.USER_CACHE, state.userCache);
    }
    return out;
  }

  function collectLocalSearchHits({ query, channelId = "home", kind = "post", scope = "board" } = {}) {
    const terms = parseSearchTerms(query);
    if (terms.length === 0) return [];
    if (kind === "user") {
      const pool = new Map();
      const addCandidate = (u, srcTag) => {
        if (!u) return;
        const uid = String(u.uid || "").trim();
        const name = String(u.name || u.author || "").trim();
        if (!uid && !name) return;
        if (name === "Seeker" && !uid) return;
        const key = uid ? `u:${uid}` : `n:${name.toLowerCase()}`;
        const prev = pool.get(key) || {};
        pool.set(key, {
          ...prev,
          uid: uid || prev.uid || "",
          name: name || prev.name || `用户 #${uid}`,
          avatar: u.avatar || prev.avatar || (uid ? `/avatar/${uid}.png` : ""),
          level: (u.level && u.level !== "--" ? u.level : prev.level) || "--",
          legs: (u.legs && u.legs !== "--" ? u.legs : prev.legs) || "--",
          stars: (u.stars && u.stars !== "--" ? u.stars : prev.stars) || "--",
          bio: u.bio || prev.bio || "",
          _source: prev._source || srcTag || "local",
        });
      };
      for (const [uidKey, rec] of Object.entries(state.userCache || {})) {
        if (rec) addCandidate({ ...rec, uid: rec.uid || uidKey }, "cache");
      }
      for (const f of state.friends || []) addCandidate(f, "friend");
      for (const f of (state.followData && state.followData.items) || []) addCandidate(f, "follow");
      for (const f of (state.fansData && state.fansData.items) || []) addCandidate(f, "fans");
      for (const m of state.members || []) addCandidate(m, "room");

      const rawLower = String(query || "").trim().toLowerCase();
      return Array.from(pool.values())
        .filter((u) => matchSearchTarget([u.name, u.uid, u.bio], terms))
        .sort((a, b) => {
          const aExact = a.uid === rawLower || (a.name || "").toLowerCase() === rawLower ? 1 : 0;
          const bExact = b.uid === rawLower || (b.name || "").toLowerCase() === rawLower ? 1 : 0;
          if (aExact !== bExact) return bExact - aExact;
          const aPref = (a.name || "").toLowerCase().startsWith(rawLower) ? 1 : 0;
          const bPref = (b.name || "").toLowerCase().startsWith(rawLower) ? 1 : 0;
          return bPref - aPref;
        });
    }

    const effScope = resolveSearchScope(channelId, scope);
    const chObj = Array.isArray(CHANNELS) ? CHANNELS.find((c) => c.id === effScope) : null;
    const targetCatName = chObj ? String(chObj.name || "").trim().toLowerCase() : "";
    const out = [];
    const seenPids = new Set();
    const pushItem = (it, sourceTag) => {
      if (!it || !it.postId) return;
      const pid = String(it.postId);
      if (seenPids.has(pid)) return;
      if (effScope !== "all" && targetCatName) {
        const itemCat = String(it.category || "").trim().toLowerCase();
        if (itemCat && itemCat !== targetCatName) return;
      }
      if (!matchSearchTarget([it.title, it.author, it.category], terms)) return;
      seenPids.add(pid);
      out.push({ ...it, _source: sourceTag });
    };

    const primaryStore = state.channelData && state.channelData[channelId];
    if (primaryStore && Array.isArray(primaryStore.items)) {
      primaryStore.items.forEach((it) => pushItem(it, "channel"));
    }
    if (effScope === "all") {
      for (const [cid, st] of Object.entries(state.channelData || {})) {
        if (cid === channelId || !st || !Array.isArray(st.items)) continue;
        st.items.forEach((it) => pushItem(it, "channel"));
      }
    }
    const readRecs = Object.values(state.readMap || {}).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    for (const rec of readRecs) {
      pushItem(rec, "readMap");
    }
    return out;
  }

  function resolveSearchScope(channelId, preferredScope = "board") {
    if (preferredScope === "all") return "all";
    const cid = String(channelId || "home");
    const channel = CHANNELS.find((c) => c.id === cid);
    return channel?.path.startsWith("/categories/") ? cid : "all";
  }

  function createSearchDispatcher() {
    const guard = createLatestGuard();
    const cache = new Map();
    const CACHE_MAX = 30;
    const CACHE_TTL_MS = 2 * 60 * 1000;

    const getCached = (key) => {
      const hit = cache.get(key);
      if (!hit) return null;
      if (Date.now() - hit.ts > CACHE_TTL_MS) {
        cache.delete(key);
        return null;
      }
      cache.delete(key);
      cache.set(key, hit);
      return hit.val;
    };

    const setCached = (key, val) => {
      if (cache.has(key)) cache.delete(key);
      cache.set(key, { ts: Date.now(), val });
      while (cache.size > CACHE_MAX) {
        const oldest = cache.keys().next().value;
        if (oldest === undefined) break;
        cache.delete(oldest);
      }
    };

    const buildPostSearchUrl = ({ query, scope = "all", page = 1, sortBy = "reply" }) => {
      const p = Math.max(1, Math.floor(Number(page) || 1));
      const params = new URLSearchParams();
      params.set("q", String(query || "").trim());
      if (p > 1) params.set("page", String(p));
      if (sortBy === "post") params.set("sortBy", "postTime");
      if (scope && scope !== "all") params.set("category", String(scope));
      return `/search?${params.toString()}`;
    };

    const emitUpdated = () => {
      try {
        window.dispatchEvent(new CustomEvent("seekchat:search-updated", { detail: { ...state.searchSession } }));
      } catch (_) {}
    };

    const resetSession = () => {
      guard.abort();
      state.searchSession = {
        active: false,
        kind: state.listSearchMode === "user" ? "user" : "post",
        scope: resolveSearchScope(state.activeChannel, state.searchScope),
        query: "",
        sortBy: state.sortMode === "post" ? "post" : "reply",
        items: [],
        userItems: [],
        page: 0,
        noMore: false,
        loading: false,
        error: null,
        fromCache: false,
      };
      emitUpdated();
    };

    const searchPostsRemote = async ({ query, scope = "all", page = 1, sortBy = "reply", parseDocFn, onUpdate } = {}) => {
      const cleanQ = normalizeSearchQuery(query, "post");
      if (!cleanQ) {
        resetSession();
        return state.searchSession;
      }
      const effScope = resolveSearchScope(scope);
      const targetPage = Math.max(1, Math.floor(Number(page) || 1));
      const sess = state.searchSession;
      const sameSearch = sess.active && sess.kind === "post" &&
        sess.query.toLowerCase() === cleanQ.toLowerCase() && sess.scope === effScope && sess.sortBy === sortBy;
      if (targetPage > 1 && (!sameSearch || sess.loading || sess.noMore || sess.page !== targetPage - 1)) return sess;
      if (targetPage === 1 && sameSearch && sess.loading && sess.page === 0) return sess;
      const isNewQuery = targetPage === 1;

      if (targetPage === 1) {
        addSearchHistoryEntry(cleanQ, "post", effScope);
      }

      const cacheKey = `post:${effScope}:${sortBy}:${cleanQ.toLowerCase()}:${targetPage}`;
      const cached = getCached(cacheKey);
      if (cached) {
        guard.next();
        if (isNewQuery) {
          sess.items = [...cached.items];
        } else {
          const seen = new Set(sess.items.map((x) => String(x.postId)));
          for (const it of cached.items) {
            if (!seen.has(String(it.postId))) {
              seen.add(String(it.postId));
              sess.items.push(it);
            }
          }
        }
        sess.active = true;
        sess.kind = "post";
        sess.scope = effScope;
        sess.query = cleanQ;
        sess.sortBy = sortBy;
        sess.page = targetPage;
        sess.noMore = cached.noMore;
        sess.loading = false;
        sess.error = null;
        sess.fromCache = true;
        emitUpdated();
        if (typeof onUpdate === "function") onUpdate(sess);
        return sess;
      }

      const tok = guard.next();
      if (isNewQuery) {
        sess.items = [];
        sess.page = 0;
        sess.noMore = false;
      }
      sess.active = true;
      sess.kind = "post";
      sess.scope = effScope;
      sess.query = cleanQ;
      sess.sortBy = sortBy;
      sess.loading = true;
      sess.error = null;
      sess.fromCache = false;
      emitUpdated();
      if (typeof onUpdate === "function") onUpdate(sess);

      try {
        const url = buildPostSearchUrl({ query: cleanQ, scope: effScope, page: targetPage, sortBy });
        const resp = await fetchWithTimeout(url, { credentials: "include", timeoutMs: 12000, signal: tok.signal });
        if (!guard.isCurrent(tok.seq)) return sess;
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const html = await resp.text();
        if (!guard.isCurrent(tok.seq)) return sess;
        const doc = new DOMParser().parseFromString(html, "text/html");
        const rawRows = typeof parseDocFn === "function" ? parseDocFn(doc) : [];
        const chObj = effScope !== "all" && Array.isArray(CHANNELS) ? CHANNELS.find((c) => c.id === effScope) : null;
        const targetCatLower = chObj ? String(chObj.name || "").trim().toLowerCase() : "";
        const filteredRows = targetCatLower
          ? rawRows.filter((r) => !r.category || String(r.category).trim().toLowerCase() === targetCatLower)
          : rawRows;
        const rowsWithTag = filteredRows.map((r) => ({ ...r, _source: "remote" }));
        setCached(cacheKey, { items: rowsWithTag, noMore: rawRows.length === 0 || rawRows.length < 15 });

        if (isNewQuery) {
          sess.items = rowsWithTag;
        } else {
          const seen = new Set(sess.items.map((x) => String(x.postId)));
          for (const it of rowsWithTag) {
            if (!seen.has(String(it.postId))) {
              seen.add(String(it.postId));
              sess.items.push(it);
            }
          }
        }
        sess.page = targetPage;
        sess.noMore = rawRows.length === 0 || rawRows.length < 15;
      } catch (err) {
        if (!guard.isCurrent(tok.seq) || (err && err.name === "AbortError")) return sess;
        sess.error = (err && err.message) || "搜索请求失败";
      } finally {
        if (guard.isCurrent(tok.seq)) {
          sess.loading = false;
          emitUpdated();
          if (typeof onUpdate === "function") onUpdate(sess);
        }
      }
      return sess;
    };

    const searchUsersRemote = async ({ query, onUpdate } = {}) => {
      const cleanQ = normalizeSearchQuery(query, "user");
      if (!cleanQ) {
        resetSession();
        return state.searchSession;
      }
      const sess = state.searchSession;
      if (sess.active && sess.kind === "user" && sess.loading && sess.query.toLowerCase() === cleanQ.toLowerCase()) return sess;
      addSearchHistoryEntry(cleanQ, "user", "all");
      const cacheKey = `user:${cleanQ.toLowerCase()}`;
      const localHits = collectLocalSearchHits({ query: cleanQ, kind: "user" });
      sess.active = true;
      sess.kind = "user";
      sess.scope = "all";
      sess.query = cleanQ;
      sess.userItems = localHits;
      sess.error = null;

      const cached = getCached(cacheKey);
      if (cached) {
        guard.next();
        const merged = mergeUserLists(localHits, cached);
        sess.userItems = merged;
        sess.loading = false;
        sess.fromCache = true;
        emitUpdated();
        if (typeof onUpdate === "function") onUpdate(sess);
        return sess;
      }

      const tok = guard.next();
      sess.loading = true;
      sess.fromCache = false;
      emitUpdated();
      if (typeof onUpdate === "function") onUpdate(sess);

      try {
        const [exactUid, memberCards] = await Promise.all([
          resolveUidByUsername(cleanQ).catch(() => ""),
          (async () => {
            try {
              const resp = await fetchWithTimeout(`/member?q=${encodeURIComponent(cleanQ)}`, {
                credentials: "include",
                timeoutMs: 10000,
                signal: tok.signal,
              });
              if (resp.ok) {
                const html = await resp.text();
                if (!guard.isCurrent(tok.seq)) return [];
                const doc = new DOMParser().parseFromString(html, "text/html");
                const directCards = parseUserCardsFromDoc(doc);
                if (directCards.length > 0) return directCards;
              }
            } catch (err) {
              if (err && err.name === "AbortError") throw err;
            }
            if (guard.isCurrent(tok.seq) && typeof document !== "undefined" && document.body) {
              const iframeCards = await withHiddenIframe(`/member?q=${encodeURIComponent(cleanQ)}`, {
                pollMs: 240,
                timeoutMs: 5500,
                signal: tok.signal,
                onPoll(idoc, attempts, finish) {
                  if (!guard.isCurrent(tok.seq)) {
                    finish([]);
                    return;
                  }
                  const cards = parseUserCardsFromDoc(idoc);
                  const emptyHint = idoc.querySelector(".member-list .empty, .member-list h1");
                  if (cards.length > 0 || (emptyHint && attempts > 8) || attempts > 18) {
                    finish(cards);
                  }
                },
              });
              return Array.isArray(iframeCards) ? iframeCards : [];
            }
            return [];
          })(),
        ]);

        if (!guard.isCurrent(tok.seq)) return sess;
        const remoteList = [...memberCards];
        if (exactUid) {
          const rec = (state.userCache && state.userCache[exactUid]) || {};
          remoteList.unshift({
            uid: String(exactUid),
            name: rec.name || cleanQ,
            avatar: rec.avatar || `/avatar/${exactUid}.png`,
            level: rec.level || "--",
            legs: rec.legs || "--",
            stars: rec.stars || "--",
            _source: "exact",
          });
        }
        setCached(cacheKey, remoteList);
        sess.userItems = mergeUserLists(localHits, remoteList);
      } catch (err) {
        if (!guard.isCurrent(tok.seq) || (err && err.name === "AbortError")) return sess;
        sess.error = (err && err.message) || "用户搜索失败";
      } finally {
        if (guard.isCurrent(tok.seq)) {
          sess.loading = false;
          emitUpdated();
          if (typeof onUpdate === "function") onUpdate(sess);
        }
      }
      return sess;
    };

    const mergeUserLists = (localList, remoteList) => {
      const map = new Map();
      const ingest = (u) => {
        if (!u) return;
        const uid = String(u.uid || "").trim();
        const name = String(u.name || "").trim();
        if (!uid && !name) return;
        const k = uid || name.toLowerCase();
        const prev = map.get(k) || {};
        map.set(k, {
          ...prev,
          ...u,
          uid: uid || prev.uid || "",
          name: name || prev.name || `用户 #${uid}`,
          avatar: u.avatar || prev.avatar || (uid ? `/avatar/${uid}.png` : ""),
          level: (u.level && u.level !== "--" ? u.level : prev.level) || "--",
          legs: (u.legs && u.legs !== "--" ? u.legs : prev.legs) || "--",
          stars: (u.stars && u.stars !== "--" ? u.stars : prev.stars) || "--",
        });
      };
      for (const u of remoteList || []) ingest(u);
      for (const u of localList || []) ingest(u);
      return Array.from(map.values());
    };

    const clearCache = () => cache.clear();

    return {
      resolveScope: resolveSearchScope,
      buildPostSearchUrl,
      searchPostsRemote,
      searchUsersRemote,
      resetSession,
      clearCache,
    };
  }

  function gmRequestJson(url, { method = "GET", headers = {}, body = null, anonymous = true, withCredentials = false, timeout = 15000, signal = null } = {}) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        const abErr = new Error("Aborted");
        abErr.name = "AbortError";
        reject(abErr);
        return;
      }
      const upper = String(method || "GET").toUpperCase();
      const hasBody = body !== null && body !== undefined && upper !== "GET" && upper !== "HEAD";
      const payload = hasBody ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined;
      const reqHeaders = {
        Accept: "application/json, text/plain, */*",
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
        ...headers,
      };
      const parseResponse = (status, text) => {
        const json = safeJsonParse(text || "", null);
        if (status >= 200 && status < 300) {
          return { status, data: json !== null ? json : text };
        }
        const errMsg = (json && (json.message || json.error || json.msg || json.detail)) || `HTTP ${status}`;
        const err = new Error(String(errMsg));
        err.status = status;
        err.data = json;
        throw err;
      };
      if (typeof GM_xmlhttpRequest === "function") {
        let settled = false;
        let onAbort = null;
        const reqHandle = GM_xmlhttpRequest({
          method: upper,
          url,
          headers: reqHeaders,
          data: payload,
          anonymous: Boolean(anonymous),
          withCredentials: Boolean(withCredentials),
          timeout,
          onload: (res) => {
            if (settled) return;
            settled = true;
            if (signal && onAbort) { try { signal.removeEventListener("abort", onAbort); } catch (_) {} }
            try { resolve(parseResponse(res.status, res.responseText || "")); } catch (err) { reject(err); }
          },
          onerror: () => {
            if (settled) return;
            settled = true;
            if (signal && onAbort) { try { signal.removeEventListener("abort", onAbort); } catch (_) {} }
            reject(new Error("网络请求失败"));
          },
          ontimeout: () => {
            if (settled) return;
            settled = true;
            if (signal && onAbort) { try { signal.removeEventListener("abort", onAbort); } catch (_) {} }
            reject(new Error("请求超时"));
          },
        });
        if (signal) {
          onAbort = () => {
            if (settled) return;
            settled = true;
            if (reqHandle && typeof reqHandle.abort === "function") { try { reqHandle.abort(); } catch (_) {} }
            const abErr = new Error("Aborted");
            abErr.name = "AbortError";
            reject(abErr);
          };
          signal.addEventListener("abort", onAbort, { once: true });
        }
        return;
      }
      fetchWithTimeout(url, {
        method: upper,
        headers: reqHeaders,
        body: payload,
        credentials: withCredentials ? "include" : (anonymous ? "omit" : "same-origin"),
        timeoutMs: timeout,
        signal,
      })
        .then(async (resp) => parseResponse(resp.status, await resp.text().catch(() => "")))
        .then(resolve, reject);
    });
  }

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
    return [parseInt(n.slice(1, 3), 16), parseInt(n.slice(3, 5), 16), parseInt(n.slice(5, 7), 16)];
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

  const searchDispatcher = createSearchDispatcher();
  function getSearchDispatcher() {
    return searchDispatcher;
  }

  registerAuthResetHook("core-utils", () => {
    searchDispatcher.resetSession();
    searchDispatcher.clearCache();
    clearSearchHistory();
    state.userCache = {};
    safeRemoveLs(LS.USER_CACHE);
    state.rulingCache = {};
    safeRemoveLs(LS.RULING_CACHE);
    state.lastSpeakCache = {};
    safeRemoveLs(LS.LAST_SPEAK_CACHE);
    if (_collectionsAbortCtrl) {
      try { _collectionsAbortCtrl.abort(); } catch (_) {}
      _collectionsAbortCtrl = null;
    }
    _collectionsPromise = null;
    state.collectedSet = new Set();
    state.collectionsLoaded = false;
    if (state.hubData && typeof state.hubData === "object") {
      state.hubData.collections = { items: [], page: 0, loading: false, noMore: false, error: null };
    }
    safeRemoveLs(LS.COLLECTIONS);
    ++_blockListRevision;
    state.blockListState = { items: [], loading: false, loaded: false, error: null };
    state.blacklist = [];
    rebuildBlacklistSet();
    safeRemoveLs(LS.BLACKLIST);
    safeRemoveLs(LS.BLACKLIST_TS);
    state.friends = [];
    state.removedFriends = new Set();
    state.removedFans = new Set();
    safeRemoveLs(LS.FRIENDS);
    safeRemoveLs(LS.REMOVED_FRIENDS);
    state.seekViewerCache = { username: "", uid: "" };
    safeRemoveLs(LS.SEEK_VIEWER_CACHE);
    _rulingInFlight.clear();
  });

  function abortAllPostPageRequests() {
    for (const key of ["_nextPageAbortCtrl", "_prevPageAbortCtrl", "_crossPageAbortCtrl", "_pinAbortCtrl"]) {
      if (state[key]) {
        try { state[key].abort(); } catch (_) {}
        state[key] = null;
      }
    }
  }

  function mergeIndexedPagesOrdered(existingItems, pageBuckets, startContigPage, keyFn, { prependNewer = false } = {}) {
    const seen = new Set();
    const outExisting = [];
    for (const item of existingItems || []) {
      const k = keyFn ? keyFn(item) : "";
      if (k) {
        if (seen.has(k)) continue;
        seen.add(k);
      }
      outExisting.push(item);
    }
    const orderedPages = Array.from(pageBuckets.keys())
      .filter((p) => p <= startContigPage)
      .sort((a, b) => a - b);
    const newlyCollected = [];
    for (const p of orderedPages) {
      for (const item of pageBuckets.get(p) || []) {
        const k = keyFn ? keyFn(item) : "";
        if (k) {
          if (seen.has(k)) continue;
          seen.add(k);
        }
        newlyCollected.push(item);
      }
    }
    return prependNewer ? [...newlyCollected, ...outExisting] : [...outExisting, ...newlyCollected];
  }

  function computeRailAnchors(totalPages, maxSlots = 11) {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    if (total <= 5) return [];
    const cap = Math.max(5, Math.floor(Number(maxSlots) || 11));
    if (total <= cap) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const out = [1];
    for (let i = 1; i < cap - 1; i++) {
      const p = Math.round(1 + (i * (total - 1)) / (cap - 1));
      if (p > out[out.length - 1] && p < total) out.push(p);
    }
    if (out[out.length - 1] !== total) out.push(total);
    return out;
  }

