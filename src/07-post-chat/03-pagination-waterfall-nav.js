  const _postPageDocCache = new Map();
  const _postPageInFlight = new Map();
  const MAX_POST_PAGE_DOC_CACHE = 6;
  const POST_PAGE_DOC_TTL_MS = 30000;
  let _prefetchPageTimer = 0;
  let _floorFlashTimer = 0;
  let _floorFlashPulseTimer = 0;
  let _floorFlashRaf = 0;
  let _floorFlashEl = null;
  let _activeJumpProbeKey = "";
  let _activeJumpProbePromise = null;
  let _activeJumpProbeSeq = 0;
  let _jumpAttemptSeq = 0;
  let _fastJumpSeq = 0;

  function getPostPageCacheKey(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    const pid = typeof getPostIdFromPath === "function" ? getPostIdFromPath(raw) : "";
    const page = typeof parsePageNumFromUrl === "function" ? parsePageNumFromUrl(raw) : 1;
    if (pid && page > 0) return `${pid}:${page}`;
    return raw;
  }

  function cancelFloorFlashTimer() {
    if (_floorFlashPulseTimer && typeof clearTimeout === "function") clearTimeout(_floorFlashPulseTimer);
    if (_floorFlashTimer && typeof clearTimeout === "function") clearTimeout(_floorFlashTimer);
    if (_floorFlashRaf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(_floorFlashRaf);
    _floorFlashPulseTimer = 0;
    _floorFlashTimer = 0;
    _floorFlashRaf = 0;
    if (_floorFlashEl && _floorFlashEl.classList) {
      _floorFlashEl.classList.remove("nsc-flash");
    }
    _floorFlashEl = null;
  }

  function flashFloorElement(target, { replayAfterSmooth = false } = {}) {
    if (!target || !target.classList) return;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (msgsEl && msgsEl.classList) msgsEl.classList.remove("is-switching");
    const wasSameFlashing = _floorFlashEl === target && target.classList.contains("nsc-flash");
    cancelFloorFlashTimer();
    const applyFlash = () => {
      if (!target || !target.classList || target.isConnected === false || _floorFlashEl !== target) return;
      target.classList.add("nsc-flash");
    };
    _floorFlashEl = target;
    if (replayAfterSmooth && typeof setTimeout === "function") {
      _floorFlashPulseTimer = setTimeout(() => {
        _floorFlashPulseTimer = 0;
        applyFlash();
      }, 220);
    } else if (wasSameFlashing && typeof requestAnimationFrame === "function") {
      _floorFlashRaf = requestAnimationFrame(() => {
        _floorFlashRaf = 0;
        applyFlash();
      });
    } else {
      applyFlash();
    }
    if (typeof setTimeout === "function") {
      _floorFlashTimer = setTimeout(() => {
        _floorFlashTimer = 0;
        if (_floorFlashEl === target) {
          target.classList.remove("nsc-flash");
          _floorFlashEl = null;
        }
      }, replayAfterSmooth ? 1720 : 1550);
    }
  }

  function cancelPostPagePrefetches({ keepUrl = "" } = {}) {
    if (_prefetchPageTimer && typeof clearTimeout === "function") {
      clearTimeout(_prefetchPageTimer);
      _prefetchPageTimer = 0;
    }
    const keepKey = keepUrl ? getPostPageCacheKey(keepUrl) : "";
    for (const [key, entry] of Array.from(_postPageInFlight.entries())) {
      if (!entry || !entry.isPrefetch) continue;
      if (keepKey && key === keepKey) continue;
      _postPageInFlight.delete(key);
      if (entry.ctrl) {
        try { entry.ctrl.abort(); } catch (_) {}
      }
      if (state._prefetchPageAbortCtrl === entry.ctrl) state._prefetchPageAbortCtrl = null;
    }
    if (!keepKey && state._prefetchPageAbortCtrl) {
      try { state._prefetchPageAbortCtrl.abort(); } catch (_) {}
      state._prefetchPageAbortCtrl = null;
    }
  }

  function clearPostPagePrefetchCache(pid = "") {
    const pidStr = String(pid || "").trim();
    if (!pidStr) {
      cancelPostPagePrefetches();
      _postPageDocCache.clear();
      return;
    }
    const prefix = `${pidStr}:`;
    for (const key of Array.from(_postPageDocCache.keys())) {
      if (key.startsWith(prefix)) _postPageDocCache.delete(key);
    }
    for (const [key, entry] of Array.from(_postPageInFlight.entries())) {
      if (entry && entry.isPrefetch && key.startsWith(prefix)) {
        _postPageInFlight.delete(key);
        if (entry.ctrl) {
          try { entry.ctrl.abort(); } catch (_) {}
        }
        if (state._prefetchPageAbortCtrl === entry.ctrl) state._prefetchPageAbortCtrl = null;
      }
    }
  }

  function peekPrefetchedPostPageDoc(url) {
    const key = getPostPageCacheKey(url);
    if (!key) return null;
    const hit = _postPageDocCache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.ts > POST_PAGE_DOC_TTL_MS) {
      _postPageDocCache.delete(key);
      return null;
    }
    return hit.doc || null;
  }

  function putPrefetchedPostPageDoc(url, doc) {
    const key = getPostPageCacheKey(url);
    if (!key || !doc) return;
    if (_postPageDocCache.has(key)) _postPageDocCache.delete(key);
    _postPageDocCache.set(key, { doc, ts: Date.now() });
    while (_postPageDocCache.size > MAX_POST_PAGE_DOC_CACHE) {
      const oldestKey = _postPageDocCache.keys().next().value;
      if (oldestKey === undefined) break;
      _postPageDocCache.delete(oldestKey);
    }
  }

  function hasPrefetchedPostPage(room, dir = "next") {
    if (!room || !room.pid || !Array.isArray(room.pages) || room.pages.length <= 1 || state.loadedPages.size === 0) return false;
    const loadedArr = Array.from(state.loadedPages);
    let targetPage = 0;
    if (dir === "prev") {
      const minLoaded = Math.min(...loadedArr);
      if (minLoaded <= 1) return false;
      targetPage = minLoaded - 1;
    } else {
      const maxLoaded = Math.max(...loadedArr);
      const totalPages = getRoomTotalPages(room);
      if (maxLoaded >= totalPages) return false;
      targetPage = maxLoaded + 1;
    }
    const key = `${room.pid}:${targetPage}`;
    const hit = _postPageDocCache.get(key);
    if (hit && Date.now() - hit.ts <= POST_PAGE_DOC_TTL_MS) return true;
    if (hit) _postPageDocCache.delete(key);
    return _postPageInFlight.has(key);
  }

  function raceWithAbortSignal(promise, signal, onAbortExtra = null) {
    if (!signal) return promise;
    if (signal.aborted) {
      if (typeof onAbortExtra === "function") onAbortExtra();
      const err = new Error("Aborted");
      err.name = "AbortError";
      return Promise.reject(err);
    }
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        if (typeof onAbortExtra === "function") onAbortExtra();
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      };
      signal.addEventListener("abort", onAbort, { once: true });
      promise.then(
        (val) => {
          signal.removeEventListener("abort", onAbort);
          resolve(val);
        },
        (err) => {
          signal.removeEventListener("abort", onAbort);
          reject(err);
        }
      );
    });
  }

  async function loadPostPageDoc(url, opts = {}) {
    const key = getPostPageCacheKey(url);
    const bypassCache = Boolean(opts && (opts.cache === "no-store" || opts.bypassCache));
    const isPrefetch = Boolean(opts && opts.prefetch);
    const callerSignal = opts && opts.signal;

    if (bypassCache) {
      if (key) {
        _postPageDocCache.delete(key);
        const existing = _postPageInFlight.get(key);
        if (existing && existing.isPrefetch) {
          _postPageInFlight.delete(key);
          if (existing.ctrl) {
            try { existing.ctrl.abort(); } catch (_) {}
          }
          if (state._prefetchPageAbortCtrl === existing.ctrl) state._prefetchPageAbortCtrl = null;
        }
      }
      const fetchOpts = { ...opts };
      delete fetchOpts.prefetch;
      delete fetchOpts.bypassCache;
      return fetchPostPageDoc(url, fetchOpts);
    }

    if (key) {
      const cached = peekPrefetchedPostPageDoc(url);
      if (cached) {
        if (!isPrefetch) _postPageDocCache.delete(key);
        return cached;
      }
      const existing = _postPageInFlight.get(key);
      if (existing) {
        if (!isPrefetch && existing.isPrefetch) {
          existing.isPrefetch = false;
          if (state._prefetchPageAbortCtrl === existing.ctrl) state._prefetchPageAbortCtrl = null;
        }
        return raceWithAbortSignal(existing.promise, callerSignal, () => {
          if (!existing.isPrefetch && existing.ctrl) {
            try { existing.ctrl.abort(); } catch (_) {}
          }
        });
      }
    }

    const fetchCtrl = isPrefetch && typeof AbortController === "function" ? new AbortController() : null;
    if (fetchCtrl) state._prefetchPageAbortCtrl = fetchCtrl;
    const fetchOpts = { ...opts };
    delete fetchOpts.prefetch;
    delete fetchOpts.bypassCache;
    if (fetchCtrl) fetchOpts.signal = fetchCtrl.signal;

    const entry = { promise: null, ctrl: fetchCtrl, isPrefetch };
    const reqPromise = Promise.resolve().then(() => fetchPostPageDoc(url, fetchOpts)).then((doc) => {
      if (entry.isPrefetch && doc && key) {
        putPrefetchedPostPageDoc(url, doc);
      }
      return doc;
    });
    entry.promise = reqPromise;
    if (key) _postPageInFlight.set(key, entry);
    reqPromise.then(
      () => {
        if (key && _postPageInFlight.get(key) === entry) _postPageInFlight.delete(key);
        if (fetchCtrl && state._prefetchPageAbortCtrl === fetchCtrl) state._prefetchPageAbortCtrl = null;
      },
      () => {
        if (key && _postPageInFlight.get(key) === entry) _postPageInFlight.delete(key);
        if (fetchCtrl && state._prefetchPageAbortCtrl === fetchCtrl) state._prefetchPageAbortCtrl = null;
      }
    );

    return raceWithAbortSignal(reqPromise, isPrefetch ? null : callerSignal);
  }

  function scheduleAdjacentPagePrefetch(room, dir = "both", { immediate = false, delayMs = 450 } = {}) {
    if (!room || !room.pid || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (typeof navigator !== "undefined" && navigator.connection && navigator.connection.saveData) return;
    const totalPages = getRoomTotalPages(room);
    if (totalPages <= 1 || state.loadedPages.size === 0) return;

    const loadedArr = Array.from(state.loadedPages);
    const minLoaded = Math.min(...loadedArr);
    const maxLoaded = Math.max(...loadedArr);
    const targets = [];
    if ((dir === "next" || dir === "both") && maxLoaded < totalPages) {
      const nextNum = maxLoaded + 1;
      const nextObj = (room.pages || []).find((p) => p.num === nextNum) || { num: nextNum, href: `/post-${room.pid}-${nextNum}` };
      targets.push(nextObj);
    }
    if ((dir === "prev" || dir === "both") && minLoaded > 1) {
      const prevNum = minLoaded - 1;
      const prevObj = (room.pages || []).find((p) => p.num === prevNum) || { num: prevNum, href: `/post-${room.pid}-${prevNum}` };
      targets.push(prevObj);
    }
    if (targets.length === 0) return;

    const runSeq = state.chatViewSeq;
    const pid = String(room.pid);
    const fire = () => {
      if (runSeq !== state.chatViewSeq || state.activePmPeer || state.currentRoom !== room || String(state.currentPostId) !== pid) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      for (const t of targets) {
        const key = `${pid}:${t.num}`;
        if (state.loadedPages.has(t.num)) continue;
        if (peekPrefetchedPostPageDoc(t.href)) continue;
        if (_postPageInFlight.has(key)) return;
        loadPostPageDoc(t.href, { prefetch: true }).catch(() => {});
        return;
      }
    };

    if (immediate) {
      fire();
      return;
    }
    if (_prefetchPageTimer && typeof clearTimeout === "function") {
      clearTimeout(_prefetchPageTimer);
      _prefetchPageTimer = 0;
    }
    if (typeof setTimeout === "function") {
      _prefetchPageTimer = setTimeout(() => {
        _prefetchPageTimer = 0;
        fire();
      }, Math.max(0, Number(delayMs) || 0));
    }
  }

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
      clearPostPagePrefetchCache(room.pid);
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
        if (current() && (await jumpToFloor(ref, { instant: true, current, expandThread: true })) === false) {
          refreshError ||= new Error("引用楼层未找到");
        }
      }
      if (refreshError) throw refreshError;
    };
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
    if (added > 0 && room.pid && typeof markPostOpenedAsRead === "function") {
      const cfg = typeof parseTempScriptConfig === "function" ? parseTempScriptConfig(doc) : null;
      const pd = cfg && cfg.postData;
      const pdCnt = Number(pd?.comments_count ?? pd?.commentCount ?? pd?.replyCount ?? pd?.repliesCount);
      const nextCount = Number.isFinite(pdCnt) && pdCnt >= 0
        ? Math.floor(pdCnt)
        : Math.max(Number(room.replyCount) || 0, room.flatComments.length);
      room.replyCount = nextCount;
      markPostOpenedAsRead({
        postId: room.pid,
        url: room.url,
        title: room.title,
        author: room.opAuthor,
        category: room.catName,
        rank: room.rank,
        replies: nextCount,
      });
    }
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
    const { pinnedRoots, hotRoots, normalRoots } = partitionPromotedRootComments(roots);
    const nextPromotedSig = [
      ...pinnedRoots.map((r) => `pinned:${r.floorId}`),
      ...hotRoots.map((r) => `hot:${r.floorId}`),
    ].join(",");
    if (curPromotedSig !== nextPromotedSig) {
      renderChatRoom(room, true);
      return added;
    }

    const scrollAnchor = typeof captureChatScrollAnchor === "function" ? captureChatScrollAnchor(msgsEl) : null;
    room.floorColorMap = computeRoomFloorColorMap(room, roots);
    indexRoomChunks(room, normalRoots, msgsEl);
    const rootByFloor = new Map(roots.map((r) => [String(r.floorId), r]));
    const insertBeforeEl = msgsEl.querySelector("#nsc-waterfall-status") || null;

    const totalPages = getRoomTotalPages(room);
    const touchedChunks = new Set();
    const escAttr = (v) => (typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(v)) : String(v));

    const getOrCreateChunk = (pNum) => {
      const safeP = escAttr(pNum);
      let chunkEl = msgsEl.querySelector(`.nsc-page-chunk[data-page="${safeP}"]`);
      if (!chunkEl) {
        const pageRoots = room._chunkRootsMap instanceof Map ? room._chunkRootsMap.get(pNum) || [] : [];
        chunkEl = buildPageChunkElement(pNum, [], room, { totalPages, hydrated: true });
        const estH = estimatePageChunkHeight(pageRoots);
        if (chunkEl.style && typeof chunkEl.style.setProperty === "function") {
          chunkEl.style.setProperty("--nsc-chunk-est-h", `${estH}px`);
        }
        msgsEl.insertBefore(chunkEl, insertBeforeEl);
      } else if (chunkEl.classList && chunkEl.classList.contains("is-dehydrated")) {
        hydratePageChunk(room, chunkEl, msgsEl, { preserveScrollAnchor: false });
      }
      return chunkEl;
    };

    const childToParentRoot = new Map();
    for (const r of roots) {
      if (!r || !Array.isArray(r.children)) continue;
      for (const ch of r.children) {
        if (ch && ch.floorId !== undefined && ch.floorId !== null) {
          childToParentRoot.set(String(ch.floorId), r);
        }
      }
    }

    const groupedNewRoots = new Map();
    const groupedNewChildrenByParent = new Map();
    for (const obj of newObjs) {
      if (rootByFloor.has(String(obj.floorId))) {
        const pNum = Number(obj.pageNum) > 0 ? Number(obj.pageNum) : (Number(pageNum) || 1);
        let arr = groupedNewRoots.get(pNum);
        if (!arr) {
          arr = [];
          groupedNewRoots.set(pNum, arr);
        }
        arr.push(rootByFloor.get(String(obj.floorId)));
      } else {
        const parentRoot = childToParentRoot.get(String(obj.floorId));
        if (parentRoot) {
          const pidKey = String(parentRoot.floorId);
          let entry = groupedNewChildrenByParent.get(pidKey);
          if (!entry) {
            entry = { parentRoot, children: [] };
            groupedNewChildrenByParent.set(pidKey, entry);
          }
          entry.children.push(obj);
        }
      }
    }

    const dirtyHeightChunks = new Map();
    const queueChunkHeightSync = (el) => {
      const chEl = el && el.classList && el.classList.contains("nsc-page-chunk")
        ? el
        : (el && typeof el.closest === "function" ? el.closest(".nsc-page-chunk[data-page]") : null);
      const cp = Number(chEl?.dataset?.page);
      if (chEl && cp > 0) dirtyHeightChunks.set(cp, { page: cp, el: chEl });
    };

    for (const { parentRoot, children } of groupedNewChildrenByParent.values()) {
      const oldEl = document.getElementById(`nsc-floor-${parentRoot.floorId}`);
      if (oldEl) {
        const updatedInPlace =
          typeof appendThreadChildrenInPlace === "function" &&
          appendThreadChildrenInPlace(oldEl, parentRoot, children, room, { skipHeightSync: true });
        if (updatedInPlace) {
          touchedChunks.add(oldEl);
          queueChunkHeightSync(oldEl);
        } else {
          const nextEl = createMessageNode(parentRoot, false, room.isNativePage);
          if (oldEl.dataset && oldEl.dataset.promoted && nextEl && nextEl.dataset) {
            nextEl.dataset.promoted = oldEl.dataset.promoted;
          }
          oldEl.replaceWith(nextEl);
          touchedChunks.add(nextEl);
          queueChunkHeightSync(nextEl);
        }
      } else if (room._pageChunkHeights instanceof Map && parentRoot.pageNum) {
        // Parent lives in a dehydrated chunk: invalidate cached estimate so re-hydration reflects the new replies
        room._pageChunkHeights.delete(Number(parentRoot.pageNum));
      }
    }

    for (const [pNum, rootObjs] of groupedNewRoots.entries()) {
      const chunkEl = getOrCreateChunk(pNum);
      const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const target = frag || chunkEl;
      for (const rObj of rootObjs) {
        if (!document.getElementById(`nsc-floor-${rObj.floorId}`)) {
          target.appendChild(createMessageNode(rObj, false, room.isNativePage));
        }
      }
      if (frag) chunkEl.appendChild(frag);
      touchedChunks.add(chunkEl);
      queueChunkHeightSync(chunkEl);
    }

    syncChatSubtitleStats(room);
    const wfTip = document.getElementById("nsc-waterfall-status");
    if (wfTip) {
      const maxLoaded = state.loadedPages.size > 0 ? Math.max(...Array.from(state.loadedPages)) : 1;
      wfTip.textContent = maxLoaded < totalPages ? `继续下滑自动预加载第 ${maxLoaded + 1} 页` : "已加载全部楼层 · 点击刷新";
    }
    if (touchedChunks.size > 0) {
      for (const el of touchedChunks) {
        applyMessageFilters(el);
        observeMemberBadgesIn(el, room, state.chatViewSeq);
      }
    } else {
      applyMessageFilters();
    }
    if (typeof flushPendingBlockquoteMeasures === "function") flushPendingBlockquoteMeasures();
    if (dirtyHeightChunks.size > 0 && typeof batchSyncChunkEstimatedHeights === "function") {
      batchSyncChunkEstimatedHeights(room, Array.from(dirtyHeightChunks.values()));
    }
    if (scrollAnchor && typeof restoreChatScrollAnchor === "function") {
      restoreChatScrollAnchor(msgsEl, scrollAnchor, { allowFloorLookup: true, useHeightDeltaFallback: false });
    }
    reconcileChatPageChunks(room, msgsEl, room.currentPageNum);
    syncChatPagerUi(room);
    syncPageRailUi(room);
    return added;
  }

  function prependRoomCommentsIncrementally(room, doc, pageNum) {
    if (!room || !doc || state.activePmPeer || state.currentRoom !== room) return 0;
    const msgsEl = document.getElementById("nsc-chat-messages");
    const hadOp = Boolean(room.opObj);
    const newObjs = [];
    const added = mergePostPageComments(room, doc, pageNum, newObjs);
    const gainedOp = Boolean(pageNum === 1 && !hadOp && room.opObj);
    if (added <= 0 && !gainedOp) {
      syncChatSubtitleStats(room);
      syncChatPagerUi(room);
      syncPageRailUi(room);
      return 0;
    }

    room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
    const roots = buildThreadedComments(getRoomThreadComments(room));
    const curPromotedSig = msgsEl
      ? Array.from(msgsEl.querySelectorAll(".nsc-msg[data-promoted]"))
          .map((el) => `${el.dataset.promoted}:${el.dataset.floor}`)
          .join(",")
      : "";
    const { pinnedRoots, hotRoots, normalRoots } = partitionPromotedRootComments(roots);
    const nextPromotedSig = [
      ...pinnedRoots.map((r) => `pinned:${r.floorId}`),
      ...hotRoots.map((r) => `hot:${r.floorId}`),
    ].join(",");

    const pNum = Number(pageNum) || 1;
    const movedFloorIds = new Set();
    for (const r of roots) {
      if (!r || Number(r.pageNum) !== pNum || !Array.isArray(r.children)) continue;
      for (const ch of r.children) {
        if (ch && Number(ch.pageNum) !== pNum) movedFloorIds.add(String(ch.floorId));
      }
    }
    const scrollAnchor = typeof captureChatScrollAnchor === "function"
      ? captureChatScrollAnchor(msgsEl, { excludeFloors: movedFloorIds })
      : null;

    const firstChunk = msgsEl ? msgsEl.querySelector(".nsc-page-chunk[data-page]") : null;
    if (!msgsEl || !firstChunk || curPromotedSig !== nextPromotedSig) {
      renderChatRoom(room, true);
      if (msgsEl) {
        if (_activeJumpTarget.floorId && _activeJumpTarget.pid === room.pid && Date.now() - _activeJumpTarget.ts < 3000 && (!_activeJumpTarget.current || _activeJumpTarget.current())) {
          jumpToFloor(_activeJumpTarget.floorId, { instant: true, current: _activeJumpTarget.current, expandThread: _activeJumpTarget.expandThread });
        } else if (scrollAnchor && typeof restoreChatScrollAnchor === "function") {
          restoreChatScrollAnchor(msgsEl, scrollAnchor, { allowFloorLookup: true, useHeightDeltaFallback: true });
        }
      }
      return added || (gainedOp ? 1 : 0);
    }

    room.floorColorMap = computeRoomFloorColorMap(room, roots);
    indexRoomChunks(room, normalRoots, msgsEl);
    const totalPages = getRoomTotalPages(room);
    const touchedNodes = [];

    const prevTip = document.getElementById("nsc-prev-waterfall-status");
    const minLoaded = state.loadedPages.size > 0 ? Math.min(...Array.from(state.loadedPages)) : 1;
    if (prevTip) {
      if (minLoaded <= 1) prevTip.remove();
      else prevTip.textContent = `↑ 向上滚动或点击加载第 ${minLoaded - 1} 页`;
    }

    if (gainedOp && room.opObj && !document.getElementById("nsc-floor-0")) {
      const opNode = createMessageNode(room.opObj, true, room.isNativePage);
      const firstPromoted = msgsEl.querySelector(".nsc-msg[data-promoted]");
      const beforeOpTarget = firstPromoted || firstChunk;
      msgsEl.insertBefore(opNode, beforeOpTarget);
      touchedNodes.push(opNode);
    }

    const pageRoots = room._chunkRootsMap instanceof Map ? room._chunkRootsMap.get(pNum) || [] : [];
    const escP = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(pNum)) : String(pNum);
    let chunkEl = msgsEl.querySelector(`.nsc-page-chunk[data-page="${escP}"]`);
    if (pageRoots.length > 0) {
      if (!chunkEl) {
        chunkEl = buildPageChunkElement(pNum, pageRoots, room, { totalPages, hydrated: true });
        msgsEl.insertBefore(chunkEl, firstChunk);
        touchedNodes.push(chunkEl);
      } else {
        populatePageChunkDom(chunkEl, pNum, pageRoots, room, totalPages > 1 && !(room.opObj && pNum === 1));
        touchedNodes.push(chunkEl);
      }
    }

    // Remove only promoted/moved child nodes that actually migrated from a later page into this newly prepended page
    const rootIdsInPage = new Set(pageRoots.map((r) => String(r.floorId)));
    const escFloor = (v) => (typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(String(v)) : String(v));
    if (movedFloorIds.size > 0) {
      for (const movedId of movedFloorIds) {
        const dups = typeof msgsEl.querySelectorAll === "function"
          ? Array.from(msgsEl.querySelectorAll(`[data-floor="${escFloor(movedId)}"]`))
          : [document.getElementById(`nsc-floor-${movedId}`)].filter(Boolean);
        for (const dup of dups) {
          if (dup && dup.closest && dup.closest(".nsc-page-chunk") !== chunkEl && !dup.dataset?.promoted) {
            dup.remove();
          }
        }
      }
    }
    const childToParentRoot = new Map();
    for (const r of roots) {
      if (!r || !Array.isArray(r.children)) continue;
      for (const ch of r.children) {
        if (ch && ch.floorId !== undefined && ch.floorId !== null) {
          childToParentRoot.set(String(ch.floorId), r);
        }
      }
    }
    const groupedPrependChildren = new Map();
    for (const obj of newObjs) {
      if (rootIdsInPage.has(String(obj.floorId))) continue;
      const parentRoot = childToParentRoot.get(String(obj.floorId));
      if (parentRoot && Number(parentRoot.pageNum) !== pNum) {
        const pidKey = String(parentRoot.floorId);
        let entry = groupedPrependChildren.get(pidKey);
        if (!entry) {
          entry = { parentRoot, children: [] };
          groupedPrependChildren.set(pidKey, entry);
        }
        entry.children.push(obj);
      }
    }
    const dirtyHeightChunks = new Map();
    const queueChunkHeightSync = (el) => {
      const chEl = el && el.classList && el.classList.contains("nsc-page-chunk")
        ? el
        : (el && typeof el.closest === "function" ? el.closest(".nsc-page-chunk[data-page]") : null);
      const cp = Number(chEl?.dataset?.page);
      if (chEl && cp > 0) dirtyHeightChunks.set(cp, { page: cp, el: chEl });
    };
    if (chunkEl) queueChunkHeightSync(chunkEl);
    for (const { parentRoot, children } of groupedPrependChildren.values()) {
      const oldEl = document.getElementById(`nsc-floor-${parentRoot.floorId}`);
      if (!oldEl) continue;
      const updatedInPlace =
        typeof appendThreadChildrenInPlace === "function" &&
        appendThreadChildrenInPlace(oldEl, parentRoot, children, room, { skipHeightSync: true });
      if (updatedInPlace) {
        touchedNodes.push(oldEl);
        queueChunkHeightSync(oldEl);
      } else {
        const nextEl = createMessageNode(parentRoot, false, room.isNativePage);
        if (oldEl.dataset && oldEl.dataset.promoted && nextEl && nextEl.dataset) {
          nextEl.dataset.promoted = oldEl.dataset.promoted;
        }
        oldEl.replaceWith(nextEl);
        touchedNodes.push(nextEl);
        queueChunkHeightSync(nextEl);
      }
    }

    for (const node of touchedNodes) {
      applyMessageFilters(node);
      observeMemberBadgesIn(node, room, state.chatViewSeq);
    }
    if (typeof flushPendingBlockquoteMeasures === "function") flushPendingBlockquoteMeasures();
    if (dirtyHeightChunks.size > 0 && typeof batchSyncChunkEstimatedHeights === "function") {
      batchSyncChunkEstimatedHeights(room, Array.from(dirtyHeightChunks.values()));
    }

    if (_activeJumpTarget.floorId && _activeJumpTarget.pid === room.pid && Date.now() - _activeJumpTarget.ts < 3000 && (!_activeJumpTarget.current || _activeJumpTarget.current())) {
      jumpToFloor(_activeJumpTarget.floorId, { instant: true, current: _activeJumpTarget.current, expandThread: _activeJumpTarget.expandThread });
    } else if (scrollAnchor && typeof restoreChatScrollAnchor === "function") {
      restoreChatScrollAnchor(msgsEl, scrollAnchor, { allowFloorLookup: true, useHeightDeltaFallback: true });
    }

    syncChatSubtitleStats(room);
    reconcileChatPageChunks(room, msgsEl, room.currentPageNum || pNum);
    syncChatPagerUi(room);
    syncPageRailUi(room);
    return added || (gainedOp ? 1 : 0);
  }

  function hideChatPager() {
    const host = document.getElementById("nsc-header-pager-host");
    if (host) {
      host.style.display = "none";
      if (host.dataset) delete host.dataset.pagerSig;
      host._pagerRoom = null;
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
    const totalPages = getRoomTotalPages(room);
    const curPage = Math.min(totalPages, Math.max(1, room.currentPageNum || parsePageNumFromUrl(room.url) || 1));
    const loadedKey = Array.from(state.loadedPages).sort((a, b) => a - b).join(",");
    const sig = `${room.pid}:${totalPages}:${curPage}:${loadedKey}`;
    host.style.display = "inline-flex";
    if (host.dataset && host.dataset.pagerSig === sig && host._pagerRoom === room && host.childElementCount > 0) {
      return;
    }
    if (host.dataset) host.dataset.pagerSig = sig;
    host._pagerRoom = room;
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

  function syncActivePageFromScroll(metrics = null) {
    const room = state.currentRoom;
    if (state.activePmPeer || !room || state.currentPostId !== room.pid) return;
    if (Date.now() < (state._suppressWaterfallUntil || 0)) return;
    const totalPages = getRoomTotalPages(room);
    if (totalPages <= 1) return;
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;

    const scrollTop = metrics && typeof metrics.scrollTop === "number" ? metrics.scrollTop : msgsEl.scrollTop;
    const scrollHeight = metrics && typeof metrics.scrollHeight === "number" ? metrics.scrollHeight : msgsEl.scrollHeight;
    const clientHeight = metrics && typeof metrics.clientHeight === "number" ? metrics.clientHeight : msgsEl.clientHeight;
    let activePage = room.currentPageNum || 1;
    const loadedArr = Array.from(state.loadedPages);
    const chunkNodes = typeof msgsEl.querySelectorAll === "function"
      ? msgsEl.querySelectorAll(".nsc-page-chunk[data-page]:not(.is-hidden-filter)")
      : [];
    if (scrollTop <= 12 && loadedArr.length > 0) {
      activePage = Math.min(...loadedArr);
    } else if (loadedArr.length > 0 && scrollHeight - scrollTop - clientHeight <= 24) {
      activePage = Math.max(...loadedArr);
    } else {
      const cTop = msgsEl.getBoundingClientRect().top + 56;
      const nodes = chunkNodes && chunkNodes.length > 0
        ? chunkNodes
        : msgsEl.querySelectorAll(".nsc-page-divider[data-page], .nsc-msg[data-page]:not(.is-hidden-filter):not([data-promoted])");
      if (typeof binarySearchVisiblePage === "function") {
        const found = binarySearchVisiblePage(nodes, cTop);
        if (found > 0) activePage = found;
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
    }

    const pageChanged = activePage !== room.currentPageNum;
    if (pageChanged) {
      room.currentPageNum = activePage;
      syncChatPagerUi(room);
      syncPageRailUi(room);
    }
    const totalFloors = countRoomTotalFloors(room);
    const cvThreshold = typeof CHAT_CV_FLOOR_THRESHOLD === "number" ? CHAT_CV_FLOOR_THRESHOLD : 120;
    const pruneThreshold = typeof CHAT_PRUNE_FLOOR_THRESHOLD === "number" ? CHAT_PRUNE_FLOOR_THRESHOLD : 300;
    const expectedKey = `${activePage}:${totalFloors}:${chunkNodes.length}:${totalFloors > cvThreshold ? 1 : 0}`;
    if (typeof reconcileChatPageChunks === "function" && (pageChanged || (totalFloors > pruneThreshold && room._lastReconcileKey !== expectedKey))) {
      reconcileChatPageChunks(room, msgsEl, activePage);
    }
  }

  async function navigateToRoomPage(room, targetPage, { pageDoc = null, toBottom = false, refreshLoaded = false } = {}) {
    if (!room || state.activePmPeer) return;
    const totalPages = getRoomTotalPages(room);
    const target = Math.max(1, Math.min(totalPages, Math.floor(Number(targetPage) || 1)));
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl) return;

    const abortInFlightPageLoads = ({ keepUrl = "" } = {}) => {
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
      cancelPostPagePrefetches({ keepUrl });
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
      if (typeof ensurePageChunkHydrated === "function") {
        ensurePageChunkHydrated(room, pageNum, msgsEl, { preserveScrollAnchor: false });
      }
      if (typeof reconcileChatPageChunks === "function") {
        reconcileChatPageChunks(room, msgsEl, pageNum);
      }
      if (pageNum === 1 && (room.opObj || !msgsEl.querySelector('.nsc-page-divider[data-page="1"]'))) {
        msgsEl.scrollTo({ top: 0, behavior: "smooth" });
        scheduleAdjacentPagePrefetch(room, "both");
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
        const scrollDist = Math.abs(nextTop - msgsEl.scrollTop);
        msgsEl.scrollTo({ top: nextTop, behavior: "smooth" });
        if (firstMsg) {
          flashFloorElement(firstMsg, { replayAfterSmooth: scrollDist > 60 });
        }
      }
      scheduleAdjacentPagePrefetch(room, "both");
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
      const bypassPrefetch = Boolean(toBottom || refreshLoaded);
      abortInFlightPageLoads({ keepUrl: bypassPrefetch ? "" : targetUrl });
      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      state._nextPageAbortCtrl = ctrl;
      state.loadingNextPage = true;
      let completedSelf = false;
      const wfTip = document.getElementById("nsc-waterfall-status");
      if (wfTip && (bypassPrefetch || !peekPrefetchedPostPageDoc(targetUrl))) {
        wfTip.textContent = `正在加载第 ${target} 页...`;
      }
      try {
        const fetchOpts = {
          ...(ctrl ? { signal: ctrl.signal } : {}),
          ...(bypassPrefetch ? { cache: "no-store" } : {}),
        };
        const doc = pageDoc || await loadPostPageDoc(targetUrl, fetchOpts);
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
          scheduleAdjacentPagePrefetch(room, "prev");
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
    const bypassCrossPrefetch = Boolean(toBottom || refreshLoaded);
    abortInFlightPageLoads({ keepUrl: bypassCrossPrefetch ? "" : targetUrl });
    const crossCtrl = typeof AbortController === "function" ? new AbortController() : null;
    state._crossPageAbortCtrl = crossCtrl;
    msgsEl.classList.add("is-switching");
    try {
      const fetchOpts = {
        ...(crossCtrl ? { signal: crossCtrl.signal } : {}),
        ...(bypassCrossPrefetch ? { cache: "no-store" } : {}),
      };
      const doc = pageDoc || await loadPostPageDoc(targetUrl, fetchOpts);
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

  async function ensureThreadParentLoadedForFloor(room, targetFloorId, reqSeq, current = () => true) {
    if (!room || !targetFloorId) return false;
    let curId = String(targetFloorId);
    let addedAny = false;
    for (let hop = 0; hop < 3; hop++) {
      const targetId = curId;
      const curObj = room.flatComments.find((c) => String(c.floorId) === targetId || String(c.commentId || "") === targetId);
      if (!curObj || !curObj.replyToFloor || curObj.replyToFloor === "0") break;
      const parentId = String(curObj.replyToFloor);
      const parentLoaded = room.flatComments.some((c) => String(c.floorId) === parentId);
      if (parentLoaded) {
        curId = parentId;
        continue;
      }
      const pPage = Math.max(1, Math.ceil(Number(parentId) / 10));
      if (state.loadedPages.has(pPage)) break;
      state._suppressWaterfallUntil = Math.max(state._suppressWaterfallUntil || 0, Date.now() + 1400);
      try {
        const pDoc = await fetchPostPageDoc(`/post-${room.pid}-${pPage}`);
        if (!current() || reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== room.pid || state.currentRoom !== room) return addedAny;
        const prevLoaded = Array.from(state.loadedPages);
        const minL = prevLoaded.length > 0 ? Math.min(...prevLoaded) : pPage;
        const maxL = prevLoaded.length > 0 ? Math.max(...prevLoaded) : pPage;
        const isContig = prevLoaded.length === 0 || state.loadedPages.has(pPage) || pPage === minL - 1 || pPage === maxL + 1;
        if (isContig) {
          const added = mergePostPageComments(room, pDoc, pPage);
          if (added > 0) addedAny = true;
        } else {
          // Non-contiguous ancestor page: extract only the parent floor (and pages metadata) so unrelated pages never pollute flatComments
          const escParent = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(parentId) : parentId;
          const parentEl = pDoc.querySelector(`ul.comments li.content-item[id="${escParent}"]`);
          if (parentEl && typeof extractCommentObject === "function") {
            const tempMetaMap = typeof extractPostMetaFromTempScript === "function" ? extractPostMetaFromTempScript(pDoc) : null;
            const parentObj = extractCommentObject(parentEl, false, pPage, tempMetaMap);
            if (parentObj && parentObj.floorId && !room.flatComments.some((c) => String(c.floorId) === String(parentObj.floorId))) {
              if (state.opAuthor && parentObj.author === state.opAuthor) parentObj.isOp = true;
              room.flatComments.push(parentObj);
              room.threadReplyCache?.delete(parentObj.floorId);
              addedAny = true;
            }
          }
          for (const np of parsePagesFromDoc(pDoc, room.pid)) {
            if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
          }
          room.pages.sort((a, b) => a.num - b.num);
        }
        room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
        curId = parentId;
      } catch (_) {
        break;
      }
    }
    return addedAny;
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

  function classifyPostAccessFailure(err, doc = null) {
    const status = Number(err?.status) || 0;
    const rawBody = String(err?.bodyText || (doc && doc.body ? doc.body.textContent : "") || "");
    const rawTitle = String((doc && doc.title) || "");
    const sample = `${rawTitle}\n${rawBody.slice(0, 1200)}`;
    if (status === 404 || /404|页面不存在|帖子不存在|已被删除|找不到该帖子|not found/i.test(sample)) {
      const maybePrivate = /私有|私密|仅作者|权限/i.test(sample);
      return {
        kind: "private_or_404",
        title: maybePrivate ? "该帖子为私有或权限受限" : "该帖子不可访问（私有或已 404）",
        desc: "原帖可能已被作者设为私有、移入内版或删除，当前无法读取内容。",
      };
    }
    if (status === 403 || status === 401 || /无权查看|没有权限|权限不足|等级不足|需\s*Lv\.?\s*\d+|请先登录/i.test(sample)) {
      return {
        kind: "permission",
        title: "访问权限受限",
        desc: "当前账号等级或登录状态不足，无法查看该帖子内容。",
      };
    }
    return null;
  }

  function renderPostAccessNotice(msgsEl, subEl, info, { itemMeta } = {}) {
    if (typeof syncComposerMode === "function") syncComposerMode("none");
    document.getElementById("nsc-chat-actions")?.replaceChildren();
    hideChatPager();
    hidePageRail();
    const titleEl = document.getElementById("nsc-chat-title");
    if (titleEl && itemMeta?.title) {
      titleEl.textContent = itemMeta.title;
      titleEl.classList.add("is-copyable");
    }
    const rankHost = document.getElementById("nsc-chat-rank-badge");
    if (rankHost) {
      const rankHtml = typeof renderPostRankBadgeHtml === "function"
        ? renderPostRankBadgeHtml(info.kind === "private_or_404" ? 255 : (itemMeta?.rank || 0))
        : "";
      rankHost.innerHTML = rankHtml;
      rankHost.style.display = rankHtml ? "inline-flex" : "none";
    }
    if (subEl) subEl.innerHTML = `<span>${escHtml(info.title)}</span>`;
    if (!msgsEl) return;
    const isPrivate = info.kind === "private_or_404";
    msgsEl.classList.remove("is-switching");
    msgsEl.innerHTML = `
      <div class="nsc-post-notice-card">
        <div class="nsc-post-notice-ico${isPrivate ? " is-private" : ""}">${ICONS.lock || ICONS.expose}</div>
        <div class="nsc-post-notice-title">${escHtml(info.title)}</div>
        <div class="nsc-post-notice-desc">${escHtml(info.desc)}</div>
      </div>
    `;
  }

  function roomContainsTargetFloor(room, targetFloorStr) {
    if (!room || !targetFloorStr) return false;
    if (targetFloorStr === "0") return Boolean(room.opObj);
    const list = typeof getRoomThreadComments === "function" ? getRoomThreadComments(room) : (room.flatComments || []);
    return list.some((c) => String(c.floorId) === targetFloorStr || String(c.commentId || "") === targetFloorStr);
  }

  async function openPostInChat(itemMeta) {
    const safeUrlNorm = typeof normalizePostUrl === "function"
      ? normalizePostUrl(itemMeta?.url, itemMeta?.postId)
      : (itemMeta?.url || (itemMeta?.postId ? `/post-${itemMeta.postId}-1` : ""));
    if (!safeUrlNorm) return;
    const url = safeUrlNorm;
    const pid = String(itemMeta?.postId || getPostIdFromPath(url) || "");
    if (!pid) return;
    const reqPage = parsePageNumFromUrl(url);
    const targetFloorStr = String(itemMeta?.targetFloor ?? "").replace(/[^\d]/g, "");

    // Fast path 1: already viewing this exact post without a target floor -> scroll smoothly to top/page without full rebuild
    if (!itemMeta?.forceRefresh && !state.activePmPeer && state.currentPostId === pid && state.currentRoom && !targetFloorStr) {
      const hasReqPage = state.loadedPages.has(reqPage) || (reqPage === 1 && state.currentRoom.currentPageNum === 1);
      if (hasReqPage) {
        if (typeof updateTopicListSelection === "function") updateTopicListSelection(pid);
        const curMsgsEl = document.getElementById("nsc-chat-messages");
        if (reqPage === 1) {
          if (typeof ensurePageChunkHydrated === "function" && curMsgsEl) {
            ensurePageChunkHydrated(state.currentRoom, 1, curMsgsEl, { preserveScrollAnchor: false });
          }
          state.currentRoom.currentPageNum = 1;
          state.currentPostUrl = `/post-${pid}-1`;
          if (typeof syncChatPagerUi === "function") syncChatPagerUi(state.currentRoom);
          if (typeof syncPageRailUi === "function") syncPageRailUi(state.currentRoom);
          if (curMsgsEl) {
            if (typeof curMsgsEl.scrollTo === "function") curMsgsEl.scrollTo({ top: 0, behavior: "smooth" });
            else curMsgsEl.scrollTop = 0;
          }
          if (!itemMeta?.skipUrlSync && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
            syncBrowserUrl(`/post-${pid}-1`, { replace: true });
          }
          saveCurrentRoomToCache();
          return;
        }
        await navigateToRoomPage(state.currentRoom, reqPage);
        return;
      }
    }

    // Fast path 2: already viewing this exact post with a target floor -> jump directly in-place without tearing down the room
    if (!itemMeta?.forceRefresh && !state.activePmPeer && state.currentPostId === pid && state.currentRoom && targetFloorStr) {
      if (typeof updateTopicListSelection === "function") updateTopicListSelection(pid);
      const fastSeq = state.chatViewSeq;
      const probeKey = `${pid}:${targetFloorStr}`;
      if (
        _activeJumpProbeKey === probeKey &&
        _activeJumpProbePromise &&
        _activeJumpProbeSeq === fastSeq &&
        _activeJumpTarget &&
        _activeJumpTarget.pid === pid &&
        _activeJumpTarget.floorId === targetFloorStr
      ) {
        await _activeJumpProbePromise;
        return;
      }
      const fastToken = ++_fastJumpSeq;
      state._suppressWaterfallUntil = Date.now() + 1400;
      if (roomContainsTargetFloor(state.currentRoom, targetFloorStr)) {
        const parentAdded = await ensureThreadParentLoadedForFloor(state.currentRoom, targetFloorStr, fastSeq);
        if (fastSeq !== state.chatViewSeq || fastToken !== _fastJumpSeq || state.activePmPeer || state.currentPostId !== pid || !state.currentRoom) return;
        if (parentAdded) renderChatRoom(state.currentRoom, true);
      } else {
        const fastSubEl = document.getElementById("nsc-chat-subtitle");
        if (fastSubEl) fastSubEl.innerHTML = `<span>定位 #${escHtml(targetFloorStr)} 楼中...</span>`;
      }
      const jumped = await jumpToFloor(targetFloorStr, { instant: true, expandThread: true });
      if (fastSeq !== state.chatViewSeq || fastToken !== _fastJumpSeq || state.activePmPeer || state.currentPostId !== pid || !state.currentRoom) return;
      if (jumped === true) {
        const curP = state.currentRoom.currentPageNum || reqPage;
        state.currentPostUrl = `/post-${pid}-${curP}`;
        if (!itemMeta?.skipUrlSync && typeof syncBrowserUrl === "function" && typeof isBrowsePath === "function" && isBrowsePath(location.pathname)) {
          syncBrowserUrl(`/post-${pid}-${curP}`, { replace: false });
        }
        saveCurrentRoomToCache();
        return;
      }
      // Aborted by a newer click or manual scroll: never fall through to tear down the room or kill the newer request
      if (jumped !== false) return;
      // Target floor definitively not found in existing room (e.g. brand-new reply arrived): fall through to fresh fetch
    }

    saveCurrentRoomToCache();
    cancelPostPagePrefetches();
    if (itemMeta?.forceRefresh) clearPostPagePrefetchCache(pid);
    _activeJumpProbeKey = "";
    _activeJumpProbePromise = null;
    _activeJumpProbeSeq = 0;
    if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    const prevPid = state.currentPostId;
    const reqSeq = ++state.chatViewSeq;
    state.activePmPeer = null;
    if (pid !== prevPid) _expandedThreadFloors.clear();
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

    const openCtrl = typeof AbortController === "function" ? new AbortController() : null;
    state._openPostAbortCtrl = openCtrl;

    if (typeof updateTopicListSelection === "function") updateTopicListSelection(pid);

    const msgsEl = document.getElementById("nsc-chat-messages");
    const subEl = document.getElementById("nsc-chat-subtitle");

    const cached = !itemMeta?.forceRefresh && pid ? _postRoomCache.get(pid) : null;
    const canReuseCached = Boolean(
      cached && cached.room && (
        targetFloorStr
          ? roomContainsTargetFloor(cached.room, targetFloorStr)
          : cached.loadedPages.includes(reqPage)
      )
    );
    if (canReuseCached) {
      markPostOpenedAsRead({
        postId: pid,
        url,
        title: cached.room.title || itemMeta?.title,
        author: cached.room.opAuthor || itemMeta?.author,
        avatar: itemMeta?.avatar,
        category: cached.room.catName || itemMeta?.category,
        rank: cached.room.rank || itemMeta?.rank || 0,
        replies: Math.max(Number(itemMeta?.replies) || 0, Number(cached.room.replyCount) || 0),
      });
      _postRoomCache.delete(pid);
      _postRoomCache.set(pid, cached);
      cached.room.isNativePage = (pid === state.nativePostId);
      cached.room.currentPageNum = targetFloorStr ? (cached.room.currentPageNum || reqPage) : reqPage;
      state.currentRoom = cached.room;
      state.loadedPages = new Set(cached.loadedPages);
      state.opAuthor = cached.opAuthor || "";
      if (cached.room.title && typeof document !== "undefined") {
        try { document.title = `${cached.room.title} - NodeSeek`; } catch (_) {}
      }
      if (targetFloorStr) {
        const cachedTitleEl = document.getElementById("nsc-chat-title");
        if (cachedTitleEl && (cached.room.title || itemMeta?.title)) {
          cachedTitleEl.textContent = cached.room.title || itemMeta.title;
        }
        if (subEl) subEl.innerHTML = `<span>定位 #${escHtml(targetFloorStr)} 楼中...</span>`;
        state._suppressWaterfallUntil = Date.now() + 1400;
        await ensureThreadParentLoadedForFloor(cached.room, targetFloorStr, reqSeq);
        if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid || state.currentRoom !== cached.room) return;
        const targetObj = targetFloorStr === "0"
          ? cached.room.opObj
          : getRoomThreadComments(cached.room).find((c) => String(c.floorId) === targetFloorStr || String(c.commentId || "") === targetFloorStr);
        if (targetObj && Number(targetObj.pageNum) > 0) {
          cached.room.currentPageNum = Number(targetObj.pageNum);
        }
        if (msgsEl) msgsEl.classList.remove("is-switching");
        renderChatRoom(cached.room, false);
        await jumpToFloor(targetFloorStr, { instant: true, expandThread: true });
        if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid) return;
        saveCurrentRoomToCache();
        return;
      }
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderChatRoom(cached.room, true);
      if (msgsEl) msgsEl.scrollTop = cached.scrollTop || 0;
      scheduleAdjacentPagePrefetch(cached.room, "both");
      if (Date.now() - cached.ts > 20000) {
        const lastPage = getRoomTotalPages(cached.room);
        fetchPostPageDoc(`/post-${pid}-${lastPage}`, { cache: "no-store", ...(openCtrl ? { signal: openCtrl.signal } : {}) }).then((pDoc) => {
          if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid || state.currentRoom !== cached.room) return;
          appendRoomCommentsIncrementally(cached.room, pDoc, lastPage);
          cached.ts = Date.now();
          cached.loadedPages = Array.from(state.loadedPages);
        }).catch(() => {});
      }
      return;
    }

    document.getElementById("nsc-chat-actions")?.replaceChildren();
    const loadingTitleEl = document.getElementById("nsc-chat-title");
    if (loadingTitleEl && itemMeta?.title) {
      loadingTitleEl.textContent = itemMeta.title;
      loadingTitleEl.classList.add("is-copyable");
      loadingTitleEl.title = `复制帖子链接 (${location.origin}/post-${pid}-1)`;
    }
    const loadingRankHost = document.getElementById("nsc-chat-rank-badge");
    if (loadingRankHost) {
      loadingRankHost.innerHTML = "";
      loadingRankHost.style.display = "none";
    }
    if (subEl) subEl.innerHTML = `<span>${targetFloorStr ? `加载中 · 定位 #${escHtml(targetFloorStr)}...` : "加载中..."}</span>`;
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
      let effectiveUrl = url;
      let doc = null;
      try {
        doc = await fetchPostPageDoc(url, {
          ...(openCtrl ? { signal: openCtrl.signal } : {}),
          includeErrorBody: true,
          throwOnError: true,
        });
      } catch (firstErr) {
        if ((firstErr && firstErr.name === "AbortError") || reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) throw firstErr;
        // Deleted floors can make Math.ceil(floorId / 10) overshoot past the real last page; fall back to page 1 to discover real pagination
        const isOvershootCandidate = reqPage > 1 && Boolean(targetFloorStr) && (Number(firstErr?.status) === 404 || /404/i.test(String(firstErr?.message || "")));
        if (!isOvershootCandidate) throw firstErr;
        effectiveUrl = `/post-${pid}-1`;
        doc = await fetchPostPageDoc(effectiveUrl, {
          ...(openCtrl ? { signal: openCtrl.signal } : {}),
          includeErrorBody: true,
          throwOnError: true,
        });
      }
      if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid) return;
      // HTTP 200 overshoot page with zero comments -> fall back to page 1 so real room.pages are discovered
      if (reqPage > 1 && targetFloorStr && effectiveUrl === url) {
        const fetchedComments = typeof doc.querySelectorAll === "function" ? doc.querySelectorAll("ul.comments li.content-item").length : 1;
        if (fetchedComments === 0) {
          try {
            const p1Doc = await fetchPostPageDoc(`/post-${pid}-1`, {
              ...(openCtrl ? { signal: openCtrl.signal } : {}),
              includeErrorBody: true,
              throwOnError: true,
            });
            if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid) return;
            doc = p1Doc;
            effectiveUrl = `/post-${pid}-1`;
          } catch (_) {}
        }
      }
      if (state._openPostAbortCtrl === openCtrl) state._openPostAbortCtrl = null;
      if (reqSeq !== state.chatViewSeq || (openCtrl && openCtrl.signal.aborted) || state.activePmPeer || state.currentPostId !== pid) return;
      const rendered = renderPostDocument(doc, effectiveUrl, pid === state.nativePostId, itemMeta, {
        bumpSeq: false,
        skipPrefetch: Boolean(targetFloorStr),
        deferRender: Boolean(targetFloorStr),
      });
      if (rendered === false) {
        if (msgsEl) msgsEl.classList.remove("is-switching");
        return;
      }
      if (targetFloorStr && state.currentRoom) {
        const room = state.currentRoom;
        const onOpenView = () => reqSeq === state.chatViewSeq && !(openCtrl && openCtrl.signal.aborted) && !state.activePmPeer && state.currentPostId === pid && state.currentRoom === room;
        state._suppressWaterfallUntil = Date.now() + 1800;
        if (!roomContainsTargetFloor(room, targetFloorStr)) {
          if (subEl) subEl.innerHTML = `<span>定位 #${escHtml(targetFloorStr)} 楼中...</span>`;
          const probeRes = await probeRoomForTargetFloor(room, targetFloorStr, { onJumpView: onOpenView });
          if (!onOpenView() || probeRes.aborted) return;
          if (probeRes.found && probeRes.foundPageNum > 0) {
            room.currentPageNum = probeRes.foundPageNum;
            room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
          }
        }
        if (roomContainsTargetFloor(room, targetFloorStr)) {
          await ensureThreadParentLoadedForFloor(room, targetFloorStr, reqSeq, onOpenView);
          if (!onOpenView()) return;
        }
        if (msgsEl) msgsEl.classList.remove("is-switching");
        renderChatRoom(room, false);
        if (roomContainsTargetFloor(room, targetFloorStr)) {
          await jumpToFloor(targetFloorStr, { instant: true, expandThread: true });
          if (!onOpenView()) return;
        }
        scheduleAdjacentPagePrefetch(room, "both");
      } else if (msgsEl) {
        msgsEl.classList.remove("is-switching");
      }
      saveCurrentRoomToCache();
    } catch (err) {
      if (state._openPostAbortCtrl === openCtrl) state._openPostAbortCtrl = null;
      if ((err && err.name === "AbortError") || reqSeq !== state.chatViewSeq || state.activePmPeer || state.currentPostId !== pid) return;
      const accessInfo = classifyPostAccessFailure(err, null);
      if (accessInfo) {
        renderPostAccessNotice(msgsEl, subEl, accessInfo, { itemMeta });
        return;
      }
      if (subEl) subEl.innerHTML = "<span>加载失败</span>";
      if (msgsEl) {
        msgsEl.classList.remove("is-switching");
        msgsEl.innerHTML = `<div class="nsc-empty-state">加载失败：${escHtml(err.message)}</div>`;
      }
    }
  }

  function renderPostDocument(doc, url, isNativePage, itemHint = null, opts = {}) {
    if (opts.bumpSeq !== false) {
      ++state.chatViewSeq;
      if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    }
    if ((!state.currentUser || !state.currentUserId) && typeof detectCurrentUser === "function") detectCurrentUser();
    state.activePmPeer = null;
    const safeUrlNorm = typeof normalizePostUrl === "function" ? normalizePostUrl(url, itemHint?.postId) : url;
    const pid = getPostIdFromPath(safeUrlNorm || url);
    const pageNum = parsePageNumFromUrl(safeUrlNorm || url);
    state.currentPostId = pid;
    state.currentPostUrl = safeUrlNorm || url;
    state.loadedPages = new Set([pageNum]);
    state.loadingNextPage = false;
    state.loadingPrevPage = false;

    const titleWrap = doc.querySelector(".nsk-post .post-title");
    const titleEl = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
    const opNode = doc.querySelector(".nsk-post .content-item");
    const allCommentEls = Array.from(doc.querySelectorAll("ul.comments li.content-item"));
    if (!opNode && allCommentEls.length === 0) {
      const accessInfo = classifyPostAccessFailure(null, doc);
      if (accessInfo) {
        const msgsEl = document.getElementById("nsc-chat-messages");
        const subEl = document.getElementById("nsc-chat-subtitle");
        renderPostAccessNotice(msgsEl, subEl, accessInfo, { itemMeta: itemHint });
        return false;
      }
    }

    const extractedTitleRank = typeof extractPostTitleAndRank === "function"
      ? extractPostTitleAndRank(titleWrap || doc, titleEl, doc)
      : { title: titleEl ? titleEl.textContent.trim() : "", rank: typeof extractPostRankFromDoc === "function" ? extractPostRankFromDoc(doc) : 0, rankKnown: false };
    const title = extractedTitleRank.title || (itemHint && itemHint.title) || doc.title || "帖子详情";
    const rank = extractedTitleRank.rankKnown
      ? extractedTitleRank.rank
      : (extractedTitleRank.rank || (typeof normalizePostRank === "function" ? normalizePostRank(itemHint?.rank) : 0));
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

    const pdReplyRaw = pd?.comments_count ?? pd?.commentCount ?? pd?.replyCount ?? pd?.repliesCount;
    const pdReplyNum = pdReplyRaw !== undefined && pdReplyRaw !== null && pdReplyRaw !== "" ? Number(pdReplyRaw) : NaN;
    const isSinglePageComplete = pages.length <= 1 && pageNum === 1;
    let exactReplyCount = false;
    let liveReplies = 0;
    if (Number.isFinite(pdReplyNum) && pdReplyNum >= 0) {
      liveReplies = Math.floor(pdReplyNum);
      exactReplyCount = true;
    } else if (isSinglePageComplete) {
      liveReplies = flatComments.length;
      exactReplyCount = true;
    } else if (itemHint && Number.isFinite(Number(itemHint.replies)) && Number(itemHint.replies) > 0) {
      liveReplies = Math.max(Math.floor(Number(itemHint.replies)), flatComments.length);
      exactReplyCount = true;
    } else {
      liveReplies = flatComments.length;
    }

    markPostOpenedAsRead({
      postId: pid,
      url: safeUrlNorm || url,
      title,
      author: (opObj && opObj.author) || state.opAuthor || (itemHint && itemHint.author) || "",
      avatar: (opObj && opObj.avatar) || (itemHint && itemHint.avatar) || "",
      category: catName,
      rank,
      replies: liveReplies,
    }, { exact: exactReplyCount });
    if (typeof updateTopicListSelection === "function") {
      updateTopicListSelection(pid);
    }
    if (title && typeof document !== "undefined") {
      try { document.title = `${title} - NodeSeek`; } catch (_) {}
    }

    state.currentRoom = { pid, url: safeUrlNorm || url, title, catName, pages, opObj, opAuthor, opUid, flatComments, isNativePage, currentPageNum: pageNum, rank, replyCount: liveReplies };
    if (opts.deferRender) {
      const deferTitleEl = document.getElementById("nsc-chat-title");
      if (deferTitleEl && title) {
        deferTitleEl.textContent = title;
        deferTitleEl.classList.add("is-copyable");
        deferTitleEl.title = `复制帖子链接 (${location.origin}/post-${pid}-1)`;
      }
    } else {
      renderChatRoom(state.currentRoom);
    }
    if (!opts.skipPrefetch && !opts.deferRender) {
      scheduleAdjacentPagePrefetch(state.currentRoom, "both");
    }
    if ((!state.currentUser || !state.currentUserId) && typeof ensureCurrentUserId === "function") {
      const prevUid = state.currentUserId;
      const prevUser = state.currentUser;
      ensureCurrentUserId().then((resolved) => {
        if (
          resolved &&
          (state.currentUserId !== prevUid || state.currentUser !== prevUser) &&
          state.currentRoom &&
          !state.activePmPeer &&
          String(state.currentRoom.pid) === String(pid)
        ) {
          const activeJump = _activeJumpTarget && String(_activeJumpTarget.pid) === String(pid) ? _activeJumpTarget.floorId : "";
          renderChatRoom(state.currentRoom, true);
          if (activeJump) {
            jumpToFloor(activeJump, { instant: true, expandThread: true });
          }
        }
      });
    }
    return true;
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
    const isWarmHit = Boolean(peekPrefetchedPostPageDoc(nextPageObj.href));
    if (footerTip && !isWarmHit) footerTip.textContent = `正在瀑布流加载第 ${nextPageObj.num} 页...`;

    try {
      const doc = await loadPostPageDoc(nextPageObj.href, ctrl ? { signal: ctrl.signal } : {});
      if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const added = appendRoomCommentsIncrementally(room, doc, nextPageObj.num);
      if (added === 0 && footerTip) {
        footerTip.textContent = `已加载第 ${Array.from(state.loadedPages).sort((a, b) => a - b).join("/")} 页`;
      }
      saveCurrentRoomToCache();
      scheduleAdjacentPagePrefetch(room, "next", { delayMs: 260 });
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
    const isWarmHit = Boolean(peekPrefetchedPostPageDoc(prevPageObj.href));
    if (prevTip && !isWarmHit) prevTip.textContent = `正在瀑布流加载第 ${prevPageObj.num} 页...`;

    try {
      const doc = await loadPostPageDoc(prevPageObj.href, ctrl ? { signal: ctrl.signal } : {});
      if (reqSeq !== state.chatViewSeq || (ctrl && ctrl.signal.aborted) || state.activePmPeer || state.currentRoom !== room || state.currentPostId !== room.pid) return;
      const prepended = prependRoomCommentsIncrementally(room, doc, prevPageObj.num);
      if (prepended === 0 && prevTip) {
        prevTip.textContent = `已加载至第 ${prevPageObj.num} 页`;
      }
      saveCurrentRoomToCache();
      scheduleAdjacentPagePrefetch(room, "prev", { delayMs: 260 });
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

  async function probeRoomForTargetFloor(room, targetId, { onJumpView = () => true } = {}) {
    if (!room || !targetId) return { found: false, foundPageNum: 0, aborted: false };
    const escTargetId = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(targetId) : targetId;
    if (state._crossPageAbortCtrl) {
      try { state._crossPageAbortCtrl.abort(); } catch (_) {}
    }
    const jumpCtrl = typeof AbortController === "function" ? new AbortController() : null;
    state._crossPageAbortCtrl = jumpCtrl;
    const targetNum = Number(targetId);
    const isCommentIdTarget = Number.isFinite(targetNum) && targetNum >= 100000;
    const expectedPage = targetId === "0"
      ? 1
      : (!isCommentIdTarget && targetNum > 0 ? Math.max(1, Math.ceil(targetNum / 10)) : 0);
    let foundDuringLoad = false;
    let foundPageNum = 0;

    const isTargetPresent = () =>
      (targetId === "0" && Boolean(room.opObj)) ||
      getRoomThreadComments(room).some((c) => String(c.floorId) === targetId || String(c.commentId || "") === targetId);
    const hasReference = (doc) => {
      if (!doc) return false;
      if (targetId === "0") return Boolean(doc.querySelector(".nsk-post .content-item"));
      if (doc.querySelector(`ul.comments li.content-item[id="${escTargetId}"]`)) return true;
      if (doc.querySelector(`ul.comments li.content-item[data-comment-id="${escTargetId}"]`)) return true;
      if (isCommentIdTarget && typeof extractPostMetaFromTempScript === "function") {
        const metaMap = extractPostMetaFromTempScript(doc);
        if (metaMap && typeof metaMap.values === "function") {
          for (const m of metaMap.values()) {
            if (String(m?.commentId || m?.comment_id || m?.id || "") === targetId) return true;
          }
        }
      }
      return false;
    };
    const getDocFloorBounds = (doc) => {
      let minF = Infinity;
      let maxF = 0;
      if (doc && typeof doc.querySelectorAll === "function") {
        for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
          const n = parseInt(el.id || "", 10);
          if (Number.isFinite(n) && n > 0) {
            if (n < minF) minF = n;
            if (n > maxF) maxF = n;
          }
        }
      }
      return { min: minF < Infinity ? minF : 0, max: maxF };
    };
    const harvestPages = (doc) => {
      if (!doc || typeof parsePagesFromDoc !== "function") return;
      for (const np of parsePagesFromDoc(doc, room.pid)) {
        if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
      }
      room.pages.sort((a, b) => a.num - b.num);
    };
    const commitTargetDoc = (doc, pNum) => {
      const prevLoaded = new Set(state.loadedPages);
      const minL = prevLoaded.size > 0 ? Math.min(...Array.from(prevLoaded)) : pNum;
      const maxL = prevLoaded.size > 0 ? Math.max(...Array.from(prevLoaded)) : pNum;
      const isContig = prevLoaded.size === 0 || prevLoaded.has(pNum) || pNum === minL - 1 || pNum === maxL + 1;
      if (!isContig) {
        room.flatComments = [];
        if (pNum !== 1) room.opObj = null;
        state.loadedPages = new Set([pNum]);
        room.currentPageNum = pNum;
      }
      mergePostPageComments(room, doc, pNum);
    };

    const triedPages = new Set(state.loadedPages);
    const getMaxKnownPage = () => room.pages.reduce((m, p) => Math.max(m, Number(p.num) || 1), Math.max(1, ...Array.from(state.loadedPages)));
    let lowPage = 1;
    let highPage = getMaxKnownPage();

    // Narrow [lowPage, highPage] using floor ranges already loaded in room
    if (!isCommentIdTarget && targetNum > 0 && Array.isArray(room.flatComments) && room.flatComments.length > 0) {
      const pageBounds = new Map();
      for (const c of room.flatComments) {
        const pn = Number(c.pageNum) || 0;
        const fn = Number(c.floorId) || 0;
        if (pn > 0 && fn > 0 && state.loadedPages.has(pn)) {
          const cur = pageBounds.get(pn) || { min: Infinity, max: 0 };
          if (fn < cur.min) cur.min = fn;
          if (fn > cur.max) cur.max = fn;
          pageBounds.set(pn, cur);
        }
      }
      for (const [pn, b] of pageBounds.entries()) {
        if (b.min < Infinity && targetNum < b.min) highPage = Math.min(highPage, pn - 1);
        if (b.max > 0 && targetNum > b.max) lowPage = Math.max(lowPage, pn + 1);
      }
    }

    const pickNextProbePage = () => {
      highPage = Math.min(highPage, getMaxKnownPage());
      if (targetId === "0" && !triedPages.has(1)) return 1;
      const candidates = [];
      const maxKnown = getMaxKnownPage();
      for (let pn = 1; pn <= maxKnown; pn++) {
        if (!triedPages.has(pn)) candidates.push(pn);
      }
      if (candidates.length === 0) return 0;

      if (isCommentIdTarget) {
        // Notification commentIds are usually recent -> scan from newest page backward
        return candidates[candidates.length - 1];
      }
      const inRange = candidates.filter((pn) => pn >= lowPage && pn <= highPage);
      if (inRange.length === 0) return 0;
      const clampedExp = expectedPage > 0 ? Math.min(highPage, Math.max(lowPage, expectedPage)) : inRange[inRange.length - 1];
      if (inRange.includes(clampedExp)) return clampedExp;
      if (inRange.length > 3) {
        const midIdx = Math.floor((inRange.length - 1) / 2);
        const nearExp = inRange.reduce((best, pn) => (
          Math.abs(pn - clampedExp) < Math.abs(best - clampedExp) ||
          (Math.abs(pn - clampedExp) === Math.abs(best - clampedExp) && pn < best)
            ? pn
            : best
        ), inRange[0]);
        return Math.abs(nearExp - clampedExp) <= 2 ? nearExp : inRange[midIdx];
      }
      return inRange.reduce((best, pn) => (
        Math.abs(pn - clampedExp) < Math.abs(best - clampedExp) ||
        (Math.abs(pn - clampedExp) === Math.abs(best - clampedExp) && pn < best)
          ? pn
          : best
      ), inRange[inRange.length - 1]);
    };

    try {
      const MAX_JUMP_SCAN_PAGES = 15;
      let scanned = 0;
      while (scanned < MAX_JUMP_SCAN_PAGES) {
        if (!onJumpView() || (jumpCtrl && jumpCtrl.signal.aborted)) {
          return { found: false, foundPageNum: 0, aborted: true };
        }
        const probePage = pickNextProbePage();
        if (!probePage) break;
        triedPages.add(probePage);
        scanned++;
        state._suppressWaterfallUntil = Date.now() + 1400;
        const pageObj = room.pages.find((p) => p.num === probePage);
        const probeHref = (pageObj && pageObj.href) || `/post-${room.pid}-${probePage}`;
        try {
          const doc = await fetchPostPageDoc(probeHref, { signal: jumpCtrl ? jumpCtrl.signal : undefined });
          if (!onJumpView() || (jumpCtrl && jumpCtrl.signal.aborted)) {
            return { found: false, foundPageNum: 0, aborted: true };
          }
          harvestPages(doc);
          if (hasReference(doc)) {
            commitTargetDoc(doc, probePage);
            foundDuringLoad = isTargetPresent();
            if (foundDuringLoad) {
              foundPageNum = probePage;
              break;
            }
          } else if (!isCommentIdTarget && targetNum > 0) {
            const bounds = getDocFloorBounds(doc);
            if (bounds.min > 0 && targetNum < bounds.min) {
              highPage = Math.min(highPage, probePage - 1);
            } else if (bounds.max > 0 && targetNum > bounds.max) {
              lowPage = Math.max(lowPage, probePage + 1);
            }
          }
          if (scanned < MAX_JUMP_SCAN_PAGES) {
            await new Promise((r) => setTimeout(r, 80));
          }
        } catch (err) {
          if ((err && err.name === "AbortError") || (jumpCtrl && jumpCtrl.signal.aborted) || !onJumpView()) {
            return { found: false, foundPageNum: 0, aborted: true };
          }
          if (!isCommentIdTarget && probePage >= highPage) highPage = Math.min(highPage, probePage - 1);
        }
      }
    } finally {
      if (state._crossPageAbortCtrl === jumpCtrl) state._crossPageAbortCtrl = null;
    }

    if (!onJumpView()) return { found: false, foundPageNum: 0, aborted: true };
    return { found: foundDuringLoad || isTargetPresent(), foundPageNum, aborted: false };
  }

  async function jumpToFloor(floorNumStr, { instant = false, current, expandThread = false } = {}) {
    const targetId = String(floorNumStr || "").replace(/[^\d]/g, "");
    if (!targetId || state.activePmPeer) {
      state._lastJumpOutcome = "not-found";
      return false;
    }
    if (current && !current()) {
      state._lastJumpOutcome = "aborted";
      return null;
    }

    const msgsEl = document.getElementById("nsc-chat-messages");
    const escTargetId = CSS.escape(targetId);
    const findFloorTarget = () =>
      (msgsEl && (msgsEl.querySelector(`[data-floor="${escTargetId}"]`) || msgsEl.querySelector(`[data-comment-id="${escTargetId}"]`))) ||
      document.getElementById(`nsc-floor-${targetId}`);
    let target = findFloorTarget();

    // If the target floor is already loaded in memory inside a dehydrated page chunk, hydrate synchronously with zero network roundtrip
    if (!target && state.currentRoom && typeof ensurePageChunkHydratedForTarget === "function") {
      if (ensurePageChunkHydratedForTarget(state.currentRoom, targetId, msgsEl)) {
        const targetPage = state.currentRoom._floorToChunkPage?.get(targetId);
        if (targetPage) {
          state.currentRoom.currentPageNum = targetPage;
          if (typeof reconcileChatPageChunks === "function") reconcileChatPageChunks(state.currentRoom, msgsEl, targetPage);
          syncChatPagerUi(state.currentRoom);
          syncPageRailUi(state.currentRoom);
        }
        target = findFloorTarget();
      }
    }

    // Reuse an already in-flight cross-page probe for the exact same pid + targetFloor instead of aborting ourselves
    if (!target && state.currentRoom) {
      const probeKey = `${state.currentRoom.pid}:${targetId}`;
      if (
        _activeJumpProbeKey === probeKey &&
        _activeJumpProbePromise &&
        _activeJumpProbeSeq === state.chatViewSeq &&
        _activeJumpTarget &&
        _activeJumpTarget.pid === String(state.currentRoom.pid) &&
        _activeJumpTarget.floorId === targetId
      ) {
        return _activeJumpProbePromise;
      }
    }

    state._suppressWaterfallUntil = Date.now() + 900;
    const myJumpSeq = ++_jumpAttemptSeq;
    const jump = { pid: String(state.currentPostId || ""), floorId: targetId, ts: Date.now(), current, expandThread };
    _activeJumpTarget = jump;
    const isCurrent = () => _activeJumpTarget === jump && (!current || current());
    const setOutcome = (outcome) => {
      if (myJumpSeq === _jumpAttemptSeq) state._lastJumpOutcome = outcome;
    };

    const finishJumpToTarget = (el) => {
      if (!isCurrent()) {
        setOutcome("aborted");
        return null;
      }
      if (!el) {
        setOutcome("not-found");
        return false;
      }
      const hiddenThread = el.closest(".nsc-thread-wrap.is-collapsed") ||
        (expandThread ? el.querySelector(".nsc-thread-wrap.is-collapsed") : null);
      if (hiddenThread) {
        hiddenThread.classList.remove("is-collapsed");
        if (typeof refreshCollapsibleBlockquotes === "function") {
          refreshCollapsibleBlockquotes(hiddenThread);
        }
        const parentMsg = hiddenThread.closest(".nsc-msg");
        if (parentMsg) {
          if (parentMsg.dataset.floor) _expandedThreadFloors.add(String(parentMsg.dataset.floor));
          const pill = parentMsg.querySelector('.nsc-react-pill.is-reply[data-thread-toggle="1"]');
          const sp = pill && pill.querySelector("span");
          if (sp) sp.textContent = `${pill.dataset.count} 条回复 ▾`;
        }
      }
      const hiddenMsg = el.closest(".nsc-msg.is-hidden-filter");
      if (hiddenMsg || el.classList.contains("is-hidden-filter")) {
        state.onlyOp = false;
        state.onlyMember = "";
        applyMessageFilters();
      }
      let needDelayFlash = false;
      const scrollToTarget = (behaviorMode) => {
        if (!isCurrent() || !msgsEl || !el.isConnected) return false;
        const cRect = msgsEl.getBoundingClientRect();
        const tRect = el.getBoundingClientRect();
        const viewH = msgsEl.clientHeight || cRect.height || 0;
        const idealOffset = Math.max(24, (viewH - tRect.height) / 2);
        const targetTop = msgsEl.scrollTop + (tRect.top - cRect.top) - idealOffset;
        const dist = Math.abs(tRect.top - cRect.top - idealOffset);
        const inViewport = viewH > 0 && tRect.top >= cRect.top + 8 && tRect.bottom <= cRect.top + viewH - 8;
        needDelayFlash = behaviorMode === "smooth" && !inViewport && dist > 60;
        msgsEl.scrollTo({ top: Math.max(0, targetTop), behavior: behaviorMode });
        return dist > 6;
      };
      const isTallThread = Boolean(msgsEl && msgsEl.classList && msgsEl.classList.contains("is-tall-thread"));
      state._suppressWaterfallUntil = Date.now() + 900;
      const useInstant = instant || isTallThread;
      scrollToTarget(useInstant ? "auto" : "smooth");
      if (useInstant && typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          if (scrollToTarget("auto") && isTallThread) {
            requestAnimationFrame(() => scrollToTarget("auto"));
          }
        });
      }
      flashFloorElement(el, { replayAfterSmooth: !useInstant && needDelayFlash });
      setOutcome("found");
      return true;
    };

    if (!target && state.currentRoom) {
      const room = state.currentRoom;
      const jumpSeq = state.chatViewSeq;
      const probeKey = `${room.pid}:${targetId}`;
      const onJumpView = () => isCurrent() && jumpSeq === state.chatViewSeq && !state.activePmPeer && state.currentRoom === room && state.currentPostId === room.pid;
      const subEl = document.getElementById("nsc-chat-subtitle");
      if (subEl) subEl.innerHTML = `<span>定位 #${escHtml(targetId)} 楼中...</span>`;

      let renderedRoom = false;
      const probePromise = (async () => {
        try {
          const probeRes = await probeRoomForTargetFloor(room, targetId, { onJumpView });
          if (probeRes.aborted || !onJumpView()) {
            setOutcome("aborted");
            return null;
          }
          if (!probeRes.found) {
            setOutcome("not-found");
            return false;
          }
          if (probeRes.foundPageNum > 0) room.currentPageNum = probeRes.foundPageNum;
          room.flatComments.sort((a, b) => (a.pageNum - b.pageNum) || (Number(a.floorId) - Number(b.floorId)));
          await ensureThreadParentLoadedForFloor(room, targetId, jumpSeq, onJumpView);
          if (!onJumpView()) {
            setOutcome("aborted");
            return null;
          }
          renderChatRoom(room, true);
          renderedRoom = true;
          const resolvedEl =
            (msgsEl && (msgsEl.querySelector(`[data-floor="${escTargetId}"]`) || msgsEl.querySelector(`[data-comment-id="${escTargetId}"]`))) ||
            document.getElementById(`nsc-floor-${targetId}`);
          return finishJumpToTarget(resolvedEl);
        } finally {
          if (_activeJumpProbePromise === probePromise) {
            _activeJumpProbeKey = "";
            _activeJumpProbePromise = null;
            _activeJumpProbeSeq = 0;
            if (!renderedRoom && !state.activePmPeer && state.currentRoom === room && state.currentPostId === room.pid && typeof syncChatSubtitleStats === "function") {
              syncChatSubtitleStats(room);
            }
          }
        }
      })();
      _activeJumpProbeKey = probeKey;
      _activeJumpProbePromise = probePromise;
      _activeJumpProbeSeq = jumpSeq;
      return probePromise;
    }

    return finishJumpToTarget(target);
  }
