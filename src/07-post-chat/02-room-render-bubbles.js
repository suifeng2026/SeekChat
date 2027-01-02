  function syncChatSubtitleStats(room) {
    const subEl = document.getElementById("nsc-chat-subtitle");
    if (!subEl || !room) return;
    const totalPages = getRoomTotalPages(room);
    subEl.innerHTML = `
      ${room.catName ? `<span>${escHtml(room.catName)}</span>` : ""}
      <span>楼主: ${escHtml(state.opAuthor || "查看首楼")}</span>
      <span>${room.flatComments.length} 回复${totalPages <= 1 ? " (1/1页)" : ""}</span>
    `;
  }

  function buildNativeFloorIndex() {
    const map = new Map();
    for (const el of document.querySelectorAll("#nsk-frame ul.comments li.content-item[id]")) {
      map.set(String(el.id), el);
    }
    const opEl = document.querySelector("#nsk-frame .nsk-post .content-item");
    if (opEl) map.set("0", opEl);
    return map;
  }

  function isRootVisibleByFilter(root) {
    if (!root) return false;
    if (typeof isMemberHidden === "function" && isMemberHidden(root.author)) return false;
    if (state.onlyOp) {
      const hasOp = Boolean(root.isOp) || (Array.isArray(root.children) && root.children.some((ch) => Boolean(ch && ch.isOp)));
      if (!hasOp) return false;
    }
    if (state.onlyMember) {
      const target = state.onlyMember;
      const hasMember = root.author === target || (Array.isArray(root.children) && root.children.some((ch) => ch && ch.author === target));
      if (!hasMember) return false;
    }
    return true;
  }

  function countRoomTotalFloors(room) {
    if (!room) return 0;
    return (room.opObj ? 1 : 0) + (Array.isArray(room.flatComments) ? room.flatComments.length : 0);
  }

  function estimatePageChunkHeight(pageRoots) {
    if (!Array.isArray(pageRoots) || pageRoots.length === 0) return 160;
    let total = 36;
    for (const r of pageRoots) {
      total += 124;
      if (Array.isArray(r.children) && r.children.length > 0 && !isThreadCollapsedForFloor(r.floorId)) {
        total += r.children.length * 76;
      }
    }
    return Math.max(160, Math.round(total));
  }

  function canPruneChatChunks(msgsEl, totalFloors) {
    const pruneThreshold = typeof CHAT_PRUNE_FLOOR_THRESHOLD === "number" ? CHAT_PRUNE_FLOOR_THRESHOLD : 300;
    return Boolean(
      typeof computePageChunkPlan === "function" &&
      totalFloors > pruneThreshold &&
      msgsEl &&
      typeof msgsEl.clientHeight === "number" &&
      msgsEl.clientHeight > 0 &&
      typeof msgsEl.getBoundingClientRect === "function"
    );
  }

  function indexRoomChunks(room, normalRoots, msgsEl = null) {
    if (!room) return [];
    const chunkMap = new Map();
    const floorToPage = new Map();
    for (const r of normalRoots || []) {
      const p = Number(r.pageNum) > 0 ? Number(r.pageNum) : 1;
      let arr = chunkMap.get(p);
      if (!arr) {
        arr = [];
        chunkMap.set(p, arr);
      }
      arr.push(r);
      if (r.floorId !== undefined && r.floorId !== null && r.floorId !== "") {
        floorToPage.set(String(r.floorId), p);
      }
      if (r.commentId) floorToPage.set(String(r.commentId), p);
      if (Array.isArray(r.children)) {
        for (const ch of r.children) {
          if (!ch) continue;
          if (ch.floorId !== undefined && ch.floorId !== null && ch.floorId !== "") {
            floorToPage.set(String(ch.floorId), p);
          }
          if (ch.commentId) floorToPage.set(String(ch.commentId), p);
        }
      }
    }
    if (!(room._pageChunkHeights instanceof Map)) {
      room._pageChunkHeights = new Map();
    }
    const curW = msgsEl ? Number(msgsEl.clientWidth || msgsEl.offsetWidth) || 0 : 0;
    if (curW > 0 && room._chunkLayoutWidth && Math.abs(curW - room._chunkLayoutWidth) > 8) {
      room._pageChunkHeights.clear();
    }
    if (curW > 0) room._chunkLayoutWidth = curW;
    if (room._chunkThreadsCollapsed !== undefined && room._chunkThreadsCollapsed !== state.threadsCollapsed) {
      room._pageChunkHeights.clear();
    }
    room._chunkThreadsCollapsed = Boolean(state.threadsCollapsed);
    room._chunkRootsMap = chunkMap;
    room._floorToChunkPage = floorToPage;
    return Array.from(chunkMap.keys()).sort((a, b) => a - b);
  }

  function populatePageChunkDom(chunkEl, pageNum, pageRoots, room, showDivider) {
    const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const host = frag || chunkEl;
    if (typeof chunkEl.replaceChildren === "function") chunkEl.replaceChildren();
    else chunkEl.innerHTML = "";
    if (showDivider) {
      const div = document.createElement("div");
      div.className = "nsc-page-divider";
      if (div.dataset) div.dataset.page = String(pageNum);
      div.textContent = `第 ${pageNum} 页`;
      host.appendChild(div);
    }
    for (const r of pageRoots || []) {
      host.appendChild(createMessageNode(r, false, room.isNativePage));
    }
    if (frag) chunkEl.appendChild(frag);
    if (chunkEl.style) chunkEl.style.height = "";
    if (chunkEl.classList) chunkEl.classList.remove("is-dehydrated");
    if (chunkEl.dataset) chunkEl.dataset.mounted = "1";
  }

  function buildPageChunkElement(pageNum, pageRoots, room, { totalPages = 1, hydrated = true } = {}) {
    const chunkEl = document.createElement("div");
    chunkEl.className = "nsc-page-chunk";
    if (chunkEl.dataset) chunkEl.dataset.page = String(pageNum);
    const estH = (room._pageChunkHeights instanceof Map && room._pageChunkHeights.get(pageNum)) || estimatePageChunkHeight(pageRoots);
    if (chunkEl.style && typeof chunkEl.style.setProperty === "function") {
      chunkEl.style.setProperty("--nsc-chunk-est-h", `${estH}px`);
    }
    const showDivider = totalPages > 1 && !(room.opObj && pageNum === 1);
    if (hydrated) {
      populatePageChunkDom(chunkEl, pageNum, pageRoots, room, showDivider);
    } else {
      if (chunkEl.classList) chunkEl.classList.add("is-dehydrated");
      if (chunkEl.dataset) chunkEl.dataset.mounted = "0";
      if (chunkEl.style) chunkEl.style.height = `${estH}px`;
    }
    return chunkEl;
  }

  function captureChatScrollAnchor(msgsEl, { excludeFloors = null } = {}) {
    if (!msgsEl) return null;
    const prevTop = Number(msgsEl.scrollTop) || 0;
    const prevScrollHeight = Number(msgsEl.scrollHeight) || 0;
    const anchor = {
      scrollTop: prevTop,
      scrollHeight: prevScrollHeight,
      floorId: "",
      offset: 0,
      el: null,
      candidates: [],
    };
    if (prevTop <= 0 || typeof msgsEl.getBoundingClientRect !== "function" || typeof msgsEl.querySelectorAll !== "function") {
      return anchor;
    }
    const cRect = msgsEl.getBoundingClientRect();
    const cTop = Number(cRect?.top) || 0;
    const viewH = Number(msgsEl.clientHeight) || Number(cRect?.height) || 0;
    // Fast chunk-scoped scan: binary-search mounted page chunks so offscreen content-visibility:auto chunks are never forced to lay out.
    let nodes = null;
    const mountedChunks = Array.from(msgsEl.querySelectorAll(".nsc-page-chunk[data-page]:not(.is-hidden-filter):not(.is-dehydrated)"));
    if (mountedChunks.length > 2) {
      let lo = 0;
      let hi = mountedChunks.length - 1;
      let firstVis = mountedChunks.length;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const r = typeof mountedChunks[mid].getBoundingClientRect === "function" ? mountedChunks[mid].getBoundingClientRect() : null;
        if (r && r.bottom > cTop + 4) {
          firstVis = mid;
          hi = mid - 1;
        } else {
          lo = mid + 1;
        }
      }
      const scoped = [];
      const firstChunkRect = mountedChunks[0] && typeof mountedChunks[0].getBoundingClientRect === "function"
        ? mountedChunks[0].getBoundingClientRect()
        : null;
      if (firstChunkRect && firstChunkRect.top > cTop + 4) {
        for (const topNode of msgsEl.querySelectorAll(":scope > .nsc-msg[data-floor]:not(.is-hidden-filter)")) {
          scoped.push(topNode);
        }
      }
      for (let i = Math.max(0, firstVis); i < mountedChunks.length; i++) {
        const ch = mountedChunks[i];
        const chR = typeof ch.getBoundingClientRect === "function" ? ch.getBoundingClientRect() : null;
        if (viewH > 0 && chR && chR.top > cTop + viewH) break;
        if (typeof ch.querySelectorAll === "function") {
          for (const item of ch.querySelectorAll(".nsc-msg[data-floor]:not(.is-hidden-filter), .nsc-thread-item[data-floor]")) {
            scoped.push(item);
          }
        }
      }
      if (scoped.length > 0) nodes = scoped;
    }
    if (!nodes) {
      nodes = msgsEl.querySelectorAll(".nsc-msg[data-floor]:not(.is-hidden-filter), .nsc-thread-item[data-floor]");
    }
    const list = [];
    for (const node of nodes) {
      if (!node || !node.dataset?.floor || typeof node.getBoundingClientRect !== "function") continue;
      if (excludeFloors && excludeFloors.has(String(node.dataset.floor))) continue;
      if (typeof node.closest === "function" && node.closest(".is-collapsed, .is-hidden-filter")) continue;
      const r = node.getBoundingClientRect();
      if (!r || !Number.isFinite(r.top) || !Number.isFinite(r.bottom)) continue;
      if (r.height <= 0 && r.bottom <= r.top) continue;
      if (r.bottom <= cTop + 4) continue;
      if (viewH > 0 && r.top > cTop + viewH) break;
      const isThreadItem = Boolean(node.classList && node.classList.contains("nsc-thread-item"));
      const isPromoted = Boolean(node.dataset?.promoted);
      list.push({
        floorId: String(node.dataset.floor),
        offset: r.top - cTop,
        el: node,
        isThreadItem,
        isPromoted,
        onScreenTop: r.top >= cTop - 24,
      });
      if (list.length >= 12) break;
    }
    list.sort((a, b) => {
      const score = (x) =>
        (x.isPromoted ? 0 : 4) +
        (x.onScreenTop ? 2 : 0) +
        (x.isThreadItem && x.onScreenTop ? 1 : 0);
      const ds = score(b) - score(a);
      if (ds !== 0) return ds;
      return Math.abs(a.offset) - Math.abs(b.offset);
    });
    if (list.length > 0) {
      anchor.floorId = list[0].floorId;
      anchor.offset = list[0].offset;
      anchor.el = list[0].el;
      anchor.candidates = list;
    }
    return anchor;
  }

  function restoreChatScrollAnchor(msgsEl, anchor, { allowFloorLookup = true, useHeightDeltaFallback = false } = {}) {
    if (!msgsEl || !anchor || anchor.scrollTop <= 0) return false;
    const cRect = typeof msgsEl.getBoundingClientRect === "function" ? msgsEl.getBoundingClientRect() : null;
    const cTop = Number(cRect?.top) || 0;
    const tryList = Array.isArray(anchor.candidates) && anchor.candidates.length > 0
      ? anchor.candidates
      : (anchor.floorId ? [{ floorId: anchor.floorId, offset: anchor.offset, el: anchor.el, isPromoted: false }] : []);

    const isNodeInHost = (el) => {
      if (!el) return false;
      if (typeof msgsEl.contains === "function") return msgsEl.contains(el);
      let cur = el;
      while (cur) {
        if (cur === msgsEl) return true;
        cur = cur.parentNode;
      }
      return false;
    };

    const resolveTarget = (cand) => {
      let target = cand.el && isNodeInHost(cand.el) ? cand.el : null;
      if (!target && allowFloorLookup && cand.floorId) {
        const escId = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(cand.floorId) : cand.floorId;
        target =
          (typeof msgsEl.querySelector === "function" &&
            (msgsEl.querySelector(`.nsc-msg[data-floor="${escId}"], .nsc-thread-item[data-floor="${escId}"]`) ||
              msgsEl.querySelector(`[data-floor="${escId}"]`))) ||
          (typeof document !== "undefined" && typeof document.getElementById === "function" ? document.getElementById(`nsc-floor-${cand.floorId}`) : null);
      }
      if (!target || !isNodeInHost(target) || typeof target.getBoundingClientRect !== "function") return null;
      if (typeof target.closest === "function" && target.closest(".is-collapsed, .is-hidden-filter")) return null;
      return target;
    };

    const applyTarget = (target, cand) => {
      const r = target.getBoundingClientRect();
      if (!r || !Number.isFinite(r.top)) return false;
      const curOffset = r.top - cTop;
      const delta = curOffset - cand.offset;
      if (Math.abs(delta) > 0.5) {
        msgsEl.scrollTop = Math.max(0, msgsEl.scrollTop + delta);
      }
      return true;
    };

    // Pass 1: prefer candidates whose promoted/normal bucket did not flip (avoids yanking up to top Hot area if the read floor itself became Hot).
    let fallbackMatch = null;
    for (const cand of tryList) {
      const target = resolveTarget(cand);
      if (!target) continue;
      const targetPromoted = Boolean(
        target.dataset?.promoted ||
        (typeof target.closest === "function" && target.closest(".nsc-msg[data-promoted]"))
      );
      if (Boolean(cand.isPromoted) !== targetPromoted) {
        if (!fallbackMatch) fallbackMatch = { target, cand };
        continue;
      }
      if (applyTarget(target, cand)) return true;
    }
    if (fallbackMatch && applyTarget(fallbackMatch.target, fallbackMatch.cand)) return true;

    if (useHeightDeltaFallback && anchor.scrollHeight > 0 && Number(msgsEl.scrollHeight) > 0) {
      msgsEl.scrollTop = Math.max(0, anchor.scrollTop + (Number(msgsEl.scrollHeight) - anchor.scrollHeight));
    } else if (msgsEl.scrollTop !== anchor.scrollTop) {
      msgsEl.scrollTop = Math.max(0, anchor.scrollTop);
    }
    return false;
  }

  function measureChunkLayoutHeight(chunkEl) {
    if (!chunkEl) return 0;
    let rectH = 0;
    if (typeof chunkEl.getBoundingClientRect === "function") {
      rectH = Number(chunkEl.getBoundingClientRect()?.height) || 0;
    }
    if (rectH <= 0) rectH = Number(chunkEl.offsetHeight) || 0;
    if (rectH <= 0) return 0;
    if (chunkEl.classList && chunkEl.classList.contains("is-dehydrated")) {
      return Math.round(rectH);
    }
    if (typeof getComputedStyle === "function") {
      try {
        const cs = getComputedStyle(chunkEl);
        const mt = parseFloat(cs?.marginTop) || 0;
        const mb = parseFloat(cs?.marginBottom) || 0;
        const outerH = rectH + mt + mb;
        if (outerH > 24) return Math.round(outerH);
      } catch (_) {}
    }
    return Math.round(rectH);
  }

  function syncChunkEstimatedHeight(room, chunkEl, pageNum) {
    if (!room || !chunkEl || !pageNum) return 0;
    const h = measureChunkLayoutHeight(chunkEl);
    if (h > 24) {
      if (!(room._pageChunkHeights instanceof Map)) room._pageChunkHeights = new Map();
      room._pageChunkHeights.set(pageNum, h);
      if (chunkEl.style && typeof chunkEl.style.setProperty === "function") {
        chunkEl.style.setProperty("--nsc-chunk-est-h", `${h}px`);
      }
    }
    return h;
  }

  function batchSyncChunkEstimatedHeights(room, entries) {
    if (!room || !Array.isArray(entries) || entries.length === 0) return;
    // Phase 1: read all chunk heights before mutating inline styles (prevents read-write layout thrash)
    const measured = [];
    for (const item of entries) {
      if (!item || !item.el || !item.page) continue;
      const h = measureChunkLayoutHeight(item.el);
      if (h > 24) measured.push({ el: item.el, page: item.page, h });
    }
    if (measured.length === 0) return;
    if (!(room._pageChunkHeights instanceof Map)) room._pageChunkHeights = new Map();
    // Phase 2: write all cached heights & CSS custom properties
    for (const m of measured) {
      room._pageChunkHeights.set(m.page, m.h);
      if (m.el.style && typeof m.el.style.setProperty === "function") {
        m.el.style.setProperty("--nsc-chunk-est-h", `${m.h}px`);
      }
    }
  }

  function dehydratePageChunk(room, chunkEl, preMeasuredH = 0) {
    if (!room || !chunkEl || (chunkEl.classList && chunkEl.classList.contains("is-dehydrated"))) return false;
    const pageNum = Number(chunkEl.dataset?.page);
    if (!pageNum) return false;
    const pageRoots = room._chunkRootsMap instanceof Map ? room._chunkRootsMap.get(pageNum) || [] : [];
    const fallbackH = estimatePageChunkHeight(pageRoots);
    const measuredH = preMeasuredH > 24 ? preMeasuredH : measureChunkLayoutHeight(chunkEl);
    const finalH = measuredH > 24 ? measuredH : fallbackH;
    if (!(room._pageChunkHeights instanceof Map)) room._pageChunkHeights = new Map();
    room._pageChunkHeights.set(pageNum, finalH);
    unobserveMemberBadgesIn(chunkEl);
    if (typeof chunkEl.replaceChildren === "function") chunkEl.replaceChildren();
    else chunkEl.innerHTML = "";
    if (chunkEl.style) {
      chunkEl.style.height = `${finalH}px`;
      if (typeof chunkEl.style.setProperty === "function") {
        chunkEl.style.setProperty("--nsc-chunk-est-h", `${finalH}px`);
      }
    }
    if (chunkEl.classList) {
      chunkEl.classList.add("is-dehydrated");
      const hasFilter = Boolean(state.onlyOp || state.onlyMember || (state.blacklist && state.blacklist.length > 0));
      const anyVisible = !hasFilter || pageRoots.some((r) => isRootVisibleByFilter(r));
      chunkEl.classList.toggle("is-hidden-filter", !anyVisible);
    }
    if (chunkEl.dataset) chunkEl.dataset.mounted = "0";
    return true;
  }

  function hydratePageChunk(room, chunkEl, msgsEl, { preserveScrollAnchor = true } = {}) {
    if (!room || !chunkEl || !(chunkEl.classList && chunkEl.classList.contains("is-dehydrated"))) return false;
    const pageNum = Number(chunkEl.dataset?.page);
    if (!pageNum) return false;
    const pageRoots = room._chunkRootsMap instanceof Map ? room._chunkRootsMap.get(pageNum) || [] : [];
    const totalPages = getRoomTotalPages(room);
    const showDivider = totalPages > 1 && !(room.opObj && pageNum === 1);

    let oldH = 0;
    let wasAbove = false;
    if (preserveScrollAnchor && msgsEl && typeof chunkEl.getBoundingClientRect === "function" && typeof msgsEl.getBoundingClientRect === "function") {
      const cRect = msgsEl.getBoundingClientRect();
      const chRect = chunkEl.getBoundingClientRect();
      oldH = measureChunkLayoutHeight(chunkEl) || Number(chRect?.height) || 0;
      wasAbove = Boolean(chRect && cRect && chRect.top < cRect.top);
    }

    if (chunkEl.classList) chunkEl.classList.remove("is-hidden-filter");
    populatePageChunkDom(chunkEl, pageNum, pageRoots, room, showDivider);
    applyMessageFilters(chunkEl);
    observeMemberBadgesIn(chunkEl, room, state.chatViewSeq);
    if (typeof flushPendingBlockquoteMeasures === "function") flushPendingBlockquoteMeasures();

    if (chunkEl.classList) chunkEl.classList.add("is-measuring");
    const newH = syncChunkEstimatedHeight(room, chunkEl, pageNum);
    if (chunkEl.classList) chunkEl.classList.remove("is-measuring");

    if (preserveScrollAnchor && wasAbove && msgsEl && msgsEl.scrollTop > 0 && newH > 0 && oldH > 0 && Math.abs(newH - oldH) > 1) {
      msgsEl.scrollTop = Math.max(0, msgsEl.scrollTop + (newH - oldH));
    }
    return true;
  }

  function ensurePageChunkHydrated(room, pageNum, msgsEl = null, opts = {}) {
    if (!room || !pageNum) return false;
    const host = msgsEl || (typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-chat-messages")
      : null);
    if (!host || typeof host.querySelector !== "function") return false;
    const escP = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(pageNum)) : String(pageNum);
    const chunkEl = host.querySelector(`.nsc-page-chunk[data-page="${escP}"]`);
    if (!chunkEl) return false;
    return hydratePageChunk(room, chunkEl, host, opts);
  }

  function ensurePageChunkHydratedForTarget(room, targetId, msgsEl = null) {
    if (!room || !targetId || !(room._floorToChunkPage instanceof Map)) return false;
    const pageNum = room._floorToChunkPage.get(String(targetId));
    if (!pageNum) return false;
    return ensurePageChunkHydrated(room, pageNum, msgsEl, { preserveScrollAnchor: false });
  }

  function reconcileChatPageChunks(room, msgsEl = null, focusPage = 0) {
    if (!room || state.activePmPeer || state.currentRoom !== room) return;
    const host = msgsEl || (typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-chat-messages")
      : null);
    if (!host) return;
    const totalFloors = countRoomTotalFloors(room);
    const cvThreshold = typeof CHAT_CV_FLOOR_THRESHOLD === "number" ? CHAT_CV_FLOOR_THRESHOLD : 120;
    const wantTall = totalFloors > cvThreshold;
    const wasTall = Boolean(host.classList && host.classList.contains("is-tall-thread"));
    if (typeof host.querySelectorAll !== "function") {
      if (host.classList) host.classList.toggle("is-tall-thread", wantTall);
      return;
    }
    const chunkEls = Array.from(host.querySelectorAll(".nsc-page-chunk[data-page]"));
    if (chunkEls.length === 0) {
      if (host.classList) host.classList.toggle("is-tall-thread", wantTall);
      return;
    }

    const byPage = new Map();
    const mountedSet = new Set();
    const pages = [];
    for (const el of chunkEls) {
      const p = Number(el.dataset?.page);
      if (!p) continue;
      byPage.set(p, el);
      pages.push(p);
      if (!(el.classList && el.classList.contains("is-dehydrated"))) {
        mountedSet.add(p);
      }
    }

    // Measure every currently-mounted chunk BEFORE engaging content-visibility: auto so offscreen chunks never collapse to stale estimates.
    if (wantTall && !wasTall) {
      const tallAnchor = captureChatScrollAnchor(host);
      batchSyncChunkEstimatedHeights(room, Array.from(mountedSet).map((p) => ({ page: p, el: byPage.get(p) })));
      if (host.classList) host.classList.add("is-tall-thread");
      restoreChatScrollAnchor(host, tallAnchor, { allowFloorLookup: false });
    } else if (host.classList) {
      host.classList.toggle("is-tall-thread", wantTall);
    }

    const effectiveFocus = focusPage || room.currentPageNum || pages[0] || 1;
    room._lastReconcileKey = `${effectiveFocus}:${totalFloors}:${chunkEls.length}:${wantTall ? 1 : 0}`;

    if (!canPruneChatChunks(host, totalFloors)) {
      const toHydrateAll = pages.filter((p) => !mountedSet.has(p));
      if (toHydrateAll.length > 0) {
        const batchAnchor = captureChatScrollAnchor(host);
        for (const p of toHydrateAll) {
          hydratePageChunk(room, byPage.get(p), host, { preserveScrollAnchor: false });
        }
        restoreChatScrollAnchor(host, batchAnchor, { allowFloorLookup: false });
      }
      return;
    }

    const plan = computePageChunkPlan({
      pages,
      activePage: effectiveFocus,
      totalFloors,
      currentlyMounted: mountedSet,
    });
    if (plan.toHydrate.length === 0 && plan.toDehydrate.length === 0) return;
    const batchAnchor = captureChatScrollAnchor(host);
    // Phase 1: pre-measure all chunks slated for dehydration before any DOM mutations
    const preMeasuredDehydrate = new Map();
    for (const p of plan.toDehydrate) {
      const el = byPage.get(p);
      if (el && !(el.classList && el.classList.contains("is-dehydrated"))) {
        preMeasuredDehydrate.set(p, measureChunkLayoutHeight(el));
      }
    }
    // Phase 2: apply dehydrations & populate hydrated chunks
    for (const p of plan.toDehydrate) {
      const el = byPage.get(p);
      if (el) dehydratePageChunk(room, el, preMeasuredDehydrate.get(p) || 0);
    }
    const hydratedEntries = [];
    const totalPages = getRoomTotalPages(room);
    for (const p of plan.toHydrate) {
      const el = byPage.get(p);
      if (!el || !(el.classList && el.classList.contains("is-dehydrated"))) continue;
      const pageRoots = room._chunkRootsMap instanceof Map ? room._chunkRootsMap.get(p) || [] : [];
      const showDivider = totalPages > 1 && !(room.opObj && p === 1);
      if (el.classList) el.classList.remove("is-hidden-filter");
      populatePageChunkDom(el, p, pageRoots, room, showDivider);
      applyMessageFilters(el);
      observeMemberBadgesIn(el, room, state.chatViewSeq);
      if (el.classList) el.classList.add("is-measuring");
      hydratedEntries.push({ page: p, el });
    }
    if (hydratedEntries.length > 0) {
      if (typeof flushPendingBlockquoteMeasures === "function") flushPendingBlockquoteMeasures();
      batchSyncChunkEstimatedHeights(room, hydratedEntries);
      for (const item of hydratedEntries) {
        if (item.el.classList) item.el.classList.remove("is-measuring");
      }
    }
    restoreChatScrollAnchor(host, batchAnchor, { allowFloorLookup: false });
  }

  function renderChatRoom(room, preserveScroll = false) {
    if (!room || state.activePmPeer) return;
    const paneChat = document.querySelector(".nsc-pane-chat");
    if (paneChat && paneChat.scrollTop) paneChat.scrollTop = 0;
    const appShell = document.getElementById("nsc-app-shell");
    if (appShell && appShell.scrollTop) appShell.scrollTop = 0;
    _nativeFloorMap = room.isNativePage ? buildNativeFloorIndex() : null;
    const titleEl = document.getElementById("nsc-chat-title");
    const actionsEl = document.getElementById("nsc-chat-actions");
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!titleEl || !actionsEl || !msgsEl) return;

    titleEl.textContent = room.title;
    titleEl.classList.add("is-copyable");
    titleEl.title = `复制帖子链接 (${location.origin}/post-${room.pid}-1)`;
    const rankBadgeHost = document.getElementById("nsc-chat-rank-badge");
    if (rankBadgeHost) {
      const rankHtml = typeof renderPostRankBadgeHtml === "function" ? renderPostRankBadgeHtml(room.rank) : "";
      rankBadgeHost.innerHTML = rankHtml;
      rankBadgeHost.style.display = rankHtml ? "inline-flex" : "none";
    }
    const copyTipEl = document.getElementById("nsc-chat-copy-tip");
    if (copyTipEl) copyTipEl.classList.remove("is-show");
    const totalPages = getRoomTotalPages(room);
    syncChatSubtitleStats(room);

    actionsEl.innerHTML = "";

    const jumpBox = document.createElement("div");
    jumpBox.className = "nsc-floor-jump-box";
    jumpBox.innerHTML = `<input type="text" class="nsc-floor-jump-input" autocomplete="off" data-lpignore="true" placeholder="0#" title="输入楼层，回车直达（留空到主楼）" /><button type="button" class="nsc-floor-jump-btn" title="直达楼层（留空到主楼）">直达</button>`;
    const jInput = jumpBox.querySelector("input");
    const jBtn = jumpBox.querySelector("button");
    const runJump = () => {
      const raw = jInput.value.trim();
      jumpToFloor(raw === "" ? "0" : raw);
    };
    jBtn.addEventListener("click", runJump);
    jInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") runJump();
    });
    actionsEl.appendChild(jumpBox);

    const actionGroup = document.createElement("div");
    actionGroup.className = "nsc-mac-toolbar-group nsc-chat-action-group";
    actionsEl.appendChild(actionGroup);

    const addBtn = (text, active, onClick, iconHtml = "") => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nsc-chat-action-btn" + (active ? " is-active" : "");
      b.innerHTML = `${iconHtml}<span>${escHtml(text)}</span>`;
      b.addEventListener("click", () => onClick(b));
      actionGroup.appendChild(b);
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
          } else {
            b.disabled = false;
            b.textContent = "展开首楼";
          }
        } catch (_) {
          b.disabled = false;
          b.textContent = "加载失败，重试";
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
      if (room._pageChunkHeights instanceof Map) room._pageChunkHeights.clear();
      room._chunkThreadsCollapsed = state.threadsCollapsed;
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
    colBtn.className = "nsc-chat-action-btn is-collect" + (isCollected ? " is-active" : "");
    colBtn.innerHTML = `${ICONS.bookmark}<span>${isCollected ? "已收藏" : "收藏"}</span>`;
    colBtn.title = isCollected ? "取消收藏" : "收藏帖子";
    colBtn.addEventListener("click", () => togglePostCollection(room.pid, colBtn));
    actionGroup.appendChild(colBtn);

    const shareIcon = ICONS.share;
    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.id = "nsc-share-post-btn";
    shareBtn.className = "nsc-chat-action-btn";
    shareBtn.innerHTML = `${shareIcon}<span class="nsc-share-lbl">分享</span>`;
    shareBtn.title = "复制帖子 Markdown 链接";
    let shareTimer = 0;
    shareBtn.addEventListener("click", async () => {
      const mdTitle = String(room.title || "NodeSeek 帖子").replace(/[\[\]\r\n]+/g, " ").trim();
      const mdLink = `[${mdTitle}](${location.origin}/post-${room.pid}-1)`;
      const ok = await copyTextToClipboard(mdLink);
      if (ok && shareBtn.isConnected !== false) {
        shareBtn.classList.add("is-active");
        shareBtn.innerHTML = `${ICONS.check}<span class="nsc-share-lbl">已复制</span>`;
        clearTimeout(shareTimer);
        shareTimer = setTimeout(() => {
          if (shareBtn.isConnected === false) return;
          shareBtn.classList.remove("is-active");
          shareBtn.innerHTML = `${shareIcon}<span class="nsc-share-lbl">分享</span>`;
        }, 1500);
      }
    });
    // Keep the two link actions together even when the reading toolbar wraps.
    const linkGroup = document.createElement("div");
    linkGroup.className = "nsc-mac-toolbar-group nsc-chat-action-group nsc-chat-link-group";
    linkGroup.appendChild(shareBtn);
    if (room.pid) {
      const originalBtn = document.createElement("button");
      originalBtn.type = "button";
      originalBtn.id = "nsc-open-original-post-btn";
      originalBtn.className = "nsc-chat-action-btn";
      originalBtn.innerHTML = `${ICONS.external}<span>原帖</span>`;
      originalBtn.title = "打开原帖";
      originalBtn.addEventListener("click", () => {
        if (state.currentRoom === room) openCurrentPostInNative();
      });
      linkGroup.appendChild(originalBtn);
    }
    actionsEl.appendChild(linkGroup);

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

    const scrollAnchor = preserveScroll ? captureChatScrollAnchor(msgsEl) : null;
    if (preserveScroll && typeof msgsEl.querySelectorAll === "function") {
      const mountedEntries = [];
      for (const chEl of msgsEl.querySelectorAll(".nsc-page-chunk[data-page]:not(.is-dehydrated)")) {
        const p = Number(chEl.dataset?.page);
        if (p) mountedEntries.push({ page: p, el: chEl });
      }
      batchSyncChunkEstimatedHeights(room, mountedEntries);
    }
    msgsEl.innerHTML = "";
    const roomFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const roomHost = roomFrag || msgsEl;
    const minLoaded = state.loadedPages.size > 0 ? Math.min(...Array.from(state.loadedPages)) : 1;
    if (room.pages.length > 1 && minLoaded > 1) {
      const prevTip = document.createElement("button");
      prevTip.type = "button";
      prevTip.id = "nsc-prev-waterfall-status";
      prevTip.className = "nsc-load-more-btn";
      prevTip.style.marginTop = "0";
      prevTip.textContent = `↑ 向上滚动或点击加载第 ${minLoaded - 1} 页`;
      prevTip.addEventListener("click", () => tryAutoLoadPrevPage());
      roomHost.appendChild(prevTip);
    }
    if (room.opObj) {
      roomHost.appendChild(createMessageNode(room.opObj, true, room.isNativePage));
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(getRoomThreadComments(room));
    room.floorColorMap = computeRoomFloorColorMap(room, roots);
    const { pinnedRoots, hotRoots, normalRoots } = partitionPromotedRootComments(roots);
    const appendPromotedRoots = (items, kind) => {
      for (const r of items) {
        const node = createMessageNode(r, false, room.isNativePage);
        if (node && node.dataset) node.dataset.promoted = kind;
        roomHost.appendChild(node);
      }
    };
    appendPromotedRoots(pinnedRoots, "pinned");
    appendPromotedRoots(hotRoots, "hot");

    const totalFloors = countRoomTotalFloors(room);
    const cvThreshold = typeof CHAT_CV_FLOOR_THRESHOLD === "number" ? CHAT_CV_FLOOR_THRESHOLD : 120;
    if (msgsEl.classList) msgsEl.classList.toggle("is-tall-thread", totalFloors > cvThreshold);

    const chunkPages = indexRoomChunks(room, normalRoots, msgsEl);
    const chunkPlan = canPruneChatChunks(msgsEl, totalFloors)
      ? computePageChunkPlan({
          pages: chunkPages,
          activePage: room.currentPageNum || chunkPages[0] || 1,
          totalFloors,
          currentlyMounted: new Set(),
        })
      : null;

    for (const p of chunkPages) {
      const pageRoots = room._chunkRootsMap.get(p) || [];
      const hydrated = !chunkPlan || !chunkPlan.usePruning || chunkPlan.keepSet.has(p);
      roomHost.appendChild(buildPageChunkElement(p, pageRoots, room, { totalPages, hydrated }));
    }

    const wfTip = document.createElement("button");
    wfTip.type = "button";
    wfTip.id = "nsc-waterfall-status";
    wfTip.className = "nsc-wf-refresh-btn";
    if (wfTip.style) wfTip.style.cssText = "display:block;margin:6px auto 4px;";
    const maxLoaded = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 1;
    wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层 · 点击刷新";
    wfTip.title = "点击刷新尾页最新回复";
    wfTip.addEventListener("click", () => {
      const latestTotal = getRoomTotalPages(room);
      const curMax = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 1;
      if (curMax < latestTotal) tryAutoLoadNextPage();
      else navigateToRoomPage(room, latestTotal, { refreshLoaded: true, toBottom: true });
    });
    roomHost.appendChild(wfTip);
    if (roomFrag) msgsEl.appendChild(roomFrag);
    applyMessageFilters();
    if (typeof flushPendingBlockquoteMeasures === "function") flushPendingBlockquoteMeasures();
    syncChatPagerUi(room);
    syncPageRailUi(room);

    if (!preserveScroll) {
      msgsEl.scrollTop = 0;
    } else if (scrollAnchor) {
      restoreChatScrollAnchor(msgsEl, scrollAnchor, { allowFloorLookup: true, useHeightDeltaFallback: false });
    }
    if (_badgeRoom && _badgeRoom !== room) disconnectBadgeObserver();
    if (typeof requestAnimationFrame === "function") {
      if (_badgeEnrichRaf && typeof cancelAnimationFrame === "function") {
        try { cancelAnimationFrame(_badgeEnrichRaf); } catch (_) {}
      }
      const targetRoom = room;
      _badgeEnrichRaf = requestAnimationFrame(() => {
        _badgeEnrichRaf = 0;
        if (state.activePmPeer || state.currentRoom !== targetRoom) return;
        enrichVisibleMemberBadges();
      });
    } else {
      enrichVisibleMemberBadges();
    }
  }

  let _badgeIo = null;
  let _badgeEnrichRaf = 0;
  let _badgeSessionId = 0;
  let _badgeRoom = null;
  let _badgeQueue = [];
  let _badgeActive = 0;
  let _badgePumpTimer = 0;
  const _badgeQueuedSet = new Set();
  const _badgeInFlightSet = new Set();
  const _badgeFailCooldown = new Map();
  const BADGE_FAIL_COOLDOWN_MS = 20000;

  function hasFreshBadgeCache(uc) {
    if (!uc || typeof uc !== "object") return false;
    if (!(Date.now() - (Number(uc.ts) || 0) < 12 * 3600000)) return false;
    if (!uc.level || uc.level === "--") return false;
    return Number(uc.v) >= 2 || Boolean(uc.days && uc.days !== "--");
  }

  function getBadgeMetaEl(node) {
    if (!node || typeof node.querySelector !== "function") return null;
    const isThread = Boolean(node.classList && node.classList.contains("nsc-thread-item"));
    const meta = node.querySelector(isThread ? ".nsc-thread-meta" : ".nsc-msg-meta");
    if (!meta) return null;
    if (typeof meta.closest === "function") {
      const owner = meta.closest(".nsc-msg, .nsc-thread-item");
      if (owner && owner !== node) return null;
    }
    return meta;
  }

  function collectBadgeNodes(scopeEl) {
    if (!scopeEl) return [];
    const out = [];
    if (
      scopeEl.dataset?.uid &&
      scopeEl.classList &&
      (scopeEl.classList.contains("nsc-msg") || scopeEl.classList.contains("nsc-thread-item"))
    ) {
      out.push(scopeEl);
    }
    if (typeof scopeEl.querySelectorAll === "function") {
      for (const n of scopeEl.querySelectorAll(".nsc-msg[data-uid], .nsc-thread-item[data-uid]")) {
        out.push(n);
      }
    }
    return out;
  }

  function scheduleBadgePump(delayMs = 120) {
    if (_badgePumpTimer || _badgeQueue.length === 0) return;
    if (state.activePmPeer || !_badgeRoom || state.currentRoom !== _badgeRoom) return;
    const targetSession = _badgeSessionId;
    _badgePumpTimer = setTimeout(() => {
      _badgePumpTimer = 0;
      pumpBadgeQueue(targetSession);
    }, delayMs);
  }

  function pumpBadgeQueue(sessionId) {
    if (sessionId !== _badgeSessionId || state.activePmPeer || !_badgeRoom || state.currentRoom !== _badgeRoom) {
      return;
    }
    const room = _badgeRoom;
    const onBadgeDone = () => {
      _badgeActive = Math.max(0, _badgeActive - 1);
      scheduleBadgePump(120);
    };
    const startBadgeFetch = (uid) => {
      _badgeActive++;
      _badgeInFlightSet.add(uid);
      fetchUserProfile(uid, "").then((info) => {
        const hasValidLv = Boolean(info && info.level && info.level !== "--");
        if (hasValidLv) {
          _badgeFailCooldown.delete(uid);
          if (!state.activePmPeer && state.currentRoom === room && _badgeRoom === room) {
            syncUserBadgeToChatDom(info.uid || uid, info);
          }
        } else {
          _badgeFailCooldown.set(uid, Date.now() + BADGE_FAIL_COOLDOWN_MS);
        }
      }).catch(() => {
        _badgeFailCooldown.set(uid, Date.now() + BADGE_FAIL_COOLDOWN_MS);
      }).finally(() => {
        _badgeInFlightSet.delete(uid);
        onBadgeDone();
      });
    };
    while (_badgeActive < 2 && _badgeQueue.length > 0) {
      const uid = _badgeQueue.shift();
      _badgeQueuedSet.delete(uid);
      if (!uid || _badgeInFlightSet.has(uid)) continue;
      const uc = state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) ? state.userCache[uid] : null;
      if (hasFreshBadgeCache(uc)) {
        syncUserBadgeToChatDom(uid, uc);
        continue;
      }
      startBadgeFetch(uid);
    }
  }

  function disconnectBadgeObserver() {
    _badgeSessionId++;
    _badgeRoom = null;
    if (_badgeEnrichRaf && typeof cancelAnimationFrame === "function") {
      try { cancelAnimationFrame(_badgeEnrichRaf); } catch (_) {}
      _badgeEnrichRaf = 0;
    }
    if (_badgePumpTimer) {
      clearTimeout(_badgePumpTimer);
      _badgePumpTimer = 0;
    }
    if (_badgeIo) {
      try { _badgeIo.disconnect(); } catch (_) {}
      _badgeIo = null;
    }
    _badgeQueue = [];
    _badgeQueuedSet.clear();
  }

  function unobserveMemberBadgesIn(scopeEl) {
    if (!_badgeIo || !scopeEl) return;
    for (const node of collectBadgeNodes(scopeEl)) {
      try { _badgeIo.unobserve(node); } catch (_) {}
    }
  }

  function observeMemberBadgesIn(scopeEl, room) {
    if (!scopeEl || !room || state.activePmPeer || state.currentRoom !== room) return;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;
    if (_badgeRoom !== room) {
      disconnectBadgeObserver();
      _badgeRoom = room;
    }
    const sessionId = _badgeSessionId;
    const nodes = collectBadgeNodes(scopeEl);
    const pendingNodes = [];
    const seenCached = new Set();
    for (const node of nodes) {
      const uid = node.dataset?.uid;
      if (!uid) continue;
      const uc = state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) ? state.userCache[uid] : null;
      if (hasFreshBadgeCache(uc)) {
        if (!seenCached.has(uid)) {
          seenCached.add(uid);
          syncUserBadgeToChatDom(uid, uc, scopeEl);
        }
        continue;
      }
      const meta = getBadgeMetaEl(node);
      if (meta && !meta.querySelector(".nsc-lv-pill")) {
        pendingNodes.push(node);
      }
    }
    if (pendingNodes.length === 0) return;

    const enqueueUid = (uid) => {
      if (!uid || sessionId !== _badgeSessionId || state.activePmPeer || state.currentRoom !== room) return;
      const uc = state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) ? state.userCache[uid] : null;
      if (hasFreshBadgeCache(uc)) {
        syncUserBadgeToChatDom(uid, uc);
        return;
      }
      if (_badgeQueuedSet.has(uid) || _badgeInFlightSet.has(uid)) return;
      const failUntil = _badgeFailCooldown.get(uid) || 0;
      if (failUntil > Date.now()) return;
      _badgeQueuedSet.add(uid);
      _badgeQueue.push(uid);
      pumpBadgeQueue(sessionId);
    };

    if (typeof IntersectionObserver !== "function") {
      for (const n of pendingNodes.slice(0, 8)) enqueueUid(n.dataset.uid);
      return;
    }

    if (!_badgeIo) {
      _badgeIo = new IntersectionObserver((entries) => {
        if (sessionId !== _badgeSessionId || state.activePmPeer || state.currentRoom !== room) {
          if (_badgeIo) {
            try { _badgeIo.disconnect(); } catch (_) {}
            _badgeIo = null;
          }
          return;
        }
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const uid = entry.target?.dataset?.uid;
          if (!uid) continue;
          const uc = state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) ? state.userCache[uid] : null;
          if (hasFreshBadgeCache(uc)) {
            syncUserBadgeToChatDom(uid, uc);
            if (_badgeIo) {
              try { _badgeIo.unobserve(entry.target); } catch (_) {}
            }
            continue;
          }
          enqueueUid(uid);
        }
      }, { root: msgsEl, rootMargin: "120px 0px" });
    }

    for (const node of pendingNodes) {
      _badgeIo.observe(node);
    }
  }

  function enrichVisibleMemberBadges() {
    disconnectBadgeObserver();
    const room = state.currentRoom;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!room || !msgsEl || state.activePmPeer) return;
    _badgeRoom = room;
    observeMemberBadgesIn(msgsEl, room);
  }

  function syncUserBadgeToChatDom(uid, info, scopeRoot = null) {
    if (!uid || !info || !info.level || info.level === "--") return;
    const eff = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(info.level, info.legs) : null;
    const lvLabel = (eff && eff.label) || info.level;
    const text = info.days && info.days !== "--" ? `${lvLabel} · ${info.days}` : lvLabel;
    const lvNum = eff && eff.tier > 0 ? eff.tier : (typeof getLevelTierNumber === "function" ? getLevelTierNumber(lvLabel) : 0);
    const escUid = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(uid)) : String(uid);
    const root = scopeRoot || (typeof document.getElementById === "function" ? document.getElementById("nsc-chat-messages") : null) || document;
    const sel = `.nsc-msg[data-uid="${escUid}"], .nsc-thread-item[data-uid="${escUid}"]`;
    const matches = [];
    if (scopeRoot && scopeRoot.dataset && String(scopeRoot.dataset.uid) === String(uid) &&
      scopeRoot.classList && (scopeRoot.classList.contains("nsc-msg") || scopeRoot.classList.contains("nsc-thread-item"))) {
      matches.push(scopeRoot);
    }
    if (typeof root.querySelectorAll === "function") {
      for (const n of root.querySelectorAll(sel)) {
        if (n !== scopeRoot) matches.push(n);
      }
    }
    for (const node of matches) {
      const meta = getBadgeMetaEl(node);
      if (!meta) continue;
      let pill = meta.querySelector(".nsc-lv-pill");
      if (!pill) {
        pill = document.createElement("span");
        pill.className = "nsc-lv-pill";
        const authorBtn = meta.querySelector(".nsc-msg-author");
        if (authorBtn && authorBtn.nextSibling) meta.insertBefore(pill, authorBtn.nextSibling);
        else meta.appendChild(pill);
      }
      if (pill.textContent !== text) pill.textContent = text;
      const nextLv = lvNum > 0 ? String(lvNum) : "";
      if (nextLv) {
        if (pill.dataset.lv !== nextLv) pill.dataset.lv = nextLv;
      } else if (pill.dataset.lv) {
        delete pill.dataset.lv;
      }
      const nextTip = (eff && eff.tooltip) || "";
      if (nextTip) {
        if (pill.title !== nextTip) pill.title = nextTip;
      } else if (pill.title) {
        pill.removeAttribute("title");
      }
      if (_badgeIo) {
        try { _badgeIo.unobserve(node); } catch (_) {}
      }
    }
  }

  function renderReactionPills(reactionsEl, obj, isNativePage, isOpCard = false) {
    if (!reactionsEl) return;
    reactionsEl.innerHTML = "";
    if (obj.likes > 0) {
      const p = document.createElement("button");
      p.type = "button";
      p.className = "nsc-react-pill is-like" + (obj.upvoted ? " is-voted" : "");
      p.title = "点赞";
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
      p.title = "加鸡腿";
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
      p.title = "反对";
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
      p.title = isOpCard ? `跳到已加载的首条评论（${replyCnt} 条）` : `展开 / 收起楼中楼（${replyCnt} 条）`;
      p.innerHTML = isOpCard
        ? `${ICONS.reply}<span>${replyCnt}</span>`
        : `${ICONS.reply}<span>${replyCnt} 条回复 ${isThreadCollapsedForFloor(obj.floorId) ? "▸" : "▾"}</span>`;
      p.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isOpCard) {
          const firstReply = document.querySelector("#nsc-chat-messages .nsc-msg:not(.is-op-card)");
          const msgsEl = document.getElementById("nsc-chat-messages");
          if (firstReply && msgsEl) {
            const mRect = msgsEl.getBoundingClientRect();
            const rRect = firstReply.getBoundingClientRect();
            const nextTop = Math.max(0, msgsEl.scrollTop + (rRect.top - mRect.top) - 10);
            msgsEl.scrollTo({ top: nextTop, behavior: "smooth" });
          }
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
          if (!collapsed && typeof refreshCollapsibleBlockquotes === "function") {
            refreshCollapsibleBlockquotes(threadWrap);
          }
          const chunkEl = typeof msgWrap.closest === "function" ? msgWrap.closest(".nsc-page-chunk[data-page]") : null;
          const chunkPage = Number(chunkEl?.dataset?.page);
          if (chunkEl && chunkPage && state.currentRoom) {
            syncChunkEstimatedHeight(state.currentRoom, chunkEl, chunkPage);
          }
        }
      });
      reactionsEl.appendChild(p);
    }
  }

  function buildHoverBar(obj, isNativePage, reactionsEl, isThread = false, isOpCard = false) {
    const bar = document.createElement("div");
    bar.className = "nsc-hover-bar" + (isThread ? " is-thread-bar" : "");

    const btnLike = document.createElement("button");
    btnLike.type = "button";
    if (btnLike.dataset) btnLike.dataset.act = "like";
    btnLike.className = "nsc-hb-btn" + (obj.upvoted ? " is-active" : "");
    btnLike.title = "点赞";
    if (typeof btnLike.setAttribute === "function") btnLike.setAttribute("aria-label", "点赞");
    btnLike.innerHTML = ICONS.like;
    btnLike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "点赞", isNativePage, reactionsEl, bar);
    });

    const btnLeg = document.createElement("button");
    btnLeg.type = "button";
    if (btnLeg.dataset) btnLeg.dataset.act = "leg";
    btnLeg.className = "nsc-hb-btn is-leg" + (obj.liked ? " is-active" : "");
    btnLeg.title = "加鸡腿";
    if (typeof btnLeg.setAttribute === "function") btnLeg.setAttribute("aria-label", "加鸡腿");
    btnLeg.innerHTML = ICONS.leg;
    btnLeg.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "加鸡腿", isNativePage, reactionsEl, bar);
    });

    const btnDislike = document.createElement("button");
    btnDislike.type = "button";
    if (btnDislike.dataset) btnDislike.dataset.act = "dislike";
    btnDislike.className = "nsc-hb-btn is-dislike" + (obj.disliked ? " is-active" : "");
    btnDislike.title = "反对";
    if (typeof btnDislike.setAttribute === "function") btnDislike.setAttribute("aria-label", "反对");
    btnDislike.innerHTML = ICONS.dislike;
    btnDislike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "反对", isNativePage, reactionsEl, bar);
    });

    if ((!state.currentUser || !state.currentUserId) && typeof detectCurrentUser === "function") detectCurrentUser();
    const curRoom = state.currentRoom;
    const effectiveOpAuthor = String(state.opAuthor || curRoom?.opAuthor || curRoom?.opObj?.author || "").trim().toLowerCase();
    const effectiveOpUid = String(curRoom?.opUid || curRoom?.opObj?.uid || "").trim();
    const curUid = state.currentUserId ? String(state.currentUserId).trim() : "";
    const curUserName = String(state.currentUser || "").trim().toLowerCase();
    const isPostOwner = Boolean(
      (curUid && effectiveOpUid && curUid === effectiveOpUid) ||
      (curUserName && effectiveOpAuthor && curUserName === effectiveOpAuthor)
    );
    const isMyPost = Boolean(isPostOwner && !isOpCard && obj.floorId !== "0");
    let hasNativePin = false;
    if (isNativePage && !isOpCard && obj.floorId !== "0") {
      const nativeLi = (_nativeFloorMap && _nativeFloorMap.get(String(obj.floorId))) || document.querySelector(`#nsk-frame [id="${CSS.escape(String(obj.floorId))}"].content-item`);
      hasNativePin = Boolean(findNativePinMenuItem(nativeLi));
    }

    const btnQuote = document.createElement("button");
    btnQuote.type = "button";
    btnQuote.className = "nsc-hb-btn";
    btnQuote.title = `引用 #${obj.floorId}`;
    btnQuote.innerHTML = ICONS.quote;
    btnQuote.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "引用", isNativePage, reactionsEl, bar);
    });

    const btnReply = document.createElement("button");
    btnReply.type = "button";
    btnReply.className = "nsc-hb-btn";
    btnReply.title = `回复 #${obj.floorId}`;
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
      btnPin.className = "nsc-hb-btn is-pin";
      syncPinButton(btnPin, obj.floorId, obj.pinned);
      btnPin.innerHTML = ICONS.pin;
      btnPin.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleCommentPin(obj, btnPin);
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
      btnEdit.title = isOpCard || obj.floorId === "0" ? "编辑主题" : `编辑 #${obj.floorId}`;
      btnEdit.innerHTML = ICONS.edit;
      btnEdit.addEventListener("click", (e) => {
        e.stopPropagation();
        openEditModal(obj, isOpCard || obj.floorId === "0");
      });
      bar.appendChild(btnEdit);
    }

    return bar;
  }

  const NSC_BQ_COLLAPSED_LIMIT = 76;
  const NSC_BQ_INTERACTIVE_SEL = "a, button, summary, details, input, label, video, iframe, pre, .nsc-sd-card, .nsc-vote-card, .nsk-magic-tabs, .nsc-img-link-wrap, .nsc-zoomable-img";

  function syncBlockquoteToggleButton(bq) {
    if (!bq) return;
    const isCollapsible = bq.classList.contains("is-collapsible");
    const isExpanded = bq.classList.contains("is-expanded");
    let btn = bq._nscBqToggleBtn || null;
    if (isCollapsible) {
      if (!btn && bq.parentNode && typeof document.createElement === "function") {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nsc-bq-toggle";
        btn._nscBqTarget = bq;
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleCollapsibleBlockquote(bq);
        });
        bq._nscBqToggleBtn = btn;
        if (typeof bq.insertAdjacentElement === "function") {
          bq.insertAdjacentElement("afterend", btn);
        } else if (typeof bq.parentNode.insertBefore === "function") {
          bq.parentNode.insertBefore(btn, bq.nextSibling || null);
        }
      }
      if (btn) {
        if (typeof btn.setAttribute === "function") {
          btn.setAttribute("aria-expanded", isExpanded ? "true" : "false");
        }
        btn.textContent = isExpanded ? "收起引用 ▴" : "展开完整引用 ▾";
        btn.title = isExpanded ? "收起引用内容" : "展开查看完整引用";
      }
      bq.title = isExpanded ? "点击收起引用" : "点击展开完整引用";
    } else {
      if (btn && typeof btn.remove === "function") btn.remove();
      bq._nscBqToggleBtn = null;
      if (typeof bq.removeAttribute === "function") bq.removeAttribute("title");
    }
  }

  function toggleCollapsibleBlockquote(bq) {
    if (!bq || !bq.classList.contains("is-collapsible")) return false;
    const expanded = bq.classList.toggle("is-expanded");
    syncBlockquoteToggleButton(bq);
    const chunkEl = typeof bq.closest === "function" ? bq.closest(".nsc-page-chunk[data-page]") : null;
    const chunkPage = Number(chunkEl?.dataset?.page);
    if (chunkEl && chunkPage && state.currentRoom && typeof syncChunkEstimatedHeight === "function") {
      syncChunkEstimatedHeight(state.currentRoom, chunkEl, chunkPage);
    }
    return expanded;
  }

  const _bqPendingSet = new Set();
  let _bqMeasureRaf = 0;

  function clearPendingBlockquoteMeasures() {
    if (_bqMeasureRaf && typeof cancelAnimationFrame === "function") {
      try { cancelAnimationFrame(_bqMeasureRaf); } catch (_) {}
    }
    _bqMeasureRaf = 0;
    _bqPendingSet.clear();
  }

  function flushPendingBlockquoteMeasures() {
    if (_bqMeasureRaf && typeof cancelAnimationFrame === "function") {
      try { cancelAnimationFrame(_bqMeasureRaf); } catch (_) {}
      _bqMeasureRaf = 0;
    }
    if (_bqPendingSet.size === 0) return;
    const items = Array.from(_bqPendingSet);
    _bqPendingSet.clear();
    // Phase 1: strictly read-only pass (batch all layout metrics before any DOM mutation)
    const writes = [];
    for (const bq of items) {
      if (!bq || bq.isConnected === false) continue;
      const hadCollapsible = bq.classList.contains("is-collapsible");
      const hadExpanded = bq.classList.contains("is-expanded");
      const hasBtn = Boolean(bq._nscBqToggleBtn);
      if (
        bq.classList.contains("markdown-alert") ||
        (typeof bq.querySelector === "function" && (bq.querySelector(".markdown-alert") || bq.querySelector(".nsc-sd-card, .nsc-vote-card"))) ||
        (typeof bq.closest === "function" && bq.closest(".nsc-msg.is-op-card"))
      ) {
        if (hadCollapsible || hadExpanded || hasBtn) {
          writes.push({ bq, clear: true });
        }
        continue;
      }
      if (hadExpanded) {
        if (!hadCollapsible || !hasBtn) {
          writes.push({ bq, overflows: true });
        }
        continue;
      }
      const ch = Number(bq.clientHeight) || 0;
      const sh = Number(bq.scrollHeight) || 0;
      if (ch <= 0 && sh <= 0) continue;
      const overflows = sh > Math.max(ch, NSC_BQ_COLLAPSED_LIMIT) + 6;
      if (overflows !== hadCollapsible || (overflows && !hasBtn) || (!overflows && hasBtn)) {
        writes.push({ bq, overflows });
      }
    }
    // Phase 2: strictly write-only pass (apply classes and mount/unmount toggle buttons)
    for (const w of writes) {
      if (w.clear) {
        w.bq.classList.remove("is-collapsible", "is-expanded");
        syncBlockquoteToggleButton(w.bq);
      } else {
        w.bq.classList.toggle("is-collapsible", Boolean(w.overflows));
        syncBlockquoteToggleButton(w.bq);
      }
    }
  }

  function queueBlockquoteMeasures(bqs) {
    for (const bq of bqs) {
      if (bq) _bqPendingSet.add(bq);
    }
    if (_bqPendingSet.size === 0) return;
    if (typeof requestAnimationFrame === "function") {
      if (!_bqMeasureRaf) {
        _bqMeasureRaf = requestAnimationFrame(() => {
          _bqMeasureRaf = 0;
          flushPendingBlockquoteMeasures();
        });
      }
    } else {
      flushPendingBlockquoteMeasures();
    }
  }

  function refreshCollapsibleBlockquotes(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const bqs = Array.from(rootEl.querySelectorAll("blockquote"));
    if (bqs.length === 0) return;
    for (const bq of bqs) _bqPendingSet.add(bq);
    flushPendingBlockquoteMeasures();
    if (typeof requestAnimationFrame === "function") {
      queueBlockquoteMeasures(bqs);
    }
  }

  function bindCollapsibleBlockquotes(containerEl) {
    if (!containerEl || typeof containerEl.querySelectorAll !== "function") return;
    const bqs = Array.from(containerEl.querySelectorAll("blockquote"));
    if (bqs.length === 0) return;
    const pending = [];
    for (const bq of bqs) {
      if (
        bq.classList.contains("markdown-alert") ||
        (typeof bq.querySelector === "function" && (bq.querySelector(".markdown-alert") || bq.querySelector(".nsc-sd-card, .nsc-vote-card"))) ||
        (typeof bq.closest === "function" && bq.closest(".nsc-msg.is-op-card"))
      ) {
        continue;
      }
      pending.push(bq);
      if (bq.dataset && bq.dataset.nscBqBound === "1") continue;
      if (bq.dataset) bq.dataset.nscBqBound = "1";
      bq.addEventListener("click", (e) => {
        if (!bq.classList.contains("is-collapsible")) return;
        if (e.target && typeof e.target.closest === "function" && e.target.closest(NSC_BQ_INTERACTIVE_SEL)) return;
        try {
          const sel = typeof window !== "undefined" && typeof window.getSelection === "function" ? window.getSelection() : null;
          if (sel && String(sel.toString() || "").trim().length > 0) return;
        } catch (_) {}
        e.stopPropagation();
        toggleCollapsibleBlockquote(bq);
      });
      if (typeof bq.querySelectorAll === "function") {
        for (const img of bq.querySelectorAll("img")) {
          if (!img.complete && typeof img.addEventListener === "function") {
            img.addEventListener("load", () => queueBlockquoteMeasures([bq]), { once: true });
          }
        }
      }
    }
    if (pending.length === 0) return;
    if (containerEl.isConnected !== false) {
      for (const bq of pending) _bqPendingSet.add(bq);
      flushPendingBlockquoteMeasures();
    } else {
      queueBlockquoteMeasures(pending);
    }
  }

  function createThreadItemNode(ch, parentObj, isNativePage, floorColorMap = null) {
    const fMap = floorColorMap || (state.currentRoom && state.currentRoom.floorColorMap);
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
    ti.dataset.page = String(ch.pageNum || parentObj?.pageNum || 1);
    if (ch.commentId) ti.dataset.commentId = String(ch.commentId);
    ti.dataset.author = ch.author;
    ti.dataset.uid = ch.uid || "";
    const chLvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(ch.level) : 0;
    const chFloorSlot = fMap && fMap.has(String(ch.floorId)) ? String(fMap.get(String(ch.floorId))) : "";
    const safeChAv = (ch.avatar && typeof safeUrl === "function" ? safeUrl(ch.avatar, true) : ch.avatar) || "/static/image/favicon/android-chrome-192x192.png";
    ti.innerHTML = `
      <img class="nsc-t-avatar" src="${escHtml(safeChAv)}" loading="lazy" decoding="async" alt="${escHtml(ch.author)}" />
      <div class="nsc-thread-body">
        <div class="nsc-thread-meta">
          <button type="button" class="nsc-msg-author"></button>
          ${ch.level ? `<span class="nsc-lv-pill"${chLvNum > 0 ? ` data-lv="${escHtml(String(chLvNum))}"` : ""}>${escHtml(ch.level)}</span>` : ""}
          ${ch.isOp ? `<span class="nsc-op-pill">楼主</span>` : ""}
          ${renderRoleBadgesHtml(ch.badges)}
          <span class="nsc-floor-tag${ch.isOp ? " is-op-floor" : ""}" data-floor-tag="${escHtml(ch.floorId)}"${chFloorSlot ? ` data-floor-color="${escHtml(chFloorSlot)}"` : ""}>#${escHtml(ch.floorId)}</span>
          ${ch.pinned ? `<span class="nsc-pin-pill">${ICONS.pin}<span>置顶</span></span>` : ""}
          <span>${escHtml(ch.timeText || "")}</span>
          ${ch.editedTimeText ? `<span class="nsc-edited-time" title="编辑于 ${escHtml(ch.editedTimeTitle || ch.editedTimeText)}">编辑于 ${escHtml(ch.editedTimeText)}</span>` : ""}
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
    runBubbleEnhancers(tc, { isThread: true, isOpCard: false, obj: ch, floorColorMap: fMap });
    bindCollapsibleBlockquotes(tc);
    const chReactions = ti.querySelector(".nsc-reactions");
    renderReactionPills(chReactions, ch, isNativePage);
    const chBar = buildHoverBar(ch, isNativePage, chReactions, true);
    const chMeta = ti.querySelector(".nsc-thread-meta");
    if (chMeta) chMeta.appendChild(chBar);
    return ti;
  }

  function appendThreadChildrenInPlace(parentEl, parentRoot, newChildObjs, room, opts = {}) {
    if (!parentEl || !parentRoot || !Array.isArray(newChildObjs) || newChildObjs.length === 0) return false;
    const mainCol = typeof parentEl.querySelector === "function" ? parentEl.querySelector(".nsc-msg-main") : null;
    if (!mainCol) return false;

    const fMap = room && room.floorColorMap;
    const isNativePage = Boolean(room && room.isNativePage);
    if (parentEl.classList) {
      parentEl.classList.add("has-thread");
      if (parentRoot.isOp || (Array.isArray(parentRoot.children) && parentRoot.children.some((c) => c && c.isOp))) {
        parentEl.classList.add("nsc-has-op");
      }
    }

    let threadWrap = typeof mainCol.querySelector === "function" ? mainCol.querySelector(".nsc-thread-wrap") : null;
    if (!threadWrap) {
      threadWrap = document.createElement("div");
      threadWrap.className = "nsc-thread-wrap" + (isThreadCollapsedForFloor(parentRoot.floorId) ? " is-collapsed" : "");
      mainCol.appendChild(threadWrap);
    }

    const existingIds = new Set();
    if (typeof threadWrap.querySelectorAll === "function") {
      for (const el of threadWrap.querySelectorAll(".nsc-thread-item[data-floor]")) {
        if (el.dataset?.floor) existingIds.add(String(el.dataset.floor));
      }
    }

    const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const host = frag || threadWrap;
    let appended = 0;
    for (const ch of newChildObjs) {
      if (!ch || existingIds.has(String(ch.floorId))) continue;
      existingIds.add(String(ch.floorId));
      host.appendChild(createThreadItemNode(ch, parentRoot, isNativePage, fMap));
      appended++;
    }
    if (frag && appended > 0) threadWrap.appendChild(frag);

    const reactionsEl = typeof mainCol.querySelector === "function"
      ? (mainCol.querySelector(":scope > .nsc-reactions") || mainCol.querySelector(".nsc-reactions"))
      : null;
    if (reactionsEl) {
      renderReactionPills(reactionsEl, parentRoot, isNativePage, parentRoot.floorId === "0");
    }

    if (!opts || !opts.skipHeightSync) {
      const chunkEl = typeof parentEl.closest === "function" ? parentEl.closest(".nsc-page-chunk[data-page]") : null;
      const chunkPage = Number(chunkEl?.dataset?.page);
      if (chunkEl && chunkPage && !(chunkEl.classList && chunkEl.classList.contains("is-dehydrated"))) {
        syncChunkEstimatedHeight(room, chunkEl, chunkPage);
      }
    }
    return true;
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
    wrap.dataset.page = String(obj.pageNum || 1);
    if (obj.commentId) wrap.dataset.commentId = String(obj.commentId);
    wrap.dataset.author = obj.author;
    wrap.dataset.uid = obj.uid || "";

    const avatarCol = document.createElement("div");
    avatarCol.className = "nsc-avatar-col";
    const avBtn = document.createElement("button");
    avBtn.type = "button";
    avBtn.className = "nsc-avatar-btn";
    avBtn.title = `查看 ${obj.author} 的名片与签名`;
    const safeAv = (obj.avatar && typeof safeUrl === "function" ? safeUrl(obj.avatar, true) : obj.avatar) || "/static/image/favicon/android-chrome-192x192.png";
    avBtn.innerHTML = `<img src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="${escHtml(obj.author)}" />`;
    avBtn.addEventListener("click", () => openUserProfileModal(obj));
    avatarCol.appendChild(avBtn);

    const mainCol = document.createElement("div");
    mainCol.className = "nsc-msg-main";

    const meta = document.createElement("div");
    meta.className = "nsc-msg-meta";
    const objLvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(obj.level) : 0;
    const fMap = state.currentRoom && state.currentRoom.floorColorMap;
    const objFloorSlot = fMap && fMap.has(String(obj.floorId)) ? String(fMap.get(String(obj.floorId))) : "";
    meta.innerHTML = `
      <button type="button" class="nsc-msg-author"></button>
      ${obj.level ? `<span class="nsc-lv-pill"${objLvNum > 0 ? ` data-lv="${escHtml(String(objLvNum))}"` : ""}>${escHtml(obj.level)}</span>` : ""}
      ${obj.isOp ? `<span class="nsc-op-pill">楼主</span>` : ""}
      ${renderRoleBadgesHtml(obj.badges)}
      <span class="nsc-floor-tag ${obj.isOp ? "is-op-floor" : ""}" data-floor-tag="${escHtml(obj.floorId)}"${objFloorSlot ? ` data-floor-color="${escHtml(objFloorSlot)}"` : ""}>#${escHtml(obj.floorId)}</span>
      ${obj.pinned ? `<span class="nsc-pin-pill">${ICONS.pin}<span>置顶</span></span>` : (obj._isHot && !isOpCard ? `<span class="nsc-hot-pill">${ICONS.flame || ""}<span>Hot</span></span>` : "")}
      ${obj.timeText ? `<span title="${escHtml(obj.timeTitle)}">${escHtml(obj.timeText)}</span>` : ""}
      ${obj.editedTimeText ? `<span class="nsc-edited-time" title="编辑于 ${escHtml(obj.editedTimeTitle || obj.editedTimeText)}">编辑于 ${escHtml(obj.editedTimeText)}</span>` : ""}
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
    runBubbleEnhancers(bubble, { isThread: false, isOpCard, obj, floorColorMap: fMap });
    bindCollapsibleBlockquotes(bubble);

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
        threadWrap.appendChild(createThreadItemNode(ch, obj, isNativePage, fMap));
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
      const nextPinned = readNativePinState(el);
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
      if (nextPinned !== null && nextPinned !== obj.pinned) {
        obj.pinned = nextPinned;
        syncPinBadgeInDom(obj.floorId, obj.pinned);
      }
    };
    if (room.opObj) syncObjFromEl(room.opObj, floorIdx.get("0") || document.querySelector("#nsk-frame .nsk-post .content-item"));
    for (const c of room.flatComments) {
      syncObjFromEl(c, floorIdx.get(String(c.floorId)) || (c.floorId ? document.querySelector(`#nsk-frame ul.comments li.content-item[id="${CSS.escape(String(c.floorId))}"]`) : null));
    }
  }

  function applyMessageFilters(scopeEl = null) {
    const msgsEl = scopeEl || document.getElementById("nsc-chat-messages");
    if (!msgsEl || typeof msgsEl.querySelectorAll !== "function") return;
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
    if (!scopeEl && state.currentRoom && state.currentRoom._chunkRootsMap instanceof Map) {
      const hasAnyFilter = Boolean(state.onlyOp || state.onlyMember || (state.blacklist && state.blacklist.length > 0));
      for (const chunkEl of msgsEl.querySelectorAll(".nsc-page-chunk.is-dehydrated[data-page]")) {
        const p = Number(chunkEl.dataset?.page);
        const pageRoots = state.currentRoom._chunkRootsMap.get(p) || [];
        const anyVisible = !hasAnyFilter || pageRoots.some((r) => isRootVisibleByFilter(r));
        chunkEl.classList.toggle("is-hidden-filter", !anyVisible);
      }
    }
  }
