  async function loadMessageRows(peer, uid, signal, targetUnread = state.totalMessageUnread, requiredIds = null) {
    const rows = [];
    const seen = new Set();
    const seenMsgIds = new Set();
    const expectedUnread = typeof targetUnread === "number" && Number.isSafeInteger(targetUnread) && targetUnread >= 0
      ? targetUnread
      : null;
    const reqSet = requiredIds && requiredIds.size > 0 ? requiredIds : null;
    let unreadFound = 0;
    let streamUnreadFound = 0;
    let consecutiveZeroUnreadPages = 0;
    let cappedByServer = false;
    let scanComplete = false;
    for (let page = 1; page <= 20; page++) {
      const url = peer === 5230
        ? `/api/notification/message/with/5230${page === 1 ? "" : `?page=${page}`}`
        : `/api/notification/message/list?page=${page}`;
      try {
        const json = await fetchJsonWithTimeout(url, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include", cache: "no-store", timeoutMs: 12000, signal,
        });
        if (signal?.aborted) return { rows: [], error: null, cappedByServer: false, scanComplete: false };
        const pageRows = json?.msgArray;
        if (json?.success === false || !Array.isArray(pageRows)) throw new Error("消息列表响应无效");
        let added = 0;
        let pageUnreadFound = 0;
        for (const row of pageRows) {
          if (!row) continue;
          const id = parseUnreadCount(row, "id");
          const key = id || `${row.sender_id}:${row.receiver_id}:${row.created_at}:${row.content}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (id) seenMsgIds.add(id);
          added++;
          const owner = messagePeerId(row, uid, peer);
          const isIncomingUnread = Boolean(owner && messageViewed(row) === false && incomingMessageId(row, uid));
          if (isIncomingUnread) streamUnreadFound++;
          if (owner && (peer !== null || owner !== 5230)) {
            rows.push({ row, owner });
            if (isIncomingUnread) {
              unreadFound++;
              pageUnreadFound++;
            }
          }
        }
        if (pageUnreadFound === 0) consecutiveZeroUnreadPages++;
        else consecutiveZeroUnreadPages = 0;
        if (page > 1 && pageRows.length >= 20 && !added) {
          if (peer === 5230) cappedByServer = true;
          else scanComplete = true;
          break;
        }
        if (pageRows.length < 20 || !added) {
          scanComplete = true;
          break;
        }
        const reqSatisfied = !reqSet || [...reqSet].every((id) => seenMsgIds.has(id));
        if (expectedUnread !== null && (unreadFound >= expectedUnread || streamUnreadFound >= expectedUnread) && reqSatisfied) {
          scanComplete = true;
          break;
        }
        // Official /api/notification/message/with/5230 ignores ?page=2 and caps at the latest 100 rows.
        if (peer === 5230 && page === 1 && pageRows.length >= 100 && reqSatisfied && (expectedUnread === null || unreadFound < expectedUnread)) {
          cappedByServer = true;
          break;
        }
        // Avoid 20-page PM refresh storm (and 429 rate-limits) when 5230 already hit its 100-row cap
        // and the latest pages (page >= 5 with >= 3 consecutive zero-unread PM pages) show no further unread PMs.
        if (
          peer === null &&
          page >= 5 &&
          consecutiveZeroUnreadPages >= 3 &&
          reqSatisfied &&
          state.sysNoticeList?.loaded &&
          state.sysNoticeList?.cappedByServer
        ) {
          scanComplete = true;
          break;
        }
      } catch (err) {
        if (page === 1 || err?.name === "AbortError") throw err;
        return { rows, error: err.message, cappedByServer, scanComplete: false };
      }
    }
    return { rows, error: null, cappedByServer, scanComplete };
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
    store._foregroundLoading = !silent;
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
      store.fetchedAt = Date.now();
      store.cappedByServer = Boolean(result.cappedByServer);
      store.scanComplete = Boolean(result.scanComplete);
      store.error = result.error;
      return true;
    } catch (err) {
      if (current() && (!silent || generation === state.messageCountGeneration) && err?.name !== "AbortError") store.error = err.message;
    } finally {
      if (current()) {
        store.loading = false;
        store._foregroundLoading = false;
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

  let _pmConvCtrl = null;
  function abortPmConversationFetch() {
    if (_pmConvCtrl) {
      try { _pmConvCtrl.abort(); } catch (_) {}
      _pmConvCtrl = null;
    }
  }

  function clearPostRoomState() {
    abortPmConversationFetch();
    if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
    if (typeof disconnectBadgeObserver === "function") disconnectBadgeObserver();
    const msgsEl = typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-chat-messages")
      : null;
    if (msgsEl && msgsEl.classList) msgsEl.classList.remove("is-tall-thread");
    const rankBadgeEl = typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-chat-rank-badge")
      : null;
    if (rankBadgeEl) {
      rankBadgeEl.innerHTML = "";
      rankBadgeEl.style.display = "none";
    }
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

  async function openPmConversation(peer, { silent = false } = {}) {
    if (!peer || !peer.uid) return;
    const peerUid = String(peer.uid).trim();
    if (!/^[1-9]\d*$/.test(peerUid)) return;
    detectCurrentUser();
    const uid = notificationAccountId();
    const reqSeq = ++state.chatViewSeq;
    const current = () => uid === notificationAccountId() && reqSeq === state.chatViewSeq && state.activePmPeer?.uid === peerUid;
    const samePeer = Boolean(state.activePmPeer && state.activePmPeer.uid === peerUid);
    clearPostRoomState();
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    _pmConvCtrl = ctrl;
    state.activePmPeer = {
      uid: peerUid,
      name: peer.name || peer.author || `用户 ${peerUid}`,
      avatar: (typeof safeUrl === "function" ? safeUrl(peer.avatar, true) : "") || `/avatar/${peerUid}.png`,
    };
    if (!silent && typeof updateTopicListSelection === "function") updateTopicListSelection(peerUid);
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
      const json = await apiGetJson(`/api/notification/message/with/${encodeURIComponent(peerUid)}`, ctrl ? { signal: ctrl.signal } : {});
      if (_pmConvCtrl === ctrl) _pmConvCtrl = null;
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
        markMessageRowsRead("pm", state.pmList, _pmListGuard, null, unreadIds, applyPmRows, rows, { verifyPeerUid: owner }).catch(() => {});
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
      if (typeof bindCollapsibleBlockquotes === "function") bindCollapsibleBlockquotes(pmBubble);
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

  async function markMessageRowsRead(kind, store, guard, peer, ids, applyRows, openedRows = null, opts = {}) {
    const uid = notificationAccountId();
    const getStore = () => peer === null ? state.pmList : state.sysNoticeList;
    const ownsStore = () => uid === notificationAccountId() && getStore() === store;
    const verifyPeerUid = opts && Number(opts.verifyPeerUid) > 0 ? Number(opts.verifyPeerUid) : 0;
    while (ownsStore() && (state.pmList.marking || state.sysNoticeList.marking)) {
      if (store.marking && !verifyPeerUid && !openedRows) {
        if (!(store._pendingMsgIds instanceof Set)) store._pendingMsgIds = new Set();
        for (const rawId of (ids || [])) {
          const n = Number(rawId);
          if (Number.isSafeInteger(n) && n > 0) store._pendingMsgIds.add(n);
        }
        await store.marking;
        if (!uid || !ownsStore()) return;
        if (!(store._pendingMsgIds instanceof Set) || store._pendingMsgIds.size === 0) return;
        const batch = [...store._pendingMsgIds];
        store._pendingMsgIds.clear();
        return markMessageRowsRead(kind, store, guard, peer, batch, applyRows);
      }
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
    const prevTotal = typeof state.totalMessageUnread === "number" ? state.totalMessageUnread : null;
    const prevGen = state.messageCountGeneration;
    return runNotificationMark(kind, store, _markGuards[kind], ownsStore, async (signal, current) => {
      await postNotificationViewed("/api/notification/message/markViewed", { messages: [...targetIds] }, signal);
      if (!current()) return;
      const otherKnownUnread = other.accountId === uid && other.loaded ? other.unreadMsgIds.length : 0;
      const channelTarget = typeof state.totalMessageUnread === "number"
        ? Math.max(0, state.totalMessageUnread - otherKnownUnread - targetIds.size)
        : state.totalMessageUnread;
      let result = null;
      let counts = null;
      let total = null;

      if (verifyPeerUid > 0) {
        const verifyPeerOnce = async () => {
          const peerJson = await fetchJsonWithTimeout(`/api/notification/message/with/${encodeURIComponent(String(verifyPeerUid))}`, {
            headers: { Accept: "application/json, text/plain, */*" },
            credentials: "include",
            cache: "no-store",
            timeoutMs: 12000,
            signal,
          });
          if (!current()) return null;
          const peerRows = Array.isArray(peerJson?.msgArray) ? peerJson.msgArray : null;
          if (peerJson?.success === false || !peerRows) throw new Error("私信对话校验响应无效");
          const confirmed = new Set(
            peerRows
              .filter((row) => row && messageViewed(row) === true)
              .map((row) => incomingMessageId(row, uid))
              .filter(Boolean)
          );
          return [...targetIds].filter((id) => !confirmed.has(id));
        };
        let unconfirmed = await verifyPeerOnce();
        if (!current()) return;
        if (unconfirmed && unconfirmed.length > 0) {
          const waited = await waitWithSignal(350, signal);
          if (!waited || !current()) return;
          unconfirmed = await verifyPeerOnce();
          if (!current()) return;
        }
        if (unconfirmed && unconfirmed.length > 0) {
          throw new Error("部分消息未确认已读，请刷新后重试");
        }
        result = await loadMessageRows(null, uid, signal, channelTarget, null);
        if (!current()) return;
        counts = await loadUnreadCounts(signal).catch(() => null);
        if (!current()) return;
        total = parseUnreadCount(counts, "message");
      } else {
        const collectUnconfirmed = (res) => {
          const confirmed = new Set(
            res.rows
              .filter(({ row }) => messageViewed(row) === true)
              .map(({ row }) => incomingMessageId(row, uid))
          );
          const stillUnread = new Set(
            res.rows
              .filter(({ row }) => messageViewed(row) === false)
              .map(({ row }) => incomingMessageId(row, uid))
          );
          return {
            unconfirmed: [...targetIds].filter((id) => !confirmed.has(id)),
            stillUnread,
          };
        };
        result = await loadMessageRows(peer, uid, signal, channelTarget, targetIds);
        if (!current()) return;
        let check = collectUnconfirmed(result);
        if (check.unconfirmed.length > 0) {
          const waited = await waitWithSignal(350, signal);
          if (!waited || !current()) return;
          result = await loadMessageRows(peer, uid, signal, channelTarget, targetIds);
          if (!current()) return;
          check = collectUnconfirmed(result);
        }
        if (check.unconfirmed.length > 0) {
          const canCheckCapEviction = Boolean(
            peer === 5230 &&
            result.cappedByServer &&
            prevTotal !== null &&
            check.unconfirmed.every((id) => !check.stillUnread.has(id))
          );
          if (!canCheckCapEviction) {
            throw new Error("部分消息未确认已读，请刷新后重试");
          }
          counts = await loadUnreadCounts(signal).catch(() => null);
          if (!current()) return;
          total = parseUnreadCount(counts, "message");
          if (total === null || total > prevTotal - check.unconfirmed.length) {
            throw new Error("部分消息未确认已读，请刷新后重试");
          }
        } else {
          counts = await loadUnreadCounts(signal).catch(() => null);
          if (!current()) return;
          total = parseUnreadCount(counts, "message");
        }
      }

      if (total !== null) {
        state.totalMessageUnread = total;
        state.messageCountGeneration = Symbol();
      }
      applyRows(store, result.rows, uid);
      store.accountId = uid;
      store.loaded = true;
      store.fetchedAt = Date.now();
      store.cappedByServer = Boolean(result.cappedByServer);
      store.scanComplete = Boolean(result.scanComplete);
      store.error = result.error;
      store.countGeneration = state.messageCountGeneration;
      let otherRefresh = null;
      const canReuseSyncedPm = Boolean(
        peer === 5230 &&
        total !== null &&
        prevTotal !== null &&
        prevGen != null &&
        prevTotal - total === targetIds.size &&
        other.loaded &&
        !other.error &&
        !other.loading &&
        other.scanComplete &&
        other.accountId === uid &&
        other.countGeneration === prevGen
      );
      if (canReuseSyncedPm) {
        other.countGeneration = state.messageCountGeneration;
        if (state._messageSettlingGeneration === state.messageCountGeneration) {
          state._messageSettlingGeneration = null;
        }
      } else if (total > 0) {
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
