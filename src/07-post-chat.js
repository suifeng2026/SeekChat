  function preparePostedCommentRefresh(room, content, uid, current) {
    // 不假设提交响应含楼层 ID；读回不能明确识别新回复时，回到引用楼层。
    const normCompact = (s) => String(s || "").replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").trim();
    const refAt = content.match(/(?:^|\n)(?:>[ \t]*)?@[^\n]+?[ \t]+#(\d+)(?=\s|[,，。！？!?:：;；]|$)/)?.[1];
    const refDirect = !refAt ? content.match(/^(?:>[ \t]*)?(?:#(\d+)|(\d+)#)(?=\s|[,，。！？!?:：;；]|$)/)?.slice(1).find(Boolean) : undefined;
    const ref = refAt || refDirect;
    const existingList = getRoomThreadComments(room);
    const knownFloors = new Set(existingList.map((c) => String(c.floorId)));
    let maxKnownFloor = 0;
    for (const f of knownFloors) {
      const n = Number(f);
      if (Number.isFinite(n) && n > maxKnownFloor) maxKnownFloor = n;
    }
    const plainReply = /^@[^\n]+?[ \t]+#\d+[ \t]+[^\n`*_~<>&\[\]\\]+$/.test(content);
    const normContent = normCompact(content);
    const firstTail = getRoomTotalPages(room);
    const startedAt = Date.now();
    const minCreatedAt = Math.floor((startedAt - 60000) / 1000) * 1000;
    const submittedFrom = _activeJumpTarget;
    const canRefresh = () => current() && submittedFrom === _activeJumpTarget;
    const matches = new Map();
    const unthreadedMatches = new Map();
    const scrollMsgsToBottom = () => {
      const doScroll = () => {
        if (!canRefresh()) return;
        const msgsEl = document.getElementById("nsc-chat-messages");
        if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
      };
      doScroll();
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(doScroll);
      if (typeof setTimeout === "function") setTimeout(doScroll, 180);
    };
    const fetchPage = async (page) => {
      const doc = await fetchPostPageDoc(`/post-${room.pid}-${page}`, { cache: "no-store" });
      if (!canRefresh()) return null;
      // 登录页不代表刷新成功。
      if (!doc.querySelector(".nsk-post .content-item")) throw new Error("帖子刷新无效");
      const effUid = String(uid || state.currentUserId || "").trim();
      const hasUid = /^[1-9]\d*$/.test(effUid);
      const effUser = String(state.currentUser || "").trim().toLowerCase();
      if (hasUid || effUser) {
        const meta = extractPostMetaFromTempScript(doc);
        for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
          if (!/^[1-9]\d*$/.test(el.id) || knownFloors.has(el.id)) continue;
          const time = el.querySelector(".date-created time");
          const createdAt = parseFlexibleDate(time?.getAttribute("datetime") || time?.getAttribute("title"));
          const floorNum = Number(el.id);
          if (Number.isFinite(createdAt) && createdAt > 0) {
            if (createdAt < minCreatedAt) continue;
          } else if (!(floorNum > maxKnownFloor)) {
            continue;
          }
          const md = meta.get(el.id)?.rawMarkdown;
          let contentMatched = true;
          if (md) {
            contentMatched = normCompact(md) === normContent;
          } else if (ref && plainReply) {
            const p = el.querySelector("article.post-content > p:only-child");
            const hasSticker = Boolean(p && p.querySelector && p.querySelector("img"));
            if (!p) {
              contentMatched = false;
            } else if (!hasSticker) {
              if (p.querySelector && p.querySelector(":not(a)")) {
                contentMatched = false;
              } else {
                contentMatched = normCompact(p.textContent) === normContent;
              }
            }
          }
          if (ref && !contentMatched) continue;
          const obj = extractCommentObject(el, false, page, meta);
          const authorOk = hasUid
            ? obj.uid === effUid
            : (effUser && String(obj.author || "").trim().toLowerCase() === effUser);
          if (!authorOk) continue;
          if (ref) {
            if (obj.replyToFloor === ref) matches.set(obj.floorId, obj);
          } else if (contentMatched) {
            unthreadedMatches.set(obj.floorId, obj);
          }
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
        const retryDelays = [360, 750];
        for (const delayMs of retryDelays) {
          const needRetry = ref
            ? matches.size === 0
            : (added === 0 && unthreadedMatches.size === 0 && state.loadedPages.has(tail));
          if (!needRetry || typeof setTimeout !== "function") break;
          await new Promise((r) => setTimeout(r, delayMs));
          if (!canRefresh()) return;
          const prevTail = tail;
          const retryDoc = await fetchPage(prevTail);
          if (!retryDoc || !canRefresh()) return;
          const nextTail = Math.max(prevTail, ...parsePagesFromDoc(retryDoc, room.pid).map((p) => p.num));
          const nextTailDoc = nextTail === prevTail ? retryDoc : await fetchPage(nextTail);
          if (!nextTailDoc || !canRefresh()) return;
          added += Number(appendRoomCommentsIncrementally(room, retryDoc, prevTail)) || 0;
          if (nextTail !== prevTail) added += Number(appendRoomCommentsIncrementally(room, nextTailDoc, nextTail)) || 0;
          tail = nextTail;
          tailDoc = nextTailDoc;
        }
        if (!ref) {
          if (added > 0 && typeof saveCurrentRoomToCache === "function") saveCurrentRoomToCache();
          const newSelfFloor = unthreadedMatches.size === 1 ? unthreadedMatches.values().next().value : null;
          if (!state.loadedPages.has(tail)) {
            await navigateToRoomPage(room, tail, { pageDoc: tailDoc, toBottom: true });
            if (newSelfFloor && canRefresh() && document.getElementById(`nsc-floor-${newSelfFloor.floorId}`)) {
              await jumpToFloor(newSelfFloor.floorId, { instant: true, current, expandThread: true });
            }
          } else if (current()) {
            if (newSelfFloor && await jumpToFloor(newSelfFloor.floorId, { instant: true, current, expandThread: true })) {
              return;
            }
            scrollMsgsToBottom();
          }
          return;
        }
      } catch (err) {
        refreshError = err;
      }
      if (ref && canRefresh()) {
        const match = !refreshError && matches.size === 1 ? matches.values().next().value : null;
        const parentInRoom = getRoomThreadComments(room).some((c) => String(c.floorId) === String(ref));
        if (match) {
          if (ref === "0") {
            if (!state.loadedPages.has(tail) && tailDoc) {
              await navigateToRoomPage(room, tail, { pageDoc: tailDoc, toBottom: true });
              if (canRefresh() && document.getElementById(`nsc-floor-${match.floorId}`)) {
                await jumpToFloor(match.floorId, { instant: true, current, expandThread: true });
              }
              return;
            }
            if (typeof saveCurrentRoomToCache === "function") saveCurrentRoomToCache();
            if (await jumpToFloor(match.floorId, { instant: true, current, expandThread: true })) return;
          } else if (parentInRoom) {
            // A verified remote reply can appear in its thread without claiming its page is loaded.
            if (!room.flatComments.some((c) => c.floorId === match.floorId)) {
              room.threadReplyCache ??= new Map();
              match.isOp ||= Boolean(state.opAuthor && match.author === state.opAuthor);
              room.threadReplyCache.set(match.floorId, match);
              renderChatRoom(room, true);
            }
            if (typeof saveCurrentRoomToCache === "function") saveCurrentRoomToCache();
            if (await jumpToFloor(match.floorId, { instant: true, current, expandThread: true })) return;
          } else {
            // 父楼位于未加载远页：若新回复就在当前已加载页，直接跳转并高亮新回复；否则跳到父楼后挂载缓存
            if (room.flatComments.some((c) => c.floorId === match.floorId)) {
              if (typeof saveCurrentRoomToCache === "function") saveCurrentRoomToCache();
              if (await jumpToFloor(match.floorId, { instant: true, current, expandThread: true })) return;
            }
            if (await jumpToFloor(ref, { instant: true, current, expandThread: true })) {
              const activeRoom = state.currentRoom;
              if (activeRoom && String(activeRoom.pid) === String(room.pid) && !activeRoom.flatComments.some((c) => c.floorId === match.floorId)) {
                activeRoom.threadReplyCache ??= new Map();
                match.isOp ||= Boolean(state.opAuthor && match.author === state.opAuthor);
                activeRoom.threadReplyCache.set(match.floorId, match);
                renderChatRoom(activeRoom, true);
                if (typeof saveCurrentRoomToCache === "function") saveCurrentRoomToCache();
                await jumpToFloor(match.floorId, { instant: true, current, expandThread: true });
              }
              return;
            }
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

  function mergePostPageComments(room, doc, pageNum, outAdded = null, opts = {}) {
    if (!room || !doc) return 0;
    room._lastMergeUpdated = 0;
    const tempMetaMap = extractPostMetaFromTempScript(doc);
    if (pageNum === 1 && !room.opObj) {
      const opNode = doc.querySelector(".nsk-post .content-item");
      if (opNode) {
        room.opObj = extractCommentObject(opNode, true, 1, tempMetaMap);
        state.opAuthor = room.opObj.author;
      }
    }
    const updateExisting = Boolean(opts && opts.updateExisting);
    const byFloor = new Map(room.flatComments.map((c) => [c.floorId, c]));
    let added = 0;
    let updated = 0;
    for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && byFloor.has(obj.floorId)) {
        if (updateExisting) {
          const cur = byFloor.get(obj.floorId);
          const changed =
            cur.likes !== obj.likes ||
            cur.legs !== obj.legs ||
            cur.dislikes !== obj.dislikes ||
            Boolean(cur.pinned) !== Boolean(obj.pinned) ||
            cur.editedTimeText !== obj.editedTimeText ||
            cur.bodyHtml !== obj.bodyHtml;
          if (changed) {
            cur.likes = obj.likes;
            cur.legs = obj.legs;
            cur.dislikes = obj.dislikes;
            cur.upvoted = obj.upvoted;
            cur.liked = obj.liked;
            cur.disliked = obj.disliked;
            cur.pinned = obj.pinned;
            cur.editedTimeText = obj.editedTimeText;
            cur.editedTimeTitle = obj.editedTimeTitle;
            cur.bodyHtml = obj.bodyHtml;
            if (obj.rawMarkdown) cur.rawMarkdown = obj.rawMarkdown;
            updated++;
          }
        }
        continue;
      }
      if (obj.floorId) byFloor.set(obj.floorId, obj);
      if (state.opAuthor && obj.author === state.opAuthor) obj.isOp = true;
      room.flatComments.push(obj);
      room.threadReplyCache?.delete(obj.floorId);
      if (Array.isArray(outAdded)) outAdded.push(obj);
      added++;
    }
    room._lastMergeUpdated = updated;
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

  function appendRoomCommentsIncrementally(room, doc, pageNum, opts = {}) {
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
    const refreshExisting = Boolean(opts && opts.refreshExisting);
    const newObjs = [];
    const added = mergePostPageComments(room, doc, pageNum, newObjs, { updateExisting: refreshExisting });
    const updated = Number(room._lastMergeUpdated) || 0;
    if (added <= 0 && updated <= 0) {
      syncChatSubtitleStats(room);
      syncChatPagerUi(room);
      syncPageRailUi(room);
      return 0;
    }

    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl || !msgsEl.querySelector(".nsc-msg")) {
      renderChatRoom(room, true);
      return added;
    }

    if (updated > 0) {
      renderChatRoom(room, true);
      return added;
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(getRoomThreadComments(room));
    // 仅当置顶或 Top-5 Hot 提升列表实际发生变化时才全量重排，避免常规翻页退化为整页重绘
    const curPromotedSig = Array.from(msgsEl.querySelectorAll(".nsc-msg[data-promoted]"))
      .map((el) => `${el.dataset.promoted}:${el.dataset.floor}`)
      .join(",");
    const { pinnedRoots, hotRoots } = partitionPromotedRootComments(roots);
    const nextPromotedSig = [
      ...pinnedRoots.map((r) => `pinned:${r.floorId}`),
      ...hotRoots.map((r) => `hot:${r.floorId}`),
    ].join(",");
    if (curPromotedSig !== nextPromotedSig) {
      renderChatRoom(room, true);
      return added;
    }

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
          if (oldEl) {
            const nextEl = createMessageNode(parentRoot, false, room.isNativePage);
            if (oldEl.dataset && oldEl.dataset.promoted && nextEl && nextEl.dataset) {
              nextEl.dataset.promoted = oldEl.dataset.promoted;
            }
            oldEl.replaceWith(nextEl);
          }
        }
      }
    }

    syncChatSubtitleStats(room);
    const wfTip = document.getElementById("nsc-waterfall-status");
    if (wfTip) {
      const maxLoaded = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 1;
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层 · 点击刷新";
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
      const pager = document.createElement("div");
      pager.className = "nsc-chat-pager";
      pager.setAttribute("role", "navigation");
      pager.setAttribute("aria-label", "刷新帖子");
      const pb = document.createElement("button");
      pb.type = "button";
      pb.dataset.page = "1";
      pb.className = "nsc-pager-btn is-current is-loaded";
      pb.textContent = "1";
      pb.title = "点击刷新第 1 页最新回复";
      pb.setAttribute("aria-label", "刷新第 1 页最新回复");
      pb.addEventListener("click", () => navigateToRoomPage(room, 1, { refreshLoaded: true, toBottom: true }));
      pager.appendChild(pb);
      const lbl = document.createElement("span");
      lbl.className = "nsc-header-pager-lbl";
      lbl.textContent = "页:";
      wrapEl.innerHTML = "";
      wrapEl.appendChild(lbl);
      wrapEl.appendChild(pager);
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

    const mkNavBtn = (label, target, cls, disabled, title, navOpts = {}) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nsc-pager-btn ${cls}`;
      btn.textContent = label;
      btn.title = title;
      btn.disabled = Boolean(disabled);
      btn.addEventListener("click", () => navigateToRoomPage(room, target, navOpts));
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
      const shouldRefreshLoaded = isCurrent || pNum === totalPages;
      pb.className = "nsc-pager-btn" + (isCurrent ? " is-current" : "") + (isLoaded ? " is-loaded" : "");
      pb.textContent = String(pNum);
      const edgeHint = pNum === 1 ? "首页 · " : (pNum === totalPages ? "尾页 · " : "");
      pb.title = isCurrent
        ? `${edgeHint}刷新当前第 ${pNum} 页`
        : (isLoaded
            ? (pNum === totalPages ? `${edgeHint}刷新第 ${pNum} 页最新内容` : `${edgeHint}定位到第 ${pNum} 页`)
            : `${edgeHint}加载第 ${pNum} 页`);
      pb.addEventListener("click", () => navigateToRoomPage(room, pNum, {
        refreshLoaded: shouldRefreshLoaded,
        toBottom: pNum === totalPages,
      }));
      pager.appendChild(pb);
    }

    const nextTarget = Math.min(totalPages, curPage + 1);
    pager.appendChild(mkNavBtn(
      "›",
      nextTarget,
      "is-step",
      curPage >= totalPages,
      "下一页",
      nextTarget === totalPages ? { refreshLoaded: true, toBottom: true } : {}
    ));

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
    if (!room || state.activePmPeer) {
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
          const activeRoom = state.currentRoom || room;
          const activeTotal = getRoomTotalPages(activeRoom);
          const activeCur = Math.min(activeTotal, Math.max(1, activeRoom.currentPageNum || parsePageNumFromUrl(activeRoom.url) || 1));
          navigateToRoomPage(activeRoom, pNum, {
            refreshLoaded: pNum === activeCur || pNum === activeTotal,
            toBottom: pNum === activeTotal,
          });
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
          const activeRoom = state.currentRoom || room;
          const activeTotal = getRoomTotalPages(activeRoom);
          const activeCur = Math.min(activeTotal, Math.max(1, activeRoom.currentPageNum || parsePageNumFromUrl(activeRoom.url) || 1));
          navigateToRoomPage(activeRoom, scrubPage, {
            refreshLoaded: scrubPage === activeCur || scrubPage === activeTotal,
            toBottom: scrubPage === activeTotal,
          });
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
    const loadedArr = Array.from(state.loadedPages);
    const nodes = msgsEl.querySelectorAll(".nsc-page-divider[data-page], .nsc-msg[data-page]:not(.is-hidden-filter):not([data-promoted])");
    if (msgsEl.scrollTop <= 12 && loadedArr.length > 0) {
      activePage = Math.min(...loadedArr);
    } else if (loadedArr.length > 0 && msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight <= 24) {
      activePage = Math.max(...loadedArr);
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

  async function navigateToRoomPage(room, targetPage, { pageDoc = null, toBottom = false, refreshLoaded = false } = {}) {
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
      const firstMsg = msgsEl.querySelector(`.nsc-msg[data-page="${escP}"]:not([data-promoted]), .nsc-thread-item[data-page="${escP}"]`);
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

    const pageObj = (room.pages || []).find((p) => p.num === target);
    const targetUrl = (pageObj && pageObj.href) || `/post-${room.pid}-${target}`;

    if (state.loadedPages.has(target)) {
      if (!refreshLoaded) {
        scrollToLoadedPage(target);
        return;
      }
      const refSeq = ++state.chatViewSeq;
      abortInFlightPageLoads();
      const crossCtrl = typeof AbortController === "function" ? new AbortController() : null;
      state._crossPageAbortCtrl = crossCtrl;
      const wfTip = document.getElementById("nsc-waterfall-status");
      if (wfTip) wfTip.textContent = `正在刷新第 ${target} 页最新内容...`;
      try {
        const doc = pageDoc || await fetchPostPageDoc(targetUrl, {
          cache: "no-store",
          ...(crossCtrl ? { signal: crossCtrl.signal } : {}),
        });
        if (refSeq !== state.chatViewSeq || (crossCtrl && crossCtrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
        const parsedPages = parsePagesFromDoc(doc, room.pid);
        for (const np of parsedPages) {
          if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
        }
        room.pages.sort((a, b) => a.num - b.num);
        const nextTotal = Math.max(totalPages, ...parsedPages.map((p) => p.num));
        const added = Number(appendRoomCommentsIncrementally(room, doc, target, { refreshExisting: true })) || 0;
        const updated = Number(room._lastMergeUpdated) || 0;
        if (target === totalPages && nextTotal > target) {
          await navigateToRoomPage(room, nextTotal, { toBottom: true, refreshLoaded: true });
          return;
        }
        const liveWfTip = document.getElementById("nsc-waterfall-status");
        if (liveWfTip) {
          liveWfTip.textContent = added > 0
            ? `已刷新 · 新增 ${added} 条回复`
            : (updated > 0 ? `已刷新 · 已同步 ${updated} 条改动` : "已是最新 · 点击再次刷新");
        }
        if (toBottom) {
          state._suppressWaterfallUntil = Date.now() + 900;
          room.currentPageNum = target;
          if (room === state.currentRoom && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
            syncBrowserUrl(`/post-${room.pid}-${target}`, { replace: true });
          }
          syncChatPagerUi(room);
          syncPageRailUi(room);
          if (typeof msgsEl.scrollTo === "function") msgsEl.scrollTo({ top: msgsEl.scrollHeight, behavior: "smooth" });
          else msgsEl.scrollTop = msgsEl.scrollHeight;
        } else {
          scrollToLoadedPage(target);
        }
        saveCurrentRoomToCache();
      } catch (err) {
        if (err && err.name === "AbortError") return;
        if (wfTip && refSeq === state.chatViewSeq) wfTip.textContent = `刷新第 ${target} 页失败，请重试`;
      } finally {
        if (state._crossPageAbortCtrl === crossCtrl) state._crossPageAbortCtrl = null;
      }
      return;
    }

    const maxLoaded = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 0;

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
        const fetchOpts = {
          ...(ctrl ? { signal: ctrl.signal } : {}),
          ...(toBottom || refreshLoaded ? { cache: "no-store" } : {}),
        };
        const doc = pageDoc || await fetchPostPageDoc(targetUrl, fetchOpts);
        if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
        appendRoomCommentsIncrementally(room, doc, target, { refreshExisting: refreshLoaded });
        completedSelf = true;
        if (toBottom) {
          ++state.chatViewSeq;
          state._suppressWaterfallUntil = Date.now() + 900;
          room.currentPageNum = target;
          if (room === state.currentRoom && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
            syncBrowserUrl(`/post-${room.pid}-${target}`, { replace: true });
          }
          syncChatPagerUi(room);
          syncPageRailUi(room);
          if (typeof msgsEl.scrollTo === "function") msgsEl.scrollTo({ top: msgsEl.scrollHeight, behavior: "smooth" });
          else msgsEl.scrollTop = msgsEl.scrollHeight;
        } else {
          scrollToLoadedPage(target);
        }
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
      const fetchOpts = {
        ...(crossCtrl ? { signal: crossCtrl.signal } : {}),
        ...(toBottom || refreshLoaded ? { cache: "no-store" } : {}),
      };
      const doc = pageDoc || await fetchPostPageDoc(targetUrl, fetchOpts);
      if (navSeq !== state.chatViewSeq || (crossCtrl && crossCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== room.pid) return;
      msgsEl.classList.remove("is-switching");
      renderPostDocument(
        doc,
        targetUrl,
        room.isNativePage,
        { title: room.title, category: room.catName, author: state.opAuthor },
        { bumpSeq: false, preservePages: preservedPages }
      );
      if (state.currentRoom && String(state.currentRoom.pid) === String(room.pid) && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
        syncBrowserUrl(`/post-${room.pid}-${target}`, { replace: true });
      }
      if (toBottom) {
        state._suppressWaterfallUntil = Date.now() + 900;
        msgsEl.scrollTop = msgsEl.scrollHeight;
      }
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
      state.signatureCache = {};
    });
  }
  if (typeof registerAuthLoginHook === "function") {
    registerAuthLoginHook("post-chat", () => {
      if (state.currentRoom && !state.activePmPeer) {
        renderChatRoom(state.currentRoom, true);
      }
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
      if (cached.room.title && typeof document !== "undefined") {
        try { document.title = `${cached.room.title} - NodeSeek`; } catch (_) {}
      }
      if (msgsEl) msgsEl.scrollTop = cached.scrollTop || 0;
      if (Date.now() - cached.ts > 20000) {
        const lastPage = getRoomTotalPages(cached.room);
        fetchPostPageDoc(`/post-${pid}-${lastPage}`, { cache: "no-store" }).then((pDoc) => {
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

  function extractEditedTimeFromMeta(meta, tempMeta, createdMs, primaryTimeEl = null) {
    const empty = { text: "", title: "" };
    const safeGetTime = (el) => {
      if (!el || typeof el.getAttribute !== "function") return empty;
      if (typeof getTimeFromEl === "function") return getTimeFromEl(el) || empty;
      return empty;
    };
    const safeFormatChinese = (raw, dt = "", title = "") => {
      const s = String(raw || "").trim();
      if (!s && !dt && !title) return "";
      if (typeof formatChineseTime === "function") return formatChineseTime(s, dt, title) || "";
      return s;
    };

    if (meta && typeof meta.querySelector === "function") {
      const explicitTime = meta.querySelector(".date-edited time, .date-updated time, .edit-time time, .edited-time time");
      if (explicitTime) {
        const res = safeGetTime(explicitTime);
        if (res.text) return { text: res.text, title: res.title || res.text };
      }
      const explicitWrap = meta.querySelector(".date-edited, .date-updated, .edit-time, .edited-time");
      if (explicitWrap) {
        const innerTime = typeof explicitWrap.querySelector === "function" ? explicitWrap.querySelector("time") : null;
        if (innerTime) {
          const res = safeGetTime(innerTime);
          if (res.text) return { text: res.text, title: res.title || res.text };
        }
        const stripped = String(explicitWrap.textContent || "")
          .replace(/^(?:最后)?(?:编辑于|修改于|edited(?:\s+at|\s+on)?)\s*[:：]?\s*/i, "")
          .trim();
        const wrapTitle = typeof explicitWrap.getAttribute === "function" ? (explicitWrap.getAttribute("title") || "") : "";
        const wrapDt = typeof explicitWrap.getAttribute === "function" ? (explicitWrap.getAttribute("datetime") || "") : "";
        if (stripped || wrapDt || wrapTitle) {
          const text = safeFormatChinese(stripped, wrapDt, wrapTitle);
          if (text) return { text, title: wrapTitle || stripped || text };
        }
      }
    }

    if (meta && typeof meta.querySelectorAll === "function") {
      const createdTimeEl = primaryTimeEl || (typeof meta.querySelector === "function" ? meta.querySelector(".date-created time") : null);
      const timeNodes = meta.querySelectorAll("time") || [];
      for (const t of timeNodes) {
        if (!t || typeof t.getAttribute !== "function") continue;
        if (t.tagName && t.tagName.toLowerCase() !== "time") continue;
        if (createdTimeEl && t === createdTimeEl) continue;
        const inCreated = typeof t.closest === "function" && Boolean(t.closest(".date-created"));
        if (inCreated && !createdTimeEl) continue;
        const res = safeGetTime(t);
        if (res.text) return { text: res.text, title: res.title || res.text };
      }

      const spanNodes = meta.querySelectorAll("span") || [];
      for (const sp of spanNodes) {
        if (!sp) continue;
        if (sp.tagName && sp.tagName.toLowerCase() !== "span") continue;
        const cls = String(sp.className || (typeof sp.getAttribute === "function" ? sp.getAttribute("class") : "") || "");
        if (/(?:^|\s)(?:author-name|nsk-badge|role-tag|date-created)(?:\s|$)/.test(cls)) continue;
        if (/(?:^|\s)(?:nsc|nsx)-|nsc-|nsx-/.test(cls)) continue;
        if (typeof sp.closest === "function" && sp.closest('.author-name, .nsk-badge, .role-tag, .date-created, [class*="nsc-"], [class*="nsx-"]')) continue;
        const rawTxt = String(sp.textContent || "").trim();
        if (!rawTxt) continue;
        const m = rawTxt.match(/^(?:最后)?(?:编辑于|修改于|edited(?:\s+at|\s+on)?)\s*[:：]?\s*(.+)$/i);
        if (m && m[1]) {
          const innerTime = typeof sp.querySelector === "function" ? sp.querySelector("time") : null;
          if (innerTime) {
            const res = safeGetTime(innerTime);
            if (res.text) return { text: res.text, title: res.title || res.text };
          }
          const innerVal = m[1].trim();
          const spTitle = typeof sp.getAttribute === "function" ? (sp.getAttribute("title") || "") : "";
          const spDt = typeof sp.getAttribute === "function" ? (sp.getAttribute("datetime") || "") : "";
          const text = safeFormatChinese(innerVal, spDt, spTitle);
          if (text) return { text, title: spTitle || innerVal };
        }
      }
    }

    if (tempMeta && tempMeta.editedAt) {
      const editMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(tempMeta.editedAt) : NaN;
      if (Number.isFinite(editMs) && editMs > 0 && (!createdMs || editMs - createdMs > 5000)) {
        const text = typeof formatRelativeFromMs === "function" ? formatRelativeFromMs(editMs) : "";
        if (text) {
          const title = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(editMs) : "";
          return { text, title };
        }
      }
    }

    return empty;
  }

  function extractCommentObject(el, isOpFloor = false, pageNum = 1, tempMetaMap = null) {
    const floorId = isOpFloor ? "0" : String(el.id || "").trim();
    const tempMeta = tempMetaMap ? tempMetaMap.get(floorId) : null;
    const commentId = String(el.getAttribute("data-comment-id") || (tempMeta && tempMeta.commentId) || "").trim();
    const meta = el && typeof el.querySelector === "function" ? el.querySelector(".nsk-content-meta-info") : null;
    const authorEl = meta && typeof meta.querySelector === "function" ? meta.querySelector(".author-name") : null;
    const author = authorEl ? authorEl.textContent.trim() : "匿名";
    const authorHref = authorEl ? authorEl.getAttribute("href") || "" : "";
    const uidMatch = authorHref.match(/\/space\/(\d+)/);
    const uid = uidMatch ? uidMatch[1] : "";

    const avatarImg = meta && typeof meta.querySelector === "function" ? meta.querySelector(".avatar-wrapper img") : null;
    const avatar = avatarImg ? avatarImg.getAttribute("src") : uid ? `/avatar/${uid}.png` : "";

    let level = "";
    if (uid && state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid]) {
      const uc = state.userCache[uid];
      level = uc.days && uc.days !== "--" ? `${uc.level} · ${uc.days}` : uc.level;
    }

    const hasOpBadge = meta && typeof meta.querySelectorAll === "function"
      ? Array.from(meta.querySelectorAll(".nsk-badge, .role-tag, span")).some((s) => s.textContent.trim() === "楼主")
      : false;

    const badgeNodes = meta && typeof meta.querySelectorAll === "function" ? meta.querySelectorAll(".nsk-badge, .role-tag") : [];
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
        const tone = /骗子|欺诈|老赖|封禁|永封|scammer|banned/i.test(text)
          ? "scammer"
          : /禁言|临时禁言|小黑屋|受限|muted|suspended/i.test(text)
            ? "muted"
            : /管理|版主|站长|超版|巡查|\badmin\b|\bmod(?:erator)?\b|\bstaff\b/i.test(text)
              ? "staff"
              : /中介|担保|\bmediator\b|\bagent\b|\bescrow\b/i.test(text)
                ? "mediator"
                : /\bdev\b|开发/i.test(text)
                  ? "dev"
                  : /认证|官方|商家|\bverified\b|\bofficial\b/i.test(text)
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

    const timeEl = meta && typeof meta.querySelector === "function" ? meta.querySelector(".date-created time") : null;
    const { text: timeText, title: timeTitle } = typeof getTimeFromEl === "function" ? getTimeFromEl(timeEl) : { text: "", title: "" };
    const createdRaw = timeEl && typeof timeEl.getAttribute === "function"
      ? (timeEl.getAttribute("datetime") || timeEl.getAttribute("title") || "")
      : "";
    const createdMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(createdRaw) : NaN;
    const { text: editedTimeText, title: editedTimeTitle } = extractEditedTimeFromMeta(
      meta,
      tempMeta,
      Number.isFinite(createdMs) ? createdMs : 0,
      timeEl
    );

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
      editedTimeText,
      editedTimeTitle,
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
      if (!prev || (!prev.cur && isCur) || (!prev.href && hrefMatch)) {
        byNum.set(num, {
          num,
          label: String(num),
          href: hrefMatch ? href : `/post-${pid}-${num}`,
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
    if ((!state.currentUser || !state.currentUserId) && typeof detectCurrentUser === "function") detectCurrentUser();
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
    const cfgData = typeof parseTempScriptConfig === "function" ? parseTempScriptConfig(doc) : null;
    const pd = cfgData && cfgData.postData;
    const pdAuthor = String((pd && (pd.author?.member_name || pd.member_name || pd.poster)) || "").trim();
    const pdUidRaw = pd && (pd.author?.member_id ?? pd.member_id ?? pd.uid);
    const pdUid = pdUidRaw !== undefined && pdUidRaw !== null && /^[1-9]\d*$/.test(String(pdUidRaw).trim()) ? String(pdUidRaw).trim() : "";

    const opNode = doc.querySelector(".nsk-post .content-item");
    const opObj = opNode ? extractCommentObject(opNode, true, 1, tempMetaMap) : null;
    let opAuthor = "";
    let opUid = pdUid;
    if (opObj) {
      opAuthor = opObj.author;
      if (opObj.uid) opUid = opObj.uid;
    } else if (pdAuthor) {
      opAuthor = pdAuthor;
    } else if (itemHint && itemHint.author && itemHint.author !== "我") {
      opAuthor = itemHint.author;
    }
    state.opAuthor = opAuthor;

    const allCommentEls = Array.from(doc.querySelectorAll("ul.comments li.content-item"));
    const flatComments = [];
    const seenFloors = new Set();
    for (const el of allCommentEls) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && seenFloors.has(obj.floorId)) continue;
      if (obj.floorId) seenFloors.add(obj.floorId);
      if (!state.opAuthor && obj.isOp) {
        state.opAuthor = obj.author;
        opAuthor = obj.author;
      }
      if (!opUid && obj.isOp && obj.uid) opUid = obj.uid;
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
    if (typeof updateTopicListSelection === "function") {
      updateTopicListSelection(pid);
    }
    if (title && typeof document !== "undefined") {
      try { document.title = `${title} - NodeSeek`; } catch (_) {}
    }

    const rank = typeof extractPostRankFromDoc === "function" ? extractPostRankFromDoc(doc) : 0;
    state.currentRoom = { pid, url, title, catName, pages, opObj, opAuthor, opUid, flatComments, isNativePage, currentPageNum: pageNum, rank };
    renderChatRoom(state.currentRoom);
    if ((!state.currentUser || !state.currentUserId) && typeof ensureCurrentUserId === "function") {
      ensureCurrentUserId().then((resolved) => {
        if (resolved && state.currentRoom && !state.activePmPeer && String(state.currentRoom.pid) === String(pid)) {
          renderChatRoom(state.currentRoom, true);
        }
      });
    }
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
      if (!c.pinned && c.replyToFloor && c.replyToFloor !== "0" && byFloor.has(c.replyToFloor)) {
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

  const MAX_HOT_COMMENTS = 5;
  function partitionPromotedRootComments(roots) {
    const list = Array.isArray(roots) ? roots : [];
    const pinnedRoots = [];
    const hotCandidates = [];
    for (const r of list) {
      if (!r) continue;
      r._isHot = false;
      if (r.pinned) {
        pinnedRoots.push(r);
      } else {
        const hotScore = (Number(r.likes) || 0) + (Number(r.legs) || 0);
        if (hotScore > 0) hotCandidates.push({ root: r, score: hotScore, legs: Number(r.legs) || 0, floorNum: Number(r.floorId) || 0 });
      }
    }
    hotCandidates.sort((a, b) => (b.score - a.score) || (b.legs - a.legs) || (a.floorNum - b.floorNum));
    const hotRoots = hotCandidates.slice(0, MAX_HOT_COMMENTS).map((x) => {
      x.root._isHot = true;
      return x.root;
    });
    const hotSet = new Set(hotRoots);
    const normalRoots = list.filter((r) => r && !r.pinned && !hotSet.has(r));
    return { pinnedRoots, hotRoots, normalRoots };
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
    const { pinnedRoots, hotRoots, normalRoots } = partitionPromotedRootComments(roots);
    const appendPromotedRoots = (items, kind) => {
      for (const r of items) {
        const node = createMessageNode(r, false, room.isNativePage);
        if (node && node.dataset) node.dataset.promoted = kind;
        msgsEl.appendChild(node);
      }
    };
    appendPromotedRoots(pinnedRoots, "pinned");
    appendPromotedRoots(hotRoots, "hot");
    let lastPageShown = room.opObj ? 1 : 0;
    for (const r of normalRoots) {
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
    msgsEl.appendChild(wfTip);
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
      if (state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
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
      const uc = state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) ? state.userCache[uid] : null;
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
      if (state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid] && Date.now() - state.userCache[uid].ts < 12 * 3600000) {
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

  function htmlToMarkdown(html, { forQuote = false } = {}) {
    if (!html) return "";
    const tpl = html && typeof html === "object" && html.content
      ? html
      : (() => {
          const t = document.createElement("template");
          t.innerHTML = String(html || "");
          return t;
        })();
    const childElementsOf = (el) => Array.from(
      el?.children || (el?.childNodes ? Array.from(el.childNodes).filter((c) => c && c.nodeType === 1) : [])
    );
    const getTextContent = (el) => {
      if (!el) return "";
      if (typeof el.textContent === "string") return el.textContent;
      if (el.nodeType === 3) return String(el.nodeValue !== undefined && el.nodeValue !== null ? el.nodeValue : "");
      return Array.from(el.childNodes || []).map(getTextContent).join("");
    };
    const collectByTag = (root, tagNames) => {
      if (root && typeof root.querySelectorAll === "function") {
        return Array.from(root.querySelectorAll(tagNames.join(",")));
      }
      const want = new Set(tagNames.map((t) => t.toLowerCase()));
      const res = [];
      const visit = (cur) => {
        for (const ch of childElementsOf(cur)) {
          const t = (ch.tagName || "").toLowerCase();
          if (want.has(t)) res.push(ch);
          visit(ch);
        }
      };
      visit(root);
      return res;
    };
    const isSafeFallbackUrl = (raw) => {
      const s = String(raw || "").replace(/[\r\n\t]+/g, "").trim();
      if (!s) return "";
      if (/^(?:javascript|data|vbscript|file|blob):/i.test(s)) return "";
      if (s.startsWith("//") || s.startsWith("/\\")) return "";
      return s;
    };
    const isBlockEl = (el) =>
      Boolean(
        el &&
          el.nodeType === 1 &&
          el.tagName &&
          /^(p|div|blockquote|pre|ul|ol|li|h[1-6]|hr|table|thead|tbody|tfoot|tr|details|figure|section|article)$/.test(
            el.tagName.toLowerCase()
          )
      );
    const getAlertType = (el) => {
      if (!el) return "";
      const cls = String(el.className || el.getAttribute?.("class") || "");
      if (!cls) return "";
      const m = cls.match(/\bmarkdown-alert-(note|tip|important|warning|caution)\b/i);
      return m ? m[1].toUpperCase() : "";
    };
    const walkChildren = (el, filterFn = null) => {
      const raw = Array.from(el?.childNodes || []);
      const list = filterFn ? raw.filter(filterFn) : raw;
      return list.map((ch, idx) => walk(ch, el, list[idx - 1] || null, list[idx + 1] || null)).join("");
    };
    const walk = (node, parentEl = null, prevSib = null, nextSib = null) => {
      if (!node) return "";
      if (node.nodeType === 3) {
        const rawVal = node.nodeValue !== undefined && node.nodeValue !== null ? node.nodeValue : (node.textContent || "");
        let val = String(rawVal).replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r\n?/g, "\n");
        const effParent = node.parentElement || parentEl;
        const parentTag = effParent && effParent.tagName ? effParent.tagName.toLowerCase() : "";
        if (
          /^(ul|ol|table|thead|tbody|tfoot|tr|blockquote|details)$/.test(parentTag) &&
          !/[^\s]/.test(val)
        ) {
          return "";
        }
        const prev = node.previousSibling || prevSib;
        const next = node.nextSibling || nextSib;
        const prevIsBreak = (prev && prev.nodeType === 1 && prev.tagName && prev.tagName.toLowerCase() === "br") || isBlockEl(prev);
        const nextIsBreak = (next && next.nodeType === 1 && next.tagName && next.tagName.toLowerCase() === "br") || isBlockEl(next);
        if (!/[^\s]/.test(val) && (prevIsBreak || nextIsBreak || !parentTag)) {
          return "";
        }
        if (prevIsBreak) val = val.replace(/^[ \t\n]+/, "");
        if (nextIsBreak) val = val.replace(/[ \t\n]+$/, "");
        return val;
      }
      if (node.nodeType !== 1 || !node.tagName) return "";
      const tag = node.tagName.toLowerCase();
      if (tag === "br") return "\n";
      if (tag === "hr") return "\n---\n\n";
      if (tag === "input") {
        const tp = (node.getAttribute?.("type") || "").toLowerCase();
        if (tp === "checkbox") {
          const isChecked = typeof node.hasAttribute === "function"
            ? node.hasAttribute("checked")
            : node.getAttribute?.("checked") !== null && node.getAttribute?.("checked") !== undefined;
          return isChecked ? "[x] " : "[ ] ";
        }
        return "";
      }
      if (tag === "img") {
        const src = (node.getAttribute?.("src") || "").trim();
        const alt = (node.getAttribute?.("alt") || "").replace(/[\r\n]+/g, " ").trim();
        const stickerMatch = src.match(/\/static\/image\/sticker\/([a-z]+)\/([0-9]+)\./i);
        if (stickerMatch) return `:${stickerMatch[1]}${stickerMatch[2]}:`;
        if (node.classList?.contains("sticker") && /^:[a-z0-9_+-]+:$/i.test(alt)) return alt;
        const safeImgSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (safeImgSrc) return `![${alt}](${safeImgSrc})`;
        if (forQuote) return alt && alt.toLowerCase() !== "image" ? `[图片: ${alt}]` : "[图片]";
        return "";
      }
      if (tag === "iframe") {
        const src = (node.getAttribute?.("src") || "").trim();
        const safeSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (!safeSrc) return "";
        return forQuote ? `\n[内嵌视频](${safeSrc})\n\n` : `\n<iframe src="${safeSrc}" allowfullscreen></iframe>\n\n`;
      }
      if (tag === "video") {
        const sourceEl = typeof node.querySelector === "function"
          ? node.querySelector("source")
          : childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "source");
        const src = (node.getAttribute?.("src") || sourceEl?.getAttribute?.("src") || "").trim();
        const safeSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (!safeSrc) return "";
        return forQuote ? `\n[视频](${safeSrc})\n\n` : `\n<video src="${safeSrc}" controls></video>\n\n`;
      }
      if (tag === "pre") {
        let codeEl = null;
        let preClass = node.className || "";
        let rawCode = "";
        if (typeof node.cloneNode === "function") {
          const preClone = node.cloneNode(true);
          preClone.querySelectorAll?.(".nsc-copy-code-btn").forEach((b) => b.remove());
          preClone.querySelectorAll?.("[data-ansicode]").forEach((sp) => {
            const ch = Number(sp.getAttribute("data-ansicode"));
            sp.replaceWith(document.createTextNode(Number.isFinite(ch) ? String.fromCharCode(ch) : ""));
          });
          preClone.querySelectorAll?.("br").forEach((br) => br.replaceWith(document.createTextNode("\n")));
          codeEl = preClone.querySelector?.("code") || childElementsOf(preClone).find((c) => c.tagName && c.tagName.toLowerCase() === "code");
          preClass = preClone.className || "";
          rawCode = getTextContent(preClone);
        } else {
          codeEl = childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "code");
          const extractPreText = (cur) => {
            if (!cur) return "";
            if (cur.nodeType === 3) {
              return String(cur.nodeValue !== undefined && cur.nodeValue !== null ? cur.nodeValue : (cur.textContent || ""));
            }
            if (cur.nodeType !== 1) return "";
            const t = (cur.tagName || "").toLowerCase();
            if (t === "br") return "\n";
            if (cur.classList?.contains("nsc-copy-code-btn")) return "";
            const ansi = cur.getAttribute?.("data-ansicode");
            if (ansi !== null && ansi !== undefined && ansi !== "") {
              const ch = Number(ansi);
              return Number.isFinite(ch) ? String.fromCharCode(ch) : "";
            }
            if (cur.childNodes && cur.childNodes.length > 0) {
              return Array.from(cur.childNodes).map(extractPreText).join("");
            }
            return typeof cur.textContent === "string" ? cur.textContent : "";
          };
          rawCode = extractPreText(node);
        }
        const cls = `${(codeEl && (codeEl.className || codeEl.getAttribute?.("class"))) || ""} ${preClass || node.getAttribute?.("class") || ""}`;
        const langMatch = cls.match(/(?:^|\s)language-([a-z0-9_+-]+)/i);
        const lang = langMatch ? langMatch[1] : "";
        const code = rawCode.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        let fence = "```";
        while (code.includes(fence)) fence += "`";
        return `\n${fence}${lang}\n${code}\n${fence}\n\n`;
      }
      if (tag === "code") {
        const effParent = node.parentElement || parentEl;
        if (effParent && effParent.tagName && effParent.tagName.toLowerCase() === "pre") return getTextContent(node);
        const codeTxt = getTextContent(node).replace(/[\r\n]+/g, " ");
        if (!codeTxt.includes("`")) return `\`${codeTxt}\``;
        let ticks = "``";
        while (codeTxt.includes(ticks)) ticks += "`";
        const pad = codeTxt.startsWith("`") || codeTxt.endsWith("`") ? " " : "";
        return `${ticks}${pad}${codeTxt}${pad}${ticks}`;
      }
      if (tag === "a") {
        if (node.classList?.contains("nsc-decoded-email")) {
          return getTextContent(node).trim();
        }
        let href = (node.getAttribute?.("href") || "").trim();
        if (typeof parseJumpTargetUrl === "function") {
          const jumpInfo = parseJumpTargetUrl(href);
          if (jumpInfo && jumpInfo.targetUrl) href = jumpInfo.targetUrl;
        }
        const cleanHref = href.replace(/[\r\n\t]+/g, "").trim();
        const safeHref = !cleanHref
          ? ""
          : (/^(?:mailto:|nsapp:\/\/)/i.test(cleanHref)
              ? cleanHref
              : (typeof safeUrl === "function" ? safeUrl(cleanHref, true) : isSafeFallbackUrl(cleanHref)));
        const childEls = childElementsOf(node);
        const onlyImg =
          childEls.length === 1 &&
          childEls[0].tagName &&
          childEls[0].tagName.toLowerCase() === "img" &&
          !getTextContent(node).trim();
        if (onlyImg) {
          const imgMd = walk(childEls[0], node);
          if (!imgMd) return "";
          if (!safeHref || safeHref.startsWith("#")) return imgMd;
          return `[${imgMd}](${safeHref})`;
        }
        const inner = walkChildren(node);
        const txt = inner.trim() || safeHref;
        if (/^nsapp:\/\//i.test(safeHref) && txt === safeHref) return safeHref;
        if (/^\/member\?t=/i.test(safeHref) && txt.startsWith("@")) return txt;
        if (!safeHref || safeHref.startsWith("#")) return txt;
        return `[${txt}](${safeHref})`;
      }
      if (tag === "table") {
        const rowEls = collectByTag(node, ["tr"]);
        if (rowEls.length === 0) return "";
        const getCellAlign = (cell) => {
          const al = (cell.getAttribute?.("align") || "").toLowerCase();
          if (al === "left" || al === "center" || al === "right") return al;
          const st = cell.getAttribute?.("style") || "";
          const m = st.match(/text-align\s*:\s*(left|center|right)/i);
          return m ? m[1].toLowerCase() : "";
        };
        let headerAligns = [];
        const rows = rowEls
          .map((tr, rIdx) => {
            const cells = childElementsOf(tr).filter((c) => c.tagName && /^(th|td)$/i.test(c.tagName));
            if (rIdx === 0) headerAligns = cells.map(getCellAlign);
            return cells.map((cell) =>
              walkChildren(cell).replace(/\s*\n+\s*/g, "<br>").replace(/^(?:<br>)+|(?:<br>)+$/g, "").trim().replace(/\|/g, "\\|")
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
      if (tag === "div" && node.classList?.contains("nsk-magic-tabs")) {
        const directEls = childElementsOf(node);
        const titles = typeof node.querySelectorAll === "function"
          ? Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-title"))
          : directEls.filter((c) => c.classList?.contains("nsk-magic-tab-title"));
        const bodies = typeof node.querySelectorAll === "function"
          ? Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-body"))
          : directEls.filter((c) => c.classList?.contains("nsk-magic-tab-body"));
        if (titles.length > 0 && bodies.length > 0) {
          const blocks = [];
          const count = Math.max(titles.length, bodies.length);
          for (let i = 0; i < count; i++) {
            const tTxt = titles[i] ? getTextContent(titles[i]).replace(/[\r\n]+/g, " ").trim() : `Tab ${i + 1}`;
            const bMd = bodies[i] ? walkChildren(bodies[i]).trim() : "";
            blocks.push(`::: tab-item ${tTxt}\n${bMd}\n:::`);
          }
          return `\n:::: tabs\n${blocks.join("\n")}\n::::\n\n`;
        }
      }
      if (tag === "details") {
        const sumEl = childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "summary");
        const sumTxt = sumEl ? walkChildren(sumEl).trim() : "点击展开";
        const bodyMd = walkChildren(node, (c) => c !== sumEl).trim();
        const isOpen = typeof node.hasAttribute === "function"
          ? node.hasAttribute("open")
          : node.getAttribute?.("open") !== null && node.getAttribute?.("open") !== undefined;
        const openAttr = isOpen ? " open" : "";
        return `\n<details${openAttr}>\n<summary>${sumTxt}</summary>\n\n${bodyMd}\n\n</details>\n\n`;
      }
      if (tag === "summary") {
        return walkChildren(node).trim();
      }
      if (tag === "div" && getAlertType(node)) {
        const aType = getAlertType(node);
        const bodyMd = walkChildren(node, (c) => !(c.nodeType === 1 && c.classList?.contains("markdown-alert-title"))).trim();
        const lines = bodyMd ? bodyMd.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n") : "";
        return `\n> [!${aType}]${lines ? `\n${lines}` : ""}\n\n`;
      }
      const inner = walkChildren(node);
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
          const directAlert = childElementsOf(node).find((c) => getAlertType(c));
          if (directAlert) {
            aType = getAlertType(directAlert);
            bodySrcNode = directAlert;
          }
        }
        if (aType) {
          const bodyMd = walkChildren(bodySrcNode, (c) => !(c.nodeType === 1 && c.classList?.contains("markdown-alert-title"))).trim();
          const lines = bodyMd ? bodyMd.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n") : "";
          return `\n> [!${aType}]${lines ? `\n${lines}` : ""}\n\n`;
        }
        const trimmed = inner.trim();
        if (!trimmed) return "";
        const lines = trimmed.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n");
        return `\n${lines}\n\n`;
      }
      if (tag === "li") {
        const effParent = node.parentElement || parentEl;
        const parentTag = effParent && effParent.tagName ? effParent.tagName.toLowerCase() : "";
        let prefix = "- ";
        if (parentTag === "ol") {
          const siblings = childElementsOf(effParent).filter((c) => c.tagName && c.tagName.toLowerCase() === "li");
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

    const topNodes = Array.from(tpl.content.childNodes || []);
    const rawMd = topNodes.map((ch, idx) => walk(ch, null, topNodes[idx - 1] || null, topNodes[idx + 1] || null)).join("");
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
  let _editModalSeq = 0;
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
        _editModalSeq += 1;
        _editModalCtx = null;
        if (typeof NodeImage !== "undefined" && typeof NodeImage.detachEditCmGuard === "function") {
          NodeImage.detachEditCmGuard();
        }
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

      if (typeof initNodeImageUi === "function") initNodeImageUi(bd);
      if (editHost && typeof NodeImage !== "undefined" && typeof NodeImage.bindPasteAndDrop === "function") {
        NodeImage.bindPasteAndDrop(editHost, "edit", "#nsc-edit-status");
      }

      doSaveEdit = async () => {
        if (edSubmit.disabled || !_editModalCtx) return;
        const sessionSeq = _editModalSeq;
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
          const resp = await fetchWithTimeout(endpoint, {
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
          if (sessionSeq !== _editModalSeq) return;
          edStatus.textContent = "修改成功，正在刷新内容...";
          const targetPage = curIsTopic ? 1 : curObj.pageNum || 1;
          const pDoc = await fetchPostPageDoc(`/post-${curPid}-${targetPage}`, { cache: "no-store" });
          if (sessionSeq !== _editModalSeq) return;
          if (!state.activePmPeer && state.currentRoom && state.currentRoom.pid === curPid && state.currentPostId === curPid) {
            const tempMetaMap = extractPostMetaFromTempScript(pDoc);
            if (curIsTopic) {
              state.currentRoom.title = newTitle;
              const opEl = pDoc.querySelector(".nsk-post .content-item");
              if (opEl) {
                const updatedOp = extractCommentObject(opEl, true, 1, tempMetaMap);
                if (!updatedOp.rawMarkdown) updatedOp.rawMarkdown = newContent;
                if (!updatedOp.editedTimeText) {
                  updatedOp.editedTimeText = "刚刚";
                  updatedOp.editedTimeTitle = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(Date.now()) : "";
                }
                state.currentRoom.opObj = updatedOp;
              }
            } else {
              const updatedEl =
                (curObj.floorId ? pDoc.querySelector(`ul.comments li.content-item[id="${CSS.escape(String(curObj.floorId))}"]`) : null) ||
                (curObj.commentId ? pDoc.querySelector(`ul.comments li.content-item[data-comment-id="${CSS.escape(String(curObj.commentId))}"]`) : null);
              if (updatedEl) {
                const updatedObj = extractCommentObject(updatedEl, false, targetPage, tempMetaMap);
                if (!updatedObj.rawMarkdown) updatedObj.rawMarkdown = newContent;
                if (!updatedObj.editedTimeText) {
                  updatedObj.editedTimeText = "刚刚";
                  updatedObj.editedTimeTitle = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(Date.now()) : "";
                }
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
            saveCurrentRoomToCache();
          }
          if (sessionSeq === _editModalSeq) closeEdit();
        } catch (err) {
          if (sessionSeq === _editModalSeq) {
            edStatus.textContent = "保存失败: " + err.message;
          }
        } finally {
          if (sessionSeq === _editModalSeq) {
            edSubmit.disabled = false;
            edSubmit.textContent = "保存修改";
          }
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

    _editModalSeq += 1;
    _editModalCtx = { obj, isTopic, pid };
    const edSubmitBtn = bd.querySelector("#nsc-edit-submit");
    if (edSubmitBtn) {
      edSubmitBtn.disabled = false;
      edSubmitBtn.textContent = "保存修改";
    }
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
    if (typeof NodeImage !== "undefined" && typeof NodeImage.syncDots === "function") NodeImage.syncDots();
    bd.style.display = "flex";
    bd.classList.add("is-open");
    if (typeof NodeImage !== "undefined" && typeof NodeImage.attachEditCmGuard === "function") {
      NodeImage.attachEditCmGuard(bd);
    }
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
        renderChatRoom(room, true);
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
    tpl.content.querySelectorAll?.("blockquote, script, style, .nsc-sd-card, .nsc-vote-card").forEach((n) => n.remove());

    let rawText = htmlToMarkdown(tpl, { forQuote: true });
    if (!rawText && obj.rawMarkdown) {
      const mdLines = String(obj.rawMarkdown).replace(/\r\n?/g, "\n").split("\n");
      const kept = [];
      if (typeof scanMarkdownFences === "function") {
        scanMarkdownFences(mdLines, (ln, info) => {
          if (info.inFence || !/^\s*>/.test(ln)) kept.push(ln);
        });
      } else {
        for (const ln of mdLines) {
          if (!/^\s*>/.test(ln)) kept.push(ln);
        }
      }
      rawText = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    let excerpt = rawText;
    if (rawText.length > 2000) {
      const slice = rawText.slice(0, 2000);
      const fenceState = typeof scanMarkdownFences === "function" ? scanMarkdownFences(slice.split("\n")) : null;
      if (fenceState && fenceState.inFence) {
        const closingFence = (fenceState.fenceChar || "`").repeat(fenceState.fenceLen || 3);
        excerpt = `${slice.replace(/\s+$/, "")}\n${closingFence}\n...`;
      } else {
        excerpt = `${slice}...`;
      }
    }
    if (!excerpt) return `> @${obj.author} #${obj.floorId}\n\n`;
    const quotedLines = excerpt.split("\n").map((ln) => (ln ? `> ${ln}` : ">")).join("\n");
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
        const hoverLike = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="like"]');
        const hoverLeg = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="leg"]');
        const hoverDislike = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="dislike"]');
        if (hoverLike) hoverLike.classList.toggle("is-active", Boolean(obj.upvoted));
        if (hoverLeg) hoverLeg.classList.toggle("is-active", Boolean(obj.liked));
        if (hoverDislike) hoverDislike.classList.toggle("is-active", Boolean(obj.disliked));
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
          const isVote = actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对";
          if (!isVote) {
            target.click();
            return;
          }
          const askConfirm = (msg) => {
            if (typeof window !== "undefined" && typeof window.confirm === "function") return window.confirm(msg);
            if (typeof confirm === "function") return confirm(msg);
            return false;
          };
          if (actionTitle === "反对" && !askConfirm("反对评论会消耗 2 个鸡腿，确认继续吗？")) {
            return;
          }
          const nativeLockKey = `native:${obj.commentId || obj.floorId || ""}:${actionTitle}`;
          const runNativeVote = () => new Promise((resolve) => {
            target.click();
            setTimeout(() => {
              try {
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
              } finally {
                resolve();
              }
            }, 350);
          });
          if (_voteActionLock) await _voteActionLock.run(nativeLockKey, runNativeVote);
          else await runNativeVote();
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
