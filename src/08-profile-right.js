  const _profileInFlight = new Map();
  let _profileAuthGen = 0;

  async function fetchUserProfile(uid, nameFallback) {
    const cached = uid ? state.userCache[uid] : null;
    if (cached && cached.v >= 2 && Date.now() - cached.ts < 12 * 3600000) {
      return cached;
    }
    const uidKey = uid ? String(uid) : "";
    if (uidKey && _profileInFlight.has(uidKey)) {
      return _profileInFlight.get(uidKey);
    }
    const info = {
      v: 2,
      uid: uid || "",
      name: nameFallback || "Seeker",
      avatar: uid ? `/avatar/${uid}.png` : "",
      level: "--",
      days: "--",
      legs: "--",
      stars: "--",
      posts: "--",
      comments: "--",
      fans: "--",
      bio: "",
      signature: "",
      readme: "",
      ts: Date.now(),
    };
    if (!uidKey) return info;

    const reqPromise = (async () => {
      try {
        const resp = await fetch(`/api/account/getInfo/${encodeURIComponent(uidKey)}?readme=1`, { credentials: "include" });
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.success && data.detail) {
            const d = data.detail;
            info.name = d.member_name || info.name;
            info.level = d.rank !== undefined ? `Lv ${d.rank}` : "--";
            info.legs = d.coin !== undefined ? String(d.coin) : "--";
            info.stars = d.stardust !== undefined ? String(d.stardust) : "--";
            info.posts = d.nPost !== undefined ? String(d.nPost) : "--";
            info.comments = d.nComment !== undefined ? String(d.nComment) : "--";
            info.fans = d.fans !== undefined ? String(d.fans) : "--";
            info.bio = d.bio || "";
            info.signature = d.signature || d.sign || "";
            info.readme = d.readme || "";
            if (d.created_at) {
              const cMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(d.created_at) : new Date(d.created_at).getTime();
              if (cMs > 0) {
                const days = Math.max(1, Math.floor((Date.now() - cMs) / 86400000));
                info.days = `${days}天`;
              }
            }
            state.userCache[uidKey] = info;
            pruneTimedCache(state.userCache, 400, 300);
            scheduleSaveJson(LS.USER_CACHE, state.userCache);
            return info;
          }
        }
      } catch (_) {}
      return info;
    })().finally(() => {
      _profileInFlight.delete(uidKey);
    });

    _profileInFlight.set(uidKey, reqPromise);
    return reqPromise;
  }

  function extractUsersFromTempScript(doc) {
    const out = [];
    const seen = new Set();
    const cfg = parseTempScriptConfig(doc);
    if (!cfg) return out;
    try {

      const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        const uid = node.member_id || node.uid || node.user_id || node.follow_id || node.fan_id;
        const name = node.member_name || node.username || node.name || node.nick;
        if (uid && name && typeof name === "string" && String(uid) !== String(cfg.user && cfg.user.member_id)) {
          const suid = String(uid);
          if (!seen.has(suid)) {
            seen.add(suid);
            out.push({ uid: suid, name: name.trim(), avatar: `/avatar/${suid}.png` });
          }
        }
        for (const k of Object.keys(node)) {
          if (k === "user") continue;
          walk(node[k]);
        }
      };
      walk(cfg);
    } catch (_) {}
    return out;
  }

  function extractUsersFromDom(doc) {
    const out = [];
    const seen = new Set();
    const scopes = doc.querySelectorAll("#nsk-frame-block a[href*='/space/'], #nsk-body-left a[href*='/space/'], .nsk-container a[href*='/space/']");
    for (const a of scopes) {
      if (a.closest(".user-card, header, .hover-user-card, .nsk-new-member-board")) continue;
      const m = (a.getAttribute("href") || "").match(/\/space\/(\d+)/);
      if (!m) continue;
      const uid = m[1];
      if (seen.has(uid)) continue;
      const card = a.closest("li, .fan-item, .follow-item, .item, div") || a.parentElement;
      const img = card ? card.querySelector("img") : null;
      const avatar = img ? img.getAttribute("src") : `/avatar/${uid}.png`;
      let name = a.textContent.trim();
      if (!name && card) {
        const nmEl = card.querySelector("a[href*='/space/']:not(:empty), .username, .Username");
        if (nmEl) name = nmEl.textContent.trim();
      }
      if (!name) name = a.getAttribute("title") || `用户#${uid}`;
      seen.add(uid);
      out.push({ uid, name, avatar });
    }
    return out;
  }

  function fetchFansViaHiddenIframe(url, signal) {
    return withHiddenIframe(url, {
      pollMs: 250,
      timeoutMs: 4500,
      signal,
      onPoll(idoc, attempts, finish) {
        const found = extractUsersFromDom(idoc);
        if (found.length > 0 || attempts > 16) finish(found);
      },
    }).then((res) => res || []);
  }

  const _fansGuards = { fans: createLatestGuard(), follow: createLatestGuard() };
  const _socialReads = new WeakMap();
  let _followReadback = null;
  let _syncOpenProfileFollow = null;

  // An explicit empty official list is valid; a missing list or malformed row
  // cannot establish that any target is absent.
  function parseOfficialSocialList(data) {
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        ("success" in data && data.success !== true)) return null;
    const list = data.memberList ?? data.list ?? data.data;
    if (!Array.isArray(list)) return null;
    const users = new Map();
    for (const row of list) {
      if (!row || typeof row !== "object" || Array.isArray(row)) return null;
      const id = row.member_id ?? row.uid ?? row.user_id ?? row.id;
      if (typeof id !== "string" && !Number.isSafeInteger(id)) return null;
      const uid = String(id).trim();
      if (!/^[1-9]\d*$/.test(uid)) return null;
      const name = row.member_name ?? row.username ?? row.name ?? row.nick;
      if (!users.has(uid)) users.set(uid, {
        uid, name: (typeof name === "string" && name.trim()) || `用户#${uid}`, avatar: `/avatar/${uid}.png`,
      });
    }
    return Array.from(users.values());
  }

  async function readOfficialSocialList(type, signal, timeoutMs) {
    const data = await apiGetJson(`/api/fans/${type}`, { method: "GET", cache: "no-store", signal, timeoutMs });
    const list = parseOfficialSocialList(data);
    if (list === null) throw new Error(type === "follow" ? "无法验证官方关注列表" : "无法验证官方粉丝列表");
    return list;
  }

  function renderSocialListIfVisible(type) {
    if ((!state.rightPanelMode || state.rightPanelMode === "social") &&
        state.rightTab === (type === "follow" ? "friends" : "fans")) renderRightBody();
  }

  function fetchFansOrFollow(type) {
    const store = type === "follow" ? state.followData : state.fansData;
    const account = state.currentUserId;
    if (!account || !store || !_fansGuards[type]) return Promise.resolve(null);
    if (type === "follow" && _followReadback?.store === store && _followReadback.account === account) {
      return _followReadback.promise;
    }
    const pending = _socialReads.get(store);
    if (pending?.account === account) return pending.promise;
    const guard = _fansGuards[type];
    const tok = guard.next();
    const current = () => guard.isCurrent(tok.seq) && state.currentUserId === account &&
      store === (type === "follow" ? state.followData : state.fansData);
    store.loading = true;
    store.error = null;
    const promise = (async () => {
      if (!current()) return null;
      try {
        let list;
        try {
          list = await readOfficialSocialList(type, tok.signal, 5000);
        } catch (err) {
          // Only the fans display retains its legacy fallback. Follow never
          // derives relationship state from scraped HTML or a failed API read.
          if (type === "follow" || !current() || err?.name === "AbortError") throw err;
          const url = "/fans?type=fans";
          const resp = await fetchWithTimeout(url, { credentials: "include", timeoutMs: 12000, signal: tok.signal });
          if (!current()) return null;
          list = [];
          if (resp.ok) {
            const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            if (!current()) return null;
            list = extractUsersFromDom(doc);
            if (!list.length) list = extractUsersFromTempScript(doc);
          }
          if (!list.length) list = await fetchFansViaHiddenIframe(url, tok.signal);
        }
        if (!current()) return null;
        store.items = list;
        store.loaded = true;
        return list;
      } catch (err) {
        if (current()) {
          if (type === "follow") store.loaded = false;
          store.error = err?.message || "读取列表失败";
        }
        return null;
      }
    })().finally(() => {
      if (_socialReads.get(store)?.promise === promise) _socialReads.delete(store);
      if (!current()) return;
      store.loading = false;
      if (type === "follow") _syncOpenProfileFollow?.();
      renderSocialListIfVisible(type);
    });
    _socialReads.set(store, { account, promise });
    if (type === "follow") _syncOpenProfileFollow?.();
    renderSocialListIfVisible(type);
    return promise;
  }

  function getContentRowTime(row) {
    for (const raw of [row.created_at, row.createdAt, row.timestampMs, row.timestamp, row.time, row.timeTitle, row.timeText, row.timeStr]) {
      const timestampMs = parseFlexibleDate(raw);
      if (timestampMs > 0) return { text: formatChineseTime("", raw, ""), timestampMs };
    }
    const cachedText = [row.timeText, row.timeStr, row.time]
      .find((raw) => typeof raw === "string" && raw.trim());
    return { text: formatChineseTime(cachedText), timestampMs: 0 };
  }

  // Page-level cache: one fetch supplies all direct floors on that page.
  const _spaceTimePages = new Map();
  const _spaceTimePending = new Map();
  const _spaceTimeScopes = new Map();
  let _spaceTimeNext = 0, _spaceTimeGeneration = 0, _spaceTimeTimer = null, _spaceTimeCooldownUntil = 0;
  const _spaceTimeRunning = new Set();

  function getSpaceCommentFloor(row) {
    const raw = row.floor_id;
    const floor = Number(raw);
    return (typeof raw === "number" || (typeof raw === "string" && /^[1-9]\d*$/.test(raw))) &&
      Number.isSafeInteger(floor) && floor > 0 ? floor : null;
  }

  function spaceTimeTarget(row, kind) {
    const pid = validContentId(row.post_id || row.postId || (kind === "posts" && row.id));
    const floor = kind === "posts" ? 0 : getSpaceCommentFloor(row);
    if (!pid || floor === null) return null;
    return { url: `/post-${pid}-${Math.max(1, Math.ceil(floor / 10))}`, floor };
  }

  function compactReplyText(text) {
    return typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  }

  function readReplyArticle(article) {
    if (!article) return "";
    const copy = article.cloneNode(true);
    for (const el of copy.querySelectorAll("blockquote, script, style, template, [hidden]")) el.remove();
    return compactReplyText(copy.textContent);
  }

  function extractSpacePage(doc) {
    const times = new Map(), replies = new Map();
    const add = (floor, node) => {
      const el = node?.querySelector(":scope > .nsk-content-meta-info .date-created time");
      if (!el) return;
      const timestampMs = [el.getAttribute("datetime"), el.getAttribute("title")]
        .map(parseFlexibleDate).find(ms => ms > 0) || 0;
      const { text } = getTimeFromEl(el);
      if (text) times.set(floor, { text, timestampMs });
    };
    add(0, doc.querySelector(".nsk-post .content-item"));
    for (const li of doc.querySelectorAll("ul.comments > li.content-item[id]")) {
      const floor = /^[1-9]\d*$/.test(li.id) ? Number(li.id) : 0;
      if (!Number.isSafeInteger(floor) || floor <= 0) continue;
      add(floor, li);
      // Retain only compact text and identity; never keep the parsed page or scan it again.
      const href = li.querySelector(':scope > .nsk-content-meta-info .author-name')?.getAttribute("href");
      const uid = href?.match(/^\/space\/([1-9]\d*)\/?$/)?.[1];
      replies.set(floor, !replies.has(floor) && uid ? {
        uid, text: readReplyArticle(li.querySelector(":scope > article.post-content")),
      } : null);
    }
    return { times, replies };
  }

  function cachedSpacePage(url) {
    const cached = _spaceTimePages.get(url);
    return cached && cached.until > Date.now() ? cached : null;
  }

  function loadedSpaceFloors(target) {
    const pid = getPostIdFromPath(target.url);
    const rooms = [state.currentRoom, typeof _postRoomCache !== "undefined" ? _postRoomCache.get(pid)?.room : null];
    const floor = String(target.floor);
    return rooms.filter(room => String(room?.pid) === pid).map(room => target.floor === 0 ? room.opObj :
      room.flatComments?.find(c => String(c.floorId) === floor) || room.threadReplyCache?.get(floor)).filter(Boolean);
  }

  function loadedSpaceTime(target) {
    if (!target) return null;
    // Room time is creation time; channel list time can represent activity instead.
    for (const obj of loadedSpaceFloors(target)) {
      const timestampMs = parseFlexibleDate(obj.timeTitle) || 0;
      if (timestampMs > 0 || obj.timeText) return { timestampMs, text: obj.timeText };
    }
    return cachedSpacePage(target.url)?.times?.get(target.floor) || null;
  }

  function finishSpaceTime(job, times) {
    if (_spaceTimePending.get(job.url) === job) _spaceTimePending.delete(job.url);
    job.resolve(times);
  }

  function pruneSpaceTimeJobs() {
    for (const job of _spaceTimePending.values()) {
      if (job.wants.some(fn => fn())) continue;
      job.controller?.abort();
      finishSpaceTime(job, null);
    }
  }

  function pumpSpaceTimes() {
    if (_spaceTimeTimer !== null) clearTimeout(_spaceTimeTimer);
    _spaceTimeTimer = null;
    // Visible rows are enqueued by the intersection observer; dead jobs
    // never consume a request slot. Shared lastSpeak callers remain wanted.
    const job = [..._spaceTimePending.values()].find(j => !j.controller && j.wants.some(fn => fn()));
    if (!job || _spaceTimeRunning.size >= 2) return;
    const wait = _spaceTimeNext - Date.now();
    if (wait > 0) {
      _spaceTimeTimer = setTimeout(pumpSpaceTimes, wait);
      return;
    }
    _spaceTimeNext = Date.now() + 350;
    job.controller = new AbortController();
    _spaceTimeRunning.add(job);
    (async () => {
      let page = null, throttled = false;
      try {
        const res = await fetchWithTimeout(job.url, { credentials: "include", timeoutMs: 10000, signal: job.controller.signal });
        if (job.generation !== _spaceTimeGeneration || job.controller.signal.aborted) return;
        if (res.status === 429) {
          throttled = true;
          const retry = res.headers?.get("Retry-After");
          const delay = retry == null ? 0 : /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
          _spaceTimeCooldownUntil = Date.now() + Math.max(10000, delay || 0);
          _spaceTimeNext = Math.max(_spaceTimeNext, _spaceTimeCooldownUntil);
        } else if (res.ok && (!res.url || new URL(res.url).pathname === job.url)) {
          const html = await res.text();
          if (job.generation !== _spaceTimeGeneration || job.controller.signal.aborted) return;
          page = extractSpacePage(new DOMParser().parseFromString(html, "text/html"));
        }
      } catch (_) {} finally {
        _spaceTimeRunning.delete(job);
        if (!job.controller.signal.aborted && job.generation === _spaceTimeGeneration && !throttled) {
          _spaceTimePages.delete(job.url);
          _spaceTimePages.set(job.url, { ...page, until: Date.now() + (page?.times.size || page?.replies.size ? 3600000 : 60000) });
          while (_spaceTimePages.size > 160) _spaceTimePages.delete(_spaceTimePages.keys().next().value);
        }
        finishSpaceTime(job, job.controller.signal.aborted || job.generation !== _spaceTimeGeneration ? null : page?.times || null);
        pumpSpaceTimes();
      }
    })();
    pumpSpaceTimes();
  }

  function fetchSpacePageTimes(url, wanted = () => true) {
    const cached = cachedSpacePage(url);
    if (cached) return Promise.resolve(cached.times || null);
    const pending = _spaceTimePending.get(url);
    if (pending) { pending.wants.push(wanted); return pending.promise; }
    const job = { url, wants: [wanted], generation: _spaceTimeGeneration };
    job.promise = new Promise(resolve => { job.resolve = resolve; });
    _spaceTimePending.set(url, job);
    pumpSpaceTimes();
    return job.promise;
  }

  function spaceTimeTitle(value) {
    return value?.timestampMs > 0 ? new Date(value.timestampMs).toLocaleString() : "";
  }

  function fillSpaceTime(row, value) {
    const el = row.querySelector(".nsc-space-content-time");
    el.textContent = value.timestampMs ? formatRelativeFromMs(value.timestampMs) : value.text;
    el.title = spaceTimeTitle(value);
  }

  function clearSpaceTimeScope(body) {
    const scope = _spaceTimeScopes.get(body);
    if (!scope) return;
    scope.observer.disconnect();
    scope.closeObserver?.disconnect();
    scope.visible.clear();
    _spaceTimeScopes.delete(body);
    pruneSpaceTimeJobs();
    pumpSpaceTimes();
  }

  function observeSpaceTimes(body) {
    if (typeof IntersectionObserver !== "function") return;
    const backdrop = body.closest(".nsc-modal-backdrop, #nsc-space-backdrop, #nsc-hub-backdrop");
    const visible = new Set();
    const scope = { visible };
    const live = row => _spaceTimeScopes.get(body) === scope && visible.has(row) && body.contains(row) && (!backdrop || backdrop.classList.contains("is-open"));
    scope.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const row = entry.target;
        if (!entry.isIntersecting) { visible.delete(row); continue; }
        visible.add(row);
        const target = row._spaceTimeTarget;
        if (!live(row)) continue;
        const cached = loadedSpaceTime(target);
        if (cached) { fillSpaceTime(row, cached); scope.observer.unobserve(row); visible.delete(row); continue; }
        fetchSpacePageTimes(target.url, () => live(row)).then(times => {
          const value = times?.get(target.floor);
          if (value && live(row)) {
            fillSpaceTime(row, value);
            scope.observer.unobserve(row);
            visible.delete(row);
          }
        });
      }
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    }, { root: body });
    if (backdrop && typeof MutationObserver === "function") {
      scope.closeObserver = new MutationObserver(() => {
        if (!backdrop.classList.contains("is-open")) clearSpaceTimeScope(body);
      });
      scope.closeObserver.observe(backdrop, { attributes: true, attributeFilter: ["class"] });
    }
    _spaceTimeScopes.set(body, scope);
    for (const row of body.querySelectorAll(".nsc-hub-row")) if (row._spaceTimeTarget) scope.observer.observe(row);
  }

  function validContentId(value) {
    return (typeof value === "number" || typeof value === "string") &&
      /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value)) ? String(value) : "";
  }

  async function fetchUserLastSpeak(uid, { forProfile = false, wanted = () => true } = {}) {
    uid = validContentId(uid);
    if (!uid) return null;
    const generation = _spaceTimeGeneration;
    const cached = state.lastSpeakCache[uid];
    const maxAge = forProfile ? 60000 : 30 * 60000;
    if (cached && (!forProfile || cached.replyVerified || cached.replyVerified === false && !cached.postId) &&
        Date.now() - cached.ts < maxAge) {
      return cached;
    }

    try {
      const rows = await readContentPage(uid, "comments", 1);
      if (generation !== _spaceTimeGeneration || !wanted()) return null;
      const first = forProfile ? rows.find(row => row && row.floor_id !== 0 && row.floor_id !== "0") : rows[0];
      const target = first && spaceTimeTarget(first, "comments");
      if (!first) {
        const emptyObj = { timeStr: "暂无发言", timestampMs: 0, title: "", link: "", postId: "", replyVerified: false, ts: Date.now() };
        state.lastSpeakCache[uid] = emptyObj;
        pruneTimedCache(state.lastSpeakCache, 500, 350);
        scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
        return emptyObj;
      }

      const postId = String(first.post_id || first.postId || "");
      const floorId = getSpaceCommentFloor(first) || 0;
      const title = first.title || `帖子 #${postId}`;
      const pageIndex = floorId > 0 ? Math.ceil(floorId / 10) : 1;
      const postUrl = `/post-${postId}-${pageIndex}`;

      let { text: timeStr, timestampMs } = getContentRowTime(first);
      if (!timeStr) timeStr = "近期发言";

      let pageTimeRequested = false;
      if (!timestampMs) {
        let value = loadedSpaceTime(target);
        if (!value && target && (!forProfile || Date.now() >= _spaceTimeCooldownUntil)) {
          pageTimeRequested = true;
          value = (await fetchSpacePageTimes(target.url, wanted))?.get(target.floor);
        }
        if (value) {
          timestampMs = value.timestampMs;
          timeStr = timestampMs ? formatRelativeFromMs(timestampMs) : value.text;
        }
      }

      if (generation !== _spaceTimeGeneration || !wanted()) return null;
      const result = {
        timeStr,
        timestampMs,
        title,
        postId,
        floorId,
        link: `${postUrl}#${floorId}`,
        postUrl,
        replyVerified: Boolean(target),
        replyText: target ? compactReplyText(first.text) : "",
        pageTimeRequested,
        ts: Date.now(),
      };
      // Other consumers keep the original first-row semantics (including topic metadata).
      if (first === rows[0]) {
        state.lastSpeakCache[uid] = result;
        pruneTimedCache(state.lastSpeakCache, 500, 350);
        scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
      }
      return result;
    } catch (_) {
      return { timeStr: "查询失败", timestampMs: 0, title: "", link: "", postId: "", ts: 0 };
    }
  }

  function getContentItemKey(it, kind) {
    if (!it) return "";
    if (kind === "comments") {
      const pid = String(it.post_id || "");
      const hasFloor = it.floor_id !== undefined && it.floor_id !== null && it.floor_id !== "";
      const fid = hasFloor ? Number(it.floor_id) : (it.id || it.created_at || "");
      return `${pid}_${fid}`;
    }
    return String(it.post_id || it.postId || it.id || "");
  }

  const IDX_IDB_TTL_MS = 7 * 24 * 3600 * 1000;
  function getIdxIdbKey(uid, kind) {
    return `idx_${uid}_${kind}`;
  }

  async function saveContentIndexToIdb(uid, kind, st) {
    if (!uid || !kind || !st || typeof nscIdbSet !== "function") return;
    try {
      await nscIdbSet(getIdxIdbKey(uid, kind), {
        items: Array.isArray(st.items) ? st.items : [],
        page: Number(st.page) || 0,
        noMore: Boolean(st.noMore),
        fullIndexed: Boolean(st.fullIndexed),
        ts: Date.now(),
      });
    } catch (_) {}
  }

  async function hydrateContentIndexFromIdb(uid, kind, st) {
    if (!uid || !kind || !st || st._idbHydrated || st._idbHydrating || typeof nscIdbGet !== "function") return false;
    st._idbHydrating = true;
    try {
      const cached = await nscIdbGet(getIdxIdbKey(uid, kind));
      st._idbHydrated = true;
      if (!cached || !Array.isArray(cached.items)) return false;
      if (cached.ts && Date.now() - cached.ts > IDX_IDB_TTL_MS) return false;
      if (cached.items.length === 0 && !cached.fullIndexed && !cached.noMore) return false;
      const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
      for (const r of cached.items) {
        const k = getContentItemKey(r, kind);
        if (k && !seen.has(k)) {
          seen.add(k);
          st.items.push(r);
        }
      }
      st.page = Math.max(Number(st.page) || 0, Number(cached.page) || 0);
      if (cached.noMore) st.noMore = true;
      if (cached.fullIndexed) st.fullIndexed = true;
      if (kind === "collections") {
        for (const r of st.items) {
          const pid = String(r.post_id || r.postId || r.id || "");
          if (pid) state.collectedSet.add(pid);
        }
        state.collectionsLoaded = true;
      }
      return true;
    } catch (_) {
      st._idbHydrated = true;
      return false;
    } finally {
      st._idbHydrating = false;
    }
  }

  function buildContentListUrl(uid, kind, page) {
    if (kind === "comments") return `/api/content/list-comments?uid=${encodeURIComponent(uid)}&page=${page}`;
    if (kind === "collections") return `/api/statistics/list-collection?page=${page}`;
    return `/api/content/list-discussions?uid=${encodeURIComponent(uid)}&page=${page}`;
  }

  function extractContentRows(json, kind) {
    if (!json) return [];
    if (kind === "comments") return json.comments || json.data || json.list || [];
    if (kind === "collections") return json.collections || json.data || json.list || [];
    return json.discussions || json.data || json.list || [];
  }

  // Space lists and recent speech share the first comments page, not a partial IDB index.
  const _firstCommentReads = createKeyedInFlight();
  const _firstCommentPages = new Map();
  let _firstCommentController;

  function readContentPage(uid, kind, page, refresh = false, pageSignal = undefined) {
    const url = buildContentListUrl(uid, kind, page);
    if (kind !== "comments" || page !== 1) return apiGetJson(url, pageSignal ? { signal: pageSignal } : undefined).then(json => extractContentRows(json, kind));
    const cached = _firstCommentPages.get(url);
    if (!refresh && cached?.until > Date.now()) return Promise.resolve(cached.rows);
    const generation = _spaceTimeGeneration;
    const signal = (_firstCommentController ||= typeof AbortController === "function" ? new AbortController() : null)?.signal;
    return _firstCommentReads.run(url, async () => {
      const json = await apiGetJson(url, { signal });
      const rows = extractContentRows(json, kind);
      if (generation !== _spaceTimeGeneration || json?.success === false ||
          ![json?.comments, json?.data, json?.list].some(Array.isArray) || !Array.isArray(rows)) {
        throw new Error("评论列表读取失败");
      }
      _firstCommentPages.delete(url);
      _firstCommentPages.set(url, { rows, until: Date.now() + 60000 });
      while (_firstCommentPages.size > 100) _firstCommentPages.delete(_firstCommentPages.keys().next().value);
      return rows;
    });
  }

  function syncCollectionsCacheIfNeeded(kind, items) {
    if (kind !== "collections") return;
    for (const r of items || []) {
      const pid = String(r.post_id || r.postId || r.id || "");
      if (pid) state.collectedSet.add(pid);
    }
    state.collectionsLoaded = true;
    saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 300));
  }

  async function runControlledContentIndex({ st, uid, kind, mode = "auto", isStale, onUpdate }) {
    if (!st || !uid || st.fullLoading) return;
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    if (st.loading) {
      st._pageSeq = (st._pageSeq || 0) + 1;
      st._hubSeq = (st._hubSeq || 0) + 1;
      st.loading = false;
    }
    if (st.searchQuery === undefined) st.searchQuery = "";
    const runMode = mode === "sync" ? "sync" : mode === "full" ? "full" : (st.fullIndexed || st.noMore ? "sync" : "full");
    st._indexMode = runMode;
    st.fullLoading = true;
    st.error = null;
    st.fullProgress = runMode === "sync" ? "增量同步中..." : "正在准备全量索引...";
    if (typeof onUpdate === "function") onUpdate();

    let pagesProcessed = 0;
    let idbDirty = false;
    try {
      if (runMode === "sync") {
        const existingKeys = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        let insertOffset = 0;
        let newlyTotal = 0;
        let page = 1;
        while (!isStale()) {
          const rows = await readContentPage(uid, kind, page, true);
          if (!Array.isArray(rows) || rows.length === 0) {
            if (existingKeys.size === 0 && !isStale()) {
              st.noMore = true;
              st.fullIndexed = true;
              idbDirty = true;
            }
            break;
          }
          let hitExisting = false;
          const pageNew = [];
          for (const r of rows) {
            const k = getContentItemKey(r, kind);
            if (!k) continue;
            if (existingKeys.has(k)) {
              hitExisting = true;
            } else {
              existingKeys.add(k);
              pageNew.push(r);
            }
          }
          if (pageNew.length > 0) {
            st.items.splice(insertOffset, 0, ...pageNew);
            insertOffset += pageNew.length;
            newlyTotal += pageNew.length;
            syncCollectionsCacheIfNeeded(kind, pageNew);
            idbDirty = true;
          }
          pagesProcessed++;
          if (pagesProcessed % 5 === 0 && idbDirty) {
            idbDirty = false;
            await saveContentIndexToIdb(uid, kind, st);
          }
          st.fullProgress = `增量同步第 ${page} 页 (+${newlyTotal})`;
          if (!isStale() && typeof onUpdate === "function") onUpdate();
          if (hitExisting || rows.length < 15 || isStale()) {
            if (existingKeys.size === 0 && rows.length < 15 && !isStale()) {
              st.noMore = true;
              st.fullIndexed = true;
              idbDirty = true;
            }
            break;
          }
          page++;
          await new Promise((r) => setTimeout(r, 150));
        }
      } else {
        if (mode === "full" && (st.fullIndexed || st.noMore)) {
          st.page = 0;
          st.noMore = false;
          st.fullIndexed = false;
        }
        const baseItemsSnapshot = mode === "full" ? [] : [...st.items];
        let nextPage = Math.max(1, (st.page || 0) + 1);
        let contiguousPage = st.page || 0;
        const completedPages = new Set();
        const pageBuckets = new Map();
        let done = false;
        let hasError = false;
        const seen = new Set(baseItemsSnapshot.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        const flushOrderedPages = () => {
          const ordered = typeof mergeIndexedPagesOrdered === "function"
            ? mergeIndexedPagesOrdered(baseItemsSnapshot, pageBuckets, contiguousPage, (x) => getContentItemKey(x, kind))
            : st.items;
          st.items = ordered;
        };

        const worker = async () => {
          while (!done && !isStale()) {
            const curPage = nextPage++;
            try {
              const rows = await readContentPage(uid, kind, curPage, mode === "full");
              if (!Array.isArray(rows) || rows.length === 0) {
                done = true;
                break;
              }
              const pageNew = [];
              for (const r of rows) {
                const k = getContentItemKey(r, kind);
                if (!k || seen.has(k)) continue;
                seen.add(k);
                pageNew.push(r);
              }
              pageBuckets.set(curPage, pageNew);
              if (pageNew.length > 0) {
                syncCollectionsCacheIfNeeded(kind, pageNew);
                idbDirty = true;
              }
              completedPages.add(curPage);
              while (completedPages.has(contiguousPage + 1)) {
                contiguousPage++;
              }
              flushOrderedPages();
              const nextContig = Math.max(st.page || 0, contiguousPage);
              if (nextContig !== st.page) idbDirty = true;
              st.page = nextContig;
              pagesProcessed++;
              if (pagesProcessed % 5 === 0 && idbDirty) {
                idbDirty = false;
                await saveContentIndexToIdb(uid, kind, st);
              }
              st.fullProgress = `全量索引第 ${curPage} 页 · 已获取 ${st.items.length} 条`;
              if (!isStale() && typeof onUpdate === "function") onUpdate();
              if (rows.length < 15) {
                done = true;
                break;
              }
              if (isStale()) break;
              await new Promise((r) => setTimeout(r, 150));
            } catch (err) {
              hasError = true;
              done = true;
              throw err;
            }
          }
        };

        await Promise.all([worker(), worker()]);
        // 尾部未连续完成的页面也按页码升序收尾归并
        if (completedPages.size > 0) {
          const maxCompleted = Math.max(...Array.from(completedPages));
          contiguousPage = Math.max(contiguousPage, maxCompleted);
          flushOrderedPages();
        }
        if (!hasError && done && !isStale()) {
          st.noMore = true;
          st.fullIndexed = true;
          idbDirty = true;
        }
      }
    } catch (err) {
      if (!isStale()) st.error = err.message || "索引失败";
    } finally {
      if (idbDirty) {
        await saveContentIndexToIdb(uid, kind, st);
      }
      st.fullLoading = false;
      st.fullProgress = "";
      st._indexMode = "";
      if (!isStale() && typeof onUpdate === "function") onUpdate();
    }
  }

  function runSpaceFullIndex(store, kind, mode = "auto") {
    if (!store || !store.uid) return Promise.resolve();
    const st = kind === "comments" ? store.comments : store.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-space-backdrop");
      return !bd || !bd.classList.contains("is-open") || String(_spaceModalState.uid) !== String(store.uid);
    };
    return runControlledContentIndex({
      st,
      uid: store.uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserSpaceIfOpen(store.uid);
      },
    });
  }

  function runHubFullIndex(kind, mode = "auto") {
    detectCurrentUser();
    const uid = state.currentUserId;
    if (!uid) return Promise.resolve();
    const st = kind === "comments"
      ? state.hubData.comments
      : kind === "collections"
        ? state.hubData.collections
        : state.hubData.posts;
    const isStale = () => {
      const bd = document.getElementById("nsc-hub-backdrop");
      return !bd || !bd.classList.contains("is-open") || state.hubTab !== kind;
    };
    return runControlledContentIndex({
      st,
      uid,
      kind,
      mode,
      isStale,
      onUpdate: () => {
        if (!isStale()) renderUserHubIfOpen();
      },
    });
  }

  const _userSpaceCache = new Map();
  const MAX_SPACE_CACHE = 15;
  const SPACE_CACHE_TTL_MS = 5 * 60 * 1000;
  const _spaceModalState = { uid: "", info: null, tab: "posts", sigHtml: "" };

  function getOrCreateUserSpaceStore(infoOrUid, nameFallback) {
    const info =
      infoOrUid && typeof infoOrUid === "object"
        ? infoOrUid
        : { uid: String(infoOrUid || "").trim(), name: nameFallback || `用户 #${infoOrUid}`, avatar: infoOrUid ? `/avatar/${infoOrUid}.png` : "" };
    const uid = String((info && info.uid) || "").trim();
    if (!uid) return null;
    const now = Date.now();
    let entry = _userSpaceCache.get(uid);
    if (entry && now - entry.ts < SPACE_CACHE_TTL_MS) {
      _userSpaceCache.delete(uid);
      _userSpaceCache.set(uid, entry);
      if (info && info.name && info.name !== "Seeker" && !/^用户 #/.test(info.name)) {
        entry.info = { ...entry.info, ...info };
      }
      return entry;
    }
    entry = {
      uid,
      info: info || { uid, name: `用户 #${uid}`, avatar: `/avatar/${uid}.png` },
      posts: { items: [], page: 0, loading: false, noMore: Number(info && info.posts) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      comments: { items: [], page: 0, loading: false, noMore: Number(info && info.comments) === 0, error: null, searchQuery: "", fullIndexed: false, fullLoading: false, fullProgress: "", _indexMode: "", _idbHydrated: false },
      ts: now,
    };
    _userSpaceCache.set(uid, entry);
    while (_userSpaceCache.size > MAX_SPACE_CACHE) {
      const oldest = _userSpaceCache.keys().next().value;
      if (oldest === undefined) break;
      _userSpaceCache.delete(oldest);
    }
    return entry;
  }

  async function ensureSpaceContentLoaded(store, kind) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (!st._idbHydrated) {
      const hit = await hydrateContentIndexFromIdb(store.uid, kind, st);
      if (hit) renderUserSpaceIfOpen(store.uid);
    }
    if (st.page === 0 && st.items.length === 0 && !st.loading && !st.fullLoading && !st.noMore && !st.fullIndexed) {
      loadSpaceTabPage(store, kind, false);
    }
  }

  const _spaceLoadLock = typeof createActionLock === "function" ? createActionLock() : null;

  async function loadSpaceTabPage(store, kind, reset = false) {
    if (!store || !store.uid) return;
    const st = kind === "comments" ? store.comments : store.posts;
    if (st.fullLoading || (!reset && st.loading)) return;
    const targetUid = String(store.uid);
    const reqSeq = (st._pageSeq = (st._pageSeq || 0) + 1);
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._pageAbortCtrl = ctrl;
    if (reset) {
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      st.fullIndexed = false;
      st.fullProgress = "";
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserSpaceIfOpen(store.uid);
    try {
      const nextPage = st.page + 1;
      const rows = await readContentPage(store.uid, kind, nextPage, reset, ctrl?.signal);
      if (reqSeq !== st._pageSeq || String(_spaceModalState.uid || store.uid) !== targetUid && st._pageSeq !== reqSeq) return;
      if (!Array.isArray(rows) || rows.length === 0) {
        st.noMore = true;
      } else {
        const seen = new Set(st.items.map((x) => getContentItemKey(x, kind)).filter(Boolean));
        for (const r of rows) {
          const k = getContentItemKey(r, kind);
          if (k && !seen.has(k)) {
            st.items.push(r);
            seen.add(k);
          }
        }
        st.page = nextPage;
        store.ts = Date.now();
        if (rows.length < 15) st.noMore = true;
      }
      await saveContentIndexToIdb(store.uid, kind, st);
    } catch (err) {
      if (reqSeq === st._pageSeq && err?.name !== "AbortError") st.error = err.message;
    } finally {
      if (st._pageAbortCtrl === ctrl) st._pageAbortCtrl = null;
      if (reqSeq === st._pageSeq) {
        st.loading = false;
        renderUserSpaceIfOpen(store.uid);
      }
    }
  }

  function renderUserSpaceIfOpen(uid) {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd || !bd.classList.contains("is-open")) return;
    if (uid && String(uid) !== String(_spaceModalState.uid)) return;
    renderUserSpaceModal();
  }

  function renderSpaceContentRow(it, kind, info, terms, closeAllModals) {
    const isComment = kind === "comments";
    const pid = String(it.post_id || it.postId || (!isComment && it.id) || "");
    const floor = isComment ? getSpaceCommentFloor(it) : null;
    const page = floor === null ? 1 : Math.ceil(floor / 10);
    const title = it.title || `帖子 #${pid}`;
    const target = spaceTimeTarget(it, kind);
    const value = loadedSpaceTime(target) || getContentRowTime(it);
    const timeText = value.timestampMs ? formatRelativeFromMs(value.timestampMs) : value.text;
    const timeTarget = !timeText && target;
    const details = isComment
      ? `${floor === null ? "" : `<span>#${floor}</span>`}${it.text ? `<span style="max-width:460px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${highlightSearchMatch(it.text, terms)}</span>` : ""}`
      : (it.category ? `<span>版块: ${highlightSearchMatch(it.category, terms)}</span>` : "");
    const row = document.createElement("div");
    row.className = "nsc-hub-row nsc-space-content-row";
    row._spaceTimeTarget = timeTarget;
    row.innerHTML = `
      <div class="nsc-hub-row-main">
        <div class="nsc-hub-row-title">${highlightSearchMatch(title, terms)}</div>
        <div class="nsc-hub-row-sub">${details}</div>
      </div>
      <span class="nsc-space-content-time" title="${escHtml(spaceTimeTitle(value))}">${escHtml(timeText || "—")}</span>
    `;
    row.addEventListener("click", () => {
      closeAllModals();
      openPostInChat({
        postId: pid,
        url: `/post-${pid}-${page}`,
        title,
        ...(floor !== null ? { targetFloor: String(floor) } : !isComment ? { author: info.name, avatar: info.avatar } : {}),
      });
    });
    return row;
  }

  function renderSpaceListResults(store, kind, bodyEl, subbar, closeAllModals, prevTop = 0) {
    if (!store || !bodyEl) return;
    const st = kind === "comments" ? store.comments : store.posts;
    const info = store.info || _spaceModalState.info || {};
    if (st.searchQuery === undefined) st.searchQuery = "";
    const terms = parseSearchTerms(st.searchQuery);
    const isSearching = terms.length > 0;
    const filtered = isSearching ? st.items.filter((it) => matchSpaceOrHubItem(it, terms)) : st.items;

    const statusEl = subbar && subbar.querySelector("#nsc-space-subbar-status");
    if (statusEl) {
      if (st.fullLoading && st.fullProgress) {
        statusEl.textContent = st.fullProgress;
      } else if (isSearching) {
        statusEl.textContent = `匹配 ${filtered.length} / 已载 ${st.items.length} ${kind === "comments" ? "条评论" : "篇主题"}${st.fullIndexed || st.noMore ? "（全量）" : ""}`;
      } else {
        statusEl.textContent = kind === "comments"
          ? `已载入 ${st.items.length} 条历史回复`
          : `已载入 ${st.items.length} 篇主题帖`;
      }
    }

    clearSpaceTimeScope(bodyEl);
    bodyEl.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载 TA 的历史评论..." : "正在加载 TA 的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      bodyEl.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "TA 暂无公开评论记录" : "TA 暂未发布主题帖"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      bodyEl.innerHTML = `
        <div class="nsc-empty-state">
          <div>未找到匹配「${escHtml(st.searchQuery.trim())}」的${kind === "comments" ? "评论" : "主题帖"}</div>
          ${!st.fullIndexed && !st.noMore ? `<div style="margin-top:6px;font-size:11.5px;color:var(--nsc-muted);">仅搜索已加载内容，点击「全量索引」或按回车检索全部历史</div>` : ""}
        </div>
      `;
      return;
    }

    const ROW_CAP = 300;
    const truncated = filtered.length > ROW_CAP;
    const displayItems = truncated ? filtered.slice(0, ROW_CAP) : filtered;

    for (const it of displayItems) {
      bodyEl.appendChild(renderSpaceContentRow(it, kind, info, terms, closeAllModals));
    }

    observeSpaceTimes(bodyEl);

    if (truncated) {
      const capTip = document.createElement("div");
      capTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px 2px;";
      capTip.textContent = isSearching
        ? `仅展示前 ${ROW_CAP} 条匹配结果（共 ${filtered.length} 条），请输入更多关键词缩小范围`
        : `仅展示前 ${ROW_CAP} 条记录（共 ${filtered.length} 条），请输入关键词搜索全部`;
      bodyEl.appendChild(capTip);
    }

    const wf = document.createElement("div");
    wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
    if (isSearching) {
      wf.textContent = !st.fullIndexed && !st.noMore
        ? "仅搜索已加载内容，点击「全量索引」或按回车检索全部历史"
        : `已检索全部已索引内容（共 ${st.items.length} 条）`;
    } else {
      wf.textContent = st.noMore
        ? (kind === "comments" ? "已加载全部评论" : "已加载全部主题帖")
        : st.loading || st.fullLoading
          ? "正在加载更多..."
          : (kind === "comments" ? "下滑自动加载更多评论" : "下滑自动加载更多主题帖");
    }
    bodyEl.appendChild(wf);
    if (prevTop > 0) bodyEl.scrollTop = prevTop;
  }

  function renderUserSpaceModal() {
    const bd = document.getElementById("nsc-space-backdrop");
    if (!bd) return;
    const modal = bd.querySelector(".nsc-space-modal");
    if (!modal) return;
    const store = getOrCreateUserSpaceStore(_spaceModalState.info);
    if (!store) return;
    const info = store.info || _spaceModalState.info;
    const uid = store.uid;
    const tab = _spaceModalState.tab || "posts";

    if (!modal.dataset.nscSpaceInit) {
      modal.dataset.nscSpaceInit = "1";
      modal.innerHTML = `
        <div class="nsc-hub-head">
          <div class="nsc-hub-user" style="gap:9px;">
            <button type="button" class="nsc-mini-btn" id="nsc-space-back" title="返回用户名片">← 返回名片</button>
            <img id="nsc-space-avatar" src="" loading="lazy" decoding="async" alt="" />
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
                <span id="nsc-space-uname"></span>
                <span class="nsc-lv-pill" id="nsc-space-ulv" style="display:none;"></span>
              </div>
              <div id="nsc-space-usub" style="font-size:11px;color:var(--nsc-muted);"></div>
            </div>
          </div>
          <div class="nsc-mac-toolbar-group">
            ${renderNativeViewLink("nsc-space-native-link", `/space/${uid}`, "用户空间")}
            <button type="button" id="nsc-space-close" title="关闭 (Esc)" aria-label="关闭用户空间">${ICONS.close}</button>
          </div>
        </div>
        <div class="nsc-hub-tabs" id="nsc-space-tabs"></div>
        <div class="nsc-hub-subbar" id="nsc-space-subbar"></div>
        <div class="nsc-hub-body" id="nsc-space-body"></div>
      `;
      modal.querySelector("#nsc-space-close").addEventListener("click", () => bd.classList.remove("is-open"));
      modal.querySelector("#nsc-space-back").addEventListener("click", () => {
        bd.classList.remove("is-open");
        const pBd = document.getElementById("nsc-profile-backdrop");
        if (pBd) pBd.classList.add("is-open");
        _openProfileSpeech?.resume();
      });
      const bodyEl = modal.querySelector("#nsc-space-body");
      let spaceScrollRaf = 0;
      bodyEl.addEventListener("scroll", () => {
        if (spaceScrollRaf) return;
        spaceScrollRaf = requestAnimationFrame(() => {
          spaceScrollRaf = 0;
          if (bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 180) {
            const curStore = _userSpaceCache.get(String(_spaceModalState.uid));
            if (!curStore) return;
            if (_spaceModalState.tab === "posts") loadSpaceTabPage(curStore, "posts", false);
            else if (_spaceModalState.tab === "comments") loadSpaceTabPage(curStore, "comments", false);
          }
        });
      });
    }

    const sameTab = modal.dataset.nscSpaceLastTab === tab && modal.dataset.nscSpaceLastUid === uid;
    const bodyEl = modal.querySelector("#nsc-space-body");
    if (sameTab && tab === "native" && bodyEl && bodyEl.querySelector(".nsc-hub-iframe")) {
      return;
    }
    const prevTop = sameTab && bodyEl ? bodyEl.scrollTop : 0;
    modal.dataset.nscSpaceLastTab = tab;
    modal.dataset.nscSpaceLastUid = uid;

    const avImg = modal.querySelector("#nsc-space-avatar");
    if (avImg) avImg.src = info.avatar || `/avatar/${uid}.png`;
    const unameEl = modal.querySelector("#nsc-space-uname");
    if (unameEl) unameEl.textContent = info.name || `用户 #${uid}`;
    const ulvEl = modal.querySelector("#nsc-space-ulv");
    if (ulvEl) {
      if (info.level && info.level !== "--") {
        const lvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(info.level) : 0;
        ulvEl.textContent = info.level;
        if (lvNum > 0) ulvEl.dataset.lv = String(lvNum);
        else delete ulvEl.dataset.lv;
        ulvEl.style.display = "inline-block";
      } else {
        delete ulvEl.dataset.lv;
        ulvEl.style.display = "none";
      }
    }
    const usubEl = modal.querySelector("#nsc-space-usub");
    if (usubEl) {
      usubEl.textContent = `UID: ${uid} · 加入 ${info.days || "--"} · 鸡腿 ${info.legs || "--"} · 星辰 ${info.stars || "--"}`;
    }
    const nativeHrefMap = {
      overview: `/space/${uid}#/general`,
      posts: `/space/${uid}#/discussions`,
      comments: `/space/${uid}#/comments`,
      native: `/space/${uid}`,
    };
    const nativeLnk = modal.querySelector("#nsc-space-native-link");
    setNativeViewDestination(nativeLnk, nativeHrefMap[tab] || `/space/${uid}`, `用户空间${({ overview: "主页", posts: "的主题帖", comments: "的历史评论" })[tab] || ""}`);

    const tabsHost = modal.querySelector("#nsc-space-tabs");
    const tabDefs = [
      { id: "posts", label: "主题帖" },
      { id: "comments", label: "历史评论" },
      { id: "overview", label: "主页资料 / README" },
      { id: "native", label: "原版空间 (换肤)" },
    ];
    tabsHost.innerHTML = tabDefs
      .map((t) => `<button type="button" class="nsc-hub-tab ${tab === t.id ? "is-active" : ""}" data-stab="${escHtml(t.id)}">${escHtml(t.label)}</button>`)
      .join("");
    tabsHost.querySelectorAll("[data-stab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _spaceModalState.tab = btn.dataset.stab;
        const curStore = getOrCreateUserSpaceStore(uid, (_spaceModalState.info && _spaceModalState.info.name) || info.name);
        if (curStore && (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments")) {
          ensureSpaceContentLoaded(curStore, _spaceModalState.tab);
        }
        renderUserSpaceModal();
      });
    });

    const subbar = modal.querySelector("#nsc-space-subbar");
    const isListTab = tab === "posts" || tab === "comments";
    if (!isListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
    }
    bodyEl.style.padding = "";
    bodyEl.style.overflow = "";

    const closeAllModals = () => {
      bd.classList.remove("is-open");
      const pBd = document.getElementById("nsc-profile-backdrop");
      if (pBd) pBd.classList.remove("is-open");
    };

    if (tab === "overview") {
      clearSpaceTimeScope(bodyEl);
      bodyEl.innerHTML = "";
      const friendActive = isFriend(info.name);
      const blackActive = isBlacklisted(info.name);
      const lastSp = state.lastSpeakCache[uid];
      const domSig = typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(_spaceModalState.sigHtml || "") : "";
      const apiSig = info.signature ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.signature) : escHtml(info.signature)) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio
        ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.readme) : escHtml(info.readme))
        : "";
      const sigContent = domSig || apiSig || apiReadme;

      subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">TA 的社区资料、签名与 README</span>`;
      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;";
      const pmBtn = document.createElement("button");
      pmBtn.type = "button";
      pmBtn.className = "nsc-mini-btn";
      pmBtn.textContent = "发私信";
      pmBtn.addEventListener("click", () => {
        closeAllModals();
        switchChannel("pm", false);
        openPmConversation(info);
      });
      const frBtn = document.createElement("button");
      frBtn.type = "button";
      frBtn.className = "nsc-mini-btn" + (friendActive ? " is-active" : "");
      frBtn.textContent = friendActive ? "已是好友" : "加为好友";
      frBtn.addEventListener("click", () => {
        toggleFriend(info);
        renderUserSpaceModal();
      });
      const bkBtn = document.createElement("button");
      bkBtn.type = "button";
      bkBtn.className = "nsc-mini-btn";
      bkBtn.style.color = "#ff3b30";
      bkBtn.textContent = blackActive ? "移出黑名单" : "加入黑名单";
      bkBtn.addEventListener("click", async () => {
        const run = async () => {
          bkBtn.disabled = true;
          try {
            const res = await setOfficialBlock(info, !blackActive);
            if (!res || !res.ok) {
              bkBtn.textContent = (res && res.message) ? res.message.slice(0, 12) : "操作失败";
              return;
            }
            renderUserSpaceModal();
          } finally {
            if (bkBtn.isConnected) bkBtn.disabled = false;
          }
        };
        if (_spaceLoadLock) await _spaceLoadLock.run(`space-black:${uid}`, run);
        else await run();
      });
      ops.appendChild(pmBtn);
      ops.appendChild(frBtn);
      ops.appendChild(bkBtn);
      subbar.appendChild(ops);

      bodyEl.innerHTML = `
        <div class="nsc-hub-kpi-grid">
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">等级</div><div class="nsc-hub-kpi-val">${escHtml(info.level || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">加入天数</div><div class="nsc-hub-kpi-val">${escHtml(info.days || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">鸡腿 / 星辰</div><div class="nsc-hub-kpi-val">${escHtml(info.legs || "--")} / ${escHtml(info.stars || "--")}</div></div>
          <div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">粉丝数</div><div class="nsc-hub-kpi-val">${escHtml(info.fans || "--")}</div></div>
        </div>
        ${info.bio ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人简介</div><div style="font-size:13px;line-height:1.6;">${escHtml(info.bio)}</div></div>` : ""}
        <div class="nsc-space-overview-card">
          <div class="nsc-profile-sig-label">个性签名</div>
          <div class="nsc-profile-sig-body" style="font-size:13px;line-height:1.6;">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
        </div>
        ${apiReadme && (domSig || apiSig) ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">个人主页 README</div><div style="font-size:13px;line-height:1.6;">${apiReadme}</div></div>` : ""}
        ${lastSp ? `<div class="nsc-space-overview-card"><div class="nsc-profile-sig-label">最后发言记录</div><div style="font-size:12.5px;color:var(--nsc-accent);">${escHtml(lastSp.timeStr)}${lastSp.title ? ` · ${escHtml(lastSp.title)}` : ""}</div></div>` : ""}
      `;
      return;
    }

    if (tab === "posts" || tab === "comments") {
      const st = tab === "comments" ? store.comments : store.posts;
      if (st.searchQuery === undefined) st.searchQuery = "";
      const subbarKey = `${uid}:${tab}`;
      if (subbar.dataset.nscSubbarKey !== subbarKey || !subbar.querySelector(".nsc-search-input")) {
        subbar.dataset.nscSubbarKey = subbarKey;
        subbar.innerHTML = `
          <span id="nsc-space-subbar-status" style="font-size:12px;color:var(--nsc-muted);"></span>
          <div class="nsc-subbar-search">
            <div class="nsc-search-wrap">
              <input type="text" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="搜索标题${tab === "comments" ? "或评论内容" : ""}（支持空格多词）..." />
              <button type="button" class="nsc-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.close}</button>
            </div>
            <div class="nsc-ns-switch" role="group" aria-label="索引模式">
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-space-full-btn" ${chromeIconLabel("全量索引")}>${ICONS.layers}</button>
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-space-sync-btn" ${chromeIconLabel("增量同步")}>${ICONS.update}</button>
            </div>
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-space-ref-btn" title="刷新" aria-label="刷新">${ICONS.refresh}</button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-space-full-btn");
        const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
        const refBtn = subbar.querySelector("#nsc-space-ref-btn");
        inputEl.value = st.searchQuery || "";
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));

        const resolveCurrent = () => {
          const curName = (_spaceModalState.info && _spaceModalState.info.name) || info.name;
          const curStore = getOrCreateUserSpaceStore(uid, curName);
          const curSt = curStore ? (tab === "comments" ? curStore.comments : curStore.posts) : null;
          return { curStore, curSt };
        };

        let isComposing = false;
        const applyQuery = () => {
          const { curStore, curSt } = resolveCurrent();
          if (!curStore || !curSt) return;
          curSt.searchQuery = inputEl.value;
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
        };
        inputEl.addEventListener("compositionstart", () => { isComposing = true; });
        inputEl.addEventListener("compositionend", () => {
          isComposing = false;
          applyQuery();
        });
        inputEl.addEventListener("input", () => {
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          if (isComposing) return;
          applyQuery();
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !isComposing) {
            const { curStore, curSt } = resolveCurrent();
            if (!curStore || !curSt || curSt.fullLoading) return;
            e.preventDefault();
            runSpaceFullIndex(curStore, tab, curSt.fullIndexed || curSt.noMore ? "sync" : "full");
          }
        });
        clearBtn.addEventListener("click", () => {
          inputEl.value = "";
          const { curStore, curSt } = resolveCurrent();
          if (curSt) curSt.searchQuery = "";
          clearBtn.classList.remove("is-visible");
          if (curStore) renderSpaceListResults(curStore, tab, bodyEl, subbar, closeAllModals, 0);
          inputEl.focus();
        });
        fullBtn.addEventListener("click", () => {
          if (fullBtn.getAttribute("aria-disabled") === "true") return;
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "full");
        });
        syncBtn.addEventListener("click", () => {
          if (syncBtn.getAttribute("aria-disabled") === "true") return;
          const { curStore } = resolveCurrent();
          if (curStore) runSpaceFullIndex(curStore, tab, "sync");
        });
        refBtn.addEventListener("click", () => {
          const { curStore } = resolveCurrent();
          if (curStore) loadSpaceTabPage(curStore, tab, true);
        });
      }

      const inputEl = subbar.querySelector(".nsc-search-input");
      const clearBtn = subbar.querySelector(".nsc-search-clear");
      if (inputEl && document.activeElement !== inputEl && inputEl.value !== (st.searchQuery || "")) {
        inputEl.value = st.searchQuery || "";
      }
      if (clearBtn && inputEl) {
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
      }
      const fullBtn = subbar.querySelector("#nsc-space-full-btn");
      const syncBtn = subbar.querySelector("#nsc-space-sync-btn");
      const isIndexed = Boolean(st.fullIndexed || st.noMore);
      if (fullBtn) {
        fullBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode !== "sync" : !isIndexed);
        setToolbarActionBusy(fullBtn, st.fullLoading && st._indexMode !== "sync", st.fullLoading || st.loading);
      }
      if (syncBtn) {
        syncBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode === "sync" : isIndexed);
        setToolbarActionBusy(syncBtn, st.fullLoading && st._indexMode === "sync", st.fullLoading || st.loading);
      }
      const refBtn = subbar.querySelector("#nsc-space-ref-btn");
      if (refBtn) {
        refBtn.classList.toggle("is-spinning", Boolean(st.loading));
        refBtn.disabled = Boolean(st.loading);
        refBtn.title = st.loading ? "加载中..." : "刷新";
      }

      renderSpaceListResults(store, tab, bodyEl, subbar, closeAllModals, prevTop);
      return;
    }

    clearSpaceTimeScope(bodyEl);
    bodyEl.innerHTML = "";
    subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">原版空间页面（已套用 macOS 主题）</span>`;
    const reloadBtn = document.createElement("button");
    reloadBtn.type = "button";
    reloadBtn.className = "nsc-mini-btn";
    reloadBtn.textContent = "重新加载";
    reloadBtn.addEventListener("click", () => mountHubThemedIframe(bodyEl, `/space/${uid}`));
    subbar.appendChild(reloadBtn);
    mountHubThemedIframe(bodyEl, `/space/${uid}`);
  }

  function openUserSpaceModal(info, initialTab = "posts", sigHtml = "") {
    if (!info || !info.uid) return;
    let bd = document.getElementById("nsc-space-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-space-backdrop";
      bd.innerHTML = `<div class="nsc-space-modal" role="dialog" aria-label="用户空间主页"></div>`;
      if (typeof bindBackdropSafeClose === "function") {
        bindBackdropSafeClose(bd, () => bd.classList.remove("is-open"));
      } else {
        bd.addEventListener("click", (e) => {
          if (e.target === bd) bd.classList.remove("is-open");
        });
      }
      document.body.appendChild(bd);
    }
    const pBd = document.getElementById("nsc-profile-backdrop");
    if (pBd) pBd.classList.remove("is-open");
    _openProfileSpeech?.pause();

    _spaceModalState.uid = String(info.uid);
    _spaceModalState.info = info;
    _spaceModalState.tab = initialTab || "posts";
    if (sigHtml) _spaceModalState.sigHtml = sigHtml;

    const store = getOrCreateUserSpaceStore(info);
    if (store) {
      if (_spaceModalState.tab === "posts" || _spaceModalState.tab === "comments") {
        ensureSpaceContentLoaded(store, _spaceModalState.tab);
      }
    }
    bd.classList.add("is-open");
    renderUserSpaceModal();
  }

  let _profileModalSeq = 0;
  let _nativeFollowController = null;
  let _openProfileSpeech = null;
  let _openProfileGift = null;
  const _profileGiftLock = createActionLock();
  const _unconfirmedProfileGifts = new Set();

  function closeUserProfileModal() {
    ++_profileModalSeq;
    _openProfileSpeech?.pause();
    _openProfileSpeech = null;
    _nativeFollowController?.abort();
    _syncOpenProfileFollow = null;
    const backdrop = document.getElementById("nsc-profile-backdrop");
    backdrop?.querySelector("#nsc-profile-ruling-dialog[open]")?.close();
    _openProfileGift?.close();
    _openProfileGift = null;
    backdrop?.classList.remove("is-open");
  }

  function findNativeFollowControl(doc, uid) {
    for (const card of doc.querySelectorAll(".member-list.nsk-container .user-card-wrapper .user-card")) {
      const link = card.querySelector(".user-head .Username");
      if (link?.getAttribute("href") !== `/space/${uid}`) continue;
      // Only the existing member-card action is evidenced; never click an unrelated confirmation.
      const actions = Array.from(card.querySelectorAll(".usercard-button-group > a.btn"))
        .filter((el) => el.getAttribute("aria-disabled") !== "true" && !el.hasAttribute("disabled"));
      const action = actions.find((el) => el.textContent.trim() === "取消关注") ||
        actions.find((el) => /^(关注|已关注)$/.test(el.textContent.trim()));
      if (action) return action;
    }
    return null;
  }

  function canReadProfileFollow(uid) {
    return /^[1-9]\d*$/.test(String(uid || "")) && !!state.currentUserId && String(state.currentUserId) !== String(uid);
  }

  function listHasFollow(list, uid) {
    return list.some((user) => user.uid === String(uid));
  }

  function officialFollowActive(uid) {
    const store = state.followData;
    if (!canReadProfileFollow(uid) || !store?.loaded || store.loading) return null;
    return listHasFollow(store.items, uid);
  }

  function locateNativeFollow(doc, uid) {
    if (doc.location.pathname !== "/member") return null;
    const control = findNativeFollowControl(doc, uid);
    if (!control) return null;
    return { control, active: control.textContent.trim() !== "关注" };
  }

  async function toggleNativeFollow(info, desired, current, update) {
    const uid = String(info.uid || "");
    if (!canReadProfileFollow(uid) || !info.name || info.name === "Seeker") return update(false, "无法识别关注目标");
    if (!current()) return;
    if (_nativeFollowController) return update(false, "关注操作正在进行，请稍后重试");
    const before = officialFollowActive(uid);
    if (before === null || desired !== !before) return update(false, "关注状态已变化，请重新核对");
    const account = state.currentUserId;
    const store = state.followData;
    const ctrl = new AbortController();
    _nativeFollowController = ctrl;
    const sameStore = () => state.currentUserId === account && state.followData === store;
    const valid = () => !ctrl.signal.aborted && sameStore() && current();
    let found = false, submitted = false, readback = null, settleReadback, verified = null;
    let message = "未找到该用户的官方关注按钮，未提交";
    const beginReadback = () => {
      if (readback) return;
      readback = { store, account, promise: new Promise((resolve) => { settleReadback = resolve; }) };
      _followReadback = readback;
      _fansGuards.follow.abort();
      _socialReads.delete(store);
      store.loaded = false;
      store.loading = true;
      store.error = null;
    };
    try {
      update(true);
      const result = await runNativeToggle(`/member?q=${encodeURIComponent(info.name)}`, {
        signal: ctrl.signal, current: valid, desired, timeoutMs: 6500, pollMs: 120,
        locate(doc) {
          const target = locateNativeFollow(doc, uid);
          if (target) found = true;
          return target;
        },
        onSubmitted() {
          submitted = true;
          if (sameStore()) beginReadback();
          if (valid()) update(true, "正在同步官方关注状态...");
        },
        async verify({ submitted: clicked, signal }) {
          if (!valid() || signal?.aborted) return null;
          beginReadback();
          for (let attempt = 0; attempt < (clicked ? 2 : 1); attempt++) {
            if (!valid() || signal?.aborted) return null;
            try {
              const list = await readOfficialSocialList("follow", signal, 1400);
              if (!valid() || signal?.aborted) return null;
              verified = list;
              if (listHasFollow(list, uid) === desired) break;
            } catch (_) {
              if (!valid() || signal?.aborted) return null;
            }
            if (clicked && attempt === 0) await new Promise((resolve) => setTimeout(resolve, 550));
          }
          return !valid() || signal?.aborted || verified === null ? null : listHasFollow(verified, uid);
        },
      });
      if (!valid()) return;
      if (readback && verified !== null && result?.active === listHasFollow(verified, uid)) {
        store.items = verified;
        store.loaded = true;
        message = result.active === desired ? (desired ? "已关注" : "已取消关注") :
          submitted ? "已点击，但官方列表未确认变更；可前往原站完成操作" : "未提交，官方列表与按钮状态不一致";
      } else if (readback) {
        store.error = "读取官方关注列表失败";
        message = submitted ? "已点击，但读取官方关注状态失败；请重试读取" : "读取官方关注状态失败；请重试读取";
      } else if (found) {
        message = "已找到官方按钮，但未能提交";
      }
    } catch (_) {
      message = submitted ? "已点击，但读取官方关注状态失败；请重试读取" : "未能提交关注操作";
      if (valid() && readback) store.error = "读取官方关注列表失败";
    } finally {
      if (_nativeFollowController === ctrl) _nativeFollowController = null;
      if (readback && _followReadback === readback) {
        _followReadback = null;
        if (sameStore()) store.loading = false;
        settleReadback(sameStore() && store.loaded ? store.items : null);
      }
      if (valid()) update(false, message);
      if (readback && sameStore()) {
        _syncOpenProfileFollow?.();
        renderSocialListIfVisible("follow");
        if (state.hubTab === "fans") renderUserHubIfOpen();
      }
    }
  }

  async function readProfileReplyText(entry, target, uid, wanted) {
    if (entry.replyText) return entry.replyText;
    for (const obj of loadedSpaceFloors(target)) {
      if (String(obj.uid) !== uid || !obj.bodyHtml) continue;
      const template = document.createElement("template");
      template.innerHTML = obj.bodyHtml; // Already sanitized by the room parser; never mounted.
      const text = readReplyArticle(template.content);
      if (text) return text;
    }
    if (!cachedSpacePage(target.url) && !entry.pageTimeRequested && wanted() && Date.now() >= _spaceTimeCooldownUntil) {
      await fetchSpacePageTimes(target.url, wanted);
    }
    const reply = cachedSpacePage(target.url)?.replies?.get(target.floor);
    return reply?.uid === uid ? reply.text : "";
  }

  function bindProfileRecentSpeech(section, current) {
    const status = section.querySelector("[role=status]");
    const resultButton = section.querySelector("button");
    const latest = createLatestGuard();
    const generation = _spaceTimeGeneration;
    let info, request;
    const sync = (nextInfo) => {
      if (!current()) return;
      info = nextInfo;
      const uid = validContentId(info?.uid);
      if (request?.uid === uid) return request.promise;
      const { seq, signal } = latest.next();
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      const wanted = () => current() && latest.isCurrent(seq) && !signal?.aborted && generation === _spaceTimeGeneration;
      const pending = { uid };
      request = pending;
      resultButton.hidden = true;
      resultButton.onclick = null;
      resultButton.textContent = "";
      status.textContent = uid ? "查询中…" : "待识别用户 ID";
      if (!uid) return;
      pending.promise = (async () => {
        const entry = await fetchUserLastSpeak(uid, { forProfile: true, wanted }).catch(() => null);
        if (!wanted()) return;
        if (!entry || entry.ts === 0) { status.textContent = "读取失败"; return; }
        if (!entry.postId) { status.textContent = "暂无发言"; return; }
        status.textContent = entry.timestampMs ? formatRelativeFromMs(entry.timestampMs) :
          entry.timeStr === "近期发言" ? "时间不可用" : entry.timeStr;
        const target = entry.replyVerified && spaceTimeTarget({ post_id: entry.postId, floor_id: entry.floorId }, "comments");
        if (!target) {
          status.textContent = `${status.textContent} · 正文不可用`;
          return;
        }
        const text = await readProfileReplyText(entry, target, uid, wanted).catch(() => "");
        if (!wanted()) return;
        resultButton.textContent = text || "正文不可用";
        resultButton.hidden = false;
        resultButton.onclick = () => {
          if (!wanted()) return;
          const targetFloor = String(target.floor);
          closeUserProfileModal();
          if (!state.activePmPeer && state.currentRoom?.pid === entry.postId &&
              state.currentPostId === entry.postId && state.currentRoom.flatComments?.some(c => String(c.floorId) === targetFloor)) {
            jumpToFloor(targetFloor, { instant: true, expandThread: true });
          } else {
            openPostInChat({
              postId: entry.postId, url: target.url, title: entry.title,
              author: info.name, avatar: info.avatar, targetFloor,
            });
          }
        };
      })().finally(() => { pending.done = true; });
      return pending.promise;
    };
    sync.pause = () => {
      if (request?.done) return;
      latest.abort();
      request = null;
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    };
    sync.resume = () => { if (info) sync(info); };
    return sync;
  }

  function bindProfileStardustGift(modal, current) {
    const button = modal.querySelector("#nsc-p-transfer");
    const form = modal.querySelector(".nsc-profile-transfer-form");
    const input = form.querySelector("#nsc-p-gift-amount");
    const submit = form.querySelector("[data-transfer-submit]");
    const confirm = form.querySelector("[data-transfer-confirm]");
    const back = form.querySelector("[data-transfer-cancel]");
    const status = modal.querySelector(".nsc-profile-action-status");
    const prepareGuard = createLatestGuard();
    if (!state.currentUserId && typeof detectCurrentUser === "function") detectCurrentUser();
    const account = validContentId(state.currentUserId);
    const unknownMessage = "结果未确认，请先核对星辰账单，勿重复转账";
    let uid = "", phase = "closed", receiver = "", amount = 0;
    const eligible = () => account && uid && account !== uid && validContentId(state.currentUserId) === account;
    const sync = () => {
      form.hidden = phase === "closed";
      button.disabled = !eligible() || phase === "sending";
      button.setAttribute("aria-expanded", String(!form.hidden));
      form.setAttribute("aria-busy", String(phase === "preparing" || phase === "sending"));
      input.disabled = phase === "preparing" || phase === "unknown";
      input.readOnly = phase === "confirm" || phase === "sending";
      submit.disabled = phase !== "amount";
      confirm.hidden = phase !== "confirm" && phase !== "sending";
      confirm.disabled = phase !== "confirm";
      confirm.textContent = phase === "sending" ? "转账中…" : "确认转账";
      back.disabled = phase === "sending";
    };
    const close = (message = "", focus = false) => {
      prepareGuard.abort();
      phase = "closed";
      receiver = "";
      amount = 0;
      form.reset();
      status.textContent = message;
      sync();
      if (focus) button.focus();
    };
    const currentTarget = (target) => current() && eligible() && uid === target;
    button.onclick = async () => {
      if (!current() || !eligible() || phase === "sending") return;
      if (phase !== "closed") return close("", true);
      if (_profileGiftLock.isLocked(account)) {
        status.textContent = "上笔转账仍在确认，请稍候";
        return;
      }
      if (_unconfirmedProfileGifts.has(`${account}:${uid}`)) {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        return;
      }
      const target = uid;
      const { seq, signal } = prepareGuard.next();
      const valid = () => currentTarget(target) && prepareGuard.isCurrent(seq);
      phase = "preparing";
      status.textContent = "正在核实收款人…";
      sync();
      try {
        const name = await prepareStardustGift(Number(target), { signal });
        if (!valid()) return;
        receiver = name;
        phase = "amount";
        status.textContent = `收款人：${receiver}（UID ${target}）`;
        sync();
        input.focus();
      } catch (err) {
        if (valid()) {
          const reason = err && err.message ? `（${err.message}）` : "";
          close(`未能核实收款人，未转账${reason}`, true);
        }
      }
    };
    back.onclick = () => { if (phase !== "sending") close("", true); };
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!current() || !eligible() || phase !== "amount") return;
      const raw = input.value.trim();
      amount = Number(raw);
      if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(amount)) {
        status.textContent = "请输入正整数星辰";
        return;
      }
      phase = "confirm";
      status.textContent = `确认赠送 ${amount} 星辰给 ${receiver}（UID ${uid}）？`;
      sync();
      input.focus();
    };
    confirm.onclick = async () => {
      if (!current() || !eligible() || phase !== "confirm") return;
      const target = uid;
      const key = `${account}:${target}`;
      if (_unconfirmedProfileGifts.has(key)) {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        return;
      }
      const seq = prepareGuard.next().seq;
      phase = "sending";
      sync();
      const result = await _profileGiftLock.run(account, () => sendStardustGift(Number(target), amount));
      if (result.status === "unknown") _unconfirmedProfileGifts.add(key);
      if (!currentTarget(target) || !prepareGuard.isCurrent(seq)) return;
      if (result.status === "sent") {
        close("转账成功", true);
      } else if (result.status === "unknown") {
        phase = "unknown";
        status.textContent = unknownMessage;
        sync();
        back.focus();
      } else {
        phase = "amount";
        status.textContent = result.locked ? "另一笔转账正在处理" : "转账未成功，请核对后重试";
        sync();
        input.focus();
      }
    };
    return {
      close,
      setTarget(value) {
        const next = validContentId(value);
        if (uid !== next) { uid = next; close(); }
        else sync();
      },
    };
  }

  async function openUserProfileModal(userObj) {
    const backdrop = document.getElementById("nsc-profile-backdrop");
    const modal = document.getElementById("nsc-profile-modal");
    if (!backdrop || !modal) return;
    _nativeFollowController?.abort();
    _nativeFollowController = null;
    _openProfileGift?.close();
    _openProfileGift = null;
    modal.querySelector("#nsc-profile-ruling-dialog[open]")?.close();
    const modalSeq = ++_profileModalSeq;
    _openProfileSpeech?.pause();
    _openProfileSpeech = null;

    const cachedSigHtml =
      userObj.signatureHtml ||
      (userObj.uid && state.signatureCache[`uid:${userObj.uid}`]) ||
      ((userObj.author || userObj.name) && state.signatureCache[`name:${userObj.author || userObj.name}`]) ||
      "";

    const rulingState = {
      status: "idle",
      targetName: "",
      rows: [],
      source: "",
      error: "",
      retryAfter: 0,
      request: 0,
    };

    const highlightRulingText = (rawText) => escHtml(String(rawText || "").trim()) || "-";

    const filterRulingRows = (rows, filterKey) => {
      const list = Array.isArray(rows) ? rows : [];
      if (filterKey === "punish") return list.filter((r) => r.kind === "punish");
      if (filterKey === "reward") return list.filter((r) => r.kind === "reward");
      if (filterKey === "mute") return list.filter((r) => r.muteDays > 0);
      if (filterKey === "move") return list.filter((r) => Boolean(r.moveTo));
      return list;
    };

    const renderRulingStrip = (info) => {
      const strip = modal.querySelector("#nsc-p-ruling-strip");
      if (!strip) return;
      modal.querySelector("#nsc-profile-ruling-dialog[open]")?.close();
      const targetName = String((info && info.name) || "").trim();
      const hasValidName = Boolean(targetName && targetName !== "Seeker");

      if (!hasValidName) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-status">管理记录 待识别用户名</span></div>`;
        return;
      }

      if (rulingState.targetName !== targetName || rulingState.status === "idle") {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="nsc-ruling-status">管理记录 · 未查询</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-manual-btn">查询</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-manual-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, false);
        });
        return;
      }

      if (rulingState.status === "loading" && rulingState.rows.length === 0) {
        strip.innerHTML = `<div class="nsc-ruling-row"><span class="nsc-ruling-prefix">管理记录</span><span class="nsc-ruling-status">读取中...</span></div>`;
        return;
      }

      if (rulingState.status === "error" && rulingState.rows.length === 0) {
        const isLimited = rulingState.error === "rate_limited";
        const msg = isLimited
          ? `双源均限流中 (${rulingState.retryAfter || 60}s)`
          : "双源均暂不可用";
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <span class="${isLimited ? "nsc-ruling-warn-text" : "nsc-ruling-status"}"><span class="nsc-ruling-prefix">管理记录</span>${escHtml(msg)}</span>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-retry-btn">重试</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-retry-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const rows = rulingState.rows || [];
      if (rows.length === 0) {
        strip.innerHTML = `
          <div class="nsc-ruling-row">
            <div class="nsc-ruling-tags">
              <span class="nsc-ruling-prefix">管理记录</span>
              <span class="nsc-ruling-empty-ok">无管理记录</span>
            </div>
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录">${ICONS.refresh}</button>
          </div>
        `;
        strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", () => {
          triggerRulingQuery(targetName, true);
        });
        return;
      }

      const summary = summarizeRulingRows(rows);
      const tagsHtml = summary.tags
        .map((t) => `<button type="button" class="nsc-ruling-tag tone-${escHtml(t.tone)}" data-rfilter="${escHtml(t.filter)}" aria-expanded="false" aria-haspopup="dialog" aria-controls="nsc-profile-ruling-dialog">${escHtml(t.label)}</button>`)
        .join("");

      const srcLabel = rulingState.source === "rulings-web" ? "备用源 nodeseek-rulings" : rulingState.source === "xxboxx" ? "主源 api.xxboxx.de" : "";
      strip.innerHTML = `
        <div class="nsc-ruling-row">
          <div class="nsc-ruling-tags">
            <span class="nsc-ruling-prefix" title="${escHtml(srcLabel || "管理记录")}">管理记录</span>
            ${tagsHtml}
          </div>
          <div class="nsc-ruling-ops">
            ${rulingState.source === "rulings-web" ? `<span class="nsc-ruling-status" style="font-size:10.5px;">备用源</span>` : ""}
            ${rulingState.error === "rate_limited" ? `<span class="nsc-ruling-status" style="font-size:10.5px;">冷却 ${rulingState.retryAfter}s</span>` : ""}
            <button type="button" class="nsc-ruling-link-btn" id="nsc-ruling-ref-btn" title="刷新管理记录">${rulingState.status === "loading" ? "..." : ICONS.refresh}</button>
          </div>
        </div>
      `;

      const dialog = modal.querySelector("#nsc-profile-ruling-dialog");
      const detail = dialog.querySelector(".nsc-profile-ruling-detail");
      const close = dialog.querySelector("[data-ruling-close]");
      let invoker, outsideDown = false;
      const openRecords = (button) => {
        if (!profileCurrent() || dialog.open) return;
        const previewList = filterRulingRows(rows, button.dataset.rfilter || "all");
        if (previewList.length === 0) return;
        detail.innerHTML = previewList.map((r, idx) => `
          <div class="nsc-profile-ruling-item">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <span><span class="nsc-ruling-kind ${escHtml(r.kind)}">${escHtml(r.kindLabel)}</span> <span style="color:var(--nsc-muted);">#${escHtml(r.recordId || "-")}</span></span>
              <span class="nsc-ruling-time">${escHtml(r.beijingTime || r.relTime || "")}</span>
            </div>
            <div>原因：${highlightRulingText(r.reasonText)}</div>
            <div style="color:var(--nsc-muted);">处理：${highlightRulingText(r.cleanActions)}</div>
            <div class="nsc-ruling-post-row">
              ${r.postTarget
                ? `<button type="button" class="nsc-ruling-post-btn" data-rpost-idx="${idx}">关联内容：${escHtml(r.postTarget.label)}</button>
                   <a href="${escHtml(r.postTarget.href)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:var(--nsc-muted);text-decoration:none;display:inline-flex;align-items:center;">原帖<span class="nsc-ext-ico">${ICONS.external}</span></a>`
                : `<span style="font-size:11px;color:var(--nsc-muted);">无关联内容</span>`}
            </div>
          </div>
        `).join("");
        invoker = button;
        dialog.querySelector("#nsc-profile-ruling-title").textContent = `管理记录 · ${button.textContent}`;
        button.setAttribute("aria-expanded", "true");
        dialog.showModal();
        detail.scrollTop = 0;
        detail.querySelectorAll("[data-rpost-idx]").forEach((b) => {
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            const item = previewList[Number(b.dataset.rpostIdx)];
            if (!item || !item.postTarget) return;
            closeUserProfileModal();
            openPostInChat({
              postId: item.postTarget.postId,
              url: item.postTarget.href,
              title: `帖子 #${item.postTarget.postId}`,
              targetFloor: item.postTarget.floorId,
            });
          });
        });
      };
      close.onclick = () => dialog.close();
      dialog.onpointerdown = (e) => { outsideDown = e.target === dialog; };
      dialog.onclick = (e) => {
        if (outsideDown && e.target === dialog) dialog.close();
        outsideDown = false;
      };
      // Native modal dialog processes Escape; stop the host's global Escape handler.
      dialog.onkeydown = (e) => { if (e.key === "Escape") e.stopPropagation(); };
      dialog.onclose = () => {
        if (dialog.open) return;
        invoker?.setAttribute("aria-expanded", "false");
        if (profileCurrent() && invoker?.isConnected) invoker.focus({ preventScroll: true });
      };
      strip.querySelectorAll(".nsc-ruling-tag").forEach((btn) => {
        btn.onclick = () => openRecords(btn);
      });
      strip.querySelector("#nsc-ruling-ref-btn")?.addEventListener("click", () => triggerRulingQuery(targetName, true));
    };

    const triggerRulingQuery = async (targetName, force = false) => {
      const cleanName = String(targetName || "").trim();
      if (!cleanName || cleanName === "Seeker") return;
      if (!force && rulingState.targetName === cleanName && rulingState.status !== "idle") return;
      if (rulingState.targetName !== cleanName) rulingState.rows = [];
      rulingState.targetName = cleanName;
      const request = ++rulingState.request;
      rulingState.status = "loading";
      rulingState.error = "";
      renderRulingStrip({ name: cleanName });

      const res = await fetchUserRulingRecords(cleanName, force);
      if (!profileCurrent() || request !== rulingState.request || String(currentInfo?.name || "").trim() !== cleanName) return;
      if (res && res.ok) {
        rulingState.status = "ready";
        rulingState.rows = Array.isArray(res.rows) ? res.rows : [];
        rulingState.source = res.source || "";
        rulingState.error = "";
      } else {
        rulingState.error = (res && res.error) || "query_failed";
        rulingState.retryAfter = (res && res.retryAfter) || 0;
        rulingState.rows = Array.isArray(res && res.rows) ? res.rows : [];
        rulingState.source = (res && res.source) || "";
        rulingState.status = rulingState.rows.length > 0 ? "ready" : "error";
      }
      renderRulingStrip({ name: cleanName });
    };

    let followBusy = false, followError = "", followSyncMsg = "", blackBusy = false, blackError = "";
    let followBefore = null;
    let currentInfo, profileLoading, syncRecentSpeech;
    const cachedRoleBadges = Array.isArray(userObj.badges) && userObj.badges.length > 0
      ? userObj.badges
      : (userObj.uid && typeof getCachedRoleBadges === "function" ? getCachedRoleBadges(userObj.uid) : []);
    const profileAccount = String(state.currentUserId);
    const profileCurrent = () => modalSeq === _profileModalSeq && String(state.currentUserId) === profileAccount && backdrop.classList.contains("is-open");
    const syncProfileFollowButton = () => {
      if (!profileCurrent()) return;
      const btn = modal.querySelector("#nsc-p-follow");
      if (!btn) return;
      const uid = btn.dataset.uid;
      const nameReady = Boolean(currentInfo?.name && currentInfo.name !== "Seeker");
      const eligible = canReadProfileFollow(uid) && nameReady;
      const active = followBusy ? followBefore : officialFollowActive(uid);
      const loading = eligible && Boolean(state.followData.loading);
      const busy = followBusy || loading;
      const label = followBusy
        ? (followSyncMsg || (active ? "正在取消关注" : "正在关注"))
        : loading
          ? "正在读取关注"
          : !eligible
            ? "无法关注"
            : active === null
              ? "重试读取关注状态"
              : active
                ? "已关注，点击取消关注"
                : "关注";
      btn.querySelector(".nsc-profile-action-label").textContent = active ? "取消关注" : "关注";
      const icoHost = btn.querySelector(".nsc-profile-action-ico");
      if (icoHost && typeof ICONS !== "undefined") {
        const nextIco = active ? (ICONS.userFollowing || ICONS.bell) : (ICONS.userFollow || ICONS.bell);
        if (icoHost.dataset.nscIcoState !== String(Boolean(active))) {
          icoHost.dataset.nscIcoState = String(Boolean(active));
          icoHost.innerHTML = nextIco;
        }
      }
      btn.disabled = !eligible;
      btn.setAttribute("aria-disabled", String(busy || !eligible));
      btn.setAttribute("aria-busy", String(busy));
      if (active === null) btn.removeAttribute("aria-pressed");
      else btn.setAttribute("aria-pressed", String(active));
      btn.title = followError ? `${label} · ${followError}` : label;
      btn.setAttribute("aria-label", label);
    };
    const announceRelation = (id, text) => {
      modal.querySelector(`#nsc-profile-${id}-result`).textContent = text || "";
    };
    _syncOpenProfileFollow = syncProfileFollowButton;
    const actionButton = (id, caption, icon, label = caption, controls = "") => `<button type="button" id="nsc-p-${id}" title="${label}" aria-label="${label}"${controls ? ` aria-controls="${controls}"` : ""}><span aria-hidden="true"><span class="nsc-profile-action-ico">${icon}</span><span class="nsc-profile-action-label">${caption}</span></span></button>`;
    const renderModal = (rawInfo, loading) => {
      const previousInfo = currentInfo;
      const effectiveBadges = Array.isArray(rawInfo?.badges) && rawInfo.badges.length > 0
        ? rawInfo.badges
        : (Array.isArray(previousInfo?.badges) && previousInfo.badges.length > 0
          ? previousInfo.badges
          : cachedRoleBadges);
      const info = (!Array.isArray(rawInfo?.badges) || rawInfo.badges.length === 0) && effectiveBadges.length > 0
        ? { ...rawInfo, badges: effectiveBadges }
        : rawInfo;
      currentInfo = info;
      profileLoading = loading;
      const domSig = typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(cachedSigHtml) : "";
      const apiSig = info.signature ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.signature) : escHtml(info.signature)) : "";
      const apiReadme = info.readme && info.readme !== info.signature && info.readme !== info.bio
        ? (typeof renderSimpleMarkdown === "function" ? renderSimpleMarkdown(info.readme) : escHtml(info.readme))
        : "";
      const sigContent = domSig || apiSig || apiReadme;
      const lvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(info.level) : 0;
      const roleBadgesHtml = typeof renderRoleBadgesHtml === "function"
        ? renderRoleBadgesHtml(effectiveBadges)
        : effectiveBadges
          .filter((b) => b && b.text)
          .map((b) => `<span class="nsc-role-pill" data-role-tone="${escHtml(b.tone || "role")}">${escHtml(b.text)}</span>`)
          .join("");

      const next = document.createElement("template");
      next.innerHTML = `
        <button type="button" class="nsc-profile-close" id="nsc-p-close" aria-label="关闭名片" title="关闭 (Esc)">${ICONS.close}</button>
        <div class="nsc-profile-scroll">
          <div class="nsc-profile-banner"></div>
          <div class="nsc-profile-body">
          <div class="nsc-profile-head">
            <img src="${escHtml(info.avatar || "/static/image/favicon/android-chrome-192x192.png")}" loading="lazy" decoding="async" />
            <div>
              <div class="nsc-profile-name">${escHtml(info.name)}${roleBadgesHtml}</div>
              <div class="nsc-profile-identity">ID: ${escHtml(info.uid || "-")} · ${info.level && info.level !== "--" ? `<span class="nsc-lv-pill"${lvNum > 0 ? ` data-lv="${lvNum}"` : ""}>${escHtml(info.level)}</span>` : "--"} · 加入 ${escHtml(info.days)}${loading ? " (读取中...)" : ""}</div>
            </div>
          </div>
          ${previousInfo ? "" : `<div class="nsc-profile-actions" role="group" aria-label="名片操作">
            ${actionButton("follow", "关注", ICONS.userFollow || ICONS.bell)}
            ${actionButton("friend", "好友", ICONS.carpool)}
            ${actionButton("black", "屏蔽", ICONS.shieldOff || ICONS.inside, "官方屏蔽")}
            ${actionButton("only", "只看", ICONS.eye)}
            ${actionButton("pm", "私信", ICONS.pm)}
            ${actionButton("space", "空间", ICONS.home)}
            ${actionButton("transfer", "转账", ICONS.stardust || ICONS.trade, "赠送星辰", "nsc-p-transfer-form")}
          </div>`}
          <div class="nsc-profile-action-status" role="status"></div>
          <div id="nsc-profile-follow-result" class="nsc-profile-sr-status" role="status"></div>
          <div id="nsc-profile-black-result" class="nsc-profile-sr-status" role="status"></div>
          <form class="nsc-profile-transfer-form" id="nsc-p-transfer-form" hidden>
            <label for="nsc-p-gift-amount">星辰金额</label>
            <input id="nsc-p-gift-amount" type="text" inputmode="numeric" autocomplete="off" placeholder="请输入赠送星辰数量（正整数）" />
            <div class="nsc-profile-transfer-actions">
              <button type="button" class="nsc-chrome-btn" data-transfer-cancel>取消</button>
              <button type="button" class="nsc-chrome-btn" data-transfer-confirm hidden>确认转账</button>
              <button type="submit" class="nsc-chrome-btn" data-transfer-submit>核对转账</button>
            </div>
          </form>
          <div class="nsc-ruling-strip" id="nsc-p-ruling-strip"></div>
          <div class="nsc-profile-stats" role="group" aria-label="用户指标">
            <div><strong>${escHtml(info.legs)}</strong><span><span aria-hidden="true">🍗 </span>鸡腿</span></div>
            <div><strong>${escHtml(info.stars)}</strong><span><span aria-hidden="true">⭐ </span>星辰</span></div>
            <button type="button" id="nsc-p-stat-posts" ${info.uid ? "" : "disabled"}><strong>${escHtml(info.posts)}</strong><span><span aria-hidden="true">📚 </span>主题</span></button>
            <button type="button" id="nsc-p-stat-comments" ${info.uid ? "" : "disabled"}><strong>${escHtml(info.comments)}</strong><span><span aria-hidden="true">💬 </span>评论</span></button>
          </div>
          <section class="nsc-profile-recent-speech" id="nsc-p-recent-speech" aria-labelledby="nsc-p-recent-title">
            <div class="nsc-profile-recent-heading">
              <h3 id="nsc-p-recent-title">最近发言</h3>
              <span role="status"></span>
            </div>
            <button type="button" hidden></button>
          </section>
          ${info.bio ? `<div class="nsc-profile-bio">简介：${escHtml(info.bio)}</div>` : ""}
          <div class="nsc-profile-sig">
            <div class="nsc-profile-sig-label">个性签名</div>
            <div class="nsc-profile-sig-body">${sigContent || `<span style="color:var(--nsc-muted);">暂无签名</span>`}</div>
            ${apiReadme && (domSig || apiSig) ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed var(--nsc-border);"><div class="nsc-profile-sig-label">个人主页 README</div><div>${apiReadme}</div></div>` : ""}
          </div>
          <div class="nsc-profile-btns"></div>
          </div>
        </div>
        <dialog class="nsc-profile-ruling-dialog" id="nsc-profile-ruling-dialog" aria-labelledby="nsc-profile-ruling-title">
          <header><h3 id="nsc-profile-ruling-title">管理记录</h3><button type="button" data-ruling-close autofocus>关闭</button></header>
          <div class="nsc-profile-ruling-detail"></div>
        </dialog>
      `;
      if (previousInfo) {
        // Only hydrate profile content; the toolbar, live regions and open form stay mounted.
        const body = modal.querySelector(".nsc-profile-body");
        for (const selector of [".nsc-profile-head img", ".nsc-profile-name", ".nsc-profile-identity", ".nsc-profile-stats", ".nsc-profile-bio", ".nsc-profile-sig"]) {
          const before = body.querySelector(selector);
          const after = next.content.querySelector(selector);
          if (before && after) {
            if (!before.isEqualNode(after)) before.replaceWith(after);
          } else if (before) before.remove();
          else if (after) body.querySelector(".nsc-profile-sig").before(after);
        }
      } else {
        modal.replaceChildren(next.content);
        syncRecentSpeech = _openProfileSpeech = bindProfileRecentSpeech(modal.querySelector("#nsc-p-recent-speech"), profileCurrent);
      }
      syncRecentSpeech(info);
      const btnsEl = modal.querySelector(".nsc-profile-btns");
      const pluginButtons = new Map(Array.from(btnsEl.children, (button) => [button.dataset.actionId, button]));
      const visibleButtons = [];
      const bindPluginAction = (act) => () => {
        if (!profileCurrent() || typeof act.onClick !== "function") return;
        try {
          Promise.resolve(act.onClick(currentInfo, { refresh: () => {
            if (profileCurrent()) renderModal(currentInfo, profileLoading);
          } })).catch(() => {});
        } catch (_) {}
      };
      for (const act of state.registry.userActions || []) {
        try {
          if (!act?.places?.includes("profile")) continue;
          if (typeof act.visibleFn === "function" && !act.visibleFn(info)) continue;
          const label = typeof act.labelFn === "function" ? act.labelFn(info) : (act.label || act.id);
          const b = pluginButtons.get(act.id) || document.createElement("button");
          b.type = "button";
          b.dataset.actionId = act.id;
          if (b.textContent !== label) b.textContent = label;
          b.onclick = bindPluginAction(act);
          visibleButtons.push(b);
          pluginButtons.delete(act.id);
        } catch (_) {}
      }
      for (const b of pluginButtons.values()) b.remove();
      visibleButtons.forEach((b, index) => {
        if (btnsEl.children[index] !== b) btnsEl.insertBefore(b, btnsEl.children[index] || null);
      });
      modal.querySelector("#nsc-p-close").onclick = closeUserProfileModal;
      const pmBtn = modal.querySelector("#nsc-p-pm");
      pmBtn.disabled = !info.uid;
      pmBtn.onclick = () => {
        if (!profileCurrent() || !info.uid) return;
        closeUserProfileModal();
        switchChannel("pm", false);
        openPmConversation(info);
      };
      const spaceBtn = modal.querySelector("#nsc-p-space");
      spaceBtn.disabled = !info.uid;
      const openSpace = (tab) => {
        if (profileCurrent() && info.uid) openUserSpaceModal(info, tab, cachedSigHtml);
      };
      spaceBtn.onclick = () => openSpace("posts");
      modal.querySelector("#nsc-p-stat-posts").onclick = () => openSpace("posts");
      modal.querySelector("#nsc-p-stat-comments").onclick = () => openSpace("comments");
      const followBtn = modal.querySelector("#nsc-p-follow");
      const uid = String(info.uid || "");
      if (followBtn.dataset.uid !== uid) {
        if (followBusy) _nativeFollowController?.abort();
        followBusy = false;
        followError = "";
        announceRelation("follow", "");
      }
      followBtn.dataset.uid = uid;
      if (String(previousInfo?.uid || "") !== uid && canReadProfileFollow(uid) && !state.followData.loaded) {
        fetchFansOrFollow("follow");
      }
      syncProfileFollowButton();
      followBtn.onclick = async () => {
        const current = () => profileCurrent() && followBtn.dataset.uid === uid;
        if (!current() || followBusy || !canReadProfileFollow(info.uid) || !info.name || info.name === "Seeker") return;
        followError = "";
        followSyncMsg = "";
        announceRelation("follow", "");
        let active = officialFollowActive(info.uid);
        if (active === null) {
          followBusy = true;
          followBefore = null;
          syncProfileFollowButton();
          const list = await fetchFansOrFollow("follow");
          if (!current()) {
            followBusy = false;
            syncProfileFollowButton();
            return;
          }
          active = officialFollowActive(info.uid);
          if (list === null || active === null) {
            followBusy = false;
            followError = "关注状态读取失败，请重试";
            announceRelation("follow", followError);
            syncProfileFollowButton();
            return;
          }
        }
        followBefore = active;
        await toggleNativeFollow(info, !active, current, (busy, message) => {
          followBusy = busy;
          if (busy) {
            followSyncMsg = message || "";
            if (message) announceRelation("follow", message);
          } else {
            followSyncMsg = "";
            followError = /^(已关注|已取消关注)$/.test(message) ? "" : message;
            announceRelation("follow", message);
          }
          syncProfileFollowButton();
        });
      };
      if (!previousInfo) _openProfileGift = bindProfileStardustGift(modal, profileCurrent);
      _openProfileGift?.setTarget(info.uid);
      const setToggle = (button, label, pressed) => {
        button.title = label;
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-pressed", String(pressed));
      };
      const friendBtn = modal.querySelector("#nsc-p-friend");
      const friendActive = state.friends.some((friend) => friend.name === info.name);
      friendBtn.querySelector(".nsc-profile-action-label").textContent = friendActive ? "已加好友" : "好友";
      setToggle(friendBtn, friendActive ? "已加本地好友，点击移除" : "加本地好友", friendActive);
      friendBtn.disabled = !info.name || info.name === "Seeker";
      friendBtn.onclick = () => {
        if (!profileCurrent()) return;
        toggleFriend(info, { localOnly: true });
        renderModal(currentInfo, profileLoading);
      };
      const blackBtn = modal.querySelector("#nsc-p-black");
      if (String(previousInfo?.uid || "") !== uid || previousInfo?.name !== info.name) {
        blackError = "";
        announceRelation("black", "");
      }
      const syncBlack = () => {
        const blackActive = isOfficiallyBlocked(info);
        blackBtn.querySelector(".nsc-profile-action-label").textContent = blackActive ? "已屏蔽" : "屏蔽";
        setToggle(blackBtn, blackActive ? "已屏蔽，点击解除官方屏蔽" : "官方屏蔽", blackActive);
        if (blackBusy) blackBtn.title = "正在更新官方屏蔽状态";
        else if (blackError) blackBtn.title += ` · ${blackError}`;
        blackBtn.disabled = !canReadProfileFollow(info.uid) || !info.name || info.name === "Seeker";
        blackBtn.setAttribute("aria-disabled", String(blackBusy || blackBtn.disabled));
        blackBtn.setAttribute("aria-busy", String(blackBusy));
      };
      syncBlack();
      blackBtn.onclick = async () => {
        if (!profileCurrent() || blackBusy || blackBtn.disabled) return;
        blackBusy = true;
        blackError = "";
        announceRelation("black", "");
        syncBlack();
        const res = await setOfficialBlock(info, !isOfficiallyBlocked(info)).catch(() => null);
        blackBusy = false;
        if (!profileCurrent()) return;
        const sameTarget = String(currentInfo.uid) === uid && currentInfo.name === info.name;
        if (sameTarget) {
          blackError = res?.ok ? "" : (res?.message || "官方屏蔽操作失败");
          announceRelation("black", blackError || (res.action === "added" ? "已屏蔽" : "已解除屏蔽"));
        }
        renderModal(currentInfo, profileLoading);
      };
      const onlyBtn = modal.querySelector("#nsc-p-only");
      onlyBtn.disabled = !state.currentRoom || !!state.activePmPeer;
      setToggle(onlyBtn, "只看 TA", state.onlyMember === info.name);
      onlyBtn.onclick = () => {
        if (!profileCurrent() || onlyBtn.disabled) return;
        state.onlyMember = state.onlyMember === info.name ? "" : info.name;
        state.onlyOp = false;
        applyMessageFilters();
        closeUserProfileModal();
      };
      if (!previousInfo || previousInfo.name !== info.name) renderRulingStrip(info);
    };

    backdrop.classList.add("is-open");
    const initName = userObj.author || userObj.name || "Seeker";
    renderModal(
      {
        uid: userObj.uid || "",
        name: initName,
        avatar: userObj.avatar || "",
        level: userObj.level || "--",
        badges: cachedRoleBadges,
        days: "--",
        legs: "--",
        stars: "--",
        posts: "--",
        comments: "--",
        bio: "",
        signature: "",
        readme: "",
      },
      true
    );
    if (state.rulingAutoQuery && initName && initName !== "Seeker") {
      triggerRulingQuery(initName, false);
    }

    const fullInfo = await fetchUserProfile(userObj.uid, initName);
    if (modalSeq !== _profileModalSeq || String(state.currentUserId) !== profileAccount) return;
    if (fullInfo && userObj.uid) {
      syncUserBadgeToChatDom(userObj.uid, fullInfo);
    }
    if (backdrop.classList.contains("is-open")) {
      renderModal(fullInfo, false);
      if (state.rulingAutoQuery && fullInfo && fullInfo.name && fullInfo.name !== "Seeker" && rulingState.targetName !== fullInfo.name.trim()) {
        triggerRulingQuery(fullInfo.name, false);
      }
    } else if (fullInfo && fullInfo.uid && String(_spaceModalState.uid) === String(fullInfo.uid)) {
      getOrCreateUserSpaceStore(fullInfo);
      _spaceModalState.info = fullInfo;
      renderUserSpaceIfOpen(fullInfo.uid);
    }
  }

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
      const cachedSpeak = u.uid ? state.lastSpeakCache[u.uid] : null;
      const avatarSrc = u.avatar || (u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png");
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
        <div id="nsc-card-err" style="display:none;font-size:11px;color:#ff3b30;"></div>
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
              <div class="nsc-bm-edit-err" style="display:none;font-size:10.5px;color:#ff3b30;"></div>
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

      const cached = state.hotCache[state.hotTab];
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
        blkStatus.style.color = "#ff3b30";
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
      errTip.style.cssText = "padding:14px 8px;text-align:center;font-size:12px;color:#ff3b30;";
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
      const bAvatar = b.avatar || (b.uid ? `/avatar/${b.uid}.png` : "/static/image/favicon/android-chrome-192x192.png");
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
          blkStatus.style.color = "#ff3b30";
        }
      });
      row.querySelector(".nsc-qq-main").addEventListener("click", (e) => {
        if (!e.target.closest("button")) openUserProfileModal(b);
      });
      container.appendChild(row);
    }
  }

  function renderUserHubIfOpen() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (bd && bd.classList.contains("is-open")) renderUserHub();
  }

  async function loadPaginatedHubStore(st, buildUrl, extractRows, onRows, reset = false, needUid = false, idbKind = "") {
    detectCurrentUser();
    const uid = Number(state.currentUserId) || 0;
    if ((needUid && !uid) || st.fullLoading || (!reset && st.loading)) return;
    const reqSeq = (st._hubSeq = (st._hubSeq || 0) + 1);
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._pageAbortCtrl = ctrl;
    if (reset) {
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      if ("fullIndexed" in st) st.fullIndexed = false;
      if ("fullProgress" in st) st.fullProgress = "";
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserHubIfOpen();
    try {
      const nextPage = st.page + 1;
      const json = await apiGetJson(buildUrl(uid, nextPage), ctrl ? { signal: ctrl.signal } : undefined);
      if (reqSeq !== st._hubSeq || (Number(state.currentUserId) || 0) !== uid) return;
      const rows = extractRows(json);
      if (rows === null) {
        st.noMore = true;
      } else if (!Array.isArray(rows) || rows.length === 0) {
        st.noMore = true;
      } else {
        onRows(rows, st);
        st.page = nextPage;
        if (rows.length < 15) st.noMore = true;
      }
      if (idbKind && uid) {
        await saveContentIndexToIdb(uid, idbKind, st);
      }
    } catch (err) {
      if (reqSeq === st._hubSeq && (Number(state.currentUserId) || 0) === uid && err?.name !== "AbortError") st.error = err.message;
    } finally {
      if (st._pageAbortCtrl === ctrl) st._pageAbortCtrl = null;
      if (reqSeq === st._hubSeq) {
        st.loading = false;
        renderUserHubIfOpen();
      }
    }
  }

  async function ensureHubContentLoaded(kind) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData[kind];
    if (!uid || !st) return;
    if (!st._idbHydrated) {
      const hit = await hydrateContentIndexFromIdb(uid, kind, st);
      if (hit) renderUserHubIfOpen();
    }
    if (st.items.length === 0 && !st.loading && !st.fullLoading && !st.noMore && !st.fullIndexed) {
      if (kind === "posts") loadHubPosts(true);
      else if (kind === "comments") loadHubComments(true);
      else if (kind === "collections") loadHubCollections(true);
    }
  }

  function loadHubPosts(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.posts,
      (uid, p) => `/api/content/list-discussions?uid=${uid}&page=${p}`,
      (json) => (json && (json.discussions || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => String(x.post_id || x.id)));
        for (const r of rows) {
          const pid = String(r.post_id || r.id || "");
          if (pid && !seen.has(pid)) { st.items.push(r); seen.add(pid); }
        }
      },
      reset,
      true,
      "posts"
    );
  }

  function loadHubComments(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.comments,
      (uid, p) => `/api/content/list-comments?uid=${uid}&page=${p}`,
      (json) => (json && (json.comments || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => getContentItemKey(x, "comments")).filter(Boolean));
        for (const r of rows) {
          const k = getContentItemKey(r, "comments");
          if (k && !seen.has(k)) { st.items.push(r); seen.add(k); }
        }
      },
      reset,
      true,
      "comments"
    );
  }

  function loadHubCollections(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.collections,
      (_, p) => `/api/statistics/list-collection?page=${p}`,
      (json) => (json && (json.collections || json.data || json.list)) || [],
      (rows, st) => {
        const seen = new Set(st.items.map((x) => String(x.post_id || x.postId || x.id)));
        for (const r of rows) {
          const pid = String(r.post_id || r.postId || r.id || "");
          if (pid) {
            state.collectedSet.add(pid);
            if (!seen.has(pid)) { st.items.push(r); seen.add(pid); }
          }
        }
        state.collectionsLoaded = true;
        saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 300));
      },
      reset,
      false,
      "collections"
    );
  }

  function loadHubCredit(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.credit,
      (_, p) => `/api/account/credit/page-${p}`,
      (json) => {
        if (json && json.success === false && /max page/i.test(json.message || "")) return null;
        return (json && (Array.isArray(json.data) ? json.data : json.data?.list || json.data?.records)) || [];
      },
      (rows, st) => { st.items.push(...rows); },
      reset,
      false
    );
  }

  const _stardustGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

  async function loadHubStardust(reset = false, modeOverride = null) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData.stardust;
    const modeChanged = Boolean(modeOverride && modeOverride !== st.mode);
    if (modeOverride) st.mode = modeOverride;
    if (!uid) return;
    if (st.loading && !reset && !modeChanged) return;
    if (reset || modeChanged) { st.items = []; st.cursor = null; st.noMore = false; st.error = null; }
    if (st.noMore) return;
    const tok = _stardustGuard ? _stardustGuard.next() : { seq: 0, signal: undefined };
    const reqMode = st.mode;
    const isCurrent = () => (
      (!_stardustGuard || _stardustGuard.isCurrent(tok.seq)) &&
      state.currentUserId === uid &&
      state.hubData.stardust === st &&
      st.mode === reqMode
    );
    st.loading = true;
    renderUserHubIfOpen();
    try {
      const paramKey = reqMode === "sent" ? "peer_id" : "member_id";
      const url = `/api/stardust/list?${paramKey}=${uid}&count=40${st.cursor ? `&before_id=${encodeURIComponent(st.cursor)}` : ""}`;
      const doFetch = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
      const resp = await doFetch(url, {
        headers: { Accept: "application/json, text/plain, */*" },
        credentials: "include",
        timeoutMs: 12000,
        ...(tok.signal ? { signal: tok.signal } : {}),
      });
      if (!isCurrent()) return;
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (!isCurrent()) return;
      const rows = (json && Array.isArray(json.records) && json.records) || [];
      if (rows.length === 0) st.noMore = true;
      else {
        st.items.push(...rows);
        st.cursor = json.cursor || null;
        if (!json.exist_more) st.noMore = true;
      }
    } catch (err) {
      if (err?.name !== "AbortError" && isCurrent()) st.error = err.message;
    } finally {
      if (isCurrent()) {
        st.loading = false;
        renderUserHubIfOpen();
      }
    }
  }

  function parseExtraProgressItems(quotaResp, probeMap, htmlText) {
    const extras = [];
    const seenLabels = new Set();
    const addItem = (label, used, max, text = "") => {
      const cleanLbl = String(label || "").trim();
      if (!cleanLbl || seenLabels.has(cleanLbl)) return;
      seenLabels.add(cleanLbl);
      extras.push({ label: cleanLbl, used, max, text });
    };

    const scopeLabelMap = {
      comment: "今日评论额度",
      credit: "今日鸡腿获取",
      like: "今日点赞额度",
    };

    if (probeMap && typeof probeMap === "object") {
      for (const [scope, data] of Object.entries(probeMap)) {
        // 发帖探测只交给奖励卡适配，不再作为额外额度重复显示。
        if (scope === "discussion" || scope === "post" || !data || typeof data !== "object") continue;
        const used = Number(
          data.used ??
          data[`${scope}Used`] ??
          data.count ??
          data.today ??
          data.current
        );
        const max = Number(
          data.max ??
          data[`max${scope.charAt(0).toUpperCase()}${scope.slice(1)}`] ??
          data.limit ??
          data.total
        );
        if (Number.isFinite(max) && max > 0 && Number.isFinite(used)) {
          addItem(scopeLabelMap[scope] || `今日 ${scope}`, used, max);
        } else if (Number.isFinite(used) && used >= 0 && Object.keys(data).some((k) => /used|count|today|current/i.test(k))) {
          addItem(scopeLabelMap[scope] || `今日 ${scope}`, used, 0, `今日已用 ${used}`);
        }
      }
    }

    if (htmlText) {
      try {
        const doc = new DOMParser().parseFromString(htmlText, "text/html");
        const cfg = typeof parseTempScriptConfig === "function" ? parseTempScriptConfig(doc) : null;
        if (cfg && typeof cfg === "object") {
          const walk = (obj) => {
            if (!obj || typeof obj !== "object") return;
            if (Array.isArray(obj)) {
              for (const x of obj) walk(x);
              return;
            }
            if (typeof obj.title === "string" && (obj.max !== undefined || obj.limit !== undefined || obj.total !== undefined)) {
              const u = progressNumber(obj.used ?? obj.current ?? obj.count);
              const m = progressNumber(obj.max ?? obj.limit ?? obj.total);
              if (u !== null && m > 0) addItem(obj.title, u, m);
            }
            for (const k of Object.keys(obj)) {
              if (k !== "user") walk(obj[k]);
            }
          };
          walk(cfg);
        }

        const blocks = doc.querySelectorAll("#nsk-body-left li, #nsk-body-left .nsk-panel > div, #nsk-body-left tr, .progress-item");
        for (const el of blocks) {
          const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 90) continue;
          const m = txt.match(/^(.{2,24}?)[:：\s]+(\d+)\s*\/\s*(\d+)$/);
          if (m) {
            const lbl = m[1].trim();
            if (/免费投喂|freelike/i.test(lbl)) continue;
            const u = Number(m[2]);
            const mx = Number(m[3]);
            if (mx > 0) addItem(lbl, u, mx);
          }
        }
      } catch (_) {}
    }

    if (quotaResp && typeof quotaResp === "object") {
      for (const [k, v] of Object.entries(quotaResp)) {
        if (k === "maxFreeLike" || k === "freeLikeUsed" || k === "success" || k === "message") continue;
        if ((k === "post" || k === "discussion") && !v?.label) continue;
        if (v && typeof v === "object" && (v.max !== undefined || v.limit !== undefined)) {
          const u = progressNumber(v.used ?? v.current);
          const m = progressNumber(v.max ?? v.limit);
          if (v.success !== false && u !== null && m > 0) addItem(v.label || k, u, m);
        }
      }
    }

    return extras;
  }

  function extractProgressBarsFromDoc(idoc) {
    if (!idoc) return [];
    const root = idoc.querySelector("#nsk-body-left") || idoc.body;
    if (!root) return [];
    const rootText = (root.innerText || root.textContent || "").trim();
    if (!/\d+\s*\/\s*\d+/.test(rootText)) return [];

    const tokens = [];
    const fracRe = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/;
    const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "PATH"]);

    const pushText = (raw) => {
      const t = String(raw || "").replace(/\s+/g, " ").trim();
      if (!t) return;
      const mixed = t.match(/^(.+?)\s+(\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?)$/);
      if (mixed && !fracRe.test(t)) {
        tokens.push(mixed[1].trim());
        tokens.push(mixed[2].trim());
      } else {
        tokens.push(t);
      }
    };

    const walkDom = (node) => {
      if (!node) return;
      if (node.nodeType === 3) {
        pushText(node.nodeValue);
        return;
      }
      if (node.nodeType !== 1) return;
      if (skipTags.has(node.tagName)) return;
      const directText = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (!directText) return;
      if (fracRe.test(directText)) {
        tokens.push(directText);
        return;
      }
      if (node.children.length === 0) {
        pushText(directText);
        return;
      }
      for (const child of node.childNodes) {
        walkDom(child);
      }
    };
    walkDom(root);

    const fracIndices = [];
    for (let i = 0; i < tokens.length; i++) {
      if (fracRe.test(tokens[i])) fracIndices.push(i);
    }
    if (fracIndices.length === 0) return [];

    const isLabelToken = (s) => /^(?:Lv\.?\s*\d+|未签到|已签到|已满级|.+?[×x]\s*\d+)$/i.test(s);
    const isHeadingNoise = (s) => /^NodeSeek进度系统$/i.test(s);

    const titleIndices = fracIndices.map((fIdx, k) => {
      const minIdx = k > 0 ? fracIndices[k - 1] + 1 : 0;
      for (let j = fIdx - 1; j >= minIdx; j--) {
        const tk = tokens[j];
        if (!tk || isHeadingNoise(tk) || isLabelToken(tk) || fracRe.test(tk)) continue;
        if (tk.length <= 36) return j;
      }
      return -1;
    });

    const out = [];
    for (let k = 0; k < fracIndices.length; k++) {
      const fIdx = fracIndices[k];
      const m = tokens[fIdx].match(fracRe);
      if (!m) continue;
      const used = Number(m[1]);
      const max = Number(m[2]);
      const tIdx = titleIndices[k];
      const label = tIdx >= 0 ? tokens[tIdx] : "";
      if (!label || !(max > 0)) continue;

      const nextBound = k + 1 < fracIndices.length
        ? (titleIndices[k + 1] > fIdx ? titleIndices[k + 1] : fracIndices[k + 1])
        : tokens.length;
      const between = [];
      for (let j = fIdx + 1; j < nextBound; j++) {
        const tk = tokens[j];
        if (!tk || tk.length > 28 || fracRe.test(tk) || isHeadingNoise(tk)) continue;
        between.push(tk);
        if (between.length >= 2) break;
      }
      out.push({
        label,
        used: Number.isFinite(used) ? used : 0,
        max,
        leftLabel: between[0] || "",
        rightLabel: between[1] || "",
      });
    }
    return out;
  }

  const POST_REWARD_LABEL = "今日发帖可得鸡腿";
  const POST_REWARD_QUOTA_LABEL = "今日发帖额度";
  const POST_REWARD_MAX_POSTS = 4;
  const POST_REWARD_LEGS_PER_POST = 5;
  const POST_REWARD_MAX_LEGS = POST_REWARD_MAX_POSTS * POST_REWARD_LEGS_PER_POST;

  function progressNumber(value) {
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function readPostRewardLegs(usedValue, maxValue, unit) {
    const used = progressNumber(usedValue);
    const max = progressNumber(maxValue);
    const expectedMax = unit === "posts" ? POST_REWARD_MAX_POSTS : POST_REWARD_MAX_LEGS;
    if (!Number.isInteger(used) || max !== expectedMax || used > max) return null;
    return unit === "posts" ? used * POST_REWARD_LEGS_PER_POST : used;
  }

  function classifyProgressBarKey(label) {
    const s = String(label || "").trim();
    if (/等级/.test(s)) return "level";
    if (s === POST_REWARD_LABEL || s === POST_REWARD_QUOTA_LABEL) return "post";
    if (/评论|comment/i.test(s)) return "comment";
    if (/签到|attendance|checkin/i.test(s)) return "checkin";
    if (/投喂|freelike/i.test(s)) return "freelike";
    return "";
  }

  function buildOfficialProgressBars(info, quotaResp, scopeMap, scrapedBars, extras) {
    const byKey = new Map();

    // 1. 等级进度 (deterministic fallback from info.legs & info.level)
    const lvMatch = String((info && info.level) || "").match(/(\d+)/);
    const curLv = lvMatch ? Number(lvMatch[1]) : 0;
    const LV_NEXT_REQ = { 0: 100, 1: 300, 2: 600, 3: 1200, 4: 2000, 5: 3600, 6: 3600 };
    const targetLegs = LV_NEXT_REQ[curLv] || 3600;
    const legsNum = info && info.legs !== undefined && info.legs !== "--"
      ? Number(String(info.legs).replace(/[^\d.-]/g, ""))
      : NaN;
    if (Number.isFinite(legsNum)) {
      byKey.set("level", {
        label: "等级进度",
        used: legsNum,
        max: targetLegs,
        leftLabel: `Lv${curLv}`,
        rightLabel: curLv >= 6 ? "已满级" : `Lv${curLv + 1}`,
      });
    }

    // 2. 发帖奖励：官方奖励条是鸡腿；原有发帖额度适配只接受与契约相符的数值对。
    const findReward = (rows, unit) => {
      const expectedLabel = unit === "legs" ? POST_REWARD_LABEL : POST_REWARD_QUOTA_LABEL;
      for (const row of rows || []) {
        if (String(row.label || "").trim() !== expectedLabel) continue;
        const legs = readPostRewardLegs(row.used, row.max, unit);
        if (legs !== null) return legs;
      }
      return null;
    };
    let postReward = findReward(scrapedBars, "legs") ?? findReward(scrapedBars, "posts");
    if (postReward === null) {
      for (const scope of [scopeMap?.discussion, scopeMap?.post]) {
        if (!scope || scope.success === false) continue;
        const label = String(scope.label || "").trim();
        if (label && classifyProgressBarKey(label) !== "post") continue;
        const explicitCount = scope.discussionUsed ?? scope.postUsed;
        const explicitLimit = scope.maxDiscussion ?? scope.maxPost;
        const used = explicitCount ?? scope.used ?? scope.count ?? scope.today ?? scope.current;
        const max = explicitLimit ?? scope.max ?? scope.limit ?? scope.total;
        const countsPosts = explicitCount != null || explicitLimit != null || label === POST_REWARD_QUOTA_LABEL || progressNumber(max) === POST_REWARD_MAX_POSTS;
        const unit = label !== POST_REWARD_LABEL && countsPosts ? "posts" : "legs";
        postReward = readPostRewardLegs(used, max, unit);
        if (postReward !== null) break;
      }
    }
    byKey.set("post", {
      label: POST_REWARD_LABEL,
      used: postReward ?? findReward(extras, "legs") ?? findReward(extras, "posts"),
      max: POST_REWARD_MAX_LEGS,
      leftLabel: "鸡腿 × 0",
      rightLabel: `${POST_REWARD_MAX_POSTS} 帖 × ${POST_REWARD_LEGS_PER_POST} 鸡腿`,
      displayCells: 5,
    });

    // 3. 今日评论可得鸡腿 (from comment scope)
    const cmtScope = (scopeMap && scopeMap.comment) || null;
    if (cmtScope && typeof cmtScope === "object") {
      const rawUsed = Number(cmtScope.used ?? cmtScope.commentUsed ?? cmtScope.count ?? cmtScope.today ?? cmtScope.current);
      const rawMax = Number(cmtScope.max ?? cmtScope.maxComment ?? cmtScope.limit ?? cmtScope.total);
      if (Number.isFinite(rawUsed) || (Number.isFinite(rawMax) && rawMax > 0)) {
        const maxCmt = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 20;
        byKey.set("comment", {
          label: "今日评论可得鸡腿",
          used: Number.isFinite(rawUsed) ? rawUsed : 0,
          max: maxCmt,
          leftLabel: "评论 x 0",
          rightLabel: `评论 x ${maxCmt}`,
        });
      }
    }

    // 4. 今日签到获得鸡腿 (deterministic fallback from state.checkinToday / state.autoCheckinDate)
    const todayStr = getBeijingDateStr();
    const ckToday = state.checkinToday && state.checkinToday.date === todayStr ? state.checkinToday : null;
    const signedToday = state.autoCheckinDate === todayStr || Boolean(ckToday);
    const ckGain = signedToday ? (ckToday && ckToday.gain !== null && ckToday.gain !== undefined ? Number(ckToday.gain) : 5) : 0;
    byKey.set("checkin", {
      label: "今日签到获得鸡腿",
      used: Number.isFinite(ckGain) ? ckGain : 0,
      max: 5,
      leftLabel: "未签到",
      rightLabel: "已签到",
    });

    // 5. 今日免费投喂鸡腿额度 (deterministic + freelike API)
    const hasFreeResp = quotaResp && quotaResp.maxFreeLike !== undefined;
    const maxFree = hasFreeResp ? (Number(quotaResp.maxFreeLike) || 0) : 5;
    const usedFree = quotaResp && quotaResp.freeLikeUsed !== undefined ? (Number(quotaResp.freeLikeUsed) || 0) : 0;
    if (maxFree > 0) {
      byKey.set("freelike", {
        label: "今日免费投喂鸡腿额度",
        used: usedFree,
        max: maxFree,
        leftLabel: "投喂 x 0",
        rightLabel: `投喂 x ${maxFree}`,
      });
    }

    // Merge extra parsed items into matching canonical keys if still missing, or keep unique extras
    const extraBars = new Map();
    for (const ex of extras || []) {
      const k = classifyProgressBarKey(ex.label);
      if (k) {
        if (k !== "post" && !byKey.has(k) && Number(ex.max) > 0) {
          byKey.set(k, ex);
        }
      } else if (Number(ex.max) > 0 && !/点赞/.test(ex.label || "")) {
        extraBars.set(String(ex.label || "").trim(), ex);
      }
    }

    // Live scraped bars from official Vue /progress override fallback values while preserving fallback labels if missing
    const scrapedExtras = new Map();
    for (const sb of scrapedBars || []) {
      const k = classifyProgressBarKey(sb.label);
      if (k === "post") continue;
      if (k) {
        const prev = byKey.get(k) || {};
        byKey.set(k, {
          label: sb.label || prev.label,
          used: sb.used,
          max: sb.max,
          leftLabel: sb.leftLabel || prev.leftLabel || "",
          rightLabel: sb.rightLabel || prev.rightLabel || "",
        });
      } else if (Number(sb.max) > 0) {
        const label = String(sb.label || "").trim();
        extraBars.delete(label);
        scrapedExtras.set(label, sb);
      }
    }

    const ordered = [];
    for (const k of ["level", "post", "comment", "checkin", "freelike"]) {
      if (byKey.has(k)) ordered.push(byKey.get(k));
    }
    return [...ordered, ...scrapedExtras.values(), ...extraBars.values()];
  }

  function buildSegmentedCellsHtml(used, max, displayCells) {
    const m = Number(max) || 0;
    const u = Math.max(0, Number(used) || 0);
    if (m <= 0) return "";
    const cols = displayCells || ((m >= 1 && m <= 12) ? m : 20);
    const ratio = Math.min(1, u / m);
    const exactFilled = ratio * cols;
    const fullCells = Math.floor(exactFilled + 1e-6);
    const remPct = Math.round((exactFilled - fullCells) * 100);
    const palette = ["#007aff", "#0ea5e9", "#06b6d4", "#10b981", "#22c55e"];
    const cells = [];
    for (let i = 0; i < cols; i++) {
      const c1 = palette[Math.min(palette.length - 1, Math.floor((i / cols) * palette.length))];
      const c2 = palette[Math.min(palette.length - 1, Math.floor(((i + 1) / cols) * palette.length))];
      if (i < fullCells) {
        cells.push(`<span class="nsc-lv-cell is-filled" style="--nsc-cell-c1:${c1};--nsc-cell-c2:${c2};"></span>`);
      } else if (i === fullCells && remPct >= 8) {
        cells.push(`<span class="nsc-lv-cell is-partial" style="--nsc-cell-pct:${remPct}%;--nsc-cell-c1:${c1};--nsc-cell-c2:${c2};"></span>`);
      } else {
        cells.push(`<span class="nsc-lv-cell"></span>`);
      }
    }
    return `<div class="nsc-lv-cells" aria-hidden="true" style="--nsc-lv-cols:${cols};">${cells.join("")}</div>`;
  }

  const _progressGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

  async function loadHubProgress(force = false) {
    detectCurrentUser();
    const uid = state.currentUserId;
    const st = state.hubData.progress;
    if (!uid) return;
    if (!force && (st.loading || st.data)) return;
    const tok = _progressGuard ? _progressGuard.next() : { seq: 0, signal: undefined };
    st.loading = true;
    st.error = null;
    renderUserHubIfOpen();

    const isCurrent = () => (
      (!_progressGuard || _progressGuard.isCurrent(tok.seq)) &&
      state.currentUserId === uid &&
      state.hubData.progress === st
    );
    const iframeScrapePromise = typeof withHiddenIframe === "function"
      ? withHiddenIframe("/progress", {
          pollMs: 180,
          timeoutMs: 4500,
          ...(tok.signal ? { signal: tok.signal } : {}),
          onPoll(idoc, attempts, finish) {
            const bars = extractProgressBarsFromDoc(idoc);
            if (bars.length >= 5 || (bars.length > 0 && attempts >= 14) || attempts >= 22) {
              finish(bars);
            }
          },
        }).catch(() => null)
      : Promise.resolve(null);

    try {
      const doFetch = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
      const fetchScope = (scope) =>
        doFetch(`/api/progress/today?scope=${encodeURIComponent(scope)}`, {
          headers: { Accept: "application/json, text/plain, */*" },
          credentials: "include",
          timeoutMs: 12000,
          ...(tok.signal ? { signal: tok.signal } : {}),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

      const [info, quotaResp, discussionScope, postScope, commentScope, creditScope, likeScope, progressHtml] = await Promise.all([
        fetchUserProfile(String(uid), state.currentUser),
        fetchScope("freelike"),
        fetchScope("discussion"),
        fetchScope("post"),
        fetchScope("comment"),
        fetchScope("credit"),
        fetchScope("like"),
        doFetch("/progress", { credentials: "include", timeoutMs: 12000, ...(tok.signal ? { signal: tok.signal } : {}) })
          .then((r) => (r.ok ? r.text() : ""))
          .catch(() => ""),
        syncTodayCheckinGainIfNeeded(),
      ]);
      if (!isCurrent()) return;

      const scopeMap = {
        discussion: discussionScope,
        post: postScope,
        comment: commentScope,
        credit: creditScope,
        like: likeScope,
      };
      const extras = parseExtraProgressItems(quotaResp, scopeMap, progressHtml);
      const bars = buildOfficialProgressBars(info, quotaResp, scopeMap, [], extras);
      st.data = { info, bars };
      iframeScrapePromise.then((scraped) => {
        if (!isCurrent() || !Array.isArray(scraped) || scraped.length === 0) return;
        st.data.bars = buildOfficialProgressBars(info, quotaResp, scopeMap, scraped, extras);
        renderUserHubIfOpen();
      });
    } catch (err) {
      if (err?.name !== "AbortError" && isCurrent()) st.error = err.message;
    } finally {
      if (isCurrent()) {
        st.loading = false;
        renderUserHubIfOpen();
      }
    }
  }

  function loadHubAttendanceBoard(reset = false) {
    return loadPaginatedHubStore(
      state.hubData.board,
      (_, p) => `/api/attendance/board?page=${p}`,
      (json) => (json && (json.list || json.data || json.records)) || [],
      (rows, st) => { st.items.push(...rows); },
      reset,
      false
    );
  }

  function getBeijingDateStr(dateInput = new Date()) {
    const ms = dateInput instanceof Date
      ? dateInput.getTime()
      : (typeof parseFlexibleDate === "function" ? parseFlexibleDate(dateInput) : new Date(dateInput).getTime());
    if (!ms || Number.isNaN(ms)) return "";
    const base = new Date(ms);
    const d = new Date(base.getTime() + (base.getTimezoneOffset() + 480) * 60000);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }

  let _todayCheckinSyncDate = "";
  function extractTodayCheckinFromCreditRows(rows, todayStr) {
    for (const row of rows || []) {
      const delta = Number(Array.isArray(row) ? row[0] : (row.amount ?? row.change ?? row.delta ?? 0));
      const bal = Array.isArray(row) ? row[1] : (row.balance ?? null);
      const reason = String(Array.isArray(row) ? row[2] : (row.reason ?? row.description ?? "")).trim();
      const tm = Array.isArray(row) ? row[3] : (row.created_at || "");
      if (!reason.includes("签到") || !(delta > 0) || !tm) continue;
      if (getBeijingDateStr(tm) === todayStr) {
        return {
          date: todayStr,
          gain: delta,
          current: bal !== null && bal !== undefined && bal !== "" ? Number(bal) : null,
          mode: reason.includes("随机") ? "随机签到" : "签到",
        };
      }
    }
    return null;
  }

  async function syncTodayCheckinGainIfNeeded() {
    const today = getBeijingDateStr();
    if (state.checkinToday && state.checkinToday.date === today && state.checkinToday.gain !== null) {
      return state.checkinToday;
    }
    const uid = state.currentUserId;
    const authGen = _profileAuthGen;
    const isCurrent = () => state.currentUserId === uid && authGen === _profileAuthGen;
    const localHit = extractTodayCheckinFromCreditRows(state.hubData.credit.items, today);
    if (localHit) {
      state.checkinToday = localHit;
      saveJson(LS.CHECKIN_TODAY, localHit);
      state.autoCheckinDate = today;
      safeSetLs(LS.AUTO_CHECKIN_DATE, today);
      renderUserHubIfOpen();
      return localHit;
    }
    if (_todayCheckinSyncDate === today) return null;
    _todayCheckinSyncDate = today;
    try {
      const json = await apiGetJson("/api/account/credit/page-1");
      if (!isCurrent()) return null;
      const rows = (json && (Array.isArray(json.data) ? json.data : json.data?.list || json.data?.records)) || [];
      const hit = extractTodayCheckinFromCreditRows(rows, today);
      if (hit) {
        state.checkinToday = hit;
        saveJson(LS.CHECKIN_TODAY, hit);
        state.autoCheckinDate = today;
        safeSetLs(LS.AUTO_CHECKIN_DATE, today);
        renderUserHubIfOpen();
        return hit;
      }
    } catch (_) {}
    return null;
  }

  function getScopedCheckinDateKey(uid, today) {
    return uid ? `${uid}:${today}` : today;
  }

  function isCheckinDoneForUidToday(uid, today) {
    const val = String(state.autoCheckinDate || "");
    if (!val) return false;
    return val === getScopedCheckinDateKey(uid, today) || (!uid && val === today);
  }

  async function maybeRunAutoCheckin() {
    if (!state.autoCheckin || state._autoCheckinAttempted) return;
    detectCurrentUser();
    if (!state.currentUserId) return;
    const today = getBeijingDateStr();
    if (isCheckinDoneForUidToday(state.currentUserId, today)) return;
    state._autoCheckinAttempted = true;
    await performAttendance(state.autoCheckinMode === "random", true);
  }

  async function performAttendance(randomMode = false, silent = false) {
    if (state.hubData.checkinLoading) return;
    const uid = state.currentUserId;
    const authGen = _profileAuthGen;
    const hubRef = state.hubData;
    const isCurrent = () => state.currentUserId === uid && authGen === _profileAuthGen && state.hubData === hubRef;
    hubRef.checkinLoading = true;
    if (!silent) renderUserHubIfOpen();
    try {
      const json = await apiPostJson(`/api/attendance?random=${randomMode ? "true" : "false"}`, {}, { timeoutMs: 12000 }).catch((e) => ({ success: false, message: e.message }));
      if (!isCurrent()) return;
      const msg = (json && json.message) || "签到请求已处理";
      const ok = Boolean(json && json.success !== false);
      const alreadyDone = /已完成|已经签到|重复/.test(msg);
      if (ok || alreadyDone) {
        const today = getBeijingDateStr();
        const scopedDate = getScopedCheckinDateKey(uid, today);
        state.autoCheckinDate = scopedDate;
        safeSetLs(LS.AUTO_CHECKIN_DATE, scopedDate);
        if (ok && json && json.gain !== undefined) {
          state.checkinToday = {
            uid: uid || 0,
            date: today,
            gain: Number(json.gain),
            current: json.current !== undefined ? Number(json.current) : null,
            mode: randomMode ? "随机签到" : "固定签到",
          };
          saveJson(LS.CHECKIN_TODAY, state.checkinToday);
        } else if (alreadyDone) {
          syncTodayCheckinGainIfNeeded();
        }
      }
      hubRef.checkinResult = {
        ok,
        message: msg,
        gain: json && json.gain,
        current: json && json.current,
        mode: randomMode ? "随机签到" : "固定签到",
      };
      if (json && json.current !== undefined) {
        const legSpan = document.querySelector('.user-card .user-stat a[href="/credit"] span');
        if (legSpan) legSpan.textContent = `鸡腿 ${json.current}`;
      }
      if (ok && !silent) {
        loadHubAttendanceBoard(true);
      }
    } catch (err) {
      if (isCurrent()) {
        hubRef.checkinResult = { ok: false, message: err.message, mode: randomMode ? "随机签到" : "固定签到" };
      }
    } finally {
      if (isCurrent()) {
        hubRef.checkinLoading = false;
        renderUserHubIfOpen();
      }
    }
  }

  function cleanupHubIframes(root) {
    if (!root) return;
    if (typeof root._nscClearIframeTimers === "function") {
      try { root._nscClearIframeTimers(); } catch (_) {}
      root._nscClearIframeTimers = null;
    }
    root.querySelectorAll?.("iframe.nsc-hub-iframe").forEach((fr) => {
      if (typeof fr._nscCleanup === "function") {
        try { fr._nscCleanup(); } catch (_) {}
        fr._nscCleanup = null;
      }
      try { fr.src = "about:blank"; } catch (_) {}
      fr.remove?.();
    });
  }

  function mountHubThemedIframe(bodyEl, srcPath) {
    if (!bodyEl) return;
    cleanupHubIframes(bodyEl);
    bodyEl.style.padding = "8px 10px";
    bodyEl.style.overflow = "hidden";
    bodyEl.style.position = "relative";

    const loadingTip = document.createElement("div");
    loadingTip.className = "nsc-empty-state";
    loadingTip.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;margin:0;";
    loadingTip.textContent = "正在载入页面...";

    const iframe = document.createElement("iframe");
    iframe.className = "nsc-hub-iframe";
    iframe.style.opacity = "0";
    iframe.style.transition = "opacity 0.14s ease";
    iframe.src = srcPath;

    let revealed = false;
    let disposed = false;
    let revealTimer = 0;
    let sectionTimer = 0;
    const dispose = () => {
      disposed = true;
      if (revealTimer) { clearTimeout(revealTimer); revealTimer = 0; }
      if (sectionTimer) { clearTimeout(sectionTimer); sectionTimer = 0; }
    };
    iframe._nscCleanup = dispose;
    bodyEl._nscClearIframeTimers = dispose;

    const revealIframe = () => {
      if (disposed || revealed) return;
      revealed = true;
      if (revealTimer) { clearTimeout(revealTimer); revealTimer = 0; }
      try { loadingTip.remove(); } catch (_) {}
      requestAnimationFrame(() => {
        if (!disposed) iframe.style.opacity = "1";
      });
    };
    revealTimer = setTimeout(() => {
      revealTimer = 0;
      revealIframe();
    }, 3500);

    iframe.addEventListener("load", () => {
      try {
        const idoc = iframe.contentDocument;
        if (!idoc) { revealIframe(); return; }
        if (!idoc.getElementById("nsc-hub-iframe-style")) {
          const isDark = document.body.classList.contains("dark-layout");
          const isDusk = document.body.classList.contains("nsc-theme-dusk");
          if (isDark) {
            idoc.body.classList.remove("light-layout");
            idoc.body.classList.add("dark-layout");
          } else {
            idoc.body.classList.remove("dark-layout");
            idoc.body.classList.add("light-layout");
          }
          const st = idoc.createElement("style");
          st.id = "nsc-hub-iframe-style";
          st.textContent = `
            header, footer, #nsk-right-panel-container, #fast-nav-button-group, #nsc-app-shell { display: none !important; }
            html, body {
              background: transparent !important;
              color: ${isDark ? "#f2f2f7" : isDusk ? "#3a3025" : "#1d1d1f"} !important;
              font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif !important;
              margin: 0 !important; padding: 6px !important;
            }
            body > section#nsk-frame { opacity: 1 !important; }
            #nsk-frame, #nsk-body, #nsk-body-left {
              width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important;
              float: none !important;
            }
            #user-setting-panel, .nsk-panel, .board-container, .lucky-container, .invite-container {
              background: ${isDark ? "#2f333d" : isDusk ? "#faf4e8" : "#ffffff"} !important;
              color: ${isDark ? "#f2f2f7" : isDusk ? "#3a3025" : "#1d1d1f"} !important;
              border: 1px solid ${isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)"} !important;
              border-radius: 12px !important;
              box-shadow: none !important;
              margin: 0 auto !important;
              padding: 16px 20px !important;
            }
            input, textarea, select {
              border-radius: 8px !important;
              border: 1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)"} !important;
              background: ${isDark ? "#22252c" : isDusk ? "#f4ecdf" : "#f8f9fb"} !important;
              color: ${isDark ? "#f2f2f7" : "#1d1d1f"} !important;
            }
            .btn, button[type="submit"] { border-radius: 8px !important; }
          `;
          (idoc.head || idoc.documentElement).appendChild(st);
          const preHide = idoc.getElementById("nsc-hub-iframe-prehide");
          if (preHide) preHide.remove();
        }
        if (state._settingAutoSection) {
          const targetSec = String(state._settingAutoSection);
          state._settingAutoSection = "";
          const trySelectSection = () => {
            const items = Array.from(idoc.querySelectorAll("#user-setting-panel .selector > div, .selector > div"));
            const secEl = items.find((el) => (el.textContent || "").trim().includes(targetSec));
            if (secEl) {
              secEl.click();
              const panel = idoc.getElementById("user-setting-panel");
              if (panel && typeof panel.scrollIntoView === "function") {
                panel.scrollIntoView({ behavior: "auto", block: "start" });
              }
              return true;
            }
            return false;
          };
          if (trySelectSection()) {
            revealIframe();
          } else {
            sectionTimer = setTimeout(() => {
              sectionTimer = 0;
              if (disposed) return;
              try {
                if (!trySelectSection()) {
                  const subbarTip = document.querySelector("#nsc-hub-subbar span");
                  if (subbarTip) {
                    subbarTip.textContent = `当前账号可能暂未达到「${targetSec}」所需社区等级，未检测到该入口`;
                    subbarTip.style.color = "#f59e0b";
                  }
                }
              } catch (_) {}
              revealIframe();
            }, 320);
          }
        } else {
          revealIframe();
        }
      } catch (_) {
        revealIframe();
      }
    });
    clearSpaceTimeScope(bodyEl);
    bodyEl.innerHTML = "";
    bodyEl.appendChild(loadingTip);
    bodyEl.appendChild(iframe);
  }

  function renderHubListResults(kind, body, subbar, closeHub, prevScrollTop = 0) {
    if (!body) return;
    const st = kind === "comments"
      ? state.hubData.comments
      : kind === "collections"
        ? state.hubData.collections
        : state.hubData.posts;
    if (st.searchQuery === undefined) st.searchQuery = "";
    const terms = parseSearchTerms(st.searchQuery);
    const isSearching = terms.length > 0;
    const filtered = isSearching ? st.items.filter((it) => matchSpaceOrHubItem(it, terms)) : st.items;
    const unitLabel = kind === "comments" ? "条评论" : kind === "collections" ? "条收藏" : "篇主题";
    const kindName = kind === "comments" ? "评论" : kind === "collections" ? "收藏" : "主题帖";

    const statusEl = subbar && subbar.querySelector("#nsc-hub-subbar-status");
    if (statusEl) {
      if (st.fullLoading && st.fullProgress) {
        statusEl.textContent = st.fullProgress;
      } else if (isSearching) {
        statusEl.textContent = `匹配 ${filtered.length} / 已载 ${st.items.length} ${unitLabel}${st.fullIndexed || st.noMore ? "（全量）" : ""}`;
      } else {
        statusEl.textContent = `已加载 ${st.items.length} ${unitLabel}`;
      }
    }

    clearSpaceTimeScope(body);
    body.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载我的评论..." : kind === "collections" ? "正在读取收藏夹..." : "正在加载我的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "暂无评论记录" : kind === "collections" ? "暂无收藏帖子" : "暂无主题帖记录"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      body.innerHTML = `
        <div class="nsc-empty-state">
          <div>未找到匹配「${escHtml(st.searchQuery.trim())}」的${kindName}</div>
          ${!st.fullIndexed && !st.noMore ? `<div style="margin-top:6px;font-size:11.5px;color:var(--nsc-muted);">仅搜索已加载内容，点击「全量索引」或按回车检索全部历史</div>` : ""}
        </div>
      `;
      return;
    }

    const ROW_CAP = 300;
    const truncated = filtered.length > ROW_CAP;
    const displayItems = truncated ? filtered.slice(0, ROW_CAP) : filtered;

    displayItems.forEach((it) => {
      if (kind === "posts" || kind === "comments") {
        body.appendChild(renderSpaceContentRow(it, kind, { name: state.currentUser }, terms, closeHub));
      } else if (kind === "collections") {
        const pid = String(it.post_id || it.postId || it.id || "");
        const authorName = it.author || it.member_name || "";
        const { text: timeText } = getContentRowTime(it);
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.innerHTML = `
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${highlightSearchMatch(it.title || `帖子 #${pid}`, terms)}</div>
            <div class="nsc-hub-row-sub">
              ${authorName ? `<span>作者: ${highlightSearchMatch(authorName, terms)}</span>` : ""}
              ${it.category ? `<span>${highlightSearchMatch(it.category, terms)}</span>` : ""}
              ${timeText ? `<span>${escHtml(timeText)}</span>` : ""}
            </div>
          </div>
          <button type="button" class="nsc-mini-btn" data-uncol="${escHtml(pid)}">取消收藏</button>
        `;
        row.querySelector("[data-uncol]").addEventListener("click", async (e) => {
          e.stopPropagation();
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = "...";
          const res = await togglePostCollection(pid);
          if (res.ok) {
            st.items = st.items.filter((x) => String(x.post_id || x.postId || x.id) !== pid);
            if (state.currentUserId) {
              await saveContentIndexToIdb(state.currentUserId, "collections", st);
            }
            renderUserHub();
          } else {
            btn.disabled = false;
            btn.textContent = "取消收藏";
          }
        });
        row.addEventListener("click", () => {
          closeHub();
          openPostInChat({ postId: pid, url: `/post-${pid}-1`, title: it.title || `帖子 #${pid}` });
        });
        body.appendChild(row);
      }
    });

    if (kind !== "collections") observeSpaceTimes(body);

    if (truncated) {
      const capTip = document.createElement("div");
      capTip.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:8px 4px 2px;";
      capTip.textContent = isSearching
        ? `仅展示前 ${ROW_CAP} 条匹配结果（共 ${filtered.length} 条），请输入更多关键词缩小范围`
        : `仅展示前 ${ROW_CAP} 条记录（共 ${filtered.length} 条），请输入关键词搜索全部`;
      body.appendChild(capTip);
    }

    const wf = document.createElement("div");
    wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
    if (isSearching) {
      wf.textContent = !st.fullIndexed && !st.noMore
        ? "仅搜索已加载内容，点击「全量索引」或按回车检索全部历史"
        : `已检索全部已索引内容（共 ${st.items.length} 条）`;
    } else if (!st.noMore) {
      wf.textContent = st.loading || st.fullLoading
        ? "正在瀑布流加载更多..."
        : `下滑自动加载更多${kindName}`;
    } else {
      wf.textContent = `已加载全部${kindName}`;
    }
    body.appendChild(wf);
    if (prevScrollTop > 0) body.scrollTop = prevScrollTop;
  }

  function nativeViewLabel(destination) {
    return `在 NodeSeek 查看${destination}（新标签页）`;
  }

  function resolveNativeViewHref(href) {
    const safeHref = typeof safeUrl === "function" ? safeUrl(href, true) : "";
    return safeHref || "/notification";
  }

  function renderNativeViewLink(id, href, destination) {
    const label = escHtml(nativeViewLabel(destination));
    return `<a id="${escHtml(id)}" href="${escHtml(resolveNativeViewHref(href))}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">${ICONS.doorOut}</a>`;
  }

  function setNativeViewDestination(link, href, destination, newTab = true) {
    if (!link) return;
    link.href = resolveNativeViewHref(href);
    if (newTab) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else if (typeof link.removeAttribute === "function") {
      link.removeAttribute("target");
      link.removeAttribute("rel");
    }
    link.title = newTab ? nativeViewLabel(destination) : `在 NodeSeek 查看${destination}`;
    link.setAttribute("aria-label", link.title);
  }

  function renderUserHub() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) return;
    const modal = bd.querySelector(".nsc-hub-modal");
    if (!modal) return;

    const sameTab = state._lastRenderedHubTab === state.hubTab;
    const oldBody = modal.querySelector("#nsc-hub-body");
    if (sameTab && oldBody && oldBody.querySelector(".nsc-hub-iframe")) {
      return;
    }
    const prevScrollTop = sameTab && oldBody ? oldBody.scrollTop : 0;
    state._lastRenderedHubTab = state.hubTab;

    detectCurrentUser();
    const uid = state.currentUserId || "";
    const avatarUrl = uid ? `/avatar/${uid}.png` : "/static/image/favicon/android-chrome-192x192.png";
    const totalNotif =
      (Number(state.unreadCounts.atMe) || 0) +
      (Number(state.unreadCounts.reply) || 0) +
      (state.totalMessageUnread ?? ((Number(state.unreadCounts.message) || 0) + (Number(state.unreadCounts.sysNotice) || 0)));
    const unassignedHubNotice = typeof unassignedMessageNotice === "function" ? unassignedMessageNotice() : "";

    const nativeHrefMap = {
      notif: "/notification",
      posts: `/space/${uid}#discussions`,
      comments: `/space/${uid}#comments`,
      collections: `/space/${uid}#collections`,
      credit: "/credit",
      stardust: `/stardust/list?member_id=${uid}`,
      fans: "/fans?type=fans",
      progress: "/progress",
      attendance: "/board",
      setting: "/setting",
      lucky: "/lucky",
      invite: "/invite",
    };

    const baseTabs = [
      { id: "notif", label: "通知", order: 10, cnt: totalNotif },
      { id: "posts", label: "主题帖", order: 20 },
      { id: "comments", label: "评论", order: 30 },
      { id: "collections", label: "收藏", order: 40 },
      { id: "credit", label: "鸡腿", order: 50 },
      { id: "stardust", label: "星辰", order: 60 },
      { id: "fans", label: "粉丝", order: 70 },
      { id: "attendance", label: "签到", order: 80 },
      { id: "progress", label: "等级", order: 90 },
      { id: "setting", label: "设置", order: 100 },
    ];
    const tabs = [...baseTabs, ...(state.registry.hubTabs || [])].sort((a, b) => (a.order ?? 80) - (b.order ?? 80));
    const tabSig = tabs.map((t) => t.id).join(",");

    const uInfo = uid && state.userCache[String(uid)];
    if (!modal.dataset.nscShellInit) {
      modal.dataset.nscShellInit = "1";
      modal.innerHTML = `
        <div class="nsc-hub-head">
          <div class="nsc-hub-user">
            <img id="nsc-hub-avatar" src="${escHtml(avatarUrl)}" alt="" />
            <div style="min-width:0;">
              <div style="font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;">
                <span id="nsc-hub-uname"></span>
                <span class="nsc-lv-pill" id="nsc-hub-ulv" style="display:none;"></span>
              </div>
              <div id="nsc-hub-usub" style="font-size:11px;color:var(--nsc-muted);"></div>
            </div>
          </div>
          <div class="nsc-mac-toolbar-group">
            ${renderNativeViewLink("nsc-hub-native-link", "/notification", "通知")}
            <button type="button" id="nsc-hub-close" title="关闭 (Esc)" aria-label="关闭个人中心">${ICONS.close}</button>
          </div>
        </div>
        <div class="nsc-hub-tabs" id="nsc-hub-tabs"></div>
        <div class="nsc-hub-subbar" id="nsc-hub-subbar"></div>
        <div class="nsc-hub-body" id="nsc-hub-body"></div>
      `;
      modal.querySelector("#nsc-hub-close").addEventListener("click", () => bd.classList.remove("is-open"));
      const persistentBody = modal.querySelector("#nsc-hub-body");
      let hubScrollRaf = 0;
      persistentBody.addEventListener("scroll", () => {
        if (hubScrollRaf) return;
        hubScrollRaf = requestAnimationFrame(() => {
          hubScrollRaf = 0;
          if (persistentBody.scrollHeight - persistentBody.scrollTop - persistentBody.clientHeight < 180) {
            if (state.hubTab === "posts") loadHubPosts(false);
            else if (state.hubTab === "comments") loadHubComments(false);
            else if (state.hubTab === "collections") loadHubCollections(false);
            else if (state.hubTab === "credit") loadHubCredit(false);
            else if (state.hubTab === "stardust") {
              if (state.hubStardustView === "analytics") {
                try {
                  const sv = state.registry.hubSubViews && state.registry.hubSubViews.stardust;
                  if (sv && typeof sv.onScrollEnd === "function") sv.onScrollEnd(persistentBody);
                } catch (_) {}
              } else {
                loadHubStardust(false);
              }
            }
            else if (state.hubTab === "attendance") loadHubAttendanceBoard(false);
            else {
              try {
                const regTab = (state.registry.hubTabs || []).find((t) => t.id === state.hubTab);
                if (regTab && typeof regTab.onScrollEnd === "function") regTab.onScrollEnd(persistentBody);
              } catch (_) {}
            }
          }
        });
      });
    }

    if (modal.dataset.nscTabSig !== tabSig) {
      modal.dataset.nscTabSig = tabSig;
      const tabsHost = modal.querySelector("#nsc-hub-tabs");
      if (tabsHost) {
        tabsHost.innerHTML = tabs
          .map(
            (t) => `
            <button type="button" class="nsc-hub-tab" data-htab="${escHtml(t.id)}">
              <span>${escHtml(t.label)}</span>
              <span class="nsc-hub-tab-cnt" style="display:none;"></span>
            </button>
          `
          )
          .join("");
        tabsHost.querySelectorAll("[data-htab]").forEach((btn) => {
          btn.addEventListener("click", () => openUserHubModal(btn.dataset.htab));
        });
      }
    }

    const closeHub = () => bd.classList.remove("is-open");
    const avImg = modal.querySelector("#nsc-hub-avatar");
    if (avImg) avImg.src = avatarUrl;
    const uNameEl = modal.querySelector("#nsc-hub-uname");
    if (uNameEl) uNameEl.textContent = state.currentUser || "个人中心";
    const uLvEl = modal.querySelector("#nsc-hub-ulv");
    if (uLvEl) {
      if (uInfo && uInfo.level && uInfo.level !== "--") {
        const lvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(uInfo.level) : 0;
        uLvEl.textContent = uInfo.level;
        if (lvNum > 0) uLvEl.dataset.lv = String(lvNum);
        else delete uLvEl.dataset.lv;
        uLvEl.style.display = "inline-block";
      } else {
        delete uLvEl.dataset.lv;
        uLvEl.style.display = "none";
      }
    }
    const uSubEl = modal.querySelector("#nsc-hub-usub");
    if (uSubEl) uSubEl.textContent = `UID: ${uid || "-"} · SeekChat 空间`;
    const nativeLnk = modal.querySelector("#nsc-hub-native-link");
    const customHubTab = (state.registry.hubTabs || []).find((t) => t.id === state.hubTab);
    const viewingPm = state.hubTab === "notif" && state.hubNotifSub === "pm";
    const nativeHref = viewingPm ? "/notification#/message?mode=list" : customHubTab?.nativeHref || nativeHrefMap[state.hubTab];
    const nativeTabLabel = viewingPm ? "私信" : nativeHref && tabs.find((tab) => tab.id === state.hubTab)?.label;
    setNativeViewDestination(nativeLnk, nativeHref || "/notification", nativeTabLabel || (nativeHref ? "当前页面" : "通知"), !viewingPm);

    modal.querySelectorAll("[data-htab]").forEach((btn) => {
      const tid = btn.dataset.htab;
      const tSpec = tabs.find((t) => t.id === tid);
      btn.classList.toggle("is-active", state.hubTab === tid);
      const cntEl = btn.querySelector(".nsc-hub-tab-cnt");
      if (cntEl) {
        let cntVal = 0;
        if (tid === "notif") {
          cntVal = totalNotif;
          if (unassignedHubNotice) btn.title = unassignedHubNotice;
          else if (btn.title) {
            delete btn.title;
            btn.removeAttribute?.("title");
          }
        } else if (tSpec && typeof tSpec.badgeFn === "function") {
          try {
            cntVal = Number(tSpec.badgeFn()) || 0;
          } catch (_) {
            cntVal = 0;
          }
        }
        if (cntVal > 0) {
          cntEl.textContent = cntVal > 99 ? "99+" : String(cntVal);
          cntEl.style.display = "inline-block";
        } else {
          cntEl.style.display = "none";
        }
      }
    });

    const subbar = modal.querySelector("#nsc-hub-subbar");
    const body = modal.querySelector("#nsc-hub-body");
    const isHubListTab = state.hubTab === "posts" || state.hubTab === "comments" || state.hubTab === "collections";
    subbar.style.display = (state.hubTab === "attendance" || state.hubTab === "progress") ? "none" : "";
    const focused = document.activeElement;
    const focusAction = sameTab && focused && subbar.contains(focused) ? focused.dataset.toolbarAction : null;
    if (!isHubListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
      clearSpaceTimeScope(body);
      cleanupHubIframes(body);
      body.innerHTML = "";
    }
    body.style.padding = "";
    body.style.overflow = "";

    const restoreHubScroll = () => {
      if (prevScrollTop > 0) body.scrollTop = prevScrollTop;
    };
    const appendWaterfallFooter = (stObj, loadFn, label = "记录") => {
      const wf = document.createElement("div");
      wf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
      if (stObj.noMore) wf.textContent = `已加载全部${label}`;
      else if (stObj.loading) wf.textContent = "正在瀑布流加载更多...";
      else wf.textContent = `下滑自动加载更多${label}`;
      body.appendChild(wf);
    };

    if (state.hubTab === "notif") {
      const subTabs = [
        { id: "reply-me", label: "回复我", cnt: Number(state.unreadCounts.reply) || 0 },
        { id: "at-me", label: "@我", cnt: Number(state.unreadCounts.atMe) || 0 },
        { id: "pm", label: "私信", cnt: Number(state.unreadCounts.message) || 0 },
        { id: "sys-notice", label: "系统通知", cnt: Number(state.unreadCounts.sysNotice) || 0 },
      ];
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      subTabs.forEach((st) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (state.hubNotifSub === st.id ? " is-active" : "");
        b.textContent = st.cnt > 0 ? `${st.label} (${st.cnt})` : st.label;
        b.dataset.toolbarAction = `tab-${st.id}`;
        b.addEventListener("click", () => {
          state.hubNotifSub = st.id;
          if (st.id === "at-me" || st.id === "reply-me") {
            if (typeof fetchNotifications === "function") fetchNotifications(st.id);
          } else if (st.id === "pm") {
            if (typeof fetchPmList === "function") fetchPmList();
          } else if (st.id === "sys-notice") {
            if (typeof fetchSysNotices === "function") fetchSysNotices(false);
          }
          if (typeof fetchUnreadCounts === "function") fetchUnreadCounts(st.id);
          renderUserHub();
        });
        seg.appendChild(b);
      });
      const ops = document.createElement("div");
      ops.className = "nsc-hub-notif-tools";
      if (state.hubNotifSub === "sys-notice") {
        const rawFilter = state.sysNoticeFilter;
        const normFilter = rawFilter === "upvote" || rawFilter === "reward" ? "feed" : rawFilter;
        const curFilter = ["all", "post", "feed"].includes(normFilter) ? normFilter : "all";
        if (rawFilter !== curFilter) {
          state.sysNoticeFilter = curFilter;
          safeSetLs(LS.SYS_NOTICE_FILTER, curFilter);
        }
        const filterSeg = document.createElement("div");
        filterSeg.className = "nsc-ns-switch";
        filterSeg.setAttribute("role", "group");
        filterSeg.setAttribute("aria-label", "通知分类筛选");
        [
          { id: "all", label: "综合" },
          { id: "post", label: "新帖" },
          { id: "feed", label: "投喂" },
        ].forEach((opt) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + (curFilter === opt.id ? " is-active" : "");
          b.textContent = opt.label;
          b.dataset.toolbarAction = `sys-filter-${opt.id}`;
          b.addEventListener("click", () => {
            state.sysNoticeFilter = opt.id;
            safeSetLs(LS.SYS_NOTICE_FILTER, opt.id);
            renderUserHub();
          });
          filterSeg.appendChild(b);
        });
        ops.appendChild(filterSeg);
      }
      const kind = state.hubNotifSub;
      const store = kind === "pm" ? state.pmList : kind === "sys-notice" ? state.sysNoticeList : state.notifData[kind];
      const actGrp = document.createElement("div");
      actGrp.className = "nsc-mac-toolbar-group";
      const readAllBtn = kind === "pm"
        ? createPmToolbarMarkButton()
        : createNotificationBulkReadButton(kind);
      readAllBtn.dataset.toolbarAction = `mark-all-${kind}`;
      const refBtn = createToolbarIconButton(ICONS.refresh, kind === "pm" ? "刷新会话" : kind === "sys-notice" ? "刷新系统通知" : "刷新通知", () => {
        fetchUnreadCounts();
        if (kind === "pm") fetchPmList();
        else if (kind === "sys-notice") fetchSysNotices(false);
        else fetchNotifications(kind);
      }, store?.loading);
      refBtn.classList.toggle("is-spinning", Boolean(store?.loading));
      refBtn.dataset.toolbarAction = `refresh-${kind}`;
      actGrp.append(readAllBtn, refBtn);
      ops.appendChild(actGrp);
      subbar.append(seg, ops);
      restoreToolbarFocus(subbar, focusAction);

      if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
        const notifKind = state.hubNotifSub;
        const st = state.notifData[notifKind];
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在加载通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          appendNotificationStatus(body, notifKind);
          if (unassignedHubNotice) {
            const noteEl = document.createElement("div");
            noteEl.className = "nsc-notification-status";
            noteEl.setAttribute("role", "status");
            noteEl.textContent = unassignedHubNotice;
            body.appendChild(noteEl);
          }
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "暂无通知";
          body.appendChild(empty);
          return;
        }
        const sortedNotifs = typeof sortNotificationRows === "function"
          ? sortNotificationRows(st.items, notifKind)
          : [...st.items];
        sortedNotifs.forEach((it) => {
          const row = document.createElement("div");
          row.className = "nsc-hub-row" + (it.viewed ? " is-read" : "");
          row.innerHTML = `
            <img src="${escHtml(it.avatar || "/static/image/favicon/android-chrome-192x192.png")}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.title)}</div>
              <div class="nsc-hub-row-sub">
                <span>${escHtml(it.author)} ${state.hubNotifSub === "at-me" ? "@了你" : "回复了你"}</span>
                <span>#${escHtml(String(it.floorId || 0))}</span>
                ${it.timeText ? `<span>${escHtml(it.timeText)}</span>` : ""}
              </div>
            </div>
            ${notificationReadBadgeHtml(it)}
          `;
          row.addEventListener("click", () => {
            if (!it.viewed) markNotificationViewed(notifKind, it);
            closeHub();
            switchChannel(state.hubNotifSub, false);
            openPostInChat({
              postId: it.postId,
              url: it.url,
              title: it.title,
              author: it.author,
              avatar: it.avatar,
              targetFloor: it.floorId ? String(it.floorId) : (it.commentId ? String(it.commentId) : ""),
            });
          });
          body.appendChild(row);
        });
        appendNotificationStatus(body, notifKind, sortedNotifs);
        if (unassignedHubNotice) {
          const noteEl = document.createElement("div");
          noteEl.className = "nsc-notification-status";
          noteEl.setAttribute("role", "status");
          noteEl.textContent = unassignedHubNotice;
          body.appendChild(noteEl);
        }
      } else if (state.hubNotifSub === "pm") {
        const st = state.pmList;
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
          return;
        }
        if (st.items.length === 0) {
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "暂无私信记录";
          body.appendChild(empty);
          appendNotificationStatus(body, "pm");
          return;
        }
        const sortedPms = typeof sortNotificationRows === "function"
          ? sortNotificationRows(st.items, "pm")
          : [...st.items].sort((a, b) => (a.unread ? 0 : 1) - (b.unread ? 0 : 1) || (b.ts || 0) - (a.ts || 0));
        sortedPms.forEach((it) => {
          const row = document.createElement("div");
          row.className = "nsc-hub-row" + (!it.unread ? " is-read" : "");
          row.innerHTML = `
            <img src="${escHtml(it.avatar || "/static/image/favicon/android-chrome-192x192.png")}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.name)}</div>
              <div class="nsc-hub-row-sub"><span>${escHtml(it.content || "(无正文)")}</span><span>${escHtml(it.timeText || "")}</span></div>
            </div>
            ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;"></span>` : `<span class="nsc-badge-read">已读</span>`}
          `;
          row.addEventListener("click", () => {
            closeHub();
            switchChannel("pm", false);
            openPmConversation(it);
          });
          body.appendChild(row);
        });
        appendNotificationStatus(body, "pm");
      } else {
        const st = state.sysNoticeList;
        if (st.loading && st.items.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "暂无系统通知";
          body.appendChild(empty);
          appendNotificationStatus(body, "sys-notice");
          return;
        }
        const rawGrouped = typeof groupAndFilterSysNotices === "function"
          ? groupAndFilterSysNotices(st.items, state.sysNoticeFilter)
          : [...st.items];
        const grouped = typeof sortNotificationRows === "function"
          ? sortNotificationRows(rawGrouped, "sys-notice")
          : rawGrouped;
        if (grouped.length === 0) {
          body.innerHTML = `<div class="nsc-empty-state">当前筛选没有通知</div>`;
        }
        grouped.slice(0, 100).forEach((it) => {
          const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
          const actorAvatar = it.actorAvatar || "/avatar/5230.png";
          const actorName = it.actorName || "系统通知";
          const isMergedLikeLeg = Array.isArray(it.mergedKinds) && it.mergedKinds.includes("upvote") && it.mergedKinds.includes("reward");
          const badgesHtml = isMergedLikeLeg
            ? `<span class="nsc-sn-kw-comment" title="点赞">⭐</span><span class="nsc-sn-kw-reward" title="投喂鸡腿">🍗</span>`
            : `<span class="${escHtml(it.tag.cls)}">${escHtml(it.tag.label)}</span>`;
          const actorHtml = it.actorUid
            ? `<span class="nsc-sn-user" data-uid="${escHtml(it.actorUid)}" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`
            : `<span class="nsc-sn-user" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(actorName)}</span>`;
          const safeFirstUrl = it.firstPost
            ? ((typeof safeUrl === "function" ? safeUrl(it.firstPost.url, true) : it.firstPost.url) || "/")
            : "/";
          const safeItHtml = it.html ? (typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(it.html) : escHtml(it.html)) : "";
          const bottomHtml = it.firstPost
            ? `<a class="nsc-sn-post" href="${escHtml(safeFirstUrl)}" data-pid="${escHtml(it.firstPost.postId)}">${escHtml(it.firstPost.title)}</a>${it.floorId ? ` <span style="color:var(--nsc-muted);font-size:11px;">#${escHtml(it.floorId)}</span>` : ""}`
            : `<span class="nsc-sn-text">${escHtml(it.summaryText || "") || safeItHtml}</span>`;

          const card = document.createElement("div");
          card.className = "nsc-sn-card" + (!it.unread ? " is-read" : "");
          card.style.cssText = "flex-direction:row;align-items:flex-start;gap:10px;padding:9px 11px;margin-bottom:6px;";
          card.innerHTML = `
            <img class="nsc-sn-avatar" src="${escHtml(actorAvatar)}" loading="lazy" decoding="async" alt="" style="width:34px;height:34px;border-radius:50%;flex:0 0 34px;object-fit:cover;background:var(--nsc-hover);" />
            <div class="nsc-sn-body" style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
              <div class="nsc-sn-top" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div class="nsc-sn-actor-group" style="flex:1;min-width:0;display:flex;align-items:center;gap:5px;overflow:hidden;white-space:nowrap;">
                  ${actorHtml}
                  ${badgesHtml}
                </div>
                <span class="nsc-sn-time" style="display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;">
                  <span>${escHtml(it.timeText || "")}</span>
                  ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>` : `<span class="nsc-badge-read">已读</span>`}
                </span>
              </div>
              <div class="nsc-sn-bottom" style="font-size:12.5px;line-height:1.4;color:var(--nsc-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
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
              if (it.unread && ids.length) markSysNoticesRead(ids);
              closeHub();
              switchChannel("sys-notice", false);
              openPostInChat({
                postId: pEl.dataset.pid,
                url: pEl.getAttribute("href"),
                title: pEl.textContent.trim(),
                targetFloor: it.floorId ? String(it.floorId) : "",
              });
            });
          });
          card.addEventListener("click", () => {
            if (it.unread && ids.length) markSysNoticesRead(ids);
            if (it.firstPost) {
              closeHub();
              switchChannel("sys-notice", false);
              openPostInChat({
                postId: it.firstPost.postId,
                url: it.firstPost.url,
                title: it.firstPost.title,
                targetFloor: it.floorId ? String(it.floorId) : "",
              });
            }
          });
          body.appendChild(card);
        });
        appendNotificationStatus(body, "sys-notice");
      }
      return;
    }

    if (state.hubTab === "posts" || state.hubTab === "comments" || state.hubTab === "collections") {
      const kind = state.hubTab;
      const st = kind === "comments"
        ? state.hubData.comments
        : kind === "collections"
          ? state.hubData.collections
          : state.hubData.posts;
      if (st.searchQuery === undefined) st.searchQuery = "";
      if (subbar.dataset.nscSubbarKey !== kind || !subbar.querySelector(".nsc-search-input")) {
        subbar.dataset.nscSubbarKey = kind;
        const placeholderText = kind === "collections"
          ? "搜索收藏标题、作者或版块（支持空格多词）..."
          : `搜索标题${kind === "comments" ? "或评论内容" : ""}（支持空格多词）...`;
        subbar.innerHTML = `
          <span id="nsc-hub-subbar-status" style="font-size:12px;color:var(--nsc-muted);"></span>
          <div class="nsc-subbar-search">
            <div class="nsc-search-wrap">
              <input type="text" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="${escHtml(placeholderText)}" />
              <button type="button" class="nsc-search-clear" title="清空搜索">${ICONS.eraser}</button>
            </div>
            <div class="nsc-ns-switch" role="group" aria-label="索引模式">
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-hub-full-btn" ${chromeIconLabel("全量索引")}>${ICONS.layers}</button>
              <button type="button" class="nsc-ns-switch-item nsc-chrome-icon" id="nsc-hub-sync-btn" ${chromeIconLabel("增量同步")}>${ICONS.update}</button>
            </div>
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-hub-ref-btn" title="刷新" aria-label="刷新">${ICONS.refresh}</button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-hub-full-btn");
        const syncBtn = subbar.querySelector("#nsc-hub-sync-btn");
        const refBtn = subbar.querySelector("#nsc-hub-ref-btn");
        inputEl.value = st.searchQuery || "";
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));

        const getHubKindSt = () => (
          kind === "comments"
            ? state.hubData.comments
            : kind === "collections"
              ? state.hubData.collections
              : state.hubData.posts
        );

        let isComposing = false;
        const applyQuery = () => {
          const curSt = getHubKindSt();
          curSt.searchQuery = inputEl.value;
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          renderHubListResults(kind, body, subbar, closeHub, 0);
        };
        inputEl.addEventListener("compositionstart", () => { isComposing = true; });
        inputEl.addEventListener("compositionend", () => {
          isComposing = false;
          applyQuery();
        });
        inputEl.addEventListener("input", () => {
          clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
          if (isComposing) return;
          applyQuery();
        });
        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !isComposing) {
            const curSt = getHubKindSt();
            if (curSt.fullLoading) return;
            e.preventDefault();
            runHubFullIndex(kind, curSt.fullIndexed || curSt.noMore ? "sync" : "full");
          }
        });
        clearBtn.addEventListener("click", () => {
          inputEl.value = "";
          getHubKindSt().searchQuery = "";
          clearBtn.classList.remove("is-visible");
          renderHubListResults(kind, body, subbar, closeHub, 0);
          inputEl.focus();
        });
        fullBtn.addEventListener("click", () => {
          if (fullBtn.getAttribute("aria-disabled") !== "true") runHubFullIndex(kind, "full");
        });
        syncBtn.addEventListener("click", () => {
          if (syncBtn.getAttribute("aria-disabled") !== "true") runHubFullIndex(kind, "sync");
        });
        refBtn.addEventListener("click", () => {
          if (kind === "comments") loadHubComments(true);
          else if (kind === "collections") loadHubCollections(true);
          else loadHubPosts(true);
        });
      }

      const inputEl = subbar.querySelector(".nsc-search-input");
      const clearBtn = subbar.querySelector(".nsc-search-clear");
      if (inputEl && document.activeElement !== inputEl && inputEl.value !== (st.searchQuery || "")) {
        inputEl.value = st.searchQuery || "";
      }
      if (clearBtn && inputEl) {
        clearBtn.classList.toggle("is-visible", Boolean(inputEl.value));
      }
      const fullBtn = subbar.querySelector("#nsc-hub-full-btn");
      const syncBtn = subbar.querySelector("#nsc-hub-sync-btn");
      const isIndexed = Boolean(st.fullIndexed || st.noMore);
      if (fullBtn) {
        fullBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode !== "sync" : !isIndexed);
        setToolbarActionBusy(fullBtn, st.fullLoading && st._indexMode !== "sync", st.fullLoading || st.loading);
      }
      if (syncBtn) {
        syncBtn.classList.toggle("is-active", st.fullLoading ? st._indexMode === "sync" : isIndexed);
        setToolbarActionBusy(syncBtn, st.fullLoading && st._indexMode === "sync", st.fullLoading || st.loading);
      }
      const refBtn = subbar.querySelector("#nsc-hub-ref-btn");
      if (refBtn) {
        refBtn.classList.toggle("is-spinning", Boolean(st.loading));
        refBtn.disabled = Boolean(st.loading);
        refBtn.title = st.loading ? "加载中..." : "刷新";
      }

      renderHubListResults(kind, body, subbar, closeHub, prevScrollTop);
      return;
    }

    if (state.hubTab === "credit") {
      if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
      const st = state.hubData.credit;
      const analyticsEnabled = typeof isPluginEnabled !== "function" || isPluginEnabled("plugins/core-hub-analytics.js");
      const creditSubView = analyticsEnabled ? (state.registry.hubSubViews && state.registry.hubSubViews.credit) : null;
      const isAnalytics = Boolean(creditSubView && state.hubCreditView === "analytics");
      if (!analyticsEnabled && state.hubCreditView === "analytics") state.hubCreditView = "list";

      const leftGroup = document.createElement("div");
      leftGroup.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";
      if (creditSubView) {
        const seg = document.createElement("div");
        seg.className = "nsc-ns-switch";
        [
          { id: "list", label: "明细流水" },
          { id: "analytics", label: "100页深度统计" },
        ].forEach((m) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "nsc-ns-switch-item" + ((isAnalytics ? "analytics" : "list") === m.id ? " is-active" : "");
          b.textContent = m.label;
          b.addEventListener("click", () => {
            state.hubCreditView = m.id;
            renderUserHub();
          });
          seg.appendChild(b);
        });
        leftGroup.appendChild(seg);
      }
      if (!isAnalytics) {
        const infoSpan = document.createElement("span");
        infoSpan.style.cssText = "font-size:11.5px;color:var(--nsc-muted);";
        infoSpan.textContent = `已加载 ${st.items.length} 条（第 ${st.page || 1} 页）`;
        leftGroup.appendChild(infoSpan);
      }
      subbar.appendChild(leftGroup);

      if (isAnalytics) {
        try {
          if (typeof creditSubView.render === "function") creditSubView.render(body, subbar);
          else if (typeof creditSubView === "function") creditSubView(body, subbar);
        } catch (_) {}
        restoreHubScroll();
        return;
      }

      const curCreditStyle = ["minimal", "card", "glass", "neon"].includes(state.uiPresets && state.uiPresets.feedStyle)
        ? state.uiPresets.feedStyle
        : "minimal";
      const curCreditLayout = ["center", "compact", "grid"].includes(state.uiPresets && state.uiPresets.feedLayout)
        ? state.uiPresets.feedLayout
        : "grid";
      const styleOpts = [
        { id: "minimal", label: "极简" },
        { id: "card", label: "卡片" },
        { id: "glass", label: "玻璃" },
        { id: "neon", label: "霓虹" },
      ];
      const layoutOpts = [
        { id: "center", label: "居中" },
        { id: "compact", label: "紧凑" },
        { id: "grid", label: "双栏" },
      ];

      const rightOps = document.createElement("div");
      rightOps.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;";
      const styleSeg = document.createElement("div");
      styleSeg.className = "nsc-ns-switch";
      styleOpts.forEach((p) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curCreditStyle === p.id ? " is-active" : "");
        b.textContent = p.label;
        b.addEventListener("click", () => {
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.feedStyle = p.id;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          renderUserHub();
        });
        styleSeg.appendChild(b);
      });
      const layoutSeg = document.createElement("div");
      layoutSeg.className = "nsc-ns-switch";
      layoutOpts.forEach((l) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curCreditLayout === l.id ? " is-active" : "");
        b.textContent = l.label;
        b.addEventListener("click", () => {
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.feedLayout = l.id;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          renderUserHub();
        });
        layoutSeg.appendChild(b);
      });
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-icon-refresh-btn" + (st.loading ? " is-spinning" : "");
      refBtn.disabled = Boolean(st.loading);
      refBtn.title = "刷新";
      refBtn.setAttribute("aria-label", "刷新");
      refBtn.innerHTML = ICONS.refresh;
      refBtn.addEventListener("click", () => loadHubCredit(true));
      rightOps.appendChild(styleSeg);
      rightOps.appendChild(layoutSeg);
      rightOps.appendChild(refBtn);
      subbar.appendChild(rightOps);

      if (st.loading && st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取鸡腿账簿...</div>`;
        return;
      }
      if (st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">${st.error ? escHtml(st.error) : "暂无鸡腿记录"}</div>`;
        return;
      }
      let gain = 0;
      let spend = 0;
      let latestBal = "--";
      st.items.forEach((row, idx) => {
        const delta = Number(Array.isArray(row) ? row[0] : (row.amount ?? row.change ?? row.delta ?? 0));
        const bal = Array.isArray(row) ? row[1] : (row.balance ?? "--");
        if (idx === 0 && bal !== undefined) latestBal = String(bal);
        if (delta > 0) gain += delta;
        else if (delta < 0) spend += Math.abs(delta);
      });
      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-strip is-feed-kpi";
      kpi.style.cssText = "grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px;";
      kpi.innerHTML = `
        <div class="nsc-hub-kpi-chip"><div class="nsc-hub-kpi-chip-top">${ICONS.leg}<span class="nsc-hub-kpi-chip-lbl">当前余额</span></div><div class="nsc-hub-kpi-chip-val">${escHtml(latestBal)}</div></div>
        <div class="nsc-hub-kpi-chip"><div class="nsc-hub-kpi-chip-top">${ICONS.plus}<span class="nsc-hub-kpi-chip-lbl">已载收入</span></div><div class="nsc-hub-kpi-chip-val" style="color:#16a34a;">+${gain}</div></div>
        <div class="nsc-hub-kpi-chip"><div class="nsc-hub-kpi-chip-top">${ICONS.minus}<span class="nsc-hub-kpi-chip-lbl">已载支出</span></div><div class="nsc-hub-kpi-chip-val" style="color:#ff3b30;">-${spend}</div></div>
      `;
      body.appendChild(kpi);

      const classifyCreditEntry = (reason, delta) => {
        const txt = String(reason || "").trim();
        if (txt.includes("签到")) return { label: "签到收益", toneCls: "is-tone-checkin", tagCls: "is-checkin", peerName: "" };
        if (txt.includes("回帖")) return { label: "回帖奖励", toneCls: "is-tone-reply", tagCls: "is-reply", peerName: "" };
        if (txt.includes("发帖")) return { label: "发帖奖励", toneCls: "is-tone-post", tagCls: "is-post", peerName: "" };
        if (txt.includes("投喂")) {
          if (delta > 0) {
            const m = txt.match(/^被(.+?)投喂(?:鸡腿)?$/);
            return { label: "收到投喂", toneCls: "is-tone-feed-in", tagCls: "is-feed-in", peerName: m ? m[1].trim() : "" };
          }
          const m = txt.match(/投喂(?:给)?(.+?)(?:鸡腿)?$/);
          return { label: "投喂他人", toneCls: "is-tone-feed-out", tagCls: "is-feed-out", peerName: m ? m[1].trim() : "" };
        }
        return { label: delta >= 0 ? "收入" : "支出", toneCls: delta >= 0 ? "is-tone-feed-in" : "is-tone-feed-out", tagCls: "is-neutral", peerName: "" };
      };
      const lookupCachedUid = (name) => {
        if (!name) return "";
        const clean = String(name).trim();
        if (state.currentUser && String(state.currentUser).trim().toLowerCase() === clean.toLowerCase() && state.currentUserId) {
          return String(state.currentUserId);
        }
        return typeof findCachedUidByName === "function" ? findCachedUidByName(clean) : "";
      };

      const feedList = document.createElement("div");
      feedList.className = `nsc-hub-feed-list is-layout-${curCreditLayout}`;
      const pendingCreditNames = new Set();

      st.items.forEach((it) => {
        const delta = Number(Array.isArray(it) ? it[0] : (it.amount ?? it.change ?? it.delta ?? 0));
        const bal = Array.isArray(it) ? it[1] : (it.balance ?? "--");
        const reason = String(Array.isArray(it) ? it[2] : (it.reason ?? it.description ?? "明细")).trim();
        const tm = Array.isArray(it) ? it[3] : (it.created_at || "");
        const meta = classifyCreditEntry(reason, delta);
        const peerName = meta.peerName;
        const resolvedUid = peerName ? lookupCachedUid(peerName) : (uid ? String(uid) : "");
        const displayUser = peerName || state.currentUser || "Seeker";
        if (peerName && !resolvedUid) pendingCreditNames.add(peerName);

        const avHtml = resolvedUid
          ? `<img class="nsc-hub-row-av" src="/avatar/${escHtml(resolvedUid)}.png" loading="lazy" decoding="async" alt="" />`
          : `<span class="nsc-hub-row-av-fb">${escHtml((displayUser || "S").slice(0, 1).toUpperCase())}</span>`;

        const row = document.createElement("div");
        row.className = `nsc-hub-row has-tone ${meta.toneCls}`;
        row.style.marginBottom = "0";
        row.style.cursor = resolvedUid ? "pointer" : "default";
        if (peerName) row.dataset.nscCreditPeer = peerName;
        row.innerHTML = `
          ${avHtml}
          <div class="nsc-hub-row-main">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;">
              <span class="nsc-hub-tone-tag ${meta.tagCls}">${escHtml(meta.label)}</span>
              <span class="nsc-hub-row-title">${escHtml(reason)}</span>
            </div>
            <div class="nsc-hub-row-sub">
              <span>${escHtml(displayUser)}</span>
              <span>余额 ${escHtml(String(bal))}</span>
              ${tm ? `<span>${escHtml(formatChineseTime("", tm, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-hub-delta ${delta >= 0 ? "pos" : "neg"}">${escHtml(delta >= 0 ? `+${delta}` : String(delta))}</span>
        `;
        if (resolvedUid) {
          row.addEventListener("click", () => openUserProfileModal({ uid: resolvedUid, name: displayUser }));
        }
        feedList.appendChild(row);
      });
      body.appendChild(feedList);

      if (pendingCreditNames.size > 0 && typeof resolveUidByUsername === "function") {
        Array.from(pendingCreditNames).slice(0, 12).forEach((pName) => {
          resolveUidByUsername(pName).then((rUid) => {
            if (!rUid || !feedList.isConnected) return;
            feedList.querySelectorAll(`[data-nsc-credit-peer]`).forEach((rowEl) => {
              if (rowEl.dataset.nscCreditPeer !== pName) return;
              const fb = rowEl.querySelector(".nsc-hub-row-av-fb");
              if (fb) {
                const img = document.createElement("img");
                img.className = "nsc-hub-row-av";
                img.src = `/avatar/${encodeURIComponent(rUid)}.png`;
                img.loading = "lazy";
                img.decoding = "async";
                img.alt = pName;
                fb.replaceWith(img);
              }
              rowEl.style.cursor = "pointer";
              rowEl.onclick = () => openUserProfileModal({ uid: rUid, name: pName });
            });
          });
        });
      }
      appendWaterfallFooter(st, loadHubCredit, "账簿明细");
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "stardust") {
      if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
      const st = state.hubData.stardust;
      const analyticsEnabled = typeof isPluginEnabled !== "function" || isPluginEnabled("plugins/core-hub-analytics.js");
      const stardustSubView = analyticsEnabled ? (state.registry.hubSubViews && state.registry.hubSubViews.stardust) : null;
      const isAnalytics = Boolean(stardustSubView && state.hubStardustView === "analytics");
      if (!analyticsEnabled && state.hubStardustView === "analytics") state.hubStardustView = "list";

      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "recv", label: "我收到的" },
        { id: "sent", label: "我送出的" },
      ].forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (!isAnalytics && st.mode === m.id ? " is-active" : "");
        b.textContent = m.label;
        b.addEventListener("click", () => {
          state.hubStardustView = "list";
          loadHubStardust(true, m.id);
        });
        seg.appendChild(b);
      });
      if (stardustSubView) {
        const ab = document.createElement("button");
        ab.type = "button";
        ab.className = "nsc-ns-switch-item" + (isAnalytics ? " is-active" : "");
        ab.textContent = "全量分析";
        ab.addEventListener("click", () => {
          state.hubStardustView = "analytics";
          renderUserHub();
        });
        seg.appendChild(ab);
      }
      subbar.appendChild(seg);

      if (isAnalytics) {
        try {
          if (typeof stardustSubView.render === "function") stardustSubView.render(body, subbar);
          else if (typeof stardustSubView === "function") stardustSubView(body, subbar);
        } catch (_) {}
        restoreHubScroll();
        return;
      }

      const curSdStyle = ["minimal", "card", "glass", "neon"].includes(state.uiPresets && state.uiPresets.feedStyle)
        ? state.uiPresets.feedStyle
        : "minimal";
      const curSdLayout = ["center", "compact", "grid"].includes(state.uiPresets && state.uiPresets.feedLayout)
        ? state.uiPresets.feedLayout
        : "grid";
      const sdRightOps = document.createElement("div");
      sdRightOps.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;";
      const sdStyleSeg = document.createElement("div");
      sdStyleSeg.className = "nsc-ns-switch";
      [
        { id: "minimal", label: "极简" },
        { id: "card", label: "卡片" },
        { id: "glass", label: "玻璃" },
        { id: "neon", label: "霓虹" },
      ].forEach((p) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curSdStyle === p.id ? " is-active" : "");
        b.textContent = p.label;
        b.addEventListener("click", () => {
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.feedStyle = p.id;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          renderUserHub();
        });
        sdStyleSeg.appendChild(b);
      });
      const sdLayoutSeg = document.createElement("div");
      sdLayoutSeg.className = "nsc-ns-switch";
      [
        { id: "center", label: "居中" },
        { id: "compact", label: "紧凑" },
        { id: "grid", label: "双栏" },
      ].forEach((l) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (curSdLayout === l.id ? " is-active" : "");
        b.textContent = l.label;
        b.addEventListener("click", () => {
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.feedLayout = l.id;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          renderUserHub();
        });
        sdLayoutSeg.appendChild(b);
      });
      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-icon-refresh-btn" + (st.loading ? " is-spinning" : "");
      refBtn.disabled = Boolean(st.loading);
      refBtn.title = "刷新";
      refBtn.setAttribute("aria-label", "刷新");
      refBtn.innerHTML = ICONS.refresh;
      refBtn.addEventListener("click", () => loadHubStardust(true));
      sdRightOps.appendChild(sdStyleSeg);
      sdRightOps.appendChild(sdLayoutSeg);
      sdRightOps.appendChild(refBtn);
      subbar.appendChild(sdRightOps);

      if (st.loading && st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取星辰记录...</div>`;
        return;
      }
      if (st.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">${st.error ? escHtml(st.error) : "暂无星辰明细"}</div>`;
        return;
      }

      const feedList = document.createElement("div");
      feedList.className = `nsc-hub-feed-list is-layout-${curSdLayout}`;
      const unresolvedUids = new Set();

      st.items.forEach((it) => {
        const amt = Math.abs(Number(it.amount || it.diff || it.stardust || it.count || 1));
        const isRecv = st.mode === "recv";
        const peerId = String(isRecv ? (it.peer_id || "") : (it.member_id || "")).trim();
        const rawType = String(it.type || "").toLowerCase();
        const refId = parseInt(it.ref_id || it.refId || 0, 10);
        const isUpvote = refId === 10 || rawType.includes("upvote") || rawType.includes("like") || Boolean(it.comment_id);
        const cachedPeer = peerId && state.userCache ? state.userCache[peerId] : null;
        const resolvedName = (isRecv ? it.peer_name : it.member_name) || (cachedPeer && cachedPeer.name && cachedPeer.name !== "Seeker" ? cachedPeer.name : "");
        if (peerId && !resolvedName) unresolvedUids.add(peerId);

        const displayName = resolvedName || (peerId ? `用户 #${peerId}` : "系统");
        const typeMeta = isUpvote
          ? (isRecv
            ? { label: "收到点赞", toneCls: "is-tone-upvote-in", tagCls: "is-upvote-in" }
            : { label: "送出点赞", toneCls: "is-tone-upvote-out", tagCls: "is-upvote-out" })
          : (isRecv
            ? { label: "收到转账", toneCls: "is-tone-transfer-in", tagCls: "is-transfer-in" }
            : { label: "送出转账", toneCls: "is-tone-transfer-out", tagCls: "is-transfer-out" });

        const avHtml = peerId
          ? `<img class="nsc-hub-row-av" src="/avatar/${escHtml(peerId)}.png" loading="lazy" decoding="async" alt="" />`
          : `<span class="nsc-hub-row-av-fb">★</span>`;
        const memo = String(it.memo || it.description || it.reason || it.note || "").trim();

        const row = document.createElement("div");
        row.className = `nsc-hub-row has-tone ${typeMeta.toneCls}`;
        row.style.marginBottom = "0";
        row.innerHTML = `
          ${avHtml}
          <div class="nsc-hub-row-main">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;">
              <span class="nsc-hub-tone-tag ${typeMeta.tagCls}">${escHtml(typeMeta.label)}</span>
              <span class="nsc-hub-row-title" ${peerId ? `data-nsc-sd-list-uid="${escHtml(peerId)}"` : ""}>${escHtml(displayName)}</span>
            </div>
            <div class="nsc-hub-row-sub">
              ${peerId ? `<span>UID:${escHtml(peerId)}</span>` : ""}
              ${it.post_id ? `<span>帖子 #${escHtml(String(it.post_id))}</span>` : ""}
              ${memo ? `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px;">${escHtml(memo)}</span>` : ""}
              ${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}
            </div>
          </div>
          <span class="nsc-hub-delta ${isRecv ? "pos" : "neg"}">${isRecv ? `+${amt}` : `-${amt}`}</span>
        `;
        const avEl = row.querySelector(".nsc-hub-row-av");
        if (avEl && peerId) {
          avEl.addEventListener("click", (e) => {
            e.stopPropagation();
            const curName = (state.userCache[peerId] && state.userCache[peerId].name) || displayName;
            openUserProfileModal({ uid: peerId, name: curName });
          });
        }
        row.addEventListener("click", () => {
          if (it.post_id) {
            closeHub();
            openPostInChat({ postId: String(it.post_id), url: `/post-${it.post_id}-1`, title: `帖子 #${it.post_id}` });
          } else if (peerId) {
            const curName = (state.userCache[peerId] && state.userCache[peerId].name) || displayName;
            openUserProfileModal({ uid: peerId, name: curName });
          }
        });
        feedList.appendChild(row);
      });
      body.appendChild(feedList);

      if (unresolvedUids.size > 0) {
        Array.from(unresolvedUids).slice(0, 15).forEach((pUid) => {
          fetchUserProfile(pUid).then((info) => {
            if (!info || !info.name || info.name === "Seeker" || !feedList.isConnected) return;
            feedList.querySelectorAll(`[data-nsc-sd-list-uid="${CSS.escape(pUid)}"]`).forEach((el) => {
              el.textContent = info.name;
            });
          });
        });
      }
      appendWaterfallFooter(st, loadHubStardust, "星辰记录");
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "fans") {
      const subMode = state._hubFansMode || "fans";
      const store = subMode === "follow" ? state.followData : state.fansData;
      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      [
        { id: "fans", label: "粉丝", cnt: state.fansData.items.length },
        { id: "follow", label: "关注", cnt: state.followData.items.length },
      ].forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (subMode === m.id ? " is-active" : "");
        b.innerHTML = `${m.label}<span style="margin-left:3px;font-size:10.5px;opacity:0.68;font-weight:500;">${m.cnt}</span>`;
        b.addEventListener("click", () => {
          state._hubFansMode = m.id;
          const tStore = m.id === "follow" ? state.followData : state.fansData;
          if (!tStore.loaded && !tStore.loading) fetchFansOrFollow(m.id).then(() => renderUserHubIfOpen());
          renderUserHub();
        });
        seg.appendChild(b);
      });

      const ops = document.createElement("div");
      ops.style.cssText = "display:flex;align-items:center;gap:6px;";

      const opSwitch = document.createElement("div");
      opSwitch.className = "nsc-ns-switch";
      opSwitch.setAttribute("role", "group");
      opSwitch.setAttribute("aria-label", "粉丝排序与批量查询");

      const sortBtn = document.createElement("button");
      sortBtn.type = "button";
      sortBtn.className = "nsc-ns-switch-item" + (state._hubFansSortByActive ? " is-active" : "");
      sortBtn.title = "按最后发言时间排序";
      sortBtn.textContent = "排序";
      sortBtn.addEventListener("click", () => {
        state._hubFansSortByActive = !state._hubFansSortByActive;
        renderUserHub();
      });

      const batchBtn = document.createElement("button");
      batchBtn.type = "button";
      batchBtn.className = "nsc-ns-switch-item" + (state.batchQuery.running ? " is-active" : "");
      batchBtn.title = state.batchQuery.running
        ? "点击停止批量查询"
        : `一键查询当前列表最后发言时间（${formatBatchDelayLabel(getBatchQueryDelayMs())}）`;
      batchBtn.textContent = state.batchQuery.running ? `${state.batchQuery.done}/${state.batchQuery.total}` : "查询";
      batchBtn.addEventListener("click", () => runBatchLastSpeakQuery(store.items));

      opSwitch.appendChild(sortBtn);
      opSwitch.appendChild(batchBtn);

      const rateBtn = createBatchRateControlBtn(() => renderUserHub());

      const refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "nsc-icon-refresh-btn" + (store.loading ? " is-spinning" : "");
      refBtn.style.cssText = "width:26px;height:26px;flex:0 0 26px;";
      refBtn.disabled = Boolean(store.loading);
      refBtn.title = "刷新";
      refBtn.setAttribute("aria-label", "刷新");
      refBtn.innerHTML = ICONS.refresh;
      refBtn.addEventListener("click", () => fetchFansOrFollow(subMode).then(() => renderUserHubIfOpen()));

      ops.appendChild(opSwitch);
      ops.appendChild(rateBtn);
      ops.appendChild(refBtn);
      subbar.appendChild(seg);
      subbar.appendChild(ops);

      if (store.loading && store.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">正在同步列表...</div>`;
        return;
      }
      if (store.items.length === 0) {
        body.innerHTML = `<div class="nsc-empty-state">暂无记录</div>`;
        return;
      }
      let items = [...store.items];
      if (state._hubFansSortByActive) {
        items.sort((a, b) => {
          const ta = (a.uid && state.lastSpeakCache[a.uid] && state.lastSpeakCache[a.uid].timestampMs) || 0;
          const tb = (b.uid && state.lastSpeakCache[b.uid] && state.lastSpeakCache[b.uid].timestampMs) || 0;
          return tb - ta;
        });
      }
      const grid = document.createElement("div");
      grid.className = "nsc-hub-fan-grid";
      items.forEach((u) => {
        const cachedSpeak = u.uid ? state.lastSpeakCache[u.uid] : null;
        const card = document.createElement("div");
        card.className = "nsc-hub-row";
        card.style.marginBottom = "0";
        card.style.flexDirection = "column";
        card.style.alignItems = "stretch";
        card.style.gap = "6px";
        const avatarSrc = u.avatar || (u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png");
        card.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <img src="${escHtml(avatarSrc)}" loading="lazy" decoding="async" style="width:36px;height:36px;border-radius:50%;object-fit:cover;flex:0 0 36px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(u.name)}</div>
              <div class="nsc-hub-row-sub">${cachedSpeak ? `发言: ${escHtml(cachedSpeak.timeStr)}` : `UID: ${escHtml(u.uid)}`}</div>
            </div>
            <button type="button" class="nsc-eye-btn" title="查询最后发言时间">${ICONS.eye}</button>
            <button type="button" class="nsc-icon-btn nsc-fan-pm" title="发私信">${ICONS.pm}</button>
          </div>
          ${cachedSpeak && cachedSpeak.title ? `<div class="nsc-last-speak-box" style="margin-left:0;" title="打开帖子"><div class="nsc-last-speak-title">${escHtml(cachedSpeak.title)}</div></div>` : ""}
        `;
        const eyeBtn = card.querySelector(".nsc-eye-btn");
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
              renderUserHubIfOpen();
            }
          }
        });
        card.querySelector(".nsc-fan-pm").addEventListener("click", (e) => {
          e.stopPropagation();
          closeHub();
          switchChannel("pm", false);
          openPmConversation(u);
        });
        const speakBox = card.querySelector(".nsc-last-speak-box");
        if (speakBox && cachedSpeak && cachedSpeak.postUrl) {
          speakBox.addEventListener("click", (e) => {
            e.stopPropagation();
            closeHub();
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
        card.addEventListener("click", () => openUserProfileModal(u));
        grid.appendChild(card);
      });
      body.appendChild(grid);
      return;
    }

    if (state.hubTab === "attendance") {
      const st = state.hubData.board;
      const res = state.hubData.checkinResult;
      const todayStr = getBeijingDateStr();
      const signedToday = state.autoCheckinDate === todayStr || (state.checkinToday && state.checkinToday.date === todayStr);
      const todayGain =
        state.checkinToday && state.checkinToday.date === todayStr && state.checkinToday.gain !== null
          ? state.checkinToday.gain
          : (res && res.gain !== undefined ? Number(res.gain) : null);
      const todayCurrent =
        state.checkinToday && state.checkinToday.date === todayStr && state.checkinToday.current !== null
          ? state.checkinToday.current
          : (res && res.current !== undefined ? Number(res.current) : null);
      const isLoadingCk = Boolean(state.hubData.checkinLoading);
      const subText = signedToday
        ? `今日已签到${todayGain !== null ? ` · +${todayGain} 鸡腿` : ""}${todayCurrent !== null ? ` · 当前余额 ${todayCurrent} 鸡腿` : ""}`
        : (res && !res.ok ? `${res.mode}：${res.message}` : "点击右侧按钮立即签到");
      const subColor = signedToday ? "var(--nsc-green)" : (res && !res.ok ? "#ff9f0a" : "var(--nsc-muted)");
      const curBoardLayout = ["center", "compact", "grid"].includes(state.uiPresets && state.uiPresets.boardLayout)
        ? state.uiPresets.boardLayout
        : "center";
      const boardLayouts = [
        { id: "center", label: "居中" },
        { id: "compact", label: "紧凑" },
        { id: "grid", label: "双栏" },
      ];
      const ckCard = document.createElement("div");
      ckCard.className = "nsc-checkin-card";
      ckCard.style.cssText = "max-width:660px;margin:0 auto 12px;";
      ckCard.innerHTML = `
        <div style="min-width:0;">
          <div style="font-size:13.5px;font-weight:700;color:var(--nsc-text);">每日签到</div>
          <div style="font-size:11.5px;color:${subColor};margin-top:3px;">${escHtml(subText)}</div>
        </div>
        <div class="nsc-checkin-actions">
          ${signedToday
            ? `<button type="button" class="nsc-checkin-btn" disabled>今日已签到</button>`
            : `<button type="button" class="nsc-checkin-btn primary ${isLoadingCk ? "is-loading" : ""}" id="nsc-ck-fixed" ${isLoadingCk ? "disabled" : ""}>固定 +5</button>
               <button type="button" class="nsc-checkin-btn ${isLoadingCk ? "is-loading" : ""}" id="nsc-ck-random" ${isLoadingCk ? "disabled" : ""}>试试手气</button>`}
        </div>
        <div class="nsc-checkin-auto-row">
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="nsc-switch ${state.autoCheckin ? "is-on" : ""}" id="nsc-auto-ck-toggle" aria-pressed="${state.autoCheckin ? "true" : "false"}" title="开启后每日首次访问自动执行签到"><span class="nsc-switch-knob"></span></button>
            <span style="font-weight:600;">自动签到</span>
            <span style="font-size:11px;color:var(--nsc-muted);">每日首次访问</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="nsc-ns-switch" id="nsc-board-layout-switch" role="group" aria-label="排行榜布局">
              ${boardLayouts.map((l) => `<button type="button" class="nsc-ns-switch-item ${curBoardLayout === l.id ? "is-active" : ""}" data-boardlayout="${l.id}">${l.label}</button>`).join("")}
            </div>
            <button type="button" class="nsc-icon-refresh-btn${st.loading ? " is-spinning" : ""}" id="nsc-board-ref-btn" title="刷新" aria-label="刷新" ${st.loading ? "disabled" : ""}>${ICONS.refresh}</button>
            <div class="nsc-ns-switch nsc-checkin-auto-seg ${state.autoCheckin ? "" : "is-dim"}" id="nsc-auto-ck-mode">
              <button type="button" class="nsc-ns-switch-item ${state.autoCheckinMode !== "random" ? "is-active" : ""}" data-ckmode="fixed">固定 +5</button>
              <button type="button" class="nsc-ns-switch-item ${state.autoCheckinMode === "random" ? "is-active" : ""}" data-ckmode="random">拼手气</button>
            </div>
          </div>
        </div>
      `;
      ckCard.querySelector("#nsc-ck-fixed")?.addEventListener("click", () => performAttendance(false));
      ckCard.querySelector("#nsc-ck-random")?.addEventListener("click", () => performAttendance(true));
      ckCard.querySelector("#nsc-board-ref-btn")?.addEventListener("click", () => loadHubAttendanceBoard(true));
      ckCard.querySelector("#nsc-auto-ck-toggle").addEventListener("click", () => {
        state.autoCheckin = !state.autoCheckin;
        safeSetLs(LS.AUTO_CHECKIN, state.autoCheckin ? "1" : "0");
        renderUserHub();
        if (state.autoCheckin) maybeRunAutoCheckin();
      });
      ckCard.querySelectorAll("[data-ckmode]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextMode = b.dataset.ckmode === "random" ? "random" : "fixed";
          if (state.autoCheckinMode === nextMode) return;
          state.autoCheckinMode = nextMode;
          safeSetLs(LS.AUTO_CHECKIN_MODE, state.autoCheckinMode);
          renderUserHub();
        });
      });
      body.appendChild(ckCard);

      const boardWrap = document.createElement("div");
      boardWrap.className = `nsc-board-list is-layout-${curBoardLayout}`;
      body.appendChild(boardWrap);

      ckCard.querySelectorAll("#nsc-board-layout-switch [data-boardlayout]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextLayout = b.dataset.boardlayout || "center";
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.boardLayout = nextLayout;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          ckCard.querySelectorAll("#nsc-board-layout-switch [data-boardlayout]").forEach((btn) => {
            btn.classList.toggle("is-active", btn === b);
          });
          boardWrap.classList.remove("is-layout-center", "is-layout-compact", "is-layout-grid");
          boardWrap.classList.add(`is-layout-${nextLayout}`);
        });
      });

      if (st.loading && st.items.length === 0) {
        const tip = document.createElement("div");
        tip.className = "nsc-empty-state";
        tip.textContent = "正在加载今日签到排行榜...";
        boardWrap.appendChild(tip);
        return;
      }
      if (st.items.length === 0) {
        const tip = document.createElement("div");
        tip.className = "nsc-empty-state";
        tip.textContent = st.error ? `加载失败: ${st.error}` : "暂无今日签到排行数据";
        boardWrap.appendChild(tip);
        return;
      }
      st.items.forEach((it, idx) => {
        const rank = idx + 1;
        const rankCls = rank === 1 ? "rank1" : rank === 2 ? "rank2" : rank === 3 ? "rank3" : "";
        const uidStr = String(it.member_id || "");
        const row = document.createElement("div");
        row.className = "nsc-hub-row";
        row.style.marginBottom = "0";
        row.innerHTML = `
          <span class="nsc-board-rank ${rankCls}">${rank}</span>
          <img src="${uidStr ? `/avatar/${escHtml(uidStr)}.png` : "/static/image/favicon/android-chrome-192x192.png"}" loading="lazy" decoding="async" style="width:30px;height:30px;border-radius:7px;object-fit:cover;flex:0 0 30px;" />
          <div class="nsc-hub-row-main">
            <div class="nsc-hub-row-title">${escHtml(it.member_name || `用户 #${uidStr}`)}</div>
            <div class="nsc-hub-row-sub">${it.created_at ? `<span>${escHtml(formatChineseTime("", it.created_at, ""))}</span>` : ""}</div>
          </div>
          <span class="nsc-board-gain ${rankCls}">${Number(it.gain) || 0}</span>
        `;
        row.addEventListener("click", () => {
          if (uidStr) openUserProfileModal({ uid: uidStr, name: it.member_name || `用户 #${uidStr}` });
        });
        boardWrap.appendChild(row);
      });
      const boardWf = document.createElement("div");
      boardWf.style.cssText = "text-align:center;font-size:11px;color:var(--nsc-muted);padding:10px 4px;";
      boardWf.textContent = st.noMore ? "已加载全部排行榜" : st.loading ? "正在瀑布流加载更多..." : "下滑自动加载更多排行榜";
      boardWrap.appendChild(boardWf);
      restoreHubScroll();
      return;
    }

    if (state.hubTab === "setting" || state.hubTab === "lucky" || state.hubTab === "invite") {
      const titleMap = {
        setting: "账号设置（已套用 macOS 主题，含签名/README/安全/偏好）",
        lucky: "幸运抽奖（已套用 macOS 主题）",
        invite: "邀请好友与邀请码（已套用 macOS 主题）",
      };
      subbar.innerHTML = `<span style="font-size:12px;color:var(--nsc-muted);">${titleMap[state.hubTab]}</span>`;
      const reloadBtn = document.createElement("button");
      reloadBtn.type = "button";
      reloadBtn.className = "nsc-mini-btn";
      reloadBtn.textContent = "重新加载";
      reloadBtn.addEventListener("click", () => mountHubThemedIframe(body, nativeHrefMap[state.hubTab]));
      subbar.appendChild(reloadBtn);
      mountHubThemedIframe(body, nativeHrefMap[state.hubTab]);
      return;
    }

    if (state.hubTab === "progress") {
      if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
      const st = state.hubData.progress;
      if (st.loading && !st.data) {
        body.innerHTML = `<div class="nsc-empty-state">正在读取账号进度...</div>`;
        return;
      }
      if (!st.data && st.error) {
        body.innerHTML = `<div class="nsc-empty-state" style="color:#ff3b30;">读取账号进度失败：${escHtml(st.error)}</div>`;
        return;
      }
      const info = (st.data && st.data.info) || {};
      const quotaBars = st.data?.bars || [];

      const lvNum = typeof getLevelTierNumber === "function" ? getLevelTierNumber(info.level) : 0;
      const kpis = [
        { lbl: "当前等级", valHtml: `<span class="nsc-lv-pill"${lvNum > 0 ? ` data-lv="${lvNum}"` : ""} style="font-size:12.5px;padding:2px 9px;">${escHtml(info.level || "--")}</span>`, icon: ICONS.award },
        { lbl: "加入天数", val: info.days || "--", icon: ICONS.history },
        { lbl: "鸡腿余额", val: info.legs || "--", icon: ICONS.leg },
        { lbl: "星辰余额", val: info.stars || "--", icon: ICONS.stardust },
        { lbl: "主题帖", val: info.posts || "--", icon: ICONS.edit },
        { lbl: "评论数", val: info.comments || "--", icon: ICONS.reply },
        { lbl: "粉丝数", val: info.fans || "--", icon: ICONS.carpool },
      ];

      const barsHtml = quotaBars.map((bar) => {
        const m = Number(bar.max) || 0;
        const u = Number(bar.used) || 0;
        const rightText = m > 0 ? `${bar.used === null ? "—" : u} / ${m}` : (bar.text || `${u}`);
        const hasSubLabels = Boolean(bar.leftLabel || bar.rightLabel);
        return `
          <div class="nsc-lv-progress-item">
            <div class="nsc-lv-progress-top">
              <span>${escHtml(bar.label)}</span>
              <span${bar.used === null ? ` aria-label="当前值未知，上限 ${m}"` : ""}>${escHtml(rightText)}</span>
            </div>
            ${buildSegmentedCellsHtml(u, m, bar.displayCells)}
            ${hasSubLabels ? `
              <div class="nsc-lv-progress-sub">
                <span>${escHtml(bar.leftLabel || "")}</span>
                <span>${escHtml(bar.rightLabel || "")}</span>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      const curLvStyle = (state.uiPresets && state.uiPresets.levelStyle) || "card";
      const curBarMode = (state.uiPresets && state.uiPresets.levelCustom && state.uiPresets.levelCustom.barStyle) || "solid";
      const lvPresets = [
        { id: "minimal", label: "极简" },
        { id: "card", label: "卡片" },
        { id: "glass", label: "玻璃" },
        { id: "neon", label: "霓虹" },
      ];

      body.innerHTML = `
        <div class="nsc-progress-card">
          <div class="nsc-progress-head" style="flex-wrap:wrap;">
            <span style="font-size:13.5px;font-weight:700;color:var(--nsc-text);">账号等级与每日互动额度</span>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <div class="nsc-ns-switch" id="nsc-progress-bar-switch" role="group" aria-label="格子配色">
                <button type="button" class="nsc-ns-switch-item${curBarMode !== "gradient" ? " is-active" : ""}" data-lvbar="solid">纯色</button>
                <button type="button" class="nsc-ns-switch-item${curBarMode === "gradient" ? " is-active" : ""}" data-lvbar="gradient">渐变</button>
              </div>
              <div class="nsc-ns-switch" id="nsc-progress-style-switch" role="group" aria-label="等级卡片风格">
                ${lvPresets.map((p) => `<button type="button" class="nsc-ns-switch-item${curLvStyle === p.id ? " is-active" : ""}" data-lvstyle="${p.id}">${p.label}</button>`).join("")}
              </div>
              <button type="button" class="nsc-icon-refresh-btn${st.loading ? " is-spinning" : ""}" id="nsc-progress-ref-btn" title="刷新" aria-label="刷新" ${st.loading ? "disabled" : ""}>${ICONS.refresh}</button>
            </div>
          </div>
          <div class="nsc-hub-kpi-strip">
            ${kpis.map((k) => `
              <div class="nsc-hub-kpi-chip">
                <div class="nsc-hub-kpi-chip-top">${k.icon}<span class="nsc-hub-kpi-chip-lbl">${escHtml(k.lbl)}</span></div>
                <div class="nsc-hub-kpi-chip-val">${k.valHtml || escHtml(k.val)}</div>
              </div>
            `).join("")}
          </div>
          ${barsHtml ? `<div class="nsc-lv-progress-list">${barsHtml}</div>` : ""}
        </div>
      `;
      body.querySelectorAll("#nsc-progress-bar-switch [data-lvbar]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextBar = btn.dataset.lvbar === "gradient" ? "gradient" : "solid";
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          if (!state.uiPresets.levelCustom || typeof state.uiPresets.levelCustom !== "object") state.uiPresets.levelCustom = {};
          state.uiPresets.levelCustom.barStyle = nextBar;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          body.querySelectorAll("#nsc-progress-bar-switch [data-lvbar]").forEach((b) => {
            b.classList.toggle("is-active", b === btn);
          });
        });
      });
      body.querySelectorAll("#nsc-progress-style-switch [data-lvstyle]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextStyle = btn.dataset.lvstyle || "card";
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.levelStyle = nextStyle;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          body.querySelectorAll("#nsc-progress-style-switch [data-lvstyle]").forEach((b) => {
            b.classList.toggle("is-active", b === btn);
          });
        });
      });
      body.querySelector("#nsc-progress-ref-btn")?.addEventListener("click", () => loadHubProgress(true));
      return;
    }

    if (customHubTab) {
      try {
        if (typeof customHubTab.renderSubbar === "function") customHubTab.renderSubbar(subbar, body);
      } catch (_) {}
      try {
        if (typeof customHubTab.renderBody === "function") customHubTab.renderBody(body, subbar);
      } catch (_) {}
      restoreHubScroll();
    }
  }

  function closeUserHubModal() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) return;
    bd.classList.remove("is-open");
    cleanupHubIframes(bd);
  }

  function openUserHubModal(tab = "notif") {
    let bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-hub-backdrop";
      bd.innerHTML = `<div class="nsc-hub-modal" role="dialog" aria-label="个人中心"></div>`;
      if (typeof bindBackdropSafeClose === "function") {
        bindBackdropSafeClose(bd, closeUserHubModal);
      } else {
        bd.addEventListener("click", (e) => {
          if (e.target === bd) closeUserHubModal();
        });
      }
      document.body.appendChild(bd);
    }
    state.hubTab = tab;
    bd.classList.add("is-open");

    if (tab === "notif") {
      if ((Number(state.unreadCounts.reply) || 0) > 0) state.hubNotifSub = "reply-me";
      else if ((Number(state.unreadCounts.atMe) || 0) > 0) state.hubNotifSub = "at-me";
      else if ((Number(state.unreadCounts.message) || 0) > 0) state.hubNotifSub = "pm";
      else if ((Number(state.unreadCounts.sysNotice) || 0) > 0) state.hubNotifSub = "sys-notice";
      if (typeof fetchUnreadCounts === "function") fetchUnreadCounts();
      if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
        if (typeof fetchNotifications === "function") fetchNotifications(state.hubNotifSub);
      } else if (state.hubNotifSub === "pm") {
        if (typeof fetchPmList === "function") fetchPmList();
      } else if (state.hubNotifSub === "sys-notice") {
        if (typeof fetchSysNotices === "function") fetchSysNotices(false);
      }
      if (state.hubNotifSub !== "reply-me" && !state.notifData["reply-me"].loaded && typeof fetchNotifications === "function") fetchNotifications("reply-me");
      if (state.hubNotifSub !== "at-me" && !state.notifData["at-me"].loaded && typeof fetchNotifications === "function") fetchNotifications("at-me");
      if (state.hubNotifSub !== "pm" && !state.pmList.loaded && typeof fetchPmList === "function") fetchPmList();
      if (state.hubNotifSub !== "sys-notice" && !state.sysNoticeList.loaded && typeof fetchSysNotices === "function") fetchSysNotices(false);
    } else if (tab === "posts" || tab === "comments" || tab === "collections") {
      ensureHubContentLoaded(tab);
    } else if (tab === "credit" && state.hubData.credit.items.length === 0) {
      loadHubCredit(true);
    } else if (tab === "stardust" && state.hubData.stardust.items.length === 0) {
      loadHubStardust(true);
    } else if (tab === "fans") {
      if (!state.fansData.loaded && !state.fansData.loading) fetchFansOrFollow("fans").then(() => renderUserHubIfOpen());
      if (!state.followData.loaded && !state.followData.loading) fetchFansOrFollow("follow").then(() => renderUserHubIfOpen());
    } else if (tab === "attendance") {
      if (state.hubData.board.items.length === 0) loadHubAttendanceBoard(true);
      syncTodayCheckinGainIfNeeded();
    } else if (tab === "progress") {
      loadHubProgress(false);
    } else {
      try {
        const customTab = (state.registry.hubTabs || []).find((t) => t.id === tab);
        if (customTab && typeof customTab.onOpen === "function") customTab.onOpen();
      } catch (_) {}
    }

    renderUserHub();
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("profile-right", () => {
      _profileAuthGen++;
      _spaceTimeGeneration++;
      if (_stardustGuard) _stardustGuard.abort();
      if (_progressGuard) _progressGuard.abort();
      if (state.batchQuery) {
        state.batchQuery.stopRequested = true;
        state.batchQuery.running = false;
      }
      _firstCommentController?.abort();
      _firstCommentController = null;
      _firstCommentReads.clear();
      _firstCommentPages.clear();
      for (const job of _spaceTimePending.values()) { job.controller?.abort(); finishSpaceTime(job, null); }
      for (const body of _spaceTimeScopes.keys()) clearSpaceTimeScope(body);
      if (_spaceTimeTimer !== null) clearTimeout(_spaceTimeTimer);
      _spaceTimeTimer = null;
      _spaceTimeNext = 0;
      _spaceTimeCooldownUntil = 0;
      _spaceTimePages.clear();
      if (_fansGuards.fans) _fansGuards.fans.abort();
      if (_fansGuards.follow) _fansGuards.follow.abort();
      closeUserHubModal();
      closeBatchRatePopover();
      closeUserProfileModal();
      _nativeFollowController = null;
      state.followData = { items: [], loading: false, loaded: false, error: null, sortByActive: false };
      state.fansData = { items: [], loading: false, loaded: false, error: null, sortByActive: false };
      state._autoCheckinAttempted = false;
      state.autoCheckinDate = "";
      state.checkinToday = { date: "", gain: null, current: null, mode: "" };
      safeRemoveLs(LS.CHECKIN_TODAY);
      state.hubData = {
        posts: { items: [], page: 0, loading: false, noMore: false, error: null },
        comments: { items: [], page: 0, loading: false, noMore: false, error: null },
        collections: { items: [], page: 0, loading: false, noMore: false, error: null },
        credit: { items: [], page: 0, loading: false, noMore: false, error: null },
        stardust: { items: [], cursor: null, mode: "recv", loading: false, noMore: false, error: null },
        progress: { data: null, loading: false, error: null },
        board: { items: [], page: 0, loading: false, noMore: false, error: null },
        checkinResult: null,
        checkinLoading: false,
      };
      if (typeof _userSpaceCache !== "undefined" && _userSpaceCache && typeof _userSpaceCache.clear === "function") {
        _userSpaceCache.clear();
      }
      renderRightBody();
      renderUserHubIfOpen();
    });
  }
  if (typeof registerAuthLoginHook === "function") {
    registerAuthLoginHook("profile-right", () => {
      state._autoCheckinAttempted = false;
      maybeRunAutoCheckin();
      renderRightBody();
    });
  }
