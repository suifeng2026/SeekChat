  const _postRoomCache = new Map();
  const MAX_POST_ROOM_CACHE = 10;
  const _expandedThreadFloors = new Set();
  const _roleBadgeCache = new Map();
  let _activeJumpTarget = { pid: "", floorId: "", ts: 0 };

  function clearActiveJumpTarget() {
    if (_activeJumpTarget && _activeJumpTarget.floorId) {
      _activeJumpTarget = { pid: "", floorId: "", ts: 0 };
    }
  }

  function getCachedRoleBadges(uid) {
    const key = String(uid || "").trim();
    return key ? (_roleBadgeCache.get(key) || []) : [];
  }

  function renderRoleBadgesHtml(badges) {
    if (!Array.isArray(badges) || badges.length === 0) return "";
    return badges
      .filter((b) => b && b.text)
      .map((b) => `<span class="nsc-role-pill" data-role-tone="${escHtml(b.tone || "role")}">${escHtml(b.text)}</span>`)
      .join("");
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("post-chat", () => {
      if (typeof abortAllPostPageRequests === "function") abortAllPostPageRequests();
      if (typeof clearPostPagePrefetchCache === "function") clearPostPagePrefetchCache();
      if (typeof cancelFloorFlashTimer === "function") cancelFloorFlashTimer();
      if (typeof clearPendingBlockquoteMeasures === "function") clearPendingBlockquoteMeasures();
      if (typeof disconnectBadgeObserver === "function") disconnectBadgeObserver();
      _postRoomCache.clear();
      _expandedThreadFloors.clear();
      _roleBadgeCache.clear();
      _activeJumpTarget = { pid: "", floorId: "", ts: 0 };
      state.currentRoom = null;
      state.currentPostId = null;
      state.currentPostUrl = null;
      document.getElementById("nsc-chat-actions")?.replaceChildren();
      state.loadedPages.clear();
      state.opAuthor = "";
      state.members = [];
      state.signatureCache = {};
    });
  }
  if (typeof registerAuthLoginHook === "function") {
    registerAuthLoginHook("post-chat", () => {
      if (state.currentRoom && !state.activePmPeer) {
        renderChatRoom(state.currentRoom, true);
      }
    });
  }

  function isThreadCollapsedForFloor(floorId) {
    return Boolean(state.threadsCollapsed && !_expandedThreadFloors.has(String(floorId)));
  }

  const MAX_HOT_COMMENTS = 5;

  let _nativeFloorMap = null;

  function getRoomThreadComments(room) {
    if (!room.threadReplyCache?.size) return room.flatComments;
    const loaded = new Set(room.flatComments.map((comment) => comment.floorId));
    return room.flatComments.concat([...room.threadReplyCache.values()].filter(
      (comment) => loaded.has(comment.replyToFloor) && !loaded.has(comment.floorId)
    ));
  }

  function getRoomTotalPages(room) {
    if (!room || !Array.isArray(room.pages) || room.pages.length === 0) return 1;
    let maxNum = room.pages.length;
    for (const p of room.pages) {
      const n = Number(p && p.num) || 0;
      if (n > maxNum) maxNum = n;
    }
    return Math.max(1, maxNum);
  }

  function mergePostPageComments(room, doc, pageNum, outAdded = null, opts = {}) {
    if (!room || !doc) return 0;
    room._lastMergeUpdated = 0;
    const tempMetaMap = extractPostMetaFromTempScript(doc);
    if (pageNum === 1 && !room.opObj) {
      const opNode = doc.querySelector(".nsk-post .content-item");
      if (opNode) {
        room.opObj = extractCommentObject(opNode, true, 1, tempMetaMap);
        state.opAuthor = room.opObj.author;
      }
    }
    const updateExisting = Boolean(opts && opts.updateExisting);
    const byFloor = new Map(room.flatComments.map((c) => [c.floorId, c]));
    let added = 0;
    let updated = 0;
    for (const el of doc.querySelectorAll("ul.comments li.content-item")) {
      const obj = extractCommentObject(el, false, pageNum, tempMetaMap);
      if (obj.floorId && byFloor.has(obj.floorId)) {
        if (updateExisting) {
          const cur = byFloor.get(obj.floorId);
          const changed =
            cur.likes !== obj.likes ||
            cur.legs !== obj.legs ||
            cur.dislikes !== obj.dislikes ||
            Boolean(cur.pinned) !== Boolean(obj.pinned) ||
            cur.editedTimeText !== obj.editedTimeText ||
            cur.bodyHtml !== obj.bodyHtml;
          if (changed) {
            cur.likes = obj.likes;
            cur.legs = obj.legs;
            cur.dislikes = obj.dislikes;
            cur.upvoted = obj.upvoted;
            cur.liked = obj.liked;
            cur.disliked = obj.disliked;
            cur.pinned = obj.pinned;
            cur.editedTimeText = obj.editedTimeText;
            cur.editedTimeTitle = obj.editedTimeTitle;
            cur.bodyHtml = obj.bodyHtml;
            if (obj.rawMarkdown) cur.rawMarkdown = obj.rawMarkdown;
            updated++;
          }
        }
        continue;
      }
      if (obj.floorId) byFloor.set(obj.floorId, obj);
      if (state.opAuthor && obj.author === state.opAuthor) obj.isOp = true;
      room.flatComments.push(obj);
      room.threadReplyCache?.delete(obj.floorId);
      if (Array.isArray(outAdded)) outAdded.push(obj);
      added++;
    }
    room._lastMergeUpdated = updated;
    for (const np of parsePagesFromDoc(doc, room.pid)) {
      if (!room.pages.some((p) => p.num === np.num)) room.pages.push(np);
    }
    room.pages.sort((a, b) => a.num - b.num);
    if (state.loadedPages.size === 0 || state.loadedPages.has(pageNum)) {
      state.loadedPages.add(pageNum);
    } else {
      const minL = Math.min(...Array.from(state.loadedPages));
      const maxL = Math.max(...Array.from(state.loadedPages));
      if (pageNum === maxL + 1 || pageNum === minL - 1) {
        state.loadedPages.add(pageNum);
      }
    }
    return added;
  }

  // triggerNativePostView 统一由 05-shell-composer.js 定义并挂载 window.nscTriggerNativePostView

  function extractEditedTimeFromMeta(meta, tempMeta, createdMs, primaryTimeEl = null) {
    const empty = { text: "", title: "" };
    const safeGetTime = (el) => {
      if (!el || typeof el.getAttribute !== "function") return empty;
      if (typeof getTimeFromEl === "function") return getTimeFromEl(el) || empty;
      return empty;
    };
    const safeFormatChinese = (raw, dt = "", title = "") => {
      const s = String(raw || "").trim();
      if (!s && !dt && !title) return "";
      if (typeof formatChineseTime === "function") return formatChineseTime(s, dt, title) || "";
      return s;
    };

    if (meta && typeof meta.querySelector === "function") {
      const explicitTime = meta.querySelector(".date-edited time, .date-updated time, .edit-time time, .edited-time time");
      if (explicitTime) {
        const res = safeGetTime(explicitTime);
        if (res.text) return { text: res.text, title: res.title || res.text };
      }
      const explicitWrap = meta.querySelector(".date-edited, .date-updated, .edit-time, .edited-time");
      if (explicitWrap) {
        const innerTime = typeof explicitWrap.querySelector === "function" ? explicitWrap.querySelector("time") : null;
        if (innerTime) {
          const res = safeGetTime(innerTime);
          if (res.text) return { text: res.text, title: res.title || res.text };
        }
        const stripped = String(explicitWrap.textContent || "")
          .replace(/^(?:最后)?(?:编辑于|修改于|edited(?:\s+at|\s+on)?)\s*[:：]?\s*/i, "")
          .trim();
        const wrapTitle = typeof explicitWrap.getAttribute === "function" ? (explicitWrap.getAttribute("title") || "") : "";
        const wrapDt = typeof explicitWrap.getAttribute === "function" ? (explicitWrap.getAttribute("datetime") || "") : "";
        if (stripped || wrapDt || wrapTitle) {
          const text = safeFormatChinese(stripped, wrapDt, wrapTitle);
          if (text) return { text, title: wrapTitle || stripped || text };
        }
      }
    }

    if (meta && typeof meta.querySelectorAll === "function") {
      const createdTimeEl = primaryTimeEl || (typeof meta.querySelector === "function" ? meta.querySelector(".date-created time") : null);
      const timeNodes = meta.querySelectorAll("time") || [];
      for (const t of timeNodes) {
        if (!t || typeof t.getAttribute !== "function") continue;
        if (t.tagName && t.tagName.toLowerCase() !== "time") continue;
        if (createdTimeEl && t === createdTimeEl) continue;
        const inCreated = typeof t.closest === "function" && Boolean(t.closest(".date-created"));
        if (inCreated && !createdTimeEl) continue;
        const res = safeGetTime(t);
        if (res.text) return { text: res.text, title: res.title || res.text };
      }

      const spanNodes = meta.querySelectorAll("span") || [];
      for (const sp of spanNodes) {
        if (!sp) continue;
        if (sp.tagName && sp.tagName.toLowerCase() !== "span") continue;
        const cls = String(sp.className || (typeof sp.getAttribute === "function" ? sp.getAttribute("class") : "") || "");
        if (/(?:^|\s)(?:author-name|nsk-badge|role-tag|date-created)(?:\s|$)/.test(cls)) continue;
        if (/(?:^|\s)(?:nsc|nsx)-|nsc-|nsx-/.test(cls)) continue;
        if (typeof sp.closest === "function" && sp.closest('.author-name, .nsk-badge, .role-tag, .date-created, [class*="nsc-"], [class*="nsx-"]')) continue;
        const rawTxt = String(sp.textContent || "").trim();
        if (!rawTxt) continue;
        const m = rawTxt.match(/^(?:最后)?(?:编辑于|修改于|edited(?:\s+at|\s+on)?)\s*[:：]?\s*(.+)$/i);
        if (m && m[1]) {
          const innerTime = typeof sp.querySelector === "function" ? sp.querySelector("time") : null;
          if (innerTime) {
            const res = safeGetTime(innerTime);
            if (res.text) return { text: res.text, title: res.title || res.text };
          }
          const innerVal = m[1].trim();
          const spTitle = typeof sp.getAttribute === "function" ? (sp.getAttribute("title") || "") : "";
          const spDt = typeof sp.getAttribute === "function" ? (sp.getAttribute("datetime") || "") : "";
          const text = safeFormatChinese(innerVal, spDt, spTitle);
          if (text) return { text, title: spTitle || innerVal };
        }
      }
    }

    if (tempMeta && tempMeta.editedAt) {
      const editMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(tempMeta.editedAt) : NaN;
      if (Number.isFinite(editMs) && editMs > 0 && (!createdMs || editMs - createdMs > 5000)) {
        const text = typeof formatRelativeFromMs === "function" ? formatRelativeFromMs(editMs) : "";
        if (text) {
          const title = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(editMs) : "";
          return { text, title };
        }
      }
    }

    return empty;
  }

  function extractCommentObject(el, isOpFloor = false, pageNum = 1, tempMetaMap = null) {
    const floorId = isOpFloor ? "0" : String(el.id || "").trim();
    const tempMeta = tempMetaMap ? tempMetaMap.get(floorId) : null;
    const commentId = String(el.getAttribute("data-comment-id") || (tempMeta && tempMeta.commentId) || "").trim();
    const meta = el && typeof el.querySelector === "function" ? el.querySelector(".nsk-content-meta-info") : null;
    const authorEl = meta && typeof meta.querySelector === "function" ? meta.querySelector(".author-name") : null;
    const author = authorEl ? authorEl.textContent.trim() : "匿名";
    const authorHref = authorEl ? authorEl.getAttribute("href") || "" : "";
    const avatarImg = meta && typeof meta.querySelector === "function" ? meta.querySelector(".avatar-wrapper img") : null;
    const avatarSrc = avatarImg ? (avatarImg.getAttribute("src") || "") : "";
    const uidMatch = authorHref.match(/\/space\/(\d+)/) || avatarSrc.match(/\/avatar\/(\d+)\.(?:png|jpe?g|webp|gif)/i);
    const uid = uidMatch ? uidMatch[1] : "";
    const avatar = avatarSrc || (uid ? `/avatar/${uid}.png` : "");

    let level = "";
    if (uid && state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid]) {
      const uc = state.userCache[uid];
      const effLv = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(uc.level, uc.legs) : null;
      const lvLabel = (effLv && effLv.label) || (uc.level && uc.level !== "--" ? uc.level : "");
      if (lvLabel && lvLabel !== "--") {
        level = uc.days && uc.days !== "--" ? `${lvLabel} · ${uc.days}` : lvLabel;
      }
    }

    const hasOpBadge = meta && typeof meta.querySelectorAll === "function"
      ? Array.from(meta.querySelectorAll(".nsk-badge, .role-tag, span")).some((s) => s.textContent.trim() === "楼主")
      : false;

    const badgeNodes = meta && typeof meta.querySelectorAll === "function" ? meta.querySelectorAll(".nsk-badge, .role-tag") : [];
    const badges = Array.isArray(badgeNodes) ? badgeNodes.slice(0, 0) : [];
    if (meta) {
      const seenBadges = new Set();
      for (const bEl of badgeNodes) {
        const cls = String(bEl.className || "");
        if (/(?:^|\s)(?:nsx|nsc)-/.test(cls)) continue;
        if (typeof bEl.closest === "function" && bEl.closest('[class*="nsx-"], [class*="nsc-"]')) continue;
        const text = String(bEl.textContent || "").trim();
        if (!text || text === "楼主" || /^Lv\.?\s*\d+$/i.test(text) || text.length > 48) continue;
        if (seenBadges.has(text)) continue;
        seenBadges.add(text);
        const tone = /骗子|欺诈|老赖|封禁|永封|scammer|banned/i.test(text)
          ? "scammer"
          : /禁言|临时禁言|小黑屋|受限|muted|suspended/i.test(text)
            ? "muted"
            : /管理|版主|站长|超版|巡查|\badmin\b|\bmod(?:erator)?\b|\bstaff\b/i.test(text)
              ? "staff"
              : /中介|担保|\bmediator\b|\bagent\b|\bescrow\b/i.test(text)
                ? "mediator"
                : /\bdev\b|开发/i.test(text)
                  ? "dev"
                  : /认证|官方|商家|\bverified\b|\bofficial\b/i.test(text)
                    ? "verified"
                    : "role";
        badges.push({ text, tone });
      }
    }
    if (uid && badges.length > 0) {
      if (_roleBadgeCache.has(uid)) _roleBadgeCache.delete(uid);
      _roleBadgeCache.set(uid, badges);
      while (_roleBadgeCache.size > 500) {
        const oldest = _roleBadgeCache.keys().next().value;
        if (oldest === undefined) break;
        _roleBadgeCache.delete(oldest);
      }
    }

    const timeEl = meta && typeof meta.querySelector === "function" ? meta.querySelector(".date-created time") : null;
    const { text: timeText, title: timeTitle } = typeof getTimeFromEl === "function" ? getTimeFromEl(timeEl) : { text: "", title: "" };
    const createdRaw = timeEl && typeof timeEl.getAttribute === "function"
      ? (timeEl.getAttribute("datetime") || timeEl.getAttribute("title") || "")
      : "";
    const createdMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(createdRaw) : NaN;
    const { text: editedTimeText, title: editedTimeTitle } = extractEditedTimeFromMeta(
      meta,
      tempMeta,
      Number.isFinite(createdMs) ? createdMs : 0,
      timeEl
    );

    const article = el.querySelector(":scope > article.post-content, article.post-content");
    let bodyHtml = "";
    if (article) {
      const artClone = article.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(artClone);
      for (const sdPanel of artClone.querySelectorAll(".stardust-panel")) {
        if (!sdPanel.querySelector('a[href^="nsapp://"], a[data-href^="nsapp://"]') && typeof extractStardustFromNativePanel === "function") {
          const sd = extractStardustFromNativePanel(sdPanel);
          if (sd && sd.rawUrl) {
            const a = document.createElement("a");
            a.setAttribute("href", sd.rawUrl);
            a.textContent = sd.rawUrl;
            sdPanel.innerHTML = "";
            sdPanel.appendChild(a);
          }
        }
      }
      for (const vPanel of artClone.querySelectorAll(".vote-panel")) {
        if (typeof extractVoteIdFromNativePanel === "function") {
          const vid = extractVoteIdFromNativePanel(vPanel);
          if (vid) {
            const a = document.createElement("a");
            const vUrl = formatVoteUrl(vid);
            a.setAttribute("href", vUrl);
            a.textContent = vUrl;
            vPanel.innerHTML = "";
            vPanel.appendChild(a);
          }
        }
      }
      bodyHtml = sanitizePostHtml(artClone.innerHTML);
    }

    const sigEl = el.querySelector(":scope > .signature, .signature");
    let signatureHtml = "";
    if (sigEl) {
      const sigClone = sigEl.cloneNode(true);
      if (typeof stripThirdPartyArtifacts === "function") stripThirdPartyArtifacts(sigClone);
      signatureHtml = sanitizeSignatureHtml(sigClone.innerHTML.trim());
    }
    if (signatureHtml) {
      if (uid) state.signatureCache[`uid:${uid}`] = signatureHtml;
      if (author) state.signatureCache[`name:${author}`] = signatureHtml;
    }

    const menu = el.querySelector(":scope > .comment-menu, .comment-menu");
    let domLikes = 0;
    let domLegs = 0;
    let domDislikes = 0;
    let domUpvoted = false;
    let domLiked = false;
    let domDisliked = false;
    const domPinned = readNativePinState(el);
    if (menu) {
      const likeMenu = menu.querySelector('.menu-item[title="点赞"]');
      const legMenu = menu.querySelector('.menu-item[title="加鸡腿"]');
      const dislikeMenu = menu.querySelector('.menu-item[title="反对"]');
      const likeItem = likeMenu && likeMenu.querySelector("span");
      const legItem = legMenu && legMenu.querySelector("span");
      const dislikeItem = dislikeMenu && dislikeMenu.querySelector("span");
      if (likeItem) domLikes = Number(likeItem.textContent.trim()) || 0;
      if (legItem) domLegs = Number(legItem.textContent.trim()) || 0;
      if (dislikeItem) domDislikes = Number(dislikeItem.textContent.trim()) || 0;
      if (likeMenu && likeMenu.classList.contains("clicked")) domUpvoted = true;
      if (legMenu && legMenu.classList.contains("clicked")) domLiked = true;
      if (dislikeMenu && dislikeMenu.classList.contains("clicked")) domDisliked = true;
    }
    const likes = Math.max(domLikes, (tempMeta && tempMeta.likes) || 0);
    const legs = Math.max(domLegs, (tempMeta && tempMeta.legs) || 0);
    const dislikes = Math.max(domDislikes, (tempMeta && tempMeta.dislikes) || 0);
    const upvoted = domUpvoted || Boolean(tempMeta && tempMeta.upvoted);
    const liked = domLiked || Boolean(tempMeta && tempMeta.liked);
    const disliked = domDisliked || Boolean(tempMeta && tempMeta.disliked);
    const pinned = domPinned ?? Boolean(tempMeta && tempMeta.pinned);

    let replyToFloor = null;
    if (!isOpFloor && article) {
      const refLinks = article.querySelectorAll('blockquote a[href*="#"], p:first-child a[href*="#"]');
      for (const a of refLinks) {
        const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
        if (m && m[1] !== floorId) {
          replyToFloor = m[1];
          break;
        }
      }
      if (!replyToFloor) {
        const txt = (article.textContent || "").slice(0, 120);
        const m = txt.match(/(?:@\S+\s+#(\d+))|(?:^|[^\d#])(\d{1,4})#|#(\d{1,4})/);
        const matchedFloor = m && (m[1] || m[2] || m[3]);
        if (matchedFloor && matchedFloor !== floorId) replyToFloor = matchedFloor;
      }
    }

    const rawMarkdown = (tempMeta && typeof tempMeta.rawMarkdown === "string" && tempMeta.rawMarkdown) || "";

    return {
      floorId,
      commentId,
      pageNum,
      author,
      uid,
      avatar,
      level,
      isOp: isOpFloor || hasOpBadge,
      badges,
      timeText,
      timeTitle,
      editedTimeText,
      editedTimeTitle,
      bodyHtml,
      rawMarkdown,
      signatureHtml,
      likes,
      legs,
      dislikes,
      upvoted,
      liked,
      disliked,
      pinned,
      replyToFloor,
      children: [],
    };
  }

  function parsePageNumFromUrl(url) {
    const m = String(url || "").match(/\/post-\d+-(\d+)/);
    return m ? Number(m[1]) : 1;
  }

  function parsePagesFromDoc(doc, pid) {
    const byNum = new Map();
    const sel = ".post-top-pager a, .post-top-pager span, .post-bottom-pager a, .post-bottom-pager span, .nsk-pager a, .nsk-pager span";
    const nodes = doc && doc.querySelectorAll ? doc.querySelectorAll(sel) : [];
    for (const a of nodes) {
      const href = (a.getAttribute && a.getAttribute("href")) || "";
      const hrefMatch = href.match(/\/post-\d+-(\d+)/);
      const rawText = (a.textContent || "").trim();
      const cleanLabel = rawText.replace(/^[.\u2026\s]+|[.\u2026\s]+$/g, "");
      const num = hrefMatch
        ? Number(hrefMatch[1])
        : (/^\d+$/.test(cleanLabel) ? Number(cleanLabel) : 0);
      if (!Number.isFinite(num) || num <= 0) continue;
      const isCur = Boolean(a.classList && a.classList.contains("pager-cur"));
      const prev = byNum.get(num);
      if (!prev || (!prev.cur && isCur) || (!prev.href && hrefMatch)) {
        byNum.set(num, {
          num,
          label: String(num),
          href: hrefMatch ? href : `/post-${pid}-${num}`,
          cur: isCur || Boolean(prev && prev.cur),
        });
      }
    }
    let maxNum = byNum.size > 0 ? Math.max(...byNum.keys()) : 0;
    if (typeof parseTempScriptConfig === "function") {
      const cfg = parseTempScriptConfig(doc);
      const pd = cfg && cfg.postData;
      const tempPageCount = Number((pd && (pd.postPageCount ?? pd.pageCount ?? pd.totalPages)) || 0);
      if (Number.isFinite(tempPageCount) && tempPageCount > maxNum) {
        maxNum = Math.floor(tempPageCount);
      }
    }
    if (maxNum <= 1) {
      return Array.from(byNum.values()).sort((a, b) => a.num - b.num);
    }
    const pages = [];
    for (let n = 1; n <= maxNum; n++) {
      pages.push(byNum.get(n) || { num: n, label: String(n), href: `/post-${pid}-${n}`, cur: false });
    }
    return pages;
  }

  function collectFloorRefsFromHtml(html, ownerObj = null) {
    if (!html) return [];
    if (ownerObj && ownerObj._floorRefsHtml === html && Array.isArray(ownerObj._floorRefs)) {
      return ownerObj._floorRefs;
    }
    const refs = [];
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    for (const a of tpl.content.querySelectorAll('a[href*="#"]')) {
      const m = (a.getAttribute("href") || "").match(/#(\d+)$/);
      if (m) refs.push(m[1]);
    }
    const text = tpl.content.textContent || "";
    const re = /(?:^|[^\d#])(\d{1,4})#|#(\d{1,4})(?!\d)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const num = m[1] || m[2];
      if (num) refs.push(num);
    }
    if (ownerObj && typeof ownerObj === "object") {
      ownerObj._floorRefsHtml = html;
      ownerObj._floorRefs = refs;
    }
    return refs;
  }

  function computeRoomFloorColorMap(room, roots) {
    const map = new Map();
    map.set("0", "op");
    if (!room) return map;

    const refTargets = new Set();
    const scanObj = (o) => {
      if (!o) return;
      if (o.replyToFloor && o.replyToFloor !== "0") refTargets.add(String(o.replyToFloor));
      for (const r of collectFloorRefsFromHtml(o.bodyHtml, o)) {
        if (r !== String(o.floorId)) refTargets.add(String(r));
      }
    };
    if (room.opObj) scanObj(room.opObj);
    for (const c of room.flatComments || []) scanObj(c);

    let globalCursor = 0;
    for (const root of roots || []) {
      const children = Array.isArray(root.children) ? root.children : [];
      const rootId = String(root.floorId || "");
      const hasThread = children.length > 0;
      const participants = [];
      const seenP = new Set();
      const pushP = (fid) => {
        const s = String(fid || "");
        if (!s || s === "0" || seenP.has(s)) return;
        seenP.add(s);
        participants.push(s);
      };

      if (hasThread || refTargets.has(rootId)) pushP(rootId);
      if (root.replyToFloor && root.replyToFloor !== "0") pushP(root.replyToFloor);
      for (const r of collectFloorRefsFromHtml(root.bodyHtml, root)) {
        if (r !== rootId) pushP(r);
      }
      for (const ch of children) {
        const chId = String(ch.floorId || "");
        pushP(chId);
        if (ch.replyToFloor && ch.replyToFloor !== "0") pushP(ch.replyToFloor);
        for (const r of collectFloorRefsFromHtml(ch.bodyHtml, ch)) {
          if (r !== chId) pushP(r);
        }
      }

      if (participants.length === 0) continue;
      let threadSlot = globalCursor % 8;
      globalCursor = (globalCursor + 3) % 8;
      const usedInThread = new Set();
      for (const fid of participants) {
        if (map.has(fid)) {
          usedInThread.add(map.get(fid));
        }
      }
      for (const fid of participants) {
        if (map.has(fid)) continue;
        let guard = 0;
        while (usedInThread.has(threadSlot) && guard < 8) {
          threadSlot = (threadSlot + 1) % 8;
          guard++;
        }
        map.set(fid, threadSlot);
        usedInThread.add(threadSlot);
        threadSlot = (threadSlot + 1) % 8;
      }
    }

    for (const r of refTargets) {
      if (!map.has(r) && r !== "0") {
        map.set(r, Number(r) % 8);
      }
    }
    return map;
  }

  function getFloorColorSlot(floorNumStr, floorColorMap = null) {
    const num = String(floorNumStr || "").replace(/[^\d]/g, "");
    if (!num) return "";
    if (num === "0") return "op";
    const map = floorColorMap || (state.currentRoom && state.currentRoom.floorColorMap) || null;
    if (map && map.has(num)) return String(map.get(num));
    return String(Number(num) % 8);
  }

  function applyFloorRefMeta(linkEl, num, floorColorMap) {
    if (!linkEl || !num) return;
    if (linkEl.querySelector("img, video, svg")) {
      return;
    }
    const rawTxt = (linkEl.textContent || "").trim();
    if (!rawTxt) {
      linkEl.appendChild(document.createTextNode("#" + num));
    }
    linkEl.classList.add("nsc-floor-ref");
    linkEl.dataset.floorTarget = String(num);
    const slot = getFloorColorSlot(num, floorColorMap);
    if (slot) linkEl.dataset.floorColor = slot;
    // Skip O(N) live DOM scan during batch room rendering when floorColorMap already stamped floor tags
    if (!floorColorMap) {
      const tagEl = document.querySelector(`#nsc-chat-messages .nsc-floor-tag[data-floor-tag="${CSS.escape(String(num))}"]`);
      if (tagEl && !tagEl.dataset.floorColor && slot) {
        tagEl.dataset.floorColor = slot;
      }
    }
  }

  function linkifyFloorReferences(containerEl, ctx = {}) {
    if (!containerEl) return;
    const floorColorMap = ctx.floorColorMap || (state.currentRoom && state.currentRoom.floorColorMap) || null;
    for (const a of containerEl.querySelectorAll('a[href^="/member?"], a[href^="/member/?"], a[href^="/space/"], a[href*="nodeseek.com/space/"], a[href*="nodeseek.com/member?"], a[href*="nodeseek.com/member/?"]')) {
      const txt = (a.textContent || "").trim();
      if (!txt.startsWith("@")) continue;
      const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(a.getAttribute("href")) : null;
      if (!parsed || (!parsed.spaceUid && !parsed.memberName)) continue;
      a.classList.add("nsc-mention-link");
      if (a.dataset.nscMentionBound !== "1") {
        a.dataset.nscMentionBound = "1";
        a.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === "number" && e.button !== 0)) return;
          const uname = parsed.memberName || txt.replace(/^@+/, "").trim();
          if (typeof openUserProfileModal === "function" && (parsed.spaceUid || uname)) {
            e.preventDefault();
            e.stopPropagation();
            const uid = parsed.spaceUid || (typeof findCachedUidByName === "function" ? findCachedUidByName(uname) : "");
            openUserProfileModal({ uid: uid || "", name: uname });
          }
        });
      }
    }
    for (const a of containerEl.querySelectorAll('a[href*="#"]')) {
      const rawHref = (a.getAttribute("href") || "").trim();
      let floorNum = "";
      if (rawHref.startsWith("#")) {
        const m = rawHref.match(/^#(\d+)$/);
        if (m) floorNum = m[1];
      } else if (rawHref) {
        const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(rawHref) : null;
        if (parsed && parsed.postId === String(state.currentPostId || "") && /^\d+$/.test(parsed.floorRef)) {
          const targetPage = parsed.targetPage;
          if (!targetPage || !state.loadedPages || state.loadedPages.has(targetPage)) {
            floorNum = parsed.floorRef;
          }
        }
      }
      if (floorNum) {
        applyFloorRefMeta(a, floorNum, floorColorMap);
        if (a.dataset.nscFloorBound !== "1") {
          a.dataset.nscFloorBound = "1";
          a.addEventListener("click", (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === "number" && e.button !== 0)) return;
            e.preventDefault();
            jumpToFloor(floorNum);
          });
        }
      }
    }
    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/(\d{1,4}#|#\d{1,4})/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest("a, pre, code, script, style, .nsc-sd-card, .nsc-vote-card")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    for (const tn of textNodes) {
      const text = tn.nodeValue;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      const re = /(^|[^\d#])(\d{1,4}#|#\d{1,4})(?!\d)/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const prefix = m[1];
        const token = m[2];
        const num = token.replace("#", "");
        const start = m.index + prefix.length;
        if (start > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, start)));
        const link = document.createElement("a");
        link.href = `#${num}`;
        link.textContent = token;
        link.title = `直达 #${num}`;
        applyFloorRefMeta(link, num, floorColorMap);
        link.dataset.nscFloorBound = "1";
        link.addEventListener("click", (e) => {
          e.preventDefault();
          jumpToFloor(num);
        });
        frag.appendChild(link);
        lastIdx = start + token.length;
      }
      if (lastIdx > 0) {
        if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        tn.parentNode.replaceChild(frag, tn);
      }
    }
  }

  function buildThreadedComments(flatComments) {
    const byFloor = new Map();
    for (const c of flatComments) {
      c.children = [];
      if (c.floorId) byFloor.set(c.floorId, c);
    }
    const roots = [];
    for (const c of flatComments) {
      if (!c.pinned && c.replyToFloor && c.replyToFloor !== "0" && byFloor.has(c.replyToFloor)) {
        let parent = byFloor.get(c.replyToFloor);
        let guard = 0;
        while (parent.replyToFloor && parent.replyToFloor !== "0" && byFloor.has(parent.replyToFloor) && guard < 10) {
          parent = byFloor.get(parent.replyToFloor);
          guard++;
        }
        if (parent !== c) {
          parent.children.push(c);
          continue;
        }
      }
      roots.push(c);
    }
    return roots;
  }

  function partitionPromotedRootComments(roots) {
    const list = Array.isArray(roots) ? roots : [];
    const pinnedRoots = [];
    const hotCandidates = [];
    for (const r of list) {
      if (!r) continue;
      r._isHot = false;
      if (r.pinned) {
        pinnedRoots.push(r);
      } else {
        const hotScore = (Number(r.likes) || 0) + (Number(r.legs) || 0);
        if (hotScore > 0) hotCandidates.push({ root: r, score: hotScore, legs: Number(r.legs) || 0, floorNum: Number(r.floorId) || 0 });
      }
    }
    hotCandidates.sort((a, b) => (b.score - a.score) || (b.legs - a.legs) || (a.floorNum - b.floorNum));
    const hotRoots = hotCandidates.slice(0, MAX_HOT_COMMENTS).map((x) => {
      x.root._isHot = true;
      return x.root;
    });
    const hotSet = new Set(hotRoots);
    const normalRoots = list.filter((r) => r && !r.pinned && !hotSet.has(r));
    return { pinnedRoots, hotRoots, normalRoots };
  }

  registerBubbleEnhancer({ id: "floor-ref", priority: 20, preview: true, run: linkifyFloorReferences });
