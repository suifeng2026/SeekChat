import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { readCoreModule } from "../build.mjs";

const configSrc = readCoreModule("01-config-icons");
const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const shellSrc = readCoreModule("05-shell-composer");
const channelsSrc = readCoreModule("06-channels-messages");
const profileSrc = readCoreModule("08-profile-right");
const macThemeSrc = fs.readFileSync(path.resolve("src/themes/mac-default.js"), "utf8");

function makeTextNode(value) {
  return {
    nodeType: 3,
    nodeValue: String(value),
    parentNode: null,
    get textContent() { return this.nodeValue; },
    set textContent(v) { this.nodeValue = String(v); },
  };
}

function makeDomNode(tag = "div", canvasDrawLog = null) {
  const classes = new Set();
  const attrs = new Map();
  const listeners = { capture: new Map(), bubble: new Map() };
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    id: "",
    dataset: {},
    style: {
      setProperty(k, v) { this[k] = String(v); },
      removeProperty(k) { delete this[k]; },
    },
    childNodes: [],
    parentNode: null,
    isConnected: true,
    offsetWidth: 42,
    offsetHeight: 16,
    get children() {
      return this.childNodes.filter((c) => c && c.nodeType === 1);
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    set className(v) {
      classes.clear();
      String(v || "").trim().split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    get textContent() {
      return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.tagName === "CANVAS" ? "" : c.textContent)).join("");
    },
    set textContent(v) {
      this.childNodes = [];
      if (v !== "" && v !== null && v !== undefined) {
        const tn = makeTextNode(v);
        tn.parentNode = node;
        this.childNodes.push(tn);
      }
    },
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, on) => (on === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (on ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "class") node.className = v;
      if (k === "id") node.id = String(v);
    },
    getAttribute(k) {
      if (k === "class") return node.className;
      if (k === "id") return node.id;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      if (child.parentNode && Array.isArray(child.parentNode.childNodes)) {
        const idx = child.parentNode.childNodes.indexOf(child);
        if (idx >= 0) child.parentNode.childNodes.splice(idx, 1);
      }
      child.parentNode = node;
      this.childNodes.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (child.parentNode && Array.isArray(child.parentNode.childNodes)) {
        const oldIdx = child.parentNode.childNodes.indexOf(child);
        if (oldIdx >= 0) child.parentNode.childNodes.splice(oldIdx, 1);
      }
      child.parentNode = node;
      const idx = this.childNodes.indexOf(ref);
      if (idx >= 0) this.childNodes.splice(idx, 0, child);
      else this.childNodes.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) this.childNodes.splice(idx, 1);
      child.parentNode = null;
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    normalize() {
      for (let i = 0; i < this.childNodes.length - 1;) {
        if (this.childNodes[i].nodeType === 3 && this.childNodes[i + 1].nodeType === 3) {
          this.childNodes[i].nodeValue += this.childNodes[i + 1].nodeValue;
          this.childNodes.splice(i + 1, 1);
        } else {
          i++;
        }
      }
    },
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === node) return true;
        cur = cur.parentNode;
      }
      return false;
    },
    matches(sel) {
      const parts = sel.split(",").map((s) => s.trim()).filter(Boolean);
      return parts.some((single) => {
        const tokens = single.split(/\s+/);
        const leaf = tokens[tokens.length - 1];
        const matchLeaf = (el, expr) => {
          if (!el || el.nodeType !== 1) return false;
          let clean = expr.replace(/^:scope\s*>\s*/, "");
          const notMatches = [...clean.matchAll(/:not\(\.([a-z0-9_-]+)\)/gi)].map((m) => m[1]);
          clean = clean.replace(/:not\([^)]+\)/gi, "");
          for (const nc of notMatches) {
            if (el.classList.contains(nc)) return false;
          }
          const idM = clean.match(/#([a-z0-9_-]+)/i);
          if (idM && el.id !== idM[1]) return false;
          clean = clean.replace(/#[a-z0-9_-]+/gi, "");
          const tagM = clean.match(/^([a-z0-9_-]+)/i);
          if (tagM && el.tagName !== tagM[1].toUpperCase()) return false;
          const clsMatches = [...clean.matchAll(/\.([a-z0-9_-]+)/gi)].map((m) => m[1]);
          for (const c of clsMatches) {
            if (!el.classList.contains(c)) return false;
          }
          const attrMatches = [...clean.matchAll(/\[([^\]=*]+)(\*)?="([^"]+)"\]/g)];
          for (const [, k, star, val] of attrMatches) {
            const actual = el.getAttribute(k) || "";
            if (star ? !actual.includes(val) : actual !== val) return false;
          }
          return true;
        };
        if (!matchLeaf(node, leaf)) return false;
        let ancestor = node.parentNode;
        for (let i = tokens.length - 2; i >= 0; i--) {
          if (tokens[i] === ">" || tokens[i] === ":scope") continue;
          let matched = false;
          while (ancestor) {
            if (matchLeaf(ancestor, tokens[i])) {
              matched = true;
              ancestor = ancestor.parentNode;
              break;
            }
            ancestor = ancestor.parentNode;
          }
          if (!matched) return false;
        }
        return true;
      });
    },
    closest(sel) {
      let cur = node;
      while (cur) {
        if (cur.nodeType === 1 && cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => {
        for (const ch of el.children) {
          if (sel.startsWith(":scope >")) {
            const sub = sel.replace(/^:scope\s*>\s*/, "");
            if (ch.matches(sub)) out.push(ch);
          } else {
            if (ch.matches(sel)) out.push(ch);
            walk(ch);
          }
        }
      };
      walk(node);
      return out;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    addEventListener(ev, fn, capture = false) {
      const bucket = capture ? listeners.capture : listeners.bubble;
      const arr = bucket.get(ev) || [];
      arr.push(fn);
      bucket.set(ev, arr);
    },
    dispatchClick(clientX = 20, clientY = 8) {
      const chain = [];
      let cur = node;
      while (cur) {
        chain.unshift(cur);
        cur = cur.parentNode;
      }
      let stopped = false;
      let immStopped = false;
      let prevented = false;
      const ev = {
        target: node,
        clientX,
        clientY,
        preventDefault() { prevented = true; },
        stopPropagation() { stopped = true; },
        stopImmediatePropagation() { stopped = true; immStopped = true; },
        get defaultPrevented() { return prevented; },
      };
      for (const el of chain) {
        if (stopped) break;
        const fns = el._listeners?.capture.get("click") || [];
        for (const fn of fns) {
          fn(ev);
          if (immStopped) break;
        }
      }
      for (let i = chain.length - 1; i >= 0; i--) {
        if (stopped) break;
        const fns = chain[i]._listeners?.bubble.get("click") || [];
        for (const fn of fns) {
          fn(ev);
          if (immStopped) break;
        }
      }
      return ev;
    },
    _listeners: listeners,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: node.offsetWidth, height: node.offsetHeight }),
  };

  if (node.tagName === "CANVAS") {
    node.width = 0;
    node.height = 0;
    node.getContext = (kind) => {
      if (kind !== "2d") return null;
      return {
        fillStyle: "",
        globalAlpha: 1,
        save() {},
        restore() {},
        setTransform() {},
        clearRect() {},
        createRadialGradient() {
          const stops = [];
          return {
            _stops: stops,
            addColorStop(offset, color) { stops.push({ offset, color }); },
          };
        },
        beginPath() {},
        arc() {},
        fill() {
          if (canvasDrawLog) {
            const c = typeof this.fillStyle === "string"
              ? this.fillStyle
              : (this.fillStyle && Array.isArray(this.fillStyle._stops) ? this.fillStyle._stops.map((s) => s.color).join("|") : "");
            canvasDrawLog.push({ fillStyle: c, alpha: this.globalAlpha });
          }
        },
      };
    };
  }
  return node;
}

