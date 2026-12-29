  const PRESET_RULE_POSTS = [
    {
      postId: "2",
      url: "/post-2-1",
      title: "论坛内容限制与违规处罚 2.0",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "全站版规",
      isPreset: true,
    },
    {
      postId: "3",
      url: "/post-3-1",
      title: "【新手必看】论坛运行机制",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "新手必看",
      isPreset: true,
    },
    {
      postId: "673",
      url: "/post-673-1",
      title: "交易版块规定及中介索引",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "交易",
      tag: "交易版规",
      isPreset: true,
    },
    {
      postId: "736085",
      url: "/post-736085-1",
      title: "『新规试行』用户交易/拼车等级限制",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "交易/拼车",
      isPreset: true,
    },
    {
      postId: "11214",
      url: "/post-11214-1",
      title: "关于 Aff 推广的规定（试行）",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "推广版规",
      isPreset: true,
    },
    {
      postId: "6800",
      url: "/post-6800-1",
      title: "推广板块规定与合作商家申请说明",
      author: "酒神",
      avatar: "/avatar/1.png",
      category: "推广",
      tag: "推广版规",
      isPreset: true,
    },
    {
      postId: "1",
      url: "/post-1-1",
      title: "隐私协议和服务条款",
      author: "Lloyd",
      avatar: "/avatar/1.png",
      category: "Dev",
      tag: "站点条款",
      isPreset: true,
    },
  ];

  const OFFICIAL_STAFF_AUTHORS = new Set(["lloyd", "酒神", "dajie000", "admin", "administrator", "nodeseek"]);
  const RULE_TITLE_RE = /(?:版规|规定|规则|新规|处罚|运行机制|违规|公告|声明|中介索引|条款|申诉|新手必看)/i;

  function ensurePresetRulePostsInit() {
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    let isInit = false;
    try { isInit = localStorage.getItem(LS.RULE_PRESETS_INIT) === "1"; } catch (_) {}
    if (isInit) return;
    const existing = new Set(state.rulePosts.map((r) => String(r && r.postId)));
    const merged = [...state.rulePosts];
    for (const p of PRESET_RULE_POSTS) {
      if (!existing.has(p.postId)) {
        merged.push({ ...p, replies: 0, addedAt: Date.now() });
      }
    }
    state.rulePosts = merged;
    saveJson(LS.RULE_POSTS, state.rulePosts);
    safeSetLs(LS.RULE_PRESETS_INIT, "1");
  }
  ensurePresetRulePostsInit();

  function restorePresetRulePosts() {
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const existing = new Set(state.rulePosts.map((r) => String(r && r.postId)));
    let added = 0;
    for (const p of PRESET_RULE_POSTS) {
      if (!existing.has(p.postId)) {
        state.rulePosts.push({ ...p, replies: 0, addedAt: Date.now() });
        added++;
      }
    }
    saveJson(LS.RULE_POSTS, state.rulePosts);
    safeSetLs(LS.RULE_PRESETS_INIT, "1");
    return added;
  }

  function isLikelyOfficialRulePost(it) {
    if (!it || !it.postId) return false;
    const title = String(it.title || "").trim();
    const author = String(it.author || "").trim().toLowerCase();
    const isStaff = Boolean(author && OFFICIAL_STAFF_AUTHORS.has(author));
    const hasRuleKw = RULE_TITLE_RE.test(title);
    if (isStaff && (hasRuleKw || /^(?:Dev|内版|交易|推广|日常)$/i.test(String(it.category || "")))) return true;
    return hasRuleKw && /(?:论坛|板块|版块|社区|交易|拼车|推广|aff|管理|等级|处罚)/i.test(title);
  }

  async function scanSmartRulePosts({ fetchRemote = true } = {}) {
    ensurePresetRulePostsInit();
    const pool = new Map();
    const pushItem = (it) => {
      if (!it || !it.postId) return;
      const pid = String(it.postId);
      if (!pool.has(pid)) pool.set(pid, it);
    };
    for (const ch of Object.values(state.channelData || {})) {
      if (ch && Array.isArray(ch.items)) ch.items.forEach(pushItem);
    }
    for (const h of Object.values(state.hotCache || {})) {
      if (h && Array.isArray(h.items)) h.items.forEach(pushItem);
    }
    for (const rec of Object.values(state.readMap || {})) {
      pushItem(rec);
    }
    if (fetchRemote && typeof parsePostListFromDoc === "function") {
      for (const path of ["/categories/dev", "/categories/inside"]) {
        try {
          const resp = await fetchWithTimeout(path, { credentials: "include", timeoutMs: 12000 });
          if (resp.ok) {
            const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
            if (typeof parsePostListFromDoc === "function") parsePostListFromDoc(doc).forEach(pushItem);
          }
        } catch (_) {}
      }
    }
    const existing = new Set((state.rulePosts || []).map((r) => String(r && r.postId)));
    const addedItems = [];
    for (const it of pool.values()) {
      const pid = String(it.postId);
      if (existing.has(pid) || !isLikelyOfficialRulePost(it)) continue;
      const isStaff = OFFICIAL_STAFF_AUTHORS.has(String(it.author || "").trim().toLowerCase());
      const entry = {
        postId: pid,
        url: it.url || `/post-${pid}-1`,
        title: String(it.title || `管理帖 #${pid}`).trim(),
        author: String(it.author || "").trim(),
        avatar: String(it.avatar || "").trim(),
        category: String(it.category || "").trim(),
        tag: isStaff ? "管理层" : "智能收纳",
        replies: Number(it.replies) || 0,
        addedAt: Date.now(),
      };
      state.rulePosts.unshift(entry);
      existing.add(pid);
      addedItems.push(entry);
    }
    if (addedItems.length > 0) {
      saveJson(LS.RULE_POSTS, state.rulePosts);
    }
    return addedItems;
  }

  function toggleRulePost(meta) {
    const pid = String((meta && meta.postId) || "").trim();
    if (!pid) return false;
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const idx = state.rulePosts.findIndex((r) => String(r.postId) === pid);
    let added = false;
    if (idx >= 0) {
      state.rulePosts.splice(idx, 1);
    } else {
      added = true;
      state.rulePosts.unshift({
        postId: pid,
        url: meta.url || `/post-${pid}-1`,
        title: String(meta.title || `版规帖 #${pid}`).trim(),
        author: String(meta.author || "").trim(),
        avatar: String(meta.avatar || "").trim(),
        category: String(meta.category || "").trim(),
        tag: String(meta.tag || "已收藏").trim(),
        replies: Number(meta.replies) || 0,
        addedAt: Date.now(),
      });
    }
    saveJson(LS.RULE_POSTS, state.rulePosts);
    if (typeof renderTopicList === "function") renderTopicList();
    return added;
  }

  async function addRulePostByInput(rawInput, customTitle = "") {
    const raw = String(rawInput || "").trim();
    const m = raw.match(/(?:post-|^#?)(\d+)/i);
    if (!m) throw new Error("请输入有效的帖子链接或帖子 ID（如 /post-12345-1）");
    const pid = m[1];
    let title = String(customTitle || "").trim();
    let author = "";
    let avatar = "";
    let category = "";
    if (!title) {
      try {
        const resp = await fetchWithTimeout(`/post-${pid}-1`, { credentials: "include", timeoutMs: 12000 });
        if (resp.ok) {
          const doc = new DOMParser().parseFromString(await resp.text(), "text/html");
          const h1 = doc.querySelector(".nsk-post .post-title h1 a, .nsk-post .post-title h1");
          title = (h1 ? h1.textContent.trim() : (doc.title || "").replace(/\s*-\s*NodeSeek.*$/i, "").trim());
          const opAuthorEl = doc.querySelector(".nsk-post .content-item .author-name");
          if (opAuthorEl) author = opAuthorEl.textContent.trim();
          const opAvEl = doc.querySelector(".nsk-post .content-item .avatar-wrapper img");
          if (opAvEl) avatar = opAvEl.getAttribute("src") || "";
          const catEl = doc.querySelector(".nsk-post a[href*='/categories/']");
          if (catEl) category = catEl.textContent.trim();
        }
      } catch (_) {}
    }
    if (!Array.isArray(state.rulePosts)) state.rulePosts = [];
    const existingIdx = state.rulePosts.findIndex((r) => String(r.postId) === pid);
    const entry = {
      postId: pid,
      url: `/post-${pid}-1`,
      title: title || `版规帖 #${pid}`,
      author,
      avatar,
      category,
      tag: OFFICIAL_STAFF_AUTHORS.has(author.toLowerCase()) ? "管理层" : "手动收藏",
      replies: 0,
      addedAt: Date.now(),
    };
    if (existingIdx >= 0) state.rulePosts[existingIdx] = { ...state.rulePosts[existingIdx], ...entry };
    else state.rulePosts.unshift(entry);
    saveJson(LS.RULE_POSTS, state.rulePosts);
    if (typeof renderTopicList === "function") renderTopicList();
    return entry;
  }

  function getScriptUpdateTargets() {
    const script = typeof GM_info !== "undefined" && GM_info.script ? GM_info.script : null;
    const metaStr = typeof GM_info !== "undefined" && GM_info.scriptMetaStr ? GM_info.scriptMetaStr : "";
    const parseMetaField = (field) => {
      const m = metaStr.match(new RegExp(`^\\s*//\\s*@${field}\\s+([^\\s]+)`, "im"));
      return m ? m[1].trim() : "";
    };
    const updateUrl = String((script && script.updateURL) || parseMetaField("updateURL") || "").trim();
    const downloadUrl = String((script && script.downloadURL) || parseMetaField("downloadURL") || updateUrl || "").trim();
    const isHttp = (u) => /^https?:\/\//i.test(u);
    return {
      metaUrl: isHttp(updateUrl) ? updateUrl : (isHttp(downloadUrl) ? downloadUrl : ""),
      downloadUrl: isHttp(downloadUrl) ? downloadUrl : (isHttp(updateUrl) ? updateUrl : ""),
    };
  }

  function compareSemver(a, b) {
    const pa = String(a || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }

  function renderUpdateButton() {
    const btn = document.getElementById("nsc-update-btn");
    if (!btn) return;
    const targets = getScriptUpdateTargets();
    const u = state.updateInfo;
    if (!targets.metaUrl) {
      btn.classList.remove("has-update");
      btn.disabled = true;
      btn.style.opacity = "0.72";
      btn.style.cursor = "default";
      btn.title = `当前 v${u.current} · 未配置 @updateURL（本地/独立构建模式，已禁用远程覆盖更新）`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>本地 v${escHtml(u.current)}</span></span>`;
      return;
    }
    btn.disabled = false;
    btn.style.opacity = "";
    btn.style.cursor = "";
    btn.classList.toggle("has-update", Boolean(u.hasUpdate));
    if (u.checking) {
      btn.title = `正在检查更新（当前 v${u.current}）...`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检测中...</span></span>`;
      return;
    }
    if (u.hasUpdate && u.latest) {
      btn.title = `发现新版本 v${u.latest}（当前 v${u.current}），点击一键更新`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>更新 v${escHtml(u.latest)}</span></span><span class="nsc-nav-badge">新</span>`;
      return;
    }
    if (u.error) {
      btn.title = `检测失败 (${u.error})，点击重试`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检测失败</span></span>`;
      return;
    }
    if (u.justChecked) {
      btn.title = `当前已是最新版本 v${u.current}`;
      btn.innerHTML = `<span class="nsc-nav-left">${ICONS.check}<span>已是最新</span></span>`;
      return;
    }
    btn.title = `当前 v${u.current} · 每小时自动检测一次，点击立即检查更新`;
    btn.innerHTML = `<span class="nsc-nav-left">${ICONS.update}<span>检查更新</span></span>`;
  }

  function parseRawGithubUrl(rawUrl) {
    const m = String(rawUrl || "").trim().match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i);
    if (!m) return null;
    return {
      owner: m[1],
      repo: m[2],
      branch: m[3],
      restPath: m[4].replace(/[?#].*$/, ""),
    };
  }

  function extractShaFromGitRefs(refsText, branch) {
    const safeBranch = String(branch || "main").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = String(refsText || "").match(new RegExp(`([0-9a-f]{40})\\s+refs/heads/${safeBranch}(?:\\x00|\\r|\\n|$)`, "i"));
    return (m && m[1]) ? m[1] : "";
  }

  async function resolveLatestGithubSha(owner, repo, branch) {
    try {
      const refsText = await fetchRemoteMetaText(
        `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}.git/info/refs?service=git-upload-pack`
      );
      const sha = extractShaFromGitRefs(refsText, branch);
      if (sha) return sha;
    } catch (_) {}

    try {
      const apiText = await fetchRemoteMetaText(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(branch)}`);
      const json = safeJsonParse(apiText, null);
      return (json && json.sha) ? String(json.sha) : "";
    } catch (_) {
      return "";
    }
  }

  function isTrustedUpdateInstallUrl(candidateUrl, trustedDownloadUrl) {
    const cand = String(candidateUrl || "").trim();
    const base = String(trustedDownloadUrl || "").trim();
    if (!cand || !base) return false;
    let candParsed;
    let baseParsed;
    try {
      candParsed = new URL(cand);
      baseParsed = new URL(base);
    } catch (_) {
      return false;
    }
    if (candParsed.protocol !== "https:" || baseParsed.protocol !== "https:") return false;
    if (candParsed.username || candParsed.password || candParsed.search || candParsed.hash) return false;
    if (candParsed.pathname.includes("..") || decodeURIComponent(candParsed.pathname).includes("..")) return false;
    if (cand === base) return true;
    const parsedBase = parseRawGithubUrl(base);
    const parsedCand = parseRawGithubUrl(cand);
    if (!parsedBase || !parsedCand) return false;
    if (
      parsedCand.owner !== parsedBase.owner ||
      parsedCand.repo !== parsedBase.repo ||
      parsedCand.restPath !== parsedBase.restPath
    ) {
      return false;
    }
    const ref = parsedCand.branch;
    return (
      ref === parsedBase.branch ||
      /^[0-9a-f]{40}$/i.test(ref) ||
      /^v?\d+\.\d+\.\d+(?:-[0-9a-zA-Z.-]+)?$/.test(ref)
    );
  }

  async function resolveFreshGithubInstallUrl(downloadUrl, latestVersion, knownSha = "") {
    const rawUrl = String(downloadUrl || "").trim();
    if (!rawUrl) return "";
    const parsed = parseRawGithubUrl(rawUrl);
    if (!parsed) return rawUrl;
    const { owner, repo, branch, restPath } = parsed;
    const encOwner = encodeURIComponent(owner);
    const encRepo = encodeURIComponent(repo);
    const cleanVer = String(latestVersion || "").replace(/^v/i, "").trim();

    if (/^\d+\.\d+\.\d+(?:-[0-9a-zA-Z.-]+)?$/.test(cleanVer)) {
      const probePath = /\.user\.js$/i.test(restPath) ? restPath.replace(/\.user\.js$/i, ".meta.js") : restPath;
      for (const tagRef of [`v${cleanVer}`, cleanVer]) {
        const probeUrl = `https://raw.githubusercontent.com/${encOwner}/${encRepo}/${encodeURIComponent(tagRef)}/${probePath}`;
        const tagUrl = `https://raw.githubusercontent.com/${encOwner}/${encRepo}/${encodeURIComponent(tagRef)}/${restPath}`;
        try {
          const text = await fetchRemoteMetaText(probeUrl);
          const vm = text.match(/\/\/\s*@version\s+([^\s]+)/i);
          if (vm && compareSemver(vm[1].trim(), cleanVer) >= 0) {
            return tagUrl;
          }
        } catch (_) {}
      }
    }

    const sha = knownSha || await resolveLatestGithubSha(owner, repo, branch);
    if (sha && /^[0-9a-f]{40}$/i.test(sha)) {
      return `https://raw.githubusercontent.com/${encOwner}/${encRepo}/${sha}/${restPath}`;
    }

    return rawUrl;
  }

  async function openSeekChatUpdateInstall() {
    const targets = getScriptUpdateTargets();
    if (!targets.downloadUrl) return;
    const u = state.updateInfo;
    let url = isTrustedUpdateInstallUrl(u.installUrl, targets.downloadUrl) ? u.installUrl : "";
    if (!url || url === targets.downloadUrl) {
      url = await resolveFreshGithubInstallUrl(targets.downloadUrl, u.latest);
      if (!isTrustedUpdateInstallUrl(url, targets.downloadUrl)) url = targets.downloadUrl;
      u.installUrl = url;
    }
    if (!isTrustedUpdateInstallUrl(url, targets.downloadUrl)) url = targets.downloadUrl;
    try {
      if (typeof GM_openInTab === "function") {
        GM_openInTab(url, { active: true, insert: true, setParent: true });
        return;
      }
    } catch (_) {}
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function fetchRemoteMetaText(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest === "function") {
        GM_xmlhttpRequest({
          method: "GET",
          url,
          headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
          anonymous: true,
          timeout: 10000,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) resolve(res.responseText || "");
            else reject(new Error(`HTTP ${res.status}`));
          },
          onerror: () => reject(new Error("网络请求失败")),
          ontimeout: () => reject(new Error("请求超时")),
        });
        return;
      }
      fetchWithTimeout(url, { cache: "no-store", credentials: "omit", timeoutMs: 10000 })
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then(resolve, reject);
    });
  }

  const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

  async function checkSeekChatUpdate(manual = false) {
    const u = state.updateInfo;
    const targets = getScriptUpdateTargets();
    if (!targets.metaUrl) {
      u.hasUpdate = false;
      u.checking = false;
      renderUpdateButton();
      return;
    }
    if (u.checking) return;
    if (!manual) {
      safeRemoveLs(LS.UPDATE_CHECK);
      const rawCached = secureGet(LS.UPDATE_CHECK, null);
      const cached = typeof rawCached === "string" ? safeJsonParse(rawCached, null) : rawCached;
      if (
        cached &&
        cached.ts &&
        cached.metaUrl === targets.metaUrl &&
        Date.now() - cached.ts < UPDATE_CHECK_INTERVAL_MS &&
        cached.latest
      ) {
        u.latest = String(cached.latest || "");
        u.installUrl = isTrustedUpdateInstallUrl(cached.installUrl, targets.downloadUrl) ? cached.installUrl : "";
        u.hasUpdate = compareSemver(u.latest, u.current) > 0;
        renderUpdateButton();
        return;
      }
    }
    u.checking = true;
    u.error = "";
    u.justChecked = false;
    renderUpdateButton();
    try {
      let text = "";
      let knownSha = "";
      const ghMeta = parseRawGithubUrl(targets.metaUrl);
      if (manual && ghMeta) {
        knownSha = await resolveLatestGithubSha(ghMeta.owner, ghMeta.repo, ghMeta.branch);
        if (knownSha && /^[0-9a-f]{40}$/i.test(knownSha)) {
          const shaMetaUrl = `https://raw.githubusercontent.com/${encodeURIComponent(ghMeta.owner)}/${encodeURIComponent(ghMeta.repo)}/${knownSha}/${ghMeta.restPath}`;
          try {
            text = await fetchRemoteMetaText(shaMetaUrl);
          } catch (_) {
            text = "";
          }
        }
      }
      if (!text) {
        const sep = targets.metaUrl.includes("?") ? "&" : "?";
        const url = manual ? `${targets.metaUrl}${sep}_t=${Date.now()}` : targets.metaUrl;
        text = await fetchRemoteMetaText(url);
      }
      const m = text.match(/\/\/\s*@version\s+([^\s]+)/i);
      const latest = m ? m[1].trim() : "";
      if (!latest) throw new Error("未解析到版本号");
      u.latest = latest;
      u.hasUpdate = compareSemver(latest, u.current) > 0;
      const resolvedInstall = u.hasUpdate
        ? await resolveFreshGithubInstallUrl(targets.downloadUrl, latest, knownSha)
        : targets.downloadUrl;
      u.installUrl = isTrustedUpdateInstallUrl(resolvedInstall, targets.downloadUrl) ? resolvedInstall : targets.downloadUrl;
      u.justChecked = manual && !u.hasUpdate;
      safeRemoveLs(LS.UPDATE_CHECK);
      secureSet(LS.UPDATE_CHECK, { latest, metaUrl: targets.metaUrl, installUrl: u.installUrl, ts: Date.now() });
      if (u.justChecked) {
        setTimeout(() => {
          u.justChecked = false;
          renderUpdateButton();
        }, 2000);
      }
    } catch (err) {
      u.error = err.message || "检测失败";
    } finally {
      u.checking = false;
      renderUpdateButton();
    }
  }

  function getChannelUnreadCount(channelId) {
    if (channelId === "history") return 0;
    if (channelId === "at-me") return Number(state.unreadCounts.atMe) || 0;
    if (channelId === "reply-me") return Number(state.unreadCounts.reply) || 0;
    if (channelId === "pm") return Number(state.unreadCounts.message) || 0;
    if (channelId === "sys-notice") return Number(state.unreadCounts.sysNotice) || 0;
    const data = state.channelData[channelId];
    if (!data || !data.items) return 0;
    let count = 0;
    for (const it of data.items) {
      if (isBlacklisted(it.author)) continue;
      const st = getReadStatus(it.postId, it.replies).status;
      if (st === "unread" || st === "updated") count++;
    }
    return count;
  }

  // =========================================================================
  // 扩展插槽注册表与共享 FeedEngine 底座
  // =========================================================================
  function upsertRegistryItem(list, item, sortFn = null) {
    if (!item || !item.id) return;
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) list[idx] = { ...list[idx], ...item };
    else list.push(item);
    if (typeof sortFn === "function") list.sort(sortFn);
  }

  function removeRegistryItem(list, id) {
    if (!Array.isArray(list) || !id) return false;
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) {
      list.splice(idx, 1);
      return true;
    }
    return false;
  }

  function registerTheme(manifest) {
    if (!manifest || !manifest.id || !manifest.name) return;
    const themeId = String(manifest.id).trim();
    if (
      BUILTIN_THEME_IDS.has(themeId.toLowerCase()) &&
      Array.isArray(state.registry.themes) &&
      state.registry.themes.some((t) => t && t.id === themeId)
    ) {
      return;
    }
    upsertRegistryItem(state.registry.themes, {
      baseScheme: manifest.baseScheme === "dark" ? "dark" : "light",
      order: 50,
      ...manifest,
      id: themeId,
      tokens: sanitizeThemeTokens(manifest.tokens),
      extraCss: sanitizePluginCss(manifest.extraCss || ""),
    }, (a, b) => (a.order ?? 50) - (b.order ?? 50));
    if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
  }

  const BUILTIN_HUB_TAB_IDS = new Set([
    "notif", "posts", "comments", "collections", "credit", "stardust",
    "fans", "attendance", "progress", "setting", "lucky", "invite",
  ]);
  const BUILTIN_HUB_SUBVIEW_IDS = new Set(["credit", "stardust"]);
  const BUILTIN_NAV_IDS = new Set([
    "home", "history", "award", "at-me", "reply-me", "pm", "sys-notice",
    "daily", "tech", "info", "review", "trade", "carpool", "promotion",
    "life", "dev", "photo-share", "expose", "inside", "sandbox",
  ]);
  const _builtinHubTabIds = new Set();
  const _builtinHubSubViewIds = new Set();
  const _builtinBubbleEnhancerIds = new Set();
  const _builtinUserActionIds = new Set();
  const _builtinNavItemIds = new Set();

  function _isReservedNavId(rawId) {
    const norm = String(rawId || "").trim().toLowerCase();
    if (!norm) return true;
    if (BUILTIN_NAV_IDS.has(norm)) return true;
    if (typeof CHANNELS !== "undefined" && Array.isArray(CHANNELS)) {
      return CHANNELS.some((c) => c && String(c.id || "").trim().toLowerCase() === norm);
    }
    return false;
  }

  function registerHubTab(tabSpec, opts = {}) {
    if (!tabSpec || !tabSpec.id || !tabSpec.label) return false;
    const tabId = String(tabSpec.id).trim();
    if (!tabId || !isSafeDictKey(tabId)) return false;
    const norm = tabId.toLowerCase();
    const isExt = Boolean(opts && opts.external === true);
    if (BUILTIN_HUB_TAB_IDS.has(norm)) return false;
    if (isExt && _builtinHubTabIds.has(norm)) return false;
    const nextSpec = { order: 80, ...tabSpec, id: tabId };
    if (tabSpec.nativeHref != null && tabSpec.nativeHref !== "") {
      nextSpec.nativeHref = safeUrl(tabSpec.nativeHref, true) || "/notification";
    } else {
      delete nextSpec.nativeHref;
    }
    upsertRegistryItem(state.registry.hubTabs, nextSpec, (a, b) => (a.order ?? 80) - (b.order ?? 80));
    if (!isExt) _builtinHubTabIds.add(norm);
    return true;
  }

  function registerHubSubView(tabId, handler, opts = {}) {
    const id = String(tabId || "").trim();
    if (!id || !handler || !isSafeDictKey(id)) return false;
    const norm = id.toLowerCase();
    const isExt = Boolean(opts && opts.external === true);
    const alreadyExists = Object.prototype.hasOwnProperty.call(state.registry.hubSubViews, id);
    if (isExt && (BUILTIN_HUB_SUBVIEW_IDS.has(norm) || BUILTIN_HUB_TAB_IDS.has(norm) || _builtinHubSubViewIds.has(norm))) {
      return false;
    }
    if ((BUILTIN_HUB_SUBVIEW_IDS.has(norm) || _builtinHubSubViewIds.has(norm)) && alreadyExists) {
      return false;
    }
    state.registry.hubSubViews[id] = handler;
    if (!isExt) _builtinHubSubViewIds.add(norm);
    return true;
  }

  function registerBubbleEnhancer(spec, opts = {}) {
    if (!spec || !spec.id || typeof spec.run !== "function") return false;
    const id = String(spec.id).trim();
    if (!id || !isSafeDictKey(id)) return false;
    const norm = id.toLowerCase();
    const isExt = Boolean(opts && opts.external === true);
    if (isExt && _builtinBubbleEnhancerIds.has(norm)) return false;
    upsertRegistryItem(state.registry.bubbleEnhancers, { priority: 50, ...spec, id }, (a, b) => (a.priority ?? 50) - (b.priority ?? 50));
    if (!isExt) _builtinBubbleEnhancerIds.add(norm);
    return true;
  }

  function registerUserAction(spec, opts = {}) {
    if (!spec || !spec.id || typeof spec.onClick !== "function") return false;
    const id = String(spec.id).trim();
    if (!id || !isSafeDictKey(id)) return false;
    const norm = id.toLowerCase();
    const isExt = Boolean(opts && opts.external === true);
    if (isExt && _builtinUserActionIds.has(norm)) return false;
    upsertRegistryItem(state.registry.userActions, { order: 50, places: ["profile"], ...spec, id }, (a, b) => (a.order ?? 50) - (b.order ?? 50));
    if (!isExt) _builtinUserActionIds.add(norm);
    return true;
  }

  function registerNavItem(spec, opts = {}) {
    if (!spec || !spec.id || !spec.name) return false;
    const navId = String(spec.id).trim();
    if (!navId || !isSafeDictKey(navId)) return false;
    const norm = navId.toLowerCase();
    const isExt = Boolean(opts && opts.external === true);
    if (_isReservedNavId(navId)) return false;
    if (isExt && _builtinNavItemIds.has(norm)) return false;
    upsertRegistryItem(state.registry.navItems, { order: 90, group: "board", ...spec, id: navId }, (a, b) => (a.order ?? 90) - (b.order ?? 90));
    if (!isExt) _builtinNavItemIds.add(norm);
    return true;
  }

  function isBubbleEnhancerEnabled(id) {
    return !(state.disabledEnhancers && state.disabledEnhancers.has(String(id || "")));
  }

  function setBubbleEnhancerEnabled(id, enabled) {
    const key = String(id || "");
    if (!key) return;
    if (!state.disabledEnhancers) state.disabledEnhancers = new Set();
    if (enabled) state.disabledEnhancers.delete(key);
    else state.disabledEnhancers.add(key);
    saveJson(LS.DISABLED_ENHANCERS, Array.from(state.disabledEnhancers));
  }

  function isPluginEnabled(pluginId) {
    const key = String(pluginId || "");
    if (!key || key === "plugins/core-workbench-base.js") return true;
    return !(state.disabledPlugins && state.disabledPlugins.has(key));
  }

  function setPluginEnabled(pluginId, enabled) {
    const key = String(pluginId || "");
    if (!key || key === "plugins/core-workbench-base.js") return;
    if (!state.disabledPlugins) state.disabledPlugins = new Set();
    if (enabled) state.disabledPlugins.delete(key);
    else state.disabledPlugins.add(key);
    saveJson(LS.DISABLED_PLUGINS, Array.from(state.disabledPlugins));
    if (key.startsWith("user-plugin:")) {
      const uid = key.slice("user-plugin:".length);
      const rec = Array.isArray(state.userPlugins) ? state.userPlugins.find((p) => p && p.id === uid) : null;
      if (rec) {
        rec.enabled = Boolean(enabled);
        secureSet(LS.USER_PLUGINS, state.userPlugins);
        if (enabled) activateUserPluginSpec(rec);
        else deactivateUserPluginSpec(rec.id);
      }
    } else if (key.startsWith("ext-plugin:")) {
      const eid = key.slice("ext-plugin:".length);
      const rec = Array.isArray(state.runtimeUserPlugins) ? state.runtimeUserPlugins.find((p) => p && p.id === eid) : null;
      if (rec) {
        rec.enabled = Boolean(enabled);
        if (enabled) activateUserPluginSpec({ ...rec, id: `ext:${eid}` });
        else deactivateUserPluginSpec(`ext:${eid}`);
      }
    }
    if (typeof syncPluginAvailabilityToUi === "function") syncPluginAvailabilityToUi();
    if (typeof renderLeftNav === "function") renderLeftNav();
    if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
  }

  const _userPluginCleanupMap = new Map();

  function normalizeUserPluginId(rawId, fallbackName) {
    const cleaned = String(rawId || fallbackName || `plugin_${Date.now().toString(36)}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return cleaned || `plugin_${Date.now().toString(36)}`;
  }

  function buildScopedSdkApi(pluginId) {
    const cleanups = [];
    const safePrefix = `up_${pluginId}`;
    return {
      cleanups,
      sdk: {
        version: (state.updateInfo && state.updateInfo.current) || "",
        pluginId,
        registerTheme(manifest) {
          if (!manifest || !manifest.id || !manifest.name) return;
          const themeId = String(manifest.id).trim();
          if (!themeId || BUILTIN_THEME_IDS.has(themeId.toLowerCase())) return;
          const safeManifest = {
            ...manifest,
            id: themeId,
            tokens: sanitizeThemeTokens(manifest.tokens),
            extraCss: sanitizePluginCss(manifest.extraCss || ""),
          };
          registerTheme(safeManifest);
          cleanups.push(() => {
            if (!BUILTIN_THEME_IDS.has(themeId.toLowerCase())) {
              removeRegistryItem(state.registry.themes, themeId);
              if (typeof syncRegisteredThemesCss === "function") syncRegisteredThemesCss();
            }
          });
        },
        registerNavItem(spec) {
          if (!spec || !spec.id) return;
          const id = `${safePrefix}:${spec.id}`;
          if (!registerNavItem({ ...spec, id }, { external: true })) return;
          cleanups.push(() => {
            removeRegistryItem(state.registry.navItems, id);
            if (typeof renderLeftNav === "function") renderLeftNav();
          });
          if (typeof renderLeftNav === "function") renderLeftNav();
        },
        registerHubTab(spec) {
          if (!spec || !spec.id) return;
          const id = `${safePrefix}:${spec.id}`;
          if (!registerHubTab({ ...spec, id }, { external: true })) return;
          cleanups.push(() => {
            removeRegistryItem(state.registry.hubTabs, id);
            if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
          });
          if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        },
        registerBubbleEnhancer(spec) {
          if (!spec || !spec.id || typeof spec.run !== "function") return;
          const id = `${safePrefix}:${spec.id}`;
          if (!registerBubbleEnhancer({ ...spec, id }, { external: true })) return;
          cleanups.push(() => removeRegistryItem(state.registry.bubbleEnhancers, id));
        },
        registerUserAction(spec) {
          if (!spec || !spec.id || typeof spec.onClick !== "function") return;
          const id = `${safePrefix}:${spec.id}`;
          if (!registerUserAction({ ...spec, id }, { external: true })) return;
          cleanups.push(() => removeRegistryItem(state.registry.userActions, id));
        },
        injectCss(cssText) {
          const styleEl = document.createElement("style");
          styleEl.dataset.nscUserPluginStyle = pluginId;
          styleEl.textContent = sanitizePluginCss(cssText);
          (document.head || document.documentElement).appendChild(styleEl);
          cleanups.push(() => styleEl.remove());
          return styleEl;
        },
        openPost(meta) {
          if (typeof openPostInChat === "function") openPostInChat(meta);
        },
        openExternalUrl(url) {
          return openExternalUrl(url);
        },
        escHtml,
        copyText: copyTextToClipboard,
        getStateSnapshot() {
          return {
            currentUser: state.currentUser,
            currentUserId: state.currentUserId,
            activeChannel: state.activeChannel,
            currentPostId: state.currentPostId,
            themeMode: state.themeMode,
          };
        },
      },
    };
  }

  function deactivateUserPluginSpec(pluginId) {
    const list = _userPluginCleanupMap.get(pluginId);
    if (Array.isArray(list)) {
      for (const fn of list) {
        try { fn(); } catch (_) {}
      }
      _userPluginCleanupMap.delete(pluginId);
    }
  }

  function activateUserPluginSpec(spec) {
    if (!spec || !spec.id) return { ok: false, error: "插件缺少 id" };
    deactivateUserPluginSpec(spec.id);
    if (spec.enabled === false) return { ok: true, skipped: true };
    const { sdk, cleanups } = buildScopedSdkApi(spec.id);
    const frozenSdk = Object.freeze(sdk);
    const frozenIcons = Object.freeze({ ...ICONS });
    try {
      const code = String(spec.code || "").trim();
      if (code) {
        // 自定义动态插件在已显式信任确认的上下文中运行（非独立安全沙箱），默认遮蔽 GM_* / unsafeWindow / SeekChatSDK 标识符
        const fn = new Function(
          "sdk",
          "ICONS",
          "GM_getValue",
          "GM_setValue",
          "GM_deleteValue",
          "GM_xmlhttpRequest",
          "GM_openInTab",
          "GM_info",
          "unsafeWindow",
          "SeekChatSDK",
          `"use strict";\n${code}`
        );
        const ret = fn(frozenSdk, frozenIcons);
        if (typeof ret === "function") cleanups.push(ret);
      } else if (typeof spec.setup === "function") {
        const ret = spec.setup(frozenSdk, frozenIcons);
        if (typeof ret === "function") cleanups.push(ret);
      }
      _userPluginCleanupMap.set(spec.id, cleanups);
      return { ok: true };
    } catch (err) {
      for (const fn of cleanups) { try { fn(); } catch (_) {} }
      return { ok: false, error: (err && err.message) || "插件执行异常" };
    }
  }

  function mountAllSavedUserPlugins() {
    if (!Array.isArray(state.userPlugins)) state.userPlugins = [];
    for (const p of state.userPlugins) {
      if (p && p.id && p.enabled !== false && isPluginEnabled(`user-plugin:${p.id}`)) {
        activateUserPluginSpec(p);
      }
    }
  }

  function upsertUserPlugin(inputSpec) {
    if (!inputSpec || typeof inputSpec !== "object") throw new Error("插件定义无效");
    const name = String(inputSpec.name || "").trim();
    const id = normalizeUserPluginId(inputSpec.id, name);
    const code = String(inputSpec.code || "").trim();
    if (!name) throw new Error("请填写插件名称");
    if (!code) throw new Error("请填写插件代码");
    const entry = {
      id,
      name,
      version: String(inputSpec.version || "1.0.0").trim(),
      author: String(inputSpec.author || "自定义").trim(),
      desc: String(inputSpec.desc || "用户扩展插件").trim(),
      code,
      enabled: inputSpec.enabled !== false,
      updatedAt: Date.now(),
    };
    if (!Array.isArray(state.userPlugins)) state.userPlugins = [];
    const idx = state.userPlugins.findIndex((p) => p && p.id === id);
    if (idx >= 0) state.userPlugins[idx] = entry;
    else state.userPlugins.push(entry);
    secureSet(LS.USER_PLUGINS, state.userPlugins);
    if (entry.enabled) {
      const res = activateUserPluginSpec(entry);
      if (!res.ok) throw new Error(res.error || "插件运行报错");
    } else {
      deactivateUserPluginSpec(id);
    }
    return entry;
  }

  function removeUserPlugin(pluginId) {
    const id = String(pluginId || "").trim();
    if (!id) return;
    deactivateUserPluginSpec(id);
    if (Array.isArray(state.userPlugins)) {
      state.userPlugins = state.userPlugins.filter((p) => p && p.id !== id);
      secureSet(LS.USER_PLUGINS, state.userPlugins);
    }
    if (state.disabledPlugins && state.disabledPlugins.delete(`user-plugin:${id}`)) {
      saveJson(LS.DISABLED_PLUGINS, Array.from(state.disabledPlugins));
    }
  }

  function initGlobalSeekChatSdk() {
    const sdkObj = {
      version: (state.updateInfo && state.updateInfo.current) || "",
      registerTheme(manifest) {
        if (!manifest || !manifest.id || !manifest.name) return;
        const themeId = String(manifest.id).trim();
        if (!themeId || BUILTIN_THEME_IDS.has(themeId.toLowerCase())) return;
        registerTheme({
          ...manifest,
          id: themeId,
          tokens: sanitizeThemeTokens(manifest.tokens),
          extraCss: sanitizePluginCss(manifest.extraCss || ""),
        });
      },
      registerHubTab(tabSpec) {
        return registerHubTab(tabSpec, { external: true });
      },
      registerHubSubView(tabId, handler) {
        return registerHubSubView(tabId, handler, { external: true });
      },
      registerBubbleEnhancer(spec) {
        return registerBubbleEnhancer(spec, { external: true });
      },
      registerUserAction(spec) {
        return registerUserAction(spec, { external: true });
      },
      registerNavItem(spec) {
        return registerNavItem(spec, { external: true });
      },
      registerExternalPlugin(manifest) {
        if (!manifest || !manifest.id || typeof manifest.setup !== "function") {
          throw new Error("registerExternalPlugin 需要提供 { id, name, setup(sdk) }");
        }
        const id = normalizeUserPluginId(manifest.id, manifest.name);
        const entry = {
          id,
          name: String(manifest.name || id),
          version: String(manifest.version || "1.0.0"),
          author: String(manifest.author || "外部脚本"),
          desc: String(manifest.desc || "通过 window.SeekChatSDK 挂载的外部插件"),
          setup: manifest.setup,
          enabled: isPluginEnabled(`ext-plugin:${id}`),
        };
        if (!Array.isArray(state.runtimeUserPlugins)) state.runtimeUserPlugins = [];
        upsertRegistryItem(state.runtimeUserPlugins, entry);
        if (entry.enabled) activateUserPluginSpec({ ...entry, id: `ext:${id}` });
        if (typeof renderLeftNav === "function") renderLeftNav();
        if (typeof renderUserHubIfOpen === "function") renderUserHubIfOpen();
        return id;
      },
      getRegistryStats() {
        return {
          themes: (state.registry.themes || []).length,
          hubTabs: (state.registry.hubTabs || []).length,
          bubbleEnhancers: (state.registry.bubbleEnhancers || []).length,
          userActions: (state.registry.userActions || []).length,
          navItems: (state.registry.navItems || []).length,
          userPlugins: (state.userPlugins || []).length,
          externalPlugins: (state.runtimeUserPlugins || []).length,
        };
      },
    };
    window.SeekChatSDK = Object.freeze(sdkObj);
    try {
      window.dispatchEvent(new CustomEvent("seekchat:ready", { detail: { version: sdkObj.version } }));
    } catch (_) {}
  }

  function runBubbleEnhancers(containerEl, ctx = {}) {
    if (!containerEl) return;
    for (const enh of state.registry.bubbleEnhancers) {
      if (ctx.preview && enh.preview !== true) continue;
      if (!isBubbleEnhancerEnabled(enh.id)) continue;
      try {
        enh.run(containerEl, ctx);
      } catch (_) {}
    }
  }

  function applyOrderedConfig(baseList, cfg, protectedIds = []) {
    const order = Array.isArray(cfg && cfg.order) ? cfg.order : [];
    const hiddenSet = new Set(Array.isArray(cfg && cfg.hidden) ? cfg.hidden : []);
    for (const pid of protectedIds) hiddenSet.delete(pid);
    const rankMap = new Map(order.map((id, idx) => [id, idx]));
    const sorted = [...baseList].sort((a, b) => {
      const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 10000 + baseList.indexOf(a);
      const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 10000 + baseList.indexOf(b);
      return ra - rb;
    });
    return sorted.map((item) => ({ ...item, hidden: hiddenSet.has(item.id) }));
  }

  function getOrderedChannels(includeHidden = false) {
    const merged = [...CHANNELS, ...state.registry.navItems];
    const items = applyOrderedConfig(merged, state.navConfig, ["home"]);
    return includeHidden ? items : items.filter((x) => !x.hidden);
  }

  function getOrderedRightTabs(includeHidden = false) {
    const items = applyOrderedConfig(RIGHT_TABS, state.rightConfig, []);
    if (includeHidden) return items;
    const visible = items.filter((x) => !x.hidden);
    return visible.length > 0 ? visible : [items[0]].filter(Boolean);
  }

  const DHJ_SYNC_COOLDOWN_MS = 60 * 60 * 1000;
  const DHJ_REMOTE_MAX_ITEMS = 2000;
  let _dhjSyncInFlight = null;

  function parseRemoteStickerList(rawText, opts = {}) {
    const baseUrl = String(opts.baseUrl || (typeof DHJ_STICKER_BASE_URL === "string" ? DHJ_STICKER_BASE_URL : "https://img.170705.xyz/images/小黄鸡/"));
    const namePrefix = String(opts.namePrefix || "大黄鸡");
    const maxItems = Number(opts.maxItems) > 0 ? Number(opts.maxItems) : DHJ_REMOTE_MAX_ITEMS;
    const seen = new Set();
    const items = [];
    const lines = String(rawText || "").split(/\r?\n/);

    for (const rawLine of lines) {
      if (items.length >= maxItems) break;
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || line.startsWith("//")) continue;

      let customAlt = "";
      let candidateUrl = "";
      const mdMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)$/);
      if (mdMatch) {
        const rawAlt = String(mdMatch[1] || "").trim();
        candidateUrl = String(mdMatch[2] || "").trim();
        const looksLikeFile =
          /^[0-9a-f]{16,}\.[a-z0-9]+$/i.test(rawAlt) ||
          /^[^/\\\s]+\.(?:png|jpe?g|gif|webp|avif|bmp)$/i.test(rawAlt);
        if (rawAlt && !looksLikeFile) {
          const cleanAlt = rawAlt.replace(/[\[\]()\r\n]/g, "").trim();
          if (cleanAlt) {
            customAlt = cleanAlt.startsWith(namePrefix) ? cleanAlt : `${namePrefix}_${cleanAlt}`;
          }
        }
      } else if (/^https?:\/\//i.test(line)) {
        candidateUrl = line.split(/\s+/)[0];
      } else if (/^[^/\\\s?#]+\.(?:png|jpe?g|gif|webp|avif|bmp)$/i.test(line)) {
        candidateUrl = `${baseUrl}${line}`;
      } else {
        continue;
      }

      const validUrl = typeof safeUrl === "function" ? safeUrl(candidateUrl, false) : "";
      if (!validUrl) continue;

      let dedupKey = validUrl;
      try {
        dedupKey = decodeURIComponent(validUrl);
      } catch (_) {}
      dedupKey = dedupKey.trim();
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const idxStr = String(items.length + 1).padStart(2, "0");
      items.push({
        name: customAlt || `${namePrefix}${idxStr}`,
        url: validUrl,
      });
    }
    return { items };
  }

  function diffRemoteStickerItems(prevItems, nextItems) {
    const normKey = (raw) => {
      const s = String(raw || "").trim();
      if (!s) return "";
      try { return decodeURIComponent(s); } catch (_) { return s; }
    };
    const prev = Array.isArray(prevItems) ? prevItems : [];
    const next = Array.isArray(nextItems) ? nextItems : [];
    const prevKeys = prev.map((x) => normKey(x && x.url));
    const nextKeys = next.map((x) => normKey(x && x.url));
    const prevSet = new Set(prevKeys.filter(Boolean));
    const nextSet = new Set(nextKeys.filter(Boolean));

    const addedItems = next.filter((x, idx) => nextKeys[idx] && !prevSet.has(nextKeys[idx]));
    const removedCount = prev.filter((x, idx) => prevKeys[idx] && !nextSet.has(prevKeys[idx])).length;
    const unchanged =
      prevKeys.length === nextKeys.length &&
      prevKeys.every((k, idx) => k === nextKeys[idx]);
    const isAppendOnly =
      !unchanged &&
      removedCount === 0 &&
      nextKeys.length > prevKeys.length &&
      prevKeys.every((k, idx) => nextKeys[idx] === k);
    const appendedSlice = isAppendOnly ? next.slice(prev.length) : [];
    return {
      unchanged,
      isAppendOnly,
      addedCount: addedItems.length,
      removedCount,
      appendedSlice,
      total: next.length,
    };
  }

  function getRemoteDhjStickerSource() {
    const targets = typeof getScriptUpdateTargets === "function" ? getScriptUpdateTargets() : { metaUrl: "", downloadUrl: "" };
    const parsed = parseRawGithubUrl(targets.metaUrl || targets.downloadUrl || "");
    const owner = (parsed && parsed.owner) || "suifeng2026";
    const repo = (parsed && parsed.repo) || "SeekChat";
    const branch = (parsed && parsed.branch) || "main";
    const path = "stickers/dhj.txt";
    return {
      owner,
      repo,
      branch,
      path,
      rawUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`,
    };
  }

  function getEffectiveStickerGroups() {
    const remoteCache = state.remoteDhjStickers;
    const remoteItems =
      remoteCache && Array.isArray(remoteCache.items) && remoteCache.items.length > 0
        ? remoteCache.items
        : null;
    const builtIn = STICKER_GROUPS.map((g) => {
      if (g && g.id === "dhj" && remoteItems) {
        return { ...g, items: remoteItems, isRemote: true };
      }
      return g;
    });
    const custom = Array.isArray(state.customStickers) ? state.customStickers : [];
    const validCustom = custom
      .filter((g) => g && g.id && g.label && Array.isArray(g.items) && g.items.length > 0)
      .map((g) => ({ ...g, isCustom: true }));
    return [...builtIn, ...validCustom];
  }

  async function syncRemoteDhjStickers({ force = false, silent = false } = {}) {
    if (_dhjSyncInFlight) return _dhjSyncInFlight;
    const cached =
      state.remoteDhjStickers &&
      Array.isArray(state.remoteDhjStickers.items) &&
      state.remoteDhjStickers.items.length > 0
        ? state.remoteDhjStickers
        : null;
    const curGroup = getEffectiveStickerGroups().find((g) => g && g.id === "dhj");
    const currentItems = Array.isArray(curGroup?.items) ? curGroup.items : [];

    if (!force && cached && cached.checkedAt && Date.now() - Number(cached.checkedAt) < DHJ_SYNC_COOLDOWN_MS) {
      return {
        status: "cooldown",
        changed: false,
        unchanged: true,
        isAppendOnly: false,
        addedCount: 0,
        removedCount: 0,
        appendedSlice: [],
        total: cached.items.length,
        sha: cached.sha || "",
      };
    }

    const notifyUi = (diff = null) => {
      if (typeof applyDhjSyncToOpenPanels === "function") {
        try { applyDhjSyncToOpenPanels(diff); } catch (_) {}
      }
    };

    const run = (async () => {
      state.dhjSyncStatus = {
        syncing: true,
        text: "比对远端清单...",
        error: "",
        lastResult: state.dhjSyncStatus?.lastResult || null,
      };
      notifyUi(null);

      const src = getRemoteDhjStickerSource();
      const latestSha = await resolveLatestGithubSha(src.owner, src.repo, src.branch);

      if (latestSha && cached && cached.sha && latestSha === cached.sha) {
        const touched = { ...cached, checkedAt: Date.now() };
        state.remoteDhjStickers = touched;
        saveJson(LS.REMOTE_DHJ_STICKERS, touched);
        const res = {
          status: "up-to-date",
          shaMatched: true,
          changed: false,
          unchanged: true,
          isAppendOnly: false,
          addedCount: 0,
          removedCount: 0,
          appendedSlice: [],
          total: touched.items.length,
          sha: latestSha,
        };
        state.dhjSyncStatus = {
          syncing: false,
          text: `已是最新（${touched.items.length} 枚）`,
          error: "",
          lastResult: res,
        };
        notifyUi(null);
        return res;
      }

      let rawText = "";
      if (latestSha && /^[0-9a-f]{40}$/i.test(latestSha)) {
        try {
          rawText = await fetchRemoteMetaText(
            `https://raw.githubusercontent.com/${encodeURIComponent(src.owner)}/${encodeURIComponent(src.repo)}/${latestSha}/${src.path}`
          );
        } catch (_) {
          rawText = "";
        }
      }
      if (!rawText) {
        const fallbackUrl = force ? `${src.rawUrl}?_t=${Date.now()}` : src.rawUrl;
        rawText = await fetchRemoteMetaText(fallbackUrl);
      }

      const parsed = parseRemoteStickerList(rawText);
      if (!parsed.items || parsed.items.length === 0) {
        throw new Error("远端清单为空或无有效图片链接");
      }

      const diff = diffRemoteStickerItems(currentItems, parsed.items);
      const now = Date.now();
      const nextCache = {
        ver: 1,
        sha: latestSha || (cached && cached.sha) || "",
        checkedAt: now,
        syncedAt: diff.unchanged && cached && cached.syncedAt ? cached.syncedAt : now,
        items: parsed.items,
      };
      state.remoteDhjStickers = nextCache;
      saveJson(LS.REMOTE_DHJ_STICKERS, nextCache);

      const status = diff.unchanged ? "up-to-date" : (diff.isAppendOnly ? "appended" : "updated");
      let text = `已是最新（${diff.total} 枚）`;
      if (diff.isAppendOnly) {
        text = `已追加 +${diff.addedCount} 枚（共 ${diff.total} 枚）`;
      } else if (!diff.unchanged) {
        const parts = [];
        if (diff.addedCount > 0) parts.push(`+${diff.addedCount}`);
        if (diff.removedCount > 0) parts.push(`-${diff.removedCount}`);
        text = parts.length > 0 ? `已同步 ${parts.join(" / ")}（共 ${diff.total} 枚）` : `已重排（共 ${diff.total} 枚）`;
      }
      const res = {
        status,
        shaMatched: false,
        changed: !diff.unchanged,
        ...diff,
        sha: nextCache.sha,
      };
      state.dhjSyncStatus = {
        syncing: false,
        text,
        error: "",
        lastResult: res,
      };
      notifyUi(diff.unchanged ? null : diff);
      return res;
    })()
      .catch((err) => {
        const msg = (err && err.message) || "网络异常";
        const res = {
          status: "error",
          changed: false,
          unchanged: true,
          isAppendOnly: false,
          addedCount: 0,
          removedCount: 0,
          appendedSlice: [],
          total: currentItems.length,
          error: msg,
        };
        state.dhjSyncStatus = {
          syncing: false,
          text: silent ? `离线缓存 · 共 ${currentItems.length} 枚` : `更新失败：${msg}`,
          error: msg,
          lastResult: res,
        };
        notifyUi(null);
        return res;
      })
      .finally(() => {
        _dhjSyncInFlight = null;
        if (state.dhjSyncStatus && state.dhjSyncStatus.syncing) {
          state.dhjSyncStatus.syncing = false;
        }
      });

    _dhjSyncInFlight = run;
    return run;
  }

  function isSafePaneSkinUrl(raw) {
    const u = String(raw || "").trim();
    if (!u) return false;
    if (/^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|ico);base64,[a-z0-9+/=]+$/i.test(u)) return true;
    return Boolean(safeUrl(u, true));
  }

  function applyPaneSkinCssToEl(el, rawUrl, cfg) {
    if (!el) return;
    const trimmed = String(rawUrl || "").trim();
    const isRasterData = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|ico);base64,[a-z0-9+/=]+$/i.test(trimmed);
    const validUrl = !isSafePaneSkinUrl(trimmed)
      ? ""
      : (isRasterData ? trimmed : safeUrl(trimmed, true));
    const safeCssUrl = validUrl
      ? `url("${validUrl.replace(/["\\\n\r]/g, (ch) => encodeURIComponent(ch))}")`
      : "none";
    const opacity = validUrl ? Math.min(1, Math.max(0, Number(cfg.opacity ?? 0.25))) : 0;
    const blur = Math.min(24, Math.max(0, Number(cfg.blur ?? 0)));
    const fit = cfg.fit === "contain" ? "contain" : cfg.fit === "repeat" ? "auto" : "cover";
    const rep = cfg.fit === "repeat" ? "repeat" : "no-repeat";
    el.classList.toggle("has-pane-skin", Boolean(validUrl && opacity > 0));
    el.style.setProperty("--nsc-pane-bg-img", validUrl ? safeCssUrl : "none");
    el.style.setProperty("--nsc-pane-bg-opacity", String(opacity));
    el.style.setProperty("--nsc-pane-bg-blur", `${blur}px`);
    el.style.setProperty("--nsc-pane-bg-size", fit);
    el.style.setProperty("--nsc-pane-bg-repeat", rep);
  }

  function applyPaneSkinsToDom() {
    const skins = state.paneSkins || {};
    for (const spec of PANE_SKIN_SPECS) {
      const el = document.querySelector(spec.selector);
      if (!el) continue;
      const cfg = skins[spec.id] || {};
      if (cfg.hasLocalImg) {
        const cached = _paneSkinLocalCache.get(spec.id);
        if (cached) {
          applyPaneSkinCssToEl(el, cached, cfg);
          continue;
        }
        applyPaneSkinCssToEl(el, "", cfg);
        nscIdbGet(`pane_skin_img_${spec.id}`).then((dataUrl) => {
          if (typeof dataUrl === "string" && dataUrl && (typeof _isSafeLocalImageData !== "function" || _isSafeLocalImageData(dataUrl))) {
            _paneSkinLocalCache.set(spec.id, dataUrl);
            const curCfg = (state.paneSkins && state.paneSkins[spec.id]) || {};
            if (curCfg.hasLocalImg) {
              const targetEl = document.querySelector(spec.selector);
              if (targetEl) applyPaneSkinCssToEl(targetEl, dataUrl, curCfg);
            }
          }
        }).catch(() => {});
        continue;
      }
      const url = String(cfg.url || "").trim();
      applyPaneSkinCssToEl(el, url, cfg);
    }
  }

  function applyChatPrefsToDom() {
    const p = state.chatPrefs || {};
    const root = document.documentElement;
    if (!root) return;
    const lh = Math.min(2.2, Math.max(1.2, Number(p.lineHeight || 1.55)));
    const gap = Math.min(28, Math.max(4, Number(p.msgGap || 12)));
    const mw = Math.min(720, Math.max(220, Number(p.imgMaxW || 480)));
    const mh = Math.min(680, Math.max(160, Number(p.imgMaxH || 320)));
    root.style.setProperty("--nsc-chat-line-height", String(lh));
    root.style.setProperty("--nsc-chat-msg-gap", `${gap}px`);
    root.style.setProperty("--nsc-chat-img-max-w", `${mw}px`);
    root.style.setProperty("--nsc-chat-img-max-h", `${mh}px`);
  }

  function syncUiPresetsToDom() {
    const root = document.documentElement;
    const body = document.body;
    if (!root) return;
    const ui = state.uiPresets || {};
    const lc = ui.levelCustom || {};
    const radius = Math.min(20, Math.max(0, Number(lc.radius ?? 10)));
    root.style.setProperty("--nsc-kpi-radius", `${radius}px`);
    root.style.setProperty("--nsc-kpi-align", lc.align === "left" ? "flex-start" : "center");
    root.style.setProperty("--nsc-kpi-text-align", lc.align === "left" ? "left" : "center");
    if (body) {
      body.dataset.nscKpiStyle = ui.levelStyle || "card";
      body.dataset.nscFeedStyle = ui.feedStyle || "minimal";
      body.dataset.nscFeedLayout = ui.feedLayout || "grid";
      body.dataset.nscKpiIcon = lc.showIcon === false ? "0" : "1";
      body.dataset.nscKpiTopbar = lc.topBar === false ? "0" : "1";
      body.dataset.nscKpiBar = lc.barStyle || "solid";
      body.dataset.nscBoardLayout = ui.boardLayout || "center";
      body.dataset.nscSnColor = ui.sysNoticeTitleColor || "text";
    }

    const snColorMode = ui.sysNoticeTitleColor || "text";
    const safeColorRe = /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}(?:\s*,\s*\d{1,3}){2}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;
    const safeSnHex = safeColorRe.test(String(ui.sysNoticeTitleCustomColor || "").trim())
      ? String(ui.sysNoticeTitleCustomColor).trim()
      : "#007aff";
    root.style.removeProperty("--nsc-sn-post-color");
    if (body) {
      if (snColorMode === "custom") body.style.setProperty("--nsc-sn-post-color", safeSnHex);
      else body.style.removeProperty("--nsc-sn-post-color");
    }

    let ntStyle = document.getElementById("nsc-nav-tuning-style");
    const nt = ui.navTuning && typeof ui.navTuning === "object" ? ui.navTuning : null;
    if (nt && (nt.enabled || (nt.unreadDotColor && nt.unreadDotColor !== "auto"))) {
      const safeNt = (v, fb) => (safeColorRe.test(String(v || "").trim()) ? String(v).trim() : fb);
      const decls = [];
      if (nt.enabled) {
        decls.push(`--nsc-nav-browse-fg: ${safeNt(nt.browseFg, "#007aff")};`);
        decls.push(`--nsc-nav-browse-active: ${safeNt(nt.browseActive, "#1f6feb")};`);
        decls.push(`--nsc-nav-msg-fg: ${safeNt(nt.msgFg, "#db2777")};`);
        decls.push(`--nsc-nav-msg-active: ${safeNt(nt.msgActive, "#f45b9a")};`);
        decls.push(`--nsc-nav-board-fg: ${safeNt(nt.boardFg, "#5856d6")};`);
        decls.push(`--nsc-nav-board-active: ${safeNt(nt.boardActive, "#007aff")};`);
        decls.push(`--nsc-nav-admin-fg: ${safeNt(nt.adminFg, "#8b7355")};`);
      }
      const dotMode = nt.unreadDotColor || "auto";
      const dotPresetMap = {
        cyan: { bg: "#38bdf8", glow: "rgba(56, 189, 248, 0.50)" },
        emerald: { bg: "#10b981", glow: "rgba(16, 185, 129, 0.48)" },
        coral: { bg: "#fb7185", glow: "rgba(251, 113, 133, 0.48)" },
        amber: { bg: "#f59e0b", glow: "rgba(245, 158, 11, 0.48)" },
        violet: { bg: "#a78bfa", glow: "rgba(167, 139, 250, 0.50)" },
      };
      if (dotMode === "custom") {
        const cHex = safeNt(nt.unreadDotCustom, "#38bdf8");
        const [dr, dg, db] = parseRgbTuple(cHex, [56, 189, 248]);
        decls.push(`--nsc-unread-dot-bg: ${cHex};`);
        decls.push(`--nsc-unread-dot-glow: rgba(${dr}, ${dg}, ${db}, 0.40);`);
      } else if (dotPresetMap[dotMode]) {
        decls.push(`--nsc-unread-dot-bg: ${dotPresetMap[dotMode].bg};`);
        decls.push(`--nsc-unread-dot-glow: ${dotPresetMap[dotMode].glow};`);
      }
      if (!ntStyle && document.head) {
        ntStyle = document.createElement("style");
        ntStyle.id = "nsc-nav-tuning-style";
        document.head.appendChild(ntStyle);
      }
      if (ntStyle) {
        ntStyle.textContent = decls.length > 0
          ? `body.nsc-app-active, body.nsc-app-active.dark-layout, body.nsc-app-active.nsc-theme-dusk { ${decls.join(" ")} }`
          : "";
      }
      if (body) body.classList.toggle("nsc-nav-tuning-on", Boolean(nt.enabled));
    } else {
      if (body) body.classList.remove("nsc-nav-tuning-on");
      if (ntStyle) ntStyle.textContent = "";
    }

    const ct = ui.customTheme || {};
    const customVars = [
      "--nsc-bg", "--nsc-bg-elev", "--nsc-bg-card", "--nsc-bg-nav",
      "--nsc-bg-list", "--nsc-bg-chat", "--nsc-bg-right", "--nsc-bubble-other",
      "--nsc-text", "--nsc-muted", "--nsc-border", "--nsc-hover", "--nsc-accent",
      "--nsc-accent-soft", "--nsc-active-item", "--nsc-thread-bg", "--nsc-quote-bg",
      "--nsc-bubble-self", "--nsc-bubble-self-text", "--nsc-bubble-self-chip-bg",
      "--nsc-bubble-self-quote-bg", "--nsc-bubble-self-border",
      "--nsc-bubble-self-heading", "--nsc-bubble-self-link", "--nsc-bubble-self-link-bg",
      "--nsc-bubble-self-link-hover-bg", "--nsc-bubble-self-link-ul",
      "--nsc-code-bg", "--nsc-code-text",
      "--nsc-sel-bg", "--nsc-sel-fg", "--nsc-sel-self-bg", "--nsc-sel-self-fg",
      "--nsc-sel-code-bg", "--nsc-sel-code-fg",
    ];
    let ctStyle = document.getElementById("nsc-custom-theme-style");
    if (ct.enabled) {
      if (body) body.classList.add("nsc-custom-theme-on");
      const safeColor = (v, fb) => (safeColorRe.test(String(v || "").trim()) ? String(v).trim() : fb);
      const baseScheme = ct.baseScheme === "dark" ? "dark" : ct.baseScheme === "dusk" ? "dusk" : "light";
      const schemeDefaults = {
        light: { bg: "#f5f5f7", cardBg: "#ffffff", text: "#1d1d1f", muted: "#6e6e73", border: "rgba(0,0,0,0.08)", hover: "rgba(0,0,0,0.045)", threadBg: "rgba(238,241,246,0.85)", quoteBg: "rgba(0,0,0,0.045)", accent: "#007aff", codeBg: "#f1f5f9", codeText: "#1e293b" },
        dusk: { bg: "#efe6d6", cardBg: "#faf4e8", text: "#3a3025", muted: "#665746", border: "rgba(115,86,52,0.14)", hover: "rgba(120,88,52,0.075)", threadBg: "rgba(228,217,198,0.90)", quoteBg: "rgba(120,88,52,0.085)", accent: "#b8621c", codeBg: "#e9e4d9", codeText: "#2d2926" },
        dark: { bg: "#181a1f", cardBg: "#22252c", text: "#e5e7eb", muted: "#a8abb4", border: "rgba(255,255,255,0.105)", hover: "rgba(255,255,255,0.075)", threadBg: "rgba(38,41,49,0.92)", quoteBg: "rgba(255,255,255,0.075)", accent: "#0a84ff", codeBg: "rgba(15,23,42,0.72)", codeText: "#e2e8f0" },
      }[baseScheme];
      const bg = safeColor(ct.bg, schemeDefaults.bg);
      const cardBg = safeColor(ct.cardBg, schemeDefaults.cardBg);
      const navBg = safeColor(ct.navBg, bg);
      const listBg = safeColor(ct.listBg, cardBg);
      const chatBg = safeColor(ct.chatBg, bg);
      const rightBg = safeColor(ct.rightBg, cardBg);
      const otherBubble = safeColor(ct.otherBg, cardBg);
      const text = safeColor(ct.text, schemeDefaults.text);
      const accent = safeColor(ct.accent, schemeDefaults.accent);
      const [ar, ag, ab] = parseRgbTuple(accent, [0, 122, 255]);
      const accentSoft = `rgba(${ar}, ${ag}, ${ab}, ${baseScheme === "dark" ? "0.21" : "0.13"})`;
      const activeItem = `rgba(${ar}, ${ag}, ${ab}, ${baseScheme === "dark" ? "0.24" : "0.14"})`;
      const selfBg = safeColor(ct.selfBg, accent);
      const selfLum = relLuminance(parseRgbTuple(selfBg, [0, 122, 255]));
      const selfIsLight = selfLum > 0.38;
      const autoSelfText = selfIsLight ? "#111827" : "#ffffff";
      const selfText = safeColor(ct.selfText, autoSelfText);
      const selfChipBg = selfIsLight ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.20)";
      const selfQuoteBg = selfIsLight ? "rgba(0, 0, 0, 0.065)" : "rgba(0, 0, 0, 0.18)";
      const selfBorder = selfIsLight ? "rgba(0, 0, 0, 0.16)" : "rgba(255, 255, 255, 0.28)";
      const selfHeading = selfIsLight ? "#0e8a4d" : "#bbf7d0";
      const selfLink = selfIsLight ? "#047857" : "#bbf7d0";
      const selfLinkBg = selfIsLight ? "rgba(16, 185, 129, 0.14)" : "rgba(6, 78, 59, 0.42)";
      const selfLinkHoverBg = selfIsLight ? "rgba(16, 185, 129, 0.22)" : "rgba(6, 78, 59, 0.56)";
      const selfLinkUl = selfIsLight ? "rgba(4, 120, 87, 0.55)" : "rgba(187, 247, 208, 0.85)";
      const codeBg = safeColor(ct.codeBg, schemeDefaults.codeBg);
      const codeText = safeColor(ct.codeText, schemeDefaults.codeText);
      const blendRgb = (baseRgb, topRgb, alpha) =>
        baseRgb.map((v, idx) => Math.round(v * (1 - alpha) + topRgb[idx] * alpha));
      const pickContrastFg = (bgRgb, prefText) => {
        const prefRgb = parseRgbTuple(prefText, [29, 29, 31]);
        if (contrastRatio(bgRgb, prefRgb) >= 4.5) return prefText;
        return pickReadableText(bgRgb, "#ffffff", "#111827");
      };
      const accentRgb = [ar, ag, ab];
      const cardRgb = parseRgbTuple(otherBubble, baseScheme === "dark" ? [47, 51, 61] : [255, 255, 255]);
      const selAlpha = baseScheme === "dark" ? 0.36 : 0.24;
      const selBg = `rgba(${ar}, ${ag}, ${ab}, ${selAlpha})`;
      const selFg = pickContrastFg(blendRgb(cardRgb, accentRgb, selAlpha), text);
      const selfRgb = parseRgbTuple(selfBg, accentRgb);
      const selfSelAlpha = selfIsLight ? 0.18 : 0.44;
      const selfSelTint = selfIsLight ? [15, 23, 42] : [15, 23, 42];
      const selfSelBg = `rgba(15, 23, 42, ${selfSelAlpha})`;
      const selfSelFg = pickContrastFg(blendRgb(selfRgb, selfSelTint, selfSelAlpha), selfText);
      const codeRgb = parseRgbTuple(codeBg, baseScheme === "dark" ? [15, 23, 42] : [241, 245, 249]);
      const codeIsLight = relLuminance(codeRgb) > 0.38;
      const codeSelAlpha = codeIsLight ? 0.24 : 0.36;
      const codeSelTint = codeIsLight ? accentRgb : [56, 189, 248];
      const codeSelBg = `rgba(${codeSelTint[0]}, ${codeSelTint[1]}, ${codeSelTint[2]}, ${codeSelAlpha})`;
      const codeSelFg = pickContrastFg(blendRgb(codeRgb, codeSelTint, codeSelAlpha), codeText);
      if (!ctStyle && document.head) {
        ctStyle = document.createElement("style");
        ctStyle.id = "nsc-custom-theme-style";
        document.head.appendChild(ctStyle);
      }
      if (ctStyle) {
        ctStyle.textContent = `
          body.nsc-app-active.nsc-custom-theme-on[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on.dark-layout[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on.nsc-theme-dusk[data-nsc-theme],
          body.nsc-app-active.nsc-custom-theme-on {
            --nsc-bg: ${bg};
            --nsc-bg-elev: ${cardBg};
            --nsc-bg-card: ${cardBg};
            --nsc-bg-nav: ${navBg};
            --nsc-bg-list: ${listBg};
            --nsc-bg-chat: ${chatBg};
            --nsc-bg-right: ${rightBg};
            --nsc-bubble-other: ${otherBubble};
            --nsc-text: ${text};
            --nsc-muted: ${schemeDefaults.muted};
            --nsc-border: ${schemeDefaults.border};
            --nsc-hover: ${schemeDefaults.hover};
            --nsc-thread-bg: ${schemeDefaults.threadBg};
            --nsc-quote-bg: ${schemeDefaults.quoteBg};
            --nsc-accent: ${accent};
            --nsc-accent-soft: ${accentSoft};
            --nsc-active-item: ${activeItem};
            --nsc-bubble-self: ${selfBg};
            --nsc-bubble-self-text: ${selfText};
            --nsc-bubble-self-chip-bg: ${selfChipBg};
            --nsc-bubble-self-quote-bg: ${selfQuoteBg};
            --nsc-bubble-self-border: ${selfBorder};
            --nsc-bubble-self-heading: ${selfHeading};
            --nsc-bubble-self-link: ${selfLink};
            --nsc-bubble-self-link-bg: ${selfLinkBg};
            --nsc-bubble-self-link-hover-bg: ${selfLinkHoverBg};
            --nsc-bubble-self-link-ul: ${selfLinkUl};
            --nsc-code-bg: ${codeBg};
            --nsc-code-text: ${codeText};
            --nsc-sel-bg: ${selBg};
            --nsc-sel-fg: ${selFg};
            --nsc-sel-self-bg: ${selfSelBg};
            --nsc-sel-self-fg: ${selfSelFg};
            --nsc-sel-code-bg: ${codeSelBg};
            --nsc-sel-code-fg: ${codeSelFg};
          }
        `;
      }
      for (const v of customVars) root.style.removeProperty(v);
    } else {
      if (body) body.classList.remove("nsc-custom-theme-on");
      if (ctStyle) ctStyle.textContent = "";
      for (const v of customVars) root.style.removeProperty(v);
    }
  }
