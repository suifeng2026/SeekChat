  async function fetchPostPageDoc(url, opts = {}) {
    const fetchOpts = { credentials: "include" };
    if (opts.signal) fetchOpts.signal = opts.signal;
    if (opts.cache) fetchOpts.cache = opts.cache;
    const resp = await fetchWithTimeout(url, fetchOpts);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return new DOMParser().parseFromString(await resp.text(), "text/html");
  }

  function preparePostedCommentRefresh(room, content, uid, current) {
    // 不假设提交响应含楼层 ID；读回不能明确识别新回复时，回到引用楼层。
    const ref = content.match(/^(?:>[ \t]*)?@[^\n]+?[ \t]+#(\d+)(?=\s|$)/)?.[1];
    const knownFloors = ref ? new Set(getRoomThreadComments(room).map((c) => String(c.floorId))) : null;
    const plainReply = /^@[^\n]+?[ \t]+#\d+[ \t]+[^\n`*_~<>&\[\]\\]+$/.test(content);
    const firstTail = getRoomTotalPages(room);
    const startedAt = Date.now();
    const minCreatedAt = Math.floor((startedAt - 5000) / 1000) * 1000;
    const submittedFrom = _activeJumpTarget;
    const canRefresh = () => current() && submittedFrom === _activeJumpTarget;
    const matches = new Map();
    const fetchPage = async (page) => {
      const doc = await fetchPostPageDoc(`/post-${room.pid}-${page}`, { cache: "no-store" });
      if (!canRefresh()) return null;
      // 登录页不代表刷新成功。
      if (!doc.querySelector(".nsk-post .content-item")) throw new Error("帖子刷新无效");
      if (ref && /^[1-9]\d*$/.test(String(uid))) {
        const meta = extractPostMetaFromTempScript(doc);
        for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
          if (!/^[1-9]\d*$/.test(el.id) || knownFloors.has(el.id)) continue;
          const time = el.querySelector(".date-created time");
          const createdAt = parseFlexibleDate(time?.getAttribute("datetime") || time?.getAttribute("title"));
          if (!Number.isFinite(createdAt) || createdAt < minCreatedAt) continue;
          const md = meta.get(el.id)?.rawMarkdown;
          if (md) {
            if (md.replace(/\r\n?/g, "\n").trim() !== content) continue;
          } else if (plainReply) {
            // Without source Markdown only match a plain one-paragraph reply verbatim.
            const p = el.querySelector("article.post-content > p:only-child");
            if (!p || p.querySelector(":not(a)") || p.textContent.trim() !== content) continue;
          }
          const obj = extractCommentObject(el, false, page, meta);
          if (obj.uid === String(uid) && obj.replyToFloor === ref) matches.set(obj.floorId, obj);
        }
      }
      return doc;
    };
    return async () => {
      if (!canRefresh()) return;
      let refreshError;
      let tail = firstTail;
      let tailDoc = null;
      try {
        const doc = await fetchPage(firstTail);
        if (!doc || !canRefresh()) return;
        tail = Math.max(firstTail, ...parsePagesFromDoc(doc, room.pid).map((p) => p.num));
        tailDoc = tail === firstTail ? doc : await fetchPage(tail);
        if (!tailDoc || !canRefresh()) return;
        let added = Number(appendRoomCommentsIncrementally(room, doc, firstTail)) || 0;
        if (tail !== firstTail) added += Number(appendRoomCommentsIncrementally(room, tailDoc, tail)) || 0;
        if (((!ref && state.loadedPages.has(tail) && added === 0) || (ref && matches.size === 0)) && typeof setTimeout === "function") {
          await new Promise((r) => setTimeout(r, 360));
          if (!canRefresh()) return;
          const retryDoc = await fetchPage(tail);
          if (!retryDoc || !canRefresh()) return;
          const nextTail = Math.max(tail, ...parsePagesFromDoc(retryDoc, room.pid).map((p) => p.num));
          const nextTailDoc = nextTail === tail ? retryDoc : await fetchPage(nextTail);
          if (!nextTailDoc || !canRefresh()) return;
          tail = nextTail;
          tailDoc = nextTailDoc;
          added += Number(appendRoomCommentsIncrementally(room, retryDoc, tail)) || 0;
          if (nextTail !== tail) added += Number(appendRoomCommentsIncrementally(room, nextTailDoc, nextTail)) || 0;
        }
        if (!ref) {
          if (!state.loadedPages.has(tail)) {
            await navigateToRoomPage(room, tail, { pageDoc: tailDoc, toBottom: true });
          } else if (current()) {
            const msgsEl = document.getElementById("nsc-chat-messages");
            if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
          }
          return;
        }
      } catch (err) {
        refreshError = err;
      }
      if (ref && canRefresh()) {
        const match = !refreshError && matches.size === 1 ? matches.values().next().value : null;
        if (match) {
          if (ref === "0") {
            if (!state.loadedPages.has(tail) && tailDoc) {
              await navigateToRoomPage(room, tail, { pageDoc: tailDoc, toBottom: true });
              return;
            }
            if (await jumpToFloor(match.floorId, { instant: true, current, expandThread: true })) return;
          } else if (room.flatComments.some((c) => c.floorId === ref)) {
            // A verified remote reply can appear in its thread without claiming its page is loaded.
            if (!room.flatComments.some((c) => c.floorId === match.floorId)) {
              room.threadReplyCache ??= new Map();
              match.isOp ||= Boolean(state.opAuthor && match.author === state.opAuthor);
              room.threadReplyCache.set(match.floorId, match);
              renderChatRoom(room, true);
            }
            if (await jumpToFloor(match.floorId, { instant: true, current, expandThread: true })) return;
          }
        }
        if (current() && !await jumpToFloor(ref, { instant: true, current, expandThread: true })) {
          refreshError ||= new Error("引用楼层未找到");
        }
      }
      if (refreshError) throw refreshError;
    };
  }

  function getRoomThreadComments(room) {
    if (!room.threadReplyCache?.size) return room.flatComments;
    const loaded = new Set(room.flatComments.map((comment) => comment.floorId));
    return room.flatComments.concat([...room.threadReplyCache.values()].filter(
      (comment) => loaded.has(comment.replyToFloor) && !loaded.has(comment.floorId)
    ));
  }

  function getRoomTotalPages(room) {
    if (!room || !Array.isArray(room.pages) || room.pages.length === 0) return 1;
    let maxNum = room.pages.length;
    for (const p of room.pages) {
      const n = Number(p && p.num) || 0;
      if (n > maxNum) maxNum = n;
    }
    return Math.max(1, maxNum);
  }

  function mergePostPageComments(room, doc, pageNum, outAdded = null) {
    if (!room || !doc) return 0;
    const tempMetaMap = extractPostMetaFromTempScript(doc);
    if (pageNum === 1 && !room.opObj) {
      const opNode = doc.querySelector(".nsk-post .content-item");
      if (opNode) {
        room.opObj = extractCommentObject(opNode, true, 1, tempMetaMap);
        state.opAuthor = room.opObj.author;
      }
    }
    const seenFloors = new Set(room.flatComments.map((c) => c.floorId));
    let added = 0;
    for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && seenFloors.has(obj.floorId)) continue;
      if (obj.floorId) seenFloors.add(obj.floorId);
      if (state.opAuthor && obj.author === state.opAuthor) obj.isOp = true;
      room.flatComments.push(obj);
      room.threadReplyCache?.delete(obj.floorId);
      if (Array.isArray(outAdded)) outAdded.push(obj);
      added++;
    }
    for (const np of parsePagesFromDoc(doc, room.pid)) {
      if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
    }
    room.pages.sort((a, b) => a.num - b.num);
    if (state.loadedPages.size === 0 || state.loadedPages.has(pageNum)) {
      state.loadedPages.add(pageNum);
    } else {
      const minL = Math.min(...Array.from(state.loadedPages));
      const maxL = Math.max(...Array.from(state.loadedPages));
      if (pageNum === maxL + 1 || pageNum === minL - 1) {
        state.loadedPages.add(pageNum);
      }
    }
    return added;
  }

  function appendRoomCommentsIncrementally(room, doc, pageNum) {
    if (!room || !doc || state.activePmPeer || state.currentRoom !== room) return 0;
    const loadedArr = Array.from(state.loadedPages);
    const isContiguous =
      loadedArr.length === 0 ||
      state.loadedPages.has(pageNum) ||
      pageNum === Math.max(...loadedArr) + 1 ||
      pageNum === Math.min(...loadedArr) - 1;
    if (!isContiguous) {
      // 后台刷新若落在未连续加载的远端尾页，仅更新总页数元数据，避免 {1, 10} 断层锁死中间页瀑布流
      for (const np of parsePagesFromDoc(doc, room.pid)) {
        if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
      }
      room.pages.sort((a, b) => a.num - b.num);
      syncChatSubtitleStats(room);
      syncChatPagerUi(room);
      syncPageRailUi(room);
      return 0;
    }
    const newObjs = [];
    const added = mergePostPageComments(room, doc, pageNum, newObjs);
    if (added <= 0) return 0;

    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl || !msgsEl.querySelector(".nsc-msg")) {
      renderChatRoom(room, true);
      return added;
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(getRoomThreadComments(room));
    room.floorColorMap = computeRoomFloorColorMap(room, roots);
    const rootByFloor = new Map(roots.map((r) => [String(r.floorId), r]));
    const insertBeforeEl = msgsEl.querySelector("#nsc-waterfall-status") || null;

    const existingDividers = new Set(
      Array.from(msgsEl.querySelectorAll(".nsc-page-divider")).map((d) => String(d.dataset.page || d.textContent.trim()))
    );

    const totalPages = getRoomTotalPages(room);
    const updatedRoots = new Set();
    for (const obj of newObjs) {
      if (rootByFloor.has(String(obj.floorId))) {
        if (totalPages > 1 && obj.pageNum) {
          const pageKey = String(obj.pageNum);
          if (!existingDividers.has(pageKey)) {
            existingDividers.add(pageKey);
            const div = document.createElement("div");
            div.className = "nsc-page-divider";
            div.dataset.page = pageKey;
            div.textContent = `第 ${obj.pageNum} 页`;
            msgsEl.insertBefore(div, insertBeforeEl);
          }
        }
        if (!document.getElementById(`nsc-floor-${obj.floorId}`)) {
          msgsEl.insertBefore(createMessageNode(obj, false, room.isNativePage), insertBeforeEl);
        }
      } else {
        const parentRoot = roots.find((r) => r.children && r.children.some((ch) => String(ch.floorId) === String(obj.floorId)));
        if (parentRoot && !updatedRoots.has(parentRoot.floorId)) {
          updatedRoots.add(parentRoot.floorId);
          const oldEl = document.getElementById(`nsc-floor-${parentRoot.floorId}`);
          if (oldEl) oldEl.replaceWith(createMessageNode(parentRoot, false, room.isNativePage));
        }
      }
    }

    syncChatSubtitleStats(room);
    const wfTip = document.getElementById("nsc-waterfall-status");
    if (wfTip) {
      const maxLoaded = Math.max(...Array.from(state.loadedPages));
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层";
    }
    applyMessageFilters();
    syncChatPagerUi(room);
    syncPageRailUi(room);
    enrichVisibleMemberBadges();
    return added;
  }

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

  function hideChatPager() {
    const host = document.getElementById("nsc-header-pager-host");
    if (host) {
      host.style.display = "none";
      host.innerHTML = "";
    }
  }

  function hidePageRail() {
    const stage = document.getElementById("nsc-chat-stage");
    const rail = document.getElementById("nsc-page-rail");
    if (stage) stage.classList.remove("has-page-rail");
    if (rail) {
      rail.style.display = "none";
      rail.classList.remove("is-scrubbing");
      delete rail.dataset.railSig;
      rail.innerHTML = "";
    }
  }

  function renderChatPagerInto(wrapEl, room) {
    if (!wrapEl || !room) return;
    const totalPages = getRoomTotalPages(room);
    if (totalPages <= 1) {
      wrapEl.innerHTML = "";
      return;
    }
    const curPage = Math.min(totalPages, Math.max(1, room.currentPageNum || parsePageNumFromUrl(room.url) || 1));
    const winItems = typeof computePagerWindow === "function"
      ? computePagerWindow(curPage, totalPages)
      : Array.from({ length: totalPages }, (_, i) => ({ type: "page", page: i + 1 }));

    const pager = document.createElement("div");
    pager.className = "nsc-chat-pager";
    pager.setAttribute("role", "navigation");
    pager.setAttribute("aria-label", "帖子分页");

    const mkNavBtn = (label, target, cls, disabled, title) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nsc-pager-btn ${cls}`;
      btn.textContent = label;
      btn.title = title;
      btn.disabled = Boolean(disabled);
      btn.addEventListener("click", () => navigateToRoomPage(room, target));
      return btn;
    };

    pager.appendChild(mkNavBtn("‹", Math.max(1, curPage - 1), "is-step", curPage <= 1, "上一页"));

    for (const it of winItems) {
      if (it.type === "ellipsis") {
        const sp = document.createElement("span");
        sp.className = "nsc-pager-ellipsis";
        sp.textContent = "...";
        pager.appendChild(sp);
        continue;
      }
      const pNum = it.page;
      const pb = document.createElement("button");
      pb.type = "button";
      pb.dataset.page = String(pNum);
      const isLoaded = state.loadedPages.has(pNum);
      const isCurrent = pNum === curPage;
      pb.className = "nsc-pager-btn" + (isCurrent ? " is-current" : "") + (isLoaded ? " is-loaded" : "");
      pb.textContent = String(pNum);
      const edgeHint = pNum === 1 ? "首页 · " : (pNum === totalPages ? "尾页 · " : "");
      pb.title = isCurrent
        ? `${edgeHint}当前第 ${pNum} 页`
        : (isLoaded ? `${edgeHint}定位到第 ${pNum} 页` : `${edgeHint}加载第 ${pNum} 页`);
      pb.addEventListener("click", () => navigateToRoomPage(room, pNum));
      pager.appendChild(pb);
    }

    pager.appendChild(mkNavBtn("›", Math.min(totalPages, curPage + 1), "is-step", curPage >= totalPages, "下一页"));

    const lbl = document.createElement("span");
    lbl.className = "nsc-header-pager-lbl";
    lbl.textContent = "页:";

    wrapEl.innerHTML = "";
    wrapEl.appendChild(lbl);
    wrapEl.appendChild(pager);
  }

  function syncChatPagerUi(room) {
    const host = document.getElementById("nsc-header-pager-host");
    if (!host) return;
    const totalPages = getRoomTotalPages(room);
    if (!room || state.activePmPeer || totalPages <= 1) {
      hideChatPager();
      return;
    }
    host.style.display = "inline-flex";
    renderChatPagerInto(host, room);
  }

  function syncPageRailUi(room) {
    const stage = document.getElementById("nsc-chat-stage");
    const rail = document.getElementById("nsc-page-rail");
    if (!stage || !rail) return;
    const totalPages = getRoomTotalPages(room);
    if (!room || state.activePmPeer || totalPages <= 5) {
      hidePageRail();
      return;
    }

    const curPage = Math.min(totalPages, Math.max(1, room.currentPageNum || parsePageNumFromUrl(room.url) || 1));
    stage.classList.add("has-page-rail");
    rail.style.display = "flex";

    const sig = `${room.pid}:${totalPages}`;
    if (rail.dataset.railSig !== sig) {
      rail.dataset.railSig = sig;
      const anchors = typeof computeRailAnchors === "function"
        ? computeRailAnchors(totalPages, 11)
        : Array.from({ length: totalPages }, (_, i) => i + 1);

      rail.innerHTML = "";
      for (const pNum of anchors) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nsc-rail-item";
        btn.dataset.page = String(pNum);
        btn.textContent = String(pNum);
        btn.setAttribute("aria-label", `第 ${pNum} 页`);
        btn.addEventListener("click", (e) => {
          if (rail.dataset.justScrubbed === "1") {
            delete rail.dataset.justScrubbed;
            e.preventDefault();
            return;
          }
          navigateToRoomPage(state.currentRoom || room, pNum);
        });
        rail.appendChild(btn);
      }

      let scrubbing = false;
      let startY = 0;
      let moved = false;
      let scrubPage = curPage;
      let capturedPid = null;

      const calcPageFromY = (clientY) => {
        const rRect = rail.getBoundingClientRect();
        const pad = 6;
        const usable = Math.max(1, rRect.height - pad * 2);
        const ratio = Math.max(0, Math.min(1, (clientY - rRect.top - pad) / usable));
        return Math.min(totalPages, Math.max(1, Math.round(1 + ratio * (totalPages - 1))));
      };

      const highlightRailPage = (targetP) => {
        let bestBtn = null;
        let bestD = Infinity;
        rail.querySelectorAll(".nsc-rail-item[data-page]").forEach((btn) => {
          const d = Math.abs(Number(btn.dataset.page) - targetP);
          if (d < bestD) {
            bestD = d;
            bestBtn = btn;
          }
        });
        rail.querySelectorAll(".nsc-rail-item[data-page]").forEach((btn) => {
          btn.classList.toggle("is-current", btn === bestBtn);
        });
      };

      rail.onpointerdown = (e) => {
        if (e.button !== 0) return;
        scrubbing = true;
        moved = false;
        startY = e.clientY;
        capturedPid = null;
        scrubPage = calcPageFromY(e.clientY);
      };
      rail.onpointermove = (e) => {
        if (!scrubbing) return;
        if (!moved && Math.abs(e.clientY - startY) > 4) {
          moved = true;
          rail.classList.add("is-scrubbing");
          try {
            rail.setPointerCapture(e.pointerId);
            capturedPid = e.pointerId;
          } catch (_) {}
        }
        if (moved) {
          scrubPage = calcPageFromY(e.clientY);
          highlightRailPage(scrubPage);
        }
      };
      const finishScrub = () => {
        if (!scrubbing) return;
        scrubbing = false;
        rail.classList.remove("is-scrubbing");
        if (capturedPid !== null) {
          try {
            if (rail.hasPointerCapture && rail.hasPointerCapture(capturedPid)) {
              rail.releasePointerCapture(capturedPid);
            }
          } catch (_) {}
          capturedPid = null;
        }
        if (moved) {
          rail.dataset.justScrubbed = "1";
          setTimeout(() => { delete rail.dataset.justScrubbed; }, 60);
          navigateToRoomPage(state.currentRoom || room, scrubPage);
        }
      };
      rail.onpointerup = finishScrub;
      rail.onpointercancel = finishScrub;
    }

    let nearestAnchor = curPage;
    let bestDist = Infinity;
    rail.querySelectorAll(".nsc-rail-item[data-page]").forEach((btn) => {
      const p = Number(btn.dataset.page);
      const d = Math.abs(p - curPage);
      if (d < bestDist) {
        bestDist = d;
        nearestAnchor = p;
      }
    });
    rail.querySelectorAll(".nsc-rail-item[data-page]").forEach((btn) => {
      const p = Number(btn.dataset.page);
      btn.classList.toggle("is-loaded", state.loadedPages.has(p));
      btn.classList.toggle("is-current", p === nearestAnchor);
    });
  }

  function syncActivePageFromScroll() {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid) return;
    if (Date.now() < (state._suppressWaterfallUntil || 0)) return;
    const totalPages = getRoomTotalPages(room);
    if (totalPages <= 1) return;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;

    const cTop = msgsEl.getBoundingClientRect().top + 56;
    let activePage = room.currentPageNum || 1;
    const nodes = msgsEl.querySelectorAll(".nsc-page-divider[data-page], .nsc-msg[data-page]:not(.is-hidden-filter)");
    if (msgsEl.scrollTop <= 12) {
      activePage = Math.min(...Array.from(state.loadedPages));
    } else {
      for (const el of nodes) {
        const p = Number(el.dataset.page);
        if (!p) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= cTop) {
          activePage = p;
        } else {
          break;
        }
      }
    }

    if (activePage !== room.currentPageNum) {
      room.currentPageNum = activePage;
      syncChatPagerUi(room);
      syncPageRailUi(room);
    }
  }

  async function navigateToRoomPage(room, targetPage, { pageDoc = null, toBottom = false } = {}) {
    if (!room || state.activePmPeer) return;
    const totalPages = getRoomTotalPages(room);
    const target = Math.max(1, Math.min(totalPages, Math.floor(Number(targetPage) || 1)));
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;

    const abortInFlightPageLoads = () => {
      if (state._nextPageAbortCtrl) {
        try { state._nextPageAbortCtrl.abort(); } catch (_) {}
        state._nextPageAbortCtrl = null;
      }
      if (state._prevPageAbortCtrl) {
        try { state._prevPageAbortCtrl.abort(); } catch (_) {}
        state._prevPageAbortCtrl = null;
      }
      if (state._crossPageAbortCtrl) {
        try { state._crossPageAbortCtrl.abort(); } catch (_) {}
        state._crossPageAbortCtrl = null;
      }
      state.loadingNextPage = false;
      state.loadingPrevPage = false;
    };

    const scrollToLoadedPage = (pageNum) => {
      ++state.chatViewSeq;
      abortInFlightPageLoads();
      state._suppressWaterfallUntil = Date.now() + 900;
      room.currentPageNum = pageNum;
      if (room === state.currentRoom && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
        syncBrowserUrl(`/post-${room.pid}-${pageNum}`, { replace: true });
      }
      syncChatPagerUi(room);
      syncPageRailUi(room);
      if (pageNum === 1 && (room.opObj || !msgsEl.querySelector('.nsc-page-divider[data-page="1"]'))) {
        msgsEl.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const escP = CSS.escape(String(pageNum));
      const div = msgsEl.querySelector(`.nsc-page-divider[data-page="${escP}"]`);
      const firstMsg = msgsEl.querySelector(`.nsc-msg[data-page="${escP}"], .nsc-thread-item[data-page="${escP}"]`);
      const anchor = div || firstMsg;
      if (anchor) {
        const mRect = msgsEl.getBoundingClientRect();
        const aRect = anchor.getBoundingClientRect();
        const nextTop = Math.max(0, msgsEl.scrollTop + (aRect.top - mRect.top) - 10);
        msgsEl.scrollTo({ top: nextTop, behavior: "smooth" });
        if (firstMsg) {
          firstMsg.classList.remove("nsc-flash");
          void firstMsg.offsetWidth;
          firstMsg.classList.add("nsc-flash");
        }
      }
    };

    if (state.loadedPages.has(target)) {
      scrollToLoadedPage(target);
      return;
    }

    const maxLoaded = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 0;
    const pageObj = (room.pages || []).find((p) => p.num === target);
    const targetUrl = (pageObj && pageObj.href) || `/post-${room.pid}-${target}`;

    if (target === maxLoaded + 1 && maxLoaded > 0) {
      const reqSeq = ++state.chatViewSeq;
      abortInFlightPageLoads();
      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      state._nextPageAbortCtrl = ctrl;
      state.loadingNextPage = true;
      let completedSelf = false;
      const wfTip = document.getElementById("nsc-waterfall-status");
      if (wfTip) wfTip.textContent = `正在加载第 ${target} 页...`;
      try {
        const doc = await fetchPostPageDoc(targetUrl, ctrl ? { signal: ctrl.signal } : {});
        if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
        appendRoomCommentsIncrementally(room, doc, target);
        completedSelf = true;
        scrollToLoadedPage(target);
        saveCurrentRoomToCache();
      } catch (err) {
        if (err && err.name === "AbortError") return;
        if (wfTip && reqSeq === state.chatViewSeq) wfTip.textContent = `加载第 ${target} 页失败`;
      } finally {
        if (state._nextPageAbortCtrl === ctrl) state._nextPageAbortCtrl = null;
        if (state.currentRoom === room && (reqSeq === state.chatViewSeq || completedSelf)) {
          state.loadingNextPage = false;
        }
      }
      return;
    }

    const preservedPages = Array.isArray(room.pages) ? [...room.pages] : [];
    const navSeq = ++state.chatViewSeq;
    abortInFlightPageLoads();
    const crossCtrl = typeof AbortController === "function" ? new AbortController() : null;
    state._crossPageAbortCtrl = crossCtrl;
    msgsEl.classList.add("is-switching");
    try {
      const doc = pageDoc || await fetchPostPageDoc(targetUrl, crossCtrl ? { signal: crossCtrl.signal } : {});
      if (navSeq !== state.chatViewSeq || (crossCtrl && crossCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== room.pid) return;
      msgsEl.classList.remove("is-switching");
      renderPostDocument(
        doc,
        targetUrl,
        room.isNativePage,
        { title: room.title, category: room.catName, author: state.opAuthor },
        { bumpSeq: false, preservePages: preservedPages }
      );
      if (room === state.currentRoom && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
        syncBrowserUrl(`/post-${room.pid}-${target}`, { replace: true });
      }
      if (toBottom) msgsEl.scrollTop = msgsEl.scrollHeight;
      saveCurrentRoomToCache();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (navSeq === state.chatViewSeq) {
        msgsEl.classList.remove("is-switching");
        if (!state.activePmPeer && state.currentPostId === room.pid) {
          const errMsg = `加载第 ${target} 页失败，请重试`;
          const wfTip = document.getElementById("nsc-waterfall-status");
          if (wfTip) {
            wfTip.textContent = errMsg;
          } else {
            const subEl = document.getElementById("nsc-chat-subtitle");
            if (subEl) subEl.textContent = errMsg;
          }
        }
      }
    } finally {
      if (state._crossPageAbortCtrl === crossCtrl) state._crossPageAbortCtrl = null;
    }
  }

  const _postRoomCache = new Map();
  const MAX_POST_ROOM_CACHE = 10;
  const _expandedThreadFloors = new Set();
  const _roleBadgeCache = new Map();
  let _activeJumpTarget = { pid: "", floorId: "", ts: 0 };

  function getCachedRoleBadges(uid) {
    const key = String(uid || "").trim();
    return key ? (_roleBadgeCache.get(key) || []) : [];
  }

  function renderRoleBadgesHtml(badges) {
    if (!Array.isArray(badges) || badges.length === 0) return "";
    return badges
      .filter((b) => b && b.text)
      .map((b) => `<span class="nsc-role-pill" data-role-tone="${escHtml(b.tone || "role")}">${escHtml(b.text)}</span>`)
      .join("");
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("post-chat", () => {
      if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
      _postRoomCache.clear();
      _expandedThreadFloors.clear();
      _roleBadgeCache.clear();
      _activeJumpTarget = { pid: "", floorId: "", ts: 0 };
      state.currentRoom = null;
      state.currentPostId = null;
      state.currentPostUrl = null;
      document.getElementById("nsc-chat-actions")?.replaceChildren();
      state.loadedPages.clear();
      state.opAuthor = "";
      state.members = [];
    });
  }

  function isThreadCollapsedForFloor(floorId) {
    return Boolean(state.threadsCollapsed && !_expandedThreadFloors.has(String(floorId)));
  }

  async function ensureThreadParentLoadedForFloor(room, targetFloorId, reqSeq, current = () => true) {
    if (!room || !targetFloorId) return;
    let curId = String(targetFloorId);
    for (let hop = 0; hop < 3; hop++) {
      const targetId = curId;
      const curObj = room.flatComments.find((c) => String(c.floorId) === targetId);
      if (!curObj || !curObj.replyToFloor || curObj.replyToFloor === "0") break;
      const parentId = String(curObj.replyToFloor);
      const parentLoaded = room.flatComments.some((c) => String(c.floorId) === parentId);
      if (parentLoaded) {
        curId = parentId;
        continue;
      }
      const pPage = Math.max(1, Math.ceil(Number(parentId) / 10));
      if (state.loadedPages.has(pPage)) break;
      try {
        const pDoc = await fetchPostPageDoc(`/post-${room.pid}-${pPage}`);
        if (!current() || reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== room.pid || state.currentRoom !== room) return;
        mergePostPageComments(room, pDoc, pPage);
        room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
        curId = parentId;
      } catch (_) {
        break;
      }
    }
  }

  function saveCurrentRoomToCache() {
    if (state.activePmPeer || !state.currentRoom || !state.currentRoom.pid) return;
    const pid = String(state.currentRoom.pid);
    const msgsEl = document.getElementById("nsc-chat-messages");
    const scrollTop = msgsEl ? msgsEl.scrollTop : 0;
    if (_postRoomCache.has(pid)) _postRoomCache.delete(pid);
    _postRoomCache.set(pid, {
      room: state.currentRoom,
      loadedPages: Array.from(state.loadedPages),
      opAuthor: state.opAuthor,
      scrollTop,
      ts: Date.now(),
    });
    while (_postRoomCache.size > MAX_POST_ROOM_CACHE) {
      const oldestKey = _postRoomCache.keys().next().value;
      if (oldestKey === undefined) break;
      _postRoomCache.delete(oldestKey);
    }
  }

  async function openPostInChat(itemMeta) {
    saveCurrentRoomToCache();
    if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    const prevPid = state.currentPostId;
    const reqSeq = ++state.chatViewSeq;
    state.activePmPeer = null;
    const url = itemMeta.url || `/post-${itemMeta.postId}-1`;
    const pid = String(itemMeta.postId || getPostIdFromPath(url) || "");
    if (pid !== prevPid) _expandedThreadFloors.clear();
    const reqPage = parsePageNumFromUrl(url);
    state.currentRoom = null;
    state.loadedPages.clear();
    state.loadingNextPage = false;
    state.loadingPrevPage = false;
    state.currentPostId = pid;
    state.currentPostUrl = url;
    state.onlyOp = false;
    state.onlyMember = "";
    if (!itemMeta?.skipUrlSync && pid && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
      syncBrowserUrl(`/post-${pid}-${reqPage}`, { replace: false });
    }

    markPostOpenedAsRead({
      postId: pid,
      url,
      title: itemMeta.title,
      author: itemMeta.author,
      avatar: itemMeta.avatar,
      category: itemMeta.category,
      replies: itemMeta.replies || 0,
    });
    if (typeof updateTopicListSelection === "function") updateTopicListSelection(pid);

    const msgsEl = document.getElementById("nsc-chat-messages");
    const subEl = document.getElementById("nsc-chat-subtitle");

    const cached = !itemMeta.forceRefresh && !itemMeta.targetFloor && pid ? _postRoomCache.get(pid) : null;
    if (cached && cached.room && cached.loadedPages.includes(reqPage)) {
      _postRoomCache.delete(pid);
      _postRoomCache.set(pid, cached);
      cached.room.isNativePage = (pid === state.nativePostId);
      cached.room.currentPageNum = reqPage;
      state.currentRoom = cached.room;
      state.loadedPages = new Set(cached.loadedPages);
      state.opAuthor = cached.opAuthor || "";
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderChatRoom(cached.room, true);
      if (msgsEl) msgsEl.scrollTop = cached.scrollTop || 0;
      if (Date.now() - cached.ts > 20000) {
        const lastPage = Math.max(1, (cached.room.pages && cached.room.pages.length) || 1);
        fetchPostPageDoc(`/post-${pid}-${lastPage}`).then((pDoc) => {
          if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid || state.currentRoom !== cached.room) return;
          const prevTop = msgsEl ? msgsEl.scrollTop : 0;
          const added = appendRoomCommentsIncrementally(cached.room, pDoc, lastPage);
          cached.ts = Date.now();
          cached.loadedPages = Array.from(state.loadedPages);
          if (added > 0 && msgsEl) msgsEl.scrollTop = prevTop;
        }).catch(() => {});
      }
      return;
    }

    document.getElementById("nsc-chat-actions")?.replaceChildren();
    if (subEl) subEl.innerHTML = `<span>正在载入帖子...</span>`;
    hideChatPager();
    hidePageRail();
    if (msgsEl) {
      if (msgsEl.children.length > 0 && !msgsEl.querySelector(".nsc-empty-state")) {
        msgsEl.classList.add("is-switching");
      } else {
        msgsEl.innerHTML = `<div class="nsc-empty-state">正在载入帖子群聊内容...</div>`;
      }
    }

    try {
      const doc = await fetchPostPageDoc(url);
      if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderPostDocument(doc, url, pid === state.nativePostId, itemMeta, { bumpSeq: false });
      if (itemMeta.targetFloor && state.currentRoom) {
        state._suppressWaterfallUntil = Date.now() + 900;
        const beforePages = state.loadedPages.size;
        await ensureThreadParentLoadedForFloor(state.currentRoom, itemMeta.targetFloor, reqSeq);
        if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
        if (state.loadedPages.size > beforePages) {
          renderChatRoom(state.currentRoom, true);
        }
        await jumpToFloor(itemMeta.targetFloor, { instant: true });
      }
      saveCurrentRoomToCache();
    } catch (err) {
      if (reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
      if (msgsEl) {
        msgsEl.classList.remove("is-switching");
        msgsEl.innerHTML = `<div class="nsc-empty-state">加载失败：${escHtml(err.message)}</div>`;
      }
    }
  }

  // triggerNativePostView 统一由 05-shell-composer.js 定义并挂载 window.nscTriggerNativePostView

  function extractCommentObject(el, isOpFloor = false, pageNum = 1, tempMetaMap = null) {
    const floorId = isOpFloor ? "0" : String(el.id || "").trim();
    const tempMeta = tempMetaMap ? tempMetaMap.get(floorId) : null;
    const commentId = String(el.getAttribute("data-comment-id") || (tempMeta && tempMeta.commentId) || "").trim();
    const meta = el.querySelector(".nsk-content-meta-info");
    const authorEl = meta ? meta.querySelector(".author-name") : null;
    const author = authorEl ? authorEl.textContent.trim() : "匿名";
    const authorHref = authorEl ? authorEl.getAttribute("href") || "" : "";
    const uidMatch = authorHref.match(/\/space\/(\d+)/);
    const uid = uidMatch ? uidMatch[1] : "";

    const avatarImg = meta ? meta.querySelector(".avatar-wrapper img") : null;
    const avatar = avatarImg ? avatarImg.getAttribute("src") : uid ? `/avatar/${uid}.png` : "";

    let level = "";
    if (uid && state.userCache[uid]) {
      const uc = state.userCache[uid];
      level = uc.days && uc.days !== "--" ? `${uc.level} · ${uc.days}` : uc.level;
    }

    const hasOpBadge = meta
      ? Array.from(meta.querySelectorAll(".nsk-badge, .role-tag, span")).some((s) => s.textContent.trim() === "楼主")
      : false;

    const badgeNodes = meta ? meta.querySelectorAll(".nsk-badge, .role-tag") : [];
    const badges = Array.isArray(badgeNodes) ? badgeNodes.slice(0, 0) : [];
    if (meta) {
      const seenBadges = new Set();
      for (const bEl of badgeNodes) {
        const cls = String(bEl.className || "");
        if (/(?:^|\s)(?:nsx|nsc)-/.test(cls)) continue;
        if (typeof bEl.closest === "function" && bEl.closest('[class*="nsx-"], [class*="nsc-"]')) continue;
        const text = String(bEl.textContent || "").trim();
        if (!text || text === "楼主" || /^Lv\.?\s*\d+$/i.test(text) || text.length > 48) continue;
        if (seenBadges.has(text)) continue;
        seenBadges.add(text);
        const tone = /管理|版主/.test(text)
          ? "staff"
          : /中介/.test(text)
            ? "mediator"
            : /认证|官方|商家/.test(text)
              ? "verified"
              : "role";
        badges.push({ text, tone });
      }
    }
    if (uid && badges.length > 0) {
      if (_roleBadgeCache.has(uid)) _roleBadgeCache.delete(uid);
      _roleBadgeCache.set(uid, badges);
      while (_roleBadgeCache.size > 500) {
        const oldest = _roleBadgeCache.keys().next().value;
        if (oldest === undefined) break;
        _roleBadgeCache.delete(oldest);
      }
    }

    const timeEl = meta ? meta.querySelector(".date-created time") : null;
    const { text: timeText, title: timeTitle } = getTimeFromEl(timeEl);

    const article = el.querySelector(":scope > article.post-content, article.post-content");
    let bodyHtml = "";
    if (article) {
      const artClone = article.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(artClone);
      for (const sdPanel of artClone.querySelectorAll(".stardust-panel")) {
        if (!sdPanel.querySelector('a[href^="nsapp://"], a[data-href^="nsapp://"]') && typeof extractStardustFromNativePanel === "function") {
          const sd = extractStardustFromNativePanel(sdPanel);
          if (sd && sd.rawUrl) {
            const a = document.createElement("a");
            a.setAttribute("href", sd.rawUrl);
            a.textContent = sd.rawUrl;
            sdPanel.innerHTML = "";
            sdPanel.appendChild(a);
          }
        }
      }
      for (const vPanel of artClone.querySelectorAll(".vote-panel")) {
        if (typeof extractVoteIdFromNativePanel === "function") {
          const vid = extractVoteIdFromNativePanel(vPanel);
          if (vid) {
            const a = document.createElement("a");
            const vUrl = formatVoteUrl(vid);
            a.setAttribute("href", vUrl);
            a.textContent = vUrl;
            vPanel.innerHTML = "";
            vPanel.appendChild(a);
          }
        }
      }
      bodyHtml = sanitizePostHtml(artClone.innerHTML);
    }

    const sigEl = el.querySelector(":scope > .signature, .signature");
    let signatureHtml = "";
    if (sigEl) {
      const sigClone = sigEl.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(sigClone);
      signatureHtml = sanitizeSignatureHtml(sigClone.innerHTML.trim());
    }
    if (signatureHtml) {
      if (uid) state.signatureCache[`uid:${uid}`] = signatureHtml;
      if (author) state.signatureCache[`name:${author}`] = signatureHtml;
    }

    const menu = el.querySelector(":scope > .comment-menu, .comment-menu");
    let domLikes = 0;
    let domLegs = 0;
    let domDislikes = 0;
    let domUpvoted = false;
    let domLiked = false;
    let domDisliked = false;
    const domPinned = readNativePinState(el);
    if (menu) {
      const likeMenu = menu.querySelector('.menu-item[title="点赞"]');
      const legMenu = menu.querySelector('.menu-item[title="加鸡腿"]');
      const dislikeMenu = menu.querySelector('.menu-item[title="反对"]');
      const likeItem = likeMenu && likeMenu.querySelector("span");
      const legItem = legMenu && legMenu.querySelector("span");
      const dislikeItem = dislikeMenu && dislikeMenu.querySelector("span");
      if (likeItem) domLikes = Number(likeItem.textContent.trim()) || 0;
      if (legItem) domLegs = Number(legItem.textContent.trim()) || 0;
      if (dislikeItem) domDislikes = Number(dislikeItem.textContent.trim()) || 0;
      if (likeMenu && likeMenu.classList.contains("clicked")) domUpvoted = true;
      if (legMenu && legMenu.classList.contains("clicked")) domLiked = true;
      if (dislikeMenu && dislikeMenu.classList.contains("clicked")) domDisliked = true;
    }
    const likes = Math.max(domLikes, (tempMeta && tempMeta.likes) || 0);
    const legs = Math.max(domLegs, (tempMeta && tempMeta.legs) || 0);
    const dislikes = Math.max(domDislikes, (tempMeta && tempMeta.dislikes) || 0);
    const upvoted = domUpvoted || Boolean(tempMeta && tempMeta.upvoted);
    const liked = domLiked || Boolean(tempMeta && tempMeta.liked);
    const disliked = domDisliked || Boolean(tempMeta && tempMeta.disliked);
    const pinned = domPinned ?? Boolean(tempMeta && tempMeta.pinned);

    let replyToFloor = null;
    if (!isOpFloor && article) {
      const refLinks = article.querySelectorAll('blockquote a[href*="#"], p:first-child a[href*="#"]');
      for (const a of refLinks) {
        const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
        if (m && m[1] !== floorId) {
          replyToFloor = m[1];
          break;
        }
      }
      if (!replyToFloor) {
        const txt = (article.textContent || "").slice(0, 120);
        const m = txt.match(/(?:@\S+\s+#(\d+))|(?:^|[^\d#])(\d{1,4})#|#(\d{1,4})/);
        const matchedFloor = m && (m[1] || m[2] || m[3]);
        if (matchedFloor && matchedFloor !== floorId) replyToFloor = matchedFloor;
      }
    }

    const rawMarkdown = (tempMeta && typeof tempMeta.rawMarkdown === "string" && tempMeta.rawMarkdown) || "";

    return {
      floorId,
      commentId,
      pageNum,
      author,
      uid,
      avatar,
      level,
      isOp: isOpFloor || hasOpBadge,
      badges,
      timeText,
      timeTitle,
      bodyHtml,
      rawMarkdown,
      signatureHtml,
      likes,
      legs,
      dislikes,
      upvoted,
      liked,
      disliked,
      pinned,
      replyToFloor,
      children: [],
    };
  }

  function parsePageNumFromUrl(url) {
    const m = String(url || "").match(/\/post-\d+-(\d+)/);
    return m ? Number(m[1]) : 1;
  }

  function parsePagesFromDoc(doc, pid) {
    const byNum = new Map();
    const sel = ".post-top-pager a, .post-top-pager span, .post-bottom-pager a, .post-bottom-pager span, .nsk-pager a, .nsk-pager span";
    const nodes = doc && doc.querySelectorAll ? doc.querySelectorAll(sel) : [];
    for (const a of nodes) {
      const href = (a.getAttribute && a.getAttribute("href")) || "";
      const hrefMatch = href.match(/\/post-\d+-(\d+)/);
      const rawText = (a.textContent || "").trim();
      const cleanLabel = rawText.replace(/^[.\u2026\s]+|[.\u2026\s]+$/g, "");
      const num = hrefMatch
        ? Number(hrefMatch[1])
        : (/^\d+$/.test(cleanLabel) ? Number(cleanLabel) : 0);
      if (!Number.isFinite(num) || num <= 0) continue;
      const isCur = Boolean(a.classList && a.classList.contains("pager-cur"));
      const prev = byNum.get(num);
      if (!prev || (!prev.cur && isCur) || (!prev.href && href)) {
        byNum.set(num, {
          num,
          label: String(num),
          href: href || `/post-${pid}-${num}`,
          cur: isCur || Boolean(prev && prev.cur),
        });
      }
    }
    let maxNum = byNum.size > 0 ? Math.max(...byNum.keys()) : 0;
    if (typeof parseTempScriptConfig === "function") {
      const cfg = parseTempScriptConfig(doc);
      const pd = cfg && cfg.postData;
      const tempPageCount = Number((pd && (pd.postPageCount ?? pd.pageCount ?? pd.totalPages)) || 0);
      if (Number.isFinite(tempPageCount) && tempPageCount > maxNum) {
        maxNum = Math.floor(tempPageCount);
      }
    }
    if (maxNum <= 1) {
      return Array.from(byNum.values()).sort((a, b) => a.num - b.num);
    }
    const pages = [];
    for (let n = 1; n <= maxNum; n++) {
      pages.push(byNum.get(n) || { num: n, label: String(n), href: `/post-${pid}-${n}`, cur: false });
    }
    return pages;
  }

  function renderPostDocument(doc, url, isNativePage, itemHint = null, opts = {}) {
    if (opts.bumpSeq !== false) {
      ++state.chatViewSeq;
      if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    }
    state.activePmPeer = null;
    const pid = getPostIdFromPath(url);
    const pageNum = parsePageNumFromUrl(url);
    state.currentPostId = pid;
    state.currentPostUrl = url;
    state.loadedPages = new Set([pageNum]);
    state.loadingNextPage = false;
    state.loadingPrevPage = false;

    const titleEl = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
    const title = titleEl ? titleEl.textContent.trim() : (itemHint && itemHint.title) || doc.title || "帖子详情";
    const catEl = doc.querySelector(".nsk-post .content-category a");
    const catName = catEl ? catEl.textContent.trim() : (itemHint && itemHint.category) || "";

    const pages = parsePagesFromDoc(doc, pid);
    if (Array.isArray(opts.preservePages)) {
      for (const op of opts.preservePages) {
        if (op && op.num && !pages.some((p) => p.num === op.num)) pages.push({ ...op, cur: op.num === pageNum });
      }
      pages.sort((a, b) => a.num - b.num);
    }
    const tempMetaMap = extractPostMetaFromTempScript(doc);

    const opNode = doc.querySelector(".nsk-post .content-item");
    const opObj = opNode ? extractCommentObject(opNode, true, 1, tempMetaMap) : null;
    if (opObj) state.opAuthor = opObj.author;
    else if (itemHint && itemHint.author) state.opAuthor = itemHint.author;

    const allCommentEls = Array.from(doc.querySelectorAll("ul.comments li.content-item"));
    const flatComments = [];
    const seenFloors = new Set();
    for (const el of allCommentEls) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && seenFloors.has(obj.floorId)) continue;
      if (obj.floorId) seenFloors.add(obj.floorId);
      if (!state.opAuthor && obj.isOp) state.opAuthor = obj.author;
      flatComments.push(obj);
    }

    for (const c of flatComments) {
      if (state.opAuthor && c.author === state.opAuthor) c.isOp = true;
    }

    let maxFloor = (itemHint && itemHint.replies) || 0;
    for (const c of flatComments) {
      const n = Number(c.floorId);
      if (!Number.isNaN(n) && n > maxFloor) maxFloor = n;
    }

    markPostOpenedAsRead({
      postId: pid,
      url,
      title,
      author: (opObj && opObj.author) || state.opAuthor || (itemHint && itemHint.author) || "",
      avatar: (opObj && opObj.avatar) || (itemHint && itemHint.avatar) || "",
      category: catName,
      replies: maxFloor,
    });
    if (state.activeChannel === "history" || state.readFilterMode === "read") {
      renderTopicList();
    } else if (typeof updateTopicListSelection === "function") {
      updateTopicListSelection(pid);
    }

    const rank = typeof extractPostRankFromDoc === "function" ? extractPostRankFromDoc(doc) : 0;
    state.currentRoom = { pid, url, title, catName, pages, opObj, flatComments, isNativePage, currentPageNum: pageNum, rank };
    renderChatRoom(state.currentRoom);
  }

  async function tryAutoLoadNextPage() {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid || state.loadingNextPage || !room.pages || room.pages.length <= 1) return;

    const maxLoaded = Math.max(...Array.from(state.loadedPages));
    const nextPageObj = room.pages.find((p) => p.num === maxLoaded + 1);
    if (!nextPageObj) return;

    const reqSeq = state.chatViewSeq;
    if (state._nextPageAbortCtrl) {
      try { state._nextPageAbortCtrl.abort(); } catch (_) {}
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    state._nextPageAbortCtrl = ctrl;
    state.loadingNextPage = true;
    const footerTip = document.getElementById("nsc-waterfall-status");
    if (footerTip) footerTip.textContent = `正在瀑布流预加载第 ${nextPageObj.num} 页...`;

    try {
      const doc = await fetchPostPageDoc(nextPageObj.href, ctrl ? { signal: ctrl.signal } : {});
      if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const added = appendRoomCommentsIncrementally(room, doc, nextPageObj.num);
      if (added === 0 && footerTip) {
        footerTip.textContent = `已加载第 ${Array.from(state.loadedPages).sort((a, b) => a - b).join("/")} 页`;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (reqSeq === state.chatViewSeq && !state.activePmPeer && state.currentRoom === room && footerTip) footerTip.textContent = "加载下一页失败";
    } finally {
      if (state._nextPageAbortCtrl === ctrl) state._nextPageAbortCtrl = null;
      if (reqSeq === state.chatViewSeq && state.currentRoom === room) {
        state.loadingNextPage = false;
      }
    }
  }

  async function tryAutoLoadPrevPage() {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid || state.loadingPrevPage || !room.pages || room.pages.length <= 1) return;

    const minLoaded = Math.min(...Array.from(state.loadedPages));
    if (minLoaded <= 1) return;
    const prevPageObj = room.pages.find((p) => p.num === minLoaded - 1) || {
      num: minLoaded - 1,
      href: `/post-${room.pid}-${minLoaded - 1}`,
    };

    const reqSeq = state.chatViewSeq;
    if (state._prevPageAbortCtrl) {
      try { state._prevPageAbortCtrl.abort(); } catch (_) {}
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    state._prevPageAbortCtrl = ctrl;
    state.loadingPrevPage = true;
    const prevTip = document.getElementById("nsc-prev-waterfall-status");
    if (prevTip) prevTip.textContent = `正在瀑布流加载第 ${prevPageObj.num} 页...`;

    try {
      const doc = await fetchPostPageDoc(prevPageObj.href, ctrl ? { signal: ctrl.signal } : {});
      if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const hadOp = Boolean(room.opObj);
      const added = mergePostPageComments(room, doc, prevPageObj.num);
      room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
      if (added > 0 || (prevPageObj.num === 1 && !hadOp && room.opObj)) {
        const msgsEl = document.getElementById("nsc-chat-messages");
        let anchorFloorId = "";
        let anchorOffset = 0;
        if (msgsEl) {
          const cTop = msgsEl.getBoundingClientRect().top;
          for (const node of msgsEl.querySelectorAll(".nsc-msg[data-floor]")) {
            const r = node.getBoundingClientRect();
            if (r.bottom > cTop + 8) {
              anchorFloorId = node.dataset.floor || "";
              anchorOffset = r.top - cTop;
              break;
            }
          }
        }
        const prevH = msgsEl ? msgsEl.scrollHeight : 0;
        const prevTop = msgsEl ? msgsEl.scrollTop : 0;
        renderChatRoom(room, true);
        if (msgsEl) {
          if (_activeJumpTarget.floorId && _activeJumpTarget.pid === room.pid && Date.now() - _activeJumpTarget.ts < 3000 && (!_activeJumpTarget.current || _activeJumpTarget.current())) {
            jumpToFloor(_activeJumpTarget.floorId, { instant: true, current: _activeJumpTarget.current, expandThread: _activeJumpTarget.expandThread });
          } else {
            const anchorEl = anchorFloorId ? document.getElementById(`nsc-floor-${anchorFloorId}`) : null;
            if (anchorEl) {
              const curOffset = anchorEl.getBoundingClientRect().top - msgsEl.getBoundingClientRect().top;
              msgsEl.scrollTop = Math.max(0, msgsEl.scrollTop + (curOffset - anchorOffset));
            } else {
              const delta = msgsEl.scrollHeight - prevH;
              msgsEl.scrollTop = Math.max(0, prevTop + delta);
            }
          }
        }
      } else if (prevTip) {
        prevTip.textContent = `已加载至第 ${prevPageObj.num} 页`;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (reqSeq === state.chatViewSeq && !state.activePmPeer && state.currentRoom === room && prevTip) prevTip.textContent = "加载上一页失败，点击重试";
    } finally {
      if (state._prevPageAbortCtrl === ctrl) state._prevPageAbortCtrl = null;
      if (reqSeq === state.chatViewSeq && state.currentRoom === room) {
        state.loadingPrevPage = false;
      }
    }
  }

  async function jumpToFloor(floorNumStr, { instant = false, current, expandThread = false } = {}) {
    const targetId = String(floorNumStr || "").replace(/[^\d]/g, "");
    if (!targetId || state.activePmPeer || (current && !current())) return;

    state._suppressWaterfallUntil = Date.now() + 900;
    const jump = { pid: String(state.currentPostId || ""), floorId: targetId, ts: Date.now(), current, expandThread };
    _activeJumpTarget = jump;
    const isCurrent = () => _activeJumpTarget === jump && (!current || current());

    const msgsEl = document.getElementById("nsc-chat-messages");
    const escTargetId = CSS.escape(targetId);
    let target =
      (msgsEl && (msgsEl.querySelector(`[data-floor="${escTargetId}"]`) || msgsEl.querySelector(`[data-comment-id="${escTargetId}"]`))) ||
      document.getElementById(`nsc-floor-${targetId}`);

    if (!target && state.currentRoom) {
      const room = state.currentRoom;
      const jumpSeq = state.chatViewSeq;
      const onJumpView = () => isCurrent() && jumpSeq === state.chatViewSeq && !state.activePmPeer && state.currentRoom === room && state.currentPostId === room.pid;
      if (state._crossPageAbortCtrl) {
        try { state._crossPageAbortCtrl.abort(); } catch (_) {}
      }
      const jumpCtrl = typeof AbortController === "function" ? new AbortController() : null;
      state._crossPageAbortCtrl = jumpCtrl;
      const expectedPage = Number(targetId) < 100000 ? Math.max(1, Math.ceil(Number(targetId) / 10)) : 0;
      let foundDuringLoad = false;
      let foundPageNum = 0;

      const isTargetPresent = () =>
        (targetId === "0" && Boolean(room.opObj)) ||
        getRoomThreadComments(room).some((c) => String(c.floorId) === targetId || String(c.commentId || "") === targetId);
      // A missing reply reference must not leave the reader on a random scanned page.
      const hasReference = (doc) => targetId === "0"
        ? doc.querySelector(".nsk-post .content-item")
        : doc.querySelector(`ul.comments li.content-item[id="${escTargetId}"]`);

      try {
        if (expectedPage > 0 && !state.loadedPages.has(expectedPage)) {
          try {
            const doc = await fetchPostPageDoc(`/post-${room.pid}-${expectedPage}`, { signal: jumpCtrl ? jumpCtrl.signal : undefined });
            if (!onJumpView()) return;
            if (!expandThread || hasReference(doc)) {
              const prevLoaded = new Set(state.loadedPages);
              const minL = prevLoaded.size > 0 ? Math.min(...Array.from(prevLoaded)) : expectedPage;
              const maxL = prevLoaded.size > 0 ? Math.max(...Array.from(prevLoaded)) : expectedPage;
              const isContig = prevLoaded.size === 0 || prevLoaded.has(expectedPage) || expectedPage === minL - 1 || expectedPage === maxL + 1;
              if (!isContig) {
                // 跨页跳转超出连续区间时，切换为目标页独立连续窗口，避免 {1, N} 断层
                room.flatComments = [];
                if (expectedPage !== 1) room.opObj = null;
                state.loadedPages = new Set([expectedPage]);
                room.currentPageNum = expectedPage;
              }
              mergePostPageComments(room, doc, expectedPage);
              foundDuringLoad = isTargetPresent();
              if (foundDuringLoad) foundPageNum = expectedPage;
            }
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }

        if (!foundDuringLoad && room.pages.length > 1) {
          const MAX_JUMP_SCAN_PAGES = 15;
          let scanned = 0;
          for (const p of room.pages) {
            if (scanned >= MAX_JUMP_SCAN_PAGES) break;
            if (!onJumpView()) return;
            if (state.loadedPages.has(p.num)) continue;
            scanned++;
            try {
              const doc = await fetchPostPageDoc(p.href, { signal: jumpCtrl ? jumpCtrl.signal : undefined });
              if (!onJumpView()) return;
              if (expandThread && !hasReference(doc)) {
                await new Promise((r) => setTimeout(r, 120));
                continue;
              }
              const prevLoaded = new Set(state.loadedPages);
              const minL = prevLoaded.size > 0 ? Math.min(...Array.from(prevLoaded)) : p.num;
              const maxL = prevLoaded.size > 0 ? Math.max(...Array.from(prevLoaded)) : p.num;
              const isContig = prevLoaded.size === 0 || prevLoaded.has(p.num) || p.num === minL - 1 || p.num === maxL + 1;
              if (!isContig) {
                room.flatComments = [];
                if (p.num !== 1) room.opObj = null;
                state.loadedPages = new Set([p.num]);
                room.currentPageNum = p.num;
              }
              mergePostPageComments(room, doc, p.num);
              if (isTargetPresent()) {
                foundPageNum = p.num;
                break;
              }
              await new Promise((r) => setTimeout(r, 120));
            } catch (err) {
              if (err && err.name === "AbortError") return;
            }
          }
        }
      } finally {
        if (state._crossPageAbortCtrl === jumpCtrl) state._crossPageAbortCtrl = null;
      }

      if (!onJumpView()) return;
      if (expandThread && !isTargetPresent()) return false;
      if (foundPageNum > 0) room.currentPageNum = foundPageNum;
      room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
      await ensureThreadParentLoadedForFloor(room, targetId, jumpSeq, onJumpView);
      if (!onJumpView()) return;
      renderChatRoom(room, true);
      target =
        (msgsEl && (msgsEl.querySelector(`[data-floor="${escTargetId}"]`) || msgsEl.querySelector(`[data-comment-id="${escTargetId}"]`))) ||
        document.getElementById(`nsc-floor-${targetId}`);
    }

    if (!target || !isCurrent()) return false;
    const hiddenThread = target.closest(".nsc-thread-wrap.is-collapsed") ||
      (expandThread ? target.querySelector(".nsc-thread-wrap.is-collapsed") : null);
    if (hiddenThread) {
      hiddenThread.classList.remove("is-collapsed");
      const parentMsg = hiddenThread.closest(".nsc-msg");
      if (parentMsg) {
        if (parentMsg.dataset.floor) _expandedThreadFloors.add(String(parentMsg.dataset.floor));
        const pill = parentMsg.querySelector('.nsc-react-pill.is-reply[data-thread-toggle="1"]');
        const sp = pill && pill.querySelector("span");
        if (sp) sp.textContent = `${pill.dataset.count} 条回复 ▾`;
      }
    }
    const hiddenMsg = target.closest(".nsc-msg.is-hidden-filter");
    if (hiddenMsg || target.classList.contains("is-hidden-filter")) {
      state.onlyOp = false;
      state.onlyMember = "";
      applyMessageFilters();
    }
    const scrollToTarget = (behaviorMode) => {
      if (!isCurrent() || !msgsEl || !target.isConnected) return;
      const cRect = msgsEl.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const targetTop = msgsEl.scrollTop + (tRect.top - cRect.top) - Math.max(24, (msgsEl.clientHeight - tRect.height) / 2);
      msgsEl.scrollTo({ top: Math.max(0, targetTop), behavior: behaviorMode });
    };
    state._suppressWaterfallUntil = Date.now() + 900;
    scrollToTarget(instant ? "auto" : "smooth");
    if (instant) {
      requestAnimationFrame(() => scrollToTarget("auto"));
    }
    target.classList.remove("nsc-flash");
    void target.offsetWidth;
    target.classList.add("nsc-flash");
    return true;
  }

  function collectFloorRefsFromHtml(html) {
    const refs = [];
    if (!html) return refs;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    for (const a of tpl.content.querySelectorAll('a[href*="#"]')) {
      const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
      if (m) refs.push(m[1]);
    }
    const text = tpl.content.textContent || "";
    const re = /(?:^|[^\d#])(\d{1,4})#|#(\d{1,4})(?!\d)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const num = m[1] || m[2];
      if (num) refs.push(num);
    }
    return refs;
  }

  function computeRoomFloorColorMap(room, roots) {
    const map = new Map();
    map.set("0", "op");
    if (!room) return map;

    const refTargets = new Set();
    const scanObj = (o) => {
      if (!o) return;
      if (o.replyToFloor && o.replyToFloor !== "0") refTargets.add(String(o.replyToFloor));
      for (const r of collectFloorRefsFromHtml(o.bodyHtml)) {
        if (r !== String(o.floorId)) refTargets.add(String(r));
      }
    };
    if (room.opObj) scanObj(room.opObj);
    for (const c of room.flatComments || []) scanObj(c);

    let globalCursor = 0;
    for (const root of roots || []) {
      const children = Array.isArray(root.children) ? root.children : [];
      const rootId = String(root.floorId || "");
      const hasThread = children.length > 0;
      const participants = [];
      const seenP = new Set();
      const pushP = (fid) => {
        const s = String(fid || "");
        if (!s || s === "0" || seenP.has(s)) return;
        seenP.add(s);
        participants.push(s);
      };

      if (hasThread || refTargets.has(rootId)) pushP(rootId);
      if (root.replyToFloor && root.replyToFloor !== "0") pushP(root.replyToFloor);
      for (const r of collectFloorRefsFromHtml(root.bodyHtml)) {
        if (r !== rootId) pushP(r);
      }
      for (const ch of children) {
        const chId = String(ch.floorId || "");
        pushP(chId);
        if (ch.replyToFloor && ch.replyToFloor !== "0") pushP(ch.replyToFloor);
        for (const r of collectFloorRefsFromHtml(ch.bodyHtml)) {
          if (r !== chId) pushP(r);
        }
      }

      if (participants.length === 0) continue;
      let threadSlot = globalCursor % 8;
      globalCursor = (globalCursor + 3) % 8;
      const usedInThread = new Set();
      for (const fid of participants) {
        if (map.has(fid)) {
          usedInThread.add(map.get(fid));
        }
      }
      for (const fid of participants) {
        if (map.has(fid)) continue;
        let guard = 0;
        while (usedInThread.has(threadSlot) && guard < 8) {
          threadSlot = (threadSlot + 1) % 8;
          guard++;
        }
        map.set(fid, threadSlot);
        usedInThread.add(threadSlot);
        threadSlot = (threadSlot + 1) % 8;
      }
    }

    for (const r of refTargets) {
      if (!map.has(r) && r !== "0") {
        map.set(r, Number(r) % 8);
      }
    }
    return map;
  }

  function getFloorColorSlot(floorNumStr, floorColorMap = null) {
    const num = String(floorNumStr || "").replace(/[^\d]/g, "");
    if (!num) return "";
    if (num === "0") return "op";
    const map = floorColorMap || (state.currentRoom && state.currentRoom.floorColorMap) || null;
    if (map && map.has(num)) return String(map.get(num));
    return String(Number(num) % 8);
  }

  function applyFloorRefMeta(linkEl, num, floorColorMap) {
    if (!linkEl || !num) return;
    linkEl.querySelectorAll(".nsc-floor-ref-dot").forEach((dot) => dot.remove());
    if (linkEl.querySelector("img, video, svg")) {
      return;
    }
    const rawTxt = (linkEl.textContent || "").trim();
    if (!rawTxt) {
      linkEl.appendChild(document.createTextNode("#" + num));
    }
    linkEl.classList.add("nsc-floor-ref");
    linkEl.dataset.floorTarget = String(num);
    const slot = getFloorColorSlot(num, floorColorMap);
    if (slot) linkEl.dataset.floorColor = slot;
    const tagEl = document.querySelector(`#nsc-chat-messages .nsc-floor-tag[data-floor-tag="${CSS.escape(String(num))}"]`);
    if (tagEl && !tagEl.dataset.floorColor && slot) {
      tagEl.dataset.floorColor = slot;
    }
  }

  function linkifyFloorReferences(containerEl, ctx = {}) {
    if (!containerEl) return;
    const floorColorMap = ctx.floorColorMap || (state.currentRoom && state.currentRoom.floorColorMap) || null;
    for (const a of containerEl.querySelectorAll('a[href^="/member?"], a[href^="/space/"], a[href*="nodeseek.com/space/"], a[href*="nodeseek.com/member?"]')) {
      const txt = (a.textContent || "").trim();
      if (!txt.startsWith("@")) continue;
      const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(a.getAttribute("href")) : null;
      if (!parsed || (!parsed.spaceUid && !parsed.memberName)) continue;
      a.classList.add("nsc-mention-link");
      if (a.dataset.nscMentionBound !== "1") {
        a.dataset.nscMentionBound = "1";
        a.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === "number" && e.button !== 0)) return;
          const uname = txt.replace(/^@+/, "").trim() || parsed.memberName;
          if (typeof openUserProfileModal === "function" && (parsed.spaceUid || uname)) {
            e.preventDefault();
            e.stopPropagation();
            const uid = parsed.spaceUid || (typeof findCachedUidByName === "function" ? findCachedUidByName(uname) : "");
            openUserProfileModal({ uid: uid || "", name: uname });
          }
        });
      }
    }
    for (const a of containerEl.querySelectorAll('a[href*="#"]')) {
      const rawHref = (a.getAttribute("href") || "").trim();
      let floorNum = "";
      if (rawHref.startsWith("#")) {
        const m = rawHref.match(/^#(\d+)$/);
        if (m) floorNum = m[1];
      } else if (rawHref) {
        const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(rawHref) : null;
        if (parsed && parsed.postId === String(state.currentPostId || "") && /^\d+$/.test(parsed.floorRef)) {
          const targetPage = parsed.targetPage;
          if (!targetPage || !state.loadedPages || state.loadedPages.has(targetPage)) {
            floorNum = parsed.floorRef;
          }
        }
      }
      if (floorNum) {
        applyFloorRefMeta(a, floorNum, floorColorMap);
        if (a.dataset.nscFloorBound !== "1") {
          a.dataset.nscFloorBound = "1";
          a.addEventListener("click", (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === "number" && e.button !== 0)) return;
            e.preventDefault();
            jumpToFloor(floorNum);
          });
        }
      }
    }
    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/(\d{1,4}#|#\d{1,4})/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest("a, pre, code, script, style, .nsc-sd-card, .nsc-vote-card")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const tn of textNodes) {
      const text = tn.nodeValue;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      const re = /(^|[^\d#])(\d{1,4}#|#\d{1,4})(?!\d)/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const prefix = m[1];
        const token = m[2];
        const num = token.replace("#", "");
        const start = m.index + prefix.length;
        if (start > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, start)));
        const link = document.createElement("a");
        link.href = `#${num}`;
        link.textContent = token;
        link.title = `直达 #${num}`;
        applyFloorRefMeta(link, num, floorColorMap);
        link.dataset.nscFloorBound = "1";
        link.addEventListener("click", (e) => {
          e.preventDefault();
          jumpToFloor(num);
        });
        frag.appendChild(link);
        lastIdx = start + token.length;
      }
      if (lastIdx > 0) {
        if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        tn.parentNode.replaceChild(frag, tn);
      }
    }
  }

  function buildThreadedComments(flatComments) {
    const byFloor = new Map();
    for (const c of flatComments) {
      c.children = [];
      if (c.floorId) byFloor.set(c.floorId, c);
    }
    const roots = [];
    for (const c of flatComments) {
      if (c.replyToFloor && c.replyToFloor !== "0" && byFloor.has(c.replyToFloor)) {
        let parent = byFloor.get(c.replyToFloor);
        let guard = 0;
        while (parent.replyToFloor && parent.replyToFloor !== "0" && byFloor.has(parent.replyToFloor) && guard < 10) {
          parent = byFloor.get(parent.replyToFloor);
          guard++;
        }
        if (parent !== c) {
          parent.children.push(c);
          continue;
        }
      }
      roots.push(c);
    }
    return roots;
  }

  let _nativeFloorMap = null;
  function buildNativeFloorIndex() {
    const map = new Map();
    for (const el of document.querySelectorAll("#nsk-frame ul.comments li.content-item[id]")) {
      map.set(String(el.id), el);
    }
    const opEl = document.querySelector("#nsk-frame .nsk-post .content-item");
    if (opEl) map.set("0", opEl);
    return map;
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
          }
        } catch (_) {
          b.textContent = "加载失败";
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
    shareBtn.innerHTML = `${shareIcon}<span>分享</span>`;
    shareBtn.title = "复制帖子 Markdown 链接";
    let shareTimer = 0;
    shareBtn.addEventListener("click", async () => {
      const mdTitle = String(room.title || "NodeSeek 帖子").replace(/[\[\]\r\n]+/g, " ").trim();
      const mdLink = `[${mdTitle}](${location.origin}/post-${room.pid}-1)`;
      const ok = await copyTextToClipboard(mdLink);
      if (ok) {
        shareBtn.classList.add("is-active");
        shareBtn.innerHTML = `${ICONS.check}<span>已复制</span>`;
        clearTimeout(shareTimer);
        shareTimer = setTimeout(() => {
          shareBtn.classList.remove("is-active");
          shareBtn.innerHTML = `${shareIcon}<span>分享</span>`;
        }, 1500);
      }
    });
    // Keep the two link actions together even when the reading toolbar wraps.
    const linkGroup = document.createElement("div");
    linkGroup.className = "nsc-mac-toolbar-group nsc-chat-action-group";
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

    msgsEl.innerHTML = "";
    const minLoaded = state.loadedPages.size > 0 ? Math.min(...Array.from(state.loadedPages)) : 1;
    if (room.pages.length > 1 && minLoaded > 1) {
      const prevTip = document.createElement("button");
      prevTip.type = "button";
      prevTip.id = "nsc-prev-waterfall-status";
      prevTip.className = "nsc-load-more-btn";
      prevTip.style.marginTop = "0";
      prevTip.textContent = `↑ 向上滚动或点击加载第 ${minLoaded - 1} 页`;
      prevTip.addEventListener("click", () => tryAutoLoadPrevPage());
      msgsEl.appendChild(prevTip);
    }
    if (room.opObj) {
      msgsEl.appendChild(createMessageNode(room.opObj, true, room.isNativePage));
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(getRoomThreadComments(room));
    room.floorColorMap = computeRoomFloorColorMap(room, roots);
    let lastPageShown = room.opObj ? 1 : 0;
    for (const r of roots) {
      if (r.pageNum && r.pageNum !== lastPageShown && totalPages > 1) {
        const div = document.createElement("div");
        div.className = "nsc-page-divider";
        div.dataset.page = String(r.pageNum);
        div.textContent = `第 ${r.pageNum} 页`;
        msgsEl.appendChild(div);
        lastPageShown = r.pageNum;
      }
      msgsEl.appendChild(createMessageNode(r, false, room.isNativePage));
    }

    if (totalPages > 1) {
      const wfTip = document.createElement("div");
      wfTip.id = "nsc-waterfall-status";
      wfTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:6px 0 4px;";
      const maxLoaded = Math.max(...Array.from(state.loadedPages));
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层";
      msgsEl.appendChild(wfTip);
    }
    syncChatPagerUi(room);
    syncPageRailUi(room);

    applyMessageFilters();
    if (!preserveScroll) msgsEl.scrollTop = 0;
    enrichVisibleMemberBadges();
  }

  let _badgeIo = null;
  let _badgeQueue = [];
  let _badgeActive = 0;
  const _badgeQueuedSet = new Set();

  function pumpBadgeQueue(room, seq) {
    if (state.activePmPeer || state.currentRoom !== room || seq !== state.chatViewSeq) {
      _badgeQueue = [];
      _badgeQueuedSet.clear();
      return;
    }
    const onBadgeDone = () => {
      _badgeActive = Math.max(0, _badgeActive - 1);
      setTimeout(() => pumpBadgeQueue(room, seq), 120);
    };
    while (_badgeActive < 2 && _badgeQueue.length > 0) {
      const uid = _badgeQueue.shift();
      _badgeQueuedSet.delete(uid);
      if (!uid) continue;
      if (state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
        syncUserBadgeToChatDom(uid, state.userCache[uid]);
        continue;
      }
      _badgeActive++;
      fetchUserProfile(uid, "").then((info) => {
        if (!state.activePmPeer && state.currentRoom === room && seq === state.chatViewSeq && info) {
          syncUserBadgeToChatDom(info.uid || uid, info);
        }
      }).catch(() => {}).finally(onBadgeDone);
    }
  }

  function disconnectBadgeObserver() {
    if (_badgeIo) {
      try { _badgeIo.disconnect(); } catch (_) {}
      _badgeIo = null;
    }
    _badgeQueue = [];
    _badgeQueuedSet.clear();
  }

  function enrichVisibleMemberBadges() {
    disconnectBadgeObserver();

    const room = state.currentRoom;
    const seq = state.chatViewSeq;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!room || !msgsEl) return;

    const nodes = Array.from(msgsEl.querySelectorAll(".nsc-msg[data-uid], .nsc-thread-item[data-uid]"));
    const pendingNodes = [];
    const seenCached = new Set();
    for (const node of nodes) {
      const uid = node.dataset.uid;
      if (!uid) continue;
      const uc = state.userCache[uid];
      if (uc && Date.now() - uc.ts < 12 * 3600000) {
        if (!seenCached.has(uid)) {
          seenCached.add(uid);
          syncUserBadgeToChatDom(uid, uc);
        }
        continue;
      }
      if (!node.querySelector(".nsc-lv-pill")) {
        pendingNodes.push(node);
      }
    }
    if (pendingNodes.length === 0) return;

    const enqueueUid = (uid) => {
      if (!uid || _badgeQueuedSet.has(uid)) return;
      if (state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
        syncUserBadgeToChatDom(uid, state.userCache[uid]);
        return;
      }
      _badgeQueuedSet.add(uid);
      _badgeQueue.push(uid);
      pumpBadgeQueue(room, seq);
    };

    if (typeof IntersectionObserver !== "function") {
      for (const n of pendingNodes.slice(0, 8)) enqueueUid(n.dataset.uid);
      return;
    }

    _badgeIo = new IntersectionObserver((entries) => {
      if (state.activePmPeer || state.currentRoom !== room || seq !== state.chatViewSeq) {
        if (_badgeIo) { _badgeIo.disconnect(); _badgeIo = null; }
        return;
      }
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const uid = entry.target.dataset.uid;
        if (_badgeIo) _badgeIo.unobserve(entry.target);
        enqueueUid(uid);
      }
    }, { root: msgsEl, rootMargin: "120px 0px" });

    for (const node of pendingNodes) {
      _badgeIo.observe(node);
    }
  }

  function syncUserBadgeToChatDom(uid, info) {
    if (!uid || !info || !info.level || info.level === "--") return;
    const text = info.days && info.days !== "--" ? `${info.level} · ${info.days}` : info.level;
    const lvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(info.level) : 0;
    for (const node of document.querySelectorAll(`.nsc-msg[data-uid="${CSS.escape(String(uid))}"], .nsc-thread-item[data-uid="${CSS.escape(String(uid))}"]`)) {
      const meta = node.querySelector(".nsc-msg-meta, .nsc-thread-meta");
      if (!meta) continue;
      let pill = meta.querySelector(".nsc-lv-pill");
      if (!pill) {
        pill = document.createElement("span");
        pill.className = "nsc-lv-pill";
        const authorBtn = meta.querySelector(".nsc-msg-author");
        if (authorBtn && authorBtn.nextSibling) meta.insertBefore(pill, authorBtn.nextSibling);
        else meta.appendChild(pill);
      }
      pill.textContent = text;
      if (lvNum > 0) pill.dataset.lv = String(lvNum);
      else delete pill.dataset.lv;
    }
  }

  const _SAFE_HTML_BASE_TAGS = new Set([
    "P", "BR", "DIV", "SPAN", "STRONG", "B", "EM", "I", "U", "S", "DEL",
    "CODE", "PRE", "BLOCKQUOTE", "UL", "OL", "LI",
    "H1", "H2", "H3", "H4", "H5", "H6", "HR",
    "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TH", "TD",
    "A", "IMG", "DETAILS", "SUMMARY", "KBD", "MARK", "SUB", "SUP", "INPUT",
  ]);
  const _DROP_HTML_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OBJECT", "EMBED", "APPLET",
    "SVG", "MATH", "FORM", "TEXTAREA", "SELECT", "BUTTON", "OPTION",
    "LINK", "META", "BASE", "FRAME", "FRAMESET", "AUDIO", "CANVAS",
    "MAP", "AREA", "TITLE", "HEAD", "HTML", "BODY",
    "XMP", "NOEMBED", "NOFRAMES", "PLAINTEXT", "LISTING",
  ]);

  const _CTRL_RANGE_POST = `${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}`;
  const _HTML_URL_COMPACT_RE = new RegExp(`[${_CTRL_RANGE_POST}\\s]+`, "g");
  const _HTML_URL_CTRL_RE = new RegExp(`[${_CTRL_RANGE_POST}]+`, "g");

  function _sanitizeHtmlUrl(raw, { allowMailto = false, allowNsapp = false, allowHash = false, allowProtocolRelative = false } = {}) {
    const rawStr = String(raw || "").trim();
    if (!rawStr) return "";
    let compact = rawStr.replace(_HTML_URL_COMPACT_RE, "");
    if (!compact) return "";
    let cleanVal = rawStr.replace(_HTML_URL_CTRL_RE, "");
    if (allowHash && compact.startsWith("#")) {
      return cleanVal;
    }
    if (compact.startsWith("/") && !compact.startsWith("//")) {
      try {
        const u = new URL(cleanVal, location.origin);
        if (u.origin === location.origin) return cleanVal;
      } catch (_) {}
      return "";
    }
    if (allowProtocolRelative && compact.startsWith("//")) {
      compact = `https:${compact}`;
      cleanVal = `https:${cleanVal}`;
    }
    if (allowMailto && /^mailto:/i.test(compact)) {
      const addr = cleanVal.replace(/^mailto:/i, "").trim();
      if (typeof isSafeMailtoAddress === "function" ? isSafeMailtoAddress(addr) : /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(addr) && !addr.includes("?")) {
        return `mailto:${addr}`;
      }
      return "";
    }
    if (allowNsapp && /^nsapp:\/\/(?:stardust-receive|vote)(?:\?|\/|$)/i.test(compact)) {
      return cleanVal;
    }
    if (/^https?:/i.test(compact)) {
      try {
        const u = new URL(cleanVal);
        if (u.protocol === "http:" || u.protocol === "https:") return cleanVal;
      } catch (_) {}
    }
    return "";
  }

  function _sanitizeHtmlWithWhitelist(html, { allowVideoTags = false } = {}) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = String(html);

    const walkClean = (parentNode) => {
      for (const node of Array.from(parentNode.childNodes)) {
        if (node.nodeType === 8) {
          node.remove();
          continue;
        }
        if (node.nodeType !== 1) continue;
        const tag = node.tagName.toUpperCase();
        const isVideoTag = allowVideoTags && (tag === "IFRAME" || tag === "VIDEO" || tag === "SOURCE");
        if (_DROP_HTML_TAGS.has(tag) || (!allowVideoTags && (tag === "IFRAME" || tag === "VIDEO" || tag === "SOURCE"))) {
          node.remove();
          continue;
        }
        if (!_SAFE_HTML_BASE_TAGS.has(tag) && !isVideoTag) {
          walkClean(node);
          while (node.firstChild) parentNode.insertBefore(node.firstChild, node);
          node.remove();
          continue;
        }

        if (tag === "INPUT") {
          const inpType = (node.getAttribute("type") || "").toLowerCase();
          if (inpType !== "checkbox") {
            node.remove();
            continue;
          }
          const isChecked = node.hasAttribute("checked");
          for (const attr of Array.from(node.attributes)) {
            node.removeAttribute(attr.name);
          }
          node.setAttribute("type", "checkbox");
          node.setAttribute("disabled", "");
          if (isChecked) node.setAttribute("checked", "");
          continue;
        }

        if (tag === "IFRAME") {
          const safeSrc = _sanitizeHtmlUrl(node.getAttribute("src"), { allowProtocolRelative: true });
          if (!safeSrc) {
            node.remove();
            continue;
          }
          const resolvedIframeUrl = typeof resolveSafeVideoIframeUrl === "function" ? resolveSafeVideoIframeUrl(safeSrc) : "";
          if (!resolvedIframeUrl) {
            if (/^https?:\/\//i.test(safeSrc)) {
              const link = document.createElement("a");
              link.setAttribute("href", safeSrc);
              link.setAttribute("target", "_blank");
              link.setAttribute("rel", "noopener noreferrer");
              link.textContent = safeSrc;
              node.replaceWith(link);
            } else {
              node.remove();
            }
            continue;
          }
          const w = node.getAttribute("width") || "";
          const h = node.getAttribute("height") || "";
          const cls = (node.getAttribute("class") || "").split(/\s+/).filter((c) => /^[a-zA-Z0-9_-]+$/.test(c)).join(" ");
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          node.setAttribute("src", resolvedIframeUrl);
          node.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
          node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          if (/^\d+(?:%|px)?$/i.test(w.trim())) node.setAttribute("width", w.trim());
          if (/^\d+(?:%|px)?$/i.test(h.trim())) node.setAttribute("height", h.trim());
          if (cls) node.setAttribute("class", cls);
          while (node.firstChild) node.firstChild.remove();
          continue;
        }

        if (tag === "VIDEO") {
          const rawSrc = node.getAttribute("src");
          const safeSrc = rawSrc ? _sanitizeHtmlUrl(rawSrc, { allowProtocolRelative: true }) : "";
          const rawPoster = node.getAttribute("poster");
          const safePoster = rawPoster ? _sanitizeHtmlUrl(rawPoster, { allowProtocolRelative: true }) : "";
          const w = node.getAttribute("width") || "";
          const h = node.getAttribute("height") || "";
          const cls = (node.getAttribute("class") || "").split(/\s+/).filter((c) => /^[a-zA-Z0-9_-]+$/.test(c)).join(" ");
          const hasControls = node.hasAttribute("controls");
          const hasLoop = node.hasAttribute("loop");
          const hasMuted = node.hasAttribute("muted");
          const hasPlaysinline = node.hasAttribute("playsinline");
          const preload = (node.getAttribute("preload") || "").toLowerCase();
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          if (safeSrc) node.setAttribute("src", safeSrc);
          if (safePoster) node.setAttribute("poster", safePoster);
          if (/^\d+(?:%|px)?$/i.test(w.trim())) node.setAttribute("width", w.trim());
          if (/^\d+(?:%|px)?$/i.test(h.trim())) node.setAttribute("height", h.trim());
          if (hasControls) node.setAttribute("controls", "");
          if (hasLoop) node.setAttribute("loop", "");
          if (hasMuted) node.setAttribute("muted", "");
          if (hasPlaysinline) node.setAttribute("playsinline", "");
          if (preload === "none" || preload === "metadata" || preload === "auto") node.setAttribute("preload", preload);
          if (cls) node.setAttribute("class", cls);
          walkClean(node);
          continue;
        }

        if (tag === "SOURCE") {
          const safeSrc = _sanitizeHtmlUrl(node.getAttribute("src"), { allowProtocolRelative: true });
          const mime = (node.getAttribute("type") || "").trim();
          const cls = (node.getAttribute("class") || "").split(/\s+/).filter((c) => /^[a-zA-Z0-9_-]+$/.test(c)).join(" ");
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          if (safeSrc) node.setAttribute("src", safeSrc);
          if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+(?:\s*;\s*codecs=[^;]+)?$/i.test(mime)) node.setAttribute("type", mime);
          if (cls) node.setAttribute("class", cls);
          continue;
        }

        // 已识别的协议卡片目标仅作数据保留，不交给浏览器导航。
        const nsApp = tag === "A" ? parseNsAppLink(node) : null;
        for (const attr of Array.from(node.attributes)) {
          const nm = attr.name.toLowerCase();
          const val = attr.value || "";
          if (nm === "class") {
            const cleanCls = val.split(/\s+/).filter((c) => /^[a-zA-Z0-9_-]+$/.test(c)).join(" ");
            if (cleanCls) node.setAttribute("class", cleanCls);
            else node.removeAttribute(attr.name);
          } else if (nm === "id") {
            // 剥离不可信内容中的裸 id，防止 DOM Clobbering 劫持 #temp-script / #nsk-frame / #nsc-* 查询
            node.removeAttribute(attr.name);
          } else if (nm === "data-ansicode") {
            if (/^\d+$/.test(val.trim())) node.setAttribute("data-ansicode", val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "data-cfemail") {
            if (/^[0-9a-fA-F]+$/.test(val.trim())) node.setAttribute("data-cfemail", val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "alt" || nm === "title") {
            // 保留文本提示属性
          } else if ((nm === "colspan" || nm === "rowspan") && (tag === "TH" || tag === "TD")) {
            if (/^\d+$/.test(val.trim())) node.setAttribute(nm, val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "align" && (tag === "TH" || tag === "TD")) {
            const al = val.trim().toLowerCase();
            if (al === "left" || al === "center" || al === "right") node.setAttribute("align", al);
            else node.removeAttribute(attr.name);
          } else if (nm === "style" && (tag === "TH" || tag === "TD")) {
            const am = val.match(/\btext-align\s*:\s*(left|center|right)\b/i);
            if (am) node.setAttribute("style", `text-align:${am[1].toLowerCase()}`);
            else node.removeAttribute(attr.name);
          } else if (nm === "loading" && tag === "IMG") {
            const lv = val.trim().toLowerCase();
            if (lv === "lazy" || lv === "eager") node.setAttribute("loading", lv);
            else node.removeAttribute(attr.name);
          } else if (nm === "decoding" && tag === "IMG") {
            const dv = val.trim().toLowerCase();
            if (dv === "async" || dv === "sync" || dv === "auto") node.setAttribute("decoding", dv);
            else node.removeAttribute(attr.name);
          } else if (nm === "open" && tag === "DETAILS") {
            node.setAttribute("open", "");
          } else if (nm === "href" && tag === "A") {
            const safeHref = _sanitizeHtmlUrl(val, { allowMailto: true, allowHash: true });
            if (safeHref) node.setAttribute("href", safeHref);
            else node.removeAttribute(attr.name);
          } else if (nm === "src" && tag === "IMG") {
            const safeImgSrc = _sanitizeHtmlUrl(val, {});
            if (safeImgSrc) node.setAttribute("src", safeImgSrc);
            else node.removeAttribute(attr.name);
          } else {
            node.removeAttribute(attr.name);
          }
        }

        if (tag === "A") {
          if (nsApp) node.setAttribute("data-href", nsApp.rawUrl);
          const finalHref = node.getAttribute("href") || "";
          if (finalHref && !finalHref.startsWith("#")) {
            const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(finalHref) : null;
            if (!parsed || !parsed.isInternalSpa) {
              node.setAttribute("target", "_blank");
              node.setAttribute("rel", "noopener noreferrer");
            }
          }
        }
        if (tag === "PRE") {
          node.querySelectorAll("button, .copy-code, .copy-btn").forEach((n) => n.remove());
        }
        walkClean(node);
      }
    };

    walkClean(tpl.content);
    return tpl.innerHTML.trim();
  }

  function sanitizeSignatureHtml(html) {
    return _sanitizeHtmlWithWhitelist(html, { allowVideoTags: false });
  }

  function sanitizePostHtml(html) {
    return _sanitizeHtmlWithWhitelist(html, { allowVideoTags: true });
  }

  let _nscMdParser = null;
  const _PREVIEW_ALERT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s+|$)/i;
  const _PREVIEW_TASK = /^\[( |x)\]\s+/i;

  function _renderPreviewInline(raw, depth = 0, allowLink = true) {
    if (depth >= 8) return escHtml(raw);
    const tokens = /(?<!`)(?<ticks>`+)(?!`)(?<code>[^\n]*?)(?<!`)\k<ticks>(?!`)|(?<img>!)?\[(?<label>[^\]\n]*)\]\((?<url>[^)\s]+)\)|\*\*(?<strong>[^*\n]+)\*\*|\*(?<em>[^*\n]+)\*|~~(?<del>[^~\n]+)~~/g;
    const inline = (text, links = allowLink) => _renderPreviewInline(text, depth + 1, links);
    let out = "";
    let end = 0;
    for (const match of raw.matchAll(tokens)) {
      out += escHtml(raw.slice(end, match.index));
      end = match.index + match[0].length;
      const { code, img, label, url, strong, em, del } = match.groups;
      if (code !== undefined) out += `<code>${escHtml(code)}</code>`;
      else if (img) {
        const src = /^https?:\/\//i.test(url) && _sanitizeHtmlUrl(url);
        out += src ? `<img src="${escHtml(src)}" alt="${escHtml(label)}" loading="lazy">` : escHtml(match[0]);
      } else if (url) {
        const href = allowLink && _sanitizeHtmlUrl(url, { allowMailto: true, allowNsapp: true, allowHash: true });
        out += href ? `<a href="${escHtml(href)}">${inline(label, false)}</a>` : inline(label, false);
      } else if (strong) out += `<strong>${inline(strong)}</strong>`;
      else if (em) out += `<em>${inline(em)}</em>`;
      else out += `<del>${inline(del)}</del>`;
    }
    return out + escHtml(raw.slice(end));
  }

  function _previewFenceInfo(lines) {
    const fences = [];
    scanMarkdownFences(lines, (_, info) => { fences.push(info); });
    return fences;
  }

  function _renderFallbackMarkdown(lines, depth = 0) {
    if (depth >= 24) return `<p>${lines.map(escHtml).join("<br>")}</p>`;
    const fences = _previewFenceInfo(lines);
    const heading = /^(#{1,6})\s+(.+)$/;
    const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
    const quote = /^\s*>[ \t]?/;
    const list = /^\s*(?:(\d+)\.|[-*+])\s+/;
    const hasPipe = (line) => /(?<!\\)\|/.test(line);
    const splitRow = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, "")
      .split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
    const tableAt = (i) => {
      if (!lines[i + 1] || !hasPipe(lines[i])) return null;
      const cols = splitRow(lines[i + 1]);
      if (!cols.every((col) => /^:?-{2,}:?$/.test(col))) return null;
      const headers = splitRow(lines[i]);
      return headers.length === cols.length ? { cols, headers } : null;
    };
    const startsBlock = (i) => fences[i].isOpening || heading.test(lines[i]) || rule.test(lines[i])
      || quote.test(lines[i]) || list.test(lines[i]) || tableAt(i);
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i++]; // 每个分支至少消费当前行，段落也不例外。
      if (!line.trim()) continue;
      const fence = fences[i - 1];
      const h = line.match(heading);
      const item = line.match(list);
      if (fence.isOpening) {
        const lang = line.trimStart().slice(fence.fenceLen).trim().split(/\s/, 1)[0].replace(/[^a-zA-Z0-9_+-]/g, "");
        const start = i;
        while (i < lines.length && !fences[i].isClosing) i++;
        blocks.push(`<pre><code${lang ? ` class="language-${lang}"` : ""}>${escHtml(lines.slice(start, i).join("\n"))}</code></pre>`);
        if (i < lines.length) i++;
      } else if (h) {
        const level = h[1].length;
        blocks.push(`<h${level}>${_renderPreviewInline(h[2].trim())}</h${level}>`);
      } else if (rule.test(line)) {
        blocks.push("<hr>");
      } else if (quote.test(line)) {
        const body = [line.replace(quote, "")];
        while (i < lines.length && quote.test(lines[i])) body.push(lines[i++].replace(quote, ""));
        const marker = body[0].match(_PREVIEW_ALERT);
        if (marker) {
          const type = marker[1].toUpperCase();
          body[0] = body[0].slice(marker[0].length);
          blocks.push(`<div class="markdown-alert markdown-alert-${type.toLowerCase()}"><p class="markdown-alert-title">${type}</p>${_renderFallbackMarkdown(body, depth + 1)}</div>`);
        } else {
          blocks.push(`<blockquote>${_renderFallbackMarkdown(body, depth + 1)}</blockquote>`);
        }
      } else if (item) {
        const tag = item[1] ? "ol" : "ul";
        const listItem = (text) => {
          const task = text.match(_PREVIEW_TASK);
          const check = task ? `<input type="checkbox" disabled${task[1] === " " ? "" : " checked"}>` : "";
          return `<li>${check}${_renderPreviewInline(task ? text.slice(task[0].length) : text)}</li>`;
        };
        const items = [listItem(line.slice(item[0].length))];
        while (i < lines.length && !rule.test(lines[i])) {
          const next = lines[i].match(list);
          if (!next || Boolean(next[1]) !== Boolean(item[1])) break;
          items.push(listItem(lines[i++].slice(next[0].length)));
        }
        blocks.push(`<${tag}>${items.join("")}</${tag}>`);
      } else {
        const table = tableAt(i - 1);
        if (table) {
          const { cols, headers } = table;
          const cells = (row, tag) => `<tr>${cols.map((col, k) => {
            const align = col.endsWith(":") ? (col.startsWith(":") ? "center" : "right") : (col.startsWith(":") ? "left" : "");
            return `<${tag}${align ? ` align="${align}"` : ""}>${_renderPreviewInline(row[k] || "")}</${tag}>`;
          }).join("")}</tr>`;
          const rows = [];
          i++;
          while (i < lines.length && !fences[i].isOpening && !heading.test(lines[i]) && !quote.test(lines[i])
            && !list.test(lines[i]) && hasPipe(lines[i])) rows.push(cells(splitRow(lines[i++]), "td"));
          blocks.push(`<table><thead>${cells(headers, "th")}</thead><tbody>${rows.join("")}</tbody></table>`);
        } else {
          const paragraph = [line];
          while (i < lines.length && lines[i].trim() && !startsBlock(i)) paragraph.push(lines[i++]);
          blocks.push(`<p>${paragraph.map((text) => _renderPreviewInline(text)).join("<br>")}</p>`);
        }
      }
    }
    return blocks.join("\n");
  }

  function _postProcessRenderedPreviewHtml(rawHtml) {
    const tpl = document.createElement("template");
    tpl.innerHTML = rawHtml;
    const firstText = (el) => {
      const first = el.firstChild;
      const node = first?.nodeType === 3 && !first.nodeValue.trim() ? first.nextSibling : first;
      const text = node?.nodeName === "P" ? node.firstChild : node;
      return text?.nodeType === 3 ? text : null;
    };
    for (const bq of tpl.content.querySelectorAll("blockquote")) {
      const text = firstText(bq);
      const marker = text?.nodeValue.trimStart().match(_PREVIEW_ALERT);
      if (!marker) continue;
      const next = text.nextSibling;
      text.nodeValue = text.nodeValue.trimStart().slice(marker[0].length);
      if (!text.nodeValue && next?.nodeName === "BR") next.remove();
      const type = marker[1].toUpperCase();
      const div = document.createElement("div");
      div.className = `markdown-alert markdown-alert-${type.toLowerCase()}`;
      const title = document.createElement("p");
      title.className = "markdown-alert-title";
      title.textContent = type;
      div.appendChild(title);
      while (bq.firstChild) div.appendChild(bq.firstChild);
      bq.replaceWith(div);
    }
    for (const li of tpl.content.querySelectorAll("li")) {
      const text = firstText(li);
      const task = text?.nodeValue.match(_PREVIEW_TASK);
      if (!task) continue;
      text.nodeValue = text.nodeValue.slice(task[0].length);
      const check = document.createElement("input");
      check.type = "checkbox";
      check.disabled = true;
      if (task[1] !== " ") check.setAttribute("checked", "");
      text.parentNode.insertBefore(check, text);
    }
    return tpl.innerHTML;
  }

  function _renderPreviewBlocks(lines, renderCore, depth = 0) {
    if (depth >= 24) return renderCore(lines);
    const fences = _previewFenceInfo(lines);
    const protectedLine = (i) => fences[i].inFence || fences[i].isFenceEdge;
    const details = new Map();
    const stack = [];
    const colonDetails = new Map();
    const colonStack = [];
    // 只识别折叠结构；不将原始标签/属性交给 HTML 解析器。
    const attrs = `((?:[^<>"']|"[^"]*"|'[^']*')*)`;
    const detailsOpen = new RegExp(String.raw`^\s*<details(?=\s|>)${attrs}>(.*)$`, "i");
    const summary = new RegExp(String.raw`^\s*<summary(?=\s|>)${attrs}>([\s\S]*?)</summary\s*>`, "i");
    const colonDetailsOpen = /^\s*:::\s*details(?:\s+(.*))?$/i;
    const tabsOpen = /^\s*(:{3,4})\s*tabs\s*$/i;
    const colonClose = /^\s*(:{3,4})\s*$/;
    for (let i = 0; i < lines.length; i++) {
      if (protectedLine(i)) continue;
      const line = lines[i];
      const opening = line.match(detailsOpen);
      if (opening) {
        const [, attributes, rest] = opening;
        const inline = rest.match(/^(.*?)<\/details\s*>\s*$/i);
        const attrNames = attributes.matchAll(/\s+([^\s=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s]+))?/g);
        const open = Array.from(attrNames).some((attr) => attr[1].toLowerCase() === "open");
        if (inline) details.set(i, { end: i, open, rest: inline[1] });
        else stack.push({ start: i, open, rest });
      } else if (/^\s*<\/details\s*>\s*$/i.test(line) && stack.length) {
        const { start, open, rest } = stack.pop();
        details.set(start, { end: i, open, rest });
      } else {
        const tabsHit = line.match(tabsOpen);
        if (tabsHit) {
          colonStack.push({ kind: "tabs", cols: tabsHit[1].length });
          continue;
        }
        const colonDetailHit = line.match(colonDetailsOpen);
        if (colonDetailHit) {
          colonStack.push({ kind: "details", start: i, title: (colonDetailHit[1] || "").trim() });
          continue;
        }
        const closeHit = colonStack.length ? line.match(colonClose) : null;
        if (closeHit) {
          const top = colonStack[colonStack.length - 1];
          if (top.kind === "tabs" && closeHit[1].length >= top.cols) {
            colonStack.pop();
          } else if (top.kind === "details" && closeHit[1].length === 3) {
            colonStack.pop();
            colonDetails.set(top.start, { end: i, title: top.title });
          }
        }
      }
    }

    const tabsItem = /^\s*(?::{3}\s*tab-item|===)\s+(\S.*?)\s*$/i;
    const chunks = [];
    let start = 0;
    const flush = (end) => { if (start < end) chunks.push(renderCore(lines.slice(start, end))); };
    for (let i = 0; i < lines.length; i++) {
      if (protectedLine(i)) continue;
      const fold = details.get(i);
      if (fold) {
        const body = [fold.rest, ...(fold.end === i ? [] : lines.slice(i + 1, fold.end))].join("\n");
        const title = body.match(summary);
        const label = title ? _renderPreviewInline(title[2].trim()) : "点击展开";
        const content = (title ? body.slice(title[0].length) : body).split("\n");
        flush(i);
        chunks.push(`<details${fold.open ? " open" : ""}><summary>${label}</summary>${_renderPreviewBlocks(content, renderCore, depth + 1)}</details>`);
        i = fold.end;
        start = i + 1;
        continue;
      }
      const colonFold = colonDetails.get(i);
      if (colonFold) {
        const label = colonFold.title ? _renderPreviewInline(colonFold.title) : "点击展开";
        const content = lines.slice(i + 1, colonFold.end);
        flush(i);
        chunks.push(`<details><summary>${label}</summary>${_renderPreviewBlocks(content, renderCore, depth + 1)}</details>`);
        i = colonFold.end;
        start = i + 1;
        continue;
      }
      const tabs = lines[i].match(tabsOpen);
      if (!tabs) continue;
      const cols = tabs[1].length;
      const items = [];
      let item = null;
      let closed = false;
      let j = i + 1;
      for (; j < lines.length; j++) {
        if (protectedLine(j)) continue;
        if (details.has(j)) { j = details.get(j).end; continue; }
        if (colonDetails.has(j)) { j = colonDetails.get(j).end; continue; }
        const line = lines[j];
        if (tabsOpen.test(line)) break;
        const next = line.match(tabsItem);
        const close = /^\s*:{3,4}\s*$/.test(line) ? line.trim().length : 0;
        if (next || close) {
          if (item) items.push({ ...item, end: j });
          item = next ? { title: next[1], start: j + 1 } : null;
          if (close >= cols) { closed = true; break; }
        }
      }
      if (!closed || !items.length) continue;
      flush(i);
      const rendered = items.map((tab) => `<div class="nsk-magic-tab-title">${escHtml(tab.title)}</div><div class="nsk-magic-tab-body">${_renderPreviewBlocks(lines.slice(tab.start, tab.end), renderCore, depth + 1)}</div>`);
      chunks.push(`<div class="nsk-magic-tabs">${rendered.join("")}</div>`);
      i = j;
      start = i + 1;
    }
    flush(lines.length);
    return chunks.join("\n");
  }

  function renderSimpleMarkdown(md, opts = {}) {
    if (!md) return "";
    const lines = String(md).replace(/\r\n?/g, "\n").split("\n");
    const renderCore = (chunk) => {
      try {
        const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
        const mdCtor = pageWin.markdownit || window.markdownit;
        if (typeof mdCtor === "function") {
          if (!_nscMdParser) {
            _nscMdParser = mdCtor({ html: false, linkify: true, breaks: true });
            if (typeof _nscMdParser.enable === "function") {
              try { _nscMdParser.enable(["table", "strikethrough"]); } catch (_) {}
            }
          }
          return _postProcessRenderedPreviewHtml(_nscMdParser.render(chunk.join("\n")));
        }
      } catch (_) {}
      return _renderFallbackMarkdown(chunk);
    };
    const rendered = _renderPreviewBlocks(lines, renderCore);
    if (opts && opts.allowVideo === true) {
      return typeof sanitizePostHtml === "function" ? sanitizePostHtml(rendered) : escHtml(rendered);
    }
    return typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(rendered) : escHtml(rendered);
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
        }
      });
      reactionsEl.appendChild(p);
    }
  }

  function htmlToMarkdown(html) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const isBlockEl = (el) =>
      Boolean(
        el &&
          el.nodeType === 1 &&
          /^(p|div|blockquote|pre|ul|ol|li|h[1-6]|hr|table|thead|tbody|tfoot|tr|details|figure|section|article)$/.test(
            el.tagName.toLowerCase()
          )
      );
    const getAlertType = (el) => {
      if (!el || !el.classList) return "";
      const cls = el.className || "";
      const m = cls.match(/\bmarkdown-alert-(note|tip|important|warning|caution)\b/i);
      return m ? m[1].toUpperCase() : "";
    };
    const walk = (node) => {
      if (!node) return "";
      if (node.nodeType === 3) {
        let val = (node.nodeValue || "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r\n?/g, "\n");
        const parentTag = node.parentElement ? node.parentElement.tagName.toLowerCase() : "";
        if (
          /^(ul|ol|table|thead|tbody|tfoot|tr|blockquote|details)$/.test(parentTag) &&
          !/[^\s]/.test(val)
        ) {
          return "";
        }
        const prev = node.previousSibling;
        const next = node.nextSibling;
        const prevIsBreak = (prev && prev.nodeType === 1 && prev.tagName.toLowerCase() === "br") || isBlockEl(prev);
        const nextIsBreak = (next && next.nodeType === 1 && next.tagName.toLowerCase() === "br") || isBlockEl(next);
        if (!/[^\s]/.test(val) && (prevIsBreak || nextIsBreak || !parentTag)) {
          return "";
        }
        if (prevIsBreak) val = val.replace(/^[ \t\n]+/, "");
        if (nextIsBreak) val = val.replace(/[ \t\n]+$/, "");
        return val;
      }
      if (node.nodeType !== 1) return "";
      const tag = node.tagName.toLowerCase();
      if (tag === "br") return "\n";
      if (tag === "hr") return "\n---\n\n";
      if (tag === "input") {
        const tp = (node.getAttribute("type") || "").toLowerCase();
        if (tp === "checkbox") {
          return node.hasAttribute("checked") ? "[x] " : "[ ] ";
        }
        return "";
      }
      if (tag === "img") {
        const src = (node.getAttribute("src") || "").trim();
        if (!src) return "";
        const stickerMatch = src.match(/\/static\/image\/sticker\/([a-z]+)\/([0-9]+)\./i);
        if (stickerMatch) return `:${stickerMatch[1]}${stickerMatch[2]}:`;
        const alt = (node.getAttribute("alt") || "").replace(/[\r\n]+/g, " ").trim();
        return `![${alt}](${src})`;
      }
      if (tag === "iframe") {
        const src = (node.getAttribute("src") || "").trim();
        return src ? `\n<iframe src="${src}" allowfullscreen></iframe>\n\n` : "";
      }
      if (tag === "video") {
        const src = (node.getAttribute("src") || (node.querySelector("source") && node.querySelector("source").getAttribute("src")) || "").trim();
        return src ? `\n<video src="${src}" controls></video>\n\n` : "";
      }
      if (tag === "pre") {
        const preClone = node.cloneNode(true);
        preClone.querySelectorAll(".nsc-copy-code-btn").forEach((b) => b.remove());
        preClone.querySelectorAll("[data-ansicode]").forEach((sp) => {
          const ch = Number(sp.getAttribute("data-ansicode"));
          sp.replaceWith(document.createTextNode(Number.isFinite(ch) ? String.fromCharCode(ch) : ""));
        });
        preClone.querySelectorAll("br").forEach((br) => br.replaceWith(document.createTextNode("\n")));
        const codeEl = preClone.querySelector("code");
        const cls = `${(codeEl && codeEl.className) || ""} ${preClone.className || ""}`;
        const langMatch = cls.match(/(?:^|\s)language-([a-z0-9_+-]+)/i);
        const lang = langMatch ? langMatch[1] : "";
        const code = (preClone.textContent || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        let fence = "```";
        while (code.includes(fence)) fence += "`";
        return `\n${fence}${lang}\n${code}\n${fence}\n\n`;
      }
      if (tag === "code") {
        if (node.parentElement && node.parentElement.tagName.toLowerCase() === "pre") return node.textContent || "";
        const codeTxt = (node.textContent || "").replace(/[\r\n]+/g, " ");
        if (!codeTxt.includes("`")) return `\`${codeTxt}\``;
        let ticks = "``";
        while (codeTxt.includes(ticks)) ticks += "`";
        const pad = codeTxt.startsWith("`") || codeTxt.endsWith("`") ? " " : "";
        return `${ticks}${pad}${codeTxt}${pad}${ticks}`;
      }
      if (tag === "a") {
        if (node.classList && node.classList.contains("nsc-decoded-email")) {
          return (node.textContent || "").trim();
        }
        let href = (node.getAttribute("href") || "").trim();
        if (typeof parseJumpTargetUrl === "function") {
          const jumpInfo = parseJumpTargetUrl(href);
          if (jumpInfo && jumpInfo.targetUrl) href = jumpInfo.targetUrl;
        }
        const childEls = Array.from(node.children || []);
        const onlyImg =
          childEls.length === 1 &&
          childEls[0].tagName &&
          childEls[0].tagName.toLowerCase() === "img" &&
          !(node.textContent || "").trim();
        if (onlyImg) {
          const imgMd = walk(childEls[0]);
          if (!href || href.startsWith("#")) return imgMd;
          return `[${imgMd}](${href})`;
        }
        const inner = Array.from(node.childNodes).map(walk).join("");
        const txt = inner.trim() || href;
        if (/^nsapp:\/\//i.test(href) && txt === href) return href;
        if (/^\/member\?t=/i.test(href) && txt.startsWith("@")) return txt;
        if (!href || href.startsWith("#")) return txt;
        return `[${txt}](${href})`;
      }
      if (tag === "table") {
        const rowEls = Array.from(node.querySelectorAll("tr"));
        if (rowEls.length === 0) return "";
        const getCellAlign = (cell) => {
          const al = (cell.getAttribute("align") || "").toLowerCase();
          if (al === "left" || al === "center" || al === "right") return al;
          const st = cell.getAttribute("style") || "";
          const m = st.match(/text-align\s*:\s*(left|center|right)/i);
          return m ? m[1].toLowerCase() : "";
        };
        let headerAligns = [];
        const rows = rowEls
          .map((tr, rIdx) => {
            const cells = Array.from(tr.children || []).filter((c) => c.tagName && /^(th|td)$/i.test(c.tagName));
            if (rIdx === 0) headerAligns = cells.map(getCellAlign);
            return cells.map((cell) =>
              Array.from(cell.childNodes).map(walk).join("").replace(/\s*\n+\s*/g, "<br>").replace(/^(?:<br>)+|(?:<br>)+$/g, "").trim().replace(/\|/g, "\\|")
            );
          })
          .filter((r) => r.length > 0);
        if (rows.length === 0) return "";
        const colCount = Math.max(...rows.map((r) => r.length));
        const padRow = (r) => {
          const copy = r.slice();
          while (copy.length < colCount) copy.push("");
          return `| ${copy.join(" | ")} |`;
        };
        const sepRow = Array.from({ length: colCount }, (_, i) => {
          const al = headerAligns[i] || "";
          if (al === "center") return ":---:";
          if (al === "right") return "---:";
          if (al === "left") return ":---";
          return "---";
        });
        const outRows = [padRow(rows[0]), `| ${sepRow.join(" | ")} |`];
        for (let i = 1; i < rows.length; i++) outRows.push(padRow(rows[i]));
        return `\n${outRows.join("\n")}\n\n`;
      }
      if (tag === "div" && node.classList && node.classList.contains("nsk-magic-tabs")) {
        const titles = Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-title"));
        const bodies = Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-body"));
        if (titles.length > 0 && bodies.length > 0) {
          const blocks = [];
          const count = Math.max(titles.length, bodies.length);
          for (let i = 0; i < count; i++) {
            const tTxt = titles[i] ? (titles[i].textContent || "").replace(/[\r\n]+/g, " ").trim() : `Tab ${i + 1}`;
            const bMd = bodies[i] ? Array.from(bodies[i].childNodes).map(walk).join("").trim() : "";
            blocks.push(`::: tab-item ${tTxt}\n${bMd}\n:::`);
          }
          return `\n:::: tabs\n${blocks.join("\n")}\n::::\n\n`;
        }
      }
      if (tag === "details") {
        const sumEl = Array.from(node.children || []).find((c) => c.tagName && c.tagName.toLowerCase() === "summary");
        const sumTxt = sumEl ? Array.from(sumEl.childNodes).map(walk).join("").trim() : "点击展开";
        const bodyMd = Array.from(node.childNodes)
          .filter((c) => c !== sumEl)
          .map(walk)
          .join("")
          .trim();
        const openAttr = node.hasAttribute("open") ? " open" : "";
        return `\n<details${openAttr}>\n<summary>${sumTxt}</summary>\n\n${bodyMd}\n\n</details>\n\n`;
      }
      if (tag === "summary") {
        return Array.from(node.childNodes).map(walk).join("").trim();
      }
      if (tag === "div" && getAlertType(node)) {
        const aType = getAlertType(node);
        const bodyMd = Array.from(node.childNodes)
          .filter((c) => !(c.nodeType === 1 && c.classList && c.classList.contains("markdown-alert-title")))
          .map(walk)
          .join("")
          .trim();
        const lines = bodyMd ? bodyMd.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n") : "";
        return `\n> [!${aType}]${lines ? `\n${lines}` : ""}\n\n`;
      }
      const inner = Array.from(node.childNodes).map(walk).join("");
      if (tag === "strong" || tag === "b") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}**${m[2]}**${m[3]}` : inner;
      }
      if (tag === "em" || tag === "i") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}*${m[2]}*${m[3]}` : inner;
      }
      if (tag === "del" || tag === "s") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}~~${m[2]}~~${m[3]}` : inner;
      }
      if (tag === "u" || tag === "kbd" || tag === "sub" || tag === "sup" || tag === "mark") {
        return inner ? `<${tag}>${inner}</${tag}>` : "";
      }
      if (/^h([1-6])$/.test(tag)) {
        const txt = inner.trim();
        return txt ? `\n${"#".repeat(Number(RegExp.$1))} ${txt}\n\n` : "";
      }
      if (tag === "blockquote") {
        let aType = getAlertType(node);
        let bodySrcNode = node;
        if (!aType) {
          const directAlert = Array.from(node.children || []).find((c) => getAlertType(c));
          if (directAlert) {
            aType = getAlertType(directAlert);
            bodySrcNode = directAlert;
          }
        }
        if (aType) {
          const bodyMd = Array.from(bodySrcNode.childNodes)
            .filter((c) => !(c.nodeType === 1 && c.classList && c.classList.contains("markdown-alert-title")))
            .map(walk)
            .join("")
            .trim();
          const lines = bodyMd ? bodyMd.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n") : "";
          return `\n> [!${aType}]${lines ? `\n${lines}` : ""}\n\n`;
        }
        const trimmed = inner.trim();
        if (!trimmed) return "";
        const lines = trimmed.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n");
        return `\n${lines}\n\n`;
      }
      if (tag === "li") {
        const parentEl = node.parentElement;
        const parentTag = parentEl && parentEl.tagName.toLowerCase();
        let prefix = "- ";
        if (parentTag === "ol") {
          const siblings = Array.from(parentEl.children || []).filter((c) => c.tagName && c.tagName.toLowerCase() === "li");
          const idx = Math.max(0, siblings.indexOf(node)) + 1;
          prefix = `${idx}. `;
        }
        const cleaned = inner.replace(/^\n+|\n+$/g, "");
        if (!cleaned.trim()) return "";
        const liLines = cleaned.split("\n");
        const first = liLines[0].trim();
        const restLines = liLines.slice(1);
        while (restLines.length > 0 && !restLines[restLines.length - 1].trim()) restLines.pop();
        const rest = restLines.map((l) => (l.trim() ? `  ${l}` : "")).join("\n");
        return rest ? `${prefix}${first}\n${rest}\n` : `${prefix}${first}\n`;
      }
      if (tag === "ul" || tag === "ol") {
        const trimmed = inner.replace(/^\n+|\n+$/g, "");
        return trimmed ? `\n${trimmed}\n\n` : "";
      }
      if (tag === "p" || tag === "div") {
        const trimmed = inner.trim();
        return trimmed ? `${trimmed}\n\n` : "";
      }
      return inner;
    };

    const rawMd = Array.from(tpl.content.childNodes).map(walk).join("");
    const lines = rawMd.split("\n");
    const out = [];
    if (typeof scanMarkdownFences === "function") {
      scanMarkdownFences(lines, (line, info) => {
        out.push(info.inFence && !info.isFenceEdge ? line : line.replace(/[ \t]+$/, ""));
      });
    } else {
      for (const line of lines) out.push(line.replace(/[ \t]+$/, ""));
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  let _editModalCtx = null;
  function openEditModal(obj, isTopic = false) {
    if (!obj || !state.currentPostId) return;
    const pid = state.currentPostId;
    const room = state.currentRoom;
    let bd = document.getElementById("nsc-edit-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-edit-backdrop";
      bd.style.cssText =
        "position:fixed;inset:0;z-index:9550;background:rgba(15,23,42,0.40);backdrop-filter:blur(5px);display:none;align-items:center;justify-content:center;padding:16px;";
      bd.innerHTML = `
        <div class="nsc-newpost-modal" role="dialog" aria-label="编辑内容">
          <div class="nsc-newpost-head">
            <span id="nsc-edit-head-title" style="font-size:14.5px;font-weight:700;">编辑内容</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="nsc-ns-switch nsc-screen-seg" id="nsc-edit-screen-seg" role="group" aria-label="编辑器屏宽">${typeof screenSegButtonsHtml === "function" ? screenSegButtonsHtml() : `<button type="button" class="nsc-ns-switch-item is-active" data-screen="default" title="默认尺寸">${ICONS.screenDefault}</button><button type="button" class="nsc-ns-switch-item" data-screen="medium" title="切换中屏">${ICONS.screenMedium}</button><button type="button" class="nsc-ns-switch-item" data-screen="wide" title="切换宽屏">${ICONS.screenWide}</button>`}</div>
              <a id="nsc-edit-orig-link" class="nsc-chrome-btn nsc-chrome-icon" href="#" target="_blank" rel="noopener noreferrer" ${chromeIconLabel("原帖查看")}>${ICONS.doorOut}</a>
              <button type="button" class="nsc-jump-close" id="nsc-edit-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
            </div>
          </div>
          <div class="nsc-newpost-body">
            <div class="nsc-newpost-row" id="nsc-edit-title-row">
              <select class="nsc-newpost-rank" id="nsc-edit-rank" title="设置阅读权限"></select>
              <input type="text" class="nsc-newpost-title" id="nsc-edit-title" name="nsc_edit_title" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="请输入帖子标题..." />
            </div>
            <div class="nsc-np-editor-host" id="nsc-edit-editor-host"></div>
          </div>
          <div class="nsc-newpost-foot">
            <span id="nsc-edit-status" style="font-size:11.5px;color:var(--nsc-muted);">由原贴 HTML 还原为 Markdown，保存前请核对格式</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="nsc-mac-btn" id="nsc-edit-cancel">取消</button>
              <button type="button" class="nsc-send-btn" id="nsc-edit-submit">保存修改</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(bd);

      const editScreenSeg = bd.querySelector("#nsc-edit-screen-seg");
      const editHost = bd.querySelector("#nsc-edit-editor-host");
      const edTitle = bd.querySelector("#nsc-edit-title");
      const edRank = bd.querySelector("#nsc-edit-rank");
      const edStatus = bd.querySelector("#nsc-edit-status");
      const edSubmit = bd.querySelector("#nsc-edit-submit");

      let doSaveEdit = async () => {};
      const edComposer = typeof buildUnifiedComposer === "function"
        ? buildUnifiedComposer({
            prefix: "nsc-edit",
            niTarget: "edit",
            hideFooterSubmit: true,
            hideScreenBtn: true,
            placeholder: "支持完整 Markdown、预览/对照、表情与 Ctrl+V 贴图，Ctrl+Enter 保存...",
            onCtrlEnter: () => doSaveEdit(),
          })
        : null;
      if (edComposer && editHost) {
        editHost.appendChild(edComposer);
      } else if (editHost) {
        editHost.innerHTML = `<div class="nsc-newpost-editor"><textarea class="nsc-newpost-ta" id="nsc-edit-content" placeholder="支持 Markdown 语法，Ctrl+V 可直接粘贴传图，Ctrl+Enter 保存..."></textarea></div>`;
      }
      const getEditContentVal = () => {
        if (edComposer && typeof edComposer._getValue === "function") return edComposer._getValue();
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        return ta ? ta.value : "";
      };
      const setEditContentVal = (val) => {
        if (edComposer && typeof edComposer._setValue === "function") {
          edComposer._setValue(val, true);
          return;
        }
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        if (ta) ta.value = String(val || "");
      };
      const focusEditContent = () => {
        if (edComposer && typeof edComposer._focus === "function") {
          edComposer._focus();
          return;
        }
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        if (ta) ta.focus();
      };
      bd._nscSetEditContent = setEditContentVal;
      bd._nscResetEditComposer = () => {
        if (edComposer && typeof edComposer._setMode === "function") edComposer._setMode("write");
      };
      bd._nscFocusEditContent = focusEditContent;

      const applyEditScreenMode = (nextMode) => {
        const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
        const modal = bd.querySelector(".nsc-newpost-modal");
        if (modal) {
          if (mode === "default") delete modal.dataset.nscScreen;
          else modal.dataset.nscScreen = mode;
        }
        if (editScreenSeg) {
          editScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
            b.classList.toggle("is-active", b.dataset.screen === mode);
          });
        }
        if (edComposer && typeof edComposer._applyScreenMode === "function") {
          edComposer._applyScreenMode(mode);
        }
      };
      bd._nscApplyEditScreenMode = applyEditScreenMode;

      const closeEdit = () => {
        applyEditScreenMode("default");
        bd.style.display = "none";
        bd.classList.remove("is-open");
      };
      bd._nscCloseEdit = closeEdit;
      if (editScreenSeg) {
        editScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.addEventListener("click", () => applyEditScreenMode(b.dataset.screen));
        });
      }
      let _editDownOnBackdrop = false;
      let _editGuardTimer = 0;
      bd.addEventListener("mousedown", (e) => {
        _editDownOnBackdrop = e.target === bd;
      });
      bd.addEventListener("click", (e) => {
        const downOnBackdrop = _editDownOnBackdrop;
        _editDownOnBackdrop = false;
        if (downOnBackdrop && e.target === bd) {
          const modal = bd.querySelector(".nsc-newpost-modal");
          if (modal) {
            modal.classList.remove("is-guard-shake");
            void modal.offsetWidth;
            modal.classList.add("is-guard-shake");
            clearTimeout(_editGuardTimer);
            _editGuardTimer = setTimeout(() => {
              modal.classList.remove("is-guard-shake");
            }, 420);
          }
          if (edStatus) {
            edStatus.textContent = "为防误触已禁用点空白关闭，请点击右上角 ✕ 或「取消」";
          }
        }
      });
      bd.querySelector("#nsc-edit-close").addEventListener("click", closeEdit);
      bd.querySelector("#nsc-edit-cancel").addEventListener("click", closeEdit);

      initNodeImageUi(bd);
      const editPasteHost = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content") || editHost;
      if (editPasteHost) NodeImage.bindPasteAndDrop(editPasteHost, "edit", "#nsc-edit-status");

      doSaveEdit = async () => {
        if (!_editModalCtx) return;
        const { obj: curObj, isTopic: curIsTopic, pid: curPid } = _editModalCtx;
        const newContent = typeof sanitizeMarkdownBeforeSubmit === "function"
          ? sanitizeMarkdownBeforeSubmit(getEditContentVal())
          : getEditContentVal().trim();
        const newTitle = edTitle.value.trim();
        if (!newContent) {
          edStatus.textContent = "正文内容不能为空";
          focusEditContent();
          return;
        }
        if (curIsTopic && !newTitle) {
          edStatus.textContent = "主题标题不能为空";
          edTitle.focus();
          return;
        }
        if (!curIsTopic && !curObj.commentId) {
          edStatus.textContent = "缺少评论编号，请用右上角门图标打开原帖编辑";
          return;
        }
        edSubmit.disabled = true;
        edSubmit.textContent = "保存中...";
        edStatus.textContent = "正在提交修改...";
        try {
          const endpoint = curIsTopic ? "/api/content/edit-discussion" : "/api/content/edit-comment";
          const nextRank = Number(edRank ? edRank.value : 0) || 0;
          const payload = curIsTopic
            ? { content: newContent, mode: "edit-discussion", title: newTitle, postId: Number(curPid), rank: nextRank }
            : { content: newContent, mode: "edit-comment", commentId: Number(curObj.commentId) };
          const resp = await fetch(endpoint, {
            method: "POST",
            credentials: "include",
            headers: getNodeSeekPostHeaders(),
            body: JSON.stringify(payload),
          });
          const resJson = await resp.json().catch(() => ({}));
          if (!resp.ok || resJson.success === false) {
            throw new Error(resJson.message || `HTTP ${resp.status}`);
          }
          if (curIsTopic && state.currentRoom && state.currentRoom.pid === curPid) {
            state.currentRoom.rank = nextRank;
          }
          edStatus.textContent = "修改成功，正在刷新内容...";
          const targetPage = curIsTopic ? 1 : curObj.pageNum || 1;
          const pDoc = await fetchPostPageDoc(`/post-${curPid}-${targetPage}`);
          if (!state.activePmPeer && state.currentRoom && state.currentRoom.pid === curPid && state.currentPostId === curPid) {
            const tempMetaMap = extractPostMetaFromTempScript(pDoc);
            if (curIsTopic) {
              state.currentRoom.title = newTitle;
              const opEl = pDoc.querySelector(".nsk-post .content-item");
              if (opEl) {
                const updatedOp = extractCommentObject(opEl, true, 1, tempMetaMap);
                if (!updatedOp.rawMarkdown) updatedOp.rawMarkdown = newContent;
                state.currentRoom.opObj = updatedOp;
              }
            } else {
              const updatedEl =
                (curObj.floorId ? pDoc.querySelector(`ul.comments li.content-item[id="${CSS.escape(String(curObj.floorId))}"]`) : null) ||
                (curObj.commentId ? pDoc.querySelector(`ul.comments li.content-item[data-comment-id="${CSS.escape(String(curObj.commentId))}"]`) : null);
              if (updatedEl) {
                const updatedObj = extractCommentObject(updatedEl, false, targetPage, tempMetaMap);
                if (!updatedObj.rawMarkdown) updatedObj.rawMarkdown = newContent;
                const idx = state.currentRoom.flatComments.findIndex((c) => c.floorId === curObj.floorId);
                if (idx >= 0) {
                  updatedObj.isOp = state.currentRoom.flatComments[idx].isOp;
                  state.currentRoom.flatComments[idx] = updatedObj;
                }
              }
            }
            const msgsEl = document.getElementById("nsc-chat-messages");
            const prevTop = msgsEl ? msgsEl.scrollTop : 0;
            renderChatRoom(state.currentRoom, true);
            if (msgsEl) msgsEl.scrollTop = prevTop;
          }
          closeEdit();
        } catch (err) {
          edStatus.textContent = "保存失败: " + err.message;
        } finally {
          edSubmit.disabled = false;
          edSubmit.textContent = "保存修改";
        }
      };

      edSubmit.addEventListener("click", doSaveEdit);
      const fallbackTa = bd.querySelector("#nsc-edit-content");
      if (fallbackTa) {
        fallbackTa.addEventListener("keydown", (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            doSaveEdit();
          }
        });
      }
    }

    _editModalCtx = { obj, isTopic, pid };
    if (typeof bd._nscApplyEditScreenMode === "function") bd._nscApplyEditScreenMode("default");
    if (typeof bd._nscResetEditComposer === "function") bd._nscResetEditComposer();
    bd.querySelector("#nsc-edit-head-title").textContent = isTopic ? `编辑主题 #${pid}` : `编辑 #${obj.floorId} 评论`;
    bd.querySelector("#nsc-edit-orig-link").href = isTopic ? `/post-${pid}-1` : `/post-${pid}-${obj.pageNum || 1}#${obj.floorId}`;
    const titleRow = bd.querySelector("#nsc-edit-title-row");
    const titleInp = bd.querySelector("#nsc-edit-title");
    const edRankEl = bd.querySelector("#nsc-edit-rank");
    titleRow.style.display = isTopic ? "flex" : "none";
    titleInp.value = isTopic ? (room && room.title) || "" : "";
    if (edRankEl) {
      edRankEl.style.display = isTopic ? "" : "none";
      if (isTopic) {
        const curRank = room && room.rank !== undefined ? Number(room.rank) : 0;
        const rawUserRank = typeof getCurrentUserRank === "function" ? getCurrentUserRank() : null;
        const userRank = typeof rawUserRank === "number" && Number.isFinite(rawUserRank) && rawUserRank >= 0 ? rawUserRank : null;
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
        edRankEl.innerHTML = opts.map((opt) => {
          const aboveUser = userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank;
          const disabled = aboveUser && opt.value !== curRank;
          const text = disabled ? `Lv.${opt.value} (需Lv.${opt.value})` : opt.label;
          return `<option value="${opt.value}"${disabled ? " disabled" : ""}>${text}</option>`;
        }).join("");
        edRankEl.value = String(opts.some((opt) => opt.value === curRank) ? curRank : 0);
      }
    }
    const hasRawMd = typeof obj.rawMarkdown === "string" && obj.rawMarkdown.trim().length > 0;
    const initEditMd = hasRawMd ? obj.rawMarkdown : htmlToMarkdown(obj.bodyHtml || "");
    if (typeof bd._nscSetEditContent === "function") bd._nscSetEditContent(initEditMd);
    bd.querySelector("#nsc-edit-status").textContent = hasRawMd
      ? "已读取原贴 Markdown，保存前请核对格式"
      : "由原贴 HTML 还原为 Markdown，保存前请核对格式";
    NodeImage.syncDots();
    bd.style.display = "flex";
    bd.classList.add("is-open");
    setTimeout(() => {
      if (isTopic) titleInp.focus();
      else if (typeof bd._nscFocusEditContent === "function") bd._nscFocusEditContent();
    }, 40);
  }

  function findNativePinMenuItem(nativeLi) {
    if (!nativeLi) return null;
    const items = Array.from(nativeLi.querySelectorAll(":scope > .comment-menu > .menu-item")).filter((m) => {
      const txt = (m.textContent || "").trim();
      const ttl = (m.getAttribute("title") || "").trim();
      const hasPushpin = Boolean(m.querySelector('use[href*="pushpin"], use[xlink\\:href*="pushpin"], use[href="#pin"], use[xlink\\:href="#pin"]'));
      return hasPushpin || txt === "置顶" || txt === "取消置顶" || ttl.includes("置顶");
    });
    return items.length === 1 ? items[0] : null;
  }

  function syncPinBadgeInDom(floorId, isPinned) {
    const node = document.getElementById(`nsc-floor-${floorId}`);
    if (!node) return;
    const meta = node.querySelector(".nsc-msg-meta, .nsc-thread-meta");
    if (meta) {
      let pill = meta.querySelector(".nsc-pin-pill");
      if (isPinned && !pill) {
        pill = document.createElement("span");
        pill.className = "nsc-pin-pill";
        pill.innerHTML = `${ICONS.pin}<span>置顶</span>`;
        const floorTag = meta.querySelector(".nsc-floor-tag");
        if (floorTag && floorTag.nextSibling) meta.insertBefore(pill, floorTag.nextSibling);
        else meta.appendChild(pill);
      } else if (!isPinned && pill) {
        pill.remove();
      }
    }
    const barBtn = meta?.querySelector(".nsc-hover-bar .nsc-hb-btn.is-pin");
    if (barBtn) syncPinButton(barBtn, floorId, isPinned);
  }

  function readNativePinState(li) {
    if (!li) return null;
    if (li.querySelector(':scope > .nsk-content-meta-info :is(.pined-comment-badge, .floor-link-wrapper use[href="#pin"]), :scope > .pined-comment-badge')) return true;
    const item = findNativePinMenuItem(li);
    if (!item) return null;
    const labels = [item.textContent, item.title, item.getAttribute("title"), item.querySelector("svg[title]")?.getAttribute?.("title")].map(label => (label || "").trim());
    if (item.classList.contains("clicked") || labels.includes("取消置顶")) return true;
    return labels.includes("置顶") ? false : null;
  }

  function syncPinBusy(button) {
    const busy = Boolean(state._pinAbortCtrl && !state._pinAbortCtrl.signal.aborted);
    button.disabled = busy;
    if (busy) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  }

  function refreshPinBusy() {
    for (const button of document.querySelectorAll("#nsc-chat-messages .nsc-hb-btn.is-pin")) syncPinBusy(button);
  }

  function syncPinButton(button, floorId, pinned) {
    button.classList.toggle("is-active", Boolean(pinned));
    button.title = pinned ? `取消置顶 #${floorId}` : `置顶 #${floorId}（消耗 5 鸡腿）`;
    button.setAttribute("aria-label", button.title);
    syncPinBusy(button);
  }

  function nativePinVisible(doc, el) {
    if (!el.getClientRects().length) return false;
    for (let node = el; node; node = node.parentElement) {
      const style = doc.defaultView.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.opacity === "0") return false;
    }
    return true;
  }

  function visiblePinDialogs(doc) {
    return Array.from(doc.querySelectorAll(".msc-confirm, .msc-dialog, .msc-alert, [role='dialog']"))
      .filter((el) => nativePinVisible(doc, el));
  }

  function locateNativePin(doc, target) {
    if (doc.location.pathname !== target.path) return null;
    const floors = doc.querySelectorAll(`#nsk-frame ul.comments > li.content-item[id="${target.floorId}"]`);
    if (floors.length !== 1) return null;
    const item = findNativePinMenuItem(floors[0]);
    if (!item) return null;
    const active = readNativePinState(floors[0]);
    if (active === null) return null;
    return { active, control: visiblePinDialogs(doc).length ? null : item };
  }

  function confirmNativePin(doc, desired) {
    if (!desired) return null; // 取消置顶的确认文案尚未验证。
    const dialogs = visiblePinDialogs(doc);
    if (dialogs.length !== 1 || !dialogs[0].classList.contains("msc-confirm")) return null;
    const modal = dialogs[0];
    const copy = modal.cloneNode(true);
    for (const control of copy.querySelectorAll(".msc-ok, .msc-cancel, .msc-close")) control.remove();
    if (copy.textContent.trim() !== "是否置顶评论，这将消耗你5个鸡腿") return null;
    const buttons = Array.from(modal.querySelectorAll(".msc-ok")).filter((el) => nativePinVisible(doc, el));
    return buttons.length === 1 && !buttons[0].disabled ? buttons[0] : null;
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("comment-pin-dialog", () => state._pinAbortCtrl?.abort());
  }

  async function toggleCommentPin(obj, button) {
    const room = state.currentRoom;
    const floorId = String(obj.floorId);
    const pid = String(room?.pid ?? "");
    const page = Number(obj.pageNum);
    if (!room || state.activePmPeer || state.currentPostId !== room.pid || state._pinAbortCtrl || !/^\d+$/.test(pid) || !/^[1-9]\d*$/.test(floorId) || !Number.isSafeInteger(page) || page < 1) return;
    const target = { path: `/post-${pid}-${page}`, floorId };
    const desired = !obj.pinned;
    const seq = state.chatViewSeq;
    const ctrl = new AbortController();
    state._pinAbortCtrl = ctrl;
    const current = () => !ctrl.signal.aborted && state.currentRoom === room && state.currentPostId === room.pid && state.chatViewSeq === seq && !state.activePmPeer;
    syncPinBusy(button);
    refreshPinBusy();
    try {
      const result = await runNativeToggle(`${target.path}#${floorId}`, {
        signal: ctrl.signal, current, desired,
        locate: (doc) => locateNativePin(doc, target),
        confirm: (doc) => confirmNativePin(doc, desired),
      });
      if (!current()) return;
      if (result?.active === desired) {
        obj.pinned = desired;
        const activeObj = room.flatComments.find((comment) => String(comment.floorId) === floorId);
        if (activeObj) activeObj.pinned = desired;
        syncPinButton(button, floorId, desired);
        syncPinBadgeInDom(floorId, desired);
        saveCurrentRoomToCache();
      } else {
        alert("未能确认置顶操作结果，请重新打开帖子核对。未自动重试。");
      }
    } catch (_) {
      if (current()) alert("未能确认置顶操作结果，请重新打开帖子核对。未自动重试。");
    } finally {
      if (state._pinAbortCtrl === ctrl) state._pinAbortCtrl = null;
      syncPinBusy(button);
      refreshPinBusy();
    }
  }

  function buildHoverBar(obj, isNativePage, reactionsEl, isThread = false, isOpCard = false) {
    const bar = document.createElement("div");
    bar.className = "nsc-hover-bar" + (isThread ? " is-thread-bar" : "");

    const btnLike = document.createElement("button");
    btnLike.type = "button";
    btnLike.className = "nsc-hb-btn" + (obj.upvoted ? " is-active" : "");
    btnLike.title = "点赞";
    btnLike.innerHTML = ICONS.like;
    btnLike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "点赞", isNativePage, reactionsEl, bar);
    });

    const btnLeg = document.createElement("button");
    btnLeg.type = "button";
    btnLeg.className = "nsc-hb-btn is-leg" + (obj.liked ? " is-active" : "");
    btnLeg.title = "加鸡腿";
    btnLeg.innerHTML = ICONS.leg;
    btnLeg.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "加鸡腿", isNativePage, reactionsEl, bar);
    });

    const btnDislike = document.createElement("button");
    btnDislike.type = "button";
    btnDislike.className = "nsc-hb-btn is-dislike" + (obj.disliked ? " is-active" : "");
    btnDislike.title = "反对";
    btnDislike.innerHTML = ICONS.dislike;
    btnDislike.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerReplyOrVote(obj, "反对", isNativePage, reactionsEl, bar);
    });

    if (!state.currentUser && typeof detectCurrentUser === "function") detectCurrentUser();
    const isMyPost = Boolean(
      state.currentUser &&
      state.opAuthor &&
      state.currentUser.trim().toLowerCase() === state.opAuthor.trim().toLowerCase() &&
      !isOpCard &&
      obj.floorId !== "0"
    );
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
      ${obj.pinned ? `<span class="nsc-pin-pill">${ICONS.pin}<span>置顶</span></span>` : ""}
      ${obj.timeText ? `<span title="${escHtml(obj.timeTitle)}">${escHtml(obj.timeText)}</span>` : ""}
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
    for (const bq of bubble.querySelectorAll("blockquote")) {
      if (bq.classList.contains("markdown-alert") || bq.querySelector(".markdown-alert")) continue;
      bq.title = "展开 / 收起引用";
      bq.addEventListener("click", (e) => {
        if (e.target && e.target.closest("a")) return;
        bq.classList.toggle("is-expanded");
      });
    }
    runBubbleEnhancers(bubble, { isThread: false, isOpCard, obj, floorColorMap: fMap });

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
        ti.dataset.page = String(ch.pageNum || obj.pageNum || 1);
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
        const chReactions = ti.querySelector(".nsc-reactions");
        renderReactionPills(chReactions, ch, isNativePage);
        const chBar = buildHoverBar(ch, isNativePage, chReactions, true);
        const chMeta = ti.querySelector(".nsc-thread-meta");
        if (chMeta) chMeta.appendChild(chBar);
        threadWrap.appendChild(ti);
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

  function buildQuoteSnippetForFloor(obj, actionTitle) {
    if (!obj) return "";
    if (actionTitle === "回复") {
      return `@${obj.author} #${obj.floorId} `;
    }
    const tpl = document.createElement("template");
    tpl.innerHTML = obj.bodyHtml || "";
    tpl.content.querySelectorAll("blockquote, script, style, .nsc-sd-card, .nsc-vote-card").forEach((n) => n.remove());

    const lines = [{ text: "", isCode: false, isPre: false }];
    const pushNewline = () => {
      lines.push({ text: "", isCode: false, isPre: false });
    };
    const ensureLineStart = () => {
      if (lines[lines.length - 1].text !== "") {
        pushNewline();
      }
    };
    const appendText = (str, isCode, isPre) => {
      const normalized = String(str || "").replace(/\r\n?/g, "\n");
      const parts = normalized.split("\n");
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) pushNewline();
        const cur = lines[lines.length - 1];
        if (isCode) cur.isCode = true;
        if (isPre) cur.isPre = true;
        cur.text += isCode ? parts[i] : parts[i].replace(/[ \t]+/g, " ");
      }
    };
    const walk = (node, inCode = false, inPre = false) => {
      if (!node) return;
      if (node.nodeType === 3) {
        const val = node.nodeValue || "";
        if (inCode || inPre) {
          appendText(val, inCode, inPre);
        } else {
          appendText(val.replace(/[\r\n]+/g, " "), false, false);
        }
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (tag === "br") {
        pushNewline();
        return;
      }
      if (tag === "hr") {
        ensureLineStart();
        appendText("---", false, false);
        pushNewline();
        return;
      }
      if (tag === "pre") {
        ensureLineStart();
        const preClone = node.cloneNode(true);
        preClone.querySelectorAll(".nsc-copy-code-btn").forEach((b) => b.remove());
        const codeText = (preClone.textContent || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        if (codeText) {
          appendText(codeText, true, true);
          pushNewline();
        }
        return;
      }
      if (tag === "code") {
        appendText(node.textContent || "", true, inPre);
        return;
      }
      if (tag === "p" || /^h[1-6]$/.test(tag)) {
        ensureLineStart();
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        ensureLineStart();
        pushNewline();
        return;
      }
      if (tag === "div" || tag === "li" || tag === "tr") {
        ensureLineStart();
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        ensureLineStart();
        return;
      }
      if (tag === "td" || tag === "th") {
        for (const ch of node.childNodes) walk(ch, inCode, inPre);
        appendText(" ", false, false);
        return;
      }
      for (const ch of node.childNodes) walk(ch, inCode, inPre);
    };

    for (const ch of tpl.content.childNodes) walk(ch, false, false);

    const cleanedLines = [];
    let blankRun = 0;
    for (const ln of lines) {
      const txt = ln.isPre
        ? ln.text.replace(/[ \t]+$/, "")
        : (ln.isCode ? ln.text.trim() : ln.text.replace(/[ \t]+/g, " ").trim());
      if (!txt) {
        if (cleanedLines.length === 0) continue;
        blankRun++;
        if (blankRun <= 1) cleanedLines.push("");
      } else {
        blankRun = 0;
        cleanedLines.push(txt);
      }
    }
    while (cleanedLines.length > 0 && cleanedLines[cleanedLines.length - 1] === "") {
      cleanedLines.pop();
    }

    const rawText = cleanedLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const excerpt = rawText.length > 2000 ? `${rawText.slice(0, 2000)}...` : rawText;
    if (!excerpt) return `> @${obj.author} #${obj.floorId}\n\n`;
    const quotedLines = excerpt.split("\n").map((ln) => `> ${ln}`).join("\n");
    return `> @${obj.author} #${obj.floorId}\n${quotedLines}\n\n`;
  }

  const _voteActionLock = typeof createActionLock === "function" ? createActionLock() : null;

  function showVoteTip(obj, reactionsEl, message) {
    const floor = obj.floorId !== undefined && document.getElementById(`nsc-floor-${obj.floorId}`);
    const target = floor?.querySelector(":scope > .nsc-msg-main > .nsc-msg-meta, :scope > .nsc-thread-body > .nsc-thread-meta") || reactionsEl;
    if (!target) return;
    let badge = target.querySelector(":scope > .nsc-vote-tip");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "nsc-vote-tip";
      badge.setAttribute("role", "status");
      target.appendChild(badge);
    }
    badge.textContent = message;
    clearTimeout(badge._nscHide);
    badge._nscHide = setTimeout(() => badge.remove(), 2400);
  }

  async function triggerReplyOrVote(obj, actionTitle, isNativePage, reactionsEl) {
    const selfTip = actionTitle === "点赞" || actionTitle === "加鸡腿" ? `不能给自己${actionTitle}` : "";
    const uid = String(state.currentUserId || "");
    if (selfTip && /^[1-9]\d*$/.test(uid) && uid === String(obj.uid)) {
      showVoteTip(obj, reactionsEl, selfTip);
      return;
    }

    const syncBarCnt = () => {
      if (reactionsEl) renderReactionPills(reactionsEl, obj, isNativePage, obj.floorId === "0");
      const floorNode = obj.floorId !== undefined ? document.getElementById(`nsc-floor-${obj.floorId}`) : null;
      if (floorNode) {
        const hoverLike = floorNode.querySelector('.nsc-hover-bar .nsc-hover-btn[data-act="like"]');
        const hoverLeg = floorNode.querySelector('.nsc-hover-bar .nsc-hover-btn[data-act="leg"]');
        const hoverDislike = floorNode.querySelector('.nsc-hover-bar .nsc-hover-btn[data-act="dislike"]');
        if (hoverLike) hoverLike.classList.toggle("is-voted", Boolean(obj.upvoted));
        if (hoverLeg) hoverLeg.classList.toggle("is-voted", Boolean(obj.liked));
        if (hoverDislike) hoverDislike.classList.toggle("is-voted", Boolean(obj.disliked));
      }
    };

    if (actionTitle === "引用" || actionTitle === "回复") {
      const msgsEl = document.getElementById("nsc-chat-messages");
      const prevScrollTop = msgsEl ? msgsEl.scrollTop : 0;
      syncComposerMode("post");
      const snippet = buildQuoteSnippetForFloor(obj, actionTitle);
      if (typeof insertTextToActiveComposer === "function" && insertTextToActiveComposer(snippet, { asLine: true })) {
        if (msgsEl) {
          msgsEl.scrollTop = prevScrollTop;
          requestAnimationFrame(() => {
            if (msgsEl.isConnected) msgsEl.scrollTop = prevScrollTop;
          });
        }
        return;
      }
    }

    if (isNativePage) {
      const nativeLi = (_nativeFloorMap && _nativeFloorMap.get(String(obj.floorId))) || document.querySelector(`#nsk-frame [id="${CSS.escape(String(obj.floorId))}"].content-item`);
      if (nativeLi) {
        const menuItems = Array.from(nativeLi.querySelectorAll(".comment-menu .menu-item"));
        const target = menuItems.find(
          (m) => (m.getAttribute("title") || "") === actionTitle || (m.textContent || "").includes(actionTitle)
        );
        if (target) {
          target.click();
          if (actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对") {
            setTimeout(() => {
              const likeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="点赞"]');
              const legMenu = nativeLi.querySelector('.comment-menu .menu-item[title="加鸡腿"]');
              const dislikeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="反对"]');
              const likeSpan = likeMenu && likeMenu.querySelector("span");
              const legSpan = legMenu && legMenu.querySelector("span");
              const dislikeSpan = dislikeMenu && dislikeMenu.querySelector("span");
              if (likeSpan) obj.likes = Number(likeSpan.textContent.trim()) || obj.likes;
              if (legSpan) obj.legs = Number(legSpan.textContent.trim()) || obj.legs;
              if (dislikeSpan) obj.dislikes = Number(dislikeSpan.textContent.trim()) || obj.dislikes;
              if (likeMenu && likeMenu.classList.contains("clicked")) obj.upvoted = true;
              if (legMenu && legMenu.classList.contains("clicked")) obj.liked = true;
              if (dislikeMenu && dislikeMenu.classList.contains("clicked")) obj.disliked = true;
              syncBarCnt();
            }, 350);
          }
          return;
        }
      }
    }

    if ((actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对") && obj.commentId) {
      if (actionTitle === "反对" && !window.confirm("反对需 2 个鸡腿。继续？")) {
        return;
      }
      const apiPath =
        actionTitle === "点赞"
          ? "/api/statistics/upvote"
          : actionTitle === "加鸡腿"
            ? "/api/statistics/like"
            : "/api/statistics/dislike";
      const lockKey = `${obj.commentId}:${actionTitle}`;
      const runVote = async () => {
        try {
          const resJson = await apiPostJson(apiPath, { commentId: Number(obj.commentId), action: "add" }, { timeoutMs: 12000 });
          if (actionTitle === "点赞") {
            obj.upvoted = true;
            obj.likes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.likes + 1;
          } else if (actionTitle === "加鸡腿") {
            obj.liked = true;
            obj.legs = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.legs + 1;
          } else {
            obj.disliked = true;
            obj.dislikes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.dislikes + 1;
          }
          syncBarCnt();
        } catch (err) {
          const msg = err?.message?.trim() || "操作失败";
          const reason = msg.replace(/^(?:操作|点赞|加鸡腿)失败\s*[:：]\s*/, "");
          const isSelfReason = /^(?:不能|无法|不允许)(?:给自己的(?:评论|帖子)(?:点赞|加鸡腿)|给自己(?:点赞|加鸡腿)|(?:点赞|加鸡腿)自己的(?:评论|帖子))[。！!]*$/.test(reason);
          showVoteTip(obj, reactionsEl, selfTip && isSelfReason ? selfTip : reason || "操作失败");
        }
      };
      if (_voteActionLock) await _voteActionLock.run(lockKey, runVote);
      else await runVote();
      return;
    }

    if (state.currentPostUrl) {
      location.href = `${state.currentPostUrl}#${obj.floorId}`;
    }
  }

  function applyMessageFilters() {
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;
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
  }

  registerBubbleEnhancer({ id: "floor-ref", priority: 20, preview: true, run: linkifyFloorReferences });
