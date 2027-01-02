  function buildShellIfNeeded() {
    if (state.shellBuilt) return;
    state.shellBuilt = true;

    const shell = document.createElement("div");
    shell.id = "nsc-app-shell";
    shell.innerHTML = `
      <div class="nsc-mobile-bar" role="group" aria-label="工作台操作">
        <div class="nsc-mobile-actions">
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-nav-btn" aria-controls="nsc-shell-nav" aria-expanded="false" aria-label="板块与导航" title="板块与导航">${ICONS.sidebarNav}</button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-list-btn" aria-controls="nsc-shell-list" aria-expanded="false" aria-label="帖子列表" title="展开帖子列表">${ICONS.sidebarList}</button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-right-btn" aria-controls="nsc-shell-right" aria-expanded="false" aria-label="右侧信息区" title="右侧信息区">${ICONS.sidebarRight}</button>
        </div>
        <div class="nsc-mobile-actions">
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon nsc-head-chevron" id="nsc-mobile-head-toggle-btn" aria-controls="nsk-head"></button>
          <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-native-fallback-btn" aria-label="切回原版" title="切回原版">${ICONS.doorOut}</button>
          <button type="button" class="nsc-chrome-btn" id="nsc-mobile-post-btn" title="发布主题">+ 发帖</button>
        </div>
      </div>
      <div class="nsc-shell-panes">
      <div class="nsc-mobile-scrim" id="nsc-mobile-scrim" aria-hidden="true"></div>
      <div class="nsc-mobile-edge-handles" id="nsc-mobile-edge-handles">
        <button type="button" class="nsc-edge-handle is-left is-nav" id="nsc-edge-nav-btn" aria-controls="nsc-shell-nav" aria-expanded="false" aria-label="板块与导航" title="板块与导航">${ICONS.chevronRight || "›"}</button>
        <button type="button" class="nsc-edge-handle is-left is-list" id="nsc-edge-list-btn" aria-controls="nsc-shell-list" aria-expanded="false" aria-label="帖子列表" title="帖子列表">${ICONS.sidebarList || "☰"}</button>
        <button type="button" class="nsc-edge-handle is-right" id="nsc-edge-right-btn" aria-controls="nsc-shell-right" aria-expanded="false" aria-label="右侧信息区" title="右侧信息区">${ICONS.chevronLeft || "‹"}</button>
      </div>
      <nav class="nsc-pane-nav" id="nsc-shell-nav" aria-label="板块与导航" tabindex="-1">
        <div class="nsc-mac-traffic">
          <div class="nsc-mac-dots" aria-hidden="true">
            <span class="nsc-mac-dot red"></span>
            <span class="nsc-mac-dot yellow"></span>
            <span class="nsc-mac-dot green"></span>
          </div>
          <div class="nsc-theme-seg" id="nsc-theme-seg" title="切换外观模式">
            <button type="button" class="nsc-theme-btn" data-theme="light" title="浅色模式">${ICONS.sun}</button>
            <button type="button" class="nsc-theme-btn" data-theme="dusk" title="黄昏护眼模式">${ICONS.dusk}</button>
            <button type="button" class="nsc-theme-btn" data-theme="dark" title="macOS 暗黑模式">${ICONS.moon}</button>
          </div>
        </div>
        <div id="nsc-pane-nav" class="nsc-nav-main"></div>
        <div class="nsc-nav-bottom" id="nsc-nav-footer">
          <div class="nsc-nav-divider"></div>
          <a class="nsc-nav-item group-admin" id="nsc-nf-ruling" href="/ruling" target="_blank" rel="noopener noreferrer" title="管理记录">
            <span class="nsc-nav-left">${ICONS.ruling}<span>管理</span></span>
          </a>
          <a class="nsc-nav-item group-admin" id="nsc-nf-partner" href="/categories/promotion" target="_blank" rel="noopener noreferrer" title="合作商家">
            <span class="nsc-nav-left">${ICONS.partner}<span>商家</span></span>
          </a>
          <a class="nsc-nav-item group-admin" id="nsc-nf-links" href="/award" target="_blank" rel="noopener noreferrer" title="友站链接">
            <span class="nsc-nav-left">${ICONS.links}<span>友链</span></span>
          </a>
          <button type="button" class="nsc-nav-item nsc-update-btn" id="nsc-update-btn" title="检查脚本更新">
            <span class="nsc-nav-left">${ICONS.update}<span>检查更新</span></span>
          </button>
        </div>
      </nav>
      <div class="nsc-pane-divider for-nav"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-nav" title="收缩/展开左侧导航">‹</button></div>

      <aside class="nsc-pane-list" id="nsc-shell-list" aria-label="帖子与消息列表" tabindex="-1">
        <div class="nsc-list-head">
          <div class="nsc-list-title-row">
            <span id="nsc-channel-title">首页</span>
            <div class="nsc-list-title-right">
              <span id="nsc-channel-sub" style="font-size:11px;color:var(--nsc-muted);font-weight:500;"></span>
              <button type="button" class="nsc-rules-toggle-btn" id="nsc-rules-toggle-btn" title="显示版规">${ICONS.ruling}<span>版规</span></button>
              <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-mobile-list-pin-btn" aria-pressed="false" aria-label="固定帖子列表" title="固定在顶部">${ICONS.pin}</button>
            </div>
          </div>
          <div class="nsc-search-wrap has-mode-switch">
            <input type="text" class="nsc-search-input" id="nsc-feed-search" name="nsc_feed_search" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="过滤列表，回车搜全站帖子..." />
            <button type="button" class="nsc-search-clear" id="nsc-feed-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.close}</button>
            <div class="nsc-ns-switch nsc-list-mode-switch" id="nsc-list-mode-switch" role="group" aria-label="搜索模式">
              <button type="button" class="nsc-ns-switch-item is-active" data-lmode="post" title="搜索帖子">${ICONS.search}<span>搜索</span></button>
              <button type="button" class="nsc-ns-switch-item" data-lmode="user" title="搜索用户">${ICONS.opOnly}<span>用户</span></button>
            </div>
          </div>
          <div class="nsc-search-history-bar" id="nsc-search-history-bar"></div>
          <div class="nsc-list-toolbar" id="nsc-list-toolbar"></div>
        </div>
        <div class="nsc-topic-scroll" id="nsc-topic-scroll"></div>
      </aside>
      <div class="nsc-pane-divider for-list"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-list" title="收缩/展开帖子列表">‹</button></div>

      <main class="nsc-pane-chat" id="nsc-shell-chat">
        <div class="nsc-chat-header">
          <div class="nsc-chat-title-row">
            <div class="nsc-chat-title-main">
              <span class="nsc-chat-title" id="nsc-chat-title">NodeSeek 群聊阅读</span><span class="nsc-chat-rank-host" id="nsc-chat-rank-badge" style="display:none;"></span><span class="nsc-chat-copy-tip" id="nsc-chat-copy-tip">已复制链接</span>
            </div>
            <button type="button" class="nsc-chrome-btn nsc-chrome-icon" id="nsc-head-native-fallback-btn" aria-label="切回原版" title="切回原版" hidden>${ICONS.doorOut}</button>
            <button type="button" class="nsc-chrome-btn nsc-chrome-icon nsc-head-chevron" id="nsc-chat-head-expand-btn" aria-controls="nsk-head" hidden></button>
          </div>
          <div class="nsc-chat-meta-bar">
            <div class="nsc-chat-sub-group">
              <div class="nsc-chat-subtitle" id="nsc-chat-subtitle">点击左侧帖子主题开始阅读</div>
              <div class="nsc-header-pager-host" id="nsc-header-pager-host" role="navigation" aria-label="帖子分页" style="display:none;"></div>
            </div>
            <div class="nsc-chat-actions" id="nsc-chat-actions"></div>
          </div>
        </div>
        <div class="nsc-chat-stage" id="nsc-chat-stage">
          <div class="nsc-chat-messages" id="nsc-chat-messages">
            <div class="nsc-empty-state">选择帖子开始阅读</div>
          </div>
          <div class="nsc-page-rail" id="nsc-page-rail" role="navigation" aria-label="右侧页码快速索引" style="display:none;"></div>
        </div>
        <div class="nsc-composer-dock" id="nsc-composer-dock">
          <div id="nsc-composer-body"></div>
        </div>
      </main>
      <div class="nsc-pane-divider for-right"><button type="button" class="nsc-pane-toggle" id="nsc-pane-toggle-right" title="收缩/展开右侧信息区">›</button></div>

      <aside class="nsc-pane-right" id="nsc-shell-right" aria-label="右侧信息区" tabindex="-1">
        <div class="nsc-right-user" id="nsc-right-user"></div>
        <div class="nsc-right-quickbar" id="nsc-right-quickbar" style="grid-template-columns: 1.15fr 1fr 1fr 1fr;">
          <button type="button" class="nsc-quick-btn is-primary" id="nsc-qb-post" title="发布主题">+ 发帖</button>
          <button type="button" class="nsc-quick-btn" id="nsc-qb-agent" title="NodeSeek 官方中介交易助手">中介</button>
          <a class="nsc-quick-btn" id="nsc-qb-lucky" href="/lucky" target="_blank" rel="noopener noreferrer" title="幸运抽奖">抽奖</a>
          <a class="nsc-quick-btn" id="nsc-qb-invite" href="/invite" target="_blank" rel="noopener noreferrer" title="邀请好友">邀请</a>
        </div>
        <div class="nsc-right-modebar">
        <div class="nsc-ns-switch" id="nsc-right-mode-switch" style="width:100%;">
          <button type="button" class="nsc-ns-switch-item" data-rmode="social" style="flex:1;">社交</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="restock" style="flex:1;">监控</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="mail" style="flex:1;">邮箱</button>
          <button type="button" class="nsc-ns-switch-item" data-rmode="cards" style="flex:1;">书签</button>
        </div>
      </div>
        <div class="nsc-right-tabs" id="nsc-right-tabs"></div>
        <div class="nsc-right-scroll" id="nsc-right-scroll"></div>
      </aside>
      </div>
    `;

    const frame = document.getElementById("nsk-frame");
    document.body.insertBefore(shell, frame);

    let paneResizeCmTimer = 0;
    const applyPaneCollapsedToDom = (triggerAutoNative = false) => {
      const pc = state.paneCollapsed || {};
      const navCol = Boolean(pc.nav);
      const listCol = Boolean(pc.list);
      const rightCol = Boolean(pc.right);
      const layoutChanged =
        shell.classList.contains("is-nav-collapsed") !== navCol ||
        shell.classList.contains("is-list-collapsed") !== listCol ||
        shell.classList.contains("is-right-collapsed") !== rightCol;
      shell.classList.toggle("is-nav-collapsed", navCol);
      shell.classList.toggle("is-list-collapsed", listCol);
      shell.classList.toggle("is-right-collapsed", rightCol);

      const navBtn = shell.querySelector("#nsc-pane-toggle-nav");
      const listBtn = shell.querySelector("#nsc-pane-toggle-list");
      const rightBtn = shell.querySelector("#nsc-pane-toggle-right");
      if (navBtn) {
        navBtn.classList.toggle("is-collapsed", navCol);
        navBtn.innerHTML = `${ICONS.sidebarNav}<span class="nsc-pane-toggle-arrow">${navCol ? "›" : "‹"}</span>`;
        navBtn.title = navCol ? "展开左侧导航" : "收缩左侧导航";
      }
      if (listBtn) {
        if (shell._nscIsNarrow?.()) {
          shell._nscSyncMobileLayout?.(document.body.classList.contains("nsc-app-active"));
        } else {
          listBtn.classList.toggle("is-collapsed", listCol);
          listBtn.innerHTML = `${ICONS.sidebarList}<span class="nsc-pane-toggle-arrow">${listCol ? "›" : "‹"}</span>`;
          listBtn.title = listCol ? "展开帖子列表" : "收缩帖子列表";
        }
      }
      if (rightBtn) {
        rightBtn.classList.toggle("is-collapsed", rightCol);
        rightBtn.innerHTML = `${ICONS.sidebarRight}<span class="nsc-pane-toggle-arrow">${rightCol ? "‹" : "›"}</span>`;
        rightBtn.title = rightCol ? "展开右侧信息区" : "收缩右侧信息区";
      }
      shell._nscSyncMobileReading?.();
      if (layoutChanged) {
        if (typeof state._syncRestockStream === "function") state._syncRestockStream();
        if (state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") syncRightNickPrivacyUi();
        if (paneResizeCmTimer) clearTimeout(paneResizeCmTimer);
        paneResizeCmTimer = setTimeout(() => {
          paneResizeCmTimer = 0;
          if (!shell.isConnected || !document.body.classList.contains("nsc-app-active")) return;
          const nat = shell.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)");
          if (nat && nat.style.display !== "none" && typeof refreshNativeCodeMirrorLayout === "function") {
            refreshNativeCodeMirrorLayout(nat, { skipHeightReset: true });
          }
        }, 190);
      }
      if (
        triggerAutoNative &&
        navCol &&
        listCol &&
        state.autoNativeOnDoubleCollapse &&
        state.currentPostId &&
        isBrowsePath(location.pathname)
      ) {
        triggerNativePostView(state.currentPostId);
      }
    };
    shell._nscSyncPaneToggles = () => applyPaneCollapsedToDom(false);
    const bindPaneToggle = (sel, key) => {
      const btn = shell.querySelector(sel);
      if (!btn) return;
      btn.addEventListener("click", () => {
        if (shell._nscIsNarrow?.()) {
          if (key === "list") shell._nscToggleMobileList?.();
          return;
        }
        const nextVal = !(state.paneCollapsed && state.paneCollapsed[key]);
        state.paneCollapsed = { ...(state.paneCollapsed || {}), [key]: nextVal };
        saveJson(LS.PANE_COLLAPSED, state.paneCollapsed);
        applyPaneCollapsedToDom((key === "nav" || key === "list") && nextVal);
      });
    };
    bindPaneToggle("#nsc-pane-toggle-nav", "nav");
    bindPaneToggle("#nsc-pane-toggle-list", "list");
    bindPaneToggle("#nsc-pane-toggle-right", "right");
    applyPaneCollapsedToDom(false);

    const dockEl = shell.querySelector("#nsc-composer-dock");
    if (dockEl) {
      let composerCollapseRaf = 0;
      const cancelComposerCollapse = () => {
        if (composerCollapseRaf && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(composerCollapseRaf);
        }
        composerCollapseRaf = 0;
      };
      applyComposerPrefsToDom();
      dockEl.addEventListener("pointerdown", () => {
        cancelComposerCollapse();
        _composerEngaged = true;
        syncComposerCompactState(true);
      }, true);
      dockEl.addEventListener("focusin", () => {
        cancelComposerCollapse();
        _composerEngaged = true;
        syncComposerCompactState(true);
      });
      document.addEventListener("pointerdown", (e) => {
        if (!dockEl.isConnected || dockEl.style.display === "none") return;
        if (dockEl.classList.contains("is-compact") && !_composerEngaged) return;
        if (state.composerPrefs && state.composerPrefs.pinned) return;
        const t = e.target;
        if (t && t.closest && (
          t.closest("#nsc-composer-dock") ||
          t.closest("#nsc-ni-backdrop") ||
          t.closest("#nsc-lightbox") ||
          t.closest("#nsc-jump-backdrop") ||
          t.closest("#nsc-base-backdrop") ||
          t.closest("#nsc-base-orb")
        )) {
          return;
        }
        _composerEngaged = false;
        if (typeof requestAnimationFrame === "function") {
          if (composerCollapseRaf) return;
          composerCollapseRaf = requestAnimationFrame(() => {
            composerCollapseRaf = 0;
            if (!dockEl.isConnected || dockEl.style.display === "none" || _composerEngaged) return;
            syncComposerCompactState(false);
          });
        } else {
          syncComposerCompactState(false);
        }
      });
    }

    const lightbox = document.createElement("div");
    lightbox.id = "nsc-lightbox";
    lightbox.innerHTML = `
      <div id="nsc-lb-top-badge" class="nsc-lb-top-badge"></div>
      <div id="nsc-lb-topbar">
        <button type="button" id="nsc-lb-zoom" class="nsc-lightbox-icon-btn" title="重置缩放（适应窗口）">100%</button>
        <button type="button" id="nsc-lb-orig" class="nsc-lightbox-icon-btn" title="切换 1:1 / 适应窗口">1:1</button>
        <button type="button" id="nsc-lb-reset" class="nsc-lightbox-icon-btn" title="重置适应窗口">${ICONS.refresh}</button>
        <button type="button" id="nsc-lb-copy" class="nsc-lightbox-icon-btn" title="复制图片链接">${ICONS.copy}</button>
        <a id="nsc-lightbox-raw" class="nsc-lightbox-icon-btn" href="" target="_blank" rel="noopener noreferrer" title="打开原图（新窗口）">${ICONS.external}</a>
        <button type="button" id="nsc-lightbox-close" class="nsc-lightbox-icon-btn is-close" title="关闭 (Esc)">${ICONS.close}</button>
      </div>
      <div class="nsc-lightbox-stage" id="nsc-lb-stage">
        <button type="button" id="nsc-lb-prev" class="nsc-lb-nav prev" title="上一张 (←)"><span style="display:inline-flex;width:22px;height:22px;">${ICONS.chevronLeft}</span></button>
        <div class="nsc-lb-frame" id="nsc-lb-frame">
          <img id="nsc-lightbox-img" src="" alt="原图" />
        </div>
        <button type="button" id="nsc-lb-next" class="nsc-lb-nav next" title="下一张 (→)"><span style="display:inline-flex;width:22px;height:22px;">${ICONS.chevronRight}</span></button>
      </div>
    `;
    const lbImg = lightbox.querySelector("#nsc-lightbox-img");
    const lbStage = lightbox.querySelector("#nsc-lb-stage");
    const lbFrame = lightbox.querySelector("#nsc-lb-frame");
    const getFitScale = () => {
      const nw = lbImg.naturalWidth || 0;
      const nh = lbImg.naturalHeight || 0;
      if (!nw || !nh) return 1;
      const sr = lbStage.getBoundingClientRect();
      const maxW = Math.max(200, (sr.width || window.innerWidth) - 136);
      const maxH = Math.max(200, (sr.height || window.innerHeight - 60) - 16);
      return Math.min(1, maxW / nw, maxH / nh);
    };
    const updateLbNavPositions = (dispW) => {
      const prevBtn = document.getElementById("nsc-lb-prev");
      const nextBtn = document.getElementById("nsc-lb-next");
      if (!prevBtn || !nextBtn) return;
      const sr = lbStage.getBoundingClientRect();
      const stageW = sr.width || window.innerWidth;
      if (!dispW || dispW <= 0) {
        prevBtn.style.left = "";
        nextBtn.style.right = "";
        return;
      }
      const btnW = 44;
      const gap = 18;
      const leftPos = Math.max(14, Math.round(stageW / 2 - dispW / 2 + _lbTx - gap - btnW));
      const rightPos = Math.max(14, Math.round(stageW / 2 - dispW / 2 - _lbTx - gap - btnW));
      const maxPos = Math.max(14, Math.round(stageW / 2 - btnW - gap));
      prevBtn.style.left = `${Math.min(maxPos, leftPos)}px`;
      nextBtn.style.right = `${Math.min(maxPos, rightPos)}px`;
    };
    const applyLbTransform = () => {
      const nw = lbImg.naturalWidth || 0;
      const nh = lbImg.naturalHeight || 0;
      const fitScale = getFitScale();
      const zBtn = document.getElementById("nsc-lb-zoom");
      const origBtn = document.getElementById("nsc-lb-orig");

      if (_lbZoomMode === "fit" || !nw || !nh) {
        _lbScale = fitScale;
        _lbTx = 0;
        _lbTy = 0;
        lbImg.classList.remove("is-zoomed-raw", "is-pannable");
        if (lbFrame) lbFrame.classList.remove("is-zoomed");
        lbImg.style.width = "";
        lbImg.style.height = "";
        lbImg.style.transform = "";
        lbImg.style.setProperty("cursor", "zoom-out", "important");
        if (zBtn) zBtn.textContent = `${nw > 0 ? Math.round(fitScale * 100) : 100}%`;
        if (origBtn) {
          origBtn.classList.remove("is-active");
          origBtn.title = "原图 1:1";
        }
        updateLbNavPositions(nw > 0 ? Math.round(nw * fitScale) : 0);
        return;
      }

      const targetW = Math.max(24, Math.round(nw * _lbScale));
      const targetH = Math.max(24, Math.round(nh * _lbScale));
      lbImg.classList.add("is-zoomed-raw");
      if (lbFrame) lbFrame.classList.add("is-zoomed");
      lbImg.style.width = `${targetW}px`;
      lbImg.style.height = `${targetH}px`;

      const sr = lbStage.getBoundingClientRect();
      const canPan = targetW > (sr.width - 12) || targetH > (sr.height - 12) || _lbScale > fitScale + 0.02;
      lbImg.classList.toggle("is-pannable", canPan);
      lbImg.style.transform = `translate3d(${_lbTx}px, ${_lbTy}px, 0)`;
      lbImg.style.setProperty("cursor", canPan ? (_lbDragging ? "grabbing" : "grab") : "zoom-out", "important");
      if (zBtn) zBtn.textContent = `${Math.round(_lbScale * 100)}%`;
      if (origBtn) {
        const isOrig = Math.abs(_lbScale - 1) < 0.02;
        origBtn.classList.toggle("is-active", isOrig);
        origBtn.title = isOrig ? "适应窗口" : "原图 1:1";
      }
      updateLbNavPositions(targetW);
    };
    _applyLbTransform = applyLbTransform;
    lbImg.addEventListener("load", () => {
      if (lightbox.classList.contains("is-open")) applyLbTransform();
    });
    window.addEventListener("resize", () => {
      if (lightbox.classList.contains("is-open")) applyLbTransform();
    });

    lightbox.addEventListener("click", (e) => {
      if (_lbMoved) {
        _lbMoved = false;
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#nsc-lightbox-close")) {
        closeLightbox();
        return;
      }
      if (e.target && e.target.closest && e.target.closest("#nsc-lb-topbar, .nsc-lb-nav, .nsc-lightbox-icon-btn")) {
        return;
      }
      closeLightbox();
    });
    lbStage.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!lbImg.naturalWidth) return;
      const fitScale = getFitScale();
      const baseScale = _lbZoomMode === "fit" ? fitScale : _lbScale;
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const minScale = Math.min(0.25, fitScale);
      const next = Math.min(5, Math.max(minScale, Number((baseScale * factor).toFixed(3))));
      if (e.deltaY > 0 && next <= fitScale + 0.015) {
        _lbZoomMode = "fit";
        _lbTx = 0;
        _lbTy = 0;
      } else {
        _lbZoomMode = Math.abs(next - 1) < 0.02 ? "orig" : "custom";
        _lbScale = next;
      }
      applyLbTransform();
    }, { passive: false });

    lbImg.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      _lbDragging = true;
      _lbMoved = false;
      _lbStartX = e.clientX - _lbTx;
      _lbStartY = e.clientY - _lbTy;
      applyLbTransform();
    });
    window.addEventListener("mousemove", (e) => {
      if (!_lbDragging) return;
      const nx = e.clientX - _lbStartX;
      const ny = e.clientY - _lbStartY;
      if (Math.abs(nx - _lbTx) > 3 || Math.abs(ny - _lbTy) > 3) _lbMoved = true;
      if (lbImg.classList.contains("is-pannable")) {
        _lbTx = nx;
        _lbTy = ny;
        applyLbTransform();
      }
    });
    window.addEventListener("mouseup", () => {
      if (_lbDragging) {
        _lbDragging = false;
        applyLbTransform();
        if (_lbMoved) {
          setTimeout(() => { _lbMoved = false; }, 0);
        }
      }
    });
    lbImg.addEventListener("click", (e) => {
      e.stopPropagation();
      if (_lbMoved) {
        _lbMoved = false;
        return;
      }
      closeLightbox();
    });
    const resetLbZoomToFit = () => {
      _lbZoomMode = "fit";
      _lbTx = 0;
      _lbTy = 0;
      applyLbTransform();
    };
    lightbox.querySelector("#nsc-lb-zoom").addEventListener("click", (e) => {
      e.stopPropagation();
      resetLbZoomToFit();
    });
    const resetBtn = lightbox.querySelector("#nsc-lb-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        resetLbZoomToFit();
      });
    }
    lightbox.querySelector("#nsc-lb-orig").addEventListener("click", (e) => {
      e.stopPropagation();
      if (_lbZoomMode !== "fit" && Math.abs(_lbScale - 1) < 0.02) {
        _lbZoomMode = "fit";
      } else {
        _lbZoomMode = "orig";
        _lbScale = 1;
      }
      _lbTx = 0;
      _lbTy = 0;
      applyLbTransform();
    });
    lightbox.querySelector("#nsc-lb-prev").addEventListener("click", (e) => {
      e.stopPropagation();
      stepLightbox(-1);
    });
    lightbox.querySelector("#nsc-lb-next").addEventListener("click", (e) => {
      e.stopPropagation();
      stepLightbox(1);
    });
    const copyLbBtn = lightbox.querySelector("#nsc-lb-copy");
    if (copyLbBtn) {
      copyLbBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const src = lbImg.getAttribute("src") || "";
        if (!src || typeof copyTextToClipboard !== "function") return;
        const ok = await copyTextToClipboard(src);
        if (ok) {
          copyLbBtn.innerHTML = ICONS.check;
          copyLbBtn.classList.add("is-active");
          setTimeout(() => {
            copyLbBtn.innerHTML = ICONS.copy;
            copyLbBtn.classList.remove("is-active");
          }, 1200);
        }
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        if (lightbox.classList.contains("is-open")) {
          e.preventDefault();
          closeLightbox();
          return;
        }
        const mailBd = document.getElementById("nsc-mail-detail-backdrop");
        if (mailBd && mailBd.classList.contains("is-open")) {
          e.preventDefault();
          if (typeof mailBd._nscCloseModal === "function") mailBd._nscCloseModal();
          else mailBd.classList.remove("is-open");
          return;
        }
        const agBd = document.getElementById("nsc-agent-backdrop");
        if (agBd && agBd.classList.contains("is-open")) {
          e.preventDefault();
          if (typeof agBd._nscCloseModal === "function") agBd._nscCloseModal();
          else agBd.classList.remove("is-open");
          return;
        }
        const jumpBd = document.getElementById("nsc-jump-backdrop");
        if (jumpBd && jumpBd.classList.contains("is-open")) {
          e.preventDefault();
          closeJumpModal();
          return;
        }
        const appSdBd = document.getElementById("nsc-app-sd-backdrop");
        if (appSdBd && appSdBd.classList.contains("is-open")) {
          e.preventDefault();
          appSdBd.classList.remove("is-open");
          return;
        }
        const appVoteBd = document.getElementById("nsc-app-vote-backdrop");
        if (appVoteBd && appVoteBd.classList.contains("is-open")) {
          e.preventDefault();
          appVoteBd.classList.remove("is-open");
          return;
        }
        const niBd = (typeof niBackdrop !== "undefined" && niBackdrop) || document.getElementById("nsc-ni-backdrop");
        if (niBd && niBd.classList.contains("is-open")) {
          e.preventDefault();
          if (typeof niBd._nscCloseNi === "function") niBd._nscCloseNi();
          else niBd.classList.remove("is-open");
          return;
        }
        const baseBd = document.getElementById("nsc-base-backdrop");
        if (baseBd && baseBd.classList.contains("is-open")) {
          e.preventDefault();
          baseBd.classList.remove("is-open");
          return;
        }
        const spaceBd = document.getElementById("nsc-space-backdrop");
        if (spaceBd && spaceBd.classList.contains("is-open")) {
          e.preventDefault();
          if (typeof closeUserSpaceModal === "function") closeUserSpaceModal();
          else spaceBd.classList.remove("is-open");
          return;
        }
        const editBd = document.getElementById("nsc-edit-backdrop");
        if (editBd && (editBd.classList.contains("is-open") || (editBd.style && editBd.style.display && editBd.style.display !== "none"))) {
          e.preventDefault();
          if (typeof editBd._nscCloseEdit === "function") editBd._nscCloseEdit();
          else {
            editBd.style.display = "none";
            editBd.classList.remove("is-open");
          }
          return;
        }
        if (npBackdrop.classList.contains("is-open")) {
          e.preventDefault();
          closeNp();
          return;
        }
        if (backdrop.classList.contains("is-open")) {
          e.preventDefault();
          closeProfileBackdrop();
          return;
        }
        const hubBd = document.getElementById("nsc-hub-backdrop");
        if (hubBd && hubBd.classList.contains("is-open")) {
          e.preventDefault();
          if (typeof closeUserHubModal === "function") closeUserHubModal();
          else hubBd.classList.remove("is-open");
          return;
        }
        const openUniBoxes = document.querySelectorAll(".nsc-composer-box.is-fullscreen, .nsc-composer-box[data-nsc-screen]");
        const openNativeEds = document.querySelectorAll(".nsc-composer-dock .md-editor.fullscreen, .nsc-composer-dock .md-editor.is-wide, .nsc-composer-dock .md-editor[data-nsc-screen]");
        if (openUniBoxes.length > 0 || openNativeEds.length > 0) {
          e.preventDefault();
          openUniBoxes.forEach((el) => {
            if (typeof el._applyScreenMode === "function") {
              el._applyScreenMode("default");
            } else {
              el.classList.remove("is-fullscreen", "is-wide");
              delete el.dataset.nscScreen;
              positionDockWideEditor(el, false);
              el.querySelectorAll(".nsc-screen-seg").forEach((s) => {
                if (typeof s.syncMode === "function") s.syncMode("default");
              });
            }
          });
          openNativeEds.forEach((ed) => {
            ed.classList.remove("fullscreen", "is-wide");
            delete ed.dataset.nscScreen;
            positionDockWideEditor(ed, false);
            ed.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
              if (typeof s.syncMode === "function") s.syncMode("default");
            });
          });
        }
      } else if (lightbox.classList.contains("is-open")) {
        if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
      }
    });
    document.body.appendChild(lightbox);

    const backdrop = document.createElement("div");
    backdrop.id = "nsc-profile-backdrop";
    backdrop.innerHTML = `<div class="nsc-profile-modal" id="nsc-profile-modal"></div>`;
    const closeProfileBackdrop = () => {
      if (typeof closeUserProfileModal === "function") closeUserProfileModal();
      else backdrop.classList.remove("is-open");
    };
    if (typeof bindBackdropSafeClose === "function") {
      bindBackdropSafeClose(backdrop, closeProfileBackdrop);
    } else {
      let _pDownOnBd = false;
      backdrop.addEventListener("mousedown", (e) => { _pDownOnBd = e.target === backdrop; });
      backdrop.addEventListener("click", (e) => {
        const down = _pDownOnBd;
        _pDownOnBd = false;
        if (down && e.target === backdrop) closeProfileBackdrop();
      });
    }
    document.body.appendChild(backdrop);

    const jumpBackdrop = document.createElement("div");
    jumpBackdrop.id = "nsc-jump-backdrop";
    jumpBackdrop.innerHTML = `
      <div class="nsc-jump-modal" role="dialog" aria-label="外链跳转提醒">
        <div class="nsc-jump-head">
          <span class="nsc-jump-title">外链跳转提醒</span>
          <button type="button" class="nsc-jump-close" id="nsc-jump-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div class="nsc-jump-body">
          <div class="nsc-jump-hint">即将离开 NodeSeek 前往以下外部站点，请确认目标域名与地址安全：</div>
          <div class="nsc-jump-host">
            <span class="nsc-jump-host-name" id="nsc-jump-host-name"></span>
            <button type="button" class="nsc-mac-btn" id="nsc-jump-copy" style="height:24px;padding:0 9px;font-size:11px;">复制链接</button>
          </div>
          <div class="nsc-jump-url-box" id="nsc-jump-url-box"></div>
        </div>
        <div class="nsc-jump-foot">
          <label class="nsc-jump-skip-label">
            <input type="checkbox" id="nsc-jump-skip-chk" />
            <span>以后直接跳转，不再提醒</span>
          </label>
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-mac-btn" id="nsc-jump-cancel">取消</button>
            <button type="button" class="nsc-mac-btn primary" id="nsc-jump-go">立即前往</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(jumpBackdrop);

    let _pendingJumpUrl = "";
    const closeJumpModal = () => {
      jumpBackdrop.classList.remove("is-open");
      _pendingJumpUrl = "";
    };
    jumpBackdrop._nscCloseJump = closeJumpModal;
    const openJumpConfirmModal = (parsed) => {
      if (!parsed || !parsed.targetUrl) return;
      _pendingJumpUrl = parsed.targetUrl;
      const hostEl = jumpBackdrop.querySelector("#nsc-jump-host-name");
      const urlEl = jumpBackdrop.querySelector("#nsc-jump-url-box");
      const skipChk = jumpBackdrop.querySelector("#nsc-jump-skip-chk");
      const copyBtn = jumpBackdrop.querySelector("#nsc-jump-copy");
      if (hostEl) hostEl.textContent = parsed.host || parsed.targetUrl;
      if (urlEl) urlEl.textContent = parsed.targetUrl;
      if (skipChk) skipChk.checked = false;
      if (copyBtn) copyBtn.textContent = "复制链接";
      jumpBackdrop.classList.add("is-open");
    };

    if (typeof bindBackdropSafeClose === "function") {
      bindBackdropSafeClose(jumpBackdrop, closeJumpModal);
    } else {
      let _jDownOnBd = false;
      jumpBackdrop.addEventListener("mousedown", (e) => { _jDownOnBd = e.target === jumpBackdrop; });
      jumpBackdrop.addEventListener("click", (e) => {
        const down = _jDownOnBd;
        _jDownOnBd = false;
        if (down && e.target === jumpBackdrop) closeJumpModal();
      });
    }
    jumpBackdrop.querySelector("#nsc-jump-close").addEventListener("click", closeJumpModal);
    jumpBackdrop.querySelector("#nsc-jump-cancel").addEventListener("click", closeJumpModal);
    jumpBackdrop.querySelector("#nsc-jump-copy").addEventListener("click", async (e) => {
      if (!_pendingJumpUrl) return;
      const ok = await copyTextToClipboard(_pendingJumpUrl);
      if (ok) {
        e.target.textContent = "已复制";
        setTimeout(() => { e.target.textContent = "复制链接"; }, 1200);
      }
    });
    jumpBackdrop.querySelector("#nsc-jump-go").addEventListener("click", () => {
      const target = _pendingJumpUrl;
      const skip = Boolean(jumpBackdrop.querySelector("#nsc-jump-skip-chk")?.checked);
      if (skip) {
        state.jumpLinkMode = "direct";
        if (typeof safeSetLs === "function") safeSetLs(LS.JUMP_MODE, "direct");
        else try { localStorage.setItem(LS.JUMP_MODE, "direct"); } catch (_) {}
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
      }
      closeJumpModal();
      if (target) window.open(target, "_blank", "noopener,noreferrer");
    });

    if (!document.documentElement.dataset.nscJumpBound) {
      document.documentElement.dataset.nscJumpBound = "1";
      document.addEventListener("click", (e) => {
        if (!state.enabled || !document.body.classList.contains("nsc-app-active")) return;
        if (typeof isPluginEnabled === "function" && !isPluginEnabled("feature:jump-guard")) return;
        if (state.jumpLinkMode === "native") return;
        const a = e.target && e.target.closest ? e.target.closest('a[href*="/jump"]') : null;
        if (!a) return;
        if (!a.closest("#nsc-app-shell, #nsc-profile-backdrop, #nsc-space-backdrop, #nsc-hub-backdrop")) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const parsed = parseJumpTargetUrl(a.getAttribute("href") || a.href);
        if (!parsed) return;
        e.preventDefault();
        e.stopPropagation();
        if (state.jumpLinkMode === "direct" || parsed.isWhitelisted) {
          window.open(parsed.targetUrl, "_blank", "noopener,noreferrer");
          return;
        }
        openJumpConfirmModal(parsed);
      });
    }

    const npBackdrop = document.createElement("div");
    npBackdrop.id = "nsc-newpost-backdrop";
    const postableChannels = CHANNELS.filter((c) => c.path.startsWith("/categories/"));
    npBackdrop.innerHTML = `
      <div class="nsc-newpost-modal" role="dialog" aria-label="发表新主题">
        <div class="nsc-newpost-head">
          <span style="font-size:14.5px;font-weight:700;">发表新主题</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="nsc-ns-switch nsc-screen-seg" id="nsc-np-screen-seg" role="group" aria-label="编辑器屏宽">${screenSegButtonsHtml()}</div>
            <a id="nsc-np-native-link" href="/new-discussion?category=daily" style="font-size:12px;color:var(--nsc-accent);text-decoration:none;font-weight:600;display:inline-flex;align-items:center;">原版编辑器<span class="nsc-ext-ico">${ICONS.external}</span></a>
            <button type="button" class="nsc-jump-close" id="nsc-np-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
          </div>
        </div>
        <div class="nsc-newpost-body">
          <div class="nsc-newpost-row">
            <select class="nsc-newpost-select" id="nsc-np-cat">
              ${postableChannels.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
            </select>
            <select class="nsc-newpost-rank" id="nsc-np-rank" title="设置阅读权限"></select>
            <input type="text" class="nsc-newpost-title" id="nsc-np-title" name="nsc_np_title" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="请输入帖子标题..." />
          </div>
          <div class="nsc-np-editor-host" id="nsc-np-editor-host"></div>
        </div>
        <div class="nsc-newpost-foot">
          <span id="nsc-np-status" style="font-size:11.5px;color:var(--nsc-muted);">支持 Markdown、表情和图片</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="nsc-mac-btn" id="nsc-np-cancel">取消</button>
            <button type="button" class="nsc-send-btn" id="nsc-np-submit">发布帖子</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(npBackdrop);

    const npCat = npBackdrop.querySelector("#nsc-np-cat");
    const npRank = npBackdrop.querySelector("#nsc-np-rank");
    const npTitle = npBackdrop.querySelector("#nsc-np-title");
    const npHost = npBackdrop.querySelector("#nsc-np-editor-host");
    const npNativeLink = npBackdrop.querySelector("#nsc-np-native-link");
    const npStatus = npBackdrop.querySelector("#nsc-np-status");
    const npSubmit = npBackdrop.querySelector("#nsc-np-submit");

    const syncNpRankOptions = (selectedVal = 0) => {
      if (!npRank) return;
      const rawRank = typeof getCurrentUserRank === "function" ? getCurrentUserRank() : null;
      const userRank = typeof rawRank === "number" && Number.isFinite(rawRank) && rawRank >= 0 ? rawRank : null;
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
      npRank.innerHTML = opts.map((opt) => {
        const disabled = userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank;
        const text = disabled ? `Lv.${opt.value} (需Lv.${opt.value})` : opt.label;
        return `<option value="${opt.value}"${disabled ? " disabled" : ""}>${text}</option>`;
      }).join("");
      const targetVal = Number(selectedVal);
      const canSelect = opts.some((opt) => opt.value === targetVal && !(userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank));
      npRank.value = String(canSelect ? targetVal : 0);
    };
    syncNpRankOptions(0);

    const getNpEditorVal = () => {
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) return getNativeEditorValue(nat);
      const uTa = npHost.querySelector("#nsc-np-unified-ta");
      return uTa ? uTa.value : "";
    };
    const clearNpEditorVal = () => {
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) setNativeEditorValue(nat, "");
      const uTa = npHost.querySelector("#nsc-np-unified-ta");
      if (uTa) {
        uTa.value = "";
        uTa.dispatchEvent(new Event("input", { bubbles: true }));
      }
      _composerDrafts.delete("newpost");
    };
    const mountNpEditor = () => {
      const preferUnified = typeof isMobileComposerViewport === "function" && isMobileComposerViewport();
      const nat =
        document.querySelector("#nsc-composer-body .md-editor:not(.nsc-unified-editor)") ||
        document.querySelector("#nsk-frame .md-editor:not(.nsc-unified-editor)") ||
        npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      let npUni = npHost.querySelector("#nsc-np-unified-composer");
      if (nat && !preferUnified) {
        if (!npHost.contains(nat)) {
          const curCtx = getActiveComposerContextKey();
          if (curCtx) _composerDrafts.set(curCtx, getNativeEditorValue(nat));
          _activeComposerCtxKey = "newpost";
          _activeComposerMode = "newpost";
          nat.classList.remove("fullscreen", "is-wide");
          delete nat.dataset.nscScreen;
          positionDockWideEditor(nat, false);
          npHost.appendChild(nat);
          enhanceNativeEditor(nat);
        }
        setComposerVisibility(nat, true);
        if (npUni) setComposerVisibility(npUni, false);
        ensureNativeEditorWriteTab(nat);
        setNativeEditorValue(nat, _composerDrafts.get("newpost") || "", { resetHistory: true });
        syncNativeEditorContextUi(nat);
        nat.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
          if (typeof s.syncMode === "function") s.syncMode("default");
        });
        refreshNativeCodeMirrorLayout(nat, { settle: true });
        return;
      }
      if (nat && npHost.contains(nat)) setComposerVisibility(nat, false);
      if (!npUni) {
        npUni = buildUnifiedComposer({
          prefix: "nsc-np",
          niTarget: "newpost",
          hideFooterSubmit: true,
          hideScreenBtn: true,
          placeholder: "支持完整 Markdown 语法、Ctrl+V 粘贴图片 · Ctrl+Enter 发布...",
          onCtrlEnter: () => submitNewPost(),
        });
        npHost.appendChild(npUni);
      }
      setComposerVisibility(npUni, true);
      if (typeof npUni._setMode === "function") npUni._setMode("write");
      const npDraft = _composerDrafts.get("newpost") || "";
      if (typeof npUni._setValue === "function") {
        npUni._setValue(npDraft, true);
      } else {
        const uTa = npUni.querySelector("#nsc-np-unified-ta");
        if (uTa) {
          uTa.value = npDraft;
          uTa.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    };
    const npScreenSeg = npBackdrop.querySelector("#nsc-np-screen-seg");
    const applyNpScreenMode = (nextMode) => {
      const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
      const modal = npBackdrop.querySelector(".nsc-newpost-modal");
      if (modal) {
        if (mode === "default") delete modal.dataset.nscScreen;
        else modal.dataset.nscScreen = mode;
      }
      if (npScreenSeg) {
        npScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.screen === mode);
        });
      }
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) {
        nat.classList.remove("fullscreen", "is-wide");
        if (mode === "default") delete nat.dataset.nscScreen;
        else nat.dataset.nscScreen = mode;
        nat.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
          if (typeof s.syncMode === "function") s.syncMode(mode);
        });
        refreshNativeCodeMirrorLayout(nat, { settle: true });
      }
      const uBox = npHost.querySelector(".nsc-composer-box");
      if (uBox && typeof uBox._applyScreenMode === "function") {
        uBox._applyScreenMode(mode);
      }
    };
    if (npScreenSeg) {
      npScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.addEventListener("click", () => applyNpScreenMode(b.dataset.screen));
      });
    }
    const closeNp = () => {
      if (!npBackdrop.classList.contains("is-open")) return;
      applyNpScreenMode("default");
      const nat = npHost.querySelector(".md-editor:not(.nsc-unified-editor)");
      if (nat) {
        if (typeof nat._nscCloseAllExpressions === "function") nat._nscCloseAllExpressions();
        nat.classList.remove("fullscreen", "is-wide");
        delete nat.dataset.nscScreen;
        nat.querySelectorAll(".nsc-mde-screen-seg").forEach((s) => {
          if (typeof s.syncMode === "function") s.syncMode("default");
        });
        _composerDrafts.set("newpost", getNativeEditorValue(nat));
        const composerBody = document.getElementById("nsc-composer-body");
        if (composerBody) composerBody.appendChild(nat);
        const dockMode = state.activePmPeer
          ? "pm"
          : (state.currentPostId || isPostPath(location.pathname)) ? "post" : "none";
        syncComposerMode(dockMode);
      } else {
        const npUni = npHost.querySelector("#nsc-np-unified-composer");
        if (npUni && typeof npUni._closePopovers === "function") npUni._closePopovers();
        const uTa = npHost.querySelector("#nsc-np-unified-ta");
        if (uTa) _composerDrafts.set("newpost", uTa.value);
      }
      npBackdrop.classList.remove("is-open");
    };
    npBackdrop._nscCloseNp = closeNp;

    let _npDownOnBackdrop = false;
    let _npGuardTimer = 0;
    npBackdrop.addEventListener("mousedown", (e) => {
      _npDownOnBackdrop = e.target === npBackdrop;
    });
    npBackdrop.addEventListener("click", (e) => {
      const downOnBackdrop = _npDownOnBackdrop;
      _npDownOnBackdrop = false;
      if (downOnBackdrop && e.target === npBackdrop) {
        const modal = npBackdrop.querySelector(".nsc-newpost-modal");
        if (modal) {
          modal.classList.remove("is-guard-shake");
          void modal.offsetWidth;
          modal.classList.add("is-guard-shake");
          clearTimeout(_npGuardTimer);
          _npGuardTimer = setTimeout(() => {
            modal.classList.remove("is-guard-shake");
          }, 420);
        }
        if (npStatus) {
          npStatus.textContent = "为防误触已禁用点空白关闭，请点击右上角 ✕ 或「取消」（草稿自动保留）";
        }
      }
    });
    npBackdrop.querySelector("#nsc-np-close").addEventListener("click", closeNp);
    npBackdrop.querySelector("#nsc-np-cancel").addEventListener("click", closeNp);

    npCat.addEventListener("change", () => {
      npNativeLink.href = `/new-discussion?category=${encodeURIComponent(npCat.value)}`;
    });

    const submitNewPost = async () => {
      if (npSubmit.disabled) return;
      const category = npCat.value || "daily";
      const title = npTitle.value.trim();
      const rawContent = getNpEditorVal();
      const content = typeof sanitizeMarkdownBeforeSubmit === "function"
        ? sanitizeMarkdownBeforeSubmit(rawContent)
        : String(rawContent || "").trim();
      if (!title) {
        npStatus.textContent = "请输入帖子标题";
        npTitle.focus();
        return;
      }
      if (!content) {
        npStatus.textContent = "请输入帖子内容";
        return;
      }
      const submitUid = Number(state.currentUserId) || 0;
      npSubmit.disabled = true;
      npSubmit.textContent = "发布中...";
      npStatus.textContent = "正在提交到 NodeSeek...";
      try {
        const resp = await fetchWithTimeout("/api/content/new-discussion", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ content, mode: "new-discussion", title, category, rank: Number(npRank ? npRank.value : 0) || 0 }),
          timeoutMs: 20000,
        });
        const resJson = await resp.json().catch(() => ({}));
        if (!resp.ok || resJson.success === false) {
          throw new Error(resJson.message || `HTTP ${resp.status}`);
        }
        npTitle.value = "";
        if (npRank) npRank.value = "0";
        clearNpEditorVal();
        npStatus.textContent = "发布成功！";
        closeNp();
        if ((Number(state.currentUserId) || 0) !== submitUid || !document.body.classList.contains("nsc-app-active")) {
          return;
        }
        const targetCh = state.activeChannel === "home" ? "home" : category;
        switchChannel(targetCh, true);
        const redirect = resJson.redirect || "";
        const m = redirect.match(/\/post-(\d+)/);
        if (m) {
          openPostInChat({
            postId: m[1],
            url: redirect,
            title,
            author: state.currentUser || "我",
            category,
            replies: 0,
          });
        }
      } catch (err) {
        npStatus.textContent = "发布失败: " + err.message;
      } finally {
        npSubmit.disabled = false;
        npSubmit.textContent = "发布帖子";
      }
    };

    npSubmit.addEventListener("click", submitNewPost);

    const openNewPostModal = () => {
      const defCat = postableChannels.some((c) => c.id === state.activeChannel) ? state.activeChannel : "daily";
      npCat.value = defCat;
      syncNpRankOptions(0);
      npNativeLink.href = `/new-discussion?category=${encodeURIComponent(defCat)}`;
      npStatus.textContent = "支持 Markdown、表情和图片";
      const modal = npBackdrop.querySelector(".nsc-newpost-modal");
      if (modal) delete modal.dataset.nscScreen;
      npBackdrop.classList.add("is-open");
      mountNpEditor();
      applyNpScreenMode("default");
      setTimeout(() => npTitle.focus(), 40);
    };

    const syncRulesToggleBtn = () => {
      const rBtn = shell.querySelector("#nsc-rules-toggle-btn");
      if (!rBtn) return;
      const open = Boolean(state.ruleBannerOpen);
      rBtn.classList.toggle("is-active", open);
      rBtn.querySelector("span").textContent = open ? "隐藏" : "版规";
      rBtn.setAttribute("aria-expanded", String(open));
      rBtn.title = open ? "隐藏版规" : "显示版规";
    };
    state._syncRulesToggleBtn = syncRulesToggleBtn;
    const rulesToggleBtn = shell.querySelector("#nsc-rules-toggle-btn");
    if (rulesToggleBtn) {
      rulesToggleBtn.addEventListener("click", () => {
        state.ruleBannerOpen = !state.ruleBannerOpen;
        if (state.ruleBannerOpen && typeof ensurePresetRulePostsInit === "function") {
          ensurePresetRulePostsInit();
        }
        syncRulesToggleBtn();
        if (typeof renderTopicList === "function") renderTopicList();
      });
      syncRulesToggleBtn();
    }

    for (const id of ["#nsc-qb-post", "#nsc-mobile-post-btn"]) {
      shell.querySelector(id).addEventListener("click", openNewPostModal);
    }
    const qbAgent = shell.querySelector("#nsc-qb-agent");
    if (qbAgent) {
      qbAgent.addEventListener("click", () => {
        if (typeof window.nscOpenAgentModal === "function") window.nscOpenAgentModal();
        else openExternalUrl("https://agent.nodeseek.org/chat/");
      });
    }
    const qbLucky = shell.querySelector("#nsc-qb-lucky");
    if (qbLucky) {
      qbLucky.addEventListener("click", (e) => {
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          openUserHubModal("lucky");
        }
      });
    }
    const qbInvite = shell.querySelector("#nsc-qb-invite");
    if (qbInvite) {
      qbInvite.addEventListener("click", (e) => {
        if (typeof openUserHubModal === "function") {
          e.preventDefault();
          openUserHubModal("invite");
        }
      });
    }

    initNodeImageUi(npBackdrop);

    for (const id of ["#nsc-chat-head-expand-btn", "#nsc-mobile-head-toggle-btn"]) {
      bindHeadCollapseButton(shell.querySelector(id));
    }
    for (const id of ["#nsc-head-native-fallback-btn", "#nsc-mobile-native-fallback-btn"]) {
      shell.querySelector(id).addEventListener("click", switchHeaderModeFromShell);
    }
    bindMobileShell(shell);
    syncHeadCollapseUi();

    const listModeSwitch = shell.querySelector("#nsc-list-mode-switch");
    if (listModeSwitch) {
      listModeSwitch.querySelectorAll("[data-lmode]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextMode = b.dataset.lmode === "user" ? "user" : "post";
          if (state.listSearchMode === nextMode) return;
          state.listSearchMode = nextMode;
          if (typeof getSearchDispatcher === "function") {
            const sd = getSearchDispatcher();
            if (state.searchSession.active && state.searchSession.kind !== nextMode) {
              sd.resetSession();
            }
          }
          if (typeof syncListSearchHeaderUi === "function") syncListSearchHeaderUi();
          if (typeof renderListToolbar === "function") renderListToolbar();
          if (typeof renderTopicList === "function") renderTopicList();
          const inp = document.getElementById("nsc-feed-search");
          if (inp) inp.focus();
          if (nextMode === "user" && state.searchKeyword.trim() && typeof triggerListRemoteSearch === "function") {
            triggerListRemoteSearch(state.searchKeyword, "user");
          }
        });
      });
    }

    let searchTimer = null;
    const feedSearchInput = shell.querySelector("#nsc-feed-search");
    const feedSearchClearBtn = shell.querySelector("#nsc-feed-search-clear");
    if (feedSearchInput) {
      if (typeof bindListSearchHistory === "function") bindListSearchHistory(feedSearchInput);
      feedSearchInput.addEventListener("input", (e) => {
        if (feedSearchClearBtn) {
          feedSearchClearBtn.classList.toggle("is-visible", Boolean(feedSearchInput.value));
        }
        const rawVal = e.target.value;
        clearTimeout(searchTimer);
        if (e.isComposing) return;
        if (typeof invalidateListSearchSession === "function") invalidateListSearchSession(rawVal);
        searchTimer = setTimeout(() => {
          if (typeof applyListSearchInput === "function") applyListSearchInput(rawVal);
        }, 140);
      });
      feedSearchInput._nscCancelDebounce = () => clearTimeout(searchTimer);
      feedSearchInput.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        if (e.key === "Escape") {
          const histBar = document.getElementById("nsc-search-history-bar");
          const histOpen = Boolean(histBar && histBar.classList.contains("is-open"));
          if (!histOpen && (feedSearchInput.value || state.searchSession?.active)) {
            e.preventDefault();
            e.stopPropagation();
            feedSearchInput.value = "";
            if (feedSearchClearBtn) feedSearchClearBtn.classList.remove("is-visible");
            clearTimeout(searchTimer);
            if (typeof applyListSearchInput === "function") applyListSearchInput("");
          }
          return;
        }
        if (e.key !== "Enter") return;
        e.preventDefault();
        clearTimeout(searchTimer);
        const q = feedSearchInput.value.trim();
        if (q && typeof triggerListRemoteSearch === "function" &&
            typeof isMessageChannelId === "function" && !isMessageChannelId(state.activeChannel)) {
          triggerListRemoteSearch(q, state.listSearchMode);
        } else if (typeof applyListSearchInput === "function") {
          applyListSearchInput(q);
        }
      });
    }
    if (feedSearchClearBtn && feedSearchInput) {
      feedSearchClearBtn.addEventListener("click", () => {
        feedSearchInput.value = "";
        feedSearchClearBtn.classList.remove("is-visible");
        clearTimeout(searchTimer);
        if (typeof applyListSearchInput === "function") applyListSearchInput("");
        const histBar = document.getElementById("nsc-search-history-bar");
        if (histBar) histBar.dataset.suppressFocusOpen = "1";
        feedSearchInput.focus({ preventScroll: true });
      });
    }

    renderRightTabs();

    const rightModeSwitch = shell.querySelector("#nsc-right-mode-switch");
    const syncRightPanelModeUi = () => {
      const mode = state.rightPanelMode || "social";
      if (rightModeSwitch) {
        rightModeSwitch.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.rmode === mode);
        });
      }
      const tabsEl = shell.querySelector("#nsc-right-tabs");
      if (tabsEl) {
        tabsEl.style.display = mode === "social" ? "" : "none";
      }
    };
    if (rightModeSwitch) {
      rightModeSwitch.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
        b.addEventListener("click", () => {
          const nextMode = b.dataset.rmode || "social";
          if (state.rightPanelMode === nextMode) return;
          state.rightPanelMode = nextMode;
          if (typeof safeSetLs === "function") safeSetLs(LS.RIGHT_PANEL_MODE, nextMode);
          else try { localStorage.setItem(LS.RIGHT_PANEL_MODE, nextMode); } catch (_) {}
          syncRightPanelModeUi();
          if (typeof renderRightBody === "function") renderRightBody();
        });
      });
      syncRightPanelModeUi();
    }
    if (typeof syncPluginAvailabilityToUi === "function") syncPluginAvailabilityToUi();

    const chatTitleEl = shell.querySelector("#nsc-chat-title");
    const chatCopyTip = shell.querySelector("#nsc-chat-copy-tip");
    let chatCopyTimer = 0;
    if (chatTitleEl) {
      chatTitleEl.addEventListener("click", async () => {
        if (state.activePmPeer || (shell._nscIsNarrow?.() && !chatTitleEl.classList.contains("is-copyable"))) return;
        const pid = state.currentPostId || (isPostPath(location.pathname) ? getPostIdFromPath(location.pathname) : null);
        if (!pid) return;
        const postUrl = `${location.origin}/post-${pid}-1`;
        const ok = await copyTextToClipboard(postUrl);
        if (ok && chatCopyTip) {
          chatCopyTip.classList.add("is-show");
          clearTimeout(chatCopyTimer);
          chatCopyTimer = setTimeout(() => chatCopyTip.classList.remove("is-show"), 1500);
        }
      });
    }

    const topicScroll = shell.querySelector("#nsc-topic-scroll");
    topicScroll._nscVScrollFallbackBound = true;
    let topicScrollRaf = 0;
    topicScroll.addEventListener("scroll", () => {
      if (topicScrollRaf) return;
      topicScrollRaf = requestAnimationFrame(() => {
        topicScrollRaf = 0;
        if (typeof syncTopicVirtualListOnScroll === "function") syncTopicVirtualListOnScroll(topicScroll);
        if (topicScroll.scrollHeight - topicScroll.scrollTop - topicScroll.clientHeight < 240) {
          tryAutoLoadNextTopicPage();
        }
      });
    }, { passive: true });

    const msgsEl = shell.querySelector("#nsc-chat-messages");
    let chatScrollRaf = 0;
    let lastChatScrollTop = -1;
    let lastChatScrollPid = "";
    msgsEl.addEventListener("scroll", () => {
      if (state.activePmPeer || !state.currentRoom) return;
      if (chatScrollRaf) return;
      chatScrollRaf = requestAnimationFrame(() => {
        chatScrollRaf = 0;
        const room = state.currentRoom;
        if (state.activePmPeer || !room) return;
        const pid = String(room.pid || "");
        if (pid !== lastChatScrollPid) {
          lastChatScrollPid = pid;
          lastChatScrollTop = -1;
        }
        // Single layout read pass before any DOM writes (prevents forced synchronous layout)
        const curTop = msgsEl.scrollTop;
        const curH = msgsEl.scrollHeight;
        const viewH = msgsEl.clientHeight;
        const distBottom = curH - curTop - viewH;
        const scrollingUp = lastChatScrollTop >= 0 && curTop < lastChatScrollTop - 1;
        const scrollingDown = lastChatScrollTop >= 0 && curTop > lastChatScrollTop + 1;
        lastChatScrollTop = curTop;

        if (typeof syncActivePageFromScroll === "function") {
          syncActivePageFromScroll({ scrollTop: curTop, scrollHeight: curH, clientHeight: viewH });
        }
        if (Date.now() < (state._suppressWaterfallUntil || 0)) return;

        const hasPrevPrefetch = typeof hasPrefetchedPostPage === "function" && hasPrefetchedPostPage(room, "prev");
        const hasNextPrefetch = typeof hasPrefetchedPostPage === "function" && hasPrefetchedPostPage(room, "next");
        const prevThreshold = hasPrevPrefetch ? 320 : 220;
        const nextThreshold = hasNextPrefetch
          ? Math.max(520, Math.round(viewH * 0.75))
          : Math.max(420, Math.round(viewH * 0.55));

        if (scrollingUp) {
          if (curTop < prevThreshold) {
            tryAutoLoadPrevPage();
          } else if (curTop < Math.max(700, viewH) && typeof scheduleAdjacentPagePrefetch === "function") {
            scheduleAdjacentPagePrefetch(room, "prev", { immediate: true });
          }
        }
        if (distBottom < nextThreshold) {
          tryAutoLoadNextPage();
        } else if (scrollingDown && distBottom < Math.max(900, Math.round(viewH * 1.25)) && typeof scheduleAdjacentPagePrefetch === "function") {
          scheduleAdjacentPagePrefetch(room, "next", { immediate: true });
        }
      });
    }, { passive: true });
    msgsEl.addEventListener("wheel", (e) => {
      if (typeof clearActiveJumpTarget === "function") clearActiveJumpTarget();
      if (state.activePmPeer || !state.currentRoom) return;
      if (Date.now() < (state._suppressWaterfallUntil || 0)) return;
      if (e.deltaY < 0 && msgsEl.scrollTop <= 2) {
        tryAutoLoadPrevPage();
      }
    }, { passive: true });
    msgsEl.addEventListener("touchstart", () => {
      if (typeof clearActiveJumpTarget === "function") clearActiveJumpTarget();
    }, { passive: true });
    msgsEl.addEventListener("pointerdown", () => {
      if (typeof clearActiveJumpTarget === "function") clearActiveJumpTarget();
    }, { passive: true });

    let _hoveredFloorId = "";
    const clearFloorRefHover = () => {
      if (!_hoveredFloorId) return;
      msgsEl.querySelectorAll(".is-floor-hover").forEach((el) => el.classList.remove("is-floor-hover"));
      _hoveredFloorId = "";
    };
    msgsEl.addEventListener("mouseover", (e) => {
      const ref = e.target && e.target.closest ? e.target.closest("a.nsc-floor-ref[data-floor-target]") : null;
      const tag = !ref && e.target && e.target.closest ? e.target.closest(".nsc-floor-tag[data-floor-tag]") : null;
      const fid = ref ? ref.dataset.floorTarget : (tag ? tag.dataset.floorTag : "");
      if (!fid) {
        clearFloorRefHover();
        return;
      }
      if (fid === _hoveredFloorId) return;
      clearFloorRefHover();
      _hoveredFloorId = fid;
      const floorNode = document.getElementById(`nsc-floor-${fid}`);
      if (floorNode) floorNode.classList.add("is-floor-hover");
      msgsEl.querySelectorAll(`.nsc-floor-tag[data-floor-tag="${CSS.escape(fid)}"], a.nsc-floor-ref[data-floor-target="${CSS.escape(fid)}"]`).forEach((el) => {
        el.classList.add("is-floor-hover");
      });
    });
    msgsEl.addEventListener("mouseleave", clearFloorRefHover);
    msgsEl.addEventListener("click", handleChatMessageLinkClick);

    shell.querySelectorAll("#nsc-theme-seg .nsc-theme-btn").forEach((b) => {
      b.addEventListener("click", () => applyThemeMode(b.dataset.theme, { disableCustom: true }));
    });
    if ((state.themeMode && state.themeMode !== "auto") || (state.uiPresets && state.uiPresets.customTheme && state.uiPresets.customTheme.enabled)) {
      applyThemeMode(state.themeMode || "auto");
    } else {
      syncThemeButtons();
    }
    applyPaneSkinsToDom();
    applyChatPrefsToDom();
    if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();

    const updBtn = shell.querySelector("#nsc-update-btn");
    if (updBtn) {
      updBtn.addEventListener("click", () => {
        if (state.updateInfo.hasUpdate) {
          openSeekChatUpdateInstall();
        } else {
          checkSeekChatUpdate(true);
        }
      });
      renderUpdateButton();
    }

    renderLeftNav();
    if (typeof syncListSearchHeaderUi === "function") syncListSearchHeaderUi();
  }
