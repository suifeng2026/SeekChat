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
      title: "终端代码块 (bash)",
      icon: () => ICONS.terminal,
      tpl: "```bash\n@@CURSOR@@\n```",
    },
  ];

  function screenSegButtonsHtml() {
    return [
      `<button type="button" class="nsc-ns-switch-item is-active" data-screen="default" title="默认尺寸" aria-label="默认尺寸">${ICONS.screenDefault}</button>`,
      `<button type="button" class="nsc-ns-switch-item" data-screen="medium" title="增高编辑器（中屏）" aria-label="切换中屏">${ICONS.screenMedium}</button>`,
      `<button type="button" class="nsc-ns-switch-item" data-screen="wide" title="展开宽屏（可对照）" aria-label="切换宽屏">${ICONS.screenWide}</button>`,
    ].join("");
  }

  function createScreenSegSwitch({ id = "", compact = false, onSelect } = {}) {
    const seg = document.createElement("div");
    if (id) seg.id = id;
    seg.className = "nsc-ns-switch nsc-screen-seg" + (compact ? " is-compact" : "");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "编辑器屏宽");
    seg.innerHTML = screenSegButtonsHtml();
    seg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onSelect === "function") onSelect(b.dataset.screen);
      });
    });
    seg.syncMode = (mode) => {
      const m = mode === "medium" || mode === "wide" ? mode : "default";
      seg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.screen === m);
      });
    };
    return seg;
  }

  function positionDockWideEditor(el, active) {
    if (!el) return;
    if (!active) {
      if (el.style && typeof el.style.removeProperty === "function") {
        el.style.removeProperty("--nsc-wide-left");
        el.style.removeProperty("--nsc-wide-bottom");
        el.style.removeProperty("--nsc-wide-tx");
        el.style.removeProperty("--nsc-wide-w");
      }
      return;
    }
    const dock = el.closest("#nsc-composer-dock") || document.getElementById("nsc-composer-dock");
    if (!dock) return;
    const dockRect = dock.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const targetW = Math.min(1320, Math.round(vw * 0.94));
    const centerX = dockRect.width > 0 ? dockRect.left + dockRect.width / 2 : vw / 2;
    const leftPx = Math.max(12, Math.min(Math.round(centerX - targetW / 2), vw - targetW - 12));
    const bottomPx = dockRect.height > 0 ? Math.max(8, Math.round(vh - dockRect.bottom + 5)) : 10;
    el.style.setProperty("--nsc-wide-left", `${leftPx}px`);
    el.style.setProperty("--nsc-wide-bottom", `${bottomPx}px`);
    el.style.setProperty("--nsc-wide-tx", "none");
    el.style.setProperty("--nsc-wide-w", `${targetW}px`);
    if (!window._nscWideResizeBound) {
      window._nscWideResizeBound = true;
      window.addEventListener("resize", () => {
        if (!document.body.classList.contains("nsc-app-active")) return;
        document.querySelectorAll('#nsc-composer-dock [data-nsc-screen="wide"]').forEach((node) => {
          positionDockWideEditor(node, true);
        });
      }, { passive: true });
    }
  }

  function refreshNativeCodeMirrorLayout(editor) {
    if (!editor) return;
    if (editor.style && editor.style.height) editor.style.height = "";
    if (typeof editor.querySelector === "function") {
      for (const sel of ["#editor-body", ".content-area", ".split-view-container", "#cm-editor-wrapper", "#code-mirror-editor", ".CodeMirror"]) {
        const node = editor.querySelector(sel);
        if (node && node.style && node.style.height) node.style.height = "";
      }
    }
    const runRefresh = () => {
      if (!editor.isConnected) return;
      const cm = typeof getNativeCodeMirror === "function" ? getNativeCodeMirror(editor) : null;
      if (cm && typeof cm.refresh === "function") cm.refresh();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(runRefresh);
    else runRefresh();
  }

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

  function triggerNativePostView(pid, { page, floorId } = {}) {
    const safePid = String(pid || "").trim();
    if (!/^\d+$/.test(safePid)) return;
    const targetPage = /^[1-9]\d*$/.test(String(page)) ? String(page) : "";
    const targetFloor = /^\d+$/.test(String(floorId)) ? String(floorId) : "";
    try {
      sessionStorage.setItem(LS.TEMP_NATIVE_PID, safePid);
    } catch (_) {}
    const domPath = (typeof state !== "undefined" && state && state.nativeDomPath) ? state.nativeDomPath : location.pathname;
    const curPostId = isPostPath(domPath) ? getPostIdFromPath(domPath) : "";
    if (curPostId && String(curPostId) === safePid && (!targetPage || domPath === `/post-${safePid}-${targetPage}`)) {
      toggleAppMode(false);
      ensureHeaderSwitch();
      if (targetFloor) {
        if (location.hash !== `#${targetFloor}`) location.hash = targetFloor;
        else document.getElementById(targetFloor)?.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    location.href = `/post-${safePid}-${targetPage || 1}${targetFloor ? `#${targetFloor}` : ""}`;
  }
  if (typeof window !== "undefined") {
    window.nscTriggerNativePostView = triggerNativePostView;
  }

  function chromeIconLabel(label) {
    const text = escHtml(label);
    return `aria-label="${text}" title="${text}"`;
  }

  function setChromeIcon(el, icon, label) {
    el.classList.toggle("nsc-chrome-icon", true);
    el.title = label;
    el.setAttribute("aria-label", label);
    el.innerHTML = icon; // Only pass trusted SVGs from ICONS.
  }

  function setToolbarActionBusy(button, busy, disabled = busy) {
    button.setAttribute("aria-busy", String(Boolean(busy)));
    button.setAttribute("aria-disabled", String(Boolean(disabled)));
  }

  function createToolbarIconButton(icon, label, onClick, busy = false) {
    const button = document.createElement("button");
    button.type = "button";
    setChromeIcon(button, icon, label);
    setToolbarActionBusy(button, busy);
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") !== "true") return onClick();
    });
    return button;
  }

  function restoreToolbarFocus(toolbar, action) {
    if (!action) return;
    Array.from(toolbar.querySelectorAll("[data-toolbar-action]"))
      .find((el) => el.dataset.toolbarAction === action)?.focus({ preventScroll: true });
  }

  function canViewCurrentPostInNative() {
    return Boolean(
      state.enabled &&
      document.body.classList.contains("nsc-app-active") &&
      state.currentPostId &&
      !state.activePmPeer
    );
  }

  function openCurrentPostInNative() {
    if (!canViewCurrentPostInNative()) return;
    const pid = state.currentPostId;
    const room = state.currentRoom;
    const page = room && String(room.pid) === String(pid) ? room.currentPageNum : undefined;
    triggerNativePostView(pid, { page });
  }

  function setModeSwitchLabel(btn, active) {
    const label = active ? "切回原版" : "回到 SeekChat";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    const icon = active ? ICONS.doorOut : ICONS.doorIn;
    if (btn._nscModeIcon !== icon) {
      btn._nscModeIcon = icon;
      btn.innerHTML = icon;
    }
  }

  function switchHeaderMode() {
    if (!isForumBrowseRoute()) {
      state.enabled = true;
      if (typeof safeSetLs === "function") safeSetLs(LS.ENABLED, "1");
      else try { localStorage.setItem(LS.ENABLED, "1"); } catch (_) {}
      location.href = "/";
      return;
    }
    state.enabled = !document.body.classList.contains("nsc-app-active");
    if (typeof safeSetLs === "function") safeSetLs(LS.ENABLED, state.enabled ? "1" : "0");
    else try { localStorage.setItem(LS.ENABLED, state.enabled ? "1" : "0"); } catch (_) {}
    toggleAppMode(state.enabled);
    const modeBtn = document.getElementById("nsc-mode-switch-btn");
    const active = document.body.classList.contains("nsc-app-active");
    const fallbackId = active && window.matchMedia("(max-width: 768px)").matches
      ? "nsc-mobile-native-fallback-btn" : active && state.headCollapsed ? "nsc-head-native-fallback-btn" : "";
    (fallbackId ? document.getElementById(fallbackId) : modeBtn)?.focus();
  }

  function switchHeaderModeFromShell() {
    // Reuse the native button's click path, including the temporary original-post hook.
    const btn = document.getElementById("nsc-mode-switch-btn");
    if (btn) btn.click();
    else switchHeaderMode();
  }

  function ensureHeaderSwitch() {
    const head = document.getElementById("nsk-head");
    if (!head) return;

    const catHost = (typeof head.closest === "function" && head.closest("header")) || head;
    if (catHost.dataset.nscCatBound !== "1") {
      catHost.dataset.nscCatBound = "1";
      catHost.addEventListener("click", (e) => {
        if (!state.enabled || !document.body.classList.contains("nsc-app-active")) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const target = e.target;
        if (!target || typeof target.closest !== "function") return;
        const excludedSel = "#nsc-mode-switch-btn, #nsc-head-collapse-btn, .color-theme-switcher, .user-card, .user-head, .user-info";
        if (target.closest(excludedSel)) return;
        const a = target.closest("a[href]");
        if (!a || !catHost.contains(a) || a.closest(excludedSel)) return;
        let url;
        try {
          url = new URL(a.href, location.origin);
        } catch (_) {
          return;
        }
        if (url.origin !== location.origin) return;
        const cleanPath = url.pathname.replace(/\/+$/, "") || "/";
        const ch = CHANNELS.find(
          (c) => !c.path.startsWith("__") && (c.path === cleanPath || (c.path === "/" && /^\/page-\d+/.test(cleanPath)))
        );
        if (!ch) return;
        e.preventDefault();
        if (typeof syncBrowserUrl === "function") {
          syncBrowserUrl(cleanPath);
        } else {
          try {
            history.pushState(null, "", cleanPath);
          } catch (_) {}
        }
        document.getElementById("nsc-app-shell")?._nscShowMobileList?.();
        if (typeof switchChannel === "function") switchChannel(ch.id, false);
      }, true);
    }

    if (head.querySelector("#nsc-mode-switch-btn")) {
      syncHeadCollapseUi();
      return;
    }

    const btn = document.createElement("button");
    btn.id = "nsc-mode-switch-btn";
    btn.className = "nsc-chrome-btn nsc-chrome-icon";
    btn.type = "button";
    btn.addEventListener("click", switchHeaderMode);

    const collapseBtn = document.createElement("button");
    collapseBtn.id = "nsc-head-collapse-btn";
    collapseBtn.className = "nsc-chrome-btn nsc-chrome-icon nsc-head-chevron";
    collapseBtn.type = "button";
    collapseBtn.setAttribute("aria-controls", "nsk-head");
    bindHeadCollapseButton(collapseBtn);

    const colorBtn = head.querySelector(".color-theme-switcher");
    const host = colorBtn?.parentNode || head;
    for (const action of [btn, collapseBtn]) host.insertBefore(action, colorBtn?.parentNode ? colorBtn : null);
    syncHeadCollapseUi();
  }

  function syncHeadCollapseUi() {
    const collapsed = Boolean(state.headCollapsed);
    const active = Boolean(state.enabled && document.body.classList.contains("nsc-app-active"));
    document.body.classList.toggle("nsc-head-collapsed", active && collapsed);
    const modeBtn = document.getElementById("nsc-mode-switch-btn");
    if (modeBtn) setModeSwitchLabel(modeBtn, active);
    const nativeCollapse = document.getElementById("nsc-head-collapse-btn");
    const chatExpand = document.getElementById("nsc-chat-head-expand-btn");
    const mobileToggle = document.getElementById("nsc-mobile-head-toggle-btn");
    const desktopFallback = document.getElementById("nsc-head-native-fallback-btn");
    if (nativeCollapse) nativeCollapse.hidden = !active || collapsed;
    if (chatExpand) chatExpand.hidden = !active || !collapsed;
    if (desktopFallback) desktopFallback.hidden = !active || !collapsed;
    for (const btn of [nativeCollapse, chatExpand, mobileToggle]) {
      if (!btn) continue;
      const expanded = !active || !collapsed;
      const label = expanded ? "收起顶栏" : "展开顶栏";
      btn.title = label;
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-expanded", String(expanded));
      const icon = expanded ? ICONS.chevronUp : ICONS.chevronDown;
      if (btn._nscHeadIcon !== icon) {
        btn._nscHeadIcon = icon;
        btn.innerHTML = icon;
      }
    }
    const shell = document.getElementById("nsc-app-shell");
    shell?._nscSyncMobileLayout?.(active);
    shell?._nscSyncMobileReading?.();
  }

  function bindHeadCollapseButton(btn) {
    btn.addEventListener("click", () => {
      toggleHeadCollapsed();
      const id = window.matchMedia("(max-width: 768px)").matches
        ? "nsc-mobile-head-toggle-btn" : state.headCollapsed ? "nsc-chat-head-expand-btn" : "nsc-head-collapse-btn";
      document.getElementById(id)?.focus();
    });
  }

  function toggleHeadCollapsed(nextVal) {
    const target = typeof nextVal === "boolean" ? nextVal : !Boolean(state.headCollapsed);
    state.headCollapsed = target;
    if (typeof safeSetLs === "function") safeSetLs(LS.HEAD_COLLAPSED, target ? "1" : "0");
    else try { localStorage.setItem(LS.HEAD_COLLAPSED, target ? "1" : "0"); } catch (_) {}
    syncHeadCollapseUi();
    try {
      window.dispatchEvent(new CustomEvent("seekchat:head-toggled", { detail: { collapsed: target } }));
    } catch (_) {}
  }

  function getEffectiveThemeMode() {
    if (state.themeMode && state.themeMode !== "auto") return state.themeMode;
    return document.body.classList.contains("dark-layout") ? "dark" : "light";
  }

  function syncThemeButtons() {
    const cur = getEffectiveThemeMode();
    if (document.body && (!state.uiPresets || !state.uiPresets.customTheme || !state.uiPresets.customTheme.enabled)) {
      document.body.dataset.nscTheme = cur;
      document.body.classList.toggle("nsc-theme-dusk", cur === "dusk");
    }
    document.querySelectorAll("#nsc-theme-seg .nsc-theme-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.theme === cur);
    });
  }

  function applyThemeMode(mode) {
    const targetMode = String(mode || "auto");
    state.themeMode = targetMode;
    if (typeof safeSetLs === "function") safeSetLs(LS.THEME, targetMode);
    else try { localStorage.setItem(LS.THEME, targetMode); } catch (_) {}
    const headThemeBtn = document.querySelector("#nsk-head .color-theme-switcher");
    const isDark = document.body.classList.contains("dark-layout");
    const regTheme = (state.registry.themes || []).find((t) => t.id === targetMode);
    const customTheme = state.uiPresets && state.uiPresets.customTheme;
    const customActive = Boolean(customTheme && customTheme.enabled);
    const effId = customActive
      ? (customTheme.baseScheme === "dark" ? "dark" : customTheme.baseScheme === "dusk" ? "dusk" : "light")
      : (targetMode === "auto" ? (isDark ? "dark" : "light") : targetMode);

    document.body.dataset.nscTheme = effId;
    document.body.classList.toggle("nsc-theme-dusk", effId === "dusk");

    const wantDark = customActive
      ? customTheme.baseScheme === "dark"
      : (regTheme ? regTheme.baseScheme === "dark" : effId === "dark");
    if ((targetMode !== "auto" || customActive) && wantDark !== isDark) {
      state._suppressThemeObsUntil = Date.now() + 260;
      if (headThemeBtn) headThemeBtn.click();
      else {
        document.body.classList.toggle("dark-layout", wantDark);
        document.body.classList.toggle("light-layout", !wantDark);
      }
    }
    if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
    syncThemeButtons();
    if (typeof renderUserHubIfOpen === "function" && state.hubTab === "workbench") {
      renderUserHubIfOpen();
    }
  }

  function openWorkbenchBase(section = "theme") {
    state.workbenchSection = section || "theme";
    if (typeof state._openWorkbenchBase === "function") state._openWorkbenchBase(section || "theme");
  }

  function renderRightTabs() {
    const host = document.getElementById("nsc-right-tabs");
    if (!host) return;
    host.style.display = (state.rightPanelMode || "social") === "social" ? "" : "none";
    const tabs = getOrderedRightTabs(false);
    if (tabs.length > 0 && !tabs.some((t) => t.id === state.rightTab)) {
      state.rightTab = tabs[0].id;
      if (typeof safeSetLs === "function") safeSetLs(LS.RIGHT_TAB, state.rightTab);
      else try { localStorage.setItem(LS.RIGHT_TAB, state.rightTab); } catch (_) {}
    }
    host.innerHTML = tabs
      .map((t) => `<button type="button" class="nsc-right-tab ${state.rightTab === t.id ? "is-active" : ""}" data-rtab="${escHtml(t.id)}">${escHtml(t.name)}</button>`)
      .join("");
    host.querySelectorAll(".nsc-right-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.rightTab = b.dataset.rtab;
        if (typeof safeSetLs === "function") safeSetLs(LS.RIGHT_TAB, state.rightTab);
        else try { localStorage.setItem(LS.RIGHT_TAB, state.rightTab); } catch (_) {}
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

  function bindMobileShell(shell) {
    const mobile = window.matchMedia("(max-width: 768px)");
    const nav = shell.querySelector("#nsc-shell-nav");
    const list = shell.querySelector("#nsc-shell-list");
    const navBtn = shell.querySelector("#nsc-mobile-nav-btn");
    const listBtn = shell.querySelector("#nsc-mobile-list-btn");
    const rightBtn = shell.querySelector("#nsc-mobile-right-btn");
    const drawers = {
      nav: { pane: nav, button: navBtn },
      list: { pane: list, button: listBtn },
      right: { pane: shell.querySelector("#nsc-shell-right"), button: rightBtn },
    };
    const title = shell.querySelector("#nsc-chat-title");
    const copyTip = shell.querySelector("#nsc-chat-copy-tip");
    const messages = shell.querySelector("#nsc-chat-messages");
    const composeBtn = shell.querySelector("#nsc-mobile-compose-btn");
    const isActive = () => document.body.classList.contains("nsc-app-active");
    const readingKey = () => state.activePmPeer ? `pm:${state.activePmPeer.uid}` : state.currentPostId ? `post:${state.currentPostId}` : "";
    let lastReading = "";
    let drawer = "";

    const dismissOutside = (e) => {
      if (
        drawers[drawer].pane.contains(e.target) ||
        navBtn.contains(e.target) ||
        listBtn.contains(e.target) ||
        rightBtn.contains(e.target)
      ) {
        return;
      }
      // Observe outside clicks without swallowing the underlying action or moving its focus.
      setDrawer("");
    };
    const dismissOnEscape = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented || !(shell.contains(e.target) || e.target === document.body)) return;
      e.preventDefault();
      e.stopPropagation();
      setDrawer("", true);
    };
    const syncDrawerButtons = (activeSide) => {
      navBtn.setAttribute("aria-expanded", String(activeSide === "nav"));
      listBtn.setAttribute("aria-expanded", String(activeSide === "list"));
      rightBtn.setAttribute("aria-expanded", String(activeSide === "right"));
      listBtn.title = activeSide === "list" ? "收起帖子列表" : "展开帖子列表";
    };
    const setDrawer = (next, restoreFocus = false) => {
      if (next === drawer) return;
      const previous = drawers[drawer];
      const returnFocus = restoreFocus && previous && (previous.pane.contains(document.activeElement) || document.activeElement === document.body);
      drawer = next;
      if (next) shell.dataset.mobileDrawer = next;
      else delete shell.dataset.mobileDrawer;
      syncDrawerButtons(next);
      if (!previous && next) {
        document.addEventListener("click", dismissOutside, true);
        document.addEventListener("keydown", dismissOnEscape);
      } else if (!next) {
        document.removeEventListener("click", dismissOutside, true);
        document.removeEventListener("keydown", dismissOnEscape);
      }
      if (returnFocus) previous.button.focus({ preventScroll: true });
    };
    for (const [side, { pane, button }] of Object.entries(drawers)) {
      button.addEventListener("click", () => {
        if (!mobile.matches || !isActive()) return;
        setDrawer(drawer === side ? "" : side);
        if (drawer === side) pane.focus({ preventScroll: true });
        else button.focus({ preventScroll: true });
      });
    }
    const showList = () => {
      if (!mobile.matches || !isActive()) return;
      setDrawer("list");
      list.focus({ preventScroll: true });
    };
    shell._nscShowMobileList = showList;
    shell._nscToggleMobileList = () => {
      if (!mobile.matches || !isActive()) return;
      setDrawer(drawer === "list" ? "" : "list");
      if (drawer === "list") list.focus({ preventScroll: true });
    };
    shell._nscIsNarrow = () => mobile.matches;
    shell._nscIsReadingVisible = () => true;
    shell._nscSyncMobileReading = () => {
      if (!isActive()) return;
      const key = readingKey();
      if (key === lastReading) return;
      lastReading = key;
      if (key) setDrawer("", true);
    };
    shell._nscSyncMobileLayout = (active) => {
      if (!active || !mobile.matches) setDrawer("");
    };

    mobile.addEventListener("change", () => {
      setDrawer("");
      shell._nscSyncPaneToggles?.();
    });
    nav.addEventListener("click", (e) => {
      if (drawer !== "nav" || !e.target.closest("#nsc-pane-nav .nsc-nav-item")) return;
      setDrawer("list");
      list.focus({ preventScroll: true });
    }, true);
    composeBtn.addEventListener("click", () => {
      if (!mobile.matches || !isActive()) return;
      focusMobileComposer();
    });
    // Selection handlers run synchronously up to their first fetch. Capture also sees
    // system-notice links that stop propagation and reading views without a composer.
    list.addEventListener("click", (e) => {
      if (!mobile.matches || !isActive()) return;
      const seq = state.chatViewSeq;
      const previousKey = readingKey();
      const selection = e.target?.closest?.(".nsc-topic-item, .nsc-sn-card, .nsc-sn-post");
      const topicTitle = e.target?.closest?.(".nsc-topic-item")?.querySelector?.(".nsc-topic-title")?.textContent?.trim();
      queueMicrotask(() => {
        if (!mobile.matches || !isActive()) return;
        if (seq === state.chatViewSeq) {
          if (selection) setDrawer("");
          return;
        }
        const key = readingKey();
        // Clear stale reader DOM immediately when switching reading target.
        if (key.startsWith("post:") && !state.currentRoom && (key !== previousKey || messages.classList.contains("is-switching"))) {
          title.textContent = topicTitle || "帖子详情";
          title.classList.remove("is-copyable");
          title.removeAttribute("title");
          copyTip.classList.remove("is-show");
          syncComposerMode("none");
          if (messages.classList.contains("is-switching")) {
            messages.classList.remove("is-switching");
            messages.innerHTML = '<div class="nsc-empty-state">正在载入帖子群聊内容...</div>';
          }
        } else if (key.startsWith("pm:") && key !== previousKey && messages.classList.contains("is-switching")) {
          messages.classList.remove("is-switching");
          messages.innerHTML = '<div class="nsc-empty-state">正在读取私信聊天记录...</div>';
        }
        lastReading = key;
        setDrawer("");
      });
    }, true);
    syncDrawerButtons("");
    shell._nscSyncMobileReading();
  }

  function handleChatMessageLinkClick(e) {
    if (!e || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === "number" && e.button !== 0)) {
      return;
    }
    const a = e.target?.closest?.("a[href]");
    if (!a) return;
    if (a.closest(".nsc-sd-card, .nsc-vote-card")) return;
    const rawHref = (a.getAttribute("href") || "").trim();
    const rawDataHref = (a.getAttribute("data-href") || "").trim();
    if (!rawHref || /^nsapp:\/\//i.test(rawHref) || /^nsapp:\/\//i.test(rawDataHref)) return;

    if (rawHref.startsWith("#")) {
      const fm = rawHref.match(/^#(-?\d+)$/);
      if (fm && state.currentPostId && typeof jumpToFloor === "function") {
        e.preventDefault();
        jumpToFloor(fm[1]);
      }
      return;
    }

    const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(rawHref) : null;
    if (!parsed || parsed.isJump) return;

    if (parsed.postId) {
      const postId = parsed.postId;
      const targetPage = parsed.targetPage;
      const targetFloor = parsed.floorRef;
      e.preventDefault();
      if (
        postId === String(state.currentPostId || "") &&
        targetFloor &&
        (!targetPage || (state.loadedPages && state.loadedPages.has(targetPage))) &&
        typeof jumpToFloor === "function"
      ) {
        const jumped = jumpToFloor(targetFloor);
        if (jumped !== false) return;
      }
      if (typeof openPostInChat === "function") {
        const meta = { postId, url: parsed.pathname + parsed.search };
        if (targetFloor) meta.targetFloor = targetFloor;
        openPostInChat(meta);
      }
      return;
    }

    if (typeof resolveChannelIdFromPath === "function") {
      const chId = resolveChannelIdFromPath(parsed.pathname);
      if (chId && typeof switchChannel === "function") {
        e.preventDefault();
        switchChannel(chId);
        return;
      }
    }

    const spaceMatch = parsed.spaceUid ? [null, parsed.spaceUid] : null;
    const memberName = parsed.memberName;
    if ((spaceMatch || memberName) && typeof openUserProfileModal === "function") {
      e.preventDefault();
      const uid = spaceMatch ? spaceMatch[1] : (typeof findCachedUidByName === "function" ? findCachedUidByName(memberName) : "");
      openUserProfileModal({ uid: uid || "", name: memberName });
    }
  }

  function buildShellIfNeeded() {
    if (state.shellBuilt) return;
    state.shellBuilt = true;

    const shell = document.createElement("div");
    shell.id = "nsc-app-shell";
    shell.innerHTML = `
      <div class="nsc-mobile-bar" role="group" aria-label="工作台操作">
        <div class="nsc-mobile-actions">
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-nav-btn" aria-controls="nsc-shell-nav" aria-expanded="false" aria-label="板块与导航" title="板块与导航">${ICONS.sidebarNav}</button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-list-btn" aria-controls="nsc-shell-list" aria-expanded="false" aria-label="帖子列表" title="展开帖子列表">${ICONS.sidebarList}</button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-right-btn" aria-controls="nsc-shell-right" aria-expanded="false" aria-label="右侧信息区" title="右侧信息区">${ICONS.sidebarRight}</button>
        </div>
        <div class="nsc-mobile-actions">
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon nsc-head-chevron" id="nsc-mobile-head-toggle-btn" aria-controls="nsk-head"></button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-native-fallback-btn" aria-label="切回原版" title="切回原版">${ICONS.doorOut}</button>
          <button type="button" class="nsc-chrome-btn" id="nsc-mobile-post-btn" title="发布主题">+ 发帖</button>
        </div>
      </div>
      <div class="nsc-shell-panes">
      <nav class="nsc-pane-nav" id="nsc-shell-nav" aria-label="板块与导航" tabindex="-1">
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

      <aside class="nsc-pane-list" id="nsc-shell-list" aria-label="帖子与消息列表" tabindex="-1">
        <div class="nsc-list-head">
          <div class="nsc-list-title-row">
            <span id="nsc-channel-title">首页</span>
            <div class="nsc-list-title-right">
              <span id="nsc-channel-sub" style="font-size:11px;color:var(--nsc-muted);font-weight:500;"></span>
              <div class="nsc-ns-switch nsc-list-mode-switch" id="nsc-list-mode-switch" role="group" aria-label="搜索模式">
                <button type="button" class="nsc-ns-switch-item is-active" data-lmode="post" title="搜索帖子">${ICONS.search}<span>搜索</span></button>
                <button type="button" class="nsc-ns-switch-item" data-lmode="user" title="搜索用户">${ICONS.opOnly}<span>用户</span></button>
              </div>
              <button type="button" class="nsc-rules-toggle-btn" id="nsc-rules-toggle-btn" title="显示版规">${ICONS.ruling}<span>版规</span></button>
            </div>
          </div>
          <div class="nsc-search-wrap">
            <input type="text" class="nsc-search-input" id="nsc-feed-search" name="nsc_feed_search" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="过滤列表，回车搜全站帖子..." />
            <button type="button" class="nsc-search-clear" id="nsc-feed-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.close}</button>
          </div>
          <div class="nsc-search-history-bar" id="nsc-search-history-bar"></div>
          <div class="nsc-list-toolbar" id="nsc-list-toolbar"></div>
        </div>
        <div class="nsc-topic-scroll" id="nsc-topic-scroll"></div>
      </aside>
      <div class="nsc-pane-divider for-list"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-list" title="收缩/展开帖子列表">‹</button></div>

      <main class="nsc-pane-chat" id="nsc-shell-chat">
        <div class="nsc-chat-header">
          <div class="nsc-chat-title-row">
            <div class="nsc-chat-title" id="nsc-chat-title">NodeSeek 群聊阅读</div>
            <span class="nsc-chat-copy-tip" id="nsc-chat-copy-tip">已复制链接</span>
            <button type="button" class="nsc-chrome-btn" id="nsc-mobile-compose-btn" aria-controls="nsc-composer-body" hidden>写评论</button>
            <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-head-native-fallback-btn" aria-label="切回原版" title="切回原版" hidden>${ICONS.doorOut}</button>
            <button type="button" class="nsc-chrome-btn nsc-chrome-icon nsc-head-chevron" id="nsc-chat-head-expand-btn" aria-controls="nsk-head" hidden></button>
          </div>
          <div class="nsc-chat-meta-bar">
            <div class="nsc-chat-sub-group">
              <div class="nsc-chat-subtitle" id="nsc-chat-subtitle">点击左侧帖子主题开始阅读</div>
              <div class="nsc-header-pager-host" id="nsc-header-pager-host" role="navigation" aria-label="帖子分页" style="display:none;"></div>
            </div>
            <div class="nsc-chat-actions" id="nsc-chat-actions"></div>
          </div>
        </div>
        <div class="nsc-chat-stage" id="nsc-chat-stage">
          <div class="nsc-chat-messages" id="nsc-chat-messages">
            <div class="nsc-empty-state">选择帖子开始阅读</div>
          </div>
          <div class="nsc-page-rail" id="nsc-page-rail" role="navigation" aria-label="右侧页码快速索引" style="display:none;"></div>
        </div>
        <div class="nsc-composer-dock" id="nsc-composer-dock">
          <div id="nsc-composer-body"></div>
        </div>
      </main>
      <div class="nsc-pane-divider for-right"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-right" title="收缩/展开右侧信息区">›</button></div>

      <aside class="nsc-pane-right" id="nsc-shell-right" aria-label="右侧信息区" tabindex="-1">
        <div class="nsc-right-user" id="nsc-right-user"></div>
        <div class="nsc-right-quickbar" id="nsc-right-quickbar" style="grid-template-columns: 1.15fr 1fr 1fr 1fr;">
          <button type="button" class="nsc-quick-btn is-primary" id="nsc-qb-post" title="发布主题">+ 发帖</button>
          <button type="button" class="nsc-quick-btn" id="nsc-qb-agent" title="NodeSeek 官方中介交易助手">中介</button>
          <a class="nsc-quick-btn" id="nsc-qb-lucky" href="/lucky" target="_blank" rel="noopener noreferrer" title="幸运抽奖">抽奖</a>
          <a class="nsc-quick-btn" id="nsc-qb-invite" href="/invite" target="_blank" rel="noopener noreferrer" title="邀请好友">邀请</a>
        </div>
        <div class="nsc-right-modebar">
        <div class="nsc-ns-switch" id="nsc-right-mode-switch" style="width:100%;">
          <button type="button" class="nsc-ns-switch-item" data-rmode="social" style="flex:1;">社交</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="restock" style="flex:1;">监控</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="mail" style="flex:1;">邮箱</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="cards" style="flex:1;">书签</button>
        </div>
      </div>
        <div class="nsc-right-tabs" id="nsc-right-tabs"></div>
        <div class="nsc-right-scroll" id="nsc-right-scroll"></div>
      </aside>
      </div>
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
        navBtn.innerHTML = `${ICONS.sidebarNav}<span class="nsc-pane-toggle-arrow">${navCol ? "›" : "‹"}</span>`;
        navBtn.title = navCol ? "展开左侧导航" : "收缩左侧导航";
      }
      if (listBtn) {
        if (shell._nscIsNarrow?.()) {
          shell._nscSyncMobileLayout?.(document.body.classList.contains("nsc-app-active"));
        } else {
          listBtn.classList.toggle("is-collapsed", listCol);
          listBtn.innerHTML = `${ICONS.sidebarList}<span class="nsc-pane-toggle-arrow">${listCol ? "›" : "‹"}</span>`;
          listBtn.title = listCol ? "展开帖子列表" : "收缩帖子列表";
        }
      }
      if (rightBtn) {
        rightBtn.classList.toggle("is-collapsed", rightCol);
        rightBtn.innerHTML = `${ICONS.sidebarRight}<span class="nsc-pane-toggle-arrow">${rightCol ? "‹" : "›"}</span>`;
        rightBtn.title = rightCol ? "展开右侧信息区" : "收缩右侧信息区";
      }
      shell._nscSyncMobileReading?.();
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
    shell._nscSyncPaneToggles = () => applyPaneCollapsedToDom(false);
    const bindPaneToggle = (sel, key) => {
      const btn = shell.querySelector(sel);
      if (!btn) return;
      btn.addEventListener("click", () => {
        if (shell._nscIsNarrow?.()) {
          if (key === "list") shell._nscToggleMobileList?.();
          return;
        }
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
        <button type="button" id="nsc-lb-zoom" class="nsc-lightbox-icon-btn" title="重置缩放（适应窗口）">100%</button>
        <button type="button" id="nsc-lb-orig" class="nsc-lightbox-icon-btn" title="切换 1:1 / 适应窗口">1:1</button>
        <button type="button" id="nsc-lb-reset" class="nsc-lightbox-icon-btn" title="重置适应窗口">${ICONS.refresh}</button>
        <button type="button" id="nsc-lb-copy" class="nsc-lightbox-icon-btn" title="复制图片链接">${ICONS.copy}</button>
        <a id="nsc-lightbox-raw" class="nsc-lightbox-icon-btn" href="" target="_blank" rel="noopener noreferrer" title="打开原图（新窗口）">${ICONS.external}</a>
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
      if (e.target && e.target.closest && e.target.closest("#nsc-lb-topbar, .nsc-lb-nav, .nsc-lightbox-icon-btn")) {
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
        closeProfileBackdrop();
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
        document.querySelectorAll(".nsc-composer-box.is-fullscreen, .nsc-composer-box[data-nsc-screen]").forEach((el) => {
          if (typeof el._applyScreenMode === "function") {
            el._applyScreenMode("default");
          } else {
            el.classList.remove("is-fullscreen", "is-wide");
            delete el.dataset.nscScreen;
            positionDockWideEditor(el, false);
            el.querySelectorAll(".nsc-screen-seg").forEach((s) => {
              if (typeof s.syncMode === "function") s.syncMode("default");
            });
          }
        });
        document.querySelectorAll(".nsc-composer-dock .md-editor").forEach((ed) => {
          ed.classList.remove("fullscreen", "is-wide");
          delete ed.dataset.nscScreen;
          positionDockWideEditor(ed, false);
          ed.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
            if (typeof s.syncMode === "function") s.syncMode("default");
          });
          const btn = ed.querySelector('.editor-top-button[data-nsc-screen-bound="1"]');
          if (btn) {
            delete btn.dataset.nscScreen;
            btn.title = "切换中屏（当前默认）";
            btn.innerHTML = `<span class="i-icon">${ICONS.fullscreen}</span>`;
          }
        });
        const spaceBd = document.getElementById("nsc-space-backdrop");
        if (spaceBd) spaceBd.classList.remove("is-open");
        const jumpBd = document.getElementById("nsc-jump-backdrop");
        if (jumpBd) jumpBd.classList.remove("is-open");
        const appSdBd = document.getElementById("nsc-app-sd-backdrop");
        if (appSdBd) appSdBd.classList.remove("is-open");
        const appVoteBd = document.getElementById("nsc-app-vote-backdrop");
        if (appVoteBd) appVoteBd.classList.remove("is-open");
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
    const closeProfileBackdrop = () => {
      if (typeof closeUserProfileModal === "function") closeUserProfileModal();
      else backdrop.classList.remove("is-open");
    };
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
          <button type="button" class="nsc-jump-close" id="nsc-jump-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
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
        if (typeof safeSetLs === "function") safeSetLs(LS.JUMP_MODE, "direct");
        else try { localStorage.setItem(LS.JUMP_MODE, "direct"); } catch (_) {}
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
      closeJumpModal();
      if (target) window.open(target, "_blank", "noopener,noreferrer");
    });

    if (!document.documentElement.dataset.nscJumpBound) {
      document.documentElement.dataset.nscJumpBound = "1";
      document.addEventListener("click", (e) => {
        if (!state.enabled || !document.body.classList.contains("nsc-app-active")) return;
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:jump-guard")) return;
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
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="nsc-ns-switch nsc-screen-seg" id="nsc-np-screen-seg" role="group" aria-label="编辑器屏宽">${screenSegButtonsHtml()}</div>
            <a id="nsc-np-native-link" href="/new-discussion?category=daily" style="font-size:12px;color:var(--nsc-accent);text-decoration:none;font-weight:600;display:inline-flex;align-items:center;">原版编辑器<span class="nsc-ext-ico">${ICONS.external}</span></a>
            <button type="button" class="nsc-jump-close" id="nsc-np-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
          </div>
        </div>
        <div class="nsc-newpost-body">
          <div class="nsc-newpost-row">
            <select class="nsc-newpost-select" id="nsc-np-cat">
              ${postableChannels.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
            </select>
            <select class="nsc-newpost-rank" id="nsc-np-rank" title="设置阅读权限"></select>
            <input type="text" class="nsc-newpost-title" id="nsc-np-title" name="nsc_np_title" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="请输入帖子标题..." />
          </div>
          <div class="nsc-np-editor-host" id="nsc-np-editor-host"></div>
        </div>
        <div class="nsc-newpost-foot">
          <span id="nsc-np-status" style="font-size:11.5px;color:var(--nsc-muted);">支持 Markdown、表情和图片</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="nsc-mac-btn" id="nsc-np-cancel">取消</button>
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
          _activeComposerCtxKey = "newpost";
          nat.classList.remove("fullscreen", "is-wide");
          delete nat.dataset.nscScreen;
          positionDockWideEditor(nat, false);
          npHost.appendChild(nat);
          enhanceNativeEditor(nat);
        }
        nat.style.display = "block";
        if (npUni) npUni.style.display = "none";
        ensureNativeEditorWriteTab(nat);
        setNativeEditorValue(nat, _composerDrafts.get("newpost") || "");
        syncNativeEditorContextUi(nat);
        nat.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
          if (typeof s.syncMode === "function") s.syncMode("default");
        });
        refreshNativeCodeMirrorLayout(nat);
        return;
      }
      if (!npUni) {
        npUni = buildUnifiedComposer({
          prefix: "nsc-np",
          niTarget: "newpost",
          hideFooterSubmit: true,
          hideScreenBtn: true,
          placeholder: "支持完整 Markdown 语法、Ctrl+V 粘贴图片 · Ctrl+Enter 发布...",
          onCtrlEnter: () => submitNewPost(),
        });
        npHost.appendChild(npUni);
      }
      npUni.style.display = "block";
      if (typeof npUni._setMode === "function") npUni._setMode("write");
      const uTa = npUni.querySelector("#nsc-np-unified-ta");
      if (uTa) {
        uTa.value = _composerDrafts.get("newpost") || "";
        uTa.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    const npScreenSeg = npBackdrop.querySelector("#nsc-np-screen-seg");
    const applyNpScreenMode = (nextMode) => {
      const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
      const modal = npBackdrop.querySelector(".nsc-newpost-modal");
      if (modal) {
        if (mode === "default") delete modal.dataset.nscScreen;
        else modal.dataset.nscScreen = mode;
      }
      if (npScreenSeg) {
        npScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.screen === mode);
        });
      }
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) {
        nat.classList.remove("fullscreen", "is-wide");
        if (mode === "default") delete nat.dataset.nscScreen;
        else nat.dataset.nscScreen = mode;
        nat.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
          if (typeof s.syncMode === "function") s.syncMode(mode);
        });
        refreshNativeCodeMirrorLayout(nat);
      }
      const uBox = npHost.querySelector(".nsc-composer-box");
      if (uBox && typeof uBox._applyScreenMode === "function") {
        uBox._applyScreenMode(mode);
      }
    };
    if (npScreenSeg) {
      npScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.addEventListener("click", () => applyNpScreenMode(b.dataset.screen));
      });
    }
    const closeNp = () => {
      if (!npBackdrop.classList.contains("is-open")) return;
      applyNpScreenMode("default");
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) {
        nat.classList.remove("fullscreen", "is-wide");
        delete nat.dataset.nscScreen;
        const sBtn = nat.querySelector('.editor-top-button[data-nsc-screen-bound="1"]');
        if (sBtn) {
          delete sBtn.dataset.nscScreen;
          sBtn.title = "切换中屏（当前默认）";
          sBtn.innerHTML = `<span class="i-icon">${ICONS.fullscreen}</span>`;
        }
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

    const openNewPostModal = () => {
      const defCat = postableChannels.some((c) => c.id === state.activeChannel) ? state.activeChannel : "daily";
      npCat.value = defCat;
      syncNpRankOptions(0);
      npNativeLink.href = `/new-discussion?category=${encodeURIComponent(defCat)}`;
      npStatus.textContent = "支持 Markdown、表情和图片";
      const modal = npBackdrop.querySelector(".nsc-newpost-modal");
      if (modal) delete modal.dataset.nscScreen;
      npBackdrop.classList.add("is-open");
      mountNpEditor();
      applyNpScreenMode("default");
      setTimeout(() => npTitle.focus(), 40);
    };

    const syncRulesToggleBtn = () => {
      const rBtn = shell.querySelector("#nsc-rules-toggle-btn");
      if (!rBtn) return;
      const open = Boolean(state.ruleBannerOpen);
      rBtn.classList.toggle("is-active", open);
      rBtn.querySelector("span").textContent = open ? "隐藏" : "版规";
      rBtn.setAttribute("aria-expanded", String(open));
      rBtn.title = open ? "隐藏版规" : "显示版规";
    };
    state._syncRulesToggleBtn = syncRulesToggleBtn;
    const rulesToggleBtn = shell.querySelector("#nsc-rules-toggle-btn");
    if (rulesToggleBtn) {
      rulesToggleBtn.addEventListener("click", () => {
        state.ruleBannerOpen = !state.ruleBannerOpen;
        if (state.ruleBannerOpen && typeof ensurePresetRulePostsInit === "function") {
          ensurePresetRulePostsInit();
        }
        syncRulesToggleBtn();
        if (typeof renderTopicList === "function") renderTopicList();
      });
      syncRulesToggleBtn();
    }

    for (const id of ["#nsc-qb-post", "#nsc-mobile-post-btn"]) {
      shell.querySelector(id).addEventListener("click", openNewPostModal);
    }
    const qbAgent = shell.querySelector("#nsc-qb-agent");
    if (qbAgent) {
      qbAgent.addEventListener("click", () => {
        if (typeof window.nscOpenAgentModal === "function") window.nscOpenAgentModal();
        else openExternalUrl("https://agent.nodeseek.org/chat/");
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

    for (const id of ["#nsc-chat-head-expand-btn", "#nsc-mobile-head-toggle-btn"]) {
      bindHeadCollapseButton(shell.querySelector(id));
    }
    for (const id of ["#nsc-head-native-fallback-btn", "#nsc-mobile-native-fallback-btn"]) {
      shell.querySelector(id).addEventListener("click", switchHeaderModeFromShell);
    }
    bindMobileShell(shell);
    syncHeadCollapseUi();

    const listModeSwitch = shell.querySelector("#nsc-list-mode-switch");
    if (listModeSwitch) {
      listModeSwitch.querySelectorAll("[data-lmode]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextMode = b.dataset.lmode === "user" ? "user" : "post";
          if (state.listSearchMode === nextMode) return;
          state.listSearchMode = nextMode;
          if (typeof getSearchDispatcher === "function") {
            const sd = getSearchDispatcher();
            if (state.searchSession.active && state.searchSession.kind !== nextMode) {
              sd.resetSession();
            }
          }
          if (typeof syncListSearchHeaderUi === "function") syncListSearchHeaderUi();
          if (typeof renderListToolbar === "function") renderListToolbar();
          if (typeof renderTopicList === "function") renderTopicList();
          const inp = document.getElementById("nsc-feed-search");
          if (inp) inp.focus();
          if (nextMode === "user" && state.searchKeyword.trim() && typeof triggerListRemoteSearch === "function") {
            triggerListRemoteSearch(state.searchKeyword, "user");
          }
        });
      });
    }

    let searchTimer = null;
    const feedSearchInput = shell.querySelector("#nsc-feed-search");
    const feedSearchClearBtn = shell.querySelector("#nsc-feed-search-clear");
    if (feedSearchInput) {
      if (typeof bindListSearchHistory === "function") bindListSearchHistory(feedSearchInput);
      feedSearchInput.addEventListener("input", (e) => {
        if (feedSearchClearBtn) {
          feedSearchClearBtn.classList.toggle("is-visible", Boolean(feedSearchInput.value));
        }
        const rawVal = e.target.value;
        clearTimeout(searchTimer);
        if (e.isComposing) return;
        if (typeof invalidateListSearchSession === "function") invalidateListSearchSession(rawVal);
        searchTimer = setTimeout(() => {
          if (typeof applyListSearchInput === "function") applyListSearchInput(rawVal);
        }, 140);
      });
      feedSearchInput._nscCancelDebounce = () => clearTimeout(searchTimer);
      feedSearchInput.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        clearTimeout(searchTimer);
        const q = feedSearchInput.value.trim();
        if (q && typeof triggerListRemoteSearch === "function" &&
            typeof isMessageChannelId === "function" && !isMessageChannelId(state.activeChannel)) {
          triggerListRemoteSearch(q, state.listSearchMode);
        } else if (typeof applyListSearchInput === "function") {
          applyListSearchInput(q);
        }
      });
    }
    if (feedSearchClearBtn && feedSearchInput) {
      feedSearchClearBtn.addEventListener("click", () => {
        feedSearchInput.value = "";
        feedSearchClearBtn.classList.remove("is-visible");
        clearTimeout(searchTimer);
        if (typeof applyListSearchInput === "function") applyListSearchInput("");
        feedSearchInput.focus({ preventScroll: true });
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
          if (typeof safeSetLs === "function") safeSetLs(LS.RIGHT_PANEL_MODE, nextMode);
          else try { localStorage.setItem(LS.RIGHT_PANEL_MODE, nextMode); } catch (_) {}
          syncRightPanelModeUi();
          if (typeof renderRightBody === "function") renderRightBody();
        });
      });
      syncRightPanelModeUi();
    }
    if (typeof syncPluginAvailabilityToUi === "function") syncPluginAvailabilityToUi();

    const chatTitleEl = shell.querySelector("#nsc-chat-title");
    const chatCopyTip = shell.querySelector("#nsc-chat-copy-tip");
    let chatCopyTimer = 0;
    if (chatTitleEl) {
      chatTitleEl.addEventListener("click", async () => {
        if (state.activePmPeer || (shell._nscIsNarrow?.() && !chatTitleEl.classList.contains("is-copyable"))) return;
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
        if (typeof syncActivePageFromScroll === "function") syncActivePageFromScroll();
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

    let _hoveredFloorId = "";
    const clearFloorRefHover = () => {
      if (!_hoveredFloorId) return;
      msgsEl.querySelectorAll(".is-floor-hover").forEach((el) => el.classList.remove("is-floor-hover"));
      _hoveredFloorId = "";
    };
    msgsEl.addEventListener("mouseover", (e) => {
      const ref = e.target && e.target.closest ? e.target.closest("a.nsc-floor-ref[data-floor-target]") : null;
      const tag = !ref && e.target && e.target.closest ? e.target.closest(".nsc-floor-tag[data-floor-tag]") : null;
      const fid = ref ? ref.dataset.floorTarget : (tag ? tag.dataset.floorTag : "");
      if (!fid) {
        clearFloorRefHover();
        return;
      }
      if (fid === _hoveredFloorId) return;
      clearFloorRefHover();
      _hoveredFloorId = fid;
      const floorNode = document.getElementById(`nsc-floor-${fid}`);
      if (floorNode) floorNode.classList.add("is-floor-hover");
      msgsEl.querySelectorAll(`.nsc-floor-tag[data-floor-tag="${CSS.escape(fid)}"], a.nsc-floor-ref[data-floor-target="${CSS.escape(fid)}"]`).forEach((el) => {
        el.classList.add("is-floor-hover");
      });
    });
    msgsEl.addEventListener("mouseleave", clearFloorRefHover);
    msgsEl.addEventListener("click", handleChatMessageLinkClick);

    shell.querySelectorAll("#nsc-theme-seg .nsc-theme-btn").forEach((b) => {
      b.addEventListener("click", () => applyThemeMode(b.dataset.theme));
    });
    if ((state.themeMode && state.themeMode !== "auto") || (state.uiPresets && state.uiPresets.customTheme && state.uiPresets.customTheme.enabled)) {
      applyThemeMode(state.themeMode || "auto");
    } else {
      syncThemeButtons();
    }
    applyPaneSkinsToDom();
    applyChatPrefsToDom();
    if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();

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
    if (typeof syncListSearchHeaderUi === "function") syncListSearchHeaderUi();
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
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : (typeof window !== "undefined" ? window : null);
    const inNp = Boolean(editor.closest && editor.closest("#nsc-np-editor-host"));
    const sel = inNp ? "#nsc-np-editor-host .md-editor .CodeMirror" : "#nsc-composer-body .md-editor .CodeMirror";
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
        const nextPinState = String(pinned);
        if (b.dataset.nscPinState !== nextPinState) {
          b.dataset.nscPinState = nextPinState;
          b.innerHTML = pinned ? ICONS.pinSolid : ICONS.pin;
          b.title = pinned ? "取消固定（恢复自动收起）" : "固定展开高度（不自动收起）";
        }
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
      if (nat.classList.contains("fullscreen") || nat.dataset.nscScreen) isNonWrite = true;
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
      if (unified.classList.contains("is-fullscreen") || unified.dataset.nscScreen) isNonWrite = true;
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

  function focusMobileComposer() {
    const body = document.getElementById("nsc-composer-body");
    const native = body?.querySelector(".md-editor:not(.nsc-unified-editor)");
    const unified = document.getElementById("nsc-unified-composer");
    if (native && native.style.display !== "none") {
      syncComposerCompactState(true);
      ensureNativeEditorWriteTab(native);
      const cm = getNativeCodeMirror(native);
      cm?.refresh?.();
      const input = cm?.getInputField?.() || native.querySelector(".CodeMirror textarea, textarea");
      input?.focus({ preventScroll: true });
    } else if (unified && unified.style.display !== "none") {
      syncComposerCompactState(true);
      unified._ensureWriteMode?.();
      unified.querySelector("#nsc-unified-ta")?.focus({ preventScroll: true });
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

  let _composerSubmitSeq = 0;
  let _composerAuthSeq = 0;
  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("composer-submit", () => { ++_composerAuthSeq; });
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
        if (isLatestSubmit() && setBusyFn) setBusyFn(false, state.activePmPeer ? "发送私信" : "发布评论");
      }
      return;
    }

    const pid = state.currentPostId;
    if (!pid) return;
    const authSeq = _composerAuthSeq;
    const uid = state.currentUserId;
    const sameAccount = () => authSeq === _composerAuthSeq && state.currentUserId === uid;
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
          const img = document.createElement("img");
          img.className = "sticker";
          img.src = `/static/image/sticker/${group.id}/${file}`;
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
                <button type="button" class="nsc-mini-btn" id="nsc-app-sd-reroll" title="重新生成随机 Ref ID">↻</button>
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
            <div id="nsc-app-sd-err" style="font-size:11.5px;color:#ff3b30;display:none;"></div>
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
      const doSubmitSd = () => {
        detectCurrentUser();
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
            <div id="nsc-app-vote-err" style="font-size:11.5px;color:#ff3b30;display:none;"></div>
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
      const nativeTb = box.closest(".md-editor, #nsc-composer-body, #nsc-np-editor-host, #nsc-edit-editor-host")?.querySelector(".mde-toolbar");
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
        undoStack.length = 0;
        undoStack.push(nextVal);
        redoStack.length = 0;
        lastSnap = nextVal;
      }
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      syncPreview();
    };
    box._setMode = setMode;
    box._focus = () => ta.focus({ preventScroll: true });
    box._applyScreenMode = applyUnifiedScreenMode;

    toolbarEl.dataset.nscCustomHistory = "1";
    bindMarkdownToolbar(toolbarEl, ta);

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
      stickerPop.innerHTML = "";
      const list = Array.isArray(grp.items)
        ? grp.items.reduce((acc, it) => {
            const safeImg = it && typeof safeUrl === "function" ? safeUrl(it.url, false) : "";
            if (!safeImg) return acc;
            const cleanName = String(it.name || "sticker").replace(/[\[\]()\r\n]/g, "").trim() || "sticker";
            acc.push({ src: safeImg, ins: `![${cleanName}](${safeImg})`, title: cleanName });
            return acc;
          }, [])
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
          // 保持表情面板打开以便连续点选多个表情，直到焦点回到编辑器或点击外部
        });
        stickerPop.appendChild(b);
      }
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

    ta.addEventListener("focus", () => {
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
      applyUnifiedScreenMode("default");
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
        statusEl.textContent = `私信 ${state.activePmPeer.name} · Ctrl+Enter 发送`;
      }
    } else {
      if (submitBtn && !submitBtn.disabled) submitBtn.textContent = "发布评论";
      if (statusEl) {
        statusEl.textContent = "支持 Ctrl+V 粘贴图片 · Ctrl+Enter 发布";
      }
    }
  }

  function syncComposerMode(modeOrNative) {
    document.getElementById("nsc-app-shell")?._nscSyncMobileReading?.();
    const dock = typeof document.getElementById === "function" ? document.getElementById("nsc-composer-dock") : null;
    const composerBody = document.getElementById("nsc-composer-body");
    if (!composerBody) return;
    const mobileCompose = document.getElementById("nsc-mobile-compose-btn");
    if (mobileCompose) {
      mobileCompose.hidden = modeOrNative === "none";
      mobileCompose.textContent = state.activePmPeer ? "写私信" : "写评论";
    }
    if (modeOrNative === "none") {
      if (_activeComposerCtxKey && _activeComposerCtxKey !== "newpost") {
        const curNat = composerBody.querySelector(".md-editor:not(.nsc-unified-editor)");
        const curUni = document.getElementById("nsc-unified-composer");
        if (curNat && curNat.style.display !== "none") {
          _composerDrafts.set(_activeComposerCtxKey, getNativeEditorValue(curNat));
        } else if (curUni && curUni.style.display !== "none") {
          const uTa = curUni.querySelector("#nsc-unified-ta");
          if (uTa) _composerDrafts.set(_activeComposerCtxKey, uTa.value);
        }
      }
      _activeComposerCtxKey = "";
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
      if (ctxChanged) {
        setNativeEditorValue(nativeEditor, (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "");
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
      if (uStatus) uStatus.textContent = `私信 ${state.activePmPeer.name} · Ctrl+Enter 发送`;
    } else {
      if (uSend && !uSend.disabled) uSend.textContent = "发布评论";
      if (uStatus) uStatus.textContent = "Ctrl+V 贴图 · Ctrl+Enter 发送";
    }
    if (ctxChanged && uTa) {
      uTa.value = (nextCtxKey && _composerDrafts.get(nextCtxKey)) || "";
      uTa.dispatchEvent(new Event("input", { bubbles: true }));
    }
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
      if (firstTopBtn) header.insertBefore(expr, firstTopBtn);
      else header.appendChild(expr);
    }
    if (header && editor.closest("#nsc-composer-dock")) {
      let ctrlWrap = header.querySelector(".nsc-composer-ctrl-wrap");
      if (!ctrlWrap) ctrlWrap = createComposerCtrlWrap();
      const firstTopBtn = header.querySelector(".editor-top-button");
      const needMove = !header.contains(ctrlWrap) || (expr && ctrlWrap.compareDocumentPosition(expr) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (needMove) {
        if (firstTopBtn) header.insertBefore(ctrlWrap, firstTopBtn);
        else header.appendChild(ctrlWrap);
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
              refreshNativeCodeMirrorLayout(editor);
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
          const mode = editor.closest("#nsc-newpost-backdrop") ? "newpost" : (state.activePmPeer ? "pm" : "chat");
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
    ed.classList.remove("fullscreen", "is-wide");
    delete ed.dataset.nscScreen;
    if (typeof positionDockWideEditor === "function") positionDockWideEditor(ed, false);
    ed.querySelectorAll(".editor-top-button[data-nsc-screen-bound]").forEach((fsBtn) => {
      delete fsBtn.dataset.nscScreenBound;
      delete fsBtn.dataset.nscScreen;
      fsBtn.title = "全屏";
      fsBtn.style.cssText = "";
      fsBtn.querySelectorAll(".nsc-screen-badge").forEach((b) => b.remove());
      if (typeof ICONS === "object" && ICONS.fullscreen) {
        fsBtn.innerHTML = `<span class="i-icon">${ICONS.fullscreen}</span>`;
      }
    });
    ed.querySelectorAll(".nsc-composer-ctrl-wrap, .nsc-mde-screen-seg, .nsc-mde-extra-sep, .nsc-mde-extra-btn, .nsc-mde-ni-btn").forEach((el) => el.remove());
    const editorBody = ed.querySelector("#editor-body");
    const expr = ed.querySelector(".expression");
    if (editorBody && expr && !editorBody.contains(expr)) {
      const cmWrap = editorBody.querySelector("#cm-editor-wrapper, .content-area, .split-view-container");
      if (cmWrap) editorBody.insertBefore(expr, cmWrap);
      else editorBody.insertBefore(expr, editorBody.firstChild);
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
          ensureNativeToolbarEnhanced(editor);
        });
      });
      const headerNode = editor.querySelector(".tab-select.window_header");
      const mdeTbNode = editor.querySelector(".mde-toolbar");
      if (headerNode) tbObs.observe(headerNode, { childList: true });
      if (mdeTbNode) tbObs.observe(mdeTbNode, { childList: true });
      if (!headerNode && !mdeTbNode) {
        tbObs.observe(editor, { childList: true });
      }
      editor._nscTbObs = tbObs;
    }

    const cleanups = Array.isArray(editor._nscCleanups) ? editor._nscCleanups : [];
    if (cleanups.length) {
      for (const fn of cleanups) {
        if (typeof fn === "function") {
          try { fn(); } catch (_) {}
        }
      }
      cleanups.length = 0;
    }
    editor._nscCleanups = cleanups;

    const expContainer = editor.querySelector(".exp-container");
    if (expContainer) {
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
      const closeNativeExpressions = () => {
        if (!document.body.classList.contains("nsc-app-active") || !editor.isConnected || editor.style.display === "none") return;
        const group = (expContainer.className || "").match(/\bcur-sticker-group-([a-z0-9_-]+)/i)?.[1];
        if (!group || group === "null") return;
        const activeTab = editor.querySelector(`.expression .exp-item.sticker-group-${group}`)
          || editor.querySelector(".expression .exp-item.active");
        activeTab?.click();
      };
      const onDocPointerDown = (e) => {
        if (!editor.isConnected) { cleanupNativeEditor(editor); return; }
        const t = e.target;
        if (t && t.closest && (
          t.closest(".expression") ||
          t.closest(".exp-container") ||
          t.closest(".vote-panel, .stardust-panel") ||
          t.closest(".msc-confirm, .msc-dialog, .msc-content, .msc-overlay, .el-dialog, [role='dialog'], .nsc-app-modal-backdrop")
        )) {
          return;
        }
        closeNativeExpressions();
      };
      let stickerClickFrame = 0;
      const onNativeEditorFocus = (e) => {
        if (!stickerClickFrame && e.target.closest?.(".CodeMirror, #cm-editor-wrapper, textarea")) closeNativeExpressions();
      };
      const onStickerClickCapture = () => {
        if (expContainer.classList.contains("cur-sticker-group-app")) return;
        // 原生插入表情可能顺带 focus CodeMirror；这不算用户主动回到编辑器。
        if (stickerClickFrame) cancelAnimationFrame(stickerClickFrame);
        stickerClickFrame = requestAnimationFrame(() => { stickerClickFrame = 0; });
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
            if (el.closest(".nsc-app-modal-backdrop, .nsc-vote-card, .nsc-sd-card, #nsc-chat-messages")) continue;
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

    }
    const appTabBtn = editor.querySelector(".expression .sticker-group-app");
    if (appTabBtn) {
      const onAppTabClick = () => positionAppPopover(editor);
      appTabBtn.addEventListener("click", onAppTabClick);
      cleanups.push(() => appTabBtn.removeEventListener("click", onAppTabClick));
    }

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

    const submitBtn = editor.querySelector("button.submit.btn");
    if (submitBtn) {
      const onSubmitClick = (e) => {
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
    if (dock) NodeImage.bindPasteAndDrop(dock, "chat", "#nsc-composer-status");
    const cmInst = getNativeCodeMirror(editor);
    const nativePreview = editor.querySelector(".markHtml-wrapper");
    let refreshPreview;
    if (nativePreview && cmInst) {
      const preview = document.createElement("div");
      preview.className = "nsc-u-preview nsc-native-preview";
      let rendered;
      let frame = 0;
      let delayedTimer = 0;
      refreshPreview = () => {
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
      });
    }
    if (cmInst && typeof cmInst.on === "function") {
      const onCmFocus = () => {
        if (editor.closest("#nsc-composer-dock")) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      };
      const onCmChange = () => {
        refreshPreview?.();
        if (editor.closest("#nsc-composer-dock") && cmInst.getValue().trim()) {
          _composerEngaged = true;
          syncComposerCompactState(true);
        }
      };
      cmInst.on("focus", onCmFocus);
      cmInst.on("change", onCmChange);
      if (typeof cmInst.off === "function") {
        cleanups.push(() => cmInst.off("focus", onCmFocus));
        cleanups.push(() => cmInst.off("change", onCmChange));
      }
    }
    editor._nscCleanups = cleanups;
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
    _lbDragging = false;
    _lbMoved = false;
    const lb = document.getElementById("nsc-lightbox");
    if (lb) lb.classList.remove("is-open");
  }

  function refreshAllUnifiedComposerStickers() {
    document.querySelectorAll(".nsc-unified-editor").forEach((ed) => {
      if (typeof ed._nscRefreshStickerTabs === "function") {
        try { ed._nscRefreshStickerTabs(); } catch (_) {}
      }
    });
  }

  function showLightboxAt(idx) {
    const lb = document.getElementById("nsc-lightbox");
    const img = document.getElementById("nsc-lightbox-img");
    const raw = document.getElementById("nsc-lightbox-raw");
    const topBadge = document.getElementById("nsc-lb-top-badge");
    const prevBtn = document.getElementById("nsc-lb-prev");
    const nextBtn = document.getElementById("nsc-lb-next");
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
    if (topBadge) topBadge.textContent = countStr;
    if (prevBtn) { prevBtn.style.display = multi ? "flex" : "none"; prevBtn.disabled = _lbIndex <= 0; }
    if (nextBtn) { nextBtn.style.display = multi ? "flex" : "none"; nextBtn.disabled = _lbIndex >= _lbGallery.length - 1; }
    lb.classList.add("is-open");
    if (typeof _applyLbTransform === "function") _applyLbTransform();
  }

  function stepLightbox(delta) {
    if (_lbGallery.length <= 1) return;
    const next = _lbIndex + delta;
    if (next >= 0 && next < _lbGallery.length) showLightboxAt(next);
  }

  function openLightbox(src, scopeUrls = null) {
    const cleanSrc = typeof safeUrl === "function" ? safeUrl(src, true) : String(src || "");
    if (!cleanSrc) return;
    if (Array.isArray(scopeUrls) && scopeUrls.length > 0) {
      const cleanedList = scopeUrls
        .map((u) => (typeof safeUrl === "function" ? safeUrl(u, true) : String(u || "")))
        .filter(Boolean);
      const uniqueScope = Array.from(new Set(cleanedList));
      if (uniqueScope.length === 0) {
        _lbGallery = [cleanSrc];
      } else if (!uniqueScope.includes(cleanSrc)) {
        _lbGallery = [cleanSrc, ...uniqueScope];
      } else {
        _lbGallery = uniqueScope;
      }
    } else {
      const imgs = Array.from(document.querySelectorAll("#nsc-chat-messages img.nsc-zoomable-img"))
        .map((el) => el.currentSrc || el.getAttribute("src") || "")
        .map((u) => (typeof safeUrl === "function" ? safeUrl(u, true) : String(u || "")))
        .filter(Boolean);
      const uniqueImgs = Array.from(new Set(imgs));
      _lbGallery = uniqueImgs.includes(cleanSrc) ? uniqueImgs : [cleanSrc];
    }
    const idx = _lbGallery.indexOf(cleanSrc);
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

      for (const b of bodies) {
        const isEmptyFiller = (node) => {
          if (!node) return false;
          if (node.nodeType === 3) return !(node.nodeValue || "").trim();
          if (node.nodeType !== 1) return false;
          const tag = node.tagName;
          return tag === "BR" || (tag === "P" && !(node.textContent || "").trim() && !node.querySelector("img, video, iframe, pre, table, svg"));
        };
        while (b.firstChild && isEmptyFiller(b.firstChild)) b.firstChild.remove();
        while (b.lastChild && isEmptyFiller(b.lastChild)) b.lastChild.remove();
      }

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
    const isolatedScopeSelector =
      'blockquote, pre, code, details, .nsk-magic-tabs, .nsk-magic-tab-body, [class*="magic-tab"], [class*="tab-content"], [class*="tab-body"], [class*="tab-pane"], [role="tabpanel"]';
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
        img.title = anchor.getAttribute("title") || `打开链接：${href}`;
      } else {
        img.title = "打开画廊（←/→ 切换，滚轮缩放）";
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
    }

    const collectUrls = (els) =>
      Array.from(els || [])
        .map((el) => el.currentSrc || el.getAttribute("src") || "")
        .filter(Boolean);

    const openImgInLightbox = (img) => {
      const clickedUrl = img.currentSrc || img.getAttribute("src") || "";
      const tabBox = img.closest(".nsk-magic-tabs");
      if (tabBox) {
        const tabUrls = collectUrls(tabBox.querySelectorAll("img.nsc-zoomable-img"));
        openLightbox(clickedUrl, tabUrls.length >= 2 ? tabUrls : null);
        return;
      }
      const bqBox = img.closest("blockquote");
      if (bqBox) {
        const bqUrls = collectUrls(bqBox.querySelectorAll("img.nsc-zoomable-img"));
        openLightbox(clickedUrl, bqUrls.length >= 2 ? bqUrls : null);
        return;
      }
      const detailsBox = img.closest("details");
      if (detailsBox) {
        const detUrls = collectUrls(detailsBox.querySelectorAll("img.nsc-zoomable-img"));
        openLightbox(clickedUrl, detUrls.length >= 2 ? detUrls : null);
        return;
      }
      // 正文画廊包含表格内图片，仅隔离引用/代码块/折叠块/标签页内部图片
      const bodyImgs = Array.from(containerEl.querySelectorAll("img.nsc-zoomable-img")).filter(
        (el) => !el.closest(isolatedScopeSelector)
      );
      const scopeUrls = collectUrls(bodyImgs);
      openLightbox(clickedUrl, scopeUrls.length >= 2 ? scopeUrls : null);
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

    const meaningfulChildren = Array.from(containerEl.childNodes).filter((n) => {
      if (n.nodeType === 3) return Boolean((n.nodeValue || "").trim());
      if (n.nodeType === 1) {
        if (n.tagName === "BR") return false;
        if (n.tagName === "P" && !(n.textContent || "").trim() && !n.querySelector("img, video, iframe, table, pre")) return false;
        return true;
      }
      return false;
    });
    const onlyGrids =
      meaningfulChildren.length > 0 &&
      meaningfulChildren.every((n) => n.nodeType === 1 && n.classList && n.classList.contains("nsc-img-grid"));
    containerEl.classList.toggle("has-img-grid-only", onlyGrids);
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

    const re = new RegExp(`${String.fromCharCode(27)}\\[([0-9;]*)m`, "g");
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

  const _ANSI_SGR_TEST_RE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`);

  function enhanceAnsiBlocks(containerEl) {
    if (!containerEl) return;
    for (const pre of containerEl.querySelectorAll("pre")) {
      if (pre.dataset.nscAnsiInit === "1") continue;
      const codeEl = pre.querySelector("code");
      const target = codeEl || pre;
      const hasMarker =
        (codeEl && codeEl.classList.contains("language-ansi")) ||
        Boolean(target.querySelector("[data-ansicode]")) ||
        _ANSI_SGR_TEST_RE.test(target.textContent || "");
      if (!hasMarker) continue;
      pre.dataset.nscAnsiInit = "1";

      const clone = target.cloneNode(true);
      for (const sp of clone.querySelectorAll("[data-ansicode]")) {
        const ch = Number(sp.getAttribute("data-ansicode"));
        sp.replaceWith(document.createTextNode(Number.isFinite(ch) ? String.fromCharCode(ch) : ""));
      }
      const rawText = clone.textContent || "";
      if (!_ANSI_SGR_TEST_RE.test(rawText)) continue;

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
        el.removeAttribute("srcdoc");
        for (const attr of Array.from(el.attributes)) {
          if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        }
        el.removeAttribute("width");
        el.removeAttribute("height");
        el.style.width = "";
        el.style.height = "";
        const rawAttrSrc = el.getAttribute("src");
        let rawSrc = (rawAttrSrc || "").replace(_CTRL_CHARS_RE, "").trim();
        if (rawSrc.startsWith("//")) rawSrc = `https:${rawSrc}`;
        const safeVideoSrc = typeof safeUrl === "function" ? safeUrl(rawSrc, false) : "";
        const resolvedIframeUrl = typeof resolveSafeVideoIframeUrl === "function"
          ? resolveSafeVideoIframeUrl(rawAttrSrc)
          : "";
        if (!resolvedIframeUrl) {
          if (safeVideoSrc) {
            const card = document.createElement("div");
            card.className = "nsc-ext-card";
            card.style.cssText = "margin:6px 0;padding:8px 12px;font-size:12px;";
            card.innerHTML = `<div style="color:var(--nsc-muted);font-size:11px;">已拦截非白名单嵌入框架（仅保留安全外链）：</div><a href="${escHtml(safeVideoSrc)}" target="_blank" rel="noopener noreferrer" style="word-break:break-all;color:var(--nsc-accent);">${escHtml(safeVideoSrc)}</a>`;
            el.replaceWith(card);
          } else {
            el.remove();
          }
          continue;
        }
        el.setAttribute("src", resolvedIframeUrl);
        el.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
        el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        el.setAttribute("allowfullscreen", "true");
        if (!el.getAttribute("allow")) {
          el.setAttribute("allow", "autoplay; fullscreen; encrypted-media; picture-in-picture");
        }
      } else {
        for (const attr of Array.from(el.attributes)) {
          if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        }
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
      pre.querySelectorAll(':scope > button:not(.nsc-copy-code-btn), :scope > .copy-code, :scope > .copy-btn, :scope > [class*="copy"]:not(.nsc-copy-code-btn)').forEach((n) => n.remove());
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

  const _NS_APP_CACHE_MAX = 200;
  const _nsVoteCache = new Map();
  const _nsStardustCache = new Map();
  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("nsapp-cards", () => {
      _nsVoteCache.clear();
      _nsStardustCache.clear();
    });
  }
  function setBoundedAppCache(cacheMap, key, val) {
    if (cacheMap.has(key)) cacheMap.delete(key);
    cacheMap.set(key, val);
    while (cacheMap.size > _NS_APP_CACHE_MAX) {
      const oldest = cacheMap.keys().next().value;
      if (oldest === undefined) break;
      cacheMap.delete(oldest);
    }
  }

  async function loadNsAppData(cache, key, ttl, force, load) {
    const existing = cache.get(key);
    if (existing?.promise) return existing.promise;
    if (!force && existing?.data && Date.now() - existing.ts < ttl) return existing.data;
    const pending = { promise: Promise.resolve().then(load) };
    setBoundedAppCache(cache, key, pending);
    try {
      const data = await pending.promise;
      if (cache.get(key) === pending) setBoundedAppCache(cache, key, { ts: Date.now(), data });
      return data;
    } finally {
      if (cache.get(key) === pending) cache.delete(key);
    }
  }

  function parseStardustReceiveUrl(rawUrl) {
    try {
      let s = String(rawUrl || "").trim();
      if (!/^nsapp:\/\/stardust-receive\?/i.test(s)) return null;
      s = s.replace(/([&?]onetime=(?:true|false))[^&\s]*$/i, "$1");
      const qIdx = s.indexOf("?");
      if (qIdx < 0) return null;
      const params = new URLSearchParams(s.slice(qIdx + 1));
      if (["member_id", "ref_id", "diff", "description", "onetime"].some((key) => params.getAll(key).length > 1)) return null;
      const rawMemberId = params.get("member_id");
      const rawRefId = params.get("ref_id");
      if (!/^\d+$/.test(rawMemberId || "") || !/^\d+$/.test(rawRefId || "")) return null;
      const memberId = Number(rawMemberId);
      const refId = Number(rawRefId);
      if (!Number.isSafeInteger(memberId) || memberId <= 0) return null;
      if (!Number.isSafeInteger(refId) || refId <= 0) return null;
      const rawDiff = params.get("diff");
      const diffNum = /^\d+$/.test(rawDiff || "") ? Number(rawDiff) : NaN;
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

  function parseVoteId(value) {
    const text = String(value ?? "");
    if (!/^\d+$/.test(text)) return null;
    const id = Number(text);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  function parseVoteUrl(rawUrl) {
    const raw = String(rawUrl || "").trim();
    const match = /^nsapp:\/\/vote(?:\/(\d+)|\/?\?([^#\s]+))$/i.exec(raw);
    if (!match) return null;
    if (match[1]) return parseVoteId(match[1]);
    const params = new URLSearchParams(match[2]);
    const ids = [...params].filter(([key]) => /^(?:id|vote_id|voteid)$/i.test(key));
    return ids.length === 1 ? parseVoteId(ids[0][1]) : null;
  }

  function formatVoteUrl(id) {
    return `nsapp://vote?id=${id}`;
  }

  function parseNsAppLink(anchor) {
    const href = anchor.getAttribute("href");
    for (const url of [anchor.getAttribute("data-href"), href, (!href || href === "#") ? anchor.textContent : ""]) {
      const voteId = parseVoteUrl(url);
      if (voteId) return { voteId, rawUrl: formatVoteUrl(voteId) };
      const receipt = parseStardustReceiveUrl(url);
      if (receipt) return { receipt, rawUrl: receipt.rawUrl };
    }
    return null;
  }

  function extractStardustFromNativePanel(panelEl) {
    if (!panelEl) return null;
    const link = panelEl.querySelector('a[href^="nsapp://stardust-receive"], a[data-href^="nsapp://stardust-receive"]');
    if (link) {
      const parsed = parseNsAppLink(link)?.receipt;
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
      const amount = t.match(/^(\d+)\s*🌌$/u);
      if (diff === null && amount) { diff = Number(amount[1]); continue; }
      descParts.push(t);
    }
    if (!mm || !refId) return null;
    const params = new URLSearchParams({ member_id: mm[1], ref_id: refId, description: descParts.join(" ").trim(), diff: diff ?? "", onetime });
    return parseStardustReceiveUrl(`nsapp://stardust-receive?${params}`);
  }

  function extractVoteIdFromNativePanel(panelEl) {
    if (!panelEl) return null;
    const panelId = parseVoteId(panelEl.dataset.xnsVoteId) || parseVoteId(panelEl.dataset.voteId);
    if (panelId) return panelId;
    for (const link of panelEl.querySelectorAll('a[href], a[data-href]')) {
      const id = parseNsAppLink(link)?.voteId;
      if (id) return id;
    }
    const textId = parseVoteUrl(panelEl.textContent);
    if (textId) return textId;
    for (const inp of panelEl.querySelectorAll("input[id]")) {
      const m = (inp.id || "").match(/^vote-item-(\d+)-(\d+)$/);
      const id = m && parseVoteId(m[1]);
      if (id) return id;
    }
    return null;
  }

  function openStardustPayment(receipt) {
    const payUrl = new URL("/stardust/payment", location.origin);
    payUrl.search = new URLSearchParams({
      member_id: receipt.memberId, ref_id: receipt.refId, diff: String(receipt.diff),
      onetime: String(receipt.onetime), description: receipt.description || "Pay with Stardust",
      "callback-origin": location.origin,
    }).toString();
    const w = 500, h = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
    return window.open(payUrl.toString(), "nsc_stardust_pay",
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
  }

  function readStardustReceiptRecords(json) {
    if (json?.success === false || !Array.isArray(json?.records)) throw new Error("无法确认星辰收款记录");
    return json.records;
  }

  async function fetchStardustReceiptStatus(memberId, refId, force = false) {
    return loadNsAppData(_nsStardustCache, `${memberId}:${refId}`, 20000, force, async () => {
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
        const rows = readStardustReceiptRecords(json);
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
      return { count, total, paid, guest: !myUid };
    });
  }

  function createStardustCardElement(receipt) {
    const card = document.createElement("div");
    card.className = "nsc-sd-card";
    card.addEventListener("click", (e) => e.stopPropagation());

    const ledgerHref = `/stardust/list?member_id=${encodeURIComponent(receipt.memberId)}&ref_id=${encodeURIComponent(receipt.refId)}`;
    const cachedUser = state.userCache[receipt.memberId];
    const initName = (cachedUser && cachedUser.name) || `用户 #${receipt.memberId}`;
    const validAmount = receipt.diff !== null;
    const checkIsSelfReceiver = () => {
      if (!state.currentUserId && typeof detectCurrentUser === "function") detectCurrentUser();
      return Boolean(state.currentUserId && String(state.currentUserId) === receipt.memberId);
    };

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
          <a class="nsc-sd-link" href="${ledgerHref}" target="_blank" rel="noopener noreferrer" title="查看此 Ref ID 星辰流水" style="display:inline-flex;align-items:center;">明细<span class="nsc-ext-ico">${ICONS.external}</span></a>
          <button type="button" class="nsc-sd-refresh" title="刷新收款状态">${ICONS.refresh}</button>
        </div>
        <button type="button" class="nsc-sd-pay-btn" disabled>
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
          if (st.guest) {
            payBtn.textContent = "登录后可打赏";
            payBtn.disabled = true;
          } else if (receipt.onetime && st.count > 0) {
            payBtn.textContent = st.paid ? "已付款 (一次性)" : "已被支付";
            payBtn.classList.add("is-done");
            payBtn.disabled = true;
          } else if (checkIsSelfReceiver()) {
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
        payBtn.disabled = true;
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
      const popup = openStardustPayment(receipt);
      if (!popup) {
        statusTextEl.textContent = "付款窗口被浏览器拦截，请允许弹出窗口";
        return;
      }
      const startedAt = Date.now();
      const timer = setInterval(() => {
        if (!card.isConnected || popup.closed || Date.now() - startedAt > 180000) {
          clearInterval(timer);
          if (card.isConnected && popup.closed) loadStatus(true);
        }
      }, 550);
    });

    loadStatus(false);
    return card;
  }

  async function fetchVoteDetail(voteId, force = false) {
    return loadNsAppData(_nsVoteCache, voteId, 30000, force, async () => {
      const json = await signedApiFetchJson(`/api/vote/info/${voteId}`, { method: "GET" });
      if (!json || !json.vote || !Array.isArray(json.vote.items)) {
        throw new Error((json && json.message) || "投票数据格式异常");
      }
      return json.vote;
    });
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
        card.innerHTML = `
          <div class="nsc-vote-head">
            <div class="nsc-vote-title">投票 #${escHtml(String(voteId))} 加载失败</div>
            <button type="button" class="nsc-chrome-btn nsc-chrome-icon nsc-vote-retry" ${chromeIconLabel("重试加载投票")}>${ICONS.refresh}</button>
          </div>
          <div class="nsc-vote-note is-error">${escHtml(errorMsg)}</div>
        `;
        const retry = card.querySelector(".nsc-vote-retry");
        retry.addEventListener("click", async () => {
          if (retry.getAttribute("aria-disabled") === "true") return;
          setToolbarActionBusy(retry, true);
          retry.classList.add("is-spinning");
          await loadVote(true, retry);
        });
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
          <button type="button" class="nsc-sd-refresh" ${chromeIconLabel("刷新投票状态")}>${ICONS.refresh}</button>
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

    const loadVote = async (force = false, retry = null) => {
      if (!retry) renderState(null, true);
      const update = (vote, error = "") => {
        if (!card.isConnected) return;
        const restoreFocus = retry && document.activeElement === retry;
        renderState(vote, false, error);
        if (restoreFocus) card.querySelector(error ? ".nsc-vote-retry" : ".nsc-sd-refresh")?.focus({ preventScroll: true });
      };
      try {
        const vote = await fetchVoteDetail(voteId, force);
        submitting = false;
        update(vote);
      } catch (err) {
        submitting = false;
        update(null, err.message || "加载失败");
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

    for (const a of Array.from(containerEl.querySelectorAll('a[href^="nsapp://" i], a[data-href^="nsapp://" i], a[href="#"], a:not([href])'))) {
      if (a.closest("pre, code, script, style, textarea, .nsc-sd-card, .nsc-vote-card")) continue;
      const app = parseNsAppLink(a);
      if (!app) continue;
      replaceLinkWithCard(a, app.receipt ? createStardustCardElement(app.receipt) : createVoteCardElement(app.voteId));
    }

    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/nsapp:\/\/(?:stardust-receive\?|vote(?:\/|\?))/i.test(node.nodeValue)) {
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
      const re = /nsapp:\/\/(?:stardust-receive\?|vote(?:\/?\?|\/))[^\s<>"'`\u3000]+/gi;
      let m;
      let lastIdx = 0;
      const frag = document.createDocumentFragment();
      let replacedAny = false;
      while ((m = re.exec(text)) !== null) {
        const receipt = parseStardustReceiveUrl(m[0]);
        const rawMatch = receipt ? m[0] : m[0].replace(/[),.;!?。，；！？]+$/, "");
        const voteId = !receipt ? parseVoteUrl(rawMatch) : null;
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

  function enhanceCfEmails(containerEl) {
    if (!containerEl) return;
    if (typeof decodeCfEmailsInRoot === "function") decodeCfEmailsInRoot(containerEl);
  }

  registerBubbleEnhancer({ id: "cf-email", priority: 5, preview: true, run: enhanceCfEmails });
  registerBubbleEnhancer({ id: "nsapp", priority: 10, run: enhanceNsApps });
  registerBubbleEnhancer({ id: "magic-tabs", priority: 30, preview: true, run: enhanceMagicTabs });
  registerBubbleEnhancer({ id: "ansi-blocks", priority: 35, preview: true, run: enhanceAnsiBlocks });
  registerBubbleEnhancer({ id: "tables", priority: 38, preview: true, run: enhanceTables });
  registerBubbleEnhancer({ id: "code-blocks", priority: 40, preview: true, run: enhanceCodeBlocks });
  registerBubbleEnhancer({ id: "videos", priority: 45, preview: true, run: enhanceVideos });
  registerBubbleEnhancer({ id: "images", priority: 50, preview: true, run: processBubbleImages });
