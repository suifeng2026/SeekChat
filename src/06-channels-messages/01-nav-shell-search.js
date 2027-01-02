  function renderLeftNav() {
    const nav = document.getElementById("nsc-pane-nav");
    if (!nav) return;

    const items = getOrderedChannels(false);
    const sig = items.map((ch) => `${ch.id}:${ch.group || "board"}:${ch.name || ""}`).join("|");
    const existingBtns = typeof nav.querySelectorAll === "function"
      ? Array.from(nav.querySelectorAll(".nsc-nav-item"))
      : [];
    if (nav._nscNavSig === sig && existingBtns.length === items.length && items.length > 0) {
      items.forEach((ch, idx) => {
        const btn = existingBtns[idx];
        const unread = getChannelUnreadCount(ch.id);
        const badgeText = unread > 0 ? String(unread) : "";
        btn.classList.toggle("is-active", state.activeChannel === ch.id);
        btn._nscChannelItem = ch;
        const msgTip = (ch.id === "sys-notice" || ch.id === "pm") && (state.unassignedMessageUnread || 0) > 0 && typeof unassignedMessageNotice === "function"
          ? unassignedMessageNotice()
          : "";
        if (msgTip) {
          btn.title = msgTip;
        } else if (btn.title && (ch.id === "sys-notice" || ch.id === "pm")) {
          btn.removeAttribute?.("title");
        }
        let badge = btn.querySelector?.(".nsc-nav-badge");
        if (badgeText) {
          if (!badge && typeof document.createElement === "function") {
            badge = document.createElement("span");
            badge.className = "nsc-nav-badge";
            btn.appendChild?.(badge);
          }
          if (badge && badge.textContent !== badgeText) badge.textContent = badgeText;
        } else if (badge) {
          badge.remove?.();
        }
      });
      return;
    }

    nav._nscNavSig = sig;
    nav.innerHTML = "";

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
      if (btn.dataset) btn.dataset.channelId = ch.id;
      const unread = getChannelUnreadCount(ch.id);
      const navIconHtml = typeof sanitizeNavIconHtml === "function"
        ? (sanitizeNavIconHtml(ch.icon) || ICONS.layers)
        : (ch.icon || ICONS.layers);
      btn.innerHTML = `
        <span class="nsc-nav-left">${navIconHtml}<span>${escHtml(ch.name)}</span></span>
        ${unread > 0 ? `<span class="nsc-nav-badge">${unread}</span>` : ""}
      `;
      if ((ch.id === "sys-notice" || ch.id === "pm") && (state.unassignedMessageUnread || 0) > 0 && typeof unassignedMessageNotice === "function") {
        btn.title = unassignedMessageNotice();
      }
      btn._nscChannelItem = ch;
      btn.addEventListener("click", () => {
        const targetCh = btn._nscChannelItem || ch;
        if (typeof targetCh.onClick === "function") targetCh.onClick();
        else switchChannel(targetCh.id, isMessageChannelId(targetCh.id));
      });
      nav.appendChild(btn);
    });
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

  let _rightUserObserver = null;
  let _synthCardHydratedUid = "";
  let _synthCardHydratingUid = "";

  function disconnectRightUserObserver() {
    if (_rightUserObserver) {
      try { _rightUserObserver.disconnect(); } catch (_) {}
      _rightUserObserver = null;
    }
  }

  function ensureRightUserObserver(rightUserHost) {
    if (!rightUserHost || _rightUserObserver || typeof MutationObserver !== "function") return;
    _rightUserObserver = new MutationObserver(() => {
      if (!document.body.classList.contains("nsc-app-active")) return;
      if (!rightUserHost.isConnected) {
        disconnectRightUserObserver();
        return;
      }
      if (!rightUserHost.querySelector(".user-card")) {
        mountNativeWidgetsIntoApp();
      }
    });
    _rightUserObserver.observe(rightUserHost, { childList: true });
  }

  function readNativeSlideUserCardStats() {
    const out = {};
    const slideCard = typeof document !== "undefined" && typeof document.querySelector === "function"
      ? document.querySelector("#left-slide-panel .user-card, header .user-card")
      : null;
    if (!slideCard) return out;
    const uname = slideCard.querySelector(".Username");
    if (uname && uname.textContent.trim()) out.name = uname.textContent.trim();
    const statLinks = slideCard.querySelectorAll(".user-stat a");
    for (const a of statLinks) {
      const href = a.getAttribute("href") || "";
      const txt = (a.textContent || "").replace(/\s+/g, " ").trim();
      const numMatch = txt.match(/(\d+)\s*$/);
      const lvMatch = txt.match(/Lv\.?\s*\d+/i);
      if (href.includes("/progress") && lvMatch) out.level = lvMatch[0].replace(/^Lv\.?\s*/i, "Lv ");
      else if (href.includes("/credit") && numMatch) out.legs = numMatch[1];
      else if (href.includes("/stardust") && numMatch) out.stars = numMatch[1];
      else if (href.includes("#discussions") && numMatch) out.posts = numMatch[1];
      else if (href.includes("#comments") && numMatch) out.comments = numMatch[1];
      else if (href.includes("/fans") && numMatch) out.fans = numMatch[1];
      else if (href.includes("#collections") && numMatch) out.collections = numMatch[1];
    }
    return out;
  }

  function hydrateSyntheticRightUserCard(rightUserHost, uidStr) {
    if (!rightUserHost || !uidStr) return;
    if (!state.collectionsLoaded && typeof ensureCollectionsLoaded === "function") {
      ensureCollectionsLoaded(false)
        .then(() => {
          if (String(state.currentUserId || "") !== uidStr) return;
          if (!document.body.classList.contains("nsc-app-active")) return;
          if (rightUserHost.querySelector(".user-card:not(.nsc-synth-user-card)")) return;
          if (typeof renderFallbackRightUserCard === "function" && state.collectionsLoaded && state.collectedSet) {
            renderFallbackRightUserCard(rightUserHost, { uid: uidStr, collections: String(state.collectedSet.size) });
          }
        })
        .catch(() => {});
    }
    if (_synthCardHydratedUid === uidStr || _synthCardHydratingUid === uidStr) return;
    if (typeof fetchUserProfile !== "function") return;
    _synthCardHydratingUid = uidStr;
    fetchUserProfile(uidStr, state.currentUser || "", { forceRefresh: false })
      .then((info) => {
        if (_synthCardHydratingUid === uidStr) _synthCardHydratingUid = "";
        if (!info || String(state.currentUserId || "") !== uidStr) return;
        _synthCardHydratedUid = uidStr;
        if (!document.body.classList.contains("nsc-app-active")) return;
        if (rightUserHost.querySelector(".user-card:not(.nsc-synth-user-card)")) return;
        if (typeof renderFallbackRightUserCard === "function") {
          const slideStats = readNativeSlideUserCardStats();
          renderFallbackRightUserCard(rightUserHost, {
            ...slideStats,
            ...info,
            collections: info.collections || slideStats.collections || (state.collectedSet && (state.collectionsLoaded || state.collectedSet.size > 0) ? String(state.collectedSet.size) : ""),
          });
        }
      })
      .catch(() => {
        if (_synthCardHydratingUid === uidStr) _synthCardHydratingUid = "";
      });
  }

  const _revealedRightSpoilerKeys = new Set();
  const _rightSpoilerState = {
    entries: new Map(),
    rafId: 0,
    lastFrameTs: 0,
    visBound: false,
    onVisChange: null,
    resizeBound: false,
    onResize: null,
    shellObs: null,
  };

  function getRightNickPrivacyMode() {
    const v = state.nickPrivacy;
    if (v === "name" || v === "2" || v === 2) return "name";
    if (v === true || v === "1" || v === 1 || v === "all") return "all";
    return "off";
  }

  function getRightSpoilerPalette() {
    const body = document.body;
    const nscTheme = String(body?.dataset?.nscTheme || "").trim();
    const isDusk = Boolean(body?.classList?.contains("nsc-theme-dusk") || nscTheme === "dusk");
    const isDark = !isDusk && (
      nscTheme === "dark" ||
      (nscTheme !== "light" && Boolean(body?.classList?.contains("dark-layout")))
    );
    if (isDark) {
      return [
        { core: "rgba(255, 255, 255, 0.86)", halo: "rgba(56, 189, 248, 0.42)", edge: "rgba(56, 189, 248, 0)" },
        { core: "rgba(254, 249, 195, 0.84)", halo: "rgba(251, 191, 36, 0.36)", edge: "rgba(251, 191, 36, 0)" },
      ];
    }
    if (isDusk) {
      return [
        { core: "rgba(255, 249, 230, 0.86)", halo: "rgba(234, 152, 46, 0.42)", edge: "rgba(234, 152, 46, 0)" },
        { core: "rgba(255, 255, 255, 0.84)", halo: "rgba(184, 98, 28, 0.34)", edge: "rgba(184, 98, 28, 0)" },
      ];
    }
    return [
      { core: "rgba(255, 255, 255, 0.88)", halo: "rgba(0, 122, 255, 0.34)", edge: "rgba(0, 122, 255, 0)" },
      { core: "rgba(255, 255, 255, 0.84)", halo: "rgba(99, 102, 241, 0.30)", edge: "rgba(99, 102, 241, 0)" },
    ];
  }

  function prefersReducedSpoilerMotion() {
    try {
      return Boolean(typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (_) {
      return false;
    }
  }

  function isRightSpoilerPaneVisible() {
    if (typeof document !== "undefined" && !document.body?.classList?.contains("nsc-app-active")) return false;
    const shell = typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-app-shell")
      : null;
    const winW = typeof window !== "undefined" && typeof window.innerWidth === "number" ? window.innerWidth : 0;
    if (winW > 0 && winW <= 860) {
      const rightPane = typeof document !== "undefined" && typeof document.getElementById === "function"
        ? document.getElementById("nsc-shell-right")
        : null;
      return Boolean(
        shell?.dataset?.mobileDrawer === "right" ||
        rightPane?.classList?.contains?.("is-drawer-open")
      );
    }
    if (state.paneCollapsed?.right) return false;
    if (shell?.classList?.contains?.("is-right-collapsed")) return false;
    return true;
  }

  function pauseRightSpoilerRaf() {
    if (_rightSpoilerState.rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(_rightSpoilerState.rafId);
    }
    _rightSpoilerState.rafId = 0;
    _rightSpoilerState.lastFrameTs = 0;
  }

  function stopRightSpoilerLoop() {
    pauseRightSpoilerRaf();
    if (_rightSpoilerState.visBound && _rightSpoilerState.onVisChange && typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", _rightSpoilerState.onVisChange);
      _rightSpoilerState.visBound = false;
      _rightSpoilerState.onVisChange = null;
    }
    if (_rightSpoilerState.resizeBound && _rightSpoilerState.onResize && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
      window.removeEventListener("resize", _rightSpoilerState.onResize);
      _rightSpoilerState.resizeBound = false;
      _rightSpoilerState.onResize = null;
    }
    if (_rightSpoilerState.shellObs) {
      try { _rightSpoilerState.shellObs.disconnect(); } catch (_) {}
      _rightSpoilerState.shellObs = null;
    }
  }

  function ensureRightSpoilerResumeListeners() {
    const syncVisibility = () => {
      if (!state.nickPrivacy || _rightSpoilerState.entries.size === 0 || !document.body?.classList?.contains("nsc-app-active")) {
        stopRightSpoilerLoop();
        return;
      }
      if (document.visibilityState === "hidden" || !isRightSpoilerPaneVisible()) {
        pauseRightSpoilerRaf();
      } else {
        startRightSpoilerLoop();
      }
    };
    if (!_rightSpoilerState.visBound && typeof document !== "undefined" && typeof document.addEventListener === "function") {
      _rightSpoilerState.onVisChange = syncVisibility;
      document.addEventListener("visibilitychange", _rightSpoilerState.onVisChange);
      _rightSpoilerState.visBound = true;
    }
    if (!_rightSpoilerState.resizeBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
      _rightSpoilerState.onResize = syncVisibility;
      window.addEventListener("resize", _rightSpoilerState.onResize, { passive: true });
      _rightSpoilerState.resizeBound = true;
    }
    if (!_rightSpoilerState.shellObs && typeof MutationObserver === "function" && typeof document !== "undefined" && typeof document.getElementById === "function") {
      const shell = document.getElementById("nsc-app-shell");
      if (shell) {
        try {
          const obs = new MutationObserver(syncVisibility);
          obs.observe(shell, { attributes: true, attributeFilter: ["data-mobile-drawer", "class"] });
          _rightSpoilerState.shellObs = obs;
        } catch (_) {}
      }
    }
  }

  function detachRightSpoilerEntry(el) {
    const entry = _rightSpoilerState.entries.get(el);
    if (!entry) return;
    if (entry.canvas && entry.canvas.parentNode) {
      entry.canvas.remove();
    }
    _rightSpoilerState.entries.delete(el);
    if (_rightSpoilerState.entries.size === 0) {
      stopRightSpoilerLoop();
    }
  }

  function clearAllRightSpoilerCanvases() {
    stopRightSpoilerLoop();
    for (const [el, entry] of Array.from(_rightSpoilerState.entries.entries())) {
      if (entry && entry.canvas && entry.canvas.parentNode) {
        entry.canvas.remove();
      }
      _rightSpoilerState.entries.delete(el);
    }
  }

  const NSC_SPOILER_PAD_X = 6;
  const NSC_SPOILER_PAD_Y = 5;

  function createSpoilerParticles(w, h) {
    const innerW = Math.max(24, w - NSC_SPOILER_PAD_X * 2);
    const innerH = Math.max(12, h - NSC_SPOILER_PAD_Y * 2);
    // Serene macOS firefly bokeh motes: 6-9 evenly spaced soft glowing fireflies instead of noisy dust
    const count = Math.max(6, Math.min(9, Math.round(innerW / 10) + 1));
    const particles = [];
    for (let i = 0; i < count; i++) {
      const slotX = ((i + 0.5) / count) * innerW;
      const jitterX = (Math.random() - 0.5) * (innerW / count) * 0.72;
      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 5.6;
      particles.push({
        x: NSC_SPOILER_PAD_X + Math.max(3, Math.min(innerW - 3, slotX + jitterX)),
        y: NSC_SPOILER_PAD_Y + 2 + Math.random() * Math.max(6, innerH - 4),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.65,
        r: 0.9 + Math.random() * 0.45,
        haloR: 3.8 + Math.random() * 2.8,
        phase: (i / count) * Math.PI * 2 + Math.random() * 1.1,
        freq: 0.0017 + Math.random() * 0.0018,
        colorIdx: i % 2,
        baseAlpha: 0.40 + Math.random() * 0.26,
        bvx: 0,
        bvy: 0,
      });
    }
    return particles;
  }

  function measureSpoilerBox(el) {
    let w = Number(el.offsetWidth) || 0;
    let h = Number(el.offsetHeight) || 0;
    if ((w <= 0 || h <= 0) && typeof el.getBoundingClientRect === "function") {
      const r = el.getBoundingClientRect();
      if (r) {
        if (w <= 0) w = Number(r.width) || 0;
        if (h <= 0) h = Number(r.height) || 0;
      }
    }
    if (w <= 0) w = Math.max(26, String(el.textContent || "").trim().length * 7.5 + 4);
    if (h <= 0) h = 15;
    return { w: Math.ceil(w) + NSC_SPOILER_PAD_X * 2, h: Math.ceil(h) + NSC_SPOILER_PAD_Y * 2 };
  }

  function ensureRightSpoilerCanvas(el) {
    if (!el || !el.isConnected) return null;
    let entry = _rightSpoilerState.entries.get(el);
    const { w, h } = measureSpoilerBox(el);
    const dpr = Math.min(Number(typeof window !== "undefined" ? window.devicePixelRatio : 1) || 1, 2);
    if (!entry || !entry.canvas || entry.canvas.parentNode !== el) {
      el.querySelectorAll?.(":scope > .nsc-spoiler-canvas").forEach((c) => c.remove());
      const canvas = document.createElement("canvas");
      canvas.className = "nsc-spoiler-canvas";
      canvas.setAttribute("aria-hidden", "true");
      let ctx2d = null;
      try {
        ctx2d = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
      } catch (_) {
        ctx2d = null;
      }
      el.appendChild(canvas);
      entry = {
        el,
        canvas,
        ctx2d,
        w: 0,
        h: 0,
        dpr,
        particles: [],
        disperseStart: 0,
        disperseMs: 440,
        lastMeasureTs: 0,
      };
      _rightSpoilerState.entries.set(el, entry);
    }
    entry.lastMeasureTs = typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
    if (Math.abs(entry.w - w) > 2 || Math.abs(entry.h - h) > 2 || entry.dpr !== dpr || entry.particles.length === 0) {
      entry.w = w;
      entry.h = h;
      entry.dpr = dpr;
      entry.canvas.width = Math.max(1, Math.round(w * dpr));
      entry.canvas.height = Math.max(1, Math.round(h * dpr));
      entry.particles = createSpoilerParticles(w, h);
    }
    return entry;
  }

  function drawRightSpoilerFrame(now, dtSec) {
    const palette = getRightSpoilerPalette();
    let activeCount = 0;
    for (const [el, entry] of Array.from(_rightSpoilerState.entries.entries())) {
      if (!el || el.isConnected === false || !entry.canvas || entry.canvas.parentNode !== el) {
        detachRightSpoilerEntry(el);
        continue;
      }
      const isDispersing = entry.disperseStart > 0;
      if (!isDispersing && !el.classList.contains("is-spoiler-masked")) {
        detachRightSpoilerEntry(el);
        continue;
      }
      if (!isDispersing && (!entry.lastMeasureTs || Math.abs(now - entry.lastMeasureTs) >= 500)) {
        entry.lastMeasureTs = now;
        const box = measureSpoilerBox(el);
        if (Math.abs(box.w - entry.w) > 4 || Math.abs(box.h - entry.h) > 3) {
          entry.w = box.w;
          entry.h = box.h;
          entry.canvas.width = Math.max(1, Math.round(box.w * entry.dpr));
          entry.canvas.height = Math.max(1, Math.round(box.h * entry.dpr));
          entry.particles = createSpoilerParticles(box.w, box.h);
        }
      }
      let disperseProgress = 0;
      if (isDispersing) {
        disperseProgress = Math.min(1, Math.max(0, (now - entry.disperseStart) / entry.disperseMs));
        if (disperseProgress >= 1) {
          el.classList.remove("is-spoiler-masked", "is-spoiler-dispersing");
          el.classList.add("is-spoiler-revealed");
          detachRightSpoilerEntry(el);
          continue;
        }
      }
      activeCount++;
      const ctx2d = entry.ctx2d;
      if (!ctx2d) continue;
      ctx2d.save();
      ctx2d.setTransform(entry.dpr, 0, 0, entry.dpr, 0, 0);
      ctx2d.clearRect(0, 0, entry.w, entry.h);
      const fadeMul = isDispersing ? Math.pow(1 - disperseProgress, 1.55) : 1;
      const radiusMul = isDispersing ? (1 - disperseProgress * 0.35) : 1;
      const drag = isDispersing ? Math.max(0.18, 1 - disperseProgress * 0.72) : 1;
      for (let i = 0; i < entry.particles.length; i++) {
        const p = entry.particles[i];
        if (dtSec > 0) {
          if (isDispersing) {
            p.x += p.bvx * drag * dtSec;
            p.y += p.bvy * drag * dtSec;
          } else {
            const curl = Math.sin(now * 0.0014 + p.phase) * 3.2;
            p.x += (p.vx + curl) * dtSec;
            p.y += (p.vy + Math.cos(now * 0.0012 + p.phase) * 2.4) * dtSec;
            const minX = NSC_SPOILER_PAD_X;
            const maxX = Math.max(minX + 4, entry.w - NSC_SPOILER_PAD_X);
            const minY = NSC_SPOILER_PAD_Y;
            const maxY = Math.max(minY + 4, entry.h - NSC_SPOILER_PAD_Y);
            if (p.x < minX) p.x += (maxX - minX);
            else if (p.x > maxX) p.x -= (maxX - minX);
            if (p.y < minY) p.y += (maxY - minY);
            else if (p.y > maxY) p.y -= (maxY - minY);
          }
        }
        const breath = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(now * p.freq + p.phase));
        const alpha = Math.max(0, Math.min(1, p.baseAlpha * breath * fadeMul));
        if (alpha <= 0.03) continue;
        const tone = palette[p.colorIdx] || palette[0];
        const haloR = Math.max(1.8, (p.haloR || 4.5) * radiusMul * (0.85 + 0.25 * breath));
        const coreR = Math.max(0.45, p.r * radiusMul);
        if (typeof ctx2d.createRadialGradient === "function") {
          const grad = ctx2d.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
          grad.addColorStop(0, tone.core);
          grad.addColorStop(0.32, tone.halo);
          grad.addColorStop(1, tone.edge);
          ctx2d.globalAlpha = alpha;
          ctx2d.fillStyle = grad;
          ctx2d.beginPath();
          ctx2d.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx2d.fill();
        }
        ctx2d.globalAlpha = Math.min(0.85, alpha * 0.92);
        ctx2d.fillStyle = tone.core;
        ctx2d.beginPath();
        ctx2d.arc(p.x, p.y, coreR, 0, Math.PI * 2);
        ctx2d.fill();
      }
      ctx2d.restore();
    }
    return activeCount;
  }

  function startRightSpoilerLoop() {
    if (_rightSpoilerState.entries.size === 0) {
      stopRightSpoilerLoop();
      return;
    }
    if (!isRightSpoilerPaneVisible()) {
      pauseRightSpoilerRaf();
      if (!prefersReducedSpoilerMotion() && typeof requestAnimationFrame === "function") {
        ensureRightSpoilerResumeListeners();
      }
      return;
    }
    const now0 = typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
    drawRightSpoilerFrame(now0, 0);
    if (prefersReducedSpoilerMotion() || typeof requestAnimationFrame !== "function") {
      // Static 1-frame starfield rendered; no continuous animation under reduced motion
      return;
    }
    ensureRightSpoilerResumeListeners();
    if (_rightSpoilerState.rafId) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    const tick = (ts) => {
      _rightSpoilerState.rafId = 0;
      if (!state.nickPrivacy || !document.body?.classList?.contains("nsc-app-active") || document.visibilityState === "hidden" || !isRightSpoilerPaneVisible()) {
        _rightSpoilerState.lastFrameTs = 0;
        return;
      }
      const prevTs = _rightSpoilerState.lastFrameTs;
      const elapsed = prevTs > 0 ? ts - prevTs : 33;
      if (prevTs > 0 && elapsed < 30) {
        _rightSpoilerState.rafId = requestAnimationFrame(tick);
        return;
      }
      _rightSpoilerState.lastFrameTs = ts;
      const dtSec = Math.min(0.08, Math.max(0.008, elapsed / 1000));
      const remaining = drawRightSpoilerFrame(ts, dtSec);
      if (remaining > 0) {
        _rightSpoilerState.rafId = requestAnimationFrame(tick);
      } else {
        stopRightSpoilerLoop();
      }
    };
    _rightSpoilerState.rafId = requestAnimationFrame(tick);
  }

  function revealRightSpoilerTarget(el, clickEvent = null) {
    if (!el || !el.classList) return;
    const key = String(el.dataset?.nscSpoilerKey || "").trim();
    if (key) _revealedRightSpoilerKeys.add(key);
    el.removeAttribute?.("data-nsc-spoiler-masked");
    const entry = _rightSpoilerState.entries.get(el);
    if (!entry || !entry.ctx2d || prefersReducedSpoilerMotion() || typeof requestAnimationFrame !== "function") {
      el.classList.remove("is-spoiler-masked", "is-spoiler-dispersing");
      el.classList.add("is-spoiler-revealed");
      detachRightSpoilerEntry(el);
      return;
    }
    let ox = entry.w * 0.5;
    let oy = entry.h * 0.5;
    if (clickEvent && typeof clickEvent.clientX === "number" && typeof el.getBoundingClientRect === "function") {
      const r = el.getBoundingClientRect();
      if (r && r.width > 0 && r.height > 0) {
        ox = Math.max(0, Math.min(entry.w, clickEvent.clientX - r.left + NSC_SPOILER_PAD_X));
        oy = Math.max(0, Math.min(entry.h, clickEvent.clientY - r.top + NSC_SPOILER_PAD_Y));
      }
    }
    for (const p of entry.particles) {
      const dx = p.x - ox + (Math.random() - 0.5) * 6;
      const dy = p.y - oy + (Math.random() - 0.5) * 6;
      const dist = Math.hypot(dx, dy) || 1;
      const burst = 34 + Math.random() * 58;
      p.bvx = (dx / dist) * burst + (Math.random() - 0.5) * 18;
      p.bvy = (dy / dist) * burst - (4 + Math.random() * 14);
    }
    entry.disperseStart = typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
    el.classList.remove("is-spoiler-masked");
    el.classList.add("is-spoiler-dispersing");
    startRightSpoilerLoop();
  }

  function wrapUserCardStatValues(userCard, mode = "all") {
    if (!userCard || typeof userCard.querySelectorAll !== "function") return [];
    const targets = [];
    const nameEl = userCard.querySelector(".user-head .Username");
    if (nameEl) {
      nameEl.classList.add("nsc-spoiler-target");
      if (nameEl.dataset) nameEl.dataset.nscSpoilerKey = "username";
      targets.push(nameEl);
    }
    if (mode === "name") return targets;
    const notifyBadge = userCard.querySelector(".user-stat .notify-count");
    if (notifyBadge) {
      notifyBadge.classList.add("nsc-spoiler-target", "is-spoiler-badge");
      if (notifyBadge.dataset) notifyBadge.dataset.nscSpoilerKey = "notif";
      if (!notifyBadge.style || notifyBadge.style.display !== "none") {
        targets.push(notifyBadge);
      } else {
        notifyBadge.classList.remove("is-spoiler-masked", "is-spoiler-dispersing");
        notifyBadge.removeAttribute?.("data-nsc-spoiler-masked");
        detachRightSpoilerEntry(notifyBadge);
      }
    }
    const statLinks = userCard.querySelectorAll(".user-stat a");
    const valRe = /^(.*?)((?:Lv\.?\s*\d[\d,+]*|[\d,]+(?:\.\d+)?|--))\s*$/i;
    const findTrailingValueTextNode = (root) => {
      if (!root || !root.childNodes) return null;
      for (let i = root.childNodes.length - 1; i >= 0; i--) {
        const node = root.childNodes[i];
        if (!node) continue;
        if (node.nodeType === 3) {
          const raw = String(node.nodeValue || "");
          if (valRe.test(raw)) return node;
        } else if (node.nodeType === 1) {
          const tag = String(node.tagName || "").toUpperCase();
          if (tag === "SVG" || tag === "CANVAS" || node.classList?.contains("notify-count") || node.classList?.contains("nsc-spoiler-val")) {
            continue;
          }
          const hit = findTrailingValueTextNode(node);
          if (hit) return hit;
        }
      }
      return null;
    };
    let statIdx = 0;
    for (const a of statLinks) {
      statIdx++;
      const href = (typeof a.getAttribute === "function" ? a.getAttribute("href") : "") || "";
      const statKey = (a.dataset && a.dataset.nscStat) ||
        (href.includes("/notification") ? "notif" :
          href.includes("/progress") ? "level" :
          href.includes("/credit") ? "legs" :
          href.includes("/stardust") ? "stars" :
          href.includes("#discussions") ? "posts" :
          href.includes("#comments") ? "comments" :
          href.includes("/fans") ? "fans" :
          href.includes("#collections") ? "collections" : `stat-${statIdx}`);
      if (statKey === "notif") continue;
      let valEl = typeof a.querySelector === "function" ? a.querySelector("data.nsc-spoiler-val") : null;
      if (!valEl) {
        const txtNode = findTrailingValueTextNode(a);
        if (txtNode && txtNode.parentNode) {
          const raw = String(txtNode.nodeValue || "");
          const m = raw.match(valRe);
          if (m && m[2]) {
            const parent = txtNode.parentNode;
            if (m[1] && typeof document.createTextNode === "function") {
              parent.insertBefore(document.createTextNode(m[1]), txtNode);
            }
            valEl = document.createElement("data");
            valEl.className = "nsc-spoiler-val nsc-spoiler-target";
            valEl.textContent = m[2];
            if (valEl.dataset) valEl.dataset.nscSpoilerKey = statKey;
            parent.insertBefore(valEl, txtNode);
            parent.removeChild(txtNode);
          }
        }
      }
      if (valEl) {
        valEl.classList.add("nsc-spoiler-target");
        if (valEl.dataset) valEl.dataset.nscSpoilerKey = statKey;
        targets.push(valEl);
      }
    }
    return targets;
  }

  function unwrapUserCardStatValues(userCard, { keepUsername = false } = {}) {
    if (!userCard) return;
    const nameEl = keepUsername && typeof userCard.querySelector === "function"
      ? userCard.querySelector(".user-head .Username")
      : null;
    const toRemoveCanvases = typeof userCard.querySelectorAll === "function"
      ? userCard.querySelectorAll(".nsc-spoiler-canvas")
      : [];
    for (const c of toRemoveCanvases) {
      if (nameEl && c.parentNode === nameEl) continue;
      c.remove?.();
    }
    const valNodes = typeof userCard.querySelectorAll === "function"
      ? Array.from(userCard.querySelectorAll("data.nsc-spoiler-val"))
      : [];
    for (const valEl of valNodes) {
      detachRightSpoilerEntry(valEl);
      const parent = valEl.parentNode;
      if (parent && typeof document.createTextNode === "function") {
        const textNode = document.createTextNode(valEl.textContent || "");
        parent.insertBefore(textNode, valEl);
        parent.removeChild(valEl);
        if (typeof parent.normalize === "function") parent.normalize();
      }
    }
    const targetNodes = typeof userCard.querySelectorAll === "function"
      ? userCard.querySelectorAll(".nsc-spoiler-target")
      : [];
    for (const el of targetNodes) {
      if (nameEl && el === nameEl) continue;
      detachRightSpoilerEntry(el);
      el.classList?.remove("nsc-spoiler-target", "is-spoiler-masked", "is-spoiler-dispersing", "is-spoiler-revealed", "is-spoiler-badge");
      if (el.dataset) delete el.dataset.nscSpoilerKey;
      el.removeAttribute?.("data-nsc-spoiler-masked");
    }
  }

  function bindRightSpoilerClick(host) {
    if (!host || !host.dataset || host.dataset.nscSpoilerClickBound === "1" || typeof host.addEventListener !== "function") return;
    host.dataset.nscSpoilerClickBound = "1";
    host.addEventListener("click", (e) => {
      if (!state.nickPrivacy || !document.body?.classList?.contains("nsc-app-active")) return;
      const target = e.target && typeof e.target.closest === "function"
        ? e.target.closest(".nsc-spoiler-target.is-spoiler-masked")
        : null;
      if (!target || (typeof host.contains === "function" && !host.contains(target))) return;
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
      revealRightSpoilerTarget(target, e);
    }, true);
  }

  function syncRightNickPrivacyUi(rootEl = null) {
    const host = rootEl || document.getElementById("nsc-right-user");
    const mode = getRightNickPrivacyMode();
    const masked = mode !== "off";
    const nameOnly = mode === "name";
    if (host && host.classList) {
      host.classList.toggle("is-nick-privacy", masked);
      host.classList.toggle("is-nick-privacy-name-only", nameOnly);
      if (host.dataset) {
        if (masked) host.dataset.privacyMode = mode;
        else delete host.dataset.privacyMode;
      }
      bindRightSpoilerClick(host);
    }
    const btns = (host || document).querySelectorAll ? (host || document).querySelectorAll(".nsc-menu-privacy-btn") : [];
    const label = mode === "all"
      ? "隐藏用户名与账号数据（再点切换仅隐藏用户名；点击单条可刮开）"
      : mode === "name"
        ? "仅隐藏用户名（再点关闭隐私涂层；点击用户名可刮开）"
        : "开启隐私涂层（第1档：隐藏用户名与账号数据）";
    for (const btn of btns) {
      btn.classList.toggle("is-active", masked);
      btn.classList.toggle("is-name-only", nameOnly);
      if (btn.dataset) btn.dataset.privacyMode = mode;
      btn.setAttribute("aria-pressed", masked ? "true" : "false");
      btn.title = label;
      btn.setAttribute("aria-label", label);
      btn.innerHTML = masked ? (ICONS.eyeOff || ICONS.eye) : ICONS.eye;
    }
    const card = host && typeof host.querySelector === "function" ? host.querySelector(".user-card") : null;
    if (!card) {
      if (!masked) clearAllRightSpoilerCanvases();
      return;
    }
    if (!masked) {
      clearAllRightSpoilerCanvases();
      unwrapUserCardStatValues(card);
      return;
    }
    if (nameOnly) {
      unwrapUserCardStatValues(card, { keepUsername: true });
    }
    const targets = wrapUserCardStatValues(card, mode);
    let hasActiveSpoiler = false;
    for (const el of targets) {
      if (el.classList && el.classList.contains("is-spoiler-dispersing")) {
        hasActiveSpoiler = true;
        continue;
      }
      const key = String(el.dataset?.nscSpoilerKey || "");
      const alreadyRevealed = key && _revealedRightSpoilerKeys.has(key);
      if (alreadyRevealed) {
        el.classList.remove("is-spoiler-masked", "is-spoiler-dispersing");
        el.classList.add("is-spoiler-revealed");
        el.removeAttribute?.("data-nsc-spoiler-masked");
        detachRightSpoilerEntry(el);
      } else {
        el.classList.remove("is-spoiler-revealed", "is-spoiler-dispersing");
        el.classList.add("is-spoiler-masked");
        el.setAttribute?.("data-nsc-spoiler-masked", "1");
        ensureRightSpoilerCanvas(el);
        hasActiveSpoiler = true;
      }
    }
    if (hasActiveSpoiler) startRightSpoilerLoop();
    else stopRightSpoilerLoop();
  }

  function toggleRightNickPrivacy() {
    const cur = getRightNickPrivacyMode();
    let lsVal = "0";
    if (cur === "off") {
      state.nickPrivacy = "all";
      lsVal = "1";
    } else if (cur === "all") {
      state.nickPrivacy = "name";
      lsVal = "2";
    } else {
      state.nickPrivacy = false;
      lsVal = "0";
    }
    _revealedRightSpoilerKeys.clear();
    clearAllRightSpoilerCanvases();
    const host = document.getElementById("nsc-right-user");
    const dispersing = host && typeof host.querySelectorAll === "function"
      ? host.querySelectorAll(".is-spoiler-dispersing")
      : [];
    for (const el of dispersing) el.classList?.remove("is-spoiler-dispersing");
    if (typeof safeSetLs === "function") safeSetLs(LS.NICK_PRIVACY, lsVal);
    else try { localStorage.setItem(LS.NICK_PRIVACY, lsVal); } catch (_) {}
    syncRightNickPrivacyUi();
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("right-spoiler", () => {
      _synthCardHydratedUid = "";
      _synthCardHydratingUid = "";
      _revealedRightSpoilerKeys.clear();
      clearAllRightSpoilerCanvases();
    });
  }

  function ensureUserCardMenuButtons(userCard) {
    if (!userCard) return;
    const menuRow = userCard.querySelector(".user-head .menu > div");
    if (!menuRow) return;
    if (!menuRow.querySelector(".nsc-menu-mail-btn")) {
      const mailBtn = document.createElement("a");
      mailBtn.className = "nsc-menu-mail-btn";
      mailBtn.href = "https://seek.li/";
      mailBtn.target = "_blank";
      mailBtn.rel = "noopener noreferrer";
      mailBtn.title = "Seek.li 邮箱";
      mailBtn.setAttribute("aria-label", "Seek.li 邮箱");
      mailBtn.innerHTML = ICONS.pm;
      const signSpan = menuRow.querySelector('span[title="签到"]');
      if (signSpan) menuRow.insertBefore(mailBtn, signSpan);
      else menuRow.appendChild(mailBtn);
    }
    if (!menuRow.querySelector(".nsc-menu-privacy-btn")) {
      const privBtn = document.createElement("button");
      privBtn.type = "button";
      privBtn.className = "nsc-menu-privacy-btn";
      privBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleRightNickPrivacy();
      });
      const blockBtn = menuRow.querySelector(':scope > [title*="Block" i], :scope > [title*="临时显示"]');
      const signSpan = menuRow.querySelector('span[title="签到"]');
      if (blockBtn && blockBtn.parentNode === menuRow) {
        menuRow.insertBefore(privBtn, blockBtn.nextSibling);
      } else if (signSpan && signSpan.parentNode === menuRow) {
        menuRow.insertBefore(privBtn, signSpan);
      } else {
        menuRow.appendChild(privBtn);
      }
    }
    syncNativeUserCardExtendedLevel(userCard);
    syncRightNickPrivacyUi();
  }

  function syncNativeUserCardExtendedLevel(userCard) {
    if (!userCard || typeof resolveEffectiveLevel !== "function") return;
    if (userCard.classList && userCard.classList.contains("nsc-synth-user-card")) return;
    const lvLink = userCard.querySelector('.user-stat a[href*="/progress"]');
    const legLink = userCard.querySelector('.user-stat a[href*="/credit"]');
    if (!lvLink || !legLink) return;
    const legMatch = (legLink.textContent || "").match(/(\d[\d,]*)/);
    if (!legMatch) return;
    const legsNum = Number(legMatch[1].replace(/,/g, ""));
    const lvTextNodes = Array.from(lvLink.querySelectorAll("span"));
    const targetEl = lvTextNodes.find((sp) => /Lv\.?\s*\d+/i.test(sp.textContent || "")) || null;
    if (!targetEl) return;
    const origText = targetEl.dataset.nscOrigLv || targetEl.textContent || "";
    const eff = resolveEffectiveLevel(origText, legsNum);
    if (eff && eff.isExtended) {
      if (!targetEl.dataset.nscOrigLv) targetEl.dataset.nscOrigLv = origText;
      targetEl.textContent = origText.replace(/Lv\.?\s*\d+/i, eff.label);
      targetEl.title = eff.tooltip;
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
    let mountedUserCard = document.querySelector("#nsc-right-user .user-card:not(.nsc-synth-user-card)");
    if (!mountedUserCard && rightUserHost) {
      detectCurrentUser();
      const uidStr = state.currentUserId > 0 ? String(state.currentUserId) : "";
      if (uidStr && typeof renderFallbackRightUserCard === "function") {
        const cachedSnap = (typeof isSafeDictKey === "function" ? isSafeDictKey(uidStr) : true) && state.userCache && state.userCache[uidStr];
        const slideStats = readNativeSlideUserCardStats();
        mountedUserCard = renderFallbackRightUserCard(rightUserHost, {
          uid: uidStr,
          name: slideStats.name || (cachedSnap && cachedSnap.name) || state.currentUser || "",
          avatar: (cachedSnap && cachedSnap.avatar) || `/avatar/${uidStr}.png`,
          level: slideStats.level || (cachedSnap && cachedSnap.level) || "--",
          legs: slideStats.legs || (cachedSnap && cachedSnap.legs) || "--",
          stars: slideStats.stars || (cachedSnap && cachedSnap.stars) || "--",
          posts: slideStats.posts || (cachedSnap && cachedSnap.posts) || "--",
          comments: slideStats.comments || (cachedSnap && cachedSnap.comments) || "--",
          fans: slideStats.fans || (cachedSnap && cachedSnap.fans) || "--",
          collections: slideStats.collections || (state.collectedSet && (state.collectionsLoaded || state.collectedSet.size > 0) ? String(state.collectedSet.size) : ""),
        });
        hydrateSyntheticRightUserCard(rightUserHost, uidStr);
      } else if (!uidStr) {
        const hasExplicitSignIn = Boolean(document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]'));
        if (!hasExplicitSignIn && typeof ensureCurrentUserId === "function" && !_synthCardHydratingUid) {
          _synthCardHydratingUid = "pending";
          ensureCurrentUserId()
            .then((resolved) => {
              if (_synthCardHydratingUid === "pending") _synthCardHydratingUid = "";
              if (resolved && document.body.classList.contains("nsc-app-active")) {
                mountNativeWidgetsIntoApp();
                if (typeof checkAuthStateChange === "function") checkAuthStateChange();
                if (typeof fetchUnreadCounts === "function" && (!state.unreadLoaded && (typeof _lastUnreadTriggerAt !== "number" || Date.now() - _lastUnreadTriggerAt > 300))) {
                  fetchUnreadCounts();
                }
              }
            })
            .catch(() => {
              if (_synthCardHydratingUid === "pending") _synthCardHydratingUid = "";
            });
        }
      }
    }
    if (rightUserHost) ensureRightUserObserver(rightUserHost);
    const activeUserCard = mountedUserCard || document.querySelector("#nsc-right-user .user-card");
    if (activeUserCard) {
      bindUserCardStatLinks(activeUserCard);
      ensureUserCardMenuButtons(activeUserCard);
    } else if (rightUserHost && !state.currentUserId) {
      if (typeof renderUnloggedRightCard === "function") {
        renderUnloggedRightCard(rightUserHost);
      } else if (!rightUserHost.querySelector(".nsc-guest-card")) {
        const signInSrc = document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]');
        const regSrc = document.querySelector('#nsk-right-panel-container a[href*="register"], header a[href*="register"]');
        const rawSignInHref = (signInSrc && signInSrc.getAttribute("href")) || "/signIn.html";
        const rawRegHref = (regSrc && regSrc.getAttribute("href")) || "/register.html";
        const signInHref = (typeof safeUrl === "function" ? safeUrl(rawSignInHref, true) : rawSignInHref) || "/signIn.html";
        const regHref = (typeof safeUrl === "function" ? safeUrl(rawRegHref, true) : rawRegHref) || "/register.html";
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
          if (typeof safeSetLs === "function") safeSetLs(LS.THEME, nextMode);
          else try { localStorage.setItem(LS.THEME, nextMode); } catch (_) {}
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          syncThemeButtons();
          if (state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") {
            syncRightNickPrivacyUi();
          }
        }, 40);
      });
    }

    if ((state.themeMode && state.themeMode !== "auto") || (state.uiPresets && state.uiPresets.customTheme && state.uiPresets.customTheme.enabled)) {
      applyThemeMode(state.themeMode || "auto");
    } else {
      if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
      syncThemeButtons();
    }
    if (typeof applyPaneSkinsToDom === "function") applyPaneSkinsToDom();
    applyChatPrefsToDom();
    if (typeof state._syncOrbAppearance === "function") state._syncOrbAppearance();
    if (typeof renderRightTabs === "function") renderRightTabs();
    syncNotificationUserBadge();

    const syncPanelLink = (panelSelector, targetId, fallbackHref) => {
      const src = document.querySelector(panelSelector);
      const dst = document.getElementById(targetId);
      if (dst) {
        const rawHref = (src && src.getAttribute("href")) || fallbackHref;
        dst.href = (typeof safeUrl === "function" ? safeUrl(rawHref, true) : "") || fallbackHref;
      }
    };
    syncPanelLink('#nsk-right-panel-container a[href*="ruling"]', "nsc-nf-ruling", "/ruling");
    syncPanelLink('#nsk-right-panel-container a[href*="partner"], #nsk-right-panel-container a[href*="merchant"]', "nsc-nf-partner", "/categories/promotion");
    syncPanelLink('#nsk-right-panel-container a[href*="friend"], #nsk-right-panel-container a[href*="link"]', "nsc-nf-links", "/award");
    for (const a of document.querySelectorAll("#nsk-right-panel-container a")) {
      const txt = (a.textContent || "").trim();
      const rawHref = a.getAttribute("href") || "";
      const href = typeof safeUrl === "function" ? safeUrl(rawHref, true) : "";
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
      const hotKey = ["realtime", "daily", "weekly"].includes(state.hotTab) ? state.hotTab : "realtime";
      const hc = Object.prototype.hasOwnProperty.call(state.hotCache, hotKey) ? state.hotCache[hotKey] : null;
      const hotFresh = Boolean(hc && hc.fetchedAt && Date.now() - hc.fetchedAt < 5 * 60 * 1000);
      if (hc && hc.items && !rightHasContent) renderRightBody();
      if (!hotFresh) fetchHotPosts(hotKey, false);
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
    if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    if (typeof abortPmConversationFetch === "function") abortPmConversationFetch();
    if (typeof abortBatchLastSpeakQuery === "function") abortBatchLastSpeakQuery();
    if (typeof closeBatchRatePopover === "function") closeBatchRatePopover();
    if (typeof cancelFloorFlashTimer === "function") cancelFloorFlashTimer();
    if (typeof clearPendingBlockquoteMeasures === "function") clearPendingBlockquoteMeasures();
    if (typeof disconnectBadgeObserver === "function") disconnectBadgeObserver();
    if (typeof clearStardustPollTimers === "function") clearStardustPollTimers();

    if (typeof closeUserHubModal === "function") closeUserHubModal();
    else document.getElementById("nsc-hub-backdrop")?.classList?.remove?.("is-open");
    if (typeof closeUserSpaceModal === "function") closeUserSpaceModal();
    else document.getElementById("nsc-space-backdrop")?.classList?.remove?.("is-open");
    if (typeof closeUserProfileModal === "function") closeUserProfileModal();
    else document.getElementById("nsc-profile-backdrop")?.classList?.remove?.("is-open");
    if (typeof closeLightbox === "function") closeLightbox();
    else document.getElementById("nsc-lightbox")?.classList?.remove?.("is-open");

    const editBd = document.getElementById("nsc-edit-backdrop");
    if (editBd) {
      if (typeof editBd._nscCloseEdit === "function") editBd._nscCloseEdit();
      else {
        if (editBd.style) editBd.style.display = "none";
        editBd.classList?.remove?.("is-open");
      }
    }
    const niBd = document.getElementById("nsc-ni-backdrop");
    if (niBd) {
      if (typeof niBd._nscCloseNi === "function") niBd._nscCloseNi();
      else niBd.classList?.remove?.("is-open");
    }
    const baseBd = document.getElementById("nsc-base-backdrop");
    if (baseBd) {
      if (typeof baseBd._nscCloseBase === "function") baseBd._nscCloseBase();
      else baseBd.classList?.remove?.("is-open");
    }
    const jumpBd = document.getElementById("nsc-jump-backdrop");
    if (jumpBd) {
      if (typeof jumpBd._nscCloseJump === "function") jumpBd._nscCloseJump();
      else jumpBd.classList?.remove?.("is-open");
    }
    document.getElementById("nsc-app-sd-backdrop")?.classList?.remove?.("is-open");
    document.getElementById("nsc-app-vote-backdrop")?.classList?.remove?.("is-open");
    const mailBd = document.getElementById("nsc-mail-detail-backdrop");
    if (mailBd) {
      if (typeof mailBd._nscCloseModal === "function") mailBd._nscCloseModal();
      else mailBd.classList?.remove?.("is-open");
    }
    const agBd = document.getElementById("nsc-agent-backdrop");
    if (agBd) {
      if (typeof agBd._nscCloseModal === "function") agBd._nscCloseModal();
      else agBd.classList?.remove?.("is-open");
    }

    document.body.classList.remove("nsc-theme-dusk", "nsc-custom-theme-on", "nsc-head-collapsed", "nsc-mobile-kbd-open", "nsc-mobile-vv-locked");
    try {
      document.documentElement?.style?.removeProperty?.("--nsc-mobile-vh");
      document.documentElement?.style?.removeProperty?.("--nsc-mobile-vt");
    } catch (_) {}
    delete document.body.dataset.nscTheme;
    const ctStyle = document.getElementById("nsc-custom-theme-style");
    if (ctStyle) ctStyle.remove();
    if (typeof state._closeRestockStream === "function") state._closeRestockStream();
    else if (typeof window.nscCloseRestockStream === "function") window.nscCloseRestockStream();

    disconnectRightUserObserver();
    clearAllRightSpoilerCanvases();
    _revealedRightSpoilerKeys.clear();
    const rightUserHost = document.getElementById("nsc-right-user");
    if (rightUserHost && rightUserHost.classList) {
      rightUserHost.classList.remove("is-nick-privacy", "is-nick-privacy-name-only");
      if (rightUserHost.dataset) delete rightUserHost.dataset.privacyMode;
    }
    document.querySelectorAll("#nsc-right-user .nsc-synth-user-card").forEach((el) => el.remove());

    const rightPanel = document.getElementById("nsk-right-panel-container");
    const userCard = document.querySelector("#nsc-right-user .user-card:not(.nsc-synth-user-card)");
    if (userCard) {
      unwrapUserCardStatValues(userCard);
      userCard.querySelectorAll(".nsc-menu-mail-btn, .nsc-menu-privacy-btn").forEach((el) => el.remove());
      userCard.querySelectorAll('[data-nsc-orig-lv]').forEach((el) => {
        el.textContent = el.dataset.nscOrigLv;
        delete el.dataset.nscOrigLv;
        el.removeAttribute("title");
      });
    }
    if (rightPanel && userCard) {
      const legacyThemeBtn = userCard.querySelector('a[title="切换主题模式"][data-nsc-theme-fixed="1"]');
      if (legacyThemeBtn) {
        legacyThemeBtn.removeAttribute("data-nsc-theme-fixed");
        legacyThemeBtn.innerHTML = "";
      }
      rightPanel.insertBefore(userCard, rightPanel.firstChild);
    }
    if (rightPanel) {
      rightPanel.querySelectorAll(".nsc-menu-mail-btn, .nsc-menu-privacy-btn").forEach((el) => el.remove());
    }

    if (typeof destroyTopicVirtualList === "function") destroyTopicVirtualList();
    const npBd = document.getElementById("nsc-newpost-backdrop");
    if (npBd) {
      if (typeof npBd._nscCloseNp === "function") npBd._nscCloseNp();
      else npBd.classList?.remove?.("is-open");
    }

    const commentContainer = document.querySelector("#nsk-frame .comment-container");
    const nativeEditor = document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor), #nsc-np-editor-host .md-editor:not(.nsc-unified-editor)");
    if (nativeEditor) {
      if (typeof cleanupNativeEditor === "function") cleanupNativeEditor(nativeEditor);
      if (commentContainer) {
        const submitBtn = nativeEditor.querySelector("button.submit.btn");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "发布评论";
        }
        nativeEditor.hidden = false;
        nativeEditor.classList.remove("is-nsc-hidden");
        nativeEditor.style.display = "block";
        commentContainer.appendChild(nativeEditor);
      }
    }
    document.querySelectorAll("#nsk-frame .md-editor:not(.nsc-unified-editor)").forEach((ed) => {
      if (typeof cleanupNativeEditor === "function") cleanupNativeEditor(ed);
    });
  }

  let _tempNativeSwitchHooked = false;
  function ensureTempNativeModeSwitchHook() {
    if (_tempNativeSwitchHooked) return;
    _tempNativeSwitchHooked = true;
    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("#nsc-mode-switch-btn") : null;
      if (!btn) return;
      try {
        if (sessionStorage.getItem(LS.TEMP_NATIVE_PID) && isPostPath(location.pathname)) {
          sessionStorage.removeItem(LS.TEMP_NATIVE_PID);
          if (state.enabled) state.enabled = false;
        }
      } catch (_) {}
    }, true);
  }

  function resolveChannelIdFromPath(pathname) {
    if (typeof CHANNELS === "undefined" || !Array.isArray(CHANNELS)) return null;
    const clean = String(pathname || "/").replace(/\/+$/, "") || "/";
    if (/^\/page-\d+$/.test(clean)) return "home";
    const hit = CHANNELS.find((c) => !c.path.startsWith("__") && c.path === clean);
    return hit ? hit.id : null;
  }

  function toggleAppMode(enable) {
    ensureTempNativeModeSwitchHook();
    let isTempNativePost = false;
    try {
      if (!isPostPath(location.pathname)) {
        sessionStorage.removeItem(LS.TEMP_NATIVE_PID);
      }
      isTempNativePost = Boolean(sessionStorage.getItem(LS.TEMP_NATIVE_PID) && isPostPath(location.pathname));
    } catch (_) {}
    const canShowApp = enable && isForumBrowseRoute() && !isTempNativePost;
    const wasActive = document.body.classList.contains("nsc-app-active");
    document.body.classList.toggle("nsc-app-active", canShowApp);
    document.documentElement.classList.remove("nsc-prehide");
    if (typeof syncHeadCollapseUi === "function") syncHeadCollapseUi();

    if (canShowApp) {
      try {
        window.scrollTo(0, 0);
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      } catch (_) {}
      const firstInit = !state.shellBuilt;
      if (firstInit) state.nativeDomPath = location.pathname;
      buildShellIfNeeded();
      detectCurrentUser();
      if (typeof hydrateReadMapFromIdb === "function") {
        Promise.resolve(hydrateReadMapFromIdb()).then(() => {
          if (state._readMapLastHydrateMerged !== false && document.body.classList.contains("nsc-app-active") && (state.activeChannel === "history" || state.readFilterMode === "read" || state.channelData[state.activeChannel])) {
            renderTopicList();
          }
        }).catch(() => {});
      }
      mountNativeWidgetsIntoApp();
      startUnreadPoller();
      const routeChannel = resolveChannelIdFromPath(location.pathname);
      if (firstInit || !wasActive) {
        switchChannel(routeChannel || "home", false);
        if (state.currentUserId > 0) {
          fetchUnreadCounts();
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
      } else if (routeChannel && routeChannel !== state.activeChannel) {
        switchChannel(routeChannel, false);
      }

      const domPath = state.nativeDomPath || location.pathname;
      if (isPostPath(domPath)) {
        const pid = getPostIdFromPath(domPath);
        state.nativePostId = pid;
        if (!state.activePmPeer && (!state.currentPostId || (firstInit && state.currentPostId === pid))) {
          renderPostDocument(document, domPath, true);
        } else if (state.currentPostId === pid) {
          if (typeof refreshNativeFloorCountsIfNeeded === "function") refreshNativeFloorCountsIfNeeded();
          if (!wasActive && state.currentRoom && !state.activePmPeer && typeof enrichVisibleMemberBadges === "function") {
            enrichVisibleMemberBadges();
          }
        }
      } else if (!wasActive && state.currentRoom && !state.activePmPeer && typeof enrichVisibleMemberBadges === "function") {
        enrichVisibleMemberBadges();
      }
    } else {
      restoreNativeWidgets();
    }
  }

  const HOME_SWR_KEY = LS.HOME_SWR;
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
      const obj = typeof safeJsonParse === "function" ? safeJsonParse(raw, null) : JSON.parse(raw);
      if (obj && Array.isArray(obj.items) && obj.items.length > 0) return obj;
    } catch (_) {}
    return null;
  }

  function isMessageChannelId(chId) {
    return ["at-me", "reply-me", "pm", "sys-notice"].includes(String(chId || ""));
  }

  function syncListSearchHeaderUi() {
    const chId = state.activeChannel;
    const isMsg = isMessageChannelId(chId);
    const modeSw = document.getElementById("nsc-list-mode-switch");
    const subEl = document.getElementById("nsc-channel-sub");
    const inp = document.getElementById("nsc-feed-search");
    if (modeSw) {
      modeSw.style.display = isMsg ? "none" : "";
      const curMode = state.listSearchMode === "user" ? "user" : "post";
      modeSw.querySelectorAll("[data-lmode]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.lmode === curMode);
      });
    }
    if (subEl) {
      subEl.style.display = isMsg ? "" : "none";
    }
    if (inp) {
      syncListSearchScopeUi(inp);
      if (isMsg) {
        inp.placeholder = "过滤当前消息标题或发信人...";
      } else if (state.listSearchMode === "user") {
        inp.placeholder = "搜用户名或 UID（回车查全站用户）...";
      } else {
        const chObj = CHANNELS.find((c) => c.id === chId);
        const effScope = typeof resolveSearchScope === "function" ? resolveSearchScope(chId, state.searchScope) : "all";
        inp.placeholder = effScope === "all"
          ? "过滤列表，回车搜全站帖子..."
          : `过滤「${(chObj && chObj.name) || chId}」，回车搜本版...`;
      }
    }
  }

  function syncListSearchScopeUi(input) {
    const wrap = input.parentElement;
    if (!wrap) return;
    let group = wrap.querySelector(".nsc-list-search-scope");
    if (!group) {
      group = document.createElement("div");
      group.className = "nsc-ns-switch nsc-list-search-scope";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", "帖子搜索作用域");
      for (const [scope, label] of [["board", "本版"], ["all", "全站"]]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nsc-ns-switch-item";
        btn.style.paddingInline = "5px";
        btn.textContent = label;
        btn.addEventListener("click", () => {
          if (state.searchScope === scope) return;
          const active = getListSearchSession(input.value, "post");
          state.searchScope = scope;
          syncListSearchHeaderUi();
          if (active) triggerListRemoteSearch(input.value, "post");
          else applyListSearchInput(input.value, { resetScroll: true });
        });
        group.appendChild(btn);
      }
      wrap.insertBefore(group, input);
    }
    const showScope = state.listSearchMode !== "user" && resolveSearchScope(state.activeChannel) !== "all";
    group.style.display = showScope ? "" : "none";
    group.style.marginInlineEnd = "5px";
    input.style.minWidth = "0";
    Array.from(group.children).forEach((btn, i) => {
      const selected = (state.searchScope === "all") === (i === 1);
      btn.classList.toggle("is-active", selected);
      btn.setAttribute("aria-pressed", String(selected));
    });
  }

  function bindListSearchHistory(input) {
    const bar = document.getElementById("nsc-search-history-bar");
    const wrap = input.parentElement;
    if (!bar || !wrap || bar.dataset.bound) return;
    bar.dataset.bound = "1";
    bar.tabIndex = -1;
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "最近搜索");
    const inGroup = (node) => node && (wrap.contains(node) || bar.contains(node));
    const open = () => {
      bar.dataset.engaged = "1";
      renderSearchHistoryBar();
    };
    const close = () => {
      delete bar.dataset.engaged;
      renderSearchHistoryBar();
    };
    input.setAttribute("aria-controls", bar.id);
    input.addEventListener("focus", () => {
      if (bar.dataset.suppressFocusOpen === "1") {
        delete bar.dataset.suppressFocusOpen;
        return;
      }
      open();
    });
    input.addEventListener("click", open);
    for (const el of [wrap, bar]) {
      el.addEventListener("focusout", (e) => {
        if (!inGroup(e.relatedTarget)) close();
      });
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || e.isComposing || !bar.classList.contains("is-open")) return;
        e.preventDefault();
        input.focus({ preventScroll: true });
        close();
      });
      // Keep native click/Tab behavior; Safari doesn't focus clicked buttons by default.
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        const target = e.target.closest("button") || (el === bar ? bar : null);
        target?.focus({ preventScroll: true });
      });
    }
    renderSearchHistoryBar();
  }

  function renderSearchHistoryBar() {
    const bar = document.getElementById("nsc-search-history-bar");
    if (!bar) return;
    const input = document.getElementById("nsc-feed-search");
    const shouldOpen = !isMessageChannelId(state.activeChannel) && bar.dataset.engaged === "1";
    if (!shouldOpen) {
      bar.classList.toggle("is-open", false);
      return;
    }

    const entries = getSearchHistory();
    const signature = JSON.stringify(entries.map(({ q, kind, scope }) => [q, kind, scope]));
    if (bar._nscHistorySignature === signature) {
      bar.classList.toggle("is-open", entries.length > 0);
      return;
    }
    bar._nscHistorySignature = signature;
    const oldButtons = Array.from(bar.querySelectorAll("button"));
    const focused = document.activeElement;
    const focusIndex = oldButtons.indexOf(focused);
    const oldScroll = bar.querySelector(".nsc-search-hist-chips")?.scrollLeft || 0;
    // Transfer focus before removing its node, so focusout does not close the panel.
    if (focusIndex !== -1) input?.focus({ preventScroll: true });
    bar.replaceChildren();
    bar.classList.toggle("is-open", entries.length > 0);
    if (!entries.length) return;

    const makeButton = (className, key, name, click) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.dataset.historyAction = key;
      button.title = name;
      button.setAttribute("aria-label", name);
      button.addEventListener("click", click);
      return button;
    };

    const chips = document.createElement("div");
    chips.className = "nsc-search-hist-chips";
    for (const entry of entries) {
      const key = searchHistoryKey(entry.q, entry.kind);
      const wrap = document.createElement("div");
      wrap.className = "nsc-search-hist-chip-wrap";
      const tag = entry.kind === "user" ? "用户" : CHANNELS.find((c) => c.id === entry.scope)?.name || "全站";
      const chip = makeButton("nsc-search-hist-chip", `search:${key}`, `搜索「${entry.q}」（${tag}）`, () => {
        if (entry.kind === "post" && entry.scope !== "all" && entry.scope !== state.activeChannel) {
          switchChannel(entry.scope);
        }
        state.listSearchMode = entry.kind;
        if (entry.kind === "post") state.searchScope = entry.scope === "all" ? "all" : "board";
        if (input) {
          input.value = entry.q;
          input.focus({ preventScroll: true });
        }
        delete bar.dataset.engaged;
        syncListSearchHeaderUi();
        renderSearchHistoryBar();
        triggerListRemoteSearch(entry.q, entry.kind);
      });
      chip.textContent = entry.q;
      const del = makeButton("nsc-search-hist-act", `delete:${key}`, `删除「${entry.q}」`, () => {
        removeSearchHistoryEntry(entry.q, entry.kind);
        renderSearchHistoryBar();
      });
      del.innerHTML = typeof ICONS !== "undefined" && ICONS.close ? ICONS.close : "✕";
      del.setAttribute("aria-label", `删除历史：${entry.q}`);
      wrap.append(chip, del);
      chips.appendChild(wrap);
    }
    bar.appendChild(chips);
    const foot = document.createElement("div");
    foot.className = "nsc-search-hist-foot";
    const clearAllBtn = makeButton("nsc-search-hist-clear", "clear-all", "清空搜索历史", () => {
      clearSearchHistory();
      delete bar.dataset.engaged;
      bar._nscHistorySignature = "[]";
      bar.replaceChildren();
      bar.classList.toggle("is-open", false);
      if (input) {
        bar.dataset.suppressFocusOpen = "1";
        input.focus({ preventScroll: true });
        delete bar.dataset.suppressFocusOpen;
      }
    });
    clearAllBtn.id = "nsc-search-hist-clear-all";
    clearAllBtn.textContent = "清空";
    foot.appendChild(clearAllBtn);
    bar.appendChild(foot);
    chips.scrollLeft = oldScroll;
    if (focusIndex !== -1) {
      const buttons = Array.from(bar.querySelectorAll("button"));
      const next = buttons.find((btn) => btn.dataset.historyAction === focused.dataset.historyAction)
        || buttons[Math.min(focusIndex, buttons.length - 1)];
      // Scroll only the chips, never the results list or its containing pane.
      if (next && chips.contains(next)) {
        const bounds = next.getBoundingClientRect();
        const viewport = chips.getBoundingClientRect();
        if (bounds.left < viewport.left) chips.scrollLeft += bounds.left - viewport.left;
        else if (bounds.right > viewport.right) chips.scrollLeft += bounds.right - viewport.right;
      }
      next?.focus({ preventScroll: true });
    }
  }

  function getListSearchSession(query = state.searchKeyword, kind = state.listSearchMode) {
    const sess = state.searchSession;
    if (!sess?.active || isMessageChannelId(state.activeChannel) || sess.kind !== kind) return null;
    return normalizeSearchQuery(query, kind).toLowerCase() === sess.query.toLowerCase() ? sess : null;
  }

  function invalidateListSearchSession(rawQuery) {
    if (state.searchSession?.active && !getListSearchSession(rawQuery)) getSearchDispatcher().resetSession();
  }

  function applyListSearchInput(rawQuery, { resetScroll = false } = {}) {
    const kind = isMessageChannelId(state.activeChannel) ? "post" : state.listSearchMode;
    const keyword = normalizeSearchQuery(rawQuery, kind).toLowerCase();
    invalidateListSearchSession(rawQuery);
    resetScroll ||= keyword !== state.searchKeyword;
    state.searchKeyword = keyword;
    renderSearchHistoryBar();
    renderListToolbar();
    renderTopicList({ resetScroll });
  }

  async function triggerListRemoteSearch(rawQuery, kind = state.listSearchMode, page = 1) {
    const effKind = kind === "user" ? "user" : "post";
    const cleanQ = normalizeSearchQuery(rawQuery, effKind);
    if (!cleanQ || isMessageChannelId(state.activeChannel)) return;
    const sd = getSearchDispatcher();
    const sortBy = state.sortMode === "post" ? "post" : "reply";
    const previous = getListSearchSession(undefined, effKind);
    if (page > 1 && (!previous || effKind !== "post")) return;
    const scope = page > 1 ? previous.scope : sd.resolveScope(state.activeChannel, state.searchScope);
    let resetScroll = false;
    if (page === 1) {
      const input = document.getElementById("nsc-feed-search");
      input?._nscCancelDebounce?.();
      const histBar = document.getElementById("nsc-search-history-bar");
      if (histBar) delete histBar.dataset.engaged;
      renderSearchHistoryBar();
      state.searchKeyword = cleanQ.toLowerCase();
      document.getElementById("nsc-feed-search-clear")?.classList.add("is-visible");
      resetScroll = !previous || previous.query.toLowerCase() !== state.searchKeyword ||
        (effKind === "post" && (previous.scope !== scope || previous.sortBy !== sortBy));
    }
    const onUpdate = (sess) => {
      if (page > 1 && sess.loading && updatePostSearchFooter(sess)) return;
      renderSearchHistoryBar();
      renderListToolbar();
      renderTopicList({ resetScroll });
      resetScroll = false;
    };
    if (effKind === "user") {
      await sd.searchUsersRemote({ query: cleanQ, onUpdate });
    } else {
      await sd.searchPostsRemote({
        query: cleanQ,
        scope,
        page,
        sortBy: page > 1 ? previous.sortBy : sortBy,
        parseDocFn: parsePostListFromDoc,
        onUpdate,
      });
    }
  }

  function switchChannel(channelId, forceRefresh = false, opts = {}) {
    if (channelId !== "history") {
      state.lastBrowseChannel = channelId;
    }
    const channelChanged = state.activeChannel !== channelId;
    if (!opts.preserveSessionAnchors && (channelChanged || forceRefresh)) {
      if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors();
      else if (state._sessionReadAnchorKeys && typeof state._sessionReadAnchorKeys.clear === "function") {
        state._sessionReadAnchorKeys.clear();
      }
    }
    if (typeof clearTopicPointerGuard === "function") {
      clearTopicPointerGuard({ flush: false });
    }
    if (channelChanged) {
      state.readFilterMode = "all";
      state.notifFilterReadOnly = false;
      state.boardUnreadTopChannel = "";
      state._unreadBtnRefreshing = "";
      if (!opts.keepSearch && typeof getSearchDispatcher === "function" && state.searchSession.active) {
        getSearchDispatcher().resetSession();
      }
      for (const [cid, data] of Object.entries(state.channelData || {})) {
        if (cid !== channelId && data && data._abortCtrl) {
          try { data._abortCtrl.abort(); } catch (_) {}
          data._abortCtrl = null;
          data.loading = false;
        }
      }
    }
    state.activeChannel = channelId;
    state._readListLimit = 100;
    syncListSearchHeaderUi();
    renderSearchHistoryBar();
    renderLeftNav();
    renderListToolbar();

    const topicScroll = document.getElementById("nsc-topic-scroll");
    if (topicScroll) topicScroll.scrollTop = 0;

    const ch = CHANNELS.find((c) => c.id === channelId) || CHANNELS[0];
    const titleEl = document.getElementById("nsc-channel-title");
    if (titleEl) titleEl.textContent = ch.name;

    if (channelId === "history") {
      renderTopicList();
      const homeStore = state.channelData.home;
      if (!homeStore || !homeStore.fetchedAt || Date.now() - homeStore.fetchedAt > 45000) {
        fetchChannelData("home", 1, true, true);
      }
      return;
    }

    if (channelId === "at-me" || channelId === "reply-me") {
      const st = state.notifData[channelId];
      if (st.items.length > 0) renderTopicList({ force: true });
      if (forceRefresh || !st.loaded) {
        fetchNotifications(channelId, false, null, opts.skipUnreadFetch ? { skipCounts: true } : {});
      } else if (!st.marking && !opts.skipUnreadFetch) {
        fetchUnreadCounts(channelId);
      }
      return;
    }

    if (channelId === "pm") {
      if (state.pmList.items.length > 0 || (!forceRefresh && state.pmList.loaded)) renderTopicList({ force: true });
      if (forceRefresh || !state.pmList.loaded) {
        fetchPmList();
        if (!opts.skipUnreadFetch) fetchUnreadCounts("pm");
      } else if (!opts.skipUnreadFetch) {
        fetchUnreadCounts("pm");
      }
      return;
    }

    if (channelId === "sys-notice") {
      if (state.sysNoticeList.items.length > 0 || (!forceRefresh && state.sysNoticeList.loaded)) renderTopicList({ force: true });
      if (forceRefresh || !state.sysNoticeList.loaded) {
        fetchSysNotices(false);
        if (!opts.skipUnreadFetch) fetchUnreadCounts("sys-notice");
      } else {
        if (!opts.skipUnreadFetch) fetchUnreadCounts("sys-notice");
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
        fetchedAt: Date.now(),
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
          fetchedAt: Number(snap.ts) || 0,
        };
        renderLeftNav();
        renderTopicList();
        if (Date.now() - snap.ts >= 45 * 1000) {
          fetchChannelData("home", 1, true, true);
        }
        return;
      }
    }

    if (forceRefresh || !state.channelData[channelId]) {
      fetchChannelData(channelId, 1, true, false);
    } else {
      renderTopicList();
      const existing = state.channelData[channelId];
      if (!existing.loading && (!existing.fetchedAt || Date.now() - existing.fetchedAt > 45000)) {
        fetchChannelData(channelId, 1, true, true);
      }
    }
  }