function buildMockUserCard(canvasDrawLog) {
  const host = makeDomNode("div", canvasDrawLog);
  host.id = "nsc-right-user";
  const card = makeDomNode("div", canvasDrawLog);
  card.className = "user-card";
  host.appendChild(card);

  const head = makeDomNode("div", canvasDrawLog);
  head.className = "user-head";
  const menu = makeDomNode("div", canvasDrawLog);
  menu.className = "menu";
  const uname = makeDomNode("a", canvasDrawLog);
  uname.className = "Username";
  uname.setAttribute("href", "/space/42");
  uname.textContent = "80hou";
  const btnRow = makeDomNode("div", canvasDrawLog);
  const privBtn = makeDomNode("button", canvasDrawLog);
  privBtn.className = "nsc-menu-privacy-btn";
  btnRow.appendChild(privBtn);
  menu.appendChild(uname);
  menu.appendChild(btnRow);
  head.appendChild(menu);
  card.appendChild(head);

  const statWrap = makeDomNode("div", canvasDrawLog);
  statWrap.className = "user-stat";
  const block1 = makeDomNode("div", canvasDrawLog);
  block1.className = "stat-block";
  const block2 = makeDomNode("div", canvasDrawLog);
  block2.className = "stat-block";

  const addStat = (block, href, labelVal) => {
    const a = makeDomNode("a", canvasDrawLog);
    a.setAttribute("href", href);
    const svg = makeDomNode("svg", canvasDrawLog);
    const sp = makeDomNode("span", canvasDrawLog);
    sp.textContent = labelVal;
    a.appendChild(svg);
    a.appendChild(sp);
    block.appendChild(a);
    return { a, sp };
  };

  const level = addStat(block1, "/progress", "等级 Lv 8");
  const legs = addStat(block1, "/credit", "鸡腿 6671");
  const stars = addStat(block1, "/stardust/list?member_id=42", "星辰 3206");

  const notifA = makeDomNode("a", canvasDrawLog);
  notifA.setAttribute("href", "/notification");
  const notifLabel = makeDomNode("span", canvasDrawLog);
  notifLabel.textContent = "通知";
  const notifBadge = makeDomNode("span", canvasDrawLog);
  notifBadge.className = "notify-count";
  notifBadge.textContent = "902";
  notifA.appendChild(notifLabel);
  notifA.appendChild(notifBadge);
  block1.appendChild(notifA);

  const posts = addStat(block2, "/space/42#discussions", "主题帖 489");
  const comments = addStat(block2, "/space/42#comments", "评论数 11615");
  const fans = addStat(block2, "/fans?type=fans", "粉丝 39");
  const collections = addStat(block2, "/space/42#collections", "收藏 182");

  statWrap.appendChild(block1);
  statWrap.appendChild(block2);
  card.appendChild(statWrap);

  return { host, card, uname, privBtn, level, legs, stars, notifA, notifLabel, notifBadge, posts, comments, fans, collections };
}

