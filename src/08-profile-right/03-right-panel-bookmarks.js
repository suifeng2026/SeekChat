  const BATCH_DELAY_PRESETS = [
    { ms: 350, label: "温和 350ms" },
    { ms: 650, label: "稳妥 650ms" },
    { ms: 180, label: "较快 180ms" },
  ];

  function getBatchQueryDelayMs() {
    let v = Number(state.batchQueryDelayMs);
    if (![180, 350, 650].includes(v)) {
      const raw = typeof safeGetLs === "function" ? safeGetLs(LS.BATCH_QUERY_DELAY, "350") : "350";
      const saved = Number(raw);
      v = [180, 350, 650].includes(saved) ? saved : 350;
      state.batchQueryDelayMs = v;
    }
    return v;
  }

  function setBatchQueryDelayMs(ms) {
    const v = [180, 350, 650].includes(Number(ms)) ? Number(ms) : 350;
    state.batchQueryDelayMs = v;
    if (typeof safeSetLs === "function") safeSetLs(LS.BATCH_QUERY_DELAY, String(v));
    else try { localStorage.setItem(LS.BATCH_QUERY_DELAY, String(v)); } catch (_) {}
    return v;
  }

  function formatBatchDelayLabel(ms) {
    const hit = BATCH_DELAY_PRESETS.find((p) => p.ms === Number(ms));
    return hit ? hit.label : `温和 ${ms}ms`;
  }

  let _batchRatePopoverEl = null;
  let _batchRateOutsideHandler = null;
  let _batchRateOutsideTimer = 0;
  function closeBatchRatePopover() {
    if (_batchRateOutsideTimer) {
      clearTimeout(_batchRateOutsideTimer);
      _batchRateOutsideTimer = 0;
    }
    if (_batchRateOutsideHandler) {
      document.removeEventListener("mousedown", _batchRateOutsideHandler, true);
      _batchRateOutsideHandler = null;
    }
    if (_batchRatePopoverEl) {
      try { _batchRatePopoverEl.remove(); } catch (_) {}
      _batchRatePopoverEl = null;
    }
  }

  function createBatchRateControlBtn(onChanged) {
    const curMs = getBatchQueryDelayMs();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nsc-icon-btn";
    btn.style.cssText = "width:26px;height:26px;flex:0 0 26px;border-radius:6px;";
    btn.title = `查询间隔：${formatBatchDelayLabel(curMs)}`;
    btn.setAttribute("aria-label", "查询速率设置");
    btn.innerHTML = ICONS.tools;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (_batchRatePopoverEl && _batchRatePopoverEl._ownerBtn === btn) {
        closeBatchRatePopover();
        return;
      }
      closeBatchRatePopover();
      const pop = document.createElement("div");
      pop._ownerBtn = btn;
      pop.style.cssText = [
        "position:fixed;z-index:9700;min-width:138px;padding:6px;border-radius:9px;",
        "background:var(--nsc-bg-card);border:1px solid var(--nsc-border);",
        "box-shadow:var(--nsc-shadow);display:flex;flex-direction:column;gap:4px;",
        "font-family:var(--mac-font);",
      ].join("");
      const head = document.createElement("div");
      head.style.cssText = "font-size:10.5px;color:var(--nsc-muted);padding:2px 4px;font-weight:600;";
      head.textContent = "查询速率（防风控）";
      pop.appendChild(head);

      const nowMs = getBatchQueryDelayMs();
      BATCH_DELAY_PRESETS.forEach((p) => {
        const opt = document.createElement("button");
        opt.type = "button";
        const isAct = p.ms === nowMs;
        opt.className = "nsc-mini-btn" + (isAct ? " is-active" : "");
        opt.style.cssText = "width:100%;justify-content:space-between;padding:4px 8px;font-size:11.5px;";
        opt.innerHTML = `<span>${escHtml(p.label)}</span>${isAct ? "<span>✓</span>" : ""}`;
        opt.addEventListener("click", (ev) => {
          ev.stopPropagation();
          setBatchQueryDelayMs(p.ms);
          btn.title = `查询间隔：${formatBatchDelayLabel(p.ms)}`;
          closeBatchRatePopover();
          if (typeof onChanged === "function") onChanged(p.ms);
        });
        pop.appendChild(opt);
      });

      document.body.appendChild(pop);
      const rect = btn.getBoundingClientRect();
      const popW = pop.offsetWidth || 142;
      const popH = pop.offsetHeight || 110;
      const left = Math.max(8, Math.min(rect.right - popW, window.innerWidth - popW - 8));
      const top = rect.bottom + 6 + popH > window.innerHeight ? Math.max(8, rect.top - popH - 6) : rect.bottom + 6;
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      _batchRatePopoverEl = pop;

      const onOutside = (ev) => {
        if (!_batchRatePopoverEl) {
          closeBatchRatePopover();
          return;
        }
        if (!_batchRatePopoverEl.contains(ev.target) && ev.target !== btn && !btn.contains(ev.target)) {
          closeBatchRatePopover();
        }
      };
      _batchRateOutsideHandler = onOutside;
      _batchRateOutsideTimer = setTimeout(() => {
        _batchRateOutsideTimer = 0;
        if (_batchRatePopoverEl === pop && _batchRateOutsideHandler === onOutside) {
          document.addEventListener("mousedown", onOutside, true);
        }
      }, 0);
    });
    return btn;
  }

  async function runBatchLastSpeakQuery(items) {
    if (state.batchQuery.running) {
      state.batchQuery.stopRequested = true;
      return;
    }
    const uid = state.currentUserId;
    const authGen = _profileAuthGen;
    const targets = (items || []).filter((u) => {
      if (!u.uid) return false;
      const c = state.lastSpeakCache[u.uid];
      return !(c && Date.now() - c.ts < 30 * 60 * 1000);
    });
    if (targets.length === 0) {
      renderRightBody();
      renderUserHubIfOpen();
      return;
    }
    const batchObj = { running: true, done: 0, total: targets.length, stopRequested: false };
    state.batchQuery = batchObj;
    const isCurrent = () => state.currentUserId === uid && authGen === _profileAuthGen && state.batchQuery === batchObj;
    renderRightBody();
    renderUserHubIfOpen();

    try {
      for (const u of targets) {
        if (!isCurrent() || batchObj.stopRequested) break;
        await fetchUserLastSpeak(u.uid);
        if (!isCurrent()) break;
        batchObj.done += 1;
        if (batchObj.done % 4 === 0 || batchObj.done === batchObj.total) {
          renderRightBody();
          renderUserHubIfOpen();
        }
        if (!batchObj.stopRequested && batchObj.done < batchObj.total) {
          const delayMs = getBatchQueryDelayMs();
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    } finally {
      if (isCurrent()) {
        batchObj.running = false;
        batchObj.stopRequested = false;
        renderRightBody();
        renderUserHubIfOpen();
      }
    }
  }

  function renderUserListPane(container, listItems, storeObj, typeLabel, onRemove) {
    const toolbar = document.createElement("div");
    toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:5px;";

    const opSwitch = document.createElement("div");
    opSwitch.className = "nsc-ns-switch";
    opSwitch.style.flex = "1";
    opSwitch.setAttribute("role", "group");
    opSwitch.setAttribute("aria-label", `${typeLabel}排序与批量查询`);

    const sortBtn = document.createElement("button");
    sortBtn.type = "button";
    sortBtn.className = "nsc-ns-switch-item" + (storeObj.sortByActive ? " is-active" : "");
    sortBtn.style.flex = "1";
    sortBtn.title = "按最后发言时间排序";
    sortBtn.textContent = "排序";
    sortBtn.addEventListener("click", () => {
      storeObj.sortByActive = !storeObj.sortByActive;
      renderRightBody();
    });

    const batchBtn = document.createElement("button");
    batchBtn.type = "button";
    batchBtn.className = "nsc-ns-switch-item" + (state.batchQuery.running ? " is-active" : "");
    batchBtn.style.flex = "1";
    batchBtn.title = state.batchQuery.running
      ? "点击停止批量查询"
      : `一键查询当前列表最后发言时间（${formatBatchDelayLabel(getBatchQueryDelayMs())}）`;
    batchBtn.textContent = state.batchQuery.running ? `${state.batchQuery.done}/${state.batchQuery.total}` : "查询";
    batchBtn.addEventListener("click", () => runBatchLastSpeakQuery(listItems));

    opSwitch.appendChild(sortBtn);
    opSwitch.appendChild(batchBtn);

    const rateBtn = createBatchRateControlBtn(() => renderRightBody());

    const refBtn = document.createElement("button");
    refBtn.type = "button";
    refBtn.className = "nsc-icon-refresh-btn" + (storeObj.loading ? " is-spinning" : "");
    refBtn.style.cssText = "width:26px;height:26px;flex:0 0 26px;";
    refBtn.disabled = Boolean(storeObj.loading);
    refBtn.title = `刷新${typeLabel}列表`;
    refBtn.setAttribute("aria-label", `刷新${typeLabel}列表`);
    refBtn.innerHTML = ICONS.refresh;
    refBtn.addEventListener("click", () => {
      fetchFansOrFollow(typeLabel === "好友" ? "follow" : "fans");
    });

    toolbar.appendChild(opSwitch);
    toolbar.appendChild(rateBtn);
    toolbar.appendChild(refBtn);
    container.appendChild(toolbar);

    if (storeObj.loading && listItems.length === 0) {
      const tip = document.createElement("div");
      tip.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      tip.textContent = `正在同步${typeLabel}列表...`;
      container.appendChild(tip);
      return;
    }

    let items = [...listItems];
    if (storeObj.sortByActive) {
      items.sort((a, b) => {
        const ta = (state.lastSpeakCache[a.uid] && state.lastSpeakCache[a.uid].timestampMs) || 0;
        const tb = (state.lastSpeakCache[b.uid] && state.lastSpeakCache[b.uid].timestampMs) || 0;
        return tb - ta;
      });
    }

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      empty.textContent = storeObj.error ? `读取${typeLabel}列表失败，请点刷新` :
        typeLabel === "好友" && !storeObj.loaded ? "尚未读取官方关注列表，可点刷新" :
        typeLabel === "好友" ? "暂无关注好友，可在名片中加好友或点刷新" : "暂无粉丝记录，可点刷新";
      container.appendChild(empty);
      return;
    }

    for (const u of items) {
      const uidKey = u.uid ? String(u.uid) : "";
      const cachedSpeak = (uidKey && (typeof isSafeDictKey !== "function" || isSafeDictKey(uidKey)) && Object.prototype.hasOwnProperty.call(state.lastSpeakCache, uidKey))
        ? state.lastSpeakCache[uidKey]
        : null;
      const fallbackAvatar = u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png";
      const avatarSrc = (u.avatar && typeof safeUrl === "function" ? safeUrl(u.avatar, true) : "") || fallbackAvatar;
      const row = document.createElement("div");
      row.className = "nsc-qq-item";
      row.innerHTML = `
        <div class="nsc-qq-main">
          <img class="nsc-qq-avatar" src="${escHtml(avatarSrc)}" loading="lazy" decoding="async" />
          <div class="nsc-qq-info">
            <div class="nsc-qq-name"></div>
            <div class="nsc-qq-sub">${cachedSpeak ? `最后发言: ${escHtml(cachedSpeak.timeStr)}` : "点右侧眼睛查最后发言"}</div>
          </div>
          <button type="button" class="nsc-eye-btn" title="查询最后发言时间">${ICONS.eye}</button>
          <button type="button" class="nsc-icon-btn nsc-u-pm" title="发送私信">${ICONS.pm}</button>
          <button type="button" class="nsc-icon-btn danger nsc-u-rm" title="移除">${ICONS.trash}</button>
        </div>
        ${cachedSpeak && cachedSpeak.title ? `<div class="nsc-last-speak-box" title="打开帖子"><div class="nsc-last-speak-title">${escHtml(cachedSpeak.title)}</div></div>` : ""}
      `;
      row.querySelector(".nsc-qq-name").textContent = u.name;

      row.querySelector(".nsc-qq-main").addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        openUserProfileModal(u);
      });

      const eyeBtn = row.querySelector(".nsc-eye-btn");
      eyeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!u.uid || eyeBtn.classList.contains("is-loading")) return;
        const uid = state.currentUserId;
        const authGen = _profileAuthGen;
        eyeBtn.classList.add("is-loading");
        try {
          delete state.lastSpeakCache[u.uid];
          await fetchUserLastSpeak(u.uid);
        } finally {
          eyeBtn.classList.remove("is-loading");
          if (state.currentUserId === uid && authGen === _profileAuthGen && eyeBtn.isConnected !== false) {
            renderRightBody();
          }
        }
      });

      row.querySelector(".nsc-u-pm").addEventListener("click", (e) => {
        e.stopPropagation();
        if (u.uid) {
          switchChannel("pm", false);
          openPmConversation(u);
        }
      });

      row.querySelector(".nsc-u-rm").addEventListener("click", (e) => {
        e.stopPropagation();
        onRemove(u);
      });

      const speakBox = row.querySelector(".nsc-last-speak-box");
      if (speakBox && cachedSpeak && cachedSpeak.postUrl) {
        speakBox.addEventListener("click", () => {
          openPostInChat({
            postId: cachedSpeak.postId,
            url: cachedSpeak.postUrl,
            title: cachedSpeak.title,
            author: u.name,
            avatar: u.avatar,
            targetFloor: cachedSpeak.floorId ? String(cachedSpeak.floorId) : "",
          });
        });
      }

      container.appendChild(row);
    }
  }

  function renderUnloggedRightCard(containerEl) {
    if (!containerEl) return;
    if (containerEl.querySelector(".nsc-guest-card")) return;
    const signInSrc = document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]');
    const regSrc = document.querySelector('#nsk-right-panel-container a[href*="register"], header a[href*="register"]');
    const rawSignInHref = (signInSrc && signInSrc.getAttribute("href")) || "/signIn.html";
    const rawRegHref = (regSrc && regSrc.getAttribute("href")) || "/register.html";
    const signInHref = (typeof safeUrl === "function" ? safeUrl(rawSignInHref, true) : rawSignInHref) || "/signIn.html";
    const regHref = (typeof safeUrl === "function" ? safeUrl(rawRegHref, true) : rawRegHref) || "/register.html";
    containerEl.innerHTML = `
      <div class="nsc-guest-card">
        <div class="nsc-guest-head">
          <div class="nsc-guest-avatar">${ICONS.opOnly}</div>
          <div class="nsc-guest-info">
            <div class="nsc-guest-title">未登录 NodeSeek</div>
            <div class="nsc-guest-desc">登录后可使用消息、好友、签到与发帖等功能</div>
          </div>
        </div>
        <div class="nsc-guest-actions">
          <a class="nsc-guest-btn is-primary" href="${escHtml(signInHref)}">登录</a>
          <a class="nsc-guest-btn" href="${escHtml(regHref)}">注册</a>
        </div>
      </div>
    `;
  }

  function renderFallbackRightUserCard(containerEl, info = {}) {
    if (!containerEl) return null;
    const uid = String(info.uid || state.currentUserId || "").trim();
    if (!/^[1-9]\d*$/.test(uid)) return null;
    const name = String(info.name || state.currentUser || `用户#${uid}`).trim() || `用户#${uid}`;
    const avatarRaw = String(info.avatar || `/avatar/${uid}.png`);
    const avatarUrl = (typeof safeUrl === "function" ? safeUrl(avatarRaw, true) : avatarRaw) || `/avatar/${uid}.png`;
    const level = String(info.level || "--");
    const legs = info.legs !== undefined && info.legs !== null && info.legs !== "" ? String(info.legs) : "--";
    const stars = info.stars !== undefined && info.stars !== null && info.stars !== "" ? String(info.stars) : "--";
    const posts = info.posts !== undefined && info.posts !== null && info.posts !== "" ? String(info.posts) : "--";
    const comments = info.comments !== undefined && info.comments !== null && info.comments !== "" ? String(info.comments) : "--";
    const fans = info.fans !== undefined && info.fans !== null && info.fans !== "" ? String(info.fans) : "--";
    const collections = info.collections !== undefined && info.collections !== null && info.collections !== "" && info.collections !== "--"
      ? String(info.collections)
      : (state.collectedSet && (state.collectionsLoaded || state.collectedSet.size > 0) ? String(state.collectedSet.size) : "--");
    const unreadTotal = typeof getTotalUnreadCount === "function"
      ? getTotalUnreadCount()
      : ((Number(state.unreadCounts?.atMe) || 0) + (Number(state.unreadCounts?.reply) || 0) + (state.totalMessageUnread ?? ((Number(state.unreadCounts?.message) || 0) + (Number(state.unreadCounts?.sysNotice) || 0))));
    const effLevelInfo = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(level, legs) : null;
    const displayLevel = effLevelInfo && effLevelInfo.label ? effLevelInfo.label : level;
    const levelTipAttr = effLevelInfo && effLevelInfo.tooltip ? ` title="${escHtml(effLevelInfo.tooltip)}"` : "";

    let card = containerEl.querySelector(".user-card.nsc-synth-user-card");
    if (!card || card.dataset.uid !== uid) {
      containerEl.innerHTML = "";
      card = document.createElement("div");
      card.className = "user-card nsc-synth-user-card";
      card.dataset.uid = uid;
      const mailIcon = ICONS.pm || ICONS.bell || "";
      const checkinIcon = ICONS.checkin || ICONS.check || ICONS.award || "";
      card.innerHTML = `
        <div class="user-head">
          <a title="${escHtml(name)}" href="/space/${escHtml(uid)}">
            <img src="${escHtml(avatarUrl)}" alt="${escHtml(name)}" width="44" height="44" class="avatar-normal" />
          </a>
          <div class="menu">
            <a href="/space/${escHtml(uid)}" class="Username">${escHtml(name)}</a>
            <div>
              <a class="nsc-menu-mail-btn" href="https://seek.li/" target="_blank" rel="noopener noreferrer" title="Seek.li 邮箱" aria-label="Seek.li 邮箱">${mailIcon}</a>
              <button type="button" class="nsc-menu-privacy-btn" title="开启隐私涂层（第1档：隐藏用户名与账号数据）" aria-label="开启隐私涂层（第1档：隐藏用户名与账号数据）">${state.nickPrivacy ? (ICONS.eyeOff || ICONS.eye || "") : (ICONS.eye || "")}</button>
              <span title="签到" role="button" tabindex="0" aria-label="每日签到">${checkinIcon}</span>
              <a href="/stardust/list?member_id=${escHtml(uid)}" title="星辰明细" aria-label="星辰明细">${ICONS.stardust || ""}</a>
              <a href="/setting" title="设置" aria-label="个人设置">${ICONS.tools || ""}</a>
              <a href="/api/account/signOut" title="登出" aria-label="登出">${ICONS.doorOut || ""}</a>
            </div>
          </div>
        </div>
        <div class="user-stat">
          <div class="stat-block">
            <a href="/progress" data-nsc-stat="level"${levelTipAttr}>${ICONS.award || ""}<span>等级 ${escHtml(displayLevel)}</span></a>
            <a href="/credit" data-nsc-stat="legs">${ICONS.leg || ""}<span>鸡腿 ${escHtml(legs)}</span></a>
            <a href="/stardust/list?member_id=${escHtml(uid)}" data-nsc-stat="stars">${ICONS.stardust || ""}<span>星辰 ${escHtml(stars)}</span></a>
            <a href="/notification" data-nsc-stat="notif">${ICONS.bell || ""}<span>通知</span><span class="notify-count" style="display:${unreadTotal > 0 ? "inline-flex" : "none"};">${unreadTotal}</span></a>
          </div>
          <div class="stat-block">
            <a href="/space/${escHtml(uid)}#discussions" data-nsc-stat="posts">${ICONS.home || ""}<span>主题帖 ${escHtml(posts)}</span></a>
            <a href="/space/${escHtml(uid)}#comments" data-nsc-stat="comments">${ICONS.reply || ""}<span>评论数 ${escHtml(comments)}</span></a>
            <a href="/fans?type=fans" data-nsc-stat="fans">${ICONS.opOnly || ""}<span>粉丝 ${escHtml(fans)}</span></a>
            <a href="/space/${escHtml(uid)}#collections" data-nsc-stat="collections">${ICONS.bookmark || ""}<span>收藏 ${escHtml(collections)}</span></a>
          </div>
        </div>
      `;
      const signBtn = card.querySelector('span[title="签到"]');
      if (signBtn && typeof signBtn.addEventListener === "function") {
        signBtn.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            signBtn.click();
          }
        });
      }
      const privBtn = card.querySelector(".nsc-menu-privacy-btn");
      if (privBtn && typeof privBtn.addEventListener === "function") {
        privBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof toggleRightNickPrivacy === "function") toggleRightNickPrivacy();
        });
      }
      containerEl.appendChild(card);
      if (typeof bindUserCardStatLinks === "function") bindUserCardStatLinks(card);
      if (typeof syncRightNickPrivacyUi === "function") syncRightNickPrivacyUi(containerEl);
    } else {
      const nameLink = card.querySelector(".Username");
      if (nameLink && name && !/^用户#/.test(name)) nameLink.textContent = name;
      const setStat = (key, text) => {
        const sp = card.querySelector(`[data-nsc-stat="${key}"] > span`);
        if (sp) sp.textContent = text;
      };
      if (displayLevel !== "--") {
        setStat("level", `等级 ${displayLevel}`);
        const lvLink = card.querySelector('[data-nsc-stat="level"]');
        if (lvLink) {
          if (effLevelInfo && effLevelInfo.tooltip) lvLink.title = effLevelInfo.tooltip;
          else lvLink.removeAttribute("title");
        }
      }
      if (legs !== "--") setStat("legs", `鸡腿 ${legs}`);
      if (stars !== "--") setStat("stars", `星辰 ${stars}`);
      if (posts !== "--") setStat("posts", `主题帖 ${posts}`);
      if (comments !== "--") setStat("comments", `评论数 ${comments}`);
      if (fans !== "--") setStat("fans", `粉丝 ${fans}`);
      if (collections !== "--") setStat("collections", `收藏 ${collections}`);
      if (typeof syncRightNickPrivacyUi === "function") syncRightNickPrivacyUi(containerEl);
    }
    if (typeof syncNotificationUserBadge === "function") syncNotificationUserBadge();
    return card;
  }

  function parseBookmarkUrl(value) {
    const raw = value.trim();
    if (!raw) return { url: "" };
    if (/[\r\n]/.test(raw)) return null;
    const link = parseSingleMarkdownLink(raw);
    const target = link?.url || raw;
    if (/[\s<>\\]|\]\(/.test(target) || target.replace(_CTRL_CHARS_RE, "") !== target) return null;
    const hasHttpPrefix = /^https?:\/\/[^/?#]/i.test(target);
    if (link) {
      if (!hasHttpPrefix || /^https?:\/\/https?:\/\//i.test(target)) return null;
    } else {
      // Don't send malformed Markdown or another scheme through the bare-host fallback.
      if (/^!?\[/.test(raw)) return null;
      if (/^[a-z][a-z\d+.-]*:/i.test(raw) && !hasHttpPrefix &&
          !/^(?:localhost|[^:/?#@]+\.[^:/?#@]+):\d+(?:[/?#]|$)/i.test(raw)) return null;
    }
    const url = sanitizeExternalHttpUrl(target, !link);
    return url ? { url, markdownTitle: link?.title } : null;
  }

  function bindBookmarkForm({ nameInput, urlInput, errEl, button, shops, excludeIdx = -1, commit, cancel }) {
    const invalidUrl = "网址格式无效（请输入网址或单条 Markdown 链接）";
    const showError = (message = "") => {
      errEl.textContent = message;
      errEl.style.display = message ? "block" : "none";
    };
    let autoTitle = null;
    const readDraft = () => {
      const parsed = parseBookmarkUrl(urlInput.value);
      if (parsed?.markdownTitle !== undefined) {
        urlInput.value = parsed.url;
        // An existing or manually entered title wins over the link label.
        if (!nameInput.value.trim() || nameInput.value === autoTitle) {
          nameInput.value = autoTitle = parsed.markdownTitle;
        }
      }
      return parsed;
    };
    const submit = () => {
      const parsed = readDraft();
      if (!parsed) return showError(invalidUrl);
      const { url } = parsed;
      const name = nameInput.value.trim() || (url ? new URL(url, location.origin).hostname : "");
      if (!name) return showError("请至少填写名称或网址");
      const urlKey = (value) => value ? new URL(value, location.origin).href : "";
      const key = urlKey(url);
      const duplicate = shops.some((shop, idx) => {
        if (idx === excludeIdx || !shop) return false;
        const other = urlKey(sanitizeExternalHttpUrl(shop.url, true));
        return key ? key === other : !other && String(shop.name || "").trim().toLowerCase() === name.toLowerCase();
      });
      if (duplicate) return showError(url ? "已存在相同网址" : "已存在同名书签");
      commit({ name, url });
    };
    nameInput.addEventListener("input", () => { autoTitle = null; showError(); });
    const updateDraft = (event) => {
      if (event.isComposing) return;
      showError();
      readDraft();
    };
    urlInput.addEventListener("input", updateDraft);
    urlInput.addEventListener("compositionend", updateDraft);
    urlInput.addEventListener("paste", (event) => {
      // A single-line input strips line breaks on paste; don't let that merge multiple lines.
      if (/[\r\n]/.test(event.clipboardData?.getData("text/plain").trim() || "")) {
        event.preventDefault();
        showError(invalidUrl);
      }
    });
    button.addEventListener("click", submit);
    [nameInput, urlInput].forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.isComposing) return;
        if (event.key === "Enter") { event.preventDefault(); submit(); }
        else if (event.key === "Escape" && cancel) cancel();
      });
    });
  }

  let _editingBookmarkIdx = -1;
  let _bookmarkGroupFilter = "all";
  const BOOKMARK_GROUPS = [
    { id: "common", label: "常用" },
    { id: "tutorial", label: "教程" },
    { id: "tool", label: "工具" },
    { id: "other", label: "其他" },
  ];

  function renderRightPanelModeContent(mode, tabsEl, scrollEl) {
    if (!scrollEl) return;
    if (tabsEl) tabsEl.style.display = "none";
    scrollEl.innerHTML = "";

    const rightServicesOn = typeof isPluginEnabled !== "function" || isPluginEnabled("plugins/core-right-services.js");
    if (rightServicesOn && mode === "restock" && typeof window.nscRenderRestockMonitor === "function") {
      window.nscRenderRestockMonitor(scrollEl);
      return;
    }
    if (rightServicesOn && mode === "mail" && typeof window.nscRenderSeekMailPanel === "function") {
      window.nscRenderSeekMailPanel(scrollEl);
      return;
    }

    if (mode === "cards") {
      const shops = Array.isArray(state.cardShops) ? state.cardShops : [];
      const normGroup = (g) => (BOOKMARK_GROUPS.some((x) => x.id === g) ? g : "common");
      const groupLabel = (g) => (BOOKMARK_GROUPS.find((x) => x.id === normGroup(g)) || BOOKMARK_GROUPS[0]).label;
      const defaultAddGroup = _bookmarkGroupFilter !== "all" ? _bookmarkGroupFilter : "common";

      const formBox = document.createElement("div");
      formBox.style.cssText = "padding:9px 10px;border-radius:10px;background:var(--nsc-bg-card);border:1px solid var(--nsc-border);margin-bottom:8px;display:flex;flex-direction:column;gap:6px;";
      formBox.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--nsc-text);display:inline-flex;align-items:center;gap:5px;">
            <span style="display:inline-flex;width:13px;height:13px;color:var(--nsc-accent);">${ICONS.bookmark}</span>
            书签
          </span>
          <span style="font-size:10.5px;color:var(--nsc-muted);">${shops.length} 条</span>
        </div>
        <div class="nsc-ns-switch" id="nsc-bm-group-seg" style="width:100%;" role="group" aria-label="书签分组">
          <button type="button" class="nsc-ns-switch-item ${_bookmarkGroupFilter === "all" ? "is-active" : ""}" data-bm-grp="all" style="flex:1;padding:3px 4px;">全部</button>
          ${BOOKMARK_GROUPS.map((g) => `<button type="button" class="nsc-ns-switch-item ${_bookmarkGroupFilter === g.id ? "is-active" : ""}" data-bm-grp="${g.id}" style="flex:1;padding:3px 4px;">${g.label}</button>`).join("")}
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <input type="text" class="nsc-search-input" id="nsc-card-name" autocomplete="off" data-lpignore="true" placeholder="名称或备忘（如 某VPS / 节点）" style="flex:1;height:25px;font-size:11.5px;" />
          <select id="nsc-card-group" class="nsc-search-input" style="width:62px;flex:0 0 62px;height:25px;padding:0 4px;font-size:11px;cursor:pointer;" title="选择书签分组">
            ${BOOKMARK_GROUPS.map((g) => `<option value="${g.id}" ${defaultAddGroup === g.id ? "selected" : ""}>${g.label}</option>`).join("")}
          </select>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <input type="text" class="nsc-search-input" id="nsc-card-url" autocomplete="off" data-lpignore="true" placeholder="网址或 Markdown 链接（可选）" title="可粘贴一条 Markdown 链接；已填写的名称优先" style="flex:1;height:25px;font-size:11.5px;" />
          <button type="button" class="nsc-mac-btn primary" id="nsc-card-add" style="height:25px;padding:0 10px;font-size:11.5px;">添加</button>
        </div>
        <div id="nsc-card-err" class="nsc-inline-err" style="display:none;font-size:11px;"></div>
      `;
      formBox.querySelectorAll("[data-bm-grp]").forEach((btn) => {
        btn.addEventListener("click", () => {
          _bookmarkGroupFilter = btn.dataset.bmGrp || "all";
          _editingBookmarkIdx = -1;
          renderRightBody();
        });
      });
      const nameInput = formBox.querySelector("#nsc-card-name");
      const urlInput = formBox.querySelector("#nsc-card-url");
      const groupSelect = formBox.querySelector("#nsc-card-group");
      const errEl = formBox.querySelector("#nsc-card-err");
      bindBookmarkForm({
        nameInput, urlInput, errEl, shops, button: formBox.querySelector("#nsc-card-add"),
        commit: ({ name, url }) => {
          const group = normGroup(groupSelect ? groupSelect.value : defaultAddGroup);
          state.cardShops = [{ name, url, group, pinned: false }, ...shops];
          _editingBookmarkIdx = -1;
          saveJson(LS.CARD_SHOPS, state.cardShops);
          renderRightBody();
        },
      });
      scrollEl.appendChild(formBox);

      const indexedEntries = shops
        .map((shop, idx) => ({ shop, idx, group: normGroup(shop && shop.group), pinned: Boolean(shop && shop.pinned) }))
        .filter((entry) => _bookmarkGroupFilter === "all" || entry.group === _bookmarkGroupFilter)
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.idx - b.idx);

      if (indexedEntries.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        empty.textContent = shops.length === 0 ? "暂无书签，可在上方添加" : `「${groupLabel(_bookmarkGroupFilter)}」分组暂无书签`;
        scrollEl.appendChild(empty);
        return;
      }

      indexedEntries.forEach(({ shop, idx, group, pinned }) => {
        const safeHref = sanitizeExternalHttpUrl(shop.url, true);
        const row = document.createElement("div");
        row.className = "nsc-bm-item" + (pinned ? " is-pinned" : "");
        if (_editingBookmarkIdx === idx) {
          row.style.background = "var(--nsc-hover)";
          row.style.borderColor = "var(--nsc-accent)";
          row.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;gap:5px;">
                <input type="text" class="nsc-search-input nsc-bm-edit-name" autocomplete="off" data-lpignore="true" placeholder="名称..." style="flex:1;height:25px;font-size:11.5px;" />
                <select class="nsc-search-input nsc-bm-edit-group" style="width:62px;flex:0 0 62px;height:25px;padding:0 4px;font-size:11px;">
                  ${BOOKMARK_GROUPS.map((g) => `<option value="${g.id}" ${group === g.id ? "selected" : ""}>${g.label}</option>`).join("")}
                </select>
              </div>
              <input type="text" class="nsc-search-input nsc-bm-edit-url" autocomplete="off" data-lpignore="true" placeholder="网址或 Markdown 链接（可选）" title="可粘贴一条 Markdown 链接；已填写的名称优先" style="height:25px;font-size:11.5px;" />
              <div class="nsc-bm-edit-err nsc-inline-err" style="display:none;font-size:10.5px;"></div>
              <div style="display:flex;justify-content:flex-end;gap:5px;">
                <button type="button" class="nsc-mini-btn nsc-bm-edit-cancel">取消</button>
                <button type="button" class="nsc-mac-btn primary nsc-bm-edit-save" style="height:24px;padding:0 10px;font-size:11px;">保存</button>
              </div>
            </div>
          `;
          const eName = row.querySelector(".nsc-bm-edit-name");
          const eUrl = row.querySelector(".nsc-bm-edit-url");
          const eGrp = row.querySelector(".nsc-bm-edit-group");
          const eErr = row.querySelector(".nsc-bm-edit-err");
          eName.value = shop.name || "";
          eUrl.value = safeHref || "";
          const cancel = () => {
            _editingBookmarkIdx = -1;
            renderRightBody();
          };
          row.querySelector(".nsc-bm-edit-cancel").addEventListener("click", cancel);
          bindBookmarkForm({
            nameInput: eName, urlInput: eUrl, errEl: eErr, shops, excludeIdx: idx, cancel,
            button: row.querySelector(".nsc-bm-edit-save"),
            commit: ({ name, url }) => {
              const nextList = [...shops];
              nextList[idx] = { ...shop, name, url, group: normGroup(eGrp ? eGrp.value : group), pinned };
              state.cardShops = nextList;
              _editingBookmarkIdx = -1;
              saveJson(LS.CARD_SHOPS, state.cardShops);
              renderRightBody();
            },
          });
          scrollEl.appendChild(row);
          return;
        }

        row.style.cursor = safeHref ? "pointer" : "default";
        const subDesc = safeHref ? safeHref : "文字备忘";
        row.innerHTML = `
          <div class="nsc-bm-main">
            <span class="nsc-bm-ico-wrap">${safeHref ? ICONS.links : ICONS.bookmark}</span>
            <div class="nsc-qq-info">
              <div style="display:flex;align-items:center;gap:4px;min-width:0;">
                <span class="nsc-qq-name"></span>
                ${_bookmarkGroupFilter === "all" ? `<span class="nsc-badge-read" style="font-size:9.5px;padding:0 4px;">${escHtml(groupLabel(group))}</span>` : ""}
                ${pinned ? `<span class="nsc-bm-pin-mark" title="已置顶">${ICONS.pinSolid}</span>` : ""}
              </div>
              <div class="nsc-qq-sub"></div>
            </div>
          </div>
          <div class="nsc-bm-acts">
            <button type="button" class="nsc-bm-act-btn nsc-bm-pin-btn ${pinned ? "is-pinned" : ""}" title="${pinned ? "取消置顶" : "置顶"}">${pinned ? ICONS.pinSolid : ICONS.pin}</button>
            ${safeHref ? `<a class="nsc-bm-act-btn" href="${escHtml(safeHref)}" target="_blank" rel="noopener noreferrer" title="新标签打开">${ICONS.external}</a>` : ""}
            <button type="button" class="nsc-bm-act-btn nsc-bm-edit-btn" title="编辑">${ICONS.edit}</button>
            <button type="button" class="nsc-bm-act-btn danger nsc-bm-del-btn" title="删除">${ICONS.trash}</button>
          </div>
        `;
        row.querySelector(".nsc-qq-name").textContent = shop.name || safeHref;
        row.querySelector(".nsc-qq-sub").textContent = subDesc;
        row.querySelector(".nsc-bm-pin-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          const nextList = [...shops];
          nextList[idx] = { ...shop, group, pinned: !pinned };
          state.cardShops = nextList;
          saveJson(LS.CARD_SHOPS, state.cardShops);
          renderRightBody();
        });
        row.querySelector(".nsc-bm-edit-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          _editingBookmarkIdx = idx;
          renderRightBody();
        });
        row.querySelector(".nsc-bm-del-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          if (_editingBookmarkIdx === idx) _editingBookmarkIdx = -1;
          else if (_editingBookmarkIdx > idx) _editingBookmarkIdx -= 1;
          state.cardShops = shops.filter((_, i) => i !== idx);
          saveJson(LS.CARD_SHOPS, state.cardShops);
          renderRightBody();
        });
        if (safeHref) {
          row.addEventListener("click", (e) => {
            if (e.target.closest("a, button")) return;
            openExternalUrl(safeHref);
          });
        }
        scrollEl.appendChild(row);
      });
      return;
    }
  }

  function renderRightBody() {
    const container = document.getElementById("nsc-right-scroll");
    if (!container) return;
    const panelMode = state.rightPanelMode || "social";
    if (panelMode !== "restock" && typeof state._closeRestockStream === "function") {
      state._closeRestockStream();
    }
    const tabsEl = document.getElementById("nsc-right-tabs");
    if (tabsEl) tabsEl.style.display = panelMode === "social" ? "" : "none";
    if (panelMode !== "social") {
      renderRightPanelModeContent(panelMode, tabsEl, container);
      return;
    }
    container.innerHTML = "";

    if (state.rightTab === "hot") {
      const toolbar = document.createElement("div");
      toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:4px;";
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "realtime", label: "实时" },
        { id: "daily", label: "日榜" },
        { id: "weekly", label: "周榜" },
      ].forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (state.hotTab === opt.id ? " is-active" : "");
        b.textContent = opt.label;
        b.addEventListener("click", () => {
          state.hotTab = opt.id;
          safeSetLs(LS.HOT_TAB, opt.id);
          if (!state.hotCache[opt.id]) fetchHotPosts(opt.id);
          else renderRightBody();
        });
        seg.appendChild(b);
      });
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-icon-refresh-btn" + (state.hotLoading ? " is-spinning" : "");
      refBtn.disabled = Boolean(state.hotLoading);
      refBtn.title = "刷新";
      refBtn.setAttribute("aria-label", "刷新");
      refBtn.innerHTML = ICONS.refresh;
      refBtn.addEventListener("click", () => fetchHotPosts(state.hotTab, true));
      toolbar.appendChild(seg);
      toolbar.appendChild(refBtn);
      container.appendChild(toolbar);

      const hotKey = ["realtime", "daily", "weekly"].includes(state.hotTab) ? state.hotTab : "realtime";
      const cached = Object.prototype.hasOwnProperty.call(state.hotCache, hotKey) ? state.hotCache[hotKey] : null;
      if (state.hotLoading && !cached) {
        const tip = document.createElement("div");
        tip.style.cssText = "padding:20px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        tip.textContent = "正在加载 NodeSeek 热榜...";
        container.appendChild(tip);
        return;
      }

      const list = ((cached && cached.items) || []).filter((x) => !isMemberHidden(x.author));
      if (list.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
        empty.textContent = state.hotError ? `热榜加载失败 (${state.hotError})` : "暂无热榜数据，点击刷新";
        container.appendChild(empty);
        return;
      }

      list.forEach((it, idx) => {
        const row = document.createElement("div");
        row.className = "nsc-hot-row" + (state.currentPostId === it.postId ? " is-selected" : "");
        const rankCls = idx === 0 ? "rank1" : idx === 1 ? "rank2" : idx === 2 ? "rank3" : "";
        row.innerHTML = `
          <span class="nsc-hot-rank ${rankCls}">${idx + 1}</span>
          <div style="flex:1;min-width:0;">
            <div class="nsc-hot-title"></div>
            <div style="font-size:10.5px;color:var(--nsc-muted);margin-top:2px;">${escHtml(it.author)} · 回复 ${escHtml(String(it.replies))} · 热度 ${escHtml(String(it.score))}</div>
          </div>
        `;
        row.querySelector(".nsc-hot-title").textContent = it.title;
        row.addEventListener("click", () => openPostInChat(it));
        container.appendChild(row);
      });
      return;
    }

    if (state.rightTab === "friends") {
      const mergedMap = new Map();
      for (const f of state.friends) {
        if (!isBlacklisted(f.name)) mergedMap.set(f.name, f);
      }
      for (const f of state.followData.items) {
        if (!state.removedFriends.has(f.name) && !isBlacklisted(f.name) && !mergedMap.has(f.name)) {
          mergedMap.set(f.name, f);
        }
      }
      renderUserListPane(container, Array.from(mergedMap.values()), state.followData, "好友", (u) => {
        toggleFriend(u);
      });
      return;
    }

    if (state.rightTab === "fans") {
      const visibleFans = state.fansData.items.filter((u) => !isMemberHidden(u.name));
      renderUserListPane(container, visibleFans, state.fansData, "粉丝", (u) => {
        state.removedFans.add(u.name);
        applyMessageFilters();
        renderRightBody();
      });
      return;
    }

    const addBox = document.createElement("div");
    addBox.style.cssText = "display:flex;align-items:center;gap:5px;margin-bottom:7px;";
    addBox.innerHTML = `
      <input type="text" class="nsc-search-input" id="nsc-blk-input" name="nsc_blk_user" autocomplete="off" data-lpignore="true" data-form-type="other" placeholder="输入用户名添加屏蔽..." style="flex:1;height:26px;" />
      <button type="button" class="nsc-mini-btn" id="nsc-blk-add-btn" style="height:26px;padding:0 10px;">屏蔽</button>
    `;
    container.appendChild(addBox);

    const toolbar = document.createElement("div");
    toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:5px;";
    toolbar.innerHTML = `
      <span id="nsc-blk-status" style="font-size:11px;color:var(--nsc-muted);">共 ${state.blacklist.length} 人</span>
      <div style="display:inline-flex;align-items:center;gap:5px;">
        <button type="button" class="nsc-icon-refresh-btn${state.blockListState.loading ? " is-spinning" : ""}" id="nsc-blk-ref" title="刷新" aria-label="刷新" ${state.blockListState.loading ? "disabled" : ""}>${ICONS.refresh}</button>
        <a class="nsc-mini-btn" href="/setting#block" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">设置<span class="nsc-ext-ico">${ICONS.external}</span></a>
      </div>
    `;
    container.appendChild(toolbar);

    const blkInput = addBox.querySelector("#nsc-blk-input");
    const blkAddBtn = addBox.querySelector("#nsc-blk-add-btn");
    const blkStatus = toolbar.querySelector("#nsc-blk-status");
    const doAddBlock = async () => {
      const targetName = blkInput.value.trim();
      if (!targetName) return;
      blkAddBtn.disabled = true;
      blkAddBtn.textContent = "提交";
      const res = await setOfficialBlock({ name: targetName }, true);
      blkAddBtn.disabled = false;
      blkAddBtn.textContent = "屏蔽";
      if (res && !res.ok) {
        blkStatus.textContent = res.message || "屏蔽失败";
        blkStatus.style.color = "var(--nsc-danger, #ff3b30)";
      } else {
        blkInput.value = "";
      }
    };
    blkAddBtn.addEventListener("click", doAddBlock);
    blkInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doAddBlock();
      }
    });
    toolbar.querySelector("#nsc-blk-ref").addEventListener("click", () => fetchServerBlockList(false));

    if (state.blockListState.loading && state.blacklist.length === 0) {
      const tip = document.createElement("div");
      tip.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      tip.textContent = "正在同步服务器黑名单...";
      container.appendChild(tip);
      return;
    }

    if (state.blockListState.error && state.blacklist.length === 0) {
      const errTip = document.createElement("div");
      errTip.style.cssText = "padding:14px 8px;text-align:center;font-size:12px;color:var(--nsc-danger, #ff3b30);";
      errTip.textContent = `加载黑名单失败: ${state.blockListState.error}`;
      container.appendChild(errTip);
      return;
    }

    if (state.blacklist.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:18px 8px;text-align:center;font-size:12px;color:var(--nsc-muted);";
      empty.textContent = "黑名单为空，可上方输入用户名或在名片中添加屏蔽";
      container.appendChild(empty);
      return;
    }
    for (const b of state.blacklist) {
      const bFallback = b.uid ? `/avatar/${b.uid}.png` : "/static/image/favicon/android-chrome-192x192.png";
      const bAvatar = (b.avatar && typeof safeUrl === "function" ? safeUrl(b.avatar, true) : "") || bFallback;
      const row = document.createElement("div");
      row.className = "nsc-qq-item";
      row.innerHTML = `
        <div class="nsc-qq-main">
          <img class="nsc-qq-avatar" src="${escHtml(bAvatar)}" loading="lazy" decoding="async" />
          <div class="nsc-qq-info">
            <div class="nsc-qq-name"></div>
            <div class="nsc-qq-sub">${b.uid ? `UID: ${escHtml(String(b.uid))} · 已屏蔽` : "已屏蔽"}</div>
          </div>
          <button type="button" class="nsc-mini-btn">解除</button>
        </div>
      `;
      row.querySelector(".nsc-qq-name").textContent = b.name;
      const unblkBtn = row.querySelector("button");
      unblkBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        unblkBtn.disabled = true;
        unblkBtn.textContent = "...";
        const res = await setOfficialBlock(b, false);
        if (res && !res.ok) {
          unblkBtn.disabled = false;
          unblkBtn.textContent = "解除";
          blkStatus.textContent = res.message || "移出失败";
          blkStatus.style.color = "var(--nsc-danger, #ff3b30)";
        }
      });
      row.querySelector(".nsc-qq-main").addEventListener("click", (e) => {
        if (!e.target.closest("button")) openUserProfileModal(b);
      });
      container.appendChild(row);
    }
  }
