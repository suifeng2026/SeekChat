  let _activeComposerCtxKey = "";
  let _activeComposerMode = "";
  const _composerDrafts = new Map();

  function getActiveComposerContextKey() {
    if (state.activePmPeer && state.activePmPeer.uid) return `pm:${state.activePmPeer.uid}`;
    if (state.currentPostId) return `post:${state.currentPostId}`;
    return "";
  }

  function getNativeCodeMirror(editor) {
    if (!editor) return null;
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : (typeof window !== "undefined" ? window : null);
    const inNp = Boolean(editor.closest && editor.closest("#nsc-np-editor-host"));
    const inEdit = Boolean(editor.closest && editor.closest("#nsc-edit-editor-host"));
    const sel = inNp
      ? "#nsc-np-editor-host .md-editor .CodeMirror"
      : (inEdit ? "#nsc-edit-editor-host .md-editor .CodeMirror" : "#nsc-composer-body .md-editor .CodeMirror");
    const cmEl =
      (pageWin && pageWin.document && typeof pageWin.document.querySelector === "function" && pageWin.document.querySelector(sel)) ||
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
    const dock = typeof document.getElementById === "function" ? document.getElementById("nsc-composer-dock") : null;
    if (dock) {
      dock.dataset.nscCsize = size;
      dock.querySelectorAll(".nsc-ch-dec").forEach((decBtn) => {
        decBtn.disabled = idx <= 0;
        decBtn.title = `减小高度（当前：${COMPOSER_SIZE_NAMES[size]}）`;
      });
      dock.querySelectorAll(".nsc-ch-inc").forEach((incBtn) => {
        incBtn.disabled = idx >= COMPOSER_SIZE_STEPS.length - 1;
        incBtn.title = `增大高度（当前：${COMPOSER_SIZE_NAMES[size]}）`;
      });
      dock.querySelectorAll(".nsc-cpin-btn").forEach((b) => {
        b.classList.toggle("is-pinned", pinned);
        const nextPinState = String(pinned);
        if (b.dataset.nscPinState !== nextPinState) {
          b.dataset.nscPinState = nextPinState;
          b.innerHTML = pinned ? ICONS.pinSolid : ICONS.pin;
          b.title = pinned ? "取消固定（恢复自动收起）" : "固定展开高度（不自动收起）";
        }
      });
      const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat && typeof refreshNativeCodeMirrorLayout === "function") {
        refreshNativeCodeMirrorLayout(nat, { skipHeightReset: true });
      }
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
      <button type="button" class="nsc-cpin-btn ${pinned ? "is-pinned" : ""}" data-nsc-pin-state="${pinned ? "true" : "false"}" title="${pinned ? "取消固定（恢复自动收起）" : "固定展开高度（不自动收起）"}">${pinned ? ICONS.pinSolid : ICONS.pin}</button>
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
    const dock = typeof document.getElementById === "function" ? document.getElementById("nsc-composer-dock") : null;
    if (!dock) return;
    const prevCompact = dock.classList.contains("is-compact");
    const prefs = state.composerPrefs || { pinned: false, size: "md" };
    const niOpen = Boolean(document.getElementById("nsc-ni-backdrop")?.classList.contains("is-open"));
    if (forceExpand) _composerEngaged = true;
    if (forceExpand || prefs.pinned || niOpen) {
      dock.classList.remove("is-compact");
      if (prevCompact) {
        const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
        if (nat && typeof refreshNativeCodeMirrorLayout === "function") {
          refreshNativeCodeMirrorLayout(nat, { skipHeightReset: true, settle: true });
        }
      }
      return;
    }

    const nat = dock.querySelector(".md-editor:not(.nsc-unified-editor)");
    const unified = dock.querySelector("#nsc-unified-composer");
    let hasText = false;
    let isNonWrite = false;

    if (isComposerVisible(nat)) {
      hasText = Boolean(getNativeEditorValue(nat).trim());
      if (nat.classList.contains("fullscreen") || nat.dataset.nscScreen) isNonWrite = true;
      const exps = typeof nat.querySelectorAll === "function"
        ? nat.querySelectorAll(".exp-container")
        : [nat.querySelector(".exp-container")].filter(Boolean);
      for (const exp of exps) {
        if (exp && !exp.classList.contains("cur-sticker-group-null") && exp.children.length > 0) {
          isNonWrite = true;
          break;
        }
      }
      const prevTab = nat.querySelector(".tab-select.window_header .tab-option-item-1");
      const splitTab = nat.querySelector(".tab-select.window_header .tab-option-item-2");
      if (
        (prevTab && prevTab.style && prevTab.style.borderBottomStyle === "solid") ||
        (splitTab && splitTab.style && splitTab.style.borderBottomStyle === "solid")
      ) {
        isNonWrite = true;
      }
    } else if (isComposerVisible(unified)) {
      const uTa = unified.querySelector("#nsc-unified-ta");
      hasText = Boolean(uTa && uTa.value.trim());
      if (unified.classList.contains("is-fullscreen") || unified.dataset.nscScreen) isNonWrite = true;
      const uBody = unified.querySelector(".nsc-u-body");
      if (uBody && (uBody.classList.contains("is-preview-only") || uBody.classList.contains("is-split"))) {
        isNonWrite = true;
      }
      if (unified.querySelector(".exp-container:not(.cur-sticker-group-null)")) {
        isNonWrite = true;
      }
    }

    let focused = _composerEngaged;
    if (!focused) {
      try {
        focused = dock.matches(":focus-within");
      } catch (_) {}
    }
    if (!focused && isComposerVisible(nat)) {
      const cm = getNativeCodeMirror(nat);
      if (cm && typeof cm.hasFocus === "function" && cm.hasFocus()) focused = true;
    }

    const nextCompact = !hasText && !focused && !isNonWrite;
    dock.classList.toggle("is-compact", nextCompact);
    if (prevCompact !== nextCompact && nat && typeof refreshNativeCodeMirrorLayout === "function") {
      refreshNativeCodeMirrorLayout(nat, { skipHeightReset: true, settle: !nextCompact });
    }
  }

  function setNativeEditorValue(editor, val, { resetHistory = false } = {}) {
    const cm = getNativeCodeMirror(editor);
    if (cm && typeof cm.setValue === "function") {
      cm.setValue(String(val || ""));
      if (typeof cm.clearHistory === "function" && (!val || resetHistory)) {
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
    if (isComposerVisible(nativeEditor)) {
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
    if (uTa && isComposerVisible(uBox)) {
      if (typeof uBox._ensureWriteMode === "function") uBox._ensureWriteMode();
      if (typeof uTa._nscPushSnap === "function") uTa._nscPushSnap(uTa.value || "");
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

  let _composerSubmitSeq = 0;
  let _composerAuthSeq = 0;
  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("composer-submit", () => {
      ++_composerAuthSeq;
      _activeComposerCtxKey = "";
      _activeComposerMode = "";
      _composerDrafts.clear();
    });
  }

  async function submitUnifiedComposerContent(rawContent, { clearFn, setStatusFn, setBusyFn } = {}) {
    const content = typeof sanitizeMarkdownBeforeSubmit === "function"
      ? sanitizeMarkdownBeforeSubmit(rawContent)
      : String(rawContent || "").trim();
    if (!content) return;
    const submitSeq = ++_composerSubmitSeq;
    const submitCtxKey = getActiveComposerContextKey();
    const isSameCtx = () => getActiveComposerContextKey() === submitCtxKey;
    const isLatestSubmit = () => submitSeq === _composerSubmitSeq;

    if (state.activePmPeer) {
      const peer = state.activePmPeer;
      const seq = state.chatViewSeq;
      const authSeq = _composerAuthSeq;
      const uid = state.currentUserId;
      const sameAccount = () => authSeq === _composerAuthSeq && state.currentUserId === uid;
      const canUpdatePmComposer = () => sameAccount() && isLatestSubmit() && isSameCtx() && document.body.classList.contains("nsc-app-active");
      if (setBusyFn) setBusyFn(true, "发送中...");
      if (setStatusFn) setStatusFn("正在发送私信...");
      try {
        await apiPostJson("/api/notification/message/send", {
          receiverUid: Number(peer.uid),
          content,
          markdown: true,
        });
        if (sameAccount()) _composerDrafts.delete(`pm:${peer.uid}`);
        if (canUpdatePmComposer()) {
          if (clearFn) clearFn();
          _composerEngaged = false;
          syncComposerCompactState(false);
          if (setStatusFn) setStatusFn("私信发送成功");
        }
        if (sameAccount() && seq === state.chatViewSeq && state.activePmPeer && state.activePmPeer.uid === peer.uid) {
          if (typeof openPmConversation === "function") await openPmConversation(peer, { silent: true });
        }
        if (sameAccount() && typeof fetchPmList === "function") fetchPmList();
      } catch (err) {
        if (canUpdatePmComposer() && setStatusFn) setStatusFn("发送失败: " + err.message);
      } finally {
        if (isLatestSubmit() && setBusyFn) setBusyFn(false, state.activePmPeer ? "发送私信" : "发布评论");
      }
      return;
    }

    if (!state.currentUserId && typeof detectCurrentUser === "function") detectCurrentUser();
    if (!state.currentUserId && typeof ensureCurrentUserId === "function") {
      await ensureCurrentUserId().catch(() => "");
    }
    const pid = state.currentPostId;
    if (!pid) return;
    const authSeq = _composerAuthSeq;
    const uid = state.currentUserId;
    const sameAccount = () => authSeq === _composerAuthSeq && (!uid || state.currentUserId === uid);
    const canUpdateComposer = () => sameAccount() && isLatestSubmit() && isSameCtx() && document.body.classList.contains("nsc-app-active");
    const room = state.currentRoom;
    const viewSeq = state.chatViewSeq;
    const currentView = () => canUpdateComposer() && state.chatViewSeq === viewSeq &&
      state.currentRoom === room && String(state.currentPostId) === String(pid) && !state.activePmPeer;
    const refreshPost = room && String(room.pid) === String(pid) && typeof preparePostedCommentRefresh === "function"
      ? preparePostedCommentRefresh(room, content, uid, currentView)
      : null;
    if (setBusyFn) setBusyFn(true, "发送中...");
    if (setStatusFn) setStatusFn("发布中…");
    let published = false;
    try {
      await apiPostJson("/api/content/new-comment", {
        content,
        mode: "new-comment",
        postId: Number(pid),
      });
      published = true;
      if (canUpdateComposer()) {
        _composerDrafts.delete(`post:${pid}`);
        if (clearFn) clearFn();
        _composerEngaged = false;
        syncComposerCompactState(false);
        if (setStatusFn) setStatusFn("已发布 · 同步中");
      } else if (sameAccount() && !isSameCtx() && _composerDrafts.get(`post:${pid}`) === rawContent) {
        _composerDrafts.delete(`post:${pid}`);
      }
      if (refreshPost && currentView()) await refreshPost();
      if (canUpdateComposer() && setStatusFn) setStatusFn("发布成功");
    } catch (err) {
      if (canUpdateComposer() && setStatusFn) {
        setStatusFn(published ? "已发布，楼层同步失败" : "发布失败：" + err.message);
      }
    } finally {
      if (isLatestSubmit() && setBusyFn) setBusyFn(false, state.activePmPeer ? "发送私信" : "发布评论");
    }
  }

  function renderUnifiedPreview(host, markdown) {
    if (!String(markdown || "").trim()) {
      host.innerHTML = `<span style="color:var(--nsc-muted);">（暂无预览内容）</span>`;
      return;
    }
    host.innerHTML = typeof renderSimpleMarkdown === "function"
      ? renderSimpleMarkdown(markdown, { allowVideo: true })
      : escHtml(markdown);
    const groups = typeof getEffectiveStickerGroups === "function" ? getEffectiveStickerGroups() : STICKER_GROUPS;
    const groupIds = (Array.isArray(groups) ? groups : [])
      .filter((g) => g && g.id)
      .map((g) => String(g.id).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (groupIds.length > 0) {
      const hasStickerRe = new RegExp(`:(?:${groupIds.join("|")})\\d{2,3}:`, "i");
      const matchStickerRe = new RegExp(`:(${groupIds.join("|")})(\\d{2,3}):`, "gi");
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.parentElement?.closest("pre, code") && hasStickerRe.test(node.nodeValue)) nodes.push(node);
      }
      for (const node of nodes) {
        const text = node.nodeValue;
        const frag = document.createDocumentFragment();
        let offset = 0;
        for (const match of text.matchAll(matchStickerRe)) {
          const wantedGroup = match[1].toLowerCase();
          const group = groups.find((g) => g && String(g.id || "").toLowerCase() === wantedGroup);
          const file = Array.isArray(group?.files)
            ? group.files.find((f) => String(f).replace(/\.[^.]+$/, "") === match[2])
            : "";
          if (!file) continue;
          const safeGrpId = String(group.id || "");
          const safeFile = String(file || "");
          if (!/^[a-zA-Z0-9_-]+$/.test(safeGrpId) || !/^[a-zA-Z0-9._-]+$/.test(safeFile) || safeFile.includes("..")) continue;
          const img = document.createElement("img");
          img.className = "sticker";
          img.src = `/static/image/sticker/${safeGrpId}/${safeFile}`;
          img.alt = match[0];
          frag.append(text.slice(offset, match.index), img);
          offset = match.index + match[0].length;
        }
        if (offset) {
          frag.append(text.slice(offset));
          node.replaceWith(frag);
        }
      }
    }
    if (typeof runBubbleEnhancers === "function") runBubbleEnhancers(host, { preview: true });
  }

  const _APP_VOTE_ICON_HTML = `<img src="/static/image/sticker/app/vote.png" alt="发起投票" loading="lazy" decoding="async" draggable="false" />`;
  const _APP_STARDUST_ICON_HTML = `<img src="/static/image/sticker/app/stardust.png" alt="Stardust" loading="lazy" decoding="async" draggable="false" />`;

  let _stardustInsertCb = null;
  function openStardustCreatorModal(onInsert) {
    _stardustInsertCb = typeof onInsert === "function" ? onInsert : null;
    const genRefId = () => String(Math.floor(10000000 + Math.random() * 89999999));
    let bd = document.getElementById("nsc-app-sd-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-app-sd-backdrop";
      bd.className = "nsc-app-modal-backdrop";
      bd.innerHTML = `
        <div class="nsc-app-modal" role="dialog" aria-label="生成 Stardust 收款码">
          <div class="nsc-jump-head">
            <span class="nsc-jump-title" style="display:inline-flex;align-items:center;gap:7px;">
              <span class="nsc-app-modal-title-ico">${_APP_STARDUST_ICON_HTML}</span>
              <span>生成 Stardust 收款码</span>
            </span>
            <button type="button" class="nsc-jump-close" id="nsc-app-sd-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
          </div>
          <div class="nsc-app-modal-body">
            <div class="nsc-app-field">
              <label for="nsc-app-sd-diff">数额（1 - 1000）</label>
              <input type="number" id="nsc-app-sd-diff" min="1" max="1000" placeholder="请输入数额" value="1" />
            </div>
            <div class="nsc-app-field">
              <label for="nsc-app-sd-ref">Ref ID</label>
              <div class="nsc-app-ref-wrap">
                <input type="text" id="nsc-app-sd-ref" placeholder="8 位交易追踪编号" />
                <button type="button" class="nsc-mini-btn" id="nsc-app-sd-reroll" title="重新生成随机 Ref ID" aria-label="重新生成随机 Ref ID"><span class="nsc-btn-ico">${ICONS.refresh}</span></button>
              </div>
            </div>
            <div class="nsc-app-field">
              <label for="nsc-app-sd-desc">备注</label>
              <input type="text" id="nsc-app-sd-desc" placeholder="Pay with Stardust" value="Pay with Stardust" />
            </div>
            <label class="nsc-jump-skip-label">
              <input type="checkbox" id="nsc-app-sd-once" />
              <span>一次性付款</span>
            </label>
            <div id="nsc-app-sd-err" class="nsc-inline-err"></div>
          </div>
          <div class="nsc-jump-foot" style="justify-content:flex-end;">
            <button type="button" class="nsc-mac-btn" id="nsc-app-sd-cancel">取消</button>
            <button type="button" class="nsc-mac-btn primary" id="nsc-app-sd-submit">生成付款码</button>
          </div>
        </div>
      `;
      document.body.appendChild(bd);
      const closeSd = () => bd.classList.remove("is-open");
      if (typeof bindBackdropSafeClose === "function") bindBackdropSafeClose(bd, closeSd);
      else bd.addEventListener("click", (e) => { if (e.target === bd) closeSd(); });
      bd.querySelector("#nsc-app-sd-close").addEventListener("click", closeSd);
      bd.querySelector("#nsc-app-sd-cancel").addEventListener("click", closeSd);
      bd.querySelector("#nsc-app-sd-reroll").addEventListener("click", () => {
        const refInp = bd.querySelector("#nsc-app-sd-ref");
        if (refInp) refInp.value = genRefId();
      });
      const doSubmitSd = async () => {
        detectCurrentUser();
        if (!state.currentUserId && typeof ensureCurrentUserId === "function") {
          await ensureCurrentUserId().catch(() => "");
        }
        const uid = state.currentUserId;
        const errEl = bd.querySelector("#nsc-app-sd-err");
        if (!uid) {
          if (errEl) {
            errEl.textContent = "请先登录后再生成 Stardust 收款码";
            errEl.style.display = "block";
          }
          return;
        }
        const rawDiff = parseInt(bd.querySelector("#nsc-app-sd-diff").value, 10);
        if (!Number.isFinite(rawDiff) || rawDiff < 1 || rawDiff > 1000) {
          if (errEl) {
            errEl.textContent = "请输入 1 到 1000 之间的有效数额";
            errEl.style.display = "block";
          }
          bd.querySelector("#nsc-app-sd-diff")?.focus();
          return;
        }
        const rawRefInput = (bd.querySelector("#nsc-app-sd-ref").value || "").trim();
        const digitsRef = rawRefInput.replace(/\D/g, "");
        if (rawRefInput && (!/^[1-9]\d*$/.test(rawRefInput) || digitsRef !== rawRefInput)) {
          if (errEl) {
            errEl.textContent = "Ref ID 必须为纯数字正整数";
            errEl.style.display = "block";
          }
          bd.querySelector("#nsc-app-sd-ref")?.focus();
          return;
        }
        const refId = digitsRef || genRefId();
        const desc = bd.querySelector("#nsc-app-sd-desc").value.trim() || "Pay with Stardust";
        const onetime = Boolean(bd.querySelector("#nsc-app-sd-once").checked);
        const url = `nsapp://stardust-receive?member_id=${uid}&ref_id=${encodeURIComponent(refId)}&description=${encodeURIComponent(desc)}&diff=${rawDiff}&onetime=${onetime}`;
        closeSd();
        if (_stardustInsertCb) _stardustInsertCb(url);
      };
      bd.querySelector("#nsc-app-sd-submit").addEventListener("click", doSubmitSd);
      bd.querySelectorAll("#nsc-app-sd-diff, #nsc-app-sd-ref, #nsc-app-sd-desc").forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            doSubmitSd();
          }
        });
      });
    }
    const errEl = bd.querySelector("#nsc-app-sd-err");
    if (errEl) { errEl.textContent = ""; errEl.style.display = "none"; }
    const refInp = bd.querySelector("#nsc-app-sd-ref");
    if (refInp) refInp.value = genRefId();
    bd.classList.add("is-open");
    setTimeout(() => bd.querySelector("#nsc-app-sd-diff")?.focus(), 30);
  }

  let _voteModalCtx = { onInsert: null };
  function openVoteHelperModal({ onInsert = null } = {}) {
    _voteModalCtx = { onInsert };
    let bd = document.getElementById("nsc-app-vote-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-app-vote-backdrop";
      bd.className = "nsc-app-modal-backdrop";
      bd.innerHTML = `
        <div class="nsc-app-modal" role="dialog" aria-label="插入投票">
          <div class="nsc-jump-head">
            <span class="nsc-jump-title" style="display:inline-flex;align-items:center;gap:7px;">
              <span class="nsc-app-modal-title-ico">${_APP_VOTE_ICON_HTML}</span>
              <span>插入投票</span>
            </span>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="nsc-ns-switch" id="nsc-app-vote-mode-seg" role="group" aria-label="投票模式">
                <button type="button" class="nsc-ns-switch-item is-active" data-vmode="create">新建投票</button>
                <button type="button" class="nsc-ns-switch-item" data-vmode="existing">已有 ID</button>
              </div>
              <button type="button" class="nsc-jump-close" id="nsc-app-vote-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
            </div>
          </div>
          <div class="nsc-app-modal-body">
            <div id="nsc-app-vote-create-pane" style="display:flex;flex-direction:column;gap:10px;">
              <div class="nsc-app-field">
                <label for="nsc-app-vote-title">标题</label>
                <input type="text" id="nsc-app-vote-title" maxlength="120" placeholder="请输入标题" />
              </div>
              <div class="nsc-app-field">
                <label>选项</label>
                <div class="nsc-vote-create-list" id="nsc-app-vote-items"></div>
              </div>
              <div class="nsc-vote-create-opts">
                <div class="nsc-ns-switch" id="nsc-app-vote-multi-seg" role="group" aria-label="选择类型">
                  <button type="button" class="nsc-ns-switch-item is-active" data-val="0">单选</button>
                  <button type="button" class="nsc-ns-switch-item" data-val="1">多选</button>
                </div>
                <div class="nsc-ns-switch" id="nsc-app-vote-public-seg" role="group" aria-label="可见性">
                  <button type="button" class="nsc-ns-switch-item is-active" data-val="1">公开投票</button>
                  <button type="button" class="nsc-ns-switch-item" data-val="0">匿名投票</button>
                </div>
              </div>
            </div>
            <div id="nsc-app-vote-existing-pane" style="display:none;flex-direction:column;gap:10px;">
              <div class="nsc-jump-hint">输入已创建的投票 ID 或 <code>nsapp://vote?id=...</code> 链接即可直接插入当前编辑器（支持跨帖复用同一投票）。</div>
              <div class="nsc-app-field">
                <label for="nsc-app-vote-input">投票 ID 或投票协议链接</label>
                <input type="text" id="nsc-app-vote-input" placeholder="例如 3682 或 nsapp://vote?id=3682" />
              </div>
            </div>
            <div id="nsc-app-vote-err" class="nsc-inline-err"></div>
          </div>
          <div class="nsc-jump-foot" style="justify-content:space-between;">
            <span style="font-size:11px;color:var(--nsc-muted);" id="nsc-app-vote-tip">官方接口直建 · 每人每天限 5 次</span>
            <div style="display:inline-flex;align-items:center;gap:8px;">
              <button type="button" class="nsc-mac-btn" id="nsc-app-vote-cancel">取消</button>
              <button type="button" class="nsc-mac-btn primary" id="nsc-app-vote-submit">生成投票</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(bd);

      const modeSeg = bd.querySelector("#nsc-app-vote-mode-seg");
      const createPane = bd.querySelector("#nsc-app-vote-create-pane");
      const existingPane = bd.querySelector("#nsc-app-vote-existing-pane");
      const titleInp = bd.querySelector("#nsc-app-vote-title");
      const itemsList = bd.querySelector("#nsc-app-vote-items");
      const multiSeg = bd.querySelector("#nsc-app-vote-multi-seg");
      const publicSeg = bd.querySelector("#nsc-app-vote-public-seg");
      const existingInp = bd.querySelector("#nsc-app-vote-input");
      const errEl = bd.querySelector("#nsc-app-vote-err");
      const tipEl = bd.querySelector("#nsc-app-vote-tip");
      const submitBtn = bd.querySelector("#nsc-app-vote-submit");

      let voteMode = "create";
      let voteMultiple = false;
      let votePublic = true;

      const setErr = (msg) => {
        if (!errEl) return;
        errEl.textContent = msg || "";
        errEl.style.display = msg ? "block" : "none";
      };

      const syncOptionRows = () => {
        const rows = Array.from(itemsList.querySelectorAll(".nsc-vote-create-row"));
        const count = rows.length;
        rows.forEach((row, idx) => {
          const inp = row.querySelector("input");
          if (inp) inp.placeholder = `选项 ${idx + 1}`;
          const addBtn = row.querySelector('[data-vop="add"]');
          const delBtn = row.querySelector('[data-vop="del"]');
          const upBtn = row.querySelector('[data-vop="up"]');
          const downBtn = row.querySelector('[data-vop="down"]');
          if (addBtn) addBtn.disabled = count >= 10;
          if (delBtn) delBtn.disabled = count <= 2;
          if (upBtn) upBtn.disabled = idx === 0;
          if (downBtn) downBtn.disabled = idx === count - 1;
        });
      };

      const buildOptionRow = (val = "") => {
        const row = document.createElement("div");
        row.className = "nsc-vote-create-row";
        row.innerHTML = `
          <input type="text" maxlength="100" />
          <div class="nsc-vote-row-ops">
            <button type="button" class="nsc-vote-op-btn is-add" data-vop="add" title="添加选项">+</button>
            <button type="button" class="nsc-vote-op-btn is-del" data-vop="del" title="删除此项">−</button>
            <button type="button" class="nsc-vote-op-btn" data-vop="up" title="上移">↑</button>
            <button type="button" class="nsc-vote-op-btn" data-vop="down" title="下移">↓</button>
          </div>
        `;
        row.querySelector("input").value = String(val || "");
        return row;
      };

      itemsList.addEventListener("click", (e) => {
        const opBtn = e.target && e.target.closest ? e.target.closest("[data-vop]") : null;
        if (!opBtn || opBtn.disabled) return;
        const row = opBtn.closest(".nsc-vote-create-row");
        if (!row) return;
        const op = opBtn.dataset.vop;
        if (op === "add") {
          if (itemsList.querySelectorAll(".nsc-vote-create-row").length >= 10) return;
          const newRow = buildOptionRow("");
          row.after(newRow);
          syncOptionRows();
          newRow.querySelector("input")?.focus();
        } else if (op === "del") {
          if (itemsList.querySelectorAll(".nsc-vote-create-row").length <= 2) return;
          row.remove();
          syncOptionRows();
        } else if (op === "up" && row.previousElementSibling) {
          itemsList.insertBefore(row, row.previousElementSibling);
          syncOptionRows();
        } else if (op === "down" && row.nextElementSibling) {
          row.nextElementSibling.after(row);
          syncOptionRows();
        }
      });

      const syncSeg = (segEl, activeVal) => {
        segEl.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.val === activeVal);
        });
      };
      multiSeg.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("[data-val]") : null;
        if (!btn) return;
        voteMultiple = btn.dataset.val === "1";
        syncSeg(multiSeg, btn.dataset.val);
      });
      publicSeg.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("[data-val]") : null;
        if (!btn) return;
        votePublic = btn.dataset.val === "1";
        syncSeg(publicSeg, btn.dataset.val);
      });

      const setVoteMode = (nextMode) => {
        voteMode = nextMode === "existing" ? "existing" : "create";
        setErr("");
        modeSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.vmode === voteMode);
        });
        createPane.style.display = voteMode === "create" ? "flex" : "none";
        existingPane.style.display = voteMode === "existing" ? "flex" : "none";
        if (tipEl) {
          tipEl.textContent = voteMode === "create" ? "官方接口直建 · 每人每天限 5 次" : "输入任意有效投票 ID 或协议链接";
        }
        if (!submitBtn.disabled) {
          submitBtn.textContent = voteMode === "create" ? "生成投票" : "插入投票";
        }
      };
      modeSeg.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("[data-vmode]") : null;
        if (!btn) return;
        setVoteMode(btn.dataset.vmode);
        setTimeout(() => (voteMode === "create" ? titleInp : existingInp)?.focus(), 20);
      });

      const closeVote = () => bd.classList.remove("is-open");
      if (typeof bindBackdropSafeClose === "function") bindBackdropSafeClose(bd, closeVote);
      else bd.addEventListener("click", (e) => { if (e.target === bd) closeVote(); });
      bd.querySelector("#nsc-app-vote-close").addEventListener("click", closeVote);
      bd.querySelector("#nsc-app-vote-cancel").addEventListener("click", closeVote);

      const resetCreateForm = () => {
        titleInp.value = "";
        itemsList.innerHTML = "";
        itemsList.appendChild(buildOptionRow(""));
        itemsList.appendChild(buildOptionRow(""));
        syncOptionRows();
        voteMultiple = false;
        votePublic = true;
        syncSeg(multiSeg, "0");
        syncSeg(publicSeg, "1");
        existingInp.value = "";
        setVoteMode("create");
      };
      bd._nscResetVoteForm = resetCreateForm;

      const doSubmitVote = async () => {
        if (submitBtn.disabled) return;
        setErr("");
        if (voteMode === "existing") {
          const raw = (existingInp.value || "").trim();
          const voteId = parseVoteId(raw) || parseVoteUrl(raw);
          if (!voteId) {
            setErr("请输入有效的数字投票 ID 或 nsapp://vote?id=... 链接");
            existingInp.focus();
            return;
          }
          const voteUrl = formatVoteUrl(voteId);
          closeVote();
          if (typeof _voteModalCtx.onInsert === "function") _voteModalCtx.onInsert(voteUrl);
          return;
        }

        detectCurrentUser();
        if (!state.currentUserId && typeof ensureCurrentUserId === "function") {
          await ensureCurrentUserId().catch(() => "");
        }
        if (!state.currentUserId) {
          setErr("请先登录后再发起投票");
          return;
        }
        const title = (titleInp.value || "").trim();
        if (!title) {
          setErr("请输入投票标题");
          titleInp.focus();
          return;
        }
        const items = Array.from(itemsList.querySelectorAll("input"))
          .map((el) => (el.value || "").trim())
          .filter(Boolean);
        if (items.length < 2) {
          setErr("请至少填写 2 个有效投票选项");
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "生成中...";
        try {
          const res = await signedApiFetchJson("/api/vote/info", {
            method: "POST",
            bodyObj: {
              title,
              multiple: voteMultiple,
              isPublic: votePublic,
              items,
            },
          });
          const voteId = res && res.vote && res.vote.id;
          if (!voteId) {
            throw new Error("未返回有效的投票 ID");
          }
          const voteUrl = formatVoteUrl(voteId);
          closeVote();
          if (typeof _voteModalCtx.onInsert === "function") _voteModalCtx.onInsert(voteUrl);
        } catch (err) {
          setErr("生成失败：" + ((err && err.message) || "请稍后重试"));
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = voteMode === "create" ? "生成投票" : "插入投票";
        }
      };

      submitBtn.addEventListener("click", doSubmitVote);
      existingInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSubmitVote();
        }
      });
    }
    if (typeof bd._nscResetVoteForm === "function") bd._nscResetVoteForm();
    bd.classList.add("is-open");
    setTimeout(() => bd.querySelector("#nsc-app-vote-title")?.focus(), 30);
  }

  function resolveStickerPickerItems(grp) {
    if (!grp) return [];
    if (Array.isArray(grp.items)) {
      return grp.items.reduce((acc, it) => {
        const safeImg = it && typeof safeUrl === "function" ? safeUrl(it.url, false) : "";
        if (!safeImg) return acc;
        const cleanName = String(it.name || "sticker").replace(/[\[\]()\r\n]/g, "").trim() || "sticker";
        acc.push({ src: safeImg, ins: `![${cleanName}](${safeImg})`, title: cleanName });
        return acc;
      }, []);
    }
    const safeGrpId = String(grp.id || "");
    if (!/^[a-zA-Z0-9_-]+$/.test(safeGrpId)) return [];
    return (grp.files || []).slice(0, safeGrpId === "ac" ? 32 : 99).reduce((acc, file) => {
      const safeFile = String(file || "");
      if (!/^[a-zA-Z0-9._-]+$/.test(safeFile) || safeFile.includes("..")) return acc;
      const codeNum = safeFile.replace(/\.[^.]+$/, "");
      const sc = `:${safeGrpId}${codeNum}:`;
      acc.push({ src: `/static/image/sticker/${safeGrpId}/${safeFile}`, ins: sc, title: sc });
      return acc;
    }, []);
  }

  function createStickerButtonEl(item, onPick) {
    const b = document.createElement("button");
    b.type = "button";
    b.style.cssText = "border:none;background:transparent;cursor:pointer;";
    b.title = item.title;
    b.innerHTML = `<img src="${escHtml(item.src)}" loading="lazy" alt="" />`;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (typeof onPick === "function") onPick(item, e);
    });
    return b;
  }

  function formatDhjSyncStatusText(count) {
    const st = state.dhjSyncStatus || {};
    if (st.syncing) return st.text || "比对远端清单...";
    if (st.text) return st.text;
    const hasRemote = Boolean(state.remoteDhjStickers && Array.isArray(state.remoteDhjStickers.items) && state.remoteDhjStickers.items.length > 0);
    return hasRemote ? `共 ${count} 枚 · 已缓存` : `共 ${count} 枚 · 内置兜底`;
  }

  function syncDhjSyncBarUi(hostEl) {
    if (!hostEl || typeof hostEl.querySelector !== "function") return;
    const bar = hostEl.querySelector(".nsc-dhj-sync-bar");
    if (!bar) return;
    const groups = typeof getEffectiveStickerGroups === "function" ? getEffectiveStickerGroups() : STICKER_GROUPS;
    const dhj = groups.find((g) => g && g.id === "dhj");
    const count = Array.isArray(dhj?.items) ? dhj.items.length : 0;
    const st = state.dhjSyncStatus || {};
    const statusEl = bar.querySelector(".nsc-dhj-sync-status");
    const btn = bar.querySelector(".nsc-dhj-sync-btn");
    if (statusEl) {
      statusEl.textContent = formatDhjSyncStatusText(count);
      statusEl.classList.toggle("is-error", Boolean(st.error));
    }
    if (btn) {
      btn.disabled = Boolean(st.syncing);
      btn.classList.toggle("is-syncing", Boolean(st.syncing));
      const lbl = btn.querySelector("span");
      if (lbl) lbl.textContent = st.syncing ? "比对中..." : "检查更新";
    }
  }

  function applyDhjSyncToOpenPanels(diff = null) {
    if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return;
    const groups = typeof getEffectiveStickerGroups === "function" ? getEffectiveStickerGroups() : STICKER_GROUPS;
    const dhj = groups.find((g) => g && g.id === "dhj");
    const panels = Array.from(document.querySelectorAll(".exp-container.cur-sticker-group-dhj"));
    for (const hostEl of panels) {
      const grid = hostEl.querySelector(".nsc-dhj-grid");
      const onPick = hostEl._nscDhjOnPick;
      if (grid && dhj && diff && !diff.unchanged) {
        if (diff.isAppendOnly && Array.isArray(diff.appendedSlice) && diff.appendedSlice.length > 0) {
          const newItems = resolveStickerPickerItems({ id: "dhj", items: diff.appendedSlice });
          const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
          const target = frag || grid;
          for (const item of newItems) {
            target.appendChild(createStickerButtonEl(item, onPick));
          }
          if (frag) grid.appendChild(frag);
        } else {
          const prevScroll = Number(grid.scrollTop) || 0;
          grid.innerHTML = "";
          const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
          const target = frag || grid;
          for (const item of resolveStickerPickerItems(dhj)) {
            target.appendChild(createStickerButtonEl(item, onPick));
          }
          if (frag) grid.appendChild(frag);
          grid.scrollTop = prevScroll;
        }
      }
      syncDhjSyncBarUi(hostEl);
    }
  }

  function renderStickerGroupButtons(hostEl, grp, onPick) {
    if (!hostEl || !grp) return;
    hostEl.innerHTML = "";
    const items = resolveStickerPickerItems(grp);
    if (grp.id !== "dhj") {
      delete hostEl._nscDhjOnPick;
      for (const item of items) {
        hostEl.appendChild(createStickerButtonEl(item, onPick));
      }
      return;
    }

    hostEl._nscDhjOnPick = onPick;
    const grid = document.createElement("div");
    grid.className = "nsc-dhj-grid";
    const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const target = frag || grid;
    for (const item of items) {
      target.appendChild(createStickerButtonEl(item, onPick));
    }
    if (frag) grid.appendChild(frag);

    const bar = document.createElement("div");
    bar.className = "nsc-dhj-sync-bar";
    bar.innerHTML = `
      <span class="nsc-dhj-sync-status"></span>
      <button type="button" class="nsc-dhj-sync-btn" title="比对 GitHub 远端 stickers/dhj.txt 并增量同步最新表情">${ICONS.refresh || ""}<span>检查更新</span></button>
    `;
    const btn = bar.querySelector(".nsc-dhj-sync-btn");
    if (btn) {
      btn.addEventListener("pointerdown", (e) => e.stopPropagation());
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof syncRemoteDhjStickers === "function") {
          syncRemoteDhjStickers({ force: true, silent: false });
        }
      });
    }

    hostEl.appendChild(grid);
    hostEl.appendChild(bar);
    syncDhjSyncBarUi(hostEl);

    if (typeof syncRemoteDhjStickers === "function") {
      syncRemoteDhjStickers({ force: false, silent: true });
    }
  }

  function closeNativeCustomStickers(editor) {
    if (!editor || typeof editor.querySelector !== "function") return;
    editor.querySelectorAll?.(".expression .nsc-exp-item.active")?.forEach((el) => el.classList.remove("active"));
    const pop = editor.querySelector(".nsc-custom-exp-container");
    if (pop && (!pop.classList || !pop.classList.contains("cur-sticker-group-null") || pop.dataset?.activeGroup)) {
      pop.className = "exp-container nsc-custom-exp-container cur-sticker-group-null";
      delete pop.dataset.activeGroup;
    }
  }

  function syncNativeExpressionTabs(editor) {
    if (!editor || typeof editor.querySelector !== "function") return;
    const expr = editor.querySelector(".tab-select.window_header .expression, #editor-body > .expression, .expression");
    if (!expr) return;
    const allGroups = typeof getEffectiveStickerGroups === "function" ? getEffectiveStickerGroups() : STICKER_GROUPS;
    const extraGroups = (Array.isArray(allGroups) ? allGroups : []).filter(
      (g) => g && g.id && g.label && Array.isArray(g.items) && g.items.length > 0
    );
    const extraIds = new Set(extraGroups.map((g) => g.id));

    expr.querySelectorAll?.(".nsc-exp-item")?.forEach((node) => {
      if (!extraIds.has(node.dataset.nscStickerGroup)) node.remove();
    });
    const customPop = editor.querySelector(".nsc-custom-exp-container");
    if (customPop && customPop.dataset.activeGroup && !extraIds.has(customPop.dataset.activeGroup)) {
      closeNativeCustomStickers(editor);
    }

    const appTab = expr.querySelector(".sticker-group-app");
    const xhjTab = expr.querySelector(".sticker-group-xhj");
    const emojiTab = expr.querySelector(".sticker-group-emoji");
    for (const grp of extraGroups) {
      const escGrpAttr = typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(String(grp.id))
        : String(grp.id).replace(/["\\]/g, "\\$&");
      const safeClsId = String(grp.id).replace(/[^a-zA-Z0-9_-]/g, "");
      let tab = expr.querySelector(`.nsc-exp-item[data-nsc-sticker-group="${escGrpAttr}"]`);
      if (!tab) {
        tab = document.createElement("div");
        tab.className = `exp-item nsc-exp-item${safeClsId ? ` sticker-group-${safeClsId}` : ""}`;
        tab.dataset.nscStickerGroup = grp.id;
        tab.setAttribute("role", "button");
        tab.setAttribute("tabindex", "0");
      }
      if (tab.textContent !== grp.label) tab.textContent = grp.label;
      if (grp.id === "dhj") {
        if (xhjTab && xhjTab.parentNode === expr) {
          if (xhjTab.nextElementSibling !== tab) expr.insertBefore(tab, xhjTab.nextSibling);
        } else if (emojiTab && emojiTab.parentNode === expr) {
          if (tab.nextElementSibling !== emojiTab) expr.insertBefore(tab, emojiTab);
        } else if (appTab && appTab.parentNode === expr) {
          if (tab.nextElementSibling !== appTab) expr.insertBefore(tab, appTab);
        } else if (!expr.contains(tab)) {
          expr.appendChild(tab);
        }
      } else if (appTab && appTab.parentNode === expr) {
        if (tab.nextElementSibling !== appTab) expr.insertBefore(tab, appTab);
      } else if (!expr.contains(tab)) {
        expr.appendChild(tab);
      }
    }

    if (expr.dataset.nscExtraExpBound !== "1") {
      expr.dataset.nscExtraExpBound = "1";
      const onExprClick = (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        const raw = e.target;
        const item = raw && raw.closest ? raw.closest(".exp-item") : null;
        if (!item || !expr.contains(item)) return;
        if (!item.classList.contains("nsc-exp-item")) {
          closeNativeCustomStickers(editor);
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const gid = item.dataset.nscStickerGroup;
        if (!gid) return;
        let pop = editor.querySelector(".nsc-custom-exp-container");
        if (!pop) {
          const nativePop = editor.querySelector(".exp-container:not(.nsc-custom-exp-container)");
          pop = document.createElement("div");
          pop.className = "exp-container nsc-custom-exp-container cur-sticker-group-null";
          if (nativePop && nativePop.parentNode) nativePop.parentNode.insertBefore(pop, nativePop.nextSibling);
          else (editor.querySelector("#editor-body") || editor).appendChild(pop);
        }
        const wasSameOpen = pop.dataset.activeGroup === gid && !pop.classList.contains("cur-sticker-group-null");
        if (wasSameOpen) {
          closeNativeCustomStickers(editor);
          if (editor.closest("#nsc-composer-dock")) syncComposerCompactState(false);
          return;
        }
        if (typeof editor._nscCloseNativeExpOnly === "function") editor._nscCloseNativeExpOnly();
        closeNativeCustomStickers(editor);
        const curGroups = typeof getEffectiveStickerGroups === "function" ? getEffectiveStickerGroups() : STICKER_GROUPS;
        const grp = curGroups.find((g) => g && g.id === gid);
        if (!grp) return;
        item.classList.add("active");
        pop.dataset.activeGroup = gid;
        pop.className = `exp-container nsc-custom-exp-container cur-sticker-group-${escHtml(gid)}`;
        renderStickerGroupButtons(pop, grp, (picked) => {
          if (typeof editor._nscKeepStickerFocusFrame === "function") editor._nscKeepStickerFocusFrame();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
          ensureNativeEditorWriteTab(editor);
          const cm = getNativeCodeMirror(editor);
          if (cm) {
            insertSnippetIntoNativeCm(cm, picked.ins);
          } else {
            const ta = editor.querySelector("textarea");
            if (ta) insertSnippetIntoTextarea(ta, picked.ins);
          }
        });
        if (editor.closest("#nsc-composer-dock")) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      };
      const onExprKeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const item = e.target && e.target.closest ? e.target.closest(".nsc-exp-item") : null;
        if (!item || !expr.contains(item)) return;
        e.preventDefault();
        item.click();
      };
      expr.addEventListener("click", onExprClick);
      expr.addEventListener("keydown", onExprKeydown);
      const cleanups = Array.isArray(editor._nscCleanups) ? editor._nscCleanups : (editor._nscCleanups = []);
      cleanups.push(() => {
        expr.removeEventListener("click", onExprClick);
        expr.removeEventListener("keydown", onExprKeydown);
        delete expr.dataset.nscExtraExpBound;
      });
    }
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
        <div style="display:flex;align-items:center;flex:0 0 auto;">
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
        <button type="button" class="nsc-mde-btn" data-action="img-link" title="插入可点击图片">${ICONS.imgLink}</button>
        <button type="button" class="nsc-mde-btn" data-wrap="\`" title="行内代码">${ICONS.codeInline}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="\`\`\`\n@@CURSOR@@\n\`\`\`" title="代码块">${ICONS.codeBlock}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="| 列1 | 列2 |\n| :--- | :--- |\n| @@SEL@@内容@@/SEL@@ | 内容 |\n| 内容 | 内容 |" title="表格">${ICONS.table}</button>
        <button type="button" class="nsc-mde-btn" data-tpl="---" title="分割线">${ICONS.hr}</button>
        <span class="nsc-mde-sep"></span>
        ${EDITOR_EXTRA_SNIPPETS.map((it) => `<button type="button" class="nsc-mde-btn" data-snip="${escHtml(it.id)}" data-tpl="${escHtml(it.tpl)}" title="${escHtml(it.title)}">${it.icon()}</button>`).join("")}
        <span class="nsc-mde-sep"></span>
        <button type="button" class="nsc-mde-btn" data-role="undo" title="撤销">${ICONS.undo}</button>
        <button type="button" class="nsc-mde-btn" data-role="redo" title="重做">${ICONS.redo}</button>
        <button type="button" class="nsc-mde-btn" data-role="clear" title="清空内容">${ICONS.eraser}</button>
        <button type="button" class="nsc-mde-btn nsc-mde-ni-btn" data-role="ni-btn" title="上传 / 管理图片（NodeImage）" style="margin-left:auto;">${ICONS.imgHost}<span class="nsc-ni-dot"></span></button>
      </div>
      <div class="nsc-u-body">
        <textarea class="nsc-fallback-textarea" id="${prefix}-unified-ta" placeholder="${escHtml(opts.placeholder || "支持完整 Markdown 语法、Ctrl+V 粘贴图片 · Ctrl+Enter 发送")}"></textarea>
        <div class="nsc-u-preview"></div>
      </div>
      <div class="exp-container cur-sticker-group-null"></div>
      <div class="topic-select nsc-composer-footer">
        <div style="display:inline-flex;align-items:center;gap:8px;min-width:0;">
          <span id="${prefix}-unified-status" class="nsc-ni-status" style="font-size:11px;color:var(--nsc-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Markdown · Ctrl+V 贴图</span>
        </div>
        <button type="button" class="submit btn nsc-send-btn" id="${prefix}-unified-send" ${opts.hideFooterSubmit ? 'style="display:none;"' : ""}>发布评论</button>
      </div>
    `;

    const ta = box.querySelector(`#${prefix}-unified-ta`);
    const bodyEl = box.querySelector(".nsc-u-body");
    const previewEl = box.querySelector(".nsc-u-preview");
    const toolbarEl = box.querySelector(".nsc-mde-toolbar");
    const stickerPop = box.querySelector(".exp-container");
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

    let previewValue;
    const syncPreview = () => {
      if (!(bodyEl.classList.contains("is-preview-only") || bodyEl.classList.contains("is-split"))) return;
      if (previewValue === ta.value) return;
      renderUnifiedPreview(previewEl, ta.value);
      previewValue = ta.value;
    };

    let snapTimer = 0;
    ta._nscPushSnap = pushSnap;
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
      if (mode === "preview") closePopovers();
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
      const hostContainer = box.parentElement && typeof box.parentElement.closest === "function"
        ? box.parentElement.closest("#nsc-composer-body, #nsc-np-editor-host, #nsc-edit-editor-host")
        : null;
      const nativeTb = hostContainer?.querySelector(".md-editor:not(.nsc-unified-editor) .mde-toolbar");
      if (nativeTb && nativeTb !== toolbarEl) {
        nativeTb.classList.toggle("is-toolbar-hidden", nextHidden);
      }
    });
    let screenSeg = null;
    const applyUnifiedScreenMode = (nextMode) => {
      const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
      const npModal = box.closest(".nsc-newpost-modal");
      if (npModal) {
        if (mode === "default") delete npModal.dataset.nscScreen;
        else npModal.dataset.nscScreen = mode;
        box.classList.remove("is-fullscreen", "is-wide");
        positionDockWideEditor(box, false);
      } else {
        box.classList.toggle("is-fullscreen", mode === "wide");
        box.classList.toggle("is-wide", mode === "wide");
        positionDockWideEditor(box, mode === "wide");
      }
      if (mode === "default") delete box.dataset.nscScreen;
      else box.dataset.nscScreen = mode;
      if (screenSeg && typeof screenSeg.syncMode === "function") {
        screenSeg.syncMode(mode);
      }
      if (box.closest("#nsc-composer-dock")) {
        _composerEngaged = _composerEngaged || mode !== "default";
        syncComposerCompactState(mode !== "default");
      }
    };
    const topActsHost = box.querySelector(".nsc-u-top-acts");
    if (topActsHost && !opts.hideScreenBtn) {
      screenSeg = createScreenSegSwitch({
        compact: true,
        onSelect: (mode) => {
          applyUnifiedScreenMode(mode);
          ta.focus({ preventScroll: true });
        },
      });
      topActsHost.appendChild(screenSeg);
    }
    box._getValue = () => ta.value;
    box._setValue = (val, resetHistory = false) => {
      const nextVal = String(val || "");
      ta.value = nextVal;
      if (resetHistory) {
        clearTimeout(snapTimer);
        undoStack.length = 0;
        undoStack.push(nextVal);
        redoStack.length = 0;
        lastSnap = nextVal;
        if (typeof ta.setSelectionRange === "function" && (typeof document === "undefined" || document.activeElement !== ta)) {
          try { ta.setSelectionRange(nextVal.length, nextVal.length); } catch (_) {}
        }
      }
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      syncPreview();
    };
    box._setMode = setMode;
    box._focus = () => ta.focus({ preventScroll: true });
    box._applyScreenMode = applyUnifiedScreenMode;

    toolbarEl.dataset.nscCustomHistory = "1";
    bindMarkdownToolbar(toolbarEl, ta, { onBeforeMutate: () => pushSnap(ta.value) });

    let activeStickerGroup = "";
    const closePopovers = () => {
      activeStickerGroup = "";
      stickerPop.className = "exp-container cur-sticker-group-null";
      stickerPop.innerHTML = "";
      box.querySelectorAll(".nsc-u-exp-tab").forEach((t) => t.classList.remove("active"));
    };

    const insertProtocolUrl = (urlStr) => {
      setMode("write");
      pushSnap(ta.value);
      const s = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      const prefixStr = s > 0 && !ta.value.slice(0, s).endsWith("\n") ? "\n" : "";
      ta.setRangeText(`${prefixStr}${urlStr}\n`, s, end, "end");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      ta.focus({ preventScroll: true });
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
        stickerPop.className = "exp-container cur-sticker-group-app";
        stickerPop.innerHTML = "";

        const voteItem = document.createElement("button");
        voteItem.type = "button";
        voteItem.className = "nsc-u-app-sticker";
        voteItem.title = "发起投票";
        voteItem.innerHTML = _APP_VOTE_ICON_HTML;
        voteItem.addEventListener("click", (e) => {
          e.stopPropagation();
          closePopovers();
          openVoteHelperModal({ onInsert: insertProtocolUrl });
        });

        const sdItem = document.createElement("button");
        sdItem.type = "button";
        sdItem.className = "nsc-u-app-sticker";
        sdItem.title = "生成 Stardust 收款码";
        sdItem.innerHTML = _APP_STARDUST_ICON_HTML;
        sdItem.addEventListener("click", (e) => {
          e.stopPropagation();
          closePopovers();
          openStardustCreatorModal(insertProtocolUrl);
        });

        stickerPop.appendChild(voteItem);
        stickerPop.appendChild(sdItem);
        requestAnimationFrame(() => {
          const boxRect = box.getBoundingClientRect();
          const btnRect = tabBtn ? tabBtn.getBoundingClientRect() : null;
          const popW = stickerPop.offsetWidth || 120;
          if (boxRect.width > 0 && btnRect && btnRect.width > 0) {
            const centerLeft = (btnRect.left - boxRect.left) + (btnRect.width - popW) / 2;
            const clampedLeft = Math.max(8, Math.min(centerLeft, boxRect.width - popW - 8));
            stickerPop.style.setProperty("--nsc-app-pop-left", `${Math.round(clampedLeft)}px`);
            stickerPop.style.setProperty("--nsc-app-pop-right", "auto");
          }
        });
        return;
      }
      const grp = getEffectiveStickerGroups().find((g) => g.id === gid);
      if (!grp) return;
      stickerPop.className = `exp-container cur-sticker-group-${escHtml(gid)}`;
      renderStickerGroupButtons(stickerPop, grp, (item) => {
        pushSnap(ta.value);
        const s = ta.selectionStart || 0;
        const end = ta.selectionEnd || 0;
        ta.setRangeText(item.ins, s, end, "end");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        // 保持表情面板打开以便连续点选多个表情，直到焦点回到编辑器或点击外部
      });
    };

    const expTabsEl = box.querySelector(".nsc-u-exp-tabs");
    if (expTabsEl) {
      expTabsEl.addEventListener("click", (e) => {
        const tb = e.target && e.target.closest ? e.target.closest(".nsc-u-exp-tab") : null;
        if (!tb || !expTabsEl.contains(tb)) return;
        e.stopPropagation();
        renderGroupPop(tb.dataset.ugroup, tb);
      });
    }
    box._nscRefreshStickerTabs = () => {
      const host = box.querySelector(".nsc-u-exp-tabs");
      if (!host) return;
      const curGroups = getEffectiveStickerGroups();
      host.innerHTML = `${curGroups.map((g) => `<button type="button" class="nsc-u-exp-tab${activeStickerGroup === g.id ? " active" : ""}" data-ugroup="${escHtml(g.id)}">${escHtml(g.label)}</button>`).join("")}<button type="button" class="nsc-u-exp-tab sticker-group-app${activeStickerGroup === "app" ? " active" : ""}" data-ugroup="app">App</button>`;
      if (activeStickerGroup && activeStickerGroup !== "app" && !curGroups.some((g) => g.id === activeStickerGroup)) {
        closePopovers();
      }
    };

    box._closePopovers = closePopovers;
    ta.addEventListener("focus", () => {
      if (activeStickerGroup) closePopovers();
    });
    ta.addEventListener("mousedown", () => {
      if (activeStickerGroup) closePopovers();
    });

    const onDocPointerDown = (e) => {
      if (!box.isConnected) {
        document.removeEventListener("pointerdown", onDocPointerDown, true);
        return;
      }
      if (!activeStickerGroup) return;
      const t = e.target;
      if (t && t.closest && (t.closest(".nsc-u-exp-tabs") || t.closest(".exp-container"))) {
        if (box.contains(t)) return;
      }
      closePopovers();
    };
    document.addEventListener("pointerdown", onDocPointerDown, true);

    box.querySelector('[data-role="ni-btn"]').addEventListener("click", () => {
      const target = opts.niTarget || (prefix === "nsc-np" ? "newpost" : (state.activePmPeer ? "pm" : "chat"));
      openNodeImageModal(target);
    });
    NodeImage.syncDots();

    const doSubmit = () => {
      if (typeof opts.onCtrlEnter === "function") {
        opts.onCtrlEnter();
        return;
      }
      if (sendBtn.disabled) return;
      submitUnifiedComposerContent(ta.value, {
        clearFn: () => {
          applyUnifiedScreenMode("default");
          setMode("write");
          box._setValue("", true);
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
        statusEl.textContent = `私信 ${state.activePmPeer.name} · Ctrl+Enter 发送`;
      }
    } else {
      if (submitBtn && !submitBtn.disabled) submitBtn.textContent = "发布评论";
      if (statusEl) {
        statusEl.textContent = "支持 Ctrl+V 粘贴图片 · Ctrl+Enter 发布";
      }
    }
  }

  function isMobileComposerViewport() {
    try {
      return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 768px)").matches;
    } catch (_) {
      return false;
    }
  }

  function isComposerVisible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    if (el.classList && el.classList.contains("is-nsc-hidden")) return false;
    if (el.style && el.style.display === "none") return false;
    return true;
  }

  function setComposerVisibility(el, visible) {
    if (!el) return;
    const show = Boolean(visible);
    if (!show) {
      if (typeof el._nscCloseAllExpressions === "function") el._nscCloseAllExpressions();
      if (typeof el._closePopovers === "function") el._closePopovers();
      if (typeof el._applyScreenMode === "function") {
        el._applyScreenMode("default");
      } else {
        if (el.classList) el.classList.remove("fullscreen", "is-fullscreen", "is-wide");
        if (el.dataset) delete el.dataset.nscScreen;
        if (typeof positionDockWideEditor === "function") positionDockWideEditor(el, false);
        if (typeof el.querySelectorAll === "function") {
          el.querySelectorAll(".nsc-screen-seg, .nsc-mde-screen-seg").forEach((s) => {
            if (typeof s.syncMode === "function") s.syncMode("default");
          });
        }
      }
    }
    el.hidden = !show;
    if (el.classList) el.classList.toggle("is-nsc-hidden", !show);
    if (el.style) el.style.display = show ? "block" : "none";
  }

  function syncComposerMode(modeOrNative) {
    document.getElementById("nsc-app-shell")?._nscSyncMobileReading?.();
    const dock = typeof document.getElementById === "function" ? document.getElementById("nsc-composer-dock") : null;
    const composerBody = document.getElementById("nsc-composer-body");
    if (!composerBody) return;
    if (modeOrNative === "none") {
      if (_activeComposerCtxKey && _activeComposerCtxKey !== "newpost") {
        const curNat = composerBody.querySelector(".md-editor:not(.nsc-unified-editor)");
        const curUni = document.getElementById("nsc-unified-composer");
        if (isComposerVisible(curNat)) {
          const v = getNativeEditorValue(curNat);
          if (v) _composerDrafts.set(_activeComposerCtxKey, v);
          else _composerDrafts.delete(_activeComposerCtxKey);
        } else if (isComposerVisible(curUni)) {
          const uTa = curUni.querySelector("#nsc-unified-ta");
          if (uTa) {
            if (uTa.value) _composerDrafts.set(_activeComposerCtxKey, uTa.value);
            else _composerDrafts.delete(_activeComposerCtxKey);
          }
        }
      }
      _activeComposerCtxKey = "";
      _activeComposerMode = "none";
      if (dock) dock.style.display = "none";
      return;
    }
    const wasDockHidden = Boolean(dock && dock.style && dock.style.display === "none");
    if (dock) dock.style.display = "";

    const modeStr = modeOrNative === "pm" || state.activePmPeer ? "pm" : "post";
    const preferUnified = isMobileComposerViewport();
    const nativeEditor = composerBody.querySelector(".md-editor:not(.nsc-unified-editor)") || document.querySelector("#nsk-frame .md-editor");
    let unified = document.getElementById("nsc-unified-composer");

    const prevCtxKey = _activeComposerCtxKey;
    const nextCtxKey = getActiveComposerContextKey();
    if (prevCtxKey && nextCtxKey !== prevCtxKey) {
      if (isComposerVisible(nativeEditor)) {
        const prevVal = getNativeEditorValue(nativeEditor);
        if (prevVal) _composerDrafts.set(prevCtxKey, prevVal);
        else _composerDrafts.delete(prevCtxKey);
      } else if (isComposerVisible(unified)) {
        const uTa = unified.querySelector("#nsc-unified-ta");
        if (uTa) {
          if (uTa.value) _composerDrafts.set(prevCtxKey, uTa.value);
          else _composerDrafts.delete(prevCtxKey);
        }
      }
    }
    const ctxChanged = nextCtxKey !== prevCtxKey;
    _activeComposerCtxKey = nextCtxKey;

    if (nativeEditor && !preferUnified) {
      const nativeAlreadyReady = Boolean(
        !wasDockHidden &&
        modeStr === "post" &&
        _activeComposerMode === "post" &&
        prevCtxKey !== "newpost" &&
        composerBody.contains(nativeEditor) &&
        isComposerVisible(nativeEditor) &&
        (!unified || !isComposerVisible(unified)) &&
        nativeEditor.dataset?.nscEnhanced === "1"
      );
      if (nativeAlreadyReady) {
        if (ctxChanged) {
          const nextDraft = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
          const curVal = getNativeEditorValue(nativeEditor);
          if (curVal !== nextDraft) {
            setNativeEditorValue(nativeEditor, nextDraft, { resetHistory: true });
          } else if (dock && !dock.classList.contains("is-compact") && !curVal.trim() && !(state.composerPrefs && state.composerPrefs.pinned)) {
            _composerEngaged = false;
            syncComposerCompactState(false);
          }
        }
        return;
      }

      let carryUnifiedDraft = "";
      if (!ctxChanged && isComposerVisible(unified)) {
        const uTa = unified.querySelector("#nsc-unified-ta");
        if (uTa && uTa.value) {
          carryUnifiedDraft = uTa.value;
          if (typeof unified._setValue === "function") unified._setValue("", true);
          else uTa.value = "";
        }
      }
      if (!composerBody.contains(nativeEditor)) {
        composerBody.appendChild(nativeEditor);
      }
      enhanceNativeEditor(nativeEditor);
      ensureNativeToolbarEnhanced(nativeEditor);
      setComposerVisibility(nativeEditor, true);
      if (unified) setComposerVisibility(unified, false);
      syncNativeEditorContextUi(nativeEditor);
      if (ctxChanged) {
        const nextDraft = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
        if (getNativeEditorValue(nativeEditor) !== nextDraft) {
          setNativeEditorValue(nativeEditor, nextDraft, { resetHistory: true });
        }
      } else if (carryUnifiedDraft && !getNativeEditorValue(nativeEditor).trim()) {
        setNativeEditorValue(nativeEditor, carryUnifiedDraft, { resetHistory: false });
      }
      if (typeof refreshNativeCodeMirrorLayout === "function") {
        refreshNativeCodeMirrorLayout(nativeEditor, { settle: true });
      }
      _activeComposerMode = modeStr;
      syncComposerCompactState(false);
      return;
    }

    const unifiedAlreadyReady = Boolean(
      !wasDockHidden &&
      modeStr === "post" &&
      _activeComposerMode === "post" &&
      prevCtxKey !== "newpost" &&
      unified &&
      composerBody.contains(unified) &&
      isComposerVisible(unified) &&
      (!nativeEditor || !isComposerVisible(nativeEditor))
    );
    if (unifiedAlreadyReady) {
      if (ctxChanged) {
        const uTa = unified.querySelector("#nsc-unified-ta");
        const nextDraft = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
        const curUVal = uTa ? uTa.value : "";
        if (curUVal !== nextDraft) {
          if (typeof unified._setValue === "function") {
            unified._setValue(nextDraft, true);
          } else if (uTa) {
            uTa.value = nextDraft;
            uTa.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } else if (dock && !dock.classList.contains("is-compact") && !curUVal.trim() && !(state.composerPrefs && state.composerPrefs.pinned)) {
          _composerEngaged = false;
          syncComposerCompactState(false);
        }
      }
      return;
    }

    let carryNativeDraft = "";
    if (nativeEditor) {
      if (!ctxChanged && isComposerVisible(nativeEditor)) {
        carryNativeDraft = getNativeEditorValue(nativeEditor) || "";
        if (carryNativeDraft) setNativeEditorValue(nativeEditor, "", { resetHistory: true });
      }
      if (composerBody.contains(nativeEditor)) {
        setComposerVisibility(nativeEditor, false);
      }
    }

    if (!unified) {
      unified = buildUnifiedComposer();
      composerBody.appendChild(unified);
    }
    setComposerVisibility(unified, true);
    const uSend = unified.querySelector("#nsc-unified-send");
    const uStatus = unified.querySelector("#nsc-unified-status");
    const uTa = unified.querySelector("#nsc-unified-ta");
    if (state.activePmPeer) {
      if (uSend && !uSend.disabled) uSend.textContent = "发送私信";
      if (uStatus) uStatus.textContent = `私信 ${state.activePmPeer.name} · Ctrl+Enter 发送`;
    } else {
      if (uSend && !uSend.disabled) uSend.textContent = "发布评论";
      if (uStatus) uStatus.textContent = "Ctrl+V 贴图 · Ctrl+Enter 发送";
    }
    if (ctxChanged && unified) {
      const nextDraft = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
      const curUVal = uTa ? uTa.value : "";
      if (curUVal !== nextDraft) {
        if (typeof unified._setValue === "function") {
          unified._setValue(nextDraft, true);
        } else if (uTa) {
          uTa.value = nextDraft;
          uTa.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    } else if (carryNativeDraft && uTa && !uTa.value.trim()) {
      if (typeof unified._setValue === "function") {
        unified._setValue(carryNativeDraft, false);
      } else {
        uTa.value = carryNativeDraft;
        uTa.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
    _activeComposerMode = modeStr;
    syncComposerCompactState(false);
  }

  function positionAppPopover(editor) {
    if (!editor) return;
    const dock = editor.closest("#nsc-np-editor-host, #nsc-edit-editor-host, #nsc-composer-dock") || document.getElementById("nsc-composer-dock") || editor;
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

  function syncPluginAvailabilityToUi() {
    const rightPluginLoaded =
      typeof window.nscRenderRestockMonitor === "function" || typeof window.nscRenderSeekMailPanel === "function";
    const rightGroupOn = typeof isPluginEnabled !== "function" || isPluginEnabled("plugins/core-right-services.js");
    const restockOn = rightPluginLoaded && rightGroupOn && (typeof isPluginEnabled !== "function" || isPluginEnabled("feature:restock"));
    const mailOn = rightPluginLoaded && rightGroupOn && (typeof isPluginEnabled !== "function" || isPluginEnabled("feature:mail"));
    const agentOn = rightPluginLoaded && rightGroupOn && (typeof isPluginEnabled !== "function" || isPluginEnabled("feature:agent"));
    if (!restockOn) {
      if (typeof state._closeRestockStream === "function") state._closeRestockStream();
      else if (typeof window.nscCloseRestockStream === "function") window.nscCloseRestockStream();
    }

    const qbAgent = document.getElementById("nsc-qb-agent");
    const qbBar = document.getElementById("nsc-right-quickbar");
    if (qbAgent) qbAgent.style.display = agentOn ? "" : "none";
    if (qbBar) qbBar.style.gridTemplateColumns = agentOn ? "1.15fr 1fr 1fr 1fr" : "1.15fr 1fr 1fr";

    const modeSwitch = document.getElementById("nsc-right-mode-switch");
    if (modeSwitch) {
      modeSwitch.querySelectorAll('[data-rmode="restock"]').forEach((btn) => {
        btn.style.display = restockOn ? "" : "none";
      });
      modeSwitch.querySelectorAll('[data-rmode="mail"]').forEach((btn) => {
        btn.style.display = mailOn ? "" : "none";
      });
      if ((!restockOn && state.rightPanelMode === "restock") || (!mailOn && state.rightPanelMode === "mail")) {
        state.rightPanelMode = "social";
        if (typeof safeSetLs === "function") safeSetLs(LS.RIGHT_PANEL_MODE, "social");
        else try { localStorage.setItem(LS.RIGHT_PANEL_MODE, "social"); } catch (_) {}
      }
      modeSwitch.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.rmode === (state.rightPanelMode || "social"));
      });
    }
    const niOn = typeof isPluginEnabled !== "function" || isPluginEnabled("feature:nodeimage");
    document.querySelectorAll(".nsc-mde-ni-btn, [data-role='ni-btn']").forEach((b) => {
      b.style.display = niOn ? "" : "none";
    });
    const tabsEl = document.getElementById("nsc-right-tabs");
    if (tabsEl) {
      tabsEl.style.display = (state.rightPanelMode || "social") === "social" ? "" : "none";
    }
    if (typeof renderRightBody === "function" && document.getElementById("nsc-right-scroll")) {
      renderRightBody();
    }
  }

  function ensureNativeToolbarEnhanced(editor) {
    if (!editor || !document.body.classList.contains("nsc-app-active")) return;
    const header = editor.querySelector(".tab-select.window_header");
    const expr = editor.querySelector("#editor-body > .expression, .expression");
    if (header && expr && !header.contains(expr)) {
      const firstTopBtn = header.querySelector(".editor-top-button");
      try {
        if (firstTopBtn && firstTopBtn.parentNode === header) header.insertBefore(expr, firstTopBtn);
        else header.appendChild(expr);
      } catch (_) {}
    }
    syncNativeExpressionTabs(editor);
    if (header && editor.closest("#nsc-composer-dock")) {
      let ctrlWrap = header.querySelector(".nsc-composer-ctrl-wrap");
      if (!ctrlWrap) ctrlWrap = createComposerCtrlWrap();
      const firstTopBtn = header.querySelector(".editor-top-button");
      const needMove = !header.contains(ctrlWrap) || (expr && ctrlWrap.compareDocumentPosition(expr) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (needMove) {
        try {
          if (firstTopBtn && firstTopBtn.parentNode === header) header.insertBefore(ctrlWrap, firstTopBtn);
          else header.appendChild(ctrlWrap);
        } catch (_) {}
      }
      applyComposerPrefsToDom();
    }
    if (header) {
      const fsTopBtn = Array.from(header.querySelectorAll(".editor-top-button")).find((btn) =>
        btn.dataset.nscScreenBound === "1" || /全屏|屏幕尺寸/.test(btn.getAttribute("title") || "") || btn.querySelector(".i-icon-full-screen-one, .i-icon-off-screen-one")
      );
      if (fsTopBtn && fsTopBtn.dataset.nscScreenBound !== "1") {
        fsTopBtn.dataset.nscScreenBound = "1";
        fsTopBtn.style.display = "none";
        let mdeScreenSeg = header.querySelector(".nsc-mde-screen-seg");
        if (!mdeScreenSeg) {
          mdeScreenSeg = createScreenSegSwitch({
            compact: true,
            onSelect: (nextMode) => {
              const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
              const npModal = editor.closest(".nsc-newpost-modal");
              if (npModal) {
                if (mode === "default") delete npModal.dataset.nscScreen;
                else npModal.dataset.nscScreen = mode;
                editor.classList.remove("fullscreen", "is-wide");
                positionDockWideEditor(editor, false);
              } else {
                editor.classList.toggle("fullscreen", mode === "wide");
                editor.classList.toggle("is-wide", mode === "wide");
                positionDockWideEditor(editor, mode === "wide");
              }
              if (mode === "default") delete editor.dataset.nscScreen;
              else editor.dataset.nscScreen = mode;
              mdeScreenSeg.syncMode(mode);
              if (editor.closest("#nsc-composer-dock")) {
                _composerEngaged = true;
                syncComposerCompactState(mode !== "default");
              }
              refreshNativeCodeMirrorLayout(editor, { settle: true });
            },
          });
          mdeScreenSeg.classList.add("nsc-mde-screen-seg");
          fsTopBtn.parentNode.insertBefore(mdeScreenSeg, fsTopBtn);
        }
        const initMode = editor.dataset.nscScreen || (editor.classList.contains("fullscreen") ? "medium" : "default");
        mdeScreenSeg.syncMode(initMode);
      }
    }
    const mdeToolbar = editor.querySelector(".mde-toolbar");
    if (mdeToolbar) {
      mdeToolbar.classList.toggle("has-ext-ni", Boolean(mdeToolbar.querySelector("#nodeimage-toolbar-container, .nodeimage-toolbar-container")));
      if (!mdeToolbar.dataset.nscNoBlur) {
        mdeToolbar.dataset.nscNoBlur = "1";
        mdeToolbar.addEventListener("mousedown", (e) => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          e.preventDefault();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
        });
      }

      const isCodeToolbarBtn = (el) => {
        if (!el || !el.classList || !el.classList.contains("toolbar-item")) return false;
        if (el.classList.contains("nsc-mde-extra-btn") || el.classList.contains("nsc-mde-ni-btn") || el.classList.contains("callout-inserter-wrapper") || el.closest("#nodeimage-toolbar-container, .nodeimage-toolbar-container")) return false;
        const title = el.getAttribute("title") || "";
        if (/代码|code/i.test(title)) return true;
        const useEl = el.querySelector("svg use");
        if (useEl) {
          const href = useEl.getAttribute("href") || useEl.getAttribute("xlink:href") || "";
          if (/code/i.test(href)) return true;
        }
        const svg = el.querySelector("svg");
        if (svg) {
          const cls = typeof svg.className === "string" ? svg.className : (svg.getAttribute("class") || "");
          if (/\bicon-?code\b|\bcode\b/i.test(cls)) return true;
        }
        return false;
      };
      mdeToolbar.querySelectorAll(".toolbar-item").forEach((item) => {
        if (item.dataset.nscCodeBound === "1" || !isCodeToolbarBtn(item)) return;
        item.dataset.nscCodeBound = "1";
        item.addEventListener("mousedown", (e) => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          e.preventDefault();
        }, true);
        item.addEventListener("click", (e) => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          ensureNativeEditorWriteTab(editor);
          const cm = getNativeCodeMirror(editor);
          if (!cm) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
          if (typeof cm.somethingSelected === "function" && cm.somethingSelected()) {
            const sel = (typeof cm.getSelection === "function" && cm.getSelection()) || "";
            if (sel.includes("\n")) {
              insertSnippetIntoNativeCm(cm, "```\n" + sel + "\n```");
            } else {
              insertSnippetIntoNativeCm(cm, "`" + sel + "`");
            }
          } else {
            insertSnippetIntoNativeCm(cm, "```\n@@CURSOR@@\n```");
          }
        }, true);
      });

      const isTableToolbarBtn = (el) => {
        if (!el || !el.classList || !el.classList.contains("toolbar-item")) return false;
        if (el.classList.contains("nsc-mde-extra-btn") || el.classList.contains("nsc-mde-ni-btn") || el.classList.contains("callout-inserter-wrapper") || el.closest("#nodeimage-toolbar-container, .nodeimage-toolbar-container")) return false;
        const title = el.getAttribute("title") || "";
        if (/表格|table/i.test(title)) return true;
        const useEl = el.querySelector("svg use");
        if (useEl) {
          const href = useEl.getAttribute("href") || useEl.getAttribute("xlink:href") || "";
          if (/table/i.test(href)) return true;
        }
        return false;
      };
      mdeToolbar.querySelectorAll(".toolbar-item").forEach((item) => {
        if (item.dataset.nscTableBound === "1" || !isTableToolbarBtn(item)) return;
        item.dataset.nscTableBound = "1";
        item.addEventListener("mousedown", (e) => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          e.preventDefault();
        }, true);
        item.addEventListener("click", (e) => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          ensureNativeEditorWriteTab(editor);
          const cm = getNativeCodeMirror(editor);
          if (!cm) return;
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
          insertSnippetIntoNativeCm(cm, "| 列1 | 列2 |\n| :--- | :--- |\n| @@SEL@@内容@@/SEL@@ | 内容 |\n| 内容 | 内容 |");
        }, true);
      });

      if (!mdeToolbar.querySelector(".nsc-mde-extra-sep")) {
        const seps = Array.from(mdeToolbar.querySelectorAll(":scope > .sep:not(.nsc-mde-extra-sep)"));
        const undoOrClear = Array.from(
          mdeToolbar.querySelectorAll(":scope > .toolbar-item:not(.nsc-mde-extra-btn):not(.nsc-mde-ni-btn)")
        ).find((el) => /撤销|undo|重做|redo|清空|clear/i.test(el.getAttribute("title") || ""));
        let anchor = null;
        let anchorNeedsSep = false;
        if (undoOrClear) {
          if (undoOrClear.previousElementSibling && undoOrClear.previousElementSibling.classList.contains("sep")) {
            anchor = undoOrClear.previousElementSibling;
          } else {
            anchor = undoOrClear;
            anchorNeedsSep = true;
          }
        } else if (seps.length > 0) {
          anchor = seps[seps.length - 1];
        }

        const insertItem = (node) => {
          if (anchor && anchor.parentNode === mdeToolbar) mdeToolbar.insertBefore(node, anchor);
          else mdeToolbar.appendChild(node);
        };

        const sep1 = document.createElement("div");
        sep1.className = "sep nsc-mde-extra-sep";
        insertItem(sep1);

        const imgLinkBtn = document.createElement("span");
        imgLinkBtn.className = "toolbar-item nsc-mde-extra-btn";
        imgLinkBtn.dataset.action = "img-link";
        imgLinkBtn.title = "插入可点击图片";
        imgLinkBtn.innerHTML = ICONS.imgLink;
        imgLinkBtn.addEventListener("mousedown", (e) => e.preventDefault());
        imgLinkBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
          ensureNativeEditorWriteTab(editor);
          const cm = getNativeCodeMirror(editor);
          if (!cm) return;
          const sel = typeof cm.getSelection === "function" ? (cm.getSelection() || "") : "";
          const trimmedSel = sel.trim();
          const isUrl = /^https?:\/\/\S+$/i.test(trimmedSel);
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
          insertSnippetIntoNativeCm(cm, tpl);
        });
        insertItem(imgLinkBtn);

        const engageDockComposer = () => {
          if (editor.closest("#nsc-composer-dock")) {
            _composerEngaged = true;
            syncComposerCompactState(true);
          }
        };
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
            engageDockComposer();
            ensureNativeEditorWriteTab(editor);
            const cm = getNativeCodeMirror(editor);
            if (cm) insertSnippetIntoNativeCm(cm, snip.tpl);
          });
          insertItem(b);
        }

        if (anchor && anchorNeedsSep) {
          const sep2 = document.createElement("div");
          sep2.className = "sep nsc-mde-extra-sep";
          insertItem(sep2);
        }

        const niBtn = document.createElement("span");
        niBtn.className = "toolbar-item nsc-mde-ni-btn";
        niBtn.title = "上传 / 管理图片（NodeImage）";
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
          const mode = editor.closest("#nsc-edit-backdrop")
            ? "edit"
            : (editor.closest("#nsc-newpost-backdrop") ? "newpost" : (state.activePmPeer ? "pm" : "chat"));
          openNodeImageModal(mode);
        });
        mdeToolbar.appendChild(niBtn);
        NodeImage.syncDots();
      }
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

  function cleanupNativeEditor(ed) {
    if (!ed) return;
    if (ed.closest && ed.closest("#nsc-composer-body")) {
      _activeComposerMode = "";
    }
    if (typeof cancelNativeCodeMirrorLayoutTimers === "function") {
      cancelNativeCodeMirrorLayoutTimers(ed);
    }
    if (ed._nscResizeObs && typeof ed._nscResizeObs.disconnect === "function") {
      try { ed._nscResizeObs.disconnect(); } catch (_) {}
      ed._nscResizeObs = null;
    }
    ed._nscComposing = false;
    ed._nscCmRefreshPending = false;
    if (ed._nscTbObs && typeof ed._nscTbObs.disconnect === "function") {
      try { ed._nscTbObs.disconnect(); } catch (_) {}
      ed._nscTbObs = null;
    }
    if (ed._nscAppObs && typeof ed._nscAppObs.disconnect === "function") {
      try { ed._nscAppObs.disconnect(); } catch (_) {}
      ed._nscAppObs = null;
    }
    if (ed._nscDocPointerDown) {
      document.removeEventListener("pointerdown", ed._nscDocPointerDown, true);
      ed._nscDocPointerDown = null;
    }
    if (Array.isArray(ed._nscCleanups)) {
      for (const fn of ed._nscCleanups) {
        if (typeof fn === "function") {
          try { fn(); } catch (_) {}
        }
      }
      ed._nscCleanups = [];
    }
    delete ed.dataset.nscTbObs;
    delete ed.dataset.nscEnhanced;
    delete ed.dataset.nscExpBound;
    delete ed.dataset.nscCmBound;
    delete ed.dataset.nscPreviewBound;
    delete ed.dataset.nscKeysBound;
    delete ed.dataset.nscSubmitBound;
    delete ed.dataset.nscPasteBound;
    delete ed.dataset.nscImeBound;
    ed.classList.remove("fullscreen", "is-wide");
    delete ed.dataset.nscScreen;
    if (typeof positionDockWideEditor === "function") positionDockWideEditor(ed, false);
    ed.querySelectorAll(".editor-top-button[data-nsc-screen-bound]").forEach((fsBtn) => {
      delete fsBtn.dataset.nscScreenBound;
      delete fsBtn.dataset.nscScreen;
      fsBtn.style.display = "";
    });
    ed.querySelectorAll(".nsc-composer-ctrl-wrap, .nsc-mde-screen-seg, .nsc-mde-extra-sep, .nsc-mde-extra-btn, .nsc-mde-ni-btn, .nsc-exp-item, .nsc-custom-exp-container").forEach((el) => el.remove());
    delete ed._nscCloseNativeExpOnly;
    delete ed._nscCloseAllExpressions;
    delete ed._nscKeepStickerFocusFrame;
    const editorBody = ed.querySelector("#editor-body");
    const expr = ed.querySelector(".expression");
    if (editorBody && expr && !editorBody.contains(expr)) {
      const cmWrap = editorBody.querySelector("#cm-editor-wrapper, .content-area, .split-view-container");
      try {
        if (cmWrap && cmWrap.parentNode === editorBody) editorBody.insertBefore(expr, cmWrap);
        else editorBody.insertBefore(expr, editorBody.firstChild || null);
      } catch (_) {}
    }
  }

  function enhanceNativeEditor(editor) {
    if (!editor) return;
    ensureNativeToolbarEnhanced(editor);
    if (editor.dataset.nscEnhanced === "1") return;

    if (editor.dataset.nscTbObs !== "1") {
      editor.dataset.nscTbObs = "1";
      let tbRaf = 0;
      const tbObs = new MutationObserver((mutations) => {
        if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
        if (!document.body.classList.contains("nsc-app-active")) return;
        // 严格过滤 CodeMirror 内部文本行/光标变动，杜绝打字期级联重绘
        const hasToolbarRelevant = mutations.some((m) => {
          const tgt = m.target;
          if (!tgt || tgt.nodeType !== 1) return false;
          if (tgt.closest && tgt.closest(".CodeMirror")) return false;
          return true;
        });
        if (!hasToolbarRelevant || tbRaf) return;
        tbRaf = requestAnimationFrame(() => {
          tbRaf = 0;
          if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
          if (!document.body.classList.contains("nsc-app-active")) return;
          enhanceNativeEditor(editor);
        });
      });
      const headerNode = editor.querySelector(".tab-select.window_header");
      const exprNode = editor.querySelector(".expression");
      const mdeTbNode = editor.querySelector(".mde-toolbar");
      const bodyNode = editor.querySelector("#editor-body");
      const cmWrapNode = editor.querySelector("#cm-editor-wrapper");
      const cmHostNode = editor.querySelector("#code-mirror-editor");
      if (headerNode) tbObs.observe(headerNode, { childList: true });
      if (exprNode) tbObs.observe(exprNode, { childList: true });
      if (mdeTbNode) tbObs.observe(mdeTbNode, { childList: true });
      if (bodyNode) tbObs.observe(bodyNode, { childList: true });
      if (cmWrapNode) tbObs.observe(cmWrapNode, { childList: true });
      if (cmHostNode) tbObs.observe(cmHostNode, { childList: true });
      if (!headerNode && !mdeTbNode) {
        tbObs.observe(editor, { childList: true });
      }
      editor._nscTbObs = tbObs;
    }

    const cleanups = Array.isArray(editor._nscCleanups) ? editor._nscCleanups : (editor._nscCleanups = []);

    if (editor.dataset.nscImeBound !== "1") {
      editor.dataset.nscImeBound = "1";
      const onCompStart = () => {
        editor._nscComposing = true;
      };
      const onCompEnd = () => {
        editor._nscComposing = false;
        if (editor._nscCmRefreshPending && typeof refreshNativeCodeMirrorLayout === "function") {
          editor._nscCmRefreshPending = false;
          refreshNativeCodeMirrorLayout(editor, { skipHeightReset: true });
        }
      };
      editor.addEventListener("compositionstart", onCompStart, true);
      editor.addEventListener("compositionend", onCompEnd, true);
      cleanups.push(() => {
        editor.removeEventListener("compositionstart", onCompStart, true);
        editor.removeEventListener("compositionend", onCompEnd, true);
        delete editor.dataset.nscImeBound;
      });
    }

    const cmResizeTarget = editor.querySelector("#cm-editor-wrapper");
    if (cmResizeTarget && !editor._nscResizeObs && typeof ResizeObserver === "function") {
      let lastW = Number(cmResizeTarget.offsetWidth) || 0;
      let lastH = Number(cmResizeTarget.offsetHeight) || 0;
      const resizeObs = new ResizeObserver((entries) => {
        if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
        if (!document.body.classList.contains("nsc-app-active")) return;
        const entry = entries && entries[entries.length - 1];
        const rect = entry && entry.contentRect;
        const w = rect ? Math.round(rect.width) : (Number(cmResizeTarget.offsetWidth) || 0);
        const h = rect ? Math.round(rect.height) : (Number(cmResizeTarget.offsetHeight) || 0);
        if (w <= 0 || h <= 0) return;
        if (Math.abs(w - lastW) < 1 && Math.abs(h - lastH) < 1) return;
        lastW = w;
        lastH = h;
        if (typeof refreshNativeCodeMirrorLayout === "function") {
          refreshNativeCodeMirrorLayout(editor, { skipHeightReset: true });
        }
      });
      resizeObs.observe(cmResizeTarget);
      editor._nscResizeObs = resizeObs;
    }

    const expContainer = editor.querySelector(".exp-container:not(.nsc-custom-exp-container)") || editor.querySelector(".exp-container");
    if (expContainer && editor.dataset.nscExpBound !== "1") {
      editor.dataset.nscExpBound = "1";
      if (editor._nscAppObs && typeof editor._nscAppObs.disconnect === "function") {
        try { editor._nscAppObs.disconnect(); } catch (_) {}
      }
      const appObs = new MutationObserver(() => {
        if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (expContainer.classList.contains("cur-sticker-group-app")) {
          positionAppPopover(editor);
        }
      });
      appObs.observe(expContainer, { attributes: true, attributeFilter: ["class"] });
      editor._nscAppObs = appObs;

      if (editor._nscDocPointerDown) {
        document.removeEventListener("pointerdown", editor._nscDocPointerDown, true);
      }
      const closeNativeExpOnly = () => {
        if (!document.body.classList.contains("nsc-app-active") || !editor.isConnected || editor.style.display === "none") return;
        const group = (expContainer.className || "").match(/\bcur-sticker-group-([a-z0-9_-]+)/i)?.[1];
        if (!group || group === "null") return;
        const activeTab = editor.querySelector(`.expression .exp-item.sticker-group-${group}:not(.nsc-exp-item)`)
          || editor.querySelector(".expression .exp-item.active:not(.nsc-exp-item)");
        activeTab?.click();
      };
      const closeNativeExpressions = () => {
        closeNativeCustomStickers(editor);
        closeNativeExpOnly();
      };
      editor._nscCloseNativeExpOnly = closeNativeExpOnly;
      editor._nscCloseAllExpressions = closeNativeExpressions;
      const onDocPointerDown = (e) => {
        if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
        const t = e.target;
        if (t && t.closest) {
          if (
            t.closest(".expression") ||
            t.closest(".exp-container") ||
            t.closest(".vote-panel, .stardust-panel")
          ) {
            return;
          }
          const dlg = t.closest(".msc-confirm, .msc-dialog, .msc-content, .msc-overlay, .el-dialog, [role='dialog'], .nsc-app-modal-backdrop");
          if (dlg && !(typeof dlg.contains === "function" && dlg.contains(editor))) {
            return;
          }
        }
        closeNativeExpressions();
      };
      let stickerClickFrame = 0;
      const keepStickerFocusFrame = () => {
        if (stickerClickFrame) cancelAnimationFrame(stickerClickFrame);
        stickerClickFrame = requestAnimationFrame(() => { stickerClickFrame = 0; });
      };
      editor._nscKeepStickerFocusFrame = keepStickerFocusFrame;
      const onNativeEditorFocus = (e) => {
        if (!stickerClickFrame && e.target.closest?.(".CodeMirror, #cm-editor-wrapper, textarea")) closeNativeExpressions();
      };
      const onStickerClickCapture = () => {
        if (expContainer.classList.contains("cur-sticker-group-app")) return;
        // 原生插入表情可能顺带 focus CodeMirror；这不算用户主动回到编辑器。
        keepStickerFocusFrame();
      };
      expContainer.addEventListener("click", onStickerClickCapture, true);
      cleanups.push(() => {
        expContainer.removeEventListener("click", onStickerClickCapture, true);
        if (stickerClickFrame) cancelAnimationFrame(stickerClickFrame);
      });
      editor.addEventListener("focusin", onNativeEditorFocus);
      cleanups.push(() => editor.removeEventListener("focusin", onNativeEditorFocus));
      editor._nscDocPointerDown = onDocPointerDown;
      document.addEventListener("pointerdown", onDocPointerDown, true);

      const onNativeAppItemClick = (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (!expContainer.classList.contains("cur-sticker-group-app")) return;
        const rawTarget = e.target;
        if (!rawTarget || !expContainer.contains(rawTarget) || rawTarget === expContainer) return;
        const item = (rawTarget.closest && rawTarget.closest("button, a, .exp-item, [role='button'], [title]")) || rawTarget;
        if (!item || !expContainer.contains(item) || item === expContainer) return;
        const useEl = item.querySelector ? item.querySelector("use") : null;
        const useHref = useEl ? (useEl.getAttribute("href") || useEl.getAttribute("xlink:href") || "") : "";
        const hint = `${item.textContent || ""} ${item.getAttribute ? (item.getAttribute("title") || "") : ""} ${item.getAttribute ? (item.getAttribute("aria-label") || "") : ""} ${item.className || ""} ${useHref}`.toLowerCase();
        let isStardust = /星辰|收款|stardust|pay|tornado|galaxy/.test(hint);
        let isVote = /投票|vote|poll/.test(hint);
        if (!isStardust && !isVote) {
          const candidates = Array.from(expContainer.querySelectorAll("button, a, .exp-item, [role='button']"));
          const list = candidates.length > 0 ? candidates : Array.from(expContainer.children);
          const idx = list.indexOf(item);
          if (idx === 0) isVote = true;
          else if (idx === 1) isStardust = true;
        }
        if (!isStardust && !isVote) return;
        const hasVisibleNativeDialog = () => {
          const cands = document.querySelectorAll('.msc-confirm, .msc-dialog, .msc-overlay, .el-dialog, [role="dialog"], [class*="vote"][style*="fixed"], [class*="stardust"][style*="fixed"]');
          for (const el of cands) {
            if (el.id && el.id.startsWith("nsc-")) continue;
            if (el.closest('[id^="nsc-"], .nsc-app-modal-backdrop, .nsc-newpost-modal, .nsc-vote-card, .nsc-sd-card, #nsc-chat-messages')) continue;
            const st = getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.width > 40 && r.height > 40) return true;
          }
          return false;
        };
        setTimeout(() => {
          if (!document.body.classList.contains("nsc-app-active")) return;
          if (hasVisibleNativeDialog()) return;
          const insertIntoNative = (url) => {
            ensureNativeEditorWriteTab(editor);
            const cm = getNativeCodeMirror(editor);
            if (cm) {
              insertSnippetIntoNativeCm(cm, `\n${url}\n`);
            } else {
              const ta = editor.querySelector("textarea");
              if (ta) insertSnippetIntoTextarea(ta, `\n${url}\n`);
            }
          };
          if (isStardust) {
            openStardustCreatorModal(insertIntoNative);
          } else if (isVote) {
            openVoteHelperModal({
              onInsert: insertIntoNative,
            });
          }
        }, 110);
      };
      expContainer.addEventListener("click", onNativeAppItemClick, true);
      cleanups.push(() => expContainer.removeEventListener("click", onNativeAppItemClick, true));

      const appTabBtn = editor.querySelector(".expression .sticker-group-app");
      if (appTabBtn) {
        const onAppTabClick = () => positionAppPopover(editor);
        appTabBtn.addEventListener("click", onAppTabClick);
        cleanups.push(() => appTabBtn.removeEventListener("click", onAppTabClick));
      }
    }

    if (editor.dataset.nscKeysBound !== "1") {
      editor.dataset.nscKeysBound = "1";
      const onEditorKeydown = (e) => {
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
      };
      editor.addEventListener("keydown", onEditorKeydown, true);
      cleanups.push(() => editor.removeEventListener("keydown", onEditorKeydown, true));
    }

    const submitBtn = editor.querySelector("button.submit.btn");
    if (submitBtn && editor.dataset.nscSubmitBound !== "1") {
      editor.dataset.nscSubmitBound = "1";
      const onSubmitClick = (e) => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (submitBtn.disabled) return;
        const val = getNativeEditorValue(editor);
        const statusEl = editor.querySelector(".topic-select .nsc-ni-status");
        submitUnifiedComposerContent(val, {
          clearFn: () => setNativeEditorValue(editor, "", { resetHistory: true }),
          setStatusFn: (msg) => {
            if (statusEl) statusEl.textContent = msg;
          },
          setBusyFn: (busy, label) => {
            submitBtn.disabled = busy;
            if (label) submitBtn.textContent = label;
          },
        });
      };
      submitBtn.addEventListener("click", onSubmitClick, true);
      cleanups.push(() => submitBtn.removeEventListener("click", onSubmitClick, true));
    }

    const topicLeft = editor.querySelector(".topic-select > div:first-child");
    if (topicLeft && !topicLeft.textContent.trim()) {
      topicLeft.style.cssText = "font-size:11px;color:var(--nsc-muted);";
      topicLeft.textContent = "Ctrl + Enter 快捷发布";
    }
    const dock = typeof document.getElementById === "function" ? document.getElementById("nsc-composer-dock") : null;
    if (dock && editor.dataset.nscPasteBound !== "1") {
      editor.dataset.nscPasteBound = "1";
      NodeImage.bindPasteAndDrop(dock, "chat", "#nsc-composer-status");
    }
    const cmInst = getNativeCodeMirror(editor);
    const nativePreview = editor.querySelector(".markHtml-wrapper");
    if (nativePreview && cmInst && editor.dataset.nscPreviewBound !== "1") {
      editor.dataset.nscPreviewBound = "1";
      const preview = document.createElement("div");
      preview.className = "nsc-u-preview nsc-native-preview";
      let rendered;
      let frame = 0;
      let delayedTimer = 0;
      const refreshPreview = () => {
        if (nativePreview.style && nativePreview.style.display === "none") return;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!editor.isConnected || !document.body.classList.contains("nsc-app-active")) return;
          if (nativePreview.style && nativePreview.style.display === "none") return;
          const markdown = cmInst.getValue();
          if (rendered !== markdown) {
            renderUnifiedPreview(preview, markdown);
            rendered = markdown;
          }
          if (preview.parentNode !== nativePreview) nativePreview.appendChild(preview);
        });
      };
      editor._nscRefreshPreview = refreshPreview;
      // 只监听原生预览容器及 split 容器自身属性，严禁对 .CodeMirror 子树使用 subtree 观测。
      const observer = new MutationObserver(refreshPreview);
      observer.observe(nativePreview, { childList: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
      const splitContainer = editor.querySelector(".split-view-container");
      if (splitContainer) {
        observer.observe(splitContainer, { attributes: true, attributeFilter: ["style", "class", "hidden"] });
      }
      const onEditorClick = () => {
        refreshPreview();
        if (delayedTimer) clearTimeout(delayedTimer);
        delayedTimer = setTimeout(() => {
          delayedTimer = 0;
          refreshPreview();
        }, 0);
      };
      editor.addEventListener("click", onEditorClick);
      refreshPreview();
      cleanups.push(() => {
        observer.disconnect();
        editor.removeEventListener("click", onEditorClick);
        if (delayedTimer) clearTimeout(delayedTimer);
        if (frame) cancelAnimationFrame(frame);
        preview.remove();
        delete editor._nscRefreshPreview;
      });
    }
    if (cmInst && typeof cmInst.on === "function" && editor.dataset.nscCmBound !== "1") {
      editor.dataset.nscCmBound = "1";
      const onCmFocus = () => {
        if (editor.closest("#nsc-composer-dock")) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      };
      const onCmChange = () => {
        if (typeof editor._nscRefreshPreview === "function") editor._nscRefreshPreview();
        const curDock = editor.closest && editor.closest("#nsc-composer-dock");
        if (curDock && (curDock.classList.contains("is-compact") || !_composerEngaged) && cmInst.getValue().trim()) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      };
      const onCmMousedown = () => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (typeof editor._nscCloseAllExpressions === "function") editor._nscCloseAllExpressions();
      };
      cmInst.on("focus", onCmFocus);
      cmInst.on("change", onCmChange);
      cmInst.on("mousedown", onCmMousedown);
      if (typeof cmInst.off === "function") {
        cleanups.push(() => cmInst.off("focus", onCmFocus));
        cleanups.push(() => cmInst.off("change", onCmChange));
        cleanups.push(() => cmInst.off("mousedown", onCmMousedown));
      }
      if (typeof refreshNativeCodeMirrorLayout === "function") {
        refreshNativeCodeMirrorLayout(editor, { skipHeightReset: true, settle: true });
      }
    }
    editor._nscCleanups = cleanups;
    if (
      editor.dataset.nscExpBound === "1" &&
      editor.dataset.nscCmBound === "1" &&
      editor.dataset.nscPreviewBound === "1" &&
      editor.dataset.nscKeysBound === "1" &&
      editor.dataset.nscSubmitBound === "1"
    ) {
      editor.dataset.nscEnhanced = "1";
    }
    syncNativeEditorContextUi(editor);
    if (editor.closest("#nsc-composer-dock")) syncComposerCompactState(false);
  }
