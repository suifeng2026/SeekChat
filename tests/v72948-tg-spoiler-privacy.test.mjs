import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readCoreModule } from "../build.mjs";

const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
const channelsSrc = readCoreModule("06-channels-messages");
const profileSrc = readCoreModule("08-profile-right");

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
    style: {},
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

test("v7.29.48: Telegram Spoiler masks Username + all 8 stat values with flowing Canvas particles, uses <data> safely, disperses on click without navigating, and cleans up on toggle/native exit", () => {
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
    safeSetLs() {},
    safeGetLs: () => "",
    openUserHubModal: (tab) => openedHubTabs.push(tab),
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx);

  ctx.bindUserCardStatLinks(dom.card);

  // 1) Toggle privacy ON: masks Username + 7 numeric values + notify-count (9 targets total), keeping labels visible
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, true);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), true);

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

  // 2) Canvas firefly bokeh orbs actually render with Dusk warm golden firefly palette (5-9 serene fireflies per pill)
  assert.ok(drawLog.length >= 90, `expected >=90 halo+core firefly draws across 9 targets, got ${drawLog.length}`);
  assert.ok(drawLog.some((d) => d.fillStyle.includes("#fff9e6") || d.fillStyle.includes("rgba(234, 152, 46")), "Dusk theme must render warm golden firefly glow");

  // Switching to Dark shifts firefly glow palette cleanly on the next animation frame
  drawLog.length = 0;
  body.classList.remove("nsc-theme-dusk");
  body.classList.add("dark-layout");
  nowMs += 40;
  for (const [id, fn] of Array.from(rafQueue.entries())) {
    rafQueue.delete(id);
    fn(nowMs);
  }
  assert.ok(drawLog.some((d) => d.fillStyle.includes("rgba(56, 189, 248") || d.fillStyle.includes("#fef9c3")), "Dark theme must shift fireflies to moonlight-cyan & warm-gold glow");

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

  // 4) Toggle privacy OFF: stops rAF, removes all canvases, unwraps <data> back to clean native Text nodes
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, false);
  assert.equal(rafQueue.size, 0, "turning privacy OFF must stop the rAF loop");
  assert.equal(visListeners.size, 0, "turning privacy OFF must remove visibilitychange listener");
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 0);
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0, "unwrapping restores native text nodes cleanly");
  assert.equal(dom.legs.sp.textContent, "鸡腿 6671");
  assert.equal(dom.legs.sp.childNodes.length, 1, "normalized back into a single Text node");
  assert.equal(dom.legs.sp.childNodes[0].nodeType, 3);

  // 5) Toggle privacy ON again: resets previous peek reveals so '6671' is masked again!
  ctx.toggleRightNickPrivacy();
  assert.equal(dom.legs.a.querySelector("data.nsc-spoiler-val").classList.contains("is-spoiler-masked"), true);

  // 6) restoreNativeWidgets() cleans up rAF, canvases, classes, and unwraps native card with zero residue
  ctx.restoreNativeWidgets();
  assert.equal(rafQueue.size, 0, "restoreNativeWidgets must cancel rAF");
  assert.equal(visListeners.size, 0, "restoreNativeWidgets must unregister visibilitychange");
  assert.equal(dom.card.querySelectorAll("canvas.nsc-spoiler-canvas").length, 0);
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0);
  assert.equal(dom.card.querySelectorAll(".nsc-spoiler-target").length, 0);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), false);
  assert.ok(canceledCount > 0, "cancelAnimationFrame must be called on cleanup");
});

test("v7.29.48 & v7.29.49: macOS scratch-foil + firefly CSS, aligned stat widths & dynamic stat re-sync hooks preserve v7.29.46 invariants", () => {
  assert.match(stylesSrc, /\.nsc-right-user \.user-card data\.nsc-spoiler-val\s*\{/);
  assert.match(stylesSrc, /--nsc-spoiler-stat-w:\s*48px;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.stat-block a > span:not\(\.notify-count\)[\s\S]*?justify-content:\s*space-between !important;/);
  assert.match(stylesSrc, /repeating-linear-gradient\(-45deg,/);
  assert.match(stylesSrc, /data:image\/svg\+xml/);
  assert.match(stylesSrc, /@keyframes nscFoilSheen/);
  assert.match(stylesSrc, /\.nsc-spoiler-canvas\s*\{[\s\S]*?pointer-events:\s*none !important;/);
  assert.match(stylesSrc, /@keyframes nscSpoilerTextUnblur/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.notify-count\.nsc-spoiler-target\.is-spoiler-masked/);
  assert.match(channelsSrc, /syncNativeUserCardExtendedLevel\(userCard\);\s*syncRightNickPrivacyUi\(\);/);
  assert.match(channelsSrc, /if \(badgeMutated && state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\)/);
  assert.match(utilsSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
  assert.match(profileSrc, /if \(typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(containerEl\);/);
  assert.match(profileSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
});
