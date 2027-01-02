  function getContentItemKey(it, kind) {
    if (!it) return "";
    if (kind === "comments") {
      const pid = String(it.post_id || "");
      const hasFloor = it.floor_id !== undefined && it.floor_id !== null && it.floor_id !== "";
      const fid = hasFloor ? Number(it.floor_id) : (it.id || it.created_at || "");
      return `${pid}_${fid}`;
    }
    return String(it.post_id || it.postId || it.id || "");
  }

  const IDX_IDB_TTL_MS = 7 * 24 * 3600 * 1000;
  const _idxDefaultNscIdbGet = typeof nscIdbGet === "function" ? nscIdbGet : null;
  const _contentIndexIdbWatermark = new Map();
  function getIdxIdbKey(uid, kind) {
    return `idx_${uid}_${kind}`;
  }

  function shouldBlockContentIndexDowngrade(existing, nextFull, nextItemsLen, nextPage) {
    if (!existing) return false;
    const ts = Number(existing.ts) || 0;
    if (ts && Date.now() - ts > IDX_IDB_TTL_MS) return false;
    const existingFull = Boolean(existing.fullIndexed);
    const existingLen = Array.isArray(existing.items) ? existing.items.length : (Number(existing.itemsLen) || 0);
    const existingPage = Number(existing.page) || 0;
    if (existingFull && !nextFull) return true;
    if (!nextFull && (existingLen > nextItemsLen || (existingPage > nextPage && existingLen >= nextItemsLen))) {
      return true;
    }
    return false;
  }

  async function saveContentIndexToIdb(uid, kind, st, opts = {}) {
    if (!uid || !kind || !st || typeof nscIdbSet !== "function") return false;
    const force = Boolean(opts && opts.force);
    const nextItems = Array.isArray(st.items) ? st.items : [];
    const nextPage = Number(st.page) || 0;
    const nextNoMore = Boolean(st.noMore);
    const nextFull = Boolean(st.fullIndexed);
    const key = getIdxIdbKey(uid, kind);
    try {
      if (!force) {
        const canReadIdb = typeof nscIdbGet === "function" && (
          nscIdbGet !== _idxDefaultNscIdbGet || typeof indexedDB !== "undefined"
        );
        const existing = canReadIdb
          ? await nscIdbGet(key)
          : (_contentIndexIdbWatermark.get(key) || null);
        if (shouldBlockContentIndexDowngrade(existing, nextFull, nextItems.length, nextPage)) {
          return false;
        }
      }
      const nowTs = Date.now();
      await nscIdbSet(key, {
        items: nextItems,
        page: nextPage,
        noMore: nextNoMore,
        fullIndexed: nextFull,
        ts: nowTs,
      });
      _contentIndexIdbWatermark.set(key, {
        fullIndexed: nextFull,
        itemsLen: nextItems.length,
        page: nextPage,
        ts: nowTs,
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function hydrateContentIndexFromIdb(uid, kind, st) {
    if (!uid || !kind || !st || st._idbHydrated || st._idbHydrating || typeof nscIdbGet !== "function") return false;
    st._idbHydrating = true;
    try {
      const key = getIdxIdbKey(uid, kind);
      const cached = await nscIdbGet(key);
      st._idbHydrated = true;
      if (!cached || !Array.isArray(cached.items)) return false;
      if (cached.ts && Date.now() - cached.ts > IDX_IDB_TTL_MS) return false;
      if (cached.items.length === 0 && !cached.fullIndexed && !cached.noMore) return false;
      _contentIndexIdbWatermark.set(key, {
        fullIndexed: Boolean(cached.fullIndexed),
        itemsLen: cached.items.length,
        page: Number(cached.page) || 0,
        ts: cached.ts || Date.now(),
      });
      const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
      for (const r of cached.items) {
        const k = getContentItemKey(r, kind);
        if (k && !seen.has(k)) {
          seen.add(k);
          st.items.push(r);
        }
      }
      st.page = Math.max(Number(st.page) || 0, Number(cached.page) || 0);
      if (cached.noMore) st.noMore = true;
      if (cached.fullIndexed) st.fullIndexed = true;
      if (kind === "collections") {
        for (const r of st.items) {
          const pid = String(r.post_id || r.postId || r.id || "");
          if (pid) state.collectedSet.add(pid);
        }
        state.collectionsLoaded = true;
      }
      return true;
    } catch (_) {
      st._idbHydrated = true;
      return false;
    } finally {
      st._idbHydrating = false;
    }
  }

  function buildContentListUrl(uid, kind, page) {
    if (kind === "comments") return `/api/content/list-comments?uid=${encodeURIComponent(uid)}&page=${page}`;
    if (kind === "collections") return `/api/statistics/list-collection?page=${page}`;
    return `/api/content/list-discussions?uid=${encodeURIComponent(uid)}&page=${page}`;
  }

  function extractContentRows(json, kind) {
    if (!json) return [];
    if (kind === "comments") return json.comments || json.data || json.list || [];
    if (kind === "collections") return json.collections || json.data || json.list || [];
    return json.discussions || json.data || json.list || [];
  }

  // Space lists and recent speech share the first comments page, not a partial IDB index.
  const _firstCommentReads = createKeyedInFlight();
  const _firstCommentPages = new Map();
  let _firstCommentController;

  function readContentPage(uid, kind, page, refresh = false, pageSignal = undefined) {
    if (pageSignal?.aborted) {
      return Promise.reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
    }
    const url = buildContentListUrl(uid, kind, page);
    if (kind !== "comments" || page !== 1) {
      const reqOpts = {};
      if (refresh) reqOpts.cache = "no-store";
      if (pageSignal) reqOpts.signal = pageSignal;
      return apiGetJson(url, Object.keys(reqOpts).length > 0 ? reqOpts : undefined).then((json) => extractContentRows(json, kind));
    }
    const cached = _firstCommentPages.get(url);
    if (!refresh && cached?.until > Date.now()) return Promise.resolve(cached.rows);
    const generation = _spaceTimeGeneration;
    const signal = (_firstCommentController ||= typeof AbortController === "function" ? new AbortController() : null)?.signal;
    const sharedPromise = _firstCommentReads.run(url, async () => {
      const json = await apiGetJson(url, refresh ? { signal, cache: "no-store" } : { signal });
      const rows = extractContentRows(json, kind);
      if (generation !== _spaceTimeGeneration || json?.success === false ||
          ![json?.comments, json?.data, json?.list].some(Array.isArray) || !Array.isArray(rows)) {
        throw new Error("评论列表读取失败");
      }
      _firstCommentPages.delete(url);
      _firstCommentPages.set(url, { rows, until: Date.now() + 60000 });
      while (_firstCommentPages.size > 100) _firstCommentPages.delete(_firstCommentPages.keys().next().value);
      return rows;
    });
    if (!pageSignal || typeof pageSignal.addEventListener !== "function") return sharedPromise;
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
      pageSignal.addEventListener("abort", onAbort, { once: true });
      sharedPromise.then(
        (res) => { pageSignal.removeEventListener?.("abort", onAbort); resolve(res); },
        (err) => { pageSignal.removeEventListener?.("abort", onAbort); reject(err); }
      );
    });
  }

  function syncCollectionsCacheIfNeeded(kind, items) {
    if (kind !== "collections") return;
    for (const r of items || []) {
      const pid = String(r.post_id || r.postId || r.id || "");
      if (pid) state.collectedSet.add(pid);
    }
    state.collectionsLoaded = true;
    saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 1000));
  }

  function closeUserSpaceModal() {
    const bd = document.getElementById("nsc-space-backdrop");
    if (bd) {
      bd.classList.remove("is-open");
      const bodyEl = typeof bd.querySelector === "function" ? bd.querySelector("#nsc-space-body") : null;
      if (bodyEl && typeof clearSpaceTimeScope === "function") clearSpaceTimeScope(bodyEl);
      if (typeof cleanupHubIframes === "function") cleanupHubIframes(bd);
    }
    const curStore = _spaceModalState && _spaceModalState.uid ? _userSpaceCache.get(String(_spaceModalState.uid)) : null;
    if (curStore) {
      abortControlledIndex(curStore.posts);
      abortControlledIndex(curStore.comments);
    }
  }

  function mergeSpaceRowCarryMeta(freshRow, oldRow) {
    if (!freshRow || !oldRow || typeof freshRow !== "object" || typeof oldRow !== "object") return freshRow;
    const merged = { ...freshRow };
    for (const k of ["created_at", "createdAt", "time", "post_time", "pub_time"]) {
      if (!merged[k] && oldRow[k]) merged[k] = oldRow[k];
    }
    return merged;
  }

  function abortControlledIndex(st) {
    if (!st) return;
    st._stopRequested = true;
    if (st._indexAbortCtrl) {
      try { st._indexAbortCtrl.abort(); } catch (_) {}
      st._indexAbortCtrl = null;
    }
    if (st._headSyncAbortCtrl) {
      try { st._headSyncAbortCtrl.abort(); } catch (_) {}
      st._headSyncAbortCtrl = null;
    }
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
  }

  function sleepWithIndexSignal(ms, signal) {
    if (!signal) return new Promise((r) => setTimeout(r, ms));
    if (signal.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        signal.removeEventListener?.("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      signal.addEventListener?.("abort", onAbort, { once: true });
    });
  }

  async function runControlledContentIndex({ st, uid, kind, mode = "auto", isStale, onUpdate }) {
    if (!st || !uid || st.fullLoading) return;
    if (st._headSyncAbortCtrl) {
      try { st._headSyncAbortCtrl.abort(); } catch (_) {}
      st._headSyncAbortCtrl = null;
    }
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    if (st.loading) {
      st._pageSeq = (st._pageSeq || 0) + 1;
      st._hubSeq = (st._hubSeq || 0) + 1;
      st.loading = false;
    }
    if (st.searchQuery === undefined) st.searchQuery = "";
    const runMode = mode === "sync" ? "sync" : mode === "full" ? "full" : (st.fullIndexed || st.noMore ? "sync" : "full");
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._indexAbortCtrl = ctrl;
    st._stopRequested = false;
    const shouldStop = () => Boolean(st._stopRequested || ctrl?.signal?.aborted || isStale());
    st._indexMode = runMode;
    st.fullLoading = true;
    st.error = null;
    st.fullProgress = runMode === "sync" ? "增量同步中..." : "正在准备全量索引...";
    if (typeof onUpdate === "function") onUpdate();

    let pagesProcessed = 0;
    let idbDirty = false;
    try {
      if (runMode === "sync") {
        // NodeSeek 分页新帖永远位于第 1 页、旧帖自动后移：增量必须从第 1 页起绕过缓存向后扫，直到页尾连续命中既有记录或无新增
        const existingIndex = new Map();
        for (let i = 0; i < st.items.length; i++) {
          const k = getContentItemKey(st.items[i], kind);
          if (k && !existingIndex.has(k)) existingIndex.set(k, i);
        }
        const initialKnownCount = existingIndex.size;
        const existingKeys = new Set(existingIndex.keys());
        let insertOffset = 0;
        let newlyTotal = 0;
        let page = 1;
        while (!shouldStop()) {
          const rows = await readContentPage(uid, kind, page, true, ctrl?.signal);
          if (shouldStop()) break;
          if (!Array.isArray(rows) || rows.length === 0) {
            if (initialKnownCount === 0 && !shouldStop()) {
              st.noMore = true;
              st.fullIndexed = true;
              idbDirty = true;
            }
            break;
          }
          let hitExisting = false;
          let consecutiveKnown = 0;
          const pageNew = [];
          for (const r of rows) {
            const k = getContentItemKey(r, kind);
            if (!k) continue;
            if (existingKeys.has(k)) {
              hitExisting = true;
              consecutiveKnown++;
              const curIdx = existingIndex.get(k);
              if (curIdx !== undefined && st.items[curIdx]) {
                st.items[curIdx] = mergeSpaceRowCarryMeta(r, st.items[curIdx]);
              }
            } else {
              existingKeys.add(k);
              consecutiveKnown = 0;
              pageNew.push(r);
            }
          }
          if (pageNew.length > 0) {
            st.items.splice(insertOffset, 0, ...pageNew);
            // 更新后续既有索引偏移，确保多页同步时元数据合并精准
            if (existingIndex.size > 0) {
              existingIndex.clear();
              for (let i = 0; i < st.items.length; i++) {
                const k = getContentItemKey(st.items[i], kind);
                if (k && !existingIndex.has(k)) existingIndex.set(k, i);
              }
            }
            insertOffset += pageNew.length;
            newlyTotal += pageNew.length;
            syncCollectionsCacheIfNeeded(kind, pageNew);
            idbDirty = true;
          }
          st.page = Math.max(Number(st.page) || 0, page);
          pagesProcessed++;
          if (pagesProcessed % 5 === 0 && idbDirty) {
            idbDirty = false;
            await saveContentIndexToIdb(uid, kind, st);
          }
          st.fullProgress = `增量同步第 ${page} 页 (+${newlyTotal})`;
          if (!shouldStop() && typeof onUpdate === "function") onUpdate();
          const cleanlyOverlapped = initialKnownCount > 0 && (pageNew.length === 0 || (hitExisting && consecutiveKnown >= 3));
          if (cleanlyOverlapped || rows.length < 15 || shouldStop()) {
            if (rows.length < 15 && !shouldStop()) {
              st.noMore = true;
              st.fullIndexed = true;
              idbDirty = true;
            }
            break;
          }
          page++;
          await sleepWithIndexSignal(150, ctrl?.signal);
        }
        if (!shouldStop()) st._lastHeadSyncTs = Date.now();
      } else {
        // 全量索引一律从第 1 页重新扫描（保留旧缓存中的已解析时间戳），避免偏移分页下跳过第 1 页最新帖或漏掉后移旧帖
        const oldByKey = new Map();
        for (const it of st.items || []) {
          const k = getContentItemKey(it, kind);
          if (k && !oldByKey.has(k)) oldByKey.set(k, it);
        }
        const baseItemsSnapshot = [];
        let nextPage = 1;
        let contiguousPage = 0;
        const completedPages = new Set();
        const pageBuckets = new Map();
        let done = false;
        let hasError = false;
        let hasAnyFreshPage = false;
        const seen = new Set();
        const flushOrderedPages = () => {
          if (!hasAnyFreshPage) return;
          const ordered = typeof mergeIndexedPagesOrdered === "function"
            ? mergeIndexedPagesOrdered(baseItemsSnapshot, pageBuckets, contiguousPage, (x) => getContentItemKey(x, kind))
            : st.items;
          st.items = ordered;
        };

        const worker = async () => {
          while (!done && !shouldStop()) {
            const curPage = nextPage++;
            try {
              const rows = await readContentPage(uid, kind, curPage, true, ctrl?.signal);
              if (shouldStop()) break;
              if (!Array.isArray(rows) || rows.length === 0) {
                if (curPage === 1 && !hasAnyFreshPage) {
                  hasAnyFreshPage = true;
                  st.items = [];
                }
                done = true;
                break;
              }
              const pageNew = [];
              for (const r of rows) {
                const k = getContentItemKey(r, kind);
                if (!k || seen.has(k)) continue;
                seen.add(k);
                pageNew.push(mergeSpaceRowCarryMeta(r, oldByKey.get(k)));
              }
              hasAnyFreshPage = true;
              pageBuckets.set(curPage, pageNew);
              if (pageNew.length > 0) {
                syncCollectionsCacheIfNeeded(kind, pageNew);
                idbDirty = true;
              }
              completedPages.add(curPage);
              while (completedPages.has(contiguousPage + 1)) {
                contiguousPage++;
              }
              flushOrderedPages();
              st.page = contiguousPage;
              idbDirty = true;
              pagesProcessed++;
              if (pagesProcessed % 5 === 0 && idbDirty) {
                idbDirty = false;
                await saveContentIndexToIdb(uid, kind, st);
              }
              st.fullProgress = `全量索引第 ${curPage} 页 · 已获取 ${st.items.length} 条`;
              if (!shouldStop() && typeof onUpdate === "function") onUpdate();
              if (rows.length < 15) {
                done = true;
                break;
              }
              if (shouldStop()) break;
              await sleepWithIndexSignal(150, ctrl?.signal);
            } catch (err) {
              if (err?.name === "AbortError" || shouldStop()) {
                done = true;
                break;
              }
              hasError = true;
              done = true;
              throw err;
            }
          }
        };

        await Promise.all([worker(), worker()]);
        // 尾部未连续完成的页面也按页码升序收尾归并
        if (completedPages.size > 0) {
          const maxCompleted = Math.max(...Array.from(completedPages));
          contiguousPage = Math.max(contiguousPage, maxCompleted);
          flushOrderedPages();
        }
        if (!hasError && done && !shouldStop()) {
          st.noMore = true;
          st.fullIndexed = true;
          st._lastHeadSyncTs = Date.now();
          idbDirty = true;
        }
      }
    } catch (err) {
      if (err?.name !== "AbortError" && !shouldStop()) st.error = err.message || "索引失败";
    } finally {
      if (st._indexAbortCtrl === ctrl) st._indexAbortCtrl = null;
      if (idbDirty) {
        await saveContentIndexToIdb(uid, kind, st);
      }
      st.fullLoading = false;
      st.fullProgress = "";
      st._indexMode = "";
      st._stopRequested = false;
      if (!isStale() && typeof onUpdate === "function") onUpdate();
    }
  }

  function runSpaceFullIndex(store, kind, mode = "auto") {
    if (!store || !store.uid) return Promise.resolve();
    const st = kind === "comments" ? store.comments : store.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-space-backdrop");
      return !bd || !bd.classList.contains("is-open") || String(_spaceModalState.uid) !== String(store.uid) || _spaceModalState.tab !== kind;
    };
    return runControlledContentIndex({
      st,
      uid: store.uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserSpaceIfOpen(store.uid);
      },
    });
  }

  function runHubFullIndex(kind, mode = "auto") {
    detectCurrentUser();
    const uid = state.currentUserId;
    if (!uid) return Promise.resolve();
    const st = kind === "comments"
      ? state.hubData.comments
      : kind === "collections"
        ? state.hubData.collections
        : state.hubData.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-hub-backdrop");
      return !bd || !bd.classList.contains("is-open") || state.hubTab !== kind;
    };
    return runControlledContentIndex({
      st,
      uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserHubIfOpen();
      },
    });
  }

  const _userSpaceCache = new Map();
  const MAX_SPACE_CACHE = 15;
  const SPACE_CACHE_TTL_MS = 5 * 60 * 1000;
  const _spaceModalState = { uid: "", info: null, tab: "posts", sigHtml: "" };

  function getOrCreateUserSpaceStore(infoOrUid, nameFallback) {
    const info =
      infoOrUid && typeof infoOrUid === "object"
        ? infoOrUid
        : { uid: String(infoOrUid || "").trim(), name: nameFallback || `用户 #${infoOrUid}`, avatar: infoOrUid ? `/avatar/${infoOrUid}.png` : "" };
    const uid = String((info && info.uid) || "").trim();
    if (!uid) return null;
    const now = Date.now();
    let entry = _userSpaceCache.get(uid);
    if (entry && now - entry.ts < SPACE_CACHE_TTL_MS) {
      _userSpaceCache.delete(uid);
      _userSpaceCache.set(uid, entry);
      if (info && info.name && info.name !== "Seeker" && !/^用户 #/.test(info.name)) {
        entry.info = { ...entry.info, ...info };
      }
      return entry;
    }
    entry = {
      uid,
      info: info || { uid, name: `用户 #${uid}`, avatar: `/avatar/${uid}.png` },
      posts: { items: [], page: 0, loading: false, noMore: Number(info && info.posts) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      comments: { items: [], page: 0, loading: false, noMore: Number(info && info.comments) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      ts: now,
    };
    _userSpaceCache.set(uid, entry);
    while (_userSpaceCache.size > MAX_SPACE_CACHE) {
      const oldest = _userSpaceCache.keys().next().value;
      if (oldest === undefined) break;
      _userSpaceCache.delete(oldest);
    }
    return entry;
  }

  const SPACE_HEAD_SYNC_COOLDOWN_MS = 20000;

  async function syncContentHeadSilent({ st, uid, kind, isCancelled, onSynced }) {
    if (!st || !uid || st.loading || st.fullLoading || st._headSyncing) return 0;
    if (st._lastHeadSyncTs && Date.now() - st._lastHeadSyncTs < SPACE_HEAD_SYNC_COOLDOWN_MS) return 0;
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._headSyncAbortCtrl = ctrl;
    st._headSyncing = true;
    const checkCancelled = () => Boolean(ctrl?.signal?.aborted || st.fullLoading || (typeof isCancelled === "function" && isCancelled()));
    let newlyTotal = 0;
    try {
      const existingIndex = new Map();
      for (let i = 0; i < st.items.length; i++) {
        const k = getContentItemKey(st.items[i], kind);
        if (k && !existingIndex.has(k)) existingIndex.set(k, i);
      }
      const existingKeys = new Set(existingIndex.keys());
      let insertOffset = 0;
      for (let page = 1; page <= 3; page++) {
        if (checkCancelled()) break;
        const rows = await readContentPage(uid, kind, page, true, ctrl?.signal);
        if (checkCancelled() || !Array.isArray(rows) || rows.length === 0) break;
        let hitExisting = false;
        let consecutiveKnown = 0;
        const pageNew = [];
        for (const r of rows) {
          const k = getContentItemKey(r, kind);
          if (!k) continue;
          if (existingKeys.has(k)) {
            hitExisting = true;
            consecutiveKnown++;
            const curIdx = existingIndex.get(k);
            if (curIdx !== undefined && st.items[curIdx]) {
              st.items[curIdx] = mergeSpaceRowCarryMeta(r, st.items[curIdx]);
            }
          } else {
            existingKeys.add(k);
            consecutiveKnown = 0;
            pageNew.push(r);
          }
        }
        if (pageNew.length > 0) {
          st.items.splice(insertOffset, 0, ...pageNew);
          if (existingIndex.size > 0) {
            existingIndex.clear();
            for (let i = 0; i < st.items.length; i++) {
              const k = getContentItemKey(st.items[i], kind);
              if (k && !existingIndex.has(k)) existingIndex.set(k, i);
            }
          }
          insertOffset += pageNew.length;
          newlyTotal += pageNew.length;
          syncCollectionsCacheIfNeeded(kind, pageNew);
        }
        st.page = Math.max(Number(st.page) || 0, page);
        if (pageNew.length === 0 || (hitExisting && consecutiveKnown >= 3) || rows.length < 15) break;
      }
      if (!checkCancelled()) {
        st._lastHeadSyncTs = Date.now();
        if (newlyTotal > 0) {
          await saveContentIndexToIdb(uid, kind, st);
        }
        if (typeof onSynced === "function") onSynced(newlyTotal);
      }
    } catch (_) {
    } finally {
      if (st._headSyncAbortCtrl === ctrl) st._headSyncAbortCtrl = null;
      st._headSyncing = false;
    }
    return newlyTotal;
  }

  function syncSpaceHeadOnOpen(store, kind) {
    if (!store || !store.uid) return Promise.resolve(0);
    const st = kind === "comments" ? store.comments : store.posts;
    const targetUid = String(store.uid);
    return syncContentHeadSilent({
      st,
      uid: store.uid,
      kind,
      isCancelled: () => String(_spaceModalState.uid || targetUid) !== targetUid,
      onSynced: (newlyTotal) => {
        store.ts = Date.now();
        if (newlyTotal > 0) renderUserSpaceIfOpen(store.uid);
      },
    });
  }

  async function ensureSpaceContentLoaded(store, kind) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (!st._idbHydrated) {
      const hit = await hydrateContentIndexFromIdb(store.uid, kind, st);
      if (hit) renderUserSpaceIfOpen(store.uid);
    }
    if (st.page === 0 && st.items.length === 0 && !st.loading && !st.fullLoading && !st.noMore && !st.fullIndexed) {
      loadSpaceTabPage(store, kind, false);
      return;
    }
    if (!st.loading && !st.fullLoading) {
      syncSpaceHeadOnOpen(store, kind);
    }
  }

  const _spaceLoadLock = typeof createActionLock === "function" ? createActionLock() : null;

  async function loadSpaceTabPage(store, kind, reset = false) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (reset && (st.fullIndexed || (Number(st.page) || 0) > 1)) {
      return runSpaceFullIndex(store, kind, "sync");
    }
    if (st.fullLoading || (!reset && st.loading)) return;
    const targetUid = String(store.uid);
    const reqSeq = (st._pageSeq = (st._pageSeq || 0) + 1);
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._pageAbortCtrl = ctrl;
    if (reset) {
      if (st._headSyncAbortCtrl) {
        try { st._headSyncAbortCtrl.abort(); } catch (_) {}
        st._headSyncAbortCtrl = null;
      }
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      st.fullIndexed = false;
      st.fullProgress = "";
      st._lastHeadSyncTs = 0;
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserSpaceIfOpen(store.uid);
    try {
      const nextPage = st.page + 1;
      const rows = await readContentPage(store.uid, kind, nextPage, reset, ctrl?.signal);
      if (reqSeq !== st._pageSeq || String(_spaceModalState.uid || store.uid) !== targetUid) return;
      if (!Array.isArray(rows) || rows.length === 0) {
        st.noMore = true;
      } else {
        const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        for (const r of rows) {
          const k = getContentItemKey(r, kind);
          if (k && !seen.has(k)) {
            st.items.push(r);
            seen.add(k);
          }
        }
        st.page = nextPage;
        if (nextPage === 1) st._lastHeadSyncTs = Date.now();
        store.ts = Date.now();
        if (rows.length < 15) st.noMore = true;
      }
      await saveContentIndexToIdb(store.uid, kind, st);
    } catch (err) {
      if (reqSeq === st._pageSeq && err?.name !== "AbortError") st.error = err.message;
    } finally {
      if (st._pageAbortCtrl === ctrl) st._pageAbortCtrl = null;
      if (reqSeq === st._pageSeq) {
        st.loading = false;
        renderUserSpaceIfOpen(store.uid);
      }
    }
  }

  function renderUserSpaceIfOpen(uid) {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd || !bd.classList.contains("is-open")) return;
    if (uid && String(uid) !== String(_spaceModalState.uid)) return;
    renderUserSpaceModal();
  }

  function renderSpaceContentRow(it, kind, info, terms, closeAllModals) {
    const isComment = kind === "comments";
    const pid = String(it.post_id || it.postId || (!isComment && it.id) || "");
    const floor = isComment ? getSpaceCommentFloor(it) : null;
    const page = floor === null ? 1 : Math.ceil(floor / 10);
    const title = it.title || `帖子 #${pid}`;
    const target = spaceTimeTarget(it, kind);
    const value = loadedSpaceTime(target) || getContentRowTime(it);
    const timeText = value.timestampMs ? formatRelativeFromMs(value.timestampMs) : value.text;
    const timeTarget = !timeText && target;
    const details = isComment
      ? `${floor === null ? "" : `<span>#${floor}</span>`}${it.text ? `<span style="max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${highlightSearchMatch(it.text, terms)}</span>` : ""}`
      : (it.category ? `<span>版块: ${highlightSearchMatch(it.category, terms)}</span>` : "");
    const row = document.createElement("div");
    row.className = "nsc-hub-row nsc-space-content-row";
    row._spaceItem = it;
    row._spaceTimeTarget = timeTarget;
    row.innerHTML = `
      <div class="nsc-hub-row-main">
        <div class="nsc-hub-row-title">${highlightSearchMatch(title, terms)}</div>
        <div class="nsc-hub-row-sub">${details}</div>
      </div>
      <span class="nsc-space-content-time" title="${escHtml(spaceTimeTitle(value))}">${escHtml(timeText || "—")}</span>
    `;
    row.addEventListener("click", () => {
      closeAllModals();
      openPostInChat({
        postId: pid,
        url: `/post-${pid}-${page}`,
        title,
        ...(floor !== null ? { targetFloor: String(floor) } : !isComment ? { author: info.name, avatar: info.avatar } : {}),
      });
    });
    return row;
  }

  function renderSpaceListResults(store, kind, bodyEl, subbar, closeAllModals, prevTop = 0) {
    if (!store || !bodyEl) return;
    const st = kind === "comments" ? store.comments : store.posts;
    const info = store.info || _spaceModalState.info || {};
    if (st.searchQuery === undefined) st.searchQuery = "";
    const terms = parseSearchTerms(st.searchQuery);
    const isSearching = terms.length > 0;
    const filtered = isSearching ? st.items.filter((it) => matchSpaceOrHubItem(it, terms)) : st.items;

    const statusEl = subbar && subbar.querySelector("#nsc-space-subbar-status");
    if (statusEl) {
      if (st.fullLoading && st.fullProgress) {
        statusEl.textContent = st.fullProgress;
      } else if (isSearching) {
        statusEl.textContent = `匹配 ${filtered.length} / 已载 ${st.items.length} ${kind === "comments" ? "条评论" : "篇主题"}${st.fullIndexed || st.noMore ? "（全量）" : ""}`;
      } else {
        statusEl.textContent = kind === "comments"
          ? `已载入 ${st.items.length} 条历史回复`
          : `已载入 ${st.items.length} 篇主题帖`;
      }
    }

    clearSpaceTimeScope(bodyEl, { prune: false });
    bodyEl.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载 TA 的历史评论..." : "正在加载 TA 的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      bodyEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "TA 暂无公开评论记录" : "TA 暂未发布主题帖"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      bodyEl.innerHTML = `
        <div class="nsc-empty-state">
          <div>未找到匹配「${escHtml(st.searchQuery.trim())}」的${kind === "comments" ? "评论" : "主题帖"}</div>
          ${!st.fullIndexed && !st.noMore ? `<div style="margin-top:6px;font-size:11.5px;color:var(--nsc-muted);">仅搜索已加载内容，点击「全量索引」或按回车检索全部历史</div>` : ""}
        </div>
      `;
      return;
    }

    const ROW_CAP = 300;
    const truncated = filtered.length > ROW_CAP;
    const displayItems = truncated ? filtered.slice(0, ROW_CAP) : filtered;

    for (const it of displayItems) {
      bodyEl.appendChild(renderSpaceContentRow(it, kind, info, terms, closeAllModals));
    }

    observeSpaceTimes(bodyEl, { uid: store.uid, kind, st });
    queueMicrotask(() => {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    });

    if (truncated) {
      const capTip = document.createElement("div");
      capTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px 2px;";
      capTip.textContent = isSearching
        ? `仅展示前 ${ROW_CAP} 条匹配结果（共 ${filtered.length} 条），请输入更多关键词缩小范围`
        : `仅展示前 ${ROW_CAP} 条记录（共 ${filtered.length} 条），请输入关键词搜索全部`;
      bodyEl.appendChild(capTip);
    }

    const wf = document.createElement("div");
    wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
    if (isSearching) {
      wf.textContent = !st.fullIndexed && !st.noMore
        ? "仅搜索已加载内容，点击「全量索引」或按回车检索全部历史"
        : `已检索全部已索引内容（共 ${st.items.length} 条）`;
    } else {
      wf.textContent = st.noMore
        ? (kind === "comments" ? "已加载全部评论" : "已加载全部主题帖")
        : st.loading || st.fullLoading
          ? "正在加载更多..."
          : (kind === "comments" ? "下滑自动加载更多评论" : "下滑自动加载更多主题帖");
    }
    bodyEl.appendChild(wf);
    if (prevTop > 0) bodyEl.scrollTop = prevTop;
  }

  function renderUserSpaceModal() {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd) return;
    const modal = bd.querySelector(".nsc-space-modal");
    if (!modal) return;
    const store = getOrCreateUserSpaceStore(_spaceModalState.info);
    if (!store) return;
    const info = store.info || _spaceModalState.info;
    const uid = store.uid;
    const tab = _spaceModalState.tab || "posts";

    if (!modal.dataset.nscSpaceInit) {
      modal.dataset.nscSpaceInit = "1";
      modal.innerHTML = `
        <div class="nsc-hub-head">
          <div class="nsc-hub-user" style="gap:9px;">
            <button type="button" class="nsc-mini-btn" id="nsc-space-back" title="返回用户名片"><span class="nsc-btn-ico">${(typeof ICONS !== "undefined" && ICONS.arrowLeft) || "←"}</span><span>返回名片</span></button>
            <img id="nsc-space-avatar" src="" loading="lazy" decoding="async" alt="" />
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
                <span id="nsc-space-uname"></span>
                <span class="nsc-lv-pill" id="nsc-space-ulv" style="display:none;"></span>
              </div>
              <div id="nsc-space-usub" style="font-size:11px;color:var(--nsc-muted);"></div>
            </div>
          </div>
          <div class="nsc-mac-toolbar-group">
            ${renderNativeViewLink("nsc-space-native-link", `/space/${uid}`, "用户空间")}
            <button type="button" id="nsc-space-close" title="关闭 (Esc)" aria-label="关闭用户空间">${ICONS.close}</button>
          </div>
        </div>
        <div class="nsc-hub-tabs" id="nsc-space-tabs"></div>
        <div class="nsc-hub-subbar" id="nsc-space-subbar"></div>
        <div class="nsc-hub-body" id="nsc-space-body"></div>
      `;
      const closeSpaceModal = closeUserSpaceModal;
      modal.querySelector("#nsc-space-close").addEventListener("click", closeSpaceModal);
      modal.querySelector("#nsc-space-back").addEventListener("click", () => {
        closeSpaceModal();
        const pBd = document.getElementById("nsc-profile-backdrop");
        if (pBd) pBd.classList.add("is-open");
        _openProfileSpeech?.resume();
      });
      const bodyEl = modal.querySelector("#nsc-space-body");
      let spaceScrollRaf = 0;
      bodyEl.addEventListener("scroll", () => {
        if (spaceScrollRaf) return;
        spaceScrollRaf = requestAnimationFrame(() => {
          spaceScrollRaf = 0;
          if (bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 180) {
            const curStore = _userSpaceCache.get(String(_spaceModalState.uid));
            if (!curStore) return;
            const activeTab = _spaceModalState.tab;
            const activeSt = activeTab === "posts" ? curStore.posts : (activeTab === "comments" ? curStore.comments : null);
            if (!activeSt || (activeSt.searchQuery && activeSt.searchQuery.trim())) return;
            loadSpaceTabPage(curStore, activeTab, false);
          }
        });
      }, { passive: true });
    }

    const sameTab = modal.dataset.nscSpaceLastTab === tab && modal.dataset.nscSpaceLastUid === uid;
    const bodyEl = modal.querySelector("#nsc-space-body");
    if (sameTab && tab === "native" && bodyEl && bodyEl.querySelector(".nsc-hub-iframe")) {
      return;
    }
    const prevTop = sameTab && bodyEl ? bodyEl.scrollTop : 0;
    modal.dataset.nscSpaceLastTab = tab;
    modal.dataset.nscSpaceLastUid = uid;

    const avImg = modal.querySelector("#nsc-space-avatar");
    if (avImg) {
      avImg.src = typeof safeUrl === "function" ? (safeUrl(info.avatar, true) || `/avatar/${uid}.png`) : (info.avatar || `/avatar/${uid}.png`);
    }
    const unameEl = modal.querySelector("#nsc-space-uname");
    if (unameEl) unameEl.textContent = info.name || `用户 #${uid}`;
    const effSpaceLv = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(info.level, info.legs) : null;
    const spaceLvLabel = (effSpaceLv && effSpaceLv.label) || info.level || "";
    const spaceLvNum = effSpaceLv && effSpaceLv.tier > 0 ? effSpaceLv.tier : (typeof getLevelTierNumber === "function" ? getLevelTierNumber(spaceLvLabel) : 0);
    const ulvEl = modal.querySelector("#nsc-space-ulv");
    if (ulvEl) {
      if (spaceLvLabel && spaceLvLabel !== "--") {
        ulvEl.textContent = spaceLvLabel;
        if (spaceLvNum > 0) ulvEl.dataset.lv = String(spaceLvNum);
        else delete ulvEl.dataset.lv;
        if (effSpaceLv && effSpaceLv.tooltip) ulvEl.title = effSpaceLv.tooltip;
        else ulvEl.removeAttribute("title");
        ulvEl.style.display = "inline-block";
      } else {
        delete ulvEl.dataset.lv;
        ulvEl.removeAttribute("title");
        ulvEl.style.display = "none";
      }
    }
    const canJumpStar = Boolean(uid && typeof canOpenStardustAnalytics === "function" && canOpenStardustAnalytics());
    const usubEl = modal.querySelector("#nsc-space-usub");
    if (usubEl) {
      const starPart = canJumpStar
        ? `<button type="button" class="nsc-space-star-link" id="nsc-space-head-stars" title="点击进入 TA 的星辰全量分析">星辰 ${escHtml(info.stars || "--")} ↗</button>`
        : `星辰 ${escHtml(info.stars || "--")}`;
      usubEl.innerHTML = `UID: ${escHtml(uid)} · 加入 ${escHtml(info.days || "--")} · 鸡腿 ${escHtml(info.legs || "--")} · ${starPart}`;
      const headStarBtn = usubEl.querySelector("#nsc-space-head-stars");
      if (headStarBtn) {
        headStarBtn.addEventListener("click", () => {
          if (typeof openStardustAnalyticsForUser === "function") openStardustAnalyticsForUser({ uid, name: info.name });
        });
      }
    }
    const nativeHrefMap = {
      overview: `/space/${uid}#/general`,
      posts: `/space/${uid}#/discussions`,
      comments: `/space/${uid}#/comments`,
      native: `/space/${uid}`,
    };
    const nativeLnk = modal.querySelector("#nsc-space-native-link");
    setNativeViewDestination(nativeLnk, nativeHrefMap[tab] || `/space/${uid}`, `用户空间${({ overview: "主页", posts: "的主题帖", comments: "的历史评论" })[tab] || ""}`);

    const tabsHost = modal.querySelector("#nsc-space-tabs");
    const tabDefs = [
      { id: "posts", label: "主题帖" },
      { id: "comments", label: "历史评论" },
      { id: "overview", label: "主页资料 / README" },
      { id: "native", label: "原版空间 (换肤)" },
    ];
    tabsHost.innerHTML = tabDefs
      .map((t) => `<button type="button" class="nsc-hub-tab ${tab === t.id ? "is-active" : ""}" data-stab="${escHtml(t.id)}">${escHtml(t.label)}</button>`)
      .join("");
    tabsHost.querySelectorAll("[data-stab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prevTab = _spaceModalState.tab;
        const nextTab = btn.dataset.stab;
        const curStore = getOrCreateUserSpaceStore(uid, (_spaceModalState.info && _spaceModalState.info.name) || info.name);
        if (curStore && prevTab !== nextTab && (prevTab === "posts" || prevTab === "comments")) {
          abortControlledIndex(curStore[prevTab]);
        }
        _spaceModalState.tab = nextTab;
        if (curStore && (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments")) {
          ensureSpaceContentLoaded(curStore, _spaceModalState.tab);
        }
        renderUserSpaceModal();
      });
    });

    const subbar = modal.querySelector("#nsc-space-subbar");
    const isListTab = tab === "posts" || tab === "comments";
    if (!isListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
    }
    bodyEl.style.padding = "";
    bodyEl.style.overflow = "";

    const closeAllModals = () => {
      closeUserSpaceModal();
      const pBd = document.getElementById("nsc-profile-backdrop");
      if (pBd) pBd.classList.remove("is-open");
    };

    if (tab === "overview") {
      clearSpaceTimeScope(bodyEl);
      bodyEl.innerHTML = "";
      const friendActive = isFriend(info.name);
      const blackActive = isBlacklisted(info.name);
      const lastSp = state.lastSpeakCache[uid];
      const domSig = typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(_spaceModalState.sigHtml || "") : "";
      const apiSig = info.signature ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.signature) : escHtml(info.signature)) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio
        ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.readme) : escHtml(info.readme))
        : "";
      const sigContent = domSig || apiSig || apiReadme;

      subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">TA 的社区资料、签名与 README</span>`;
      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;";
      const pmBtn = document.createElement("button");
      pmBtn.type = "button";
      pmBtn.className = "nsc-mini-btn";
      pmBtn.textContent = "发私信";
      pmBtn.addEventListener("click", () => {
        closeAllModals();
        switchChannel("pm", false);
        openPmConversation(info);
      });
      const frBtn = document.createElement("button");
      frBtn.type = "button";
      frBtn.className = "nsc-mini-btn" + (friendActive ? " is-active" : "");
      frBtn.textContent = friendActive ? "已是好友" : "加为好友";
      frBtn.addEventListener("click", () => {
        toggleFriend(info);
        renderUserSpaceModal();
      });
      const bkBtn = document.createElement("button");
      bkBtn.type = "button";
      bkBtn.className = "nsc-mini-btn";
      bkBtn.style.color = "var(--nsc-danger, #ff3b30)";
      bkBtn.textContent = blackActive ? "移出黑名单" : "加入黑名单";
      bkBtn.addEventListener("click", async () => {
        const run = async () => {
          bkBtn.disabled = true;
          try {
            const res = await setOfficialBlock(info, !blackActive);
            if (!res || !res.ok) {
              bkBtn.textContent = (res && res.message) ? res.message.slice(0, 12) : "操作失败";
              return;
            }
            renderUserSpaceModal();
          } finally {
            if (bkBtn.isConnected) bkBtn.disabled = false;
          }
        };
        if (_spaceLoadLock) await _spaceLoadLock.run(`space-black:${uid}`, run);
        else await run();
      });
      ops.appendChild(pmBtn);
      const transferBtn = document.createElement("button");
      transferBtn.type = "button";
      transferBtn.className = "nsc-mini-btn";
      const selfAccount = typeof validContentId === "function" ? validContentId(state.currentUserId) : (state.currentUserId ? String(state.currentUserId) : "");
      const canSpaceTransfer = Boolean(uid && selfAccount && selfAccount !== String(uid));
      transferBtn.textContent = "转账";
      transferBtn.disabled = !canSpaceTransfer;
      transferBtn.title = !selfAccount ? "请先登录后再转账" : (selfAccount === String(uid) ? "不能向自己转账" : "前往名片赠送星辰");
      transferBtn.addEventListener("click", () => {
        if (transferBtn.disabled) return;
        closeUserSpaceModal();
        const pBd = document.getElementById("nsc-profile-backdrop");
        if (pBd && _openProfileGift && typeof _openProfileGift.trigger === "function") {
          pBd.classList.add("is-open");
          _openProfileSpeech?.resume();
          _openProfileGift.trigger();
        } else {
          openUserProfileModal(info);
        }
      });
      ops.appendChild(transferBtn);
      ops.appendChild(frBtn);
      ops.appendChild(bkBtn);
      subbar.appendChild(ops);

      const starKpiHtml = canJumpStar
        ? `<button type="button" class="nsc-space-star-link" id="nsc-space-kpi-stars" title="点击进入 TA 的星辰全量分析">${escHtml(info.stars || "--")} ↗</button>`
        : escHtml(info.stars || "--");
      bodyEl.innerHTML = `
        <div class="nsc-hub-kpi-grid">
          <div class="nsc-hub-kpi"${effSpaceLv && effSpaceLv.tooltip ? ` title="${escHtml(effSpaceLv.tooltip)}"` : ""}><div class="nsc-hub-kpi-lbl">等级</div><div class="nsc-hub-kpi-val">${escHtml(spaceLvLabel || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">加入天数</div><div class="nsc-hub-kpi-val">${escHtml(info.days || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">鸡腿 / 星辰</div><div class="nsc-hub-kpi-val">${escHtml(info.legs || "--")} / ${starKpiHtml}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">粉丝数</div><div class="nsc-hub-kpi-val">${escHtml(info.fans || "--")}</div></div>
        </div>
        ${info.bio ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人简介</div><div style="font-size:13px;line-height:1.6;">${escHtml(info.bio)}</div></div>` : ""}
        <div class="nsc-space-overview-card">
          <div class="nsc-profile-sig-label">个性签名</div>
          <div class="nsc-profile-sig-body" style="font-size:13px;line-height:1.6;">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
        </div>
        ${apiReadme && (domSig || apiSig) ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人主页 README</div><div style="font-size:13px;line-height:1.6;">${apiReadme}</div></div>` : ""}
        ${lastSp ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">最后发言记录</div><div style="font-size:12.5px;color:var(--nsc-accent);">${escHtml(lastSp.timeStr)}${lastSp.title ? ` · ${escHtml(lastSp.title)}` : ""}</div></div>` : ""}
      `;
      const kpiStarBtn = bodyEl.querySelector("#nsc-space-kpi-stars");
      if (kpiStarBtn) {
        kpiStarBtn.addEventListener("click", () => {
          if (typeof openStardustAnalyticsForUser === "function") openStardustAnalyticsForUser({ uid, name: info.name });
        });
      }
      return;
    }

    if (tab === "posts" || tab === "comments") {
      const st = tab === "comments" ? store.comments : store.posts;
      if (st.searchQuery === undefined) st.searchQuery = "";
      const subbarKey = `${uid}:${tab}`;
      if (subbar.dataset.nscSubbarKey !== subbarKey || !subbar.querySelector(".nsc-search-input")) {
        subbar.dataset.nscSubbarKey = subbarKey;
        subbar.innerHTML = `
          <span id="nsc-space-subbar-status" style="font-size:12px;color:var(--nsc-muted);"></span>
          <div class="nsc-subbar-search">
            <div class="nsc-search-wrap">
              <input type="text" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="搜索标题${tab === "comments" ? "或评论内容" : ""}（支持空格多词）..." />
              <button type="button" class="nsc-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.close}</button>
            </div>
            <div class="nsc-ns-switch" role="group" aria-label="索引模式">
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-space-full-btn" ${chromeIconLabel("全量索引")}>${ICONS.layers}</button>
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-space-sync-btn" ${chromeIconLabel("增量同步")}>${ICONS.update}</button>
            </div>
            <button type="button" class="nsc-mini-btn nsc-index-stop-btn" id="nsc-space-stop-btn" title="停止索引" style="display:none;">停止</button>
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-space-ref-btn" title="刷新" aria-label="刷新">${ICONS.refresh}</button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-space-full-btn");
        const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
        const stopBtn = subbar.querySelector("#nsc-space-stop-btn");
        const refBtn = subbar.querySelector("#nsc-space-ref-btn");
        inputEl.value = st.searchQuery || "";
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));

        const resolveCurrent = () => {
          const curName = (_spaceModalState.info && _spaceModalState.info.name) || info.name;
          const curStore = getOrCreateUserSpaceStore(uid, curName);
          const curSt = curStore ? (tab === "comments" ? curStore.comments : curStore.posts) : null;
          return { curStore, curSt };
        };

        let isComposing = false;
        const applyQuery = () => {
          const { curStore, curSt } = resolveCurrent();
          if (!curStore || !curSt) return;
          curSt.searchQuery = inputEl.value;
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
        };
        inputEl.addEventListener("compositionstart", () => { isComposing = true; });
        inputEl.addEventListener("compositionend", () => {
          isComposing = false;
          applyQuery();
        });
        inputEl.addEventListener("input", () => {
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          if (isComposing) return;
          applyQuery();
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !isComposing) {
            const { curStore, curSt } = resolveCurrent();
            if (!curStore || !curSt || curSt.fullLoading) return;
            e.preventDefault();
            runSpaceFullIndex(curStore, tab, curSt.fullIndexed || curSt.noMore ? "sync" : "full");
          }
        });
        clearBtn.addEventListener("click", () => {
          inputEl.value = "";
          const { curStore, curSt } = resolveCurrent();
          if (curSt) curSt.searchQuery = "";
          clearBtn.classList.remove("is-visible");
          if (curStore) renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
          inputEl.focus();
        });
        fullBtn.addEventListener("click", () => {
          if (fullBtn.getAttribute("aria-disabled") === "true") return;
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "full");
        });
        syncBtn.addEventListener("click", () => {
          if (syncBtn.getAttribute("aria-disabled") === "true") return;
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "sync");
        });
        if (stopBtn) {
          stopBtn.addEventListener("click", () => {
            const { curStore, curSt } = resolveCurrent();
            if (curSt) {
              abortControlledIndex(curSt);
              if (curStore) renderUserSpaceIfOpen(curStore.uid);
            }
          });
        }
        refBtn.addEventListener("click", () => {
          const { curStore, curSt } = resolveCurrent();
          if (!curStore || !curSt) return;
          if (curSt.fullIndexed || (Number(curSt.page) || 0) > 1) {
            runSpaceFullIndex(curStore, tab, "sync");
          } else {
            loadSpaceTabPage(curStore, tab, true);
          }
        });
      }

      const inputEl = subbar.querySelector(".nsc-search-input");
      const clearBtn = subbar.querySelector(".nsc-search-clear");
      if (inputEl && document.activeElement !== inputEl && inputEl.value !== (st.searchQuery || "")) {
        inputEl.value = st.searchQuery || "";
      }
      if (clearBtn && inputEl) {
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
      }
      const fullBtn = subbar.querySelector("#nsc-space-full-btn");
      const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
      const isIndexed = Boolean(st.fullIndexed || st.noMore);
      if (fullBtn) {
        fullBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode !== "sync" : !isIndexed);
        setToolbarActionBusy(fullBtn, st.fullLoading && st._indexMode !== "sync", st.fullLoading || st.loading);
      }
      if (syncBtn) {
        syncBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode === "sync" : isIndexed);
        setToolbarActionBusy(syncBtn, st.fullLoading && st._indexMode === "sync", st.fullLoading || st.loading);
      }
      const stopBtn = subbar.querySelector("#nsc-space-stop-btn");
      if (stopBtn) {
        stopBtn.style.display = st.fullLoading ? "inline-flex" : "none";
      }
      const refBtn = subbar.querySelector("#nsc-space-ref-btn");
      if (refBtn) {
        const isBusy = Boolean(st.loading || st.fullLoading);
        refBtn.classList.toggle("is-spinning", Boolean(st.loading || (st.fullLoading && st._indexMode === "sync")));
        refBtn.disabled = isBusy;
        refBtn.title = isBusy ? "加载中..." : (st.fullIndexed || (Number(st.page) || 0) > 1 ? "增量刷新最新内容（保留全量索引）" : "刷新");
      }

      renderSpaceListResults(store, tab, bodyEl, subbar, closeAllModals, prevTop);
      return;
    }

    clearSpaceTimeScope(bodyEl);
    bodyEl.innerHTML = "";
    subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">原版空间页面（已套用 macOS 主题）</span>`;
    const reloadBtn = document.createElement("button");
    reloadBtn.type = "button";
    reloadBtn.className = "nsc-mini-btn";
    reloadBtn.textContent = "重新加载";
    reloadBtn.addEventListener("click", () => mountHubThemedIframe(bodyEl, `/space/${uid}`));
    subbar.appendChild(reloadBtn);
    mountHubThemedIframe(bodyEl, `/space/${uid}`);
  }

  function openUserSpaceModal(info, initialTab = "posts", sigHtml = "") {
    if (!info || !info.uid) return;
    let bd = document.getElementById("nsc-space-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-space-backdrop";
      bd.innerHTML = `<div class="nsc-space-modal" role="dialog" aria-label="用户空间主页"></div>`;
      if (typeof bindBackdropSafeClose === "function") {
        bindBackdropSafeClose(bd, closeUserSpaceModal);
      } else {
        bd.addEventListener("click", (e) => {
          if (e.target === bd) closeUserSpaceModal();
        });
      }
      document.body.appendChild(bd);
    }
    const pBd = document.getElementById("nsc-profile-backdrop");
    if (pBd) pBd.classList.remove("is-open");
    _openProfileSpeech?.pause();

    _spaceModalState.uid = String(info.uid);
    _spaceModalState.info = info;
    _spaceModalState.tab = initialTab || "posts";
    if (sigHtml) _spaceModalState.sigHtml = sigHtml;

    const store = getOrCreateUserSpaceStore(info);
    if (store) {
      if (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments") {
        ensureSpaceContentLoaded(store, _spaceModalState.tab);
      }
    }
    bd.classList.add("is-open");
    renderUserSpaceModal();
  }

  let _profileModalSeq = 0;
  let _nativeFollowController = null;
  let _openProfileSpeech = null;
  let _openProfileGift = null;
  const _profileGiftLock = createActionLock();
  const _unconfirmedProfileGifts = new Set();

  function closeUserProfileModal() {
    ++_profileModalSeq;
    _openProfileSpeech?.pause();
    _openProfileSpeech = null;
    _nativeFollowController?.abort();
    _syncOpenProfileFollow = null;
    const backdrop = document.getElementById("nsc-profile-backdrop");
    backdrop?.querySelector("#nsc-profile-ruling-dialog[open]")?.close();
    _openProfileGift?.close();
    _openProfileGift = null;
    backdrop?.classList.remove("is-open");
  }

  function canReadProfileFollow(uid) {
    return /^[1-9]\d*$/.test(String(uid || "")) && !!state.currentUserId && String(state.currentUserId) !== String(uid);
  }

  function listHasFollow(list, uid) {
    return list.some((user) => user.uid === String(uid));
  }

  function officialFollowActive(uid) {
    const store = state.followData;
    if (!canReadProfileFollow(uid) || !store?.loaded || store.loading) return null;
    return listHasFollow(store.items, uid);
  }

  async function toggleNativeFollow(info, desired, current, update) {
    const uid = String(info.uid || "");
    const targetUid = Number(uid);
    if (!canReadProfileFollow(uid) || !Number.isSafeInteger(targetUid) || !info.name || info.name === "Seeker") {
      return update(false, "无法识别关注目标");
    }
    if (!current()) return;
    if (_nativeFollowController) return update(false, "关注操作正在进行，请稍后重试");
    const before = officialFollowActive(uid);
    if (before === null || desired !== !before) return update(false, "关注状态已变化，请重新核对");
    const account = state.currentUserId;
    const store = state.followData;
    const ctrl = new AbortController();
    _nativeFollowController = ctrl;
    const sameStore = () => state.currentUserId === account && state.followData === store;
    const valid = () => !ctrl.signal.aborted && sameStore() && current();
    let submitted = false, readback = null, settleReadback, verified = null;
    let message = desired ? "关注请求失败，请重试" : "取消关注请求失败，请重试";
    const beginReadback = () => {
      if (readback) return;
      readback = { store, account, promise: new Promise((resolve) => { settleReadback = resolve; }) };
      _followReadback = readback;
      _fansGuards.follow.abort();
      _socialReads.delete(store);
      store.loaded = false;
      store.loading = true;
      store.error = null;
    };
    try {
      update(true, "正在同步官方关注状态...");
      const endpoint = desired ? "/api/fans/add" : "/api/fans/del";
      const res = await apiPostJson(endpoint, { followed_member_id: targetUid }, {
        signal: ctrl.signal,
        timeoutMs: 8000,
      });
      if (!valid()) return;
      if (res?.success !== true) {
        message = res?.message || message;
        return;
      }
      submitted = true;
      if (sameStore()) beginReadback();
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!valid() || ctrl.signal.aborted) return;
        try {
          const list = await readOfficialSocialList("follow", ctrl.signal, 2500);
          if (!valid() || ctrl.signal.aborted) return;
          verified = list;
          if (listHasFollow(list, uid) === desired) break;
        } catch (_) {
          if (!valid() || ctrl.signal.aborted) return;
        }
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!valid()) return;
      if (verified !== null) {
        store.items = verified;
        store.loaded = true;
        const actual = listHasFollow(verified, uid);
        message = actual === desired
          ? (desired ? "已关注" : "已取消关注")
          : "已提交，但官方列表未确认变更；请刷新核对";
      } else {
        store.error = "读取官方关注列表失败";
        message = "已提交，但读取官方关注状态失败；请重试读取";
      }
    } catch (err) {
      if (ctrl.signal.aborted || err?.name === "AbortError" || !valid()) return;
      if (!submitted) {
        message = err?.message || message;
      } else if (readback) {
        store.error = "读取官方关注列表失败";
        message = "已提交，但读取官方关注状态失败；请重试读取";
      }
    } finally {
      if (_nativeFollowController === ctrl) _nativeFollowController = null;
      if (readback && _followReadback === readback) {
        _followReadback = null;
        if (sameStore()) store.loading = false;
        settleReadback(sameStore() && store.loaded ? store.items : null);
      }
      if (valid()) update(false, message);
      if (readback && sameStore()) {
        _syncOpenProfileFollow?.();
        renderSocialListIfVisible("follow");
        if (state.hubTab === "fans") renderUserHubIfOpen();
      }
    }
  }

  async function readProfileReplyText(entry, target, uid, wanted) {
    if (entry.replyText) return entry.replyText;
    for (const obj of loadedSpaceFloors(target)) {
      if (String(obj.uid) !== uid || !obj.bodyHtml) continue;
      const template = document.createElement("template");
      template.innerHTML = obj.bodyHtml; // Already sanitized by the room parser; never mounted.
      const text = readReplyArticle(template.content);
      if (text) return text;
    }
    if (!cachedSpacePage(target.url) && !entry.pageTimeRequested && wanted() && Date.now() >= _spaceTimeCooldownUntil) {
      await fetchSpacePageTimes(target.url, wanted);
    }
    const reply = cachedSpacePage(target.url)?.replies?.get(target.floor);
    return reply?.uid === uid ? reply.text : "";
  }

  function bindProfileRecentSpeech(section, current) {
    const status = section.querySelector("[role=status]");
    const resultButton = section.querySelector("button");
    const latest = createLatestGuard();
    const generation = _spaceTimeGeneration;
    let info, request;
    const sync = (nextInfo) => {
      if (!current()) return;
      info = nextInfo;
      const uid = validContentId(info?.uid);
      if (request?.uid === uid) return request.promise;
      const { seq, signal } = latest.next();
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      const wanted = () => current() && latest.isCurrent(seq) && !signal?.aborted && generation === _spaceTimeGeneration;
      const pending = { uid };
      request = pending;
      resultButton.hidden = true;
      resultButton.onclick = null;
      resultButton.textContent = "";
      status.textContent = uid ? "查询中…" : "待识别用户 ID";
      if (!uid) return;
      pending.promise = (async () => {
        const entry = await fetchUserLastSpeak(uid, { forProfile: true, wanted }).catch(() => null);
        if (!wanted()) return;
        if (!entry || entry.ts === 0) { status.textContent = "读取失败"; return; }
        if (!entry.postId) { status.textContent = "暂无发言"; return; }
        status.textContent = entry.timestampMs ? formatRelativeFromMs(entry.timestampMs) :
          entry.timeStr === "近期发言" ? "时间不可用" : entry.timeStr;
        const target = entry.replyVerified && spaceTimeTarget({ post_id: entry.postId, floor_id: entry.floorId }, "comments");
        if (!target) {
          status.textContent = `${status.textContent} · 正文不可用`;
          return;
        }
        const text = await readProfileReplyText(entry, target, uid, wanted).catch(() => "");
        if (!wanted()) return;
        resultButton.textContent = text || "正文不可用";
        resultButton.hidden = false;
        resultButton.onclick = () => {
          if (!wanted()) return;
          const targetFloor = String(target.floor);
          closeUserProfileModal();
          if (!state.activePmPeer && state.currentRoom?.pid === entry.postId &&
              state.currentPostId === entry.postId && state.currentRoom.flatComments?.some(c => String(c.floorId) === targetFloor)) {
            jumpToFloor(targetFloor, { instant: true, expandThread: true });
          } else {
            openPostInChat({
              postId: entry.postId, url: target.url, title: entry.title,
              author: info.name, avatar: info.avatar, targetFloor,
            });
          }
        };
      })().finally(() => { pending.done = true; });
      return pending.promise;
    };
    sync.pause = () => {
      if (request?.done) return;
      latest.abort();
      request = null;
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    };
    sync.resume = () => { if (info) sync(info); };
    return sync;
  }

  function bindProfileStardustGift(modal, current) {
    const button = modal.querySelector("#nsc-p-transfer");
    const form = modal.querySelector(".nsc-profile-transfer-form");
    const input = form.querySelector("#nsc-p-gift-amount");
    const submit = form.querySelector("[data-transfer-submit]");
    const confirm = form.querySelector("[data-transfer-confirm]");
    const back = form.querySelector("[data-transfer-cancel]");
    const status = modal.querySelector(".nsc-profile-action-status");
    const prepareGuard = createLatestGuard();
    if (!state.currentUserId && typeof detectCurrentUser === "function") detectCurrentUser();
    let account = validContentId(state.currentUserId);
    const unknownMessage = "结果未确认，请先核对星辰账单，勿重复转账";
    let uid = "", phase = "closed", receiver = "", amount = 0;
    const syncAccount = () => {
      const cur = validContentId(state.currentUserId);
      if (!account && cur) account = cur;
      return account;
    };
    const eligible = () => {
      syncAccount();
      return account && uid && account !== uid && validContentId(state.currentUserId) === account;
    };
    const giftLabel = () => {
      syncAccount();
      if (!account) return "请先登录后再转账";
      if (!uid) return "正在识别收款人 ID...";
      if (account === uid) return "不能向自己转账";
      if (validContentId(state.currentUserId) !== account) return "登录账号已变化";
      if (phase === "sending") return "正在转账中...";
      return "赠送星辰";
    };
    const sync = () => {
      form.hidden = phase === "closed";
      button.disabled = !eligible() || phase === "sending";
      const label = giftLabel();
      if ("title" in button) button.title = label;
      if (typeof button.setAttribute === "function") button.setAttribute("aria-label", label);
      button.setAttribute("aria-expanded", String(!form.hidden));
      form.setAttribute("aria-busy", String(phase === "preparing" || phase === "sending"));
      input.disabled = phase === "preparing" || phase === "unknown";
      input.readOnly = phase === "confirm" || phase === "sending";
      submit.disabled = phase !== "amount";
      confirm.hidden = phase !== "confirm" && phase !== "sending";
      confirm.disabled = phase !== "confirm";
      confirm.textContent = phase === "sending" ? "转账中…" : "确认转账";
      back.disabled = phase === "sending";
    };
    const close = (message = "", focus = false) => {
      prepareGuard.abort();
      phase = "closed";
      receiver = "";
      amount = 0;
      form.reset();
      status.textContent = message;
      sync();
      if (focus) button.focus();
    };
    const currentTarget = (target) => current() && eligible() && uid === target;
    button.onclick = async () => {
      if (!current() || !eligible() || phase === "sending") return;
      if (phase !== "closed") return close("", true);
      if (_profileGiftLock.isLocked(account)) {
        status.textContent = "上笔转账仍在确认，请稍候";
        return;
      }
      if (_unconfirmedProfileGifts.has(`${account}:${uid}`)) {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        return;
      }
      const target = uid;
      const { seq, signal } = prepareGuard.next();
      const valid = () => currentTarget(target) && prepareGuard.isCurrent(seq);
      phase = "preparing";
      status.textContent = "正在核实收款人…";
      sync();
      try {
        const name = await prepareStardustGift(Number(target), { signal });
        if (!valid()) return;
        receiver = name;
        phase = "amount";
        status.textContent = `收款人：${receiver}（UID ${target}）`;
        sync();
        input.focus();
      } catch (err) {
        if (valid()) {
          const reason = err && err.message ? `（${err.message}）` : "";
          close(`未能核实收款人，未转账${reason}`, true);
        }
      }
    };
    back.onclick = () => { if (phase !== "sending") close("", true); };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!current() || !eligible() || phase !== "amount") return;
      const raw = input.value.trim();
      amount = Number(raw);
      if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(amount)) {
        status.textContent = "请输入正整数星辰";
        return;
      }
      phase = "confirm";
      status.textContent = `确认赠送 ${amount} 星辰给 ${receiver}（UID ${uid}）？`;
      sync();
      input.focus();
    };
    confirm.onclick = async () => {
      if (!current() || !eligible() || phase !== "confirm") return;
      const target = uid;
      const key = `${account}:${target}`;
      if (_unconfirmedProfileGifts.has(key)) {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        return;
      }
      const seq = prepareGuard.next().seq;
      phase = "sending";
      sync();
      const result = await _profileGiftLock.run(account, () => sendStardustGift(Number(target), amount));
      if (result.status === "unknown") _unconfirmedProfileGifts.add(key);
      if (!currentTarget(target) || !prepareGuard.isCurrent(seq)) return;
      if (result.status === "sent") {
        close("转账成功", true);
      } else if (result.status === "unknown") {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        back.focus();
      } else {
        phase = "amount";
        status.textContent = result.locked ? "另一笔转账正在处理" : "转账未成功，请核对后重试";
        sync();
        input.focus();
      }
    };
    return {
      close,
      sync,
      trigger() {
        if (phase === "closed" && typeof button.onclick === "function") return button.onclick();
      },
      setTarget(value) {
        const next = validContentId(value);
        if (uid !== next) { uid = next; close(); }
        else sync();
      },
    };
  }

  async function openUserProfileModal(userObj) {
    const backdrop = document.getElementById("nsc-profile-backdrop");
    const modal = document.getElementById("nsc-profile-modal");
    if (!backdrop || !modal) return;
    _nativeFollowController?.abort();
    _nativeFollowController = null;
    _openProfileGift?.close();
    _openProfileGift = null;
    modal.querySelector("#nsc-profile-ruling-dialog[open]")?.close();
    const modalSeq = ++_profileModalSeq;
    _openProfileSpeech?.pause();
    _openProfileSpeech = null;

    const cachedSigHtml =
      userObj.signatureHtml ||
      (userObj.uid && state.signatureCache[`uid:${userObj.uid}`]) ||
      ((userObj.author || userObj.name) && state.signatureCache[`name:${userObj.author || userObj.name}`]) ||
      "";

    const rulingState = {
      status: "idle",
      targetName: "",
      rows: [],
      source: "",
      sources: [],
      calibrated: false,
      degraded: false,
      syncingSecond: false,
      sourceErrors: {},
      error: "",
      retryAfter: 0,
      request: 0,
    };

    const highlightRulingText = (rawText) => escHtml(String(rawText || "").trim()) || "-";

    const filterRulingRows = (rows, filterKey) => {
      const list = Array.isArray(rows) ? rows : [];
      if (filterKey === "punish") return list.filter((r) => r.kind === "punish");
      if (filterKey === "reward") return list.filter((r) => r.kind === "reward");
      if (filterKey === "mute") return list.filter((r) => r.muteDays > 0);
      if (filterKey === "move") return list.filter((r) => Boolean(r.moveTo));
      if (filterKey === "other") return list.filter((r) => r.kind === "other" && !r.moveTo && !(r.muteDays > 0));
      return list;
    };

    const renderRulingStrip = (info, { keepDialogOpen = false } = {}) => {
      const strip = modal.querySelector("#nsc-p-ruling-strip");
      if (!strip) return;
      const openDialog = modal.querySelector("#nsc-profile-ruling-dialog[open]");
      if (openDialog && !keepDialogOpen) openDialog.close();
      const targetName = String((info && info.name) || "").trim();
      const hasValidName = Boolean(targetName && targetName !== "Seeker");

      if (!hasValidName) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-status">管理记录 待识别用户名</span></div>`;
        return;
      }

      if (rulingState.targetName !== targetName || rulingState.status === "idle") {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="nsc-ruling-status">管理记录 · 未查询</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-manual-btn">查询</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-manual-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, false);
        });
        return;
      }

      if (rulingState.status === "loading" && rulingState.rows.length === 0) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-prefix">管理记录</span><span class="nsc-ruling-status">双源读取中...</span></div>`;
        return;
      }

      if (rulingState.status === "error" && rulingState.rows.length === 0) {
        const isLimited = rulingState.error === "rate_limited";
        const msg = isLimited
          ? `双源限流中 (${rulingState.retryAfter || 60}s)`
          : "双源查询暂不可用";
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="${isLimited ? "nsc-ruling-warn-text" : "nsc-ruling-status"}"><span class="nsc-ruling-prefix">管理记录</span>${escHtml(msg)}</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-retry-btn">重试</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-retry-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const rows = rulingState.rows || [];
      const isCalibrated = Boolean(rulingState.calibrated || rulingState.source === "dual");
      const formatDegradeReason = (rawErr) => {
        const s = String(rawErr || "").trim();
        if (!s) return "";
        if (s === "rate_limited") return "限流冷却中";
        return s;
      };
      const nsErrText = formatDegradeReason(rulingState.sourceErrors && rulingState.sourceErrors["ns-helper"]);
      const xxErrText = formatDegradeReason(rulingState.sourceErrors && rulingState.sourceErrors.xxboxx);
      const srcLabel = rulingState.syncingSecond
        ? (rulingState.source === "ns-helper"
          ? "已载入主源 ns-helper.z1rconium.com，正在增量校准 api.xxboxx.de..."
          : "已载入备用源 api.xxboxx.de，正在增量校准 ns-helper.z1rconium.com...")
        : isCalibrated
          ? "增量双源校准 (ns-helper.z1rconium.com + api.xxboxx.de)"
          : rulingState.source === "ns-helper"
            ? `主源 ns-helper.z1rconium.com（备用源 api.xxboxx.de 暂不可用${xxErrText ? `：${xxErrText}` : ""}）`
            : rulingState.source === "xxboxx"
              ? `备用源 api.xxboxx.de（主源 ns-helper.z1rconium.com 暂不可用${nsErrText ? `：${nsErrText}` : ""}）`
              : "管理记录";
      const srcBadgeText = rulingState.syncingSecond
        ? "校准中"
        : isCalibrated
          ? "双源"
          : rulingState.source === "ns-helper"
            ? "主源"
            : rulingState.source === "xxboxx"
              ? "备用源"
              : "";
      if (rows.length === 0) {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <div class="nsc-ruling-tags">
              <span class="nsc-ruling-prefix" title="${escHtml(srcLabel)}">管理记录</span>
              <span class="nsc-ruling-empty-ok">无管理记录</span>
            </div>
            <div class="nsc-ruling-ops">
              ${srcBadgeText ? `<span class="nsc-ruling-status" style="font-size:10.5px;" title="${escHtml(srcLabel)}">${escHtml(srcBadgeText)}</span>` : ""}
              <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录" aria-label="刷新管理记录">${rulingState.status === "loading" ? "…" : ICONS.refresh}</button>
            </div>
          </div>
        `;
        strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const summary = summarizeRulingRows(rows);
      const nowMs = Date.now();
      const activeMuteRow = rows.find((r) => r && r.muteDays > 0 && r.utcMs > 0 && nowMs >= r.utcMs && nowMs - r.utcMs < r.muteDays * 86400000);
      const activeMuteHtml = activeMuteRow
        ? `<span class="nsc-role-pill" data-role-tone="muted" title="近期存在生效中的禁言记录">禁言中</span>`
        : "";
      const tagsHtml = summary.tags
        .map((t) => `<button type="button" class="nsc-ruling-tag tone-${escHtml(t.tone)}" data-rfilter="${escHtml(t.filter)}" aria-expanded="false" aria-haspopup="dialog" aria-controls="nsc-profile-ruling-dialog">${escHtml(t.label)}</button>`)
        .join("");

      const prevExpandedFilter = openDialog ? (strip.querySelector('.nsc-ruling-tag[aria-expanded="true"]')?.dataset?.rfilter || "") : "";
      strip.innerHTML = `
        <div class="nsc-ruling-row">
          <div class="nsc-ruling-tags">
            <span class="nsc-ruling-prefix" title="${escHtml(srcLabel)}">管理记录</span>
            ${activeMuteHtml}${tagsHtml}
          </div>
          <div class="nsc-ruling-ops">
            ${srcBadgeText ? `<span class="nsc-ruling-status" style="font-size:10.5px;" title="${escHtml(srcLabel)}">${escHtml(srcBadgeText)}</span>` : ""}
            ${rulingState.error === "rate_limited" ? `<span class="nsc-ruling-status" style="font-size:10.5px;">冷却 ${rulingState.retryAfter}s</span>` : ""}
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录" aria-label="刷新管理记录">${rulingState.status === "loading" ? "…" : ICONS.refresh}</button>
          </div>
        </div>
      `;

      const dialog = modal.querySelector("#nsc-profile-ruling-dialog");
      const detail = dialog.querySelector(".nsc-profile-ruling-detail");
      const close = dialog.querySelector("[data-ruling-close]");
      let invoker = prevExpandedFilter ? strip.querySelector(`.nsc-ruling-tag[data-rfilter="${prevExpandedFilter}"]`) : null;
      if (invoker && dialog.open) invoker.setAttribute("aria-expanded", "true");
      let outsideDown = false;
      const openRecords = (button) => {
        if (!profileCurrent() || dialog.open) return;
        const previewList = filterRulingRows(rows, button.dataset.rfilter || "all");
        if (previewList.length === 0) return;
        detail.innerHTML = previewList.map((r, idx) => `
          <div class="nsc-profile-ruling-item">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <span><span class="nsc-ruling-kind ${escHtml(r.kind)}">${escHtml(r.kindLabel)}</span> <span style="color:var(--nsc-muted);">#${escHtml(r.recordId || "-")}</span></span>
              <span class="nsc-ruling-time">${escHtml(r.beijingTime || r.relTime || "")}</span>
            </div>
            <div>原因：${highlightRulingText(r.reasonText)}</div>
            <div style="color:var(--nsc-muted);">处理：${highlightRulingText(r.cleanActions)}</div>
            <div class="nsc-ruling-post-row">
              ${r.postTarget
                ? `<button type="button" class="nsc-ruling-post-btn" data-rpost-idx="${idx}">关联内容：${escHtml(r.postTarget.label)}</button>
                   <a href="${escHtml(r.postTarget.href)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:var(--nsc-muted);text-decoration:none;display:inline-flex;align-items:center;">原帖<span class="nsc-ext-ico">${ICONS.external}</span></a>`
                : `<span style="font-size:11px;color:var(--nsc-muted);">无关联内容</span>`}
            </div>
          </div>
        `).join("");
        invoker = button;
        dialog.querySelector("#nsc-profile-ruling-title").textContent = `管理记录 · ${button.textContent}`;
        button.setAttribute("aria-expanded", "true");
        dialog.showModal();
        detail.scrollTop = 0;
        detail.querySelectorAll("[data-rpost-idx]").forEach((b) => {
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            const item = previewList[Number(b.dataset.rpostIdx)];
            if (!item || !item.postTarget) return;
            closeUserProfileModal();
            openPostInChat({
              postId: item.postTarget.postId,
              url: item.postTarget.href,
              title: `帖子 #${item.postTarget.postId}`,
              targetFloor: item.postTarget.floorId,
            });
          });
        });
      };
      close.onclick = () => dialog.close();
      dialog.onpointerdown = (e) => { outsideDown = e.target === dialog; };
      dialog.onclick = (e) => {
        if (outsideDown && e.target === dialog) dialog.close();
        outsideDown = false;
      };
      // Native modal dialog processes Escape; stop the host's global Escape handler.
      dialog.onkeydown = (e) => { if (e.key === "Escape") e.stopPropagation(); };
      dialog.onclose = () => {
        if (dialog.open) return;
        invoker?.setAttribute("aria-expanded", "false");
        if (profileCurrent() && invoker?.isConnected) invoker.focus({ preventScroll: true });
      };
      strip.querySelectorAll(".nsc-ruling-tag").forEach((btn) => {
        btn.onclick = () => openRecords(btn);
      });
      strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", () => triggerRulingQuery(targetName, true));
    };

    const triggerRulingQuery = async (targetName, force = false) => {
      const cleanName = String(targetName || "").trim();
      if (!cleanName || cleanName === "Seeker") return;
      if (!force && rulingState.targetName === cleanName && rulingState.status !== "idle") return;
      const isSameTarget = rulingState.targetName === cleanName;
      if (!isSameTarget) {
        rulingState.rows = [];
        rulingState.source = "";
        rulingState.sources = [];
        rulingState.calibrated = false;
        rulingState.degraded = false;
        rulingState.sourceErrors = {};
      }
      rulingState.targetName = cleanName;
      const request = ++rulingState.request;
      rulingState.status = "loading";
      rulingState.syncingSecond = false;
      rulingState.error = "";
      renderRulingStrip({ name: cleanName }, { keepDialogOpen: isSameTarget });

      const onPartial = (partial) => {
        if (!profileCurrent() || request !== rulingState.request || String(currentInfo?.name || "").trim() !== cleanName) return;
        if (!partial || !partial.ok) return;
        rulingState.status = "ready";
        rulingState.rows = Array.isArray(partial.rows) ? partial.rows : [];
        rulingState.source = partial.source || "";
        rulingState.sources = Array.isArray(partial.sources) ? partial.sources : [];
        rulingState.calibrated = false;
        rulingState.degraded = false;
        rulingState.syncingSecond = Boolean(partial.syncingSecond);
        rulingState.sourceErrors = partial.sourceErrors && typeof partial.sourceErrors === "object" ? { ...partial.sourceErrors } : {};
        rulingState.error = "";
        renderRulingStrip({ name: cleanName }, { keepDialogOpen: true });
      };

      const res = await fetchUserRulingRecords(cleanName, force, { onPartial });
      if (!profileCurrent() || request !== rulingState.request || String(currentInfo?.name || "").trim() !== cleanName) return;
      rulingState.syncingSecond = false;
      if (res && res.ok) {
        rulingState.status = "ready";
        rulingState.rows = Array.isArray(res.rows) ? res.rows : [];
        rulingState.source = res.source || "";
        rulingState.sources = Array.isArray(res.sources) ? res.sources : [];
        rulingState.calibrated = Boolean(res.calibrated || res.source === "dual");
        rulingState.degraded = Boolean(res.degraded);
        rulingState.sourceErrors = res.sourceErrors && typeof res.sourceErrors === "object" ? { ...res.sourceErrors } : {};
        rulingState.error = "";
      } else {
        rulingState.error = (res && res.error) || "query_failed";
        rulingState.retryAfter = (res && res.retryAfter) || 0;
        rulingState.rows = Array.isArray(res && res.rows) ? res.rows : [];
        rulingState.source = (res && res.source) || "";
        rulingState.sources = [];
        rulingState.calibrated = false;
        rulingState.degraded = true;
        rulingState.sourceErrors = res && res.sourceErrors && typeof res.sourceErrors === "object" ? { ...res.sourceErrors } : {};
        rulingState.status = rulingState.rows.length > 0 ? "ready" : "error";
      }
      renderRulingStrip({ name: cleanName }, { keepDialogOpen: true });
    };

    let followBusy = false, followError = "", followSyncMsg = "", blackBusy = false, blackError = "";
    let followBefore = null;
    let currentInfo, profileLoading, syncRecentSpeech;
    const cachedRoleBadges = Array.isArray(userObj.badges) && userObj.badges.length > 0
      ? userObj.badges
      : (userObj.uid && typeof getCachedRoleBadges === "function" ? getCachedRoleBadges(userObj.uid) : []);
    let profileAccount = validContentId(state.currentUserId);
    const sameProfileAccount = () => {
      const cur = validContentId(state.currentUserId);
      if (!profileAccount && cur) profileAccount = cur;
      return cur === profileAccount;
    };
    const profileCurrent = () => modalSeq === _profileModalSeq && sameProfileAccount() && backdrop.classList.contains("is-open");
    const syncProfileFollowButton = () => {
      if (!profileCurrent()) return;
      const btn = modal.querySelector("#nsc-p-follow");
      if (!btn) return;
      const uid = btn.dataset.uid;
      const nameReady = Boolean(currentInfo?.name && currentInfo.name !== "Seeker");
      const eligible = canReadProfileFollow(uid) && nameReady;
      const active = followBusy ? followBefore : officialFollowActive(uid);
      const loading = eligible && Boolean(state.followData.loading);
      const busy = followBusy || loading;
      const label = followBusy
        ? (followSyncMsg || (active ? "正在取消关注" : "正在关注"))
        : loading
          ? "正在读取关注"
          : !eligible
            ? "无法关注"
            : active === null
              ? "重试读取关注状态"
              : active
                ? "已关注，点击取消关注"
                : "关注";
      btn.querySelector(".nsc-profile-action-label").textContent = active ? "取消关注" : "关注";
      const icoHost = btn.querySelector(".nsc-profile-action-ico");
      if (icoHost && typeof ICONS !== "undefined") {
        const nextIco = active ? (ICONS.userFollowing || ICONS.bell) : (ICONS.userFollow || ICONS.bell);
        if (icoHost.dataset.nscIcoState !== String(Boolean(active))) {
          icoHost.dataset.nscIcoState = String(Boolean(active));
          icoHost.innerHTML = nextIco;
        }
      }
      btn.disabled = !eligible;
      btn.setAttribute("aria-disabled", String(busy || !eligible));
      btn.setAttribute("aria-busy", String(busy));
      if (active === null) btn.removeAttribute("aria-pressed");
      else btn.setAttribute("aria-pressed", String(active));
      btn.title = followError ? `${label} · ${followError}` : label;
      btn.setAttribute("aria-label", label);
    };
    const announceRelation = (id, text) => {
      modal.querySelector(`#nsc-profile-${id}-result`).textContent = text || "";
    };
    _syncOpenProfileFollow = syncProfileFollowButton;
    const actionButton = (id, caption, icon, label = caption, controls = "") => `<button type="button" id="nsc-p-${id}" title="${label}" aria-label="${label}"${controls ? ` aria-controls="${controls}"` : ""}><span aria-hidden="true"><span class="nsc-profile-action-ico">${icon}</span><span class="nsc-profile-action-label">${caption}</span></span></button>`;
    const renderModal = (rawInfo, loading) => {
      const previousInfo = currentInfo;
      const hydratedBadges = rawInfo?.uid && typeof getCachedRoleBadges === "function"
        ? getCachedRoleBadges(rawInfo.uid)
        : [];
      const effectiveBadges = Array.isArray(rawInfo?.badges) && rawInfo.badges.length > 0
        ? rawInfo.badges
        : (Array.isArray(previousInfo?.badges) && previousInfo.badges.length > 0
          ? previousInfo.badges
          : (hydratedBadges.length > 0 ? hydratedBadges : cachedRoleBadges));
      const info = (!Array.isArray(rawInfo?.badges) || rawInfo.badges.length === 0) && effectiveBadges.length > 0
        ? { ...rawInfo, badges: effectiveBadges }
        : rawInfo;
      currentInfo = info;
      profileLoading = loading;
      const domSig = typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(cachedSigHtml) : "";
      const apiSig = info.signature ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.signature) : escHtml(info.signature)) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio
        ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.readme) : escHtml(info.readme))
        : "";
      const sigContent = domSig || apiSig || apiReadme;
      const effProfLv = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(info.level, info.legs) : null;
      const profLvLabel = (effProfLv && effProfLv.label) || info.level || "";
      const lvNum = effProfLv && effProfLv.tier > 0 ? effProfLv.tier : (typeof getLevelTierNumber === "function" ? getLevelTierNumber(profLvLabel) : 0);
      const canProfileStarJump = Boolean(info.uid && typeof canOpenStardustAnalytics === "function" && canOpenStardustAnalytics());
      const roleBadgesHtml = typeof renderRoleBadgesHtml === "function"
        ? renderRoleBadgesHtml(effectiveBadges)
        : effectiveBadges
          .filter((b) => b && b.text)
          .map((b) => `<span class="nsc-role-pill" data-role-tone="${escHtml(b.tone || "role")}">${escHtml(b.text)}</span>`)
          .join("");

      const safeAvatar = typeof safeUrl === "function"
        ? (safeUrl(info.avatar, true) || "/static/image/favicon/android-chrome-192x192.png")
        : (info.avatar || "/static/image/favicon/android-chrome-192x192.png");

      const next = document.createElement("template");
      next.innerHTML = `
        <button type="button" class="nsc-profile-close" id="nsc-p-close" aria-label="关闭名片" title="关闭 (Esc)">${ICONS.close}</button>
        <div class="nsc-profile-scroll">
          <div class="nsc-profile-banner"></div>
          <div class="nsc-profile-body">
          <div class="nsc-profile-head">
            <img src="${escHtml(safeAvatar)}" loading="lazy" decoding="async" />
            <div>
              <div class="nsc-profile-name">${escHtml(info.name)}${roleBadgesHtml}</div>
              <div class="nsc-profile-identity">ID: ${escHtml(info.uid || "-")} · ${profLvLabel && profLvLabel !== "--" ? `<span class="nsc-lv-pill"${lvNum > 0 ? ` data-lv="${lvNum}"` : ""}${effProfLv && effProfLv.tooltip ? ` title="${escHtml(effProfLv.tooltip)}"` : ""}>${escHtml(profLvLabel)}</span>` : "--"} · 加入 ${escHtml(info.days)}${loading ? " (读取中...)" : ""}</div>
            </div>
          </div>
          ${previousInfo ? "" : `<div class="nsc-profile-actions" role="group" aria-label="名片操作">
            ${actionButton("follow", "关注", ICONS.userFollow || ICONS.bell)}
            ${actionButton("friend", "好友", ICONS.carpool)}
            ${actionButton("black", "屏蔽", ICONS.shieldOff || ICONS.inside, "官方屏蔽")}
            ${actionButton("only", "只看", ICONS.eye)}
            ${actionButton("pm", "私信", ICONS.pm)}
            ${actionButton("space", "空间", ICONS.home)}
            ${actionButton("transfer", "转账", ICONS.stardust || ICONS.trade, "赠送星辰", "nsc-p-transfer-form")}
          </div>`}
          <div class="nsc-profile-action-status" role="status"></div>
          <div id="nsc-profile-follow-result" class="nsc-profile-sr-status" role="status"></div>
          <div id="nsc-profile-black-result" class="nsc-profile-sr-status" role="status"></div>
          <form class="nsc-profile-transfer-form" id="nsc-p-transfer-form" hidden>
            <label for="nsc-p-gift-amount">星辰金额</label>
            <input id="nsc-p-gift-amount" type="text" inputmode="numeric" autocomplete="off" placeholder="请输入赠送星辰数量（正整数）" />
            <div class="nsc-profile-transfer-actions">
              <button type="button" class="nsc-chrome-btn" data-transfer-cancel>取消</button>
              <button type="button" class="nsc-chrome-btn" data-transfer-confirm hidden>确认转账</button>
              <button type="submit" class="nsc-chrome-btn" data-transfer-submit>核对转账</button>
            </div>
          </form>
          <div class="nsc-ruling-strip" id="nsc-p-ruling-strip"></div>
          <div class="nsc-profile-stats" role="group" aria-label="用户指标">
            <div><strong>${escHtml(info.legs)}</strong><span><span class="nsc-stat-ico" aria-hidden="true">${ICONS.leg}</span>鸡腿</span></div>
            ${canProfileStarJump
              ? `<button type="button" id="nsc-p-stat-stars" title="进入 TA 的星辰全量分析"><strong>${escHtml(info.stars)}</strong><span><span class="nsc-stat-ico" aria-hidden="true">${ICONS.award}</span>星辰</span></button>`
              : `<div><strong>${escHtml(info.stars)}</strong><span><span class="nsc-stat-ico" aria-hidden="true">${ICONS.award}</span>星辰</span></div>`}
            <button type="button" id="nsc-p-stat-posts" ${info.uid ? "" : "disabled"}><strong>${escHtml(info.posts)}</strong><span><span class="nsc-stat-ico" aria-hidden="true">${ICONS.edit}</span>主题</span></button>
            <button type="button" id="nsc-p-stat-comments" ${info.uid ? "" : "disabled"}><strong>${escHtml(info.comments)}</strong><span><span class="nsc-stat-ico" aria-hidden="true">${ICONS.replyMe}</span>评论</span></button>
          </div>
          <section class="nsc-profile-recent-speech" id="nsc-p-recent-speech" aria-labelledby="nsc-p-recent-title">
            <div class="nsc-profile-recent-heading">
              <h3 id="nsc-p-recent-title">最近发言</h3>
              <span role="status"></span>
            </div>
            <button type="button" hidden></button>
          </section>
          ${info.bio ? `<div class="nsc-profile-bio">简介：${escHtml(info.bio)}</div>` : ""}
          <div class="nsc-profile-sig">
            <div class="nsc-profile-sig-label">个性签名</div>
            <div class="nsc-profile-sig-body">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
            ${apiReadme && (domSig || apiSig) ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed var(--nsc-border);"><div class="nsc-profile-sig-label">个人主页 README</div><div>${apiReadme}</div></div>` : ""}
          </div>
          <div class="nsc-profile-btns"></div>
          </div>
        </div>
        <dialog class="nsc-profile-ruling-dialog" id="nsc-profile-ruling-dialog" aria-labelledby="nsc-profile-ruling-title">
          <header><h3 id="nsc-profile-ruling-title">管理记录</h3><button type="button" data-ruling-close autofocus>关闭</button></header>
          <div class="nsc-profile-ruling-detail"></div>
        </dialog>
      `;
      if (previousInfo) {
        // Only hydrate profile content; the toolbar, live regions and open form stay mounted.
        const body = modal.querySelector(".nsc-profile-body");
        for (const selector of [".nsc-profile-head img", ".nsc-profile-name", ".nsc-profile-identity", ".nsc-profile-stats", ".nsc-profile-bio", ".nsc-profile-sig"]) {
          const before = body.querySelector(selector);
          const after = next.content.querySelector(selector);
          if (before && after) {
            if (!before.isEqualNode(after)) before.replaceWith(after);
          } else if (before) before.remove();
          else if (after) body.querySelector(".nsc-profile-sig").before(after);
        }
      } else {
        modal.replaceChildren(next.content);
        syncRecentSpeech = _openProfileSpeech = bindProfileRecentSpeech(modal.querySelector("#nsc-p-recent-speech"), profileCurrent);
      }
      syncRecentSpeech(info);
      const btnsEl = modal.querySelector(".nsc-profile-btns");
      const pluginButtons = new Map(Array.from(btnsEl.children, (button) => [button.dataset.actionId, button]));
      const visibleButtons = [];
      const bindPluginAction = (act) => () => {
        if (!profileCurrent() || typeof act.onClick !== "function") return;
        try {
          Promise.resolve(act.onClick(currentInfo, { refresh: () => {
            if (profileCurrent()) renderModal(currentInfo, profileLoading);
          } })).catch(() => {});
        } catch (_) {}
      };
      for (const act of state.registry.userActions || []) {
        try {
          if (!act?.places?.includes("profile")) continue;
          if (typeof act.visibleFn === "function" && !act.visibleFn(info)) continue;
          const label = typeof act.labelFn === "function" ? act.labelFn(info) : (act.label || act.id);
          const b = pluginButtons.get(act.id) || document.createElement("button");
          b.type = "button";
          b.dataset.actionId = act.id;
          if (b.textContent !== label) b.textContent = label;
          b.onclick = bindPluginAction(act);
          visibleButtons.push(b);
          pluginButtons.delete(act.id);
        } catch (_) {}
      }
      for (const b of pluginButtons.values()) b.remove();
      visibleButtons.forEach((b, index) => {
        if (btnsEl.children[index] !== b) btnsEl.insertBefore(b, btnsEl.children[index] || null);
      });
      modal.querySelector("#nsc-p-close").onclick = closeUserProfileModal;
      const pmBtn = modal.querySelector("#nsc-p-pm");
      pmBtn.disabled = !info.uid;
      pmBtn.onclick = () => {
        if (!profileCurrent() || !info.uid) return;
        closeUserProfileModal();
        switchChannel("pm", false);
        openPmConversation(info);
      };
      const spaceBtn = modal.querySelector("#nsc-p-space");
      spaceBtn.disabled = !info.uid;
      const openSpace = (tab) => {
        if (profileCurrent() && info.uid) openUserSpaceModal(info, tab, cachedSigHtml);
      };
      spaceBtn.onclick = () => openSpace("posts");
      const starStatBtn = modal.querySelector("#nsc-p-stat-stars");
      if (starStatBtn) {
        starStatBtn.onclick = () => {
          if (profileCurrent() && info.uid && typeof openStardustAnalyticsForUser === "function") {
            openStardustAnalyticsForUser(info);
          }
        };
      }
      modal.querySelector("#nsc-p-stat-posts").onclick = () => openSpace("posts");
      modal.querySelector("#nsc-p-stat-comments").onclick = () => openSpace("comments");
      const followBtn = modal.querySelector("#nsc-p-follow");
      const uid = String(info.uid || "");
      if (followBtn.dataset.uid !== uid) {
        if (followBusy) _nativeFollowController?.abort();
        followBusy = false;
        followError = "";
        announceRelation("follow", "");
      }
      followBtn.dataset.uid = uid;
      if (String(previousInfo?.uid || "") !== uid && canReadProfileFollow(uid) && !state.followData.loaded) {
        fetchFansOrFollow("follow");
      }
      syncProfileFollowButton();
      followBtn.onclick = async () => {
        const current = () => profileCurrent() && followBtn.dataset.uid === uid;
        if (!current() || followBusy || !canReadProfileFollow(info.uid) || !info.name || info.name === "Seeker") return;
        followError = "";
        followSyncMsg = "";
        announceRelation("follow", "");
        let active = officialFollowActive(info.uid);
        if (active === null) {
          followBusy = true;
          followBefore = null;
          syncProfileFollowButton();
          const list = await fetchFansOrFollow("follow");
          if (!current()) {
            followBusy = false;
            syncProfileFollowButton();
            return;
          }
          active = officialFollowActive(info.uid);
          if (list === null || active === null) {
            followBusy = false;
            followError = "关注状态读取失败，请重试";
            announceRelation("follow", followError);
            syncProfileFollowButton();
            return;
          }
        }
        followBefore = active;
        await toggleNativeFollow(info, !active, current, (busy, message) => {
          followBusy = busy;
          if (busy) {
            followSyncMsg = message || "";
            if (message) announceRelation("follow", message);
          } else {
            followSyncMsg = "";
            followError = /^(已关注|已取消关注)$/.test(message) ? "" : message;
            announceRelation("follow", message);
          }
          syncProfileFollowButton();
        });
      };
      if (!previousInfo) _openProfileGift = bindProfileStardustGift(modal, profileCurrent);
      _openProfileGift?.setTarget(info.uid);
      const setToggle = (button, label, pressed) => {
        button.title = label;
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-pressed", String(pressed));
      };
      const friendBtn = modal.querySelector("#nsc-p-friend");
      const friendActive = state.friends.some((friend) => friend.name === info.name);
      friendBtn.querySelector(".nsc-profile-action-label").textContent = friendActive ? "已加好友" : "好友";
      setToggle(friendBtn, friendActive ? "已加本地好友，点击移除" : "加本地好友", friendActive);
      friendBtn.disabled = !info.name || info.name === "Seeker";
      friendBtn.onclick = () => {
        if (!profileCurrent()) return;
        toggleFriend(info, { localOnly: true });
        renderModal(currentInfo, profileLoading);
      };
      const blackBtn = modal.querySelector("#nsc-p-black");
      if (String(previousInfo?.uid || "") !== uid || previousInfo?.name !== info.name) {
        blackError = "";
        announceRelation("black", "");
      }
      const syncBlack = () => {
        const blackActive = isOfficiallyBlocked(info);
        blackBtn.querySelector(".nsc-profile-action-label").textContent = blackActive ? "已屏蔽" : "屏蔽";
        setToggle(blackBtn, blackActive ? "已屏蔽，点击解除官方屏蔽" : "官方屏蔽", blackActive);
        if (blackBusy) blackBtn.title = "正在更新官方屏蔽状态";
        else if (blackError) blackBtn.title += ` · ${blackError}`;
        blackBtn.disabled = !canReadProfileFollow(info.uid) || !info.name || info.name === "Seeker";
        blackBtn.setAttribute("aria-disabled", String(blackBusy || blackBtn.disabled));
        blackBtn.setAttribute("aria-busy", String(blackBusy));
      };
      syncBlack();
      blackBtn.onclick = async () => {
        if (!profileCurrent() || blackBusy || blackBtn.disabled) return;
        blackBusy = true;
        blackError = "";
        announceRelation("black", "");
        syncBlack();
        const res = await setOfficialBlock(info, !isOfficiallyBlocked(info)).catch(() => null);
        blackBusy = false;
        if (!profileCurrent()) return;
        const sameTarget = String(currentInfo.uid) === uid && currentInfo.name === info.name;
        if (sameTarget) {
          blackError = res?.ok ? "" : (res?.message || "官方屏蔽操作失败");
          announceRelation("black", blackError || (res.action === "added" ? "已屏蔽" : "已解除屏蔽"));
        }
        renderModal(currentInfo, profileLoading);
      };
      const onlyBtn = modal.querySelector("#nsc-p-only");
      onlyBtn.disabled = !state.currentRoom || !!state.activePmPeer;
      setToggle(onlyBtn, "只看 TA", state.onlyMember === info.name);
      onlyBtn.onclick = () => {
        if (!profileCurrent() || onlyBtn.disabled) return;
        state.onlyMember = state.onlyMember === info.name ? "" : info.name;
        state.onlyOp = false;
        applyMessageFilters();
        closeUserProfileModal();
      };
      if (!previousInfo || previousInfo.name !== info.name) renderRulingStrip(info);
    };

    backdrop.classList.add("is-open");
    const initName = userObj.author || userObj.name || "Seeker";
    let initUid = userObj.uid ? String(userObj.uid).trim() : "";
    if (!initUid && initName && initName !== "Seeker" && typeof findCachedUidByName === "function") {
      initUid = String(findCachedUidByName(initName) || "").trim();
    }
    const cachedSnap = initUid && state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, initUid)
      ? state.userCache[initUid]
      : null;
    renderModal(
      {
        uid: initUid,
        name: (cachedSnap && cachedSnap.name) || initName,
        avatar: userObj.avatar || (cachedSnap && cachedSnap.avatar) || (initUid ? `/avatar/${initUid}.png` : ""),
        level: userObj.level || (cachedSnap && cachedSnap.level) || "--",
        badges: cachedRoleBadges,
        days: (cachedSnap && cachedSnap.days) || "--",
        legs: (cachedSnap && cachedSnap.legs) || "--",
        stars: (cachedSnap && cachedSnap.stars) || "--",
        posts: (cachedSnap && cachedSnap.posts) || "--",
        comments: (cachedSnap && cachedSnap.comments) || "--",
        bio: (cachedSnap && cachedSnap.bio) || "",
        signature: (cachedSnap && cachedSnap.signature) || "",
        readme: (cachedSnap && cachedSnap.readme) || "",
      },
      true
    );
    if (state.rulingAutoQuery && initName && initName !== "Seeker") {
      triggerRulingQuery(initName, false);
    }

    if (!profileAccount && typeof ensureCurrentUserId === "function") {
      ensureCurrentUserId().then((resolved) => {
        if (!resolved || modalSeq !== _profileModalSeq || !sameProfileAccount()) return;
        if (backdrop.classList.contains("is-open") && currentInfo) renderModal(currentInfo, profileLoading);
      });
    }
    const fullInfo = await fetchUserProfile(initUid || userObj.uid, initName, { forceRefresh: true, allowHtmlFallback: true });
    if (modalSeq !== _profileModalSeq || !sameProfileAccount()) return;
    if (fullInfo && (userObj.uid || fullInfo.uid)) {
      syncUserBadgeToChatDom(userObj.uid || fullInfo.uid, fullInfo);
    }
    if (backdrop.classList.contains("is-open")) {
      renderModal(fullInfo, false);
      if (state.rulingAutoQuery && fullInfo && fullInfo.name && fullInfo.name !== "Seeker" && rulingState.targetName !== fullInfo.name.trim()) {
        triggerRulingQuery(fullInfo.name, false);
      }
    } else if (fullInfo && fullInfo.uid && String(_spaceModalState.uid) === String(fullInfo.uid)) {
      getOrCreateUserSpaceStore(fullInfo);
      _spaceModalState.info = fullInfo;
      renderUserSpaceIfOpen(fullInfo.uid);
    }
  }
