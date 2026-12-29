  const _SAFE_HTML_BASE_TAGS = new Set([
    "P", "BR", "DIV", "SPAN", "STRONG", "B", "EM", "I", "U", "S", "DEL",
    "CODE", "PRE", "BLOCKQUOTE", "UL", "OL", "LI",
    "H1", "H2", "H3", "H4", "H5", "H6", "HR",
    "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TH", "TD",
    "A", "IMG", "DETAILS", "SUMMARY", "KBD", "MARK", "SUB", "SUP", "INPUT",
  ]);
  const _DROP_HTML_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OBJECT", "EMBED", "APPLET",
    "SVG", "MATH", "FORM", "TEXTAREA", "SELECT", "BUTTON", "OPTION",
    "LINK", "META", "BASE", "FRAME", "FRAMESET", "AUDIO", "CANVAS",
    "MAP", "AREA", "TITLE", "HEAD", "HTML", "BODY",
    "XMP", "NOEMBED", "NOFRAMES", "PLAINTEXT", "LISTING",
  ]);

  const _CTRL_RANGE_POST = `${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}`;
  const _HTML_URL_COMPACT_RE = new RegExp(`[${_CTRL_RANGE_POST}\\s]+`, "g");
  const _HTML_URL_CTRL_RE = new RegExp(`[${_CTRL_RANGE_POST}]+`, "g");

  function _sanitizeHtmlUrl(raw, { allowMailto = false, allowNsapp = false, allowHash = false, allowProtocolRelative = false } = {}) {
    const rawStr = String(raw || "").trim();
    if (!rawStr) return "";
    let compact = rawStr.replace(_HTML_URL_COMPACT_RE, "");
    if (!compact) return "";
    let cleanVal = rawStr.replace(_HTML_URL_CTRL_RE, "");
    if (allowHash && compact.startsWith("#")) {
      return cleanVal;
    }
    if (compact.startsWith("/") && !compact.startsWith("//")) {
      try {
        const u = new URL(cleanVal, location.origin);
        if (u.origin === location.origin) return cleanVal;
      } catch (_) {}
      return "";
    }
    if (allowProtocolRelative && compact.startsWith("//")) {
      compact = `https:${compact}`;
      cleanVal = `https:${cleanVal}`;
    }
    if (allowMailto && /^mailto:/i.test(compact)) {
      const addr = cleanVal.replace(/^mailto:/i, "").trim();
      if (typeof isSafeMailtoAddress === "function" ? isSafeMailtoAddress(addr) : /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(addr) && !addr.includes("?")) {
        return `mailto:${addr}`;
      }
      return "";
    }
    if (allowNsapp && /^nsapp:\/\/(?:stardust-receive|vote)(?:\?|\/|$)/i.test(compact)) {
      return cleanVal;
    }
    if (/^https?:/i.test(compact)) {
      try {
        const u = new URL(cleanVal);
        if (u.protocol === "http:" || u.protocol === "https:") return cleanVal;
      } catch (_) {}
    }
    return "";
  }

  const _DENIED_HTML_CLASSES = new Set([
    "user-card",
    "username",
    "menu",
    "notify-count",
    "stardust-panel",
    "vote-panel",
  ]);

  function _cleanSafeClassAttr(rawCls) {
    return String(rawCls || "")
      .split(/\s+/)
      .filter((c) => /^[a-zA-Z0-9_-]+$/.test(c) && !/^nsc-/i.test(c) && !_DENIED_HTML_CLASSES.has(c.toLowerCase()))
      .join(" ");
  }

  function _sanitizeHtmlWithWhitelist(html, { allowVideoTags = false } = {}) {
    if (!html) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = String(html);

    const walkClean = (parentNode) => {
      for (const node of Array.from(parentNode.childNodes)) {
        if (node.nodeType === 8) {
          node.remove();
          continue;
        }
        if (node.nodeType !== 1) continue;
        const tag = node.tagName.toUpperCase();
        const isVideoTag = allowVideoTags && (tag === "IFRAME" || tag === "VIDEO" || tag === "SOURCE");
        if (_DROP_HTML_TAGS.has(tag) || (!allowVideoTags && (tag === "IFRAME" || tag === "VIDEO" || tag === "SOURCE"))) {
          node.remove();
          continue;
        }
        if (!_SAFE_HTML_BASE_TAGS.has(tag) && !isVideoTag) {
          walkClean(node);
          while (node.firstChild) parentNode.insertBefore(node.firstChild, node);
          node.remove();
          continue;
        }

        if (tag === "INPUT") {
          const inpType = (node.getAttribute("type") || "").toLowerCase();
          if (inpType !== "checkbox") {
            node.remove();
            continue;
          }
          const isChecked = node.hasAttribute("checked");
          for (const attr of Array.from(node.attributes)) {
            node.removeAttribute(attr.name);
          }
          node.setAttribute("type", "checkbox");
          node.setAttribute("disabled", "");
          if (isChecked) node.setAttribute("checked", "");
          continue;
        }

        if (tag === "IFRAME") {
          const safeSrc = _sanitizeHtmlUrl(node.getAttribute("src"), { allowProtocolRelative: true });
          if (!safeSrc) {
            node.remove();
            continue;
          }
          const resolvedIframeUrl = typeof resolveSafeVideoIframeUrl === "function" ? resolveSafeVideoIframeUrl(safeSrc) : "";
          if (!resolvedIframeUrl) {
            if (/^https?:\/\//i.test(safeSrc)) {
              const link = document.createElement("a");
              link.setAttribute("href", safeSrc);
              link.setAttribute("target", "_blank");
              link.setAttribute("rel", "noopener noreferrer");
              link.textContent = safeSrc;
              node.replaceWith(link);
            } else {
              node.remove();
            }
            continue;
          }
          const w = node.getAttribute("width") || "";
          const h = node.getAttribute("height") || "";
          const cls = _cleanSafeClassAttr(node.getAttribute("class"));
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          node.setAttribute("src", resolvedIframeUrl);
          node.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
          node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          if (/^\d+(?:%|px)?$/i.test(w.trim())) node.setAttribute("width", w.trim());
          if (/^\d+(?:%|px)?$/i.test(h.trim())) node.setAttribute("height", h.trim());
          if (cls) node.setAttribute("class", cls);
          while (node.firstChild) node.firstChild.remove();
          continue;
        }

        if (tag === "VIDEO") {
          const rawSrc = node.getAttribute("src");
          const safeSrc = rawSrc ? _sanitizeHtmlUrl(rawSrc, { allowProtocolRelative: true }) : "";
          const rawPoster = node.getAttribute("poster");
          const safePoster = rawPoster ? _sanitizeHtmlUrl(rawPoster, { allowProtocolRelative: true }) : "";
          const w = node.getAttribute("width") || "";
          const h = node.getAttribute("height") || "";
          const cls = _cleanSafeClassAttr(node.getAttribute("class"));
          const hasControls = node.hasAttribute("controls");
          const hasLoop = node.hasAttribute("loop");
          const hasMuted = node.hasAttribute("muted");
          const hasPlaysinline = node.hasAttribute("playsinline");
          const preload = (node.getAttribute("preload") || "").toLowerCase();
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          if (safeSrc) node.setAttribute("src", safeSrc);
          if (safePoster) node.setAttribute("poster", safePoster);
          if (/^\d+(?:%|px)?$/i.test(w.trim())) node.setAttribute("width", w.trim());
          if (/^\d+(?:%|px)?$/i.test(h.trim())) node.setAttribute("height", h.trim());
          if (hasControls) node.setAttribute("controls", "");
          if (hasLoop) node.setAttribute("loop", "");
          if (hasMuted) node.setAttribute("muted", "");
          if (hasPlaysinline) node.setAttribute("playsinline", "");
          if (preload === "none" || preload === "metadata" || preload === "auto") node.setAttribute("preload", preload);
          if (cls) node.setAttribute("class", cls);
          walkClean(node);
          continue;
        }

        if (tag === "SOURCE") {
          const safeSrc = _sanitizeHtmlUrl(node.getAttribute("src"), { allowProtocolRelative: true });
          const mime = (node.getAttribute("type") || "").trim();
          const cls = _cleanSafeClassAttr(node.getAttribute("class"));
          for (const attr of Array.from(node.attributes)) node.removeAttribute(attr.name);
          if (safeSrc) node.setAttribute("src", safeSrc);
          if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+(?:\s*;\s*codecs=[^;]+)?$/i.test(mime)) node.setAttribute("type", mime);
          if (cls) node.setAttribute("class", cls);
          continue;
        }

        // 已识别的协议卡片目标仅作数据保留，不交给浏览器导航。
        const nsApp = tag === "A" && typeof parseNsAppLink === "function" ? parseNsAppLink(node) : null;
        for (const attr of Array.from(node.attributes)) {
          const nm = attr.name.toLowerCase();
          const val = attr.value || "";
          if (nm === "class") {
            const cleanCls = _cleanSafeClassAttr(val);
            if (cleanCls) node.setAttribute("class", cleanCls);
            else node.removeAttribute(attr.name);
          } else if (nm === "id") {
            // 剥离不可信内容中的裸 id，防止 DOM Clobbering 劫持 #temp-script / #nsk-frame / #nsc-* 查询
            node.removeAttribute(attr.name);
          } else if (nm === "data-ansicode") {
            if (/^\d+$/.test(val.trim())) node.setAttribute("data-ansicode", val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "data-cfemail") {
            if (/^[0-9a-fA-F]+$/.test(val.trim())) node.setAttribute("data-cfemail", val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "alt" || nm === "title") {
            // 保留文本提示属性
          } else if ((nm === "colspan" || nm === "rowspan") && (tag === "TH" || tag === "TD")) {
            if (/^\d+$/.test(val.trim())) node.setAttribute(nm, val.trim());
            else node.removeAttribute(attr.name);
          } else if (nm === "align" && (tag === "TH" || tag === "TD")) {
            const al = val.trim().toLowerCase();
            if (al === "left" || al === "center" || al === "right") node.setAttribute("align", al);
            else node.removeAttribute(attr.name);
          } else if (nm === "style" && (tag === "TH" || tag === "TD")) {
            const am = val.match(/\btext-align\s*:\s*(left|center|right)\b/i);
            if (am) node.setAttribute("style", `text-align:${am[1].toLowerCase()}`);
            else node.removeAttribute(attr.name);
          } else if (nm === "loading" && tag === "IMG") {
            const lv = val.trim().toLowerCase();
            if (lv === "lazy" || lv === "eager") node.setAttribute("loading", lv);
            else node.removeAttribute(attr.name);
          } else if (nm === "decoding" && tag === "IMG") {
            const dv = val.trim().toLowerCase();
            if (dv === "async" || dv === "sync" || dv === "auto") node.setAttribute("decoding", dv);
            else node.removeAttribute(attr.name);
          } else if (nm === "open" && tag === "DETAILS") {
            node.setAttribute("open", "");
          } else if (nm === "href" && tag === "A") {
            const safeHref = _sanitizeHtmlUrl(val, { allowMailto: true, allowHash: true });
            if (safeHref) node.setAttribute("href", safeHref);
            else node.removeAttribute(attr.name);
          } else if (nm === "src" && tag === "IMG") {
            const safeImgSrc = _sanitizeHtmlUrl(val, {});
            if (safeImgSrc) node.setAttribute("src", safeImgSrc);
            else node.removeAttribute(attr.name);
          } else {
            node.removeAttribute(attr.name);
          }
        }

        if (tag === "A") {
          if (nsApp) node.setAttribute("data-href", nsApp.rawUrl);
          const finalHref = node.getAttribute("href") || "";
          if (finalHref && !finalHref.startsWith("#")) {
            const parsed = typeof parseNodeSeekUrl === "function" ? parseNodeSeekUrl(finalHref) : null;
            if (!parsed || !parsed.isInternalSpa) {
              node.setAttribute("target", "_blank");
              node.setAttribute("rel", "noopener noreferrer");
            }
          }
        }
        if (tag === "PRE") {
          node.querySelectorAll("button, .copy-code, .copy-btn").forEach((n) => n.remove());
        }
        walkClean(node);
      }
    };

    walkClean(tpl.content);
    return tpl.innerHTML.trim();
  }

  function sanitizeSignatureHtml(html) {
    return _sanitizeHtmlWithWhitelist(html, { allowVideoTags: false });
  }

  function sanitizePostHtml(html) {
    return _sanitizeHtmlWithWhitelist(html, { allowVideoTags: true });
  }

  let _nscMdParser = null;
  const _MARKDOWN_ALERT_RE = /^\[!(NOTE|INFO|ABSTRACT|SUMMARY|TLDR|TODO|TIP|HINT|SUCCESS|CHECK|DONE|IMPORTANT|QUESTION|HELP|FAQ|WARNING|WARN|ATTENTION|CAUTION|DANGER|ERROR|FAILURE|FAIL|MISSING|BUG|EXAMPLE|QUOTE|CITE)\]([+-])?(?=[ \t\r\n]|$)[ \t]*/i;
  const _PREVIEW_TASK = /^\[( |x)\]\s+/i;

  function _renderPreviewInline(raw, depth = 0, allowLink = true) {
    if (depth >= 8) return escHtml(raw);
    const tokens = /(?<!`)(?<ticks>`+)(?!`)(?<code>[^\n]*?)(?<!`)\k<ticks>(?!`)|(?<img>!)?\[(?<label>[^\]\n]*)\]\((?<url>[^)\s]+)\)|\*\*(?<strong>[^*\n]+)\*\*|\*(?<em>[^*\n]+)\*|~~(?<del>[^~\n]+)~~|(?<=^|[\s\u4e00-\u9fff（【「『《])(?<autolink>https?:\/\/[^\s<>"'`\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]+)/g;
    const inline = (text, links = allowLink) => _renderPreviewInline(text, depth + 1, links);
    let out = "";
    let end = 0;
    for (const match of raw.matchAll(tokens)) {
      out += escHtml(raw.slice(end, match.index));
      end = match.index + match[0].length;
      const { code, img, label, url, strong, em, del, autolink } = match.groups;
      if (code !== undefined) out += `<code>${escHtml(code)}</code>`;
      else if (img) {
        const src = /^https?:\/\//i.test(url) && _sanitizeHtmlUrl(url);
        out += src ? `<img src="${escHtml(src)}" alt="${escHtml(label)}" loading="lazy">` : escHtml(match[0]);
      } else if (url) {
        const href = allowLink && _sanitizeHtmlUrl(url, { allowMailto: true, allowNsapp: true, allowHash: true });
        out += href ? `<a href="${escHtml(href)}">${inline(label, false)}</a>` : inline(label, false);
      } else if (strong) out += `<strong>${inline(strong)}</strong>`;
      else if (em) out += `<em>${inline(em)}</em>`;
      else if (del !== undefined) out += `<del>${inline(del)}</del>`;
      else if (autolink) {
        let cleanAuto = autolink;
        let suffix = "";
        while (/[.,;:!?)\]】》」』'"。，；：！？]$/.test(cleanAuto)) {
          if (cleanAuto.endsWith(")") && (cleanAuto.match(/\(/g) || []).length >= (cleanAuto.match(/\)/g) || []).length) break;
          suffix = cleanAuto.slice(-1) + suffix;
          cleanAuto = cleanAuto.slice(0, -1);
        }
        const href = allowLink && _sanitizeHtmlUrl(cleanAuto, { allowMailto: false, allowNsapp: false, allowHash: false });
        out += (href ? `<a href="${escHtml(href)}">${escHtml(cleanAuto)}</a>` : escHtml(cleanAuto)) + escHtml(suffix);
      }
    }
    return out + escHtml(raw.slice(end));
  }

  function _previewFenceInfo(lines) {
    const fences = [];
    scanMarkdownFences(lines, (_, info) => { fences.push(info); });
    return fences;
  }

  function _renderFallbackMarkdown(lines, depth = 0) {
    if (depth >= 24) return `<p>${lines.map(escHtml).join("<br>")}</p>`;
    const fences = _previewFenceInfo(lines);
    const heading = /^\s{0,3}(#{1,6})\s+(.+)$/;
    const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
    const quote = /^\s*>[ \t]?/;
    const list = /^\s*(?:(\d+)\.|[-*+])\s+/;
    const hasPipe = (line) => /(?<!\\)\|/.test(line);
    const splitRow = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, "")
      .split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
    const tableAt = (i) => {
      if (!lines[i + 1] || !hasPipe(lines[i])) return null;
      const cols = splitRow(lines[i + 1]);
      if (!cols.every((col) => /^:?-{2,}:?$/.test(col))) return null;
      const headers = splitRow(lines[i]);
      return headers.length === cols.length ? { cols, headers } : null;
    };
    const startsBlock = (i) => fences[i].isOpening || heading.test(lines[i]) || rule.test(lines[i])
      || quote.test(lines[i]) || list.test(lines[i]) || tableAt(i);
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i++]; // 每个分支至少消费当前行，段落也不例外。
      if (!line.trim()) continue;
      const fence = fences[i - 1];
      const h = line.match(heading);
      const item = line.match(list);
      if (fence.isOpening) {
        const lang = line.trimStart().slice(fence.fenceLen).trim().split(/\s/, 1)[0].replace(/[^a-zA-Z0-9_+-]/g, "");
        const start = i;
        while (i < lines.length && !fences[i].isClosing) i++;
        blocks.push(`<pre><code${lang ? ` class="language-${lang}"` : ""}>${escHtml(lines.slice(start, i).join("\n"))}</code></pre>`);
        if (i < lines.length) i++;
      } else if (h) {
        const level = h[1].length;
        blocks.push(`<h${level}>${_renderPreviewInline(h[2].trim())}</h${level}>`);
      } else if (rule.test(line)) {
        blocks.push("<hr>");
      } else if (quote.test(line)) {
        const body = [line.replace(quote, "")];
        while (i < lines.length && quote.test(lines[i])) body.push(lines[i++].replace(quote, ""));
        const leadLine = body[0].replace(/^[ \t]+/, "");
        const marker = leadLine.match(_MARKDOWN_ALERT_RE);
        if (marker) {
          const rawType = marker[1].toLowerCase();
          const type = rawType.toUpperCase();
          const foldSign = marker[2] || "";
          const customTitle = leadLine.slice(marker[0].length).trim();
          const titleHtml = customTitle ? _renderPreviewInline(customTitle) : type;
          const restBody = body.slice(1);
          const innerHtml = restBody.some((l) => l.trim()) ? _renderFallbackMarkdown(restBody, depth + 1) : "";
          if (foldSign) {
            const openAttr = foldSign === "+" ? " open" : "";
            blocks.push(`<details class="markdown-alert markdown-alert-${rawType}"${openAttr}><summary class="markdown-alert-title">${titleHtml}</summary>${innerHtml}</details>`);
          } else {
            blocks.push(`<div class="markdown-alert markdown-alert-${rawType}"><p class="markdown-alert-title">${titleHtml}</p>${innerHtml}</div>`);
          }
        } else {
          blocks.push(`<blockquote>${_renderFallbackMarkdown(body, depth + 1)}</blockquote>`);
        }
      } else if (item) {
        const tag = item[1] ? "ol" : "ul";
        const listItem = (text) => {
          const task = text.match(_PREVIEW_TASK);
          const check = task ? `<input type="checkbox" disabled${task[1] === " " ? "" : " checked"}>` : "";
          return `<li>${check}${_renderPreviewInline(task ? text.slice(task[0].length) : text)}</li>`;
        };
        const items = [listItem(line.slice(item[0].length))];
        while (i < lines.length && !rule.test(lines[i])) {
          const next = lines[i].match(list);
          if (!next || Boolean(next[1]) !== Boolean(item[1])) break;
          items.push(listItem(lines[i++].slice(next[0].length)));
        }
        blocks.push(`<${tag}>${items.join("")}</${tag}>`);
      } else {
        const table = tableAt(i - 1);
        if (table) {
          const { cols, headers } = table;
          const cells = (row, tag) => `<tr>${cols.map((col, k) => {
            const align = col.endsWith(":") ? (col.startsWith(":") ? "center" : "right") : (col.startsWith(":") ? "left" : "");
            return `<${tag}${align ? ` align="${align}"` : ""}>${_renderPreviewInline(row[k] || "")}</${tag}>`;
          }).join("")}</tr>`;
          const rows = [];
          i++;
          while (i < lines.length && !fences[i].isOpening && !heading.test(lines[i]) && !quote.test(lines[i])
            && !list.test(lines[i]) && hasPipe(lines[i])) rows.push(cells(splitRow(lines[i++]), "td"));
          blocks.push(`<table><thead>${cells(headers, "th")}</thead><tbody>${rows.join("")}</tbody></table>`);
        } else {
          const paragraph = [line];
          while (i < lines.length && lines[i].trim() && !startsBlock(i)) paragraph.push(lines[i++]);
          blocks.push(`<p>${paragraph.map((text) => _renderPreviewInline(text)).join("<br>")}</p>`);
        }
      }
    }
    return blocks.join("\n");
  }

  const _ALERT_BLOCK_TAGS = new Set([
    "P", "DIV", "UL", "OL", "BLOCKQUOTE", "PRE", "TABLE", "DETAILS", "HR",
    "H1", "H2", "H3", "H4", "H5", "H6",
  ]);

  function transformMarkdownAlertsInRoot(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const firstSignificantChild = (el) => {
      let cur = el?.firstChild || null;
      while (cur && cur.nodeType === 3 && !String(cur.nodeValue || "").trim()) {
        cur = cur.nextSibling;
      }
      return cur;
    };
    const isEmptyContainer = (el) => {
      if (!el) return true;
      for (const ch of Array.from(el.childNodes || [])) {
        if (ch.nodeType === 1) return false;
        if (ch.nodeType === 3 && String(ch.nodeValue || "").trim()) return false;
      }
      return true;
    };

    const blockquotes = Array.from(rootEl.querySelectorAll("blockquote")).reverse();
    for (const bq of blockquotes) {
      if (!bq || bq.classList?.contains("markdown-alert")) continue;
      if (typeof bq.closest === "function" && bq.closest("pre, code")) continue;
      const firstBlock = firstSignificantChild(bq);
      if (!firstBlock) continue;
      const isParagraphLead = firstBlock.nodeType === 1 && firstBlock.tagName === "P";
      const leadNode = isParagraphLead ? firstSignificantChild(firstBlock) : firstBlock;
      if (!leadNode) continue;

      let textNode = null;
      let wrapInline = null;
      if (leadNode.nodeType === 3) {
        textNode = leadNode;
      } else if (
        leadNode.nodeType === 1 &&
        (leadNode.tagName === "STRONG" || leadNode.tagName === "B") &&
        leadNode.firstChild?.nodeType === 3
      ) {
        wrapInline = leadNode;
        textNode = leadNode.firstChild;
      } else {
        continue;
      }

      const rawLead = String(textNode.nodeValue || "");
      const trimmedLead = rawLead.replace(/^[ \t\r\n]+/, "");
      const marker = trimmedLead.match(_MARKDOWN_ALERT_RE);
      if (!marker) continue;

      const rawType = marker[1].toLowerCase();
      const typeUpper = rawType.toUpperCase();
      const foldSign = marker[2] || "";
      const afterMarker = trimmedLead.slice(marker[0].length);
      const titleNodes = [];
      let stopCollecting = false;

      const nlIdx = afterMarker.indexOf("\n");
      if (nlIdx >= 0) {
        const beforeNl = afterMarker.slice(0, nlIdx).trim();
        const afterNl = afterMarker.slice(nlIdx + 1);
        if (beforeNl) {
          if (wrapInline) {
            const wCopy = document.createElement(wrapInline.tagName.toLowerCase());
            wCopy.appendChild(document.createTextNode(beforeNl));
            titleNodes.push(wCopy);
          } else {
            titleNodes.push(document.createTextNode(beforeNl));
          }
        }
        textNode.nodeValue = afterNl;
        if (!afterNl) textNode.remove();
        if (wrapInline && isEmptyContainer(wrapInline)) wrapInline.remove();
        stopCollecting = true;
      } else {
        textNode.nodeValue = afterMarker;
        let cursor = leadNode.nextSibling;
        if (wrapInline) {
          if (!afterMarker) textNode.remove();
          if (isEmptyContainer(wrapInline)) {
            wrapInline.remove();
          } else {
            titleNodes.push(wrapInline);
          }
        } else if (afterMarker) {
          titleNodes.push(textNode);
        } else {
          textNode.remove();
        }
        while (!stopCollecting && cursor) {
          const cur = cursor;
          cursor = cur.nextSibling;
          if (cur.nodeType === 1 && cur.tagName === "BR") {
            cur.remove();
            break;
          }
          if (cur.nodeType === 1 && _ALERT_BLOCK_TAGS.has(cur.tagName)) {
            break;
          }
          if (cur.nodeType === 3) {
            const val = String(cur.nodeValue || "");
            const idx = val.indexOf("\n");
            if (idx >= 0) {
              const before = val.slice(0, idx);
              const after = val.slice(idx + 1);
              if (before) titleNodes.push(document.createTextNode(before));
              cur.nodeValue = after;
              if (!after) cur.remove();
              break;
            }
          }
          titleNodes.push(cur);
        }
      }

      while (titleNodes.length > 0 && titleNodes[0].nodeType === 3) {
        const v = String(titleNodes[0].nodeValue || "").replace(/^[ \t]+/, "");
        if (!v) {
          titleNodes[0].remove();
          titleNodes.shift();
        } else {
          titleNodes[0].nodeValue = v;
          break;
        }
      }
      while (titleNodes.length > 0 && titleNodes[titleNodes.length - 1].nodeType === 3) {
        const last = titleNodes[titleNodes.length - 1];
        const v = String(last.nodeValue || "").replace(/[ \t]+$/, "");
        if (!v) {
          last.remove();
          titleNodes.pop();
        } else {
          last.nodeValue = v;
          break;
        }
      }

      const wrapper = document.createElement(foldSign ? "details" : "div");
      if (foldSign === "+") wrapper.setAttribute("open", "");
      wrapper.className = `markdown-alert markdown-alert-${rawType}`;
      const titleEl = document.createElement(foldSign ? "summary" : "p");
      titleEl.className = "markdown-alert-title";
      if (titleNodes.length > 0) {
        for (const tn of titleNodes) titleEl.appendChild(tn);
      } else {
        titleEl.textContent = typeUpper;
      }

      if (isParagraphLead) {
        let leadTrash = firstBlock.firstChild;
        while (leadTrash && ((leadTrash.nodeType === 1 && leadTrash.tagName === "BR") || (leadTrash.nodeType === 3 && !String(leadTrash.nodeValue || "").trim()))) {
          const next = leadTrash.nextSibling;
          leadTrash.remove();
          leadTrash = next;
        }
        if (isEmptyContainer(firstBlock)) firstBlock.remove();
      } else {
        let leadTrash = bq.firstChild;
        while (leadTrash && ((leadTrash.nodeType === 1 && leadTrash.tagName === "BR") || (leadTrash.nodeType === 3 && !String(leadTrash.nodeValue || "").trim()))) {
          const next = leadTrash.nextSibling;
          leadTrash.remove();
          leadTrash = next;
        }
      }

      wrapper.appendChild(titleEl);
      while (bq.firstChild) wrapper.appendChild(bq.firstChild);
      bq.replaceWith(wrapper);
    }

    for (const li of Array.from(rootEl.querySelectorAll("li"))) {
      if (!li) continue;
      if (typeof li.closest === "function" && li.closest("pre, code")) continue;
      if (typeof li.querySelector === "function" && li.querySelector('input[type="checkbox"]')) continue;
      const first = firstSignificantChild(li);
      const text = first?.nodeType === 1 && first.tagName === "P" ? firstSignificantChild(first) : first;
      if (text?.nodeType !== 3) continue;
      const rawVal = String(text.nodeValue || "");
      const task = rawVal.match(_PREVIEW_TASK);
      if (!task) continue;
      text.nodeValue = rawVal.slice(task[0].length);
      const check = document.createElement("input");
      check.type = "checkbox";
      check.disabled = true;
      check.setAttribute("type", "checkbox");
      check.setAttribute("disabled", "");
      if (task[1] !== " ") check.setAttribute("checked", "");
      text.parentNode.insertBefore(check, text);
    }
  }

  function _postProcessRenderedPreviewHtml(rawHtml) {
    const tpl = document.createElement("template");
    tpl.innerHTML = rawHtml;
    transformMarkdownAlertsInRoot(tpl.content);
    return tpl.innerHTML;
  }

  function _renderPreviewBlocks(lines, renderCore, depth = 0) {
    if (depth >= 24) return renderCore(lines);
    const fences = _previewFenceInfo(lines);
    const protectedLine = (i) => fences[i].inFence || fences[i].isFenceEdge;
    const details = new Map();
    const stack = [];
    const colonDetails = new Map();
    const colonStack = [];
    // 只识别折叠结构；不将原始标签/属性交给 HTML 解析器。
    const attrs = `((?:[^<>"']|"[^"]*"|'[^']*')*)`;
    const detailsOpen = new RegExp(String.raw`^\s*<details(?=\s|>)${attrs}>(.*)$`, "i");
    const summary = new RegExp(String.raw`^\s*<summary(?=\s|>)${attrs}>([\s\S]*?)</summary\s*>`, "i");
    const colonDetailsOpen = /^\s*:::\s*details(?:\s+(.*))?$/i;
    const tabsOpen = /^\s*(:{3,4})\s*tabs\s*$/i;
    const colonClose = /^\s*(:{3,4})\s*$/;
    for (let i = 0; i < lines.length; i++) {
      if (protectedLine(i)) continue;
      const line = lines[i];
      const opening = line.match(detailsOpen);
      if (opening) {
        const [, attributes, rest] = opening;
        const inline = rest.match(/^(.*?)<\/details\s*>\s*$/i);
        const attrNames = attributes.matchAll(/\s+([^\s=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s]+))?/g);
        const open = Array.from(attrNames).some((attr) => attr[1].toLowerCase() === "open");
        if (inline) details.set(i, { end: i, open, rest: inline[1] });
        else stack.push({ start: i, open, rest });
      } else if (/^\s*<\/details\s*>\s*$/i.test(line) && stack.length) {
        const { start, open, rest } = stack.pop();
        details.set(start, { end: i, open, rest });
      } else {
        const tabsHit = line.match(tabsOpen);
        if (tabsHit) {
          colonStack.push({ kind: "tabs", cols: tabsHit[1].length });
          continue;
        }
        const colonDetailHit = line.match(colonDetailsOpen);
        if (colonDetailHit) {
          colonStack.push({ kind: "details", start: i, title: (colonDetailHit[1] || "").trim() });
          continue;
        }
        const closeHit = colonStack.length ? line.match(colonClose) : null;
        if (closeHit) {
          const top = colonStack[colonStack.length - 1];
          if (top.kind === "tabs" && closeHit[1].length >= top.cols) {
            colonStack.pop();
          } else if (top.kind === "details" && closeHit[1].length === 3) {
            colonStack.pop();
            colonDetails.set(top.start, { end: i, title: top.title });
          }
        }
      }
    }

    const tabsItem = /^\s*(?::{3}\s*tab-item|===)\s+(\S.*?)\s*$/i;
    const chunks = [];
    let start = 0;
    const flush = (end) => { if (start < end) chunks.push(renderCore(lines.slice(start, end))); };
    for (let i = 0; i < lines.length; i++) {
      if (protectedLine(i)) continue;
      const fold = details.get(i);
      if (fold) {
        const body = [fold.rest, ...(fold.end === i ? [] : lines.slice(i + 1, fold.end))].join("\n");
        const title = body.match(summary);
        const label = title ? _renderPreviewInline(title[2].trim()) : "点击展开";
        const content = (title ? body.slice(title[0].length) : body).split("\n");
        flush(i);
        chunks.push(`<details${fold.open ? " open" : ""}><summary>${label}</summary>${_renderPreviewBlocks(content, renderCore, depth + 1)}</details>`);
        i = fold.end;
        start = i + 1;
        continue;
      }
      const colonFold = colonDetails.get(i);
      if (colonFold) {
        const label = colonFold.title ? _renderPreviewInline(colonFold.title) : "点击展开";
        const content = lines.slice(i + 1, colonFold.end);
        flush(i);
        chunks.push(`<details><summary>${label}</summary>${_renderPreviewBlocks(content, renderCore, depth + 1)}</details>`);
        i = colonFold.end;
        start = i + 1;
        continue;
      }
      const tabs = lines[i].match(tabsOpen);
      if (!tabs) continue;
      const cols = tabs[1].length;
      const items = [];
      let item = null;
      let closed = false;
      let j = i + 1;
      for (; j < lines.length; j++) {
        if (protectedLine(j)) continue;
        if (details.has(j)) { j = details.get(j).end; continue; }
        if (colonDetails.has(j)) { j = colonDetails.get(j).end; continue; }
        const line = lines[j];
        if (tabsOpen.test(line)) break;
        const next = line.match(tabsItem);
        const close = /^\s*:{3,4}\s*$/.test(line) ? line.trim().length : 0;
        if (next || close) {
          if (item) items.push({ ...item, end: j });
          item = next ? { title: next[1], start: j + 1 } : null;
          if (close >= cols) { closed = true; break; }
        }
      }
      if (!closed || !items.length) continue;
      flush(i);
      const rendered = items.map((tab) => `<div class="nsk-magic-tab-title">${escHtml(tab.title)}</div><div class="nsk-magic-tab-body">${_renderPreviewBlocks(lines.slice(tab.start, tab.end), renderCore, depth + 1)}</div>`);
      chunks.push(`<div class="nsk-magic-tabs">${rendered.join("")}</div>`);
      i = j;
      start = i + 1;
    }
    flush(lines.length);
    return chunks.join("\n");
  }

  function renderSimpleMarkdown(md, opts = {}) {
    if (!md) return "";
    const lines = String(md).replace(/\r\n?/g, "\n").split("\n");
    const renderCore = (chunk) => {
      try {
        const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
        const mdCtor = pageWin.markdownit || window.markdownit;
        if (typeof mdCtor === "function") {
          if (!_nscMdParser) {
            _nscMdParser = mdCtor({ html: false, linkify: true, breaks: true });
            if (typeof _nscMdParser.enable === "function") {
              try { _nscMdParser.enable(["table", "strikethrough"]); } catch (_) {}
            }
          }
          return _postProcessRenderedPreviewHtml(_nscMdParser.render(chunk.join("\n")));
        }
      } catch (_) {}
      return _renderFallbackMarkdown(chunk);
    };
    const rendered = _renderPreviewBlocks(lines, renderCore);
    if (opts && opts.allowVideo === true) {
      return typeof sanitizePostHtml === "function" ? sanitizePostHtml(rendered) : escHtml(rendered);
    }
    return typeof sanitizeSignatureHtml === "function" ? sanitizeSignatureHtml(rendered) : escHtml(rendered);
  }

  const BUILTIN_THEME_IDS = new Set(["light", "dusk", "dark"]);

  function sanitizePluginCss(cssText) {
    let s = String(cssText || "").replace(_CTRL_CHARS_RE, "");
    // 1. 迭代剥除 CSS 注释与 CSS 转义（含十六进制 \hh 与非十六进制单字符转义 \i/\r 等），防止拆分绕过
    let prev = "";
    let guardSteps = 0;
    while (s !== prev && guardSteps < 64) {
      prev = s;
      guardSteps++;
      s = s.replace(/\/\*[\s\S]*?\*\//g, "");
      s = s.replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => {
        const cp = parseInt(hex, 16);
        if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return "";
        try { return String.fromCodePoint(cp); } catch (_) { return ""; }
      });
      s = s.replace(/\\([^0-9a-fA-F\r\n])/g, "$1");
    }
    s = s.replace(/\/\*|\*\//g, "").replace(/\\/g, "");
    // 2. 拦截危险指令与外部侧信道资源加载（含未闭合 EOF url(、src(、@font-face、image()、cross-fade() 与厂商前缀 image-set）
    const safeDataUrls = [];
    s = s
      .replace(/@(?:import|charset|namespace)\b[^;]*(?:;|$)/gi, "/* blocked-at-rule */")
      .replace(/@font-face\b[^{;]*(?:\{[^}]*\}|;|$)/gi, "/* blocked-at-rule */")
      .replace(/@font-face\b/gi, "/* blocked-at-rule */")
      .replace(/url\s*\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/gi, (_, __, qUrl, uUrl) => {
        const inner = String(qUrl !== undefined ? qUrl : uUrl || "").trim();
        if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(inner)) {
          const idx = safeDataUrls.push(`url("${inner}")`) - 1;
          return `__NSC_SAFE_DATA_URL_${idx}__`;
        }
        return "/* blocked-url */none";
      })
      .replace(/url\s*\(/gi, "/* blocked-url */(")
      .replace(/\bsrc\s*\(/gi, "/* blocked-url */(")
      .replace(/expression\s*\(/gi, "/* blocked */(")
      .replace(/(?:behavior|-moz-binding|\bsrc)\s*:/gi, "/* blocked */:")
      .replace(/(?:javascript|vbscript)\s*:/gi, "blocked:")
      .replace(/(?:-[a-z]+-)?image-set\s*\([^)]*\)/gi, "none")
      .replace(/(?:-[a-z]+-)?image-set\s*\(/gi, "/* blocked */(")
      .replace(/\bimage\s*\([^)]*\)/gi, "none")
      .replace(/\bimage\s*\(/gi, "/* blocked */(")
      .replace(/\bcross-fade\s*\(/gi, "/* blocked */(");
    if (safeDataUrls.length > 0) {
      s = s.replace(/__NSC_SAFE_DATA_URL_(\d+)__/g, (_, i) => safeDataUrls[Number(i)] || "none");
    }
    return s;
  }

  var ALLOWED_VIDEO_IFRAME_HOSTS = [
    "player.bilibili.com",
    "www.bilibili.com",
    "www.youtube.com",
    "youtube.com",
    "www.youtube-nocookie.com",
    "youtube-nocookie.com",
    "player.vimeo.com",
    "v.qq.com",
    "open.iqiyi.com",
    "player.youku.com",
    "www.dailymotion.com",
    "player.twitch.tv",
  ];

  const _VIDEO_IFRAME_PATH_PREFIXES = {
    "player.bilibili.com": ["/player.html", "/"],
    "www.bilibili.com": ["/blackboard/", "/player/", "/embed/"],
    "www.youtube.com": ["/embed/"],
    "youtube.com": ["/embed/"],
    "www.youtube-nocookie.com": ["/embed/"],
    "youtube-nocookie.com": ["/embed/"],
    "player.vimeo.com": ["/video/"],
    "v.qq.com": ["/txp/iframe/", "/iframe/"],
    "open.iqiyi.com": ["/developer/player_js/", "/player"],
    "player.youku.com": ["/embed/"],
    "www.dailymotion.com": ["/embed/"],
    "player.twitch.tv": ["/"],
  };

  function resolveSafeVideoIframeUrl(rawSrc) {
    let cleaned = String(rawSrc || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!cleaned) return "";
    if (cleaned.startsWith("//")) cleaned = `https:${cleaned}`;
    else if (/^http:\/\//i.test(cleaned)) cleaned = `https://${cleaned.slice(7)}`;
    const safe = safeUrl(cleaned, false);
    if (!safe) return "";
    try {
      const parsed = new URL(safe);
      if (parsed.protocol !== "https:") return "";
      const host = parsed.hostname.toLowerCase();
      if (!host) return "";
      if (!ALLOWED_VIDEO_IFRAME_HOSTS.includes(host)) return "";
      const prefixes = Object.prototype.hasOwnProperty.call(_VIDEO_IFRAME_PATH_PREFIXES, host)
        ? _VIDEO_IFRAME_PATH_PREFIXES[host]
        : null;
      if (prefixes && !prefixes.some((p) => parsed.pathname.startsWith(p))) return "";
      return parsed.toString();
    } catch (_) {
      return "";
    }
  }

  const _SAFE_SVG_TAGS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
  const _SAFE_SVG_ATTRS = new Set([
    "viewbox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", "transform",
    "opacity", "fill-rule", "clip-rule",
  ]);
  const _SVG_ATTR_CANON = {
    viewbox: "viewBox",
    "stroke-width": "stroke-width",
    "stroke-linecap": "stroke-linecap",
    "stroke-linejoin": "stroke-linejoin",
    "fill-rule": "fill-rule",
    "clip-rule": "clip-rule",
  };

  function isSafeSvgAttrVal(val) {
    const v = String(val || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!v || v.length > 2048) return false;
    if (/(?:url\s*\(|javascript\s*:|vbscript\s*:|data\s*:|expression\s*\(|[<>])/i.test(v)) return false;
    return true;
  }

  function sanitizeNavIconHtml(rawIcon) {
    if (typeof rawIcon !== "string") return "";
    const s = rawIcon.replace(_SVG_CTRL_CHARS_RE, "").trim();
    if (!s || s.length > 16384 || !s.startsWith("<")) return "";

    if (typeof DOMParser === "function") {
      try {
        const doc = new DOMParser().parseFromString(s, "image/svg+xml");
        if (!doc || doc.querySelector("parsererror")) return "";
        const root = doc.documentElement;
        if (!root || String(root.tagName || "").toLowerCase() !== "svg") return "";
        const serializeSvgNode = (node) => {
          if (!node || node.nodeType !== 1) return "";
          const tag = String(node.localName || node.tagName || "").toLowerCase();
          if (!_SAFE_SVG_TAGS.has(tag)) return null;
          const attrs = [];
          for (const attr of Array.from(node.attributes || [])) {
            const lname = String(attr.localName || attr.name || "").toLowerCase();
            if (!_SAFE_SVG_ATTRS.has(lname)) continue;
            if (!isSafeSvgAttrVal(attr.value)) continue;
            const outName = _SVG_ATTR_CANON[lname] || lname;
            attrs.push(`${outName}="${escHtml(String(attr.value).trim())}"`);
          }
          const childParts = [];
          for (const ch of Array.from(node.childNodes || [])) {
            if (ch.nodeType === 1) {
              const serialized = serializeSvgNode(ch);
              if (serialized === null) return null;
              childParts.push(serialized);
            }
          }
          return `<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>${childParts.join("")}</${tag}>`;
        };
        const out = serializeSvgNode(root);
        return out || "";
      } catch (_) {
        return "";
      }
    }

    // 纯词法白名单回退解析器（供无 DOMParser 环境使用）：无黑名单正则绕过
    let idx = 0;
    const len = s.length;
    const stack = [];
    const tokens = [];
    let rootClosed = false;
    while (idx < len) {
      const ch = s[idx];
      if (ch !== "<") {
        const nextLt = s.indexOf("<", idx);
        const textSlice = nextLt === -1 ? s.slice(idx) : s.slice(idx, nextLt);
        if (stack.length === 0 && textSlice.trim() !== "") return "";
        idx = nextLt === -1 ? len : nextLt;
        continue;
      }
      if (rootClosed) return "";
      if (s.startsWith("<!--", idx) || s.startsWith("<!", idx) || s.startsWith("<?", idx)) return "";
      idx += 1;
      const isClose = s[idx] === "/";
      if (isClose) idx += 1;
      const nameStart = idx;
      while (idx < len && /[a-zA-Z0-9_-]/.test(s[idx])) idx += 1;
      const tag = s.slice(nameStart, idx).toLowerCase();
      if (!tag || !_SAFE_SVG_TAGS.has(tag)) return "";
      if (isClose) {
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        if (s[idx] !== ">") return "";
        idx += 1;
        if (stack.pop() !== tag) return "";
        tokens.push(`</${tag}>`);
        if (stack.length === 0) rootClosed = true;
        continue;
      }
      if (stack.length === 0 && tag !== "svg") return "";
      const attrs = [];
      let selfClose = false;
      while (idx < len) {
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        if (s[idx] === "/" && s[idx + 1] === ">") {
          selfClose = true;
          idx += 2;
          break;
        }
        if (s[idx] === ">") {
          idx += 1;
          break;
        }
        const aStart = idx;
        while (idx < len && /[a-zA-Z0-9:_-]/.test(s[idx])) idx += 1;
        const aName = s.slice(aStart, idx).toLowerCase();
        if (!aName) return "";
        while (idx < len && /\s/.test(s[idx])) idx += 1;
        let aVal = "";
        if (s[idx] === "=") {
          idx += 1;
          while (idx < len && /\s/.test(s[idx])) idx += 1;
          const q = s[idx];
          if (q === '"' || q === "'") {
            idx += 1;
            const vStart = idx;
            const qEnd = s.indexOf(q, idx);
            if (qEnd === -1) return "";
            aVal = s.slice(vStart, qEnd);
            idx = qEnd + 1;
          } else {
            const vStart = idx;
            while (idx < len && !/[\s>]/.test(s[idx])) idx += 1;
            aVal = s.slice(vStart, idx);
          }
        }
        if (_SAFE_SVG_ATTRS.has(aName) && !/&\w+;/.test(aVal) && isSafeSvgAttrVal(aVal)) {
          const outName = _SVG_ATTR_CANON[aName] || aName;
          attrs.push(`${outName}="${escHtml(aVal.trim())}"`);
        }
      }
      if (stack.length === 0 && !attrs.some((a) => /^viewBox=/i.test(a))) {
        attrs.unshift(`viewBox="0 0 24 24"`);
      }
      if (selfClose) {
        tokens.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}></${tag}>`);
        if (stack.length === 0) rootClosed = true;
      } else {
        stack.push(tag);
        tokens.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}>`);
      }
    }
    return rootClosed && stack.length === 0 ? tokens.join("") : "";
  }

  function sanitizeThemeTokens(rawTokens) {
    const out = {};
    if (!rawTokens || typeof rawTokens !== "object") return out;
    const safeColorRe = /^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+|1\.0+))?\s*\))$/;
    for (const [k, v] of Object.entries(rawTokens)) {
      const key = String(k || "").trim();
      const val = String(v || "").trim();
      if (/^--[a-z0-9-]+$/i.test(key) && safeColorRe.test(val)) {
        out[key] = val;
      }
    }
    return out;
  }

  function detectThirdPartyEnv() {
    const items = [];
    if (document.getElementById("hanabi-toggle-btn") || document.getElementById("hanabi-emoji-panel") || document.getElementById("hanabi-custom-styles")) {
      items.push({
        id: "hanabi",
        name: "花火表情面板",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "支持向回复框协同输入，正文引用与编辑还原自动剔除注入节点",
        techHint: "检测到 #hanabi-toggle-btn / #hanabi-emoji-panel",
      });
    }
    if (document.querySelector('[id*="ns-pro"], [class*="ns-pro"], [id*="nodeseek-pro"], [id*="nodeseek-plus"], [data-ns-pro]')) {
      items.push({
        id: "ns-pro",
        name: "NodeSeek Pro / 社区增强脚本",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "工作台隔离容器与原站节点独立渲染，互不抢占样式与事件",
        techHint: "检测到 ns-pro / nodeseek-pro 特征节点",
      });
    }
    const maxIsenNodes = Array.from(document.querySelectorAll(
      '.callout-inserter-wrapper, [title*="Max-iSen"], [id*="max-isen"], [class*="max-isen"], script[src*="max-isen"], style[id*="max-isen"]'
    )).filter((el) => !el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop"));
    if (maxIsenNodes.length > 0) {
      items.push({
        id: "max-isen",
        name: "Nodeseek Max-iSen",
        kind: "油猴脚本",
        status: "已兼容",
        detail: "已隔离工具栏 Callout 按钮布局与下拉菜单层级，防止工具栏换行溢出",
        techHint: `检测到 ${maxIsenNodes.length} 个 Max-iSen 特征节点`,
      });
    }
    const niConflictNodes = Array.from(document.querySelectorAll(
      '[id*="nodeimage"]:not([id^="nsc-"]), [class*="nodeimage"]:not([class*="nsc-"]), [data-nodeimage], script[src*="nodeimage"], style[id*="nodeimage"]'
    )).filter((el) => !el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop"));
    const hasNiConflictBtn = Array.from(document.querySelectorAll(
      '.mde-toolbar button, .mde-toolbar .toolbar-item, .editor-toolbar button, #nsk-frame button, #nsk-frame a'
    )).some((el) => {
      if (el.closest("#nsc-app-shell, #nsc-ni-backdrop, #nsc-newpost-backdrop, #nsc-base-backdrop, #nsc-hub-backdrop")) return false;
      const cls = typeof el.className === "string" ? el.className : "";
      if (cls.includes("nsc-") || (el.id && el.id.startsWith("nsc-"))) return false;
      const sig = `${el.id || ""} ${cls} ${el.getAttribute("title") || ""} ${el.getAttribute("aria-label") || ""} ${el.textContent || ""}`.toLowerCase();
      return sig.includes("nodeimage");
    });
    if (niConflictNodes.length > 0 || hasNiConflictBtn) {
      const builtInNiOn = typeof isPluginEnabled === "function" ? isPluginEnabled("feature:nodeimage") : true;
      items.push({
        id: "external-nodeimage",
        name: "外部 NodeImage 图床脚本",
        kind: "油猴脚本",
        status: builtInNiOn ? "已对齐/建议二选一" : "已让位",
        detail: builtInNiOn
          ? "已对工具栏「图床已就绪」控件进行单行对齐保护；如无需重复上传，可在「插件开关」关闭内置 NodeImage 图床。"
          : "已关闭内置 NodeImage 粘贴/拖拽传图，完全让位给外部图床脚本处理。",
        techHint: niConflictNodes.length > 0
          ? `检测到 ${niConflictNodes.length} 个外部 nodeimage 特征节点`
          : "检测到外部编辑器工具栏 nodeimage 按钮",
      });
    }
    const userCss = Array.from(document.querySelectorAll('link[rel="stylesheet"][href*="/userstyle/"]'));
    if (userCss.length > 0) {
      items.push({
        id: "userstyle",
        name: "论坛自定义样式",
        kind: "站内扩展",
        status: "已协同",
        detail: "原版页面继续生效，群聊工作台保持独立外观",
        techHint: `已加载 ${userCss.length} 个 /userstyle/ 样式表`,
      });
    }
    if (document.querySelector("read-frog, [data-read-frog-select-all-protected]")) {
      items.push({
        id: "read-frog",
        name: "陪读蛙翻译插件",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已屏蔽翻译浮层对列表刷新与引用抓取的干扰",
        techHint: "已过滤 <read-frog> 浮层与辅助样式表",
      });
    }
    if (document.querySelector('immersive-translate-root, [class*="immersive-translate"], [data-immersive-translate-walked]')) {
      items.push({
        id: "immersive-translate",
        name: "沉浸式翻译",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已排除翻译标签节点，确保回复引用与 Markdown 还原纯净",
        techHint: "检测到 immersive-translate 节点",
      });
    }
    if (document.querySelector("[wxt-shadow-root-document-styles], [data-wxt-shadow-root], plasmo-csui, [id^='crx-']")) {
      items.push({
        id: "browser-ext",
        name: "Shadow DOM 浏览器扩展",
        kind: "浏览扩展",
        status: "已隔离",
        detail: "已忽略 Shadow DOM 挂载与 DOM 变更，避免重复触发重绘",
        techHint: "检测到 WXT / Plasmo / Shadow DOM 扩展容器",
      });
    }
    // 万金油自动扫描：识别未知自定义 Web Components（含连字符标签）与 body 外部浮层
    const unknownCustomTags = new Set();
    try {
      for (const el of document.querySelectorAll("body > *")) {
        if (!el || !el.tagName) continue;
        const tag = el.tagName.toLowerCase();
        const id = el.id || "";
        if (id.startsWith("nsc-") || id.startsWith("nsk-") || id === "fast-nav-button-group") continue;
        if (tag === "read-frog" || tag === "immersive-translate-root" || tag === "plasmo-csui") continue;
        if (tag.includes("-") || el.shadowRoot) {
          unknownCustomTags.add(`<${tag}>`);
        }
      }
    } catch (_) {}
    if (unknownCustomTags.size > 0) {
      const tagList = Array.from(unknownCustomTags);
      items.push({
        id: "generic-custom-elements",
        name: `通用外部扩展组件 (${tagList.length})`,
        kind: "万金油适配",
        status: "已隔离",
        detail: `已自动对 ${tagList.slice(0, 4).join("、")}${tagList.length > 4 ? " 等" : ""} 启用 DOM 变更忽略与层级保护`,
        techHint: tagList.join(", "),
      });
    }
    const extScripts = Array.from(document.querySelectorAll('script[src^="http"]'))
      .map((s) => s.getAttribute("src") || "")
      .filter((src) => (
        src &&
        !src.includes("nodeseek.com") &&
        !src.includes("stat.nodeseek.org") &&
        !src.includes("cloudflareinsights.com") &&
        !src.includes("fog.22112211.xyz")
      ));
    if (extScripts.length > 0) {
      const hosts = Array.from(new Set(extScripts.map((u) => { try { return new URL(u).hostname; } catch (_) { return u; } })));
      items.push({
        id: "ext-scripts",
        name: `外部功能脚本 (${hosts.length})`,
        kind: "外部脚本",
        status: "已兼容",
        detail: hosts.join(" · "),
        techHint: extScripts.join("\n"),
      });
    }
    return items;
  }

  function decodeCfEmailHex(hexStr) {
    const s = String(hexStr || "").trim().replace(/[^0-9a-fA-F]/g, "");
    if (s.length < 4 || s.length % 2 !== 0) return "";
    try {
      const key = parseInt(s.slice(0, 2), 16);
      if (Number.isNaN(key)) return "";
      const bytes = [];
      for (let i = 2; i < s.length; i += 2) {
        const b = parseInt(s.slice(i, i + 2), 16);
        if (Number.isNaN(b)) return "";
        bytes.push(b ^ key);
      }
      return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
    } catch (_) {
      return "";
    }
  }

  const _STRICT_EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

  function isSafeMailtoAddress(rawEmail) {
    const clean = String(rawEmail || "").replace(_CTRL_CHARS_RE, "").trim();
    if (!clean || clean.includes("?") || clean.includes("&") || clean.includes("/") || clean.includes("\\")) return false;
    return _STRICT_EMAIL_RE.test(clean);
  }

  function decodeCfEmailsInRoot(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    const nodes = rootEl.querySelectorAll('[data-cfemail], .__cf_email__, a[href*="/cdn-cgi/l/email-protection"]');
    for (const el of Array.from(nodes)) {
      let hex = el.getAttribute("data-cfemail") || "";
      if (!hex) {
        const href = el.getAttribute("href") || "";
        const hm = href.match(/\/cdn-cgi\/l\/email-protection#([0-9a-fA-F]+)/i);
        if (hm) hex = hm[1];
      }
      if (!hex) continue;
      const decoded = decodeCfEmailHex(hex);
      if (!decoded) continue;
      const safeEmail = decoded.trim();
      if (!isSafeMailtoAddress(safeEmail)) continue;
      if (el.tagName === "A") {
        el.textContent = safeEmail;
        el.classList.remove("__cf_email__");
        el.classList.add("nsc-decoded-email");
        el.removeAttribute("data-cfemail");
        el.setAttribute("href", `mailto:${safeEmail}`);
        el.removeAttribute("target");
        el.title = `邮箱：${safeEmail}`;
      } else {
        const txt = document.createTextNode(safeEmail);
        el.replaceWith(txt);
      }
    }
  }

  function stripThirdPartyArtifacts(rootEl) {
    if (!rootEl) return;
    decodeCfEmailsInRoot(rootEl);
    rootEl.querySelectorAll(
      '[id^="hanabi-"], [class*="hanabi-"], [id^="ns-pro-"], [class*="ns-pro-"], read-frog, immersive-translate-root, [class*="immersive-translate"], [data-immersive-translate-walked], [data-wxt-shadow-root], plasmo-csui, [id^="crx-"], .nsc-hover-bar, .nsc-copy-code-btn'
    ).forEach((n) => n.remove());
    for (const el of Array.from(rootEl.querySelectorAll("*"))) {
      if (el.shadowRoot) el.remove();
    }
  }

  const JUMP_WHITELIST_EXACT = new Set([
    "github.com",
    "raw.githubusercontent.com",
    "gist.github.com",
    "gitlab.com",
    "www.docker.com",
    "hub.docker.com",
    "developer.mozilla.org",
    "stackoverflow.com",
    "t.me",
    "www.bilibili.com",
    "bilibili.com",
    "www.youtube.com",
    "youtube.com",
    "youtu.be",
    "twitter.com",
    "x.com",
    "www.facebook.com",
    "wikipedia.org",
    "en.wikipedia.org",
    "zh.wikipedia.org",
    "www.google.com",
    "nodeseek.com",
    "www.nodeseek.com",
    "nodehatch.com",
    "www.nodehatch.com",
    "namatra.de",
    "deepflood.com",
    "www.deepflood.com",
    "nodequality.com",
    "www.nodequality.com",
  ]);
  const JUMP_WHITELIST_DOMAIN_SUFFIXES = [
    "nodeseek.com",
    "deepflood.com",
    "bilibili.com",
    "wikipedia.org",
    "mozilla.org",
  ];

  const _JUMP_DENIED_REDIRECTOR_RE = /^\/(?:jump|url|redirect)(?:\/|$)/i;

  function _isNodeSeekJumpUrl(parsed) {
    if (!parsed) return false;
    const host = parsed.hostname.toLowerCase();
    if (host !== "www.nodeseek.com" && host !== "nodeseek.com") return false;
    const normPath = String(parsed.pathname || "").replace(/\/{2,}/g, "/").toLowerCase();
    return normPath === "/jump" || normPath === "/jump/";
  }

  function isJumpWhitelisted(targetUrl) {
    try {
      const u = new URL(targetUrl);
      if (u.protocol !== "https:") return false;
      const normPath = String(u.pathname || "").replace(/\/{2,}/g, "/");
      if (_JUMP_DENIED_REDIRECTOR_RE.test(normPath)) return false;
      const host = u.hostname.toLowerCase();
      if (JUMP_WHITELIST_EXACT.has(host)) return true;
      return JUMP_WHITELIST_DOMAIN_SUFFIXES.some((d) => host === d || host.endsWith(`.${d}`));
    } catch (_) {
      return false;
    }
  }

  function parseJumpTargetUrl(rawHref) {
    if (!rawHref) return null;
    try {
      const baseOrigin = typeof location !== "undefined" && location?.origin && location.origin !== "null"
        ? location.origin
        : "https://www.nodeseek.com";
      let cur = new URL(rawHref, baseOrigin);
      if (!_isNodeSeekJumpUrl(cur)) return null;
      let targetParsed = null;
      for (let depth = 0; depth < 3; depth++) {
        let to = cur.searchParams.get("to") || "";
        if (!to) {
          if (depth === 0) return null;
          break;
        }
        if (/^https?%3A/i.test(to)) {
          try { to = decodeURIComponent(to); } catch (_) {}
        }
        const nextParsed = new URL(to);
        if (nextParsed.protocol !== "http:" && nextParsed.protocol !== "https:") return null;
        targetParsed = nextParsed;
        if (!_isNodeSeekJumpUrl(nextParsed)) break;
        cur = nextParsed;
      }
      if (!targetParsed) return null;
      const targetUrl = targetParsed.toString();
      return {
        rawHref,
        targetUrl,
        host: targetParsed.hostname,
        isWhitelisted: isJumpWhitelisted(targetUrl),
      };
    } catch (_) {
      return null;
    }
  }

  function normalizeHexColor(val, fallback = "#000000") {
    const s = String(val || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
    }
    if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7).toLowerCase();
    return normalizeHexColor(fallback, "#000000");
  }

  function parseRgbTuple(col, fallback = [0, 0, 0]) {
    if (Array.isArray(col) && col.length >= 3) {
      return [
        Math.min(255, Math.max(0, Number(col[0]) || 0)),
        Math.min(255, Math.max(0, Number(col[1]) || 0)),
        Math.min(255, Math.max(0, Number(col[2]) || 0)),
      ];
    }
    const s = String(col || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s) || /^#[0-9a-fA-F]{8}$/.test(s)) {
      return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    }
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      return [parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16), parseInt(s[3] + s[3], 16)];
    }
    const m = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:0?\.\d+|0(?:\.0+)?|1(?:\.0+)?))?\s*\)$/i);
    if (m) return [Math.min(255, Number(m[1])), Math.min(255, Number(m[2])), Math.min(255, Number(m[3]))];
    return Array.isArray(fallback) && fallback.length >= 3 ? [...fallback] : [0, 0, 0];
  }

  function hexToRgb(hex) {
    return parseRgbTuple(normalizeHexColor(hex, "#000000"), [0, 0, 0]);
  }

  function relLuminance(color) {
    const [r, g, b] = parseRgbTuple(color, [0, 0, 0]).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(color1, color2) {
    const l1 = relLuminance(color1);
    const l2 = relLuminance(color2);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function pickReadableText(bgColor, lightCandidate = "#f8fafc", darkCandidate = "#1d1d1f") {
    const cLight = contrastRatio(bgColor, lightCandidate);
    const cDark = contrastRatio(bgColor, darkCandidate);
    return cLight >= cDark ? normalizeHexColor(lightCandidate) : normalizeHexColor(darkCandidate);
  }

  async function copyTextToClipboard(text) {
    const val = String(text || "");
    if (!val) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }
