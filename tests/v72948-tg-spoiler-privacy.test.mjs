import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { readCoreModule } from "../build.mjs";

const utilsSrc = readCoreModule("02-utils-api");
const stylesSrc = readCoreModule("03-styles");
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

test("v7.29.50: borderless in-place optical privacy blur masks Username + all 8 stat values with zero Canvas/rAF, reveals cleanly on click without navigating, and restores native DOM on toggle/exit", () => {
  const openedHubTabs = [];

  const body = makeDomNode("body");
  body.classList.add("nsc-app-active", "nsc-theme-dusk");
  const dom = buildMockUserCard();
  const nativePanel = makeDomNode("div");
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

  let rafCalls = 0;
  const ctx = vm.createContext({
    state,
    CHANNELS: [],
    LS: { NICK_PRIVACY: "nsc_v7_nick_privacy" },
    ICONS: { eye: "<svg data-ico='eye'/>", eyeOff: "<svg data-ico='eyeOff'/>", pm: "<svg/>" },
    URL,
    AbortController,
    window: { devicePixelRatio: 2 },
    document: {
      visibilityState: "visible",
      body,
      createElement: (tag) => makeDomNode(tag),
      createTextNode: makeTextNode,
      getElementById: (id) => {
        if (id === "nsc-right-user") return dom.host;
        if (id === "nsk-right-panel-container") return nativePanel;
        return null;
      },
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
    },
    location: { origin: "https://www.nodeseek.com", pathname: "/" },
    requestAnimationFrame: () => { rafCalls++; return rafCalls; },
    cancelAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    safeSetLs() {},
    safeGetLs: () => "",
    openUserHubModal: (tab) => openedHubTabs.push(tab),
  });
  vm.runInContext(utilsSrc + channelsSrc, ctx);

  ctx.bindUserCardStatLinks(dom.card);

  // 1) Toggle privacy ON: masks Username + 7 numeric values + notify-count (9 targets total), zero Canvas/rAF overhead
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, true);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), true);

  const maskedTargets = dom.card.querySelectorAll(".nsc-spoiler-target.is-spoiler-masked");
  assert.equal(maskedTargets.length, 9, "must mask Username + 7 stat values + notify-count badge");
  assert.equal(dom.card.querySelectorAll("canvas").length, 0, "pure CSS optical blur must mount zero canvas nodes");
  assert.equal(rafCalls, 0, "pure CSS optical blur must run zero requestAnimationFrame loops");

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

  // 2) Clicking masked '6671' intercepts Hub navigation and focuses it sharp in-place
  const legData = dom.legs.a.querySelector("data.nsc-spoiler-val");
  const ev1 = legData.dispatchClick(18, 8);
  assert.equal(ev1.defaultPrevented, true, "clicking masked target must prevent default navigation");
  assert.equal(openedHubTabs.length, 0, "clicking masked target must NOT open Hub modal");
  assert.equal(legData.classList.contains("is-spoiler-revealed"), true, "clicked target immediately enters smooth CSS unblur state");
  assert.equal(legData.classList.contains("is-spoiler-masked"), false);
  // Siblings stay masked
  assert.equal(dom.stars.a.querySelector("data.nsc-spoiler-val").classList.contains("is-spoiler-masked"), true);

  // Clicking the ALREADY-revealed '6671' now navigates normally to Hub credit tab!
  legData.dispatchClick(18, 8);
  assert.deepEqual(openedHubTabs, ["credit"], "clicking revealed stat value opens Hub normally");

  // Clicking unmasked label '星辰' (outer span, not the masked <data>) opens Hub directly!
  dom.stars.sp.dispatchClick(4, 8);
  assert.deepEqual(openedHubTabs, ["credit", "stardust"], "clicking unmasked label opens Hub normally");

  // 3) Toggle privacy OFF: unwraps <data> back to clean native Text nodes
  ctx.toggleRightNickPrivacy();
  assert.equal(state.nickPrivacy, false);
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0, "unwrapping restores native text nodes cleanly");
  assert.equal(dom.legs.sp.textContent, "鸡腿 6671");
  assert.equal(dom.legs.sp.childNodes.length, 1, "normalized back into a single Text node");
  assert.equal(dom.legs.sp.childNodes[0].nodeType, 3);

  // 4) Toggle privacy ON again: resets previous peek reveals so '6671' is masked again!
  ctx.toggleRightNickPrivacy();
  assert.equal(dom.legs.a.querySelector("data.nsc-spoiler-val").classList.contains("is-spoiler-masked"), true);

  // 5) restoreNativeWidgets() removes classes and unwraps native card with zero residue
  ctx.restoreNativeWidgets();
  assert.equal(dom.card.querySelectorAll("data.nsc-spoiler-val").length, 0);
  assert.equal(dom.card.querySelectorAll(".nsc-spoiler-target").length, 0);
  assert.equal(dom.host.classList.contains("is-nick-privacy"), false);
});

