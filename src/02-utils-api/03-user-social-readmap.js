  const _currentUserInFlight = typeof createKeyedInFlight === "function" ? createKeyedInFlight() : null;

  const CHROME_USER_MENU_SPACE_SEL =
    '#nsk-right-panel-container .user-card .menu a.Username[href*="/space/"], ' +
    '#nsc-right-user .user-card .menu a.Username[href*="/space/"], ' +
    '#left-slide-panel .user-card .menu a.Username[href*="/space/"], ' +
    'header .menu a.Username[href*="/space/"]';
  const CHROME_USERNAME_SEL = `#nsk-right-panel-container .user-card .Username, .nsc-right-user .Username, ${CHROME_USER_MENU_SPACE_SEL}`;
  const CHROME_USER_SPACE_SEL = `#nsk-right-panel-container .user-card a[href*="/space/"], .nsc-right-user a[href*="/space/"], ${CHROME_USER_MENU_SPACE_SEL}`;

  function detectCurrentUser() {
    const primaryEl = document.querySelector(CHROME_USERNAME_SEL);
    const uidEl =
      (primaryEl && /\/space\/\d+/.test(primaryEl.getAttribute("href") || "") ? primaryEl : null) ||
      document.querySelector(CHROME_USER_SPACE_SEL);
    const avEl = !uidEl
      ? document.querySelector('#nsk-right-panel-container .user-card img.avatar-normal[src*="/avatar/"], .nsc-right-user img.avatar-normal[src*="/avatar/"]')
      : null;

    let name = primaryEl ? String(primaryEl.textContent || "").trim() : "";
    let uidMatch = uidEl ? (uidEl.getAttribute("href") || "").match(/\/space\/(\d+)/) : null;
    if (!uidMatch && avEl) uidMatch = (avEl.getAttribute("src") || "").match(/\/avatar\/(\d+)\.png/);

    if ((!name || !uidMatch) && typeof parseTempScriptConfig === "function") {
      const cfg = parseTempScriptConfig(document);
      const viewer = cfg && (cfg.member || cfg.user || cfg.currentUser || cfg.viewer || cfg.account);
      if (viewer && typeof viewer === "object") {
        if (!name) {
          const cfgName = String(viewer.member_name || viewer.username || viewer.name || "").trim();
          if (cfgName) name = cfgName;
        }
        if (!uidMatch) {
          const rawId = viewer.member_id || viewer.uid || viewer.id;
          if (rawId !== undefined && rawId !== null && /^[1-9]\d*$/.test(String(rawId).trim())) {
            uidMatch = [null, String(rawId).trim()];
          }
        }
      }
    }

    if (name) state.currentUser = name;
    if (uidMatch && uidMatch[1]) {
      state.currentUserId = Number(uidMatch[1]);
    } else if (state.currentUser && !state.currentUserId && typeof findCachedUidByName === "function") {
      const hasUserCard = Boolean(document.querySelector("#nsk-right-panel-container .user-card, .nsc-right-user .user-card"));
      const hasSignIn = Boolean(document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]'));
      if (hasUserCard || !hasSignIn) {
        const cachedUid = findCachedUidByName(state.currentUser);
        if (cachedUid && /^[1-9]\d*$/.test(cachedUid)) state.currentUserId = Number(cachedUid);
      }
    }

    if (name || (uidMatch && uidMatch[1])) {
      const nextViewer = { username: state.currentUser || "", uid: state.currentUserId ? String(state.currentUserId) : "" };
      if (
        !state.seekViewerCache ||
        state.seekViewerCache.username !== nextViewer.username ||
        state.seekViewerCache.uid !== nextViewer.uid
      ) {
        state.seekViewerCache = nextViewer;
        scheduleSaveJson(LS.SEEK_VIEWER_CACHE, nextViewer);
      }
    }
    return state.currentUserId ? String(state.currentUserId) : "";
  }

  async function ensureCurrentUserId({ signal } = {}) {
    const syncUid = detectCurrentUser();
    if (syncUid && /^[1-9]\d*$/.test(syncUid)) return syncUid;
    const hasUserEl = Boolean(document.querySelector(CHROME_USERNAME_SEL));
    const hasSignInEl = Boolean(document.querySelector('#nsk-right-panel-container a[href*="signIn"], header a[href*="signIn"]'));
    if (!hasUserEl && hasSignInEl) return "";

    const run = async () => {
      if (state.currentUser && typeof resolveUidByUsername === "function") {
        const byName = await resolveUidByUsername(state.currentUser).catch(() => "");
        if (byName && /^[1-9]\d*$/.test(byName)) {
          state.currentUserId = Number(byName);
          detectCurrentUser();
          return byName;
        }
      }
      if (typeof apiGetJson === "function") {
        const json = await apiGetJson("/api/account/getInfo", signal ? { signal } : {}).catch(() => null);
        const detail = json && json.success !== false && (json.detail || json.data || json.member || json);
        const rawId = detail && (detail.member_id || detail.uid || detail.id);
        const uidStr = rawId !== undefined && rawId !== null ? String(rawId).trim() : "";
        if (/^[1-9]\d*$/.test(uidStr)) {
          state.currentUserId = Number(uidStr);
          const nm = String(detail.member_name || detail.username || state.currentUser || "").trim();
          if (nm) state.currentUser = nm;
          state.seekViewerCache = { username: state.currentUser || "", uid: uidStr };
          scheduleSaveJson(LS.SEEK_VIEWER_CACHE, state.seekViewerCache);
          return uidStr;
        }
      }
      return state.currentUserId && /^[1-9]\d*$/.test(String(state.currentUserId)) ? String(state.currentUserId) : "";
    };

    return _currentUserInFlight ? _currentUserInFlight.run("self", run) : run();
  }

  const _uidResolveCoalescer = createKeyedInFlight();
  const _uidMemLru = new Map();
  const _uidFailCooldown = new Map();
  const UID_LRU_MAX = 400;
  const UID_FAIL_TTL_MS = 5 * 60 * 1000;

  function _cacheUidLru(lowerName, uid) {
    if (!lowerName || !uid) return;
    if (_uidMemLru.has(lowerName)) _uidMemLru.delete(lowerName);
    _uidMemLru.set(lowerName, uid);
    if (_uidMemLru.size > UID_LRU_MAX) {
      const oldest = _uidMemLru.keys().next().value;
      if (oldest !== undefined) _uidMemLru.delete(oldest);
    }
  }

  function findCachedUidByName(name) {
    if (!name) return "";
    const target = String(name).trim();
    if (!target || target === "Seeker" || target === "匿名") return "";
    const lower = target.toLowerCase();
    if (_uidMemLru.has(lower)) {
      const hit = _uidMemLru.get(lower);
      _cacheUidLru(lower, hit);
      return hit;
    }
    let ciMatch = "";
    const scanPairs = (rows) => {
      if (!Array.isArray(rows) || rows.length === 0) return "";
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const rawUid = row.uid ?? row.actorUid ?? row.member_id;
        const uidStr = rawUid !== undefined && rawUid !== null ? String(rawUid).trim() : "";
        if (!/^[1-9]\d*$/.test(uidStr) || !isSafeDictKey(uidStr)) continue;
        const rawName = String(row.name || row.author || row.actor || row.member_name || "").trim();
        if (!rawName) continue;
        if (rawName === target) {
          _cacheUidLru(lower, uidStr);
          return uidStr;
        }
        if (!ciMatch && rawName.toLowerCase() === lower) ciMatch = uidStr;
      }
      return "";
    };

    if (state.userCache) {
      for (const [uid, info] of Object.entries(state.userCache)) {
        if (!info || !info.name || !/^[1-9]\d*$/.test(String(uid)) || !isSafeDictKey(String(uid))) continue;
        if (info.name === target) {
          _cacheUidLru(lower, String(uid));
          return String(uid);
        }
        if (!ciMatch && info.name.toLowerCase() === lower) ciMatch = String(uid);
      }
    }
    const roomPairs = [];
    if (state.currentRoom) {
      if (state.currentRoom.op) roomPairs.push(state.currentRoom.op);
      if (Array.isArray(state.currentRoom.flatComments)) roomPairs.push(...state.currentRoom.flatComments);
    }
    const directRoomHit = scanPairs(roomPairs);
    if (directRoomHit) return directRoomHit;

    const listGroups = [
      state.followData && state.followData.items,
      state.fansData && state.fansData.items,
      state.blockListState && state.blockListState.items,
      state.friends,
      state.notifications && state.notifications.atMe,
      state.notifications && state.notifications.replyMe,
      state.notifications && state.notifications.pm,
    ];
    for (const grp of listGroups) {
      const hit = scanPairs(grp);
      if (hit) return hit;
    }
    if (state.channelData && typeof state.channelData === "object") {
      for (const ch of Object.values(state.channelData)) {
        const hit = scanPairs(ch && ch.items);
        if (hit) return hit;
      }
    }
    if (ciMatch) _cacheUidLru(lower, ciMatch);
    return ciMatch;
  }

  function extractUidFromSpaceDocSafe(doc, html, expectedName) {
    if (!doc) return "";
    const cleanLower = String(expectedName || "").trim().toLowerCase();
    const metaUrl = doc.querySelector('link[rel="canonical"], meta[property="og:url"]');
    const metaHref = metaUrl ? (metaUrl.getAttribute("href") || metaUrl.getAttribute("content") || "") : "";
    const metaM = metaHref.match(/\/space\/(\d+)/);
    if (metaM && metaM[1]) return metaM[1];

    const cfg = parseTempScriptConfig(doc);
    if (cfg) {
      let foundId = "";
      const walkFind = (node) => {
        if (!node || typeof node !== "object" || foundId) return;
        if (Array.isArray(node)) {
          for (const x of node) walkFind(x);
          return;
        }
        const nm = node.member_name || node.username || node.name;
        const idVal = node.member_id || node.uid || node.user_id;
        if (nm && idVal && /^\d+$/.test(String(idVal)) && String(nm).trim().toLowerCase() === cleanLower) {
          foundId = String(idVal);
          return;
        }
        for (const k of Object.keys(node)) {
          walkFind(node[k]);
        }
      };
      walkFind(cfg);
      if (foundId) return foundId;
    }

    // 严格剥离页眉、右侧登录用户卡与全局导航，防止错绑为当前登录者自己
    const scopeSelectors = ["#nsk-body-left", ".nsk-container", "main"];
    const excludedSelector = ".user-card, #nsk-right-panel-container, .nsc-right-user, header, nav, #nsk-head, .hover-user-card, .nsk-new-member-board";
    for (const sel of scopeSelectors) {
      const root = doc.querySelector(sel);
      if (!root) continue;
      const clone = root.cloneNode(true);
      clone.querySelectorAll(excludedSelector).forEach((n) => n.remove());
      const spaceLinks = clone.querySelectorAll('a[href*="/space/"]');
      for (const a of spaceLinks) {
        const sm = (a.getAttribute("href") || "").match(/\/space\/(\d+)/);
        if (sm && sm[1]) {
          const txt = (a.textContent || "").trim().toLowerCase();
          if (!txt || txt === cleanLower) return sm[1];
        }
      }
      const avImg = clone.querySelector('img[src*="/avatar/"]');
      const avM = (avImg ? avImg.getAttribute("src") || "" : "").match(/\/avatar\/(\d+)\.png/);
      if (avM && avM[1]) return avM[1];
    }

    if (html && cleanLower) {
      const escaped = expectedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const nearRe = new RegExp(`"(?:member_id|uid)"\\s*:\\s*(\\d+)[^}]{0,180}"(?:member_name|username|name)"\\s*:\\s*"${escaped}"`, "i");
      const revRe = new RegExp(`"(?:member_name|username|name)"\\s*:\\s*"${escaped}"[^}]{0,180}"(?:member_id|uid)"\\s*:\\s*(\\d+)`, "i");
      const m1 = String(html).match(nearRe) || String(html).match(revRe);
      if (m1 && m1[1]) return m1[1];
    }
    return "";
  }

  function _matchExactUserCardUid(cards, cleanName) {
    if (!Array.isArray(cards) || cards.length === 0) return null;
    const clean = String(cleanName || "").trim();
    const lower = clean.toLowerCase();
    let ciCard = null;
    for (const c of cards) {
      if (!c || !/^[1-9]\d*$/.test(String(c.uid || "")) || !isSafeDictKey(String(c.uid))) continue;
      const nm = String(c.name || "").trim();
      if (nm === clean) return c;
      if (!ciCard && nm.toLowerCase() === lower) ciCard = c;
    }
    return ciCard;
  }

  async function resolveUidByUsername(username, { allowHtmlFallback = false, force = false } = {}) {
    const clean = String(username || "").trim();
    if (!clean) return "";
    if (/^\d+$/.test(clean)) return clean;
    const lower = clean.toLowerCase();
    const cooldownKey = `${lower}:${allowHtmlFallback ? 1 : 0}`;
    if (!force) {
      const cached = findCachedUidByName(clean);
      if (cached) return cached;
      const failTs = _uidFailCooldown.get(cooldownKey) || 0;
      if (failTs && Date.now() - failTs < UID_FAIL_TTL_MS) return "";
    }
    return _uidResolveCoalescer.run(cooldownKey, async () => {
      let uid = "";
      let name = clean;
      let detailRef = null;
      try {
        const resp = await fetchWithTimeout(`/api/account/getInfo/${encodeURIComponent(clean)}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
        });
        if (resp.ok) {
          const text = await resp.text().catch(() => "");
          const json = safeJsonParse(text, null);
          const detail = json && json.detail;
          if (json && json.success !== false && detail) {
            const rawId = detail.member_id || detail.id || detail.uid;
            if (rawId !== undefined && rawId !== null && /^[1-9]\d*$/.test(String(rawId).trim())) {
              uid = String(rawId).trim();
              name = String(detail.member_name || detail.username || clean).trim();
              detailRef = detail;
            }
          }
        }
      } catch (_) {}

      const tryFetchHtmlForUid = async (url) => {
        try {
          const resp = await fetchWithTimeout(url, {
            credentials: "include",
            timeoutMs: 10000,
          });
          if (!resp || !resp.ok) return "";
          const urlM = String(resp.url || "").match(/\/space\/(\d+)/);
          if (urlM && urlM[1] && /^[1-9]\d*$/.test(urlM[1])) return urlM[1];
          if (typeof DOMParser === "function") {
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, "text/html");
            if (typeof parseUserCardsFromDoc === "function") {
              const cardHit = _matchExactUserCardUid(parseUserCardsFromDoc(doc), clean);
              if (cardHit) {
                name = cardHit.name || name;
                return String(cardHit.uid);
              }
            }
            return extractUidFromSpaceDocSafe(doc, html, clean);
          }
        } catch (_) {}
        return "";
      };

      if (!uid && allowHtmlFallback) {
        uid = await tryFetchHtmlForUid(`/member?t=${encodeURIComponent(clean)}`);
        if (!uid) uid = await tryFetchHtmlForUid(`/space/${encodeURIComponent(clean)}`);
      }

      if (!uid && allowHtmlFallback && typeof withHiddenIframe === "function" && typeof document !== "undefined" && document.body) {
        const resolveViaIframe = (targetUrl, { expectListOnly = false } = {}) => {
          try {
            return withHiddenIframe(targetUrl, {
              pollMs: 220,
              timeoutMs: 4200,
              onPoll(idoc, attempts, finish) {
                try {
                  let curPath = "";
                  if (idoc.location && idoc.location.pathname) curPath = String(idoc.location.pathname);
                  else if (idoc.URL) {
                    try { curPath = new URL(String(idoc.URL), "https://www.nodeseek.com").pathname; } catch (_) {}
                  }
                  const spaceM = curPath.match(/^\/space\/(\d+)\/?$/);
                  if (spaceM && spaceM[1] && /^[1-9]\d*$/.test(spaceM[1])) {
                    finish(spaceM[1]);
                    return;
                  }
                  if (typeof parseUserCardsFromDoc === "function") {
                    const cards = parseUserCardsFromDoc(idoc);
                    const cardHit = _matchExactUserCardUid(cards, clean);
                    if (cardHit) {
                      name = cardHit.name || name;
                      finish(String(cardHit.uid));
                      return;
                    }
                    if (expectListOnly && cards.length > 0 && attempts > 3) {
                      finish("");
                      return;
                    }
                  }
                  if (!expectListOnly) {
                    const cardLinks = typeof idoc.querySelectorAll === "function"
                      ? idoc.querySelectorAll('#nsk-body-left .user-card a[href*="/space/"], .nsk-container .user-card a[href*="/space/"]')
                      : [];
                    for (const cl of cardLinks) {
                      if (typeof cl.closest === "function" && cl.closest("#nsk-right-panel-container, .nsc-right-user, header, nav")) continue;
                      const sm = (cl.getAttribute("href") || "").match(/\/space\/(\d+)/);
                      const txt = String(cl.textContent || "").trim();
                      if (sm && sm[1] && /^[1-9]\d*$/.test(sm[1]) && (!txt || txt.toLowerCase() === lower)) {
                        if (txt) name = txt;
                        finish(sm[1]);
                        return;
                      }
                    }
                    const domUid = extractUidFromSpaceDocSafe(idoc, "", clean);
                    if (domUid && /^[1-9]\d*$/.test(domUid)) {
                      finish(domUid);
                      return;
                    }
                  }
                  const emptyHint = idoc.querySelector(".member-list .empty, .error-container, .not-found");
                  if (emptyHint && attempts > 5) finish("");
                } catch (_) {}
              },
            }).then((res) => (res && /^[1-9]\d*$/.test(String(res)) ? String(res) : "")).catch(() => "");
          } catch (_) {
            return Promise.resolve("");
          }
        };

        uid = await resolveViaIframe(`/member?t=${encodeURIComponent(clean)}`);
        if (!uid) {
          uid = await resolveViaIframe(`/member?q=${encodeURIComponent(clean)}`, { expectListOnly: true });
        }
      }

      if (!uid) {
        _uidFailCooldown.set(cooldownKey, Date.now());
        if (_uidFailCooldown.size > 300) {
          const firstKey = _uidFailCooldown.keys().next().value;
          if (firstKey !== undefined) _uidFailCooldown.delete(firstKey);
        }
        return "";
      }

      if (!isSafeDictKey(uid)) return "";
      _uidFailCooldown.delete(`${lower}:0`);
      _uidFailCooldown.delete(`${lower}:1`);
      _cacheUidLru(lower, uid);
      if (!state.userCache || typeof state.userCache !== "object") state.userCache = {};
      const prev = (Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid]) || {};
      state.userCache[uid] = {
        ...prev,
        v: detailRef ? 2 : (prev.v || 1),
        uid,
        name: name || prev.name || clean,
        avatar: prev.avatar || `/avatar/${uid}.png`,
        ...(detailRef && detailRef.rank !== undefined ? { level: `Lv ${detailRef.rank}` } : {}),
        ...(detailRef && detailRef.coin !== undefined ? { legs: String(detailRef.coin) } : {}),
        ...(detailRef && detailRef.stardust !== undefined ? { stars: String(detailRef.stardust) } : {}),
        ts: Date.now(),
      };
      pruneTimedCache(state.userCache, 400, 300);
      scheduleSaveJson(LS.USER_CACHE, state.userCache);
      return uid;
    });
  }

  async function resolveUidByPostUrl(postUrl, expectedAuthor = "") {
    const m = String(postUrl || "").match(/\/post-(\d+)/);
    if (!m) return "";
    const pid = m[1];
    try {
      const doc = await fetchPostPageDoc(pid);
      if (!doc) return "";
      const opItem = doc.querySelector(".nsk-post .content-item");
      if (!opItem) return "";
      const authorLink = opItem.querySelector('.author-name[href*="/space/"]');
      const avImg = opItem.querySelector('.avatar-wrapper img[src*="/avatar/"]');
      const spaceMatch = (authorLink ? authorLink.getAttribute("href") || "" : "").match(/\/space\/(\d+)/);
      const avMatch = (avImg ? avImg.getAttribute("src") || "" : "").match(/\/avatar\/(\d+)\.png/);
      const uid = (spaceMatch && spaceMatch[1]) || (avMatch && avMatch[1]) || "";
      if (!uid || !isSafeDictKey(uid)) return "";
      const name = (authorLink ? authorLink.textContent.trim() : "") || expectedAuthor;
      if (name && state.userCache && typeof state.userCache === "object") {
        const prev = (Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid]) || {};
        state.userCache[uid] = {
          ...prev,
          v: prev.v || 1,
          uid,
          name,
          avatar: `/avatar/${uid}.png`,
          ts: Date.now(),
        };
        pruneTimedCache(state.userCache, 400, 300);
        scheduleSaveJson(LS.USER_CACHE, state.userCache);
      }
      return uid;
    } catch (_) {
      return "";
    }
  }

  function getCurrentUserRank() {
    const uid = state.currentUserId !== undefined && state.currentUserId !== null && state.currentUserId !== ""
      ? String(state.currentUserId)
      : "";
    const cachedLevel = isSafeDictKey(uid) && state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, uid)
      ? state.userCache[uid]?.level
      : null;
    if (cachedLevel !== undefined && cachedLevel !== null) {
      const m = String(cachedLevel).match(/(\d+)/);
      if (m) {
        const lv = Number(m[1]);
        if (Number.isInteger(lv) && lv >= 0 && lv <= 6) return lv;
      }
    }
    const cards = document.querySelectorAll(".nsc-right-user .user-card, #nsk-right-panel-container .user-card");
    for (const card of cards) {
      const text = card.textContent || "";
      const m = text.match(/Lv\.?\s*(\d+)/i);
      if (m) {
        const lv = Number(m[1]);
        if (Number.isInteger(lv) && lv >= 0 && lv <= 6) return lv;
      }
    }
    return null;
  }

  function isFriend(name) {
    if (!name) return false;
    if (state.friends.some((f) => f.name === name)) return true;
    return state.followData.items.some((f) => f.name === name) && !state.removedFriends.has(name);
  }

  function rebuildBlacklistSet() {
    state.blacklistNameSet = new Set((state.blacklist || []).map((b) => b.name).filter(Boolean));
  }
  rebuildBlacklistSet();

  function isBlacklisted(name) {
    return Boolean(name && state.blacklistNameSet.has(name));
  }

  function isMemberHidden(name) {
    return isBlacklisted(name) || state.removedFans.has(name);
  }

  function toggleFriend(member, { localOnly = false } = {}) {
    if (!member || !member.name) return;
    if (localOnly ? state.friends.some((f) => f.name === member.name) : isFriend(member.name)) {
      state.friends = state.friends.filter((f) => f.name !== member.name);
      if (!localOnly) state.removedFriends.add(member.name);
    } else {
      if (!localOnly) state.removedFriends.delete(member.name);
      if (!state.friends.some((f) => f.name === member.name)) {
        state.friends.unshift({ uid: member.uid || "", name: member.name, avatar: member.avatar || "" });
      }
    }
    // A local friend action must not silently undo an official block.
    if (!localOnly) saveJson(LS.REMOVED_FRIENDS, Array.from(state.removedFriends));
    saveJson(LS.FRIENDS, state.friends);
    if (typeof renderRightBody === "function") renderRightBody();
  }

  const _blockListCoalescer = createKeyedInFlight();
  let _blockListRevision = 0;

  async function fetchServerBlockList(silent = false, force = false, verify = false) {
    const store = state.blockListState;
    const revision = verify ? ++_blockListRevision : _blockListRevision;
    const current = () => store === state.blockListState && revision === _blockListRevision;
    let lastSyncTs = 0;
    try { lastSyncTs = Number(localStorage.getItem(LS.BLACKLIST_TS)) || 0; } catch (_) {}
    if (silent && !force && !verify && lastSyncTs > 0 && Date.now() - lastSyncTs < 30 * 60 * 1000) {
      state.blockListState.items = state.blacklist;
      state.blockListState.loaded = true;
      return state.blacklist;
    }
    return _blockListCoalescer.run(revision, async () => {
      if (!current()) return null;
      store.loading = true;
      store.error = null;
      if (!silent && state.rightTab === "blacklist" && typeof renderRightBody === "function") renderRightBody();

      try {
        const json = await fetchJsonWithTimeout("/api/block-list/list", {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          cache: "no-store",
        });
        if (!current()) return null;
        const raw = Array.isArray(json?.data) ? json.data : json?.list;
        if (json?.success === false || !Array.isArray(raw) || raw.some((row) => !row || typeof row !== "object")) {
          throw new Error("无法验证官方屏蔽列表");
        }
        const mapped = [];
        const seen = new Set();
        for (const it of raw) {
          const rawUid = it.block_member_id ?? it.member_id ?? it.uid;
          const rawName = it.block_member_name ?? it.member_name ?? it.username ?? it.name;
          const uid = typeof rawUid === "string" || typeof rawUid === "number" ? String(rawUid).trim() : "";
          const name = typeof rawName === "string" ? rawName.trim() : "";
          if ((uid && !/^[1-9]\d*$/.test(uid)) || (!name && !uid)) throw new Error("无法验证官方屏蔽列表");
          const key = uid ? `uid:${uid}` : `name:${name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          mapped.push({
            uid,
            name: name || `用户#${uid}`,
            avatar: uid ? `/avatar/${uid}.png` : "",
          });
        }
        const prevKeySig = (state.blacklist || []).map((b) => `${b.uid || ""}:${b.name || ""}`).join("|");
        const nextKeySig = mapped.map((b) => `${b.uid || ""}:${b.name || ""}`).join("|");
        const changed = prevKeySig !== nextKeySig;
        store.items = mapped;
        store.loaded = true;
        state.blacklist = mapped;
        rebuildBlacklistSet();
        saveJson(LS.BLACKLIST, state.blacklist);
        safeSetLs(LS.BLACKLIST_TS, String(Date.now()));
        if (changed) {
          if (typeof renderTopicList === "function") renderTopicList();
          if (typeof applyMessageFilters === "function") applyMessageFilters();
        }
        return mapped;
      } catch (err) {
        if (current()) store.error = err.message;
        return null;
      } finally {
        if (current()) {
          store.loading = false;
          if (!silent && state.rightTab === "blacklist" && typeof renderRightBody === "function") renderRightBody();
        }
      }
    });
  }

  function isOfficiallyBlocked(member, list = state.blacklist) {
    const name = String(member?.name || "").trim();
    const uid = String(member?.uid || "");
    return list.some((b) => uid && b.uid ? String(b.uid) === uid : Boolean(name && b.name === name));
  }

  const _blockAction = createActionLock();

  async function setOfficialBlock(member, desired) {
    const result = await _blockAction.run("official-block", () => applyOfficialBlock(member, desired));
    return result?.locked ? { ok: false, message: "屏蔽操作进行中" } : result;
  }

  async function applyOfficialBlock(member, desired) {
    if (!member || (!member.name && !member.uid)) return { ok: false, message: "无效用户" };
    const name = String(member.name || "").trim();
    const store = state.blockListState;
    const before = await fetchServerBlockList(true, true);
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    if (!before) return { ok: false, message: "未能读取官方屏蔽列表，未提交" };
    const action = desired ? "added" : "removed";
    if (isOfficiallyBlocked(member, before) === desired) return { ok: true, action };
    let targetUid = member.uid;

    if (!desired) {
      if (!targetUid) targetUid = before.find((b) => b.name === name)?.uid;
      if (!targetUid && name) {
        targetUid = await resolveUidByUsername(name);
      }
      if (!/^[1-9]\d*$/.test(String(targetUid || "")) || !Number.isSafeInteger(Number(targetUid))) {
        return { ok: false, message: "未能获取该用户的 UID，无法从服务端移除黑名单" };
      }
    } else if (!name) return { ok: false, message: "请输入用户名" };
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    try {
      if (!desired) await apiPostJson("/api/block-list/del", { block_member_id: Number(targetUid) }, { timeoutMs: 12000 });
      else await apiPostJson("/api/block-list/add", { block_member_name: name }, { timeoutMs: 12000 });
    } catch (err) {
      return { ok: false, message: err.message };
    }
    if (store !== state.blockListState) return { ok: false, message: "登录状态已变化" };
    const list = await fetchServerBlockList(true, true, true);
    if (store !== state.blockListState || !list) return { ok: false, message: "未能读取官方屏蔽状态，无法确认操作结果" };
    if (isOfficiallyBlocked({ name, uid: targetUid }, list) !== desired) {
      return { ok: false, message: "官方屏蔽列表未确认变更" };
    }
    if (typeof renderRightBody === "function") renderRightBody();
    return { ok: true, action };
  }

  const READ_MAP_IDB_KEY = "read_map_v1";
  const READ_MAP_MAX_ITEMS = 10000;
  const READ_MAP_KEEP_ITEMS = 8000;
  const READ_MAP_TTL_MS = 365 * 24 * 60 * 60 * 1000;
  let _readMapIdbHydrated = false;
  let _readMapHydratePromise = null;
  let _readMapEpoch = 0;
  let _lastReadMapPruneAt = 0;
  let _readMapWritesSincePrune = 0;

  function pruneReadMapInPlace(mapObj, force = true) {
    if (!mapObj || typeof mapObj !== "object") return;
    const now = Date.now();
    if (!force && now - _lastReadMapPruneAt < 60 * 1000 && _readMapWritesSincePrune < 200) {
      return;
    }
    _lastReadMapPruneAt = now;
    _readMapWritesSincePrune = 0;
    const cutoff = now - READ_MAP_TTL_MS;
    const keys = Object.keys(mapObj);
    let remCount = 0;
    for (const k of keys) {
      const rec = mapObj[k];
      if (!isSafeDictKey(k) || !rec || (rec.ts && rec.ts < cutoff)) delete mapObj[k];
      else remCount += 1;
    }
    if (remCount > READ_MAP_MAX_ITEMS) {
      const rem = Object.keys(mapObj);
      if (rem.length > READ_MAP_MAX_ITEMS) {
        rem
          .sort((a, b) => ((mapObj[a] && mapObj[a].ts) || 0) - ((mapObj[b] && mapObj[b].ts) || 0))
          .slice(0, rem.length - READ_MAP_KEEP_ITEMS)
          .forEach((k) => delete mapObj[k]);
      }
    }
  }

  function buildReadMapLsMirror(mapObj) {
    const entries = Object.entries(mapObj || {})
      .filter(([k]) => isSafeDictKey(k))
      .sort((a, b) => ((b[1] && b[1].ts) || 0) - ((a[1] && a[1].ts) || 0))
      .slice(0, 500);
    const out = {};
    for (const [k, v] of entries) {
      if (isSafeDictKey(k)) out[k] = v;
    }
    return out;
  }

  async function hydrateReadMapFromIdb() {
    if (_readMapIdbHydrated) return state.readMap;
    if (_readMapHydratePromise) return _readMapHydratePromise;
    const startEpoch = _readMapEpoch;
    const p = (async () => {
      const useResultApi =
        typeof nscIdbGetResult === "function" &&
        (typeof _defaultNscIdbGet !== "function" ||
          nscIdbGet === _defaultNscIdbGet ||
          (typeof _defaultNscIdbGetResult === "function" && nscIdbGetResult !== _defaultNscIdbGetResult));
      const idbRes = useResultApi
        ? await nscIdbGetResult(READ_MAP_IDB_KEY)
        : (typeof nscIdbGet === "function" ? { ok: true, value: await nscIdbGet(READ_MAP_IDB_KEY) } : { ok: false, value: null });
      if (startEpoch !== _readMapEpoch) return state.readMap;
      if (!idbRes || !idbRes.ok) {
        state._readMapLastHydrateMerged = false;
        return state.readMap;
      }
      const idbData = idbRes.value;
      if (idbData && typeof idbData === "object") {
        let merged = false;
        for (const [k, v] of Object.entries(idbData)) {
          if (!isSafeDictKey(k) || !v || typeof v !== "object") continue;
          const cur = Object.prototype.hasOwnProperty.call(state.readMap, k) ? state.readMap[k] : null;
          if (!cur) {
            state.readMap[k] = { ...v, replies: Number(v.replies) || 0 };
            merged = true;
          } else {
            const curTs = Number(cur.ts) || 0;
            const idbTs = Number(v.ts) || 0;
            const maxReplies = Math.max(Number(cur.replies) || 0, Number(v.replies) || 0);
            if (idbTs > curTs) {
              state.readMap[k] = { ...cur, ...v, replies: maxReplies };
              merged = true;
            } else if (maxReplies > (Number(cur.replies) || 0)) {
              state.readMap[k] = { ...v, ...cur, replies: maxReplies };
              merged = true;
            }
          }
        }
        pruneReadMapInPlace(state.readMap, true);
        _readMapIdbHydrated = true;
        state._readMapLastHydrateMerged = merged;
        if (merged) {
          scheduleSaveJson(LS.READ_MAP, () => buildReadMapLsMirror(state.readMap), 400);
          if (typeof renderLeftNav === "function") renderLeftNav();
        }
      } else {
        _readMapIdbHydrated = true;
        state._readMapLastHydrateMerged = false;
        if (Object.keys(state.readMap).length > 0) {
          await nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
        }
      }
      return state.readMap;
    })().finally(() => {
      if (_readMapHydratePromise === p) _readMapHydratePromise = null;
    });
    _readMapHydratePromise = p;
    return p;
  }

  let _readMapIdbTimer = 0;
  let _readMapLsIdleId = 0;
  let _readMapLsTimerId = 0;

  function cancelScheduledReadMapLsMirror() {
    if (_readMapLsIdleId && typeof cancelIdleCallback === "function") {
      try { cancelIdleCallback(_readMapLsIdleId); } catch (_) {}
    }
    _readMapLsIdleId = 0;
    if (_readMapLsTimerId && typeof clearTimeout === "function") {
      clearTimeout(_readMapLsTimerId);
    }
    _readMapLsTimerId = 0;
    if (_saveJsonTimers.has(LS.READ_MAP)) {
      clearTimeout(_saveJsonTimers.get(LS.READ_MAP));
      _saveJsonTimers.delete(LS.READ_MAP);
    }
  }

  function scheduleReadMapLsMirrorSave() {
    cancelScheduledReadMapLsMirror();
    const schedEpoch = _readMapEpoch;
    const flush = () => {
      _readMapLsIdleId = 0;
      _readMapLsTimerId = 0;
      if (schedEpoch !== _readMapEpoch) return;
      saveJson(LS.READ_MAP, buildReadMapLsMirror(state.readMap));
    };
    if (typeof requestIdleCallback === "function") {
      _readMapLsIdleId = requestIdleCallback(flush, { timeout: 2000 });
    } else if (typeof setTimeout === "function") {
      _readMapLsTimerId = setTimeout(flush, 1200);
    } else {
      flush();
    }
  }

  function scheduleSaveReadMapIdb(delayMs = 2500) {
    if (_readMapIdbTimer) clearTimeout(_readMapIdbTimer);
    const schedEpoch = _readMapEpoch;
    _readMapIdbTimer = setTimeout(async () => {
      _readMapIdbTimer = 0;
      if (!_readMapIdbHydrated && schedEpoch === _readMapEpoch) {
        await hydrateReadMapFromIdb();
      }
      if (schedEpoch !== _readMapEpoch || !_readMapIdbHydrated) return;
      pruneReadMapInPlace(state.readMap, false);
      await nscIdbSet(READ_MAP_IDB_KEY, state.readMap);
    }, delayMs);
  }

  function clearReadMapAll() {
    _readMapEpoch += 1;
    _readMapHydratePromise = null;
    _readMapIdbHydrated = true;
    _lastReadMapPruneAt = 0;
    _readMapWritesSincePrune = 0;
    if (_readMapIdbTimer) {
      clearTimeout(_readMapIdbTimer);
      _readMapIdbTimer = 0;
    }
    cancelScheduledReadMapLsMirror();
    state.readMap = {};
    saveJson(LS.READ_MAP, {});
    nscIdbDelete(READ_MAP_IDB_KEY);
  }

  function markPostOpenedAsRead(meta, opts = {}) {
    if (!meta || !isSafeDictKey(meta.postId)) return;
    if (!state.readMap || typeof state.readMap !== "object") state.readMap = {};
    const postId = String(meta.postId);
    const hadPrev = Object.prototype.hasOwnProperty.call(state.readMap, postId) && Boolean(state.readMap[postId]);
    const prev = hadPrev ? state.readMap[postId] : {};
    const prevReplies = Number(prev.replies) || 0;
    const incomingReplies = Number(meta.replies);
    const validIncoming = Number.isFinite(incomingReplies) && incomingReplies >= 0 ? Math.floor(incomingReplies) : 0;
    const replies = opts && opts.exact && Number.isFinite(incomingReplies) && incomingReplies >= 0
      ? validIncoming
      : Math.max(prevReplies, validIncoming);
    const hasIncomingRank = meta.rank !== undefined && meta.rank !== null;
    const prevVerifiedRank = prev.rankV === 2 && typeof normalizePostRank === "function"
      ? normalizePostRank(prev.rank)
      : 0;
    const nextRank = hasIncomingRank
      ? (typeof normalizePostRank === "function" ? normalizePostRank(meta.rank) : (Number(meta.rank) || 0))
      : prevVerifiedRank;
    const now = Date.now();
    state.readMap[postId] = {
      postId,
      url: meta.url || prev.url || `/post-${postId}-1`,
      title: meta.title || prev.title || `帖子 #${postId}`,
      author: meta.author || prev.author || "",
      avatar: meta.avatar || prev.avatar || "",
      category: meta.category || prev.category || "",
      replies,
      ...(nextRank > 0 ? { rank: nextRank, rankV: 2 } : {}),
      ts: now,
    };
    _readMapWritesSincePrune += 1;
    pruneReadMapInPlace(state.readMap, false);
    scheduleReadMapLsMirrorSave();
    scheduleSaveReadMapIdb();
    // 仅当未读计数或角标状态实际发生变化时才触发左栏重绘，避免切帖同步全扫频道
    let navBadgeChanged = false;
    if (!hadPrev || replies !== prevReplies) {
      const chData = state.channelData && typeof state.channelData === "object" ? state.channelData : null;
      const chList = chData ? Object.values(chData) : null;
      if (!chList || chList.length === 0) {
        navBadgeChanged = true;
      } else {
        for (const ch of chList) {
          const items = ch && Array.isArray(ch.items) ? ch.items : null;
          if (!items) continue;
          for (const it of items) {
            if (!it || String(it.postId) !== postId) continue;
            if (typeof isBlacklisted === "function" && isBlacklisted(it.author)) continue;
            const itReplies = Number(it.replies) || 0;
            const wasUnread = !hadPrev || itReplies > prevReplies;
            const nowUnread = itReplies > replies;
            if (wasUnread !== nowUnread) {
              navBadgeChanged = true;
              break;
            }
          }
          if (navBadgeChanged) break;
        }
      }
    }
    if (navBadgeChanged && typeof renderLeftNav === "function") renderLeftNav();
  }

  function reconcileReadMapRank(postId, rank) {
    if (!isSafeDictKey(postId) || !state.readMap || typeof state.readMap !== "object") return;
    const pid = String(postId);
    if (!Object.prototype.hasOwnProperty.call(state.readMap, pid) || !state.readMap[pid]) return;
    const rec = state.readMap[pid];
    const norm = typeof normalizePostRank === "function" ? normalizePostRank(rank) : (Number(rank) || 0);
    const cur = rec.rankV === 2 && typeof normalizePostRank === "function" ? normalizePostRank(rec.rank) : 0;
    const hadStaleUnverified = Boolean(rec.rank && rec.rankV !== 2);
    if (!hadStaleUnverified && cur === norm) return;
    if (norm > 0) {
      rec.rank = norm;
      rec.rankV = 2;
    } else {
      delete rec.rank;
      delete rec.rankV;
    }
    scheduleReadMapLsMirrorSave();
    scheduleSaveReadMapIdb();
  }

  function getReadStatus(postId, repliesCount) {
    if (!isSafeDictKey(postId)) return { status: "unread", delta: 0 };
    const rec = Object.prototype.hasOwnProperty.call(state.readMap, postId) ? state.readMap[postId] : null;
    if (!rec) return { status: "unread", delta: 0 };
    const delta = (Number(repliesCount) || 0) - (Number(rec.replies) || 0);
    if (delta > 0) return { status: "updated", delta };
    return { status: "read", delta: 0 };
  }

  const _collectionActionLock = createActionLock();
  let _collectionsPromise = null;
  let _collectionsAbortCtrl = null;
  async function ensureCollectionsLoaded(force = false) {
    const uid = String(state.currentUserId || "");
    if (state.collectionsLoaded && !force) return;
    if (_collectionsPromise && !force) return _collectionsPromise;
    if (force && _collectionsAbortCtrl) {
      try { _collectionsAbortCtrl.abort(); } catch (_) {}
      _collectionsAbortCtrl = null;
      _collectionsPromise = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    _collectionsAbortCtrl = ctrl;
    const myPromise = (async () => {
      try {
        const nextSet = new Set();
        let complete = true;
        for (let page = 1; page <= 50; page++) {
          if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) {
            complete = false;
            return;
          }
          const json = await fetchJsonWithTimeout(`/api/statistics/list-collection?page=${page}`, {
            headers: { Accept: "application/json, text/plain, */*" },
            credentials: "include",
            timeoutMs: 12000,
            ...(ctrl ? { signal: ctrl.signal } : {}),
          }).catch(() => {
            complete = false;
            return null;
          });
          if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) {
            complete = false;
            return;
          }
          if (!json) {
            complete = false;
            break;
          }
          const rows = (json && (json.collections || json.data || json.list)) || [];
          if (!Array.isArray(rows) || rows.length === 0) break;
          let addedOnPage = 0;
          for (const it of rows) {
            const pid = String(it.post_id || it.postId || it.id || "").trim();
            if (pid && !nextSet.has(pid)) {
              nextSet.add(pid);
              addedOnPage++;
            }
          }
          if (rows.length < 15 || addedOnPage === 0) break;
        }
        if ((ctrl && ctrl.signal.aborted) || String(state.currentUserId || "") !== uid) return;
        if (complete) {
          state.collectedSet = nextSet;
          state.collectionsLoaded = true;
          saveJson(LS.COLLECTIONS, Array.from(nextSet).slice(0, 1000));
        } else if (nextSet.size > 0) {
          for (const pid of nextSet) state.collectedSet.add(pid);
          saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 1000));
        }
        const synthColSpan = typeof document !== "undefined" && typeof document.querySelector === "function"
          ? document.querySelector('.nsc-synth-user-card [data-nsc-stat="collections"] > span')
          : null;
        if (synthColSpan && (state.collectionsLoaded || state.collectedSet.size > 0)) {
          synthColSpan.textContent = `收藏 ${state.collectedSet.size}`;
        }
        if (state.currentRoom && state.currentPostId) {
          const colBtn = document.getElementById("nsc-collect-post-btn");
          if (colBtn) {
            const on = state.collectedSet.has(String(state.currentPostId));
            colBtn.classList.toggle("is-active", on);
            colBtn.innerHTML = `${ICONS.bookmark}<span>${on ? "已收藏" : "收藏"}</span>`;
          }
        }
      } catch (_) {
      } finally {
        if (_collectionsPromise === myPromise) _collectionsPromise = null;
        if (_collectionsAbortCtrl === ctrl) _collectionsAbortCtrl = null;
      }
    })();
    _collectionsPromise = myPromise;
    return myPromise;
  }

  async function togglePostCollection(postId, btnEl = null) {
    const pid = String(postId || "").trim();
    if (!pid) return { ok: false };
    const uid = String(state.currentUserId || "");
    const res = await _collectionActionLock.run(pid, async () => {
      if (btnEl) btnEl.disabled = true;
      try {
        if (!state.collectionsLoaded) {
          await ensureCollectionsLoaded(false);
          if (!state.collectionsLoaded && _collectionsPromise) {
            await _collectionsPromise;
          }
          if (String(state.currentUserId || "") !== uid) {
            return { ok: false, aborted: true };
          }
          if (!state.collectionsLoaded) {
            return { ok: false, message: "收藏列表尚未完成同步，请重试" };
          }
        }
        const isCollected = state.collectedSet.has(pid);
        const action = isCollected ? "remove" : "add";
        const resp = await fetchWithTimeout("/api/statistics/collection", {
          method: "POST",
          credentials: "include",
          headers: getNodeSeekPostHeaders(),
          body: JSON.stringify({ action, postId: Number(pid) }),
          timeoutMs: 12000,
        });
        const json = await resp.json().catch(() => ({}));
        if (String(state.currentUserId || "") !== uid) {
          return { ok: false, aborted: true };
        }
        if (!resp.ok || json.success === false) {
          throw new Error(json.message || `HTTP ${resp.status}`);
        }
        if (action === "add") state.collectedSet.add(pid);
        else state.collectedSet.delete(pid);
        saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 1000));
        state.hubData.collections = { items: [], page: 0, loading: false, noMore: false, error: null };

        if (btnEl) {
          const on = state.collectedSet.has(pid);
          btnEl.classList.toggle("is-active", on);
          btnEl.innerHTML = `${ICONS.bookmark}<span>${on ? "已收藏" : "收藏"}</span>`;
        }
        const colStatSpans = typeof document.querySelectorAll === "function"
          ? document.querySelectorAll('.user-card .user-stat a[href*="#collections"] span, .nsc-synth-user-card [data-nsc-stat="collections"] > span')
          : [];
        for (const colStatSpan of colStatSpans) {
          const m = colStatSpan.textContent.match(/(\d+)/);
          if (state.collectionsLoaded) {
            colStatSpan.textContent = `收藏 ${state.collectedSet.size}`;
          } else if (m) {
            const nextCnt = Math.max(0, Number(m[1]) + (action === "add" ? 1 : -1));
            colStatSpan.textContent = `收藏 ${nextCnt}`;
          }
        }
        if (state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") syncRightNickPrivacyUi();
        return { ok: true, collected: action === "add" };
      } catch (err) {
        return { ok: false, message: err.message };
      } finally {
        if (btnEl) btnEl.disabled = false;
      }
    });
    return res && res.skipped ? { ok: false, skipped: true } : res;
  }

  const _authResetHooks = new Map();
  const _authLoginHooks = new Map();

  function registerAuthResetHook(id, fn) {
    if (!id || typeof fn !== "function") return;
    _authResetHooks.set(String(id), fn);
  }

  function runAuthResetHooks(prevUid, nextUid) {
    for (const fn of _authResetHooks.values()) {
      try { fn(prevUid, nextUid); } catch (_) {}
    }
  }

  function registerAuthLoginHook(id, fn) {
    if (!id || typeof fn !== "function") return;
    _authLoginHooks.set(String(id), fn);
  }

  function runAuthLoginHooks(nextUid, prevUid) {
    for (const fn of _authLoginHooks.values()) {
      try { fn(nextUid, prevUid); } catch (_) {}
    }
  }
