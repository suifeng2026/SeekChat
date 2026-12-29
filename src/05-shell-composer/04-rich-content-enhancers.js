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
    if (typeof syncNativeExpressionTabs === "function") {
      document.querySelectorAll(".md-editor:not(.nsc-unified-editor)").forEach((ed) => {
        try { syncNativeExpressionTabs(ed); } catch (_) {}
      });
    }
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

  function processBubbleImages(containerEl, ctx = null) {
    if (!containerEl) return;
    const isOpCard = Boolean(ctx && ctx.isOpCard);
    const isolatedScopeSelector =
      'blockquote, .markdown-alert, pre, code, details, .nsk-magic-tabs, .nsk-magic-tab-body, [class*="magic-tab"], [class*="tab-content"], [class*="tab-body"], [class*="tab-pane"], [role="tabpanel"]';
    for (const img of containerEl.querySelectorAll("img")) {
      if (typeof img.setAttribute === "function") {
        if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
        if (!isOpCard && !img.getAttribute("loading")) img.setAttribute("loading", "lazy");
      }
      if (img.closest(".nsc-sd-card, .nsc-vote-card")) continue;
      const src = img.getAttribute("src") || "";
      const alt = (img.getAttribute("alt") || "").trim();
      let decodedSrc = src;
      try { decodedSrc = decodeURIComponent(src); } catch (_) {}
      if (
        src.includes("/emotion/") ||
        src.includes("/sticker") ||
        src.includes("emoji") ||
        decodedSrc.includes("img.170705.xyz/images/小黄鸡/") ||
        /^大黄鸡/.test(alt) ||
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
      const bqBox = img.closest("blockquote, .markdown-alert");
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
      if (el.matches('blockquote, .markdown-alert, pre, code, table, .nsc-table-wrap, details, .nsk-magic-tabs, .nsk-magic-tab-body, [class*="magic-tab"], [class*="tab-content"], [class*="tab-body"], [class*="tab-pane"], [role="tabpanel"], .nsc-img-grid, .nsc-sd-card, .nsc-vote-card')) {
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
        (im) => !im.closest("blockquote, .markdown-alert, pre, code")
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
          const ok = typeof copyTextToClipboard === "function" ? await copyTextToClipboard(rawText) : false;
          if (!ok) return;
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
  const _activeStardustPollTimers = new Set();
  function clearStardustPollTimers() {
    for (const t of _activeStardustPollTimers) {
      clearInterval(t);
    }
    _activeStardustPollTimers.clear();
  }
  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("nsapp-cards", () => {
      clearStardustPollTimers();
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

    const clearPayPollTimer = () => {
      if (card._nscPayPollTimer) {
        clearInterval(card._nscPayPollTimer);
        _activeStardustPollTimers.delete(card._nscPayPollTimer);
        card._nscPayPollTimer = 0;
      }
    };

    payBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!validAmount || payBtn.disabled) return;
      const popup = openStardustPayment(receipt);
      if (!popup) {
        statusTextEl.textContent = "付款窗口被浏览器拦截，请允许弹出窗口";
        return;
      }
      clearPayPollTimer();
      const startedAt = Date.now();
      const timer = setInterval(() => {
        if (!card.isConnected || popup.closed || Date.now() - startedAt > 180000) {
          clearInterval(timer);
          _activeStardustPollTimers.delete(timer);
          if (card._nscPayPollTimer === timer) card._nscPayPollTimer = 0;
          if (card.isConnected && popup.closed) loadStatus(true);
        }
      }, 550);
      _activeStardustPollTimers.add(timer);
      card._nscPayPollTimer = timer;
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
              if (!card.isConnected) return;
              await loadVote(true);
            } catch (err) {
              submitting = false;
              confirming = false;
              statusMsg = err.message || "投票提交失败";
              if (!card.isConnected) return;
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

  function _pickAlertIconHtml(alertEl) {
    const cls = String(alertEl?.className || alertEl?.getAttribute?.("class") || "");
    const m = cls.match(/\bmarkdown-alert-([a-z]+)\b/i);
    const kind = m ? m[1].toLowerCase() : "note";
    const icons = typeof ICONS === "object" && ICONS ? ICONS : {};
    if (kind === "tip" || kind === "hint") return icons.tip || icons.note || "";
    if (kind === "success" || kind === "check" || kind === "done") return icons.check || icons.tip || "";
    if (
      kind === "warning" || kind === "warn" || kind === "attention" ||
      kind === "caution" || kind === "danger" || kind === "error" ||
      kind === "failure" || kind === "fail" || kind === "missing" || kind === "bug"
    ) {
      return icons.expose || icons.note || "";
    }
    if (kind === "quote" || kind === "cite") return icons.quote || icons.note || "";
    if (kind === "important" || kind === "question" || kind === "help" || kind === "faq") return icons.note || icons.info || "";
    return icons.note || icons.info || "";
  }

  function enhanceMarkdownAlerts(containerEl) {
    if (!containerEl) return;
    if (typeof transformMarkdownAlertsInRoot === "function") {
      transformMarkdownAlertsInRoot(containerEl);
    }
    if (typeof containerEl.querySelectorAll !== "function") return;
    for (const alertEl of containerEl.querySelectorAll(".markdown-alert")) {
      const titleEl = typeof alertEl.querySelector === "function" ? alertEl.querySelector(".markdown-alert-title") : null;
      if (!titleEl || (typeof titleEl.querySelector === "function" && titleEl.querySelector(".nsc-alert-icon"))) continue;
      const svg = _pickAlertIconHtml(alertEl);
      if (!svg) continue;
      const ico = document.createElement("span");
      ico.className = "nsc-alert-icon";
      if (typeof ico.setAttribute === "function") ico.setAttribute("aria-hidden", "true");
      ico.innerHTML = svg;
      titleEl.insertBefore(ico, titleEl.firstChild);
    }
  }

  registerBubbleEnhancer({ id: "cf-email", priority: 5, preview: true, run: enhanceCfEmails });
  registerBubbleEnhancer({ id: "nsapp", priority: 10, run: enhanceNsApps });
  registerBubbleEnhancer({ id: "markdown-alerts", priority: 15, preview: true, run: enhanceMarkdownAlerts });
  registerBubbleEnhancer({ id: "magic-tabs", priority: 30, preview: true, run: enhanceMagicTabs });
  registerBubbleEnhancer({ id: "ansi-blocks", priority: 35, preview: true, run: enhanceAnsiBlocks });
  registerBubbleEnhancer({ id: "tables", priority: 38, preview: true, run: enhanceTables });
  registerBubbleEnhancer({ id: "code-blocks", priority: 40, preview: true, run: enhanceCodeBlocks });
  registerBubbleEnhancer({ id: "videos", priority: 45, preview: true, run: enhanceVideos });
  registerBubbleEnhancer({ id: "images", priority: 50, preview: true, run: processBubbleImages });
