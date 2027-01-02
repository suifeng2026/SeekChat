  let _hubPointerGuardUntil = 0;
  let _hubPointerGuardTimer = 0;
  let _hubPendingRender = false;
  let _hubWinPointerBound = false;

  function clearHubPointerGuard({ flush = false } = {}) {
    _hubPointerGuardUntil = 0;
    if (_hubPointerGuardTimer) {
      try { clearTimeout(_hubPointerGuardTimer); } catch (_) {}
      _hubPointerGuardTimer = 0;
    }
    const pending = _hubPendingRender;
    _hubPendingRender = false;
    if (flush && pending) {
      renderUserHubIfOpen();
    }
  }

  function bindHubBodyPointerGuard(body) {
    if (!body || body._nscHubPointerGuardBound || typeof body.addEventListener !== "function") return;
    body._nscHubPointerGuardBound = true;
    const scheduleRelease = () => {
      if (!_hubPointerGuardUntil && !_hubPendingRender) return;
      if (_hubPointerGuardTimer) {
        try { clearTimeout(_hubPointerGuardTimer); } catch (_) {}
        _hubPointerGuardTimer = 0;
      }
      if (typeof setTimeout === "function") {
        _hubPointerGuardTimer = setTimeout(() => {
          _hubPointerGuardTimer = 0;
          clearHubPointerGuard({ flush: true });
        }, 0);
      } else {
        clearHubPointerGuard({ flush: true });
      }
    };
    body.addEventListener("pointerdown", () => {
      _hubPointerGuardUntil = Date.now() + 350;
      if (_hubPointerGuardTimer) {
        try { clearTimeout(_hubPointerGuardTimer); } catch (_) {}
      }
      if (typeof setTimeout === "function") {
        _hubPointerGuardTimer = setTimeout(() => {
          _hubPointerGuardTimer = 0;
          clearHubPointerGuard({ flush: true });
        }, 350);
      }
    }, { passive: true });
    body.addEventListener("pointerup", scheduleRelease, { passive: true });
    body.addEventListener("pointercancel", scheduleRelease, { passive: true });
    if (!_hubWinPointerBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
      _hubWinPointerBound = true;
      window.addEventListener("pointerup", scheduleRelease, { passive: true });
      window.addEventListener("pointercancel", scheduleRelease, { passive: true });
    }
  }

  function renderUserHubIfOpen() {
    const bd = document.getElementById("nsc-hub-backdrop");
    if (!bd || !bd.classList.contains("is-open")) return;
    if (_hubPointerGuardUntil > Date.now()) {
      _hubPendingRender = true;
      return;
    }
    renderUserHub();
  }

  async function loadPaginatedHubStore(st, buildUrl, extractRows, onRows, reset = false, needUid = false, idbKind = "") {
    detectCurrentUser();
    const uid = Number(state.currentUserId) || 0;
    if (reset && idbKind && uid && (st.fullIndexed || (Number(st.page) || 0) > 1)) {
      return runHubFullIndex(idbKind, "sync");
    }
    if ((needUid && !uid) || st.fullLoading || (!reset && st.loading)) return;
    const reqSeq = (st._hubSeq = (st._hubSeq || 0) + 1);
    if (st._pageAbortCtrl) {
      try { st._pageAbortCtrl.abort(); } catch (_) {}
      st._pageAbortCtrl = null;
    }
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    st._pageAbortCtrl = ctrl;
    if (reset) {
      if (st._headSyncAbortCtrl) {
        try { st._headSyncAbortCtrl.abort(); } catch (_) {}
        st._headSyncAbortCtrl = null;
      }
      st.items = [];
      st.page = 0;
      st.noMore = false;
      st.error = null;
      if ("fullIndexed" in st) st.fullIndexed = false;
      if ("fullProgress" in st) st.fullProgress = "";
      st._lastHeadSyncTs = 0;
    }
    if (st.noMore) return;
    st.loading = true;
    renderUserHubIfOpen();
    try {
      const nextPage = st.page + 1;
      const reqOpts = {};
      if (reset) reqOpts.cache = "no-store";
      if (ctrl) reqOpts.signal = ctrl.signal;
      const json = await apiGetJson(buildUrl(uid, nextPage), Object.keys(reqOpts).length > 0 ? reqOpts : undefined);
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
    } else if (!st.loading && !st.fullLoading && typeof syncContentHeadSilent === "function") {
      syncContentHeadSilent({
        st,
        uid,
        kind,
        isCancelled: () => (Number(state.currentUserId) || 0) !== Number(uid),
        onSynced: (newlyTotal) => {
          if (newlyTotal > 0) renderUserHubIfOpen();
        },
      });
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
        saveJson(LS.COLLECTIONS, Array.from(state.collectedSet).slice(0, 1000));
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

    // 1. 等级进度 (deterministic fallback from info.legs & info.level; supports extended Lv.6+ via (N×10)²)
    const lvMatch = String((info && info.level) || "").match(/(\d+)/);
    const curLv = lvMatch ? Number(lvMatch[1]) : 0;
    const LV_NEXT_REQ = { 0: 100, 1: 300, 2: 600, 3: 1200, 4: 2000, 5: 3600, 6: 3600 };
    const legsNum = info && info.legs !== undefined && info.legs !== "--"
      ? Number(String(info.legs).replace(/[^\d.-]/g, ""))
      : NaN;
    const effLvInfo = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(info && info.level, legsNum) : null;
    const hasExtendedProgress = Boolean(curLv >= 6 && Number.isFinite(legsNum) && legsNum >= 3600);
    if (Number.isFinite(legsNum)) {
      if (hasExtendedProgress) {
        const effLv = Math.max(6, (effLvInfo && effLvInfo.effectiveLv) || 6);
        const nextExtReq = ((effLv + 1) * 10) ** 2;
        byKey.set("level", {
          label: effLv > 6 ? `真实等级进度（官方上限 Lv6 · (N×10)²）` : "真实等级进度（超 Lv6 扩展）",
          used: Math.floor(legsNum),
          max: nextExtReq,
          leftLabel: `Lv${effLv}`,
          rightLabel: `Lv${effLv + 1}`,
        });
      } else {
        const targetLegs = LV_NEXT_REQ[curLv] || 3600;
        byKey.set("level", {
          label: "等级进度",
          used: legsNum,
          max: targetLegs,
          leftLabel: `Lv${curLv}`,
          rightLabel: curLv >= 6 ? "已满级" : `Lv${curLv + 1}`,
        });
      }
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
      displayCells: POST_REWARD_MAX_POSTS,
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
    const curUid = state.currentUserId;
    const ckToday = (
      state.checkinToday &&
      state.checkinToday.date === todayStr &&
      (!curUid || !state.checkinToday.uid || String(state.checkinToday.uid) === String(curUid))
    ) ? state.checkinToday : null;
    const signedToday = isCheckinDoneForUidToday(curUid, todayStr) || Boolean(ckToday);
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
      if (k === "level" && hasExtendedProgress) continue;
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
      : (typeof parseFlexibleDate === "function" ? parseFlexibleDate(dateInput) : 0);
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
    const uid = state.currentUserId;
    const scopedToday = getScopedCheckinDateKey(uid, today);
    if (
      state.checkinToday &&
      state.checkinToday.date === today &&
      state.checkinToday.gain !== null &&
      (!uid || !state.checkinToday.uid || String(state.checkinToday.uid) === String(uid))
    ) {
      return state.checkinToday;
    }
    const authGen = _profileAuthGen;
    const isCurrent = () => state.currentUserId === uid && authGen === _profileAuthGen;
    const localHit = extractTodayCheckinFromCreditRows(state.hubData.credit.items, today);
    if (localHit) {
      if (uid) localHit.uid = String(uid);
      state.checkinToday = localHit;
      saveJson(LS.CHECKIN_TODAY, localHit);
      state.autoCheckinDate = scopedToday;
      safeSetLs(LS.AUTO_CHECKIN_DATE, scopedToday);
      renderUserHubIfOpen();
      return localHit;
    }
    if (_todayCheckinSyncDate === scopedToday) return null;
    _todayCheckinSyncDate = scopedToday;
    try {
      const json = await apiGetJson("/api/account/credit/page-1");
      if (!isCurrent()) return null;
      const rows = (json && (Array.isArray(json.data) ? json.data : json.data?.list || json.data?.records)) || [];
      const hit = extractTodayCheckinFromCreditRows(rows, today);
      if (hit) {
        if (uid) hit.uid = String(uid);
        state.checkinToday = hit;
        saveJson(LS.CHECKIN_TODAY, hit);
        state.autoCheckinDate = scopedToday;
        safeSetLs(LS.AUTO_CHECKIN_DATE, scopedToday);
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
        if (legSpan) {
          legSpan.textContent = `鸡腿 ${json.current}`;
          if (state.nickPrivacy && typeof syncRightNickPrivacyUi === "function") syncRightNickPrivacyUi();
        }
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

    clearSpaceTimeScope(body, { prune: false });
    body.innerHTML = "";
    if ((st.loading || st.fullLoading) && st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "正在加载我的评论..." : kind === "collections" ? "正在读取收藏夹..." : "正在加载我的主题帖..."}</div>`;
      return;
    }
    if (st.error && st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      body.innerHTML = `<div class="nsc-empty-state is-danger">加载失败：${escHtml(st.error)}</div>`;
      return;
    }
    if (st.items.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
      body.innerHTML = `<div class="nsc-empty-state">${kind === "comments" ? "暂无评论记录" : kind === "collections" ? "暂无收藏帖子" : "暂无主题帖记录"}</div>`;
      return;
    }
    if (filtered.length === 0) {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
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
              await saveContentIndexToIdb(state.currentUserId, "collections", st, { force: Boolean(st._idbHydrated || st.fullIndexed) });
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

    if (kind !== "collections") {
      observeSpaceTimes(body, { uid: state.currentUserId, kind, st });
    }
    queueMicrotask(() => {
      pruneSpaceTimeJobs();
      pumpSpaceTimes();
    });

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
    const totalNotif = typeof getTotalUnreadCount === "function"
      ? getTotalUnreadCount()
      : ((Number(state.unreadCounts.atMe) || 0) +
        (Number(state.unreadCounts.reply) || 0) +
        (state.totalMessageUnread ?? ((Number(state.unreadCounts.message) || 0) + (Number(state.unreadCounts.sysNotice) || 0))));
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

    const uidKey = uid ? String(uid) : "";
    const uInfo = (uidKey && (typeof isSafeDictKey !== "function" || isSafeDictKey(uidKey)) && Object.prototype.hasOwnProperty.call(state.userCache, uidKey))
      ? state.userCache[uidKey]
      : null;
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
      modal.querySelector("#nsc-hub-close").addEventListener("click", closeUserHubModal);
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
      }, { passive: true });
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

    const closeHub = closeUserHubModal;
    const avImg = modal.querySelector("#nsc-hub-avatar");
    if (avImg) avImg.src = avatarUrl;
    const uNameEl = modal.querySelector("#nsc-hub-uname");
    if (uNameEl) uNameEl.textContent = state.currentUser || "个人中心";
    const uLvEl = modal.querySelector("#nsc-hub-ulv");
    if (uLvEl) {
      if (uInfo && uInfo.level && uInfo.level !== "--") {
        const eff = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(uInfo.level, uInfo.legs) : null;
        const lvLabel = (eff && eff.label) || uInfo.level;
        const lvNum = eff && eff.tier > 0 ? eff.tier : (typeof getLevelTierNumber === "function" ? getLevelTierNumber(lvLabel) : 0);
        uLvEl.textContent = lvLabel;
        if (lvNum > 0) uLvEl.dataset.lv = String(lvNum);
        else delete uLvEl.dataset.lv;
        if (eff && eff.tooltip) uLvEl.title = eff.tooltip;
        else uLvEl.removeAttribute("title");
        uLvEl.style.display = "inline-block";
      } else {
        delete uLvEl.dataset.lv;
        uLvEl.removeAttribute("title");
        uLvEl.style.display = "none";
      }
    }
    const uSubEl = modal.querySelector("#nsc-hub-usub");
    if (uSubEl) uSubEl.textContent = `UID: ${uid || "-"} · SeekChat 空间`;
    const nativeLnk = modal.querySelector("#nsc-hub-native-link");
    const customHubTab = (state.registry.hubTabs || []).find((t) => t.id === state.hubTab);
    const viewingPm = state.hubTab === "notif" && state.hubNotifSub === "pm";
    const sdSubView = state.hubTab === "stardust" && state.hubStardustView === "analytics"
      ? (state.registry.hubSubViews && state.registry.hubSubViews.stardust)
      : null;
    const subNativeHref = sdSubView && typeof sdSubView.getNativeHref === "function" ? sdSubView.getNativeHref() : "";
    const nativeHref = viewingPm ? "/notification#/message?mode=list" : (subNativeHref || customHubTab?.nativeHref || nativeHrefMap[state.hubTab]);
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
          cntEl.textContent = String(cntVal);
          cntEl.style.display = "inline-block";
        } else {
          cntEl.style.display = "none";
        }
      }
    });

    const subbar = modal.querySelector("#nsc-hub-subbar");
    const body = modal.querySelector("#nsc-hub-body");
    bindHubBodyPointerGuard(body);
    if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") {
      const sdDrawer = typeof modal.querySelector === "function" ? modal.querySelector("#nsc-sd-drawer") : null;
      if (sdDrawer && sdDrawer.classList) sdDrawer.classList.remove("is-open");
    }
    const isHubListTab = state.hubTab === "posts" || state.hubTab === "comments" || state.hubTab === "collections";
    const preserveHubNotifBody = sameTab && state.hubTab === "notif" &&
      ["at-me", "reply-me", "pm", "sys-notice"].includes(state.hubNotifSub) &&
      body.dataset?.nscHubNotifSub === state.hubNotifSub;
    subbar.style.display = (state.hubTab === "attendance" || state.hubTab === "progress") ? "none" : "";
    const focused = document.activeElement;
    const focusAction = sameTab && focused && subbar.contains(focused) ? focused.dataset.toolbarAction : null;
    if (!isHubListTab) {
      delete subbar.dataset.nscSubbarKey;
      subbar.innerHTML = "";
      clearSpaceTimeScope(body);
      cleanupHubIframes(body);
      if (!preserveHubNotifBody) {
        if (body.dataset) delete body.dataset.nscHubNotifSub;
        delete body._nscReconcileScope;
        body.innerHTML = "";
      }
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
          if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors(st.id);
          clearHubPointerGuard({ flush: false });
          if (st.id === "at-me" || st.id === "reply-me") {
            if (typeof fetchNotifications === "function") fetchNotifications(st.id, false, null, { skipCounts: true });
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
        if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors(kind);
        clearHubPointerGuard({ flush: false });
        if (kind === "pm") {
          fetchPmList();
          fetchUnreadCounts("pm");
        } else if (kind === "sys-notice") {
          fetchSysNotices(false);
          fetchUnreadCounts("sys-notice");
        } else {
          fetchNotifications(kind);
        }
      }, store?.loading);
      refBtn.classList.toggle("is-spinning", Boolean(store?.loading));
      refBtn.dataset.toolbarAction = `refresh-${kind}`;
      actGrp.append(readAllBtn, refBtn);
      ops.appendChild(actGrp);
      subbar.append(seg, ops);
      restoreToolbarFocus(subbar, focusAction);

      const reconcileHubList = (list, getKey, createRow, patchRow, scope) => {
        if (typeof reconcileKeyedRows === "function") {
          reconcileKeyedRows(body, list, getKey, createRow, patchRow, { scope });
          return;
        }
        body.innerHTML = "";
        list.forEach((it, idx) => {
          const node = createRow(it, idx, String(getKey(it, idx)));
          if (node) body.appendChild(node);
        });
      };

      if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
        const notifKind = state.hubNotifSub;
        const st = state.notifData[notifKind];
        if (st.loading && st.items.length === 0) {
          delete body._nscReconcileScope;
          body.innerHTML = `<div class="nsc-empty-state">正在加载通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          if (preserveHubNotifBody) body.innerHTML = "";
          delete body._nscReconcileScope;
          if (body.dataset) body.dataset.nscHubNotifSub = notifKind;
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
        if (body.dataset) body.dataset.nscHubNotifSub = notifKind;
        const createHubNotifRow = (it, _idx, rowKey) => {
          const row = document.createElement("div");
          if (row.dataset) row.dataset.rowKey = rowKey;
          row._nscNotifItem = it;
          row._nscNotifKind = notifKind;
          row.className = "nsc-hub-row" + (it.viewed ? " is-read" : "");
          const safeNotifAv = (it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : "") || "/static/image/favicon/android-chrome-192x192.png";
          row.innerHTML = `
            <img src="${escHtml(safeNotifAv)}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.title)}</div>
              <div class="nsc-hub-row-sub">
                <span>${escHtml(it.author)} ${notifKind === "at-me" ? "@了你" : "回复了你"}</span>
                <span>#${escHtml(String(it.floorId || 0))}</span>
                ${it.timeText ? `<span class="nsc-hub-notif-time">${escHtml(it.timeText)}</span>` : ""}
              </div>
            </div>
            ${notificationReadBadgeHtml(it)}
          `;
          row._nscHubReadState = Boolean(it.viewed);
          row.addEventListener("click", () => {
            const curIt = row._nscNotifItem || it;
            const curKind = row._nscNotifKind || notifKind;
            const wasUnread = !curIt.viewed;
            state.selectedNotifKey = curIt.rowKey;
            closeHub();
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
              if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(curIt.rowKey);
              markNotificationViewed(curKind, curIt);
            }
            switchChannel(curKind, false, { skipUnreadFetch: true, preserveSessionAnchors: true });
          });
          return row;
        };
        const patchHubNotifRow = (row, it, _idx, rowKey) => {
          row._nscNotifItem = it;
          row._nscNotifKind = notifKind;
          if (row.dataset) row.dataset.rowKey = rowKey;
          const isRead = Boolean(it.viewed);
          row.classList?.toggle?.("is-read", isRead);
          if (row._nscHubReadState !== isRead) {
            row._nscHubReadState = isRead;
            const oldBadge = typeof row.querySelector === "function" ? row.querySelector(".nsc-badge-dot, .nsc-badge-read, .nsc-badge-delta") : null;
            if (oldBadge && typeof oldBadge.outerHTML === "string") {
              oldBadge.outerHTML = notificationReadBadgeHtml(it);
            }
          }
          const titleEl = row.querySelector?.(".nsc-hub-row-title");
          if (titleEl && titleEl.textContent !== it.title) titleEl.textContent = it.title;
          const timeEl = typeof row.querySelector === "function" ? row.querySelector(".nsc-hub-row-sub .nsc-hub-notif-time") : null;
          if (timeEl && it.timeText && timeEl.textContent !== it.timeText) {
            timeEl.textContent = it.timeText;
          }
        };
        reconcileHubList(sortedNotifs, (it) => it.rowKey, createHubNotifRow, patchHubNotifRow, `hub-notif:${notifKind}`);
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
          delete body._nscReconcileScope;
          body.innerHTML = `<div class="nsc-empty-state">正在读取私信会话...</div>`;
          return;
        }
        if (st.items.length === 0) {
          if (preserveHubNotifBody) body.innerHTML = "";
          delete body._nscReconcileScope;
          if (body.dataset) body.dataset.nscHubNotifSub = "pm";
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
        if (body.dataset) body.dataset.nscHubNotifSub = "pm";
        const createHubPmRow = (it, _idx, rowKey) => {
          const row = document.createElement("div");
          if (row.dataset) row.dataset.rowKey = rowKey;
          row._nscPmItem = it;
          row.className = "nsc-hub-row" + (!it.unread ? " is-read" : "");
          const safePmAv = (it.avatar && typeof safeUrl === "function" ? safeUrl(it.avatar, true) : "") || "/static/image/favicon/android-chrome-192x192.png";
          row.innerHTML = `
            <img src="${escHtml(safePmAv)}" loading="lazy" decoding="async" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex:0 0 32px;" />
            <div class="nsc-hub-row-main">
              <div class="nsc-hub-row-title">${escHtml(it.name)}</div>
              <div class="nsc-hub-row-sub"><span>${escHtml(it.content || "(无正文)")}</span><span>${escHtml(it.timeText || "")}</span></div>
            </div>
            ${it.unread ? `<span class="nsc-badge-dot" style="margin-top:0;"></span>` : `<span class="nsc-badge-read">已读</span>`}
          `;
          row._nscHubPmUnread = Boolean(it.unread);
          row.addEventListener("click", () => {
            const curIt = row._nscPmItem || it;
            closeHub();
            if (curIt.unread && typeof addSessionReadAnchor === "function") addSessionReadAnchor(`pm:${curIt.uid}`);
            switchChannel("pm", false, { skipUnreadFetch: true, preserveSessionAnchors: true });
            openPmConversation(curIt);
          });
          return row;
        };
        const patchHubPmRow = (row, it, _idx, rowKey) => {
          row._nscPmItem = it;
          if (row.dataset) row.dataset.rowKey = rowKey;
          const isUnread = Boolean(it.unread);
          row.classList?.toggle?.("is-read", !isUnread);
          const titleEl = row.querySelector?.(".nsc-hub-row-title");
          if (titleEl && titleEl.textContent !== it.name) titleEl.textContent = it.name;
          const subSpans = row.querySelectorAll?.(".nsc-hub-row-sub span");
          if (subSpans && subSpans.length >= 2) {
            const nextText = it.content || "(无正文)";
            if (subSpans[0].textContent !== nextText) subSpans[0].textContent = nextText;
            const nextTime = it.timeText || "";
            if (subSpans[1].textContent !== nextTime) subSpans[1].textContent = nextTime;
          }
          if (row._nscHubPmUnread !== isUnread) {
            row._nscHubPmUnread = isUnread;
            const oldBadge = row.querySelector?.(".nsc-badge-dot, .nsc-badge-read");
            if (oldBadge && typeof oldBadge.outerHTML === "string") {
              oldBadge.outerHTML = isUnread
                ? `<span class="nsc-badge-dot" style="margin-top:0;"></span>`
                : `<span class="nsc-badge-read">已读</span>`;
            }
          }
        };
        reconcileHubList(sortedPms, (it) => `pm:${it.uid}`, createHubPmRow, patchHubPmRow, "hub-notif:pm");
        appendNotificationStatus(body, "pm");
      } else {
        const st = state.sysNoticeList;
        if (st.loading && st.items.length === 0) {
          delete body._nscReconcileScope;
          body.innerHTML = `<div class="nsc-empty-state">正在读取系统通知...</div>`;
          return;
        }
        if (st.items.length === 0) {
          if (preserveHubNotifBody) body.innerHTML = "";
          delete body._nscReconcileScope;
          if (body.dataset) body.dataset.nscHubNotifSub = "sys-notice";
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "暂无系统通知";
          body.appendChild(empty);
          appendNotificationStatus(body, "sys-notice");
          return;
        }
        const grouped = typeof groupAndFilterSysNotices === "function"
          ? groupAndFilterSysNotices(st.items, state.sysNoticeFilter)
          : (typeof sortNotificationRows === "function" ? sortNotificationRows(st.items, "sys-notice") : [...st.items]);
        if (body.dataset) body.dataset.nscHubNotifSub = "sys-notice";
        if (grouped.length === 0) {
          delete body._nscReconcileScope;
          body.innerHTML = `<div class="nsc-empty-state">当前筛选没有通知</div>`;
          appendNotificationStatus(body, "sys-notice");
          restoreHubScroll();
          return;
        }
        const getHubSysKey = (it) => {
          const ids = Array.isArray(it.ids) && it.ids.length > 0 ? it.ids : (it.id ? [it.id] : []);
          return `sys:${ids.join(",") || it.id}`;
        };
        const createHubSysCard = (it, _idx, sysRowKey) => {
          const actorAvatar = (it.actorAvatar && typeof safeUrl === "function" ? safeUrl(it.actorAvatar, true) : "") || "/avatar/5230.png";
          const actorName = it.actorName || "系统通知";
          const isMergedLikeLeg = Array.isArray(it.mergedKinds) && it.mergedKinds.includes("upvote") && it.mergedKinds.includes("reward");
          const badgesHtml = isMergedLikeLeg
            ? `<span class="nsc-sn-kw-comment" title="点赞"><span class="nsc-sn-kw-icon" aria-hidden="true">${ICONS.like}</span></span><span class="nsc-sn-kw-reward" title="投喂鸡腿"><span class="nsc-sn-kw-icon" aria-hidden="true">${ICONS.leg}</span></span>`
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
          if (card.dataset) card.dataset.rowKey = sysRowKey;
          card._nscSysItem = it;
          card._nscHubSysUnread = Boolean(it.unread);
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
              const curRk = card.dataset?.rowKey || sysRowKey;
              state.selectedNotifKey = curRk;
              closeHub();
              openPostInChat({
                postId: pEl.dataset.pid,
                url: pEl.getAttribute("href"),
                title: pEl.textContent.trim(),
                targetFloor: curSn.floorId ? String(curSn.floorId) : "",
              });
              if (curSn.unread && curIds.length) {
                if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(curRk);
                markSysNoticesRead(curIds);
              }
              switchChannel("sys-notice", false, { skipUnreadFetch: true, preserveSessionAnchors: true });
            });
          });
          card.addEventListener("click", () => {
            const curSn = card._nscSysItem || it;
            const curIds = Array.isArray(curSn.ids) && curSn.ids.length > 0 ? curSn.ids : (curSn.id ? [curSn.id] : []);
            const curRk = card.dataset?.rowKey || sysRowKey;
            state.selectedNotifKey = curRk;
            if (curSn.firstPost) {
              const curSafeUrl = (typeof safeUrl === "function" ? safeUrl(curSn.firstPost.url, true) : curSn.firstPost.url) || "/";
              closeHub();
              openPostInChat({
                postId: curSn.firstPost.postId,
                url: curSafeUrl,
                title: curSn.firstPost.title,
                targetFloor: curSn.floorId ? String(curSn.floorId) : "",
              });
              if (curSn.unread && curIds.length) {
                if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(curRk);
                markSysNoticesRead(curIds);
              }
              switchChannel("sys-notice", false, { skipUnreadFetch: true, preserveSessionAnchors: true });
            } else if (curSn.unread && curIds.length) {
              if (typeof addSessionReadAnchor === "function") addSessionReadAnchor(curRk);
              card.classList?.add?.("is-read");
              card._nscHubSysUnread = false;
              const dot = card.querySelector?.(".nsc-badge-dot");
              if (dot && typeof dot.outerHTML === "string") dot.outerHTML = `<span class="nsc-badge-read">已读</span>`;
              markSysNoticesRead(curIds);
            }
          });
          return card;
        };
        const patchHubSysCard = (card, it, _idx, sysRowKey) => {
          card._nscSysItem = it;
          if (card.dataset) card.dataset.rowKey = sysRowKey;
          const isUnread = Boolean(it.unread);
          card.classList?.toggle?.("is-read", !isUnread);
          if (card._nscHubSysUnread !== isUnread) {
            card._nscHubSysUnread = isUnread;
            const timeEl = card.querySelector?.(".nsc-sn-time");
            const oldBadge = timeEl?.querySelector?.(".nsc-badge-dot, .nsc-badge-read");
            if (oldBadge && typeof oldBadge.outerHTML === "string") {
              oldBadge.outerHTML = isUnread
                ? `<span class="nsc-badge-dot" style="margin-top:0;" title="未读"></span>`
                : `<span class="nsc-badge-read">已读</span>`;
            }
          }
          if (it.firstPost && it.firstPost.title) {
            const postEl = card.querySelector?.(".nsc-sn-post");
            if (postEl && postEl.textContent !== it.firstPost.title) {
              postEl.textContent = it.firstPost.title;
            }
          }
        };
        reconcileHubList(grouped, getHubSysKey, createHubSysCard, patchHubSysCard, "hub-notif:sys-notice");
        appendNotificationStatus(body, "sys-notice");
      }
      restoreHubScroll();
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
            <button type="button" class="nsc-mini-btn nsc-index-stop-btn" id="nsc-hub-stop-btn" title="停止索引" style="display:none;">停止</button>
            <button type="button" class="nsc-icon-refresh-btn" id="nsc-hub-ref-btn" title="刷新" aria-label="刷新">${ICONS.refresh}</button>
          </div>
        `;
        const inputEl = subbar.querySelector(".nsc-search-input");
        const clearBtn = subbar.querySelector(".nsc-search-clear");
        const fullBtn = subbar.querySelector("#nsc-hub-full-btn");
        const syncBtn = subbar.querySelector("#nsc-hub-sync-btn");
        const stopBtn = subbar.querySelector("#nsc-hub-stop-btn");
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
        if (stopBtn) {
          stopBtn.addEventListener("click", () => {
            const curSt = getHubKindSt();
            if (curSt) {
              abortControlledIndex(curSt);
              renderUserHubIfOpen();
            }
          });
        }
        refBtn.addEventListener("click", () => {
          const curSt = getHubKindSt();
          if (curSt && (curSt.fullIndexed || (Number(curSt.page) || 0) > 1)) {
            runHubFullIndex(kind, "sync");
            return;
          }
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
      const stopBtn = subbar.querySelector("#nsc-hub-stop-btn");
      if (stopBtn) {
        stopBtn.style.display = st.fullLoading ? "inline-flex" : "none";
      }
      const refBtn = subbar.querySelector("#nsc-hub-ref-btn");
      if (refBtn) {
        const isBusy = Boolean(st.loading || st.fullLoading);
        refBtn.classList.toggle("is-spinning", Boolean(st.loading || (st.fullLoading && st._indexMode === "sync")));
        refBtn.disabled = isBusy;
        refBtn.title = isBusy ? "加载中..." : (st.fullIndexed || (Number(st.page) || 0) > 1 ? "增量刷新最新内容（保留全量索引）" : "刷新");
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
        <div class="nsc-hub-kpi-chip"><div class="nsc-hub-kpi-chip-top">${ICONS.plus}<span class="nsc-hub-kpi-chip-lbl">已载收入</span></div><div class="nsc-hub-kpi-chip-val" style="color:var(--nsc-success, #16a34a);">+${gain}</div></div>
        <div class="nsc-hub-kpi-chip"><div class="nsc-hub-kpi-chip-top">${ICONS.minus}<span class="nsc-hub-kpi-chip-lbl">已载支出</span></div><div class="nsc-hub-kpi-chip-val" style="color:var(--nsc-danger, #ff3b30);">-${spend}</div></div>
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
        const rawDelta = Number(it.diff ?? it.amount ?? it.stardust ?? it.count ?? 0);
        const amt = Math.abs(rawDelta || 1);
        const isRecvQuery = st.mode === "recv";
        const peerId = String(isRecvQuery ? (it.peer_id || "") : (it.member_id || "")).trim();
        const rawType = String(it.type || "").toLowerCase();
        const refId = parseInt(it.ref_id || it.refId || 0, 10);
        const isUpvote = refId === 10 || rawType.includes("upvote") || rawType.includes("like") || Boolean(it.comment_id);
        const cachedPeer = (peerId && (typeof isSafeDictKey !== "function" || isSafeDictKey(peerId)) && state.userCache && Object.prototype.hasOwnProperty.call(state.userCache, peerId))
          ? state.userCache[peerId]
          : null;
        const resolvedName = (isRecvQuery ? it.peer_name : it.member_name) || (cachedPeer && cachedPeer.name && cachedPeer.name !== "Seeker" ? cachedPeer.name : "");
        if (peerId && !resolvedName) unresolvedUids.add(peerId);

        const displayName = resolvedName || (peerId ? `用户 #${peerId}` : "系统");
        let typeMeta;
        let deltaCls = "pos";
        let deltaText = `+${amt}`;
        if (isUpvote) {
          if (isRecvQuery) {
            typeMeta = { label: "收到点赞", toneCls: "is-tone-upvote-in", tagCls: "is-upvote-in" };
            deltaCls = "pos";
            deltaText = `+${amt}`;
          } else {
            typeMeta = { label: "送出点赞", toneCls: "is-tone-upvote-out", tagCls: "is-upvote-out" };
            deltaCls = "";
            deltaText = "赞";
          }
        } else if (isRecvQuery) {
          // member_id=uid 账簿中 diff<0 为本人转出，diff>=0 为本人收款
          if (rawDelta < 0) {
            typeMeta = { label: "送出转账", toneCls: "is-tone-transfer-out", tagCls: "is-transfer-out" };
            deltaCls = "neg";
            deltaText = `-${amt}`;
          } else {
            typeMeta = { label: "收到转账", toneCls: "is-tone-transfer-in", tagCls: "is-transfer-in" };
            deltaCls = "pos";
            deltaText = `+${amt}`;
          }
        } else {
          // peer_id=uid 镜像行中 diff 是对方(member_id)的增减：对方 +amt 表示我方送出，对方 -amt 表示我方收到
          if (rawDelta < 0) {
            typeMeta = { label: "收到转账", toneCls: "is-tone-transfer-in", tagCls: "is-transfer-in" };
            deltaCls = "pos";
            deltaText = `+${amt}`;
          } else {
            typeMeta = { label: "送出转账", toneCls: "is-tone-transfer-out", tagCls: "is-transfer-out" };
            deltaCls = "neg";
            deltaText = `-${amt}`;
          }
        }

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
          <span class="nsc-hub-delta${deltaCls ? " " + deltaCls : ""}"${!deltaCls ? ` style="color:var(--nsc-muted);"` : ""}>${escHtml(deltaText)}</span>
        `;
        const avEl = row.querySelector(".nsc-hub-row-av");
        if (avEl && peerId) {
          avEl.addEventListener("click", (e) => {
            e.stopPropagation();
            const livePeer = (typeof isSafeDictKey !== "function" || isSafeDictKey(peerId)) && Object.prototype.hasOwnProperty.call(state.userCache, peerId) ? state.userCache[peerId] : null;
            const curName = (livePeer && livePeer.name) || displayName;
            openUserProfileModal({ uid: peerId, name: curName });
          });
        }
        row.addEventListener("click", () => {
          if (it.post_id) {
            closeHub();
            openPostInChat({ postId: String(it.post_id), url: `/post-${it.post_id}-1`, title: `帖子 #${it.post_id}` });
          } else if (peerId) {
            const livePeer = (typeof isSafeDictKey !== "function" || isSafeDictKey(peerId)) && Object.prototype.hasOwnProperty.call(state.userCache, peerId) ? state.userCache[peerId] : null;
            const curName = (livePeer && livePeer.name) || displayName;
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
          state._hubFansAutoPausedScope = "";
          const tStore = m.id === "follow" ? state.followData : state.fansData;
          renderUserHub();
          if (!tStore.loaded && !tStore.loading) {
            fetchFansOrFollow(m.id).then(() => {
              renderUserHubIfOpen();
              maybeAutoQueryHubFans(m.id);
            });
          } else {
            maybeAutoQueryHubFans(m.id);
          }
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
      batchBtn.dataset.nscBatchBtn = "1";
      const batchUi = formatBatchButtonState(state.batchQuery);
      batchBtn.className = "nsc-ns-switch-item" + (state.batchQuery.running ? " is-active" : "");
      batchBtn.title = batchUi.title;
      batchBtn.textContent = batchUi.text;
      batchBtn.addEventListener("click", () => runBatchLastSpeakQuery(store.items, {
        auto: false,
        scopeKey: `hub:${subMode}`,
      }));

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
      refBtn.addEventListener("click", () => fetchFansOrFollow(subMode).then(() => {
        renderUserHubIfOpen();
        maybeAutoQueryHubFans(subMode);
      }));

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
        const readSpeakTs = (uObj) => {
          const k = uObj && uObj.uid ? String(uObj.uid) : "";
          if (!k || (typeof isSafeDictKey === "function" && !isSafeDictKey(k)) || !Object.prototype.hasOwnProperty.call(state.lastSpeakCache, k)) return 0;
          return (state.lastSpeakCache[k] && state.lastSpeakCache[k].timestampMs) || 0;
        };
        items.sort((a, b) => readSpeakTs(b) - readSpeakTs(a));
      }
      const grid = document.createElement("div");
      grid.className = "nsc-hub-fan-grid";
      items.forEach((u) => {
        const uKey = u.uid ? String(u.uid) : "";
        const cachedSpeak = (uKey && (typeof isSafeDictKey !== "function" || isSafeDictKey(uKey)) && Object.prototype.hasOwnProperty.call(state.lastSpeakCache, uKey))
          ? state.lastSpeakCache[uKey]
          : null;
        const card = document.createElement("div");
        card.className = "nsc-hub-row";
        if (uKey) card.setAttribute("data-nsc-speak-uid", uKey);
        card._nscSpeakUser = u;
        card.style.marginBottom = "0";
        card.style.flexDirection = "column";
        card.style.alignItems = "stretch";
        card.style.gap = "6px";
        const avFallback = u.uid ? `/avatar/${u.uid}.png` : "/static/image/favicon/android-chrome-192x192.png";
        const avatarSrc = (u.avatar && typeof safeUrl === "function" ? safeUrl(u.avatar, true) : "") || avFallback;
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
            if (uKey && (typeof isSafeDictKey !== "function" || isSafeDictKey(uKey))) delete state.lastSpeakCache[uKey];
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
          speakBox.onclick = (e) => {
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
          };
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
      const attUid = state.currentUserId;
      const attCkToday = (
        state.checkinToday &&
        state.checkinToday.date === todayStr &&
        (!attUid || !state.checkinToday.uid || String(state.checkinToday.uid) === String(attUid))
      ) ? state.checkinToday : null;
      const signedToday = isCheckinDoneForUidToday(attUid, todayStr) || Boolean(attCkToday);
      const todayGain =
        attCkToday && attCkToday.gain !== null
          ? attCkToday.gain
          : (res && res.gain !== undefined ? Number(res.gain) : null);
      const todayCurrent =
        attCkToday && attCkToday.current !== null
          ? attCkToday.current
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
        body.innerHTML = `<div class="nsc-empty-state is-danger">读取账号进度失败：${escHtml(st.error)}</div>`;
        return;
      }
      const info = (st.data && st.data.info) || {};
      const quotaBars = st.data?.bars || [];

      const effProgressLv = typeof resolveEffectiveLevel === "function" ? resolveEffectiveLevel(info.level, info.legs) : null;
      const progressLvLabel = (effProgressLv && effProgressLv.label) || info.level || "--";
      const lvNum = effProgressLv && effProgressLv.tier > 0
        ? effProgressLv.tier
        : (typeof getLevelTierNumber === "function" ? getLevelTierNumber(progressLvLabel) : 0);
      const lvTipAttr = effProgressLv && effProgressLv.tooltip ? ` title="${escHtml(effProgressLv.tooltip)}"` : "";
      const kpis = [
        { lbl: "当前等级", valHtml: `<span class="nsc-lv-pill"${lvNum > 0 ? ` data-lv="${lvNum}"` : ""}${lvTipAttr} style="font-size:12.5px;padding:2px 9px;">${escHtml(progressLvLabel)}</span>`, icon: ICONS.award },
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

  function isHubFansScopeActive(subMode) {
    const bd = typeof document !== "undefined" && typeof document.getElementById === "function"
      ? document.getElementById("nsc-hub-backdrop")
      : null;
    if (!bd || !bd.classList || !bd.classList.contains("is-open")) return false;
    return state.hubTab === "fans" && (state._hubFansMode || "fans") === subMode;
  }

  function maybeAutoQueryHubFans(subMode = state._hubFansMode || "fans") {
    const mode = subMode === "follow" ? "follow" : "fans";
    const scopeKey = `hub:${mode}`;
    if (!isHubFansScopeActive(mode)) return;
    if (state._hubFansAutoPausedScope === scopeKey) return;
    const store = mode === "follow" ? state.followData : state.fansData;
    if (!store || !Array.isArray(store.items) || store.items.length === 0) return;
    runBatchLastSpeakQuery(store.items, {
      auto: true,
      scopeKey,
      maxAutoItems: BATCH_AUTO_MAX_ITEMS,
      isStillActive: () => isHubFansScopeActive(mode),
    });
  }

  function closeUserHubModal() {
    clearHubPointerGuard({ flush: false });
    if (state.batchQuery && state.batchQuery.running && state.batchQuery.auto) {
      abortBatchLastSpeakQuery();
    }
    const bd = document.getElementById("nsc-hub-backdrop");
    if (!bd) return;
    const sdDrawer = typeof bd.querySelector === "function" ? bd.querySelector("#nsc-sd-drawer") : null;
    if (sdDrawer && sdDrawer.classList) sdDrawer.classList.remove("is-open");
    const hubBody = typeof bd.querySelector === "function" ? bd.querySelector("#nsc-hub-body") : null;
    if (hubBody && typeof clearSpaceTimeScope === "function") clearSpaceTimeScope(hubBody);
    bd.classList.remove("is-open");
    for (const k of ["posts", "comments", "collections", "credit", "board"]) {
      abortControlledIndex(state.hubData?.[k]);
    }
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
    if (tab !== "fans" && state.batchQuery && state.batchQuery.running && state.batchQuery.auto) {
      abortBatchLastSpeakQuery();
    }
    state.hubTab = tab;
    bd.classList.add("is-open");

    if (tab === "notif") {
      clearHubPointerGuard({ flush: false });
      if (typeof clearSessionReadAnchors === "function") clearSessionReadAnchors();
      if ((Number(state.unreadCounts.reply) || 0) > 0) state.hubNotifSub = "reply-me";
      else if ((Number(state.unreadCounts.atMe) || 0) > 0) state.hubNotifSub = "at-me";
      else if ((Number(state.unreadCounts.message) || 0) > 0) state.hubNotifSub = "pm";
      else if ((Number(state.unreadCounts.sysNotice) || 0) > 0) state.hubNotifSub = "sys-notice";
      if (state.hubNotifSub === "at-me" || state.hubNotifSub === "reply-me") {
        if (typeof fetchNotifications === "function") fetchNotifications(state.hubNotifSub, false, null, { skipCounts: true });
      } else if (state.hubNotifSub === "pm") {
        if (typeof fetchPmList === "function") fetchPmList();
      } else if (state.hubNotifSub === "sys-notice") {
        if (typeof fetchSysNotices === "function") fetchSysNotices(false);
      }
      if (state.hubNotifSub !== "reply-me" && !state.notifData["reply-me"].loaded && typeof fetchNotifications === "function") fetchNotifications("reply-me", true, null, { skipCounts: true });
      if (state.hubNotifSub !== "at-me" && !state.notifData["at-me"].loaded && typeof fetchNotifications === "function") fetchNotifications("at-me", true, null, { skipCounts: true });
      if (state.hubNotifSub !== "pm" && !state.pmList.loaded && typeof fetchPmList === "function") fetchPmList(true);
      if (state.hubNotifSub !== "sys-notice" && !state.sysNoticeList.loaded && typeof fetchSysNotices === "function") fetchSysNotices(true);
      if (typeof fetchUnreadCounts === "function") fetchUnreadCounts(state.hubNotifSub);
    } else if (tab === "posts" || tab === "comments" || tab === "collections") {
      ensureHubContentLoaded(tab);
    } else if (tab === "credit" && state.hubData.credit.items.length === 0) {
      loadHubCredit(true);
    } else if (tab === "stardust" && state.hubStardustView !== "analytics" && state.hubData.stardust.items.length === 0) {
      loadHubStardust(true);
    } else if (tab === "fans") {
      state._hubFansAutoPausedScope = "";
      if (!state.fansData.loaded && !state.fansData.loading) {
        fetchFansOrFollow("fans").then(() => {
          renderUserHubIfOpen();
          maybeAutoQueryHubFans("fans");
        });
      }
      if (!state.followData.loaded && !state.followData.loading) {
        fetchFansOrFollow("follow").then(() => {
          renderUserHubIfOpen();
          maybeAutoQueryHubFans("follow");
        });
      }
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
    if (tab === "fans") {
      maybeAutoQueryHubFans(state._hubFansMode || "fans");
    }
  }

  function canOpenStardustAnalytics() {
    const sv = state.registry && state.registry.hubSubViews && state.registry.hubSubViews.stardust;
    if (!sv || typeof sv.openForTarget !== "function") return false;
    if (typeof isPluginEnabled === "function") {
      if (!isPluginEnabled("plugins/core-hub-analytics.js")) return false;
    }
    return true;
  }

  function openStardustAnalyticsForUser(target) {
    const cleanUid = String((target && target.uid) || "").trim();
    if (!/^[1-9]\d*$/.test(cleanUid) || !canOpenStardustAnalytics()) return false;
    const sv = state.registry.hubSubViews.stardust;
    if (typeof closeUserProfileModal === "function") closeUserProfileModal();
    if (typeof closeUserSpaceModal === "function") closeUserSpaceModal();
    const ok = sv.openForTarget({ uid: cleanUid, name: (target && target.name) || "" });
    if (!ok) return false;
    state.hubStardustView = "analytics";
    openUserHubModal("stardust");
    return true;
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("profile-right", () => {
      _profileAuthGen++;
      _spaceTimeGeneration++;
      if (_stardustGuard) _stardustGuard.abort();
      if (_progressGuard) _progressGuard.abort();
      if (typeof abortBatchLastSpeakQuery === "function") {
        abortBatchLastSpeakQuery();
      } else if (state.batchQuery) {
        state.batchQuery.stopRequested = true;
        state.batchQuery.running = false;
      }
      state._hubFansAutoPausedScope = "";
      _firstCommentController?.abort();
      _firstCommentController = null;
      _firstCommentReads.clear();
      _firstCommentPages.clear();
      for (const job of _spaceTimePending.values()) { job.controller?.abort(); finishSpaceTime(job, null); }
      for (const t of _spaceTimeIdbTimers.values()) clearTimeout(t);
      _spaceTimeIdbTimers.clear();
      for (const body of _spaceTimeScopes.keys()) clearSpaceTimeScope(body);
      if (_spaceTimeTimer !== null) clearTimeout(_spaceTimeTimer);
      _spaceTimeTimer = null;
      _spaceTimeNext = 0;
      _spaceTimeCooldownUntil = 0;
      _spaceTimePages.clear();
      if (_fansGuards.fans) _fansGuards.fans.abort();
      if (_fansGuards.follow) _fansGuards.follow.abort();
      if (typeof closeUserSpaceModal === "function") closeUserSpaceModal();
      closeUserHubModal();
      closeBatchRatePopover();
      closeUserProfileModal();
      _nativeFollowController = null;
      for (const k of ["posts", "comments", "collections", "credit", "board"]) {
        const hs = state.hubData && state.hubData[k];
        if (!hs) continue;
        if (typeof abortControlledIndex === "function") abortControlledIndex(hs);
        if (hs._pageAbortCtrl) {
          try { hs._pageAbortCtrl.abort(); } catch (_) {}
          hs._pageAbortCtrl = null;
        }
      }
      if (typeof _userSpaceCache !== "undefined" && _userSpaceCache) {
        if (typeof _userSpaceCache.values === "function") {
          for (const entry of _userSpaceCache.values()) {
            for (const tabSt of [entry?.posts, entry?.comments]) {
              if (!tabSt) continue;
              if (typeof abortControlledIndex === "function") abortControlledIndex(tabSt);
              if (tabSt._pageAbortCtrl) {
                try { tabSt._pageAbortCtrl.abort(); } catch (_) {}
                tabSt._pageAbortCtrl = null;
              }
            }
          }
        }
        if (typeof _userSpaceCache.clear === "function") _userSpaceCache.clear();
      }
      _todayCheckinSyncDate = "";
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
