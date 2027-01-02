  const _unreadCountGuard = createLatestGuard();
  let _unreadPollerStarted = false;
  let _lastUnreadTriggerAt = 0;
  const _autoClearedOlderNotifKey = Object.create(null);
  const _autoClearingOlderNotifKey = Object.create(null);
  let _coldMessageRetryTimer = 0;
  let _coldMessageRetryUsed = false;

  function waitWithSignal(ms, signal) {
    if (signal?.aborted) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      let timer = 0;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (timer) {
          try { clearTimeout(timer); } catch (_) {}
          timer = 0;
        }
        if (signal && typeof signal.removeEventListener === "function") {
          signal.removeEventListener("abort", onAbort);
        }
        resolve(ok);
      };
      const onAbort = () => finish(false);
      if (signal && typeof signal.addEventListener === "function") {
        signal.addEventListener("abort", onAbort, { once: true });
      }
      if (typeof setTimeout === "function") {
        timer = setTimeout(() => finish(true), ms);
      } else {
        finish(true);
      }
    });
  }

  function clearColdMessageRetryTimer() {
    if (_coldMessageRetryTimer) {
      try { clearTimeout(_coldMessageRetryTimer); } catch (_) {}
      _coldMessageRetryTimer = 0;
    }
  }

  function resetNotificationAutoClearState() {
    for (const k of Object.keys(_autoClearedOlderNotifKey)) delete _autoClearedOlderNotifKey[k];
    for (const k of Object.keys(_autoClearingOlderNotifKey)) delete _autoClearingOlderNotifKey[k];
    clearColdMessageRetryTimer();
    _coldMessageRetryUsed = false;
  }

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
    clearColdMessageRetryTimer();
    _lastUnreadTriggerAt = Date.now();
    const tok = _unreadCountGuard.next();
    try {
      const counts = await loadUnreadCounts(tok.signal);
      if (!counts || !_unreadCountGuard.isCurrent(tok.seq) || uid !== notificationAccountId()) return;
      const refreshes = [];
      const msgRefreshes = [];
      const autoClearCandidates = [];
      const visible = document.visibilityState === "visible";
      for (const [kind, { countKey }] of Object.entries(_notificationChannels)) {
        const store = state.notifData[kind];
        if (!store) continue;
        if (!allowDuringMark && store.marking) continue;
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
        if (calibrate) {
          refreshes.push(fetchNotifications(kind, true, count, { cold: !store.loaded }));
        } else if (skipKind === kind && count > 0 && store.loaded && !store.loading && store._foregroundVisited) {
          autoClearCandidates.push([kind, store, count]);
        }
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
          // Clicking sys-notice when total hasn't changed and PM is already synced does not need to re-crawl PM pages (and vice versa).
          const pmReuseUnchanged = !forceMessageRefresh && skipKind === "sys-notice" && state.unreadLoaded && prevTotal === total && pmSynced;
          const sysReuseUnchanged = !forceMessageRefresh && skipKind === "pm" && state.unreadLoaded && prevTotal === total && sysSynced;
          if (pmJustFetched || pmReuseUnchanged) state.pmList.countGeneration = tok.seq;
          if (sysJustFetched || sysReuseUnchanged) state.sysNoticeList.countGeneration = tok.seq;
          const wantRefresh = !skipMessageRefresh && ((total > 0 && visible) || state.pmList.loading || state.sysNoticeList.loading);
          const needPm = forceMessageRefresh || (wantRefresh && !pmForegroundLoading && !pmJustFetched && !pmReuseUnchanged);
          const needSys = forceMessageRefresh || (wantRefresh && !sysForegroundLoading && !sysJustFetched && !sysReuseUnchanged);
          const activeSettling = needPm || needSys || pmForegroundLoading || sysForegroundLoading;
          if (activeSettling) {
            state._messageSettlingGeneration = tok.seq;
            // Start fast 1-request sys-notice fetch before PM scan so cappedByServer is known early.
            if (needSys) msgRefreshes.push(fetchSysNotices(true, { allowDuringMark }));
            if (needPm) msgRefreshes.push(fetchPmList(true, { allowDuringMark }));
            projectMessageUnread();
            if (msgRefreshes.length) {
              const msgAll = Promise.all(msgRefreshes).finally(() => {
                if (state._messageSettlingGeneration === tok.seq && !state.pmList.loading && !state.sysNoticeList.loading) {
                  state._messageSettlingGeneration = null;
                }
                if (_unreadCountGuard.isCurrent(tok.seq) && uid === notificationAccountId()) {
                  projectMessageUnread();
                  updateNotificationViews();
                  if (state.sysNoticeList.loaded && !state.sysNoticeList.error) {
                    _coldMessageRetryUsed = false;
                  } else if (
                    !state.sysNoticeList.loaded &&
                    state.sysNoticeList.error &&
                    state.totalMessageUnread > 0 &&
                    document.visibilityState === "visible" &&
                    !_coldMessageRetryUsed &&
                    typeof setTimeout === "function"
                  ) {
                    _coldMessageRetryUsed = true;
                    clearColdMessageRetryTimer();
                    _coldMessageRetryTimer = setTimeout(() => {
                      _coldMessageRetryTimer = 0;
                      if (uid === notificationAccountId() && !state.sysNoticeList.loaded && state.totalMessageUnread > 0 && document.visibilityState === "visible") {
                        fetchUnreadCounts(undefined, { forceMessageRefresh: true });
                      }
                    }, 2500);
                  }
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
      for (const [kind, store, count] of autoClearCandidates) {
        maybeAutoClearOffWindowNotif(kind, uid, store, count);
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
      row.viewed = row.serverViewed === true;
    }
    if (removed) saveJson(LS.READ_NOTIFS, state.readNotifs);
  }

  function getNotificationAnchorKey(item, kind = "") {
    if (!item) return "";
    if (item.rowKey) return String(item.rowKey);
    if (kind === "pm") return item.uid ? `pm:${item.uid}` : "";
    if (kind === "sys-notice") {
      const ids = Array.isArray(item.ids) && item.ids.length > 0 ? item.ids : (item.id ? [item.id] : []);
      return ids.length ? `sys:${ids.join(",")}` : "";
    }
    if ((kind === "at-me" || kind === "reply-me") && item.id) {
      return `${kind}:${item.id}:${item.postId || ""}:${item.floorId || 0}`;
    }
    return "";
  }

  function addSessionReadAnchor(key) {
    const clean = String(key || "").trim();
    if (!clean) return;
    if (!(state._sessionReadAnchorKeys instanceof Set)) {
      state._sessionReadAnchorKeys = new Set();
    }
    state._sessionReadAnchorKeys.add(clean);
  }

  function clearSessionReadAnchors(kind = "") {
    if (!(state._sessionReadAnchorKeys instanceof Set) || state._sessionReadAnchorKeys.size === 0) return;
    if (!kind) {
      state._sessionReadAnchorKeys.clear();
      return;
    }
    const prefix = kind === "sys-notice" ? "sys:" : `${kind}:`;
    for (const k of Array.from(state._sessionReadAnchorKeys)) {
      if (k.startsWith(prefix)) state._sessionReadAnchorKeys.delete(k);
    }
  }

  function isNotificationItemUnread(item, kind = "") {
    if (!item) return false;
    if (kind === "pm" || kind === "sys-notice") return Boolean(item.unread);
    if (kind === "at-me" || kind === "reply-me") return !item.viewed;
    if (typeof item.unread === "boolean") return item.unread;
    if (typeof item.viewed === "boolean") return !item.viewed;
    return false;
  }

  function sortNotificationRows(items, kind = "", opts = null) {
    const list = Array.isArray(items) ? items.slice() : [];
    const anchorSet = opts && opts.anchorKeys instanceof Set
      ? opts.anchorKeys
      : (opts && opts.ignoreAnchors
        ? null
        : (state._sessionReadAnchorKeys instanceof Set && state._sessionReadAnchorKeys.size > 0
          ? state._sessionReadAnchorKeys
          : null));
    const isUnreadWeighted = (item) => {
      if (isNotificationItemUnread(item, kind)) return true;
      if (!anchorSet || anchorSet.size === 0) return false;
      const ak = getNotificationAnchorKey(item, kind);
      return Boolean(ak && anchorSet.has(ak));
    };
    return list.sort((a, b) => {
      const ua = isUnreadWeighted(a) ? 0 : 1;
      const ub = isUnreadWeighted(b) ? 0 : 1;
      if (ua !== ub) return ua - ub;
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
        const clampedPrevPm = Math.min(prevPm, total);
        const nextSys = state.sysNoticeList.cappedByServer && prevSys > sys.size
          ? Math.min(prevSys, Math.max(0, total - clampedPrevPm))
          : Math.min(sys.size, total);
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
    // When with/5230 hit the official 100-row API window cap while PM list completed its scan
    // cleanly for the same account, the full remaining total (total - pm) belongs to 5230.
    const sysHasEvidence = Boolean(
      state.sysNoticeList &&
      state.sysNoticeList.accountId === uid &&
      state.sysNoticeList.loaded &&
      !state.sysNoticeList.loading &&
      (state.sysNoticeList.countGeneration === generation || state.sysNoticeList.error)
    );
    const pmHasEvidence = Boolean(
      state.pmList &&
      state.pmList.accountId === uid &&
      state.pmList.loaded &&
      !state.pmList.loading &&
      (state.pmList.countGeneration === generation || state.pmList.error)
    );
    const sysCapped = Boolean(sysHasEvidence && state.sysNoticeList.cappedByServer);
    const pmScanComplete = Boolean(pmHasEvidence && state.pmList.scanComplete && !state.pmList.error);
    if (total != null && total > 0 && sysCapped && pmScanComplete) {
      const nextPm = Math.min(pm.size, total);
      state.unreadCounts.message = nextPm;
      state.unreadCounts.sysNotice = Math.max(sys.size, Math.max(0, total - nextPm));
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
    let page1Count = 0;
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
        if (page === 2 && page1Count >= 50) cappedByServer = true;
        pageError = err?.message || "后续分页加载失败";
        break;
      }
      const raw = Array.isArray(json?.data) ? json.data : json?.notifications;
      if (json?.success === false || !Array.isArray(raw)) {
        if (page === 1) throw new Error("通知列表响应无效");
        if (page === 2 && page1Count >= 50) cappedByServer = true;
        pageError = "后续分页响应无效";
        break;
      }
      if (page === 1) page1Count = raw.length;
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

  function maybeAutoClearOffWindowNotif(kind, uid, store, remoteCount) {
    if (kind !== "at-me" && kind !== "reply-me") return null;
    if (!uid || !store || uid !== notificationAccountId() || store !== state.notifData[kind]) return null;
    if (!store.loaded || store.loading || store.marking) return null;
    if (store.error && !store._pageErrorOnly) return null;
    const count = Number(remoteCount);
    if (!Number.isSafeInteger(count) || count <= 0) return null;
    if (!Array.isArray(store.items) || !store.items.every((row) => row && row.serverViewed === true)) return null;
    const clearKey = `${uid}:${count}`;
    if (_autoClearedOlderNotifKey[kind] === clearKey || _autoClearingOlderNotifKey[kind] === clearKey) return null;
    _autoClearingOlderNotifKey[kind] = clearKey;
    return markCategoryNotificationsRead(kind, "all", {
      silentError: true,
      autoClearKey: clearKey,
    }).catch(() => {}).finally(() => {
      if (_autoClearingOlderNotifKey[kind] === clearKey) delete _autoClearingOlderNotifKey[kind];
    });
  }

  async function fetchNotifications(kind, silent = false, polledCount = null, { cold = false, skipCounts = false, allowDuringMark = false } = {}) {
    const store = state.notifData[kind];
    const config = _notificationChannels[kind];
    const uid = notificationAccountId();
    if (!store || !config || !uid || (store.marking && !allowDuringMark)) return;
    const guard = _notifGuards[kind];
    const tok = guard.next();
    const current = () => uid === notificationAccountId() && store === state.notifData[kind] && guard.isCurrent(tok.seq);
    store.loading = true;
    store.error = null;
    store._pageErrorOnly = false;
    if (!silent) store._foregroundVisited = true;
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
      store._pageErrorOnly = Boolean(items._pageError);
      store.canDeductLocal = count !== null && count === notificationRemoteCount(kind, store);
      updateNotificationReadState(store, uid, !cold);
    } catch (err) {
      if (current() && generation === store.countGeneration && err?.name !== "AbortError") {
        store.error = err.message;
        store._pageErrorOnly = false;
        store.canDeductLocal = false;
      }
    } finally {
      if (current()) {
        let autoClearRemote = 0;
        if (generation === store.countGeneration) {
          const remoteCount = notificationRemoteCount(kind, store);
          store.remoteUnreadCount = remoteCount;
          state.unreadCounts[config.countKey] = remoteCount;
          if (!silent && remoteCount > 0) {
            autoClearRemote = remoteCount;
          }
        }
        store.loading = false;
        if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
        updateNotificationViews(kind);
        if (autoClearRemote > 0) {
          maybeAutoClearOffWindowNotif(kind, uid, store, autoClearRemote);
        }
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

  function runNotificationMark(kind, store, guard, isCurrentStore, mark, { silentError = false } = {}) {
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
      if (current() && !silentError) store.markError = err.message;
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

  async function markCategoryNotificationsRead(kind, idsOrAll, { silentError = false, autoClearKey = "" } = {}) {
    const uid = notificationAccountId();
    if (!uid) return;
    if (kind === "at-me" || kind === "reply-me") {
      const config = _notificationChannels[kind];
      const store = state.notifData[kind];
      if (!config || !store) return;
      if (store.marking) {
        if (!store._pendingMarkQueue) store._pendingMarkQueue = [];
        store._pendingMarkQueue.push({ idsOrAll, silentError });
        await store.marking;
        if (uid !== notificationAccountId() || state.notifData[kind] !== store) return;
        if (!store._pendingMarkQueue || store._pendingMarkQueue.length === 0) return;
        const queued = store._pendingMarkQueue.splice(0, store._pendingMarkQueue.length);
        const nextAll = queued.some((x) => x.idsOrAll === "all");
        if (store._lastMarkClearedAll && !nextAll && notificationRemoteCount(kind, store) === 0) {
          return;
        }
        const nextIds = nextAll ? "all" : queued.flatMap((x) => (Array.isArray(x.idsOrAll) ? x.idsOrAll : [x.idsOrAll]));
        const nextSilent = queued.every((x) => Boolean(x.silentError));
        return markCategoryNotificationsRead(kind, nextIds, { silentError: nextSilent });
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
      const prevRemote = notificationRemoteCount(kind, store);
      let postAutoClearRemote = 0;
      const markPromise = runNotificationMark(kind, store, _markGuards[kind], ownsStore, async (signal, current) => {
        store._lastMarkClearedAll = false;
        await postNotificationViewed(endpoint, payload, signal);
        if (!current()) return;

        const readBackOnce = async () => {
          const expectedForScan = isAll ? 0 : Math.max(0, prevRemote - ids.length);
          const itemsMap = await loadNotificationItems(kind, expectedForScan, signal);
          if (!current()) return null;
          const counts = await loadUnreadCounts(signal).catch(() => null);
          if (!current()) return null;
          const remoteCount = parseUnreadCount(counts, config.countKey);
          return { itemsMap, counts, remoteCount };
        };

        const inspectSingle = (rb) => {
          const rows = [...rb.itemsMap.values()];
          const byId = new Map();
          let unreadInRows = 0;
          for (const r of rows) {
            if (r.id > 0) byId.set(r.id, r);
            if (r.serverViewed === false) unreadInRows++;
          }
          const unconfirmedIds = [];
          for (const id of ids) {
            const row = byId.get(id);
            if (row && row.serverViewed !== true) unconfirmedIds.push(id);
          }
          const countLag = rb.remoteCount !== null && prevRemote > 0 && rb.remoteCount >= prevRemote && unreadInRows < rb.remoteCount;
          return { unconfirmedIds, countLag };
        };

        let rb = await readBackOnce();
        if (!rb || !current()) return;

        let singleCheck = !isAll ? inspectSingle(rb) : null;
        if (singleCheck && (singleCheck.unconfirmedIds.length > 0 || singleCheck.countLag)) {
          const waited = await waitWithSignal(350, signal);
          if (!waited || !current()) return;
          const retryRb = await readBackOnce();
          if (!retryRb || !current()) return;
          rb = retryRb;
          singleCheck = inspectSingle(rb);
        }

        const { itemsMap, counts, remoteCount } = rb;
        if (remoteCount !== null) {
          store.remoteUnreadCount = remoteCount;
          store.countGeneration = Symbol();
        }
        store.items = [...itemsMap.values()].sort((a, b) => b.ts - a.ts || b.id - a.id);
        store.loaded = true;
        store.accountId = uid;
        store.cappedByServer = Boolean(itemsMap._cappedByServer);
        store.hitPageCap = Boolean(itemsMap._hitPageCap);
        store.error = itemsMap._pageError || null;
        store._pageErrorOnly = Boolean(itemsMap._pageError);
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
        if (isAll) {
          store._lastMarkClearedAll = remoteCount === 0;
          if (autoClearKey && remoteCount !== null) {
            if (remoteCount === 0) delete _autoClearedOlderNotifKey[kind];
            else _autoClearedOlderNotifKey[kind] = `${uid}:${remoteCount}`;
          }
        }
        const finalRemote = notificationRemoteCount(kind, store);
        state.unreadCounts[config.countKey] = finalRemote;
        if (counts) {
          for (const [k, cfg] of Object.entries(_notificationChannels)) {
            if (k === kind) continue;
            const c = parseUnreadCount(counts, cfg.countKey);
            if (c !== null && state.notifData[k] && !state.notifData[k].marking) {
              state.notifData[k].remoteUnreadCount = c;
              state.unreadCounts[cfg.countKey] = c;
            }
          }
          const totalMsg = parseUnreadCount(counts, "message");
          reconcileMessageTotalFromRead(totalMsg, uid);
        }
        if (singleCheck && singleCheck.unconfirmedIds.length > 0) {
          throw new Error("官方接口未确认该通知已读，请重试或前往官方通知页核查");
        }
        if (isAll && remoteCount !== null && remoteCount > 0 && !silentError) {
          throw new Error(`官方接口返回成功，但仍有 ${remoteCount} 条未读未消除（可能为较早或已删帖通知），请前往官方通知页核查`);
        }
        if (!isAll && finalRemote > 0 && store.items.every((row) => row.serverViewed === true) && (!store.error || store._pageErrorOnly)) {
          postAutoClearRemote = finalRemote;
        }
      }, { silentError });
      await markPromise;
      if (ownsStore() && postAutoClearRemote > 0 && (!store._pendingMarkQueue || store._pendingMarkQueue.length === 0)) {
        await maybeAutoClearOffWindowNotif(kind, uid, store, postAutoClearRemote);
      }
      return markPromise;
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
          const syncAllMessages = async () => {
            const prevGen = state.messageCountGeneration;
            await fetchUnreadCounts(null, { allowDuringMark: true, forceMessageRefresh: true });
            if (!current()) return;
            if (state.messageCountGeneration === prevGen) {
              await Promise.all([
                fetchPmList(true, { allowDuringMark: true }),
                fetchSysNotices(true, { allowDuringMark: true }),
              ]);
            }
          };
          await syncAllMessages();
          if (!current()) return;
          if (state.totalMessageUnread > 0) {
            const waited = await waitWithSignal(350, signal);
            if (!waited || !current()) return;
            await syncAllMessages();
            if (!current()) return;
          }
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
    if (!item || item.viewed) return Promise.resolve();
    const id = Number(item.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      const store = state.notifData?.[kind];
      if (store) {
        store.markError = "该通知缺少有效通知 ID，无法单条标读，请点击「全部已读」或前往官方通知页核查";
        updateNotificationViews(kind);
      }
      return Promise.resolve();
    }
    return markCategoryNotificationsRead(kind, [id]);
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

  function appendNotificationStatus(container, kind, list = []) {
    const store = kind === "sys-notice" ? state.sysNoticeList : kind === "pm" ? state.pmList : state.notifData[kind];
    if (!store) return;
    const countKey = _notificationChannels[kind]?.countKey;
    const messages = [];
    if (store.markError || ((countKey || store.items.length) && store.error)) messages.push(store.markError || store.error);
    const unknown = !countKey && unassignedMessageNotice();
    if (unknown) messages.push(unknown);
    if (countKey && store.loaded && !store.loading) {
      const badgeCount = Number(state.unreadCounts[countKey]) || 0;
      const visibleUnread = Array.isArray(list) ? list.filter((row) => !row.viewed).length : 0;
      if (badgeCount > visibleUnread) {
        const rawUnread = Array.isArray(store.items) ? store.items.filter((row) => !row.viewed).length : 0;
        const blockedUnread = Array.isArray(store.items)
          ? store.items.filter((row) => !row.viewed && typeof isMemberHidden === "function" && isMemberHidden(row.author)).length
          : 0;
        const isReadOnlyFilter = state.activeChannel === kind && Boolean(state.notifFilterReadOnly);
        if (isReadOnlyFilter && rawUnread > 0) {
          messages.push(`已开启仅看已读（另有 ${badgeCount} 条未读）`);
        } else if (blockedUnread > 0) {
          const extraOffWindow = Math.max(0, badgeCount - rawUnread);
          messages.push(
            extraOffWindow > 0
              ? `含 ${blockedUnread} 条已屏蔽用户未读及 ${extraOffWindow} 条窗口外未读`
              : `含 ${blockedUnread} 条已屏蔽用户未读，未在列表显示`
          );
        } else {
          messages.push(store.canDeductLocal ? "角标含当前列表未显示的未读通知" : "角标暂按官方未读计数显示");
        }
      }
    }
    if (!messages.length) return;
    const status = document.createElement("div");
    status.className = "nsc-notification-status";
    status.setAttribute("role", "status");
    status.textContent = messages.join("；");
    container.appendChild(status);
  }
