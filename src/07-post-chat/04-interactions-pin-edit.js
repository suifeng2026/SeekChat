  function htmlToMarkdown(html, { forQuote = false } = {}) {
    if (!html) return "";
    const tpl = html && typeof html === "object" && html.content
      ? html
      : (() => {
          const t = document.createElement("template");
          t.innerHTML = String(html || "");
          return t;
        })();
    const childElementsOf = (el) => Array.from(
      el?.children || (el?.childNodes ? Array.from(el.childNodes).filter((c) => c && c.nodeType === 1) : [])
    );
    const getTextContent = (el) => {
      if (!el) return "";
      if (typeof el.textContent === "string") return el.textContent;
      if (el.nodeType === 3) return String(el.nodeValue !== undefined && el.nodeValue !== null ? el.nodeValue : "");
      return Array.from(el.childNodes || []).map(getTextContent).join("");
    };
    const collectByTag = (root, tagNames) => {
      if (root && typeof root.querySelectorAll === "function") {
        return Array.from(root.querySelectorAll(tagNames.join(",")));
      }
      const want = new Set(tagNames.map((t) => t.toLowerCase()));
      const res = [];
      const visit = (cur) => {
        for (const ch of childElementsOf(cur)) {
          const t = (ch.tagName || "").toLowerCase();
          if (want.has(t)) res.push(ch);
          visit(ch);
        }
      };
      visit(root);
      return res;
    };
    const isSafeFallbackUrl = (raw) => {
      const s = String(raw || "").replace(/[\r\n\t]+/g, "").trim();
      if (!s) return "";
      if (/^(?:javascript|data|vbscript|file|blob):/i.test(s)) return "";
      if (s.startsWith("//") || s.startsWith("/\\")) return "";
      return s;
    };
    const isBlockEl = (el) =>
      Boolean(
        el &&
          el.nodeType === 1 &&
          el.tagName &&
          /^(p|div|blockquote|pre|ul|ol|li|h[1-6]|hr|table|thead|tbody|tfoot|tr|details|figure|section|article)$/.test(
            el.tagName.toLowerCase()
          )
      );
    const getAlertType = (el) => {
      if (!el) return "";
      const cls = String(el.className || el.getAttribute?.("class") || "");
      if (!cls) return "";
      const m = cls.match(/\bmarkdown-alert-(note|info|abstract|summary|tldr|todo|tip|hint|success|check|done|important|question|help|faq|warning|warn|attention|caution|danger|error|failure|fail|missing|bug|example|quote|cite)\b/i);
      return m ? m[1].toUpperCase() : "";
    };
    const renderAlertMarkdown = (node, aType, foldSign = "") => {
      const titleEl = childElementsOf(node).find((c) => c.classList?.contains("markdown-alert-title"));
      const rawTitle = titleEl
        ? walkChildren(titleEl, (c) => !(c.nodeType === 1 && c.classList?.contains("nsc-alert-icon"))).trim()
        : "";
      const customTitle = rawTitle && rawTitle.toUpperCase() !== aType ? ` ${rawTitle}` : "";
      const bodyMd = walkChildren(node, (c) => !(c.nodeType === 1 && c.classList?.contains("markdown-alert-title"))).trim();
      const lines = bodyMd ? bodyMd.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n") : "";
      return `\n> [!${aType}]${foldSign}${customTitle}${lines ? `\n${lines}` : ""}\n\n`;
    };
    const walkChildren = (el, filterFn = null) => {
      const raw = Array.from(el?.childNodes || []);
      const list = filterFn ? raw.filter(filterFn) : raw;
      return list.map((ch, idx) => walk(ch, el, list[idx - 1] || null, list[idx + 1] || null)).join("");
    };
    const walk = (node, parentEl = null, prevSib = null, nextSib = null) => {
      if (!node) return "";
      if (node.nodeType === 3) {
        const rawVal = node.nodeValue !== undefined && node.nodeValue !== null ? node.nodeValue : (node.textContent || "");
        let val = String(rawVal).replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r\n?/g, "\n");
        const effParent = node.parentElement || parentEl;
        const parentTag = effParent && effParent.tagName ? effParent.tagName.toLowerCase() : "";
        if (
          /^(ul|ol|table|thead|tbody|tfoot|tr|blockquote|details)$/.test(parentTag) &&
          !/[^\s]/.test(val)
        ) {
          return "";
        }
        const prev = node.previousSibling || prevSib;
        const next = node.nextSibling || nextSib;
        const prevIsBreak = (prev && prev.nodeType === 1 && prev.tagName && prev.tagName.toLowerCase() === "br") || isBlockEl(prev);
        const nextIsBreak = (next && next.nodeType === 1 && next.tagName && next.tagName.toLowerCase() === "br") || isBlockEl(next);
        if (!/[^\s]/.test(val) && (prevIsBreak || nextIsBreak || !parentTag)) {
          return "";
        }
        if (prevIsBreak) val = val.replace(/^[ \t\n]+/, "");
        if (nextIsBreak) val = val.replace(/[ \t\n]+$/, "");
        return val;
      }
      if (node.nodeType !== 1 || !node.tagName) return "";
      const tag = node.tagName.toLowerCase();
      if (tag === "br") return "\n";
      if (tag === "hr") return "\n---\n\n";
      if (tag === "input") {
        const tp = (node.getAttribute?.("type") || "").toLowerCase();
        if (tp === "checkbox") {
          const isChecked = typeof node.hasAttribute === "function"
            ? node.hasAttribute("checked")
            : node.getAttribute?.("checked") !== null && node.getAttribute?.("checked") !== undefined;
          return isChecked ? "[x] " : "[ ] ";
        }
        return "";
      }
      if (tag === "img") {
        const src = (node.getAttribute?.("src") || "").trim();
        const alt = (node.getAttribute?.("alt") || "").replace(/[\r\n]+/g, " ").trim();
        const stickerMatch = src.match(/\/static\/image\/sticker\/([a-z]+)\/([0-9]+)\./i);
        if (stickerMatch) return `:${stickerMatch[1]}${stickerMatch[2]}:`;
        if (node.classList?.contains("sticker") && /^:[a-z0-9_+-]+:$/i.test(alt)) return alt;
        const safeImgSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (safeImgSrc) return `![${alt}](${safeImgSrc})`;
        if (forQuote) return alt && alt.toLowerCase() !== "image" ? `[图片: ${alt}]` : "[图片]";
        return "";
      }
      if (tag === "iframe") {
        const src = (node.getAttribute?.("src") || "").trim();
        const safeSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (!safeSrc) return "";
        return forQuote ? `\n[内嵌视频](${safeSrc})\n\n` : `\n<iframe src="${safeSrc}" allowfullscreen></iframe>\n\n`;
      }
      if (tag === "video") {
        const sourceEl = typeof node.querySelector === "function"
          ? node.querySelector("source")
          : childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "source");
        const src = (node.getAttribute?.("src") || sourceEl?.getAttribute?.("src") || "").trim();
        const safeSrc = src
          ? (typeof safeUrl === "function" ? safeUrl(src, true) : isSafeFallbackUrl(src))
          : "";
        if (!safeSrc) return "";
        return forQuote ? `\n[视频](${safeSrc})\n\n` : `\n<video src="${safeSrc}" controls></video>\n\n`;
      }
      if (tag === "pre") {
        let codeEl = null;
        let preClass = node.className || "";
        let rawCode = "";
        if (typeof node.cloneNode === "function") {
          const preClone = node.cloneNode(true);
          preClone.querySelectorAll?.(".nsc-copy-code-btn").forEach((b) => b.remove());
          preClone.querySelectorAll?.("[data-ansicode]").forEach((sp) => {
            const ch = Number(sp.getAttribute("data-ansicode"));
            sp.replaceWith(document.createTextNode(Number.isFinite(ch) ? String.fromCharCode(ch) : ""));
          });
          preClone.querySelectorAll?.("br").forEach((br) => br.replaceWith(document.createTextNode("\n")));
          codeEl = preClone.querySelector?.("code") || childElementsOf(preClone).find((c) => c.tagName && c.tagName.toLowerCase() === "code");
          preClass = preClone.className || "";
          rawCode = getTextContent(preClone);
        } else {
          codeEl = childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "code");
          const extractPreText = (cur) => {
            if (!cur) return "";
            if (cur.nodeType === 3) {
              return String(cur.nodeValue !== undefined && cur.nodeValue !== null ? cur.nodeValue : (cur.textContent || ""));
            }
            if (cur.nodeType !== 1) return "";
            const t = (cur.tagName || "").toLowerCase();
            if (t === "br") return "\n";
            if (cur.classList?.contains("nsc-copy-code-btn")) return "";
            const ansi = cur.getAttribute?.("data-ansicode");
            if (ansi !== null && ansi !== undefined && ansi !== "") {
              const ch = Number(ansi);
              return Number.isFinite(ch) ? String.fromCharCode(ch) : "";
            }
            if (cur.childNodes && cur.childNodes.length > 0) {
              return Array.from(cur.childNodes).map(extractPreText).join("");
            }
            return typeof cur.textContent === "string" ? cur.textContent : "";
          };
          rawCode = extractPreText(node);
        }
        const cls = `${(codeEl && (codeEl.className || codeEl.getAttribute?.("class"))) || ""} ${preClass || node.getAttribute?.("class") || ""}`;
        const langMatch = cls.match(/(?:^|\s)language-([a-z0-9_+-]+)/i);
        const lang = langMatch ? langMatch[1] : "";
        const code = rawCode.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
        let fence = "```";
        while (code.includes(fence)) fence += "`";
        return `\n${fence}${lang}\n${code}\n${fence}\n\n`;
      }
      if (tag === "code") {
        const effParent = node.parentElement || parentEl;
        if (effParent && effParent.tagName && effParent.tagName.toLowerCase() === "pre") return getTextContent(node);
        const codeTxt = getTextContent(node).replace(/[\r\n]+/g, " ");
        if (!codeTxt.includes("`")) return `\`${codeTxt}\``;
        let ticks = "``";
        while (codeTxt.includes(ticks)) ticks += "`";
        const pad = codeTxt.startsWith("`") || codeTxt.endsWith("`") ? " " : "";
        return `${ticks}${pad}${codeTxt}${pad}${ticks}`;
      }
      if (tag === "a") {
        if (node.classList?.contains("nsc-decoded-email")) {
          return getTextContent(node).trim();
        }
        let href = (node.getAttribute?.("href") || "").trim();
        if (typeof parseJumpTargetUrl === "function") {
          const jumpInfo = parseJumpTargetUrl(href);
          if (jumpInfo && jumpInfo.targetUrl) href = jumpInfo.targetUrl;
        }
        const cleanHref = href.replace(/[\r\n\t]+/g, "").trim();
        const safeHref = !cleanHref
          ? ""
          : (/^(?:mailto:|nsapp:\/\/)/i.test(cleanHref)
              ? cleanHref
              : (typeof safeUrl === "function" ? safeUrl(cleanHref, true) : isSafeFallbackUrl(cleanHref)));
        const childEls = childElementsOf(node);
        const onlyImg =
          childEls.length === 1 &&
          childEls[0].tagName &&
          childEls[0].tagName.toLowerCase() === "img" &&
          !getTextContent(node).trim();
        if (onlyImg) {
          const imgMd = walk(childEls[0], node);
          if (!imgMd) return "";
          if (!safeHref || safeHref.startsWith("#")) return imgMd;
          return `[${imgMd}](${safeHref})`;
        }
        const inner = walkChildren(node);
        const txt = inner.trim() || safeHref;
        if (/^nsapp:\/\//i.test(safeHref) && txt === safeHref) return safeHref;
        if (/^\/member\?t=/i.test(safeHref) && txt.startsWith("@")) return txt;
        if (!safeHref || safeHref.startsWith("#")) return txt;
        return `[${txt}](${safeHref})`;
      }
      if (tag === "table") {
        const rowEls = collectByTag(node, ["tr"]);
        if (rowEls.length === 0) return "";
        const getCellAlign = (cell) => {
          const al = (cell.getAttribute?.("align") || "").toLowerCase();
          if (al === "left" || al === "center" || al === "right") return al;
          const st = cell.getAttribute?.("style") || "";
          const m = st.match(/text-align\s*:\s*(left|center|right)/i);
          return m ? m[1].toLowerCase() : "";
        };
        let headerAligns = [];
        const rows = rowEls
          .map((tr, rIdx) => {
            const cells = childElementsOf(tr).filter((c) => c.tagName && /^(th|td)$/i.test(c.tagName));
            if (rIdx === 0) headerAligns = cells.map(getCellAlign);
            return cells.map((cell) =>
              walkChildren(cell).replace(/\s*\n+\s*/g, "<br>").replace(/^(?:<br>)+|(?:<br>)+$/g, "").trim().replace(/\|/g, "\\|")
            );
          })
          .filter((r) => r.length > 0);
        if (rows.length === 0) return "";
        const colCount = Math.max(...rows.map((r) => r.length));
        const padRow = (r) => {
          const copy = r.slice();
          while (copy.length < colCount) copy.push("");
          return `| ${copy.join(" | ")} |`;
        };
        const sepRow = Array.from({ length: colCount }, (_, i) => {
          const al = headerAligns[i] || "";
          if (al === "center") return ":---:";
          if (al === "right") return "---:";
          if (al === "left") return ":---";
          return "---";
        });
        const outRows = [padRow(rows[0]), `| ${sepRow.join(" | ")} |`];
        for (let i = 1; i < rows.length; i++) outRows.push(padRow(rows[i]));
        return `\n${outRows.join("\n")}\n\n`;
      }
      if (tag === "div" && node.classList?.contains("nsk-magic-tabs")) {
        const directEls = childElementsOf(node);
        const titles = typeof node.querySelectorAll === "function"
          ? Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-title"))
          : directEls.filter((c) => c.classList?.contains("nsk-magic-tab-title"));
        const bodies = typeof node.querySelectorAll === "function"
          ? Array.from(node.querySelectorAll(":scope > .nsk-magic-tab-body"))
          : directEls.filter((c) => c.classList?.contains("nsk-magic-tab-body"));
        if (titles.length > 0 && bodies.length > 0) {
          const blocks = [];
          const count = Math.max(titles.length, bodies.length);
          for (let i = 0; i < count; i++) {
            const tTxt = titles[i] ? getTextContent(titles[i]).replace(/[\r\n]+/g, " ").trim() : `Tab ${i + 1}`;
            const bMd = bodies[i] ? walkChildren(bodies[i]).trim() : "";
            blocks.push(`::: tab-item ${tTxt}\n${bMd}\n:::`);
          }
          return `\n:::: tabs\n${blocks.join("\n")}\n::::\n\n`;
        }
      }
      if (tag === "span" && node.classList?.contains("nsc-alert-icon")) return "";
      if (tag === "details") {
        const alertType = getAlertType(node);
        const isOpen = typeof node.hasAttribute === "function"
          ? node.hasAttribute("open")
          : node.getAttribute?.("open") !== null && node.getAttribute?.("open") !== undefined;
        if (alertType) {
          return renderAlertMarkdown(node, alertType, isOpen ? "+" : "-");
        }
        const sumEl = childElementsOf(node).find((c) => c.tagName && c.tagName.toLowerCase() === "summary");
        const sumTxt = sumEl ? walkChildren(sumEl).trim() : "点击展开";
        const bodyMd = walkChildren(node, (c) => c !== sumEl).trim();
        const openAttr = isOpen ? " open" : "";
        return `\n<details${openAttr}>\n<summary>${sumTxt}</summary>\n\n${bodyMd}\n\n</details>\n\n`;
      }
      if (tag === "summary") {
        return walkChildren(node).trim();
      }
      if (tag === "div" && getAlertType(node)) {
        return renderAlertMarkdown(node, getAlertType(node));
      }
      const inner = walkChildren(node);
      if (tag === "strong" || tag === "b") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}**${m[2]}**${m[3]}` : inner;
      }
      if (tag === "em" || tag === "i") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}*${m[2]}*${m[3]}` : inner;
      }
      if (tag === "del" || tag === "s") {
        const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
        return m && m[2] ? `${m[1]}~~${m[2]}~~${m[3]}` : inner;
      }
      if (tag === "u" || tag === "kbd" || tag === "sub" || tag === "sup" || tag === "mark") {
        return inner ? `<${tag}>${inner}</${tag}>` : "";
      }
      if (/^h([1-6])$/.test(tag)) {
        const txt = inner.trim();
        return txt ? `\n${"#".repeat(Number(RegExp.$1))} ${txt}\n\n` : "";
      }
      if (tag === "blockquote") {
        let aType = getAlertType(node);
        let bodySrcNode = node;
        if (!aType) {
          const directAlert = childElementsOf(node).find((c) => getAlertType(c));
          if (directAlert) {
            aType = getAlertType(directAlert);
            bodySrcNode = directAlert;
          }
        }
        if (aType) {
          return renderAlertMarkdown(bodySrcNode, aType);
        }
        const trimmed = inner.trim();
        if (!trimmed) return "";
        const lines = trimmed.split(/\n/).map((l) => (l ? `> ${l}` : ">")).join("\n");
        return `\n${lines}\n\n`;
      }
      if (tag === "li") {
        const effParent = node.parentElement || parentEl;
        const parentTag = effParent && effParent.tagName ? effParent.tagName.toLowerCase() : "";
        let prefix = "- ";
        if (parentTag === "ol") {
          const siblings = childElementsOf(effParent).filter((c) => c.tagName && c.tagName.toLowerCase() === "li");
          const idx = Math.max(0, siblings.indexOf(node)) + 1;
          prefix = `${idx}. `;
        }
        const cleaned = inner.replace(/^\n+|\n+$/g, "");
        if (!cleaned.trim()) return "";
        const liLines = cleaned.split("\n");
        const first = liLines[0].trim();
        const restLines = liLines.slice(1);
        while (restLines.length > 0 && !restLines[restLines.length - 1].trim()) restLines.pop();
        const rest = restLines.map((l) => (l.trim() ? `  ${l}` : "")).join("\n");
        return rest ? `${prefix}${first}\n${rest}\n` : `${prefix}${first}\n`;
      }
      if (tag === "ul" || tag === "ol") {
        const trimmed = inner.replace(/^\n+|\n+$/g, "");
        return trimmed ? `\n${trimmed}\n\n` : "";
      }
      if (tag === "p" || tag === "div") {
        const trimmed = inner.trim();
        return trimmed ? `${trimmed}\n\n` : "";
      }
      return inner;
    };

    const topNodes = Array.from(tpl.content.childNodes || []);
    const rawMd = topNodes.map((ch, idx) => walk(ch, null, topNodes[idx - 1] || null, topNodes[idx + 1] || null)).join("");
    const lines = rawMd.split("\n");
    const out = [];
    if (typeof scanMarkdownFences === "function") {
      scanMarkdownFences(lines, (line, info) => {
        out.push(info.inFence && !info.isFenceEdge ? line : line.replace(/[ \t]+$/, ""));
      });
    } else {
      for (const line of lines) out.push(line.replace(/[ \t]+$/, ""));
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  let _editModalCtx = null;
  let _editModalSeq = 0;
  function openEditModal(obj, isTopic = false) {
    if (!obj || !state.currentPostId) return;
    const pid = state.currentPostId;
    const room = state.currentRoom;
    let bd = document.getElementById("nsc-edit-backdrop");
    if (!bd) {
      bd = document.createElement("div");
      bd.id = "nsc-edit-backdrop";
      bd.style.cssText =
        "position:fixed;inset:0;z-index:9550;background:rgba(15,23,42,0.40);backdrop-filter:blur(5px);display:none;align-items:center;justify-content:center;padding:16px;";
      bd.innerHTML = `
        <div class="nsc-newpost-modal" role="dialog" aria-label="编辑内容">
          <div class="nsc-newpost-head">
            <span id="nsc-edit-head-title" style="font-size:14.5px;font-weight:700;">编辑内容</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="nsc-ns-switch nsc-screen-seg" id="nsc-edit-screen-seg" role="group" aria-label="编辑器屏宽">${typeof screenSegButtonsHtml === "function" ? screenSegButtonsHtml() : `<button type="button" class="nsc-ns-switch-item is-active" data-screen="default" title="默认尺寸">${ICONS.screenDefault}</button><button type="button" class="nsc-ns-switch-item" data-screen="medium" title="切换中屏">${ICONS.screenMedium}</button><button type="button" class="nsc-ns-switch-item" data-screen="wide" title="切换宽屏">${ICONS.screenWide}</button>`}</div>
              <a id="nsc-edit-orig-link" class="nsc-chrome-btn nsc-chrome-icon" href="#" target="_blank" rel="noopener noreferrer" ${chromeIconLabel("原帖查看")}>${ICONS.doorOut}</a>
              <button type="button" class="nsc-jump-close" id="nsc-edit-close" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
            </div>
          </div>
          <div class="nsc-newpost-body">
            <div class="nsc-newpost-row" id="nsc-edit-title-row">
              <select class="nsc-newpost-rank" id="nsc-edit-rank" title="设置阅读权限"></select>
              <input type="text" class="nsc-newpost-title" id="nsc-edit-title" name="nsc_edit_title" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-form-type="other" placeholder="请输入帖子标题..." />
            </div>
            <div class="nsc-np-editor-host" id="nsc-edit-editor-host"></div>
          </div>
          <div class="nsc-newpost-foot">
            <span id="nsc-edit-status" style="font-size:11.5px;color:var(--nsc-muted);">由原贴 HTML 还原为 Markdown，保存前请核对格式</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="nsc-mac-btn" id="nsc-edit-cancel">取消</button>
              <button type="button" class="nsc-send-btn" id="nsc-edit-submit">保存修改</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(bd);

      const editScreenSeg = bd.querySelector("#nsc-edit-screen-seg");
      const editHost = bd.querySelector("#nsc-edit-editor-host");
      const edTitle = bd.querySelector("#nsc-edit-title");
      const edRank = bd.querySelector("#nsc-edit-rank");
      const edStatus = bd.querySelector("#nsc-edit-status");
      const edSubmit = bd.querySelector("#nsc-edit-submit");

      let doSaveEdit = async () => {};
      const edComposer = typeof buildUnifiedComposer === "function"
        ? buildUnifiedComposer({
            prefix: "nsc-edit",
            niTarget: "edit",
            hideFooterSubmit: true,
            hideScreenBtn: true,
            placeholder: "支持完整 Markdown、预览/对照、表情与 Ctrl+V 贴图，Ctrl+Enter 保存...",
            onCtrlEnter: () => doSaveEdit(),
          })
        : null;
      if (edComposer && editHost) {
        editHost.appendChild(edComposer);
      } else if (editHost) {
        editHost.innerHTML = `<div class="nsc-newpost-editor"><textarea class="nsc-newpost-ta" id="nsc-edit-content" placeholder="支持 Markdown 语法，Ctrl+V 可直接粘贴传图，Ctrl+Enter 保存..."></textarea></div>`;
      }
      const getEditContentVal = () => {
        if (edComposer && typeof edComposer._getValue === "function") return edComposer._getValue();
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        return ta ? ta.value : "";
      };
      const setEditContentVal = (val) => {
        if (edComposer && typeof edComposer._setValue === "function") {
          edComposer._setValue(val, true);
          return;
        }
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        if (ta) ta.value = String(val || "");
      };
      const focusEditContent = () => {
        if (edComposer && typeof edComposer._focus === "function") {
          edComposer._focus();
          return;
        }
        const ta = bd.querySelector("#nsc-edit-unified-ta") || bd.querySelector("#nsc-edit-content");
        if (ta) ta.focus();
      };
      bd._nscSetEditContent = setEditContentVal;
      bd._nscResetEditComposer = () => {
        if (edComposer && typeof edComposer._setMode === "function") edComposer._setMode("write");
      };
      bd._nscFocusEditContent = focusEditContent;

      const applyEditScreenMode = (nextMode) => {
        const mode = nextMode === "medium" || nextMode === "wide" ? nextMode : "default";
        const modal = bd.querySelector(".nsc-newpost-modal");
        if (modal) {
          if (mode === "default") delete modal.dataset.nscScreen;
          else modal.dataset.nscScreen = mode;
        }
        if (editScreenSeg) {
          editScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
            b.classList.toggle("is-active", b.dataset.screen === mode);
          });
        }
        if (edComposer && typeof edComposer._applyScreenMode === "function") {
          edComposer._applyScreenMode(mode);
        }
      };
      bd._nscApplyEditScreenMode = applyEditScreenMode;

      const closeEdit = () => {
        _editModalSeq += 1;
        _editModalCtx = null;
        if (edComposer && typeof edComposer._closePopovers === "function") edComposer._closePopovers();
        if (typeof NodeImage !== "undefined" && typeof NodeImage.detachEditCmGuard === "function") {
          NodeImage.detachEditCmGuard();
        }
        applyEditScreenMode("default");
        bd.style.display = "none";
        bd.classList.remove("is-open");
      };
      bd._nscCloseEdit = closeEdit;
      if (editScreenSeg) {
        editScreenSeg.querySelectorAll(".nsc-ns-switch-item").forEach((b) => {
          b.addEventListener("click", () => applyEditScreenMode(b.dataset.screen));
        });
      }
      let _editDownOnBackdrop = false;
      let _editGuardTimer = 0;
      bd.addEventListener("mousedown", (e) => {
        _editDownOnBackdrop = e.target === bd;
      });
      bd.addEventListener("click", (e) => {
        const downOnBackdrop = _editDownOnBackdrop;
        _editDownOnBackdrop = false;
        if (downOnBackdrop && e.target === bd) {
          const modal = bd.querySelector(".nsc-newpost-modal");
          if (modal) {
            modal.classList.remove("is-guard-shake");
            void modal.offsetWidth;
            modal.classList.add("is-guard-shake");
            clearTimeout(_editGuardTimer);
            _editGuardTimer = setTimeout(() => {
              modal.classList.remove("is-guard-shake");
            }, 420);
          }
          if (edStatus) {
            edStatus.textContent = "为防误触已禁用点空白关闭，请点击右上角 ✕ 或「取消」";
          }
        }
      });
      bd.querySelector("#nsc-edit-close").addEventListener("click", closeEdit);
      bd.querySelector("#nsc-edit-cancel").addEventListener("click", closeEdit);

      if (typeof initNodeImageUi === "function") initNodeImageUi(bd);
      if (editHost && typeof NodeImage !== "undefined" && typeof NodeImage.bindPasteAndDrop === "function") {
        NodeImage.bindPasteAndDrop(editHost, "edit", "#nsc-edit-status");
      }

      doSaveEdit = async () => {
        if (edSubmit.disabled || !_editModalCtx) return;
        const sessionSeq = _editModalSeq;
        const { obj: curObj, isTopic: curIsTopic, pid: curPid } = _editModalCtx;
        const newContent = typeof sanitizeMarkdownBeforeSubmit === "function"
          ? sanitizeMarkdownBeforeSubmit(getEditContentVal())
          : getEditContentVal().trim();
        const newTitle = edTitle.value.trim();
        if (!newContent) {
          edStatus.textContent = "正文内容不能为空";
          focusEditContent();
          return;
        }
        if (curIsTopic && !newTitle) {
          edStatus.textContent = "主题标题不能为空";
          edTitle.focus();
          return;
        }
        if (!curIsTopic && !curObj.commentId) {
          edStatus.textContent = "缺少评论编号，请用右上角门图标打开原帖编辑";
          return;
        }
        edSubmit.disabled = true;
        edSubmit.textContent = "保存中...";
        edStatus.textContent = "正在提交修改...";
        try {
          const endpoint = curIsTopic ? "/api/content/edit-discussion" : "/api/content/edit-comment";
          const nextRank = Number(edRank ? edRank.value : 0) || 0;
          const payload = curIsTopic
            ? { content: newContent, mode: "edit-discussion", title: newTitle, postId: Number(curPid), rank: nextRank }
            : { content: newContent, mode: "edit-comment", commentId: Number(curObj.commentId) };
          const resp = await fetchWithTimeout(endpoint, {
            method: "POST",
            credentials: "include",
            headers: getNodeSeekPostHeaders(),
            body: JSON.stringify(payload),
          });
          const resJson = await resp.json().catch(() => ({}));
          if (!resp.ok || resJson.success === false) {
            throw new Error(resJson.message || `HTTP ${resp.status}`);
          }
          if (curIsTopic && state.currentRoom && state.currentRoom.pid === curPid) {
            state.currentRoom.rank = nextRank;
          }
          if (typeof clearPostPagePrefetchCache === "function") clearPostPagePrefetchCache(curPid);
          if (sessionSeq !== _editModalSeq) return;
          edStatus.textContent = "修改成功，正在刷新内容...";
          const targetPage = curIsTopic ? 1 : curObj.pageNum || 1;
          const pDoc = await fetchPostPageDoc(`/post-${curPid}-${targetPage}`, { cache: "no-store" });
          if (sessionSeq !== _editModalSeq) return;
          if (!state.activePmPeer && state.currentRoom && state.currentRoom.pid === curPid && state.currentPostId === curPid) {
            const tempMetaMap = extractPostMetaFromTempScript(pDoc);
            if (curIsTopic) {
              state.currentRoom.title = newTitle;
              const opEl = pDoc.querySelector(".nsk-post .content-item");
              if (opEl) {
                const updatedOp = extractCommentObject(opEl, true, 1, tempMetaMap);
                if (!updatedOp.rawMarkdown) updatedOp.rawMarkdown = newContent;
                if (!updatedOp.editedTimeText) {
                  updatedOp.editedTimeText = "刚刚";
                  updatedOp.editedTimeTitle = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(Date.now()) : "";
                }
                state.currentRoom.opObj = updatedOp;
              }
            } else {
              const updatedEl =
                (curObj.floorId ? pDoc.querySelector(`ul.comments li.content-item[id="${CSS.escape(String(curObj.floorId))}"]`) : null) ||
                (curObj.commentId ? pDoc.querySelector(`ul.comments li.content-item[data-comment-id="${CSS.escape(String(curObj.commentId))}"]`) : null);
              if (updatedEl) {
                const updatedObj = extractCommentObject(updatedEl, false, targetPage, tempMetaMap);
                if (!updatedObj.rawMarkdown) updatedObj.rawMarkdown = newContent;
                if (!updatedObj.editedTimeText) {
                  updatedObj.editedTimeText = "刚刚";
                  updatedObj.editedTimeTitle = typeof formatUtcMsToBeijingStr === "function" ? formatUtcMsToBeijingStr(Date.now()) : "";
                }
                const idx = state.currentRoom.flatComments.findIndex((c) => c.floorId === curObj.floorId);
                if (idx >= 0) {
                  updatedObj.isOp = state.currentRoom.flatComments[idx].isOp;
                  state.currentRoom.flatComments[idx] = updatedObj;
                }
              }
            }
            const msgsEl = document.getElementById("nsc-chat-messages");
            const prevTop = msgsEl ? msgsEl.scrollTop : 0;
            renderChatRoom(state.currentRoom, true);
            if (msgsEl) msgsEl.scrollTop = prevTop;
            saveCurrentRoomToCache();
          }
          if (sessionSeq === _editModalSeq) closeEdit();
        } catch (err) {
          if (sessionSeq === _editModalSeq) {
            edStatus.textContent = "保存失败: " + err.message;
          }
        } finally {
          if (sessionSeq === _editModalSeq) {
            edSubmit.disabled = false;
            edSubmit.textContent = "保存修改";
          }
        }
      };

      edSubmit.addEventListener("click", doSaveEdit);
      const fallbackTa = bd.querySelector("#nsc-edit-content");
      if (fallbackTa) {
        fallbackTa.addEventListener("keydown", (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            doSaveEdit();
          }
        });
      }
    }

    _editModalSeq += 1;
    _editModalCtx = { obj, isTopic, pid };
    const edSubmitBtn = bd.querySelector("#nsc-edit-submit");
    if (edSubmitBtn) {
      edSubmitBtn.disabled = false;
      edSubmitBtn.textContent = "保存修改";
    }
    if (typeof bd._nscApplyEditScreenMode === "function") bd._nscApplyEditScreenMode("default");
    if (typeof bd._nscResetEditComposer === "function") bd._nscResetEditComposer();
    bd.querySelector("#nsc-edit-head-title").textContent = isTopic ? `编辑主题 #${pid}` : `编辑 #${obj.floorId} 评论`;
    bd.querySelector("#nsc-edit-orig-link").href = isTopic ? `/post-${pid}-1` : `/post-${pid}-${obj.pageNum || 1}#${obj.floorId}`;
    const titleRow = bd.querySelector("#nsc-edit-title-row");
    const titleInp = bd.querySelector("#nsc-edit-title");
    const edRankEl = bd.querySelector("#nsc-edit-rank");
    titleRow.style.display = isTopic ? "flex" : "none";
    titleInp.value = isTopic ? (room && room.title) || "" : "";
    if (edRankEl) {
      edRankEl.style.display = isTopic ? "" : "none";
      if (isTopic) {
        const curRank = room && room.rank !== undefined ? Number(room.rank) : 0;
        const rawUserRank = typeof getCurrentUserRank === "function" ? getCurrentUserRank() : null;
        const userRank = typeof rawUserRank === "number" && Number.isFinite(rawUserRank) && rawUserRank >= 0 ? rawUserRank : null;
        const opts = [
          { value: 0, label: "公开" },
          { value: 1, label: "Lv.1" },
          { value: 2, label: "Lv.2" },
          { value: 3, label: "Lv.3" },
          { value: 4, label: "Lv.4" },
          { value: 5, label: "Lv.5" },
          { value: 6, label: "Lv.6" },
          { value: 255, label: "私有" },
        ];
        edRankEl.innerHTML = opts.map((opt) => {
          const aboveUser = userRank !== null && opt.value >= 1 && opt.value <= 6 && opt.value > userRank;
          const disabled = aboveUser && opt.value !== curRank;
          const text = disabled ? `Lv.${opt.value} (需Lv.${opt.value})` : opt.label;
          return `<option value="${opt.value}"${disabled ? " disabled" : ""}>${text}</option>`;
        }).join("");
        edRankEl.value = String(opts.some((opt) => opt.value === curRank) ? curRank : 0);
      }
    }
    const hasRawMd = typeof obj.rawMarkdown === "string" && obj.rawMarkdown.trim().length > 0;
    const initEditMd = hasRawMd ? obj.rawMarkdown : htmlToMarkdown(obj.bodyHtml || "");
    if (typeof bd._nscSetEditContent === "function") bd._nscSetEditContent(initEditMd);
    bd.querySelector("#nsc-edit-status").textContent = hasRawMd
      ? "已读取原贴 Markdown，保存前请核对格式"
      : "由原贴 HTML 还原为 Markdown，保存前请核对格式";
    if (typeof NodeImage !== "undefined" && typeof NodeImage.syncDots === "function") NodeImage.syncDots();
    bd.style.display = "flex";
    bd.classList.add("is-open");
    if (typeof NodeImage !== "undefined" && typeof NodeImage.attachEditCmGuard === "function") {
      NodeImage.attachEditCmGuard(bd);
    }
    setTimeout(() => {
      if (isTopic) titleInp.focus();
      else if (typeof bd._nscFocusEditContent === "function") bd._nscFocusEditContent();
    }, 40);
  }

  function findNativePinMenuItem(nativeLi) {
    if (!nativeLi) return null;
    const items = Array.from(nativeLi.querySelectorAll(":scope > .comment-menu > .menu-item")).filter((m) => {
      const txt = (m.textContent || "").trim();
      const ttl = (m.getAttribute("title") || "").trim();
      const hasPushpin = Boolean(m.querySelector('use[href*="pushpin"], use[xlink\\:href*="pushpin"], use[href="#pin"], use[xlink\\:href="#pin"]'));
      return hasPushpin || txt === "置顶" || txt === "取消置顶" || ttl.includes("置顶");
    });
    return items.length === 1 ? items[0] : null;
  }

  function syncPinBadgeInDom(floorId, isPinned) {
    const node = document.getElementById(`nsc-floor-${floorId}`);
    if (!node) return;
    const meta = node.querySelector(".nsc-msg-meta, .nsc-thread-meta");
    if (meta) {
      let pill = meta.querySelector(".nsc-pin-pill");
      if (isPinned && !pill) {
        pill = document.createElement("span");
        pill.className = "nsc-pin-pill";
        pill.innerHTML = `${ICONS.pin}<span>置顶</span>`;
        const floorTag = meta.querySelector(".nsc-floor-tag");
        if (floorTag && floorTag.nextSibling) meta.insertBefore(pill, floorTag.nextSibling);
        else meta.appendChild(pill);
      } else if (!isPinned && pill) {
        pill.remove();
      }
    }
    const barBtn = meta?.querySelector(".nsc-hover-bar .nsc-hb-btn.is-pin");
    if (barBtn) syncPinButton(barBtn, floorId, isPinned);
  }

  function readNativePinState(li) {
    if (!li) return null;
    if (li.querySelector(':scope > .nsk-content-meta-info :is(.pined-comment-badge, .floor-link-wrapper use[href="#pin"]), :scope > .pined-comment-badge')) return true;
    const item = findNativePinMenuItem(li);
    if (!item) return null;
    const labels = [item.textContent, item.title, item.getAttribute("title"), item.querySelector("svg[title]")?.getAttribute?.("title")].map(label => (label || "").trim());
    if (item.classList.contains("clicked") || labels.includes("取消置顶")) return true;
    return labels.includes("置顶") ? false : null;
  }

  function syncPinBusy(button) {
    const busy = Boolean(state._pinAbortCtrl && !state._pinAbortCtrl.signal.aborted);
    button.disabled = busy;
    if (busy) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  }

  function refreshPinBusy() {
    for (const button of document.querySelectorAll("#nsc-chat-messages .nsc-hb-btn.is-pin")) syncPinBusy(button);
  }

  function syncPinButton(button, floorId, pinned) {
    button.classList.toggle("is-active", Boolean(pinned));
    button.title = pinned ? `取消置顶 #${floorId}` : `置顶 #${floorId}（消耗 5 鸡腿）`;
    button.setAttribute("aria-label", button.title);
    syncPinBusy(button);
  }

  function nativePinVisible(doc, el) {
    if (!el.getClientRects().length) return false;
    for (let node = el; node; node = node.parentElement) {
      const style = doc.defaultView.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.opacity === "0") return false;
    }
    return true;
  }

  function visiblePinDialogs(doc) {
    return Array.from(doc.querySelectorAll(".msc-confirm, .msc-dialog, .msc-alert, [role='dialog']"))
      .filter((el) => nativePinVisible(doc, el));
  }

  function locateNativePin(doc, target) {
    if (doc.location.pathname !== target.path) return null;
    const floors = doc.querySelectorAll(`#nsk-frame ul.comments > li.content-item[id="${target.floorId}"]`);
    if (floors.length !== 1) return null;
    const item = findNativePinMenuItem(floors[0]);
    if (!item) return null;
    const active = readNativePinState(floors[0]);
    if (active === null) return null;
    return { active, control: visiblePinDialogs(doc).length ? null : item };
  }

  function confirmNativePin(doc, desired) {
    if (!desired) return null; // 取消置顶的确认文案尚未验证。
    const dialogs = visiblePinDialogs(doc);
    if (dialogs.length !== 1 || !dialogs[0].classList.contains("msc-confirm")) return null;
    const modal = dialogs[0];
    const copy = modal.cloneNode(true);
    for (const control of copy.querySelectorAll(".msc-ok, .msc-cancel, .msc-close")) control.remove();
    if (copy.textContent.trim() !== "是否置顶评论，这将消耗你5个鸡腿") return null;
    const buttons = Array.from(modal.querySelectorAll(".msc-ok")).filter((el) => nativePinVisible(doc, el));
    return buttons.length === 1 && !buttons[0].disabled ? buttons[0] : null;
  }

  if (typeof registerAuthResetHook === "function") {
    registerAuthResetHook("comment-pin-dialog", () => state._pinAbortCtrl?.abort());
  }

  async function toggleCommentPin(obj, button) {
    const room = state.currentRoom;
    const floorId = String(obj.floorId);
    const pid = String(room?.pid ?? "");
    const page = Number(obj.pageNum);
    if (!room || state.activePmPeer || state.currentPostId !== room.pid || state._pinAbortCtrl || !/^\d+$/.test(pid) || !/^[1-9]\d*$/.test(floorId) || !Number.isSafeInteger(page) || page < 1) return;
    const target = { path: `/post-${pid}-${page}`, floorId };
    const desired = !obj.pinned;
    const seq = state.chatViewSeq;
    const ctrl = new AbortController();
    state._pinAbortCtrl = ctrl;
    const current = () => !ctrl.signal.aborted && state.currentRoom === room && state.currentPostId === room.pid && state.chatViewSeq === seq && !state.activePmPeer;
    syncPinBusy(button);
    refreshPinBusy();
    try {
      const result = await runNativeToggle(`${target.path}#${floorId}`, {
        signal: ctrl.signal, current, desired,
        locate: (doc) => locateNativePin(doc, target),
        confirm: (doc) => confirmNativePin(doc, desired),
      });
      if (!current()) return;
      if (result?.active === desired) {
        if (typeof clearPostPagePrefetchCache === "function") clearPostPagePrefetchCache(pid);
        obj.pinned = desired;
        const activeObj = room.flatComments.find((comment) => String(comment.floorId) === floorId);
        if (activeObj) activeObj.pinned = desired;
        renderChatRoom(room, true);
        saveCurrentRoomToCache();
      } else {
        alert("未能确认置顶操作结果，请重新打开帖子核对。未自动重试。");
      }
    } catch (_) {
      if (current()) alert("未能确认置顶操作结果，请重新打开帖子核对。未自动重试。");
    } finally {
      if (state._pinAbortCtrl === ctrl) state._pinAbortCtrl = null;
      syncPinBusy(button);
      refreshPinBusy();
    }
  }

  function buildQuoteSnippetForFloor(obj, actionTitle) {
    if (!obj) return "";
    if (actionTitle === "回复") {
      return `@${obj.author} #${obj.floorId} `;
    }
    const tpl = document.createElement("template");
    tpl.innerHTML = obj.bodyHtml || "";
    tpl.content.querySelectorAll?.("blockquote, script, style, .nsc-sd-card, .nsc-vote-card").forEach((n) => n.remove());

    let rawText = htmlToMarkdown(tpl, { forQuote: true });
    if (!rawText && obj.rawMarkdown) {
      const mdLines = String(obj.rawMarkdown).replace(/\r\n?/g, "\n").split("\n");
      const kept = [];
      if (typeof scanMarkdownFences === "function") {
        scanMarkdownFences(mdLines, (ln, info) => {
          if (info.inFence || !/^\s*>/.test(ln)) kept.push(ln);
        });
      } else {
        for (const ln of mdLines) {
          if (!/^\s*>/.test(ln)) kept.push(ln);
        }
      }
      rawText = kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    let excerpt = rawText;
    if (rawText.length > 2000) {
      const slice = rawText.slice(0, 2000);
      const fenceState = typeof scanMarkdownFences === "function" ? scanMarkdownFences(slice.split("\n")) : null;
      if (fenceState && fenceState.inFence) {
        const closingFence = (fenceState.fenceChar || "`").repeat(fenceState.fenceLen || 3);
        excerpt = `${slice.replace(/\s+$/, "")}\n${closingFence}\n...`;
      } else {
        excerpt = `${slice}...`;
      }
    }
    if (!excerpt) return `> @${obj.author} #${obj.floorId}\n\n`;
    const quotedLines = excerpt.split("\n").map((ln) => (ln ? `> ${ln}` : ">")).join("\n");
    return `> @${obj.author} #${obj.floorId}\n${quotedLines}\n\n`;
  }

  const _voteActionLock = typeof createActionLock === "function" ? createActionLock() : null;

  function showVoteTip(obj, reactionsEl, message) {
    const floor = obj.floorId !== undefined && document.getElementById(`nsc-floor-${obj.floorId}`);
    const target = floor?.querySelector(":scope > .nsc-msg-main > .nsc-msg-meta, :scope > .nsc-thread-body > .nsc-thread-meta") || reactionsEl;
    if (!target) return;
    let badge = target.querySelector(":scope > .nsc-vote-tip");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "nsc-vote-tip";
      badge.setAttribute("role", "status");
      target.appendChild(badge);
    }
    badge.textContent = message;
    clearTimeout(badge._nscHide);
    badge._nscHide = setTimeout(() => badge.remove(), 2400);
  }

  async function triggerReplyOrVote(obj, actionTitle, isNativePage, reactionsEl) {
    const reqSeq = state.chatViewSeq;
    const reqPid = state.currentPostId;
    const isSameChatView = () => state.chatViewSeq === reqSeq && state.currentPostId === reqPid;
    const selfTip = actionTitle === "点赞" || actionTitle === "加鸡腿" ? `不能给自己${actionTitle}` : "";
    const uid = String(state.currentUserId || "");
    if (selfTip && /^[1-9]\d*$/.test(uid) && uid === String(obj.uid)) {
      showVoteTip(obj, reactionsEl, selfTip);
      return;
    }

    const syncBarCnt = () => {
      if (!isSameChatView()) return;
      if (reactionsEl && reactionsEl.isConnected !== false) renderReactionPills(reactionsEl, obj, isNativePage, obj.floorId === "0");
      const floorNode = obj.floorId !== undefined ? document.getElementById(`nsc-floor-${obj.floorId}`) : null;
      if (floorNode) {
        const hoverLike = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="like"]');
        const hoverLeg = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="leg"]');
        const hoverDislike = floorNode.querySelector('.nsc-hover-bar .nsc-hb-btn[data-act="dislike"]');
        if (hoverLike) hoverLike.classList.toggle("is-active", Boolean(obj.upvoted));
        if (hoverLeg) hoverLeg.classList.toggle("is-active", Boolean(obj.liked));
        if (hoverDislike) hoverDislike.classList.toggle("is-active", Boolean(obj.disliked));
      }
    };

    if (actionTitle === "引用" || actionTitle === "回复") {
      const msgsEl = document.getElementById("nsc-chat-messages");
      const prevScrollTop = msgsEl ? msgsEl.scrollTop : 0;
      syncComposerMode("post");
      const snippet = buildQuoteSnippetForFloor(obj, actionTitle);
      if (typeof insertTextToActiveComposer === "function" && insertTextToActiveComposer(snippet, { asLine: true })) {
        if (msgsEl) {
          msgsEl.scrollTop = prevScrollTop;
          requestAnimationFrame(() => {
            if (msgsEl.isConnected) msgsEl.scrollTop = prevScrollTop;
          });
        }
        return;
      }
    }

    if (isNativePage) {
      const nativeLi = (_nativeFloorMap && _nativeFloorMap.get(String(obj.floorId))) || document.querySelector(`#nsk-frame [id="${CSS.escape(String(obj.floorId))}"].content-item`);
      if (nativeLi) {
        const menuItems = Array.from(nativeLi.querySelectorAll(".comment-menu .menu-item"));
        const target = menuItems.find(
          (m) => (m.getAttribute("title") || "") === actionTitle || (m.textContent || "").includes(actionTitle)
        );
        if (target) {
          const isVote = actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对";
          if (!isVote) {
            target.click();
            return;
          }
          const askConfirm = (msg) => {
            if (typeof window !== "undefined" && typeof window.confirm === "function") return window.confirm(msg);
            if (typeof confirm === "function") return confirm(msg);
            return false;
          };
          if (actionTitle === "反对" && !askConfirm("反对评论会消耗 2 个鸡腿，确认继续吗？")) {
            return;
          }
          const nativeLockKey = `native:${obj.commentId || obj.floorId || ""}:${actionTitle}`;
          const runNativeVote = () => new Promise((resolve) => {
            target.click();
            setTimeout(() => {
              try {
                if (!isSameChatView()) return;
                const likeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="点赞"]');
                const legMenu = nativeLi.querySelector('.comment-menu .menu-item[title="加鸡腿"]');
                const dislikeMenu = nativeLi.querySelector('.comment-menu .menu-item[title="反对"]');
                const likeSpan = likeMenu && likeMenu.querySelector("span");
                const legSpan = legMenu && legMenu.querySelector("span");
                const dislikeSpan = dislikeMenu && dislikeMenu.querySelector("span");
                if (likeSpan) obj.likes = Number(likeSpan.textContent.trim()) || obj.likes;
                if (legSpan) obj.legs = Number(legSpan.textContent.trim()) || obj.legs;
                if (dislikeSpan) obj.dislikes = Number(dislikeSpan.textContent.trim()) || obj.dislikes;
                if (likeMenu && likeMenu.classList.contains("clicked")) obj.upvoted = true;
                if (legMenu && legMenu.classList.contains("clicked")) obj.liked = true;
                if (dislikeMenu && dislikeMenu.classList.contains("clicked")) obj.disliked = true;
                syncBarCnt();
              } finally {
                resolve();
              }
            }, 350);
          });
          if (_voteActionLock) await _voteActionLock.run(nativeLockKey, runNativeVote);
          else await runNativeVote();
          return;
        }
      }
    }

    if ((actionTitle === "点赞" || actionTitle === "加鸡腿" || actionTitle === "反对") && obj.commentId) {
      if (actionTitle === "反对" && !window.confirm("反对需 2 个鸡腿。继续？")) {
        return;
      }
      const apiPath =
        actionTitle === "点赞"
          ? "/api/statistics/upvote"
          : actionTitle === "加鸡腿"
            ? "/api/statistics/like"
            : "/api/statistics/dislike";
      const lockKey = `${obj.commentId}:${actionTitle}`;
      const runVote = async () => {
        try {
          const resJson = await apiPostJson(apiPath, { commentId: Number(obj.commentId), action: "add" }, { timeoutMs: 12000 });
          if (actionTitle === "点赞") {
            obj.upvoted = true;
            obj.likes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.likes + 1;
          } else if (actionTitle === "加鸡腿") {
            obj.liked = true;
            obj.legs = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.legs + 1;
          } else {
            obj.disliked = true;
            obj.dislikes = Number.isFinite(Number(resJson.current)) ? Number(resJson.current) : obj.dislikes + 1;
          }
          if (!isSameChatView()) return;
          syncBarCnt();
        } catch (err) {
          if (!isSameChatView()) return;
          const msg = err?.message?.trim() || "操作失败";
          const reason = msg.replace(/^(?:操作|点赞|加鸡腿)失败\s*[:：]\s*/, "");
          const isSelfReason = /^(?:不能|无法|不允许)(?:给自己的(?:评论|帖子)(?:点赞|加鸡腿)|给自己(?:点赞|加鸡腿)|(?:点赞|加鸡腿)自己的(?:评论|帖子))[。！!]*$/.test(reason);
          showVoteTip(obj, reactionsEl, selfTip && isSelfReason ? selfTip : reason || "操作失败");
        }
      };
      if (_voteActionLock) await _voteActionLock.run(lockKey, runVote);
      else await runVote();
      return;
    }

    const safePostUrl = typeof normalizePostUrl === "function"
      ? normalizePostUrl(state.currentPostUrl, state.currentPostId)
      : (typeof safeUrl === "function" ? safeUrl(state.currentPostUrl, true) : "");
    if (safePostUrl) {
      const safeFloor = String(obj.floorId || "").replace(/[^a-zA-Z0-9_-]/g, "");
      location.href = safeFloor ? `${safePostUrl}#${safeFloor}` : safePostUrl;
    }
  }
