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
        btn.classList.toggle("is-active", state.activeChannel === ch.id);
        btn._nscChannelItem = ch;
        let badge = btn.querySelector?.(".nsc-nav-badge");
        if (unread > 0) {
          const text = unread > 99 ? "99+" : String(unread);
          if (!badge && typeof document.createElement === "function") {
            badge = document.createElement("span");
            badge.className = "nsc-nav-badge";
            btn.appendChild?.(badge);
          }
          if (badge && badge.textContent !== text) badge.textContent = text;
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
        ${unread > 0 ? `<span class="nsc-nav-badge">${unread > 99 ? "99+" : unread}</span>` : ""}
      `;
      btn._nscChannelItem = ch;
      btn.addEventListener("click", () => {
        const targetCh = btn._nscChannelItem || ch;
        if (typeof targetCh.onClick === "function") targetCh.onClick();
        else switchChannel(targetCh.id, isMessageChannelId(targetCh.id));
      });
      nav.appendChild(btn);
    });
  }

  const _unreadCountGuard = createLatestGuard();
  let _unreadPollerStarted = false;
  let _lastUnreadTriggerAt = 0;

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
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") triggerPoll(15000);
    });
    window.addEventListener("focus", () => {
      triggerPoll(15000);
    });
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
        store.countGeneration = tok.seq;
        store.canDeductLocal = false;
        state.unreadCounts[countKey] = count;
        if (calibrate) refreshes.push(fetchNotifications(kind, true, count, { cold: !store.loaded }));
      }
      const prevTotal = state.totalMessageUnread;
      const total = parseUnreadCount(counts, "message");
      if (total !== null && (allowDuringMark || (!state.pmList.marking && !state.sysNoticeList.marking))) {
        state.totalMessageUnread = total;
        state.messageCountGeneration = tok.seq;
        const passiveUnchanged = !forceMessageRefresh && !skipKind && state.unreadLoaded &&
          prevTotal === total &&
          state.pmList.loaded && state.sysNoticeList.loaded &&
          !state.pmList.error && !state.sysNoticeList.error &&
          !state.pmList.loading && !state.sysNoticeList.loading;
        const needPm = forceMessageRefresh || (!skipMessageRefresh && !passiveUnchanged && !(skipKind === "pm" && state.pmList.loading) && ((total > 0 && visible) || state.pmList.loading));
        const needSys = forceMessageRefresh || (!skipMessageRefresh && !passiveUnchanged && !(skipKind === "sys-notice" && state.sysNoticeList.loading) && ((total > 0 && visible) || state.sysNoticeList.loading));
        const activeSettling = needPm || needSys || (skipKind === "pm" && state.pmList.loading) || (skipKind === "sys-notice" && state.sysNoticeList.loading);
        if (activeSettling) {
          state._messageSettlingGeneration = tok.seq;
          if (needPm) msgRefreshes.push(fetchPmList(true, { allowDuringMark }));
          if (needSys) msgRefreshes.push(fetchSysNotices(true, { allowDuringMark }));
          projectMessageUnread();
          if (msgRefreshes.length) {
            const msgAll = Promise.all(msgRefreshes).finally(() => {
              if (state._messageSettlingGeneration === tok.seq) state._messageSettlingGeneration = null;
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

  function hydrateSyntheticRightUserCard(rightUserHost, uidStr) {
    if (!rightUserHost || !uidStr || _synthCardHydratedUid === uidStr || _synthCardHydratingUid === uidStr) return;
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
          renderFallbackRightUserCard(rightUserHost, info);
        }
      })
      .catch(() => {
        if (_synthCardHydratingUid === uidStr) _synthCardHydratingUid = "";
      });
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
        mountedUserCard = renderFallbackRightUserCard(rightUserHost, {
          uid: uidStr,
          name: (cachedSnap && cachedSnap.name) || state.currentUser || "",
          avatar: (cachedSnap && cachedSnap.avatar) || `/avatar/${uidStr}.png`,
          level: (cachedSnap && cachedSnap.level) || "--",
          legs: (cachedSnap && cachedSnap.legs) || "--",
          stars: (cachedSnap && cachedSnap.stars) || "--",
          posts: (cachedSnap && cachedSnap.posts) || "--",
          comments: (cachedSnap && cachedSnap.comments) || "--",
          fans: (cachedSnap && cachedSnap.fans) || "--",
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
                if (typeof fetchUnreadCounts === "function") fetchUnreadCounts();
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
      const menuRow = activeUserCard.querySelector(".user-head .menu > div");
      if (menuRow && !menuRow.querySelector(".nsc-menu-mail-btn")) {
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
      const hc = state.hotCache[state.hotTab];
      const hotFresh = Boolean(hc && hc.fetchedAt && Date.now() - hc.fetchedAt < 5 * 60 * 1000);
      if (hc && hc.items && !rightHasContent) renderRightBody();
      if (!hotFresh) fetchHotPosts(state.hotTab, false);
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
    if (typeof disconnectBadgeObserver === "function") disconnectBadgeObserver();
    document.body.classList.remove("nsc-theme-dusk", "nsc-custom-theme-on", "nsc-head-collapsed");
    delete document.body.dataset.nscTheme;
    const ctStyle = document.getElementById("nsc-custom-theme-style");
    if (ctStyle) ctStyle.remove();
    if (typeof state._closeRestockStream === "function") state._closeRestockStream();
    else if (typeof window.nscCloseRestockStream === "function") window.nscCloseRestockStream();

    disconnectRightUserObserver();
    document.querySelectorAll("#nsc-right-user .nsc-synth-user-card").forEach((el) => el.remove());

    const rightPanel = document.getElementById("nsk-right-panel-container");
    const userCard = document.querySelector("#nsc-right-user .user-card:not(.nsc-synth-user-card)");
    if (userCard) {
      userCard.querySelectorAll(".nsc-menu-mail-btn").forEach((el) => el.remove());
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
      rightPanel.querySelectorAll(".nsc-menu-mail-btn").forEach((el) => el.remove());
    }

    const npBd = document.getElementById("nsc-newpost-backdrop");
    if (npBd && typeof npBd._nscCloseNp === "function") npBd._nscCloseNp();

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
        } else if (state.currentPostId === pid && typeof refreshNativeFloorCountsIfNeeded === "function") {
          refreshNativeFloorCountsIfNeeded();
        }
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
    if (state.activeChannel !== channelId) {
      state.readFilterMode = "all";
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
    if (typeof safeSetLs === "function") safeSetLs(LS.ACTIVE_CHANNEL, channelId);
    else try { localStorage.setItem(LS.ACTIVE_CHANNEL, channelId); } catch (_) {}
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
      return;
    }

    if (channelId === "at-me" || channelId === "reply-me") {
      const st = state.notifData[channelId];
      if (st.items.length > 0) renderTopicList();
      if (forceRefresh || !st.loaded) {
        fetchNotifications(channelId);
      } else if (!st.marking) {
        fetchUnreadCounts(channelId);
      }
      return;
    }

    if (channelId === "pm") {
      if (state.pmList.items.length > 0 || (!forceRefresh && state.pmList.loaded)) renderTopicList();
      if (forceRefresh || !state.pmList.loaded) {
        fetchPmList();
        fetchUnreadCounts("pm");
      } else {
        fetchUnreadCounts("pm");
      }
      return;
    }

    if (channelId === "sys-notice") {
      if (state.sysNoticeList.items.length > 0 || (!forceRefresh && state.sysNoticeList.loaded)) renderTopicList();
      if (forceRefresh || !state.sysNoticeList.loaded) {
        fetchSysNotices(false);
        fetchUnreadCounts("sys-notice");
      } else {
        fetchUnreadCounts("sys-notice");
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
        };
        renderLeftNav();
        renderTopicList();
        if (Date.now() - snap.ts >= 60 * 1000) {
          fetchChannelData("home", 1, true, true);
        }
        return;
      }
    }

    if (forceRefresh || !state.channelData[channelId]) {
      fetchChannelData(channelId, 1, true, false);
    } else {
      renderTopicList();
    }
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
  const _ruleScanLock = typeof createActionLock === "function" ? createActionLock() : null;

  const _notificationChannels = {
    "at-me": { path: "at-me", countKey: "atMe" },
    "reply-me": { path: "reply-to-me", countKey: "reply" },
  };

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
    const evidence = (store) => store.accountId === uid && store.countGeneration === generation ? store.unreadMsgIds : [];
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
      if (pmReady && !sysReady && pm.size <= total) {
        state.unreadCounts.message = pm.size;
        state.unreadCounts.sysNotice = Math.min(prevSys, total - pm.size);
      } else if (sysReady && !pmReady && sys.size <= total) {
        state.unreadCounts.sysNotice = sys.size;
        state.unreadCounts.message = Math.min(prevPm, total - sys.size);
      }
      state.unassignedMessageUnread = 0;
      return;
    }
    // A changing server snapshot may disagree with the lists. Never choose a
    // winner or turn any unobserved part of the aggregate into a channel count.
    const consistent = total == null || pm.size + sys.size <= total;
    state.unreadCounts.message = consistent ? pm.size : 0;
    state.unreadCounts.sysNotice = consistent ? sys.size : 0;
    state.unassignedMessageUnread = (total == null || settling)
      ? 0
      : total - state.unreadCounts.message - state.unreadCounts.sysNotice;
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
        projectMessageUnread();
      }
      Promise.allSettled([fetchPmList(true), fetchSysNotices(true)]).finally(() => {
        if (state._messageSettlingGeneration === gen) state._messageSettlingGeneration = null;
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
    return count > 0 ? `${count} 条未读消息尚未确定归属，仅计入用户总角标` : "";
  }

  function syncNotificationUserBadge() {
    const notice = unassignedMessageNotice();
    if (!notice) syncUserCardNotifyBadge();
    const total =
      (Number(state.unreadCounts.atMe) || 0) +
      (Number(state.unreadCounts.reply) || 0) +
      (state.totalMessageUnread ?? ((Number(state.unreadCounts.message) || 0) + (Number(state.unreadCounts.sysNotice) || 0)));
    for (const el of (document.querySelectorAll?.(".user-card .notify-count") || [])) {
      el.textContent = String(total);
      el.style.display = total > 0 ? "inline" : "none";
      if (notice) {
        el.dataset.nscUnassignedMessage = "1";
        el.title = notice;
      } else if (el.dataset.nscUnassignedMessage) {
        delete el.dataset.nscUnassignedMessage;
        el.removeAttribute("title");
      }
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
    for (let page = 1; page <= 8; page++) {
      const json = await fetchJsonWithTimeout(`${endpoint}${page > 1 ? `?page=${page}` : ""}`, {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        cache: "no-store",
        timeoutMs: 12000,
        signal,
      });
      const raw = Array.isArray(json?.data) ? json.data : json?.notifications;
      if (json?.success === false || !Array.isArray(raw)) throw new Error("通知列表响应无效");
      let added = 0;
      for (const it of raw) {
        const uid = String(it.commenter_id || it.member_id || it.uid || "");
        const postId = String(it.post_id || it.postId || "");
        const floorId = Number(it.floor_id ?? it.floorId ?? it.floor_index ?? it.floorIndex ?? it.floor ?? 0) || 0;
        const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
        const id = Number(it.id || it.notification_id || it.notify_id || it.nid || it.msg_id || it.reply_id || it.comment_id || it.commentId) || 0;
        const rowKey = id > 0 ? `${kind}:${id}:${postId}:${floorId}`
          : `${kind}:no-id:${JSON.stringify([postId, floorId, uid, it.created_at ?? ""])}`;
        if (items.has(rowKey)) continue;
        const serverViewed = [1, "1", true, "true"].includes(it.viewed) ? true
          : [0, "0", false, "false"].includes(it.viewed) ? false : null;
        items.set(rowKey, {
          id, rowKey, postId, floorId, uid, serverViewed,
          commentId: Number(it.comment_id || it.commentId) || 0,
          url: `/post-${postId}-${pageIndex}`,
          title: it.title || `帖子 #${postId}`,
          author: it.commenter_name || it.member_name || "Seeker",
          avatar: uid ? `/avatar/${uid}.png` : "",
          timeText: formatChineseTime("", it.created_at, ""),
          ts: parseFlexibleDate(it.created_at) || 0,
        });
        added++;
        if (serverViewed === false) unread++;
      }
      if (unreadCount !== null && unread >= unreadCount) break;
      if (!added || raw.length < 20) break;
    }
    return items;
  }

  async function fetchNotifications(kind, silent = false, polledCount = null, { cold = false } = {}) {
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
      if (polledCount === null && (!silent || !state.unreadLoaded)) await fetchUnreadCounts(kind);
      if (!current()) return;
      const count = polledCount ?? (state.unreadLoaded ? notificationRemoteCount(kind, store) : null);
      generation = store.countGeneration;
      const items = await loadNotificationItems(kind, count, tok.signal);
      if (!current() || generation !== store.countGeneration) return;
      store.items = [...items.values()].sort((a, b) => b.ts - a.ts || b.id - a.id);
      store.loaded = true;
      store.accountId = uid;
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
    const opts = {
      method: "POST",
      credentials: "include",
      headers: getNodeSeekPostHeaders(),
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
    updateNotificationViews(kind);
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
        store.error = null;
        store.canDeductLocal = remoteCount !== null;
        updateNotificationReadState(store, uid, true);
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

  async function loadMessageRows(peer, uid, signal, targetUnread = state.totalMessageUnread, requiredIds = null) {
    const rows = [];
    const seen = new Set();
    const seenMsgIds = new Set();
    const expectedUnread = typeof targetUnread === "number" && Number.isSafeInteger(targetUnread) && targetUnread >= 0
      ? targetUnread
      : null;
    const reqSet = requiredIds && requiredIds.size > 0 ? requiredIds : null;
    let unreadFound = 0;
    for (let page = 1; page <= 20; page++) {
      const url = peer === 5230
        ? `/api/notification/message/with/5230${page === 1 ? "" : `?page=${page}`}`
        : `/api/notification/message/list?page=${page}`;
      try {
        const json = await fetchJsonWithTimeout(url, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include", cache: "no-store", timeoutMs: 12000, signal,
        });
        if (signal?.aborted) return { rows: [], error: null };
        const pageRows = json?.msgArray;
        if (json?.success === false || !Array.isArray(pageRows)) throw new Error("消息列表响应无效");
        let added = 0;
        for (const row of pageRows) {
          if (!row) continue;
          const id = parseUnreadCount(row, "id");
          const key = id || `${row.sender_id}:${row.receiver_id}:${row.created_at}:${row.content}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (id) seenMsgIds.add(id);
          added++;
          const owner = messagePeerId(row, uid, peer);
          if (owner && (peer !== null || owner !== 5230)) {
            rows.push({ row, owner });
            if (messageViewed(row) === false && incomingMessageId(row, uid)) unreadFound++;
          }
        }
        if (pageRows.length < 20 || !added) break;
        const reqSatisfied = !reqSet || [...reqSet].every((id) => seenMsgIds.has(id));
        if (expectedUnread !== null && unreadFound >= expectedUnread && reqSatisfied) break;
      } catch (err) {
        if (page === 1 || err?.name === "AbortError") throw err;
        return { rows, error: err.message };
      }
    }
    return { rows, error: null };
  }

  async function fetchMessageList(kind, silent, guard, peer, applyRows, { allowDuringMark = false } = {}) {
    detectCurrentUser();
    const uid = notificationAccountId();
    const getStore = () => peer === null ? state.pmList : state.sysNoticeList;
    const store = getStore();
    if (!uid || (store.marking && !allowDuringMark)) return;
    const tok = guard.next();
    const generation = state.messageCountGeneration;
    const current = () => store === getStore() && uid === notificationAccountId() && guard.isCurrent(tok.seq);
    store.loading = true;
    store.error = null;
    if (!silent && state.activeChannel === kind && store.items.length === 0) renderTopicList();
    try {
      const result = await loadMessageRows(peer, uid, tok.signal);
      if (!current() || (silent && generation !== state.messageCountGeneration)) return;
      const activeGeneration = state.messageCountGeneration;
      applyRows(store, result.rows, uid);
      store.accountId = uid;
      store.countGeneration = activeGeneration;
      store.loaded = true;
      store.error = result.error;
      return true;
    } catch (err) {
      if (current() && (!silent || generation === state.messageCountGeneration) && err?.name !== "AbortError") store.error = err.message;
    } finally {
      if (current()) {
        store.loading = false;
        if (state._messageSettlingGeneration === state.messageCountGeneration && !state.pmList.loading && !state.sysNoticeList.loading) {
          state._messageSettlingGeneration = null;
        }
        projectMessageUnread();
        updateNotificationViews(kind);
      }
    }
  }

  function applyPmRows(store, rows, uid) {
    const map = new Map();
    store.unreadMsgIds = [];
    for (const { row, owner } of rows) {
      const sid = Number(row.sender_id);
      const name = (sid === owner ? row.sender_name : row.receiver_name) || `用户 ${owner}`;
      const unread = messageViewed(row) === false ? incomingMessageId(row, uid) : 0;
      if (unread) store.unreadMsgIds.push(unread);
      const prev = map.get(owner);
      const ts = parseFlexibleDate(row.created_at) || 0;
      if (!prev || ts >= prev.ts) {
        map.set(owner, {
          uid: String(owner), name: String(name).trim(), avatar: `/avatar/${owner}.png`,
          content: String(row.content || ""), timeText: formatChineseTime("", row.created_at, ""),
          ts, unread: Boolean(unread || prev?.unread),
        });
      } else if (unread) {
        prev.unread = true;
      }
    }
    store.items = [...map.values()].sort((a, b) => b.ts - a.ts);
  }

  function fetchPmList(silent = false, opts = {}) {
    return fetchMessageList("pm", silent, _pmListGuard, null, applyPmRows, opts);
  }

  function markAllPmRead() {
    return markCategoryNotificationsRead("pm", "all");
  }

  function clearPostRoomState() {
    if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    if (typeof disconnectBadgeObserver === "function") disconnectBadgeObserver();
    state.currentRoom = null;
    state.loadedPages.clear();
    state.loadingNextPage = false;
    state.loadingPrevPage = false;
    state.currentPostId = null;
    state.currentPostUrl = null;
    state.opAuthor = "";
    state.members = [];
    if (typeof hideChatPager === "function") hideChatPager();
    if (typeof hidePageRail === "function") hidePageRail();
  }

  function updateTopicListSelection(postId) {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    if (!scrollEl) return;
    const pid = String(postId || "");
    for (const row of scrollEl.querySelectorAll(".nsc-topic-item")) {
      const rpid = row.dataset.postId || "";
      const isSel = Boolean(pid && rpid === pid);
      row.classList.toggle("is-selected", isSel);
      if (isSel) {
        row.classList.add("is-read");
        const dot = row.querySelector(".nsc-badge-dot, .nsc-badge-delta");
        if (dot) {
          const readSpan = document.createElement("span");
          readSpan.className = "nsc-badge-read";
          readSpan.textContent = "已读";
          dot.replaceWith(readSpan);
        }
      }
    }
  }

  async function openPmConversation(peer, { silent = false } = {}) {
    if (!peer || !peer.uid) return;
    detectCurrentUser();
    const uid = notificationAccountId();
    const reqSeq = ++state.chatViewSeq;
    const peerUid = String(peer.uid);
    const current = () => uid === notificationAccountId() && reqSeq === state.chatViewSeq && state.activePmPeer?.uid === peerUid;
    const samePeer = Boolean(state.activePmPeer && state.activePmPeer.uid === peerUid);
    clearPostRoomState();
    state.activePmPeer = {
      uid: peerUid,
      name: peer.name || peer.author || `用户 ${peerUid}`,
      avatar: peer.avatar || `/avatar/${peerUid}.png`,
    };
    if (!silent) renderTopicList();
    syncComposerMode("pm");

    const titleEl = document.getElementById("nsc-chat-title");
    const subEl = document.getElementById("nsc-chat-subtitle");
    const actionsEl = document.getElementById("nsc-chat-actions");
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!silent || !samePeer) {
      if (titleEl) {
        titleEl.textContent = `私信：${state.activePmPeer.name}`;
        titleEl.classList.remove("is-copyable");
        titleEl.removeAttribute("title");
      }
      const copyTipEl = document.getElementById("nsc-chat-copy-tip");
      if (copyTipEl) copyTipEl.classList.remove("is-show");
      if (subEl) subEl.innerHTML = `<span>UID: ${escHtml(state.activePmPeer.uid)}</span><span>与 ${escHtml(state.activePmPeer.name)} 的站内对话</span>`;
      if (actionsEl) {
        actionsEl.innerHTML = "";
        const grp = document.createElement("div");
        grp.className = "nsc-mac-toolbar-group nsc-chat-action-group";
        const refBtn = document.createElement("button");
        refBtn.type = "button";
        refBtn.className = "nsc-chat-action-btn";
        refBtn.innerHTML = `${ICONS.refresh}<span>刷新记录</span>`;
        refBtn.addEventListener("click", () => {
          if (state.activePmPeer) openPmConversation(state.activePmPeer);
        });
        const profBtn = document.createElement("button");
        profBtn.type = "button";
        profBtn.className = "nsc-chat-action-btn";
        profBtn.innerHTML = `${ICONS.opOnly}<span>TA的名片</span>`;
        profBtn.addEventListener("click", () => {
          if (state.activePmPeer) openUserProfileModal(state.activePmPeer);
        });
        grp.appendChild(refBtn);
        grp.appendChild(profBtn);
        actionsEl.appendChild(grp);
      }
      if (msgsEl) {
        if (msgsEl.children.length > 0) msgsEl.classList.add("is-switching");
        else msgsEl.innerHTML = `<div class="nsc-empty-state">正在读取私信聊天记录...</div>`;
      }
    }

    try {
      const json = await apiGetJson(`/api/notification/message/with/${peerUid}`);
      if (!current()) return;
      if (json.talkTo && json.talkTo.member_name) {
        state.activePmPeer.name = json.talkTo.member_name;
        if (titleEl) titleEl.textContent = `私信：${state.activePmPeer.name}`;
      }
      const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
      rows.sort((a, b) => {
        const ta = (typeof parseFlexibleDate === "function" ? parseFlexibleDate(a.created_at) : 0) || 0;
        const tb = (typeof parseFlexibleDate === "function" ? parseFlexibleDate(b.created_at) : 0) || 0;
        return ta - tb || (Number(a.id) || 0) - (Number(b.id) || 0);
      });
      state.pmMessages = rows;
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderPmMessages(silent && samePeer);

      const owner = Number(peerUid);
      const unreadIds = [...new Set(rows.filter((row) => owner !== 5230 && messagePeerId(row, uid) === owner && messageViewed(row) === false)
        .map((row) => incomingMessageId(row, uid)).filter(Boolean))];
      if (unreadIds.length) {
        markMessageRowsRead("pm", state.pmList, _pmListGuard, null, unreadIds, applyPmRows, rows).catch(() => {});
      }
    } catch (err) {
      if (!current()) return;
      if (msgsEl) {
        msgsEl.classList.remove("is-switching");
        if (!silent) msgsEl.innerHTML = `<div class="nsc-empty-state">读取私信失败：${escHtml(err.message)}</div>`;
      }
    }
  }

  function createPmMessageNode(m, peer, myId) {
    const isMine = myId ? Number(m.sender_id) === myId : Number(m.sender_id) !== Number(peer.uid);
    const wrap = document.createElement("div");
    wrap.className = "nsc-msg" + (isMine ? " is-self" : "");
    if (m.id) wrap.dataset.pmId = String(m.id);
    const rawAv = isMine ? (myId ? `/avatar/${myId}.png` : "/static/image/favicon/android-chrome-192x192.png") : peer.avatar;
    const av = (typeof safeUrl === "function" ? safeUrl(rawAv, true) : rawAv) || "/static/image/favicon/android-chrome-192x192.png";
    const nm = isMine ? (state.currentUser || "我") : peer.name;
    const tm = formatChineseTime("", m.created_at, "");
    wrap.innerHTML = `
      <div class="nsc-avatar-col">
        <button type="button" class="nsc-avatar-btn"><img src="${escHtml(av)}" loading="lazy" decoding="async" alt="" /></button>
      </div>
      <div class="nsc-msg-main">
        <div class="nsc-msg-meta">
          <button type="button" class="nsc-msg-author"></button>
          ${tm ? `<span>${escHtml(tm)}</span>` : ""}
        </div>
        <div class="nsc-bubble-row">
          <div class="nsc-bubble">${typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(m.content || "") : escHtml(m.content || "")}</div>
        </div>
      </div>
    `;
    wrap.querySelector(".nsc-msg-author").textContent = nm;
    wrap.querySelector(".nsc-avatar-btn").addEventListener("click", () => {
      if (!isMine) openUserProfileModal(peer);
    });
    const pmBubble = wrap.querySelector(".nsc-bubble");
    if (pmBubble) {
      runBubbleEnhancers(pmBubble, { isPm: true });
    }
    return wrap;
  }

  function renderPmMessages(incremental = false) {
    const msgsEl = document.getElementById("nsc-chat-messages");
    if (!msgsEl || !state.activePmPeer) return;
    if (state.pmMessages.length === 0) {
      msgsEl.innerHTML = `<div class="nsc-empty-state">暂无私信记录，发一条消息开始对话吧</div>`;
      return;
    }
    const myId = state.currentUserId;
    const peer = state.activePmPeer;
    if (incremental && msgsEl.querySelector(".nsc-msg[data-pm-id]")) {
      const existingIds = new Set(
        Array.from(msgsEl.querySelectorAll(".nsc-msg[data-pm-id]")).map((el) => el.dataset.pmId)
      );
      let appended = false;
      for (const m of state.pmMessages) {
        if (m.id && existingIds.has(String(m.id))) continue;
        msgsEl.appendChild(createPmMessageNode(m, peer, myId));
        appended = true;
      }
      if (appended) msgsEl.scrollTop = msgsEl.scrollHeight;
      return;
    }
    msgsEl.innerHTML = "";
    for (const m of state.pmMessages) {
      msgsEl.appendChild(createPmMessageNode(m, peer, myId));
    }
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function resolveKnownPostTitle(postId) {
    if (!postId) return "";
    const pid = String(postId);
    const safePid = typeof isSafeDictKey === "function"
      ? isSafeDictKey(pid)
      : (pid !== "__proto__" && pid !== "constructor" && pid !== "prototype");
    if (safePid && Object.prototype.hasOwnProperty.call(state.postTitleCache, pid) && state.postTitleCache[pid]) {
      return state.postTitleCache[pid];
    }
    if (safePid && Object.prototype.hasOwnProperty.call(state.readMap, pid) && state.readMap[pid] && state.readMap[pid].title) {
      return state.readMap[pid].title;
    }
    for (const ch of Object.values(state.channelData)) {
      const hit = ch && ch.items && ch.items.find((x) => x.postId === pid && x.title);
      if (hit) return hit.title;
    }
    for (const h of Object.values(state.hotCache)) {
      const hit = h && h.items && h.items.find((x) => x.postId === pid && x.title);
      if (hit) return hit.title;
    }
    return "";
  }

  function formatSysNoticeHtml(rawContent) {
    const src = String(rawContent || "").trim();
    const tokenRe = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)|((?:https?:\/\/(?:www\.)?nodeseek\.com)?\/(?:post-\d+(?:-\d+)?(?:#\d+)?|space\/\d+))/g;

    let userInfo = null;
    let firstPost = null;
    let plain = "";
    let last = 0;
    let m;

    while ((m = tokenRe.exec(src)) !== null) {
      plain += src.slice(last, m.index);
      const rawLabel = (m[1] || m[3] || "").trim();
      const url = (m[2] || m[3] || "").trim();
      const spaceMatch = url.match(/\/space\/(\d+)/);
      const postMatch = url.match(/\/post-(\d+)(?:-(\d+))?(?:#(\d+))?/);

      if (spaceMatch) {
        if (!userInfo) userInfo = { uid: spaceMatch[1], name: rawLabel };
        plain += rawLabel;
      } else if (postMatch) {
        const pid = postMatch[1];
        const postHref = `/post-${pid}-${postMatch[2] || 1}`;
        const isGeneric = /^(?:新的帖子|新帖子|帖子|评论|点击查看|https?:\/\/|\/post-)/.test(rawLabel);
        const cleanRawTitle = rawLabel.replace(/^[#『《\s]+|[』》\s]+$/g, "").trim();
        const resolvedTitle = isGeneric ? resolveKnownPostTitle(pid) : cleanRawTitle;
        if (!firstPost) {
          firstPost = {
            postId: pid,
            url: postHref,
            title: resolvedTitle || (isGeneric ? `帖子 #${pid}` : cleanRawTitle),
            needsTitle: !resolvedTitle && isGeneric,
            targetFloor: postMatch[3] || "",
          };
        }
        plain += isGeneric ? rawLabel : cleanRawTitle;
      } else {
        plain += rawLabel;
      }
      last = tokenRe.lastIndex;
    }
    plain += src.slice(last);

    const makeUserHtml = (name, uid) =>
      uid
        ? `<span class="nsc-sn-user" data-uid="${escHtml(uid)}">${escHtml(name)}</span>`
        : `<span class="nsc-sn-user">${escHtml(name)}</span>`;
    const makePostHtml = (post) => {
      const safePostHref = (typeof safeUrl === "function" ? safeUrl(post.url, true) : post.url) || "/";
      return `<a class="nsc-sn-post" href="${escHtml(safePostHref)}" data-pid="${escHtml(post.postId)}">${escHtml(post.title)}</a>`;
    };

    // 模板 1：关注的人发了新帖
    if (/新的帖子|发布了?一篇新/.test(src)) {
      let uname = userInfo ? userInfo.name : "";
      if (!uname) {
        const um = plain.match(/(?:[您你]关注的用户\s*)?([^\s，,:：]+)\s*发布了/);
        if (um) uname = um[1];
      }
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = uname || "Seeker";
      const actorAvatar = actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png";
      const userPart = uname ? makeUserHtml(uname, actorUid) : "";
      const hasResolvedTitle = firstPost && !firstPost.needsTitle;
      const html = hasResolvedTitle
        ? `${userPart} 发布 ${makePostHtml(firstPost)}`
        : `${userPart} 发布了新帖`;
      return {
        html: html.trim(),
        firstPost,
        tag: { label: "新帖", cls: "nsc-sn-kw-post" },
        actorUid,
        actorName,
        actorAvatar,
        categoryKey: "post",
        postTitle: firstPost ? firstPost.title : "",
        postId: firstPost ? firstPost.postId : "",
        floorId: firstPost ? firstPost.targetFloor : "",
        summaryText: firstPost ? firstPost.title : "发布了新帖",
      };
    }

    // 模板 2：投喂鸡腿 / 星辰点赞（评论或帖子）
    const isChicken = /投喂鸡腿/.test(src);
    const isStarLike = /星辰点赞/.test(src);
    if (isChicken || isStarLike) {
      const tag = isChicken
        ? {
            label: "投喂鸡腿",
            html: `<span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.leg ? ICONS.leg : "🍗"}</span>`,
            title: "投喂鸡腿",
            cls: "nsc-sn-kw-reward",
          }
        : {
            label: "点赞",
            html: `<span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.like ? ICONS.like : "⭐"}</span>`,
            title: "点赞",
            cls: "nsc-sn-kw-comment",
          };
      let uname = userInfo ? userInfo.name : "";
      if (!uname) {
        const um = plain.match(/被用户\s*([^\s，。]+)\s*(?:投喂鸡腿|星辰点赞)/);
        if (um) uname = um[1];
      }
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = uname || "Seeker";
      const actorAvatar = actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png";
      const categoryKey = isChicken ? "reward" : "upvote";
      const userPart = uname ? makeUserHtml(uname, actorUid) : "";
      const isCommentTarget = /您的\s*评论\s*被用户/.test(plain);
      const summaryText = firstPost
        ? firstPost.title
        : (isCommentTarget ? (isChicken ? "投喂了你的评论" : "赞了你的评论") : (isChicken ? "投喂了鸡腿" : "点赞了你"));
      if (isCommentTarget && !firstPost) {
        const verb = isChicken ? "投喂了评论" : "赞了评论";
        return {
          html: `${userPart} ${verb}`.trim(),
          firstPost,
          tag,
          actorUid,
          actorName,
          actorAvatar,
          categoryKey,
          postTitle: "",
          postId: "",
          floorId: "",
          summaryText,
        };
      }
      if (firstPost) {
        return {
          html: `${userPart} · ${makePostHtml(firstPost)}`.trim(),
          firstPost,
          tag,
          actorUid,
          actorName,
          actorAvatar,
          categoryKey,
          postTitle: firstPost.title,
          postId: firstPost.postId,
          floorId: firstPost.targetFloor,
          summaryText,
        };
      }
      return {
        html: `${userPart} ${isChicken ? "投喂了鸡腿" : "点赞了你"}`.trim(),
        firstPost,
        tag,
        actorUid,
        actorName,
        actorAvatar,
        categoryKey,
        postTitle: "",
        postId: "",
        floorId: "",
        summaryText,
      };
    }

    const buildSegmentedNoticeHtml = (plainStr, replacements) => {
      const text = String(plainStr || "");
      const valid = (replacements || []).filter((r) => r && r.token);
      if (!valid.length) return escHtml(text);
      const segments = [];
      let cursor = 0;
      while (cursor < text.length) {
        let bestIdx = -1;
        let bestItem = null;
        for (const item of valid) {
          const idx = text.indexOf(item.token, cursor);
          if (idx !== -1 && (bestIdx === -1 || idx < bestIdx || (idx === bestIdx && item.token.length > bestItem.token.length))) {
            bestIdx = idx;
            bestItem = item;
          }
        }
        if (bestIdx === -1 || !bestItem) {
          segments.push(escHtml(text.slice(cursor)));
          break;
        }
        if (bestIdx > cursor) segments.push(escHtml(text.slice(cursor, bestIdx)));
        segments.push(bestItem.html);
        cursor = bestIdx + bestItem.token.length;
      }
      return segments.join("");
    };

    // 模板 3：管理扣分 / 违规警告
    if (/警告|封禁|禁言|违规|删除|-\d+\s*鸡腿/.test(src)) {
      const clean = plain
        .replace(/您的帖子『#?\s*/g, "")
        .replace(/』\s*/g, " ")
        .replace(/详细信息\s*$/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const summaryText = clean;
      const html = buildSegmentedNoticeHtml(clean, [
        firstPost && firstPost.title ? { token: firstPost.title, html: makePostHtml(firstPost) } : null,
      ]);
      const actorUid = userInfo ? userInfo.uid : "";
      const actorName = (userInfo && userInfo.name) || "系统通知";
      return {
        html,
        firstPost,
        tag: { label: "⚠️ 管理", cls: "nsc-sn-kw-warn" },
        actorUid,
        actorName,
        actorAvatar: actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png",
        categoryKey: "other",
        postTitle: firstPost ? firstPost.title : "",
        postId: firstPost ? firstPost.postId : "",
        floorId: firstPost ? firstPost.targetFloor : "",
        summaryText,
      };
    }

    // 模板 4：其他通用通知
    const clean = plain
      .replace(/您的帖子『#?\s*/g, "")
      .replace(/』\s*/g, " ")
      .replace(/[您你]关注的用户\s*/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const summaryText = clean;
    const html = buildSegmentedNoticeHtml(clean, [
      userInfo && userInfo.name ? { token: userInfo.name, html: makeUserHtml(userInfo.name, userInfo.uid) } : null,
      firstPost && firstPost.title && !firstPost.needsTitle ? { token: firstPost.title, html: makePostHtml(firstPost) } : null,
    ]);
    const actorUid = userInfo ? userInfo.uid : "";
    const actorName = (userInfo && userInfo.name) || "系统通知";
    return {
      html,
      firstPost,
      tag: { label: "通知", cls: "nsc-sn-user" },
      actorUid,
      actorName,
      actorAvatar: actorUid ? `/avatar/${actorUid}.png` : "/avatar/5230.png",
      categoryKey: "other",
      postTitle: firstPost ? firstPost.title : "",
      postId: firstPost ? firstPost.postId : "",
      floorId: firstPost ? firstPost.targetFloor : "",
      summaryText,
    };
  }

  let _snTitleQueueRunning = false;
  async function enrichSysNoticeTitles() {
    if (_snTitleQueueRunning) return;
    const startUid = notificationAccountId();
    const targets = state.sysNoticeList.items
      .filter((it) => it.firstPost && it.firstPost.needsTitle && it.firstPost.postId && !resolveKnownPostTitle(it.firstPost.postId))
      .slice(0, 35);
    if (targets.length === 0) return;
    _snTitleQueueRunning = true;
    try {
      const seenPids = new Set();
      let resolvedBatch = 0;
      for (const it of targets) {
        if (state.activeChannel !== "sys-notice" || startUid !== notificationAccountId()) break;
        const pid = it.firstPost.postId;
        if (seenPids.has(pid)) continue;
        seenPids.add(pid);
        try {
          let doc = null;
          if (typeof fetchPostPageDoc === "function") {
            doc = await fetchPostPageDoc(pid);
          } else {
            const req = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
            const resp = await req(`/post-${pid}-1`, { credentials: "include" });
            if (resp && resp.ok) {
              doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            }
          }
          if (startUid !== notificationAccountId()) break;
          if (doc) {
            const h1 = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
            const title = (h1 ? h1.textContent.trim() : (doc.title || "").replace(/\s*-\s*NodeSeek.*$/i, "").trim());
            if (title && (typeof isSafeDictKey !== "function" || isSafeDictKey(pid))) {
              state.postTitleCache[pid] = title;
              for (const item of state.sysNoticeList.items) {
                if (item.firstPost && item.firstPost.postId === pid) {
                  const reParsed = formatSysNoticeHtml(item.content);
                  item.html = reParsed.html;
                  item.firstPost = reParsed.firstPost;
                  item.tag = reParsed.tag;
                  item.actorUid = reParsed.actorUid;
                  item.actorName = reParsed.actorName;
                  item.actorAvatar = reParsed.actorAvatar;
                  item.categoryKey = reParsed.categoryKey;
                  item.postTitle = reParsed.postTitle;
                  item.postId = reParsed.postId;
                  item.floorId = reParsed.floorId;
                  item.summaryText = reParsed.summaryText;
                }
              }
              resolvedBatch++;
              // 原地更新已渲染标题，不反复销毁重绘整张系统通知列表
              const scrollEl = document.getElementById("nsc-topic-scroll");
              if (scrollEl && state.activeChannel === "sys-notice") {
                scrollEl.querySelectorAll(`.nsc-sn-post[data-pid="${pid}"]`).forEach((linkEl) => {
                  linkEl.textContent = title;
                });
              }
            }
          }
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 260));
      }
      if (resolvedBatch > 0) {
        const ptKeys = Object.keys(state.postTitleCache);
        if (ptKeys.length > 500) {
          ptKeys.slice(0, ptKeys.length - 350).forEach((k) => delete state.postTitleCache[k]);
        }
        scheduleSaveJson(LS.POST_TITLE_CACHE, state.postTitleCache);
      }
    } finally {
      _snTitleQueueRunning = false;
    }
  }

  function applySysNoticeRows(store, rows, uid) {
    store.unreadMsgIds = [];
    store.items = rows.map(({ row }) => {
      const parsed = formatSysNoticeHtml(row.content || "");
      const id = parseUnreadCount(row, "id") || 0;
      const unread = messageViewed(row) === false && Boolean(incomingMessageId(row, uid));
      if (unread) store.unreadMsgIds.push(id);
      return {
        ...parsed, id, content: String(row.content || ""), unread,
        timeText: formatChineseTime("", row.created_at, ""), ts: parseFlexibleDate(row.created_at) || 0,
      };
    }).sort((a, b) => b.ts - a.ts || b.id - a.id);
  }

  async function fetchSysNotices(silent = false, opts = {}) {
    if (await fetchMessageList("sys-notice", silent, _sysNoticeGuard, 5230, applySysNoticeRows, opts) &&
        !silent && state.activeChannel === "sys-notice") {
      setTimeout(() => enrichSysNoticeTitles(), 120);
    }
  }

  function groupAndFilterSysNotices(items, filterKey = "all") {
    const src = Array.isArray(items) ? [...items] : [];
    src.sort((a, b) => (b.ts || 0) - (a.ts || 0) || (b.id || 0) - (a.id || 0));

    const pairBuckets = new Map();
    for (const it of src) {
      if (!it) continue;
      const cat = it.categoryKey || "other";
      const actorKey = it.actorUid
        ? `u:${it.actorUid}`
        : (it.actorName && it.actorName !== "系统通知" ? `n:${it.actorName}` : "");
      if ((cat === "upvote" || cat === "reward") && actorKey && it.postId) {
        const key = `${actorKey}::${it.postId}::${it.floorId || ""}`;
        if (!pairBuckets.has(key)) pairBuckets.set(key, []);
        pairBuckets.get(key).push(it);
      }
    }

    const mergedKeysDone = new Set();
    const grouped = [];
    for (const it of src) {
      if (!it) continue;
      const cat = it.categoryKey || "other";
      const actorKey = it.actorUid
        ? `u:${it.actorUid}`
        : (it.actorName && it.actorName !== "系统通知" ? `n:${it.actorName}` : "");
      const key = (cat === "upvote" || cat === "reward") && actorKey && it.postId
        ? `${actorKey}::${it.postId}::${it.floorId || ""}`
        : "";
      if (key && pairBuckets.has(key)) {
        const bucket = pairBuckets.get(key);
        const hasUpvote = bucket.some((x) => x.categoryKey === "upvote");
        const hasReward = bucket.some((x) => x.categoryKey === "reward");
        if (hasUpvote && hasReward) {
          if (mergedKeysDone.has(key)) continue;
          mergedKeysDone.add(key);
          const latest = bucket[0];
          const withPost = bucket.find((x) => x.firstPost && !x.firstPost.needsTitle) || bucket.find((x) => x.firstPost) || latest;
          const ids = [];
          const idSeen = new Set();
          for (const b of bucket) {
            if (b.id && !idSeen.has(b.id)) {
              idSeen.add(b.id);
              ids.push(b.id);
            }
          }
          grouped.push({
            ...latest,
            firstPost: withPost.firstPost || latest.firstPost,
            postTitle: withPost.postTitle || latest.postTitle,
            postId: withPost.postId || latest.postId,
            floorId: withPost.floorId || latest.floorId,
            summaryText: withPost.summaryText || latest.summaryText,
            ids,
            mergedKinds: ["upvote", "reward"],
            unread: bucket.some((x) => x.unread),
            ts: Math.max(...bucket.map((x) => x.ts || 0)),
          });
          continue;
        }
      }
      grouped.push({
        ...it,
        ids: it.id ? [it.id] : [],
        mergedKinds: [cat],
      });
    }

    const fk = (filterKey === "upvote" || filterKey === "reward") ? "feed" : (filterKey || "all");
    let filtered = grouped;
    if (fk === "feed") {
      filtered = grouped.filter((it) => {
        if (Array.isArray(it.mergedKinds) && (it.mergedKinds.includes("upvote") || it.mergedKinds.includes("reward"))) {
          return true;
        }
        return it.categoryKey === "upvote" || it.categoryKey === "reward";
      });
    } else if (fk !== "all") {
      filtered = grouped.filter((it) => {
        if (Array.isArray(it.mergedKinds) && it.mergedKinds.includes(fk)) return true;
        return it.categoryKey === fk;
      });
    }
    return sortNotificationRows(filtered, "sys-notice");
  }

  async function markMessageRowsRead(kind, store, guard, peer, ids, applyRows, openedRows = null) {
    const uid = notificationAccountId();
    const getStore = () => peer === null ? state.pmList : state.sysNoticeList;
    const ownsStore = () => uid === notificationAccountId() && getStore() === store;
    while (ownsStore() && (state.pmList.marking || state.sysNoticeList.marking)) {
      await (state.pmList.marking || state.sysNoticeList.marking);
    }
    if (!uid || !ownsStore() || (!openedRows && store.accountId !== uid)) return;
    const known = new Set(openedRows ? openedRows.filter((row) => messageViewed(row) === false)
      .map((row) => incomingMessageId(row, uid)).filter(Boolean) : store.unreadMsgIds);
    const other = peer === null ? state.sysNoticeList : state.pmList;
    const conflicts = new Set(other.accountId === uid ? other.unreadMsgIds : []);
    const targetIds = new Set((ids || []).map(Number).filter((id) => known.has(id) && !conflicts.has(id)));
    if (!targetIds.size) return;
    guard?.abort?.();
    return runNotificationMark(kind, store, _markGuards[kind], ownsStore, async (signal, current) => {
      await postNotificationViewed("/api/notification/message/markViewed", { messages: [...targetIds] }, signal);
      if (!current()) return;
      const otherKnownUnread = other.accountId === uid && other.loaded ? other.unreadMsgIds.length : 0;
      const channelTarget = typeof state.totalMessageUnread === "number"
        ? Math.max(0, state.totalMessageUnread - otherKnownUnread - targetIds.size)
        : state.totalMessageUnread;
      const result = await loadMessageRows(peer, uid, signal, channelTarget, targetIds);
      if (!current()) return;
      const confirmed = new Set(result.rows.filter(({ row }) => messageViewed(row) === true)
        .map(({ row }) => incomingMessageId(row, uid)));
      // A missing row in a bounded readback is not confirmation.
      if ([...targetIds].some((id) => !confirmed.has(id))) throw new Error("部分消息未确认已读，请刷新后重试");
      const counts = await loadUnreadCounts(signal).catch(() => null);
      if (!current()) return;
      const total = parseUnreadCount(counts, "message");
      if (total !== null) {
        state.totalMessageUnread = total;
        state.messageCountGeneration = Symbol();
      }
      applyRows(store, result.rows, uid);
      store.accountId = uid;
      store.loaded = true;
      store.error = result.error;
      store.countGeneration = state.messageCountGeneration;
      let otherRefresh = null;
      if (total > 0) {
        state._messageSettlingGeneration = state.messageCountGeneration;
        otherRefresh = peer === null ? fetchSysNotices(true) : fetchPmList(true);
      } else if (total === 0 && state._messageSettlingGeneration === state.messageCountGeneration) {
        state._messageSettlingGeneration = null;
      }
      projectMessageUnread();
      if (otherRefresh) await otherRefresh;
      if (!current()) return;
      if (result.error || total === null) throw new Error("已确认所选消息已读，未能完整刷新未读消息");
    });
  }

  function markSysNoticesRead(ids) {
    return markMessageRowsRead("sys-notice", state.sysNoticeList, _sysNoticeGuard, 5230, ids, applySysNoticeRows);
  }

  // Keep both toolbars disabled for the same invocation, including redraws.
  const _busyPmToolbarStores = new WeakSet();

  function createPmToolbarMarkButton() {
    const store = state.pmList;
    const refreshToolbars = () => {
      if (state.pmList !== store) return;
      if (state.activeChannel === "pm") renderListToolbar();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    };
    const label = store.markError ? `官方标为全部已读（${store.markError}）` : "官方标为全部已读";
    return createToolbarIconButton(ICONS.check, label, async () => {
      if (state.pmList !== store || store.marking || _busyPmToolbarStores.has(store)) return;
      _busyPmToolbarStores.add(store);
      try {
        refreshToolbars();
        await markAllPmRead();
      } finally {
        _busyPmToolbarStores.delete(store);
        refreshToolbars();
      }
    }, _busyPmToolbarStores.has(store) || Boolean(store.marking));
  }

  function renderListToolbar() {
    const bar = document.getElementById("nsc-list-toolbar");
    if (!bar) return;
    const sess = getListSearchSession();
    if (sess) {
      const sort = state.sortMode === "post" ? "post" : "reply";
      const signature = JSON.stringify([sess.kind, sess.query, sess.scope, sort]);
      if (bar._nscSearchSignature === signature) return;
      bar._nscSearchSignature = signature;
      const focused = document.activeElement;
      const focusedAction = bar.contains(focused) ? focused.dataset.searchAction : null;
      bar.replaceChildren();
      const exitBtn = document.createElement("button");
      exitBtn.type = "button";
      exitBtn.className = "nsc-mini-btn";
      exitBtn.innerHTML = `<span class="nsc-btn-ico">${typeof ICONS !== "undefined" && ICONS.arrowLeft ? ICONS.arrowLeft : "←"}</span><span>返回列表</span>`;
      exitBtn.dataset.searchAction = "exit";
      exitBtn.addEventListener("click", () => {
        const input = document.getElementById("nsc-feed-search");
        if (input) {
          input._nscCancelDebounce?.();
          input.value = "";
        }
        document.getElementById("nsc-feed-search-clear")?.classList.remove("is-visible");
        applyListSearchInput("", { resetScroll: true });
        // The return button is removed; keep keyboard focus in the list header.
        if (input) {
          const histBar = document.getElementById("nsc-search-history-bar");
          if (histBar) histBar.dataset.suppressFocusOpen = "1";
          input.focus({ preventScroll: true });
          if (histBar) delete histBar.dataset.suppressFocusOpen;
        }
      });
      bar.appendChild(exitBtn);

      if (sess.kind === "post") {
        const sortSeg = document.createElement("div");
        sortSeg.className = "nsc-ns-switch";
        sortSeg.setAttribute("role", "group");
        sortSeg.setAttribute("aria-label", "搜索结果排序");
        for (const [id, label] of [["reply", "新评论"], ["post", "新帖子"]]) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + (sort === id ? " is-active" : "");
          b.dataset.searchAction = id;
          b.setAttribute("aria-pressed", String(sort === id));
          b.textContent = label;
          b.addEventListener("click", () => {
            const input = document.getElementById("nsc-feed-search");
            const query = input?.value ?? state.searchKeyword;
            if (!getListSearchSession(query, "post") || state.sortMode === id) return;
            state.sortMode = id;
            if (typeof safeSetLs === "function") safeSetLs(LS.SORT, id);
            triggerListRemoteSearch(query, "post");
          });
          sortSeg.appendChild(b);
        }
        bar.appendChild(sortSeg);
      }

      const extA = document.createElement("a");
      extA.className = "nsc-chrome-btn";
      extA.dataset.searchAction = "original";
      extA.target = "_blank";
      extA.rel = "noopener noreferrer";
      extA.href = sess.kind === "user"
        ? `/member?q=${encodeURIComponent(sess.query)}`
        : getSearchDispatcher().buildPostSearchUrl({ ...sess, page: 1 });
      setChromeIcon(extA, ICONS.doorOut, "在 NodeSeek 查看搜索结果（新标签页）");
      bar.appendChild(extA);
      if (focusedAction) {
        bar.querySelector(`[data-search-action="${focusedAction}"]`)?.focus({ preventScroll: true });
      }
      return;
    }
    delete bar._nscSearchSignature;
    const channel = state.activeChannel;
    const focused = document.activeElement;
    const focusAction = bar._nscToolbarChannel === channel && bar.contains(focused) ? focused.dataset.toolbarAction : null;
    bar._nscToolbarChannel = channel;
    bar.innerHTML = "";

    if (state.activeChannel === "history") {
      const backChId = state.lastBrowseChannel && state.lastBrowseChannel !== "history" ? state.lastBrowseChannel : "home";
      const backCh = CHANNELS.find((c) => c.id === backChId) || CHANNELS[0];
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "nsc-mini-btn";
      backBtn.title = `返回 ${backCh.name}`;
      backBtn.innerHTML = `<span class="nsc-btn-ico">${typeof ICONS !== "undefined" && ICONS.arrowLeft ? ICONS.arrowLeft : "←"}</span><span>返回</span>`;
      backBtn.addEventListener("click", () => switchChannel(backCh.id, false));

      const tip = document.createElement("span");
      tip.style.cssText = "font-size:11px;color:var(--nsc-muted);";
      tip.textContent = "全站按最近阅读倒序";

      const clr = document.createElement("button");
      clr.type = "button";
      clr.className = "nsc-mini-btn";
      clr.textContent = "清空足迹";
      clr.addEventListener("click", () => {
        if (typeof clearReadMapAll === "function") clearReadMapAll();
        else {
          state.readMap = {};
          saveJson(LS.READ_MAP, {});
        }
        renderLeftNav();
        renderTopicList();
      });
      bar.appendChild(backBtn);
      bar.appendChild(tip);
      bar.appendChild(clr);
      return;
    }

    if (state.activeChannel === "at-me" || state.activeChannel === "reply-me") {
      const kind = state.activeChannel;
      const btnAll = createNotificationBulkReadButton(kind);
      btnAll.classList.add("nsc-chrome-btn");
      btnAll.dataset.toolbarAction = "mark-all";

      const actionBtns = document.createElement("div");
      actionBtns.className = "nsc-list-action-btns";

      const btnLatest = document.createElement("button");
      btnLatest.type = "button";
      const isLatestRefreshing = Boolean(
        state._latestBtnRefreshing === kind && state.notifData[kind] && state.notifData[kind].loading
      );
      btnLatest.className = "nsc-mini-btn" + (isLatestRefreshing ? " is-active" : "");
      btnLatest.title = "刷新通知";
      btnLatest.innerHTML = `<span class="nsc-btn-ico">${ICONS.refresh}</span><span>最新</span>`;
      btnLatest.dataset.toolbarAction = "latest";
      btnLatest.addEventListener("click", () => {
        state.notifFilterReadOnly = false;
        state._latestBtnRefreshing = kind;
        renderListToolbar();
        Promise.resolve(fetchNotifications(kind)).finally(() => {
          if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
          if (state.activeChannel === kind) renderListToolbar();
        });
      });

      const btnRead = document.createElement("button");
      btnRead.type = "button";
      btnRead.className = "nsc-mini-btn" + (state.notifFilterReadOnly ? " is-active" : "");
      btnRead.setAttribute("aria-pressed", String(Boolean(state.notifFilterReadOnly)));
      btnRead.title = state.notifFilterReadOnly ? "显示全部通知" : "只看已读通知";
      btnRead.textContent = "已读";
      btnRead.dataset.toolbarAction = "read-filter";
      btnRead.addEventListener("click", () => {
        state.notifFilterReadOnly = !state.notifFilterReadOnly;
        renderListToolbar();
        renderTopicList();
      });

      actionBtns.appendChild(btnLatest);
      actionBtns.appendChild(btnRead);
      bar.appendChild(btnAll);
      bar.appendChild(actionBtns);
      restoreToolbarFocus(bar, focusAction);
      return;
    }

    if (state.activeChannel === "pm") {
      const grp = document.createElement("div");
      grp.className = "nsc-mac-toolbar-group";
      const btnAllPm = createPmToolbarMarkButton();
      btnAllPm.dataset.toolbarAction = "mark-all";

      const btnRef = createToolbarIconButton(ICONS.refresh, "刷新会话", () => {
        const pending = fetchPmList();
        fetchUnreadCounts("pm");
        renderListToolbar();
        return pending.finally(() => {
          if (state.activeChannel === "pm") renderListToolbar();
        });
      });
      setToolbarActionBusy(btnRef, state.pmList.loading, false);
      btnRef.classList.toggle("is-spinning", Boolean(state.pmList.loading));
      btnRef.dataset.toolbarAction = "refresh";

      const linkOrig = document.createElement("a");
      linkOrig.href = "/notification#/message?mode=list";
      setChromeIcon(linkOrig, ICONS.doorOut, "返回原版私信");
      linkOrig.dataset.toolbarAction = "native-pm";

      grp.appendChild(btnAllPm);
      grp.appendChild(btnRef);
      grp.appendChild(linkOrig);
      bar.appendChild(grp);
      restoreToolbarFocus(bar, focusAction);
      return;
    }

    if (state.activeChannel === "sys-notice") {
      if (state.sysNoticeFilter === "upvote" || state.sysNoticeFilter === "reward") {
        state.sysNoticeFilter = "feed";
      }
      const curFilter = ["all", "post", "feed"].includes(state.sysNoticeFilter)
        ? state.sysNoticeFilter
        : "all";
      const sw = document.createElement("div");
      sw.className = "nsc-ns-switch";
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", "通知分类筛选");
      [
        { id: "all", label: "综合" },
        { id: "post", label: "新帖" },
        { id: "feed", label: "投喂" },
      ].forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curFilter === opt.id ? " is-active" : "");
        b.style.padding = "3px 6px";
        b.textContent = opt.label;
        b.dataset.toolbarAction = opt.id;
        b.addEventListener("click", () => {
          state.sysNoticeFilter = opt.id;
          if (typeof safeSetLs === "function") safeSetLs(LS.SYS_NOTICE_FILTER, opt.id);
          else try { localStorage.setItem(LS.SYS_NOTICE_FILTER, opt.id); } catch (_) {}
          renderListToolbar();
          renderTopicList();
        });
        sw.appendChild(b);
      });

      const btnAll = createNotificationBulkReadButton("sys-notice");
      btnAll.classList.add("nsc-chrome-btn");
      btnAll.dataset.toolbarAction = "mark-all";
      bar.appendChild(sw);
      bar.appendChild(btnAll);
      restoreToolbarFocus(bar, focusAction);
      return;
    }

    if (state.sortMode !== "reply" && state.sortMode !== "post") {
      state.sortMode = "reply";
      if (typeof safeSetLs === "function") safeSetLs(LS.SORT, "reply");
      else try { localStorage.setItem(LS.SORT, "reply"); } catch (_) {}
    }
    const seg = document.createElement("div");
    seg.className = "nsc-ns-switch";
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", "排序方式");
    seg.title = "帖子排序";
    [
      { id: "reply", label: "新评论" },
      { id: "post", label: "新帖子" },
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nsc-ns-switch-item" + (state.sortMode === opt.id ? " is-active" : "");
      b.textContent = opt.label;
      b.title = opt.id === "post" ? "按发帖时间排序" : "按回复时间排序";
      b.addEventListener("click", () => {
        const nextMode = opt.id;
        if (state.sortMode === nextMode) return;
        state.sortMode = nextMode;
        if (typeof safeSetLs === "function") safeSetLs(LS.SORT, nextMode);
        else try { localStorage.setItem(LS.SORT, nextMode); } catch (_) {}
        state.readFilterMode = "all";
        state.boardUnreadTopChannel = "";
        state._unreadBtnRefreshing = "";
        renderListToolbar();
        fetchChannelData(state.activeChannel, 1, true, false);
      });
      seg.appendChild(b);
    });

    const rightBtns = document.createElement("div");
    rightBtns.className = "nsc-list-action-btns";

    const curChId = state.activeChannel;
    const isUnreadRefreshing = Boolean(
      state._unreadBtnRefreshing === curChId && state.channelData[curChId] && state.channelData[curChId].loading
    );
    const btnUnread = document.createElement("button");
    btnUnread.type = "button";
    btnUnread.className = "nsc-mini-btn" + (isUnreadRefreshing ? " is-active is-spinning" : "");
    btnUnread.title = "刷新，未读和新回复优先";
    btnUnread.innerHTML = `<span class="nsc-btn-ico">${ICONS.refresh}</span><span>未读</span>`;
    btnUnread.addEventListener("click", () => {
      const targetCh = state.activeChannel;
      state.readFilterMode = "all";
      state.boardUnreadTopChannel = targetCh;
      state._unreadBtnRefreshing = targetCh;
      renderListToolbar();
      Promise.resolve(fetchChannelData(targetCh, 1, true, false)).finally(() => {
        if (state._unreadBtnRefreshing === targetCh) state._unreadBtnRefreshing = "";
        if (state.activeChannel === targetCh) renderListToolbar();
      });
    });

    const btnReadHistory = document.createElement("button");
    btnReadHistory.type = "button";
    btnReadHistory.className = "nsc-mini-btn" + (state.readFilterMode === "read" ? " is-active" : "");
    btnReadHistory.setAttribute("aria-pressed", String(state.readFilterMode === "read"));
    btnReadHistory.title = "切换本版已读足迹";
    btnReadHistory.textContent = "已读";
    btnReadHistory.addEventListener("click", () => {
      state.readFilterMode = state.readFilterMode === "read" ? "all" : "read";
      state._readListLimit = 100;
      if (state.readFilterMode === "read") state.boardUnreadTopChannel = "";
      renderListToolbar();
      renderTopicList();
    });

    rightBtns.appendChild(btnUnread);
    rightBtns.appendChild(btnReadHistory);

    bar.appendChild(seg);
    bar.appendChild(rightBtns);
  }

  function parsePostListFromDoc(doc) {
    const items = [];
    const nodes = doc.querySelectorAll(".post-list-item, ul.post-list > li");
    for (const li of nodes) {
      const titleLink = li.querySelector(".post-title a[href*='/post-'], a[href*='/post-']");
      if (!titleLink) continue;
      const href = titleLink.getAttribute("href") || "";
      const m = href.match(/\/post-(\d+)/);
      if (!m) continue;
      const postId = m[1];
      const title = titleLink.textContent.trim();

      const img = li.querySelector("img[src*='/avatar/'], img.avatar-normal, img");
      const avatar = img ? img.getAttribute("src") : "";

      const authorLink = li.querySelector(".post-info a[href*='/space/'], .info-author a, a[href*='/space/'], a[href*='/member']");
      let author = authorLink ? authorLink.textContent.trim() : "";
      let uid = "";
      if (authorLink) {
        const um = (authorLink.getAttribute("href") || "").match(/\/space\/(\d+)/);
        if (um) uid = um[1];
      }
      if (!author) {
        const authorSpan = li.querySelector(".info-author");
        if (authorSpan) author = authorSpan.textContent.trim();
      }

      const catEl = li.querySelector("a[href*='/categories/']");
      const category = catEl ? catEl.textContent.trim() : "";

      const timeEl = li.querySelector("time");
      const { text: timeText } = getTimeFromEl(timeEl);

      let replies = 0;
      let views = 0;
      const infoEl = li.querySelector(".post-info") || li;
      const commentUse = infoEl.querySelector('use[href*="comment"], use[xlink\\:href*="comment"]');
      if (commentUse) {
        const sp = commentUse.closest("span, div, a");
        if (sp) {
          const nm = sp.textContent.match(/(\d+)/);
          if (nm) replies = Number(nm[1]);
        }
      }
      const viewUse = infoEl.querySelector('use[href*="eye"], use[href*="preview"], use[xlink\\:href*="eye"]');
      if (viewUse) {
        const sp = viewUse.closest("span, div, a");
        if (sp) {
          const nm = sp.textContent.match(/(\d+)/);
          if (nm) views = Number(nm[1]);
        }
      }
      if (replies === 0 && views === 0) {
        const nums = Array.from(infoEl.querySelectorAll("span")).map((s) => s.textContent.trim()).filter((t) => /^\d+$/.test(t));
        if (nums.length >= 2) {
          views = Number(nums[0]);
          replies = Number(nums[1]);
        } else if (nums.length === 1) {
          replies = Number(nums[0]);
        }
      }

      items.push({
        postId,
        url: href,
        title,
        avatar: avatar || (uid ? `/avatar/${uid}.png` : ""),
        author: author || "Seeker",
        uid,
        category,
        timeText,
        replies,
        views,
      });
    }
    return items;
  }

  async function fetchChannelData(channelId, page = 1, reset = false, silent = false) {
    const ch = CHANNELS.find((c) => c.id === channelId);
    if (!ch || ch.path.startsWith("__")) return;

    const cur = state.channelData[channelId] || {
      items: [],
      page: 0,
      loading: false,
      error: null,
      noMore: false,
      _fetchSeq: 0,
      _abortCtrl: null,
    };
    if (!reset && cur.loading) return;
    if (cur._abortCtrl) {
      try { cur._abortCtrl.abort(); } catch (_) {}
      cur._abortCtrl = null;
    }
    const fetchSeq = (cur._fetchSeq = (cur._fetchSeq || 0) + 1);
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    cur._abortCtrl = ctrl;
    cur.loading = true;
    cur.error = null;
    if (reset || page === 1) cur.noMore = false;
    state.channelData[channelId] = cur;
    if (!silent && state.activeChannel === channelId) renderTopicList();

    const topicScroll = document.getElementById("nsc-topic-scroll");
    const prevTop = topicScroll && page > 1 ? topicScroll.scrollTop : 0;

    try {
      const base = ch.path === "/" ? "" : ch.path;
      const pagePart = page > 1 ? `${base}/page-${page}` : ch.path;
      const sortQuery = ch.id === "award" ? "" : state.sortMode === "post" ? "?sortBy=postTime" : "";
      const resp = await fetchWithTimeout(pagePart + sortQuery, {
        credentials: "include",
        timeoutMs: 15000,
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (fetchSeq !== cur._fetchSeq || (ctrl && ctrl.signal.aborted)) return;
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const htmlText = await resp.text();
      if (fetchSeq !== cur._fetchSeq || (ctrl && ctrl.signal.aborted) || state.activeChannel !== channelId) return;
      const doc = new DOMParser().parseFromString(htmlText, "text/html");
      const parsed = parsePostListFromDoc(doc);
      if (parsed.length === 0) cur.noMore = true;
      if (reset || page === 1) {
        cur.items = parsed;
        if (channelId === "home") saveHomeSwrSnapshot(parsed);
      } else {
        const seen = new Set(cur.items.map((x) => x.postId));
        let added = 0;
        for (const it of parsed) {
          if (!seen.has(it.postId)) {
            cur.items.push(it);
            added++;
          }
        }
        if (added === 0) cur.noMore = true;
      }
      cur.page = page;
    } catch (err) {
      if ((err && err.name === "AbortError") || fetchSeq !== cur._fetchSeq) return;
      cur.error = err.message;
    } finally {
      if (cur._abortCtrl === ctrl) cur._abortCtrl = null;
      if (fetchSeq === cur._fetchSeq) {
        cur.loading = false;
        if (state._unreadBtnRefreshing === channelId) state._unreadBtnRefreshing = "";
        renderLeftNav();
        if (state.activeChannel === channelId) {
          renderListToolbar();
          renderTopicList();
        }
      }
    }
  }

  function tryAutoLoadNextTopicPage() {
    const input = document.getElementById("nsc-feed-search");
    const sess = getListSearchSession(input?.value ?? state.searchKeyword);
    if (sess) {
      const scrolled = document.getElementById("nsc-topic-scroll")?.scrollTop > 0;
      if (scrolled && sess.kind === "post" && !sess.loading && !sess.noMore && !sess.error && sess.page > 0) {
        triggerListRemoteSearch(sess.query, "post", sess.page + 1);
      }
      return;
    }
    if (state.activeChannel === "history" || state.readFilterMode === "read") {
      if (state._readListHasMore) {
        state._readListLimit = (Number(state._readListLimit) || 100) + 100;
        renderTopicList();
      }
      return;
    }
    if (state.listSearchMode === "user" && !isMessageChannelId(state.activeChannel)) return;
    const chId = state.activeChannel;
    const ch = CHANNELS.find((c) => c.id === chId);
    if (!ch || ch.path.startsWith("__")) return;
    const data = state.channelData[chId];
    if (!data || data.loading || data.noMore) return;
    const nextPage = (data.page || 1) + 1;
    fetchChannelData(chId, nextPage, false, false);
  }

  const _hotPostsGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

  async function fetchHotPosts(tabType = state.hotTab, force = false) {
    const cached = state.hotCache[tabType];
    if (!force && cached && cached.fetchedAt && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
      if (state.rightTab === "hot") renderRightBody();
      return;
    }
    const guardTok = _hotPostsGuard ? _hotPostsGuard.next() : { seq: 0, signal: undefined };
    state.hotLoading = true;
    state.hotError = null;
    if (state.rightTab === "hot" && !(cached && cached.items && cached.items.length > 0)) renderRightBody();

    const apiMap = {
      realtime: "https://api.bimg.eu.org/hot.json",
      daily: "https://api.bimg.eu.org/daily.json",
      weekly: "https://api.bimg.eu.org/weekly.json",
    };

    try {
      const url = `${apiMap[tabType] || apiMap.realtime}?t=${Date.now()}`;
      const json = await fetchJsonWithTimeout(url, { timeoutMs: 8000, signal: guardTok.signal });
      if (_hotPostsGuard && !_hotPostsGuard.isCurrent(guardTok.seq)) return;
      if (json && Array.isArray(json.posts)) {
        const items = json.posts.map((item) => {
          const p = item.post || item;
          return {
            postId: String(p.id),
            url: `/post-${p.id}-1`,
            title: p.title || "",
            author: p.author || "Seeker",
            uid: p.author_id ? String(p.author_id) : "",
            avatar: p.author_id ? `/avatar/${p.author_id}.png` : "",
            views: Number(p.views) || 0,
            replies: Number(p.comments) || 0,
            score: Math.floor(Number(item.score) || 0),
          };
        });
        state.hotCache[tabType] = { items, updatedAt: json.updated_at || Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
        scheduleSaveJson(LS.HOT_CACHE, state.hotCache);
      } else {
        throw new Error("Invalid hot json");
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (_hotPostsGuard && !_hotPostsGuard.isCurrent(guardTok.seq)) return;
      try {
        const map = new Map();
        for (const pUrl of ["/", "/page-2"]) {
          const r = await fetchWithTimeout(pUrl, { credentials: "include", timeoutMs: 8000, signal: guardTok.signal });
          if (_hotPostsGuard && !_hotPostsGuard.isCurrent(guardTok.seq)) return;
          if (!r.ok) continue;
          const doc = new DOMParser().parseFromString(await r.text(), "text/html");
          for (const it of parsePostListFromDoc(doc)) {
            if (!map.has(it.postId)) {
              it.score = it.replies * 4 + Math.round(it.views / 25);
              map.set(it.postId, it);
            }
          }
        }
        if (_hotPostsGuard && !_hotPostsGuard.isCurrent(guardTok.seq)) return;
        const items = Array.from(map.values()).sort((a, b) => b.score - a.score);
        state.hotCache[tabType] = { items, updatedAt: Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
        scheduleSaveJson(LS.HOT_CACHE, state.hotCache);
      } catch (fbErr) {
        if (fbErr && fbErr.name === "AbortError") return;
        if (!_hotPostsGuard || _hotPostsGuard.isCurrent(guardTok.seq)) {
          state.hotError = err.message;
        }
      }
    } finally {
      if (!_hotPostsGuard || _hotPostsGuard.isCurrent(guardTok.seq)) {
        state.hotLoading = false;
        if (state.rightTab === "hot") renderRightBody();
      }
    }
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("channels-messages", () => {
      if (_hotPostsGuard) _hotPostsGuard.abort();
      if (_notifGuards["at-me"]) _notifGuards["at-me"].abort();
      if (_notifGuards["reply-me"]) _notifGuards["reply-me"].abort();
      if (_pmListGuard) _pmListGuard.abort();
      if (_sysNoticeGuard) _sysNoticeGuard.abort();
      for (const mg of Object.values(_markGuards)) { if (mg) mg.abort(); }
      _unreadCountGuard.abort();
      state.totalMessageUnread = null;
      state.messageCountGeneration = null;
      state._messageSettlingGeneration = null;
      state.unassignedMessageUnread = 0;
      state.unreadLoaded = false;
      state.unreadCounts = { atMe: 0, reply: 0, message: 0, sysNotice: 0 };
      state.notifData = {
        "at-me": { items: [], loading: false, loaded: false, error: null },
        "reply-me": { items: [], loading: false, loaded: false, error: null },
      };
      state.pmList = { items: [], loading: false, loaded: false, error: null, unreadMsgIds: [] };
      state.sysNoticeList = { items: [], loading: false, loaded: false, error: null, unreadMsgIds: [] };
      state.activePmPeer = null;
      state.pmMessages = [];
      state.selectedNotifKey = "";
      try { sessionStorage.removeItem(HOME_SWR_KEY); } catch (_) {}
      renderLeftNav();
      syncNotificationUserBadge();
      if (["at-me", "reply-me", "pm", "sys-notice"].includes(state.activeChannel)) {
        renderTopicList();
      }
    });
  }
  if (typeof registerAuthLoginHook === "function") {
    registerAuthLoginHook("channels-messages", () => {
      if (typeof mountNativeWidgetsIntoApp === "function") mountNativeWidgetsIntoApp();
      startUnreadPoller();
      fetchUnreadCounts();
      if (typeof fetchServerBlockList === "function") fetchServerBlockList(true, true);
      renderLeftNav();
      if (typeof renderRightBody === "function") renderRightBody();
    });
  }


  function buildTopicRulesPanel() {
    if (typeof ensurePresetRulePostsInit === "function") ensurePresetRulePostsInit();
    const rules = Array.isArray(state.rulePosts) ? state.rulePosts : [];
    const panel = document.createElement("div");
    panel.id = "nsc-topic-rules-panel";
    panel.className = "nsc-topic-rules-panel";
    panel.innerHTML = `
      <div class="nsc-topic-rules-head">
        <span class="nsc-rule-icon-label">${ICONS.ruling}<span>精选版规 (${rules.length})</span></span>
        <div class="nsc-mac-toolbar-group">
          <button type="button" id="nsc-tr-scan" title="扫描管理层重要帖" style="padding:2px 7px;min-height:21px;font-size:10.5px;">扫描</button>
          <button type="button" id="nsc-tr-manage" title="在工作台管理版规列表" style="padding:2px 7px;min-height:21px;font-size:10.5px;">管理</button>
          <button type="button" id="nsc-tr-hide" title="收起版规列表" style="padding:2px 7px;min-height:21px;font-size:10.5px;">隐藏</button>
        </div>
      </div>
      <div class="nsc-topic-rules-list" id="nsc-tr-list"></div>
    `;
    const listEl = panel.querySelector("#nsc-tr-list");
    if (rules.length === 0) {
      listEl.innerHTML = `<div style="font-size:11px;color:var(--nsc-muted);padding:6px 4px;">暂未收纳版规帖，点击上方「扫描」或「管理」添加。</div>`;
    } else {
      rules.forEach((item) => {
        const pid = String((item && item.postId) || "").trim();
        const title = String((item && item.title) || `版规帖 #${pid}`).trim();
        const tag = String((item && item.tag) || "版规").trim();
        const meta = [item.author, item.category].filter(Boolean).join(" · ") || `#${pid}`;
        const row = document.createElement("button");
        row.type = "button";
        row.className = "nsc-topic-rule-row";
        row.title = title;
        row.innerHTML = `
          <span class="nsc-topic-rule-tag">${escHtml(tag)}</span>
          <span class="nsc-topic-rule-title">${escHtml(title)}</span>
          <span class="nsc-topic-rule-meta">${escHtml(meta)}</span>
        `;
        row.addEventListener("click", () => {
          if (typeof openPostInChat === "function") openPostInChat(item);
        });
        listEl.appendChild(row);
      });
    }
    const scanBtn = panel.querySelector("#nsc-tr-scan");
    if (scanBtn) {
      if (_ruleScanLock && _ruleScanLock.isLocked("rules-scan")) {
        scanBtn.disabled = true;
        scanBtn.textContent = "扫描中";
      }
      scanBtn.addEventListener("click", async () => {
        if (typeof scanSmartRulePosts !== "function") return;
        const run = async () => {
          scanBtn.disabled = true;
          scanBtn.textContent = "扫描中";
          try { await scanSmartRulePosts({ fetchRemote: true }); } catch (_) {}
          renderTopicList();
        };
        if (_ruleScanLock) await _ruleScanLock.run("rules-scan", run);
        else await run();
      });
    }
    panel.querySelector("#nsc-tr-manage")?.addEventListener("click", () => {
      if (typeof openWorkbenchBase === "function") openWorkbenchBase("rules");
    });
    panel.querySelector("#nsc-tr-hide")?.addEventListener("click", () => {
      state.ruleBannerOpen = false;
      if (typeof state._syncRulesToggleBtn === "function") state._syncRulesToggleBtn();
      renderTopicList();
    });
    return panel;
  }

  function renderTopicList({ resetScroll = false } = {}) {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    const subEl = document.getElementById("nsc-channel-sub");
    if (!scrollEl) return;

    if (resetScroll) scrollEl.scrollTop = 0;
    const prevScrollTop = scrollEl.scrollTop;
    const activeSearch = getListSearchSession();
    const restoreScroll = () => {
      if (prevScrollTop > 0) scrollEl.scrollTop = prevScrollTop;
    };

    // Search results may add a rules banner above the rows; clamp only after it is inserted.
    renderTopicListInner(scrollEl, subEl, activeSearch ? () => {} : restoreScroll);

    if (state.ruleBannerOpen) {
      const panel = buildTopicRulesPanel();
      if (panel) scrollEl.insertBefore(panel, scrollEl.firstChild);
    }
    if (activeSearch) restoreScroll();
    if (typeof state._syncRulesToggleBtn === "function") state._syncRulesToggleBtn();
  }

  function updatePostSearchFooter(sess, footer = document.getElementById("nsc-post-search-footer")) {
    if (!footer) return false;
    footer.textContent = sess.loading ? `正在加载第 ${sess.page + 1} 页…`
      : sess.error ? `加载失败：${sess.error}`
      : sess.noMore ? "已显示全部搜索结果" : `下滑加载第 ${sess.page + 1} 页`;
    if (sess.error && !sess.loading) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "nsc-mini-btn";
      retry.textContent = "重试";
      retry.addEventListener("click", () => {
        const input = document.getElementById("nsc-feed-search");
        if (getListSearchSession(input?.value ?? state.searchKeyword, "post") === sess) {
          triggerListRemoteSearch(sess.query, "post", sess.page + 1);
        }
      });
      footer.appendChild(retry);
    }
    return true;
  }

  function notificationReadBadgeHtml(row) {
    return row.viewed ? `<span class="nsc-badge-read">已读</span>` :
      `<span class="nsc-badge-dot" title="未读" aria-label="未读"></span>`;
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
    if (countKey && store.loaded && !store.loading && state.unreadCounts[countKey] > list.filter((row) => !row.viewed).length) {
      messages.push(store.canDeductLocal ? "角标含当前列表未显示的未读通知" : "角标暂按官方未读计数显示");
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

  function renderTopicListInner(scrollEl, subEl, restoreScroll) {
    const kw = state.searchKeyword;

    if (state.activeChannel === "at-me" || state.activeChannel === "reply-me") {
      const kind = state.activeChannel;
      const st = state.notifData[kind];
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在同步消息通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败: ${escHtml(st.error)}</div>`;
        appendNotificationStatus(scrollEl, kind);
        return;
      }
      const list = sortNotificationRows(
        st.items.filter((it) => {
          if (isMemberHidden(it.author)) return false;
          if (state.notifFilterReadOnly && !it.viewed) return false;
          if (!kw) return true;
          return (it.title || "").toLowerCase().includes(kw) || (it.author || "").toLowerCase().includes(kw);
        }),
        kind
      );
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无${state.notifFilterReadOnly ? "已读的" : ""}${kind === "at-me" ? "@我的通知" : "回复我的消息"}</div>`;
        appendNotificationStatus(scrollEl, kind, list);
        return;
      }
      scrollEl.innerHTML = "";
      const notifFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const notifHost = notifFrag || scrollEl;
      list.forEach((it) => {
        const rowKey = it.rowKey;
        const row = document.createElement("div");
        if (row.dataset) row.dataset.rowKey = rowKey;
        row.className = "nsc-topic-item" + (it.viewed ? " is-read" : "") + (state.selectedNotifKey === rowKey ? " is-selected" : "");
        const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
        row.innerHTML = `
          ${safeAv ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />` : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title"></div>
              ${notificationReadBadgeHtml(it)}
            </div>
            <div class="nsc-topic-meta">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;"></span>
              <span>#${escHtml(String(it.floorId || 0))}${it.timeText ? " · " + escHtml(it.timeText) : ""}</span>
            </div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.title;
        row.querySelector(".nsc-topic-meta span:first-child").textContent = `${it.author} ${kind === "at-me" ? "@了你" : "回复了你"}`;
        row.addEventListener("click", () => {
          state.selectedNotifKey = rowKey;
          if (typeof scrollEl.querySelectorAll === "function") {
            scrollEl.querySelectorAll(".nsc-topic-item.is-selected").forEach((el) => el.classList.remove("is-selected"));
          }
          row.classList.add("is-selected");
          if (!it.viewed) {
            markNotificationViewed(kind, it);
          }
          openPostInChat({
            postId: it.postId,
            url: it.url,
            title: it.title,
            author: it.author,
            avatar: it.avatar,
            targetFloor: it.floorId ? String(it.floorId) : (it.commentId ? String(it.commentId) : ""),
          });
        });
        notifHost.appendChild(row);
      });
      if (notifFrag) scrollEl.appendChild(notifFrag);
      appendNotificationStatus(scrollEl, kind, list);
      restoreScroll();
      return;
    }

    if (state.activeChannel === "pm") {
      const st = state.pmList;
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败: ${escHtml(st.error)}</div>`;
        appendNotificationStatus(scrollEl, "pm");
        return;
      }
      const list = sortNotificationRows(
        st.items.filter((it) => {
          if (isMemberHidden(it.name)) return false;
          if (!kw) return true;
          return (it.name || "").toLowerCase().includes(kw) || (it.content || "").toLowerCase().includes(kw);
        }),
        "pm"
      );
      if (subEl) subEl.textContent = `${list.length} 位`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无站内私信会话</div>`;
        appendNotificationStatus(scrollEl, "pm");
        return;
      }
      scrollEl.innerHTML = "";
      list.forEach((it) => {
        const row = document.createElement("div");
        const isSel = state.activePmPeer && state.activePmPeer.uid === it.uid;
        row.className = "nsc-topic-item" + (isSel ? " is-selected" : "");
        const safeAv = (it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : it.avatar) || "/static/image/favicon/android-chrome-192x192.png";
        row.innerHTML = `
          <img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title" style="-webkit-line-clamp:1;"></div>
              ${it.unread ? `<span class="nsc-badge-dot" title="未读私信"></span>` : `<span class="nsc-badge-read">${escHtml(it.timeText || "")}</span>`}
            </div>
            <div class="nsc-pm-preview"></div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.name;
        row.querySelector(".nsc-pm-preview").textContent = it.content || "(无正文)";
        row.addEventListener("click", () => openPmConversation(it));
        scrollEl.appendChild(row);
      });
      appendNotificationStatus(scrollEl, "pm");
      restoreScroll();
      return;
    }

    if (state.activeChannel === "sys-notice") {
      const st = state.sysNoticeList;
      if (st.loading && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败: ${escHtml(st.error)}</div>`;
        appendNotificationStatus(scrollEl, "sys-notice");
        return;
      }
      const grouped = groupAndFilterSysNotices(st.items, state.sysNoticeFilter);
      const list = sortNotificationRows(
        grouped.filter((it) => {
          if (!kw) return true;
          return (
            (it.content || "").toLowerCase().includes(kw) ||
            (it.actorName || "").toLowerCase().includes(kw) ||
            (it.postTitle || "").toLowerCase().includes(kw)
          );
        }),
        "sys-notice"
      );
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">${st.items.length > 0 ? "暂无匹配的系统通知" : "暂无系统通知"}</div>`;
        appendNotificationStatus(scrollEl, "sys-notice");
        return;
      }
      scrollEl.innerHTML = "";
      list.forEach((it) => {
        const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
        const rowKey = `sys:${ids.join(",") || it.id}`;
        const rawActorAvatar = it.actorAvatar || "/avatar/5230.png";
        const actorAvatar = (typeof safeUrl === "function" ? safeUrl(rawActorAvatar, true) : rawActorAvatar) || "/avatar/5230.png";
        const actorName = it.actorName || "系统通知";
        const isMergedLikeLeg = Array.isArray(it.mergedKinds) && it.mergedKinds.includes("upvote") && it.mergedKinds.includes("reward");
        const badgesHtml = isMergedLikeLeg
          ? `<span class="nsc-sn-kw-comment" title="点赞"><span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.like ? ICONS.like : "⭐"}</span></span><span class="nsc-sn-kw-reward" title="投喂鸡腿"><span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.leg ? ICONS.leg : "🍗"}</span></span>`
          : `<span class="${escHtml(it.tag.cls)}"${it.tag.title ? ` title="${escHtml(it.tag.title)}"` : ""}>${it.tag.html || escHtml(it.tag.label)}</span>`;
        const actorHtml = it.actorUid
          ? `<span class="nsc-sn-user" data-uid="${escHtml(it.actorUid)}" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`
          : `<span class="nsc-sn-user" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`;
        const safePostUrl = it.firstPost ? ((typeof safeUrl === "function" ? safeUrl(it.firstPost.url, true) : it.firstPost.url) || "/") : "/";
        const safeItHtml = it.html ? (typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(it.html) : escHtml(it.html)) : "";
        const bottomHtml = it.firstPost
          ? `<a class="nsc-sn-post" href="${escHtml(safePostUrl)}" data-pid="${escHtml(it.firstPost.postId)}">${escHtml(it.firstPost.title)}</a>${it.floorId ? ` <span style="color:var(--nsc-muted);font-size:11px;">#${escHtml(it.floorId)}</span>` : ""}`
          : `<span class="nsc-sn-text">${escHtml(it.summaryText || "") || safeItHtml}</span>`;

        const card = document.createElement("div");
        card.className =
          "nsc-sn-card" +
          (!it.unread ? " is-read" : "") +
          (state.selectedNotifKey === rowKey ? " is-selected" : "");
        card.style.cssText = "flex-direction:row;align-items:flex-start;gap:8px;padding:7px 8px;";
        card.innerHTML = `
          <img class="nsc-sn-avatar" src="${escHtml(actorAvatar)}" loading="lazy" decoding="async" alt="" style="width:32px;height:32px;border-radius:50%;flex:0 0 32px;object-fit:cover;background:var(--nsc-hover);" />
          <div class="nsc-sn-body" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;">
            <div class="nsc-sn-top" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <div class="nsc-sn-actor-group" style="flex:1;min-width:0;display:flex;align-items:center;gap:4px;overflow:hidden;white-space:nowrap;">
                ${actorHtml}
                ${badgesHtml}
              </div>
              <span class="nsc-sn-time">
                ${escHtml(it.timeText || "")}
                ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>` : ""}
              </span>
            </div>
            <div class="nsc-sn-bottom" style="font-size:12px;line-height:1.38;color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${bottomHtml}
            </div>
          </div>
        `;
        const avatarEl = card.querySelector(".nsc-sn-avatar");
        if (avatarEl && it.actorUid) {
          avatarEl.style.cursor = "pointer";
          avatarEl.addEventListener("click", (e) => {
            e.stopPropagation();
            openUserProfileModal({ uid: it.actorUid, name: actorName });
          });
        }
        card.querySelectorAll(".nsc-sn-user[data-uid]").forEach((uEl) => {
          uEl.style.cursor = "pointer";
          uEl.addEventListener("click", (e) => {
            e.stopPropagation();
            openUserProfileModal({ uid: uEl.dataset.uid, name: uEl.textContent.trim() });
          });
        });
        card.querySelectorAll(".nsc-sn-post[data-pid]").forEach((pEl) => {
          pEl.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.selectedNotifKey = rowKey;
            if (it.unread && ids.length) markSysNoticesRead(ids);
            openPostInChat({
              postId: pEl.dataset.pid,
              url: pEl.getAttribute("href"),
              title: pEl.textContent.trim(),
              targetFloor: it.floorId ? String(it.floorId) : "",
            });
          });
        });
        card.addEventListener("click", () => {
          state.selectedNotifKey = rowKey;
          if (it.unread && ids.length) markSysNoticesRead(ids);
          if (it.firstPost) {
            openPostInChat(it.firstPost);
          } else {
            ++state.chatViewSeq;
            state.activePmPeer = null;
            clearPostRoomState();
            syncComposerMode("none");
            renderTopicList();
            const titleEl = document.getElementById("nsc-chat-title");
            const subChat = document.getElementById("nsc-chat-subtitle");
            const actionsEl = document.getElementById("nsc-chat-actions");
            const msgsEl = document.getElementById("nsc-chat-messages");
            if (titleEl) {
              titleEl.textContent = `系统通知 · ${it.tag.label}`;
              titleEl.classList.remove("is-copyable");
              titleEl.removeAttribute("title");
            }
            const copyTipEl = document.getElementById("nsc-chat-copy-tip");
            if (copyTipEl) copyTipEl.classList.remove("is-show");
            if (subChat) subChat.textContent = it.timeText || "UID 5230";
            if (actionsEl) actionsEl.innerHTML = "";
            if (msgsEl) {
              msgsEl.innerHTML = `
                <div class="nsc-msg">
                  <div class="nsc-avatar-col"><button type="button" class="nsc-avatar-btn"><img src="${escHtml(actorAvatar)}" alt="${escHtml(actorName)}" /></button></div>
                  <div class="nsc-msg-main">
                    <div class="nsc-msg-meta"><span class="nsc-msg-author">${escHtml(actorName)}</span>${badgesHtml}<span>${escHtml(it.timeText || "")}</span></div>
                    <div class="nsc-bubble-row"><div class="nsc-bubble">${safeItHtml}</div></div>
                  </div>
                </div>
              `;
            }
          }
        });
        scrollEl.appendChild(card);
      });
      appendNotificationStatus(scrollEl, "sys-notice");
      restoreScroll();
      return;
    }

    const terms = typeof parseSearchTerms === "function" ? parseSearchTerms(kw) : (kw ? [kw] : []);

    if (!isMessageChannelId(state.activeChannel) && state.listSearchMode === "user") {
      const sess = getListSearchSession();
      const remoteActive = Boolean(sess);
      const localUsers = kw && typeof collectLocalSearchHits === "function"
        ? collectLocalSearchHits({ query: kw, kind: "user" })
        : [
            ...(state.friends || []),
            ...((state.followData && state.followData.items) || []),
          ].slice(0, 30);
      const userMap = new Map();
      const pushU = (u, src) => {
        if (!u) return;
        const uid = String(u.uid || "").trim();
        const nm = String(u.name || "").trim();
        if (!uid && !nm) return;
        const k = uid || nm.toLowerCase();
        const prev = userMap.get(k) || {};
        userMap.set(k, { ...prev, ...u, uid: uid || prev.uid || "", name: nm || prev.name || `用户 #${uid}`, _source: prev._source || src });
      };
      if (remoteActive) {
        for (const u of sess.userItems || []) pushU(u, u._source || "remote");
      }
      for (const u of localUsers) pushU(u, u._source || "local");
      const userList = Array.from(userMap.values()).filter((u) => !isMemberHidden(u.name));

      scrollEl.innerHTML = "";
      if (kw) {
        const barBtnWrap = document.createElement("div");
        barBtnWrap.style.cssText = "padding:4px 2px 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;";
        barBtnWrap.innerHTML = `
          <span style="font-size:11px;color:var(--nsc-muted);">${sess?.loading ? "正在全站查找用户..." : sess?.error ? `搜索失败：${escHtml(sess.error)}` : `命中 ${userList.length} 位用户`}</span>
          <button type="button" class="nsc-mini-btn" id="nsc-remote-user-btn" ${remoteActive && sess.loading ? "disabled" : ""}>${remoteActive ? "刷新全站用户" : "全站搜索用户 ↵"}</button>
        `;
        barBtnWrap.querySelector("#nsc-remote-user-btn")?.addEventListener("click", () => {
          const inp = document.getElementById("nsc-feed-search");
          triggerListRemoteSearch((inp && inp.value.trim()) || kw, "user", 1);
        });
        scrollEl.appendChild(barBtnWrap);
      }

      if (userList.length === 0) {
        const emp = document.createElement("div");
        emp.className = "nsc-empty-state";
        emp.textContent = kw
          ? (remoteActive && sess.loading ? "正在搜索全站用户..." : "未在本地缓存命中，点击上方「全站搜索用户」或按回车")
          : "输入用户名或数字 UID（支持回车全站查人）";
        scrollEl.appendChild(emp);
        restoreScroll();
        return;
      }

      userList.forEach((u) => {
        const row = document.createElement("div");
        row.className = "nsc-topic-item";
        const rawAv = u.avatar || (u.uid ? `/avatar/${u.uid}.png` : "");
        const safeAv = rawAv && typeof safeUrl === "function" ? safeUrl(rawAv, true) : rawAv;
        const nameHtml = typeof highlightSearchMatch === "function" ? highlightSearchMatch(u.name, terms) : escHtml(u.name);
        const srcBadge = u._source === "remote" || u._source === "exact"
          ? `<span class="nsc-search-source-badge">全站</span>`
          : `<span class="nsc-search-source-badge is-local">缓存</span>`;
        const metaParts = [];
        if (u.uid) metaParts.push(`UID ${u.uid}`);
        if (u.level && u.level !== "--") metaParts.push(u.level);
        if (u.legs && u.legs !== "--") metaParts.push(`鸡腿 ${u.legs}`);
        if (u.stars && u.stars !== "--") metaParts.push(`星辰 ${u.stars}`);
        if (u.bio) metaParts.push(u.bio);
        row.innerHTML = `
          ${safeAv ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />` : `<div class="nsc-topic-avatar-fb">${escHtml((u.name || "S").slice(0, 1).toUpperCase())}</div>`}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title" style="-webkit-line-clamp:1;">${nameHtml}</div>
              ${srcBadge}
            </div>
            <div class="nsc-search-user-meta">${escHtml(metaParts.join(" · ") || "点击查看名片与历史发言")}</div>
          </div>
        `;
        row.addEventListener("click", () => {
          if (typeof openUserProfileModal === "function") {
            openUserProfileModal({ uid: u.uid, name: u.name, avatar: safeAv });
          }
        });
        scrollEl.appendChild(row);
      });
      restoreScroll();
      return;
    }

    const postSearch = getListSearchSession();
    if (postSearch?.kind === "post") {
      const sess = postSearch;
      const localHits = typeof collectLocalSearchHits === "function"
        ? collectLocalSearchHits({ query: sess.query, channelId: state.activeChannel, kind: "post", scope: sess.scope === "all" ? "all" : "board" })
        : [];
      const mergedMap = new Map();
      for (const it of localHits) {
        if (!it || !it.postId || isMemberHidden(it.author)) continue;
        mergedMap.set(String(it.postId), { ...it, _source: it._source || "local" });
      }
      for (const it of sess.items || []) {
        if (!it || !it.postId || isMemberHidden(it.author)) continue;
        const pid = String(it.postId);
        if (!mergedMap.has(pid)) mergedMap.set(pid, { ...it, _source: "remote" });
      }
      const list = Array.from(mergedMap.values());
      scrollEl.innerHTML = "";
      if (sess.loading && list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在搜索官方站点...</div>`;
        return;
      }
      if (sess.error && list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">搜索失败: ${escHtml(sess.error)}</div>`;
        return;
      }
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">未找到「${escHtml(sess.query)}」相关帖子</div>`;
        return;
      }

      list.forEach((it) => {
        const rs = getReadStatus(it.postId, it.replies);
        const row = document.createElement("div");
        row.dataset.postId = it.postId;
        row.className = "nsc-topic-item" + (rs.status === "read" ? " is-read" : "") + (state.currentPostId === it.postId ? " is-selected" : "");
        const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
        const avatarHtml = safeAv
          ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />`
          : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`;
        const srcBadge = it._source === "remote"
          ? `<span class="nsc-search-source-badge">${escHtml(it.category || (sess.scope === "all" ? "全站" : "分区"))}</span>`
          : `<span class="nsc-search-source-badge is-local">本地</span>`;
        const titleHtml = typeof highlightSearchMatch === "function" ? highlightSearchMatch(it.title, terms) : escHtml(it.title);
        const authorHtml = typeof highlightSearchMatch === "function" ? highlightSearchMatch(it.author || "Seeker", terms) : escHtml(it.author || "Seeker");
        row.innerHTML = `
          ${avatarHtml}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title">${titleHtml}</div>
              ${srcBadge}
            </div>
            <div class="nsc-topic-meta">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;">${authorHtml}${it.category ? " · " + escHtml(it.category) : ""}</span>
              <span>${escHtml(`回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}`)}</span>
            </div>
          </div>
        `;
        row.addEventListener("click", () => openPostInChat(it));
        scrollEl.appendChild(row);
      });

      const wf = document.createElement("div");
      wf.id = "nsc-post-search-footer";
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px;";
      wf.setAttribute("aria-live", "polite");
      updatePostSearchFooter(sess, wf);
      scrollEl.appendChild(wf);
      restoreScroll();
      return;
    }

    let items = [];
    let isLoading = false;
    let error = null;
    let page = 1;
    const isHistoryChannel = state.activeChannel === "history";
    const isBoardReadView = !isHistoryChannel && state.readFilterMode === "read";

    if (isHistoryChannel) {
      items = Object.values(state.readMap).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else if (isBoardReadView) {
      const curCh = CHANNELS.find((c) => c.id === state.activeChannel);
      const data = state.channelData[state.activeChannel];
      const byPid = new Map();
      if (data && Array.isArray(data.items)) {
        for (const it of data.items) {
          const rec = state.readMap[it.postId];
          if (rec) {
            byPid.set(it.postId, { ...it, ts: rec.ts || 0 });
          }
        }
      }
      for (const rec of Object.values(state.readMap)) {
        if (!rec || !rec.postId || byPid.has(rec.postId)) continue;
        if (state.activeChannel === "home" || state.activeChannel === "award" || (curCh && rec.category === curCh.name)) {
          byPid.set(rec.postId, rec);
        }
      }
      items = Array.from(byPid.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else {
      const data = state.channelData[state.activeChannel];
      if (!data) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">加载中...</div>`;
        return;
      }
      isLoading = data.loading;
      error = data.error;
      page = data.page || 1;
      if (kw && state.activeChannel === "home") {
        const seenPids = new Set();
        items = [];
        for (const it of (data.items || [])) {
          if (it && it.postId && !seenPids.has(it.postId)) {
            seenPids.add(it.postId);
            items.push(it);
          }
        }
        for (const [chId, chStore] of Object.entries(state.channelData)) {
          if (chId === "home" || !chStore || !Array.isArray(chStore.items)) continue;
          for (const it of chStore.items) {
            if (it && it.postId && !seenPids.has(it.postId)) {
              seenPids.add(it.postId);
              items.push(it);
            }
          }
        }
      } else {
        items = [...(data.items || [])];
      }
    }

    if (isLoading && items.length === 0) {
      scrollEl.innerHTML = `<div class="nsc-empty-state">正在加载列表...</div>`;
      return;
    }
    if (error && items.length === 0) {
      scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败: ${escHtml(error)}</div>`;
      return;
    }

    items = items.filter((it) => {
      if (isMemberHidden(it.author)) return false;
      if (!kw) return true;
      if (typeof matchSearchTarget === "function") {
        return matchSearchTarget([it.title, it.author, it.category], terms);
      }
      return (it.title || "").toLowerCase().includes(kw) || (it.author || "").toLowerCase().includes(kw);
    });

    if ((state.readFilterMode === "unread" || state.boardUnreadTopChannel === state.activeChannel) && !isHistoryChannel && !isBoardReadView) {
      items.sort((a, b) => {
        const ra = getReadStatus(a.postId, a.replies).status === "read" ? 1 : 0;
        const rb = getReadStatus(b.postId, b.replies).status === "read" ? 1 : 0;
        return ra - rb;
      });
    }

    if (subEl) subEl.textContent = `${items.length} 条`;

    if (items.length === 0) {
      scrollEl.innerHTML = "";
      const emptyEl = document.createElement("div");
      emptyEl.className = "nsc-empty-state";
      emptyEl.textContent = isHistoryChannel
        ? (kw ? "本地足迹未命中，可按回车或点击下方搜索全站" : "暂无已读足迹，点击打开任意帖子后会记录在这里")
        : isBoardReadView
          ? "当前版块暂无已读记录，点击「已读」或打开任意帖子后可在此回溯"
          : (kw ? "当前已加载列表未命中，按回车或点击下方搜索官方全站" : "暂无匹配帖子");
      scrollEl.appendChild(emptyEl);
      if (kw) {
        const upBtnWrap = document.createElement("div");
        upBtnWrap.style.cssText = "text-align:center;padding:4px 0 12px;";
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "nsc-mac-btn primary";
        upBtn.textContent = state.searchScope === "all" || state.activeChannel === "home" || isHistoryChannel
          ? `搜索全站「${kw}」`
          : `搜索本版「${kw}」`;
        upBtn.addEventListener("click", () => {
          const inp = document.getElementById("nsc-feed-search");
          triggerListRemoteSearch((inp && inp.value.trim()) || kw, "post", 1);
        });
        upBtnWrap.appendChild(upBtn);
        scrollEl.appendChild(upBtnWrap);
      }
      return;
    }

    const readLimit = Math.max(100, Number(state._readListLimit) || 100);
    const totalItemsCount = items.length;
    const isReadPaginated = (isHistoryChannel || isBoardReadView) && totalItemsCount > readLimit;
    state._readListHasMore = isReadPaginated;
    const visibleItems = isReadPaginated ? items.slice(0, readLimit) : items;

    scrollEl.innerHTML = "";
    const topicFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
    const topicHost = topicFrag || scrollEl;
    visibleItems.forEach((it) => {
      const rs = (isHistoryChannel || isBoardReadView) ? { status: "read", delta: 0 } : getReadStatus(it.postId, it.replies);
      const row = document.createElement("div");
      row.dataset.postId = it.postId;
      row.className =
        "nsc-topic-item" +
        (rs.status === "read" && !isHistoryChannel && !isBoardReadView ? " is-read" : "") +
        (state.currentPostId === it.postId ? " is-selected" : "");

      const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
      const avatarHtml = safeAv
        ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />`
        : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`;

      let badgeHtml = "";
      if (isHistoryChannel || isBoardReadView) {
        badgeHtml = `<span class="nsc-badge-read">${escHtml(formatRelativeFromMs(it.ts))}</span>`;
      } else if (rs.status === "unread") {
        badgeHtml = `<span class="nsc-badge-dot" title="未读"></span>`;
      } else if (rs.status === "updated") {
        badgeHtml = `<span class="nsc-badge-delta" title="有 ${escHtml(String(rs.delta))} 条新回复">+${escHtml(String(rs.delta))}</span>`;
      } else {
        badgeHtml = `<span class="nsc-badge-read">已读</span>`;
      }

      const rightMetaText = `回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}`;

      row.innerHTML = `
        ${avatarHtml}
        <div class="nsc-topic-body">
          <div class="nsc-topic-top">
            <div class="nsc-topic-title"></div>
            ${badgeHtml}
          </div>
          <div class="nsc-topic-meta">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;"></span>
            <span>${escHtml(rightMetaText)}</span>
          </div>
        </div>
      `;
      const titleNode = row.querySelector(".nsc-topic-title");
      const metaAuthorNode = row.querySelector(".nsc-topic-meta span:first-child");
      if (kw && typeof highlightSearchMatch === "function") {
        titleNode.innerHTML = highlightSearchMatch(it.title, terms);
        metaAuthorNode.innerHTML = `${highlightSearchMatch(it.author || "Seeker", terms)}${it.category ? " · " + escHtml(it.category) : ""}`;
      } else {
        titleNode.textContent = it.title;
        metaAuthorNode.textContent = `${it.author || "Seeker"}${it.category ? " · " + it.category : ""}`;
      }

      row.addEventListener("click", () => openPostInChat(it));
      topicHost.appendChild(row);
    });
    if (topicFrag) scrollEl.appendChild(topicFrag);

    if (isReadPaginated) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "nsc-load-more-btn";
      moreBtn.textContent = `显示更多已读（已显 ${visibleItems.length} / 共 ${totalItemsCount} 条）`;
      moreBtn.addEventListener("click", () => {
        state._readListLimit = readLimit + 100;
        renderTopicList();
      });
      scrollEl.appendChild(moreBtn);
    }

    if (kw && !isBoardReadView) {
      const remoteHint = document.createElement("div");
      remoteHint.style.cssText = "text-align:center;padding:6px 4px;";
      const remoteBtn = document.createElement("button");
      remoteBtn.type = "button";
      remoteBtn.className = "nsc-mini-btn";
      remoteBtn.textContent = state.searchScope === "all" || state.activeChannel === "home" || isHistoryChannel
        ? `按回车或点此搜索全站「${kw}」`
        : `按回车或点此搜索本版「${kw}」`;
      remoteBtn.addEventListener("click", () => {
        const inp = document.getElementById("nsc-feed-search");
        triggerListRemoteSearch((inp && inp.value.trim()) || kw, "post", 1);
      });
      remoteHint.appendChild(remoteBtn);
      scrollEl.appendChild(remoteHint);
    }

    if (!isHistoryChannel && !isBoardReadView) {
      const chData = state.channelData[state.activeChannel];
      const wf = document.createElement("div");
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px;";
      if (chData && chData.noMore) {
        wf.textContent = "已加载全部帖子";
      } else if (isLoading) {
        wf.textContent = `正在瀑布流加载第 ${page + 1} 页...`;
      } else {
        wf.textContent = `下滑自动加载第 ${page + 1} 页`;
      }
      scrollEl.appendChild(wf);

      // 搜索过滤结果较少时自动向下瀑布流预拉（首页最多至第 10 页，分类版块最多至第 6 页）
      const maxSearchPage = state.activeChannel === "home" ? 10 : 6;
      if (kw && items.length < 10 && chData && !chData.loading && !chData.noMore && !chData.error && page < maxSearchPage) {
        setTimeout(() => tryAutoLoadNextTopicPage(), 80);
      }
    }
    restoreScroll();
  }
