  // 个人中心统计分析插件：鸡腿 100 页统计 / 全量星辰账本分析器
  (function initHubAnalyticsPlugin() {
    const CREDIT_MAX_PAGES = 100;
    const STARDUST_PAGE_SIZE = 50;

    // =========================================================================
    // 1. 鸡腿 100 页账簿统计
    // =========================================================================
    function extractCreditRows(json) {
      if (!json || json.success === false) return [];
      const cand = [json.data, json.data?.list, json.data?.records, json.list, json.records];
      return cand.find(Array.isArray) || [];
    }

    function parseCreditRow(row) {
      if (!row) return null;
      if (Array.isArray(row)) {
        return {
          id: "",
          amount: Number(row[0]),
          balance: row[1] ?? "",
          reason: String(row[2] ?? "").trim(),
          ts: row[3] ?? "",
        };
      }
      return {
        id: row.id !== undefined && row.id !== null && row.id !== "" ? String(row.id) : "",
        amount: Number(row.amount ?? row.change ?? row.delta),
        balance: row.balance ?? row.remain ?? "",
        reason: String(row.reason ?? row.description ?? row.note ?? "").trim(),
        ts: row.created_at ?? row.time ?? row.timestamp ?? "",
      };
    }

    let _creditMemoItems = null;
    let _creditMemoLen = -1;
    let _creditMemoStats = null;

    function aggregateCreditStats(items) {
      const list = Array.isArray(items) ? items : [];
      if (_creditMemoItems === list && _creditMemoLen === list.length && _creditMemoStats) {
        return _creditMemoStats;
      }
      const stats = {
        totalGain: 0,
        totalSpend: 0,
        net: 0,
        replyReward: 0,
        replyCount: 0,
        postReward: 0,
        postCount: 0,
        signReward: 0,
        signDays: 0,
        avgSign: "0",
        signAmounts: Object.create(null),
        feedReceived: 0,
        feedSent: 0,
        otherGain: 0,
        feeders: Object.create(null),
      };

      for (const raw of list) {
        const parsed = parseCreditRow(raw);
        if (!parsed || Number.isNaN(parsed.amount)) continue;
        const { amount: val, reason } = parsed;
        if (val > 0) {
          stats.totalGain += val;
          if (reason.includes("回帖")) {
            stats.replyReward += val;
            stats.replyCount += 1;
          } else if (reason.includes("发帖")) {
            stats.postReward += val;
            stats.postCount += 1;
          } else if (reason.includes("签到")) {
            stats.signReward += val;
            stats.signDays += 1;
            stats.signAmounts[val] = (stats.signAmounts[val] || 0) + 1;
          } else if (reason.includes("投喂")) {
            stats.feedReceived += val;
            const m = reason.match(/^被(.+?)投喂鸡腿$/);
            const sender = m ? m[1] : reason;
            if (typeof isSafeDictKey !== "function" || isSafeDictKey(sender)) {
              stats.feeders[sender] = (stats.feeders[sender] || 0) + val;
            }
          } else {
            stats.otherGain += val;
          }
        } else {
          stats.totalSpend += Math.abs(val);
          if (reason.includes("投喂")) stats.feedSent += Math.abs(val);
        }
      }

      stats.net = stats.totalGain - stats.totalSpend;
      stats.avgSign = stats.signDays > 0 ? (stats.signReward / stats.signDays).toFixed(2) : "0";
      _creditMemoItems = list;
      _creditMemoLen = list.length;
      _creditMemoStats = stats;
      return stats;
    }

    const creditRowKey = (row) => {
      const p = parseCreditRow(row);
      if (!p) return "";
      if (p.id) return `id:${p.id}`;
      return `sig:${p.amount}|${p.balance}|${p.reason}|${p.ts}`;
    };

    function formatCreditStatusTitle(snap) {
      const items = snap.items || [];
      const donePages = snap.progress ? snap.progress.done : snap.page;
      const totalPages = (snap.progress && snap.progress.total) || CREDIT_MAX_PAGES;
      if (snap.running) return `正在拉取第 ${donePages} / ${totalPages} 页...（已获取 ${items.length} 条明细）`;
      if (items.length > 0) return `已汇总 ${snap.page} 页 · 共 ${items.length} 条明细`;
      return "点击右侧按钮拉取最多 100 页鸡腿账簿明细并生成统计报告";
    }

    const creditEngine = createFeedEngine({
      key: "hub-credit-100p",
      mutexGroup: "nodeseek-heavy-scan",
      delayMs: 150,
      keyOf: creditRowKey,
      async fetchPage({ page, signal }) {
        const req = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
        const resp = await req(`/api/account/credit/page-${page}`, {
          credentials: "include",
          signal,
        });
        if (!resp.ok) {
          throw new Error(resp.status === 429 ? "请求频率受限 (HTTP 429)，请稍后再试" : `第 ${page} 页拉取失败 (HTTP ${resp.status})`);
        }
        const json = await resp.json().catch(() => null);
        if (!json || json.success === false) {
          throw new Error((json && (json.message || json.error)) || `第 ${page} 页数据响应无效`);
        }
        const rows = extractCreditRows(json);
        return { rows, hasMore: rows.length >= 15 };
      },
      onUpdate() {
        if (state.hubTab !== "credit" || state.hubCreditView !== "analytics") return;
        const snap = creditEngine.getState();
        const statusEl = document.getElementById("nsc-credit-ana-status");
        const fillEl = document.getElementById("nsc-credit-ana-fill");
        if (snap.running && statusEl && fillEl) {
          const donePages = snap.progress ? snap.progress.done : snap.page;
          const totalPages = (snap.progress && snap.progress.total) || CREDIT_MAX_PAGES;
          const pct = totalPages > 0 ? Math.min(100, Math.round((donePages / totalPages) * 100)) : 0;
          statusEl.textContent = formatCreditStatusTitle(snap);
          fillEl.style.width = `${pct}%`;
          return;
        }
        renderUserHubIfOpen();
      },
    });

    function renderCreditAnalytics(body) {
      const snap = creditEngine.getState();
      const items = snap.items || [];
      const donePages = snap.progress ? snap.progress.done : snap.page;
      const totalPages = (snap.progress && snap.progress.total) || CREDIT_MAX_PAGES;
      const pct = totalPages > 0 ? Math.min(100, Math.round((donePages / totalPages) * 100)) : 0;

      const banner = document.createElement("div");
      banner.className = "nsc-ana-banner";
      banner.innerHTML = `
        <div style="flex:1;min-width:220px;">
          <div id="nsc-credit-ana-status" style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(formatCreditStatusTitle(snap))}</div>
          ${snap.error ? `<div style="font-size:11.5px;color:var(--nsc-danger, #ff3b30);margin-top:4px;">${escHtml(snap.error)}</div>` : ""}
          ${snap.running ? `<div class="nsc-ana-progress-track"><div class="nsc-ana-progress-fill" id="nsc-credit-ana-fill" style="width:${pct}%;"></div></div>` : ""}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="nsc-mac-btn${snap.running ? "" : " primary"}" id="nsc-credit-ana-act"${snap.running ? ' style="color:var(--nsc-danger, #ff3b30);"' : ""}>${snap.running ? "停止" : (items.length > 0 ? "重新统计" : "开始 100 页统计")}</button>
        </div>
      `;
      banner.querySelector("#nsc-credit-ana-act").addEventListener("click", () => {
        if (snap.running) creditEngine.abort();
        else creditEngine.runBatch({ maxPages: CREDIT_MAX_PAGES, delayMs: 150 });
      });
      body.appendChild(banner);

      if (items.length === 0) {
        if (!snap.running) {
          const empty = document.createElement("div");
          empty.className = "nsc-empty-state";
          empty.textContent = "尚未拉取统计数据，点击「开始 100 页统计」即可在后台快速汇总。";
          body.appendChild(empty);
        }
        return;
      }

      const stats = aggregateCreditStats(items);
      const green = "var(--nsc-success, #16a34a)";
      const red = "var(--nsc-danger, #ff3b30)";
      const kpiDefs = [
        ["总计获得鸡腿", `+${stats.totalGain}`, green],
        ["总计消耗鸡腿", `-${stats.totalSpend}`, red],
        ["净增鸡腿", stats.net >= 0 ? `+${stats.net}` : String(stats.net), stats.net >= 0 ? green : red],
        [`回帖奖励 (${stats.replyCount}次)`, `+${stats.replyReward}`, ""],
        [`发帖奖励 (${stats.postCount}次)`, `+${stats.postReward}`, ""],
        [`签到累计 (${stats.signDays}天 · 均${stats.avgSign})`, `+${stats.signReward}`, ""],
        ["被投喂总计", `+${stats.feedReceived}`, green],
        ["投喂支出总计", `-${stats.feedSent}`, red],
        ["其他收入", `+${stats.otherGain}`, ""],
      ];
      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-grid";
      kpi.innerHTML = kpiDefs
        .map(([lbl, val, color]) => `<div class="nsc-hub-kpi"><div class="nsc-hub-kpi-lbl">${escHtml(lbl)}</div><div class="nsc-hub-kpi-val"${color ? ` style="color:${color};"` : ""}>${escHtml(val)}</div></div>`)
        .join("");
      body.appendChild(kpi);

      const split = document.createElement("div");
      split.className = "nsc-ana-split";

      // 左卡片：签到手气分布
      const signCard = document.createElement("div");
      signCard.className = "nsc-ana-card";
      const signEntries = Object.entries(stats.signAmounts).sort((a, b) => Number(b[0]) - Number(a[0]));
      const maxSignTimes = signEntries.reduce((mx, [, t]) => Math.max(mx, t), 1);
      const signBodyHtml = signEntries.length === 0
        ? `<div style="font-size:12px;color:var(--nsc-muted);padding:12px 0;">暂无签到记录</div>`
        : signEntries.map(([legs, times]) => {
            const sharePct = stats.signDays > 0 ? ((times / stats.signDays) * 100).toFixed(1) : "0.0";
            const barPct = Math.max(4, Math.round((times / maxSignTimes) * 100));
            return `<div class="nsc-ana-bar-row"><div class="nsc-ana-bar-top"><span style="font-weight:600;color:var(--nsc-text);">+${escHtml(legs)} 鸡腿</span><span style="color:var(--nsc-muted);font-variant-numeric:tabular-nums;">${times} 天 (${sharePct}%)</span></div><div class="nsc-ana-bar-track"><div class="nsc-ana-bar-fill" style="width:${barPct}%;"></div></div></div>`;
          }).join("");
      signCard.innerHTML = `
        <div class="nsc-ana-card-title">
          <span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.leg}</span><span>签到手气分布</span></span>
          <span style="font-size:11.5px;font-weight:500;color:var(--nsc-muted);font-variant-numeric:tabular-nums;">共 ${stats.signDays} 天 · 均 ${escHtml(stats.avgSign)}/天</span>
        </div>
        <div>${signBodyHtml}</div>
      `;

      // 右卡片：投喂大佬排行榜（单次事件委托）
      const feederCard = document.createElement("div");
      feederCard.className = "nsc-ana-card";
      const sortedFeeders = Object.entries(stats.feeders).sort((a, b) => b[1] - a[1]);
      const topFeeders = sortedFeeders.slice(0, 20);
      const feederRowsHtml = topFeeders.length === 0
        ? `<div style="font-size:12px;color:var(--nsc-muted);padding:12px 0;">暂无投喂收入记录</div>`
        : topFeeders.map(([user, count], idx) => {
            const rank = idx + 1;
            const rankCls = rank <= 3 ? `rank${rank}` : "";
            const cachedUid = findCachedUidByName(user);
            const avatarHtml = cachedUid
              ? `<img src="/avatar/${escHtml(cachedUid)}.png" loading="lazy" decoding="async" style="width:26px;height:26px;border-radius:7px;object-fit:cover;flex:0 0 26px;background:var(--nsc-hover);" />`
              : `<span style="width:26px;height:26px;border-radius:7px;background:var(--nsc-accent-soft);color:var(--nsc-accent);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:0 0 26px;">${escHtml((user || "S").slice(0, 1).toUpperCase())}</span>`;
            return `<div class="nsc-hub-row" data-feeder-user="${escHtml(user)}" data-feeder-uid="${escHtml(cachedUid || "")}" style="margin-bottom:0;padding:7px 10px;" title="${cachedUid ? "点击查看个人名片" : "点击复制用户名"}"><span class="nsc-board-rank ${rankCls}">${rank}</span>${avatarHtml}<div class="nsc-hub-row-main"><div class="nsc-hub-row-title">${escHtml(user)}</div></div><span class="nsc-board-gain ${rankCls}" style="color:${rank <= 3 ? "" : green};" data-feeder-amt>+${count}</span></div>`;
          }).join("");
      feederCard.innerHTML = `
        <div class="nsc-ana-card-title">
          <span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.award}</span><span>投喂大佬排行榜</span></span>
          <span style="font-size:11.5px;font-weight:500;color:var(--nsc-muted);font-variant-numeric:tabular-nums;">共 ${sortedFeeders.length} 位${sortedFeeders.length > 20 ? " (Top 20)" : ""}</span>
        </div>
        <div class="nsc-ana-feeder-list">${feederRowsHtml}</div>
      `;
      feederCard.querySelector(".nsc-ana-feeder-list").addEventListener("click", async (e) => {
        const row = e.target && e.target.closest ? e.target.closest(".nsc-hub-row[data-feeder-user]") : null;
        if (!row) return;
        const user = row.dataset.feederUser || "";
        const uid = row.dataset.feederUid || "";
        if (uid && typeof openUserProfileModal === "function") {
          openUserProfileModal({ uid, name: user });
          return;
        }
        if (user && await copyTextToClipboard(user)) {
          const badge = row.querySelector("[data-feeder-amt]");
          if (badge) {
            const orig = badge.textContent;
            badge.textContent = "已复制";
            setTimeout(() => { if (badge.isConnected) badge.textContent = orig; }, 1400);
          }
        }
      });

      split.appendChild(signCard);
      split.appendChild(feederCard);
      body.appendChild(split);
    }

    registerHubSubView("credit", {
      render(body) {
        renderCreditAnalytics(body);
      },
    });

    // =========================================================================
    // 2. 全量星辰账本分析器（支持任意用户查询 + 分 UID 缓存 + 双向转账分类 + 侧滑预览抽屉）
    // =========================================================================
    const STARDUST_CACHE_MAX_USERS = 20;
    const STARDUST_CACHE_SCHEMA_VERSION = 2;
    const STARDUST_FAIL_UID_TTL_MS = 10 * 60 * 1000;
    const _stardustUidCache = new Map();
    const _sdIdbChecked = new Set();
    const _sdIdbLoading = new Set();
    const _sdTargetGuard = typeof createLatestGuard === "function" ? createLatestGuard() : null;

    function setStardustMemCache(suid, entry) {
      if (!suid) return;
      if (_stardustUidCache.has(suid)) _stardustUidCache.delete(suid);
      _stardustUidCache.set(suid, entry);
      if (_stardustUidCache.size > STARDUST_CACHE_MAX_USERS) {
        const oldest = _stardustUidCache.keys().next().value;
        if (oldest !== undefined) {
          _stardustUidCache.delete(oldest);
          _sdIdbChecked.delete(oldest);
        }
      }
    }

    const stardustUi = {
      filter: "all",
      search: "",
      sortKey: "time",
      sortDir: "desc",
      visibleCount: STARDUST_PAGE_SIZE,
      rankCat: "upvote_in",
      showRank: true,
      failedUids: new Map(),
      resolveQueue: [],
      pendingResolveSet: new Set(),
      resolvingWorker: false,
      myUid: null,
      resolvingSelfUid: false,
      targetUid: "",
      targetInput: "",
      targetError: "",
      resolvingTarget: false,
      runCtx: null,
      lastTableHost: null,
      lastRecords: [],
      drawerSeq: 0,
    };

    function formatExactTime(val) {
      if (!val) return "-";
      const ms = typeof parseFlexibleDate === "function"
        ? parseFlexibleDate(val)
        : (typeof val === "number" ? (val > 1e11 ? val : val * 1000) : 0);
      if (!ms || Number.isNaN(ms)) return String(val);
      const d = new Date(ms);
      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }

    function extractAmount(r) {
      const priorityKeys = [
        "diff", "amount", "stardust", "stardusts", "count", "delta", "value", "points",
        "num", "quantity", "change", "trade_stardust", "credit", "score", "gain",
      ];
      let sawZeroPriority = false;
      for (const k of priorityKeys) {
        if (r[k] !== undefined && r[k] !== null && r[k] !== "") {
          const num = parseFloat(String(r[k]).replace(/[^\d.-]/g, ""));
          if (!Number.isNaN(num)) {
            if (num !== 0) return num;
            sawZeroPriority = true;
          }
        }
      }
      if (sawZeroPriority) return 0;

      const ignoreKeys = new Set([
        "id", "_id", "member_id", "memberId", "peer_id", "peerId", "ref_id", "refId",
        "post_id", "postId", "comment_id", "commentId",
        "created_at", "updated_at", "timestamp", "time", "status", "code",
        "floor", "balance", "remain", "type", "_querySide",
      ]);
      for (const [k, v] of Object.entries(r)) {
        if (!ignoreKeys.has(k)) {
          if (typeof v === "number" && v !== 0) return v;
          if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) {
            const parsed = parseFloat(v.trim());
            if (!Number.isNaN(parsed) && parsed !== 0) return parsed;
          }
        }
      }
      return 0;
    }

    function extractBalance(r) {
      const keys = [
        "balance", "current_balance", "remain", "remain_stardust", "after_balance",
        "user_balance", "stardust_balance", "current_stardust", "after", "current",
        "user_stardust", "total", "cur_balance", "post_balance", "remained", "available",
        "total_stardust",
      ];
      for (const k of keys) {
        if (r[k] !== undefined && r[k] !== null && r[k] !== "") {
          const num = parseFloat(String(r[k]).replace(/[^\d.-]/g, ""));
          if (!Number.isNaN(num) && num >= 0) return num;
        }
      }
      return null;
    }

    function stardustRecordKey(r) {
      const side = r._querySide || "recv";
      const rawCreatedAt = typeof parseFlexibleDate === "function"
        ? parseFlexibleDate(r.created_at)
        : (typeof r.created_at === "number" ? (r.created_at > 1e11 ? r.created_at : r.created_at * 1000) : 0);
      const base = (r.id !== undefined && r.id !== null && r.id !== "")
        ? String(r.id)
        : `${rawCreatedAt || 0}_${r.peer_id || ""}_${r.member_id || ""}`;
      return `${side}:${base}`;
    }

    function normalizeStardustRecords(rawRows, selfUid) {
      const uidNum = Number(selfUid) || 0;
      const list = [];
      const seenKeys = new Set();

      for (const r of rawRows || []) {
        const mId = r.member_id ? parseInt(r.member_id, 10) : 0;
        const pId = r.peer_id ? parseInt(r.peer_id, 10) : 0;
        const rawType = String(r.type || "").toLowerCase();
        const refId = parseInt(r.ref_id || r.refId || 0, 10);
        const extractedNum = extractAmount(r);
        const isUpvote = (refId === 10) || rawType.includes("upvote") || rawType.includes("like") || Boolean(r.comment_id);
        const side = r._querySide || "recv";

        // 复式账簿去重：NodeSeek 转账会为双方各生成一条独立 id 记录（member_id=uid 已完整覆盖收入 diff>0 与支出 diff<0）；
        // peer_id=uid（side==="sent"）仅用于补齐单式记录的「送出点赞」，丢弃转账镜像行且必须在 seenKeys 写入前过滤，防自转乱序误吞。
        if (!isUpvote) {
          if (side === "sent") continue;
          if (uidNum > 0 && mId > 0 && mId !== uidNum && pId === uidNum) continue;
        }

        const rawId = (r.id !== undefined && r.id !== null && r.id !== "") ? String(r.id) : "";
        const dedupId = rawId ? `raw:${rawId}` : stardustRecordKey(r);
        if (seenKeys.has(dedupId)) continue;
        seenKeys.add(dedupId);

        const rawCreatedAt = typeof parseFlexibleDate === "function"
          ? parseFlexibleDate(r.created_at)
          : (typeof r.created_at === "number" ? (r.created_at > 1e11 ? r.created_at : r.created_at * 1000) : 0);
        const absAmt = Math.abs(extractedNum || 1);

        let category;
        let finalAmount;
        let peerUid = 0;
        if (isUpvote) {
          const isUpvoteOut = (side === "sent") || (uidNum > 0 && pId === uidNum && mId > 0 && mId !== uidNum);
          category = isUpvoteOut ? "upvote_out" : "upvote_in";
          finalAmount = absAmt;
          peerUid = isUpvoteOut ? (mId > 0 ? mId : 0) : (pId > 0 ? pId : 0);
        } else {
          let isOutgoing = false;
          if (extractedNum < 0) {
            isOutgoing = true;
          } else if (extractedNum > 0) {
            isOutgoing = false;
          } else if (rawType.includes("out") || rawType.includes("send") || rawType.includes("pay")) {
            isOutgoing = true;
          }
          category = isOutgoing ? "transfer_out" : "transfer_in";
          finalAmount = isOutgoing ? -absAmt : absAmt;
          // member_id=uid 的账簿行中，对方严格为 peer_id（0/空表示系统记录，绝不归因到本人 UID）
          peerUid = pId > 0 ? pId : 0;
        }

        list.push({
          id: stardustRecordKey(r),
          rawId,
          side: category === "upvote_out" ? "sent" : "recv",
          rawCreatedAt: rawCreatedAt || 0,
          amount: finalAmount,
          targetUid: peerUid ? String(peerUid) : "",
          memo: r.memo || r.reason || r.description || r.note || "",
          balance: extractBalance(r),
          category,
          postId: r.post_id ? String(r.post_id) : "",
          commentId: r.comment_id ? String(r.comment_id) : "",
          refId: refId > 0 ? String(refId) : "",
          time: formatExactTime(r.created_at),
        });
      }

      list.sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));
      return list;
    }

    function mergeStardustRecords(freshList, cachedList) {
      const map = new Map();
      const dedupKey = (r) => (r.rawId ? `raw:${r.rawId}` : `key:${r.id}`);
      for (const r of cachedList || []) {
        map.set(dedupKey(r), r);
      }
      for (const r of freshList || []) {
        map.set(dedupKey(r), r);
      }
      const merged = Array.from(map.values());
      merged.sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));
      return merged;
    }

    function getResolvedStardustUserName(uid) {
      const key = String(uid || "");
      if (!key) return "";
      const cached = state.userCache && state.userCache[key];
      if (cached && cached.name && cached.name !== "Seeker") {
        return cached.name;
      }
      const uidEntry = _stardustUidCache.get(key);
      if (uidEntry && uidEntry.name) return uidEntry.name;
      if (key === String(state.currentUserId || stardustUi.myUid || "") && state.currentUser) {
        return state.currentUser;
      }
      return "";
    }

    function getDisplayUserHandle(uid) {
      const name = getResolvedStardustUserName(uid);
      return name ? `@${name}` : `@UID:${uid}`;
    }

    function getBalanceFallback(targetUid) {
      const uid = String(targetUid || stardustUi.myUid || state.currentUserId || "");
      if (uid && state.userCache && state.userCache[uid]) {
        const parsed = Number(state.userCache[uid].stars);
        if (!Number.isNaN(parsed) && parsed > 0) return parsed;
      }
      const selfUid = String(stardustUi.myUid || state.currentUserId || "");
      if (uid && selfUid && uid === selfUid) {
        try {
          const card = document.querySelector("#nsk-right-panel-container .user-card, .nsc-right-user .user-card");
          const text = card ? card.innerText : "";
          const m = text.match(/星辰\s*[:：]?\s*([0-9]+)/);
          if (m && m[1]) {
            const num = parseInt(m[1], 10);
            if (!Number.isNaN(num) && num > 0) return num;
          }
        } catch (_) {}
      }
      return 0;
    }

    function computeStardustSummary(records, targetUid) {
      let totalIncome = 0;
      let totalExpense = 0;
      let upvoteInCount = 0;
      let upvoteInStardust = 0;
      let upvoteOutCount = 0;
      let transferOutCount = 0;
      let transferOutStardust = 0;
      let transferInCount = 0;
      let transferInStardust = 0;

      for (const item of records) {
        if (item.category === "upvote_in") {
          upvoteInCount += 1;
          upvoteInStardust += item.amount;
          totalIncome += item.amount;
        } else if (item.category === "upvote_out") {
          upvoteOutCount += 1;
        } else if (item.category === "transfer_in") {
          transferInCount += 1;
          transferInStardust += item.amount;
          totalIncome += item.amount;
        } else if (item.category === "transfer_out") {
          const absVal = Math.abs(item.amount);
          transferOutCount += 1;
          transferOutStardust += absVal;
          totalExpense += absVal;
        }
      }

      const netCalculated = totalIncome - totalExpense;
      const displayBal = (records.length > 0 && netCalculated >= 0)
        ? netCalculated
        : (getBalanceFallback(targetUid) || netCalculated);

      return {
        displayBal,
        totalIncome,
        totalExpense,
        upvoteInCount,
        upvoteInStardust,
        upvoteOutCount,
        transferOutCount,
        transferOutStardust,
        transferInCount,
        transferInStardust,
      };
    }

    async function ensureStardustUid(signal) {
      if (typeof ensureCurrentUserId === "function") {
        const uid = await ensureCurrentUserId({ signal });
        if (uid) {
          stardustUi.myUid = Number(uid);
          return stardustUi.myUid;
        }
      } else {
        detectCurrentUser();
        if (state.currentUserId) {
          stardustUi.myUid = Number(state.currentUserId);
          return stardustUi.myUid;
        }
      }
      if (stardustUi.myUid) return stardustUi.myUid;
      throw new Error("未能识别当前登录 UID，请先登录或刷新页面");
    }

    function getActiveStardustUid() {
      if (stardustUi.targetUid) return String(stardustUi.targetUid);
      detectCurrentUser();
      if (state.currentUserId) {
        stardustUi.myUid = Number(state.currentUserId);
        return String(state.currentUserId);
      }
      if (stardustUi.myUid) return String(stardustUi.myUid);
      return "";
    }

    async function loadStardustCacheFromIdb(uid) {
      const suid = String(uid || "");
      if (!suid || _stardustUidCache.has(suid) || _sdIdbChecked.has(suid) || _sdIdbLoading.has(suid)) return;
      if (typeof nscIdbGet !== "function") {
        _sdIdbChecked.add(suid);
        return;
      }
      _sdIdbLoading.add(suid);
      try {
        const stored = await nscIdbGet("sd_ledger_" + suid);
        _sdIdbChecked.add(suid);
        if (
          stored &&
          Number(stored.schemaVersion) === STARDUST_CACHE_SCHEMA_VERSION &&
          Array.isArray(stored.records) &&
          !_stardustUidCache.has(suid)
        ) {
          const normalized = stored.records.map((r) => ({
            ...r,
            id: String(r.id || ""),
            rawId: r.rawId ? String(r.rawId) : "",
            side: r.side || (r.category === "upvote_out" ? "sent" : "recv"),
            targetUid: r.targetUid ? String(r.targetUid) : "",
            postId: r.postId ? String(r.postId) : "",
            commentId: r.commentId ? String(r.commentId) : "",
            refId: r.refId ? String(r.refId) : "",
          }));
          setStardustMemCache(suid, {
            uid: suid,
            name: stored.name || getResolvedStardustUserName(suid) || "",
            records: normalized,
            lastSyncTs: Number(stored.lastSyncTs) || 0,
            fullFetched: Boolean(stored.fullFetched),
            schemaVersion: STARDUST_CACHE_SCHEMA_VERSION,
          });
          if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
            renderUserHubIfOpen();
          }
        }
      } catch (_) {
        _sdIdbChecked.add(suid);
      } finally {
        _sdIdbLoading.delete(suid);
      }
    }

    function saveStardustCache(uid, records, fullFetched) {
      const suid = String(uid || "");
      if (!suid) return;
      const entry = {
        schemaVersion: STARDUST_CACHE_SCHEMA_VERSION,
        uid: suid,
        name: getResolvedStardustUserName(suid) || "",
        records: Array.isArray(records) ? records : [],
        lastSyncTs: Date.now(),
        fullFetched: Boolean(fullFetched),
      };
      setStardustMemCache(suid, entry);
      _sdIdbChecked.add(suid);
      if (typeof nscIdbSet === "function") {
        nscIdbSet("sd_ledger_" + suid, entry);
      }
    }

    async function resolveTargetStardustUser(rawInput) {
      const cleaned = String(rawInput || "").trim().replace(/^@+/, "").trim();
      stardustUi.targetInput = rawInput;
      stardustUi.targetError = "";
      const tok = _sdTargetGuard ? _sdTargetGuard.next() : { seq: 0 };

      if (!cleaned) {
        stardustUi.resolvingTarget = true;
        renderUserHubIfOpen();
        try {
          const selfUid = String(await ensureStardustUid());
          if (_sdTargetGuard && !_sdTargetGuard.isCurrent(tok.seq)) return;
          if (stardustUi.runCtx && stardustUi.runCtx.uid !== selfUid) {
            stardustEngine.abort();
            stardustUi.runCtx = null;
          }
          stardustUi.targetUid = selfUid;
          stardustUi.targetInput = "";
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          closeStardustDrawer();
          loadStardustCacheFromIdb(selfUid);
        } catch (err) {
          if (!_sdTargetGuard || _sdTargetGuard.isCurrent(tok.seq)) {
            stardustUi.targetError = err && err.message ? err.message : "未能识别当前用户";
          }
        } finally {
          if (!_sdTargetGuard || _sdTargetGuard.isCurrent(tok.seq)) {
            stardustUi.resolvingTarget = false;
            renderUserHubIfOpen();
          }
        }
        return;
      }

      if (/^\d+$/.test(cleaned)) {
        const uid = String(parseInt(cleaned, 10) || cleaned);
        if (stardustUi.runCtx && stardustUi.runCtx.uid !== uid) {
          stardustEngine.abort();
          stardustUi.runCtx = null;
        }
        stardustUi.resolvingTarget = false;
        stardustUi.targetUid = uid;
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        closeStardustDrawer();
        loadStardustCacheFromIdb(uid);
        if (!getResolvedStardustUserName(uid) && typeof fetchUserProfile === "function") {
          fetchUserProfile(uid, "").then(() => {
            if ((!_sdTargetGuard || _sdTargetGuard.isCurrent(tok.seq)) && state.hubTab === "stardust" && state.hubStardustView === "analytics") {
              renderUserHubIfOpen();
            }
          });
        }
        renderUserHubIfOpen();
        return;
      }

      stardustUi.resolvingTarget = true;
      renderUserHubIfOpen();
      let resolvedUid = "";
      try {
        if (typeof resolveUidByUsername === "function") {
          resolvedUid = await resolveUidByUsername(cleaned, { allowHtmlFallback: true });
        }
      } catch (_) {}
      if (_sdTargetGuard && !_sdTargetGuard.isCurrent(tok.seq)) return;

      stardustUi.resolvingTarget = false;
      if (!resolvedUid) {
        stardustUi.targetError = `未找到用户「${cleaned}」，请核对用户名或直接输入数字 UID`;
        renderUserHubIfOpen();
        return;
      }

      if (stardustUi.runCtx && stardustUi.runCtx.uid !== resolvedUid) {
        stardustEngine.abort();
        stardustUi.runCtx = null;
      }
      stardustUi.targetUid = resolvedUid;
      stardustUi.visibleCount = STARDUST_PAGE_SIZE;
      closeStardustDrawer();
      if (!getResolvedStardustUserName(resolvedUid) && typeof fetchUserProfile === "function") {
        await fetchUserProfile(resolvedUid, cleaned);
        if (_sdTargetGuard && !_sdTargetGuard.isCurrent(tok.seq)) return;
      }
      loadStardustCacheFromIdb(resolvedUid);
      renderUserHubIfOpen();
    }

    const stardustEngine = createFeedEngine({
      key: "hub-stardust-full",
      mutexGroup: "nodeseek-heavy-scan",
      delayMs: 300,
      keyOf: stardustRecordKey,
      async fetchPage({ cursor, signal }) {
        const ctx = stardustUi.runCtx;
        const uid = (ctx && ctx.uid) || String(await ensureStardustUid(signal));
        const isInc = Boolean(ctx && ctx.mode === "incremental");

        const fetchSidePage = async (side, beforeId) => {
          const paramKey = side === "sent" ? "peer_id" : "member_id";
          let url = `/api/stardust/list?count=1000&${paramKey}=${encodeURIComponent(String(uid))}`;
          if (beforeId) url += `&before_id=${encodeURIComponent(beforeId)}`;

          const req = typeof fetchWithTimeout === "function" ? fetchWithTimeout : fetch;
          const resp = await req(url, { credentials: "include", signal });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const data = await resp.json().catch(() => null);
          const rawRows = (data && data.success !== false && Array.isArray(data.records))
            ? data.records.map((r) => ({ ...r, _querySide: side }))
            : [];

          let hitCached = false;
          let outRows = rawRows;
          if (isInc && rawRows.length > 0) {
            const keySet = side === "sent" ? ctx.cachedSentKeys : ctx.cachedRecvKeys;
            if (keySet && keySet.size > 0) {
              const freshOnly = [];
              for (const row of rawRows) {
                const rk = (row.id !== undefined && row.id !== null && row.id !== "")
                  ? `raw:${row.id}`
                  : `key:${stardustRecordKey(row)}`;
                if (keySet.has(rk)) {
                  hitCached = true;
                  break;
                }
                freshOnly.push(row);
              }
              outRows = freshOnly;
            }
          }

          const hasMoreSide = Boolean(data && data.exist_more && data.cursor && rawRows.length > 0 && !hitCached);
          return {
            rows: outRows,
            cursor: data && data.cursor ? String(data.cursor) : "",
            hasMore: hasMoreSide,
          };
        };

        let side = "recv";
        let beforeId = "";
        if (typeof cursor === "string" && cursor.includes(":")) {
          const idx = cursor.indexOf(":");
          side = cursor.slice(0, idx) === "sent" ? "sent" : "recv";
          beforeId = cursor.slice(idx + 1);
        }

        if (side === "recv") {
          const recvRes = await fetchSidePage("recv", beforeId);
          if (recvRes.hasMore) {
            return { rows: recvRes.rows, nextCursor: `recv:${recvRes.cursor}`, hasMore: true };
          }
          if (recvRes.rows.length === 0) {
            // 避免 createFeedEngine 在 recv 返回空数组时提前终止而跳过 peer_id 查询
            const sentRes = await fetchSidePage("sent", "");
            return {
              rows: sentRes.rows,
              nextCursor: sentRes.hasMore ? `sent:${sentRes.cursor}` : null,
              hasMore: sentRes.hasMore,
            };
          }
          return { rows: recvRes.rows, nextCursor: "sent:", hasMore: true };
        }

        const sentRes = await fetchSidePage("sent", beforeId);
        return {
          rows: sentRes.rows,
          nextCursor: sentRes.hasMore ? `sent:${sentRes.cursor}` : null,
          hasMore: sentRes.hasMore,
        };
      },
      onUpdate(snap) {
        const ctx = stardustUi.runCtx;
        if (ctx && !snap.running) {
          if (!snap.error && snap.lastDoneAt > 0) {
            const freshRecords = normalizeStardustRecords(snap.items || [], ctx.uid);
            const merged = ctx.mode === "incremental"
              ? mergeStardustRecords(freshRecords, ctx.baseRecords)
              : freshRecords;
            saveStardustCache(ctx.uid, merged, true);
          } else if (snap.items && snap.items.length > 0 && !snap.error) {
            const prevEntry = _stardustUidCache.get(ctx.uid);
            if (!prevEntry || !prevEntry.fullFetched) {
              const freshRecords = normalizeStardustRecords(snap.items, ctx.uid);
              const merged = ctx.mode === "incremental"
                ? mergeStardustRecords(freshRecords, ctx.baseRecords)
                : freshRecords;
              saveStardustCache(ctx.uid, merged, false);
            }
          }
          stardustUi.runCtx = null;
        }
        if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
          renderUserHubIfOpen();
        }
      },
    });

    function startStardustSync(uid, mode) {
      const suid = String(uid || "");
      if (!suid) return;
      const cached = _stardustUidCache.get(suid);
      const effectiveMode = (mode === "incremental" && cached && cached.fullFetched && cached.records && cached.records.length > 0)
        ? "incremental"
        : "full";

      const cachedRecvKeys = new Set();
      const cachedSentKeys = new Set();
      if (effectiveMode === "incremental" && cached) {
        for (const r of cached.records) {
          const k = r.rawId ? `raw:${r.rawId}` : `key:${r.id}`;
          if (r.side === "sent" || r.category === "upvote_out") {
            cachedSentKeys.add(k);
          } else {
            cachedRecvKeys.add(k);
          }
        }
      }

      stardustUi.runCtx = {
        uid: suid,
        mode: effectiveMode,
        baseRecords: (effectiveMode === "incremental" && cached) ? cached.records : [],
        cachedRecvKeys,
        cachedSentKeys,
      };
      stardustUi.visibleCount = STARDUST_PAGE_SIZE;
      stardustEngine.runBatch({ maxPages: 300, delayMs: 300 });
    }

    async function processStardustUidResolveQueue() {
      if (stardustUi.resolvingWorker) return;
      stardustUi.resolvingWorker = true;
      try {
        while (stardustUi.resolveQueue.length > 0) {
          if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") break;
          const bd = document.getElementById("nsc-hub-backdrop");
          if (!bd || !bd.classList.contains("is-open")) break;

          const uid = stardustUi.resolveQueue.shift();
          stardustUi.pendingResolveSet.delete(uid);
          const failTs = stardustUi.failedUids.get(uid) || 0;
          if (!uid || getResolvedStardustUserName(uid) || (failTs && Date.now() - failTs < STARDUST_FAIL_UID_TTL_MS)) continue;

          await fetchUserProfile(uid, "");
          if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") break;

          const name = getResolvedStardustUserName(uid);
          if (!name) {
            stardustUi.failedUids.set(uid, Date.now());
          } else {
            stardustUi.failedUids.delete(uid);
            const escapedUid = typeof CSS !== "undefined" && typeof CSS.escape === "function"
              ? CSS.escape(uid)
              : String(uid).replace(/["\\]/g, "\\$&");
            document.querySelectorAll(`[data-nsc-sd-uid="${escapedUid}"]`).forEach((el) => {
              el.textContent = `@${name}`;
            });
          }
          await new Promise((r) => setTimeout(r, 80));
        }
      } finally {
        stardustUi.resolvingWorker = false;
      }
    }

    function resolveVisibleStardustUids(uids) {
      const now = Date.now();
      for (const rawId of uids || []) {
        const uid = String(rawId || "");
        const failTs = stardustUi.failedUids.get(uid) || 0;
        if (!uid || getResolvedStardustUserName(uid) || (failTs && now - failTs < STARDUST_FAIL_UID_TTL_MS) || stardustUi.pendingResolveSet.has(uid)) {
          continue;
        }
        stardustUi.pendingResolveSet.add(uid);
        stardustUi.resolveQueue.push(uid);
      }
      if (stardustUi.resolveQueue.length > 0) {
        processStardustUidResolveQueue();
      }
    }

    function buildStardustRankList(records, category) {
      const map = new Map();
      for (const item of records) {
        if (item.category !== category || !item.targetUid) continue;
        const cur = map.get(item.targetUid) || {
          uid: item.targetUid,
          count: 0,
          totalAmount: 0,
          latestTs: 0,
        };
        cur.count += 1;
        cur.totalAmount += Math.abs(item.amount);
        if (item.rawCreatedAt > cur.latestTs) cur.latestTs = item.rawCreatedAt;
        map.set(item.targetUid, cur);
      }
      return Array.from(map.values()).sort(
        (a, b) => b.totalAmount - a.totalAmount || b.count - a.count || b.latestTs - a.latestTs
      );
    }

    function buildMarkdownTopRankTable(rankList, category, limit = 20) {
      if (!rankList || rankList.length === 0) return "*(暂无排行记录)*\n\n";
      const totalAmt = rankList.reduce((s, u) => s + u.totalAmount, 0);
      const isTransfer = category === "transfer_in" || category === "transfer_out";
      const actionHdr = isTransfer ? "转账笔数" : "点赞次数";
      const top = rankList.slice(0, limit);

      let md = `| 排名 | 用户 | UID | ${actionHdr} | 累计星辰 | 占比 |\n`;
      md += "| :--- | :--- | :--- | :--- | :--- | :--- |\n";
      top.forEach((u, idx) => {
        const rank = idx + 1;
        const rankLabel = rank === 1 ? "🥇 1" : rank === 2 ? "🥈 2" : rank === 3 ? "🥉 3" : String(rank);
        const handle = getDisplayUserHandle(u.uid);
        const pct = totalAmt > 0 ? `${((u.totalAmount / totalAmt) * 100).toFixed(1)}%` : "0%";
        md += `| ${rankLabel} | [${handle}](https://www.nodeseek.com/space/${u.uid}#/general) | ${u.uid} | ${u.count} 次 | **${u.totalAmount}** | ${pct} |\n`;
      });
      md += `\n`;
      return md;
    }

    const _exportRankLock = typeof createActionLock === "function" ? createActionLock() : null;

    async function exportStardustSummaryMarkdown(records, btnEl, activeUid) {
      if (!records || records.length === 0) return;
      const runExport = async () => {
        const origText = btnEl ? btnEl.textContent : "📋 复制统计排行";

        const rankUpIn = buildStardustRankList(records, "upvote_in");
        const rankUpOut = buildStardustRankList(records, "upvote_out");
        const rankTrIn = buildStardustRankList(records, "transfer_in");
        const rankTrOut = buildStardustRankList(records, "transfer_out");

        const topUids = Array.from(new Set([
          ...rankUpIn.slice(0, 20).map((u) => u.uid),
          ...rankUpOut.slice(0, 20).map((u) => u.uid),
          ...rankTrIn.slice(0, 20).map((u) => u.uid),
          ...rankTrOut.slice(0, 20).map((u) => u.uid),
        ])).filter((uid) => uid && !getResolvedStardustUserName(uid));

        if (topUids.length > 0) {
          if (btnEl) btnEl.disabled = true;
          let done = 0;
          try {
            const concurrency = 3;
            for (let i = 0; i < topUids.length; i += concurrency) {
              if (stardustUi.targetUid && String(activeUid) !== String(stardustUi.targetUid)) return;
              const batch = topUids.slice(i, i + concurrency);
              await Promise.all(batch.map((uid) => fetchUserProfile(String(uid), "")));
              done += batch.length;
              if (btnEl && btnEl.isConnected) btnEl.textContent = `⏳ 补全榜上昵称 (${done}/${topUids.length})...`;
              await new Promise((r) => setTimeout(r, 120));
            }
          } finally {
            if (btnEl && btnEl.isConnected) btnEl.disabled = false;
          }
        }

        const summary = computeStardustSummary(records, activeUid);
        let fullMd = ":::: tabs\n";

        fullMd += "::: tab-item 📊 统计总览\n";
        fullMd += "| 统计维度 | 笔数 / 次数 | 合计星辰 |\n";
        fullMd += "| :--- | :--- | :--- |\n";
        fullMd += `| 当前核算余额 | - | **${summary.displayBal}** |\n`;
        fullMd += `| 收到点赞（他人赠予） | ${summary.upvoteInCount} 次 | **+${summary.upvoteInStardust}** |\n`;
        fullMd += `| 送出点赞（赞赏他人） | ${summary.upvoteOutCount} 次 | - |\n`;
        fullMd += `| 收到转账 | ${summary.transferInCount} 笔 | **+${summary.transferInStardust}** |\n`;
        fullMd += `| 送出转账 | ${summary.transferOutCount} 笔 | **-${summary.transferOutStardust}** |\n`;
        fullMd += `| 累计净收支 | ${summary.upvoteInCount + summary.transferInCount + summary.transferOutCount} 笔 | +${summary.totalIncome} / -${summary.totalExpense} |\n\n`;
        fullMd += ":::\n";

        fullMd += `::: tab-item 💖 获赞排行 Top 20\n`;
        fullMd += `共 ${rankUpIn.length} 位社区好友点赞（合计 +${summary.upvoteInStardust} 星辰）\n\n`;
        fullMd += buildMarkdownTopRankTable(rankUpIn, "upvote_in", 20);
        fullMd += ":::\n";

        fullMd += `::: tab-item 👍 送赞排行 Top 20\n`;
        fullMd += `共为 ${rankUpOut.length} 位用户送出点赞（合计 ${summary.upvoteOutCount} 次）\n\n`;
        fullMd += buildMarkdownTopRankTable(rankUpOut, "upvote_out", 20);
        fullMd += ":::\n";

        fullMd += `::: tab-item 💰 收到转账 Top 20\n`;
        fullMd += `共 ${rankTrIn.length} 位用户转入星辰（合计 +${summary.transferInStardust} 星辰）\n\n`;
        fullMd += buildMarkdownTopRankTable(rankTrIn, "transfer_in", 20);
        fullMd += ":::\n";

        fullMd += `::: tab-item 💸 送出转账 Top 20\n`;
        fullMd += `共向 ${rankTrOut.length} 位用户转出星辰（合计 -${summary.transferOutStardust} 星辰）\n\n`;
        fullMd += buildMarkdownTopRankTable(rankTrOut, "transfer_out", 20);
        fullMd += ":::\n";

        fullMd += "::::\n";

        const ok = await copyTextToClipboard(fullMd);
        if (btnEl && btnEl.isConnected) {
          btnEl.textContent = ok ? "✅ 已复制统计排行" : "❌ 复制失败";
          setTimeout(() => {
            if (btnEl.isConnected) btnEl.textContent = origText;
          }, 2400);
        }

        document.querySelectorAll("[data-nsc-sd-uid]").forEach((el) => {
          const u = el.getAttribute("data-nsc-sd-uid");
          const name = getResolvedStardustUserName(u);
          if (name) el.textContent = `@${name}`;
        });
      };
      if (_exportRankLock) await _exportRankLock.run(`export:${activeUid}`, runExport);
      else await runExport();
    }

    function ensureStardustDrawer() {
      const modal = document.querySelector("#nsc-hub-backdrop .nsc-hub-modal");
      if (!modal) return null;
      let drawer = modal.querySelector("#nsc-sd-drawer");
      if (!drawer) {
        drawer = document.createElement("aside");
        drawer.id = "nsc-sd-drawer";
        drawer.setAttribute("aria-label", "星辰流水预览");
        drawer.innerHTML = `
          <div class="nsc-sd-drawer-head">
            <div style="min-width:0;flex:1;">
              <div id="nsc-sd-drawer-title" style="font-size:13.5px;font-weight:700;color:var(--nsc-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
              <div id="nsc-sd-drawer-sub" style="font-size:11px;color:var(--nsc-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
            </div>
            <div id="nsc-sd-drawer-actions" style="display:flex;align-items:center;gap:6px;flex:0 0 auto;"></div>
          </div>
          <div class="nsc-sd-drawer-body" id="nsc-sd-drawer-body"></div>
        `;
        modal.appendChild(drawer);

        if (!modal.dataset.nscSdDrawerTabWatch) {
          modal.dataset.nscSdDrawerTabWatch = "1";
          const tabsEl = modal.querySelector("#nsc-hub-tabs");
          if (tabsEl) {
            tabsEl.addEventListener("click", () => {
              if (state.hubTab !== "stardust") closeStardustDrawer();
            });
          }
          const closeBtn = modal.querySelector("#nsc-hub-close");
          if (closeBtn) {
            closeBtn.addEventListener("click", () => closeStardustDrawer());
          }
        }
      }
      return drawer;
    }

    function closeStardustDrawer() {
      const drawer = document.querySelector("#nsc-hub-backdrop .nsc-hub-modal #nsc-sd-drawer");
      if (drawer) drawer.classList.remove("is-open");
    }

    function formatCategoryMeta(category) {
      if (category === "upvote_in") return { badge: `<span class="nsc-ana-badge in">收到点赞</span>` };
      if (category === "upvote_out") return { badge: `<span class="nsc-ana-badge star">送出点赞</span>` };
      if (category === "transfer_in") return { badge: `<span class="nsc-ana-badge star">收到转账</span>` };
      return { badge: `<span class="nsc-ana-badge out">送出转账</span>` };
    }

    function formatAmountHtml(item) {
      if (item.category === "upvote_out") {
        return `<span style="color:var(--nsc-muted);font-weight:600;">赞</span>`;
      }
      if (item.amount > 0) {
        return `<span style="color:var(--nsc-success, #16a34a);font-weight:700;font-variant-numeric:tabular-nums;">+${escHtml(String(item.amount))}</span>`;
      }
      if (item.amount < 0) {
        return `<span style="color:var(--nsc-danger, #ff3b30);font-weight:700;font-variant-numeric:tabular-nums;">${escHtml(String(item.amount))}</span>`;
      }
      return `<span>0</span>`;
    }

    async function openStardustPreviewDrawer({ item = null, peerUid = "", activeUid = "", records = [] }) {
      const drawer = ensureStardustDrawer();
      if (!drawer) return;

      const seq = ++stardustUi.drawerSeq;
      const postId = item && item.postId ? String(item.postId) : "";
      const pUid = String(peerUid || (item && item.targetUid) || "");
      const qUid = String(activeUid || getActiveStardustUid() || "");

      const titleEl = drawer.querySelector("#nsc-sd-drawer-title");
      const subEl = drawer.querySelector("#nsc-sd-drawer-sub");
      const actionsEl = drawer.querySelector("#nsc-sd-drawer-actions");
      const bodyEl = drawer.querySelector("#nsc-sd-drawer-body");

      const peerHandle = pUid ? getDisplayUserHandle(pUid) : "";
      if (postId) {
        titleEl.textContent = `帖子 #${postId} · 流水预览`;
        subEl.textContent = pUid ? `互动对象：${peerHandle} (UID: ${pUid})` : (item && item.time ? item.time : "");
      } else {
        titleEl.textContent = pUid ? `${peerHandle} · 星辰往来明细` : "星辰流水预览";
        subEl.textContent = pUid ? `查询 UID: ${qUid || "-"} ↔ 对方 UID: ${pUid}` : "";
      }

      actionsEl.innerHTML = "";
      if (qUid && pUid) {
        const isUpvoteOutItem = Boolean(item && item.category === "upvote_out");
        const qMember = isUpvoteOutItem ? pUid : qUid;
        const qPeer = isUpvoteOutItem ? qUid : pUid;
        const ledgerHref = `/stardust/list?member_id=${encodeURIComponent(qMember)}&peer_id=${encodeURIComponent(qPeer)}${item && item.refId ? `&ref_id=${encodeURIComponent(item.refId)}` : ""}`;
        const extLink = document.createElement("a");
        extLink.className = "nsc-mini-btn";
        extLink.href = ledgerHref;
        extLink.target = "_blank";
        extLink.rel = "noopener noreferrer";
        extLink.style.textDecoration = "none";
        extLink.style.display = "inline-flex";
        extLink.style.alignItems = "center";
        extLink.innerHTML = `原版流水<span class="nsc-ext-ico">${ICONS.external}</span>`;
        actionsEl.appendChild(extLink);
      }
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "nsc-mini-btn";
      closeBtn.style.padding = "3px 8px";
      closeBtn.innerHTML = typeof ICONS !== "undefined" && ICONS.close ? ICONS.close : "✕";
      closeBtn.setAttribute("aria-label", "关闭");
      closeBtn.addEventListener("click", () => closeStardustDrawer());
      actionsEl.appendChild(closeBtn);

      bodyEl.innerHTML = "";
      drawer.classList.add("is-open");

      // 1. 帖子/楼层摘录卡片（若存在 postId）
      if (postId) {
        const postCard = document.createElement("div");
        postCard.className = "nsc-ana-card";
        postCard.style.marginBottom = "12px";
        const nativePostHref = `https://www.nodeseek.com/post-${encodeURIComponent(postId)}-1`;
        postCard.innerHTML = `
          <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
            <span id="nsc-sd-drawer-post-title">帖子 #${escHtml(postId)}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="nsc-checkin-btn primary" id="nsc-sd-drawer-open-chat" style="padding:3px 9px;font-size:11px;">在群聊中打开</button>
              <a class="nsc-mini-btn" href="${escHtml(nativePostHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;">原版链接<span class="nsc-ext-ico">${ICONS.external}</span></a>
            </div>
          </div>
          <div id="nsc-sd-drawer-post-content" style="font-size:12px;color:var(--nsc-muted);line-height:1.55;">正在加载帖子与楼层摘要...</div>
        `;
        let loadedTitle = `帖子 #${postId}`;
        postCard.querySelector("#nsc-sd-drawer-open-chat").addEventListener("click", () => {
          closeStardustDrawer();
          const bd = document.getElementById("nsc-hub-backdrop");
          if (bd) bd.classList.remove("is-open");
          if (typeof openPostInChat === "function") {
            openPostInChat({
              postId,
              url: `/post-${postId}-1`,
              title: loadedTitle,
              targetFloor: item && item.commentId ? String(item.commentId) : "",
            });
          }
        });
        bodyEl.appendChild(postCard);

        const contentSlot = postCard.querySelector("#nsc-sd-drawer-post-content");
        const postTitleSlot = postCard.querySelector("#nsc-sd-drawer-post-title");
        if (typeof fetchPostPageDoc === "function" && typeof extractCommentObject === "function") {
          fetchPostPageDoc(`/post-${encodeURIComponent(postId)}-1`)
            .then((doc) => {
              if (seq !== stardustUi.drawerSeq || !drawer.classList.contains("is-open")) return;
              const tEl = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
              if (tEl && tEl.textContent.trim()) {
                loadedTitle = tEl.textContent.trim();
                postTitleSlot.textContent = loadedTitle;
              }
              const tempMetaMap = typeof extractPostMetaFromTempScript === "function"
                ? extractPostMetaFromTempScript(doc)
                : null;
              const opNode = doc.querySelector(".nsk-post .content-item");
              const opObj = opNode ? extractCommentObject(opNode, true, 1, tempMetaMap) : null;

              let commentObj = null;
              const targetCid = item && item.commentId ? String(item.commentId) : "";
              if (targetCid) {
                for (const cEl of doc.querySelectorAll("ul.comments li.content-item")) {
                  if (String(cEl.getAttribute("data-comment-id") || "").trim() === targetCid) {
                    commentObj = extractCommentObject(cEl, false, 1, tempMetaMap);
                    break;
                  }
                }
              }

              const renderObjExcerpt = (label, obj) => {
                if (!obj) return "";
                const tpl = document.createElement("template");
                tpl.innerHTML = obj.bodyHtml || "";
                const plain = (tpl.content.textContent || "").replace(/\s+/g, " ").trim();
                const snippet = plain.length > 360 ? `${plain.slice(0, 360)}...` : (plain || "（无纯文本正文，可点击「在群聊中打开」查看完整内容）");
                return `
                  <div style="padding:8px 10px;border-radius:8px;background:var(--nsc-hover);border:1px solid var(--nsc-border);margin-top:6px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;font-size:11px;color:var(--nsc-muted);">
                      <strong style="color:var(--nsc-text);">${escHtml(label)} · ${escHtml(obj.author || "匿名")}</strong>
                      <span>${escHtml(obj.timeText || "")}</span>
                    </div>
                    <div style="font-size:12px;color:var(--nsc-text);line-height:1.55;word-break:break-word;">${escHtml(snippet)}</div>
                  </div>
                `;
              };

              let html = "";
              if (commentObj) {
                html += renderObjExcerpt(`命中评论 #${commentObj.floorId || targetCid}`, commentObj);
              } else if (targetCid) {
                html += `<div style="font-size:11px;color:var(--nsc-muted);margin-bottom:4px;">关联评论 ID #${escHtml(targetCid)}（未在第 1 页找到，可点击「在群聊中打开」定位）</div>`;
              }
              if (opObj) {
                html += renderObjExcerpt("主帖摘要", opObj);
              }
              contentSlot.innerHTML = html || `<div style="font-size:12px;color:var(--nsc-muted);">未能提取正文摘要，请点击上方按钮打开查看。</div>`;
            })
            .catch((err) => {
              if (seq !== stardustUi.drawerSeq) return;
              contentSlot.innerHTML = `<div style="font-size:12px;color:var(--nsc-danger, #ff3b30);">加载帖子失败：${escHtml((err && err.message) || "网络异常")}</div>`;
            });
        } else {
          contentSlot.textContent = "当前环境未加载帖子解析器，请使用上方「在群聊中打开」或「原版链接」查看。";
        }
      }

      // 2. 双方星辰往来明细列表
      if (pUid) {
        const bilateral = (records || [])
          .filter((r) => String(r.targetUid || "") === pUid)
          .sort((a, b) => (b.rawCreatedAt - a.rawCreatedAt) || (Number(b.rawId || 0) - Number(a.rawId || 0)));

        let upIn = 0;
        let upInAmt = 0;
        let upOut = 0;
        let trIn = 0;
        let trInAmt = 0;
        let trOut = 0;
        let trOutAmt = 0;
        for (const r of bilateral) {
          if (r.category === "upvote_in") { upIn++; upInAmt += Math.abs(r.amount); }
          else if (r.category === "upvote_out") { upOut++; }
          else if (r.category === "transfer_in") { trIn++; trInAmt += Math.abs(r.amount); }
          else if (r.category === "transfer_out") { trOut++; trOutAmt += Math.abs(r.amount); }
        }

        const biCard = document.createElement("div");
        biCard.className = "nsc-ana-card";
        biCard.innerHTML = `
          <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
            <span>双向星辰往来记录（共 ${bilateral.length} 条）</span>
            <button type="button" class="nsc-mini-btn" id="nsc-sd-drawer-profile">查看名片</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;font-size:11px;">
            ${upIn > 0 ? `<span class="nsc-ana-badge in">收到赞 ${upIn}次 (+${upInAmt})</span>` : ""}
            ${upOut > 0 ? `<span class="nsc-ana-badge star">送出赞 ${upOut}次</span>` : ""}
            ${trIn > 0 ? `<span class="nsc-ana-badge star">收到转账 ${trIn}笔 (+${trInAmt})</span>` : ""}
            ${trOut > 0 ? `<span class="nsc-ana-badge out">送出转账 ${trOut}笔 (-${trOutAmt})</span>` : ""}
          </div>
          <div id="nsc-sd-drawer-bi-list" style="display:flex;flex-direction:column;gap:6px;"></div>
        `;
        biCard.querySelector("#nsc-sd-drawer-profile").addEventListener("click", () => {
          if (typeof openUserProfileModal === "function") {
            openUserProfileModal({ uid: pUid, name: getResolvedStardustUserName(pUid) || `用户 #${pUid}` });
          }
        });

        const biListEl = biCard.querySelector("#nsc-sd-drawer-bi-list");
        if (bilateral.length === 0) {
          biListEl.innerHTML = `<div style="font-size:12px;color:var(--nsc-muted);padding:8px 0;">暂无与该用户的缓存往来记录</div>`;
        } else {
          bilateral.forEach((r) => {
            const isCurrent = Boolean(item && r.id === item.id);
            const rowEl = document.createElement("div");
            rowEl.className = "nsc-hub-row";
            rowEl.style.marginBottom = "0";
            rowEl.style.padding = "8px 10px";
            rowEl.style.cursor = "default";
            if (isCurrent) {
              rowEl.style.borderColor = "var(--nsc-accent)";
              rowEl.style.background = "var(--nsc-accent-soft)";
            }
            const meta = formatCategoryMeta(r.category);
            rowEl.innerHTML = `
              <div class="nsc-hub-row-main">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${meta.badge}
                    <span style="font-family:ui-monospace,monospace;font-size:11px;color:var(--nsc-muted);">${escHtml(r.time)}</span>
                  </div>
                  <div>${formatAmountHtml(r)}</div>
                </div>
                <div class="nsc-hub-row-sub" style="margin-top:4px;flex-wrap:wrap;">
                  ${r.refId ? `<span>Ref #${escHtml(r.refId)}</span>` : ""}
                  ${r.postId ? `<button type="button" class="nsc-mini-btn" data-sd-bi-post="${escHtml(r.postId)}" style="padding:0 5px;font-size:10.5px;">帖子 #${escHtml(r.postId)}</button>` : ""}
                  ${r.memo ? `<span style="color:var(--nsc-text);">备注：${escHtml(r.memo)}</span>` : ""}
                </div>
              </div>
            `;
            const postBtn = rowEl.querySelector("[data-sd-bi-post]");
            if (postBtn) {
              postBtn.addEventListener("click", () => {
                openStardustPreviewDrawer({ item: r, peerUid: pUid, activeUid: qUid, records });
              });
            }
            biListEl.appendChild(rowEl);
          });
        }
        bodyEl.appendChild(biCard);
      }
    }

    function sortStardustList(list) {
      const dir = stardustUi.sortDir === "asc" ? 1 : -1;
      const key = stardustUi.sortKey || "time";
      return [...list].sort((a, b) => {
        if (key === "time") return (a.rawCreatedAt - b.rawCreatedAt) * dir;
        if (key === "category") return a.category.localeCompare(b.category) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "amount") return (a.amount - b.amount) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "uid") return ((Number(a.targetUid) || 0) - (Number(b.targetUid) || 0)) * dir || (b.rawCreatedAt - a.rawCreatedAt);
        if (key === "detail") {
          const da = `${getDisplayUserHandle(a.targetUid)} ${a.memo || ""}`;
          const db = `${getDisplayUserHandle(b.targetUid)} ${b.memo || ""}`;
          return da.localeCompare(db, "zh-CN") * dir || (b.rawCreatedAt - a.rawCreatedAt);
        }
        return (b.rawCreatedAt - a.rawCreatedAt);
      });
    }

    function getEmptyFilterText(filterId, hasAnyRecords, activeUid) {
      const labelMap = {
        all: "星辰流水",
        upvote_in: "收到点赞",
        upvote_out: "送出点赞",
        transfer_out: "送出转账",
        transfer_in: "收到转账",
      };
      const lbl = labelMap[filterId] || "星辰流水";
      if (!hasAnyRecords) {
        return filterId === "all"
          ? `尚未拉取${activeUid ? ` UID:${activeUid} 的` : ""}星辰账本数据，点击「开始全量拉取」即可分析双向点赞与转账排行。`
          : `当前暂无「${lbl}」记录（尚未拉取数据或尚无此类流水）。`;
      }
      return filterId === "all"
        ? "未找到符合搜索条件的星辰流水记录"
        : `未找到符合条件的「${lbl}」记录`;
    }

    function renderStardustTableSection(hostEl, records, activeUid) {
      stardustUi.lastTableHost = hostEl;
      stardustUi.lastRecords = records;
      const kw = stardustUi.search.trim().toLowerCase();
      const filtered = sortStardustList(
        records.filter((item) => {
          if (stardustUi.filter !== "all" && item.category !== stardustUi.filter) return false;
          if (kw) {
            const uidStr = String(item.targetUid || "");
            const nameStr = getResolvedStardustUserName(item.targetUid).toLowerCase();
            const memoStr = String(item.memo || "").toLowerCase();
            const timeStr = String(item.time || "").toLowerCase();
            return (
              uidStr.includes(kw) ||
              nameStr.includes(kw) ||
              memoStr.includes(kw) ||
              timeStr.includes(kw)
            );
          }
          return true;
        })
      );

      hostEl.innerHTML = "";

      if (filtered.length === 0) {
        hostEl.innerHTML = `<div class="nsc-empty-state">${escHtml(getEmptyFilterText(stardustUi.filter, records.length > 0, activeUid))}</div>`;
        return;
      }

      const sliceCount = Math.min(filtered.length, stardustUi.visibleCount);
      const visibleRecords = filtered.slice(0, sliceCount);
      const qUid = String(activeUid || getActiveStardustUid() || "");

      const wrap = document.createElement("div");
      wrap.className = "nsc-ana-table-wrap";

      const sortInd = (key) => {
        if (stardustUi.sortKey !== key) return `<span class="nsc-ana-sort-ind">↕</span>`;
        return `<span class="nsc-ana-sort-ind">${stardustUi.sortDir === "asc" ? "↑" : "↓"}</span>`;
      };
      const sortCls = (key) => "nsc-ana-sort-th" + (stardustUi.sortKey === key ? " is-sorted" : "");

      const visibleUids = [];
      const itemByRowIdx = new Map();
      const rowsHtml = visibleRecords.map((item, idx) => {
        itemByRowIdx.set(String(idx), item);
        const amountHtml = formatAmountHtml(item);
        const badgeHtml = formatCategoryMeta(item.category).badge;

        let uidCellHtml = "-";
        const detailParts = [];
        if (item.targetUid) {
          visibleUids.push(item.targetUid);
          const handle = getDisplayUserHandle(item.targetUid);
          const spaceUrl = `https://www.nodeseek.com/space/${encodeURIComponent(item.targetUid)}#/general`;
          uidCellHtml = `<a href="${escHtml(spaceUrl)}" target="_blank" rel="noopener noreferrer" data-sd-profile="${escHtml(item.targetUid)}" style="color:var(--nsc-accent);text-decoration:none;font-family:ui-monospace,monospace;">UID: ${escHtml(item.targetUid)}</a>`;
          detailParts.push(`<a href="${escHtml(spaceUrl)}" target="_blank" rel="noopener noreferrer" data-sd-profile="${escHtml(item.targetUid)}" style="display:inline-flex;align-items:center;gap:5px;color:var(--nsc-accent);font-weight:600;text-decoration:none;"><img src="/avatar/${escHtml(item.targetUid)}.png" loading="lazy" decoding="async" style="width:20px;height:20px;border-radius:5px;object-fit:cover;background:var(--nsc-hover);" alt="" /><span data-nsc-sd-uid="${escHtml(item.targetUid)}">${escHtml(handle)}</span></a>`);
        }
        if (item.balance !== null && item.balance !== undefined) {
          detailParts.push(`<span class="nsc-badge-read">余额: ${escHtml(String(item.balance))}</span>`);
        }
        if (item.postId) {
          detailParts.push(`<button type="button" class="nsc-mini-btn" data-sd-preview-idx="${escHtml(String(idx))}" style="padding:0 6px;font-size:10.5px;">帖子 #${escHtml(item.postId)} ▸</button>`);
        } else if (item.targetUid) {
          detailParts.push(`<button type="button" class="nsc-mini-btn" data-sd-preview-idx="${escHtml(String(idx))}" style="padding:0 6px;font-size:10.5px;">流水预览 ▸</button>`);
        }
        if (item.memo) {
          detailParts.push(`<span style="color:var(--nsc-text);">备注：${escHtml(item.memo)}</span>`);
        }

        return `
          <tr>
            <td style="font-family:ui-monospace,monospace;font-size:11.5px;color:var(--nsc-muted);white-space:nowrap;">${escHtml(item.time)}</td>
            <td>${badgeHtml}</td>
            <td>${amountHtml}</td>
            <td>${uidCellHtml}</td>
            <td style="line-height:1.5;">${detailParts.length > 0 ? detailParts.join(" ") : "-"}</td>
          </tr>
        `;
      }).join("");

      wrap.innerHTML = `
        <div style="overflow-x:auto;">
          <table class="nsc-ana-table">
            <thead>
              <tr>
                <th class="${sortCls("time")}" data-sd-sort="time" style="width:155px;" title="按时间排序">时间${sortInd("time")}</th>
                <th class="${sortCls("category")}" data-sd-sort="category" style="width:105px;" title="按类型排序">类型${sortInd("category")}</th>
                <th class="${sortCls("amount")}" data-sd-sort="amount" style="width:78px;" title="按数额排序">数额${sortInd("amount")}</th>
                <th class="${sortCls("uid")}" data-sd-sort="uid" style="width:98px;" title="按 UID 排序">对方 UID${sortInd("uid")}</th>
                <th class="${sortCls("detail")}" data-sd-sort="detail" title="按用户名/明细排序">明细信息${sortInd("detail")}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;

      wrap.querySelectorAll("[data-sd-sort]").forEach((th) => {
        th.addEventListener("click", () => {
          const k = th.getAttribute("data-sd-sort");
          if (stardustUi.sortKey === k) {
            stardustUi.sortDir = stardustUi.sortDir === "desc" ? "asc" : "desc";
          } else {
            stardustUi.sortKey = k;
            stardustUi.sortDir = (k === "uid" || k === "detail" || k === "category") ? "asc" : "desc";
          }
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          renderStardustTableSection(hostEl, records, qUid);
        });
      });

      wrap.querySelectorAll("[data-sd-profile]").forEach((lnk) => {
        lnk.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          const uid = lnk.getAttribute("data-sd-profile");
          if (uid && typeof openUserProfileModal === "function") {
            e.preventDefault();
            const resolved = getResolvedStardustUserName(uid);
            openUserProfileModal({ uid, name: resolved || `用户 #${uid}` });
          }
        });
      });

      wrap.querySelectorAll("[data-sd-preview-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = btn.getAttribute("data-sd-preview-idx");
          const item = itemByRowIdx.get(String(idx));
          if (!item) return;
          openStardustPreviewDrawer({
            item,
            peerUid: item.targetUid,
            activeUid: qUid,
            records,
          });
        });
      });

      const wfFoot = document.createElement("div");
      wfFoot.style.cssText = "text-align:center;font-size:11.5px;color:var(--nsc-muted);padding:10px 4px;";
      if (sliceCount < filtered.length) {
        wfFoot.textContent = `继续下滑自动瀑布流加载更多（当前显示 ${sliceCount} / ${filtered.length} 条）`;
      } else {
        wfFoot.textContent = `已加载全部 ${filtered.length} 条流水`;
      }

      hostEl.appendChild(wrap);
      hostEl.appendChild(wfFoot);

      resolveVisibleStardustUids(visibleUids);
    }

    function renderStardustAnalytics(body) {
      let activeUid = getActiveStardustUid();
      if (!activeUid && !stardustUi.resolvingSelfUid) {
        stardustUi.resolvingSelfUid = true;
        ensureStardustUid()
          .then((uid) => {
            stardustUi.myUid = uid;
            if (!stardustUi.targetUid) stardustUi.targetUid = String(uid);
            loadStardustCacheFromIdb(stardustUi.targetUid);
            if (state.hubTab === "stardust" && state.hubStardustView === "analytics") {
              renderUserHubIfOpen();
            }
          })
          .catch(() => {})
          .finally(() => {
            stardustUi.resolvingSelfUid = false;
          });
      }
      if (activeUid) {
        loadStardustCacheFromIdb(activeUid);
      }

      const snap = stardustEngine.getState();
      const isRunningForTarget = Boolean(snap.running && stardustUi.runCtx && stardustUi.runCtx.uid === activeUid);
      const cached = activeUid ? _stardustUidCache.get(activeUid) : null;

      let records = [];
      if (isRunningForTarget) {
        const freshRecords = normalizeStardustRecords(snap.items || [], activeUid);
        records = stardustUi.runCtx.mode === "incremental"
          ? mergeStardustRecords(freshRecords, stardustUi.runCtx.baseRecords)
          : freshRecords;
      } else if (cached && Array.isArray(cached.records)) {
        records = cached.records;
      }

      const banner = document.createElement("div");
      banner.className = "nsc-ana-banner";

      // 任意用户查询栏
      const queryRow = document.createElement("div");
      queryRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;padding-bottom:8px;border-bottom:1px dashed var(--nsc-border);";

      const targetQueryWrap = document.createElement("div");
      targetQueryWrap.style.cssText = "display:flex;align-items:center;gap:6px;flex:1;min-width:240px;flex-wrap:wrap;";
      targetQueryWrap.innerHTML = `
        <input type="text" id="nsc-sd-target-input" name="nsc_sd_target" autocomplete="off" data-lpignore="true" data-form-type="other" class="nsc-search-input" placeholder="UID 或用户名（留空查自己）" style="flex:1;min-width:190px;max-width:280px;height:28px;" />
        <button type="button" class="nsc-checkin-btn primary" id="nsc-sd-target-btn" ${stardustUi.resolvingTarget ? "disabled" : ""}>${stardustUi.resolvingTarget ? "查询中..." : "查询"}</button>
      `;
      const targetInp = targetQueryWrap.querySelector("#nsc-sd-target-input");
      targetInp.value = stardustUi.targetInput || "";
      const triggerTargetQuery = () => {
        resolveTargetStardustUser(targetInp.value);
      };
      targetInp.addEventListener("input", () => {
        stardustUi.targetInput = targetInp.value;
      });
      targetInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          triggerTargetQuery();
        }
      });
      targetQueryWrap.querySelector("#nsc-sd-target-btn").addEventListener("click", triggerTargetQuery);

      const targetBadge = document.createElement("div");
      targetBadge.style.cssText = "display:flex;align-items:center;gap:6px;font-size:12px;color:var(--nsc-muted);";
      if (activeUid) {
        const activeHandle = getDisplayUserHandle(activeUid);
        const selfFlag = (String(activeUid) === String(stardustUi.myUid || state.currentUserId || "")) ? "（自己）" : "";
        targetBadge.innerHTML = `
          <img class="nsc-sd-rank-avatar" src="/avatar/${escHtml(activeUid)}.png" alt="" loading="lazy" />
          <span style="font-weight:600;color:var(--nsc-text);" data-nsc-sd-uid="${escHtml(activeUid)}">${escHtml(activeHandle)}</span>
          <span>UID:${escHtml(activeUid)}${escHtml(selfFlag)}</span>
        `;
      } else {
        targetBadge.textContent = "正在识别当前用户...";
      }

      queryRow.appendChild(targetQueryWrap);
      queryRow.appendChild(targetBadge);
      banner.appendChild(queryRow);

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;width:100%;";

      const statusBox = document.createElement("div");
      statusBox.style.cssText = "min-width:200px;flex:1;";
      const cacheTimeText = (cached && cached.lastSyncTs)
        ? ` · 缓存于 ${formatExactTime(cached.lastSyncTs)}`
        : "";
      const statusText = isRunningForTarget
        ? `正在${stardustUi.runCtx.mode === "incremental" ? "增量更新" : "全量拉取"}第 ${snap.page + 1} 批（已汇总 ${records.length} 条记录）...`
        : records.length > 0
          ? `已就绪 · 共分析 ${records.length} 条交互与转账记录${cacheTimeText}`
          : "点击「开始全量拉取」获取完整星辰收支与双向点赞统计";
      statusBox.innerHTML = `
        <div style="font-size:13px;font-weight:700;color:var(--nsc-text);">${escHtml(statusText)}</div>
        ${stardustUi.targetError ? `<div style="font-size:11.5px;color:var(--nsc-danger, #ff3b30);margin-top:3px;">${escHtml(stardustUi.targetError)}</div>` : ""}
        ${snap.error ? `<div style="font-size:11.5px;color:var(--nsc-danger, #ff3b30);margin-top:3px;">${escHtml(snap.error)}</div>` : ""}
      `;

      const btnGroup = document.createElement("div");
      btnGroup.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";

      if (isRunningForTarget) {
        const stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.className = "nsc-mac-btn";
        stopBtn.style.color = "var(--nsc-danger, #ff3b30)";
        stopBtn.textContent = "停止";
        stopBtn.addEventListener("click", () => stardustEngine.abort());
        btnGroup.appendChild(stopBtn);
      } else if (records.length > 0 && cached && cached.fullFetched) {
        const incBtn = document.createElement("button");
        incBtn.type = "button";
        incBtn.className = "nsc-mac-btn primary";
        incBtn.textContent = "增量更新";
        incBtn.disabled = !activeUid || snap.running;
        incBtn.addEventListener("click", () => startStardustSync(activeUid, "incremental"));
        btnGroup.appendChild(incBtn);

        const fullBtn = document.createElement("button");
        fullBtn.type = "button";
        fullBtn.className = "nsc-mac-btn";
        fullBtn.textContent = "重新全量";
        fullBtn.disabled = !activeUid || snap.running;
        fullBtn.addEventListener("click", () => startStardustSync(activeUid, "full"));
        btnGroup.appendChild(fullBtn);
      } else {
        const fetchBtn = document.createElement("button");
        fetchBtn.type = "button";
        fetchBtn.className = "nsc-mac-btn primary";
        fetchBtn.textContent = records.length > 0 ? "补全全量拉取" : "开始全量拉取";
        fetchBtn.disabled = !activeUid || snap.running;
        fetchBtn.addEventListener("click", async () => {
          const uid = activeUid || String(await ensureStardustUid());
          startStardustSync(uid, "full");
        });
        btnGroup.appendChild(fetchBtn);
      }

      const exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "nsc-mac-btn";
      exportBtn.textContent = "复制统计排行";
      exportBtn.disabled = records.length === 0 || isRunningForTarget;
      exportBtn.addEventListener("click", () => exportStardustSummaryMarkdown(records, exportBtn, activeUid));
      btnGroup.appendChild(exportBtn);

      topRow.appendChild(statusBox);
      topRow.appendChild(btnGroup);
      banner.appendChild(topRow);

      // 筛选栏与搜索框
      const filterRow = document.createElement("div");
      filterRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;padding-top:8px;border-top:1px dashed var(--nsc-border);";

      const seg = document.createElement("div");
      seg.className = "nsc-ns-switch";
      const filterDefs = [
        { id: "all", label: "全部" },
        { id: "upvote_in", label: "收到点赞" },
        { id: "upvote_out", label: "送出点赞" },
        { id: "transfer_out", label: "送出转账" },
        { id: "transfer_in", label: "收到转账" },
      ];
      const tableHost = document.createElement("div");

      filterDefs.forEach((f) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (stardustUi.filter === f.id ? " is-active" : "");
        b.textContent = f.label;
        b.addEventListener("click", () => {
          stardustUi.filter = f.id;
          stardustUi.visibleCount = STARDUST_PAGE_SIZE;
          seg.querySelectorAll(".nsc-ns-switch-item").forEach((el) => el.classList.remove("is-active"));
          b.classList.add("is-active");
          renderStardustTableSection(tableHost, records, activeUid);
        });
        seg.appendChild(b);
      });

      const searchWrap = document.createElement("div");
      searchWrap.className = "nsc-search-wrap";
      searchWrap.style.cssText = "width:auto;min-width:220px;";
      searchWrap.innerHTML = `<input type="text" class="nsc-search-input" autocomplete="off" data-lpignore="true" placeholder="搜索 UID / 用户名 / 留言 / 时间..." /><button type="button" class="nsc-search-clear" title="清空搜索" aria-label="清空搜索">${ICONS.close}</button>`;
      const searchInput = searchWrap.querySelector(".nsc-search-input");
      const searchClearBtn = searchWrap.querySelector(".nsc-search-clear");
      const syncSearchClear = () => {
        searchClearBtn.classList.toggle("is-visible", Boolean(searchInput.value));
      };
      searchInput.value = stardustUi.search;
      syncSearchClear();
      searchInput.addEventListener("input", () => {
        syncSearchClear();
        stardustUi.search = searchInput.value;
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        renderStardustTableSection(tableHost, records, activeUid);
      });
      searchClearBtn.addEventListener("click", () => {
        searchInput.value = "";
        syncSearchClear();
        stardustUi.search = "";
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        renderStardustTableSection(tableHost, records, activeUid);
        searchInput.focus();
      });

      filterRow.appendChild(seg);
      filterRow.appendChild(searchWrap);
      banner.appendChild(filterRow);
      body.appendChild(banner);

      if (records.length === 0) {
        if (!isRunningForTarget) {
          body.appendChild(tableHost);
          renderStardustTableSection(tableHost, records, activeUid);
        }
        return;
      }

      const summary = computeStardustSummary(records, activeUid);
      const kpi = document.createElement("div");
      kpi.className = "nsc-hub-kpi-grid";
      kpi.innerHTML = `
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">核算余额</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${escHtml(String(summary.displayBal))}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">累计收入</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-success, #16a34a);">+${summary.totalIncome}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">累计支出</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-danger, #ff3b30);">-${summary.totalExpense}</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">收到点赞</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-success, #16a34a);">${summary.upvoteInCount} 次 (+${summary.upvoteInStardust})</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">送出点赞</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${summary.upvoteOutCount} 次</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">送出转账</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-danger, #ff3b30);">${summary.transferOutCount} 笔 (-${summary.transferOutStardust})</div>
        </div>
        <div class="nsc-hub-kpi">
          <div class="nsc-hub-kpi-lbl">收到转账</div>
          <div class="nsc-hub-kpi-val" style="color:var(--nsc-accent);">${summary.transferInCount} 笔 (+${summary.transferInStardust})</div>
        </div>
      `;
      body.appendChild(kpi);

      // 星辰互动排行榜卡片
      const rankCard = document.createElement("div");
      rankCard.className = "nsc-ana-card";
      rankCard.style.marginBottom = "12px";
      const rankCats = [
        { id: "upvote_in", label: "获赞排行", unit: "星辰", sign: "+" },
        { id: "upvote_out", label: "送赞排行", unit: "次", sign: "" },
        { id: "transfer_in", label: "收到转账", unit: "星辰", sign: "+" },
        { id: "transfer_out", label: "送出转账", unit: "星辰", sign: "-" },
      ];
      const activeRankDef = rankCats.find((c) => c.id === stardustUi.rankCat) || rankCats[0];
      const rankList = buildStardustRankList(records, activeRankDef.id);
      const topRank = rankList.slice(0, 20);

      const curBoardLayout = ["center", "compact", "grid"].includes(state.uiPresets && state.uiPresets.boardLayout)
        ? state.uiPresets.boardLayout
        : "center";
      const boardLayouts = [
        { id: "center", label: "居中" },
        { id: "compact", label: "紧凑" },
        { id: "grid", label: "双栏" },
      ];

      rankCard.innerHTML = `
        <div class="nsc-ana-card-title" style="flex-wrap:wrap;">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span style="display:inline-flex;width:14px;height:14px;color:var(--nsc-accent);">${ICONS.award}</span>
            <span>星辰互动排行榜</span>
          </span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="nsc-ns-switch" id="nsc-sd-rank-tabs"></div>
            <div class="nsc-ns-switch" id="nsc-sd-rank-layout-switch" role="group" aria-label="排行榜布局">
              ${boardLayouts.map((l) => `<button type="button" class="nsc-ns-switch-item ${curBoardLayout === l.id ? "is-active" : ""}" data-boardlayout="${escHtml(l.id)}">${escHtml(l.label)}</button>`).join("")}
            </div>
            <button type="button" class="nsc-mini-btn" id="nsc-sd-rank-toggle">${stardustUi.showRank ? "收起" : "展开"}</button>
          </div>
        </div>
        <div id="nsc-sd-rank-list" class="is-layout-${escHtml(curBoardLayout)}"></div>
      `;
      const applyRankListLayout = (listEl, layout) => {
        if (!listEl) return;
        const mode = ["center", "compact", "grid"].includes(layout) ? layout : "center";
        listEl.classList.remove("is-layout-center", "is-layout-compact", "is-layout-grid");
        listEl.classList.add(`is-layout-${mode}`);
        if (!stardustUi.showRank) {
          listEl.style.display = "none";
          return;
        }
        listEl.style.display = "grid";
        if (mode === "compact") {
          listEl.style.gridTemplateColumns = "1fr";
          listEl.style.gap = "2px";
          listEl.style.maxWidth = "100%";
          listEl.style.margin = "0";
          listEl.style.width = "100%";
        } else if (mode === "center") {
          listEl.style.gridTemplateColumns = "1fr";
          listEl.style.gap = "6px";
          listEl.style.maxWidth = "660px";
          listEl.style.margin = "0 auto";
          listEl.style.width = "100%";
        } else {
          listEl.style.gridTemplateColumns = "repeat(auto-fill,minmax(260px,1fr))";
          listEl.style.gap = "6px";
          listEl.style.maxWidth = "100%";
          listEl.style.margin = "0";
          listEl.style.width = "100%";
        }
      };

      const rTabs = rankCard.querySelector("#nsc-sd-rank-tabs");
      rankCats.forEach((rc) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nsc-ns-switch-item" + (activeRankDef.id === rc.id ? " is-active" : "");
        b.textContent = rc.label;
        b.addEventListener("click", () => {
          stardustUi.rankCat = rc.id;
          stardustUi.showRank = true;
          renderUserHub();
        });
        rTabs.appendChild(b);
      });
      const rListEl = rankCard.querySelector("#nsc-sd-rank-list");
      applyRankListLayout(rListEl, curBoardLayout);

      rankCard.querySelectorAll("#nsc-sd-rank-layout-switch [data-boardlayout]").forEach((b) => {
        b.addEventListener("click", () => {
          const nextLayout = b.dataset.boardlayout || "center";
          if (!state.uiPresets || typeof state.uiPresets !== "object") state.uiPresets = {};
          state.uiPresets.boardLayout = nextLayout;
          saveJson(LS.UI_PRESETS, state.uiPresets);
          if (typeof syncUiPresetsToDom === "function") syncUiPresetsToDom();
          rankCard.querySelectorAll("#nsc-sd-rank-layout-switch [data-boardlayout]").forEach((btn) => {
            btn.classList.toggle("is-active", btn === b);
          });
          applyRankListLayout(rListEl, nextLayout);
        });
      });
      rankCard.querySelector("#nsc-sd-rank-toggle").addEventListener("click", () => {
        stardustUi.showRank = !stardustUi.showRank;
        renderUserHub();
      });
      if (stardustUi.showRank) {
        if (topRank.length === 0) {
          rListEl.innerHTML = `<div style="font-size:12px;color:var(--nsc-muted);padding:8px 2px;">暂无该分类排行数据</div>`;
        } else {
          const rankUidsToResolve = [];
          topRank.forEach((u, idx) => {
            rankUidsToResolve.push(u.uid);
            const rank = idx + 1;
            const rankCls = rank === 1 ? "rank1" : rank === 2 ? "rank2" : rank === 3 ? "rank3" : "";
            const handle = getDisplayUserHandle(u.uid);
            const valText = activeRankDef.id === "upvote_out"
              ? `${u.count} 次`
              : `${activeRankDef.sign}${u.totalAmount} · ${u.count}次`;
            const valColor = rank <= 3 ? "" : (activeRankDef.sign === "-" ? "var(--nsc-danger, #ff3b30)" : "var(--nsc-success, #16a34a)");

            const row = document.createElement("div");
            row.className = "nsc-hub-row";
            row.style.marginBottom = "0";
            row.style.padding = "7px 10px";
            row.title = "点击筛选并跳转到该用户的星辰往来明细";
            row.innerHTML = `
              <span class="nsc-board-rank ${rankCls}">${rank}</span>
              <img class="nsc-sd-rank-avatar" src="/avatar/${escHtml(u.uid)}.png" alt="" loading="lazy" decoding="async" />
              <div class="nsc-hub-row-main">
                <div class="nsc-hub-row-title" data-nsc-sd-uid="${escHtml(u.uid)}">${escHtml(handle)}</div>
                <div class="nsc-hub-row-sub"><span>UID: ${escHtml(u.uid)}</span><button type="button" class="nsc-mini-btn" data-sd-rank-preview="${escHtml(u.uid)}" style="padding:0 6px;font-size:10.5px;">流水预览 ▸</button></div>
              </div>
              <span class="nsc-board-gain ${rankCls}"${valColor ? ` style="color:${valColor};"` : ""}>${escHtml(valText)}</span>
            `;
            row.querySelector("[data-sd-rank-preview]").addEventListener("click", (e) => {
              e.stopPropagation();
              openStardustPreviewDrawer({
                item: null,
                peerUid: u.uid,
                activeUid,
                records,
              });
            });
            row.addEventListener("click", () => {
              stardustUi.search = String(u.uid);
              stardustUi.filter = activeRankDef.id;
              stardustUi.visibleCount = STARDUST_PAGE_SIZE;
              searchInput.value = String(u.uid);
              syncSearchClear();
              seg.querySelectorAll(".nsc-ns-switch-item").forEach((el, sIdx) => {
                el.classList.toggle("is-active", filterDefs[sIdx] && filterDefs[sIdx].id === activeRankDef.id);
              });
              renderStardustTableSection(tableHost, records, activeUid);
              tableHost.scrollIntoView({ behavior: "smooth", block: "start" });
            });
            rListEl.appendChild(row);
          });
          resolveVisibleStardustUids(rankUidsToResolve);
        }
      }
      body.appendChild(rankCard);
      body.appendChild(tableHost);

      renderStardustTableSection(tableHost, records, activeUid);
    }

    registerHubSubView("stardust", {
      render(body) {
        renderStardustAnalytics(body);
      },
      openForTarget(target) {
        const cleanUid = String(target && target.uid !== undefined ? target.uid : "").trim();
        if (!/^[1-9]\d*$/.test(cleanUid)) return false;
        if (stardustUi.runCtx && stardustUi.runCtx.uid !== cleanUid) {
          stardustEngine.abort();
          stardustUi.runCtx = null;
        }
        stardustUi.resolvingTarget = false;
        stardustUi.targetError = "";
        stardustUi.targetUid = cleanUid;
        stardustUi.targetInput = cleanUid;
        stardustUi.visibleCount = STARDUST_PAGE_SIZE;
        closeStardustDrawer();
        loadStardustCacheFromIdb(cleanUid);
        if (!getResolvedStardustUserName(cleanUid) && typeof fetchUserProfile === "function") {
          fetchUserProfile(cleanUid, (target && target.name) || "").then(() => {
            if (state.hubTab === "stardust" && state.hubStardustView === "analytics") renderUserHubIfOpen();
          }).catch(() => {});
        }
        return true;
      },
      getNativeHref() {
        const activeUid = getActiveStardustUid() || String(state.currentUserId || "");
        return activeUid ? `/stardust/list?member_id=${encodeURIComponent(activeUid)}` : "/stardust/list";
      },
      onScrollEnd() {
        if (state.hubTab !== "stardust" || state.hubStardustView !== "analytics") return;
        const host = stardustUi.lastTableHost;
        const recs = stardustUi.lastRecords;
        if (!host || !host.isConnected || !recs || recs.length === 0) return;
        const kw = stardustUi.search.trim().toLowerCase();
        const totalFiltered = recs.filter((item) => {
          if (stardustUi.filter !== "all" && item.category !== stardustUi.filter) return false;
          if (!kw) return true;
          return (
            String(item.targetUid || "").includes(kw) ||
            getResolvedStardustUserName(item.targetUid).toLowerCase().includes(kw) ||
            String(item.memo || "").toLowerCase().includes(kw) ||
            String(item.time || "").toLowerCase().includes(kw)
          );
        }).length;
        if (stardustUi.visibleCount < totalFiltered) {
          stardustUi.visibleCount += STARDUST_PAGE_SIZE;
          const hubBody = document.getElementById("nsc-hub-body");
          const prevTop = hubBody ? hubBody.scrollTop : 0;
          renderStardustTableSection(host, recs, getActiveStardustUid());
          if (hubBody) hubBody.scrollTop = prevTop;
        }
      },
    });

    if (typeof registerAuthResetHook === "function") {
      registerAuthResetHook("hub-analytics", () => {
        creditEngine.reset();
        stardustEngine.reset();
        _stardustUidCache.clear();
        _sdIdbChecked.clear();
        _sdIdbLoading.clear();
        stardustUi.myUid = null;
        stardustUi.targetUid = "";
        stardustUi.targetInput = "";
        stardustUi.targetError = "";
        stardustUi.runCtx = null;
        stardustUi.lastTableHost = null;
        stardustUi.lastRecords = [];
        stardustUi.failedUids.clear();
        stardustUi.resolveQueue = [];
        stardustUi.pendingResolveSet.clear();
        closeStardustDrawer();
      });
    }
  })();
