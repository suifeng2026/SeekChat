  const _feedMutexLocks = new Map();
  const _feedEngines = new Map();

  function createFeedEngine(spec) {
    if (!spec || !spec.key || typeof spec.fetchPage !== "function") {
      throw new Error("createFeedEngine requires key and fetchPage");
    }
    if (_feedEngines.has(spec.key)) return _feedEngines.get(spec.key);

    const st = {
      items: [],
      seenKeys: new Set(),
      page: 0,
      cursor: null,
      hasMore: true,
      loading: false,
      running: false,
      error: null,
      progress: { done: 0, total: 0 },
      runSeq: 0,
      abortCtrl: null,
      lastDoneAt: 0,
    };

    const notify = () => {
      if (typeof spec.onUpdate === "function") {
        try { spec.onUpdate(getSnapshot()); } catch (_) {}
      }
    };

    const getSnapshot = () => ({
      items: st.items,
      page: st.page,
      cursor: st.cursor,
      hasMore: st.hasMore,
      loading: st.loading,
      running: st.running,
      error: st.error,
      progress: { ...st.progress },
      lastDoneAt: st.lastDoneAt,
    });

    const abort = () => {
      st.runSeq += 1;
      if (st.abortCtrl) {
        try { st.abortCtrl.abort(); } catch (_) {}
        st.abortCtrl = null;
      }
      st.loading = false;
      st.running = false;
      if (spec.mutexGroup && _feedMutexLocks.get(spec.mutexGroup) === spec.key) {
        _feedMutexLocks.delete(spec.mutexGroup);
      }
      notify();
    };

    const reset = () => {
      abort();
      st.items = [];
      st.seenKeys.clear();
      st.page = 0;
      st.cursor = null;
      st.hasMore = true;
      st.error = null;
      st.progress = { done: 0, total: 0 };
      st.lastDoneAt = 0;
      notify();
    };

    const appendRows = (rows) => {
      let added = 0;
      for (const r of rows || []) {
        const k = typeof spec.keyOf === "function" ? spec.keyOf(r) : null;
        if (k !== null && k !== undefined) {
          const sk = String(k);
          if (st.seenKeys.has(sk)) continue;
          st.seenKeys.add(sk);
        }
        st.items.push(r);
        added++;
      }
      return added;
    };

    const loadNext = async () => {
      if (st.loading || !st.hasMore) return getSnapshot();
      const seq = ++st.runSeq;
      st.loading = true;
      st.error = null;
      st.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
      notify();
      try {
        const nextPage = st.page + 1;
        const res = await spec.fetchPage({ page: nextPage, cursor: st.cursor, signal: st.abortCtrl ? st.abortCtrl.signal : undefined });
        if (seq !== st.runSeq) return getSnapshot();
        const rows = (res && Array.isArray(res.rows)) ? res.rows : [];
        const added = appendRows(rows);
        st.page = nextPage;
        st.cursor = res && res.nextCursor !== undefined ? res.nextCursor : st.cursor;
        st.hasMore = Boolean(res && res.hasMore) && rows.length > 0 && (typeof spec.keyOf !== "function" || added > 0);
      } catch (err) {
        if (seq !== st.runSeq || (err && err.name === "AbortError")) return getSnapshot();
        st.error = err && err.message ? err.message : "加载失败";
      } finally {
        if (seq === st.runSeq) {
          st.loading = false;
          st.abortCtrl = null;
          notify();
        }
      }
      return getSnapshot();
    };

    const runBatch = async ({ maxPages = 100, delayMs = spec.delayMs ?? 150 } = {}) => {
      if (st.running) return getSnapshot();
      if (spec.mutexGroup) {
        const holder = _feedMutexLocks.get(spec.mutexGroup);
        if (holder && holder !== spec.key) {
          st.error = `已有同类扫描任务运行中 (${holder})，请稍候`;
          notify();
          return getSnapshot();
        }
        _feedMutexLocks.set(spec.mutexGroup, spec.key);
      }
      const seq = ++st.runSeq;
      st.items = [];
      st.seenKeys.clear();
      st.page = 0;
      st.cursor = null;
      st.hasMore = true;
      st.running = true;
      st.loading = true;
      st.error = null;
      st.progress = { done: 0, total: maxPages };
      st.abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
      notify();

      try {
        for (let p = 1; p <= maxPages; p++) {
          if (seq !== st.runSeq) break;
          const res = await spec.fetchPage({ page: p, cursor: st.cursor, signal: st.abortCtrl ? st.abortCtrl.signal : undefined });
          if (seq !== st.runSeq) break;
          const rows = (res && Array.isArray(res.rows)) ? res.rows : [];
          if (rows.length === 0) {
            st.hasMore = false;
            st.progress.done = p;
            break;
          }
          const prevCursor = st.cursor;
          const added = appendRows(rows);
          st.page = p;
          st.cursor = res && res.nextCursor !== undefined ? res.nextCursor : st.cursor;
          const cursorAdvanced = res && res.nextCursor !== undefined && res.nextCursor !== prevCursor;
          const stagnantPage = typeof spec.keyOf === "function" && added === 0 && !cursorAdvanced;
          st.hasMore = Boolean(res && res.hasMore) && !stagnantPage;
          st.progress.done = p;
          notify();
          if (!st.hasMore || p >= maxPages) break;
          if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
        }
        if (seq === st.runSeq) st.lastDoneAt = Date.now();
      } catch (err) {
        if (seq === st.runSeq && !(err && err.name === "AbortError")) {
          st.error = err && err.message ? err.message : "批量拉取失败";
        }
      } finally {
        if (seq === st.runSeq) {
          st.loading = false;
          st.running = false;
          st.abortCtrl = null;
          if (spec.mutexGroup && _feedMutexLocks.get(spec.mutexGroup) === spec.key) {
            _feedMutexLocks.delete(spec.mutexGroup);
          }
          notify();
        }
      }
      return getSnapshot();
    };

    const api = { loadNext, runBatch, abort, reset, getState: getSnapshot };
    _feedEngines.set(spec.key, api);
    return api;
  }

  function parseRulingPostTarget(postUrl) {
    if (!postUrl || typeof postUrl !== "string") return null;
    const m = postUrl.match(/\/post-(\d+)(?:-(\d+))?(?:#(-?\d+))?/);
    if (!m) return null;
    const pid = m[1];
    if (!pid || Number(pid) <= 0) return null;
    const page = m[2] && Number(m[2]) > 0 ? m[2] : "1";
    const floorRaw = m[3];
    const floorId = floorRaw !== undefined && Number(floorRaw) >= 0 ? String(floorRaw) : "";
    const isCommentRef = floorId !== "" && Number(floorId) >= 100000;
    const href = `/post-${pid}-${page}${floorId !== "" ? `#${floorId}` : ""}`;
    return {
      postId: pid,
      page,
      floorId,
      href,
      label: isCommentRef
        ? `帖子 #${pid} · 评论 #${floorId}`
        : (floorId !== "" ? `帖子 #${pid} · #${floorId}` : `帖子 #${pid}`),
    };
  }

  function normalizeRulingRow(row) {
    const rawActions = String((row && row.actions_text) || "").replace(/\s*\n+\s*/g, " ").trim();
    const timeRe = /(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)/i;
    const tm = rawActions.match(timeRe);
    let utcMs = 0;
    let beijingTime = "";
    let relTime = "";
    let cleanActions = rawActions;
    if (tm) {
      const month = Number(tm[1]);
      const day = Number(tm[2]);
      const year = Number(tm[3]);
      let hour = Number(tm[4]);
      const minute = Number(tm[5]);
      const second = Number(tm[6]);
      const ampm = tm[7].toUpperCase();
      if (ampm === "PM" && hour < 12) hour += 12;
      if (ampm === "AM" && hour === 12) hour = 0;
      utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
      beijingTime = formatUtcMsToBeijingStr(utcMs);
      relTime = formatRelativeFromMs(utcMs);
      cleanActions = rawActions.replace(tm[0], "").replace(/\s{2,}/g, " ").trim();
    }
    const delta = typeof (row && row.action_points_delta) === "number" ? row.action_points_delta : null;
    const cat = String((row && row.action_category) || "");
    let kind = "other";
    let kindLabel = "管理";
    if (cat === "punish" || (delta !== null && delta < 0) || (row && row.action_mute_days > 0)) {
      kind = "punish";
      kindLabel = "处罚";
    } else if (cat === "reward" || (delta !== null && delta > 0)) {
      kind = "reward";
      kindLabel = "奖励";
    }
    return {
      recordId: row && row.record_id ? String(row.record_id) : "",
      reasonText: String((row && row.reason_text) || "-").trim(),
      cleanActions: cleanActions || "-",
      pointsDelta: delta,
      muteDays: typeof (row && row.action_mute_days) === "number" ? row.action_mute_days : 0,
      moveTo: row && row.action_move_to ? String(row.action_move_to) : "",
      readLevel: row && row.action_read_level !== null && row.action_read_level !== undefined ? row.action_read_level : null,
      postTarget: parseRulingPostTarget(row && row.post_url),
      utcMs,
      beijingTime,
      relTime,
      kind,
      kindLabel,
    };
  }

  function summarizeRulingRows(rows) {
    const list = Array.isArray(rows) ? rows : [];
    let punishCount = 0;
    let rewardCount = 0;
    let otherCount = 0;
    let muteCount = 0;
    let muteDaysTotal = 0;
    let moveCount = 0;
    let pointsDeltaNet = 0;
    let hasPoints = false;

    for (const r of list) {
      if (r.kind === "punish") punishCount += 1;
      else if (r.kind === "reward") rewardCount += 1;
      else otherCount += 1;
      if (r.muteDays > 0) {
        muteCount += 1;
        muteDaysTotal += r.muteDays;
      }
      if (r.moveTo) moveCount += 1;
      if (typeof r.pointsDelta === "number") {
        hasPoints = true;
        pointsDeltaNet += r.pointsDelta;
      }
    }

    const tags = [];
    if (punishCount > 0) tags.push({ key: "punish", label: `处罚 ${punishCount}`, tone: "danger", filter: "punish" });
    if (muteCount > 0) tags.push({ key: "mute", label: muteDaysTotal > 0 ? `禁言 ${muteCount} (${muteDaysTotal}天)` : `禁言 ${muteCount}`, tone: "warn", filter: "mute" });
    if (moveCount > 0) tags.push({ key: "move", label: `移版 ${moveCount}`, tone: "indigo", filter: "move" });
    if (rewardCount > 0) tags.push({ key: "reward", label: `奖励 ${rewardCount}`, tone: "success", filter: "reward" });
    if (otherCount > 0 && punishCount === 0 && rewardCount === 0) {
      tags.push({ key: "other", label: `记录 ${otherCount}`, tone: "neutral", filter: "all" });
    }
    if (hasPoints && pointsDeltaNet !== 0) {
      tags.push({
        key: "points",
        label: `鸡腿 ${pointsDeltaNet > 0 ? "+" : ""}${pointsDeltaNet}`,
        tone: pointsDeltaNet < 0 ? "warn" : "success",
        filter: "all",
      });
    }
    return {
      total: list.length,
      punishCount,
      rewardCount,
      otherCount,
      muteCount,
      muteDaysTotal,
      moveCount,
      pointsDeltaNet,
      tags,
    };
  }

  const RULING_CAT_MAP = {
    inside: "内板",
    trade: "交易",
    meaningless: "无意义",
    promotion: "推广",
    info: "情报",
    tech: "技术",
    dev: "Dev",
    carpool: "拼车",
    review: "测评",
    daily: "日常",
    expose: "曝光",
    life: "生活",
    sandbox: "沙盒",
    "photo-share": "贴图",
  };

  function normalizeRulingsWebRecord(rec) {
    const req = (rec && rec.request && typeof rec.request === "object") ? rec.request : {};
    const actions = [];
    const reasonParts = [];
    let pointsDelta = null;
    let muteDays = 0;
    let moveTo = "";
    let readLevel = null;

    if (req.coin && typeof req.coin === "object") {
      const diff = Number(req.coin.coin_diff);
      if (Number.isFinite(diff)) {
        pointsDelta = diff;
        actions.push(`${diff > 0 ? "+" : ""}${diff}鸡腿`);
      }
      if (req.coin.reason) reasonParts.push(String(req.coin.reason).trim());
    }
    if (req.stardust && typeof req.stardust === "object") {
      const sd = Number(req.stardust.stardust_diff);
      if (Number.isFinite(sd)) actions.push(`${sd > 0 ? "+" : ""}${sd}星辰`);
    }
    if (req.postSummary && typeof req.postSummary === "object") {
      if (req.postSummary.category) {
        const rawCat = String(req.postSummary.category).trim();
        moveTo = RULING_CAT_MAP[rawCat] || rawCat;
        actions.push(`移动到 ${moveTo} 版块`);
      }
      if (req.postSummary.award === true) actions.push("设为推荐阅读");
      if (req.postSummary.locked === true) actions.push("锁定修改");
      else if (req.postSummary.locked === false) actions.push("解除锁定");
      if (req.postSummary.rank !== undefined && req.postSummary.rank !== null) {
        readLevel = req.postSummary.rank;
        actions.push(`阅读等级 ${req.postSummary.rank}`);
      }
    }
    if (req.suspend && typeof req.suspend === "object") {
      const st = req.suspend.status;
      const val = Number(req.suspend.value);
      if (st === false) {
        actions.push("解除禁言");
      } else if (Number.isFinite(val) && val > 0) {
        muteDays = val;
        actions.push(`用户被禁言${val}天`);
      } else if (st === true) {
        actions.push("用户禁言");
      }
    }
    if (req.hideComment && typeof req.hideComment === "object" && typeof req.hideComment.status === "boolean") {
      actions.push(req.hideComment.status ? "隐藏内容" : "恢复内容");
    }
    if (req.pinComment !== undefined) {
      const pinned = (req.pinComment && typeof req.pinComment === "object") ? req.pinComment.status : req.pinComment;
      if (typeof pinned === "boolean") actions.push(pinned ? "置顶评论" : "取消置顶");
    }
    if (req.reason) reasonParts.push(String(req.reason).trim());
    if (rec && rec.adminName) actions.push(String(rec.adminName).trim());

    const utcMs = rec && rec.createdAt ? parseFlexibleDate(rec.createdAt) : 0;
    const validMs = Number.isFinite(utcMs) && utcMs > 0 ? utcMs : 0;
    const pidNum = Number(rec && rec.postId);
    const floorRaw = rec && rec.floorIndex;
    const hasFloor = typeof floorRaw === "number" && floorRaw >= 0;
    let postTarget = null;
    if (Number.isFinite(pidNum) && pidNum > 0) {
      const pidStr = String(pidNum);
      const floorStr = hasFloor ? String(floorRaw) : "";
      const pageNum = hasFloor && floorRaw > 0 ? String(Math.floor((floorRaw - 1) / 10) + 1) : "1";
      postTarget = {
        postId: pidStr,
        page: pageNum,
        floorId: floorStr,
        href: `/post-${pidStr}-${pageNum}${floorStr !== "" ? `#${floorStr}` : ""}`,
        label: floorStr !== "" ? `帖子 #${pidStr} · #${floorStr}` : `帖子 #${pidStr}`,
      };
    }

    let kind = "other";
    let kindLabel = "管理";
    if ((pointsDelta !== null && pointsDelta < 0) || muteDays > 0 || (req.hideComment && req.hideComment.status === true)) {
      kind = "punish";
      kindLabel = "处罚";
    } else if ((pointsDelta !== null && pointsDelta > 0) || (req.postSummary && req.postSummary.award === true)) {
      kind = "reward";
      kindLabel = "奖励";
    }

    return {
      recordId: rec && rec.id ? String(rec.id) : "",
      reasonText: reasonParts.filter(Boolean).join(" / ") || "-",
      cleanActions: actions.join(" ") || "-",
      pointsDelta,
      muteDays,
      moveTo,
      readLevel,
      postTarget,
      utcMs: validMs,
      beijingTime: formatUtcMsToBeijingStr(validMs),
      relTime: formatRelativeFromMs(validMs),
      kind,
      kindLabel,
    };
  }

  let _xxboxxCooldownUntil = 0;
  let _rulingsWebCooldownUntil = 0;
  let _rulingsWebLastError = "";
  let _rulingsWebSession = { csrfToken: "", cookiePair: "", useCookieJar: false, ts: 0 };
  const _rulingInFlight = new Map();
  const RULING_CACHE_TTL_MS = 60 * 60 * 1000;
  const RULING_DEGRADED_CACHE_TTL_MS = 3 * 60 * 1000;
  const RULING_WEB_OUTAGE_COOLDOWN_MS = 90 * 1000;
  const RULING_WEB_TIMEOUT_MS = 6000;

  function extractCookiePairFromHeaders(rawHeaders, cookieName) {
    if (!rawHeaders) return "";
    const pairs = [];
    const seen = new Set();
    const targetName = cookieName ? String(cookieName).trim().toLowerCase() : "";
    const escName = targetName ? targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "[a-zA-Z0-9_.-]+";
    const pairRe = new RegExp(`^(${escName})=([^;,\\s]+)`, "i");
    for (const ln of String(rawHeaders).split(/\r?\n/)) {
      const headerMatch = ln.match(/^set-cookie:\s*(.+)$/i);
      if (!headerMatch) continue;
      const segments = headerMatch[1].split(/,\s*(?=[a-zA-Z0-9_.-]+=)/);
      for (const seg of segments) {
        const m = seg.trim().match(pairRe);
        if (!m) continue;
        const pair = `${m[1]}=${m[2]}`;
        if (!seen.has(pair)) {
          seen.add(pair);
          pairs.push(pair);
        }
      }
    }
    return pairs.join("; ");
  }

  const _rulingSessionCoalescer = createKeyedInFlight();

  async function ensureRulingsWebSession(forceRefresh = false, { useCookieJar = false } = {}) {
    const wantJar = Boolean(useCookieJar);
    if (
      !forceRefresh &&
      _rulingsWebSession.csrfToken &&
      Boolean(_rulingsWebSession.useCookieJar) === wantJar &&
      Date.now() - _rulingsWebSession.ts < 8 * 60 * 1000
    ) {
      return _rulingsWebSession;
    }
    const runKey = `${forceRefresh ? "force" : "cur"}:${wantJar ? "jar" : "anon"}`;
    return _rulingSessionCoalescer.run(runKey, async () => {
      if (
        !forceRefresh &&
        _rulingsWebSession.csrfToken &&
        Boolean(_rulingsWebSession.useCookieJar) === wantJar &&
        Date.now() - _rulingsWebSession.ts < 8 * 60 * 1000
      ) {
        return _rulingsWebSession;
      }
      let res;
      try {
        res = await gmHttpRequest({
          method: "POST",
          url: "https://nodeseek-rulings.898252.xyz/api/v1/search/session",
          headers: {
            Accept: "application/json",
            "X-Requested-With": "NodeSeek-Rulings-Web",
            Origin: "https://nodeseek-rulings.898252.xyz",
            Referer: "https://nodeseek-rulings.898252.xyz/",
            "Sec-Fetch-Site": "same-origin",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Dest": "empty",
          },
          anonymous: !wantJar,
          timeout: RULING_WEB_TIMEOUT_MS,
        });
      } catch (err) {
        const msg = (err && err.message) || "网络请求失败";
        _rulingsWebCooldownUntil = Date.now() + RULING_WEB_OUTAGE_COOLDOWN_MS;
        _rulingsWebLastError = msg;
        throw err;
      }
      if (res.status === 429) {
        _rulingsWebCooldownUntil = Date.now() + 60 * 1000;
        _rulingsWebLastError = "rate_limited";
        throw Object.assign(new Error("rate_limited"), { retryAfter: 60 });
      }
      if (res.status >= 500 || res.status === 0) {
        const msg = res.status ? `HTTP ${res.status}` : "连接中断";
        _rulingsWebCooldownUntil = Date.now() + RULING_WEB_OUTAGE_COOLDOWN_MS;
        _rulingsWebLastError = msg;
        throw new Error(msg);
      }
      const json = safeJsonParse(res.responseText || "", null);
      if (res.status < 200 || res.status >= 300 || !json || !json.success || !json.csrfToken) {
        throw new Error((json && json.message) || `HTTP ${res.status}`);
      }
      const cookiePair = extractCookiePairFromHeaders(res.responseHeaders, "ns_search_session");
      _rulingsWebLastError = "";
      _rulingsWebSession = {
        csrfToken: String(json.csrfToken),
        cookiePair,
        useCookieJar: wantJar,
        ts: Date.now(),
      };
      return _rulingsWebSession;
    });
  }

  async function fetchFromRulingsWeb(username) {
    if (_rulingsWebCooldownUntil > Date.now()) {
      return {
        ok: false,
        error: _rulingsWebLastError || "rate_limited",
        retryAfter: Math.max(1, Math.ceil((_rulingsWebCooldownUntil - Date.now()) / 1000)),
      };
    }
    let sess = await ensureRulingsWebSession(false, { useCookieJar: Boolean(_rulingsWebSession.useCookieJar) });
    const doSearch = async (s) => {
      const headers = {
        Accept: "application/json",
        "Content-Type": "application/json; charset=utf-8",
        "X-CSRF-Token": s.csrfToken,
        "X-Requested-With": "NodeSeek-Rulings-Web",
        Origin: "https://nodeseek-rulings.898252.xyz",
        Referer: "https://nodeseek-rulings.898252.xyz/",
        "Sec-Fetch-Site": "same-origin",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Dest": "empty",
      };
      if (s.cookiePair && !s.useCookieJar) headers.Cookie = s.cookiePair;
      try {
        return await gmHttpRequest({
          method: "POST",
          url: "https://nodeseek-rulings.898252.xyz/api/v1/search",
          headers,
          ...(s.cookiePair && !s.useCookieJar ? { cookie: s.cookiePair } : {}),
          data: JSON.stringify({ target: username }),
          timeout: RULING_WEB_TIMEOUT_MS,
          anonymous: !s.useCookieJar,
        });
      } catch (err) {
        const msg = (err && err.message) || "网络请求失败";
        _rulingsWebCooldownUntil = Date.now() + RULING_WEB_OUTAGE_COOLDOWN_MS;
        _rulingsWebLastError = msg;
        throw err;
      }
    };

    let res = await doSearch(sess);
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      // If the userscript manager hid Set-Cookie on the anonymous handshake, retry once with the
      // isolated 898252.xyz cookie jar (never touches nodeseek.com credentials).
      const nextUseJar = !sess.cookiePair;
      sess = await ensureRulingsWebSession(true, { useCookieJar: nextUseJar });
      res = await doSearch(sess);
    }
    if (res.status === 429) {
      const retryAfter = 60;
      _rulingsWebCooldownUntil = Date.now() + retryAfter * 1000;
      _rulingsWebLastError = "rate_limited";
      return { ok: false, error: "rate_limited", retryAfter };
    }
    if (res.status >= 500 || res.status === 0) {
      const msg = res.status ? `HTTP ${res.status}` : "连接中断";
      _rulingsWebCooldownUntil = Date.now() + RULING_WEB_OUTAGE_COOLDOWN_MS;
      _rulingsWebLastError = msg;
      throw new Error(msg);
    }
    const json = safeJsonParse(res.responseText || "", null);
    if (res.status < 200 || res.status >= 300 || !json || !json.success || !json.data) {
      throw new Error((json && json.message) || `HTTP ${res.status}`);
    }
    _rulingsWebLastError = "";
    const list = Array.isArray(json.data.records) ? json.data.records : [];
    return { ok: true, rows: list.map(normalizeRulingsWebRecord), source: "rulings-web" };
  }

  async function fetchFromXxboxxSeek(username) {
    if (_xxboxxCooldownUntil > Date.now()) {
      return {
        ok: false,
        error: "rate_limited",
        retryAfter: Math.max(1, Math.ceil((_xxboxxCooldownUntil - Date.now()) / 1000)),
      };
    }
    const url = `https://api.xxboxx.de/api/seek?username=${encodeURIComponent(username)}&limit=100000`;
    let data = null;
    try {
      const resp = await fetchWithTimeout(url, { cache: "no-store", credentials: "omit", timeoutMs: 12000 });
      data = safeJsonParse(await resp.text().catch(() => ""), null);
    } catch (_) {
      const res = await gmHttpRequest({ method: "GET", url, headers: { Accept: "application/json" }, anonymous: true, timeout: 12000 });
      data = safeJsonParse(res.responseText || "", null);
    }
    if (!data || !data.ok) {
      if (data && data.error === "rate_limited") {
        const retryAfter = Math.max(5, Number(data.retry_after) || 60);
        _xxboxxCooldownUntil = Date.now() + retryAfter * 1000;
        return { ok: false, error: "rate_limited", retryAfter };
      }
      throw new Error((data && data.error) || "query_failed");
    }
    return { ok: true, rows: (Array.isArray(data.rows) ? data.rows : []).map(normalizeRulingRow), source: "xxboxx" };
  }

  function _rulingRowFingerprint(row) {
    if (!row || typeof row !== "object") return "";
    if (row.recordId) return `id:${String(row.recordId)}`;
    const pt = row.postTarget;
    const postKey = pt ? `${pt.postId || ""}:${pt.floorId || ""}` : "";
    const minBucket = row.utcMs ? Math.round(Number(row.utcMs) / 60000) : 0;
    const pts = row.pointsDelta === null || row.pointsDelta === undefined ? "" : String(row.pointsDelta);
    return `fp:${postKey}|${minBucket}|${row.kind || ""}|${pts}|${Number(row.muteDays) || 0}`;
  }

  function _mergeRulingPair(primary, secondary) {
    if (!primary) return secondary;
    if (!secondary) return primary;
    const pickText = (a, b) => {
      const sa = String(a || "").trim();
      const sb = String(b || "").trim();
      if (sa && sa !== "-") return sa;
      if (sb && sb !== "-") return sb;
      return sa || sb || "-";
    };
    const utcMs = Number(primary.utcMs) > 0 ? Number(primary.utcMs) : (Number(secondary.utcMs) || 0);
    const kind = primary.kind && primary.kind !== "other" ? primary.kind : (secondary.kind || "other");
    const kindLabel = kind === "punish" ? "处罚" : (kind === "reward" ? "奖励" : "管理");
    const pointsDelta = primary.pointsDelta !== null && primary.pointsDelta !== undefined
      ? primary.pointsDelta
      : (secondary.pointsDelta !== null && secondary.pointsDelta !== undefined ? secondary.pointsDelta : null);
    const readLevel = primary.readLevel !== null && primary.readLevel !== undefined
      ? primary.readLevel
      : (secondary.readLevel !== null && secondary.readLevel !== undefined ? secondary.readLevel : null);
    const muteDays = Math.max(Number(primary.muteDays) || 0, Number(secondary.muteDays) || 0);
    return {
      recordId: primary.recordId || secondary.recordId || "",
      reasonText: pickText(primary.reasonText, secondary.reasonText),
      cleanActions: pickText(primary.cleanActions, secondary.cleanActions),
      pointsDelta,
      muteDays,
      moveTo: primary.moveTo || secondary.moveTo || "",
      readLevel,
      postTarget: primary.postTarget || secondary.postTarget || null,
      utcMs,
      beijingTime: primary.beijingTime || secondary.beijingTime || formatUtcMsToBeijingStr(utcMs),
      relTime: primary.relTime || secondary.relTime || formatRelativeFromMs(utcMs),
      kind,
      kindLabel,
    };
  }

  function mergeCalibratedRulingRows(xxboxxRows, webRows) {
    const byKey = new Map();
    const byId = new Map();
    const ingest = (rows, preferNew) => {
      for (const r of Array.isArray(rows) ? rows : []) {
        if (!r || typeof r !== "object") continue;
        const idKey = r.recordId ? `id:${String(r.recordId)}` : "";
        const fpKey = _rulingRowFingerprint({ ...r, recordId: "" });
        const existingKey = (idKey && byId.get(idKey)) || (fpKey && (byKey.has(fpKey) ? fpKey : byId.get(fpKey))) || "";
        if (existingKey && byKey.has(existingKey)) {
          const cur = byKey.get(existingKey);
          const merged = preferNew ? _mergeRulingPair(r, cur) : _mergeRulingPair(cur, r);
          byKey.set(existingKey, merged);
          if (idKey) byId.set(idKey, existingKey);
        } else {
          const storeKey = idKey || fpKey || `idx:${byKey.size}`;
          byKey.set(storeKey, r);
          if (idKey) byId.set(idKey, storeKey);
          if (fpKey && fpKey !== storeKey && !byKey.has(fpKey)) {
            byId.set(fpKey, storeKey);
          }
        }
      }
    };
    // 优先采用结构化更完整的 rulings-web 字段，再用 xxboxx 补齐并合并缺失记录
    ingest(webRows, true);
    ingest(xxboxxRows, false);
    const deduped = [];
    const seenObjs = new Set();
    for (const row of byKey.values()) {
      if (seenObjs.has(row)) continue;
      seenObjs.add(row);
      deduped.push(row);
    }
    deduped.sort((a, b) => (Number(b.utcMs) || 0) - (Number(a.utcMs) || 0) || String(b.recordId || "").localeCompare(String(a.recordId || "")));
    return deduped;
  }

  async function fetchUserRulingRecords(username, force = false) {
    const cleanName = String(username || "").trim();
    if (!cleanName || cleanName === "Seeker") {
      return { ok: false, error: "invalid_username", rows: [] };
    }
    const cacheKey = cleanName.toLowerCase();
    const safeCacheKey = isSafeDictKey(cacheKey);
    const cached = safeCacheKey && state.rulingCache && Object.prototype.hasOwnProperty.call(state.rulingCache, cacheKey)
      ? state.rulingCache[cacheKey]
      : null;
    const cachedCalibrated = Boolean(cached && (cached.calibrated || cached.source === "dual"));
    const cacheTtl = cachedCalibrated ? RULING_CACHE_TTL_MS : RULING_DEGRADED_CACHE_TTL_MS;
    if (!force && cached && Array.isArray(cached.rows) && Date.now() - (cached.ts || 0) < cacheTtl) {
      return {
        ok: true,
        rows: cached.rows,
        fromCache: true,
        ts: cached.ts,
        source: cached.source || "cache",
        sources: Array.isArray(cached.sources) ? cached.sources : (cached.source === "dual" ? ["xxboxx", "rulings-web"] : (cached.source ? [cached.source] : [])),
        calibrated: cachedCalibrated,
        degraded: !cachedCalibrated,
        sourceErrors: cached.sourceErrors && typeof cached.sourceErrors === "object" ? { ...cached.sourceErrors } : {},
      };
    }

    if (force && _rulingsWebLastError !== "rate_limited") {
      _rulingsWebCooldownUntil = 0;
    }

    if (!force && _rulingInFlight.has(cacheKey)) {
      return _rulingInFlight.get(cacheKey);
    }

    const reqPromise = (async () => {
      let lastErr = "query_failed";
      let lastRetryAfter = 0;
      const sourceErrors = {};

      const trySource = async (sourceKey, fn) => {
        try {
          const res = await fn(cleanName);
          if (res && res.ok) return res;
          if (res && res.error === "rate_limited") {
            lastErr = "rate_limited";
            lastRetryAfter = Math.max(lastRetryAfter, Number(res.retryAfter) || 60);
            sourceErrors[sourceKey] = "rate_limited";
          } else if (res && res.error) {
            lastErr = res.error;
            sourceErrors[sourceKey] = String(res.error);
          }
        } catch (err) {
          if (err && err.message === "rate_limited") {
            lastErr = "rate_limited";
            lastRetryAfter = Math.max(lastRetryAfter, Number(err.retryAfter) || 60);
            sourceErrors[sourceKey] = "rate_limited";
          } else {
            const msg = (err && err.message) || "query_failed";
            lastErr = msg;
            sourceErrors[sourceKey] = msg;
          }
        }
        return null;
      };

      const [xxRes, webRes] = await Promise.all([
        trySource("xxboxx", fetchFromXxboxxSeek),
        trySource("rulings-web", fetchFromRulingsWeb),
      ]);
      const okSources = [];
      if (xxRes && xxRes.ok) okSources.push("xxboxx");
      if (webRes && webRes.ok) okSources.push("rulings-web");

      if (okSources.length > 0) {
        const calibrated = okSources.length === 2;
        const mergedRows = calibrated
          ? mergeCalibratedRulingRows(xxRes.rows, webRes.rows)
          : ((xxRes && xxRes.ok ? xxRes.rows : webRes.rows) || []);
        const sourceLabel = calibrated ? "dual" : okSources[0];
        const nowTs = Date.now();
        if (safeCacheKey && state.rulingCache && typeof state.rulingCache === "object") {
          state.rulingCache[cacheKey] = {
            ts: nowTs,
            username: cleanName,
            source: sourceLabel,
            sources: okSources,
            calibrated,
            sourceErrors,
            rows: mergedRows,
          };
          pruneTimedCache(state.rulingCache, 180, 120);
          scheduleSaveJson(LS.RULING_CACHE, state.rulingCache);
        }
        return {
          ok: true,
          rows: mergedRows,
          fromCache: false,
          ts: nowTs,
          source: sourceLabel,
          sources: okSources,
          calibrated,
          degraded: !calibrated,
          sourceErrors,
        };
      }

      const staleRows = cached && Array.isArray(cached.rows) ? cached.rows : [];
      return {
        ok: false,
        error: lastErr,
        retryAfter: lastRetryAfter,
        rows: staleRows,
        fromCache: staleRows.length > 0,
        source: (cached && cached.source) || "",
        sources: [],
        calibrated: false,
        sourceErrors,
      };
    })().finally(() => {
      if (_rulingInFlight.get(cacheKey) === reqPromise) {
        _rulingInFlight.delete(cacheKey);
      }
    });

    _rulingInFlight.set(cacheKey, reqPromise);
    return reqPromise;
  }

  function computePagerWindow(currentPage, totalPages) {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    const cur = Math.min(total, Math.max(1, Math.floor(Number(currentPage) || 1)));
    const items = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i++) items.push({ type: "page", page: i });
      return items;
    }
    let start = Math.max(2, cur - 1);
    let end = Math.min(total - 1, cur + 1);
    if (cur <= 3) {
      start = 2;
      end = Math.min(total - 1, 5);
    } else if (cur >= total - 2) {
      start = Math.max(2, total - 4);
      end = total - 1;
    }
    items.push({ type: "page", page: 1 });
    if (start > 2) items.push({ type: "ellipsis", key: "left" });
    for (let i = start; i <= end; i++) items.push({ type: "page", page: i });
    if (end < total - 1) items.push({ type: "ellipsis", key: "right" });
    items.push({ type: "page", page: total });
    return items;
  }

  function abortAllPostPageRequests() {
    for (const key of ["_openPostAbortCtrl", "_nextPageAbortCtrl", "_prevPageAbortCtrl", "_crossPageAbortCtrl", "_pinAbortCtrl"]) {
      if (state[key]) {
        try { state[key].abort(); } catch (_) {}
        state[key] = null;
      }
    }
  }

  function mergeIndexedPagesOrdered(existingItems, pageBuckets, startContigPage, keyFn, { prependNewer = false } = {}) {
    const seen = new Set();
    const outExisting = [];
    for (const item of existingItems || []) {
      const k = keyFn ? keyFn(item) : "";
      if (k) {
        if (seen.has(k)) continue;
        seen.add(k);
      }
      outExisting.push(item);
    }
    const orderedPages = Array.from(pageBuckets.keys())
      .filter((p) => p <= startContigPage)
      .sort((a, b) => a - b);
    const newlyCollected = [];
    for (const p of orderedPages) {
      for (const item of pageBuckets.get(p) || []) {
        const k = keyFn ? keyFn(item) : "";
        if (k) {
          if (seen.has(k)) continue;
          seen.add(k);
        }
        newlyCollected.push(item);
      }
    }
    return prependNewer ? [...newlyCollected, ...outExisting] : [...outExisting, ...newlyCollected];
  }

  function computeRailAnchors(totalPages, maxSlots = 11) {
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    if (total <= 5) return [];
    const cap = Math.max(5, Math.floor(Number(maxSlots) || 11));
    if (total <= cap) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const out = [1];
    for (let i = 1; i < cap - 1; i++) {
      const p = Math.round(1 + (i * (total - 1)) / (cap - 1));
      if (p > out[out.length - 1] && p < total) out.push(p);
    }
    if (out[out.length - 1] !== total) out.push(total);
    return out;
  }


  function parseSearchTerms(query) {
    return String(query || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }

  function matchSearchTarget(fields, terms) {
    if (!terms || terms.length === 0) return true;
    const hay = Array.isArray(fields)
      ? fields.filter(Boolean).join(" ").toLowerCase()
      : String(fields || "").toLowerCase();
    return terms.every((t) => hay.includes(t));
  }

  function matchSpaceOrHubItem(it, terms) {
    if (!it) return false;
    return matchSearchTarget([it.title, it.text, it.category, it.author || it.member_name], terms);
  }

  function highlightSearchMatch(text, terms) {
    const raw = String(text || "");
    if (!raw) return "";
    const cleanTerms = Array.isArray(terms)
      ? terms.map((t) => String(t || "").trim()).filter(Boolean)
      : [];
    if (cleanTerms.length === 0) return escHtml(raw);
    const uniqueTerms = Array.from(new Set(cleanTerms)).sort((a, b) => b.length - a.length);
    const escaped = uniqueTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const re = new RegExp(`(${escaped.join("|")})`, "gi");
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      if (m.index > last) out += escHtml(raw.slice(last, m.index));
      out += `<mark class="nsc-hl">${escHtml(m[0])}</mark>`;
      last = m.index + m[0].length;
    }
    if (last < raw.length) out += escHtml(raw.slice(last));
    return out;
  }

  const SEARCH_HISTORY_LIMIT = 8;

  function normalizeSearchQuery(query, kind) {
    const q = String(query ?? "").trim();
    return kind === "user" ? q.replace(/^@+/, "").trim() : q;
  }

  function searchHistoryKey(query, kind = "post") {
    const k = kind === "user" ? "user" : "post";
    return `${k}:${normalizeSearchQuery(query, k).toLowerCase()}`;
  }

  function getSearchHistory() {
    const entries = [];
    for (const raw of Array.isArray(state.searchHistory) ? state.searchHistory : []) {
      const entry = typeof raw === "string" ? { q: raw } : raw;
      if (typeof entry?.q !== "string") continue;
      const kind = entry.kind === "user" ? "user" : "post";
      const q = normalizeSearchQuery(entry.q, kind);
      if (!q) continue;
      const scope = kind === "user" ? "all" : resolveSearchScope(entry.scope, "board");
      entries.push({ q, kind, scope, ts: Number(entry.ts) || 0 });
    }
    // Legacy storage could place older entries ahead of newer ones.
    entries.sort((a, b) => b.ts - a.ts);
    const seen = new Set();
    const recent = [];
    for (const entry of entries) {
      const key = searchHistoryKey(entry.q, entry.kind);
      if (seen.has(key)) continue;
      seen.add(key);
      recent.push(entry);
      if (recent.length === SEARCH_HISTORY_LIMIT) break;
    }
    return recent;
  }

  function saveSearchHistory(entries) {
    const list = entries.slice(0, SEARCH_HISTORY_LIMIT);
    state.searchHistory = list;
    saveJson(LS.SEARCH_HISTORY, list);
    return list;
  }

  function addSearchHistoryEntry(query, kind = "post", scope = "all") {
    const k = kind === "user" ? "user" : "post";
    const q = normalizeSearchQuery(query, k);
    if (!q) return state.searchHistory;
    const key = searchHistoryKey(q, k);
    const recent = getSearchHistory().filter((item) => searchHistoryKey(item.q, item.kind) !== key);
    const item = { q, kind: k, scope: k === "user" ? "all" : resolveSearchScope(scope, "board"), ts: Date.now() };
    return saveSearchHistory([item, ...recent]);
  }

  function removeSearchHistoryEntry(query, kind = "post") {
    const key = searchHistoryKey(query, kind);
    return saveSearchHistory(getSearchHistory().filter((item) => searchHistoryKey(item.q, item.kind) !== key));
  }

  function clearSearchHistory() {
    return saveSearchHistory([]);
  }

  function parseUserCardsFromDoc(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return [];
    const cards = doc.querySelectorAll(".member-list .user-card, .user-card-wrapper .user-card");
    const out = [];
    const seen = new Set();
    for (const card of cards) {
      const linkEl = card.querySelector('.user-head a.Username[href*="/space/"], .user-head a[href*="/space/"]');
      const href = linkEl ? (linkEl.getAttribute("href") || "") : "";
      const uidMatch = href.match(/\/space\/(\d+)/);
      const imgEl = card.querySelector('.user-head img[src*="/avatar/"]');
      const avSrc = imgEl ? (imgEl.getAttribute("src") || "") : "";
      const avMatch = avSrc.match(/\/avatar\/(\d+)\.png/);
      const uid = (uidMatch && uidMatch[1]) || (avMatch && avMatch[1]) || "";
      const nameEl = card.querySelector(".user-head .Username");
      const name = ((nameEl && nameEl.textContent) || (linkEl && linkEl.getAttribute("title")) || "").trim();
      if (!uid && !name) continue;
      const key = uid || name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const statText = (card.querySelector(".user-stat")?.textContent || "").replace(/\s+/g, " ").trim();
      const lvM = statText.match(/等级\s*(Lv\.?\s*\d+)/i) || statText.match(/(Lv\.?\s*\d+)/i);
      const legM = statText.match(/鸡腿\s*(\d+)/);
      const starM = statText.match(/星辰\s*(\d+)/);
      const postM = statText.match(/主题帖?\s*(\d+)/);
      const comM = statText.match(/评论数?\s*(\d+)/);
      const fanM = statText.match(/粉丝\s*(\d+)/);
      const subEl = card.querySelector(".user-head .menu > div");
      const subText = (subEl && subEl.textContent) ? subEl.textContent.replace(/\s+/g, " ").trim() : "";

      const item = {
        uid,
        name: name || `用户 #${uid}`,
        avatar: avSrc || (uid ? `/avatar/${uid}.png` : ""),
        level: lvM ? lvM[1].replace(/\s+/g, " ") : "--",
        legs: legM ? legM[1] : "--",
        stars: starM ? starM[1] : "--",
        posts: postM ? postM[1] : "--",
        comments: comM ? comM[1] : "--",
        fans: fanM ? fanM[1] : "--",
        bio: subText,
        _source: "remote",
      };
      out.push(item);
      if (isSafeDictKey(uid) && state.userCache && typeof state.userCache === "object") {
        const prev = (Object.prototype.hasOwnProperty.call(state.userCache, uid) && state.userCache[uid]) || {};
        state.userCache[uid] = {
          ...prev,
          v: prev.v || 1,
          uid,
          name: item.name,
          avatar: item.avatar || prev.avatar,
          ...(item.level !== "--" ? { level: item.level } : {}),
          ...(item.legs !== "--" ? { legs: item.legs } : {}),
          ...(item.stars !== "--" ? { stars: item.stars } : {}),
          ...(item.posts !== "--" ? { posts: item.posts } : {}),
          ...(item.comments !== "--" ? { comments: item.comments } : {}),
          ...(item.fans !== "--" ? { fans: item.fans } : {}),
          ...(item.bio ? { bio: item.bio } : {}),
          ts: Date.now(),
        };
      }
    }
    if (out.length > 0 && state.userCache) {
      pruneTimedCache(state.userCache, 400, 300);
      scheduleSaveJson(LS.USER_CACHE, state.userCache);
    }
    return out;
  }

  function collectLocalSearchHits({ query, channelId = "home", kind = "post", scope = "board" } = {}) {
    const terms = parseSearchTerms(query);
    if (terms.length === 0) return [];
    if (kind === "user") {
      const pool = new Map();
      const addCandidate = (u, srcTag) => {
        if (!u) return;
        const uid = String(u.uid || "").trim();
        const name = String(u.name || u.author || "").trim();
        if (!uid && !name) return;
        if (name === "Seeker" && !uid) return;
        const key = uid ? `u:${uid}` : `n:${name.toLowerCase()}`;
        const prev = pool.get(key) || {};
        pool.set(key, {
          ...prev,
          uid: uid || prev.uid || "",
          name: name || prev.name || `用户 #${uid}`,
          avatar: u.avatar || prev.avatar || (uid ? `/avatar/${uid}.png` : ""),
          level: (u.level && u.level !== "--" ? u.level : prev.level) || "--",
          legs: (u.legs && u.legs !== "--" ? u.legs : prev.legs) || "--",
          stars: (u.stars && u.stars !== "--" ? u.stars : prev.stars) || "--",
          bio: u.bio || prev.bio || "",
          _source: prev._source || srcTag || "local",
        });
      };
      for (const [uidKey, rec] of Object.entries(state.userCache || {})) {
        if (rec) addCandidate({ ...rec, uid: rec.uid || uidKey }, "cache");
      }
      for (const f of state.friends || []) addCandidate(f, "friend");
      for (const f of (state.followData && state.followData.items) || []) addCandidate(f, "follow");
      for (const f of (state.fansData && state.fansData.items) || []) addCandidate(f, "fans");
      for (const m of state.members || []) addCandidate(m, "room");

      const rawLower = String(query || "").trim().toLowerCase();
      return Array.from(pool.values())
        .filter((u) => matchSearchTarget([u.name, u.uid, u.bio], terms))
        .sort((a, b) => {
          const aExact = a.uid === rawLower || (a.name || "").toLowerCase() === rawLower ? 1 : 0;
          const bExact = b.uid === rawLower || (b.name || "").toLowerCase() === rawLower ? 1 : 0;
          if (aExact !== bExact) return bExact - aExact;
          const aPref = (a.name || "").toLowerCase().startsWith(rawLower) ? 1 : 0;
          const bPref = (b.name || "").toLowerCase().startsWith(rawLower) ? 1 : 0;
          return bPref - aPref;
        });
    }

    const effScope = resolveSearchScope(channelId, scope);
    const chObj = Array.isArray(CHANNELS) ? CHANNELS.find((c) => c.id === effScope) : null;
    const targetCatName = chObj ? String(chObj.name || "").trim().toLowerCase() : "";
    const out = [];
    const seenPids = new Set();
    const pushItem = (it, sourceTag) => {
      if (!it || !it.postId) return;
      const pid = String(it.postId);
      if (seenPids.has(pid)) return;
      if (effScope !== "all" && targetCatName) {
        const itemCat = String(it.category || "").trim().toLowerCase();
        if (itemCat && itemCat !== targetCatName) return;
      }
      if (!matchSearchTarget([it.title, it.author, it.category], terms)) return;
      seenPids.add(pid);
      out.push({ ...it, _source: sourceTag });
    };

    const primaryStore = state.channelData && state.channelData[channelId];
    if (primaryStore && Array.isArray(primaryStore.items)) {
      primaryStore.items.forEach((it) => pushItem(it, "channel"));
    }
    if (effScope === "all") {
      for (const [cid, st] of Object.entries(state.channelData || {})) {
        if (cid === channelId || !st || !Array.isArray(st.items)) continue;
        st.items.forEach((it) => pushItem(it, "channel"));
      }
    }
    const readRecs = Object.values(state.readMap || {}).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    for (const rec of readRecs) {
      pushItem(rec, "readMap");
    }
    return out;
  }

  function resolveSearchScope(channelId, preferredScope = "board") {
    if (preferredScope === "all") return "all";
    const cid = String(channelId || "home");
    const channel = CHANNELS.find((c) => c.id === cid);
    return channel?.path.startsWith("/categories/") ? cid : "all";
  }

  function createSearchDispatcher() {
    const guard = createLatestGuard();
    const cache = new Map();
    const CACHE_MAX = 30;
    const CACHE_TTL_MS = 2 * 60 * 1000;

    const getCached = (key) => {
      const hit = cache.get(key);
      if (!hit) return null;
      if (Date.now() - hit.ts > CACHE_TTL_MS) {
        cache.delete(key);
        return null;
      }
      cache.delete(key);
      cache.set(key, hit);
      return hit.val;
    };

    const setCached = (key, val) => {
      if (cache.has(key)) cache.delete(key);
      cache.set(key, { ts: Date.now(), val });
      while (cache.size > CACHE_MAX) {
        const oldest = cache.keys().next().value;
        if (oldest === undefined) break;
        cache.delete(oldest);
      }
    };

    const buildPostSearchUrl = ({ query, scope = "all", page = 1, sortBy = "reply" }) => {
      const p = Math.max(1, Math.floor(Number(page) || 1));
      const params = new URLSearchParams();
      params.set("q", String(query || "").trim());
      if (p > 1) params.set("page", String(p));
      if (sortBy === "post") params.set("sortBy", "postTime");
      if (scope && scope !== "all") params.set("category", String(scope));
      return `/search?${params.toString()}`;
    };

    const emitUpdated = () => {
      try {
        window.dispatchEvent(new CustomEvent("seekchat:search-updated", { detail: { ...state.searchSession } }));
      } catch (_) {}
    };

    const resetSession = () => {
      guard.abort();
      state.searchSession = {
        active: false,
        kind: state.listSearchMode === "user" ? "user" : "post",
        scope: resolveSearchScope(state.activeChannel, state.searchScope),
        query: "",
        sortBy: state.sortMode === "post" ? "post" : "reply",
        items: [],
        userItems: [],
        page: 0,
        noMore: false,
        loading: false,
        error: null,
        fromCache: false,
      };
      emitUpdated();
    };

    const searchPostsRemote = async ({ query, scope = "all", page = 1, sortBy = "reply", parseDocFn, onUpdate } = {}) => {
      const cleanQ = normalizeSearchQuery(query, "post");
      if (!cleanQ) {
        resetSession();
        return state.searchSession;
      }
      const effScope = resolveSearchScope(scope);
      const targetPage = Math.max(1, Math.floor(Number(page) || 1));
      const sess = state.searchSession;
      const sameSearch = sess.active && sess.kind === "post" &&
        sess.query.toLowerCase() === cleanQ.toLowerCase() && sess.scope === effScope && sess.sortBy === sortBy;
      if (targetPage > 1 && (!sameSearch || sess.loading || sess.noMore || sess.page !== targetPage - 1)) return sess;
      if (targetPage === 1 && sameSearch && sess.loading && sess.page === 0) return sess;
      const isNewQuery = targetPage === 1;

      if (targetPage === 1) {
        addSearchHistoryEntry(cleanQ, "post", effScope);
      }

      const cacheKey = `post:${effScope}:${sortBy}:${cleanQ.toLowerCase()}:${targetPage}`;
      const cached = getCached(cacheKey);
      if (cached) {
        guard.next();
        if (isNewQuery) {
          sess.items = [...cached.items];
        } else {
          const seen = new Set(sess.items.map((x) => String(x.postId)));
          for (const it of cached.items) {
            if (!seen.has(String(it.postId))) {
              seen.add(String(it.postId));
              sess.items.push(it);
            }
          }
        }
        sess.active = true;
        sess.kind = "post";
        sess.scope = effScope;
        sess.query = cleanQ;
        sess.sortBy = sortBy;
        sess.page = targetPage;
        sess.noMore = cached.noMore;
        sess.loading = false;
        sess.error = null;
        sess.fromCache = true;
        emitUpdated();
        if (typeof onUpdate === "function") onUpdate(sess);
        return sess;
      }

      const tok = guard.next();
      if (isNewQuery) {
        sess.items = [];
        sess.page = 0;
        sess.noMore = false;
      }
      sess.active = true;
      sess.kind = "post";
      sess.scope = effScope;
      sess.query = cleanQ;
      sess.sortBy = sortBy;
      sess.loading = true;
      sess.error = null;
      sess.fromCache = false;
      emitUpdated();
      if (typeof onUpdate === "function") onUpdate(sess);

      try {
        const url = buildPostSearchUrl({ query: cleanQ, scope: effScope, page: targetPage, sortBy });
        const resp = await fetchWithTimeout(url, { credentials: "include", timeoutMs: 12000, signal: tok.signal });
        if (!guard.isCurrent(tok.seq)) return sess;
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const html = await resp.text();
        if (!guard.isCurrent(tok.seq)) return sess;
        const doc = new DOMParser().parseFromString(html, "text/html");
        const rawRows = typeof parseDocFn === "function" ? parseDocFn(doc) : [];
        const chObj = effScope !== "all" && Array.isArray(CHANNELS) ? CHANNELS.find((c) => c.id === effScope) : null;
        const targetCatLower = chObj ? String(chObj.name || "").trim().toLowerCase() : "";
        const filteredRows = targetCatLower
          ? rawRows.filter((r) => !r.category || String(r.category).trim().toLowerCase() === targetCatLower)
          : rawRows;
        const rowsWithTag = filteredRows.map((r) => ({ ...r, _source: "remote" }));
        setCached(cacheKey, { items: rowsWithTag, noMore: rawRows.length === 0 || rawRows.length < 15 });

        if (isNewQuery) {
          sess.items = rowsWithTag;
        } else {
          const seen = new Set(sess.items.map((x) => String(x.postId)));
          for (const it of rowsWithTag) {
            if (!seen.has(String(it.postId))) {
              seen.add(String(it.postId));
              sess.items.push(it);
            }
          }
        }
        sess.page = targetPage;
        sess.noMore = rawRows.length === 0 || rawRows.length < 15;
      } catch (err) {
        if (!guard.isCurrent(tok.seq) || (err && err.name === "AbortError")) return sess;
        sess.error = (err && err.message) || "搜索请求失败";
      } finally {
        if (guard.isCurrent(tok.seq)) {
          sess.loading = false;
          emitUpdated();
          if (typeof onUpdate === "function") onUpdate(sess);
        }
      }
      return sess;
    };

    const searchUsersRemote = async ({ query, onUpdate } = {}) => {
      const cleanQ = normalizeSearchQuery(query, "user");
      if (!cleanQ) {
        resetSession();
        return state.searchSession;
      }
      const sess = state.searchSession;
      if (sess.active && sess.kind === "user" && sess.loading && sess.query.toLowerCase() === cleanQ.toLowerCase()) return sess;
      addSearchHistoryEntry(cleanQ, "user", "all");
      const cacheKey = `user:${cleanQ.toLowerCase()}`;
      const localHits = collectLocalSearchHits({ query: cleanQ, kind: "user" });
      sess.active = true;
      sess.kind = "user";
      sess.scope = "all";
      sess.query = cleanQ;
      sess.userItems = localHits;
      sess.error = null;

      const cached = getCached(cacheKey);
      if (cached) {
        guard.next();
        const merged = mergeUserLists(localHits, cached);
        sess.userItems = merged;
        sess.loading = false;
        sess.fromCache = true;
        emitUpdated();
        if (typeof onUpdate === "function") onUpdate(sess);
        return sess;
      }

      const tok = guard.next();
      sess.loading = true;
      sess.fromCache = false;
      emitUpdated();
      if (typeof onUpdate === "function") onUpdate(sess);

      try {
        const [exactUid, memberCards] = await Promise.all([
          resolveUidByUsername(cleanQ).catch(() => ""),
          (async () => {
            try {
              const resp = await fetchWithTimeout(`/member?q=${encodeURIComponent(cleanQ)}`, {
                credentials: "include",
                timeoutMs: 10000,
                signal: tok.signal,
              });
              if (resp.ok) {
                const html = await resp.text();
                if (!guard.isCurrent(tok.seq)) return [];
                const doc = new DOMParser().parseFromString(html, "text/html");
                const directCards = parseUserCardsFromDoc(doc);
                if (directCards.length > 0) return directCards;
              }
            } catch (err) {
              if (err && err.name === "AbortError") throw err;
            }
            if (guard.isCurrent(tok.seq) && typeof document !== "undefined" && document.body) {
              const iframeCards = await withHiddenIframe(`/member?q=${encodeURIComponent(cleanQ)}`, {
                pollMs: 240,
                timeoutMs: 5500,
                signal: tok.signal,
                onPoll(idoc, attempts, finish) {
                  if (!guard.isCurrent(tok.seq)) {
                    finish([]);
                    return;
                  }
                  const cards = parseUserCardsFromDoc(idoc);
                  const emptyHint = idoc.querySelector(".member-list .empty, .member-list h1");
                  if (cards.length > 0 || (emptyHint && attempts > 8) || attempts > 18) {
                    finish(cards);
                  }
                },
              });
              return Array.isArray(iframeCards) ? iframeCards : [];
            }
            return [];
          })(),
        ]);

        if (!guard.isCurrent(tok.seq)) return sess;
        const remoteList = [...memberCards];
        if (exactUid) {
          const rec = (state.userCache && state.userCache[exactUid]) || {};
          remoteList.unshift({
            uid: String(exactUid),
            name: rec.name || cleanQ,
            avatar: rec.avatar || `/avatar/${exactUid}.png`,
            level: rec.level || "--",
            legs: rec.legs || "--",
            stars: rec.stars || "--",
            _source: "exact",
          });
        }
        setCached(cacheKey, remoteList);
        sess.userItems = mergeUserLists(localHits, remoteList);
      } catch (err) {
        if (!guard.isCurrent(tok.seq) || (err && err.name === "AbortError")) return sess;
        sess.error = (err && err.message) || "用户搜索失败";
      } finally {
        if (guard.isCurrent(tok.seq)) {
          sess.loading = false;
          emitUpdated();
          if (typeof onUpdate === "function") onUpdate(sess);
        }
      }
      return sess;
    };

    const mergeUserLists = (localList, remoteList) => {
      const map = new Map();
      const ingest = (u) => {
        if (!u) return;
        const uid = String(u.uid || "").trim();
        const name = String(u.name || "").trim();
        if (!uid && !name) return;
        const k = uid || name.toLowerCase();
        const prev = map.get(k) || {};
        map.set(k, {
          ...prev,
          ...u,
          uid: uid || prev.uid || "",
          name: name || prev.name || `用户 #${uid}`,
          avatar: u.avatar || prev.avatar || (uid ? `/avatar/${uid}.png` : ""),
          level: (u.level && u.level !== "--" ? u.level : prev.level) || "--",
          legs: (u.legs && u.legs !== "--" ? u.legs : prev.legs) || "--",
          stars: (u.stars && u.stars !== "--" ? u.stars : prev.stars) || "--",
        });
      };
      for (const u of remoteList || []) ingest(u);
      for (const u of localList || []) ingest(u);
      return Array.from(map.values());
    };

    const clearCache = () => cache.clear();

    return {
      resolveScope: resolveSearchScope,
      buildPostSearchUrl,
      searchPostsRemote,
      searchUsersRemote,
      resetSession,
      clearCache,
    };
  }

  const TOPIC_VIRTUAL_THRESHOLD = 500;
  const TOPIC_VIRTUAL_ESTIMATE_PX = 66;
  const TOPIC_VIRTUAL_OVERSCAN = 10;

  const CHAT_CV_FLOOR_THRESHOLD = 120;
  const CHAT_PRUNE_FLOOR_THRESHOLD = 300;
  const CHAT_HYDRATE_RADIUS = 4;
  const CHAT_DEHYDRATE_RADIUS = 7;

  function createVirtualWindowModel({
    estimateHeight = TOPIC_VIRTUAL_ESTIMATE_PX,
    overscan = TOPIC_VIRTUAL_OVERSCAN,
  } = {}) {
    const baseEst = Math.max(24, Number(estimateHeight) || TOPIC_VIRTUAL_ESTIMATE_PX);
    const padCount = Math.max(2, Number(overscan) || TOPIC_VIRTUAL_OVERSCAN);
    let items = [];
    let keys = [];
    let heights = new Float32Array(0);
    let measured = new Uint8Array(0);
    let prefix = new Float64Array(1);
    let dirtyIdx = 0;
    const heightByKey = new Map();

    const ensurePrefix = () => {
      const n = items.length;
      if (dirtyIdx >= n) return;
      for (let i = dirtyIdx; i < n; i++) {
        prefix[i + 1] = prefix[i] + heights[i];
      }
      dirtyIdx = n;
    };

    const setItems = (nextItems, keyFn, estFn = null) => {
      items = Array.isArray(nextItems) ? nextItems : [];
      const n = items.length;
      keys = new Array(n);
      heights = new Float32Array(n);
      measured = new Uint8Array(n);
      prefix = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) {
        const k = typeof keyFn === "function" ? String(keyFn(items[i], i)) : String(i);
        keys[i] = k;
        const cached = heightByKey.get(k);
        if (cached && cached > 0) {
          heights[i] = cached;
          measured[i] = 1;
        } else {
          const est = typeof estFn === "function" ? Number(estFn(items[i], i)) : baseEst;
          heights[i] = est > 0 ? est : baseEst;
        }
      }
      dirtyIdx = 0;
      ensurePrefix();
    };

    const appendItems = (extraItems, keyFn, estFn = null) => {
      if (!Array.isArray(extraItems) || extraItems.length === 0) return;
      const oldLen = items.length;
      const newLen = oldLen + extraItems.length;
      const nextItems = items.concat(extraItems);
      const nextKeys = keys.concat(new Array(extraItems.length));
      const nextHeights = new Float32Array(newLen);
      nextHeights.set(heights, 0);
      const nextMeasured = new Uint8Array(newLen);
      nextMeasured.set(measured, 0);
      const nextPrefix = new Float64Array(newLen + 1);
      ensurePrefix();
      nextPrefix.set(prefix, 0);
      for (let j = 0; j < extraItems.length; j++) {
        const idx = oldLen + j;
        const it = extraItems[j];
        const k = typeof keyFn === "function" ? String(keyFn(it, idx)) : String(idx);
        nextKeys[idx] = k;
        const cached = heightByKey.get(k);
        if (cached && cached > 0) {
          nextHeights[idx] = cached;
          nextMeasured[idx] = 1;
        } else {
          const est = typeof estFn === "function" ? Number(estFn(it, idx)) : baseEst;
          nextHeights[idx] = est > 0 ? est : baseEst;
        }
      }
      items = nextItems;
      keys = nextKeys;
      heights = nextHeights;
      measured = nextMeasured;
      prefix = nextPrefix;
      dirtyIdx = oldLen;
      ensurePrefix();
    };

    const findIndexForOffset = (offsetPx) => {
      const n = items.length;
      if (n === 0) return 0;
      ensurePrefix();
      if (offsetPx <= 0) return 0;
      if (offsetPx >= prefix[n]) return n - 1;
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (prefix[mid + 1] <= offsetPx) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };

    const getRange = (scrollTop, viewportHeight) => {
      const n = items.length;
      if (n === 0) {
        return { start: 0, end: -1, firstVisible: 0, topPad: 0, bottomPad: 0, totalHeight: 0 };
      }
      ensurePrefix();
      const totalHeight = prefix[n];
      const top = Math.max(0, Number(scrollTop) || 0);
      const vh = Math.max(baseEst, Number(viewportHeight) || 600);
      const firstVisible = findIndexForOffset(top);
      const lastVisible = findIndexForOffset(top + vh);
      const start = Math.max(0, firstVisible - padCount);
      const end = Math.min(n - 1, lastVisible + padCount);
      const topPad = prefix[start];
      const bottomPad = Math.max(0, totalHeight - prefix[end + 1]);
      return { start, end, firstVisible, topPad, bottomPad, totalHeight };
    };

    const recordHeight = (index, measuredPx) => {
      if (index < 0 || index >= items.length) return 0;
      const h = Number(measuredPx);
      if (!Number.isFinite(h) || h < 16) return 0;
      const prev = heights[index];
      measured[index] = 1;
      heightByKey.set(keys[index], h);
      if (Math.abs(h - prev) <= 0.5) return 0;
      heights[index] = h;
      if (index < dirtyIdx) dirtyIdx = index;
      return h - prev;
    };

    const isMeasured = (index) => (index >= 0 && index < measured.length ? measured[index] === 1 : false);

    const getOffset = (index) => {
      ensurePrefix();
      const clamped = Math.max(0, Math.min(items.length, index));
      return prefix[clamped] || 0;
    };

    const getTotalHeight = () => {
      ensurePrefix();
      return prefix[items.length] || 0;
    };

    const invalidateHeights = (estFn = null) => {
      heightByKey.clear();
      measured.fill(0);
      for (let i = 0; i < items.length; i++) {
        const est = typeof estFn === "function" ? Number(estFn(items[i], i)) : baseEst;
        heights[i] = est > 0 ? est : baseEst;
      }
      dirtyIdx = 0;
      ensurePrefix();
    };

    const reset = () => {
      items = [];
      keys = [];
      heights = new Float32Array(0);
      measured = new Uint8Array(0);
      prefix = new Float64Array(1);
      dirtyIdx = 0;
      heightByKey.clear();
    };

    return {
      setItems,
      appendItems,
      getRange,
      recordHeight,
      isMeasured,
      getOffset,
      getTotalHeight,
      invalidateHeights,
      reset,
      getItems: () => items,
      getKeys: () => keys,
      getCount: () => items.length,
    };
  }

  function computePageChunkPlan({
    pages = [],
    activePage = 1,
    totalFloors = 0,
    currentlyMounted = null,
    cvThreshold = CHAT_CV_FLOOR_THRESHOLD,
    pruneThreshold = CHAT_PRUNE_FLOOR_THRESHOLD,
    hydrateRadius = CHAT_HYDRATE_RADIUS,
    dehydrateRadius = CHAT_DEHYDRATE_RADIUS,
  } = {}) {
    const cleanPages = Array.from(
      new Set(
        (Array.isArray(pages) ? pages : [])
          .map((p) => Number(p))
          .filter((p) => Number.isFinite(p) && p > 0)
      )
    ).sort((a, b) => a - b);
    const floors = Math.max(0, Number(totalFloors) || 0);
    const useContentVisibility = floors > cvThreshold;
    const usePruning = floors > pruneThreshold && cleanPages.length > 0;
    const mountedSet = currentlyMounted instanceof Set
      ? currentlyMounted
      : new Set(Array.isArray(currentlyMounted) ? currentlyMounted.map((p) => Number(p)) : []);

    if (!usePruning) {
      const keepSet = new Set(cleanPages);
      const toHydrate = cleanPages.filter((p) => !mountedSet.has(p));
      return { useContentVisibility, usePruning: false, keepSet, toHydrate, toDehydrate: [] };
    }

    const focus = Number.isFinite(Number(activePage)) && Number(activePage) > 0
      ? Number(activePage)
      : cleanPages[0];
    const effHydrateR = Math.max(1, Number(hydrateRadius) || CHAT_HYDRATE_RADIUS);
    const effDehydrateR = Math.max(effHydrateR, Number(dehydrateRadius) || CHAT_DEHYDRATE_RADIUS);
    const keepSet = new Set();
    const toHydrate = [];
    const toDehydrate = [];

    for (const p of cleanPages) {
      const dist = Math.abs(p - focus);
      if (dist <= effHydrateR) {
        keepSet.add(p);
        if (!mountedSet.has(p)) toHydrate.push(p);
      } else if (dist <= effDehydrateR && mountedSet.has(p)) {
        keepSet.add(p);
      } else if (mountedSet.has(p)) {
        toDehydrate.push(p);
      }
    }
    return { useContentVisibility, usePruning: true, keepSet, toHydrate, toDehydrate };
  }

  function binarySearchVisiblePage(nodes, thresholdTop) {
    if (!nodes || !nodes.length) return 0;
    const n = nodes.length;
    const readTop = (el) => {
      if (!el || typeof el.getBoundingClientRect !== "function") return NaN;
      const r = el.getBoundingClientRect();
      return r && Number.isFinite(r.top) ? r.top : NaN;
    };
    const firstTop = readTop(nodes[0]);
    const lastTop = readTop(nodes[n - 1]);
    if (!Number.isFinite(firstTop) || !Number.isFinite(lastTop)) return 0;
    if (firstTop > thresholdTop) return 0;
    // Fast O(log N) binary search when nodes are ordered top-to-bottom (standard chat layout)
    if (n <= 4 || lastTop >= firstTop) {
      let lo = 0;
      let hi = n - 1;
      let ans = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const top = readTop(nodes[mid]);
        if (Number.isFinite(top) && top <= thresholdTop) {
          ans = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (ans >= 0) {
        const p = Number(nodes[ans]?.dataset?.page);
        if (p > 0) return p;
      }
      return 0;
    }
    let best = 0;
    for (let i = 0; i < n; i++) {
      const top = readTop(nodes[i]);
      if (Number.isFinite(top) && top <= thresholdTop) {
        const p = Number(nodes[i]?.dataset?.page);
        if (p > 0) best = p;
      }
    }
    return best;
  }

  const searchDispatcher = createSearchDispatcher();
  function getSearchDispatcher() {
    return searchDispatcher;
  }

  registerAuthResetHook("core-utils", () => {
    searchDispatcher.resetSession();
    searchDispatcher.clearCache();
    clearSearchHistory();
    state.userCache = {};
    safeRemoveLs(LS.USER_CACHE);
    state.rulingCache = {};
    safeRemoveLs(LS.RULING_CACHE);
    state.lastSpeakCache = {};
    safeRemoveLs(LS.LAST_SPEAK_CACHE);
    if (_collectionsAbortCtrl) {
      try { _collectionsAbortCtrl.abort(); } catch (_) {}
      _collectionsAbortCtrl = null;
    }
    _collectionsPromise = null;
    state.collectedSet = new Set();
    state.collectionsLoaded = false;
    if (state.hubData && typeof state.hubData === "object") {
      state.hubData.collections = { items: [], page: 0, loading: false, noMore: false, error: null };
    }
    safeRemoveLs(LS.COLLECTIONS);
    ++_blockListRevision;
    state.blockListState = { items: [], loading: false, loaded: false, error: null };
    state.blacklist = [];
    rebuildBlacklistSet();
    safeRemoveLs(LS.BLACKLIST);
    safeRemoveLs(LS.BLACKLIST_TS);
    state.friends = [];
    state.removedFriends = new Set();
    state.removedFans = new Set();
    safeRemoveLs(LS.FRIENDS);
    safeRemoveLs(LS.REMOVED_FRIENDS);
    state.seekViewerCache = { username: "", uid: "" };
    safeRemoveLs(LS.SEEK_VIEWER_CACHE);
    _rulingInFlight.clear();
  });