test("v7.29.50: borderless optical blur CSS keeps exact stat positions (zero capsule/layout shift) & balances Dusk/Dark wallpaper translucency", () => {
  // Borderless optical blur rules & preserved v7.29.46 invariants
  assert.match(stylesSrc, /\.nsc-right-user \.user-card data\.nsc-spoiler-val\s*\{/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.user-head \.Username\.is-spoiler-masked\s*\{[\s\S]*?filter:\s*blur\(5\.5px\) !important;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card data\.nsc-spoiler-val\.is-spoiler-masked\s*\{[\s\S]*?filter:\s*blur\(4\.6px\) !important;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.notify-count\.nsc-spoiler-target\.is-spoiler-masked\s*\{[\s\S]*?filter:\s*blur\(4\.4px\) saturate\(0\.75\) !important;/);
  assert.match(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.nsc-spoiler-target\.is-spoiler-revealed\s*\{[\s\S]*?filter:\s*blur\(0\) !important;/);
  // Ensure old capsule / layout-shifting / scratch-foil / canvas rules are completely gone
  assert.doesNotMatch(stylesSrc, /--nsc-spoiler-stat-w/);
  assert.doesNotMatch(stylesSrc, /#nsc-right-user\.is-nick-privacy \.user-card \.stat-block a > span:not\(\.notify-count\)/);
  assert.doesNotMatch(stylesSrc, /repeating-linear-gradient\(-45deg,/);
  assert.doesNotMatch(stylesSrc, /@keyframes nscFoilSheen/);
  assert.doesNotMatch(stylesSrc, /\.nsc-spoiler-canvas/);

  // Three-theme wallpaper translucency parity (Dusk & Dark calibrated to match Light + pane-skin perceptual boost)
  assert.match(stylesSrc, /body\.dark-layout\s*\{[\s\S]*?--nsc-bg-nav:\s*rgba\(42, 45, 53, 0\.74\);[\s\S]*?--nsc-bg-list:\s*rgba\(33, 36, 42, 0\.80\);[\s\S]*?--nsc-bg-chat:\s*rgba\(27, 29, 35, 0\.78\);[\s\S]*?--nsc-bg-right:\s*rgba\(36, 39, 46, 0\.80\);/);
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk\s*\{[\s\S]*?--nsc-bg-nav:\s*rgba\(232, 221, 203, 0\.78\);[\s\S]*?--nsc-bg-list:\s*rgba\(244, 236, 223, 0\.84\);[\s\S]*?--nsc-bg-chat:\s*rgba\(239, 230, 214, 0\.82\);[\s\S]*?--nsc-bg-right:\s*rgba\(244, 236, 223, 0\.84\);/);
  assert.match(macThemeSrc, /"--nsc-bg-right":\s*"rgba\(244, 236, 223, 0\.84\)"/);
  assert.match(macThemeSrc, /"--nsc-bg-right":\s*"rgba\(36, 39, 46, 0\.80\)"/);
  assert.match(stylesSrc, /body\.nsc-app-active\.nsc-theme-dusk :is\(\.nsc-pane-nav, \.nsc-pane-list, \.nsc-pane-chat, \.nsc-pane-right\)\.has-pane-skin::before[\s\S]*?1\.28/);
  assert.match(stylesSrc, /body\.nsc-app-active:is\(\.dark-layout, \[data-nsc-theme="dark"\]\) :is\(\.nsc-pane-nav, \.nsc-pane-list, \.nsc-pane-chat, \.nsc-pane-right\)\.has-pane-skin::before[\s\S]*?1\.55/);

  // Dynamic stat re-sync hooks stay wired across modules
  assert.match(channelsSrc, /syncNativeUserCardExtendedLevel\(userCard\);\s*syncRightNickPrivacyUi\(\);/);
  assert.match(channelsSrc, /if \(badgeMutated && state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\)/);
  assert.match(utilsSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
  assert.match(profileSrc, /if \(typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(containerEl\);/);
  assert.match(profileSrc, /if \(state\.nickPrivacy && typeof syncRightNickPrivacyUi === "function"\) syncRightNickPrivacyUi\(\);/);
});
