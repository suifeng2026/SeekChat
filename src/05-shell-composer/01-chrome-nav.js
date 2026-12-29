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
    const icons = typeof ICONS !== "undefined" && ICONS ? ICONS : {};
    return [
      `<button type="button" class="nsc-ns-switch-item is-active" data-screen="default" title="默认尺寸" aria-label="默认尺寸">${icons.screenDefault || ""}</button>`,
      `<button type="button" class="nsc-ns-switch-item" data-screen="medium" title="增高编辑器（中屏）" aria-label="切换中屏">${icons.screenMedium || ""}</button>`,
      `<button type="button" class="nsc-ns-switch-item" data-screen="wide" title="展开宽屏（可对照）" aria-label="切换宽屏">${icons.screenWide || ""}</button>`,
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

  function isNativeCodeMirrorComposing(editor) {
    if (!editor) return false;
    if (editor._nscComposing) return true;
    const cmEl = typeof editor.querySelector === "function" ? editor.querySelector(".CodeMirror") : null;
    return Boolean(cmEl && typeof cmEl.querySelector === "function" && cmEl.querySelector(".CodeMirror-composing"));
  }

  function hasNativeCodeMirrorGutterDrift(editor) {
    if (!editor || typeof editor.querySelector !== "function") return false;
    const cmEl = editor.querySelector(".CodeMirror");
    if (!cmEl || typeof cmEl.querySelector !== "function") return false;
    const gutters = cmEl.querySelector(".CodeMirror-gutters");
    if (!gutters) return false;
    const gutterW = Number(gutters.offsetWidth) || 0;
    if (gutterW <= 0) return false;
    const scroller = cmEl.querySelector(".CodeMirror-scroll");
    if (scroller && Number(scroller.scrollLeft) > 0) return false;
    const inlineLeft = gutters.style && gutters.style.left ? parseFloat(gutters.style.left) : 0;
    if (Number.isFinite(inlineLeft) && Math.abs(inlineLeft) > 1) return true;
    const gw = cmEl.querySelector(".CodeMirror-gutter-wrapper");
    if (gw && gw.style && gw.style.left) {
      const gwLeft = parseFloat(gw.style.left);
      if (Number.isFinite(gwLeft) && Math.abs(gwLeft + gutterW) > 1.5) return true;
    }
    if (typeof cmEl.getBoundingClientRect === "function" && typeof gutters.getBoundingClientRect === "function") {
      const cmRect = cmEl.getBoundingClientRect();
      const gRect = gutters.getBoundingClientRect();
      if (cmRect && gRect && cmRect.width > 0 && gRect.width > 0 && Math.abs(gRect.left - cmRect.left) > 2) {
        return true;
      }
    }
    return false;
  }

  function cancelNativeCodeMirrorLayoutTimers(editor) {
    if (!editor) return;
    if (editor._nscCmRefreshRaf && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(editor._nscCmRefreshRaf);
    }
    editor._nscCmRefreshRaf = 0;
    if (Array.isArray(editor._nscCmSettleTimers)) {
      if (typeof clearTimeout === "function") {
        for (const id of editor._nscCmSettleTimers) clearTimeout(id);
      }
      editor._nscCmSettleTimers = [];
    }
  }

  function refreshNativeCodeMirrorLayout(editor, opts = {}) {
    if (!editor) return;
    const { settle = false, skipHeightReset = false, onlyIfDrift = false } = opts || {};
    if (!skipHeightReset) {
      if (editor.style && editor.style.height) editor.style.height = "";
      if (typeof editor.querySelector === "function") {
        for (const sel of ["#editor-body", ".content-area", ".split-view-container", "#cm-editor-wrapper", "#code-mirror-editor", ".CodeMirror"]) {
          const node = editor.querySelector(sel);
          if (node && node.style && node.style.height) node.style.height = "";
        }
      }
    }
    const runRefresh = (checkDriftOnly) => {
      if (!editor.isConnected) {
        cancelNativeCodeMirrorLayoutTimers(editor);
        return false;
      }
      if (isNativeCodeMirrorComposing(editor)) {
        editor._nscCmRefreshPending = true;
        return false;
      }
      const cmEl = typeof editor.querySelector === "function" ? editor.querySelector(".CodeMirror") : null;
      if (cmEl && typeof cmEl.offsetWidth === "number" && cmEl.offsetWidth <= 0) {
        return false;
      }
      const cm = typeof getNativeCodeMirror === "function" ? getNativeCodeMirror(editor) : null;
      if (!cm || typeof cm.refresh !== "function") return false;
      if (checkDriftOnly && !hasNativeCodeMirrorGutterDrift(editor)) return true;
      editor._nscCmRefreshPending = false;
      cm.refresh();
      return true;
    };

    if (editor._nscCmRefreshRaf && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(editor._nscCmRefreshRaf);
      editor._nscCmRefreshRaf = 0;
    }

    let didInitialRefresh = false;
    const execInitial = () => {
      editor._nscCmRefreshRaf = 0;
      didInitialRefresh = runRefresh(onlyIfDrift);
    };
    if (typeof requestAnimationFrame === "function") {
      editor._nscCmRefreshRaf = requestAnimationFrame(execInitial);
    } else {
      execInitial();
    }

    if (settle && typeof setTimeout === "function") {
      if (Array.isArray(editor._nscCmSettleTimers) && typeof clearTimeout === "function") {
        for (const id of editor._nscCmSettleTimers) clearTimeout(id);
      }
      const timers = [];
      editor._nscCmSettleTimers = timers;
      const runSettle = () => {
        if (!editor.isConnected) {
          cancelNativeCodeMirrorLayoutTimers(editor);
          return;
        }
        if (!didInitialRefresh || hasNativeCodeMirrorGutterDrift(editor)) {
          if (runRefresh(false)) didInitialRefresh = true;
        }
      };
      for (const delay of [120, 360]) {
        timers.push(setTimeout(runSettle, delay));
      }
      if (typeof document !== "undefined" && document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
        document.fonts.ready.then(() => {
          if (editor.isConnected && hasNativeCodeMirrorGutterDrift(editor)) {
            runRefresh(false);
          }
        }).catch(() => {});
      }
    }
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

  function bindMarkdownToolbar(toolbarEl, textareaEl, opts = {}) {
    if (!toolbarEl || !textareaEl) return;
    let beforeMutate = typeof opts.onBeforeMutate === "function"
      ? opts.onBeforeMutate
      : () => { if (typeof textareaEl._nscPushSnap === "function") textareaEl._nscPushSnap(textareaEl.value); };
    toolbarEl.querySelectorAll(".nsc-mde-btn[data-wrap], .nsc-mde-btn[data-prefix], .nsc-mde-btn[data-tpl], .nsc-mde-btn[data-action]").forEach((b) => {
      b.addEventListener("click", () => {
        const s = textareaEl.selectionStart || 0;
        const e = textareaEl.selectionEnd || 0;
        const sel = textareaEl.value.slice(s, e);
        const trimmedSel = sel.trim();
        const isUrl = /^https?:\/\/\S+$/i.test(trimmedSel);

        if (b.dataset.action === "link") {
          beforeMutate();
          const tpl = isUrl
            ? `[@@SEL@@链接文字@@/SEL@@](${trimmedSel})`
            : sel
              ? `[${sel}](@@SEL@@https://@@/SEL@@)`
              : `[@@SEL@@链接文字@@/SEL@@](https://)`;
          insertSnippetIntoTextarea(textareaEl, tpl);
          return;
        }
        if (b.dataset.action === "image") {
          beforeMutate();
          const tpl = isUrl
            ? `![](${trimmedSel})`
            : sel
              ? `![${sel}](@@SEL@@https://@@/SEL@@)`
              : `![](@@SEL@@https://@@/SEL@@)`;
          insertSnippetIntoTextarea(textareaEl, tpl);
          return;
        }
        if (b.dataset.action === "img-link") {
          beforeMutate();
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
          beforeMutate();
          insertSnippetIntoTextarea(textareaEl, b.dataset.tpl);
          return;
        }
        if (b.dataset.wrap) {
          beforeMutate();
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
          beforeMutate();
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
        if (typeof opts.onBeforeMutate !== "function") {
          beforeMutate = () => pushSnap(textareaEl.value);
          textareaEl._nscPushSnap = pushSnap;
        }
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
    const customTheme = state.uiPresets && state.uiPresets.customTheme;
    if (customTheme && customTheme.enabled) {
      return customTheme.baseScheme === "dark" ? "dark" : (customTheme.baseScheme === "dusk" ? "dusk" : "light");
    }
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

  function applyThemeMode(mode, opts = {}) {
    const targetMode = String(mode || "auto");
    if (opts && opts.disableCustom && state.uiPresets && state.uiPresets.customTheme && state.uiPresets.customTheme.enabled) {
      state.uiPresets.customTheme.enabled = false;
      if (typeof saveJson === "function") saveJson(LS.UI_PRESETS, state.uiPresets);
    }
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
    if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
    if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
    syncThemeButtons();
    if (state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") {
      syncRightNickPrivacyUi();
    }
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
    const edgeNavBtn = shell.querySelector("#nsc-edge-nav-btn");
    const edgeListBtn = shell.querySelector("#nsc-edge-list-btn");
    const edgeRightBtn = shell.querySelector("#nsc-edge-right-btn");
    const listPinBtn = shell.querySelector("#nsc-mobile-list-pin-btn");
    const scrim = shell.querySelector("#nsc-mobile-scrim");
    const drawers = {
      nav: { pane: nav, button: navBtn, edgeButton: edgeNavBtn },
      list: { pane: list, button: listBtn, edgeButton: edgeListBtn },
      right: { pane: shell.querySelector("#nsc-shell-right"), button: rightBtn, edgeButton: edgeRightBtn },
    };
    const title = shell.querySelector("#nsc-chat-title");
    const copyTip = shell.querySelector("#nsc-chat-copy-tip");
    const messages = shell.querySelector("#nsc-chat-messages");
    const isActive = () => document.body.classList.contains("nsc-app-active");
    const isRightDrawerViewport = () => mobile.matches || (typeof window.innerWidth === "number" && window.innerWidth <= 860);
    const mobileListPinLsKey = typeof LS !== "undefined" && LS.MOBILE_LIST_PINNED ? LS.MOBILE_LIST_PINNED : "";
    if (typeof state.mobileListPinned !== "boolean") {
      let savedPin = "";
      if (mobileListPinLsKey) {
        if (typeof safeGetLs === "function") savedPin = safeGetLs(mobileListPinLsKey, "");
        else try { savedPin = localStorage.getItem(mobileListPinLsKey) || ""; } catch (_) {}
      }
      state.mobileListPinned = savedPin === "1";
    }
    const isPinnedMobileList = () => Boolean(state.mobileListPinned && mobile.matches && isActive());
    const readingKey = () => state.activePmPeer ? `pm:${state.activePmPeer.uid}` : state.currentPostId ? `post:${state.currentPostId}` : "";
    let lastReading = "";
    let drawer = "";

    const dismissOutside = (e) => {
      if (
        drawers[drawer].pane.contains(e.target) ||
        navBtn.contains(e.target) ||
        listBtn.contains(e.target) ||
        rightBtn.contains(e.target) ||
        edgeNavBtn?.contains(e.target) ||
        edgeListBtn?.contains(e.target) ||
        edgeRightBtn?.contains(e.target)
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
      if (edgeNavBtn) {
        edgeNavBtn.setAttribute("aria-expanded", String(activeSide === "nav"));
        edgeNavBtn.classList.toggle("is-active", activeSide === "nav");
      }
      if (edgeListBtn) {
        edgeListBtn.setAttribute("aria-expanded", String(activeSide === "list"));
        edgeListBtn.classList.toggle("is-active", activeSide === "list");
      }
      if (edgeRightBtn) {
        edgeRightBtn.setAttribute("aria-expanded", String(activeSide === "right"));
        edgeRightBtn.classList.toggle("is-active", activeSide === "right");
      }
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
      if (returnFocus) {
        const focusBtn = (!mobile.matches && previous.edgeButton) ? previous.edgeButton : previous.button;
        focusBtn.focus({ preventScroll: true });
      }
    };
    const syncMobileListPinned = () => {
      const pinned = isPinnedMobileList();
      shell.classList.toggle("is-mobile-list-pinned", pinned);
      if (pinned && drawer === "list") setDrawer("");
      if (listPinBtn) {
        listPinBtn.classList.toggle("is-active", Boolean(state.mobileListPinned));
        listPinBtn.setAttribute("aria-pressed", String(Boolean(state.mobileListPinned)));
        listPinBtn.title = state.mobileListPinned ? "取消固定（恢复抽屉）" : "固定在顶部";
        listPinBtn.setAttribute("aria-label", listPinBtn.title);
      }
    };
    const setPinnedMobileList = (nextPinned) => {
      const next = Boolean(nextPinned);
      state.mobileListPinned = next;
      if (mobileListPinLsKey) {
        if (typeof safeSetLs === "function") safeSetLs(mobileListPinLsKey, next ? "1" : "0");
        else try { localStorage.setItem(mobileListPinLsKey, next ? "1" : "0"); } catch (_) {}
      }
      syncMobileListPinned();
    };
    const toggleDrawerSide = (side, triggerBtn) => {
      if (!isActive()) return;
      if (side === "right") {
        if (!isRightDrawerViewport()) return;
      } else if (!mobile.matches) {
        return;
      }
      if (side === "list" && isPinnedMobileList()) {
        setPinnedMobileList(false);
        return;
      }
      const next = drawer === side ? "" : side;
      if (next === "right" && typeof mountNativeWidgetsIntoApp === "function") {
        const rightUserHost = document.getElementById("nsc-right-user");
        if (rightUserHost && !rightUserHost.querySelector(".user-card")) {
          mountNativeWidgetsIntoApp();
        }
      }
      setDrawer(next);
      if (drawer === side) drawers[side].pane.focus({ preventScroll: true });
      else triggerBtn?.focus({ preventScroll: true });
    };
    for (const [side, { button, edgeButton }] of Object.entries(drawers)) {
      button.addEventListener("click", () => toggleDrawerSide(side, button));
      if (edgeButton) edgeButton.addEventListener("click", () => toggleDrawerSide(side, edgeButton));
    }
    if (scrim) {
      scrim.addEventListener("click", () => setDrawer("", true));
    }
    if (listPinBtn) {
      listPinBtn.addEventListener("click", () => {
        if (!mobile.matches || !isActive()) return;
        setPinnedMobileList(!state.mobileListPinned);
      });
    }
    const showList = () => {
      if (!mobile.matches || !isActive()) return;
      if (isPinnedMobileList()) {
        list.focus({ preventScroll: true });
        return;
      }
      setDrawer("list");
      list.focus({ preventScroll: true });
    };
    shell._nscShowMobileList = showList;
    shell._nscToggleMobileList = () => {
      if (!mobile.matches || !isActive()) return;
      if (isPinnedMobileList()) {
        setPinnedMobileList(false);
        return;
      }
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
    let baseMobileVh = 0;
    let baseMobileVw = 0;
    let mobileVvSettleTimer = 0;
    const clearMobileViewport = () => {
      if (mobileVvSettleTimer) {
        clearTimeout(mobileVvSettleTimer);
        mobileVvSettleTimer = 0;
      }
      try {
        document.documentElement?.style?.removeProperty?.("--nsc-mobile-vh");
        document.documentElement?.style?.removeProperty?.("--nsc-mobile-vt");
      } catch (_) {}
      document.body?.classList?.toggle?.("nsc-mobile-kbd-open", false);
      document.body?.classList?.toggle?.("nsc-mobile-vv-locked", false);
    };
    const syncMobileViewport = (activeOverride = null) => {
      const active = activeOverride === null ? isActive() : Boolean(activeOverride);
      if (!active || !mobile.matches) {
        baseMobileVh = 0;
        baseMobileVw = 0;
        clearMobileViewport();
        return;
      }
      const vv = typeof window !== "undefined" ? window.visualViewport : null;
      const innerW = Number(window?.innerWidth) || 0;
      const innerH = Number(window?.innerHeight) || 0;
      const vvScale = vv && Number(vv.scale) > 0 ? Number(vv.scale) : 1;
      const isZoomed = vvScale > 1.05;
      const vvW = vv && Number(vv.width) > 0 ? Math.round(vv.width) : innerW;
      const vvH = vv && Number(vv.height) > 120 ? Math.round(vv.height) : 0;
      const vvOffsetTop = vv && Number.isFinite(Number(vv.offsetTop)) ? Math.max(0, Math.round(Number(vv.offsetTop))) : 0;
      const curH = vvH || innerH;
      if (!isZoomed) {
        if (vvW > 0 && (!baseMobileVw || Math.abs(vvW - baseMobileVw) > 40)) {
          baseMobileVw = vvW;
          baseMobileVh = curH;
        } else if (curH > baseMobileVh) {
          baseMobileVh = curH;
        }
      }

      const visualShrunk = Boolean(!isZoomed && vvH && innerH && (innerH - vvH) > 24);
      const kbdOpen = Boolean(
        !isZoomed && (
          (vvH && innerH && (innerH - vvH) > 120) ||
          (baseMobileVh > 0 && curH > 0 && (baseMobileVh - curH) > 120)
        )
      );
      const lockVisualViewport = Boolean(!isZoomed && (visualShrunk || kbdOpen || vvOffsetTop > 0));
      if (lockVisualViewport && vvH) {
        try {
          document.documentElement?.style?.setProperty?.("--nsc-mobile-vh", `${vvH}px`);
          document.documentElement?.style?.setProperty?.("--nsc-mobile-vt", `${vvOffsetTop}px`);
        } catch (_) {}
      } else {
        try {
          document.documentElement?.style?.removeProperty?.("--nsc-mobile-vh");
          document.documentElement?.style?.removeProperty?.("--nsc-mobile-vt");
        } catch (_) {}
      }
      const prevKbd = Boolean(document.body?.classList?.contains?.("nsc-mobile-kbd-open"));
      document.body?.classList?.toggle?.("nsc-mobile-kbd-open", kbdOpen);
      document.body?.classList?.toggle?.("nsc-mobile-vv-locked", Boolean(lockVisualViewport && vvH));

      if (visualShrunk || kbdOpen) {
        const hasGhostScroll = Boolean(
          vvOffsetTop > 0 ||
          Number(window?.scrollY) > 0 ||
          Number(document.documentElement?.scrollTop) > 0
        );
        if (hasGhostScroll && typeof window?.scrollTo === "function") {
          try { window.scrollTo(0, 0); } catch (_) {}
        }
        const postTop = vv && Number.isFinite(Number(vv.offsetTop)) ? Math.max(0, Math.round(Number(vv.offsetTop))) : 0;
        if (lockVisualViewport && vvH) {
          try { document.documentElement?.style?.setProperty?.("--nsc-mobile-vt", `${postTop}px`); } catch (_) {}
        }
      }
      if (prevKbd !== kbdOpen && typeof refreshNativeCodeMirrorLayout === "function") {
        const nat = document.querySelector?.("#nsc-composer-body .md-editor:not(.nsc-unified-editor):not([hidden]):not(.is-nsc-hidden)");
        if (nat) refreshNativeCodeMirrorLayout(nat, { skipHeightReset: true });
      }
    };

    shell._nscSyncMobileLayout = (active) => {
      if (!active || (!mobile.matches && !(drawer === "right" && isRightDrawerViewport()))) setDrawer("");
      syncMobileListPinned();
      syncMobileViewport(active);
    };

    mobile.addEventListener("change", () => {
      setDrawer("");
      syncMobileListPinned();
      syncMobileViewport();
      shell._nscSyncPaneToggles?.();
      if (isActive() && typeof syncComposerMode === "function") {
        const onPost = typeof isPostPath === "function" && typeof location !== "undefined" && isPostPath(location.pathname);
        const dockMode = state.activePmPeer
          ? "pm"
          : (state.currentPostId || onPost) ? "post" : "none";
        syncComposerMode(dockMode);
      }
    });
    if (typeof shell.addEventListener === "function") {
      shell.addEventListener("focusin", (e) => {
        if (!mobile.matches || !isActive()) return;
        if (!e.target || !e.target.closest || !e.target.closest("#nsc-composer-dock")) return;
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => syncMobileViewport());
        }
        if (mobileVvSettleTimer) clearTimeout(mobileVvSettleTimer);
        mobileVvSettleTimer = setTimeout(() => {
          mobileVvSettleTimer = 0;
          syncMobileViewport();
        }, 220);
      });
    }
    if (typeof window.addEventListener === "function") {
      window.addEventListener("resize", () => {
        if (drawer === "right" && !isRightDrawerViewport()) setDrawer("");
        syncMobileViewport();
      }, { passive: true });
    }
    if (typeof window !== "undefined" && window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
      window.visualViewport.addEventListener("resize", () => syncMobileViewport(), { passive: true });
      window.visualViewport.addEventListener("scroll", () => syncMobileViewport(), { passive: true });
    }
    syncMobileViewport();
    nav.addEventListener("click", (e) => {
      if (drawer !== "nav" || !e.target.closest("#nsc-pane-nav .nsc-nav-item")) return;
      setDrawer("list");
      list.focus({ preventScroll: true });
    }, true);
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
          const rankHost = document.getElementById("nsc-chat-rank-badge");
          if (rankHost) {
            rankHost.innerHTML = "";
            rankHost.style.display = "none";
          }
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
    syncMobileListPinned();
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
