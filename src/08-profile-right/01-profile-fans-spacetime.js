  const _profileInFlight = new Map();
  const _profileForceInFlight = new Map();
  let _profileAuthGen = 0;

  async function fetchUserProfile(uid, nameFallback, { forceRefresh = false, allowHtmlFallback = true } = {}) {
    let uidKey = uid ? String(uid).trim() : "";
    if (!uidKey && nameFallback && nameFallback !== "Seeker" && typeof resolveUidByUsername === "function") {
      uidKey = String(await resolveUidByUsername(nameFallback, { allowHtmlFallback }).catch(() => "") || "").trim();
    }
    const cached = (uidKey && isSafeDictKey(uidKey) && Object.prototype.hasOwnProperty.call(state.userCache, uidKey))
      ? state.userCache[uidKey]
      : null;
    const isCompleteCache = Boolean(
      cached &&
      cached.v >= 2 &&
      cached.posts !== undefined &&
      cached.comments !== undefined &&
      cached.fans !== undefined
    );
    if (!forceRefresh && isCompleteCache && Date.now() - cached.ts < 12 * 3600000) {
      return cached;
    }
    const flightMap = forceRefresh ? _profileForceInFlight : _profileInFlight;
    if (uidKey && flightMap.has(uidKey)) {
      return flightMap.get(uidKey);
    }
    const info = {
      v: 2,
      uid: uidKey || "",
      name: (cached && cached.name) || nameFallback || "Seeker",
      avatar: (cached && cached.avatar) || (uidKey ? `/avatar/${uidKey}.png` : ""),
      level: (cached && cached.level) || "--",
      days: (cached && cached.days) || "--",
      legs: (cached && cached.legs) || "--",
      stars: (cached && cached.stars) || "--",
      posts: (cached && cached.posts) || "--",
      comments: (cached && cached.comments) || "--",
      fans: (cached && cached.fans) || "--",
      bio: (cached && cached.bio) || "",
      signature: (cached && cached.signature) || "",
      readme: (cached && cached.readme) || "",
      ts: Date.now(),
    };
    if (!uidKey) return info;

    const reqPromise = (async () => {
      try {
        const resp = await fetchWithTimeout(`/api/account/getInfo/${encodeURIComponent(uidKey)}?readme=1`, {
          credentials: "include",
          cache: "no-store",
          timeoutMs: 12000,
        });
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
              const cMs = typeof parseFlexibleDate === "function" ? parseFlexibleDate(d.created_at) : 0;
              if (cMs > 0) {
                const days = Math.max(1, Math.floor((Date.now() - cMs) / 86400000));
                info.days = `${days}天`;
              }
            }
            info.ts = Date.now();
            if (isSafeDictKey(uidKey)) {
              state.userCache[uidKey] = info;
              pruneTimedCache(state.userCache, 400, 300);
              scheduleSaveJson(LS.USER_CACHE, state.userCache);
            }
            return info;
          }
        }
      } catch (_) {}
      return info;
    })().finally(() => {
      flightMap.delete(uidKey);
    });

    flightMap.set(uidKey, reqPromise);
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

  const _spaceTimeIdbTimers = new Map();

  function scheduleSaveSpaceTimesToIdb(uid, kind, st) {
    if (!uid || !kind || !st || typeof saveContentIndexToIdb !== "function") return;
    const key = `${uid}:${kind}`;
    const prev = _spaceTimeIdbTimers.get(key);
    if (prev) clearTimeout(prev);
    _spaceTimeIdbTimers.set(key, setTimeout(() => {
      _spaceTimeIdbTimers.delete(key);
      saveContentIndexToIdb(uid, kind, st);
    }, 600));
  }

  function fillSpaceTime(row, value, meta = null) {
    if (!row || !value) return;
    const el = row.querySelector(".nsc-space-content-time");
    if (el) {
      el.textContent = value.timestampMs ? formatRelativeFromMs(value.timestampMs) : value.text;
      el.title = spaceTimeTitle(value);
    }
    const it = row._spaceItem;
    if (it && (value.timestampMs > 0 || value.text)) {
      let changed = false;
      if (value.timestampMs > 0 && !it.timestampMs) {
        it.timestampMs = value.timestampMs;
        changed = true;
      }
      if (value.text && !it.timeText) {
        it.timeText = value.text;
        changed = true;
      }
      if (changed && meta && meta.st && meta.uid && meta.kind) {
        meta.st._timesDirty = true;
        scheduleSaveSpaceTimesToIdb(meta.uid, meta.kind, meta.st);
      }
    }
  }

  function clearSpaceTimeScope(body, { prune = true } = {}) {
    const scope = _spaceTimeScopes.get(body);
    if (!scope) return;
    if (scope._graceTimer) {
      clearTimeout(scope._graceTimer);
      scope._graceTimer = 0;
    }
    scope._grace = false;
    scope.observer.disconnect();
    scope.closeObserver?.disconnect();
    scope.visible.clear();
    _spaceTimeScopes.delete(body);
    if (prune) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    }
  }

  function observeSpaceTimes(body, meta = null) {
    if (typeof IntersectionObserver !== "function") return;
    const backdrop = body.closest("#nsc-space-backdrop, #nsc-hub-backdrop");
    const visible = new Set();
    const scope = { visible, meta, _grace: true, _graceTimer: 0 };
    const live = row => _spaceTimeScopes.get(body) === scope && visible.has(row) && body.contains(row) && (!backdrop || backdrop.classList.contains("is-open"));
    scope.observer = new IntersectionObserver(entries => {
      if (scope._grace) {
        scope._grace = false;
        if (scope._graceTimer) {
          clearTimeout(scope._graceTimer);
          scope._graceTimer = 0;
        }
      }
      for (const entry of entries) {
        const row = entry.target;
        if (!entry.isIntersecting) { visible.delete(row); continue; }
        visible.add(row);
        const target = row._spaceTimeTarget;
        if (!live(row)) continue;
        const cached = loadedSpaceTime(target);
        if (cached) { fillSpaceTime(row, cached, meta); scope.observer.unobserve(row); visible.delete(row); continue; }
        fetchSpacePageTimes(target.url, () => live(row)).then(times => {
          const value = times?.get(target.floor);
          if (value && live(row)) {
            fillSpaceTime(row, value, meta);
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
    let keptPending = false;
    for (const row of body.querySelectorAll(".nsc-hub-row")) {
      const target = row._spaceTimeTarget;
      if (!target) continue;
      const pending = _spaceTimePending.get(target.url);
      if (pending) {
        keptPending = true;
        pending.wants.push(() => scope._grace && _spaceTimeScopes.get(body) === scope && body.contains(row) && (!backdrop || backdrop.classList.contains("is-open")));
      }
      scope.observer.observe(row);
    }
    if (keptPending) {
      scope._graceTimer = setTimeout(() => {
        scope._graceTimer = 0;
        if (_spaceTimeScopes.get(body) === scope && scope._grace) {
          scope._grace = false;
          pruneSpaceTimeJobs();
          pumpSpaceTimes();
        }
      }, 150);
    } else {
      scope._grace = false;
    }
  }

  function validContentId(value) {
    return (typeof value === "number" || typeof value === "string") &&
      /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value)) ? String(value) : "";
  }

  function getSpaceTimeCooldownUntil() {
    return _spaceTimeCooldownUntil;
  }

  function applySpaceTimeToLastSpeak(uid, entry, value) {
    uid = validContentId(uid);
    if (!uid || !entry) return entry;
    const clean = { ...entry };
    delete clean._spaceTarget;
    if (value && (value.timestampMs > 0 || value.text)) {
      clean.timestampMs = value.timestampMs || 0;
      clean.timeStr = value.timestampMs ? formatRelativeFromMs(value.timestampMs) : value.text;
    }
    clean.needsPageTime = false;
    clean.ts = Date.now();
    if (isSafeDictKey(uid)) {
      state.lastSpeakCache[uid] = clean;
      pruneTimedCache(state.lastSpeakCache, 500, 350);
      scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
    }
    return clean;
  }

  async function fetchUserLastSpeak(uid, { forProfile = false, wanted = () => true, skipPageTime = false, throwOnRateLimit = false, signal = null } = {}) {
    uid = validContentId(uid);
    if (!uid) return null;
    const generation = _spaceTimeGeneration;
    const cached = state.lastSpeakCache[uid];
    const maxAge = forProfile ? 60000 : 30 * 60000;
    const cacheNeedsTime = Boolean(cached && cached.needsPageTime && !cached.timestampMs);
    if (cached && (!forProfile || cached.replyVerified || cached.replyVerified === false && !cached.postId) &&
        (skipPageTime || !cacheNeedsTime) &&
        Date.now() - cached.ts < maxAge) {
      if (skipPageTime && cacheNeedsTime && cached.postUrl) {
        return { ...cached, _spaceTarget: { url: cached.postUrl, floor: Number(cached.floorId) || 0 } };
      }
      return cached;
    }

    try {
      const rows = await readContentPage(uid, "comments", 1, false, signal || undefined);
      if (generation !== _spaceTimeGeneration || !wanted() || signal?.aborted) return null;
      const first = forProfile ? rows.find(row => row && row.floor_id !== 0 && row.floor_id !== "0") : rows[0];
      const target = first && spaceTimeTarget(first, "comments");
      if (!first) {
        const emptyObj = { timeStr: "暂无发言", timestampMs: 0, title: "", link: "", postId: "", replyVerified: false, needsPageTime: false, ts: Date.now() };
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
      let needsPageTime = false;
      if (!timestampMs) {
        let value = loadedSpaceTime(target);
        if (!value && target) {
          if (skipPageTime) {
            needsPageTime = true;
          } else if (!forProfile || Date.now() >= _spaceTimeCooldownUntil) {
            pageTimeRequested = true;
            value = (await fetchSpacePageTimes(target.url, wanted))?.get(target.floor);
          }
        }
        if (value) {
          timestampMs = value.timestampMs;
          timeStr = timestampMs ? formatRelativeFromMs(timestampMs) : value.text;
          needsPageTime = false;
        }
      }

      if (generation !== _spaceTimeGeneration || !wanted() || signal?.aborted) return null;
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
        needsPageTime,
        ts: Date.now(),
      };
      // Other consumers keep the original first-row semantics (including topic metadata).
      if (first === rows[0]) {
        state.lastSpeakCache[uid] = result;
        pruneTimedCache(state.lastSpeakCache, 500, 350);
        scheduleSaveJson(LS.LAST_SPEAK_CACHE, state.lastSpeakCache);
      }
      if (skipPageTime && needsPageTime && target) {
        return { ...result, _spaceTarget: target };
      }
      return result;
    } catch (err) {
      if (err?.name === "AbortError" || signal?.aborted) return null;
      if (throwOnRateLimit && (err?.status === 429 || err?.status === 403)) throw err;
      return { timeStr: "查询失败", timestampMs: 0, title: "", link: "", postId: "", needsPageTime: false, ts: 0 };
    }
  }
