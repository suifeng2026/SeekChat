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

  function isSafeDictKey(k) {
    const s = String(k ?? "");
    return Boolean(s) && s !== "__proto__" && s !== "constructor" && s !== "prototype";
  }

  function safeJsonParse(text, fallback = null) {
    if (typeof text !== "string" || !text.trim()) return fallback;
    try {
      return JSON.parse(text, (k, v) => (k !== "" && !isSafeDictKey(k) ? undefined : v));
    } catch (_) {
      return fallback;
    }
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return safeJsonParse(raw, fallback);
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
      if (typeof GM_setValue === "function") {
        GM_setValue(k, "");
        return true;
      }
    } catch (_) {}
    return false;
  }

  function _getSecretUidContext() {
    const hasState = typeof state === "object" && state !== null;
    const hasUidField = hasState && Object.prototype.hasOwnProperty.call(state, "currentUserId");
    const numUid = hasUidField ? Number(state.currentUserId) : 0;
    const uid = Number.isInteger(numUid) && numUid > 0 ? String(numUid) : "";
    return { hasUidField, uid };
  }

  function secureGetScopedSecret(baseKey) {
    const k = String(baseKey || "").trim();
    if (!k) return "";
    const { hasUidField, uid } = _getSecretUidContext();
    const ownerKey = `${k}:owner`;
    if (uid) {
      const scoped = String(secureGet(`${k}:uid:${uid}`, "") || "").trim();
      if (scoped) return scoped;
      const legacy = String(secureGet(k, "") || "").trim();
      if (!legacy) return "";
      const owner = String(secureGet(ownerKey, "") || "").trim();
      if (!owner || owner === uid) {
        secureSet(ownerKey, uid);
        secureSet(`${k}:uid:${uid}`, legacy);
        secureDelete(k);
        return legacy;
      }
      return "";
    }
    if (hasUidField) return "";
    const owner = String(secureGet(ownerKey, "") || "").trim();
    if (owner) return "";
    return String(secureGet(k, "") || "").trim();
  }

  function secureSetScopedSecret(baseKey, val) {
    const k = String(baseKey || "").trim();
    if (!k) return false;
    const clean = String(val || "").trim();
    const { hasUidField, uid } = _getSecretUidContext();
    const ownerKey = `${k}:owner`;
    if (uid) {
      if (clean) {
        secureSet(`${k}:uid:${uid}`, clean);
        secureSet(ownerKey, uid);
        secureDelete(k);
        return true;
      }
      secureDelete(`${k}:uid:${uid}`);
      if (String(secureGet(ownerKey, "") || "").trim() === uid) {
        secureDelete(k);
      }
      return true;
    }
    if (hasUidField) return false;
    if (clean) return secureSet(k, clean);
    return secureDelete(k);
  }

  function secureDeleteScopedSecret(baseKey) {
    const k = String(baseKey || "").trim();
    if (!k) return false;
    const { hasUidField, uid } = _getSecretUidContext();
    const ownerKey = `${k}:owner`;
    if (uid) {
      secureDelete(`${k}:uid:${uid}`);
      const owner = String(secureGet(ownerKey, "") || "").trim();
      if (!owner || owner === uid) secureDelete(k);
      return true;
    }
    if (hasUidField) return false;
    return secureDelete(k);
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

    const existingMailOwner = String(secureGet(`${LS.SEEK_MAIL_KEY}:owner`, "") || "").trim();
    let mailKey = String(secureGet(LS.SEEK_MAIL_KEY, "") || "");
    const legacyMailKey = readLegacyLs(LS.SEEK_MAIL_KEY);
    if (legacyMailKey !== null) {
      const cleanMail = String(legacyMailKey || "").trim();
      if (cleanMail && !mailKey && !existingMailOwner) {
        mailKey = cleanMail;
        secureSet(LS.SEEK_MAIL_KEY, cleanMail);
      }
      safeRemoveLs(LS.SEEK_MAIL_KEY);
    }
    state.seekMailKey = secureGetScopedSecret(LS.SEEK_MAIL_KEY);

    const niKeyName = (typeof LS !== "undefined" && LS && LS.NODEIMAGE_API_KEY) || "nsc_nodeimage_api_key";
    const existingNiOwner = String(secureGet(`${niKeyName}:owner`, "") || "").trim();
    let niKey = String(secureGet(niKeyName, "") || "");
    const legacyNiKey = readLegacyLs(niKeyName);
    if (legacyNiKey !== null) {
      const cleanNi = String(legacyNiKey || "").trim();
      if (cleanNi && !niKey && !existingNiOwner) {
        niKey = cleanNi;
        secureSet(niKeyName, cleanNi);
      }
      safeRemoveLs(niKeyName);
    }

    let plugins = secureGet(LS.USER_PLUGINS, null);
    if (typeof plugins === "string") {
      plugins = safeJsonParse(plugins, null);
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
      memberName: (url.pathname === "/member" || url.pathname === "/member/") ? (url.searchParams.get("t") || "").trim() : "",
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
      const resolved = typeof val === "function" ? val() : val;
      saveJson(key, resolved);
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

  async function nscIdbGetResult(key) {
    const db = await openNscIdb();
    if (!db) return { ok: false, value: null };
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok, value = null) => {
        if (settled) return;
        settled = true;
        resolve({ ok, value });
      };
      try {
        const tx = db.transaction("kv", "readonly");
        tx.onerror = () => finish(false, null);
        tx.onabort = () => finish(false, null);
        const req = tx.objectStore("kv").get(String(key));
        req.onsuccess = () => finish(true, req.result === undefined ? null : req.result);
        req.onerror = () => finish(false, null);
      } catch (_) {
        finish(false, null);
      }
    });
  }

  async function nscIdbGet(key) {
    const res = await nscIdbGetResult(key);
    return res.value;
  }
  const _defaultNscIdbGetResult = nscIdbGetResult;
  const _defaultNscIdbGet = nscIdbGet;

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
    const val = String(dataUrl || "").trim();
    if (!val) return deletePaneSkinLocalImage(id);
    if (!_isSafeLocalImageData(val)) return false;
    const ok = await nscIdbSet(`pane_skin_img_${id}`, val);
    if (ok) _paneSkinLocalCache.set(id, val);
    return ok;
  }

  async function deletePaneSkinLocalImage(paneId) {
    const id = String(paneId || "").trim();
    if (!id) return false;
    _paneSkinLocalCache.delete(id);
    return nscIdbDelete(`pane_skin_img_${id}`);
  }

  function _isSafeLocalImageData(val) {
    const s = String(val || "").trim();
    if (!s) return false;
    return /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|ico);base64,[a-z0-9+/=]+$/i.test(s);
  }

  let _baseOrbLocalCache = "";
  async function saveBaseOrbLocalImage(dataUrl) {
    const val = String(dataUrl || "").trim();
    if (!val) return deleteBaseOrbLocalImage();
    if (!_isSafeLocalImageData(val)) return false;
    const ok = await nscIdbSet("base_orb_local_img", val);
    if (ok) _baseOrbLocalCache = val;
    return ok;
  }

  async function getBaseOrbLocalImage() {
    if (_baseOrbLocalCache && _isSafeLocalImageData(_baseOrbLocalCache)) return _baseOrbLocalCache;
    const val = await nscIdbGet("base_orb_local_img");
    if (typeof val === "string" && _isSafeLocalImageData(val)) _baseOrbLocalCache = val;
    else _baseOrbLocalCache = "";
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
    for (const k of Object.keys(mapObj)) {
      if (!isSafeDictKey(k)) delete mapObj[k];
    }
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
      const safeTarget = safeUrl(url, true);
      const baseOrigin = typeof location !== "undefined" && location?.origin && location.origin !== "null"
        ? location.origin
        : "https://www.nodeseek.com";
      let sameOriginUrl = "";
      if (safeTarget) {
        if (safeTarget.startsWith("/") && !safeTarget.startsWith("//") && !safeTarget.startsWith("/\\")) {
          sameOriginUrl = safeTarget;
        } else {
          try {
            const parsed = new URL(safeTarget, baseOrigin);
            if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.origin === baseOrigin) {
              sameOriginUrl = `${parsed.pathname}${parsed.search}${parsed.hash}`;
            }
          } catch (_) {}
        }
      }
      if (!sameOriginUrl) {
        resolve(null);
        return;
      }
      const iframe = document.createElement("iframe");
      iframe.className = "nsc-background-frame";
      iframe.title = "后台原站数据";
      iframe.tabIndex = -1;
      if (typeof iframe.setAttribute === "function") iframe.setAttribute("aria-hidden", "true");
      iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:900px;height:600px;opacity:0;pointer-events:none;border:0;";
      iframe.src = sameOriginUrl;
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
      const retryRaw = resp.headers && typeof resp.headers.get === "function" ? resp.headers.get("Retry-After") : null;
      if (retryRaw != null && String(retryRaw).trim()) {
        const s = String(retryRaw).trim();
        const ms = /^\d+$/.test(s) ? Number(s) * 1000 : Date.parse(s) - Date.now();
        if (Number.isFinite(ms) && ms > 0) err.retryAfterMs = ms;
      }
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
        anonymous: opts.anonymous !== false,
        onload: (res) => resolve(res),
        onerror: () => reject(new Error("网络请求失败")),
        ontimeout: () => reject(new Error("请求超时")),
      });
    });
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
      const isFormData = typeof FormData === "function" && body instanceof FormData;
      const payload = hasBody ? (isFormData || typeof body === "string" ? body : JSON.stringify(body)) : undefined;
      const hasContentType = Boolean(headers && (headers["Content-Type"] || headers["content-type"]));
      const reqHeaders = {
        Accept: "application/json, text/plain, */*",
        ...(hasBody && !isFormData && !hasContentType ? { "Content-Type": "application/json" } : {}),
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

  function normalizePostUrl(rawUrl, fallbackPostId = "", opts = {}) {
    const raw = String(rawUrl ?? "").replace(_CTRL_CHARS_RE, "").trim();
    const fallbackPid = String(fallbackPostId ?? "").trim();
    const buildFallback = () => (/^[1-9]\d*$/.test(fallbackPid) ? `/post-${fallbackPid}-1` : "");
    if (!raw) return buildFallback();
    if (/^[1-9]\d*$/.test(raw)) return `/post-${raw}-1`;
    if (/^(?:javascript|data|vbscript|file|blob):/i.test(raw) || raw.startsWith("//") || raw.startsWith("/\\")) {
      return buildFallback();
    }
    try {
      const origin = typeof location !== "undefined" && location?.origin && location.origin !== "null"
        ? location.origin
        : "https://www.nodeseek.com";
      const parsed = new URL(raw, origin);
      const allowedHost = parsed.origin === origin || (parsed.protocol === "https:" && parsed.hostname === "www.nodeseek.com");
      if (!allowedHost) return buildFallback();
      const m = parsed.pathname.match(/^\/post-([1-9]\d*)(?:-([1-9]\d*))?\/?$/);
      if (!m) return buildFallback();
      const base = `/post-${m[1]}-${m[2] || "1"}`;
      if (opts && opts.keepHash && /^#[a-zA-Z0-9_-]{1,32}$/.test(parsed.hash)) {
        return `${base}${parsed.hash}`;
      }
      return base;
    } catch (_) {
      return buildFallback();
    }
  }

  async function fetchPostPageDoc(target, opts = {}) {
    const raw = String(target ?? "").trim();
    const isPid = /^[1-9]\d*$/.test(raw);
    const url = normalizePostUrl(raw);
    if (!url) return null;
    const fetchOpts = { credentials: "include" };
    if (opts && opts.signal) fetchOpts.signal = opts.signal;
    if (opts && opts.cache) fetchOpts.cache = opts.cache;
    const resp = await fetchWithTimeout(url, fetchOpts);
    if (!resp.ok) {
      if (isPid && opts?.throwOnError !== true) return null;
      const err = new Error(`HTTP ${resp.status}`);
      err.status = resp.status;
      if (opts?.includeErrorBody) {
        try { err.bodyText = await resp.text(); } catch (_) { err.bodyText = ""; }
      }
      throw err;
    }
    return new DOMParser().parseFromString(await resp.text(), "text/html");
  }

  function parseTempScriptConfig(doc) {
    const el = doc
      ? (typeof doc.getElementById === "function"
          ? doc.getElementById("temp-script")
          : (typeof doc.querySelector === "function" ? doc.querySelector("#temp-script") : null))
      : null;
    if (!el || !el.textContent) return null;
    const raw = el.textContent.trim();
    if (!raw) return null;
    try {
      if (raw.startsWith("{")) return safeJsonParse(raw, null);
      const bin = atob(raw);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return safeJsonParse(new TextDecoder("utf-8").decode(bytes), null);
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
    const pickTsField = (obj, keys) => {
      if (!obj || typeof obj !== "object") return "";
      for (const k of keys) {
        const v = obj[k];
        if (v !== undefined && v !== null && v !== false && v !== 0) {
          const s = String(v).trim();
          if (s && s !== "0") return typeof v === "number" ? v : s;
        }
      }
      return "";
    };
    const pickEditedAt = (obj) => {
      const edited = pickTsField(obj, ["editTime", "editedAt", "edited_at", "updatedAt", "updated_at", "lastEditTime", "modifyTime"]);
      if (!edited) return "";
      const created = pickTsField(obj, ["createdAt", "created_at", "createTime", "time"]);
      if (created) {
        const editMs = parseFlexibleDate(edited);
        const createdMs = parseFlexibleDate(created);
        if (!Number.isFinite(editMs) || !Number.isFinite(createdMs) || editMs - createdMs <= 5000) {
          return "";
        }
      }
      return edited;
    };
    const opRawMd = pickRawMd(pd);
    const opEditedAt = pickEditedAt(pd);
    for (const c of comments) {
      const floorNum = c.floorIndex !== undefined && c.floorIndex !== null ? Number(c.floorIndex) : NaN;
      const floorKey = Number.isFinite(floorNum) ? String(floorNum) : "";
      if (!floorKey) continue;
      const cRawMd = pickRawMd(c) || (floorKey === "0" ? opRawMd : "");
      const cEditedAt = pickEditedAt(c) || (floorKey === "0" ? opEditedAt : "");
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
        editedAt: cEditedAt,
      });
    }
    if ((opRawMd || opEditedAt) && !map.has("0")) {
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
        editedAt: opEditedAt,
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

  function normalizePostRank(raw) {
    if (raw === undefined || raw === null || raw === "") return 0;
    const n = Number(raw);
    if (Number.isInteger(n) && ((n >= 0 && n <= 6) || n === 255)) return n;
    const s = String(raw).trim();
    if (!s) return 0;
    if (s.includes("私有") || /private/i.test(s)) return 255;
    const m = s.match(/Lv\.?\s*(\d+)/i);
    if (m) {
      const lv = Number(m[1]);
      if (Number.isInteger(lv) && ((lv >= 0 && lv <= 6) || lv === 255)) return lv;
    }
    return 0;
  }

  function _hasLockIconInNode(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = String(el.tagName || "").toUpperCase();
    const cls = String(el.className || "");
    if (tag === "USE") {
      const href = (el.getAttribute && (el.getAttribute("href") || el.getAttribute("xlink:href"))) || "";
      if (/#lock\b/i.test(href)) return true;
    }
    if ((tag === "SVG" || tag === "I") && /\block\b|icon-lock|post-lock/i.test(cls)) return true;
    if (typeof el.querySelector === "function") {
      try {
        if (el.querySelector('use[href="#lock"], use[xlink\\:href="#lock"], svg[class*="lock"], i[class*="lock"]')) {
          return true;
        }
      } catch (_) {}
    }
    if (typeof el.querySelectorAll === "function") {
      try {
        for (const ch of el.querySelectorAll("use, svg, i")) {
          const ct = String(ch.tagName || "").toUpperCase();
          if (ct === "USE") {
            const href = (ch.getAttribute && (ch.getAttribute("href") || ch.getAttribute("xlink:href"))) || "";
            if (/#lock\b/i.test(href)) return true;
          } else if (/\block\b|icon-lock|post-lock/i.test(String(ch.className || ""))) {
            return true;
          }
        }
      } catch (_) {}
    }
    return false;
  }

  function _hasExplicitRankClass(el) {
    if (!el || el.nodeType !== 1) return false;
    const cls = String(el.className || "");
    return /(?:^|\s)(?:nsc-rank-badge|rank-badge|lock-badge|read-rank|post-rank|permission-badge|post-lock|info-rank)(?:\s|$)/i.test(cls);
  }

  function _parseExplicitRankPhrase(txt, titleAttr = "") {
    const s = String(txt || "").trim();
    if (s) {
      if (/^(?:🔒\s*)?(?:私有|仅作者可见|私密帖子|private)$/i.test(s)) return 255;
      const m = s.match(/^(?:🔒\s*)?(?:Lv\.?\s*([1-6])\+?|仅\s*Lv\.?\s*([1-6])\+?\s*可见|Lv\.?\s*([1-6])\+?\s*可见|需\s*Lv\.?\s*([1-6])\+?(?:\s*及以上)?|阅读(?:等级|权限)(?:限制)?\s*[:：]?\s*(?:需\s*)?(?:Lv\.?\s*)?([1-6])\+?)[\s]*$/i);
      if (m) {
        const lv = Number(m[1] || m[2] || m[3] || m[4] || m[5]);
        if (Number.isInteger(lv) && lv >= 1 && lv <= 6) return lv;
      }
    }
    const t = String(titleAttr || "").trim();
    if (t && /(?:阅读(?:等级|权限)|需\s*Lv\.?\s*[1-6]|仅\s*Lv\.?\s*[1-6]|私有帖子|仅作者可见)/i.test(t)) {
      if (/私有|仅作者可见|private/i.test(t)) return 255;
      const tm = t.match(/Lv\.?\s*([1-6])/i);
      if (tm) {
        const lv = Number(tm[1]);
        if (Number.isInteger(lv) && lv >= 1 && lv <= 6) return lv;
      }
    }
    return 0;
  }

  function extractRankFromDomBadge(el) {
    if (!el || el.nodeType !== 1) return 0;
    const txt = (el.textContent || "").trim();
    const titleAttr = (typeof el.getAttribute === "function" && el.getAttribute("title")) || "";
    const explicit = _parseExplicitRankPhrase(txt, titleAttr);
    if (explicit > 0) return explicit;
    if (_hasLockIconInNode(el) || _hasExplicitRankClass(el)) {
      if (/私有|仅作者可见|private/i.test(txt) || /私有|仅作者可见|private/i.test(titleAttr)) return 255;
      const lvM = txt.match(/Lv\.?\s*([1-6])/i) || titleAttr.match(/Lv\.?\s*([1-6])/i);
      if (lvM) return Number(lvM[1]);
      const bareM = txt.match(/^([1-6])$/);
      if (bareM) return Number(bareM[1]);
    }
    return 0;
  }

  function extractAuthoritativePostRankFromDoc(doc) {
    if (!doc) return { known: false, rank: 0 };
    const cfg = parseTempScriptConfig(doc);
    const pd = cfg && cfg.postData;
    if (pd && typeof pd === "object") {
      const rawRank = pd.rank ?? pd.readRank ?? pd.readLevel;
      if (rawRank !== undefined && rawRank !== null && rawRank !== "") {
        return { known: true, rank: normalizePostRank(rawRank) };
      }
    }
    const titleWrap = doc.querySelector && doc.querySelector(".nsk-post .post-title");
    if (titleWrap) {
      const nodes = titleWrap.querySelectorAll
        ? Array.from(titleWrap.querySelectorAll("span, small, sup, em, a, i, svg, [class*='lock'], [class*='rank'], [class*='badge'], [title]"))
        : [];
      for (const el of nodes) {
        if (String(el.tagName || "").toUpperCase() === "H1") continue;
        const parsed = extractRankFromDomBadge(el);
        if (parsed > 0) return { known: true, rank: parsed };
      }
    }
    return { known: false, rank: 0 };
  }

  function extractPostRankFromDoc(doc) {
    return extractAuthoritativePostRankFromDoc(doc).rank;
  }

  function extractPostTitleAndRank(containerEl, titleEl, doc = null) {
    const docRes = doc ? extractAuthoritativePostRankFromDoc(doc) : { known: false, rank: 0 };
    let rank = docRes.rank;
    const rankKnown = Boolean(docRes.known);
    let title = "";
    const inspectNodeForRank = (el) => {
      if (!el || rankKnown || rank > 0) return;
      const cand = extractRankFromDomBadge(el);
      if (cand > 0) rank = cand;
    };
    const isRankBadgeNode = (el) => {
      if (!el || el.nodeType !== 1) return false;
      if (_hasLockIconInNode(el)) return true;
      if (_hasExplicitRankClass(el)) return true;
      const tag = String(el.tagName || "").toUpperCase();
      const txt = (el.textContent || "").trim();
      const titleAttr = (typeof el.getAttribute === "function" && el.getAttribute("title")) || "";
      if ((tag === "SPAN" || tag === "SMALL" || tag === "SUP" || tag === "EM") && _parseExplicitRankPhrase(txt, titleAttr) > 0) {
        return true;
      }
      return false;
    };

    if (titleEl && typeof titleEl.cloneNode === "function") {
      const clone = titleEl.cloneNode(true);
      const badgeNodes = clone.querySelectorAll
        ? Array.from(clone.querySelectorAll("span, small, sup, em, i, svg, [class*='lock'], [class*='rank'], [class*='badge'], [title]"))
        : [];
      for (const node of badgeNodes) {
        if (!node.parentNode) continue;
        if (isRankBadgeNode(node)) {
          inspectNodeForRank(node);
          node.remove();
        }
      }
      title = (clone.textContent || "").replace(/\s+/g, " ").trim();
    } else if (titleEl) {
      title = String(titleEl.textContent || "").replace(/\s+/g, " ").trim();
    }

    // 仅扫描标题容器 .post-title 内部（严禁扫描 .post-info，避免把 1~6 条评论数/浏览量误判为阅读等级限制）
    if (!rankKnown && rank === 0 && containerEl) {
      const titleWrap =
        (typeof containerEl.querySelector === "function" && containerEl.querySelector(".post-title")) ||
        (titleEl && titleEl.parentElement) ||
        (containerEl !== titleEl ? containerEl : null);
      if (titleWrap) {
        const extraNodes = typeof titleWrap.querySelectorAll === "function"
          ? Array.from(titleWrap.querySelectorAll("span, small, sup, em, [class*='lock'], [class*='rank'], [class*='badge'], [title]"))
          : [];
        for (const el of extraNodes) {
          if (el === titleEl) continue;
          inspectNodeForRank(el);
          if (rank > 0) break;
        }
        if (rank === 0) {
          for (const node of Array.from(titleWrap.childNodes || [])) {
            if (node === titleEl || (node.contains && titleEl && node.contains(titleEl))) continue;
            if (node.nodeType === 1) inspectNodeForRank(node);
            if (rank > 0) break;
          }
        }
      }
    }

    return { title, rank, rankKnown };
  }

  function renderPostRankBadgeHtml(rank, opts = {}) {
    const r = normalizePostRank(rank);
    if (r <= 0) return "";
    const isPrivate = r === 255;
    const label = isPrivate ? "私有" : `Lv.${r}`;
    const tip = isPrivate ? "私有帖子（仅作者或特定权限可见）" : `阅读等级限制：需 Lv.${r} 及以上`;
    const cls = `nsc-rank-badge${isPrivate ? " is-private" : ""}${opts && opts.compact ? " is-compact" : ""}`;
    const lockSvg = typeof ICONS !== "undefined" && ICONS && ICONS.lock ? ICONS.lock : "";
    return `<span class="${cls}" data-rank="${r}" title="${escHtml(tip)}">${lockSvg}<span>${label}</span></span>`;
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
    if (ymdHm && !/z$/i.test(s) && !ymdHm[8]) {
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

  function formatUtcMsToBeijingStr(utcMs) {
    if (!utcMs || Number.isNaN(utcMs)) return "";
    const bj = new Date(utcMs + 8 * 3600000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}:${pad(bj.getUTCSeconds())}`;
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

  function getLevelTierNumber(levelText) {
    const m = String(levelText || "").match(/(\d+)/);
    if (!m) return 0;
    const n = Number(m[1]);
    if (!Number.isInteger(n) || n < 1) return 0;
    return n >= 9 ? 9 : n;
  }

  function resolveEffectiveLevel(levelText, legs) {
    const rawText = String(levelText || "").trim();
    const lvMatch = rawText.match(/(\d+)/);
    const officialLv = lvMatch ? Number(lvMatch[1]) : 0;
    const numLegs = Number(String(legs ?? "").replace(/,/g, "").trim());
    const hasLegs = Number.isFinite(numLegs) && numLegs >= 0;
    const calcLv = hasLegs && numLegs >= 100 ? Math.floor(Math.sqrt(numLegs) / 10) : 0;
    const isExtended = officialLv >= 6 && calcLv > 6;
    const effectiveLv = isExtended ? calcLv : (Number.isInteger(officialLv) && officialLv > 0 ? officialLv : 0);
    const label = effectiveLv > 0 ? `Lv ${effectiveLv}` : (rawText && rawText !== "--" ? rawText : "");
    const nextReq = isExtended ? ((effectiveLv + 1) * 10) ** 2 : 0;
    const tooltip = isExtended
      ? `官方上限 Lv 6 · 按鸡腿公式 (N×10)² 换算真实等级 Lv ${effectiveLv}（当前 ${Math.floor(numLegs)} 鸡腿，升至 Lv ${effectiveLv + 1} 需 ${nextReq} 鸡腿）`
      : "";
    return {
      officialLv: Number.isInteger(officialLv) && officialLv >= 0 ? officialLv : 0,
      effectiveLv,
      isExtended,
      label,
      tier: effectiveLv >= 9 ? 9 : effectiveLv,
      nextReq,
      tooltip,
    };
  }

  function getTotalUnreadCount() {
    const counts = (typeof state !== "undefined" && state && state.unreadCounts) ? state.unreadCounts : {};
    const msgTotal =
      typeof state !== "undefined" && state && state.totalMessageUnread !== null && state.totalMessageUnread !== undefined
        ? Number(state.totalMessageUnread) || 0
        : (Number(counts.message) || 0) + (Number(counts.sysNotice) || 0);
    return (Number(counts.atMe) || 0) + (Number(counts.reply) || 0) + msgTotal;
  }
