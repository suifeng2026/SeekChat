  function updateTopicListSelection(postId) {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    if (!scrollEl) return;
    const pid = String(postId || "");
    const applySelectedRow = (row) => {
      if (!row) return;
      row.classList.add("is-selected", "is-read");
      const dot = typeof row.querySelector === "function" ? row.querySelector(".nsc-badge-dot, .nsc-badge-delta") : null;
      if (dot && typeof dot.replaceWith === "function") {
        const readSpan = document.createElement("span");
        readSpan.className = "nsc-badge-read";
        readSpan.textContent = "已读";
        dot.replaceWith(readSpan);
      }
    };
    if (typeof scrollEl.querySelectorAll === "function") {
      if (state.activeChannel === "pm") {
        const activeUid = String(state.activePmPeer?.uid || pid || "");
        for (const row of scrollEl.querySelectorAll(".nsc-topic-item")) {
          const rUid = row.dataset?.pmUid || "";
          row.classList?.toggle?.("is-selected", Boolean(activeUid && rUid === activeUid));
        }
        return;
      }
      if (state.activeChannel === "at-me" || state.activeChannel === "reply-me" || state.activeChannel === "sys-notice") {
        const selKey = String(state.selectedNotifKey || "");
        const notifRows = scrollEl.querySelectorAll(".nsc-topic-item, .nsc-sn-card");
        for (const row of notifRows) {
          const rk = row.dataset?.rowKey || "";
          if (selKey && rk) {
            row.classList.toggle("is-selected", rk === selKey);
          } else if (pid && row.dataset?.postId) {
            row.classList.toggle("is-selected", row.dataset.postId === pid);
          }
        }
        return;
      }
      const prevSelected = scrollEl.querySelectorAll(".nsc-topic-item.is-selected");
      let matched = false;
      for (const row of prevSelected) {
        const rpid = row.dataset?.postId || "";
        if (pid && rpid === pid) {
          matched = true;
          applySelectedRow(row);
        } else {
          row.classList.remove("is-selected");
        }
      }
      if (!pid || matched) return;
      let target = null;
      if (typeof scrollEl.querySelector === "function") {
        const safePid = pid.replace(/["\\]/g, "");
        try { target = scrollEl.querySelector(`.nsc-topic-item[data-post-id="${safePid}"]`); } catch (_) { target = null; }
      }
      if (target) {
        applySelectedRow(target);
        return;
      }
      // Fallback for minimal DOM mocks lacking attribute selector support
      for (const row of scrollEl.querySelectorAll(".nsc-topic-item")) {
        const rpid = row.dataset?.postId || "";
        const isSel = Boolean(pid && rpid === pid);
        row.classList.toggle("is-selected", isSel);
        if (isSel) applySelectedRow(row);
      }
    }
  }

  const _ruleScanLock = typeof createActionLock === "function" ? createActionLock() : null;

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
      btnLatest.className = "nsc-mini-btn" + (isLatestRefreshing ? " is-active is-spinning" : "");
      btnLatest.title = "刷新通知";
      btnLatest.innerHTML = `<span class="nsc-btn-ico">${ICONS.refresh}</span><span>最新</span>`;
      btnLatest.dataset.toolbarAction = "latest";
      btnLatest.addEventListener("click", () => {
        const wasReadOnly = Boolean(state.notifFilterReadOnly);
        state.notifFilterReadOnly = false;
        if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors(kind);
        state._latestBtnRefreshing = kind;
        renderListToolbar();
        if (wasReadOnly || (state.notifData[kind]?.items?.length > 0)) {
          renderTopicList({ force: true });
        }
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
        if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors(kind);
        renderListToolbar();
        renderTopicList({ force: true });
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
      const extracted = typeof extractPostTitleAndRank === "function"
        ? extractPostTitleAndRank(li, titleLink, null)
        : { title: titleLink.textContent.trim(), rank: 0 };
      const title = extracted.title || titleLink.textContent.trim();
      const rank = extracted.rank || 0;
      if (typeof reconcileReadMapRank === "function") reconcileReadMapRank(postId, rank);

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

      const parseNumText = (txt) => {
        const nm = String(txt || "").match(/(\d[\d,]*)/);
        if (!nm) return NaN;
        const n = Number(nm[1].replace(/,/g, ""));
        return Number.isFinite(n) && n >= 0 ? n : NaN;
      };
      let replies = 0;
      let views = 0;
      let hasExplicitReplies = false;
      const infoEl = li.querySelector(".post-info") || li;
      const directCommentsEl = infoEl.querySelector(".info-comments-count, .comments-count");
      if (directCommentsEl) {
        const n = parseNumText(directCommentsEl.textContent);
        if (Number.isFinite(n)) {
          replies = n;
          hasExplicitReplies = true;
        }
      }
      const directViewsEl = infoEl.querySelector(".info-views-count, .views-count");
      if (directViewsEl) {
        const n = parseNumText(directViewsEl.textContent);
        if (Number.isFinite(n)) views = n;
      }
      let viewSpanEl = directViewsEl || null;
      if (!hasExplicitReplies) {
        const commentUse = infoEl.querySelector('use[href*="comment"], use[xlink\\:href*="comment"]');
        if (commentUse) {
          const sp = commentUse.closest("span, div, a");
          if (sp) {
            const n = parseNumText(sp.textContent);
            if (Number.isFinite(n)) {
              replies = n;
              hasExplicitReplies = true;
            }
          }
        }
      }
      if (views === 0) {
        const viewUse = infoEl.querySelector('use[href*="eye"], use[href*="preview"], use[xlink\\:href*="eye"]');
        if (viewUse) {
          const sp = viewUse.closest("span, div, a");
          if (sp) {
            viewSpanEl = sp;
            const n = parseNumText(sp.textContent);
            if (Number.isFinite(n)) views = n;
          }
        }
      }
      if (!hasExplicitReplies) {
        const nums = Array.from(infoEl.querySelectorAll("span"))
          .filter((s) => s !== viewSpanEl && !(viewSpanEl && viewSpanEl.contains(s)))
          .map((s) => s.textContent.trim().replace(/,/g, ""))
          .filter((t) => /^\d+$/.test(t));
        if (views === 0 && nums.length >= 2) {
          views = Number(nums[0]);
          replies = Number(nums[1]);
        } else if (nums.length >= 1) {
          replies = Number(nums[nums.length - 1]);
        }
      }

      items.push({
        postId,
        url: href,
        title,
        ...(rank > 0 ? { rank } : {}),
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
    if (!silent && state.activeChannel === channelId) {
      if (!reset && page > 1 && updateTopicWaterfallFooter(channelId)) {
        // In-place footer update avoids tearing down 500+ rows before page data arrives
      } else {
        renderTopicList();
      }
    }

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
      const allowBackgroundHistory = silent && channelId === "home" && state.activeChannel === "history";
      if (fetchSeq !== cur._fetchSeq || (ctrl && ctrl.signal.aborted) || (state.activeChannel !== channelId && !allowBackgroundHistory)) return;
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
      cur.fetchedAt = Date.now();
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
        } else if (silent && channelId === "home" && state.activeChannel === "history") {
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
    const safeTab = ["realtime", "daily", "weekly"].includes(tabType) ? tabType : "realtime";
    const cached = Object.prototype.hasOwnProperty.call(state.hotCache, safeTab) ? state.hotCache[safeTab] : null;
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
      const url = `${apiMap[safeTab]}?t=${Date.now()}`;
      const json = await fetchJsonWithTimeout(url, { timeoutMs: 8000, signal: guardTok.signal });
      if (_hotPostsGuard && !_hotPostsGuard.isCurrent(guardTok.seq)) return;
      if (json && Array.isArray(json.posts)) {
        const toValidId = (val) => {
          if (typeof validContentId === "function") return validContentId(val);
          return (typeof val === "number" || typeof val === "string") &&
            /^[1-9]\d*$/.test(String(val)) && Number.isSafeInteger(Number(val)) ? String(val) : "";
        };
        const items = [];
        for (const item of json.posts) {
          const p = (item && item.post) || item;
          if (!p || typeof p !== "object") continue;
          const postId = toValidId(p.id);
          if (!postId) continue;
          const authorUid = toValidId(p.author_id);
          items.push({
            postId,
            url: `/post-${postId}-1`,
            title: String(p.title || ""),
            author: String(p.author || "Seeker"),
            uid: authorUid,
            avatar: authorUid ? `/avatar/${authorUid}.png` : "",
            views: Number(p.views) || 0,
            replies: Number(p.comments) || 0,
            score: Math.floor(Number(item?.score) || 0),
          });
        }
        state.hotCache[safeTab] = { items, updatedAt: json.updated_at || Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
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
        state.hotCache[safeTab] = { items, updatedAt: Math.floor(Date.now() / 1000), fetchedAt: Date.now() };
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

  let _topicListResizeObs = null;

  function destroyTopicVirtualList(scrollEl = null) {
    const el = scrollEl || (typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-topic-scroll")
      : null);
    if (el && el._nscVList) {
      if (el._nscVList.model) el._nscVList.model.reset();
      if (el._nscVList.mounted) el._nscVList.mounted.clear();
      el._nscVList = null;
    }
    if (_topicListResizeObs) {
      try { _topicListResizeObs.disconnect(); } catch (_) {}
      _topicListResizeObs = null;
    }
  }

  function estimateTopicRowHeight(it, paneWidth = 280) {
    const title = String((it && it.title) || "");
    const availPx = Math.max(120, (Number(paneWidth) || 280) - 78);
    let visualPx = 0;
    for (let i = 0; i < title.length; i++) {
      visualPx += title.charCodeAt(i) > 255 ? 12.6 : 6.8;
    }
    return visualPx > availPx ? 72 : 54;
  }

  function canUseTopicVirtualList(scrollEl, count) {
    const threshold = typeof TOPIC_VIRTUAL_THRESHOLD === "number" ? TOPIC_VIRTUAL_THRESHOLD : 500;
    return Boolean(
      scrollEl &&
      count > threshold &&
      typeof createVirtualWindowModel === "function" &&
      typeof scrollEl.getBoundingClientRect === "function" &&
      typeof scrollEl.addEventListener === "function"
    );
  }

  function buildLatestRepliesIndex() {
    const idx = new Map();
    const ingest = (list, fromHtml = false) => {
      if (!Array.isArray(list)) return;
      for (const it of list) {
        if (!it || !it.postId) continue;
        const pid = String(it.postId);
        const replies = Number(it.replies) || 0;
        const rank = typeof normalizePostRank === "function" ? normalizePostRank(it.rank) : (Number(it.rank) || 0);
        const prev = idx.get(pid);
        if (!prev) {
          idx.set(pid, { replies, rank, rankKnown: fromHtml, timeText: it.timeText || "" });
        } else {
          if (replies > prev.replies) prev.replies = replies;
          if (fromHtml) {
            prev.rank = rank;
            prev.rankKnown = true;
          } else if (rank > 0 && !prev.rankKnown && !prev.rank) {
            prev.rank = rank;
          }
          if (it.timeText && !prev.timeText) prev.timeText = it.timeText;
        }
      }
    };
    for (const store of Object.values(state.channelData || {})) {
      if (store && Array.isArray(store.items)) ingest(store.items, true);
    }
    for (const hKey of ["realtime", "daily", "weekly"]) {
      const hc = state.hotCache && Object.prototype.hasOwnProperty.call(state.hotCache, hKey) ? state.hotCache[hKey] : null;
      if (hc && Array.isArray(hc.items)) ingest(hc.items, false);
    }
    return idx;
  }

  const _TOPIC_PREFIX_IDS = new Set(["nsc-topic-rules-panel"]);
  let _topicPointerGuardUntil = 0;
  let _topicPointerGuardTimer = 0;
  let _topicPendingRenderOpts = null;
  let _topicWinPointerBound = false;

  function clearTopicPointerGuard({ flush = false } = {}) {
    _topicPointerGuardUntil = 0;
    if (_topicPointerGuardTimer) {
      try { clearTimeout(_topicPointerGuardTimer); } catch (_) {}
      _topicPointerGuardTimer = 0;
    }
    const pending = _topicPendingRenderOpts;
    _topicPendingRenderOpts = null;
    if (flush && pending) {
      renderTopicList({ ...pending, force: true });
    }
  }

  function bindTopicScrollPointerGuard(scrollEl) {
    if (!scrollEl || scrollEl._nscPointerGuardBound || typeof scrollEl.addEventListener !== "function") return;
    scrollEl._nscPointerGuardBound = true;
    const scheduleRelease = () => {
      if (!_topicPointerGuardUntil && !_topicPendingRenderOpts) return;
      if (_topicPointerGuardTimer) {
        try { clearTimeout(_topicPointerGuardTimer); } catch (_) {}
        _topicPointerGuardTimer = 0;
      }
      if (typeof setTimeout === "function") {
        _topicPointerGuardTimer = setTimeout(() => {
          _topicPointerGuardTimer = 0;
          clearTopicPointerGuard({ flush: true });
        }, 0);
      } else {
        clearTopicPointerGuard({ flush: true });
      }
    };
    scrollEl.addEventListener("pointerdown", () => {
      _topicPointerGuardUntil = Date.now() + 350;
      if (_topicPointerGuardTimer) {
        try { clearTimeout(_topicPointerGuardTimer); } catch (_) {}
      }
      if (typeof setTimeout === "function") {
        _topicPointerGuardTimer = setTimeout(() => {
          _topicPointerGuardTimer = 0;
          clearTopicPointerGuard({ flush: true });
        }, 350);
      }
    }, { passive: true });
    scrollEl.addEventListener("pointerup", scheduleRelease, { passive: true });
    scrollEl.addEventListener("pointercancel", scheduleRelease, { passive: true });
    if (!_topicWinPointerBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
      _topicWinPointerBound = true;
      window.addEventListener("pointerup", scheduleRelease, { passive: true });
      window.addEventListener("pointercancel", scheduleRelease, { passive: true });
    }
  }

  function reconcileKeyedRows(container, items, getKey, createRow, patchRow, opts = {}) {
    if (!container || !Array.isArray(items)) return [];
    const scope = String(opts.scope || "");
    const keepPrefixIds = opts.keepPrefixIds instanceof Set ? opts.keepPrefixIds : null;
    const isRowNode = (node) => Boolean(node && node._nscReconcileKey !== undefined);
    const hasChildrenList = Array.isArray(container.children) || (container.children && typeof container.children.length === "number");
    const canInsertBefore = typeof container.insertBefore === "function";

    if (!hasChildrenList) {
      container.innerHTML = "";
      const built = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const key = String(getKey(it, i));
        const node = createRow(it, i, key);
        if (node) {
          node._nscReconcileKey = key;
          node._nscReconcileScope = scope;
          if (node.dataset && !node.dataset.rowKey) node.dataset.rowKey = key;
          container.appendChild(node);
          built.push(node);
        }
      }
      return built;
    }

    const existingChildren = Array.from(container.children);
    const existingRows = existingChildren.filter((el) => isRowNode(el) && el._nscReconcileScope === scope);
    const canReuse = existingRows.length > 0 && container._nscReconcileScope === scope;

    if (canReuse && existingRows.length === items.length) {
      let exactMatch = true;
      for (let i = 0; i < items.length; i++) {
        if (existingRows[i]._nscReconcileKey !== String(getKey(items[i], i))) {
          exactMatch = false;
          break;
        }
      }
      if (exactMatch) {
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const key = existingRows[i]._nscReconcileKey;
          if (typeof patchRow === "function") patchRow(existingRows[i], it, i, key);
        }
        for (const el of Array.from(container.children)) {
          if (isRowNode(el)) continue;
          if (keepPrefixIds && el && el.id && keepPrefixIds.has(el.id)) continue;
          if (typeof el.remove === "function") el.remove();
          else if (typeof container.removeChild === "function") container.removeChild(el);
        }
        return existingRows;
      }
    }

    if (!canReuse || !canInsertBefore) {
      const preservedPrefixes = [];
      if (keepPrefixIds) {
        for (const el of existingChildren) {
          if (el && el.id && keepPrefixIds.has(el.id)) preservedPrefixes.push(el);
        }
      }
      container.innerHTML = "";
      for (const pre of preservedPrefixes) container.appendChild(pre);
      container._nscReconcileScope = scope;
      const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const host = frag || container;
      const built = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const key = String(getKey(it, i));
        const node = createRow(it, i, key);
        if (node) {
          node._nscReconcileKey = key;
          node._nscReconcileScope = scope;
          if (node.dataset && !node.dataset.rowKey) node.dataset.rowKey = key;
          host.appendChild(node);
          built.push(node);
        }
      }
      if (frag) container.appendChild(frag);
      return built;
    }

    const oldByKey = new Map();
    for (const el of existingChildren) {
      if (isRowNode(el) && el._nscReconcileScope === scope) {
        const k = el._nscReconcileKey;
        if (!oldByKey.has(k)) {
          oldByKey.set(k, el);
        } else if (typeof el.remove === "function") {
          el.remove();
        } else if (typeof container.removeChild === "function") {
          container.removeChild(el);
        }
      } else if (keepPrefixIds && el && el.id && keepPrefixIds.has(el.id)) {
        // Keep preserved prefix nodes in place
      } else if (typeof el.remove === "function") {
        el.remove();
      } else if (typeof container.removeChild === "function") {
        container.removeChild(el);
      }
    }

    const nextNodes = [];
    const usedKeys = new Set();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const key = String(getKey(it, i));
      let node = oldByKey.get(key);
      if (node && !usedKeys.has(key)) {
        usedKeys.add(key);
        oldByKey.delete(key);
        if (typeof patchRow === "function") patchRow(node, it, i, key);
      } else {
        usedKeys.add(key);
        node = createRow(it, i, key);
        if (node) {
          node._nscReconcileKey = key;
          node._nscReconcileScope = scope;
          if (node.dataset && !node.dataset.rowKey) node.dataset.rowKey = key;
        }
      }
      if (node) nextNodes.push(node);
    }

    for (const stale of oldByKey.values()) {
      if (typeof stale.remove === "function") stale.remove();
      else if (typeof container.removeChild === "function") container.removeChild(stale);
    }

    const isNativeDom = typeof Node !== "undefined" && container instanceof Node;
    let prefixCount = 0;
    while (
      prefixCount < container.children.length &&
      keepPrefixIds &&
      container.children[prefixCount]?.id &&
      keepPrefixIds.has(container.children[prefixCount].id)
    ) {
      prefixCount++;
    }
    for (let i = 0; i < nextNodes.length; i++) {
      const desired = nextNodes[i];
      const curAtSlot = container.children[prefixCount + i] || null;
      if (curAtSlot !== desired) {
        if (!isNativeDom && desired.parentNode === container && typeof desired.remove === "function") {
          desired.remove();
        }
        const ref = container.children[prefixCount + i] || null;
        if (ref) container.insertBefore(desired, ref);
        else container.appendChild(desired);
      }
    }
    container._nscReconcileScope = scope;
    return nextNodes;
  }

  function buildTopicBadgeSpec(it, rs, isHistoryChannel, isBoardReadView) {
    if (isHistoryChannel || isBoardReadView) {
      const rel = formatRelativeFromMs(it.ts);
      const deltaHtml = rs.delta > 0
        ? `<span class="nsc-badge-delta" title="有 ${escHtml(String(rs.delta))} 条新回复">+${escHtml(String(rs.delta))}</span>`
        : "";
      return {
        sig: `h:${rs.delta}:${rel}`,
        html: `<span class="nsc-topic-badges">${deltaHtml}<span class="nsc-badge-read">${escHtml(rel)}</span></span>`,
      };
    }
    if (rs.status === "unread") {
      return { sig: "u", html: `<span class="nsc-badge-dot" title="未读"></span>` };
    }
    if (rs.status === "updated") {
      return { sig: `d:${rs.delta}`, html: `<span class="nsc-badge-delta" title="有 ${escHtml(String(rs.delta))} 条新回复">+${escHtml(String(rs.delta))}</span>` };
    }
    return { sig: "r", html: `<span class="nsc-badge-read">已读</span>` };
  }

  function createTopicRowElement(it, ctx) {
    const { isHistoryChannel, isBoardReadView, kw, terms, bindClick = true, vidx = -1 } = ctx;
    const rs = getReadStatus(it.postId, it.replies);
    const row = document.createElement("div");
    if (row.dataset) {
      row.dataset.postId = it.postId;
      row.dataset.rowKey = `topic:${it.postId}`;
      if (vidx >= 0) row.dataset.vidx = String(vidx);
    }
    row._nscTopicItem = it;
    row.className =
      "nsc-topic-item" +
      (rs.status === "read" && !isHistoryChannel && !isBoardReadView ? " is-read" : "") +
      (state.currentPostId === it.postId ? " is-selected" : "");

    const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
    const avatarHtml = safeAv
      ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />`
      : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`;

    const badgeSpec = buildTopicBadgeSpec(it, rs, isHistoryChannel, isBoardReadView);
    const rightMetaText = `回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}`;
    const rankBadgeHtml = typeof renderPostRankBadgeHtml === "function"
      ? renderPostRankBadgeHtml(it.rank, { compact: true })
      : "";

    row.innerHTML = `
      ${avatarHtml}
      <div class="nsc-topic-body">
        <div class="nsc-topic-top">
          <div class="nsc-topic-title"></div>
          ${badgeSpec.html}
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
      titleNode.innerHTML = `${highlightSearchMatch(it.title, terms)}${rankBadgeHtml}`;
      metaAuthorNode.innerHTML = `${highlightSearchMatch(it.author || "Seeker", terms)}${it.category ? " · " + escHtml(it.category) : ""}`;
    } else {
      if (rankBadgeHtml) titleNode.innerHTML = `${escHtml(it.title)}${rankBadgeHtml}`;
      else titleNode.textContent = it.title;
      metaAuthorNode.textContent = `${it.author || "Seeker"}${it.category ? " · " + it.category : ""}`;
    }
    row._nscTitleSig = `${it.title || ""}|${it.rank || 0}|${kw || ""}`;
    row._nscAuthorSig = `${it.author || "Seeker"}|${it.category || ""}|${kw || ""}`;
    row._nscBadgeSig = badgeSpec.sig;
    row._nscAvatarSig = safeAv;
    if (bindClick) row.addEventListener("click", () => openPostInChat(row._nscTopicItem || it));
    return row;
  }

  function patchTopicRowElement(row, it, ctx) {
    const { isHistoryChannel, isBoardReadView, kw, terms, vidx = -1 } = ctx;
    const rs = getReadStatus(it.postId, it.replies);
    row._nscTopicItem = it;
    if (row.dataset) {
      row.dataset.postId = it.postId;
      if (vidx >= 0) row.dataset.vidx = String(vidx);
    }
    row.classList?.toggle?.("is-read", rs.status === "read" && !isHistoryChannel && !isBoardReadView);
    row.classList?.toggle?.("is-selected", state.currentPostId === it.postId);

    const titleSig = `${it.title || ""}|${it.rank || 0}|${kw || ""}`;
    if (row._nscTitleSig !== titleSig) {
      row._nscTitleSig = titleSig;
      const titleNode = row.querySelector?.(".nsc-topic-title");
      if (titleNode) {
        const rankBadgeHtml = typeof renderPostRankBadgeHtml === "function"
          ? renderPostRankBadgeHtml(it.rank, { compact: true })
          : "";
        if (kw && typeof highlightSearchMatch === "function") {
          titleNode.innerHTML = `${highlightSearchMatch(it.title, terms)}${rankBadgeHtml}`;
        } else if (rankBadgeHtml) {
          titleNode.innerHTML = `${escHtml(it.title)}${rankBadgeHtml}`;
        } else {
          titleNode.textContent = it.title;
        }
      }
    }

    const authorSig = `${it.author || "Seeker"}|${it.category || ""}|${kw || ""}`;
    if (row._nscAuthorSig !== authorSig) {
      row._nscAuthorSig = authorSig;
      const metaAuthorNode = row.querySelector?.(".nsc-topic-meta span:first-child");
      if (metaAuthorNode) {
        if (kw && typeof highlightSearchMatch === "function") {
          metaAuthorNode.innerHTML = `${highlightSearchMatch(it.author || "Seeker", terms)}${it.category ? " · " + escHtml(it.category) : ""}`;
        } else {
          metaAuthorNode.textContent = `${it.author || "Seeker"}${it.category ? " · " + it.category : ""}`;
        }
      }
    }

    const rightMetaText = `回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}`;
    const rightMetaEl = row.querySelector?.(".nsc-topic-meta span:last-child");
    if (rightMetaEl && rightMetaEl.textContent !== rightMetaText) {
      rightMetaEl.textContent = rightMetaText;
    }

    const badgeSpec = buildTopicBadgeSpec(it, rs, isHistoryChannel, isBoardReadView);
    if (row._nscBadgeSig !== badgeSpec.sig) {
      row._nscBadgeSig = badgeSpec.sig;
      const topEl = row.querySelector?.(".nsc-topic-top");
      const oldBadge = topEl?.querySelector?.(".nsc-topic-badges, .nsc-badge-dot, .nsc-badge-delta, .nsc-badge-read");
      if (oldBadge && typeof oldBadge.outerHTML === "string") {
        oldBadge.outerHTML = badgeSpec.html;
      }
    }

    const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
    if (safeAv && row._nscAvatarSig !== safeAv) {
      row._nscAvatarSig = safeAv;
      const imgEl = row.querySelector?.("img.nsc-topic-avatar");
      if (imgEl) imgEl.src = safeAv;
    }
  }

  function createPostSearchRowElement(it, ctx) {
    const { sess, terms, bindClick = true, vidx = -1 } = ctx;
    const rs = getReadStatus(it.postId, it.replies);
    const row = document.createElement("div");
    if (row.dataset) {
      row.dataset.postId = it.postId;
      if (vidx >= 0) row.dataset.vidx = String(vidx);
    }
    row.className = "nsc-topic-item" + (rs.status === "read" ? " is-read" : "") + (state.currentPostId === it.postId ? " is-selected" : "");
    const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
    const avatarHtml = safeAv
      ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />`
      : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`;
    const srcBadge = it._source === "remote"
      ? `<span class="nsc-search-source-badge">${escHtml(it.category || (sess.scope === "all" ? "全站" : "分区"))}</span>`
      : `<span class="nsc-search-source-badge is-local">本地</span>`;
    const deltaBadge = rs.delta > 0
      ? `<span class="nsc-badge-delta" title="有 ${escHtml(String(rs.delta))} 条新回复">+${escHtml(String(rs.delta))}</span>`
      : "";
    const rankBadgeHtml = typeof renderPostRankBadgeHtml === "function"
      ? renderPostRankBadgeHtml(it.rank, { compact: true })
      : "";
    const titleHtml = typeof highlightSearchMatch === "function" ? highlightSearchMatch(it.title, terms) : escHtml(it.title);
    const authorHtml = typeof highlightSearchMatch === "function" ? highlightSearchMatch(it.author || "Seeker", terms) : escHtml(it.author || "Seeker");
    row.innerHTML = `
      ${avatarHtml}
      <div class="nsc-topic-body">
        <div class="nsc-topic-top">
          <div class="nsc-topic-title">${titleHtml}${rankBadgeHtml}</div>
          <span class="nsc-topic-badges">${deltaBadge}${srcBadge}</span>
        </div>
        <div class="nsc-topic-meta">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;">${authorHtml}${it.category ? " · " + escHtml(it.category) : ""}</span>
          <span>${escHtml(`回复 ${it.replies || 0}${it.timeText ? " · " + it.timeText : ""}`)}</span>
        </div>
      </div>
    `;
    if (bindClick) row.addEventListener("click", () => openPostInChat(it));
    return row;
  }

  function syncTopicVirtualListOnScroll(targetEl = null) {
    const scrollEl = targetEl || (typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-topic-scroll")
      : null);
    const v = scrollEl && scrollEl._nscVList;
    if (!v || !v.hostEl || !v.itemsEl || !v.model) return;
    if (v.hostEl.isConnected === false) return;

    const hostOffsetTop = Number(v.hostEl.offsetTop) || 0;
    const rawScrollTop = Number(scrollEl.scrollTop) || 0;
    const localScrollTop = Math.max(0, rawScrollTop - hostOffsetTop);
    const clientH = Number(scrollEl.clientHeight) || 0;
    const viewportH = clientH > 0 ? clientH : (typeof window !== "undefined" && Number(window.innerHeight) > 0 ? Number(window.innerHeight) : 720);
    const range = v.model.getRange(localScrollTop, viewportH);
    const items = v.model.getItems();
    const { start, end, firstVisible } = range;

    // Remove exited rows
    for (const [idx, node] of Array.from(v.mounted.entries())) {
      if (idx < start || idx > end) {
        if (typeof node.remove === "function") node.remove();
        else if (node.parentNode && typeof node.parentNode.removeChild === "function") node.parentNode.removeChild(node);
        v.mounted.delete(idx);
      }
    }

    // Mount missing rows in strict ascending order, keeping existing rows untouched
    const renderItems = [];
    for (let i = start; i <= end; i++) {
      let row = v.mounted.get(i);
      if (!row) {
        row = v.renderRow(items[i], i);
        v.mounted.set(i, row);
      }
      renderItems.push({ idx: i, row });
    }

    if (typeof v.itemsEl.insertBefore === "function") {
      let cursor = v.itemsEl.firstChild || null;
      for (let k = 0; k < renderItems.length; k++) {
        const node = renderItems[k].row;
        if (node === cursor) {
          cursor = cursor.nextSibling || null;
        } else {
          v.itemsEl.insertBefore(node, cursor);
        }
      }
    } else {
      const frag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const target = frag || v.itemsEl;
      v.itemsEl.innerHTML = "";
      for (let k = 0; k < renderItems.length; k++) target.appendChild(renderItems[k].row);
      if (frag) v.itemsEl.appendChild(frag);
    }

    // Batched post-mount height measurement only when visibly laid out
    const curW = Number(scrollEl.clientWidth || scrollEl.offsetWidth) || 0;
    if (clientH > 0 && curW > 0) {
      let deltaAbove = 0;
      let anyChanged = false;
      for (let k = 0; k < renderItems.length; k++) {
        const { idx, row } = renderItems[k];
        if (v.model.isMeasured(idx)) continue;
        let measuredH = Number(row.offsetHeight) || 0;
        if (measuredH <= 0 && typeof row.getBoundingClientRect === "function") {
          measuredH = Number(row.getBoundingClientRect()?.height) || 0;
        }
        if (measuredH > 0) {
          const d = v.model.recordHeight(idx, Math.round(measuredH) + 2);
          if (d !== 0) {
            anyChanged = true;
            if (idx < firstVisible) deltaAbove += d;
          }
        }
      }
      if (anyChanged && deltaAbove !== 0 && rawScrollTop > 0) {
        scrollEl.scrollTop = Math.max(0, rawScrollTop + deltaAbove);
      }
    }

    const finalTop = v.model.getOffset(start);
    const finalTotal = v.model.getTotalHeight();
    const endBottom = end >= start ? v.model.getOffset(end + 1) : finalTop;
    const finalBottom = Math.max(0, finalTotal - endBottom);
    if (v.topSpacer && v.topSpacer.style) v.topSpacer.style.height = `${Math.round(finalTop)}px`;
    if (v.bottomSpacer && v.bottomSpacer.style) v.bottomSpacer.style.height = `${Math.round(finalBottom)}px`;
  }

  function ensureTopicVirtualObservers(scrollEl) {
    if (!scrollEl._nscVScrollFallbackBound && typeof scrollEl.addEventListener === "function") {
      scrollEl._nscVScrollFallbackBound = true;
      let fallbackRaf = 0;
      scrollEl.addEventListener("scroll", () => {
        if (!scrollEl._nscVList) return;
        if (typeof requestAnimationFrame === "function") {
          if (fallbackRaf) return;
          fallbackRaf = requestAnimationFrame(() => {
            fallbackRaf = 0;
            syncTopicVirtualListOnScroll(scrollEl);
          });
        } else {
          syncTopicVirtualListOnScroll(scrollEl);
        }
      }, { passive: true });
    }
    if (!_topicListResizeObs && typeof ResizeObserver === "function") {
      _topicListResizeObs = new ResizeObserver(() => {
        const v = scrollEl._nscVList;
        if (!v || !v.model) return;
        const w = Number(scrollEl.clientWidth || scrollEl.offsetWidth) || 0;
        const h = Number(scrollEl.clientHeight) || 0;
        if (w > 0 && Math.abs(w - v.lastWidth) > 4) {
          v.lastWidth = w;
          v.model.invalidateHeights((it) => estimateTopicRowHeight(it, w));
          syncTopicVirtualListOnScroll(scrollEl);
        } else if (h > 0 && v.lastHeight === 0) {
          v.lastHeight = h;
          syncTopicVirtualListOnScroll(scrollEl);
        } else {
          v.lastHeight = h;
        }
      });
      try { _topicListResizeObs.observe(scrollEl); } catch (_) {}
    }
  }

  function tryAppendTopicVirtualList(scrollEl, sessionKey, nextItems, renderRow) {
    const v = scrollEl && scrollEl._nscVList;
    if (!v || v.sessionKey !== sessionKey || !v.hostEl || v.hostEl.isConnected === false) return false;
    const curItems = v.model.getItems();
    const oldLen = curItems.length;
    if (nextItems.length < oldLen || oldLen === 0) return false;
    const checkIndices = [0, Math.floor(oldLen / 2), oldLen - 1];
    for (const ci of checkIndices) {
      if (String(curItems[ci]?.postId || "") !== String(nextItems[ci]?.postId || "")) return false;
      if (Number(curItems[ci]?.replies || 0) !== Number(nextItems[ci]?.replies || 0)) return false;
      if (Number(curItems[ci]?.rank || 0) !== Number(nextItems[ci]?.rank || 0)) return false;
    }
    if (nextItems.length === oldLen) {
      for (let i = 0; i < oldLen; i++) {
        if (Number(curItems[i]?.replies || 0) !== Number(nextItems[i]?.replies || 0)) return false;
      }
    }
    v.renderRow = renderRow;
    if (nextItems.length > oldLen) {
      const paneW = Number(scrollEl.clientWidth || scrollEl.offsetWidth) || 280;
      const slice = nextItems.slice(oldLen);
      v.model.appendItems(slice, (it, idx) => String(it?.postId || idx), (it) => estimateTopicRowHeight(it, paneW));
    }
    syncTopicVirtualListOnScroll(scrollEl);
    return true;
  }

  function mountTopicVirtualList(scrollEl, { sessionKey, items, renderRow }) {
    destroyTopicVirtualList(scrollEl);
    const paneW = Number(scrollEl.clientWidth || scrollEl.offsetWidth) || 280;
    const model = createVirtualWindowModel({
      estimateHeight: typeof TOPIC_VIRTUAL_ESTIMATE_PX === "number" ? TOPIC_VIRTUAL_ESTIMATE_PX : 66,
      overscan: typeof TOPIC_VIRTUAL_OVERSCAN === "number" ? TOPIC_VIRTUAL_OVERSCAN : 10,
    });
    model.setItems(items, (it, idx) => String(it?.postId || idx), (it) => estimateTopicRowHeight(it, paneW));

    const hostEl = document.createElement("div");
    hostEl.className = "nsc-vlist-host";
    if (hostEl.dataset) hostEl.dataset.nscVlist = "1";

    const topSpacer = document.createElement("div");
    topSpacer.className = "nsc-vlist-spacer";
    topSpacer.setAttribute("aria-hidden", "true");

    const itemsEl = document.createElement("div");
    itemsEl.className = "nsc-vlist-items";

    const bottomSpacer = document.createElement("div");
    bottomSpacer.className = "nsc-vlist-spacer";
    bottomSpacer.setAttribute("aria-hidden", "true");

    itemsEl.addEventListener("click", (e) => {
      const row = e.target && typeof e.target.closest === "function" ? e.target.closest(".nsc-topic-item") : null;
      if (!row || !row.dataset) return;
      const idx = Number(row.dataset.vidx);
      const list = model.getItems();
      if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
        openPostInChat(list[idx]);
      }
    });

    hostEl.appendChild(topSpacer);
    hostEl.appendChild(itemsEl);
    hostEl.appendChild(bottomSpacer);
    scrollEl.appendChild(hostEl);

    scrollEl._nscVList = {
      sessionKey,
      model,
      hostEl,
      topSpacer,
      itemsEl,
      bottomSpacer,
      mounted: new Map(),
      renderRow,
      lastWidth: paneW,
      lastHeight: Number(scrollEl.clientHeight) || 0,
    };
    ensureTopicVirtualObservers(scrollEl);
    syncTopicVirtualListOnScroll(scrollEl);
  }

  function updateTopicWaterfallFooter(channelId = state.activeChannel, footer = null) {
    const el = footer || (typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-topic-wf-footer")
      : null);
    if (!el) return false;
    const chData = state.channelData[channelId];
    const page = (chData && chData.page) || 1;
    if (chData && chData.noMore) {
      el.textContent = "已加载全部帖子";
    } else if (chData && chData.loading) {
      el.textContent = `正在瀑布流加载第 ${page + 1} 页...`;
    } else {
      el.textContent = `下滑自动加载第 ${page + 1} 页`;
    }
    return true;
  }

  function renderTopicList({ resetScroll = false, force = false } = {}) {
    const scrollEl = document.getElementById("nsc-topic-scroll");
    const subEl = document.getElementById("nsc-channel-sub");
    if (!scrollEl) return;

    bindTopicScrollPointerGuard(scrollEl);
    if (!force && !resetScroll && _topicPointerGuardUntil > Date.now()) {
      _topicPendingRenderOpts = {
        resetScroll: Boolean(_topicPendingRenderOpts?.resetScroll || resetScroll),
      };
      return;
    }

    if (resetScroll) scrollEl.scrollTop = 0;
    const prevScrollTop = scrollEl.scrollTop;
    const activeSearch = getListSearchSession();
    const restoreScroll = () => {
      if (prevScrollTop > 0) scrollEl.scrollTop = prevScrollTop;
    };

    // Search results may add a rules banner above the rows; clamp only after it is inserted.
    renderTopicListInner(scrollEl, subEl, activeSearch ? () => {} : restoreScroll);

    const existingRules = typeof scrollEl.querySelector === "function" ? scrollEl.querySelector("#nsc-topic-rules-panel") : null;
    if (state.ruleBannerOpen) {
      if (!existingRules) {
        const panel = buildTopicRulesPanel();
        if (panel) scrollEl.insertBefore(panel, scrollEl.firstChild);
      }
    } else if (existingRules && typeof existingRules.remove === "function") {
      existingRules.remove();
    }
    if (activeSearch) restoreScroll();
    if (scrollEl._nscVList) syncTopicVirtualListOnScroll(scrollEl);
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

  function renderTopicListInner(scrollEl, subEl, restoreScroll) {
    const kw = state.searchKeyword;

    if (state.activeChannel === "at-me" || state.activeChannel === "reply-me") {
      destroyTopicVirtualList(scrollEl);
      const kind = state.activeChannel;
      const st = state.notifData[kind];
      if (st.loading && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在同步消息通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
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
        kind,
        { ignoreAnchors: Boolean(state.notifFilterReadOnly) }
      );
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无${state.notifFilterReadOnly ? "已读的" : ""}${kind === "at-me" ? "@我的通知" : "回复我的消息"}</div>`;
        appendNotificationStatus(scrollEl, kind, list);
        return;
      }
      const isNotifVisuallyRead = (it) => Boolean(
        it.viewed ||
        (state._sessionReadAnchorKeys instanceof Set && state._sessionReadAnchorKeys.has(it.rowKey) && st.marking)
      );
      const createNotifRow = (it, _idx, rowKey) => {
        const row = document.createElement("div");
        if (row.dataset) {
          row.dataset.rowKey = rowKey;
          if (it.postId) row.dataset.postId = String(it.postId);
        }
        row._nscNotifItem = it;
        row._nscNotifKind = kind;
        const visualRead = isNotifVisuallyRead(it);
        row.className = "nsc-topic-item" + (visualRead ? " is-read" : "") + (state.selectedNotifKey === rowKey ? " is-selected" : "");
        const safeAv = it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : (it.avatar || "");
        row.innerHTML = `
          ${safeAv ? `<img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />` : `<div class="nsc-topic-avatar-fb">${escHtml((it.author || "S").slice(0, 1).toUpperCase())}</div>`}
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title"></div>
              ${notificationReadBadgeHtml({ viewed: visualRead })}
            </div>
            <div class="nsc-topic-meta">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px;"></span>
              <span>#${escHtml(String(it.floorId || 0))}${it.timeText ? " · " + escHtml(it.timeText) : ""}</span>
            </div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.title;
        row.querySelector(".nsc-topic-meta span:first-child").textContent = `${it.author} ${kind === "at-me" ? "@了你" : "回复了你"}`;
        row._nscNotifVisualRead = visualRead;
        row.addEventListener("click", () => {
          const curIt = row._nscNotifItem || it;
          const curKind = row._nscNotifKind || kind;
          const curRk = curIt.rowKey;
          state.selectedNotifKey = curRk;
          if (typeof scrollEl.querySelectorAll === "function") {
            scrollEl.querySelectorAll(".nsc-topic-item.is-selected").forEach((el) => el.classList.remove("is-selected"));
          }
          row.classList?.add?.("is-selected");
          const wasUnread = !curIt.viewed;
          if (wasUnread) {
            if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(curRk);
            row.classList?.add?.("is-read");
            row._nscNotifVisualRead = true;
            const topEl = typeof row.querySelector === "function" ? row.querySelector(".nsc-topic-top") : null;
            const oldBadge = topEl && typeof topEl.querySelector === "function"
              ? topEl.querySelector(".nsc-badge-dot, .nsc-badge-read, .nsc-badge-delta")
              : null;
            if (oldBadge && typeof oldBadge.outerHTML === "string") {
              oldBadge.outerHTML = notificationReadBadgeHtml({ viewed: true });
            }
          }
          const tf = typeof resolveNotificationTargetFloor === "function"
            ? resolveNotificationTargetFloor(curIt)
            : (curIt.floorId ? String(curIt.floorId) : (curIt.commentId ? String(curIt.commentId) : ""));
          openPostInChat({
            postId: curIt.postId,
            url: curIt.url,
            title: curIt.title,
            author: curIt.author,
            avatar: curIt.avatar,
            targetFloor: tf,
          });
          if (wasUnread) {
            markNotificationViewed(curKind, curIt);
          }
        });
        return row;
      };
      const patchNotifRow = (row, it, _idx, rowKey) => {
        row._nscNotifItem = it;
        row._nscNotifKind = kind;
        if (row.dataset) {
          row.dataset.rowKey = rowKey;
          if (it.postId) row.dataset.postId = String(it.postId);
        }
        const visualRead = isNotifVisuallyRead(it);
        row.classList?.toggle?.("is-read", visualRead);
        row.classList?.toggle?.("is-selected", state.selectedNotifKey === rowKey);
        if (row._nscNotifVisualRead !== visualRead) {
          row._nscNotifVisualRead = visualRead;
          const topEl = typeof row.querySelector === "function" ? row.querySelector(".nsc-topic-top") : null;
          if (topEl && typeof topEl.querySelector === "function") {
            const oldBadge = topEl.querySelector(".nsc-badge-dot, .nsc-badge-read, .nsc-badge-delta");
            if (oldBadge && typeof oldBadge.outerHTML === "string") {
              oldBadge.outerHTML = notificationReadBadgeHtml({ viewed: visualRead });
            }
          }
        }
        const titleEl = typeof row.querySelector === "function" ? row.querySelector(".nsc-topic-title") : null;
        if (titleEl && titleEl.textContent !== it.title) titleEl.textContent = it.title;
        const timeMetaEl = typeof row.querySelector === "function" ? row.querySelector(".nsc-topic-meta span:last-child") : null;
        if (timeMetaEl) {
          const nextMeta = `#${String(it.floorId || 0)}${it.timeText ? " · " + it.timeText : ""}`;
          if (timeMetaEl.textContent !== nextMeta) timeMetaEl.textContent = nextMeta;
        }
      };
      reconcileKeyedRows(scrollEl, list, (it) => it.rowKey, createNotifRow, patchNotifRow, {
        scope: `notif:${kind}`,
        keepPrefixIds: _TOPIC_PREFIX_IDS,
      });
      appendNotificationStatus(scrollEl, kind, list);
      restoreScroll();
      return;
    }

    if (state.activeChannel === "pm") {
      destroyTopicVirtualList(scrollEl);
      const st = state.pmList;
      if (st.loading && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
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
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">暂无站内私信会话</div>`;
        appendNotificationStatus(scrollEl, "pm");
        return;
      }
      const isPmVisuallyUnread = (it, rk) => Boolean(
        it.unread && !(state._sessionReadAnchorKeys instanceof Set && state._sessionReadAnchorKeys.has(rk) && st.marking)
      );
      const createPmRow = (it, _idx, rowKey) => {
        const row = document.createElement("div");
        if (row.dataset) {
          row.dataset.rowKey = rowKey;
          row.dataset.pmUid = String(it.uid);
        }
        row._nscPmItem = it;
        const isSel = state.activePmPeer && state.activePmPeer.uid === it.uid;
        const visualUnread = isPmVisuallyUnread(it, rowKey);
        row.className = "nsc-topic-item" + (isSel ? " is-selected" : "");
        const safeAv = (it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : it.avatar) || "/static/image/favicon/android-chrome-192x192.png";
        row.innerHTML = `
          <img class="nsc-topic-avatar" src="${escHtml(safeAv)}" loading="lazy" decoding="async" alt="" />
          <div class="nsc-topic-body">
            <div class="nsc-topic-top">
              <div class="nsc-topic-title" style="-webkit-line-clamp:1;"></div>
              ${visualUnread ? `<span class="nsc-badge-dot" title="未读私信"></span>` : `<span class="nsc-badge-read">${escHtml(it.timeText || "")}</span>`}
            </div>
            <div class="nsc-pm-preview"></div>
          </div>
        `;
        row.querySelector(".nsc-topic-title").textContent = it.name;
        row.querySelector(".nsc-pm-preview").textContent = it.content || "(无正文)";
        row._nscPmBadgeSig = visualUnread ? "u" : `r:${it.timeText || ""}`;
        row.addEventListener("click", () => {
          const curIt = row._nscPmItem || it;
          const curRk = `pm:${curIt.uid}`;
          if (curIt.unread && typeof addSessionReadAnchor === "function") {
            addSessionReadAnchor(curRk);
            const topEl = row.querySelector?.(".nsc-topic-top");
            const dot = topEl?.querySelector?.(".nsc-badge-dot");
            if (dot && typeof dot.outerHTML === "string") {
              dot.outerHTML = `<span class="nsc-badge-read">${escHtml(curIt.timeText || "")}</span>`;
              row._nscPmBadgeSig = `r:${curIt.timeText || ""}`;
            }
          }
          openPmConversation(curIt);
        });
        return row;
      };
      const patchPmRow = (row, it, _idx, rowKey) => {
        row._nscPmItem = it;
        if (row.dataset) {
          row.dataset.rowKey = rowKey;
          row.dataset.pmUid = String(it.uid);
        }
        const isSel = Boolean(state.activePmPeer && state.activePmPeer.uid === it.uid);
        row.classList?.toggle?.("is-selected", isSel);
        const titleEl = row.querySelector?.(".nsc-topic-title");
        if (titleEl && titleEl.textContent !== it.name) titleEl.textContent = it.name;
        const previewEl = row.querySelector?.(".nsc-pm-preview");
        const nextPreview = it.content || "(无正文)";
        if (previewEl && previewEl.textContent !== nextPreview) previewEl.textContent = nextPreview;
        const visualUnread = isPmVisuallyUnread(it, rowKey);
        const nextBadgeSig = visualUnread ? "u" : `r:${it.timeText || ""}`;
        if (row._nscPmBadgeSig !== nextBadgeSig) {
          row._nscPmBadgeSig = nextBadgeSig;
          const topEl = row.querySelector?.(".nsc-topic-top");
          const oldBadge = topEl?.querySelector?.(".nsc-badge-dot, .nsc-badge-read");
          if (oldBadge && typeof oldBadge.outerHTML === "string") {
            oldBadge.outerHTML = visualUnread
              ? `<span class="nsc-badge-dot" title="未读私信"></span>`
              : `<span class="nsc-badge-read">${escHtml(it.timeText || "")}</span>`;
          }
        }
      };
      reconcileKeyedRows(scrollEl, list, (it) => `pm:${it.uid}`, createPmRow, patchPmRow, {
        scope: "pm",
        keepPrefixIds: _TOPIC_PREFIX_IDS,
      });
      appendNotificationStatus(scrollEl, "pm");
      restoreScroll();
      return;
    }

    if (state.activeChannel === "sys-notice") {
      destroyTopicVirtualList(scrollEl);
      const st = state.sysNoticeList;
      if (st.loading && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
        return;
      }
      if (st.error && st.items.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">加载失败: ${escHtml(st.error)}</div>`;
        appendNotificationStatus(scrollEl, "sys-notice");
        return;
      }
      const grouped = groupAndFilterSysNotices(st.items, state.sysNoticeFilter);
      const list = kw
        ? grouped.filter((it) => (
            (it.content || "").toLowerCase().includes(kw) ||
            (it.actorName || "").toLowerCase().includes(kw) ||
            (it.postTitle || "").toLowerCase().includes(kw)
          ))
        : grouped;
      if (subEl) subEl.textContent = `${list.length} 条`;
      if (list.length === 0) {
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">${st.items.length > 0 ? "暂无匹配的系统通知" : "暂无系统通知"}</div>`;
        appendNotificationStatus(scrollEl, "sys-notice");
        return;
      }
      const getSysRowKey = (it) => {
        const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
        return `sys:${ids.join(",") || it.id}`;
      };
      const isSysVisuallyRead = (it, rk) => Boolean(
        !it.unread ||
        (state._sessionReadAnchorKeys instanceof Set && state._sessionReadAnchorKeys.has(rk) && st.marking)
      );
      const markSysCardVisuallyRead = (card, rk) => {
        if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(rk);
        card.classList?.add?.("is-read");
        const timeEl = card.querySelector?.(".nsc-sn-time");
        const dot = timeEl?.querySelector?.(".nsc-badge-dot");
        if (dot && typeof dot.remove === "function") dot.remove();
      };
      const createSysCard = (it, _idx, rowKey) => {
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
        if (card.dataset) card.dataset.rowKey = rowKey;
        card._nscSysItem = it;
        const visualRead = isSysVisuallyRead(it, rowKey);
        card.className =
          "nsc-sn-card" +
          (visualRead ? " is-read" : "") +
          (state.selectedNotifKey === rowKey ? " is-selected" : "");
        card.style.cssText = "flex-direction:row;align-items:flex-start;gap:8px;padding:7px 9px 7px 10px;";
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
                ${!visualRead ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>` : ""}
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
            const curSn = card._nscSysItem || it;
            openUserProfileModal({ uid: curSn.actorUid || it.actorUid, name: curSn.actorName || actorName });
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
            const curSn = card._nscSysItem || it;
            const curIds = Array.isArray(curSn.ids) && curSn.ids.length > 0 ? curSn.ids : (curSn.id ? [curSn.id] : []);
            const curRk = card.dataset?.rowKey || rowKey;
            state.selectedNotifKey = curRk;
            if (typeof scrollEl.querySelectorAll === "function") {
              scrollEl.querySelectorAll(".nsc-sn-card.is-selected").forEach((el) => el.classList.remove("is-selected"));
            }
            card.classList?.add?.("is-selected");
            if (curSn.unread) markSysCardVisuallyRead(card, curRk);
            openPostInChat({
              postId: pEl.dataset.pid,
              url: pEl.getAttribute("href"),
              title: pEl.textContent.trim(),
              targetFloor: curSn.floorId ? String(curSn.floorId) : "",
            });
            if (curSn.unread && curIds.length) markSysNoticesRead(curIds);
          });
        });
        card.addEventListener("click", () => {
          const curSn = card._nscSysItem || it;
          const curIds = Array.isArray(curSn.ids) && curSn.ids.length > 0 ? curSn.ids : (curSn.id ? [curSn.id] : []);
          const curRk = card.dataset?.rowKey || rowKey;
          state.selectedNotifKey = curRk;
          if (typeof scrollEl.querySelectorAll === "function") {
            scrollEl.querySelectorAll(".nsc-sn-card.is-selected").forEach((el) => el.classList.remove("is-selected"));
          }
          card.classList?.add?.("is-selected");
          if (curSn.unread) markSysCardVisuallyRead(card, curRk);
          if (curSn.firstPost) {
            openPostInChat(curSn.firstPost);
            if (curSn.unread && curIds.length) markSysNoticesRead(curIds);
          } else {
            ++state.chatViewSeq;
            state.activePmPeer = null;
            clearPostRoomState();
            syncComposerMode("none");
            updateTopicListSelection("");
            const curAvatar = (typeof safeUrl === "function" ? safeUrl(curSn.actorAvatar || "/avatar/5230.png", true) : (curSn.actorAvatar || "/avatar/5230.png")) || "/avatar/5230.png";
            const curName = curSn.actorName || "系统通知";
            const curSafeHtml = curSn.html ? (typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(curSn.html) : escHtml(curSn.html)) : "";
            const curMerged = Array.isArray(curSn.mergedKinds) && curSn.mergedKinds.includes("upvote") && curSn.mergedKinds.includes("reward");
            const curBadgesHtml = curMerged
              ? `<span class="nsc-sn-kw-comment" title="点赞"><span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.like ? ICONS.like : "⭐"}</span></span><span class="nsc-sn-kw-reward" title="投喂鸡腿"><span class="nsc-sn-kw-icon">${typeof ICONS !== "undefined" && ICONS.leg ? ICONS.leg : "🍗"}</span></span>`
              : `<span class="${escHtml(curSn.tag.cls)}"${curSn.tag.title ? ` title="${escHtml(curSn.tag.title)}"` : ""}>${curSn.tag.html || escHtml(curSn.tag.label)}</span>`;
            const titleEl = document.getElementById("nsc-chat-title");
            const subChat = document.getElementById("nsc-chat-subtitle");
            const actionsEl = document.getElementById("nsc-chat-actions");
            const msgsEl = document.getElementById("nsc-chat-messages");
            if (titleEl) {
              titleEl.textContent = `系统通知 · ${curSn.tag.label}`;
              titleEl.classList.remove("is-copyable");
              titleEl.removeAttribute("title");
            }
            const copyTipEl = document.getElementById("nsc-chat-copy-tip");
            if (copyTipEl) copyTipEl.classList.remove("is-show");
            const rankBadgeEl = document.getElementById("nsc-chat-rank-badge");
            if (rankBadgeEl) {
              rankBadgeEl.innerHTML = "";
              rankBadgeEl.style.display = "none";
            }
            if (subChat) subChat.textContent = curSn.timeText || "UID 5230";
            if (actionsEl) actionsEl.innerHTML = "";
            if (msgsEl) {
              msgsEl.innerHTML = `
                <div class="nsc-msg">
                  <div class="nsc-avatar-col"><button type="button" class="nsc-avatar-btn"><img src="${escHtml(curAvatar)}" alt="${escHtml(curName)}" /></button></div>
                  <div class="nsc-msg-main">
                    <div class="nsc-msg-meta"><span class="nsc-msg-author">${escHtml(curName)}</span>${curBadgesHtml}<span>${escHtml(curSn.timeText || "")}</span></div>
                    <div class="nsc-bubble-row"><div class="nsc-bubble">${curSafeHtml}</div></div>
                  </div>
                </div>
              `;
            }
            if (curSn.unread && curIds.length) markSysNoticesRead(curIds);
          }
        });
        return card;
      };
      const patchSysCard = (card, it, _idx, rk) => {
        card._nscSysItem = it;
        if (card.dataset) card.dataset.rowKey = rk;
        const visualRead = isSysVisuallyRead(it, rk);
        card.classList?.toggle?.("is-read", visualRead);
        card.classList?.toggle?.("is-selected", state.selectedNotifKey === rk);
        const timeEl = typeof card.querySelector === "function" ? card.querySelector(".nsc-sn-time") : null;
        if (timeEl) {
          const dot = typeof timeEl.querySelector === "function" ? timeEl.querySelector(".nsc-badge-dot") : null;
          if (visualRead && dot && typeof dot.remove === "function") dot.remove();
          else if (!visualRead && !dot) {
            const sp = document.createElement("span");
            sp.className = "nsc-badge-dot";
            sp.style.marginTop = "0";
            sp.title = "未读";
            timeEl.appendChild(sp);
          }
        }
        if (it.firstPost && it.firstPost.title) {
          const postEl = card.querySelector?.(".nsc-sn-post");
          if (postEl && postEl.textContent !== it.firstPost.title) {
            postEl.textContent = it.firstPost.title;
          }
        }
      };
      reconcileKeyedRows(scrollEl, list, getSysRowKey, createSysCard, patchSysCard, {
        scope: "sys-notice",
        keepPrefixIds: _TOPIC_PREFIX_IDS,
      });
      appendNotificationStatus(scrollEl, "sys-notice");
      restoreScroll();
      return;
    }

    const terms = typeof parseSearchTerms === "function" ? parseSearchTerms(kw) : (kw ? [kw] : []);

    if (!isMessageChannelId(state.activeChannel) && state.listSearchMode === "user") {
      destroyTopicVirtualList(scrollEl);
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

      delete scrollEl._nscReconcileScope;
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

      const userFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
      const userHost = userFrag || scrollEl;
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
        if (u.level && u.level !== "--") {
          const eff = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(u.level, u.legs) : null;
          metaParts.push((eff && eff.label) || u.level);
        }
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
        userHost.appendChild(row);
      });
      if (userFrag) scrollEl.appendChild(userFrag);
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
      if (sess.loading && list.length === 0) {
        destroyTopicVirtualList(scrollEl);
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">正在搜索官方站点...</div>`;
        return;
      }
      if (sess.error && list.length === 0) {
        destroyTopicVirtualList(scrollEl);
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state is-danger">搜索失败: ${escHtml(sess.error)}</div>`;
        return;
      }
      if (list.length === 0) {
        destroyTopicVirtualList(scrollEl);
        delete scrollEl._nscReconcileScope;
        scrollEl.innerHTML = `<div class="nsc-empty-state">未找到「${escHtml(sess.query)}」相关帖子</div>`;
        return;
      }

      const searchSessionKey = `post-search:${sess.scope}:${sess.sortBy}:${sess.query}`;
      const renderSearchRow = (it, vidx) => createPostSearchRowElement(it, { sess, terms, bindClick: false, vidx });
      if (canUseTopicVirtualList(scrollEl, list.length) && tryAppendTopicVirtualList(scrollEl, searchSessionKey, list, renderSearchRow)) {
        updatePostSearchFooter(sess);
        return;
      }

      delete scrollEl._nscReconcileScope;
      scrollEl.innerHTML = "";
      if (canUseTopicVirtualList(scrollEl, list.length)) {
        mountTopicVirtualList(scrollEl, { sessionKey: searchSessionKey, items: list, renderRow: renderSearchRow });
      } else {
        destroyTopicVirtualList(scrollEl);
        const psFrag = typeof document.createDocumentFragment === "function" ? document.createDocumentFragment() : null;
        const psHost = psFrag || scrollEl;
        list.forEach((it) => {
          psHost.appendChild(createPostSearchRowElement(it, { sess, terms, bindClick: true }));
        });
        if (psFrag) scrollEl.appendChild(psFrag);
      }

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
      const latestIdx = buildLatestRepliesIndex();
      items = Object.values(state.readMap)
        .filter((rec) => rec && rec.postId)
        .map((rec) => {
          const live = latestIdx.get(String(rec.postId));
          const verifiedRecRank = rec.rankV === 2 ? (Number(rec.rank) || 0) : 0;
          if (!live) return { ...rec, rank: verifiedRecRank };
          const liveReplies = Math.max(Number(rec.replies) || 0, Number(live.replies) || 0);
          const effectiveRank = live.rankKnown ? live.rank : (live.rank || verifiedRecRank);
          return {
            ...rec,
            replies: liveReplies,
            rank: effectiveRank,
            ...(live.timeText ? { timeText: live.timeText } : {}),
          };
        })
        .sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else if (isBoardReadView) {
      const latestIdx = buildLatestRepliesIndex();
      const curCh = CHANNELS.find((c) => c.id === state.activeChannel);
      const data = state.channelData[state.activeChannel];
      const byPid = new Map();
      if (data && Array.isArray(data.items)) {
        for (const it of data.items) {
          const rec = Object.prototype.hasOwnProperty.call(state.readMap, it.postId) ? state.readMap[it.postId] : null;
          if (rec) {
            const live = latestIdx.get(String(it.postId));
            const liveReplies = Math.max(Number(it.replies) || 0, Number(live?.replies) || 0);
            byPid.set(it.postId, { ...it, replies: liveReplies, ts: rec.ts || 0 });
          }
        }
      }
      for (const rec of Object.values(state.readMap)) {
        if (!rec || !rec.postId || byPid.has(rec.postId)) continue;
        if (state.activeChannel === "home" || state.activeChannel === "award" || (curCh && rec.category === curCh.name)) {
          const live = latestIdx.get(String(rec.postId));
          const liveReplies = Math.max(Number(rec.replies) || 0, Number(live?.replies) || 0);
          const verifiedRecRank = rec.rankV === 2 ? (Number(rec.rank) || 0) : 0;
          const effectiveRank = live ? (live.rankKnown ? live.rank : (live.rank || verifiedRecRank)) : verifiedRecRank;
          byPid.set(rec.postId, live ? { ...rec, replies: liveReplies, rank: effectiveRank } : { ...rec, rank: effectiveRank });
        }
      }
      items = Array.from(byPid.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } else {
      const data = state.channelData[state.activeChannel];
      if (!data) {
        destroyTopicVirtualList(scrollEl);
        delete scrollEl._nscReconcileScope;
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
      destroyTopicVirtualList(scrollEl);
      delete scrollEl._nscReconcileScope;
      scrollEl.innerHTML = `<div class="nsc-empty-state">正在加载列表...</div>`;
      return;
    }
    if (error && items.length === 0) {
      destroyTopicVirtualList(scrollEl);
      delete scrollEl._nscReconcileScope;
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
      destroyTopicVirtualList(scrollEl);
      delete scrollEl._nscReconcileScope;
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
    const useVirtual = canUseTopicVirtualList(scrollEl, totalItemsCount);
    const isReadPaginated = !useVirtual && (isHistoryChannel || isBoardReadView) && totalItemsCount > readLimit;
    state._readListHasMore = isReadPaginated;
    const visibleItems = isReadPaginated ? items.slice(0, readLimit) : items;
    const topicSessionKey = `topic:${state.activeChannel}:${state.sortMode}:${state.readFilterMode}:${state.boardUnreadTopChannel}:${kw}`;
    const renderVirtualTopicRow = (it, vidx) => createTopicRowElement(it, {
      isHistoryChannel,
      isBoardReadView,
      kw,
      terms,
      bindClick: false,
      vidx,
    });

    if (useVirtual && tryAppendTopicVirtualList(scrollEl, topicSessionKey, visibleItems, renderVirtualTopicRow)) {
      if (!isHistoryChannel && !isBoardReadView) {
        updateTopicWaterfallFooter(state.activeChannel);
      }
      return;
    }

    if (useVirtual) {
      delete scrollEl._nscReconcileScope;
      scrollEl.innerHTML = "";
      mountTopicVirtualList(scrollEl, {
        sessionKey: topicSessionKey,
        items: visibleItems,
        renderRow: renderVirtualTopicRow,
      });
    } else {
      if (scrollEl._nscVList) {
        destroyTopicVirtualList(scrollEl);
        delete scrollEl._nscReconcileScope;
      }
      const flatCtx = { isHistoryChannel, isBoardReadView, kw, terms, bindClick: true };
      reconcileKeyedRows(
        scrollEl,
        visibleItems,
        (it) => `topic:${it.postId}`,
        (it) => createTopicRowElement(it, flatCtx),
        (row, it) => patchTopicRowElement(row, it, flatCtx),
        {
          scope: `flat-topic:${state.activeChannel}:${isHistoryChannel ? 1 : 0}:${isBoardReadView ? 1 : 0}`,
          keepPrefixIds: _TOPIC_PREFIX_IDS,
        }
      );
    }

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
      wf.id = "nsc-topic-wf-footer";
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px;";
      updateTopicWaterfallFooter(state.activeChannel, wf);
      scrollEl.appendChild(wf);

      // 搜索过滤结果较少时自动向下瀑布流预拉（首页最多至第 10 页，分类版块最多至第 6 页）
      const maxSearchPage = state.activeChannel === "home" ? 10 : 6;
      if (kw && items.length < 10 && chData && !chData.loading && !chData.noMore && !chData.error && page < maxSearchPage) {
        setTimeout(() => tryAutoLoadNextTopicPage(), 80);
      }
    }
    restoreScroll();
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("channels-messages", () => {
      destroyTopicVirtualList();
      clearTopicPointerGuard({ flush: false });
      if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors();
      state._sessionReadAnchorKeys = new Set();
      if (typeof abortPmConversationFetch === "function") abortPmConversationFetch();
      if (_hotPostsGuard) _hotPostsGuard.abort();
      if (_notifGuards["at-me"]) _notifGuards["at-me"].abort();
      if (_notifGuards["reply-me"]) _notifGuards["reply-me"].abort();
      if (_pmListGuard) _pmListGuard.abort();
      if (_sysNoticeGuard) _sysNoticeGuard.abort();
      for (const mg of Object.values(_markGuards)) { if (mg) mg.abort(); }
      _unreadCountGuard.abort();
      if (typeof resetNotificationAutoClearState === "function") resetNotificationAutoClearState();
      for (const chSt of Object.values(state.channelData || {})) {
        if (chSt && chSt._abortCtrl) {
          try { chSt._abortCtrl.abort(); } catch (_) {}
          chSt._abortCtrl = null;
        }
      }
      state.channelData = {};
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
      state.notifFilterReadOnly = false;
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