test("v7.29.48 & v7.29.49: in-place macOS scratch-foil + firefly Canvas masks Username + all 8 stat values, disperses on click without navigating, and cleans up on toggle/native exit", () => {
  const drawLog = [];
  let rafSeq = 1;
  const rafQueue = new Map();
  let canceledCount = 0;
  let nowMs = 1000;
  const openedHubTabs = [];

  const body = makeDomNode("body", drawLog);
  body.classList.add("nsc-app-active", "nsc-theme-dusk");
  const dom = buildMockUserCard(drawLog);
  const nativePanel = makeDomNode("div", drawLog);
  nativePanel.id = "nsk-right-panel-container";
  body.appendChild(dom.host);
  body.appendChild(nativePanel);

  const state = {
    nickPrivacy: false,
    activeChannel: "home",
    currentUserId: 42,
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 902 },
    notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
    pmList: { items: [], unreadMsgIds: [] },
    sysNoticeList: { items: [], unreadMsgIds: [] },
    channelData: {},
    searchSession: { active: false },
    registry: { navItems: [], hubTabs: [], hubSubViews: {}, userActions: [], bubbleEnhancers: [], themes: [] },
    userCache: {},
  };

  const lsWrites = [];
  const visListeners = new Set();
  const ctx = vm.createContext({
    state,
    CHANNELS: [],
    LS: { NICK_PRIVACY: "nsc_v7_nick_privacy" },
    ICONS: { eye: "<svg data-ico='eye'/>", eyeOff: "<svg data-ico='eyeOff'/>", pm: "<svg/>" },
    URL,
    AbortController,
    performance: { now: () => nowMs },
    window: {
      devicePixelRatio: 2,
      matchMedia: () => ({ matches: false }),
    },
    document: {
      visibilityState: "visible",
      body,
      createElement: (tag) => makeDomNode(tag, drawLog),
      createTextNode: makeTextNode,
      getElementById: (id) => {
        if (id === "nsc-right-user") return dom.host;
        if (id === "nsk-right-panel-container") return nativePanel;
        return null;
      },
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
      addEventListener: (ev, fn) => { if (ev === "visibilitychange") visListeners.add(fn); },
      removeEventListener: (ev, fn) => { if (ev === "visibilitychange") visListeners.delete(fn); },
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    requestAnimationFrame: (fn) => {
      const id = rafSeq++;
      rafQueue.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => {
      if (rafQueue.delete(id)) canceledCount++;
    },
    setTimeout: () => 0,
    clearTimeout() {},
    localStorage: {
      setItem(k, v) { lsWrites.push([String(k), String(v)]); },
      getItem: () => null,
      removeItem() {},
    },
    safeSetLs(k, v) { lsWrites.push([k, v]); },
    safeGetLs: () => "",
    openUserHubModal: (tab) => openedHubTabs.push(tab),
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx);

  ctx.bindUserCardStatLinks(dom.card);

  // 1) Click 1 -> Tier 1 ("all"): masks Username + 7 numeric values + notify-count (9 targets total), keeping labels visible
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, "all");
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_nick_privacy", "1"]);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), true);
  assert.equal(dom.host.classList.contains("is-nick-privacy-name-only"), false);
  assert.equal(dom.host.dataset.privacyMode, "all");
  assert.equal(dom.privBtn.classList.contains("is-active"), true);
  assert.equal(dom.privBtn.classList.contains("is-name-only"), false);
  assert.equal(dom.privBtn.dataset.privacyMode, "all");
  assert.equal(dom.privBtn.title, "隐藏用户名与账号数据（再点切换仅隐藏用户名；点击单条可刮开）");

  const maskedTargets = dom.card.querySelectorAll(".nsc-spoiler-target.is-spoiler-masked");
  assert.equal(maskedTargets.length, 9, "must mask Username + 7 stat values + notify-count badge");
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 9, "each masked target mounts a particle canvas");

  // Labels stay readable outside <data.nsc-spoiler-val> and outer <span> selectors remain unambiguous
  const dataVals = dom.card.querySelectorAll("data.nsc-spoiler-val");
  assert.deepEqual(
    dataVals.map((el) => el.textContent),
    ["Lv 8", "6671", "3206", "489", "11615", "39", "182"],
    "must wrap only the exact value/number portion of each stat"
  );
  assert.equal(dom.legs.a.querySelectorAll("span").length, 1, "wrapping uses <data>, never polluting <span> selectors");
  assert.equal(dom.legs.sp.textContent, "鸡腿 6671", "stat span textContent stays intact for downstream readers");
  assert.equal(dom.collections.a.querySelectorAll("span").length, 1);
  assert.equal(dom.collections.sp.textContent, "收藏 182");
  assert.equal(dom.uname.textContent, "80hou");
  assert.equal(dom.notifBadge.classList.contains("is-spoiler-masked"), true);
  assert.equal(dom.notifLabel.classList.contains("is-spoiler-masked"), false, "'通知' label stays visible while count badge is masked");

  // 2) Canvas firefly bokeh orbs actually render with Dusk warm golden firefly palette (6-9 serene fireflies per pill)
  assert.ok(drawLog.length >= 90, `expected >=90 halo+core firefly draws across 9 targets, got ${drawLog.length}`);
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(255, 249, 230") || d.fillStyle.includes("rgba(234, 152, 46")), "Dusk theme must render warm golden firefly glow");

  // Switching to Dark shifts firefly glow palette cleanly on the next animation frame
  drawLog.length = 0;
  body.classList.remove("nsc-theme-dusk");
  body.classList.add("dark-layout");
  nowMs += 40;
  for (const [id, fn] of Array.from(rafQueue.entries())) {
    rafQueue.delete(id);
    fn(nowMs);
  }
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(56, 189, 248") || d.fillStyle.includes("rgba(254, 249, 195")), "Dark theme must shift fireflies to moonlight-cyan & warm-gold glow");

  // 3) Clicking masked '6671' intercepts Hub navigation, starts 440ms particle dispersion, then settles revealed
  const legData = dom.legs.a.querySelector("data.nsc-spoiler-val");
  const ev1 = legData.dispatchClick(18, 8);
  assert.equal(ev1.defaultPrevented, true, "clicking masked spoiler must prevent default navigation");
  assert.equal(openedHubTabs.length, 0, "clicking masked spoiler must NOT open Hub modal");
  assert.equal(legData.classList.contains("is-spoiler-dispersing"), true, "clicked spoiler enters dispersion state");
  assert.equal(legData.classList.contains("is-spoiler-masked"), false);
  // Siblings stay masked
  assert.equal(dom.stars.a.querySelector("data.nsc-spoiler-val").classList.contains("is-spoiler-masked"), true);

  // Advance rAF past 440ms dispersion window
  nowMs += 480;
  for (const [id, fn] of Array.from(rafQueue.entries())) {
    rafQueue.delete(id);
    fn(nowMs);
  }
  assert.equal(legData.classList.contains("is-spoiler-revealed"), true, "spoiler settles revealed after dispersion completes");
  assert.equal(legData.querySelectorAll("canvas.nsc-spoiler-canvas").length, 0, "revealed target detaches its canvas");

  // Clicking the ALREADY-revealed '6671' now navigates normally to Hub credit tab!
  legData.dispatchClick(18, 8);
  assert.deepEqual(openedHubTabs, ["credit"], "clicking revealed stat value opens Hub normally");

  // Clicking unmasked label '星辰' (outer span, not the masked <data>) opens Hub directly!
  dom.stars.sp.dispatchClick(4, 8);
  assert.deepEqual(openedHubTabs, ["credit", "stardust"], "clicking unmasked label opens Hub normally");

  // 4) Click 2 -> Tier 2 ("name"): even if Username was mid-dispersion, switches cleanly to username-only mask, unwrapping all 7 stat values & notify-count
  dom.uname.dispatchClick(12, 8);
  assert.equal(dom.uname.classList.contains("is-spoiler-dispersing"), true);
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, "name");
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_nick_privacy", "2"]);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), true);
  assert.equal(dom.host.classList.contains("is-nick-privacy-name-only"), true);
  assert.equal(dom.host.dataset.privacyMode, "name");
  assert.equal(dom.privBtn.classList.contains("is-active"), true);
  assert.equal(dom.privBtn.classList.contains("is-name-only"), true);
  assert.equal(dom.privBtn.dataset.privacyMode, "name");
  assert.equal(dom.privBtn.title, "仅隐藏用户名（再点关闭隐私涂层；点击用户名可刮开）");
  assert.equal(dom.card.querySelectorAll(".nsc-spoiler-target.is-spoiler-masked").length, 1, "tier 2 masks ONLY Username");
  assert.equal(dom.uname.classList.contains("is-spoiler-masked"), true);
  assert.equal(dom.uname.classList.contains("is-spoiler-dispersing"), false);
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 1, "tier 2 mounts only 1 particle canvas on Username");
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0, "tier 2 unwraps all stat <data> nodes back to native text");
  assert.equal(dom.notifBadge.classList.contains("is-spoiler-masked"), false);
  assert.equal(dom.notifBadge.classList.contains("nsc-spoiler-target"), false);
  assert.equal(dom.legs.sp.textContent, "鸡腿 6671");
  assert.equal(dom.legs.sp.childNodes.length, 1);
  assert.equal(dom.legs.sp.childNodes[0].nodeType, 3);
  // In tier 2, clicking any stat link opens Hub directly while clicking Username still intercepts and reveals
  dom.posts.sp.dispatchClick(10, 8);
  assert.deepEqual(openedHubTabs, ["credit", "stardust", "posts"], "tier 2 allows direct Hub navigation on unmasked stats");
  const unameEv = dom.uname.dispatchClick(12, 8);
  assert.equal(unameEv.defaultPrevented, true, "tier 2 still intercepts clicks on masked Username");
  assert.equal(dom.uname.classList.contains("is-spoiler-dispersing"), true);

  // 5) Click 3 -> OFF: stops rAF, removes all canvases, cleans classes & dataset with zero residue
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, false);
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_nick_privacy", "0"]);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), false);
  assert.equal(dom.host.classList.contains("is-nick-privacy-name-only"), false);
  assert.equal(dom.host.dataset.privacyMode, undefined);
  assert.equal(dom.privBtn.classList.contains("is-active"), false);
  assert.equal(dom.privBtn.classList.contains("is-name-only"), false);
  assert.equal(dom.privBtn.dataset.privacyMode, "off");
  assert.equal(dom.privBtn.title, "开启隐私涂层（第1档：隐藏用户名与账号数据）");
  assert.equal(rafQueue.size, 0, "turning privacy OFF must stop the rAF loop");
  assert.equal(visListeners.size, 0, "turning privacy OFF must remove visibilitychange listener");
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 0);
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0, "unwrapping restores native text nodes cleanly");
  assert.equal(dom.legs.sp.textContent, "鸡腿 6671");
  assert.equal(dom.legs.sp.childNodes.length, 1, "normalized back into a single Text node");
  assert.equal(dom.legs.sp.childNodes[0].nodeType, 3);

  // 6) Click 4 -> Tier 1 ("all") again: resets previous peek reveals so '6671' & Username are both masked again
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, "all");
  assert.deepEqual(lsWrites.at(-1), ["nsc_v7_nick_privacy", "1"]);
  assert.equal(dom.legs.a.querySelector("data.nsc-spoiler-val").classList.contains("is-spoiler-masked"), true);
  assert.equal(dom.uname.classList.contains("is-spoiler-masked"), true);

  // 7) Legacy boolean state.nickPrivacy === true normalizes cleanly to "all", and "name" hydrates tier 2 directly
  state.nickPrivacy = true;
  assert.equal(ctx.getRightNickPrivacyMode(), "all");
  state.nickPrivacy = "name";
  ctx.syncRightNickPrivacyUi();
  assert.equal(dom.host.classList.contains("is-nick-privacy-name-only"), true);
  assert.equal(dom.card.querySelectorAll(".nsc-spoiler-target.is-spoiler-masked").length, 1);

  // 8) restoreNativeWidgets() cleans up rAF, canvases, classes, dataset, and unwraps native card with zero residue
  ctx.restoreNativeWidgets();
  assert.equal(rafQueue.size, 0, "restoreNativeWidgets must cancel rAF");
  assert.equal(visListeners.size, 0, "restoreNativeWidgets must unregister visibilitychange");
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 0);
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0);
  assert.equal(dom.card.querySelectorAll(".nsc-spoiler-target").length, 0);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), false);
  assert.equal(dom.host.classList.contains("is-nick-privacy-name-only"), false);
  assert.equal(dom.host.dataset.privacyMode, undefined);
  assert.ok(canceledCount > 0, "cancelAnimationFrame must be called on cleanup");
});

