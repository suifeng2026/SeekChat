  function _parseNiJsonSafe(raw) {
    if (typeof safeJsonParse === "function") return safeJsonParse(raw, null);
    if (typeof raw !== "string" || !raw.trim()) return null;
    try {
      return JSON.parse(raw, (k, v) => (k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : v));
    } catch (_) {
      return null;
    }
  }

  let _niMemKey = "";
  let _niMemKeyUid = "";
  const getNiStorageKey = () => (typeof LS !== "undefined" && LS && LS.NODEIMAGE_API_KEY) || "nsc_nodeimage_api_key";

  function _isImageFile(file) {
    if (!file) return false;
    if (file.type && String(file.type).startsWith("image/")) return true;
    return /\.(?:png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(String(file.name || ""));
  }

  function _extractClipboardImageFiles(cd) {
    if (!cd) return [];
    const files = [];
    if (cd.files && cd.files.length > 0) {
      for (const f of cd.files) {
        if (_isImageFile(f)) files.push(f);
      }
    }
    if (files.length === 0 && cd.items) {
      for (const it of cd.items) {
        if (it && it.kind === "file" && (!it.type || String(it.type).startsWith("image/"))) {
          const f = typeof it.getAsFile === "function" ? it.getAsFile() : null;
          if (_isImageFile(f)) files.push(f);
        }
      }
    }
    return files;
  }

  function _getOpenEditorModalContext() {
    if (typeof document === "undefined" || typeof document.getElementById !== "function") return null;
    const edBd = document.getElementById("nsc-edit-backdrop");
    if (edBd && edBd.classList && edBd.classList.contains("is-open")) {
      return { mode: "edit", backdrop: edBd, statusSelector: "#nsc-edit-status" };
    }
    const npBd = document.getElementById("nsc-newpost-backdrop");
    if (npBd && npBd.classList && npBd.classList.contains("is-open")) {
      return { mode: "newpost", backdrop: npBd, statusSelector: "#nsc-np-status" };
    }
    return null;
  }

  function _resolveUploadStatusEl(effMode, statusSelector) {
    if (typeof document === "undefined") return null;
    if (effMode === "newpost") return document.getElementById("nsc-np-status") || document.getElementById("nsc-np-unified-status");
    if (effMode === "edit") return document.getElementById("nsc-edit-status") || document.getElementById("nsc-edit-unified-status");
    return (
      (typeof document.querySelector === "function" && document.querySelector("#nsc-composer-body .nsc-ni-status")) ||
      document.getElementById("nsc-unified-status") ||
      (statusSelector && typeof document.querySelector === "function" && document.querySelector(statusSelector)) ||
      document.getElementById("nsc-composer-status")
    );
  }

  function _stopImageEvent(e) {
    if (!e) return;
    e._nscNiHandled = true;
    if (typeof e.preventDefault === "function") e.preventDefault();
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
  }

  let _modalPasteGuardBound = false;
  let _extModalPasteUntil = 0;
  let _editCmGuard = null;

  async function _uploadAndInsertImages(files, effMode, statusSelector) {
    const imgs = Array.from(files || []).filter(_isImageFile);
    if (imgs.length === 0) return false;
    const statusEl = _resolveUploadStatusEl(effMode, statusSelector);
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
  }

  function ensureModalPasteGuard() {
    if (_modalPasteGuardBound || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    _modalPasteGuardBound = true;
    document.addEventListener("paste", (e) => {
      if (!e || e._nscNiHandled) return;
      const activeNiBd = typeof document.getElementById === "function" ? document.getElementById("nsc-ni-backdrop") : null;
      if (activeNiBd && activeNiBd.classList && activeNiBd.classList.contains("is-open")) return;
      const modalCtx = _getOpenEditorModalContext();
      if (!modalCtx) return;
      const files = _extractClipboardImageFiles(e.clipboardData);
      if (files.length === 0) return;
      if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) {
        _extModalPasteUntil = Date.now() + 30000;
        return;
      }
      _stopImageEvent(e);
      _uploadAndInsertImages(files, modalCtx.mode, modalCtx.statusSelector);
    }, true);
    document.addEventListener("dragover", (e) => {
      const modalCtx = _getOpenEditorModalContext();
      if (!modalCtx || !modalCtx.backdrop) return;
      if (e.target && typeof modalCtx.backdrop.contains === "function" && !modalCtx.backdrop.contains(e.target) && e.target !== modalCtx.backdrop) return;
      if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) return;
      const dt = e.dataTransfer;
      if (dt && Array.from(dt.types || []).includes("Files")) {
        e.preventDefault();
      }
    }, true);
    document.addEventListener("drop", (e) => {
      if (!e || e._nscNiHandled) return;
      const activeNiBd = typeof document.getElementById === "function" ? document.getElementById("nsc-ni-backdrop") : null;
      if (activeNiBd && activeNiBd.classList && activeNiBd.classList.contains("is-open")) return;
      const modalCtx = _getOpenEditorModalContext();
      if (!modalCtx || !modalCtx.backdrop) return;
      if (e.target && typeof modalCtx.backdrop.contains === "function" && !modalCtx.backdrop.contains(e.target) && e.target !== modalCtx.backdrop) return;
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter(_isImageFile);
      if (files.length === 0) return;
      if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) {
        _extModalPasteUntil = Date.now() + 30000;
        return;
      }
      _stopImageEvent(e);
      _uploadAndInsertImages(files, modalCtx.mode, modalCtx.statusSelector);
    }, true);
  }

  if (typeof hydrateSecureStorage === "function") {
    hydrateSecureStorage();
  } else {
    try {
      const niKeyName = getNiStorageKey();
      const legacy = localStorage.getItem(niKeyName);
      if (legacy !== null) {
        const clean = String(legacy || "").trim();
        if (clean) {
          _niMemKey = clean;
          try {
            if (typeof GM_setValue === "function") GM_setValue(niKeyName, clean);
          } catch (_) {}
        }
        try { localStorage.removeItem(niKeyName); } catch (_) {}
      }
    } catch (_) {}
  }

  const NodeImage = {
    getKey() {
      const keyName = getNiStorageKey();
      const hasUidField = typeof state === "object" && state !== null && Object.prototype.hasOwnProperty.call(state, "currentUserId");
      const curUid = hasUidField && Number.isInteger(Number(state.currentUserId)) && Number(state.currentUserId) > 0
        ? String(Number(state.currentUserId))
        : "";
      if (hasUidField && _niMemKeyUid && _niMemKeyUid !== curUid) {
        _niMemKey = "";
        _niMemKeyUid = "";
      }
      if (typeof secureGetScopedSecret === "function") {
        const v = secureGetScopedSecret(keyName);
        if (v) {
          _niMemKey = v;
          _niMemKeyUid = curUid;
          return v;
        }
        if (hasUidField && !curUid) {
          return _niMemKeyUid === "guest" ? _niMemKey : "";
        }
        return "";
      }
      if (hasUidField && !curUid) {
        return _niMemKeyUid === "guest" ? _niMemKey : "";
      }
      if (typeof secureGet === "function") {
        const v = secureGet(keyName, "");
        if (v) return String(v);
      } else {
        try {
          if (typeof GM_getValue === "function") {
            const v = GM_getValue(keyName, "");
            if (v) return String(v);
          }
        } catch (_) {}
      }
      return _niMemKey;
    },
    setKey(key) {
      const keyName = getNiStorageKey();
      const k = String(key || "").trim();
      const hasUidField = typeof state === "object" && state !== null && Object.prototype.hasOwnProperty.call(state, "currentUserId");
      const curUid = hasUidField && Number.isInteger(Number(state.currentUserId)) && Number(state.currentUserId) > 0
        ? String(Number(state.currentUserId))
        : "";
      _niMemKey = k;
      _niMemKeyUid = k ? (curUid || (hasUidField ? "guest" : "")) : "";
      if (typeof secureSetScopedSecret === "function") {
        secureSetScopedSecret(keyName, k);
      } else if (typeof secureSet === "function") {
        secureSet(keyName, k);
      } else {
        try {
          if (typeof GM_setValue === "function") GM_setValue(keyName, k);
        } catch (_) {}
      }
      if (typeof safeRemoveLs === "function") safeRemoveLs(keyName);
      else {
        try { localStorage.removeItem(keyName); } catch (_) {}
      }
      NodeImage.syncDots();
    },
    syncDots() {
      const ok = Boolean(NodeImage.getKey());
      document.querySelectorAll(".nsc-ni-dot").forEach((d) => d.classList.toggle("is-ok", ok));
    },
    gmRequest({ url, method = "GET", data = null, headers = {}, withAuth = false, anonymous, timeout = 20000 }) {
      const key = NodeImage.getKey();
      const useApiKey = Boolean(withAuth && key);
      const isAnon = anonymous !== undefined ? Boolean(anonymous) : useApiKey;
      const hdrs = {
        Accept: "application/json",
        ...(useApiKey ? { "X-API-Key": key } : {}),
        ...headers,
      };
      if (typeof gmRequestJson === "function") {
        return gmRequestJson(url, {
          method,
          headers: hdrs,
          body: data,
          anonymous: isAnon,
          withCredentials: !isAnon,
          timeout,
        }).then((res) => {
          const out = res && typeof res === "object" && "data" in res ? res.data : res;
          if (!out || typeof out !== "object") {
            throw new Error("响应数据无效");
          }
          return out;
        });
      }
      return new Promise((resolve, reject) => {
        if (typeof GM_xmlhttpRequest === "function") {
          GM_xmlhttpRequest({
            method,
            url,
            headers: hdrs,
            data,
            anonymous: isAnon,
            withCredentials: !isAnon,
            timeout,
            onload: (resp) => {
              const body = _parseNiJsonSafe(resp.responseText || "");
              if (resp.status >= 200 && resp.status < 300 && body) resolve(body);
              else reject(new Error((body && (body.error || body.message)) || `HTTP ${resp.status}`));
            },
            onerror: () => reject(new Error("网络请求失败")),
            ontimeout: () => reject(new Error("请求超时")),
          });
        } else {
          const ctrl = typeof AbortController === "function" ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, timeout) : null;
          fetch(url, {
            method,
            headers: hdrs,
            body: data,
            credentials: isAnon ? "omit" : "include",
            ...(ctrl ? { signal: ctrl.signal } : {}),
          })
            .then(async (r) => {
              const txt = await r.text().catch(() => "");
              const j = _parseNiJsonSafe(txt);
              if (r.ok && j) return j;
              throw new Error((j && (j.error || j.message)) || `HTTP ${r.status}`);
            })
            .then(resolve, (err) => reject(err && err.name === "AbortError" ? new Error("请求超时") : err))
            .finally(() => { if (timer) clearTimeout(timer); });
        }
      });
    },
    async checkAuth() {
      const reqUid = typeof state === "object" && state ? (Number(state.currentUserId) || 0) : 0;
      try {
        const res = await NodeImage.gmRequest({ url: "https://api.nodeimage.com/api/user/api-key" });
        if (typeof state === "object" && state && (Number(state.currentUserId) || 0) !== reqUid) return "";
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
      if (!NodeImage.getKey()) {
        throw new Error("未关联 NodeImage API Key");
      }
      const res = await NodeImage.gmRequest({
        url: "https://api.nodeimage.com/api/v1/list",
        method: "GET",
        withAuth: true,
        anonymous: true,
      });
      return (res && res.success && Array.isArray(res.images)) ? res.images : [];
    },
    async deleteImage(imageId) {
      if (!NodeImage.getKey()) {
        throw new Error("未关联 NodeImage API Key");
      }
      const res = await NodeImage.gmRequest({
        url: `https://api.nodeimage.com/api/v1/delete/${encodeURIComponent(imageId)}`,
        method: "DELETE",
        withAuth: true,
        anonymous: true,
      });
      return Boolean(res && res.success);
    },
    insertToTarget(targetMode, markdown) {
      const smartWrapTa = (ta) => {
        if (typeof ta._nscPushSnap === "function") ta._nscPushSnap(ta.value || "");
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
        const npComp = document.getElementById("nsc-np-unified-composer");
        if (npComp && typeof npComp._ensureWriteMode === "function") npComp._ensureWriteMode();
        const ta = document.getElementById("nsc-np-unified-ta");
        if (ta) smartWrapTa(ta);
        return;
      }
      if (targetMode === "edit") {
        const edComp = document.getElementById("nsc-edit-unified-composer");
        if (edComp && typeof edComp._ensureWriteMode === "function") edComp._ensureWriteMode();
        const ta = document.getElementById("nsc-edit-unified-ta") || document.getElementById("nsc-edit-content");
        if (ta) smartWrapTa(ta);
        return;
      }
      const edBd = document.getElementById("nsc-edit-backdrop");
      if (edBd && edBd.classList.contains("is-open")) {
        NodeImage.insertToTarget("edit", markdown);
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
      const uComp = document.getElementById("nsc-unified-composer");
      if (uComp && typeof uComp._ensureWriteMode === "function") uComp._ensureWriteMode();
      const uTa = document.getElementById("nsc-unified-ta");
      if (uTa) smartWrapTa(uTa);
    },
    detachEditCmGuard() {
      if (_editCmGuard && _editCmGuard.cm && typeof _editCmGuard.cm.off === "function") {
        try { _editCmGuard.cm.off("change", _editCmGuard.handler); } catch (_) {}
      }
      _editCmGuard = null;
    },
    attachEditCmGuard(bd) {
      NodeImage.detachEditCmGuard();
      if (!bd) return;
      const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : (typeof window !== "undefined" ? window : null);
      const cmEl =
        (pageWin && pageWin.document && typeof pageWin.document.querySelector === "function" && pageWin.document.querySelector("#nsc-composer-body .md-editor .CodeMirror")) ||
        (typeof document !== "undefined" && typeof document.querySelector === "function" && document.querySelector("#nsc-composer-body .md-editor .CodeMirror"));
      if (!cmEl) return;
      const cm = cmEl.CodeMirror || (cmEl.wrappedJSObject && cmEl.wrappedJSObject.CodeMirror) || null;
      if (!cm || typeof cm.on !== "function") return;
      const handler = (cmInst, changeObj) => {
        if (!bd.isConnected || !bd.classList || !bd.classList.contains("is-open")) {
          NodeImage.detachEditCmGuard();
          return;
        }
        if (!changeObj || changeObj.origin === "+nsc-revert") return;
        const inserted = Array.isArray(changeObj.text) ? changeObj.text.join("\n") : "";
        const trimmed = inserted.trim();
        if (!trimmed) return;
        const hasImgMd = /!\[[^\]]*\]\(https?:\/\/[^\s)]+\)/i.test(trimmed);
        const hasDirectImgUrl = /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?\S*)?$/i.test(trimmed);
        if (!hasImgMd && !hasDirectImgUrl) return;
        if (Date.now() > _extModalPasteUntil && changeObj.origin === "setValue") return;
        const from = changeObj.from && typeof changeObj.from.line === "number" ? { line: changeObj.from.line, ch: changeObj.from.ch || 0 } : null;
        if (!from) return;
        const lineCount = changeObj.text.length;
        const to = {
          line: from.line + lineCount - 1,
          ch: lineCount === 1 ? from.ch + changeObj.text[0].length : changeObj.text[lineCount - 1].length,
        };
        const removedText = Array.isArray(changeObj.removed) ? changeObj.removed.join("\n") : "";
        setTimeout(() => {
          if (!bd.isConnected || !bd.classList || !bd.classList.contains("is-open")) return;
          try {
            if (cmInst === cm && typeof cm.replaceRange === "function") {
              cm.replaceRange(removedText, from, to, "+nsc-revert");
            }
          } catch (_) {}
          NodeImage.insertToTarget("edit", trimmed);
          const statusEl = _resolveUploadStatusEl("edit", "#nsc-edit-status");
          if (statusEl) statusEl.textContent = "已将图片链接插入到当前编辑框";
        }, 0);
      };
      cm.on("change", handler);
      _editCmGuard = { cm, handler };
    },
    bindPasteAndDrop(containerEl, targetMode, statusSelector) {
      ensureModalPasteGuard();
      if (!containerEl || containerEl.dataset.nscNiBound === "1") return;
      containerEl.dataset.nscNiBound = "1";
      const resolveMode = () => {
        const modalCtx = _getOpenEditorModalContext();
        if (modalCtx) return modalCtx.mode;
        if (targetMode === "chat" && state.activePmPeer) return "pm";
        return targetMode;
      };
      const handleFiles = async (files) => {
        const effMode = resolveMode();
        return _uploadAndInsertImages(files, effMode, statusSelector);
      };
      containerEl.addEventListener("paste", (e) => {
        if (!e || e._nscNiHandled) return;
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) return;
        const activeNiBd = document.getElementById("nsc-ni-backdrop");
        if (activeNiBd && activeNiBd.classList.contains("is-open")) return;
        const files = _extractClipboardImageFiles(e.clipboardData);
        if (files.length > 0) {
          _stopImageEvent(e);
          handleFiles(files);
        }
      }, true);
      containerEl.addEventListener("dragover", (e) => {
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) return;
        const dt = e.dataTransfer;
        if (dt && Array.from(dt.types || []).includes("Files")) {
          e.preventDefault();
        }
      }, true);
      containerEl.addEventListener("drop", (e) => {
        if (!e || e._nscNiHandled) return;
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) return;
        const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter(_isImageFile);
        if (files.length > 0) {
          _stopImageEvent(e);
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
    const ms = typeof parseFlexibleDate === "function" ? parseFlexibleDate(raw) : NaN;
    if (!Number.isFinite(ms) || ms <= 0) return String(raw).slice(0, 10);
    const d = new Date(ms);
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
  }

  function openNodeImageModal(targetMode = "chat") {
    niTargetMode = targetMode;
    const getNiPageSize = () => ([7, 11, 17, 50].includes(Number(state.nodeImagePageSize)) ? Number(state.nodeImagePageSize) : 50);
    if (!niBackdrop) {
      const initPageSize = getNiPageSize();
      niBackdrop = document.createElement("div");
      niBackdrop.id = "nsc-ni-backdrop";
      niBackdrop.innerHTML = `
        <div class="nsc-ni-modal" data-ni-tier="${initPageSize}" role="dialog" aria-label="NodeImage 图床管理">
          <div class="nsc-newpost-head">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <span style="font-size:14px;font-weight:700;">NodeImage 图床</span>
              <span class="nsc-badge-read" id="nsc-ni-auth-pill" style="font-weight:600;">检测中</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="nsc-mini-btn" id="nsc-ni-toggle-settings">设置</button>
              <button type="button" class="nsc-icon-refresh-btn" id="nsc-ni-load-list" title="刷新图库" aria-label="刷新图库">${ICONS.refresh}</button>
              <button type="button" class="nsc-jump-close" id="nsc-ni-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
            </div>
          </div>
          <div class="nsc-newpost-body" style="gap:9px;overflow:hidden;">
            <div class="nsc-ni-settings" id="nsc-ni-settings">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12px;">状态：<strong id="nsc-ni-auth-state">检测中...</strong></span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="nsc-mini-btn" id="nsc-ni-detect">自动检测授权</button>
                  <a class="nsc-mini-btn" href="https://www.nodeimage.com/" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">去 NodeImage 登录授权<span class="nsc-ext-ico">${ICONS.external}</span></a>
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <input type="password" id="nsc-ni-key-input" name="nsc_ni_api_key" class="nsc-search-input" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other" placeholder="粘贴 NodeImage API Key..." style="flex:1;" />
                <button type="button" class="nsc-mini-btn" id="nsc-ni-save-key">保存 Key</button>
              </div>
            </div>
            <div class="nsc-ni-toolbar">
              <span id="nsc-ni-tip" style="font-size:11.5px;color:var(--nsc-muted);">支持拖拽或 Ctrl+V 上传</span>
              <div class="nsc-ns-switch nsc-ni-size-seg" id="nsc-ni-size-seg" role="group" aria-label="图床预览视图">
                <button type="button" class="nsc-ns-switch-item${initPageSize === 7 ? " is-active" : ""}" data-nisize="7" title="紧凑视图（每批 7 张）" aria-label="紧凑视图（7张）">${typeof ICONS !== "undefined" && ICONS.screenDefault ? ICONS.screenDefault : "7"}</button>
                <button type="button" class="nsc-ns-switch-item${initPageSize === 11 ? " is-active" : ""}" data-nisize="11" title="中图视图（每批 11 张）" aria-label="中图视图（11张）">${typeof ICONS !== "undefined" && ICONS.screenMedium ? ICONS.screenMedium : "11"}</button>
                <button type="button" class="nsc-ns-switch-item${initPageSize === 17 ? " is-active" : ""}" data-nisize="17" title="宽屏多图（每批 17 张）" aria-label="宽屏多图（17张）">${typeof ICONS !== "undefined" && ICONS.screenWide ? ICONS.screenWide : "17"}</button>
                <button type="button" class="nsc-ns-switch-item${initPageSize === 50 ? " is-active" : ""}" data-nisize="50" title="默认瀑布流（每批 50 张）" aria-label="默认视图（50张）">50</button>
              </div>
            </div>
            <div class="nsc-ni-batch-bar" id="nsc-ni-batch-bar">
              <span id="nsc-ni-batch-count" style="font-weight:600;color:var(--nsc-text);">已选 0 张</span>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button type="button" class="nsc-mini-btn" id="nsc-ni-sel-all">全选已加载</button>
                <button type="button" class="nsc-mac-btn primary" id="nsc-ni-batch-ins" style="height:24px;padding:0 10px;font-size:11.5px;">批量插入</button>
                <button type="button" class="nsc-mini-btn" id="nsc-ni-batch-del" style="color:var(--nsc-danger, #ff3b30);border-color:rgba(255,59,48,0.35);">批量删除</button>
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

      const modalEl = niBackdrop.querySelector(".nsc-ni-modal");
      if (modalEl) modalEl.dataset.niTier = String(initPageSize);

      let _niSentinelObs = null;
      let _niSentinelEl = null;
      let _niLoadingBatch = false;
      const disconnectNiObserver = () => {
        if (_niSentinelObs) {
          try { _niSentinelObs.disconnect(); } catch (_) {}
          _niSentinelObs = null;
        }
      };

      const closeNi = () => {
        disconnectNiObserver();
        niBackdrop.classList.remove("is-open");
        const inp = niBackdrop.querySelector("#nsc-ni-key-input");
        if (inp) inp.value = "";
      };
      niBackdrop._nscCloseNi = closeNi;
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
      let _niDisplayCount = initPageSize;
      let _niActiveFmt = "md";
      const _niSelected = new Set();
      let _batchDelConfirm = false;
      let _niHasScrolled = false;
      let _niListStale = false;

      const syncNiTip = () => {
        if (!tip) return;
        if (_niImages.length === 0) {
          tip.textContent = "支持拖拽或 Ctrl+V 上传";
          return;
        }
        const shown = Math.min(_niDisplayCount, _niImages.length);
        tip.textContent = _niImages.length > shown
          ? `共 ${_niImages.length} 张 · 已显 ${shown}`
          : `共 ${_niImages.length} 张 · 已全部加载`;
      };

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
          stEl.style.color = k ? "var(--nsc-green)" : "var(--nsc-danger, #ff3b30)";
        }
        if (pillEl) {
          pillEl.textContent = k ? "已授权" : "未授权";
          pillEl.style.color = k ? "var(--nsc-green)" : "var(--nsc-danger, #ff3b30)";
          pillEl.style.borderColor = k ? "rgba(52,199,89,0.45)" : "rgba(255,59,48,0.4)";
        }
        if (settingsPanel) {
          settingsPanel.classList.toggle("is-open", forceShowSettings || !k);
        }
        if (inp) {
          inp.value = "";
          inp.placeholder = k ? "已保存密钥（留空保留，或粘贴新 Key 覆盖）" : "粘贴 NodeImage API Key...";
        }
        NodeImage.syncDots();
      };

      toggleSettingsBtn.addEventListener("click", () => {
        const nextOpen = settingsPanel.classList.toggle("is-open");
        if (nextOpen) refreshAuthUi(true);
      });

      const getImgUrls = (im) => {
        const safeId = encodeURIComponent(String((im && im.image_id) || ""));
        const fallbackDirect = `https://cdn.nodeimage.com/i/${safeId}.png`;
        const rawDirect = (im && im.links && im.links.direct) || (im && im.url) || fallbackDirect;
        const directUrl = (typeof safeUrl === "function" ? safeUrl(rawDirect, false) : "") || fallbackDirect;
        const rawThumb = (im && im.links && (im.links.thumb || im.links.thumbnail)) || (im && (im.thumbnail_url || im.thumb_url)) || "";
        const apiThumb = rawThumb ? (typeof safeUrl === "function" ? safeUrl(rawThumb, false) : "") : "";
        const md = (im && im.links && im.links.markdown) || `![image](${directUrl})`;
        const htmlTag = (im && im.links && im.links.html) || `<img src="${escHtml(directUrl)}" alt="image" />`;
        const bbTag = (im && im.links && im.links.bbcode) || `[img]${directUrl}[/img]`;
        return { directUrl, apiThumb, md, htmlTag, bbTag };
      };

      const buildNiCard = (im) => {
        const idKey = String(im.image_id || "");
        const { directUrl, apiThumb, md, htmlTag, bbTag } = getImgUrls(im);
        const fmtMap = { url: directUrl, html: htmlTag, md, bb: bbTag };
        const isSel = _niSelected.has(idKey);
        const fname = im.filename || im.name || `${idKey || "image"}`;
        const sizeStr = formatNiBytes(im.size || im.file_size || 0);
        const dateStr = formatNiDate(im.created_at || im.uploaded_at || "");
        const curCode = fmtMap[_niActiveFmt] || md;

        const card = document.createElement("div");
        card.className = "nsc-ni-card" + (isSel ? " is-selected" : "");
        if (idKey) card.dataset.niId = idKey;
        card.innerHTML = `
            <div class="nsc-ni-thumb-wrap" title="点击图片直接插入到编辑器">
              <input type="checkbox" class="nsc-ni-chk" ${isSel ? "checked" : ""} title="多选" />
              <div class="nsc-ni-top-acts">
                <button type="button" class="nsc-ni-overlay-btn nsc-ni-ins" title="插入图片">${ICONS.insert}</button>
                <button type="button" class="nsc-ni-overlay-btn nsc-ni-zoom" title="查看大图">${ICONS.zoomIn}</button>
                <button type="button" class="nsc-ni-overlay-btn nsc-ni-del" title="删除图片">${ICONS.trash}</button>
              </div>
              <img src="${escHtml(apiThumb || directUrl)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" />
            </div>
            <div class="nsc-ni-meta">
              <div class="nsc-ni-fname" title="${escHtml(fname)}">${escHtml(fname)}</div>
              <div class="nsc-ni-sub">
                <span>${escHtml(dateStr || "NodeImage")}</span>
                <span>${escHtml(sizeStr || "")}</span>
              </div>
              <div class="nsc-ni-codebox" title="点击复制当前格式代码">${escHtml(curCode)}</div>
              <div class="nsc-ni-fmts">
                <button type="button" class="nsc-ni-fmt-btn${_niActiveFmt === "url" ? " is-active" : ""}" data-fmt="url" title="切换并复制图片直链">${ICONS.links}</button>
                <button type="button" class="nsc-ni-fmt-btn${_niActiveFmt === "html" ? " is-active" : ""}" data-fmt="html" title="切换并复制 HTML">&lt;/&gt;</button>
                <button type="button" class="nsc-ni-fmt-btn${_niActiveFmt === "md" ? " is-active" : ""}" data-fmt="md" title="切换并复制 Markdown">M↓</button>
                <button type="button" class="nsc-ni-fmt-btn${_niActiveFmt === "bb" ? " is-active" : ""}" data-fmt="bb" title="切换并复制 BBCode">BB</button>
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
          const galleryUrls = _niImages.slice(0, _niDisplayCount).map((item) => getImgUrls(item).directUrl);
          if (typeof openLightbox === "function") openLightbox(directUrl, galleryUrls);
        });

        const delBtn = card.querySelector(".nsc-ni-del");
        let delConfirmTimer = 0;
        delBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!idKey) return;
          if (delBtn.dataset.armed !== "1") {
            delBtn.dataset.armed = "1";
            delBtn.classList.add("is-armed");
            delBtn.textContent = "确认删除";
            delBtn.title = "再次点击确认删除";
            clearTimeout(delConfirmTimer);
            delConfirmTimer = setTimeout(() => {
              if (!delBtn.isConnected) return;
              delBtn.dataset.armed = "";
              delBtn.classList.remove("is-armed");
              delBtn.title = "删除图片";
              delBtn.innerHTML = ICONS.trash;
            }, 2800);
            return;
          }
          clearTimeout(delConfirmTimer);
          delBtn.disabled = true;
          delBtn.textContent = "删除中...";
          const ok = await NodeImage.deleteImage(idKey).catch(() => false);
          if (ok) {
            _niImages = _niImages.filter((x) => String(x.image_id || "") !== idKey);
            if (_niDisplayCount > _niImages.length) _niDisplayCount = _niImages.length;
            _niSelected.delete(idKey);
            syncBatchBar();
            renderNiGrid(true);
            if (tip) tip.textContent = `已删除图片，当前共 ${_niImages.length} 张`;
          } else {
            delBtn.disabled = false;
            delBtn.dataset.armed = "";
            delBtn.classList.remove("is-armed");
            delBtn.title = "删除图片";
            delBtn.innerHTML = ICONS.trash;
            if (tip) tip.textContent = "删除失败，请稍后重试";
          }
        });

        const codeBox = card.querySelector(".nsc-ni-codebox");
        let codeFadeTimer = 0;
        const flashCodeBoxCopied = () => {
          if (!codeBox || !codeBox.isConnected) return;
          codeBox.classList.remove("is-copied");
          void codeBox.offsetWidth;
          codeBox.classList.add("is-copied");
          clearTimeout(codeFadeTimer);
          codeFadeTimer = setTimeout(() => {
            if (codeBox.isConnected) codeBox.classList.remove("is-copied");
          }, 950);
        };

        codeBox.addEventListener("click", async () => {
          const curFmt = card.dataset.fmt || _niActiveFmt;
          const txt = fmtMap[curFmt] || md;
          if (await copyTextToClipboard(txt)) {
            flashCodeBoxCopied();
          }
        });

        card.querySelectorAll(".nsc-ni-fmt-btn").forEach((fb) => {
          fb.addEventListener("click", async () => {
            const fmt = fb.dataset.fmt || "md";
            _niActiveFmt = fmt;
            card.dataset.fmt = fmt;
            const txt = fmtMap[fmt] || md;
            codeBox.textContent = txt;
            card.querySelectorAll(".nsc-ni-fmt-btn").forEach((b) => b.classList.toggle("is-active", b === fb));
            if (await copyTextToClipboard(txt)) {
              flashCodeBoxCopied();
            }
          });
        });

        return card;
      };

      const appendBatch = (items, beforeNode = null) => {
        const canInsertBefore = Boolean(
          beforeNode &&
          typeof grid.insertBefore === "function" &&
          (beforeNode.parentNode === grid || beforeNode.parentNode === undefined)
        );
        for (const im of items) {
          const card = buildNiCard(im);
          if (canInsertBefore) grid.insertBefore(card, beforeNode);
          else grid.appendChild(card);
        }
      };

      const loadNextNiBatch = () => {
        if (_niLoadingBatch || _niImages.length <= _niDisplayCount) return;
        _niLoadingBatch = true;
        try {
          const step = getNiPageSize();
          const nextSlice = _niImages.slice(_niDisplayCount, _niDisplayCount + step);
          if (nextSlice.length === 0) return;
          _niDisplayCount += nextSlice.length;
          appendBatch(nextSlice, _niSentinelEl);
          if (_niImages.length <= _niDisplayCount) {
            disconnectNiObserver();
            if (_niSentinelEl) {
              _niSentinelEl.textContent = `已加载全部 ${_niImages.length} 张`;
              _niSentinelEl.disabled = true;
              _niSentinelEl.classList.add("is-done");
            }
          } else if (_niSentinelEl) {
            const remain = _niImages.length - _niDisplayCount;
            _niSentinelEl.textContent = `加载更多（剩余 ${remain} 张 · 继续下滑自动加载）`;
            if (_niHasScrolled && _niSentinelObs && typeof _niSentinelObs.unobserve === "function") {
              try {
                _niSentinelObs.unobserve(_niSentinelEl);
                _niSentinelObs.observe(_niSentinelEl);
              } catch (_) {}
            }
          }
          syncNiTip();
        } finally {
          _niLoadingBatch = false;
        }
      };

      const observeNiSentinel = () => {
        disconnectNiObserver();
        if (!_niHasScrolled || !_niSentinelEl || _niImages.length <= _niDisplayCount) return;
        if (typeof IntersectionObserver === "function") {
          _niSentinelObs = new IntersectionObserver((entries) => {
            if (_niHasScrolled && entries && entries.some((ent) => ent && ent.isIntersecting)) {
              loadNextNiBatch();
            }
          }, { root: grid, rootMargin: "140px" });
          _niSentinelObs.observe(_niSentinelEl);
        }
      };

      const armNiWaterfall = () => {
        const needsObserve = !_niHasScrolled || !_niSentinelObs;
        _niHasScrolled = true;
        if (needsObserve && _niSentinelEl && _niImages.length > _niDisplayCount) {
          observeNiSentinel();
        }
      };

      grid.addEventListener("scroll", () => {
        if (_niImages.length <= _niDisplayCount) return;
        if (grid.scrollTop > 8) {
          armNiWaterfall();
        }
        if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 120) {
          armNiWaterfall();
          loadNextNiBatch();
        }
      }, { passive: true });
      grid.addEventListener("wheel", (e) => {
        if (_niImages.length <= _niDisplayCount) return;
        if (e && e.deltaY > 0) {
          armNiWaterfall();
          if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 120) {
            loadNextNiBatch();
          }
        }
      }, { passive: true });
      grid.addEventListener("touchmove", () => {
        if (_niImages.length <= _niDisplayCount) return;
        armNiWaterfall();
        if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 120) {
          loadNextNiBatch();
        }
      }, { passive: true });

      const renderNiGrid = (preserveArmed = false) => {
        disconnectNiObserver();
        _niSentinelEl = null;
        if (!preserveArmed) _niHasScrolled = false;
        grid.innerHTML = "";

        const dropCard = document.createElement("button");
        dropCard.type = "button";
        dropCard.className = "nsc-ni-dropcard";
        dropCard.innerHTML = `
          ${ICONS.imgHost}
          <span style="font-size:12px;font-weight:700;">上传图片</span>
          <span style="font-size:10.5px;opacity:0.85;">点击 / 拖拽 / Ctrl+V</span>
        `;
        dropCard.addEventListener("click", () => niFileInput.click());
        grid.appendChild(dropCard);

        const visible = _niImages.slice(0, _niDisplayCount);
        _niDisplayCount = visible.length;
        appendBatch(visible, null);

        if (_niImages.length > _niDisplayCount) {
          const remain = _niImages.length - _niDisplayCount;
          const sentinel = document.createElement("button");
          sentinel.type = "button";
          sentinel.className = "nsc-ni-sentinel";
          sentinel.textContent = `加载更多（剩余 ${remain} 张 · 继续下滑自动加载）`;
          sentinel.addEventListener("click", () => {
            armNiWaterfall();
            loadNextNiBatch();
          });
          _niSentinelEl = sentinel;
          grid.appendChild(sentinel);
          if (preserveArmed && _niHasScrolled) observeNiSentinel();
        }
      };

      const niListGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
      const loadNiImages = async () => {
        const guardTok = niListGuard ? niListGuard.next() : null;
        disconnectNiObserver();
        _niSentinelEl = null;
        grid.innerHTML = `<div style="padding:18px;font-size:12px;color:var(--nsc-muted);">正在加载图床列表...</div>`;
        try {
          const list = await NodeImage.listImages();
          if (guardTok && niListGuard && !niListGuard.isCurrent(guardTok.seq)) return;
          _niImages = list;
          _niListStale = false;
          const pageSize = getNiPageSize();
          _niDisplayCount = pageSize;
          _niSelected.clear();
          syncBatchBar();
          renderNiGrid(false);
          grid.scrollTop = 0;
          syncNiTip();
        } catch (err) {
          if (guardTok && niListGuard && !niListGuard.isCurrent(guardTok.seq)) return;
          grid.innerHTML = `<div style="padding:18px;font-size:12px;color:var(--nsc-danger, #ff3b30);">加载失败: ${escHtml(err.message)}</div>`;
        }
      };

      niBackdrop.querySelectorAll("#nsc-ni-size-seg [data-nisize]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextSize = Number(btn.dataset.nisize);
          if (![7, 11, 17, 50].includes(nextSize)) return;
          state.nodeImagePageSize = nextSize;
          if (typeof safeSetLs === "function") safeSetLs(LS.NODEIMAGE_PAGE_SIZE, String(nextSize));
          if (modalEl) modalEl.dataset.niTier = String(nextSize);
          niBackdrop.querySelectorAll("#nsc-ni-size-seg [data-nisize]").forEach((b) => b.classList.toggle("is-active", b === btn));
          _niDisplayCount = nextSize;
          if (_niImages.length > 0) {
            renderNiGrid(false);
            grid.scrollTop = 0;
            syncNiTip();
          } else if (tip) {
            tip.textContent = "支持拖拽或 Ctrl+V 上传";
          }
        });
      });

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
          _niListStale = true;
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

      const onNiModalPaste = (e) => {
        if (!niBackdrop.classList.contains("is-open")) return;
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:nodeimage")) return;
        const active = document.activeElement;
        if (active && niBackdrop.contains(active) && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
          if (!(e.clipboardData && e.clipboardData.files && e.clipboardData.files.length > 0)) return;
        }
        const files = _extractClipboardImageFiles(e.clipboardData);
        if (files.length > 0) {
          _stopImageEvent(e);
          handleUploadFiles(files);
        }
      };
      niBackdrop.addEventListener("paste", onNiModalPaste);
      document.addEventListener("paste", onNiModalPaste);

      niBackdrop.querySelector("#nsc-ni-detect").addEventListener("click", async () => {
        if (tip) tip.textContent = "正在连接 api.nodeimage.com 获取授权...";
        const k = await NodeImage.checkAuth();
        refreshAuthUi(!k);
        if (tip) tip.textContent = k ? "授权关联成功！" : "未检测到登录态，请先点击「去 NodeImage 登录授权」完成关联";
        if (k) loadNiImages();
      });

      niBackdrop.querySelector("#nsc-ni-save-key").addEventListener("click", () => {
        const val = niBackdrop.querySelector("#nsc-ni-key-input").value.trim();
        if (!val && NodeImage.getKey()) {
          refreshAuthUi(false);
          return;
        }
        NodeImage.setKey(val);
        refreshAuthUi(!val);
        if (val) loadNiImages();
      });

      niFileInput.addEventListener("change", () => {
        const files = Array.from(niFileInput.files || []);
        niFileInput.value = "";
        handleUploadFiles(files);
      });

      niBackdrop.querySelector("#nsc-ni-load-list").addEventListener("click", loadNiImages);

      const syncNiGridSelection = () => {
        grid.querySelectorAll(".nsc-ni-card").forEach((card) => {
          const idKey = card.dataset ? String(card.dataset.niId || "") : "";
          const sel = Boolean(idKey && _niSelected.has(idKey));
          card.classList.toggle("is-selected", sel);
          const chk = card.querySelector(".nsc-ni-chk");
          if (chk) chk.checked = sel;
        });
      };

      niBackdrop.querySelector("#nsc-ni-sel-all").addEventListener("click", () => {
        const visible = _niImages.slice(0, _niDisplayCount);
        for (const im of visible) {
          if (im.image_id) _niSelected.add(String(im.image_id));
        }
        syncBatchBar();
        syncNiGridSelection();
      });
      niBackdrop.querySelector("#nsc-ni-sel-clear").addEventListener("click", () => {
        _niSelected.clear();
        syncBatchBar();
        syncNiGridSelection();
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
        renderNiGrid(true);
        if (tip) tip.textContent = `已批量删除 ${deleted} 张图片`;
      });

      niBackdrop._refreshAuthUi = refreshAuthUi;
      niBackdrop._loadNiImages = loadNiImages;
      niBackdrop._observeNiSentinel = observeNiSentinel;
      niBackdrop._isNiStale = () => _niListStale;
      niBackdrop._resetNiState = () => {
        if (niListGuard) niListGuard.abort();
        disconnectNiObserver();
        _niSentinelEl = null;
        _niImages = [];
        _niSelected.clear();
        _batchDelConfirm = false;
        _niListStale = true;
        syncBatchBar();
        if (grid) grid.innerHTML = "";
        closeNi();
      };
    }

    const curModal = niBackdrop.querySelector(".nsc-ni-modal");
    if (curModal) curModal.dataset.niTier = String(getNiPageSize());
    const k = NodeImage.getKey();
    if (niBackdrop._refreshAuthUi) niBackdrop._refreshAuthUi(!k);
    niBackdrop.classList.add("is-open");
    niBackdrop.tabIndex = -1;
    if (typeof niBackdrop.focus === "function") niBackdrop.focus({ preventScroll: true });
    const gridEl = niBackdrop.querySelector("#nsc-ni-grid");
    const needLoad = Boolean(k && gridEl && (!gridEl.hasChildNodes() || (niBackdrop._isNiStale && niBackdrop._isNiStale())));
    if (needLoad && niBackdrop._loadNiImages) {
      niBackdrop._loadNiImages();
    } else if (niBackdrop._observeNiSentinel) {
      niBackdrop._observeNiSentinel();
    }
    if (!k) {
      const openReqUid = typeof state === "object" && state ? (Number(state.currentUserId) || 0) : 0;
      NodeImage.checkAuth().then((newK) => {
        if (!newK) return;
        if (typeof state === "object" && state && (Number(state.currentUserId) || 0) !== openReqUid) return;
        if (niBackdrop._refreshAuthUi) niBackdrop._refreshAuthUi(false);
        if (niBackdrop.classList.contains("is-open") && niBackdrop._loadNiImages) niBackdrop._loadNiImages();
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

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("nodeimage", () => {
      _niMemKey = "";
      _niMemKeyUid = "";
      const bd = niBackdrop || (typeof document !== "undefined" && typeof document.getElementById === "function" ? document.getElementById("nsc-ni-backdrop") : null);
      if (bd) {
        if (typeof bd._resetNiState === "function") {
          bd._resetNiState();
        } else {
          if (typeof bd._nscCloseNi === "function") bd._nscCloseNi();
          else if (bd.classList) bd.classList.remove("is-open");
          const inp = typeof bd.querySelector === "function" ? bd.querySelector("#nsc-ni-key-input") : null;
          if (inp) inp.value = "";
          const gridEl = typeof bd.querySelector === "function" ? bd.querySelector("#nsc-ni-grid") : null;
          if (gridEl) gridEl.innerHTML = "";
        }
      }
      NodeImage.syncDots();
    });
  }
  if (typeof registerAuthLoginHook === "function") {
    registerAuthLoginHook("nodeimage", () => {
      NodeImage.syncDots();
    });
  }
  ensureModalPasteGuard();
