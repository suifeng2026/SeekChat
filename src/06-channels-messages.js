  function renderLeftNav() {
    const nav = document.getElementById("nsc-pane-nav");
    if (!nav) return;
    nav.innerHTML = "";

    const items = getOrderedChannels(false);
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
      const unread = getChannelUnreadCount(ch.id);
      const navIconHtml = typeof sanitizeNavIconHtml === "function"
        ? (sanitizeNavIconHtml(ch.icon) || ICONS.layers)
        : (ch.icon || ICONS.layers);
      btn.innerHTML = `
        <span class="nsc-nav-left">${navIconHtml}<span>${escHtml(ch.name)}</span></span>
        ${unread > 0 ? `<span class="nsc-nav-badge">${unread > 99 ? "99+" : unread}</span>` : ""}
      `;
      btn.addEventListener("click", () => {
        if (typeof ch.onClick === "function") ch.onClick();
        else switchChannel(ch.id);
      });
      nav.appendChild(btn);
    });
  }

  let _unreadFetchSeq = 0;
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

  async function fetchUnreadCounts() {
    detectCurrentUser();
    if (!state.currentUserId) return;
    _lastUnreadTriggerAt = Date.now();
    const seq = ++_unreadFetchSeq;
    try {
      const resp = await fetch("/api/notification/unread-count", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        cache: "no-store",
      });
      if (!resp.ok || seq !== _unreadFetchSeq) return;
      const data = await resp.json().catch(() => null);
      if (seq !== _unreadFetchSeq) return;
      if (data && data.unreadCount) {
        const wasLoaded = state.unreadLoaded;
        const prev = {
          atMe: Number(state.unreadCounts.atMe) || 0,
          reply: Number(state.unreadCounts.reply) || 0,
          message: Number(state.unreadCounts.message) || 0,
          sysNotice: Number(state.unreadCounts.sysNotice) || 0,
          totalMsg: Number(state.totalMessageUnread) || 0,
        };
        const totalMsg = Number(data.unreadCount.message) || 0;
        state.totalMessageUnread = totalMsg;
        const sysUnread = state.sysNoticeList.loaded ? Number(state.unreadCounts.sysNotice) || 0 : 0;
        const pmKnownEmpty = Boolean(state.pmList.loaded && (!Array.isArray(state.pmList.unreadMsgIds) || state.pmList.unreadMsgIds.length === 0));
        const msgCount = pmKnownEmpty
          ? 0
          : state.pmList.loaded && Array.isArray(state.pmList.unreadMsgIds)
            ? state.pmList.unreadMsgIds.length
            : Math.max(0, totalMsg - sysUnread);
        const sysCount = state.sysNoticeList.loaded
          ? (pmKnownEmpty ? Math.max(sysUnread, totalMsg) : sysUnread)
          : 0;
        const nextCounts = {
          atMe: Number(data.unreadCount.atMe) || 0,
          reply: Number(data.unreadCount.reply) || 0,
          message: msgCount,
          sysNotice: sysCount,
        };
        state.unreadCounts = nextCounts;
        state.unreadLoaded = true;
        renderLeftNav();
        syncUserCardNotifyBadge();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();

        if (wasLoaded && document.visibilityState === "visible") {
          if (nextCounts.atMe > prev.atMe) fetchNotifications("at-me", true);
          if (nextCounts.reply > prev.reply) fetchNotifications("reply-me", true);
          if (nextCounts.message > prev.message || totalMsg > prev.totalMsg) {
            fetchPmList(true);
            fetchSysNotices(true);
          } else if (nextCounts.sysNotice > prev.sysNotice) {
            fetchSysNotices(true);
          }
        }
      }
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

  function mountNativeWidgetsIntoApp() {
    const rightUserHost = document.getElementById("nsc-right-user");
    const nativeUserCard = document.querySelector("#nsk-right-panel-container .user-card");
    if (rightUserHost && nativeUserCard && !rightUserHost.contains(nativeUserCard)) {
      rightUserHost.innerHTML = "";
      rightUserHost.appendChild(nativeUserCard);
      detectCurrentUser();
    }
    const mountedUserCard = document.querySelector("#nsc-right-user .user-card");
    if (mountedUserCard) {
      bindUserCardStatLinks(mountedUserCard);
      const menuRow = mountedUserCard.querySelector(".user-head .menu > div");
      if (menuRow && !menuRow.querySelector(".nsc-menu-mail-btn")) {
        const mailBtn = document.createElement("a");
        mailBtn.className = "nsc-menu-mail-btn";
        mailBtn.href = "https://seek.li/";
        mailBtn.target = "_blank";
        mailBtn.rel = "noopener noreferrer";
        mailBtn.title = "Seek.li 邮箱";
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
    syncUserCardNotifyBadge();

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
      const href = a.getAttribute("href") || "";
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

    const rightPanel = document.getElementById("nsk-right-panel-container");
    const userCard = document.querySelector("#nsc-right-user .user-card");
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

    const cleanupNativeEditor = (ed) => {
      if (!ed) return;
      if (ed._nscTbObs && typeof ed._nscTbObs.disconnect === "function") {
        try { ed._nscTbObs.disconnect(); } catch (_) {}
        ed._nscTbObs = null;
      }
      if (ed._nscAppObs && typeof ed._nscAppObs.disconnect === "function") {
        try { ed._nscAppObs.disconnect(); } catch (_) {}
        ed._nscAppObs = null;
      }
      if (ed._nscDocPointerDown) {
        document.removeEventListener("pointerdown", ed._nscDocPointerDown, true);
        ed._nscDocPointerDown = null;
      }
      if (Array.isArray(ed._nscCleanups)) {
        for (const fn of ed._nscCleanups) {
          if (typeof fn === "function") {
            try { fn(); } catch (_) {}
          }
        }
        ed._nscCleanups = [];
      }
      delete ed.dataset.nscTbObs;
      delete ed.dataset.nscEnhanced;
      ed.classList.remove("fullscreen", "is-wide");
      delete ed.dataset.nscScreen;
      if (typeof positionDockWideEditor === "function") positionDockWideEditor(ed, false);
      ed.querySelectorAll(".editor-top-button[data-nsc-screen-bound]").forEach((fsBtn) => {
        delete fsBtn.dataset.nscScreenBound;
        delete fsBtn.dataset.nscScreen;
        fsBtn.title = "全屏";
        fsBtn.style.cssText = "";
        fsBtn.querySelectorAll(".nsc-screen-badge").forEach((b) => b.remove());
        if (typeof ICONS === "object" && ICONS.fullscreen) {
          fsBtn.innerHTML = `<span class="i-icon">${ICONS.fullscreen}</span>`;
        }
      });
      ed.querySelectorAll(".nsc-composer-ctrl-wrap, .nsc-mde-screen-seg, .nsc-mde-extra-sep, .nsc-mde-extra-btn, .nsc-mde-ni-btn").forEach((el) => el.remove());
      const editorBody = ed.querySelector("#editor-body");
      const expr = ed.querySelector(".expression");
      if (editorBody && expr && !editorBody.contains(expr)) {
        const cmWrap = editorBody.querySelector("#cm-editor-wrapper, .content-area, .split-view-container");
        if (cmWrap) editorBody.insertBefore(expr, cmWrap);
        else editorBody.insertBefore(expr, editorBody.firstChild);
      }
    };

    const commentContainer = document.querySelector("#nsk-frame .comment-container");
    const nativeEditor = document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor), #nsc-np-editor-host .md-editor:not(.nsc-unified-editor)");
    if (nativeEditor) {
      cleanupNativeEditor(nativeEditor);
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
      cleanupNativeEditor(ed);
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
      buildShellIfNeeded();
      detectCurrentUser();
      if (typeof hydrateReadMapFromIdb === "function") {
        Promise.resolve(hydrateReadMapFromIdb()).then(() => {
          if (document.body.classList.contains("nsc-app-active") && (state.activeChannel === "history" || state.readFilterMode === "read" || state.channelData[state.activeChannel])) {
            renderTopicList();
          }
        }).catch(() => {});
      }
      mountNativeWidgetsIntoApp();
      startUnreadPoller();
      if (firstInit || !wasActive) {
        switchChannel("home", false);
        if (state.currentUserId > 0) {
          fetchUnreadCounts().then(() => {
            if (state.totalMessageUnread > 0 && !state.sysNoticeList.loaded) {
              setTimeout(() => fetchSysNotices(true), 400);
            }
            if (state.totalMessageUnread > 0 && !state.pmList.loaded) {
              setTimeout(() => fetchPmList(true), 600);
            }
          });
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
      }

      if (isPostPath(location.pathname)) {
        const pid = getPostIdFromPath(location.pathname);
        state.nativePostId = pid;
        if (!state.activePmPeer && (!state.currentPostId || (firstInit && state.currentPostId === pid))) {
          renderPostDocument(document, location.pathname, true);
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

  function renderSearchHistoryBar() {
    const bar = document.getElementById("nsc-search-history-bar");
    if (!bar) return;
    const chId = state.activeChannel;
    const isMsg = isMessageChannelId(chId);
    const shouldOpen = !isMsg && Boolean(state._searchInputFocused || state.searchSession.active || state.searchKeyword);
    bar.classList.toggle("is-open", shouldOpen);
    if (!shouldOpen) {
      bar.innerHTML = "";
      return;
    }

    bar.innerHTML = "";
    const chObj = CHANNELS.find((c) => c.id === chId);
    const isBoardCh = Boolean(chObj && !chObj.path.startsWith("__") && !["home", "award"].includes(chId));
    const isPostMode = state.listSearchMode !== "user";

    const topRow = document.createElement("div");
    topRow.className = "nsc-search-hist-top";

    if (isBoardCh && isPostMode) {
      const scopeSeg = document.createElement("div");
      scopeSeg.className = "nsc-ns-switch";
      scopeSeg.setAttribute("role", "group");
      scopeSeg.setAttribute("aria-label", "搜索作用域");
      [
        { id: "board", label: chObj.name },
        { id: "all", label: "全站" },
      ].forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + ((state.searchScope !== "all" ? "board" : "all") === opt.id ? " is-active" : "");
        b.style.padding = "1px 6px";
        b.style.fontSize = "10.5px";
        b.textContent = opt.label;
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", () => {
          state.searchScope = opt.id;
          syncListSearchHeaderUi();
          renderSearchHistoryBar();
          if (state.searchSession.active && state.searchSession.query) {
            triggerListRemoteSearch(state.searchSession.query, "post", 1);
          } else {
            renderTopicList();
          }
        });
        scopeSeg.appendChild(b);
      });
      topRow.appendChild(scopeSeg);
    } else {
      const lbl = document.createElement("span");
      lbl.textContent = isPostMode ? "全站/本地混合搜索" : "站内用户检索";
      topRow.appendChild(lbl);
    }

    const historyList = Array.isArray(state.searchHistory) ? state.searchHistory : [];
    const rightOp = document.createElement("div");
    rightOp.style.cssText = "display:inline-flex;align-items:center;gap:6px;";
    if (historyList.length > 0) {
      const clrBtn = document.createElement("button");
      clrBtn.type = "button";
      clrBtn.className = "nsc-mini-btn";
      clrBtn.style.cssText = "padding:1px 6px;font-size:10px;";
      clrBtn.textContent = "清空历史";
      clrBtn.addEventListener("mousedown", (e) => e.preventDefault());
      clrBtn.addEventListener("click", () => {
        if (typeof clearSearchHistory === "function") clearSearchHistory();
        renderSearchHistoryBar();
      });
      rightOp.appendChild(clrBtn);
    }
    topRow.appendChild(rightOp);
    bar.appendChild(topRow);

    if (historyList.length > 0) {
      const chips = document.createElement("div");
      chips.className = "nsc-search-hist-chips";
      historyList.slice(0, 8).forEach((entry) => {
        if (!entry || !entry.q) return;
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "nsc-search-hist-chip";
        const tagLabel = entry.kind === "user"
          ? "用户"
          : (entry.scope && entry.scope !== "all" ? ((CHANNELS.find((c) => c.id === entry.scope) || {}).name || entry.scope) : "全站");
        chip.innerHTML = `<span>${escHtml(entry.q)}</span><span class="nsc-hist-tag">${escHtml(tagLabel)}</span>`;
        chip.addEventListener("mousedown", (e) => e.preventDefault());
        chip.addEventListener("click", () => {
          state.listSearchMode = entry.kind === "user" ? "user" : "post";
          if (entry.kind !== "user") {
            state.searchScope = entry.scope && entry.scope !== "all" ? "board" : "all";
          }
          const inp = document.getElementById("nsc-feed-search");
          const clr = document.getElementById("nsc-feed-search-clear");
          if (inp) inp.value = entry.q;
          if (clr) clr.classList.add("is-visible");
          state.searchKeyword = entry.q.trim().toLowerCase();
          syncListSearchHeaderUi();
          triggerListRemoteSearch(entry.q, state.listSearchMode, 1);
        });
        chips.appendChild(chip);
      });
      bar.appendChild(chips);
    }
  }

  async function triggerListRemoteSearch(rawQuery, kind = state.listSearchMode, page = 1) {
    const cleanQ = String(rawQuery || "").trim();
    if (!cleanQ || typeof getSearchDispatcher !== "function") return;
    const sd = getSearchDispatcher();
    const effKind = kind === "user" ? "user" : "post";
    const onUpdate = () => {
      renderSearchHistoryBar();
      renderListToolbar();
      renderTopicList();
    };
    if (effKind === "user") {
      await sd.searchUsersRemote({ query: cleanQ, onUpdate });
    } else {
      const scope = sd.resolveScope(state.activeChannel, state.searchScope);
      await sd.searchPostsRemote({
        query: cleanQ,
        scope,
        page,
        sortBy: state.sortMode === "post" ? "post" : "reply",
        parseDocFn: parsePostListFromDoc,
        onUpdate,
      });
    }
  }

  function triggerHeaderGlobalSearch(rawQuery, kind = "post") {
    const cleanQ = String(rawQuery || "").trim();
    if (!cleanQ) return;
    if (state.paneCollapsed && state.paneCollapsed.list) {
      state.paneCollapsed = { ...state.paneCollapsed, list: false };
      saveJson(LS.PANE_COLLAPSED, state.paneCollapsed);
      const shell = document.getElementById("nsc-app-shell");
      if (shell) shell.classList.remove("is-list-collapsed");
      const listBtn = document.getElementById("nsc-pane-toggle-list");
      if (listBtn) {
        listBtn.classList.remove("is-collapsed");
        listBtn.innerHTML = `${ICONS.sidebarList}<span class="nsc-pane-toggle-arrow">‹</span>`;
      }
    }
    if (isMessageChannelId(state.activeChannel)) {
      switchChannel("home", false, { keepSearch: true });
    }
    const effKind = kind === "user" ? "user" : "post";
    state.listSearchMode = effKind;
    if (effKind === "post") {
      state.searchScope = (typeof resolveSearchScope === "function" && resolveSearchScope(state.activeChannel, "board") !== "all")
        ? "board"
        : "all";
    }
    const inp = document.getElementById("nsc-feed-search");
    const clr = document.getElementById("nsc-feed-search-clear");
    if (inp) {
      if (typeof inp._nscCancelDebounce === "function") inp._nscCancelDebounce();
      inp.value = cleanQ;
    }
    if (clr) clr.classList.add("is-visible");
    state.searchKeyword = cleanQ.toLowerCase();
    syncListSearchHeaderUi();
    renderSearchHistoryBar();
    triggerListRemoteSearch(cleanQ, effKind, 1);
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
      const countKey = channelId === "at-me" ? "atMe" : "reply";
      const markInflight = state._markingNotif[channelId];
      const syncThenCheck = async () => {
        if (markInflight) {
          try { await markInflight; } catch (_) {}
        }
        await fetchUnreadCounts();
        const srvCnt = Number(state.unreadCounts[countKey]) || 0;
        const localCnt = st.items.filter((x) => !x.viewed).length;
        if (forceRefresh || !st.loaded || (srvCnt > 0 && localCnt === 0)) {
          fetchNotifications(channelId);
        }
      };
      if (forceRefresh || !st.loaded) fetchNotifications(channelId);
      else renderTopicList();
      syncThenCheck();
      return;
    }

    if (channelId === "pm") {
      fetchUnreadCounts();
      if (forceRefresh || !state.pmList.loaded) fetchPmList();
      else renderTopicList();
      return;
    }

    if (channelId === "sys-notice") {
      fetchUnreadCounts();
      if (forceRefresh || !state.sysNoticeList.loaded) {
        fetchSysNotices(false);
      } else {
        renderTopicList();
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
    "at-me": typeof createLatestGuard === "function" ? createLatestGuard() : null,
    "reply-me": typeof createLatestGuard === "function" ? createLatestGuard() : null,
  };
  const _pmListGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _sysNoticeGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;
  const _ruleScanLock = typeof createActionLock === "function" ? createActionLock() : null;

  async function fetchNotifications(kind, silent = false) {
    const store = state.notifData[kind];
    if (!store) return;
    const guard = _notifGuards[kind];
    const tok = guard ? guard.next() : { seq: 0, signal: undefined };
    store.loading = true;
    store.error = null;
    if (!silent && state.activeChannel === kind) renderTopicList();

    const endpointBase = kind === "at-me" ? "/api/notification/at-me/list" : "/api/notification/reply-to-me/list";
    const countKey = kind === "at-me" ? "atMe" : "reply";
    if (!state.unreadLoaded) {
      await fetchUnreadCounts();
      if (guard && !guard.isCurrent(tok.seq)) return;
    }
    const mapItems = (raw) =>
      raw.map((it) => {
        const uid = String(it.commenter_id || it.member_id || it.uid || "");
        const postId = String(it.post_id || it.postId || "");
        const floorId = Number(it.floor_id ?? it.floorId ?? it.floor_index ?? it.floorIndex ?? it.floor ?? 0) || 0;
        const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
        const rawId = Number(
          it.id || it.notification_id || it.notify_id || it.nid || it.msg_id || it.reply_id || it.comment_id || it.commentId || 0
        ) || 0;
        const srvViewed = it.viewed === 1 || it.viewed === "1" || it.viewed === true || it.viewed === "true";
        const localKey = `${kind}:${rawId}:${postId}:${floorId}`;
        if (srvViewed && state.readNotifs[localKey]) {
          delete state.readNotifs[localKey];
        }
        return {
          id: rawId,
          commentId: Number(it.comment_id || it.commentId || 0) || 0,
          postId,
          floorId,
          localKey,
          url: `/post-${postId}-${pageIndex}`,
          title: it.title || `帖子 #${postId}`,
          author: it.commenter_name || it.member_name || "Seeker",
          uid,
          avatar: uid ? `/avatar/${uid}.png` : "",
          timeText: formatChineseTime("", it.created_at, ""),
          viewed: srvViewed || Boolean(state.readNotifs[localKey]),
          serverViewed: srvViewed,
        };
      });

    try {
      const merged = [];
      const seenKeys = new Set();
      for (let page = 1; page <= 8; page++) {
        const json = await fetchJsonWithTimeout(`${endpointBase}${page > 1 ? `?page=${page}` : ""}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          signal: tok.signal,
        }).catch((e) => {
          if (e && e.name === "AbortError") throw e;
          if (page === 1) throw e;
          return null;
        });
        if (guard && !guard.isCurrent(tok.seq)) return;
        if (!json) break;
        const raw = Array.isArray(json.data) ? json.data : Array.isArray(json.notifications) ? json.notifications : [];
        if (raw.length === 0) break;
        const pageItems = mapItems(raw);
        let added = 0;
        for (const it of pageItems) {
          const k = `${it.id}:${it.postId}:${it.floorId}`;
          if (!seenKeys.has(k)) {
            seenKeys.add(k);
            merged.push(it);
            added++;
          }
        }
        const localUnread = merged.filter((x) => !x.viewed).length;
        const serverUnread = Number(state.unreadCounts[countKey]) || 0;
        if (added === 0 || serverUnread === 0 || localUnread >= serverUnread || raw.length < 20) break;
      }
      if (guard && !guard.isCurrent(tok.seq)) return;
      store.items = merged;
      store.loaded = true;
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (guard && !guard.isCurrent(tok.seq)) return;
      store.error = err.message;
    } finally {
      if (!guard || guard.isCurrent(tok.seq)) {
        store.loading = false;
        if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
        if (state.activeChannel === kind) {
          renderListToolbar();
          renderTopicList();
        }
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
    }
  }

  async function readServerUnreadCountFor(countKey) {
    try {
      const resp = await fetch("/api/notification/unread-count", {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        cache: "no-store",
      });
      if (!resp.ok) return null;
      const data = await resp.json().catch(() => null);
      if (data && data.unreadCount) {
        return Number(data.unreadCount[countKey]) || 0;
      }
    } catch (_) {}
    return null;
  }

  async function markNotificationViewed(kind, itemOrId, all = false) {
    const api = kind === "at-me" ? "/api/notification/at-me/markViewed" : "/api/notification/reply-to-me/markViewed";
    const countKey = kind === "at-me" ? "atMe" : "reply";
    const store = state.notifData[kind];
    const item = typeof itemOrId === "object" && itemOrId !== null ? itemOrId : null;
    const numId = item ? (Number(item.id) || 0) : (Number(itemOrId) || 0);
    const postIdNum = item ? (Number(item.postId) || 0) : 0;
    const floorIdNum = item ? (Number(item.floorId) || 0) : 0;
    const commentIdNum = item ? (Number(item.commentId) || 0) : 0;

    if (store) {
      if (all) {
        store.items.forEach((x) => {
          x.viewed = true;
          if (x.localKey) delete state.readNotifs[x.localKey];
        });
        saveJson(LS.READ_NOTIFS, state.readNotifs);
        state.unreadCounts[countKey] = 0;
      } else {
        const hit = item || (numId > 0 ? store.items.find((x) => x.id === numId) : null);
        if (hit && !hit.viewed) {
          hit.viewed = true;
          if (hit.localKey) {
            state.readNotifs[hit.localKey] = Date.now();
            const rk = Object.keys(state.readNotifs);
            if (rk.length > 300) {
              rk.sort((a, b) => state.readNotifs[a] - state.readNotifs[b]).slice(0, rk.length - 200).forEach((k) => delete state.readNotifs[k]);
            }
            saveJson(LS.READ_NOTIFS, state.readNotifs);
          }
          state.unreadCounts[countKey] = Math.max(0, (Number(state.unreadCounts[countKey]) || 0) - 1);
        }
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (state.activeChannel === kind) renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    }

    const prevPromise = state._markingNotif[kind];
    const workPromise = (async () => {
      if (prevPromise) {
        try { await prevPromise; } catch (_) {}
      }
      try {
        const serverBefore = await readServerUnreadCountFor(countKey);
        const beforeCount = serverBefore !== null ? serverBefore : (Number(state.unreadCounts[countKey]) || 0);
        let ok = false;

        if (all) {
          const attempts = [
            () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: "{}" }),
            () => fetch(`${api}?all=true`, { method: "POST", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }),
            () => fetch(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ all: true }) }),
            () => fetch(`${api}?all=true`, { method: "GET", credentials: "include", headers: { Accept: "application/json, text/plain, */*" } }),
          ];
          for (const run of attempts) {
            try {
              const resp = await run();
              const resJson = await resp.json().catch(() => null);
              if (!resp.ok || (resJson && resJson.success === false)) continue;
              const after = await readServerUnreadCountFor(countKey);
              if (after === 0 || after === null) {
                ok = true;
                break;
              }
            } catch (_) {}
          }
        } else {
          const strategyKey = `${LS.MV_STRATEGY_PREFIX}${kind}`;
          const candidates = [];
          if (numId > 0) {
            if (kind === "at-me") {
              candidates.push({ name: "atMeArr", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ atMe: [numId] }), timeoutMs: 10000 }) });
            } else {
              candidates.push({ name: "replyToMeArr", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ replyToMe: [numId] }), timeoutMs: 10000 }) });
            }
            candidates.push({ name: "notificationsArr", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ notifications: [numId] }), timeoutMs: 10000 }) });
            candidates.push({ name: "idsArr", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ ids: [numId] }), timeoutMs: 10000 }) });
            candidates.push({ name: "idScalar", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ id: numId }), timeoutMs: 10000 }) });
            candidates.push({ name: "idQueryPost", run: () => fetchWithTimeout(`${api}?id=${numId}`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), timeoutMs: 10000 }) });
          }
          if (commentIdNum > 0 && commentIdNum !== numId) {
            candidates.push({ name: "commentId", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ commentId: commentIdNum }), timeoutMs: 10000 }) });
          }
          if (postIdNum > 0) {
            candidates.push({ name: "postFloorCamel", run: () => fetchWithTimeout(api, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: JSON.stringify({ postId: postIdNum, floorId: floorIdNum }), timeoutMs: 10000 }) });
          }

          const cachedName = typeof safeGetLs === "function" ? safeGetLs(strategyKey, "") : "";
          if (cachedName) {
            const hitCand = candidates.find((c) => c.name === cachedName);
            if (hitCand) {
              try {
                const resp = await hitCand.run();
                const resJson = safeJsonParse(await resp.text().catch(() => ""), null);
                if (resp.ok && (!resJson || resJson.success !== false)) {
                  ok = true;
                } else if (resp.status >= 400 || (resJson && resJson.success === false)) {
                  if (typeof safeRemoveLs === "function") safeRemoveLs(strategyKey);
                }
              } catch (_) {}
            }
          }

          if (!ok && beforeCount > 0) {
            for (const cand of candidates) {
              if (cand.name === cachedName) continue;
              try {
                const resp = await cand.run();
                const resJson = safeJsonParse(await resp.text().catch(() => ""), null);
                if (!resp.ok || (resJson && resJson.success === false)) continue;
                const after = await readServerUnreadCountFor(countKey);
                if (after !== null && after < beforeCount) {
                  if (typeof safeSetLs === "function") safeSetLs(strategyKey, cand.name);
                  ok = true;
                  break;
                }
              } catch (_) {}
            }
          }
        }

        if (!ok && !all && store && store.items.length > 0) {
          const allLocallyRead = store.items.every((x) => x.viewed);
          const freshBeforeAll = await readServerUnreadCountFor(countKey);
          if (allLocallyRead && freshBeforeAll !== null && freshBeforeAll > 0 && freshBeforeAll <= beforeCount && freshBeforeAll <= store.items.length) {
            const attempts = [
              () => fetchWithTimeout(`${api}?all=true`, { method: "POST", credentials: "include", headers: getNodeSeekPostHeaders(), body: "{}", timeoutMs: 10000 }),
              () => fetchWithTimeout(`${api}?all=true`, { method: "POST", credentials: "include", headers: { Accept: "application/json, text/plain, */*" }, timeoutMs: 10000 }),
            ];
            for (const run of attempts) {
              try {
                const r = await run();
                if (r && r.ok) {
                  const after = await readServerUnreadCountFor(countKey);
                  if (after === 0) { ok = true; break; }
                }
              } catch (_) {}
            }
          }
        }

        await fetchUnreadCounts();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      } catch (_) {}
    })();

    state._markingNotif[kind] = workPromise;
    try {
      await workPromise;
    } finally {
      if (state._markingNotif[kind] === workPromise) delete state._markingNotif[kind];
    }
  }

  async function fetchPmList(silent = false) {
    const tok = _pmListGuard ? _pmListGuard.next() : { seq: 0, signal: undefined };
    state.pmList.loading = true;
    state.pmList.error = null;
    if (!silent && state.activeChannel === "pm") renderTopicList();

    detectCurrentUser();
    try {
      const myId = state.currentUserId;
      const map = new Map();
      const unreadMsgIds = [];
      const seenRowIds = new Set();
      for (let page = 1; page <= 5; page++) {
        const json = await fetchJsonWithTimeout(`/api/notification/message/list?page=${page}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          signal: tok.signal,
        }).catch((e) => {
          if (e && e.name === "AbortError") throw e;
          if (page === 1) throw e;
          return null;
        });
        if (_pmListGuard && !_pmListGuard.isCurrent(tok.seq)) return;
        if (!json) break;
        const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
        if (rows.length === 0) break;
        let newRowsOnPage = 0;
        for (const r of rows) {
          const ridKey = r.id ? String(r.id) : `${r.sender_id}:${r.receiver_id}:${r.created_at}`;
          if (seenRowIds.has(ridKey)) continue;
          seenRowIds.add(ridKey);
          newRowsOnPage++;
          const sid = Number(r.sender_id);
          const rid = Number(r.receiver_id);
          const peerId = myId && sid === myId ? rid : myId && rid === myId ? sid : sid || rid;
          if (!peerId || peerId === 5230 || (myId && peerId === myId)) continue;
          const peerName = (sid === peerId ? r.sender_name : r.receiver_name) || `用户 ${peerId}`;
          if (String(peerName).trim() === "系统通知") continue;
          const isUnread = (!myId || rid === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0");
          if (isUnread && Number(r.id) > 0) unreadMsgIds.push(Number(r.id));
          const prev = map.get(peerId);
          const ts = (typeof parseFlexibleDate === "function" ? parseFlexibleDate(r.created_at) : new Date(r.created_at || 0).getTime()) || 0;
          if (!prev || ts >= prev.ts) {
            map.set(peerId, {
              uid: String(peerId),
              name: String(peerName).trim(),
              avatar: `/avatar/${peerId}.png`,
              content: String(r.content || ""),
              timeText: formatChineseTime("", r.created_at, ""),
              ts,
              unread: isUnread || (prev ? prev.unread : false),
            });
          } else if (isUnread && prev && !prev.unread) {
            prev.unread = true;
          }
        }
        if (newRowsOnPage === 0 || rows.length < 20) break;
      }
      if (_pmListGuard && !_pmListGuard.isCurrent(tok.seq)) return;
      state.pmList.items = Array.from(map.values()).sort((a, b) => b.ts - a.ts);
      state.pmList.unreadMsgIds = unreadMsgIds;
      state.pmList.loaded = true;
      state.unreadCounts.message = unreadMsgIds.length;
      if (state.totalMessageUnread > unreadMsgIds.length && state.sysNoticeList.loaded) {
        const rawSys = state.sysNoticeList.items.filter((x) => x.unread).length;
        state.unreadCounts.sysNotice = Math.max(rawSys, state.totalMessageUnread - unreadMsgIds.length);
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (_pmListGuard && !_pmListGuard.isCurrent(tok.seq)) return;
      state.pmList.error = err.message;
    } finally {
      if (!_pmListGuard || _pmListGuard.isCurrent(tok.seq)) {
        state.pmList.loading = false;
        if (state.activeChannel === "pm") renderTopicList();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
    }
  }

  async function markAllPmRead() {
    const ids = Array.isArray(state.pmList.unreadMsgIds) ? [...state.pmList.unreadMsgIds] : [];
    try {
      if (ids.length > 0) {
        await fetch("/api/notification/message/markViewed", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ messages: ids }),
        });
      }
      if (ids.length === 0 || (state.unreadCounts.message || 0) > ids.length) {
        await fetch("/api/notification/message/markViewed?all=true", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ all: true }),
        }).catch(() => null);
      }
    } catch (_) {}
    state.pmList.items.forEach((x) => { x.unread = false; });
    state.pmList.unreadMsgIds = [];
    state.unreadCounts.message = 0;
    renderLeftNav();
    syncUserCardNotifyBadge();
    if (state.activeChannel === "pm") renderTopicList();
    if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
    await fetchUnreadCounts();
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
    const reqSeq = ++state.chatViewSeq;
    const peerUid = String(peer.uid);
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
        grp.className = "nsc-chat-action-group";
        const refBtn = document.createElement("button");
        refBtn.type = "button";
        refBtn.className = "nsc-pill-btn";
        refBtn.innerHTML = `${ICONS.refresh}<span>刷新记录</span>`;
        refBtn.addEventListener("click", () => {
          if (state.activePmPeer) openPmConversation(state.activePmPeer);
        });
        const profBtn = document.createElement("button");
        profBtn.type = "button";
        profBtn.className = "nsc-pill-btn";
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
      if (reqSeq !== state.chatViewSeq || !state.activePmPeer || state.activePmPeer.uid !== peerUid) return;
      if (json.talkTo && json.talkTo.member_name) {
        state.activePmPeer.name = json.talkTo.member_name;
        if (titleEl) titleEl.textContent = `私信：${state.activePmPeer.name}`;
      }
      const rows = Array.isArray(json.msgArray) ? json.msgArray : [];
      rows.sort((a, b) => {
        const ta = (typeof parseFlexibleDate === "function" ? parseFlexibleDate(a.created_at) : new Date(a.created_at).getTime()) || 0;
        const tb = (typeof parseFlexibleDate === "function" ? parseFlexibleDate(b.created_at) : new Date(b.created_at).getTime()) || 0;
        return ta - tb || (Number(a.id) || 0) - (Number(b.id) || 0);
      });
      state.pmMessages = rows;
      if (msgsEl) msgsEl.classList.remove("is-switching");
      renderPmMessages(silent && samePeer);

      const myId = state.currentUserId;
      const unreadIds = rows
        .filter((r) => (!myId || Number(r.receiver_id) === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0") && r.id)
        .map((r) => Number(r.id));
      if (unreadIds.length > 0) {
        fetchWithTimeout("/api/notification/message/markViewed", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ messages: unreadIds }),
          timeoutMs: 10000,
        }).then((resp) => {
          if (!resp || !resp.ok) return;
          const hit = state.pmList.items.find((x) => x.uid === peerUid);
          if (hit) hit.unread = false;
          const readSet = new Set(unreadIds.map((id) => Number(id)));
          if (Array.isArray(state.pmList.unreadMsgIds)) {
            state.pmList.unreadMsgIds = state.pmList.unreadMsgIds.filter((id) => !readSet.has(Number(id)));
            state.unreadCounts.message = state.pmList.unreadMsgIds.length;
          } else {
            state.unreadCounts.message = Math.max(0, (Number(state.unreadCounts.message) || 0) - unreadIds.length);
          }
          renderLeftNav();
          syncUserCardNotifyBadge();
          fetchUnreadCounts();
          if (state.activeChannel === "pm") renderTopicList();
        }).catch(() => {});
      }
    } catch (err) {
      if (reqSeq !== state.chatViewSeq || !state.activePmPeer || state.activePmPeer.uid !== peerUid) return;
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
          <div class="nsc-bubble">${renderSimpleMarkdown(m.content || "")}</div>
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
    if (state.postTitleCache[pid]) return state.postTitleCache[pid];
    if (state.readMap[pid] && state.readMap[pid].title) return state.readMap[pid].title;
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
        ? { label: "🍗", title: "投喂鸡腿", cls: "nsc-sn-kw-reward" }
        : { label: "⭐", title: "点赞", cls: "nsc-sn-kw-comment" };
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
    const targets = state.sysNoticeList.items
      .filter((it) => it.firstPost && it.firstPost.needsTitle && it.firstPost.postId && !resolveKnownPostTitle(it.firstPost.postId))
      .slice(0, 35);
    if (targets.length === 0) return;
    _snTitleQueueRunning = true;
    try {
      const seenPids = new Set();
      let resolvedBatch = 0;
      for (const it of targets) {
        if (state.activeChannel !== "sys-notice") break;
        const pid = it.firstPost.postId;
        if (seenPids.has(pid)) continue;
        seenPids.add(pid);
        try {
          const resp = await fetch(`/post-${pid}-1`, { credentials: "include" });
          if (resp.ok) {
            const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            const h1 = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
            const title = (h1 ? h1.textContent.trim() : (doc.title || "").replace(/\s*-\s*NodeSeek.*$/i, "").trim());
            if (title) {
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
              if (resolvedBatch % 5 === 0 && state.activeChannel === "sys-notice") {
                renderTopicList();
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
        if (state.activeChannel === "sys-notice") renderTopicList();
      }
    } finally {
      _snTitleQueueRunning = false;
    }
  }

  async function fetchSysNotices(silent = false) {
    const tok = _sysNoticeGuard ? _sysNoticeGuard.next() : { seq: 0, signal: undefined };
    state.sysNoticeList.loading = true;
    state.sysNoticeList.error = null;
    if (!silent && state.activeChannel === "sys-notice") renderTopicList();

    detectCurrentUser();
    try {
      const seenIds = new Set();
      const rows = [];
      for (let page = 1; page <= 5; page++) {
        const url = page === 1 ? "/api/notification/message/with/5230" : `/api/notification/message/with/5230?page=${page}`;
        const json = await fetchJsonWithTimeout(url, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          signal: tok.signal,
        }).catch((e) => {
          if (e && e.name === "AbortError") throw e;
          if (page === 1) throw e;
          return null;
        });
        if (_sysNoticeGuard && !_sysNoticeGuard.isCurrent(tok.seq)) return;
        if (!json) break;
        const pageRows = Array.isArray(json.msgArray) ? json.msgArray : [];
        if (pageRows.length === 0) break;
        let added = 0;
        for (const r of pageRows) {
          const idKey = r.id ? String(r.id) : `${r.created_at}:${r.content}`;
          if (seenIds.has(idKey)) continue;
          seenIds.add(idKey);
          rows.push(r);
          added++;
        }
        if (added === 0 || pageRows.length < 20) break;
      }
      if (_sysNoticeGuard && !_sysNoticeGuard.isCurrent(tok.seq)) return;
      const myId = state.currentUserId;
      const items = rows.map((r) => {
        const parsed = formatSysNoticeHtml(r.content || "");
        const isUnread = (!myId || Number(r.receiver_id) === myId) && (r.viewed === false || r.viewed === 0 || r.viewed === "0");
        return {
          id: Number(r.id) || 0,
          content: String(r.content || ""),
          html: parsed.html,
          firstPost: parsed.firstPost,
          tag: parsed.tag,
          actorUid: parsed.actorUid,
          actorName: parsed.actorName,
          actorAvatar: parsed.actorAvatar,
          categoryKey: parsed.categoryKey,
          postTitle: parsed.postTitle,
          postId: parsed.postId,
          floorId: parsed.floorId,
          summaryText: parsed.summaryText,
          timeText: formatChineseTime("", r.created_at, ""),
          ts: (typeof parseFlexibleDate === "function" ? parseFlexibleDate(r.created_at) : new Date(r.created_at || 0).getTime()) || 0,
          unread: isUnread,
        };
      });
      items.sort((a, b) => b.ts - a.ts || b.id - a.id);
      state.sysNoticeList.items = items;
      state.sysNoticeList.loaded = true;
      const sysCnt = items.filter((x) => x.unread).length;
      const pmKnownEmpty = Boolean(state.pmList.loaded && (!Array.isArray(state.pmList.unreadMsgIds) || state.pmList.unreadMsgIds.length === 0));
      state.unreadCounts.sysNotice = pmKnownEmpty ? Math.max(sysCnt, state.totalMessageUnread) : sysCnt;
      if (state.pmList.loaded && Array.isArray(state.pmList.unreadMsgIds)) {
        state.unreadCounts.message = state.pmList.unreadMsgIds.length;
      } else if (state.totalMessageUnread > 0) {
        state.unreadCounts.message = Math.max(0, state.totalMessageUnread - sysCnt);
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (!silent && state.activeChannel === "sys-notice") {
        setTimeout(() => enrichSysNoticeTitles(), 120);
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (_sysNoticeGuard && !_sysNoticeGuard.isCurrent(tok.seq)) return;
      state.sysNoticeList.error = err.message;
    } finally {
      if (!_sysNoticeGuard || _sysNoticeGuard.isCurrent(tok.seq)) {
        state.sysNoticeList.loading = false;
        if (state.activeChannel === "sys-notice") renderTopicList();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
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
    if (fk === "all") return grouped;
    if (fk === "feed") {
      return grouped.filter((it) => {
        if (Array.isArray(it.mergedKinds) && (it.mergedKinds.includes("upvote") || it.mergedKinds.includes("reward"))) {
          return true;
        }
        return it.categoryKey === "upvote" || it.categoryKey === "reward";
      });
    }
    return grouped.filter((it) => {
      if (Array.isArray(it.mergedKinds) && it.mergedKinds.includes(fk)) return true;
      return it.categoryKey === fk;
    });
  }

  async function markSysNoticesRead(ids) {
    const validIds = (ids || []).filter((id) => Number(id) > 0).map(Number);
    if (validIds.length === 0) return;
    try {
      await fetch("/api/notification/message/markViewed", {
        method: "POST",
        credentials: "include",
        headers: getNodeSeekPostHeaders(),
        body: JSON.stringify({ messages: validIds }),
      });
      const idSet = new Set(validIds);
      state.sysNoticeList.items.forEach((x) => {
        if (idSet.has(x.id)) x.unread = false;
      });
      const sysCnt = state.sysNoticeList.items.filter((x) => x.unread).length;
      const pmKnownEmpty = Boolean(state.pmList.loaded && (!Array.isArray(state.pmList.unreadMsgIds) || state.pmList.unreadMsgIds.length === 0));
      state.unreadCounts.sysNotice = pmKnownEmpty ? Math.max(sysCnt, Math.max(0, state.totalMessageUnread - validIds.length)) : sysCnt;
      if (state.pmList.loaded && Array.isArray(state.pmList.unreadMsgIds)) {
        state.unreadCounts.message = state.pmList.unreadMsgIds.length;
      } else if (state.totalMessageUnread > 0) {
        state.unreadCounts.message = Math.max(0, state.totalMessageUnread - sysCnt);
      }
      renderLeftNav();
      syncUserCardNotifyBadge();
      if (state.activeChannel === "sys-notice") renderTopicList();
      if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      await fetchUnreadCounts();
    } catch (_) {}
  }

  function renderListToolbar() {
    const bar = document.getElementById("nsc-list-toolbar");
    if (!bar) return;
    bar.innerHTML = "";

    if (state.searchSession && state.searchSession.active && !isMessageChannelId(state.activeChannel)) {
      const sess = state.searchSession;
      const exitBtn = document.createElement("button");
      exitBtn.type = "button";
      exitBtn.className = "nsc-mini-btn";
      exitBtn.textContent = "← 返回列表";
      exitBtn.addEventListener("click", () => {
        if (typeof getSearchDispatcher === "function") getSearchDispatcher().resetSession();
        const inp = document.getElementById("nsc-feed-search");
        const clr = document.getElementById("nsc-feed-search-clear");
        if (inp) inp.value = "";
        if (clr) clr.classList.remove("is-visible");
        state.searchKeyword = "";
        renderSearchHistoryBar();
        renderListToolbar();
        renderTopicList();
      });
      bar.appendChild(exitBtn);

      if (sess.kind === "post") {
        const sortSeg = document.createElement("div");
        sortSeg.className = "nsc-ns-switch";
        [
          { id: "reply", label: "新评论" },
          { id: "post", label: "新帖子" },
        ].forEach((opt) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + (state.sortMode === opt.id ? " is-active" : "");
          b.textContent = opt.label;
          b.addEventListener("click", () => {
            state.sortMode = opt.id;
            if (typeof safeSetLs === "function") safeSetLs(LS.SORT, opt.id);
            renderListToolbar();
            triggerListRemoteSearch(sess.query, "post", 1);
          });
          sortSeg.appendChild(b);
        });
        bar.appendChild(sortSeg);
      }

      const extA = document.createElement("a");
      extA.className = "nsc-mini-btn";
      extA.style.textDecoration = "none";
      extA.target = "_blank";
      extA.rel = "noopener noreferrer";
      extA.href = sess.kind === "user"
        ? `/member?q=${encodeURIComponent(sess.query)}`
        : (typeof getSearchDispatcher === "function" ? getSearchDispatcher().buildPostSearchUrl(sess) : `/search?q=${encodeURIComponent(sess.query)}`);
      extA.innerHTML = `<span>原版</span><span class="nsc-ext-ico">${ICONS.external}</span>`;
      bar.appendChild(extA);
      return;
    }

    if (state.activeChannel === "history") {
      const backChId = state.lastBrowseChannel && state.lastBrowseChannel !== "history" ? state.lastBrowseChannel : "home";
      const backCh = CHANNELS.find((c) => c.id === backChId) || CHANNELS[0];
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "nsc-mini-btn";
      backBtn.title = `返回 ${backCh.name}`;
      backBtn.textContent = "← 返回";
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
      const btnAll = document.createElement("button");
      btnAll.type = "button";
      btnAll.className = "nsc-mini-btn";
      btnAll.textContent = "全部标为已读";
      btnAll.addEventListener("click", () => markNotificationViewed(kind, 0, true));

      const sw = document.createElement("div");
      sw.className = "nsc-ns-switch";
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", "通知排序与筛选");

      const btnLatest = document.createElement("button");
      btnLatest.type = "button";
      const isLatestRefreshing = Boolean(
        state._latestBtnRefreshing === kind && state.notifData[kind] && state.notifData[kind].loading
      );
      btnLatest.className = "nsc-ns-switch-item" + (isLatestRefreshing ? " is-active" : "");
      btnLatest.title = "刷新通知并将未读与最新消息排在最前";
      btnLatest.textContent = "最新";
      btnLatest.addEventListener("click", () => {
        state.notifFilterReadOnly = false;
        state.notifSortUnreadFirst = true;
        state._latestBtnRefreshing = kind;
        renderListToolbar();
        fetchUnreadCounts();
        Promise.resolve(fetchNotifications(kind)).finally(() => {
          if (state._latestBtnRefreshing === kind) state._latestBtnRefreshing = "";
          if (state.activeChannel === kind) renderListToolbar();
        });
      });

      const btnRead = document.createElement("button");
      btnRead.type = "button";
      btnRead.className = "nsc-ns-switch-item" + (state.notifFilterReadOnly ? " is-active" : "");
      btnRead.title = "仅看已读通知（再次点击返回）";
      btnRead.textContent = "已读";
      btnRead.addEventListener("click", () => {
        state.notifFilterReadOnly = !state.notifFilterReadOnly;
        renderListToolbar();
        renderTopicList();
      });

      sw.appendChild(btnLatest);
      sw.appendChild(btnRead);
      bar.appendChild(btnAll);
      bar.appendChild(sw);
      return;
    }

    if (state.activeChannel === "pm") {
      const grp = document.createElement("div");
      grp.className = "nsc-mac-toolbar-group";
      grp.style.width = "100%";

      const btnAllPm = document.createElement("button");
      btnAllPm.type = "button";
      btnAllPm.style.flex = "1";
      btnAllPm.innerHTML = `${ICONS.check}<span>全部标为已读</span>`;
      btnAllPm.addEventListener("click", () => markAllPmRead());

      const btnRef = document.createElement("button");
      btnRef.type = "button";
      btnRef.className = state.pmList.loading ? "is-spinning" : "";
      btnRef.title = "刷新会话";
      btnRef.setAttribute("aria-label", "刷新会话");
      btnRef.innerHTML = ICONS.refresh;
      btnRef.addEventListener("click", () => {
        fetchPmList();
        fetchUnreadCounts();
      });

      const linkOrig = document.createElement("a");
      linkOrig.href = "/notification#/message";
      linkOrig.target = "_blank";
      linkOrig.rel = "noopener noreferrer";
      linkOrig.innerHTML = `<span class="nsc-mac-cmd">⌘</span><span>原版私信</span><span class="nsc-ext-ico">${ICONS.external}</span>`;

      grp.appendChild(btnAllPm);
      grp.appendChild(btnRef);
      grp.appendChild(linkOrig);
      bar.appendChild(grp);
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
        b.addEventListener("click", () => {
          state.sysNoticeFilter = opt.id;
          if (typeof safeSetLs === "function") safeSetLs(LS.SYS_NOTICE_FILTER, opt.id);
          else try { localStorage.setItem(LS.SYS_NOTICE_FILTER, opt.id); } catch (_) {}
          renderListToolbar();
          renderTopicList();
        });
        sw.appendChild(b);
      });

      const btnAll = document.createElement("button");
      btnAll.type = "button";
      btnAll.className = "nsc-mini-btn";
      btnAll.textContent = "全部标为已读";
      btnAll.addEventListener("click", () => {
        const unreadIds = state.sysNoticeList.items.filter((x) => x.unread && x.id).map((x) => x.id);
        markSysNoticesRead(unreadIds);
      });
      bar.appendChild(sw);
      bar.appendChild(btnAll);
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
    seg.title = "点击切换：新评论 / 新帖子";
    [
      { id: "reply", label: "新评论" },
      { id: "post", label: "新帖子" },
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nsc-ns-switch-item" + (state.sortMode === opt.id ? " is-active" : "");
      b.textContent = opt.label;
      b.title = "点击切换排序：新评论 / 新帖子";
      b.addEventListener("click", () => {
        const nextMode = state.sortMode === opt.id ? (opt.id === "reply" ? "post" : "reply") : opt.id;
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
    rightBtns.className = "nsc-ns-switch";
    rightBtns.setAttribute("role", "group");
    rightBtns.setAttribute("aria-label", "阅读状态筛选");

    const curChId = state.activeChannel;
    const isUnreadRefreshing = Boolean(
      state._unreadBtnRefreshing === curChId && state.channelData[curChId] && state.channelData[curChId].loading
    );
    const btnUnread = document.createElement("button");
    btnUnread.type = "button";
    btnUnread.className = "nsc-ns-switch-item" + (isUnreadRefreshing ? " is-active" : "");
    btnUnread.title = "刷新当前版块并将未读/有新回复帖子排在最前";
    btnUnread.textContent = "未读";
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
    btnReadHistory.className = "nsc-ns-switch-item" + (state.readFilterMode === "read" ? " is-active" : "");
    btnReadHistory.title = "仅看当前版块已读帖子足迹（不离开当前版块，再次点击返回）";
    btnReadHistory.textContent = "已读";
    btnReadHistory.addEventListener("click", () => {
      state.readFilterMode = state.readFilterMode === "read" ? "all" : "read";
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
      const resp = await fetch(pagePart + sortQuery, {
        credentials: "include",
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
          if (topicScroll && page > 1) topicScroll.scrollTop = prevTop;
        }
      }
    }
  }

  function tryAutoLoadNextTopicPage() {
    if (state.readFilterMode === "read") return;
    if (state.searchSession && state.searchSession.active && !isMessageChannelId(state.activeChannel)) {
      const sess = state.searchSession;
      if (sess.kind === "post" && !sess.loading && !sess.noMore && sess.query) {
        triggerListRemoteSearch(sess.query, "post", (sess.page || 1) + 1);
      }
      return;
    }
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
      state.unreadLoaded = false;
      state.unreadCounts = { atMe: 0, reply: 0, message: 0, sysNotice: 0 };
      state.notifData = {
        "at-me": { items: [], loading: false, loaded: false, error: null },
        "reply-me": { items: [], loading: false, loaded: false, error: null },
      };
      state.pmList = { items: [], loading: false, loaded: false, error: null, unreadMsgIds: [] };
      state.sysNoticeList = { items: [], loading: false, loaded: false, error: null };
      state.activePmPeer = null;
      state.pmMessages = [];
      state.selectedNotifKey = "";
      state.readNotifs = {};
      safeRemoveLs(LS.READ_NOTIFS);
      try { sessionStorage.removeItem(HOME_SWR_KEY); } catch (_) {}
      renderLeftNav();
      syncUserCardNotifyBadge();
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

  const _autoClearedOlderNotifTs = {};

  function buildTopicRulesPanel() {
    if (typeof ensurePresetRulePostsInit === "function") ensurePresetRulePostsInit();
    const rules = Array.isArray(state.rulePosts) ? state.rulePosts : [];
    const panel = document.createElement("div");
    panel.id = "nsc-topic-rules-panel";
    panel.className = "nsc-topic-rules-panel";
    panel.innerHTML = `
      <div class="nsc-topic-rules-head">
        <span style="display:inline-flex;align-items:center;gap:5px;">
          <span style="display:inline-flex;width:13px;height:13px;color:var(--nsc-accent);">${ICONS.ruling}</span>
          <span>精选版规 (${rules.length})</span>
        </span>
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

  function renderTopicList() {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    const subEl = document.getElementById("nsc-channel-sub");
    if (!scrollEl) return;

    const prevScrollTop = scrollEl.scrollTop;
    const restoreScroll = () => {
      if (prevScrollTop > 0) scrollEl.scrollTop = prevScrollTop;
    };

    renderTopicListInner(scrollEl, subEl, restoreScroll);

    if (state.ruleBannerOpen) {
      const panel = buildTopicRulesPanel();
      if (panel) scrollEl.insertBefore(panel, scrollEl.firstChild);
    }
    if (typeof state._syncRulesToggleBtn === "function") state._syncRulesToggleBtn();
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
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${escHtml(st.error)}</div>`;
        return;
      }
      const list = st.items
        .filter((it) => {
          if (isMemberHidden(it.author)) return false;
          if (state.notifFilterReadOnly && !it.viewed) return false;
          if (!kw) return true;
          return (it.title || "").toLowerCase().includes(kw) || (it.author || "").toLowerCase().includes(kw);
        });
      if (state.notifSortUnreadFirst) {
        list.sort((a, b) => (a.viewed ? 1 : 0) - (b.viewed ? 1 : 0));
      }
      if (subEl) subEl.textContent = `${list.length} 条`;
      const srvUnread = Number(state.unreadCounts[kind === "at-me" ? "atMe" : "reply"]) || 0;
      const visibleUnread = st.items.filter((x) => !x.viewed).length;
      if (st.loaded && !st.loading && srvUnread > 0 && visibleUnread === 0) {
        const now = Date.now();
        if (!state._markingNotif[kind] && now - (_autoClearedOlderNotifTs[kind] || 0) >= 15000) {
          _autoClearedOlderNotifTs[kind] = now;
          setTimeout(() => markNotificationViewed(kind, 0, true), 0);
        }
      }
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无${state.notifFilterReadOnly ? "已读的" : ""}${kind === "at-me" ? "@我的通知" : "回复我的消息"}</div>`;
        return;
      }
      scrollEl.innerHTML = "";
      list.forEach((it) => {
        const rowKey = `${kind}:${it.id}:${it.postId}:${it.floorId}`;
        const row = document.createElement("div");
        row.className = "nsc-topic-item" + (it.viewed ? " is-read" : "") + (state.selectedNotifKey === rowKey ? " is-selected" : "");
        const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
        row.innerHTML = `
          ${safeAv ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />` : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title"></div>
              ${!it.viewed ? `<span class="nsc-badge-dot" title="未读"></span>` : `<span class="nsc-badge-read">已读</span>`}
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
          if (!it.viewed) {
            markNotificationViewed(kind, it, false);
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
        scrollEl.appendChild(row);
      });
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
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${escHtml(st.error)}</div>`;
        return;
      }
      const list = st.items
        .filter((it) => {
          if (isMemberHidden(it.name)) return false;
          if (!kw) return true;
          return (it.name || "").toLowerCase().includes(kw) || (it.content || "").toLowerCase().includes(kw);
        })
        .sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0));
      if (subEl) subEl.textContent = `${list.length} 位`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无站内私信会话</div>`;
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
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${escHtml(st.error)}</div>`;
        return;
      }
      const grouped = groupAndFilterSysNotices(st.items, state.sysNoticeFilter);
      const list = grouped
        .filter((it) => {
          if (!kw) return true;
          return (
            (it.content || "").toLowerCase().includes(kw) ||
            (it.actorName || "").toLowerCase().includes(kw) ||
            (it.postTitle || "").toLowerCase().includes(kw)
          );
        })
        .sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0) || (b.id || 0) - (a.id || 0));
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        scrollEl.innerHTML = `<div class="nsc-empty-state">${st.items.length > 0 ? "暂无匹配的系统通知" : "暂无系统通知"}</div>`;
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
          ? `<span class="nsc-sn-kw-comment" title="点赞">⭐</span><span class="nsc-sn-kw-reward" title="投喂鸡腿">🍗</span>`
          : `<span class="${escHtml(it.tag.cls)}"${it.tag.title ? ` title="${escHtml(it.tag.title)}"` : ""}>${escHtml(it.tag.label)}</span>`;
        const actorHtml = it.actorUid
          ? `<span class="nsc-sn-user" data-uid="${escHtml(it.actorUid)}" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`
          : `<span class="nsc-sn-user" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`;
        const safePostUrl = it.firstPost ? ((typeof safeUrl === "function" ? safeUrl(it.firstPost.url, true) : it.firstPost.url) || "/") : "/";
        const bottomHtml = it.firstPost
          ? `<a class="nsc-sn-post" href="${escHtml(safePostUrl)}" data-pid="${escHtml(it.firstPost.postId)}">${escHtml(it.firstPost.title)}</a>${it.floorId ? ` <span style="color:var(--nsc-muted);font-size:11px;">#${escHtml(it.floorId)}</span>` : ""}`
          : `<span class="nsc-sn-text">${escHtml(it.summaryText || "") || it.html}</span>`;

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
                    <div class="nsc-bubble-row"><div class="nsc-bubble">${it.html}</div></div>
                  </div>
                </div>
              `;
            }
          }
        });
        scrollEl.appendChild(card);
      });
      restoreScroll();
      return;
    }

    const terms = typeof parseSearchTerms === "function" ? parseSearchTerms(kw) : (kw ? [kw] : []);

    if (!isMessageChannelId(state.activeChannel) && state.listSearchMode === "user") {
      const sess = state.searchSession;
      const remoteActive = Boolean(sess && sess.active && sess.kind === "user" && sess.query.toLowerCase() === kw);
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
          <span style="font-size:11px;color:var(--nsc-muted);">${remoteActive && sess.loading ? "正在全站查找用户..." : `命中 ${userList.length} 位用户`}</span>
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

    const remotePostSearchActive = Boolean(
      !isMessageChannelId(state.activeChannel) &&
      state.searchSession &&
      state.searchSession.active &&
      state.searchSession.kind === "post" &&
      kw &&
      state.searchSession.query.toLowerCase() === kw
    );

    if (remotePostSearchActive) {
      const sess = state.searchSession;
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
        scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">搜索失败: ${escHtml(sess.error)}</div>`;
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
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px;";
      wf.textContent = sess.noMore ? "已显示全部搜索结果" : (sess.loading ? `正在加载第 ${sess.page + 1} 页...` : `下滑加载第 ${sess.page + 1} 页`);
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
      scrollEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败: ${escHtml(error)}</div>`;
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

    scrollEl.innerHTML = "";
    items.forEach((it) => {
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
      scrollEl.appendChild(row);
    });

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
