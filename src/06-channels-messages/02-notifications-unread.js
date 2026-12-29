  const _unreadCountGuard = createLatestGuard();
  let _unreadPollerStarted = false;
  let _lastUnreadTriggerAt = 0;

  const _notifGuards = {
    "at-me": createLatestGuard(),
    "reply-me": createLatestGuard(),
  };
  const _pmListGuard = createLatestGuard();
  const _sysNoticeGuard = createLatestGuard();
  const _markGuards = {
    "at-me": createLatestGuard(),
    "reply-me": createLatestGuard(),
    "pm": createLatestGuard(),
    "sys-notice": createLatestGuard(),
  };

  const _notificationChannels = {
    "at-me": { path: "at-me", countKey: "atMe" },
    "reply-me": { path: "reply-to-me", countKey: "reply" },
  };

  function needsMessageBadgeHydration() {
    const uid = notificationAccountId();
    if (!uid || !(state.totalMessageUnread > 0)) return false;
    const gen = state.messageCountGeneration;
    const pmReady = state.pmList.loaded && !state.pmList.error && state.pmList.accountId === uid && gen != null && state.pmList.countGeneration === gen;
    const sysReady = state.sysNoticeList.loaded && !state.sysNoticeList.error && state.sysNoticeList.accountId === uid && gen != null && state.sysNoticeList.countGeneration === gen;
    return !(pmReady && sysReady);
  }

  function startUnreadPoller() {
    if (_unreadPollerStarted) return;
    _unreadPollerStarted = true;
    const triggerPoll = (minGapMs) => {
      if (!state.enabled || !(state.currentUserId > 0)) return;
      if (!document.body.classList.contains("nsc-app-active")) return;
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - _lastUnreadTriggerAt < minGapMs) return;
      _lastUnreadTriggerAt = now;
      fetchUnreadCounts();
    };
    setInterval(() => {
      if (!document.body.classList.contains("nsc-app-active")) return;
      if (state.enabled && state.currentUserId > 0 && document.visibilityState === "visible") {
        _lastUnreadTriggerAt = Date.now();
        fetchUnreadCounts();
      }
    }, 45000);
    const onVisibleWake = () => {
      if (document.visibilityState !== "visible") return;
      const needNow = needsMessageBadgeHydration() && !state.pmList.loading && !state.sysNoticeList.loading;
      triggerPoll(needNow ? 0 : 15000);
    };
    document.addEventListener("visibilitychange", onVisibleWake);
    window.addEventListener("focus", onVisibleWake);
  }

  async function fetchUnreadCounts(skipKind, { allowDuringMark = false, skipMessageRefresh = false, forceMessageRefresh = false } = {}) {
    detectCurrentUser();
    const uid = notificationAccountId();
    if (!uid) return;
    _lastUnreadTriggerAt = Date.now();
    const tok = _unreadCountGuard.next();
    try {
      const counts = await loadUnreadCounts(tok.signal);
      if (!counts || !_unreadCountGuard.isCurrent(tok.seq) || uid !== notificationAccountId()) return;
      const refreshes = [];
      const msgRefreshes = [];
      const visible = document.visibilityState === "visible";
      for (const [kind, { countKey }] of Object.entries(_notificationChannels)) {
        const store = state.notifData[kind];
        const count = parseUnreadCount(counts, countKey);
        if (count === null) continue;
        const previous = notificationRemoteCount(kind, store);
        const history = count > 0 && hasNotificationReadHistory(uid, kind);
        const calibrate = skipKind !== kind && (history || store.loading || (visible && store.loaded && (store.error || count !== previous)));
        store.remoteUnreadCount = count;
        if (!(skipKind === kind && store.loading)) {
          store.countGeneration = tok.seq;
        }
        if (!store.loaded || count !== previous || calibrate) {
          store.canDeductLocal = false;
        }
        state.unreadCounts[countKey] = count;
        if (calibrate) refreshes.push(fetchNotifications(kind, true, count, { cold: !store.loaded }));
      }
      const prevTotal = state.totalMessageUnread;
      const total = parseUnreadCount(counts, "message");
      if (total !== null && (allowDuringMark || (!state.pmList.marking && !state.sysNoticeList.marking))) {
        const curGen = state.messageCountGeneration;
        const pmSynced = state.pmList.loaded && !state.pmList.error && !state.pmList.loading &&
          state.pmList.accountId === uid && curGen != null && state.pmList.countGeneration === curGen;
        const sysSynced = state.sysNoticeList.loaded && !state.sysNoticeList.error && !state.sysNoticeList.loading &&
          state.sysNoticeList.accountId === uid && curGen != null && state.sysNoticeList.countGeneration === curGen;
        const passiveUnchanged = !forceMessageRefresh &&
          skipKind !== "pm" && skipKind !== "sys-notice" &&
          state.unreadLoaded &&
          prevTotal === total &&
          pmSynced && sysSynced;

        state.totalMessageUnread = total;
        if (passiveUnchanged) {
          // Both stores already settled for this exact account & total: advance generation
          // in lockstep so neither channel loses its evidence or flashes to 0.
          state.messageCountGeneration = tok.seq;
          state.pmList.countGeneration = tok.seq;
          state.sysNoticeList.countGeneration = tok.seq;
          if (!skipMessageRefresh) state._messageSettlingGeneration = null;
          projectMessageUnread();
        } else {
          state.messageCountGeneration = tok.seq;
          const nowTs = Date.now();
          const pmForegroundLoading = skipKind === "pm" && Boolean(state.pmList.loading && state.pmList._foregroundLoading);
          const sysForegroundLoading = skipKind === "sys-notice" && Boolean(state.sysNoticeList.loading && state.sysNoticeList._foregroundLoading);
          const pmJustFetched = !forceMessageRefresh && skipKind === "pm" && !state.pmList.loading && state.pmList.loaded &&
            !state.pmList.error && state.pmList.accountId === uid && state.pmList.fetchedAt > 0 && (nowTs - state.pmList.fetchedAt) < 2500;
          const sysJustFetched = !forceMessageRefresh && skipKind === "sys-notice" && !state.sysNoticeList.loading && state.sysNoticeList.loaded &&
            !state.sysNoticeList.error && state.sysNoticeList.accountId === uid && state.sysNoticeList.fetchedAt > 0 && (nowTs - state.sysNoticeList.fetchedAt) < 2500;
          if (pmJustFetched) state.pmList.countGeneration = tok.seq;
          if (sysJustFetched) state.sysNoticeList.countGeneration = tok.seq;
          const wantRefresh = !skipMessageRefresh && ((total > 0 && visible) || state.pmList.loading || state.sysNoticeList.loading);
          const needPm = forceMessageRefresh || (wantRefresh && !pmForegroundLoading && !pmJustFetched);
          const needSys = forceMessageRefresh || (wantRefresh && !sysForegroundLoading && !sysJustFetched);
          const activeSettling = needPm || needSys || pmForegroundLoading || sysForegroundLoading;
          if (activeSettling) {
            state._messageSettlingGeneration = tok.seq;
            if (needPm) msgRefreshes.push(fetchPmList(true, { allowDuringMark }));
            if (needSys) msgRefreshes.push(fetchSysNotices(true, { allowDuringMark }));
            projectMessageUnread();
            if (msgRefreshes.length) {
              const msgAll = Promise.all(msgRefreshes).finally(() => {
                if (state._messageSettlingGeneration === tok.seq && !state.pmList.loading && !state.sysNoticeList.loading) {
                  state._messageSettlingGeneration = null;
                }
                if (_unreadCountGuard.isCurrent(tok.seq) && uid === notificationAccountId()) {
                  projectMessageUnread();
                  updateNotificationViews();
                }
              });
              refreshes.push(msgAll);
            }
          } else {
            if (!skipMessageRefresh) state._messageSettlingGeneration = null;
            if (total > 0 && !skipMessageRefresh && !forceMessageRefresh && !visible) {
              // Hidden-tab background poll intentionally skips message list refreshes: keep
              // previously settled channel badges unless they exceed the new total.
              projectSettledMessageFallback(total);
            } else {
              projectMessageUnread();
            }
          }
        }
      }
      state.unreadLoaded = true;
      const skipListPaint = skipKind && state.activeChannel === skipKind && (
        state.notifData[skipKind]?.loading ||
        (skipKind === "pm" && state.pmList.loading) ||
        (skipKind === "sys-notice" && state.sysNoticeList.loading)
      );
      if (skipListPaint) {
        renderLeftNav();
        syncNotificationUserBadge();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      } else {
        updateNotificationViews();
      }
      if (!skipKind) await Promise.all(refreshes);
    } catch (_) {}
  }

  function notificationAccountId() {
    const uid = Number(state.currentUserId);
    return Number.isSafeInteger(uid) && uid > 0 ? uid : 0;
  }

  function notificationRemoteCount(kind, store) {
    return store.remoteUnreadCount ?? parseUnreadCount(state.unreadCounts, _notificationChannels[kind].countKey) ?? 0;
  }

  function notificationBadgeCount(store, remoteCount) {
    if (!store.canDeductLocal) return remoteCount;
    let localOnly = 0;
    let knownUnread = 0;
    for (const row of store.items) {
      if (row.serverViewed !== false) continue;
      if (row.localViewed) localOnly++;
      else knownUnread++;
    }
    // If the snapshots disagree, we cannot safely attribute the count to these rows.
    return localOnly + knownUnread <= remoteCount ? remoteCount - localOnly : remoteCount;
  }

  function updateNotificationReadState(store, uid, cleanHistory) {
    if (!state.readNotifs || typeof state.readNotifs !== "object" || Array.isArray(state.readNotifs)) state.readNotifs = {};
    let removed = false;
    for (const row of store.items) {
      const key = `${uid}|${row.rowKey}`;
      // Prune legacy local-only entries once serverViewed === true is confirmed.
      if (cleanHistory && row.serverViewed === true && state.readNotifs[key]) {
        delete state.readNotifs[key];
        removed = true;
      }
      row.localViewed = false;
      row.viewed = row.serverViewed === true;
    }
    if (removed) saveJson(LS.READ_NOTIFS, state.readNotifs);
  }

  function isNotificationItemUnread(item, kind = "") {
    if (!item) return false;
    if (kind === "pm" || kind === "sys-notice") return Boolean(item.unread);
    if (kind === "at-me" || kind === "reply-me") return !item.viewed;
    if (typeof item.unread === "boolean") return item.unread;
    if (typeof item.viewed === "boolean") return !item.viewed;
    return false;
  }

  function sortNotificationRows(items, kind = "") {
    const list = Array.isArray(items) ? items.slice() : [];
    const unreadFirst = state.notifSortUnreadFirst !== false;
    return list.sort((a, b) => {
      if (unreadFirst) {
        const ua = isNotificationItemUnread(a, kind) ? 0 : 1;
        const ub = isNotificationItemUnread(b, kind) ? 0 : 1;
        if (ua !== ub) return ua - ub;
      }
      const tsDiff = (Number(b?.ts) || 0) - (Number(a?.ts) || 0);
      if (tsDiff !== 0) return tsDiff;
      const oa = typeof a?.serverOrder === "number" ? a.serverOrder : null;
      const ob = typeof b?.serverOrder === "number" ? b.serverOrder : null;
      if (oa !== null && ob !== null && oa !== ob) return oa - ob;
      return (Number(b?.id) || 0) - (Number(a?.id) || 0);
    });
  }

  function updateNotificationViews(kind) {
    renderLeftNav();
    syncNotificationUserBadge();
    if (kind != null && state.activeChannel === kind) {
      renderListToolbar();
      renderTopicList();
    }
    if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
  }

  function parseUnreadCount(counts, key) {
    const value = counts?.[key];
    if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return null;
    const count = Number(value);
    return Number.isSafeInteger(count) && count >= 0 ? count : null;
  }

  function hasNotificationReadHistory(uid, kind) {
    const prefix = `${uid}|${kind}:`;
    return Object.keys(state.readNotifs || {}).some((key) => key.startsWith(prefix) && state.readNotifs[key]);
  }

  function messagePeerId(row, uid, scopedPeer = null) {
    if (!uid) return 0;
    const sender = parseUnreadCount(row, "sender_id");
    const receiver = parseUnreadCount(row, "receiver_id");
    // The 5230 conversation identifies the peer when sender_id is omitted;
    // an explicit conflicting sender (or receiver) is not evidence.
    const peer = receiver === uid ? (sender ?? (row.sender_id == null ? scopedPeer : 0)) : sender === uid ? receiver : 0;
    return peer && peer !== uid && (scopedPeer === null || scopedPeer === peer) ? peer : 0;
  }

  function messageViewed(row) {
    return [true, 1, "1", "true"].includes(row.viewed) ? true
      : [false, 0, "0", "false"].includes(row.viewed) ? false : null;
  }

  function incomingMessageId(row, uid) {
    return Number(row.receiver_id) === uid ? (parseUnreadCount(row, "id") || 0) : 0;
  }

  function projectMessageUnread() {
    const uid = notificationAccountId();
    const generation = state.messageCountGeneration;
    const evidence = (store) => {
      if (!store || store.accountId !== uid) return [];
      if (store.countGeneration === generation) return store.unreadMsgIds || [];
      if (store.error && store.loaded && !store.loading && Array.isArray(store.unreadMsgIds)) {
        return store.unreadMsgIds;
      }
      return [];
    };
    const pm = new Set(evidence(state.pmList));
    const sys = new Set(evidence(state.sysNoticeList));
    for (const id of sys) {
      if (pm.delete(id)) sys.delete(id); // Conflicting ownership: don't credit either channel.
    }
    const total = state.totalMessageUnread;
    const settling = Boolean(
      generation != null &&
      state._messageSettlingGeneration === generation &&
      (state.pmList.loading || state.sysNoticeList.loading)
    );
    if (settling && total > 0) {
      const pmReady = state.pmList.accountId === uid && state.pmList.countGeneration === generation && !state.pmList.loading;
      const sysReady = state.sysNoticeList.accountId === uid && state.sysNoticeList.countGeneration === generation && !state.sysNoticeList.loading;
      const prevPm = Number(state.unreadCounts.message) || 0;
      const prevSys = Number(state.unreadCounts.sysNotice) || 0;
      if (pmReady && !sysReady) {
        const nextPm = Math.min(pm.size, total);
        state.unreadCounts.message = nextPm;
        state.unreadCounts.sysNotice = Math.min(prevSys, Math.max(0, total - nextPm));
      } else if (sysReady && !pmReady) {
        const nextSys = Math.min(sys.size, total);
        state.unreadCounts.sysNotice = nextSys;
        state.unreadCounts.message = Math.min(prevPm, Math.max(0, total - nextSys));
      }
      state.unassignedMessageUnread = 0;
      return;
    }
    if (total === 0) {
      state.unreadCounts.message = 0;
      state.unreadCounts.sysNotice = 0;
      state.unassignedMessageUnread = 0;
      return;
    }
    // If a new message arrived between /unread-count and list fetch (pm.size + sys.size > total),
    // clamp within total instead of flashing both channels to 0 until the next poll reconciles.
    if (total != null && pm.size + sys.size > total) {
      const nextPm = Math.min(pm.size, total);
      const nextSys = Math.min(sys.size, Math.max(0, total - nextPm));
      state.unreadCounts.message = nextPm;
      state.unreadCounts.sysNotice = nextSys;
      state.unassignedMessageUnread = 0;
      return;
    }
    state.unreadCounts.message = pm.size;
    state.unreadCounts.sysNotice = sys.size;
    state.unassignedMessageUnread = (total == null || settling)
      ? 0
      : Math.max(0, total - state.unreadCounts.message - state.unreadCounts.sysNotice);
  }

  function projectSettledMessageFallback(total) {
    const prevPm = Number(state.unreadCounts.message) || 0;
    const prevSys = Number(state.unreadCounts.sysNotice) || 0;
    if (prevPm + prevSys <= total) {
      state.unassignedMessageUnread = total - prevPm - prevSys;
    } else {
      projectMessageUnread();
    }
  }

  function reconcileMessageTotalFromRead(total, uid) {
    if (total === null || state.pmList.marking || state.sysNoticeList.marking) return;
    if (total === 0) {
      state.totalMessageUnread = 0;
      state.messageCountGeneration = Symbol();
      state._messageSettlingGeneration = null;
      projectMessageUnread();
      return;
    }
    if (total === state.totalMessageUnread) return;
    const gen = Symbol();
    state.totalMessageUnread = total;
    state.messageCountGeneration = gen;
    if (document.visibilityState === "visible") {
      state._messageSettlingGeneration = gen;
      const prevPm = Number(state.unreadCounts.message) || 0;
      const prevSys = Number(state.unreadCounts.sysNotice) || 0;
      if (prevPm + prevSys <= total) {
        state.unassignedMessageUnread = 0;
      } else {
        const nextPm = Math.min(prevPm, total);
        const nextSys = Math.min(prevSys, Math.max(0, total - nextPm));
        state.unreadCounts.message = nextPm;
        state.unreadCounts.sysNotice = nextSys;
        state.unassignedMessageUnread = 0;
      }
      Promise.allSettled([fetchPmList(true), fetchSysNotices(true)]).finally(() => {
        if (state._messageSettlingGeneration === gen && !state.pmList.loading && !state.sysNoticeList.loading) {
          state._messageSettlingGeneration = null;
        }
        if (state.messageCountGeneration === gen && uid === notificationAccountId()) {
          projectMessageUnread();
          updateNotificationViews();
        }
      });
      return;
    }
    projectSettledMessageFallback(total);
  }

  function unassignedMessageNotice() {
    const count = state.unassignedMessageUnread;
    if (!(count > 0)) return "";
    if (state.sysNoticeList && state.sysNoticeList.cappedByServer) {
      return `另有 ${count} 条较早未读消息超出官方接口单次返回窗口（100 条），仅计入用户总角标`;
    }
    return `${count} 条未读消息尚未确定归属，仅计入用户总角标`;
  }

  function syncNotificationUserBadge() {
    const notice = unassignedMessageNotice();
    const total = typeof getTotalUnreadCount === "function"
      ? getTotalUnreadCount()
      : (Number(state.unreadCounts.atMe) || 0) +
        (Number(state.unreadCounts.reply) || 0) +
        (state.totalMessageUnread ?? ((Number(state.unreadCounts.message) || 0) + (Number(state.unreadCounts.sysNotice) || 0)));
    let badgeMutated = false;
    const nextText = String(total);
    for (const el of (document.querySelectorAll?.(".user-card .notify-count") || [])) {
      const isSynth = Boolean(el.closest?.(".nsc-synth-user-card"));
      const nextDisp = total > 0 ? (isSynth ? "inline-flex" : "inline") : "none";
      if (el.textContent !== nextText) {
        el.textContent = nextText;
        badgeMutated = true;
      }
      if (el.style.display !== nextDisp) {
        el.style.display = nextDisp;
        badgeMutated = true;
      }
      if (notice) {
        el.dataset.nscUnassignedMessage = "1";
        el.title = notice;
      } else if (el.dataset.nscUnassignedMessage) {
        delete el.dataset.nscUnassignedMessage;
        el.removeAttribute("title");
      }
    }
    if (badgeMutated && state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") {
      syncRightNickPrivacyUi();
    }
  }

  async function loadUnreadCounts(signal) {
    const json = await fetchJsonWithTimeout("/api/notification/unread-count", {
      headers: { Accept: "application/json, text/plain, */*" },
      credentials: "include",
      cache: "no-store",
      signal,
    });
    return json?.success === false ? null : json?.unreadCount;
  }

  async function loadNotificationItems(kind, unreadCount, signal) {
    const endpoint = `/api/notification/${_notificationChannels[kind].path}/list`;
    const items = new Map();
    let unread = 0;
    let cappedByServer = false;
    let hitPageCap = false;
    let pageError = null;
    for (let page = 1; page <= 8; page++) {
      let json;
      try {
        json = await fetchJsonWithTimeout(`${endpoint}${page > 1 ? `?page=${page}` : ""}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          cache: "no-store",
          timeoutMs: 12000,
          signal,
        });
      } catch (err) {
        if (page === 1 || err?.name === "AbortError") throw err;
        pageError = err?.message || "后续分页加载失败";
        break;
      }
      const raw = Array.isArray(json?.data) ? json.data : json?.notifications;
      if (json?.success === false || !Array.isArray(raw)) {
        if (page === 1) throw new Error("通知列表响应无效");
        pageError = "后续分页响应无效";
        break;
      }
      let added = 0;
      for (const it of raw) {
        const uid = String(it.commenter_id || it.member_id || it.uid || "");
        const postId = String(it.post_id || it.postId || "");
        const rawFloorVal = it.floor_id ?? it.floorId ?? it.floor_index ?? it.floorIndex ?? it.floor;
        const hasFloorId = rawFloorVal !== undefined && rawFloorVal !== null && String(rawFloorVal).trim() !== "";
        const floorId = hasFloorId ? (Number(rawFloorVal) || 0) : 0;
        const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
        const id = Number(it.id || it.notification_id || it.notify_id || it.nid || it.msg_id || it.reply_id || it.comment_id || it.commentId) || 0;
        const rawCreated = it.created_at ?? it.createdAt ?? it.updated_at ?? it.time ?? "";
        const rowKey = id > 0 ? `${kind}:${id}:${postId}:${floorId}`
          : `${kind}:no-id:${JSON.stringify([postId, floorId, uid, rawCreated])}`;
        if (items.has(rowKey)) continue;
        const serverViewed = [1, "1", true, "true"].includes(it.viewed) ? true
          : [0, "0", false, "false"].includes(it.viewed) ? false : null;
        items.set(rowKey, {
          id, rowKey, postId, floorId, hasFloorId, uid, serverViewed,
          serverOrder: items.size,
          commentId: Number(it.comment_id || it.commentId) || 0,
          url: `/post-${postId}-${pageIndex}`,
          title: it.title || `帖子 #${postId}`,
          author: it.commenter_name || it.member_name || "Seeker",
          avatar: uid ? `/avatar/${uid}.png` : "",
          timeText: formatChineseTime("", rawCreated, ""),
          ts: parseFlexibleDate(rawCreated) || 0,
        });
        added++;
        if (serverViewed === false) unread++;
      }
      if (page > 1 && raw.length >= 20 && !added) {
        cappedByServer = true;
        break;
      }
      if (unreadCount !== null && unread >= unreadCount) break;
      if (raw.length < 20 || !added) break;
      if (page === 8 && unreadCount !== null && unread < unreadCount) {
        hitPageCap = true;
      }
    }
    items._cappedByServer = cappedByServer;
    items._hitPageCap = hitPageCap;
    items._pageError = pageError;
    return items;
  }

  function resolveNotificationTargetFloor(it) {
    if (!it) return "";
    const fid = Number(it.floorId);
    if (Number.isFinite(fid) && fid > 0) return String(fid);
    const cid = Number(it.commentId);
    if (Number.isFinite(cid) && cid > 0) return String(cid);
    if (it.hasFloorId && Number.isFinite(fid) && fid === 0) return "0";
    return "";
  }

  async function fetchNotifications(kind, silent = false, polledCount = null, { cold = false, skipCounts = false } = {}) {
    const store = state.notifData[kind];
    const config = _notificationChannels[kind];
    const uid = notificationAccountId();
    if (!store || !config || !uid) return;
    const guard = _notifGuards[kind];
    const tok = guard.next();
    const current = () => uid === notificationAccountId() && store === state.notifData[kind] && guard.isCurrent(tok.seq);
    store.loading = true;
    store.error = null;
    if (!silent && state.activeChannel === kind && store.items.length === 0) renderTopicList();
    let generation;
    try {
      if (!skipCounts && polledCount === null && (!silent || !state.unreadLoaded)) await fetchUnreadCounts(kind);
      if (!current()) return;
      const count = polledCount ?? (state.unreadLoaded ? notificationRemoteCount(kind, store) : null);
      generation = store.countGeneration;
      const items = await loadNotificationItems(kind, count, tok.signal);
      if (!current() || generation !== store.countGeneration) return;
      store.items = [...items.values()].sort((a, b) => b.ts - a.ts || b.id - a.id);
      store.loaded = true;
      store.accountId = uid;
      store.cappedByServer = Boolean(items._cappedByServer);
      store.hitPageCap = Boolean(items._hitPageCap);
      store.error = items._pageError || null;
      store.canDeductLocal = count !== null && count === notificationRemoteCount(kind, store);
      updateNotificationReadState(store, uid, !cold);
    } catch (err) {
      if (current() && generation === store.countGeneration && err?.name !== "AbortError") {
        store.error = err.message;
        store.canDeductLocal = false;
      }
    } finally {
      if (current()) {
        if (generation === store.countGeneration) {
          const remoteCount = notificationRemoteCount(kind, store);
          store.remoteUnreadCount = remoteCount;
          state.unreadCounts[config.countKey] = notificationBadgeCount(store, remoteCount);
        }
        store.loading = false;
        if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
        updateNotificationViews(kind);
      }
    }
  }

  async function postNotificationViewed(url, body, signal) {
    const rawHeaders = { ...(getNodeSeekPostHeaders() || {}) };
    if (body === null || body === undefined) {
      for (const k of Object.keys(rawHeaders)) {
        if (k.toLowerCase() === "content-type") delete rawHeaders[k];
      }
    }
    const opts = {
      method: "POST",
      credentials: "include",
      headers: rawHeaders,
      timeoutMs: 10000,
      signal,
    };
    if (body !== null && body !== undefined) {
      opts.body = JSON.stringify(body);
    }
    const resp = await fetchWithTimeout(url, opts);
    const result = await resp.json().catch(() => null);
    if (!resp.ok || result?.success === false) throw new Error("标记已读失败，请重试");
  }

  function runNotificationMark(kind, store, guard, isCurrentStore, mark) {
    const tok = guard.next();
    store.loading = false;
    const hadMarkError = Boolean(store.markError);
    store.markError = "";
    if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
    const current = () => isCurrentStore() && guard.isCurrent(tok.seq);
    // Suppress counts from polls already in flight or started during the write.
    _unreadCountGuard.abort();
    store.marking = Promise.resolve().then(async () => {
      if (current()) await mark(tok.signal, current);
    }).catch((err) => {
      if (current()) store.markError = err.message;
    }).finally(() => {
      if (!current()) return;
      _unreadCountGuard.abort();
      store.marking = null;
      updateNotificationViews(kind);
    });
    if (state.activeChannel === kind) {
      renderListToolbar();
      if (hadMarkError) renderTopicList();
    }
    if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    return store.marking;
  }

  async function markCategoryNotificationsRead(kind, idsOrAll) {
    const uid = notificationAccountId();
    if (!uid) return;
    if (kind === "at-me" || kind === "reply-me") {
      const config = _notificationChannels[kind];
      const store = state.notifData[kind];
      if (!config || !store) return;
      if (store.marking) {
        if (!store._pendingMarkQueue) store._pendingMarkQueue = [];
        store._pendingMarkQueue.push(idsOrAll);
        await store.marking;
        if (!store._pendingMarkQueue || store._pendingMarkQueue.length === 0) return;
        const queued = store._pendingMarkQueue.splice(0, store._pendingMarkQueue.length);
        const nextAll = queued.some((x) => x === "all");
        const nextIds = nextAll ? "all" : queued.flatMap((x) => (Array.isArray(x) ? x : [x]));
        return markCategoryNotificationsRead(kind, nextIds);
      }
      const isAll = idsOrAll === "all";
      const ids = isAll
        ? []
        : [...new Set((Array.isArray(idsOrAll) ? idsOrAll : [idsOrAll]).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))];
      if (!isAll && !ids.length) return;
      const ownsStore = () => uid === notificationAccountId() && state.notifData[kind] === store;
      if (_notifGuards[kind]) _notifGuards[kind].abort();
      const endpoint = `/api/notification/${config.path}/markViewed${isAll ? "?all=true" : ""}`;
      const payload = isAll ? null : (kind === "at-me" ? { atMe: ids } : { replys: ids });
      return runNotificationMark(kind, store, _markGuards[kind], ownsStore, async (signal, current) => {
        await postNotificationViewed(endpoint, payload, signal);
        if (!current()) return;
        const counts = await loadUnreadCounts(signal).catch(() => null);
        if (!current()) return;
        const remoteCount = parseUnreadCount(counts, config.countKey);
        if (remoteCount !== null) {
          store.remoteUnreadCount = remoteCount;
          store.countGeneration = Symbol();
        }
        const nextCount = remoteCount ?? notificationRemoteCount(kind, store);
        const itemsMap = await loadNotificationItems(kind, nextCount, signal);
        if (!current()) return;
        store.items = [...itemsMap.values()].sort((a, b) => b.ts - a.ts || b.id - a.id);
        store.loaded = true;
        store.accountId = uid;
        store.cappedByServer = Boolean(itemsMap._cappedByServer);
        store.hitPageCap = Boolean(itemsMap._hitPageCap);
        store.error = itemsMap._pageError || null;
        store.canDeductLocal = remoteCount !== null;
        updateNotificationReadState(store, uid, true);
        if (isAll && remoteCount === 0 && state.readNotifs && typeof state.readNotifs === "object") {
          const prefix = `${uid}|${kind}:`;
          let pruned = false;
          for (const k of Object.keys(state.readNotifs)) {
            if (k.startsWith(prefix)) {
              delete state.readNotifs[k];
              pruned = true;
            }
          }
          if (pruned) saveJson(LS.READ_NOTIFS, state.readNotifs);
        }
        const finalRemote = notificationRemoteCount(kind, store);
        state.unreadCounts[config.countKey] = notificationBadgeCount(store, finalRemote);
        if (counts) {
          for (const [k, cfg] of Object.entries(_notificationChannels)) {
            if (k === kind) continue;
            const c = parseUnreadCount(counts, cfg.countKey);
            if (c !== null && state.notifData[k]) {
              state.notifData[k].remoteUnreadCount = c;
              state.unreadCounts[cfg.countKey] = notificationBadgeCount(state.notifData[k], c);
            }
          }
          const totalMsg = parseUnreadCount(counts, "message");
          reconcileMessageTotalFromRead(totalMsg, uid);
        }
        if (isAll && remoteCount !== null && remoteCount > 0) {
          throw new Error(`官方接口返回成功，但仍有 ${remoteCount} 条未读未消除（可能为较早或已删帖通知），请前往官方通知页核查`);
        }
      });
    }
    if (kind === "pm" || kind === "sys-notice") {
      const isPm = kind === "pm";
      const store = isPm ? state.pmList : state.sysNoticeList;
      const getStore = () => (isPm ? state.pmList : state.sysNoticeList);
      const ownsStore = () => uid === notificationAccountId() && getStore() === store;
      while (ownsStore() && (state.pmList.marking || state.sysNoticeList.marking)) {
        await (state.pmList.marking || state.sysNoticeList.marking);
      }
      if (!uid || !ownsStore()) return;
      if (idsOrAll === "all") {
        _pmListGuard.abort();
        _sysNoticeGuard.abort();
        return runNotificationMark(kind, store, _markGuards[kind], ownsStore, async (signal, current) => {
          await postNotificationViewed("/api/notification/message/markViewed?all=true", null, signal);
          if (!current()) return;
          const prevGen = state.messageCountGeneration;
          await fetchUnreadCounts(null, { allowDuringMark: true, forceMessageRefresh: true });
          if (!current()) return;
          if (state.messageCountGeneration === prevGen) {
            await Promise.all([
              fetchPmList(true, { allowDuringMark: true }),
              fetchSysNotices(true, { allowDuringMark: true }),
            ]);
          }
          if (!current()) return;
          if (state.pmList.error || state.sysNoticeList.error) {
            throw new Error("已标为已读，未能完整刷新未读消息");
          }
        });
      }
      const peer = isPm ? null : 5230;
      const guard = isPm ? _pmListGuard : _sysNoticeGuard;
      const applyRows = isPm ? applyPmRows : applySysNoticeRows;
      return markMessageRowsRead(kind, store, guard, peer, idsOrAll, applyRows);
    }
  }

  function markNotificationViewed(kind, item) {
    if (!item || !item.id || item.viewed) return Promise.resolve();
    return markCategoryNotificationsRead(kind, [item.id]);
  }

  // Keep both toolbars disabled for the same invocation, including redraws.
  const _busyNotifToolbarStores = new WeakSet();

  function createNotificationBulkReadButton(kind) {
    const isSys = kind === "sys-notice";
    const getStore = () => (isSys ? state.sysNoticeList : state.notifData[kind]);
    const store = getStore();
    const items = store?.items || [];
    const countKey = isSys ? "sysNotice" : _notificationChannels[kind]?.countKey;
    const remoteCount = countKey ? (parseUnreadCount(state.unreadCounts, countKey) || 0) : 0;
    const hasUnread = isSys
      ? items.some((x) => x.unread) || Boolean(store?.unreadMsgIds?.length) || remoteCount > 0 || (state.unassignedMessageUnread || 0) > 0
      : items.some((row) => !row.viewed) || remoteCount > 0;
    const refreshToolbars = () => {
      if (getStore() !== store) return;
      if (state.activeChannel === kind) renderListToolbar();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    };
    const baseTitle = "官方标为全部已读";
    const label = store?.markError ? `${baseTitle}（${store.markError}）` : baseTitle;
    const button = createToolbarIconButton(ICONS.check, label, async () => {
      if (getStore() !== store || store.marking || _busyNotifToolbarStores.has(store)) return;
      _busyNotifToolbarStores.add(store);
      try {
        refreshToolbars();
        await markCategoryNotificationsRead(kind, "all");
      } finally {
        _busyNotifToolbarStores.delete(store);
        refreshToolbars();
      }
    });
    const isBusy = _busyNotifToolbarStores.has(store) || Boolean(store?.marking);
    setToolbarActionBusy(button, isBusy, isBusy || !hasUnread);
    return button;
  }

  function notificationReadBadgeHtml(row) {
    return row.viewed ? `<span class="nsc-badge-read">已读</span>` :
      `<span class="nsc-badge-dot" title="未读" aria-label="未读"></span>`;
  }

  function describeHiddenNotificationUnread(kind, visibleList = null) {
    const config = _notificationChannels[kind];
    const store = config ? state.notifData[kind] : null;
    if (!config || !store) return null;
    const remoteCount = Number(state.unreadCounts[config.countKey]) || 0;
    const items = Array.isArray(store.items) ? store.items : [];
    const loadedUnread = items.filter((row) => !row.viewed).length;
    const listArr = Array.isArray(visibleList) ? visibleList : items;
    const visibleUnread = listArr.filter((row) => !row.viewed).length;
    const missingTotal = Math.max(0, remoteCount - visibleUnread);
    const hiddenByBlacklist = items.filter(
      (row) => !row.viewed && typeof isMemberHidden === "function" && isMemberHidden(row.author)
    ).length;
    const nonBlockedUnread = Math.max(0, loadedUnread - hiddenByBlacklist);
    const hiddenByReadOnly = Array.isArray(visibleList) && state.notifFilterReadOnly ? nonBlockedUnread : 0;
    const hiddenBySearch = Array.isArray(visibleList) && state.searchKeyword
      ? Math.max(0, nonBlockedUnread - hiddenByReadOnly - visibleUnread)
      : 0;
    const offWindowUnread = Math.max(0, remoteCount - loadedUnread);
    const reasons = [];
    if (hiddenByReadOnly > 0) reasons.push(`当前已开启「已读」筛选，隐藏了 ${hiddenByReadOnly} 条未读`);
    if (hiddenByBlacklist > 0) reasons.push(`含 ${hiddenByBlacklist} 条来自已屏蔽/黑名单用户的未读`);
    if (hiddenBySearch > 0) reasons.push(`当前搜索词过滤掉了 ${hiddenBySearch} 条未读`);
    if (offWindowUnread > 0) {
      const capDetail = store.cappedByServer
        ? `超出官方单次返回窗口（最新 ${items.length} 条）`
        : store.hitPageCap
          ? "超出当前已扫描 8 页"
          : "可能为较早历史未读或原帖/评论已删除";
      reasons.push(`另有 ${offWindowUnread} 条官方未读不在当前列表（${capDetail}）`);
    }
    return {
      kind,
      remoteCount,
      loadedUnread,
      visibleUnread,
      missingTotal,
      hiddenByReadOnly,
      hiddenByBlacklist,
      hiddenBySearch,
      offWindowUnread,
      summary: reasons.join("；"),
      nativeHref: kind === "at-me" ? "/notification#/atMe" : "/notification#/reply",
    };
  }

  function buildHiddenNotificationBanner(kind, visibleList = null) {
    const config = _notificationChannels[kind];
    const store = config ? state.notifData[kind] : null;
    if (!config || !store || !store.loaded || store.loading) return null;
    const info = describeHiddenNotificationUnread(kind, visibleList);
    if (!info || (info.missingTotal <= 0 && !store.markError)) return null;
    const banner = document.createElement("div");
    banner.className = "nsc-notif-hidden-banner" + (store.markError ? " is-error" : "");
    banner.setAttribute("role", "status");
    const txt = document.createElement("div");
    txt.className = "nsc-notif-hidden-text";
    txt.textContent = store.markError
      ? store.markError
      : (info.summary || `角标显示 ${info.remoteCount} 条未读，但当前列表未全部显示`);
    banner.appendChild(txt);

    const actions = document.createElement("div");
    actions.className = "nsc-notif-hidden-actions";
    if (info.hiddenByReadOnly > 0) {
      const showBtn = document.createElement("button");
      showBtn.type = "button";
      showBtn.className = "nsc-mini-btn";
      showBtn.textContent = "显示全部";
      showBtn.addEventListener("click", () => {
        state.notifFilterReadOnly = false;
        renderListToolbar();
        renderTopicList();
      });
      actions.appendChild(showBtn);
    }
    if (info.offWindowUnread > 0 || info.hiddenByBlacklist > 0 || store.markError) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "nsc-mini-btn is-accent";
      const busy = _busyNotifToolbarStores.has(store) || Boolean(store.marking);
      clearBtn.disabled = busy;
      clearBtn.textContent = busy ? "清除中..." : "一键清除未读";
      clearBtn.addEventListener("click", async () => {
        if (store.marking || _busyNotifToolbarStores.has(store)) return;
        _busyNotifToolbarStores.add(store);
        try {
          if (state.activeChannel === kind) {
            renderListToolbar();
            renderTopicList();
          }
          if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
          await markCategoryNotificationsRead(kind, "all");
        } finally {
          _busyNotifToolbarStores.delete(store);
          if (state.activeChannel === kind) {
            renderListToolbar();
            renderTopicList();
          }
          if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        }
      });
      actions.appendChild(clearBtn);
    }
    const link = document.createElement("a");
    link.className = "nsc-notif-hidden-link";
    link.href = info.nativeHref;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "官方通知 ↗";
    actions.appendChild(link);
    banner.appendChild(actions);
    return banner;
  }

  function appendNotificationStatus(container, kind, list = []) {
    const store = kind === "sys-notice" ? state.sysNoticeList : kind === "pm" ? state.pmList : state.notifData[kind];
    const countKey = _notificationChannels[kind]?.countKey;
    const messages = [];
    if (store.markError || ((countKey || store.items.length) && store.error)) messages.push(store.markError || store.error);
    const unknown = !countKey && unassignedMessageNotice();
    if (unknown) messages.push(unknown);
    const localOnly = countKey && store.items.some((row) => row.localViewed);
    if (localOnly) messages.push("仅本机标读，未更改官方读态");
    const hiddenInfo = countKey && store.loaded && !store.loading ? describeHiddenNotificationUnread(kind, list) : null;
    if (hiddenInfo && hiddenInfo.missingTotal > 0) {
      messages.push(hiddenInfo.summary || (store.canDeductLocal ? "角标含当前列表未显示的未读通知" : "角标暂按官方未读计数显示"));
    }
    if (!messages.length) return;
    const status = document.createElement("div");
    status.className = "nsc-notification-status";
    status.setAttribute("role", "status");
    status.textContent = messages.join("；");
    if (localOnly) {
      status.textContent += " · ";
      const link = document.createElement("a");
      link.href = "/notification";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "官方通知";
      status.appendChild(link);
    }
    container.appendChild(status);
  }
