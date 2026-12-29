  let _lastAuthUid = Number(state.currentUserId) || 0;
  let _spaRouteHooked = false;

  function checkAuthStateChange() {
    const hasUserEl = Boolean(document.querySelector('#nsk-right-panel-container .user-card .Username, .nsc-right-user .Username, .menu a.Username[href*="/space/"]'));
    const hasSignInEl = Boolean(document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]'));
    if (!hasUserEl && hasSignInEl) {
      if (state.currentUserId) {
        state.currentUserId = 0;
        state.currentUser = "";
      }
    } else if (typeof detectCurrentUser === "function") {
      detectCurrentUser();
    }
    const nextUid = Number(state.currentUserId) || 0;
    if (_lastAuthUid !== nextUid) {
      const prevUid = _lastAuthUid;
      _lastAuthUid = nextUid;
      if (prevUid !== 0) {
        if (typeof runAuthResetHooks === "function") runAuthResetHooks(prevUid, nextUid);
      }
      if (nextUid !== 0) {
        if (typeof runAuthLoginHooks === "function") runAuthLoginHooks(nextUid, prevUid);
      }
    }
  }

  function hookSpaRouteDetection() {
    if (_spaRouteHooked) return;
    _spaRouteHooked = true;
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    let lastPath = location.pathname;
    let routeTimer = 0;
    const onRouteCheck = (fromPopState = false) => {
      if (state._internalRouteSync) {
        lastPath = location.pathname;
        return;
      }
      if (routeTimer) clearTimeout(routeTimer);
      routeTimer = setTimeout(() => {
        routeTimer = 0;
        ensureHeaderSwitch();
        if (location.pathname !== lastPath) {
          lastPath = location.pathname;
          if (!fromPopState) state.nativeDomPath = location.pathname;
          if (fromPopState && state.enabled && document.body.classList.contains("nsc-app-active") && isBrowsePath(location.pathname)) {
            if (isPostPath(location.pathname)) {
              const pid = getPostIdFromPath(location.pathname);
              const page = typeof parsePageNumFromUrl === "function" ? parsePageNumFromUrl(location.pathname) : 1;
              if (pid && (String(pid) !== String(state.currentPostId) || page !== (state.currentRoom && state.currentRoom.currentPageNum))) {
                if (typeof openPostInChat === "function") openPostInChat({ postId: pid, url: location.pathname + (location.hash || ""), skipUrlSync: true });
              }
            } else if (typeof resolveChannelIdFromPath === "function") {
              const chId = resolveChannelIdFromPath(location.pathname);
              if (chId && chId !== state.activeChannel && typeof switchChannel === "function") {
                switchChannel(chId, false);
              }
            }
          } else {
            toggleAppMode(state.enabled);
          }
        }
        checkAuthStateChange();
      }, 120);
    };
    window.addEventListener("popstate", () => onRouteCheck(true));
    const origPush = pageWin.history.pushState;
    const origReplace = pageWin.history.replaceState;
    pageWin.history.pushState = function () {
      const r = origPush.apply(this, arguments);
      onRouteCheck(false);
      return r;
    };
    pageWin.history.replaceState = function () {
      const r = origReplace.apply(this, arguments);
      onRouteCheck(false);
      return r;
    };
  }

  let _appStarted = false;
  function startApp() {
    if (_appStarted) return;
    _appStarted = true;
    injectStyles();
    if (typeof hydrateSecureStorage === "function") hydrateSecureStorage();
    if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
    if (typeof initGlobalSeekChatSdk === "function") initGlobalSeekChatSdk();
    if (typeof mountAllSavedUserPlugins === "function") mountAllSavedUserPlugins();
    if (typeof syncPluginAvailabilityToUi === "function") syncPluginAvailabilityToUi();
    if (typeof detectCurrentUser === "function") detectCurrentUser();
    _lastAuthUid = Number(state.currentUserId) || 0;
    hookSpaRouteDetection();
    ensureHeaderSwitch();
    toggleAppMode(state.enabled);
    if (state.currentUserId > 0 && _lastAuthUid === 0) {
      _lastAuthUid = Number(state.currentUserId) || 0;
    }
    checkAuthStateChange();

    setTimeout(() => {
      checkAuthStateChange();
      if (!state.enabled || !isForumBrowseRoute()) return;
      const needUserCard =
        (!document.querySelector("#nsc-right-user .user-card:not(.nsc-synth-user-card)") && Boolean(document.querySelector("#nsk-right-panel-container .user-card"))) ||
        (Boolean(document.getElementById("nsc-right-user")) && !document.querySelector("#nsc-right-user .user-card") && Boolean(state.currentUserId));
      const mobileUnified = typeof isMobileComposerViewport === "function" && isMobileComposerViewport();
      const needEditor = !mobileUnified && !document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") && Boolean(document.querySelector("#nsk-frame .md-editor"));
      if (needUserCard || needEditor) {
        mountNativeWidgetsIntoApp();
        checkAuthStateChange();
      }
    }, 450);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkAuthStateChange();
    });

    const isIgnoredMutationNode = (node) => {
      if (!node || node.nodeType !== 1) return true;
      const id = node.id || "";
      if (id.startsWith("nsc-") || id.startsWith("hanabi-") || id.startsWith("crx-")) return true;
      const tag = node.tagName ? node.tagName.toLowerCase() : "";
      if (tag === "script" || tag === "style" || tag.includes("-")) return true;
      if (node.shadowRoot || node.hasAttribute("data-wxt-shadow-root") || node.hasAttribute("data-immersive-translate-walked")) return true;
      if (node.classList && (node.classList.contains("hover-user-card") || node.classList.contains("image-box") || node.classList.contains("nsc-background-frame"))) return true;
      return false;
    };

    let t = null;
    const obs = new MutationObserver((mutations) => {
      const hasRelevant = mutations.some((m) => {
        for (const n of m.addedNodes) { if (!isIgnoredMutationNode(n)) return true; }
        for (const n of m.removedNodes) { if (!isIgnoredMutationNode(n)) return true; }
        return false;
      });
      if (!hasRelevant) return;
      clearTimeout(t);
      t = setTimeout(() => {
        if (!document.getElementById("nsc-mode-switch-btn")) ensureHeaderSwitch();
        let isTempNative = false;
        try {
          isTempNative = Boolean(sessionStorage.getItem(LS.TEMP_NATIVE_PID) && isPostPath(location.pathname));
        } catch (_) {}
        const shouldActive = state.enabled && isForumBrowseRoute() && !isTempNative;
        if (document.body.classList.contains("nsc-app-active") !== shouldActive) {
          toggleAppMode(state.enabled);
        } else if (shouldActive) {
          const needUserCard =
            (!document.querySelector("#nsc-right-user .user-card:not(.nsc-synth-user-card)") && Boolean(document.querySelector("#nsk-right-panel-container .user-card"))) ||
            (Boolean(document.getElementById("nsc-right-user")) && !document.querySelector("#nsc-right-user .user-card") && Boolean(state.currentUserId));
          const mobileUnified = typeof isMobileComposerViewport === "function" && isMobileComposerViewport();
          const needEditor = !mobileUnified && !document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") && Boolean(document.querySelector("#nsk-frame .md-editor"));
          if (needUserCard || needEditor) mountNativeWidgetsIntoApp();
        }
        checkAuthStateChange();
      }, 180);
    });
    obs.observe(document.body, { childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startApp, { once: true });
  } else {
    startApp();
  }