test("theme-switch under prefers-reduced-motion: reduce immediately repaints firefly canvases with the new theme palette (no stuck orange fireflies)", () => {
  const drawLog = [];
  let rafCalls = 0;
  const pendingTimers = [];
  const body = makeDomNode("body", drawLog);
  body.classList.add("nsc-app-active", "nsc-theme-dusk");
  body.dataset.nscTheme = "dusk";

  const head = makeDomNode("header", drawLog);
  head.id = "nsk-head";
  const headThemeBtn = makeDomNode("button", drawLog);
  headThemeBtn.className = "color-theme-switcher";
  // Simulate NodeSeek Vue async dark-layout toggle (does NOT flip dark-layout synchronously on click)
  let deferredNativeThemeToggle = null;
  headThemeBtn.click = () => {
    deferredNativeThemeToggle = () => {
      const darkNow = !body.classList.contains("dark-layout");
      body.classList.toggle("dark-layout", darkNow);
      body.classList.toggle("light-layout", !darkNow);
    };
  };
  head.appendChild(headThemeBtn);
  body.appendChild(head);

  const dom = buildMockUserCard(drawLog);
  const nativePanel = makeDomNode("div", drawLog);
  nativePanel.id = "nsk-right-panel-container";
  body.appendChild(dom.host);
  body.appendChild(nativePanel);

  const state = {
    nickPrivacy: false,
    themeMode: "dusk",
    activeChannel: "home",
    currentUserId: 42,
    rightTab: "hot",
    hotTab: "realtime",
    hotCache: { realtime: { fetchedAt: Date.now(), items: [] } },
    followData: { loaded: true, items: [] },
    fansData: { loaded: true, items: [] },
    blockListState: { loaded: true, items: [] },
    unreadCounts: { atMe: 0, reply: 0, message: 0, sysNotice: 902 },
    notifData: { "at-me": { items: [] }, "reply-me": { items: [] } },
    pmList: { items: [], unreadMsgIds: [] },
    sysNoticeList: { items: [], unreadMsgIds: [] },
    channelData: {},
    searchSession: { active: false },
    uiPresets: {},
    registry: {
      navItems: [],
      hubTabs: [],
      hubSubViews: {},
      userActions: [],
      bubbleEnhancers: [],
      themes: [
        { id: "light", baseScheme: "light", tokens: {} },
        { id: "dusk", baseScheme: "light", tokens: {} },
        { id: "dark", baseScheme: "dark", tokens: {} },
      ],
    },
    userCache: {},
  };

  const ctx = vm.createContext({
    state,
    CHANNELS: [],
    PANE_SKIN_SPECS: [],
    LS: { NICK_PRIVACY: "nsc_v7_nick_privacy", THEME: "nsc_v7_theme", UI_PRESETS: "nsc_v7_ui_presets" },
    ICONS: { eye: "<svg/>", eyeOff: "<svg/>", pm: "<svg/>" },
    URL,
    AbortController,
    performance: { now: () => 2000 },
    window: {
      devicePixelRatio: 2,
      matchMedia: (q) => ({ matches: String(q).includes("prefers-reduced-motion: reduce") }),
      addEventListener() {},
      removeEventListener() {},
    },
    document: {
      visibilityState: "visible",
      body,
      documentElement: makeDomNode("html", drawLog),
      createElement: (tag) => makeDomNode(tag, drawLog),
      createTextNode: makeTextNode,
      getElementById: (id) => {
        if (id === "nsc-right-user") return dom.host;
        if (id === "nsk-right-panel-container") return nativePanel;
        if (id === "nsk-head") return head;
        return null;
      },
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
      addEventListener() {},
      removeEventListener() {},
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    requestAnimationFrame: () => { rafCalls++; return rafCalls; },
    cancelAnimationFrame() {},
    setTimeout: (fn) => { pendingTimers.push(fn); return pendingTimers.length; },
    clearTimeout() {},
    safeSetLs() {},
    safeGetLs: () => "",
    saveJson() {},
    detectCurrentUser() {},
    applyChatPrefsToDom() {},
    syncComposerMode() {},
    syncNotificationUserBadge() {},
    renderRightBody() {},
    renderRightTabs() {},
    isPostPath: () => false,
  });
  vm.runInContext(utilsSrc + shellSrc + channelsSrc, ctx);

  // Mount native widgets so the #nsk-head .color-theme-switcher listener is bound
  ctx.mountNativeWidgetsIntoApp();

  // 1) Enable privacy in Dusk under reduced-motion: paints 1 static Dusk golden frame with 0 rAF loops
  drawLog.length = 0;
  ctx.toggleRightNickPrivacy();
  assert.equal(rafCalls, 0, "reduced-motion must not spin a continuous rAF loop");
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(234, 152, 46")), "Dusk renders warm orange/gold fireflies");
  assert.equal(drawLog.some((d) => d.fillStyle.includes("rgba(0, 122, 255")), false);

  // 2) Switch Dusk -> Light via applyThemeMode: immediately repaints static canvases with Light blue/indigo (NOT stuck orange!)
  drawLog.length = 0;
  ctx.applyThemeMode("light", { disableCustom: true });
  assert.equal(rafCalls, 0, "still 0 rAF loops under reduced-motion");
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(0, 122, 255") || d.fillStyle.includes("rgba(99, 102, 241")), "Light must immediately repaint with blue/indigo fireflies");
  assert.equal(drawLog.some((d) => d.fillStyle.includes("rgba(234, 152, 46")), false, "Light must NOT retain stale Dusk orange fireflies");

  // 3) Switch Light -> Dark via applyThemeMode: immediately repaints with Dark cyan/gold even before async Vue dark-layout flip
  drawLog.length = 0;
  ctx.applyThemeMode("dark", { disableCustom: true });
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(56, 189, 248") || d.fillStyle.includes("rgba(254, 249, 195")), "Dark must immediately repaint with cyan/gold fireflies");
  assert.equal(drawLog.some((d) => d.fillStyle.includes("rgba(234, 152, 46")), false);
  // Simulate async Vue completing dark-layout addition
  if (deferredNativeThemeToggle) { deferredNativeThemeToggle(); deferredNativeThemeToggle = null; }
  assert.equal(body.classList.contains("dark-layout"), true);

  // 4) Switch Dark -> Light via applyThemeMode while dark-layout is STILL briefly present before async Vue click finishes
  drawLog.length = 0;
  ctx.applyThemeMode("light", { disableCustom: true });
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(0, 122, 255")), "Dark -> Light must immediately paint Light palette even before Vue strips dark-layout");
  assert.equal(drawLog.some((d) => d.fillStyle.includes("rgba(56, 189, 248")), false);
  if (deferredNativeThemeToggle) { deferredNativeThemeToggle(); deferredNativeThemeToggle = null; }

  // 5) Clicking native #nsk-head .color-theme-switcher switches Light -> Dark and triggers repaint in its 40ms callback
  state._suppressThemeObsUntil = 0;
  pendingTimers.length = 0;
  body.classList.add("dark-layout");
  drawLog.length = 0;
  headThemeBtn.dispatchClick();
  assert.ok(pendingTimers.length > 0, "native theme switcher click schedules sync callback");
  while (pendingTimers.length > 0) pendingTimers.shift()();
  assert.equal(body.dataset.nscTheme, "dark");
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(56, 189, 248")), "native theme switcher callback must repaint fireflies to Dark palette");
});

test("restored v7.29.49 translucency tokens & in-place macOS scratch-foil CSS (zero rightward shift) preserve all regression invariants", () => {
  // 1) In-place translucent frosted-glass scratch-foil + sparkle SVG + firefly Canvas + tier-2 button CSS rules
  assert.match(stylesSrc, /\.nsc-right-user \.user-card data\.nsc-spoiler-val\s*\{/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy:not\(\.is-nick-privacy-name-only\) \.user-card \.stat-block a\s*\{\s*overflow:\s*visible !important;\s*\}/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card data\.nsc-spoiler-val\.is-spoiler-masked,\s*#nsc-right-user\.is-nick-privacy \.user-card \.notify-count\.nsc-spoiler-target\.is-spoiler-masked\s*\{[\s\S]*?display:\s*inline-flex !important;[\s\S]*?height:\s*17px !important;[\s\S]*?min-width:\s*24px !important;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.user-head \.Username\.is-spoiler-masked\s*\{[\s\S]*?display:\s*inline-flex !important;[\s\S]*?height:\s*22px !important;[\s\S]*?padding:\s*0 6px !important;[\s\S]*?margin:\s*0 -2px !important;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.nsc-spoiler-target\.is-spoiler-masked\s*\{[\s\S]*?backdrop-filter:\s*blur\(8px\) saturate\(112%\) !important;/);
  assert.match(stylesSrc, /body:is\(\.dark-layout, \[data-nsc-theme="dark"\]\) #nsc-right-user\.is-nick-privacy \.user-card \.nsc-spoiler-target\.is-spoiler-masked\s*\{[\s\S]*?rgba\(255, 255, 255, 0\.08\)/);
  assert.match(stylesSrc, /\.nsc-right-user \.user-card \.user-head \.menu > div > button\.is-active\.is-name-only\s*\{[\s\S]*?border-style:\s*dashed !important;/);
  assert.match(stylesSrc, /repeating-linear-gradient\(-45deg,/);
  assert.match(stylesSrc, /data:image\/svg\+xml/);
  assert.match(stylesSrc, /@keyframes nscFoilSheen/);
  assert.match(stylesSrc, /\.nsc-spoiler-canvas\s*\{[\s\S]*?pointer-events:\s*none !important;/);
  assert.match(stylesSrc, /@keyframes nscSpoilerTextUnblur/);
  assert.match(stylesSrc, /@keyframes nscSpoilerBadgeBloom/);

  // 2) Ensure ALL rightward-alignment / fixed-width stat shift rules are completely gone
  assert.doesNotMatch(stylesSrc, /--nsc-spoiler-stat-w/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.stat-block a > span:not\(\.notify-count\)/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.stat-block a > \.notify-count\s*\{[\s\S]*?margin-left:\s*auto/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card data\.nsc-spoiler-val\.is-spoiler-revealed\s*\{[\s\S]*?margin-left:\s*auto/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.user-head \.Username\.is-spoiler-masked\s*\{[^}]*min-width:\s*72px/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.stat-block a\s*\{[^}]*(?:display:\s*flex|width:\s*100%)/);

  // 3) Restored v7.29.49 translucency tokens (Dusk 0.92/0.96/0.96/0.96, Dark 0.88/0.94/0.96/0.94, no 1.28/1.55 pane-skin boost, blur(22px) without saturate(150%))
  assert.match(stylesSrc, /body\.dark-layout\s*\{[\s\S]*?--nsc-bg-nav:\s*rgba\(42, 45, 53, 0\.88\);[\s\S]*?--nsc-bg-list:\s*rgba\(33, 36, 42, 0\.94\);[\s\S]*?--nsc-bg-chat:\s*rgba\(27, 29, 35, 0\.96\);[\s\S]*?--nsc-bg-right:\s*rgba\(36, 39, 46, 0\.94\);[\s\S]*?--nsc-bg-card:\s*#2f333d;[\s\S]*?--nsc-bubble-other:\s*#2f333d;[\s\S]*?--nsc-thread-bg:\s*rgba\(38, 41, 49, 0\.92\);/);
  assert.match(stylesSrc, /body\.nsc-app-active\.dark-layout > header\s*\{\s*background:\s*rgba\(30, 32, 38, 0\.88\) !important;/);
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk\s*\{[\s\S]*?--nsc-bg-nav:\s*rgba\(232, 221, 203, 0\.92\);[\s\S]*?--nsc-bg-list:\s*rgba\(244, 236, 223, 0\.96\);[\s\S]*?--nsc-bg-chat:\s*rgba\(239, 230, 214, 0\.96\);[\s\S]*?--nsc-bg-right:\s*rgba\(244, 236, 223, 0\.96\);[\s\S]*?--nsc-bg-card:\s*#faf4e8;[\s\S]*?--nsc-bubble-other:\s*#faf4e8;[\s\S]*?--nsc-thread-bg:\s*rgba\(228, 217, 198, 0\.90\);/);
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk > header\s*\{\s*background:\s*rgba\(236, 225, 207, 0\.92\) !important;/);
  assert.match(macThemeSrc, /"--nsc-bg-nav":\s*"rgba\(232, 221, 203, 0\.92\)"[\s\S]*?"--nsc-bg-list":\s*"rgba\(244, 236, 223, 0\.96\)"[\s\S]*?"--nsc-bg-chat":\s*"rgba\(239, 230, 214, 0\.96\)"[\s\S]*?"--nsc-bg-right":\s*"rgba\(244, 236, 223, 0\.96\)"[\s\S]*?"--nsc-bg-card":\s*"#faf4e8"[\s\S]*?"--nsc-bubble-other":\s*"#faf4e8"/);
  assert.match(macThemeSrc, /"--nsc-bg-nav":\s*"rgba\(42, 45, 53, 0\.88\)"[\s\S]*?"--nsc-bg-list":\s*"rgba\(33, 36, 42, 0\.94\)"[\s\S]*?"--nsc-bg-chat":\s*"rgba\(27, 29, 35, 0\.96\)"[\s\S]*?"--nsc-bg-right":\s*"rgba\(36, 39, 46, 0\.94\)"[\s\S]*?"--nsc-bg-card":\s*"#2f333d"[\s\S]*?"--nsc-bubble-other":\s*"#2f333d"/);
  assert.doesNotMatch(stylesSrc, /\.has-pane-skin::before[\s\S]*?(?:1\.28|1\.55)/);
  assert.match(stylesSrc, /\.nsc-pane-list\s*\{[\s\S]*?backdrop-filter:\s*blur\(22px\);/);
  assert.match(stylesSrc, /\.nsc-pane-right\s*\{[\s\S]*?backdrop-filter:\s*blur\(22px\);/);

  // 4) Synced button label, LS hydration & dynamic re-sync hooks across modules (including theme switches)
  assert.match(configSrc, /if \(raw === "2" \|\| raw === "name"\) return "name";\s*if \(raw === "1" \|\| raw === "all"\) return "all";/);
  assert.match(profileSrc, /title="开启隐私涂层（第1档：隐藏用户名与账号数据）" aria-label="开启隐私涂层（第1档：隐藏用户名与账号数据）"/);
  assert.match(shellSrc, /syncThemeButtons\(\);\s*if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\)\s*\{\s*syncRightNickPrivacyUi\(\);\s*\}/);
  assert.match(channelsSrc, /syncNativeUserCardExtendedLevel\(userCard\);\s*syncRightNickPrivacyUi\(\);/);
  assert.match(channelsSrc, /if \(badgeMutated && state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\)/);
  assert.match(utilsSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
  assert.match(profileSrc, /if \(typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(containerEl\);/);
  assert.match(profileSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
});
