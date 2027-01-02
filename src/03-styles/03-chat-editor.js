  _STYLE_CHUNKS.push(`
      .nsc-chat-messages {
        flex: 1; overflow-y: auto; padding: 14px 18px 18px;
        display: flex; flex-direction: column; gap: var(--nsc-chat-msg-gap, 12px); position: relative;
        overscroll-behavior: contain;
        transition: opacity 0.14s ease;
      }
      .nsc-chat-messages.is-switching {
        opacity: 0.78;
        pointer-events: none;
        transition-delay: 80ms;
      }
      .nsc-empty-state { margin: auto; text-align: center; color: var(--nsc-muted); padding: 26px; font-size: 13px; }
      .nsc-post-notice-card {
        margin: auto; max-width: 420px; width: calc(100% - 24px); box-sizing: border-box;
        padding: 22px 20px; border-radius: 14px; text-align: center;
        background: var(--nsc-bg-card); border: 1px solid var(--nsc-border);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
        display: flex; flex-direction: column; align-items: center; gap: 10px;
      }
      .nsc-post-notice-ico {
        width: 42px; height: 42px; border-radius: 12px;
        background: rgba(245, 158, 11, 0.14); color: #d97706;
        display: inline-flex; align-items: center; justify-content: center;
      }
      .nsc-post-notice-ico.is-private { background: rgba(239, 68, 68, 0.13); color: #dc2626; }
      body.dark-layout .nsc-post-notice-ico { background: rgba(251, 191, 36, 0.18); color: #fcd34d; }
      body.dark-layout .nsc-post-notice-ico.is-private { background: rgba(248, 113, 113, 0.18); color: #fca5a5; }
      .nsc-post-notice-ico svg { width: 20px; height: 20px; }
      .nsc-post-notice-title { font-size: 14.5px; font-weight: 700; color: var(--nsc-text); }
      .nsc-post-notice-desc { font-size: 12.5px; line-height: 1.55; color: var(--nsc-muted); }

      .nsc-page-divider {
        display: flex; align-items: center; justify-content: center; gap: 10px;
        margin: 6px 0; font-size: 11px; color: var(--nsc-muted);
        overflow-anchor: none;
      }
      .nsc-page-divider::before, .nsc-page-divider::after { content: ""; flex: 1; height: 1px; background: var(--nsc-border); }
      .nsc-page-chunk {
        display: flex; flex-direction: column;
        gap: var(--nsc-chat-msg-gap, 12px);
        width: 100%; box-sizing: border-box;
        padding-top: 4px; margin-top: -4px;
        padding-bottom: 10px; margin-bottom: -10px;
      }
      .nsc-page-chunk.is-hidden-filter { display: none !important; }
      .nsc-page-chunk.is-dehydrated {
        display: block; padding-top: 0; margin-top: 0; padding-bottom: 0; margin-bottom: 0;
        contain: strict; pointer-events: none; overflow-anchor: none;
      }
      .nsc-chat-messages.is-tall-thread .nsc-page-chunk:not(.is-dehydrated) {
        content-visibility: auto;
        contain-intrinsic-height: auto var(--nsc-chunk-est-h, 1200px);
        contain-intrinsic-block-size: auto var(--nsc-chunk-est-h, 1200px);
        overflow-clip-margin: 16px;
      }
      .nsc-chat-messages.is-tall-thread .nsc-page-chunk.is-measuring {
        content-visibility: visible !important;
      }
      .nsc-chat-messages > .nsc-load-more-btn,
      .nsc-chat-messages > .nsc-wf-refresh-btn {
        overflow-anchor: none;
      }

      .nsc-msg { display: flex; align-items: flex-start; gap: 10px; max-width: 100%; position: relative; }
      .nsc-msg.is-right,
      .nsc-msg.is-self { flex-direction: row-reverse; }
      .nsc-msg.is-hidden-filter { display: none !important; }

      .nsc-avatar-col { flex: 0 0 38px; display: flex; flex-direction: column; align-items: center; }
      .nsc-avatar-btn { padding: 0; border: none; background: transparent; cursor: pointer; border-radius: 50%; overflow: hidden; display: block; }
      .nsc-avatar-btn img {
        width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block;
        box-shadow: 0 2px 6px rgba(0,0,0,0.10); transition: transform 0.14s ease;
      }
      .nsc-avatar-btn:hover img { transform: scale(1.06); }

      .nsc-msg-main { flex: 0 1 auto; min-width: 0; max-width: min(82%, 740px); display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
      .nsc-msg:has(.nsc-video-box) .nsc-msg-main { width: 100%; max-width: min(86%, 760px); }
      #nsc-app-shell.is-list-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main,
      #nsc-app-shell.is-right-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main {
        max-width: min(90%, 940px);
      }
      #nsc-app-shell.is-list-collapsed.is-right-collapsed .nsc-msg:has(.nsc-video-box) .nsc-msg-main {
        max-width: min(94%, 1080px);
      }
      .nsc-msg.is-op-card .nsc-msg-main { flex: 1 1 auto; max-width: calc(100% - 46px) !important; }
      .nsc-bubble-row:has(.nsc-video-box),
      .nsc-bubble:has(.nsc-video-box),
      .nsc-msg.is-op-card .nsc-bubble-row:has(.nsk-magic-tabs, table, pre, .nsc-video-box),
      .nsc-msg.is-op-card .nsc-bubble:has(.nsk-magic-tabs, table, pre, .nsc-video-box) {
        width: 100%; box-sizing: border-box;
      }
      .nsc-thread-item:has(.nsc-video-box) .nsc-thread-body { width: min(92%, 680px); max-width: 100%; }
      .nsc-thread-content:has(.nsc-video-box) { width: 100%; box-sizing: border-box; }
      .nsc-video-box {
        position: relative; width: 100%; max-width: 1040px; aspect-ratio: 16 / 9;
        margin: 6px 0; border-radius: 10px; overflow: hidden;
        background: #000; border: 1px solid var(--nsc-border); box-sizing: border-box;
      }
      .nsc-video-box iframe,
      .nsc-video-box video {
        display: block !important; width: 100% !important; height: 100% !important;
        min-height: 0 !important; max-height: none !important;
        border: 0 !important; margin: 0 !important;
      }
      .nsc-msg.is-right .nsc-msg-main,
      .nsc-msg.is-self .nsc-msg-main { align-items: flex-end; }
      .nsc-msg-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11px; color: var(--nsc-muted); }
      .nsc-msg.is-right .nsc-msg-meta,
      .nsc-msg.is-self .nsc-msg-meta { flex-direction: row-reverse; }
      .nsc-edited-time { font-size: 10.5px; color: var(--nsc-muted); opacity: 0.85; }
      .nsc-msg-author { font-weight: 600; color: var(--nsc-text); cursor: pointer; border: none; background: transparent; padding: 0; font-size: 12.5px; }
      .nsc-msg-author:hover { color: var(--nsc-accent); text-decoration: underline; }
      .nsc-lv-pill { font-size: 11px; padding: 0 2px; border-radius: 0; background: transparent; color: var(--nsc-accent); font-weight: 600; white-space: nowrap; }
      .nsc-lv-pill[data-lv="1"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="1"] { background: transparent !important; color: #dc2626 !important; }
      .nsc-lv-pill[data-lv="2"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="2"] { background: transparent !important; color: #ea580c !important; }
      .nsc-lv-pill[data-lv="3"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="3"] { background: transparent !important; color: #059669 !important; }
      .nsc-lv-pill[data-lv="4"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="4"] { background: transparent !important; color: #2563eb !important; }
      .nsc-lv-pill[data-lv="5"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="5"] { background: transparent !important; color: #b45309 !important; }
      .nsc-lv-pill[data-lv="6"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="6"] { background: transparent !important; color: #7c3aed !important; }
      .nsc-lv-pill[data-lv="7"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="7"] { background: transparent !important; color: #0e7490 !important; }
      .nsc-lv-pill[data-lv="8"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="8"] { background: transparent !important; color: #a21caf !important; }
      .nsc-lv-pill[data-lv="9"],
      body.nsc-app-active.nsc-theme-dusk .nsc-lv-pill[data-lv="9"] { background: transparent !important; color: #be185d !important; }
      body.dark-layout .nsc-lv-pill[data-lv="1"] { color: #f87171 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="2"] { color: #fb923c !important; }
      body.dark-layout .nsc-lv-pill[data-lv="3"] { color: #34d399 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="4"] { color: #60a5fa !important; }
      body.dark-layout .nsc-lv-pill[data-lv="5"] { color: #fbbf24 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="6"] { color: #a78bfa !important; }
      body.dark-layout .nsc-lv-pill[data-lv="7"] { color: #22d3ee !important; }
      body.dark-layout .nsc-lv-pill[data-lv="8"] { color: #e879f9 !important; }
      body.dark-layout .nsc-lv-pill[data-lv="9"] { color: #f472b6 !important; }
      .nsc-op-pill { font-size: 10px; padding: 1px 6px; border-radius: 5px; background: rgba(245, 158, 11, 0.14); color: #d97706; font-weight: 700; }
      .nsc-role-pill {
        display: inline-flex; align-items: center; font-size: 10px; line-height: 1.35;
        padding: 1px 6px; border-radius: 5px; font-weight: 700; white-space: nowrap;
        background: rgba(100, 116, 139, 0.13); color: #475569;
      }
      .nsc-role-pill[data-role-tone="scammer"] { background: #dc2626; color: #ffffff; border: 1px solid #b91c1c; }
      .nsc-role-pill[data-role-tone="muted"] { background: rgba(249, 115, 22, 0.16); color: #c2410c; border: 1px solid rgba(234, 88, 12, 0.38); }
      .nsc-role-pill[data-role-tone="staff"] { background: rgba(59, 130, 246, 0.11); color: #2563eb; }
      .nsc-role-pill[data-role-tone="mediator"] { background: rgba(139, 92, 246, 0.10); color: #6d28d9; }
      .nsc-role-pill[data-role-tone="dev"] { background: rgba(13, 148, 136, 0.10); color: #0f766e; }
      .nsc-role-pill[data-role-tone="verified"] { background: rgba(16, 185, 129, 0.10); color: #047857; }
      .nsc-pin-pill {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: rgba(255, 59, 48, 0.13); color: #ff3b30; font-weight: 700;
        display: inline-flex; align-items: center; gap: 3px;
      }
      .nsc-pin-pill svg { width: 10px; height: 10px; }
      .nsc-hot-pill {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: rgba(249, 115, 22, 0.14); color: #ea580c; font-weight: 700;
        display: inline-flex; align-items: center; gap: 3px;
      }
      .nsc-hot-pill svg { width: 10px; height: 10px; }
      .nsc-floor-tag {
        font-size: 10px; padding: 1px 6px; border-radius: 5px;
        background: var(--nsc-hover); color: var(--nsc-muted); font-weight: 600; cursor: pointer;
        transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
      }
      .nsc-floor-tag:hover { color: var(--nsc-accent); }
      .nsc-floor-tag.is-op-floor { background: rgba(245, 158, 11, 0.14); color: #d97706; }

      /* 智能楼层#颜色适配（8 色 macOS 语义色板 + 楼主琥珀色，楼层标签与 @楼层# 引用同色联动） */
      [data-floor-color="0"] { --nsc-fc-fg: #007aff; --nsc-fc-bg: rgba(0, 122, 255, 0.12); --nsc-fc-bd: rgba(0, 122, 255, 0.30); }
      [data-floor-color="1"] { --nsc-fc-fg: #059669; --nsc-fc-bg: rgba(16, 185, 129, 0.13); --nsc-fc-bd: rgba(16, 185, 129, 0.32); }
      [data-floor-color="2"] { --nsc-fc-fg: #7c3aed; --nsc-fc-bg: rgba(124, 58, 237, 0.12); --nsc-fc-bd: rgba(124, 58, 237, 0.30); }
      [data-floor-color="3"] { --nsc-fc-fg: #e11d48; --nsc-fc-bg: rgba(225, 29, 72, 0.12); --nsc-fc-bd: rgba(225, 29, 72, 0.30); }
      [data-floor-color="4"] { --nsc-fc-fg: #0891b2; --nsc-fc-bg: rgba(8, 145, 178, 0.12); --nsc-fc-bd: rgba(8, 145, 178, 0.30); }
      [data-floor-color="5"] { --nsc-fc-fg: #ea580c; --nsc-fc-bg: rgba(234, 88, 12, 0.12); --nsc-fc-bd: rgba(234, 88, 12, 0.30); }
      [data-floor-color="6"] { --nsc-fc-fg: #4f46e5; --nsc-fc-bg: rgba(79, 70, 229, 0.12); --nsc-fc-bd: rgba(79, 70, 229, 0.30); }
      [data-floor-color="7"] { --nsc-fc-fg: #0d9488; --nsc-fc-bg: rgba(13, 148, 136, 0.13); --nsc-fc-bd: rgba(13, 148, 136, 0.32); }
      [data-floor-color="op"] { --nsc-fc-fg: #d97706; --nsc-fc-bg: rgba(245, 158, 11, 0.14); --nsc-fc-bd: rgba(245, 158, 11, 0.32); }
      body.dark-layout [data-floor-color="0"] { --nsc-fc-fg: #60a5fa; --nsc-fc-bg: rgba(59, 130, 246, 0.20); --nsc-fc-bd: rgba(96, 165, 250, 0.38); }
      body.dark-layout [data-floor-color="1"] { --nsc-fc-fg: #34d399; --nsc-fc-bg: rgba(16, 185, 129, 0.20); --nsc-fc-bd: rgba(52, 211, 153, 0.38); }
      body.dark-layout [data-floor-color="2"] { --nsc-fc-fg: #a78bfa; --nsc-fc-bg: rgba(139, 92, 246, 0.22); --nsc-fc-bd: rgba(167, 139, 250, 0.38); }
      body.dark-layout [data-floor-color="3"] { --nsc-fc-fg: #fb7185; --nsc-fc-bg: rgba(244, 63, 94, 0.20); --nsc-fc-bd: rgba(251, 113, 133, 0.38); }
      body.dark-layout [data-floor-color="4"] { --nsc-fc-fg: #22d3ee; --nsc-fc-bg: rgba(6, 182, 212, 0.20); --nsc-fc-bd: rgba(34, 211, 238, 0.38); }
      body.dark-layout [data-floor-color="5"] { --nsc-fc-fg: #fb923c; --nsc-fc-bg: rgba(249, 115, 22, 0.20); --nsc-fc-bd: rgba(251, 146, 60, 0.38); }
      body.dark-layout [data-floor-color="6"] { --nsc-fc-fg: #818cf8; --nsc-fc-bg: rgba(99, 102, 241, 0.22); --nsc-fc-bd: rgba(129, 140, 248, 0.38); }
      body.dark-layout [data-floor-color="7"] { --nsc-fc-fg: #2dd4bf; --nsc-fc-bg: rgba(20, 184, 166, 0.20); --nsc-fc-bd: rgba(45, 212, 191, 0.38); }
      body.dark-layout [data-floor-color="op"] { --nsc-fc-fg: #fbbf24; --nsc-fc-bg: rgba(245, 158, 11, 0.20); --nsc-fc-bd: rgba(251, 191, 36, 0.38); }

      .nsc-floor-tag[data-floor-color]:not(.is-op-floor) {
        background: var(--nsc-fc-bg);
        color: var(--nsc-fc-fg);
      }
      .nsc-floor-tag[data-floor-color]:hover,
      .nsc-floor-tag.is-floor-hover {
        box-shadow: 0 0 0 1.5px var(--nsc-fc-bd, var(--nsc-accent));
      }
      .nsc-msg.is-floor-hover > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble,
      .nsc-thread-item.is-floor-hover > .nsc-thread-body > .nsc-thread-content {
        box-shadow: 0 0 0 2px var(--nsc-accent-soft), 0 4px 14px rgba(0, 0, 0, 0.08);
      }

      .nsc-bubble-row { display: inline-flex; align-items: flex-end; gap: 6px; max-width: 100%; position: relative; }
      .nsc-msg.is-right .nsc-bubble-row,
      .nsc-msg.is-self .nsc-bubble-row { flex-direction: row-reverse; }

      .nsc-bubble {
        background: var(--nsc-bubble-other); color: var(--nsc-text);
        border: 1px solid rgba(0, 0, 0, 0.06); border-radius: 14px 14px 14px 4px;
        padding: 8px 13px; font-size: 13.5px; line-height: var(--nsc-chat-line-height, 1.55); word-break: break-word;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 3px 10px rgba(0, 0, 0, 0.025);
        width: fit-content; max-width: 100%;
      }
      body.nsc-app-active.dark-layout .nsc-bubble { border-color: rgba(255, 255, 255, 0.10); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 8px rgba(0, 0, 0, 0.22); }
      .nsc-bubble p { margin: 4px 0; }
      .nsc-bubble > p:first-child { margin-top: 0; }
      .nsc-bubble > p:last-child { margin-bottom: 0; }
      .nsc-msg.is-right .nsc-bubble {
        border-radius: 14px 14px 4px 14px;
      }
      .nsc-msg.is-op-bubble .nsc-bubble {
        background: var(--nsc-bubble-op); color: var(--nsc-text);
        border-color: rgba(245, 158, 11, 0.26);
        border-radius: 14px 14px 14px 4px; width: fit-content;
      }
      .nsc-msg.is-op-card .nsc-bubble-row { display: block; width: 100%; }
      .nsc-msg.is-op-card .nsc-bubble,
      body.nsc-app-active.dark-layout .nsc-msg.is-op-card .nsc-bubble {
        width: 100%; max-width: 100%; box-sizing: border-box;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 10px;
        padding: 14px 18px; box-shadow: none;
      }
      .nsc-msg.is-op-card .nsc-bubble.has-img-grid-only,
      .nsc-msg.is-op-bubble .nsc-bubble.has-img-grid-only,
      .nsc-bubble.has-img-grid-only {
        width: fit-content !important; max-width: 100%;
        padding: 6px !important; border-radius: 12px;
      }
      .nsc-msg.is-op-card .nsc-bubble-row:has(> .nsc-bubble.has-img-grid-only) {
        display: inline-flex; width: fit-content; max-width: 100%;
      }
      .nsc-msg.is-self .nsc-bubble {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
        color: var(--nsc-bubble-self-text);
        border-radius: 14px 14px 4px 14px; border-color: transparent;
        box-shadow: 0 2px 8px rgba(0, 122, 255, 0.22);
      }

      /* 帖子/评论/预览正文超链接绿色下划线高亮（排除楼层引用、@提及、卡片与图片链接） */
      .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      .nsc-u-preview a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #047857 !important;
        background: rgba(16, 185, 129, 0.11);
        padding: 0 4px;
        border-radius: 5px;
        text-decoration: underline !important;
        text-underline-offset: 2px;
        text-decoration-color: rgba(4, 120, 87, 0.55) !important;
        font-weight: 500;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-bubble a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      .nsc-thread-content a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      .nsc-u-preview a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: #065f46 !important;
        background: rgba(16, 185, 129, 0.18);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #34d399 !important;
        background: rgba(52, 211, 153, 0.14);
        text-decoration-color: rgba(52, 211, 153, 0.58) !important;
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: #6ee7b7 !important;
        background: rgba(52, 211, 153, 0.24);
      }
      .nsc-bubble a.nsc-mention-link,
      .nsc-thread-content a.nsc-mention-link {
        display: inline-block; padding: 0 4px; margin: 0 1px; border-radius: 5px;
        background: var(--nsc-accent-soft); color: var(--nsc-accent) !important;
        font-weight: 600; text-decoration: none !important; cursor: pointer;
        transition: background 0.12s ease;
      }
      .nsc-bubble a.nsc-mention-link:hover,
      .nsc-thread-content a.nsc-mention-link:hover {
        background: color-mix(in srgb, var(--nsc-accent) 22%, transparent); text-decoration: underline !important;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a.nsc-mention-link,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a.nsc-mention-link {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.20));
        color: var(--nsc-bubble-self-text, #ffffff) !important;
      }
      .nsc-bubble a.nsc-decoded-email,
      .nsc-thread-content a.nsc-decoded-email {
        color: var(--nsc-accent);
        text-decoration: none;
        font-weight: 500;
      }
      .nsc-bubble a.nsc-decoded-email:hover,
      .nsc-thread-content a.nsc-decoded-email:hover {
        text-decoration: underline;
      }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: var(--nsc-bubble-self-link, #bbf7d0) !important;
        background: var(--nsc-bubble-self-link-bg, rgba(6, 78, 59, 0.42)) !important;
        text-decoration: underline !important;
        text-decoration-color: var(--nsc-bubble-self-link-ul, rgba(187, 247, 208, 0.85)) !important;
      }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active.dark-layout .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover,
      body.nsc-app-active.dark-layout .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)):hover {
        color: var(--nsc-bubble-self-link, #bbf7d0) !important;
        background: var(--nsc-bubble-self-link-hover-bg, rgba(6, 78, 59, 0.56)) !important;
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #047857 !important;
        background: rgba(16, 185, 129, 0.11) !important;
        text-decoration: underline !important;
        text-decoration-color: rgba(4, 120, 87, 0.55) !important;
      }
      body.nsc-app-active.dark-layout .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)),
      body.nsc-app-active.dark-layout .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a[href]:where(:not(.nsc-floor-ref):not(.nsc-mention-link):not(.nsc-sn-post):not(.nsc-sd-link):not(.nsc-decoded-email)) {
        color: #34d399 !important;
        background: rgba(52, 211, 153, 0.14) !important;
        text-decoration: underline !important;
        text-decoration-color: rgba(52, 211, 153, 0.58) !important;
      }
      .nsc-bubble a:has(> img),
      .nsc-thread-content a:has(> img),
      .nsc-u-preview a:has(> img) {
        background: transparent !important;
        padding: 0 !important;
        text-decoration: none !important;
      }

      .nsc-bubble img,
      .nsc-bubble img.nsc-zoomable-img,
      .nsc-thread-content img,
      .nsc-thread-content img.nsc-zoomable-img {
        max-width: min(100%, var(--nsc-chat-img-max-w, 480px)) !important; max-height: var(--nsc-chat-img-max-h, 320px) !important;
        width: auto !important; height: auto !important; object-fit: contain;
        border-radius: 10px; display: block; margin: 6px 0; cursor: zoom-in;
        border: 1px solid var(--nsc-border); background: rgba(0, 0, 0, 0.02);
      }
      .nsc-bubble img.emoji,
      .nsc-bubble img.sticker,
      .nsc-bubble img[class*="emoji"],
      .nsc-bubble img[alt^=":"][alt$=":"],
      .nsc-thread-content img.emoji,
      .nsc-thread-content img.sticker,
      .nsc-thread-content img[class*="emoji"],
      .nsc-thread-content img[alt^=":"][alt$=":"],
      .nsc-bubble img[src*="/emotion/"],
      .nsc-bubble img[src*="/sticker"],
      .nsc-bubble img[alt^="大黄鸡"],
      .nsc-thread-content img[src*="/emotion/"],
      .nsc-thread-content img[src*="/sticker"],
      .nsc-thread-content img[alt^="大黄鸡"] {
        height: 34px !important; width: auto !important;
        max-width: 48px !important; max-height: 36px !important;
        display: inline-block !important; vertical-align: middle !important;
        margin: 0 2px !important; border: none !important; border-radius: 0 !important;
        background: transparent; cursor: default;
      }
      /* 仅放大 img.170705.xyz 图床的大黄鸡表情，使复杂动作在阅读区更清晰 */
      .nsc-bubble img[src*="img.170705.xyz/images/小黄鸡/"],
      .nsc-bubble img[src*="img.170705.xyz/images/%E5%B0%8F%E9%BB%84%E9%B8%A1/" i] {
        height: 60px !important; width: auto !important;
        max-width: 84px !important; max-height: 64px !important;
        display: inline-block !important; vertical-align: middle !important;
        margin: 2px 3px !important; border: none !important; border-radius: 4px !important;
        background: transparent; cursor: default;
      }
      .nsc-thread-content img[src*="img.170705.xyz/images/小黄鸡/"],
      .nsc-thread-content img[src*="img.170705.xyz/images/%E5%B0%8F%E9%BB%84%E9%B8%A1/" i] {
        height: 52px !important; width: auto !important;
        max-width: 72px !important; max-height: 56px !important;
        display: inline-block !important; vertical-align: middle !important;
        margin: 2px 3px !important; border: none !important; border-radius: 4px !important;
        background: transparent; cursor: default;
      }
      .nsc-bubble video.sticker,
      .nsc-bubble video.emoji,
      .nsc-bubble video[src*="/sticker"],
      .nsc-bubble video[src*="/emotion"],
      .nsc-thread-content video.sticker,
      .nsc-thread-content video.emoji,
      .nsc-thread-content video[src*="/sticker"],
      .nsc-thread-content video[src*="/emotion"] {
        height: 34px !important; max-width: 48px !important; max-height: 36px !important;
        width: auto !important; background: transparent !important; border-radius: 4px;
        vertical-align: middle; object-fit: contain; display: inline-block;
        margin: 0 2px; border: none;
      }
      .nsc-img-link-wrap {
        position: relative; display: inline-block; max-width: 100%;
        line-height: 0; border-radius: 8px; margin: 6px 0;
      }
      .nsc-img-link-wrap img,
      .nsc-img-link-wrap img.nsc-zoomable-img {
        margin: 0 !important;
      }
      .nsc-img-zoom-pill {
        position: absolute; right: 6px; bottom: 6px; z-index: 3;
        width: 22px; height: 22px; padding: 0; border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.24);
        background: rgba(15, 23, 42, 0.72); color: #ffffff;
        backdrop-filter: blur(6px);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: zoom-in; opacity: 0;
        transition: opacity 0.14s ease, background 0.14s ease, transform 0.14s ease;
      }
      .nsc-img-zoom-pill svg { width: 13px; height: 13px; pointer-events: none; }
      .nsc-img-link-wrap:hover .nsc-img-zoom-pill,
      .nsc-img-zoom-pill:focus-visible {
        opacity: 1;
      }
      .nsc-img-zoom-pill:hover {
        background: rgba(0, 122, 255, 0.88);
        transform: scale(1.06);
      }

      /* 帖子多图自适应宫格画廊（统一圆角缩略图裁切铺满，消除异形长宽留白与直角溢出，点击灯箱看完整原图） */
      .nsc-img-grid {
        display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px; margin: 2px 0; width: min(100%, 540px); box-sizing: border-box;
        --nsc-grid-ar: 4 / 3;
      }
      .nsc-img-grid.cols-1 {
        grid-template-columns: minmax(0, 1fr);
        width: min(100%, 540px);
      }
      .nsc-img-grid.cols-2 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        width: min(100%, 440px);
      }
      .nsc-img-grid.ratio-wide { --nsc-grid-ar: 16 / 10; }
      .nsc-img-grid.ratio-landscape { --nsc-grid-ar: 4 / 3; }
      .nsc-img-grid.ratio-square { --nsc-grid-ar: 1 / 1; width: min(100%, 460px); }
      .nsc-img-grid.cols-2.ratio-square { width: min(100%, 400px); }
      .nsc-img-grid.ratio-portrait { --nsc-grid-ar: 3 / 4; width: min(100%, 450px); }
      .nsc-img-grid.cols-2.ratio-portrait { width: min(100%, 380px); }

      .nsc-img-grid > a,
      .nsc-img-grid > .nsc-img-link-wrap {
        display: block; width: 100%; height: 100%; margin: 0 !important;
        border-radius: 9px; overflow: hidden; box-sizing: border-box;
      }
      .nsc-img-grid img.nsc-zoomable-img {
        width: 100% !important; height: auto !important;
        aspect-ratio: var(--nsc-grid-ar, 4 / 3);
        max-width: none !important; max-height: none !important;
        object-fit: cover !important; object-position: center 22%;
        margin: 0 !important; border-radius: 9px !important;
        border: 1px solid var(--nsc-border); box-sizing: border-box;
        background: var(--nsc-hover); display: block;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .nsc-img-grid.ratio-banner img.nsc-zoomable-img {
        aspect-ratio: auto !important;
        max-height: 280px !important;
        object-fit: contain !important;
      }
      .nsc-img-grid img.nsc-zoomable-img:hover {
        transform: scale(1.015); box-shadow: 0 5px 16px rgba(0,0,0,0.16);
      }

      /* 测评帖魔术标签页 (.nsk-magic-tabs) 适配与交互样式（保持原生直系结构，避免触发站点校验提示） */
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tabs {
        display: flex !important; flex-wrap: wrap !important; align-items: center; gap: 4px;
        width: 100%; box-sizing: border-box;
        margin: 4px 0; padding: 7px 9px 8px !important;
        border: 1px solid var(--nsc-border) !important; border-radius: 12px !important;
        background: var(--nsc-bg-card) !important; color: var(--nsc-text) !important;
        overflow: hidden;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title {
        display: inline-flex !important; align-items: center; order: 0 !important;
        padding: 4px 10px !important; margin: 0 !important;
        border-radius: 7px !important; border: 1px solid transparent !important;
        font-size: 12px !important; font-weight: 500;
        color: var(--nsc-muted) !important; background: transparent !important;
        cursor: pointer; user-select: none; transition: all 0.13s ease;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title:hover {
        color: var(--nsc-text) !important; background: var(--nsc-hover) !important;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-title:is(.is-active, .active) {
        color: var(--nsc-accent) !important; background: var(--nsc-accent-soft) !important;
        border-color: color-mix(in srgb, var(--nsc-accent) 30%, transparent) !important; font-weight: 600 !important;
        box-shadow: none !important;
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .nsk-magic-tab-body {
        order: 100 !important; flex: 0 0 100% !important; width: 100% !important;
        box-sizing: border-box !important; margin: 5px 0 0 !important;
        padding: 6px 0 0 !important;
        border-top: 1px solid var(--nsc-border) !important;
      }
      .nsc-bubble .nsk-magic-tab-body > :first-child,
      .nsc-thread-content .nsk-magic-tab-body > :first-child,
      .nsc-u-preview .nsk-magic-tab-body > :first-child {
        margin-top: 0 !important;
      }
      .nsc-bubble .nsk-magic-tab-body > :last-child,
      .nsc-thread-content .nsk-magic-tab-body > :last-child,
      .nsc-u-preview .nsk-magic-tab-body > :last-child {
        margin-bottom: 0 !important;
      }
      .nsc-bubble .nsk-magic-tab-body > p:empty,
      .nsc-thread-content .nsk-magic-tab-body > p:empty,
      .nsc-u-preview .nsk-magic-tab-body > p:empty {
        display: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img,
      .nsc-u-preview .nsk-magic-tab-body img.nsc-zoomable-img {
        margin: 4px auto !important;
        width: auto !important; max-width: 100% !important;
        height: auto !important; max-height: none !important;
      }
      .nsc-bubble .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full,
      .nsc-thread-content .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full,
      .nsc-u-preview .nsk-magic-tab-body img.nsc-zoomable-img.nsc-magic-tab-img-full {
        width: 100% !important;
      }

      .nsc-bubble pre {
        position: relative; max-width: 100%; overflow-x: auto;
        margin: 6px 0; padding: 12px 12px 10px; border-radius: 9px; background: rgba(0,0,0,0.05);
        border: 1px solid var(--nsc-border);
      }
      body.dark-layout .nsc-bubble pre { background: rgba(0,0,0,0.34); }
      .nsc-bubble pre.has-copy-btn,
      .nsc-u-preview pre.has-copy-btn { padding-top: 28px; }
      .nsc-copy-code-btn {
        position: absolute; top: 6px; right: 6px; z-index: 2;
        display: inline-flex; align-items: center; gap: 4px;
        height: 20px; padding: 0 7px; border-radius: 6px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        color: var(--nsc-muted); font-size: 10.5px; font-weight: 600;
        cursor: pointer; opacity: 0.78; transition: all 0.14s ease;
        font-family: var(--mac-font);
      }
      .nsc-copy-code-btn svg { width: 11px; height: 11px; }
      .nsc-bubble pre:hover .nsc-copy-code-btn,
      .nsc-thread-content pre:hover .nsc-copy-code-btn,
      .nsc-u-preview pre:hover .nsc-copy-code-btn { opacity: 1; }
      .nsc-copy-code-btn:hover { color: var(--nsc-accent); border-color: var(--nsc-accent); }
      .nsc-copy-code-btn.is-copied { color: var(--nsc-green); border-color: var(--nsc-green); opacity: 1; }
      .nsc-thread-content pre {
        position: relative; max-width: 100%; overflow-x: auto;
        padding: 10px 10px 8px; border-radius: 8px; background: rgba(0,0,0,0.05);
        border: 1px solid var(--nsc-border);
      }
      body.dark-layout .nsc-thread-content pre { background: rgba(0,0,0,0.34); }
      .nsc-thread-content pre.has-copy-btn { padding-top: 26px; }

      .nsc-bubble pre:not(.nsc-ansi-pre),
      .nsc-thread-content pre:not(.nsc-ansi-pre),
      .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #f1f5f9) !important;
        color: var(--nsc-code-text, #1e293b) !important;
        border: 1px solid var(--nsc-border);
      }
      body.nsc-theme-dusk .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-theme-dusk .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.nsc-theme-dusk .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #e9e4d9) !important;
        color: var(--nsc-code-text, #2d2926) !important;
      }
      body.dark-layout .nsc-bubble pre:not(.nsc-ansi-pre),
      body.dark-layout .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.dark-layout .nsc-u-preview pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, rgba(15, 23, 42, 0.72)) !important;
        color: var(--nsc-code-text, #e2e8f0) !important;
      }
      body.nsc-custom-theme-on .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-thread-content pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-u-preview pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-custom-theme-on .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: var(--nsc-code-bg, #f1f5f9) !important;
        color: var(--nsc-code-text, #1e293b) !important;
      }
      .nsc-bubble pre:not(.nsc-ansi-pre) code,
      .nsc-thread-content pre:not(.nsc-ansi-pre) code,
      .nsc-u-preview pre:not(.nsc-ansi-pre) code,
      .nsc-bubble pre:not(.nsc-ansi-pre) .hljs,
      .nsc-thread-content pre:not(.nsc-ansi-pre) .hljs,
      .nsc-u-preview pre:not(.nsc-ansi-pre) .hljs {
        background: transparent !important;
        color: inherit !important;
        padding: 0 !important;
      }
      .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) .hljs *,
      .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) .hljs * {
        color: inherit !important;
      }

      /* ANSI 终端代码块渲染样式 */
      .nsc-bubble pre.nsc-ansi-pre,
      .nsc-thread-content pre.nsc-ansi-pre,
      .nsc-u-preview pre.nsc-ansi-pre {
        position: relative;
        padding: 10px 10px 8px;
        background: #181b22 !important;
        color: #e5e7eb !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        border-radius: 10px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 12.5px;
        line-height: 1.48;
        white-space: pre;
        overflow-x: auto;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
      }
      .nsc-bubble pre.nsc-ansi-pre code,
      .nsc-thread-content pre.nsc-ansi-pre code,
      .nsc-u-preview pre.nsc-ansi-pre code {
        background: transparent !important;
        color: inherit;
        padding: 0;
        white-space: pre;
        font-family: inherit;
      }
      .nsc-ansi-pre .nsc-copy-code-btn {
        background: rgba(42, 46, 56, 0.92);
        border-color: rgba(255, 255, 255, 0.16);
        color: #cbd5e1;
      }
      .nsc-ansi-pre .nsc-copy-code-btn:hover {
        color: #60a5fa;
        border-color: #60a5fa;
      }

      /* Markdown 表格边框、间距与横向滚动包装器 */
      .nsc-table-wrap {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        margin: 8px 0;
        border: 1px solid var(--nsc-border);
        border-radius: 10px;
        background: var(--nsc-bg-card);
        color: var(--nsc-text);
      }
      .nsc-table-wrap table,
      .nsc-bubble table,
      .nsc-thread-content table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        line-height: 1.48;
        color: var(--nsc-text);
        margin: 0;
      }
      .nsc-bubble th,
      .nsc-bubble td,
      .nsc-thread-content th,
      .nsc-thread-content td {
        padding: 7px 11px;
        border-bottom: 1px solid var(--nsc-border);
        border-right: 1px solid var(--nsc-border);
        text-align: left;
        vertical-align: top;
      }
      .nsc-bubble tr th:last-child,
      .nsc-bubble tr td:last-child,
      .nsc-thread-content tr th:last-child,
      .nsc-thread-content tr td:last-child {
        border-right: none;
      }
      .nsc-bubble tbody tr:last-child td,
      .nsc-thread-content tbody tr:last-child td {
        border-bottom: none;
      }
      .nsc-bubble thead th,
      .nsc-thread-content thead th {
        background: var(--nsc-hover);
        font-weight: 700;
        color: var(--nsc-text);
        white-space: nowrap;
      }
      .nsc-bubble tbody tr:nth-child(even) td,
      .nsc-thread-content tbody tr:nth-child(even) td {
        background: rgba(128, 128, 128, 0.035);
      }
      .nsc-bubble blockquote,
      .nsc-thread-content blockquote {
        position: relative;
        margin: 0 0 8px; padding: 6px 10px; border-left: 3px solid var(--nsc-accent);
        background: var(--nsc-quote-bg); border-radius: 6px; font-size: 12px;
        color: var(--nsc-muted);
        color: color-mix(in srgb, var(--nsc-text) 80%, var(--nsc-muted));
        max-height: 76px; overflow: hidden; cursor: default;
        transition: background-color 0.14s ease, border-color 0.14s ease;
      }
      .nsc-bubble blockquote.is-collapsible,
      .nsc-thread-content blockquote.is-collapsible {
        cursor: pointer;
      }
      .nsc-bubble blockquote.is-collapsible:not(.is-expanded),
      .nsc-thread-content blockquote.is-collapsible:not(.is-expanded) {
        -webkit-mask-image: linear-gradient(180deg, #000 62%, transparent 100%);
        mask-image: linear-gradient(180deg, #000 62%, transparent 100%);
        margin-bottom: 4px;
      }
      .nsc-bubble blockquote.is-collapsible.is-expanded,
      .nsc-thread-content blockquote.is-collapsible.is-expanded {
        -webkit-mask-image: none;
        mask-image: none;
        margin-bottom: 4px;
      }
      .nsc-bq-toggle {
        display: inline-flex; align-items: center; gap: 4px;
        margin: 0 0 8px; padding: 2px 9px; border-radius: 999px;
        border: 1px solid var(--nsc-border);
        background: var(--nsc-quote-bg);
        color: var(--nsc-accent);
        font-size: 11px; font-weight: 600; line-height: 1.45;
        cursor: pointer; user-select: none;
        transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
      }
      .nsc-bq-toggle:hover {
        background: var(--nsc-accent-soft);
        border-color: color-mix(in srgb, var(--nsc-accent) 45%, var(--nsc-border));
      }
      .nsc-bq-toggle:active { transform: scale(0.97); }
      .nsc-msg.is-self .nsc-bubble .nsc-bq-toggle,
      .nsc-thread-item.is-self-thread .nsc-thread-content .nsc-bq-toggle {
        background: var(--nsc-bubble-self-quote-bg, rgba(0, 0, 0, 0.18));
        border-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.34));
        color: var(--nsc-bubble-self-text, #ffffff);
      }
      .nsc-msg.is-self .nsc-bubble .nsc-bq-toggle:hover,
      .nsc-thread-item.is-self-thread .nsc-thread-content .nsc-bq-toggle:hover {
        background: rgba(255, 255, 255, 0.22);
      }
      .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs) .nsc-bq-toggle,
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs) .nsc-bq-toggle {
        background: var(--nsc-quote-bg);
        border-color: var(--nsc-border);
        color: var(--nsc-accent);
      }
      .nsc-msg.is-op-card .nsc-bubble blockquote,
      .nsc-bubble blockquote.markdown-alert,
      .nsc-thread-content blockquote.markdown-alert,
      .nsc-bubble blockquote:has(.markdown-alert),
      .nsc-thread-content blockquote:has(.markdown-alert),
      .nsc-bubble blockquote:has(.nsc-sd-card, .nsc-vote-card),
      .nsc-thread-content blockquote:has(.nsc-sd-card, .nsc-vote-card),
      .nsc-bubble blockquote.is-expanded,
      .nsc-thread-content blockquote.is-expanded { max-height: none; overflow: visible; }
      .nsc-msg.is-op-card .nsc-bubble blockquote,
      .nsc-bubble blockquote.markdown-alert,
      .nsc-thread-content blockquote.markdown-alert,
      .nsc-bubble blockquote:has(.markdown-alert),
      .nsc-thread-content blockquote:has(.markdown-alert),
      .nsc-bubble blockquote:has(.nsc-sd-card, .nsc-vote-card),
      .nsc-thread-content blockquote:has(.nsc-sd-card, .nsc-vote-card) {
        cursor: default; -webkit-mask-image: none; mask-image: none;
      }

      /* NodeSeek .post-content 完整 Markdown 语法样式（有序/无序列表/任务列表/折叠/警示块/行内元素） */
      .nsc-bubble details,
      .nsc-thread-content details,
      .nsc-u-preview details {
        margin: 8px 0; padding: 8px 12px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-bubble summary,
      .nsc-thread-content summary,
      .nsc-u-preview summary {
        cursor: pointer; font-weight: 600; color: var(--nsc-text); user-select: none;
      }
      .nsc-bubble details[open] > summary,
      .nsc-thread-content details[open] > summary,
      .nsc-u-preview details[open] > summary { margin-bottom: 6px; }
      .nsc-bubble .markdown-alert,
      .nsc-thread-content .markdown-alert,
      .nsc-u-preview .markdown-alert {
        --nsc-alert-accent: var(--nsc-accent);
        --nsc-alert-bg: var(--nsc-accent-soft);
        margin: 8px 0; padding: 9px 13px; border-radius: 9px;
        border: 1px solid color-mix(in srgb, var(--nsc-alert-accent) 22%, var(--nsc-border));
        border-left: 3.5px solid var(--nsc-alert-accent);
        background: var(--nsc-alert-bg);
        color: var(--nsc-text); font-size: 13px; line-height: 1.55;
      }
      .nsc-bubble .markdown-alert > :last-child,
      .nsc-thread-content .markdown-alert > :last-child,
      .nsc-u-preview .markdown-alert > :last-child { margin-bottom: 0; }
      .nsc-bubble .markdown-alert-title,
      .nsc-thread-content .markdown-alert-title,
      .nsc-u-preview .markdown-alert-title {
        display: flex; align-items: center; gap: 6px;
        margin: 0 0 5px !important; font-weight: 700; font-size: 13px; line-height: 1.4;
        color: var(--nsc-alert-title, var(--nsc-alert-accent));
      }
      .nsc-bubble .markdown-alert-title:last-child,
      .nsc-thread-content .markdown-alert-title:last-child,
      .nsc-u-preview .markdown-alert-title:last-child { margin-bottom: 0 !important; }
      .nsc-bubble details.markdown-alert:not([open]) > summary.markdown-alert-title,
      .nsc-thread-content details.markdown-alert:not([open]) > summary.markdown-alert-title,
      .nsc-u-preview details.markdown-alert:not([open]) > summary.markdown-alert-title { margin-bottom: 0 !important; }
      .nsc-bubble details.markdown-alert > summary.markdown-alert-title,
      .nsc-thread-content details.markdown-alert > summary.markdown-alert-title,
      .nsc-u-preview details.markdown-alert > summary.markdown-alert-title {
        list-style: none; cursor: pointer; user-select: none;
      }
      .nsc-bubble details.markdown-alert > summary.markdown-alert-title::after,
      .nsc-thread-content details.markdown-alert > summary.markdown-alert-title::after,
      .nsc-u-preview details.markdown-alert > summary.markdown-alert-title::after {
        content: "▸"; margin-left: auto; font-size: 11px; opacity: 0.72; transition: transform 0.14s ease;
      }
      .nsc-bubble details.markdown-alert[open] > summary.markdown-alert-title::after,
      .nsc-thread-content details.markdown-alert[open] > summary.markdown-alert-title::after,
      .nsc-u-preview details.markdown-alert[open] > summary.markdown-alert-title::after {
        transform: rotate(90deg);
      }
      .nsc-alert-icon {
        display: inline-flex; align-items: center; justify-content: center;
        flex: 0 0 auto; width: 15px; height: 15px; color: inherit;
      }
      .nsc-alert-icon svg { width: 15px; height: 15px; display: block; }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-note, .markdown-alert-todo) {
        --nsc-alert-accent: #0969da; --nsc-alert-bg: rgba(9, 105, 218, 0.08);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-info, .markdown-alert-abstract, .markdown-alert-summary, .markdown-alert-tldr) {
        --nsc-alert-accent: #0284c7; --nsc-alert-bg: rgba(2, 132, 199, 0.09);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-tip, .markdown-alert-hint) {
        --nsc-alert-accent: #16a34a; --nsc-alert-bg: rgba(22, 163, 74, 0.10);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-success, .markdown-alert-check, .markdown-alert-done) {
        --nsc-alert-accent: #059669; --nsc-alert-bg: rgba(5, 150, 105, 0.10);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-warning, .markdown-alert-warn, .markdown-alert-attention, .markdown-alert-question, .markdown-alert-help, .markdown-alert-faq) {
        --nsc-alert-accent: #ea580c; --nsc-alert-bg: rgba(234, 88, 12, 0.11);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-caution, .markdown-alert-danger, .markdown-alert-error, .markdown-alert-failure, .markdown-alert-fail, .markdown-alert-missing, .markdown-alert-bug) {
        --nsc-alert-accent: #dc2626; --nsc-alert-bg: rgba(220, 38, 38, 0.10);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-important, .markdown-alert-example) {
        --nsc-alert-accent: #7c3aed; --nsc-alert-bg: rgba(124, 58, 237, 0.10);
      }
      :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-quote, .markdown-alert-cite) {
        --nsc-alert-accent: #64748b; --nsc-alert-bg: rgba(100, 116, 139, 0.10);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-note, .markdown-alert-todo) {
        --nsc-alert-accent: #60a5fa; --nsc-alert-bg: rgba(59, 130, 246, 0.14);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-info, .markdown-alert-abstract, .markdown-alert-summary, .markdown-alert-tldr) {
        --nsc-alert-accent: #38bdf8; --nsc-alert-bg: rgba(56, 189, 248, 0.14);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-tip, .markdown-alert-hint) {
        --nsc-alert-accent: #4ade80; --nsc-alert-bg: rgba(34, 197, 94, 0.14);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-success, .markdown-alert-check, .markdown-alert-done) {
        --nsc-alert-accent: #34d399; --nsc-alert-bg: rgba(16, 185, 129, 0.14);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-warning, .markdown-alert-warn, .markdown-alert-attention, .markdown-alert-question, .markdown-alert-help, .markdown-alert-faq) {
        --nsc-alert-accent: #fb923c; --nsc-alert-bg: rgba(249, 115, 22, 0.15);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-caution, .markdown-alert-danger, .markdown-alert-error, .markdown-alert-failure, .markdown-alert-fail, .markdown-alert-missing, .markdown-alert-bug) {
        --nsc-alert-accent: #f87171; --nsc-alert-bg: rgba(239, 68, 68, 0.15);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-important, .markdown-alert-example) {
        --nsc-alert-accent: #a78bfa; --nsc-alert-bg: rgba(139, 92, 246, 0.15);
      }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) .markdown-alert:is(.markdown-alert-quote, .markdown-alert-cite) {
        --nsc-alert-accent: #94a3b8; --nsc-alert-bg: rgba(148, 163, 184, 0.14);
      }
      .nsc-bubble kbd,
      .nsc-thread-content kbd,
      .nsc-u-preview kbd {
        display: inline-block; padding: 1px 5px; font-size: 11px; font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        border: 1px solid var(--nsc-border); border-bottom-width: 2px;
        border-radius: 5px; background: var(--nsc-bg-card); color: var(--nsc-text);
      }
      .nsc-bubble mark,
      .nsc-thread-content mark,
      .nsc-u-preview mark {
        padding: 0 3px; border-radius: 3px;
        background: rgba(250, 204, 21, 0.38); color: inherit;
      }
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3, .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3, .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6,
      .nsc-u-preview h1, .nsc-u-preview h2, .nsc-u-preview h3, .nsc-u-preview h4, .nsc-u-preview h5, .nsc-u-preview h6 {
        margin: 8px 0 5px; font-weight: 700; line-height: 1.42;
      }
      .nsc-bubble h1, .nsc-thread-content h1, .nsc-u-preview h1 { font-size: 1.28em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h2, .nsc-thread-content h2, .nsc-u-preview h2 { font-size: 1.15em; padding-bottom: 4px; border-bottom: 1px solid var(--nsc-border); }
      .nsc-bubble h3, .nsc-thread-content h3, .nsc-u-preview h3 { font-size: 1.06em; }
      .nsc-bubble h4, .nsc-bubble h5, .nsc-bubble h6,
      .nsc-thread-content h4, .nsc-thread-content h5, .nsc-thread-content h6,
      .nsc-u-preview h4, .nsc-u-preview h5, .nsc-u-preview h6 {
        font-size: 1em; color: var(--nsc-text);
      }
      body.nsc-app-active :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) :is(h1, h2, h3),
      .nsc-bubble h1, .nsc-bubble h2, .nsc-bubble h3,
      .nsc-thread-content h1, .nsc-thread-content h2, .nsc-thread-content h3,
      .nsc-u-preview h1, .nsc-u-preview h2, .nsc-u-preview h3 { color: #0e8a4d !important; }
      body.nsc-app-active.nsc-theme-dusk :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) :is(h1, h2, h3) { color: #15803d !important; }
      body.nsc-app-active.dark-layout :is(.nsc-bubble, .nsc-thread-content, .nsc-u-preview) :is(h1, h2, h3) { color: #34d399 !important; }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) :is(h1, h2, h3),
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) :is(h1, h2, h3),
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) :is(h1, h2, h3),
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) :is(h1, h2, h3),
      body.nsc-app-active.dark-layout .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) :is(h1, h2, h3),
      body.nsc-app-active.dark-layout .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) :is(h1, h2, h3) {
        color: var(--nsc-bubble-self-heading, #bbf7d0) !important;
      }
      body.nsc-app-active .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) :is(h4, h5, h6),
      body.nsc-app-active .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) :is(h4, h5, h6) {
        color: var(--nsc-bubble-self-text, #ffffff) !important;
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3),
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3) {
        color: #0e8a4d !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3),
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3) {
        color: #15803d !important;
      }
      body.nsc-app-active.dark-layout .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3),
      body.nsc-app-active.dark-layout .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h1, h2, h3) {
        color: #34d399 !important;
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h4, h5, h6),
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) :is(h4, h5, h6) {
        color: var(--nsc-text) !important;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h1,
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) h2,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h1,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) h2 {
        border-bottom-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.28));
      }
      .nsc-bubble hr, .nsc-thread-content hr, .nsc-u-preview hr {
        border: none; border-top: 1px solid var(--nsc-border); margin: 10px 0;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) hr,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) hr {
        border-top-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.28));
      }
      .nsc-bubble ul, .nsc-thread-content ul,
      .nsc-u-preview ul {
        margin: 6px 0; padding-left: 22px; list-style: disc outside !important;
      }
      .nsc-bubble ol, .nsc-thread-content ol,
      .nsc-u-preview ol {
        margin: 6px 0; padding-left: 22px; list-style: decimal outside !important;
      }
      .nsc-bubble ul ul, .nsc-thread-content ul ul, .nsc-u-preview ul ul { list-style-type: circle !important; }
      .nsc-bubble ul ul ul, .nsc-thread-content ul ul ul, .nsc-u-preview ul ul ul { list-style-type: square !important; }
      .nsc-bubble li, .nsc-thread-content li,
      .nsc-u-preview li {
        display: list-item !important; margin: 3px 0;
      }
      .nsc-bubble li:has(> input[type="checkbox"]),
      .nsc-thread-content li:has(> input[type="checkbox"]),
      .nsc-u-preview li:has(> input[type="checkbox"]) {
        list-style: none !important; margin-left: -14px;
      }
      .nsc-bubble li > input[type="checkbox"],
      .nsc-thread-content li > input[type="checkbox"],
      .nsc-u-preview li > input[type="checkbox"] {
        accent-color: var(--nsc-accent); margin-right: 6px; vertical-align: -1px;
      }
      .nsc-bubble code:not(pre code),
      .nsc-thread-content code:not(pre code),
      .nsc-u-preview code:not(pre code) {
        background: rgba(0, 0, 0, 0.055); color: #c7254e;
        padding: 1px 5px; border-radius: 5px; font-size: 0.9em;
      }
      body.dark-layout .nsc-u-preview code:not(pre code) {
        background: rgba(255, 255, 255, 0.10); color: #e5e7eb;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-bubble code:not(pre code),
      body.nsc-app-active.nsc-theme-dusk .nsc-thread-content code:not(pre code),
      body.nsc-app-active.nsc-theme-dusk .nsc-u-preview code:not(pre code) {
        background: rgba(120, 88, 52, 0.11); color: #9a3412;
      }
      .nsc-msg.is-self .nsc-bubble details:not(.markdown-alert),
      .nsc-thread-item.is-self-thread .nsc-thread-content details:not(.markdown-alert) {
        background: var(--nsc-bg-card); color: var(--nsc-text); border-color: var(--nsc-border);
      }
      .nsc-msg.is-self .nsc-bubble .markdown-alert,
      .nsc-thread-item.is-self-thread .nsc-thread-content .markdown-alert {
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border-color: var(--nsc-border);
        border-left-color: var(--nsc-alert-accent, var(--nsc-accent));
      }
      .nsc-msg.is-self .nsc-bubble table:not(.nsc-table-wrap table),
      .nsc-thread-item.is-self-thread .nsc-thread-content table:not(.nsc-table-wrap table) {
        background: var(--nsc-bg-card); color: var(--nsc-text); border-radius: 8px; overflow: hidden;
      }
      .nsc-msg.is-self .nsc-bubble mark,
      .nsc-thread-item.is-self-thread .nsc-thread-content mark {
        background: #fde047; color: #1d1d1f;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) blockquote,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) blockquote {
        color: var(--nsc-bubble-self-text, #ffffff);
        background: var(--nsc-bubble-self-quote-bg, rgba(0, 0, 0, 0.18));
        border-left-color: var(--nsc-bubble-self-border, rgba(255, 255, 255, 0.85));
      }
      .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs) blockquote,
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs) blockquote {
        color: var(--nsc-muted);
        color: color-mix(in srgb, var(--nsc-text) 80%, var(--nsc-muted));
        background: var(--nsc-quote-bg);
        border-left-color: var(--nsc-accent);
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) code:not(pre code),
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) code:not(pre code) {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.20)) !important;
        color: var(--nsc-bubble-self-text, #ffffff) !important;
        padding: 1px 5px;
        border-radius: 5px;
      }
      .nsc-msg.is-self .nsc-bubble :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) code:not(pre code),
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(details, .markdown-alert, .nsk-magic-tabs, .nsc-table-wrap) code:not(pre code) {
        background: var(--nsc-hover) !important;
        color: var(--nsc-text) !important;
      }
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble pre:not(.nsc-ansi-pre),
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content pre:not(.nsc-ansi-pre) {
        background: rgba(15, 23, 42, 0.42) !important;
        color: #f8fafc !important;
        border-color: rgba(255, 255, 255, 0.16);
      }
      body.nsc-app-active #nsc-app-shell ::selection,
      body.nsc-app-active .nsc-base-modal ::selection,
      body.nsc-app-active .nsc-profile-modal ::selection,
      body.nsc-app-active .nsc-space-modal ::selection,
      body.nsc-app-active .nsc-hub-modal ::selection,
      body.nsc-app-active .nsc-newpost-modal ::selection,
      body.nsc-app-active .nsc-app-modal ::selection {
        background: var(--nsc-sel-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-fg, #1d1d1f);
      }
      body.nsc-app-active .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: var(--nsc-sel-code-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-code-fg, #1e293b);
      }
      body.nsc-app-active .nsc-bubble pre.nsc-ansi-pre ::selection,
      body.nsc-app-active .nsc-thread-content pre.nsc-ansi-pre ::selection {
        background: rgba(56, 189, 248, 0.36);
        color: #ffffff;
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble ::selection,
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content ::selection {
        background: var(--nsc-sel-self-bg, rgba(15, 23, 42, 0.44));
        color: var(--nsc-sel-self-fg, #ffffff);
      }
      body.nsc-app-active .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, table, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) ::selection,
      body.nsc-app-active .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, table, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) ::selection {
        background: var(--nsc-sel-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-fg, #1d1d1f);
      }
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active:not(.nsc-custom-theme-on) .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: rgba(56, 189, 248, 0.36);
        color: #ffffff;
      }
      body.nsc-app-active.nsc-custom-theme-on .nsc-msg.is-self .nsc-bubble pre:not(.nsc-ansi-pre) ::selection,
      body.nsc-app-active.nsc-custom-theme-on .nsc-thread-item.is-self-thread .nsc-thread-content pre:not(.nsc-ansi-pre) ::selection {
        background: var(--nsc-sel-code-bg, rgba(0, 122, 255, 0.24));
        color: var(--nsc-sel-code-fg, #1e293b);
      }
      a.nsc-floor-ref {
        display: inline-block; padding: 0 5px; margin: 0 1px; border-radius: 5px;
        background: var(--nsc-fc-bg, var(--nsc-accent-soft));
        color: var(--nsc-fc-fg, var(--nsc-accent)) !important;
        font-weight: 600; font-size: 12px; text-decoration: none !important; cursor: pointer;
        transition: box-shadow 0.14s ease, filter 0.14s ease;
      }
      .nsc-bubble:where(.nsc-msg.is-self > .nsc-msg-main > .nsc-bubble-row > .nsc-bubble) a.nsc-floor-ref,
      .nsc-thread-content:where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a.nsc-floor-ref {
        background: var(--nsc-bubble-self-chip-bg, rgba(255, 255, 255, 0.22));
        color: var(--nsc-bubble-self-text, #ffffff) !important;
      }
      .nsc-msg.is-self .nsc-bubble :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a.nsc-floor-ref,
      .nsc-thread-item.is-self-thread .nsc-thread-content :is(.nsc-table-wrap, details, .markdown-alert, .nsk-magic-tabs, .nsc-sd-card, .nsc-vote-card) a.nsc-floor-ref {
        background: var(--nsc-fc-bg, var(--nsc-accent-soft));
        color: var(--nsc-fc-fg, var(--nsc-accent)) !important;
      }
      a.nsc-floor-ref:hover,
      a.nsc-floor-ref.is-floor-hover {
        text-decoration: underline !important;
        box-shadow: 0 0 0 1.5px var(--nsc-fc-bd, var(--nsc-accent));
      }

      /* TG / macOS 风格：赞/鸡腿/踩/评论有数据时直接显示轻质紧凑徽章 */
      .nsc-reactions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .nsc-reactions:empty { display: none; }
      .nsc-react-pill {
        display: inline-flex; align-items: center; gap: 3.5px;
        padding: 2px 7px; border-radius: var(--nsc-control-radius);
        border: 1px solid transparent; background: var(--nsc-hover);
        color: var(--nsc-muted); font-size: 11px; font-weight: 600; cursor: pointer;
        transition: all 0.14s ease;
      }
      .nsc-react-pill svg { width: 11.5px; height: 11.5px; flex: 0 0 11.5px; }
      .nsc-react-pill.is-like { color: var(--nsc-accent); }
      .nsc-react-pill.is-leg { color: #d97706; }
      .nsc-react-pill.is-dislike { color: #ff3b30; }
      .nsc-react-pill.is-reply { color: var(--nsc-muted); }
      .nsc-react-pill.is-voted { background: var(--nsc-accent-soft); border-color: var(--nsc-accent); }
      .nsc-react-pill.is-leg.is-voted { background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.45); }
      .nsc-react-pill.is-dislike.is-voted { background: rgba(255, 59, 48, 0.12); border-color: rgba(255, 59, 48, 0.35); }
      .nsc-react-pill:hover { border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-react-pill.is-dislike:hover { border-color: rgba(255, 59, 48, 0.45); color: #ff3b30; background: rgba(255, 59, 48, 0.10); }

      /* 无外框 macOS SF Symbols 悬停操作条：悬停 0.5 秒后自然淡入 */
      .nsc-hover-bar {
        display: inline-flex; align-items: center; gap: 2px; padding: 0; margin-left: 4px;
        background: transparent; border: none; box-shadow: none;
        opacity: 0; visibility: hidden; pointer-events: none;
        transition: opacity 0.12s ease 0s, visibility 0s linear 0.12s;
        white-space: nowrap; flex: 0 0 auto;
      }
      .nsc-msg:hover > .nsc-msg-main > .nsc-msg-meta > .nsc-hover-bar,
      .nsc-msg:focus-within > .nsc-msg-main > .nsc-msg-meta > .nsc-hover-bar,
      .nsc-msg-meta:hover > .nsc-hover-bar,
      .nsc-thread-item:hover > .nsc-thread-body > .nsc-thread-meta > .nsc-hover-bar,
      .nsc-thread-item:focus-within > .nsc-thread-body > .nsc-thread-meta > .nsc-hover-bar,
      .nsc-thread-meta:hover > .nsc-hover-bar {
        opacity: 1; visibility: visible; pointer-events: auto;
        transition: opacity 0.18s ease 0.5s, visibility 0s linear 0.5s;
      }
      @media (hover: none) {
        .nsc-hover-bar { opacity: 0.92; visibility: visible; pointer-events: auto; transition: none; }
      }
      .nsc-hb-btn {
        border: none; background: transparent; color: var(--nsc-muted);
        height: 21px; width: 22px; padding: 0; border-radius: var(--nsc-control-radius);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; line-height: 1; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-hb-btn svg { width: 12.5px; height: 12.5px; }
      .nsc-hb-btn:hover { background: var(--nsc-accent-soft); color: var(--nsc-accent); }
      .nsc-hb-btn.is-leg:hover { background: rgba(245, 158, 11, 0.15); color: #d97706; }
      .nsc-hb-btn.is-dislike:hover,
      .nsc-hb-btn.is-dislike.is-active { background: rgba(255, 59, 48, 0.12); color: #ff3b30; }
      .nsc-hb-btn.is-pin:hover,
      .nsc-hb-btn.is-pin.is-active { background: rgba(255, 59, 48, 0.13); color: #ff3b30; }
      .nsc-hb-btn.is-active { background: var(--nsc-accent-soft); color: var(--nsc-accent); }

      .nsc-msg.has-thread .nsc-msg-main { flex: 1 1 auto; max-width: calc(100% - 54px); }
      .nsc-thread-wrap {
        margin: 6px auto 2px; padding: 10px 12px; background: var(--nsc-thread-bg);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        display: flex; flex-direction: column; gap: 9px;
        width: min(94%, 640px); box-sizing: border-box; align-self: center;
      }
      .nsc-thread-wrap.is-collapsed { display: none; }
      .nsc-thread-item { display: flex; align-items: flex-start; gap: 8px; position: relative; max-width: 100%; }
      .nsc-thread-item.is-right { flex-direction: row-reverse; }
      .nsc-thread-item img.nsc-t-avatar { width: 28px; height: 28px; border-radius: 50%; flex: 0 0 28px; object-fit: cover; margin-top: 2px; cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,0.10); }
      .nsc-thread-body { flex: 0 1 auto; max-width: 82%; min-width: 0; font-size: 13px; line-height: 1.5; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
      .nsc-thread-item.is-right .nsc-thread-body { align-items: flex-end; }
      .nsc-thread-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; font-size: 11px; color: var(--nsc-muted); }
      .nsc-thread-item.is-right .nsc-thread-meta { flex-direction: row-reverse; }
      .nsc-thread-content {
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 12px 12px 12px 4px;
        padding: 6px 10px; width: fit-content; max-width: 100%; word-break: break-word;
      }
      .nsc-thread-item.is-op-thread .nsc-thread-content { background: var(--nsc-bubble-op); border-color: rgba(245, 158, 11, 0.26); }
      .nsc-thread-item.is-right .nsc-thread-content { border-radius: 12px 12px 4px 12px; }
      .nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content {
        background: var(--nsc-bubble-self);
        background: linear-gradient(180deg, color-mix(in srgb, var(--nsc-bubble-self) 86%, #ffffff) 0%, var(--nsc-bubble-self) 100%);
        color: var(--nsc-bubble-self-text, #fff); border-color: transparent;
      }
      :where(.nsc-thread-item.is-self-thread > .nsc-thread-body > .nsc-thread-content) a:not([href]) { color: var(--nsc-bubble-self-text, #ffffff); }
      .nsc-thread-content p { margin: 3px 0; }
      .nsc-thread-content > p:first-child { margin-top: 0; }
      .nsc-thread-content > p:last-child { margin-bottom: 0; }

      .nsc-chat-stage {
        position: relative; flex: 1; min-height: 0;
        display: flex; flex-direction: column; overflow: hidden; overflow: clip;
      }
      .nsc-chat-stage.has-page-rail .nsc-chat-messages {
        padding-right: 48px;
      }
      #nsc-app-shell.is-right-collapsed .nsc-chat-stage.has-page-rail .nsc-chat-messages {
        padding-right: 58px;
      }

      .nsc-composer-dock {
        border-top: 1px solid var(--nsc-border);
        background: var(--nsc-bg-right);
        padding: 4px 6px 5px;
        flex: 0 0 auto;
        position: relative;
        z-index: 50;
        overflow-anchor: none;
      }
      .nsc-composer-box,
      .nsc-composer-dock .md-editor,
      #nsc-np-editor-host .md-editor,
      #nsc-edit-editor-host .md-editor {
        border: 1px solid var(--nsc-border) !important;
        border-radius: 10px !important;
        background: var(--nsc-bg-card) !important;
        overflow: visible !important;
        box-shadow: 0 1px 3px rgba(0,0,0,0.03);
        transition: border-color 0.16s ease, box-shadow 0.16s ease !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        box-sizing: border-box !important;
        position: relative !important;
      }
      .nsc-composer-box:focus-within,
      .nsc-composer-dock .md-editor:focus-within,
      #nsc-np-editor-host .md-editor:focus-within,
      #nsc-edit-editor-host .md-editor:focus-within {
        border-color: var(--nsc-accent) !important;
        box-shadow: 0 0 0 2.5px var(--nsc-accent-soft) !important;
      }
      .nsc-composer-dock #editor-body,
      #nsc-np-editor-host #editor-body,
      #nsc-edit-editor-host #editor-body { background: transparent !important; position: static !important; margin: 0 !important; padding: 0 !important; }
      .nsc-composer-dock #cm-editor-wrapper,
      .nsc-composer-dock .content-area,
      .nsc-composer-dock .split-view-container,
      #nsc-np-editor-host #cm-editor-wrapper,
      #nsc-np-editor-host .content-area,
      #nsc-np-editor-host .split-view-container,
      #nsc-edit-editor-host #cm-editor-wrapper,
      #nsc-edit-editor-host .content-area,
      #nsc-edit-editor-host .split-view-container {
        min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 0 !important;
      }

      .nsc-composer-dock .tab-select.window_header,
      #nsc-np-editor-host .tab-select.window_header,
      #nsc-edit-editor-host .tab-select.window_header {
        display: flex !important; align-items: center !important; flex-wrap: nowrap !important; gap: 3px !important;
        width: 100% !important; box-sizing: border-box !important;
        padding: 2px 8px !important; height: auto !important; min-height: 25px !important;
        overflow-x: auto !important; scrollbar-width: none !important;
        background: var(--nsc-hover) !important; border-bottom: 1px solid var(--nsc-border) !important;
        border-radius: 10px 10px 0 0 !important;
      }
      .nsc-composer-dock .tab-select.window_header .editor-top-button,
      #nsc-np-editor-host .tab-select.window_header .editor-top-button,
      #nsc-edit-editor-host .tab-select.window_header .editor-top-button {
        padding: 2px 5px !important; margin: 0 1px !important; flex: 0 0 auto !important;
        border-radius: 5px !important;
      }
      .nsc-composer-dock .tab-select.window_header::-webkit-scrollbar,
      .nsc-composer-dock .mde-toolbar::-webkit-scrollbar,
      #nsc-np-editor-host .tab-select.window_header::-webkit-scrollbar,
      #nsc-np-editor-host .mde-toolbar::-webkit-scrollbar,
      #nsc-edit-editor-host .tab-select.window_header::-webkit-scrollbar,
      #nsc-edit-editor-host .mde-toolbar::-webkit-scrollbar { display: none !important; }
      .nsc-composer-dock .tab-select.window_header .tab-option,
      #nsc-np-editor-host .tab-select.window_header .tab-option { padding: 2px 7px !important; font-size: 11.5px !important; cursor: pointer; white-space: nowrap !important; flex: 0 0 auto !important; }
      .nsc-composer-dock .tab-select.window_header > div[style*="margin-left: auto"],
      #nsc-np-editor-host .tab-select.window_header > div[style*="margin-left: auto"] { display: none !important; }

      .nsc-composer-dock .tab-select.window_header .expression,
      #nsc-np-editor-host .tab-select.window_header .expression {
        display: inline-flex !important; align-items: center !important; flex-wrap: nowrap !important; gap: 2px !important;
        background: transparent !important; border: none !important; padding: 0 !important; margin: 0 auto 0 8px !important;
        flex: 0 0 auto !important;
      }
      .nsc-composer-dock .tab-select.window_header .expression .exp-item,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item {
        padding: 2px 7px !important;
        border: none !important;
        background: transparent !important;
        border-radius: 0 !important;
        font-size: 11.5px !important;
        font-weight: 500 !important;
        color: var(--nsc-muted) !important;
        cursor: pointer !important;
        border-bottom: 2px solid transparent !important;
        transition: none !important;
        white-space: nowrap !important;
        flex: 0 0 auto !important;
      }
      .nsc-composer-dock .tab-select.window_header .expression .exp-item:hover,
      .nsc-composer-dock .tab-select.window_header .expression .exp-item.active,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item:hover,
      #nsc-np-editor-host .tab-select.window_header .expression .exp-item.active {
        color: var(--nsc-accent) !important;
        background: transparent !important;
        border-bottom-color: var(--nsc-accent) !important;
        font-weight: 600 !important;
      }

      .nsc-mde-toolbar,
      .nsc-composer-dock .mde-toolbar,
      #nsc-np-editor-host .mde-toolbar {
        display: flex; align-items: center !important; flex-wrap: wrap !important; gap: 2px !important; row-gap: 3px !important;
        padding: 3px 6px !important; height: auto !important; min-height: 26px !important;
        background: rgba(0, 122, 255, 0.035) !important;
        overflow: visible !important; position: relative !important;
        border-bottom: 1px solid var(--nsc-border) !important;
      }
      /* 外部 NodeImage 与 Nodeseek Max-iSen 工具栏兼容：单行整洁对齐 + 下拉防裁切 */
      .nsc-composer-dock .mde-toolbar .nodeimage-toolbar-container,
      #nsc-np-editor-host .mde-toolbar .nodeimage-toolbar-container {
        margin-left: auto !important; flex: 0 0 auto !important;
        display: inline-flex !important; align-items: center !important; gap: 4px !important;
        height: 22px !important; width: auto !important; padding: 0 6px !important;
        border-radius: 5px !important; font-size: 11px !important; line-height: 1 !important;
        white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar .nodeimage-toolbar-container #nodeimage-status,
      #nsc-np-editor-host .mde-toolbar .nodeimage-toolbar-container #nodeimage-status,
      .nsc-composer-dock .mde-toolbar .nodeimage-login-btn,
      #nsc-np-editor-host .mde-toolbar .nodeimage-login-btn {
        font-size: 11px !important; line-height: 1 !important; padding: 2px 5px !important;
        margin: 0 !important; white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar.has-ext-ni .nsc-mde-ni-btn,
      #nsc-np-editor-host .mde-toolbar.has-ext-ni .nsc-mde-ni-btn {
        margin-left: 2px !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-wrapper.toolbar-item,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-wrapper.toolbar-item {
        width: 24px !important; height: 22px !important; margin-left: 2px !important;
        position: relative !important; display: inline-flex !important;
        align-items: center !important; justify-content: center !important; flex: 0 0 auto !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-btn,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-btn {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: 100% !important; height: 100% !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-dropdown,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-dropdown {
        left: auto !important; right: 0 !important; top: calc(100% + 4px) !important;
        z-index: 9700 !important; min-width: 152px !important; max-width: 220px !important;
        background: var(--nsc-bg-card) !important; color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important; border-radius: 8px !important;
        box-shadow: var(--nsc-shadow) !important; padding: 4px !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-dropdown {
        top: auto !important; bottom: calc(100% + 4px) !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-item,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-item {
        color: var(--nsc-text) !important; border-radius: 5px !important; padding: 5px 8px !important;
        font-size: 12px !important; white-space: nowrap !important;
      }
      .nsc-composer-dock .mde-toolbar .callout-inserter-item:hover,
      #nsc-np-editor-host .mde-toolbar .callout-inserter-item:hover {
        background: var(--nsc-hover) !important; color: var(--nsc-accent) !important;
      }
      .nsc-mde-toolbar.is-toolbar-hidden,
      .nsc-composer-dock .mde-toolbar.is-toolbar-hidden,
      #nsc-np-editor-host .mde-toolbar.is-toolbar-hidden,
      #nsc-edit-editor-host .mde-toolbar.is-toolbar-hidden {
        display: none !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-toolbar,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar {
        background: rgba(184, 98, 28, 0.055) !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-toolbar,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar {
        background: rgba(255, 255, 255, 0.035) !important;
      }
      .nsc-mde-btn,
      .nsc-composer-dock .mde-toolbar .toolbar-item,
      #nsc-np-editor-host .mde-toolbar .toolbar-item {
        display: inline-flex !important; align-items: center !important; justify-content: center !important;
        width: 24px !important; height: 22px !important; padding: 0 !important; border-radius: 6px !important;
        flex: 0 0 auto !important; position: relative;
        border: none; background: transparent;
        color: rgba(0, 110, 230, 0.88) !important; transition: background 0.12s ease, color 0.12s ease !important; cursor: pointer; font-size: 11.5px; font-weight: 700;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-btn,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar .toolbar-item,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar .toolbar-item {
        color: #a85513 !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-btn,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar .toolbar-item,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar .toolbar-item {
        color: #60a5fa !important;
      }
      .nsc-mde-btn:hover,
      .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(0, 122, 255, 0.12) !important; color: #0055cc !important;
      }
      body.nsc-app-active.nsc-theme-dusk .nsc-mde-btn:hover,
      body.nsc-app-active.nsc-theme-dusk .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      body.nsc-app-active.nsc-theme-dusk #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(184, 98, 28, 0.15) !important; color: #84400c !important;
      }
      body.nsc-app-active.dark-layout .nsc-mde-btn:hover,
      body.nsc-app-active.dark-layout .nsc-composer-dock .mde-toolbar .toolbar-item:hover,
      body.nsc-app-active.dark-layout #nsc-np-editor-host .mde-toolbar .toolbar-item:hover {
        background: rgba(56, 139, 253, 0.20) !important; color: #93c5fd !important;
      }
      .nsc-mde-btn[data-snip="tip"],
      .toolbar-item[data-snip="tip"] { color: #16a34a !important; }
      .nsc-mde-btn[data-snip="note"],
      .toolbar-item[data-snip="note"] { color: #0284c7 !important; }
      .nsc-mde-btn[data-snip="warn"],
      .toolbar-item[data-snip="warn"] { color: #ea580c !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="tip"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="tip"] { color: #4ade80 !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="note"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="note"] { color: #38bdf8 !important; }
      body.nsc-app-active.dark-layout .nsc-mde-btn[data-snip="warn"],
      body.nsc-app-active.dark-layout .toolbar-item[data-snip="warn"] { color: #fb923c !important; }
      .nsc-composer-dock .mde-toolbar .toolbar-item svg,
      #nsc-np-editor-host .mde-toolbar .toolbar-item svg,
      .nsc-mde-btn svg { width: 14px !important; height: 14px !important; }
      .nsc-composer-dock .mde-toolbar .sep,
      #nsc-np-editor-host .mde-toolbar .sep {
        width: 1px; height: 13px; background: var(--nsc-border); margin: 0 3px; flex: 0 0 1px;
      }
      .nsc-mde-ni-btn .nsc-ni-dot {
        position: absolute; top: 2px; right: 2px; width: 5px; height: 5px;
        border-radius: 50%; border: 1px solid var(--nsc-bg-card);
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .CodeMirror {
        height: 132px !important; min-height: 132px !important; max-height: 132px !important;
        font-size: 13px !important; line-height: 20px !important;
        background: transparent !important; color: var(--nsc-text) !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .split-view-container {
        display: flex !important; flex-direction: row !important; align-items: stretch !important; width: 100% !important; min-width: 0 !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; overflow: hidden !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important;
        height: 132px !important; min-height: 132px !important; max-height: 132px !important;
        overflow-y: auto !important; overflow-x: hidden !important; padding: 7px 11px !important; box-sizing: border-box !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .CodeMirror,
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .CodeMirror {
        height: 220px !important; min-height: 200px !important; max-height: 44vh !important;
        font-size: 13.5px !important; line-height: 21px !important;
        background: transparent !important; color: var(--nsc-text) !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .split-view-container,
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .split-view-container {
        display: flex !important; flex-direction: row !important; align-items: stretch !important; width: 100% !important; min-width: 0 !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor:not(.fullscreen) #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; overflow: hidden !important;
      }
      #nsc-np-editor-host .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor:not(.fullscreen) .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important;
        min-height: 200px !important; max-height: 44vh !important;
        overflow-y: auto !important; overflow-x: hidden !important; padding: 10px 12px !important; box-sizing: border-box !important;
      }
      .nsc-composer-dock .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]),
      #nsc-np-editor-host .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]),
      #nsc-edit-editor-host .md-editor #cm-editor-wrapper:not([style*="display: none"]) + .markHtml-wrapper:not([style*="display: none"]) {
        border-left: 1px solid var(--nsc-border) !important;
      }
      .nsc-composer-dock .CodeMirror-lines,
      #nsc-np-editor-host .CodeMirror-lines,
      #nsc-edit-editor-host .CodeMirror-lines { padding: 4px 0 !important; }
      .nsc-composer-dock .CodeMirror-linenumber { line-height: 20px !important; }
      #nsc-np-editor-host .CodeMirror-linenumber,
      #nsc-edit-editor-host .CodeMirror-linenumber { line-height: 21px !important; }
      .nsc-composer-dock .CodeMirror textarea,
      #nsc-np-editor-host .CodeMirror textarea,
      #nsc-edit-editor-host .CodeMirror textarea { overflow: hidden !important; }
      #nsc-np-editor-host .nsc-fallback-textarea,
      #nsc-edit-editor-host .nsc-fallback-textarea {
        height: 220px; min-height: 200px; max-height: 44vh; resize: vertical; padding: 10px 12px; font-size: 13.5px; line-height: 1.55;
      }
      #nsc-np-editor-host .nsc-u-preview,
      #nsc-edit-editor-host .nsc-u-preview { height: 220px; min-height: 200px; max-height: 44vh; }
      #nsc-np-editor-host .md-editor .topic-select .submit.btn,
      #nsc-edit-editor-host .md-editor .topic-select .submit.btn { display: none !important; }
      .nsc-fallback-textarea {
        width: 100%; box-sizing: border-box; height: 132px; min-height: 132px; max-height: 132px;
        border: none; outline: none; resize: none;
        padding: 7px 10px; font-size: 13px; line-height: 1.5; background: transparent; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      /* 表情面板：48px 大表情，严格 2 行显示（128px 含 1px 边框与 6px 内边距，row-gap 6px 整行步进 60px + scroll-snap 杜绝半截露头） */
      .nsc-composer-dock .exp-container.cur-sticker-group-null,
      .nsc-composer-dock .exp-container:empty,
      #nsc-np-editor-host .exp-container.cur-sticker-group-null,
      #nsc-np-editor-host .exp-container:empty,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-null,
      #nsc-edit-editor-host .exp-container:empty {
        display: none !important;
      }
      .nsc-composer-dock .exp-container,
      #nsc-np-editor-host .exp-container,
      #nsc-edit-editor-host .exp-container {
        position: absolute !important; bottom: calc(100% + 4px) !important; left: 6px !important; right: 6px !important;
        z-index: 260 !important; box-sizing: border-box !important;
        display: grid !important; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr)) !important;
        column-gap: 6px !important; row-gap: 6px !important; justify-items: center !important; align-items: center !important;
        padding: 6px 8px !important;
        height: 128px !important; min-height: 128px !important; max-height: 128px !important;
        overflow-y: auto !important; overflow-x: hidden !important;
        scroll-snap-type: y mandatory !important; scroll-padding-top: 6px !important;
        background: var(--nsc-bg-card) !important; border: 1px solid var(--nsc-border) !important;
        border-radius: 12px !important; box-shadow: 0 12px 32px rgba(0,0,0,0.18) !important;
        backdrop-filter: blur(20px) !important; animation: none !important; transition: none !important;
      }
      #nsc-np-editor-host .exp-container {
        bottom: calc(100% + 4px) !important; top: auto !important;
      }
      .nsc-newpost-modal:not([data-nsc-screen="wide"]) #nsc-edit-editor-host .exp-container {
        bottom: calc(100% + 4px) !important; top: auto !important;
      }
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host .exp-container {
        top: 32px !important; bottom: auto !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-app {
        left: var(--nsc-app-pop-left, auto) !important;
        right: var(--nsc-app-pop-right, 12px) !important;
        width: fit-content !important; min-width: 0 !important; max-width: calc(100% - 12px) !important;
        height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important;
        scroll-snap-type: none !important;
        display: inline-flex !important; align-items: center !important; flex-wrap: nowrap !important;
        gap: 6px !important; padding: 5px 8px !important; border-radius: 12px !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-app > *,
      #nsc-np-editor-host .exp-container.cur-sticker-group-app > *,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-app > * {
        margin: 0 !important; flex: 0 0 auto !important;
      }
      .nsc-u-app-sticker {
        width: 48px; height: 48px; padding: 4px; border: none; border-radius: 9px;
        background: transparent; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: background 0.12s ease, transform 0.12s ease;
      }
      .nsc-u-app-sticker:hover {
        background: var(--nsc-accent-soft);
        transform: translateY(-1px);
      }
      .nsc-u-app-sticker img,
      .nsc-u-app-sticker svg {
        width: 40px; height: 40px; object-fit: contain; display: block;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) img,
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app) video,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) img,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app) video,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app) img,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app) video {
        width: 48px !important; height: 48px !important; max-width: 48px !important; max-height: 48px !important;
        object-fit: contain !important; display: block !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app):not(.cur-sticker-group-dhj) > *,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app):not(.cur-sticker-group-dhj) > *,
      #nsc-edit-editor-host .exp-container:not(.cur-sticker-group-app):not(.cur-sticker-group-dhj) > *,
      .nsc-dhj-grid > button {
        width: 54px !important; height: 54px !important; box-sizing: border-box !important;
        padding: 3px !important; margin: 0 !important; border-radius: 8px !important; cursor: pointer !important;
        scroll-snap-align: start !important;
      }
      .nsc-composer-dock .exp-container:not(.cur-sticker-group-app):not(.cur-sticker-group-dhj) > *:hover,
      #nsc-np-editor-host .exp-container:not(.cur-sticker-group-app):not(.cur-sticker-group-dhj) > *:hover,
      .nsc-dhj-grid > button:hover {
        background: var(--nsc-accent-soft) !important;
      }
      .nsc-composer-dock .exp-container.cur-sticker-group-dhj,
      #nsc-np-editor-host .exp-container.cur-sticker-group-dhj,
      #nsc-edit-editor-host .exp-container.cur-sticker-group-dhj {
        display: flex !important; flex-direction: column !important;
        padding: 0 !important; gap: 0 !important;
        height: 158px !important; min-height: 158px !important; max-height: 158px !important;
        overflow: hidden !important; scroll-snap-type: none !important;
      }
      .nsc-dhj-grid {
        flex: 1 1 auto; min-height: 0; height: 126px; width: 100%; box-sizing: border-box;
        display: grid; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr));
        column-gap: 6px; row-gap: 6px; justify-items: center; align-items: center; align-content: start;
        padding: 6px 8px; overflow-y: auto; overflow-x: hidden;
        scroll-snap-type: y mandatory; scroll-padding-top: 6px;
      }
      .nsc-dhj-sync-bar {
        flex: 0 0 30px; height: 30px; width: 100%; box-sizing: border-box;
        padding: 0 10px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        background: var(--nsc-bg-elev, var(--nsc-bg-card));
        font-size: 11px; color: var(--nsc-muted);
      }
      .nsc-dhj-sync-status {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .nsc-dhj-sync-status.is-error { color: var(--nsc-danger, #ff3b30); }
      .nsc-dhj-sync-btn {
        flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px;
        height: 21px; padding: 0 8px; border-radius: var(--nsc-control-radius, 6px);
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card);
        color: var(--nsc-text); font-size: 11px; font-weight: 500; cursor: pointer;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .nsc-dhj-sync-btn:hover:not(:disabled) {
        border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      .nsc-dhj-sync-btn:disabled { opacity: 0.6; cursor: default; }
      .nsc-dhj-sync-btn svg { width: 12px !important; height: 12px !important; flex: 0 0 auto; }
      .nsc-dhj-sync-btn.is-syncing svg { animation: nsc-spin 0.9s linear infinite; }
      /* 阅读区回复框五档高度（xs/sm/md/lg/xl，-/+ 步进）与自动紧凑态 */
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="xs"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 56px !important; min-height: 56px !important; max-height: 56px !important;
      }
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="sm"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 84px !important; min-height: 84px !important; max-height: 84px !important;
      }
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="lg"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 188px !important; min-height: 188px !important; max-height: 188px !important;
      }
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea,
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-u-preview:not(.nsc-native-preview),
      #nsc-composer-dock[data-nsc-csize="xl"]:not(.is-compact) .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .markHtml-wrapper:not([style*="display: none"]) {
        height: 256px !important; min-height: 256px !important; max-height: 256px !important;
      }
      #nsc-composer-dock.is-compact .mde-toolbar,
      #nsc-composer-dock.is-compact .nsc-mde-toolbar,
      #nsc-composer-dock.is-compact .topic-select,
      #nsc-composer-dock.is-compact .nsc-composer-footer {
        display: none !important;
      }
      #nsc-composer-dock.is-compact .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .CodeMirror,
      #nsc-composer-dock.is-compact .md-editor:not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .nsc-fallback-textarea {
        height: 36px !important; min-height: 36px !important; max-height: 36px !important;
      }
      .nsc-composer-ctrl-wrap {
        display: inline-flex; align-items: center; gap: 1px; margin-left: auto; margin-right: 2px; flex: 0 0 auto;
      }
      .nsc-ch-btn,
      .nsc-cpin-btn {
        width: 21px; height: 21px; padding: 0; border-radius: 5px;
        border: none; background: transparent; color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease, opacity 0.12s ease;
      }
      .nsc-ch-btn svg,
      .nsc-cpin-btn svg { width: 13px; height: 13px; }
      .nsc-ch-btn:hover:not(:disabled),
      .nsc-cpin-btn:hover { background: var(--nsc-hover); color: var(--nsc-text); }
      .nsc-ch-btn:disabled { opacity: 0.28; cursor: default; }
      .nsc-cpin-btn { opacity: 0.62; }
      .nsc-cpin-btn:hover { opacity: 1; }
      .nsc-cpin-btn.is-pinned {
        opacity: 1; color: var(--nsc-accent);
        box-shadow: inset 0 -2px 0 var(--nsc-accent);
      }
      .nsc-mde-btn svg { width: 14px; height: 14px; }
      .nsc-mde-sep { width: 1px; height: 14px; background: var(--nsc-border); margin: 0 3px; flex: 0 0 1px; }
      .nsc-u-tab {
        padding: 2px 7px; font-size: 11.5px; font-weight: 500; color: var(--nsc-muted);
        border: none; border-bottom: 2px solid transparent; background: transparent; cursor: pointer;
        white-space: nowrap; flex: 0 0 auto;
      }
      .nsc-u-tab:hover { color: var(--nsc-text); }
      .nsc-u-tab.is-active { color: var(--nsc-text); font-weight: 700; border-bottom-color: var(--nsc-text); }
      .nsc-u-exp-tabs { display: inline-flex; align-items: center; flex-wrap: nowrap; gap: 2px; margin: 0 auto 0 8px; flex: 0 0 auto; }
      .nsc-u-exp-tab {
        padding: 2px 7px; border: none; border-bottom: 2px solid transparent; background: transparent;
        font-size: 11.5px; font-weight: 500; color: var(--nsc-muted); cursor: pointer; white-space: nowrap; flex: 0 0 auto;
      }
      .nsc-u-exp-tab:hover,
      .nsc-u-exp-tab.is-active { color: var(--nsc-accent); border-bottom-color: var(--nsc-accent); font-weight: 600; }
      .nsc-u-top-acts { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; flex: 0 0 auto; }
      .nsc-u-body { display: block; position: relative; }
      .nsc-u-body.is-split { display: grid; grid-template-columns: 1fr 1fr; }
      .nsc-u-body.is-split .nsc-u-preview { border-left: 1px solid var(--nsc-border); display: block; }
      .nsc-u-body.is-preview-only .nsc-fallback-textarea { display: none; }
      .nsc-u-body.is-preview-only .nsc-u-preview { display: block; }
      .nsc-u-preview {
        display: none; height: 132px; min-height: 132px; max-height: 132px; overflow-y: auto;
        padding: 7px 11px; font-size: 13px; line-height: 1.5; color: var(--nsc-text); word-break: break-word;
      }
      .markHtml-wrapper > .nsc-u-preview.nsc-native-preview {
        display: block; height: auto; min-height: 0; max-height: none;
        width: 100%; box-sizing: border-box; margin: 0; padding: 0; overflow: visible;
      }
      .nsc-u-preview p { margin: 3px 0; }
      .nsc-u-preview pre:not(.nsc-ansi-pre) { position: relative; max-width: 100%; padding: 7px 9px; border-radius: 7px; background: rgba(0,0,0,0.06); overflow-x: auto; }
      body.dark-layout .nsc-u-preview pre:not(.nsc-ansi-pre) { background: rgba(0,0,0,0.34); }
      .nsc-u-preview img { max-width: 100%; max-height: 110px; object-fit: contain; border-radius: 6px; }
      .nsc-u-preview img.sticker,
      .nsc-u-preview img[alt^="大黄鸡"] { height: 30px; width: auto; vertical-align: middle; }
      .nsc-u-preview img[src*="img.170705.xyz/images/小黄鸡/"],
      .nsc-u-preview img[src*="img.170705.xyz/images/%E5%B0%8F%E9%BB%84%E9%B8%A1/" i] {
        height: 48px !important; width: auto !important;
        max-width: 68px !important; max-height: 52px !important;
        vertical-align: middle; margin: 1px 2px; border-radius: 4px;
      }
      .nsc-u-preview blockquote { margin: 3px 0; padding: 3px 9px; border-left: 3px solid var(--nsc-accent); background: var(--nsc-quote-bg); border-radius: 4px; }
      body.nsc-app-active .markHtml-wrapper:has(> .nsc-native-preview) > :not(.nsc-native-preview) { display: none !important; }
      .nsc-u-preview .nsc-table-wrap { max-width: 100%; overflow-x: auto; }
      .nsc-u-preview table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 6px 0; }
      .nsc-u-preview th, .nsc-u-preview td { border: 1px solid var(--nsc-border); padding: 4px 7px; }
      .nsc-u-preview th { background: var(--nsc-hover); font-weight: 600; }
      body.nsc-app-active #nsc-app-shell:has(.nsc-composer-dock .fullscreen, .nsc-composer-dock .is-fullscreen, .nsc-composer-dock [data-nsc-screen="wide"]) {
        overflow: visible !important;
      }
      body.nsc-app-active .nsc-pane-chat:has(.nsc-composer-dock .fullscreen, .nsc-composer-dock .is-fullscreen, .nsc-composer-dock [data-nsc-screen="wide"]),
      body.nsc-app-active .nsc-composer-dock:has(.fullscreen, .is-fullscreen, [data-nsc-screen="wide"]) {
        backdrop-filter: none !important;
        isolation: auto !important;
        overflow: visible !important;
        z-index: 9350 !important;
      }
      .nsc-composer-dock :is(.nsc-composer-box, .md-editor):not(.fullscreen):not(.is-fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]):not([hidden]):not(.is-nsc-hidden):not([style*="display: none"]) {
        position: relative !important;
        top: auto !important; bottom: auto !important; left: auto !important; right: auto !important;
        transform: none !important;
        width: 100% !important; height: auto !important; min-height: 0 !important; max-height: none !important;
        display: block !important;
        box-shadow: 0 1px 3px rgba(0,0,0,0.03) !important;
        border-radius: 10px !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) #editor-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor #editor-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor #editor-body {
        height: auto !important; min-height: 0 !important; max-height: none !important;
        flex: 0 0 auto !important; display: block !important; overflow: visible !important;
      }
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .content-area,
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) .split-view-container,
      .nsc-composer-dock .md-editor:not(.fullscreen):not([data-nsc-screen="medium"]):not([data-nsc-screen="wide"]) #code-mirror-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor .content-area,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor .split-view-container,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host .md-editor #code-mirror-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor .content-area,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor .split-view-container,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host .md-editor #code-mirror-editor {
        flex: 0 0 auto !important; height: auto !important; min-height: 0 !important;
      }
      /* 阅读区底栏「中」屏：保持在原阅读栏原地增高（不飞跃居中） */
      .nsc-composer-dock .nsc-composer-box[data-nsc-screen="medium"]:not(.is-fullscreen),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"]:not(.fullscreen) {
        position: relative !important;
        width: 100% !important;
        height: min(48vh, 460px) !important;
        display: flex !important; flex-direction: column !important;
      }
      /* 阅读区底栏「宽」屏：以原底栏位置为基准原地向上向两侧展开 */
      .nsc-composer-dock .nsc-composer-box.is-fullscreen,
      .nsc-composer-dock .md-editor.fullscreen,
      .nsc-composer-dock .nsc-composer-box[data-nsc-screen="wide"],
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] {
        position: fixed !important; top: auto !important;
        bottom: var(--nsc-wide-bottom, 10px) !important;
        left: var(--nsc-wide-left, 50%) !important; right: auto !important;
        transform: var(--nsc-wide-tx, translateX(-50%)) !important;
        width: var(--nsc-wide-w, min(1320px, 94vw)) !important;
        height: min(74vh, 680px) !important;
        z-index: 9350 !important; border-radius: 14px !important;
        display: flex !important; flex-direction: column !important;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.28) !important;
      }
      .nsc-composer-dock .nsc-composer-box.is-fullscreen.is-wide,
      .nsc-composer-dock .md-editor.fullscreen.is-wide {
        height: min(78vh, 720px) !important;
      }
      /* 严格互斥隐藏置于中/宽/全屏规则之后，确保 PC 与移动端隐藏的兜底/原生编辑器绝不被 display:block/flex !important 覆写 */
      .nsc-composer-dock :is(.nsc-composer-box, .md-editor)[hidden],
      .nsc-composer-dock :is(.nsc-composer-box, .md-editor).is-nsc-hidden,
      #nsc-np-editor-host :is(.nsc-composer-box, .md-editor)[hidden],
      #nsc-np-editor-host :is(.nsc-composer-box, .md-editor).is-nsc-hidden {
        display: none !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #editor-body,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #editor-body,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #editor-body,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .md-editor #editor-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .md-editor #editor-body {
        flex: 1 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host #cm-editor-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host #cm-editor-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: 0 !important; min-height: 0 !important; height: 100% !important;
        overflow: hidden !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .content-area,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .content-area,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .content-area,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .content-area,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .content-area {
        flex: 1 !important; min-height: 0 !important; height: auto !important;
        display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen #code-mirror-editor,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] #code-mirror-editor,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] #code-mirror-editor,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host #code-mirror-editor,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host #code-mirror-editor {
        flex: 1 !important; min-height: 0 !important; height: 100% !important;
        display: flex !important; flex-direction: column !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .split-view-container,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .split-view-container,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .split-view-container,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .split-view-container,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .split-view-container {
        flex: 1 !important; min-height: 0 !important; height: auto !important; width: 100% !important; min-width: 0 !important;
        display: flex !important; flex-direction: row !important; align-items: stretch !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .CodeMirror,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .CodeMirror,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .CodeMirror,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .CodeMirror,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .CodeMirror {
        flex: 1 !important; height: 100% !important; min-height: 0 !important; max-height: none !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .markHtml-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .markHtml-wrapper:not([style*="display: none"]),
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .markHtml-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host .markHtml-wrapper:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host .markHtml-wrapper:not([style*="display: none"]) {
        flex: 1 1 0% !important; min-width: 0 !important; width: auto !important; min-height: 0 !important;
        height: 100% !important; max-height: none !important; overflow-y: auto !important; overflow-x: hidden !important;
        padding: 10px 12px !important; box-sizing: border-box !important;
      }
      .nsc-composer-dock .md-editor.fullscreen .topic-select,
      .nsc-composer-dock .md-editor[data-nsc-screen="medium"] .topic-select,
      .nsc-composer-dock .md-editor[data-nsc-screen="wide"] .topic-select,
      .nsc-newpost-modal[data-nsc-screen="medium"] .topic-select,
      .nsc-newpost-modal[data-nsc-screen="wide"] .topic-select {
        flex: 0 0 auto !important; margin-top: auto !important;
      }
      .nsc-composer-box.is-fullscreen .nsc-u-body,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-body,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-body,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-body {
        flex: 1; min-height: 0; display: flex; flex-direction: column;
      }
      .nsc-composer-box.is-fullscreen .nsc-u-body.is-split,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-body.is-split,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-body.is-split,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-body.is-split,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-body.is-split {
        display: grid; grid-template-columns: 1fr 1fr;
      }
      .nsc-composer-box.is-fullscreen .nsc-fallback-textarea,
      .nsc-composer-box.is-fullscreen .nsc-u-preview,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-fallback-textarea,
      .nsc-composer-box[data-nsc-screen="medium"] .nsc-u-preview,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-fallback-textarea,
      .nsc-composer-box[data-nsc-screen="wide"] .nsc-u-preview,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-fallback-textarea,
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-u-preview,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-fallback-textarea,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-u-preview {
        flex: 1 !important; height: 100% !important; min-height: 0 !important; max-height: none !important;
      }
      .nsc-composer-footer,
      .nsc-composer-dock .topic-select,
      #nsc-np-editor-host .topic-select,
      #nsc-edit-editor-host .topic-select {
        display: flex !important; align-items: center !important; justify-content: space-between !important;
        padding: 3px 8px !important; min-height: 26px !important; border-top: 1px solid var(--nsc-border) !important;
        background: var(--nsc-hover) !important; border-radius: 0 0 10px 10px !important;
      }
      .nsc-send-btn,
      .nsc-composer-dock .topic-select .submit.btn,
      #nsc-np-editor-host .topic-select .submit.btn,
      #nsc-edit-editor-host .topic-select .submit.btn {
        height: 23px !important; padding: 0 12px !important; font-size: 11.5px !important; font-weight: 600 !important;
        border-radius: 7px !important; background: var(--nsc-accent) !important; color: #fff !important;
        border: none !important; cursor: pointer;
      }
      .nsc-send-btn:disabled { opacity: 0.5; cursor: wait; }


      #nsc-lightbox {
        position: fixed; inset: 0; z-index: 10000; box-sizing: border-box;
        background: rgba(12, 14, 18, 0.88); backdrop-filter: blur(14px);
        display: none; flex-direction: column; align-items: center; justify-content: center; padding: 14px 16px;
        user-select: none; overflow: hidden;
      }
      #nsc-lightbox.is-open { display: flex; }
      .nsc-lightbox-stage {
        position: relative; display: flex; align-items: center; justify-content: center;
        flex: 1 1 auto; width: 100%; min-height: 0; overflow: hidden;
      }
      .nsc-lb-frame {
        position: relative; display: inline-flex; align-items: center; justify-content: center;
        max-width: calc(100% - 136px); max-height: 100%;
      }
      .nsc-lb-frame.is-zoomed { max-width: none; max-height: none; }
      #nsc-lightbox img {
        width: auto; height: auto; min-width: 0; min-height: 0; padding: 0; border: none; margin: 0;
        max-width: 100%; max-height: calc(100vh - 110px); object-fit: contain;
        border-radius: 10px; box-shadow: 0 22px 64px rgba(0, 0, 0, 0.55); cursor: zoom-out;
        transform-origin: center center; display: block;
      }
      #nsc-lightbox img.is-zoomed-raw {
        max-width: none !important; max-height: none !important;
      }
      .nsc-lb-nav {
        position: absolute; top: 50%; transform: translateY(-50%); z-index: 10002;
        width: 44px; height: 44px; border-radius: 50%; padding: 0; line-height: 1;
        border: 1px solid rgba(255,255,255,0.28); background: rgba(20,22,28,0.72);
        backdrop-filter: blur(8px);
        color: #fff; font-size: 24px; cursor: pointer; display: flex; align-items: center; justify-content: center;
        transition: background 0.14s ease, transform 0.14s ease;
      }
      .nsc-lb-nav:hover:not(:disabled) { background: rgba(0,122,255,0.86); transform: translateY(-50%) scale(1.06); }
      .nsc-lb-nav.prev,
      #nsc-lb-prev { left: 14px; right: auto; }
      .nsc-lb-nav.next,
      #nsc-lb-next { right: 14px; left: auto; }
      .nsc-lb-nav:disabled { opacity: 0.22; cursor: default; }
      #nsc-lb-topbar {
        position: fixed; top: 14px; right: 16px; z-index: 10003;
        display: inline-flex; align-items: center; gap: 4px; padding: 4px 6px;
        border-radius: 9px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(10px);
        box-shadow: 0 6px 22px rgba(0, 0, 0, 0.32);
      }
      .nsc-lightbox-icon-btn {
        min-width: 30px; height: 30px; padding: 0 6px; border-radius: 6px;
        border: none; background: transparent; color: rgba(255, 255, 255, 0.90) !important;
        font-size: 11.5px; font-weight: 600; font-variant-numeric: tabular-nums;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; text-decoration: none !important;
        transition: background 0.14s ease, color 0.14s ease, transform 0.12s ease;
      }
      .nsc-lightbox-icon-btn svg { width: 15px; height: 15px; flex: 0 0 15px; }
      .nsc-lightbox-icon-btn:hover { background: rgba(255, 255, 255, 0.18); color: #fff !important; }
      .nsc-lightbox-icon-btn.is-active { background: var(--nsc-accent); color: #fff !important; }
      .nsc-lightbox-icon-btn.is-close:hover { background: rgba(255, 59, 48, 0.85); color: #fff !important; }
      .nsc-lb-top-badge {
        position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 10002;
        padding: 4px 12px; border-radius: 7px;
        background: rgba(20, 22, 28, 0.72); border: 1px solid rgba(255,255,255,0.18);
        color: #fff; font-size: 12.5px; font-weight: 600; letter-spacing: 0.3px;
        pointer-events: none;
      }
      .nsc-lb-top-badge:empty { display: none; }


      #nsc-newpost-backdrop {
        position: fixed; inset: 0; z-index: 9500;
        background: rgba(15, 23, 42, 0.40); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-newpost-backdrop.is-open { display: flex; }
      .nsc-newpost-modal {
        width: min(740px, 94vw); height: auto; max-height: 90vh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 16px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        display: flex; flex-direction: column; overflow: visible;
      }
      .nsc-newpost-modal:not([data-nsc-screen]) .nsc-newpost-body,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-np-editor-host > .md-editor,
      .nsc-newpost-modal:not([data-nsc-screen]) #nsc-edit-editor-host > .md-editor {
        flex: 0 0 auto !important; height: auto !important; min-height: 0 !important;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] {
        width: min(920px, 90vw); height: min(82vh, 740px); max-height: 92vh;
      }
      .nsc-newpost-modal[data-nsc-screen="wide"] {
        width: min(1440px, 96vw); height: min(90vh, 880px); max-height: 94vh;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-body,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-body {
        flex: 1; min-height: 0;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-edit-editor-host,
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host,
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-np-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-np-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] #nsc-edit-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="wide"] #nsc-edit-editor-host > .md-editor:not([style*="display: none"]),
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-editor,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-editor {
        flex: 1 !important; min-height: 0 !important; display: flex !important; flex-direction: column !important;
      }
      .nsc-screen-seg .nsc-ns-switch-item {
        display: inline-flex; align-items: center; justify-content: center;
        padding: 3px 7px; line-height: 1;
      }
      .nsc-screen-seg .nsc-ns-switch-item svg {
        width: 13px; height: 13px; display: block;
      }
      .nsc-screen-seg.is-compact .nsc-ns-switch-item {
        padding: 2px 5.5px;
      }
      .nsc-screen-seg.is-compact .nsc-ns-switch-item svg {
        width: 12px; height: 12px;
      }
      .nsc-newpost-modal .nsc-np-editor-host .nsc-screen-seg,
      .nsc-newpost-modal .nsc-np-editor-host .nsc-composer-ctrl-wrap,
      .nsc-newpost-modal #nsc-edit-editor-host .nsc-screen-seg,
      .nsc-newpost-modal #nsc-edit-editor-host .nsc-composer-ctrl-wrap,
      .nsc-newpost-modal .nsc-np-editor-host .editor-top-button[data-nsc-screen-bound="1"] {
        display: none !important;
      }
      .nsc-newpost-modal[data-nsc-screen="medium"] .nsc-newpost-ta,
      .nsc-newpost-modal[data-nsc-screen="wide"] .nsc-newpost-ta {
        flex: 1; min-height: 0; max-height: none;
      }
      @keyframes nscGuardPulse {
        0%, 100% { transform: scale(1); border-color: var(--nsc-border); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28); }
        35% { transform: scale(1.006); border-color: var(--nsc-accent); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28), 0 0 0 3px var(--nsc-accent-soft); }
        70% { transform: scale(0.998); border-color: var(--nsc-accent); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28), 0 0 0 2px var(--nsc-accent-soft); }
      }
      .nsc-newpost-modal.is-guard-shake { animation: nscGuardPulse 0.36s ease; }
      .nsc-newpost-head {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px 16px; border-bottom: 1px solid var(--nsc-border);
        background: var(--nsc-hover); border-radius: 16px 16px 0 0;
      }
      .nsc-newpost-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; overflow: visible; }
      .nsc-newpost-row { display: flex; gap: 8px; align-items: center; }
      .nsc-newpost-select {
        height: 34px; padding: 0 10px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 13px; font-weight: 500; outline: none; flex: 0 0 auto; min-width: 96px; max-width: 126px;
      }
      .nsc-newpost-rank {
        height: 34px; padding: 0 8px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 12.5px; font-weight: 500; outline: none; flex: 0 0 auto; cursor: pointer;
      }
      .nsc-newpost-title {
        flex: 1; min-width: 0; height: 34px; padding: 0 12px; border-radius: 9px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-text);
        font-size: 13.5px; font-weight: 500; outline: none;
      }
      .nsc-newpost-title:focus, .nsc-newpost-select:focus, .nsc-newpost-rank:focus { border-color: var(--nsc-accent); }
      .nsc-newpost-editor {
        border: 1px solid var(--nsc-border); border-radius: 10px; overflow: visible;
        background: var(--nsc-bg-card); position: relative;
      }
      .nsc-np-editor-host {
        position: relative; width: 100%;
      }
      .nsc-newpost-ta {
        width: 100%; box-sizing: border-box; min-height: 210px; max-height: 44vh;
        border: none; outline: none; resize: vertical; padding: 10px 12px;
        font-size: 13.5px; line-height: 1.6; background: transparent; color: var(--nsc-text);
        font-family: var(--mac-font);
      }
      .nsc-newpost-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 10px 16px; border-top: 1px solid var(--nsc-border); background: var(--nsc-hover);
        border-radius: 0 0 16px 16px;
      }

      .nsc-ni-dot { width: 6px; height: 6px; border-radius: 50%; background: #ff3b30; display: inline-block; }
      .nsc-ni-dot.is-ok { background: #34c759; }

      #nsc-ni-backdrop {
        position: fixed; inset: 0; z-index: 9600;
        background: rgba(15, 23, 42, 0.40); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      #nsc-ni-backdrop.is-open { display: flex; }
      .nsc-ni-modal {
        width: min(920px, 95vw); max-height: 88vh; max-height: 88dvh;
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
        display: flex; flex-direction: column; overflow: hidden;
        transition: width 0.18s ease;
      }
      .nsc-ni-modal[data-ni-tier="11"] { width: min(980px, 95vw); }
      .nsc-ni-modal[data-ni-tier="17"],
      .nsc-ni-modal[data-ni-tier="50"] { width: min(1240px, 96vw); }
      .nsc-ni-modal > .nsc-newpost-head { flex: 0 0 auto; }
      .nsc-ni-modal > .nsc-newpost-body {
        flex: 1 1 auto; min-height: 0; overflow: hidden;
      }
      .nsc-ni-settings {
        display: none; flex-direction: column; gap: 8px; flex: 0 0 auto;
        padding: 10px 12px; border-radius: 9px;
        background: var(--nsc-hover); border: 1px solid var(--nsc-border);
      }
      .nsc-ni-settings.is-open { display: flex; }
      .nsc-ni-toolbar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        min-height: 28px; flex: 0 0 auto;
      }
      .nsc-ni-size-seg .nsc-ns-switch-item {
        display: inline-flex; align-items: center; justify-content: center;
        padding: 3px 8px; font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums;
      }
      .nsc-ni-size-seg .nsc-ns-switch-item svg { width: 13px; height: 13px; display: block; }
      .nsc-ni-batch-bar {
        display: none; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding: 6px 10px; border-radius: 8px; flex: 0 0 auto;
        background: var(--nsc-accent-soft); border: 1px solid rgba(0, 122, 255, 0.22);
        font-size: 12px;
      }
      .nsc-ni-batch-bar.is-open { display: flex; }
      .nsc-ni-grid {
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
        align-items: stretch; align-content: start;
        flex: 1 1 auto; min-height: 0;
        gap: 11px; max-height: min(68vh, 660px); overflow-y: auto; padding: 2px 2px 6px;
        overscroll-behavior: contain;
        contain: layout style;
      }
      .nsc-ni-modal[data-ni-tier="11"] .nsc-ni-grid {
        max-height: min(70vh, 680px);
      }
      .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-grid,
      .nsc-ni-modal[data-ni-tier="50"] .nsc-ni-grid {
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 10px; max-height: min(72vh, 700px);
      }
      @media (min-width: 1180px) {
        .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-grid,
        .nsc-ni-modal[data-ni-tier="50"] .nsc-ni-grid {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }
      }
      .nsc-ni-dropcard {
        border: 1.5px dashed var(--nsc-border); border-radius: 10px; min-height: 150px;
        background: var(--nsc-hover); color: var(--nsc-muted);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 6px; padding: 12px; text-align: center; cursor: pointer;
        transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
      }
      .nsc-ni-dropcard:hover {
        border-color: var(--nsc-accent); color: var(--nsc-accent); background: var(--nsc-accent-soft);
      }
      .nsc-ni-dropcard svg { width: 24px; height: 24px; }
      .nsc-ni-card {
        position: relative; border: 1px solid var(--nsc-border); border-radius: 10px; overflow: hidden;
        background: var(--nsc-bg-card); display: flex; flex-direction: column;
        content-visibility: auto; contain-intrinsic-size: 200px 218px;
        transition: border-color 0.14s ease;
      }
      .nsc-ni-card:hover { border-color: var(--nsc-accent); }
      .nsc-ni-card.is-selected { border-color: var(--nsc-accent); box-shadow: 0 0 0 2px var(--nsc-accent-soft); }
      .nsc-ni-thumb-wrap {
        position: relative; width: 100%; aspect-ratio: 16 / 10; background: rgba(128, 128, 128, 0.06);
        overflow: hidden; cursor: pointer;
      }
      .nsc-ni-modal[data-ni-tier="11"] .nsc-ni-thumb-wrap,
      .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-thumb-wrap { aspect-ratio: 16 / 9; }
      .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-meta { padding: 5px 6px 6px; gap: 4px; }
      .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-codebox { height: 22px; line-height: 20px; font-size: 10px; }
      .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-fmt-btn { height: 20px; font-size: 10px; }
      .nsc-ni-thumb-wrap img {
        width: 100%; height: 100%; box-sizing: border-box; padding: 4px;
        object-fit: contain; display: block;
      }
      .nsc-ni-chk {
        position: absolute; top: 6px; left: 6px; z-index: 2;
        width: 16px; height: 16px; margin: 0; cursor: pointer; accent-color: var(--nsc-accent);
      }
      .nsc-ni-top-acts {
        position: absolute; top: 6px; right: 6px; z-index: 2;
        display: inline-flex; align-items: center; gap: 4px;
      }
      .nsc-ni-overlay-btn {
        position: relative; width: 24px; height: 24px; padding: 0;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-bg-card); color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; opacity: 0.90; transition: all 0.12s ease;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
      }
      .nsc-ni-overlay-btn svg { width: 13px; height: 13px; }
      .nsc-ni-overlay-btn:hover { opacity: 1; }
      .nsc-ni-del {
        color: #ff3b30; border-color: rgba(255, 59, 48, 0.28); background: rgba(255, 59, 48, 0.08);
      }
      .nsc-ni-del:hover { background: #ff3b30; color: #fff; border-color: #ff3b30; }
      .nsc-ni-del.is-armed {
        width: auto; padding: 0 7px; opacity: 1;
        background: #ff3b30; color: #fff; border-color: #ff3b30;
        font-size: 10.5px; font-weight: 700; white-space: nowrap; line-height: 1;
      }
      .nsc-ni-zoom:hover { color: var(--nsc-text); border-color: var(--nsc-accent); }
      .nsc-ni-ins {
        color: var(--nsc-accent); border-color: rgba(0, 122, 255, 0.30);
      }
      .nsc-ni-ins:hover { background: var(--nsc-accent); color: #fff; border-color: var(--nsc-accent); }
      .nsc-ni-meta {
        padding: 6px 8px 7px; border-top: 1px solid var(--nsc-border);
        display: flex; flex-direction: column; gap: 5px;
      }
      .nsc-ni-fname {
        font-size: 11px; font-weight: 600; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .nsc-ni-sub {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        font-size: 10px; color: var(--nsc-muted);
      }
      .nsc-ni-codebox {
        width: 100%; box-sizing: border-box; height: 24px; padding: 0 8px;
        border-radius: 6px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-muted);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10.5px; line-height: 22px;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        cursor: pointer; user-select: none;
        transition: background 0.45s ease, border-color 0.45s ease, color 0.45s ease;
      }
      .nsc-ni-codebox:hover { border-color: var(--nsc-accent); color: var(--nsc-text); }
      .nsc-ni-codebox.is-copied {
        background: rgba(52, 199, 89, 0.22); border-color: rgba(52, 199, 89, 0.65);
        color: #15803d; transition: background 0.08s ease, border-color 0.08s ease, color 0.08s ease;
      }
      body.dark-layout .nsc-ni-codebox.is-copied { color: #4ade80; }
      .nsc-ni-fmts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
      .nsc-ni-fmt-btn {
        height: 22px; padding: 0; border-radius: 5px;
        border: 1px solid var(--nsc-border); background: var(--nsc-bg-card); color: var(--nsc-muted);
        font-size: 10.5px; font-weight: 700; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.13s ease;
      }
      .nsc-ni-fmt-btn svg { width: 11.5px; height: 11.5px; }
      .nsc-ni-fmt-btn[data-fmt="url"]:hover,
      .nsc-ni-fmt-btn[data-fmt="url"].is-active {
        background: #65a30d; border-color: #65a30d; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="html"]:hover,
      .nsc-ni-fmt-btn[data-fmt="html"].is-active {
        background: #eab308; border-color: #eab308; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="md"]:hover,
      .nsc-ni-fmt-btn[data-fmt="md"].is-active {
        background: #0ea5e9; border-color: #0ea5e9; color: #fff;
      }
      .nsc-ni-fmt-btn[data-fmt="bb"]:hover,
      .nsc-ni-fmt-btn[data-fmt="bb"].is-active {
        background: #f43f5e; border-color: #f43f5e; color: #fff;
      }
      .nsc-ni-sentinel {
        grid-column: 1 / -1; text-align: center; padding: 10px 14px; min-height: 36px;
        font-size: 12px; font-weight: 600; color: var(--nsc-accent);
        background: var(--nsc-accent-soft); border: 1px dashed rgba(0, 122, 255, 0.38); border-radius: 9px;
        cursor: pointer; transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
      }
      .nsc-ni-sentinel:hover:not(:disabled) {
        border-color: var(--nsc-accent); color: #fff; background: var(--nsc-accent);
      }
      .nsc-ni-sentinel.is-done,
      .nsc-ni-sentinel:disabled {
        border-style: solid; border-color: transparent; background: transparent;
        color: var(--nsc-muted); font-weight: 500;
        cursor: default; opacity: 0.78;
      }
      @media (max-width: 960px) {
        .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-grid,
        .nsc-ni-modal[data-ni-tier="50"] .nsc-ni-grid {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
      }
      @media (max-width: 720px) {
        #nsc-ni-backdrop { padding: 8px; }
        .nsc-ni-modal { width: 100% !important; max-height: 92dvh; }
        .nsc-ni-grid,
        .nsc-ni-modal[data-ni-tier="17"] .nsc-ni-grid,
        .nsc-ni-modal[data-ni-tier="50"] .nsc-ni-grid {
          grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
        }
      }


      /* 原生弹框（如 Stardust 收款 / 发起投票 / mscDialog）macOS 视觉兼容与层级抬升（窄化 :has 防止列表重绘引发全树样式重算） */
      body.nsc-app-active #nsc-app-shell:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog),
      body.nsc-app-active .nsc-pane-chat:has(.msc-overlay, .msc-confirm, .msc-dialog, .el-dialog) {
        overflow: visible !important;
        backdrop-filter: none !important;
      }
      body.nsc-app-active .msc-overlay,
      body.nsc-app-active .msc-confirm,
      body.nsc-app-active .msc-dialog,
      body.nsc-app-active .el-overlay,
      body.nsc-app-active .el-dialog__wrapper,
      body.nsc-app-active [class*="stardust"][style*="fixed"],
      body.nsc-app-active [class*="vote"][style*="fixed"],
      body.nsc-app-active [class*="modal"][style*="fixed"],
      body.nsc-app-active [class*="dialog"][style*="fixed"] {
        z-index: 9800 !important;
      }
      .nsc-app-modal-backdrop {
        position: fixed; inset: 0; z-index: 9850;
        background: rgba(15, 23, 42, 0.42); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      .nsc-app-modal-backdrop.is-open { display: flex; }
      .nsc-app-modal {
        width: min(440px, 92vw);
        background: var(--nsc-bg-card); color: var(--nsc-text);
        border: 1px solid var(--nsc-border); border-radius: 14px;
        box-shadow: 0 22px 56px rgba(0, 0, 0, 0.28); overflow: hidden;
        font-family: var(--mac-font);
      }
      .nsc-app-modal-body {
        padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
        font-size: 12.5px; color: var(--nsc-text);
      }
      .nsc-app-field {
        display: flex; flex-direction: column; gap: 4px;
      }
      .nsc-app-field label {
        font-size: 11.5px; font-weight: 600; color: var(--nsc-muted);
      }
      .nsc-app-field input[type="text"],
      .nsc-app-field input[type="number"] {
        width: 100%; box-sizing: border-box; height: 32px; padding: 0 10px;
        border-radius: 8px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text); font-size: 12.5px; outline: none;
      }
      .nsc-app-field input:focus {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card);
      }
      .nsc-vote-create-list {
        display: flex; flex-direction: column; gap: 6px;
        max-height: 210px; overflow-y: auto; padding-right: 2px;
      }
      .nsc-vote-create-row {
        display: flex; align-items: stretch; gap: 0;
      }
      .nsc-vote-create-row input[type="text"] {
        flex: 1; min-width: 0; box-sizing: border-box; height: 30px; padding: 0 9px;
        border-radius: 7px 0 0 7px; border: 1px solid var(--nsc-border);
        background: var(--nsc-hover); color: var(--nsc-text); font-size: 12.5px; outline: none;
      }
      .nsc-vote-create-row input[type="text"]:focus {
        border-color: var(--nsc-accent); background: var(--nsc-bg-card); position: relative; z-index: 1;
      }
      .nsc-vote-row-ops {
        display: inline-flex; align-items: stretch; flex: 0 0 auto;
        border: 1px solid var(--nsc-border); border-left: none;
        border-radius: 0 7px 7px 0; overflow: hidden;
        background: var(--nsc-bg-card);
      }
      .nsc-vote-op-btn {
        width: 26px; height: 28px; padding: 0; border: none; margin: 0;
        background: transparent; color: var(--nsc-muted);
        font-size: 13px; font-weight: 700; line-height: 1;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; transition: background 0.12s ease, color 0.12s ease;
      }
      .nsc-vote-op-btn + .nsc-vote-op-btn {
        border-left: 1px solid var(--nsc-border);
      }
      .nsc-vote-op-btn.is-add { color: #16a34a; }
      .nsc-vote-op-btn.is-del { color: #ef4444; }
      body.dark-layout .nsc-vote-op-btn.is-add { color: #4ade80; }
      body.dark-layout .nsc-vote-op-btn.is-del { color: #f87171; }
      .nsc-vote-op-btn:hover:not(:disabled) {
        background: var(--nsc-hover);
      }
      .nsc-vote-op-btn.is-del:hover:not(:disabled) {
        background: rgba(255, 59, 48, 0.12);
      }
      .nsc-vote-op-btn.is-add:hover:not(:disabled) {
        background: rgba(52, 199, 89, 0.13);
      }
      .nsc-vote-op-btn:disabled { opacity: 0.28; cursor: default; }
      .nsc-app-ref-wrap {
        display: flex; align-items: stretch; gap: 6px;
      }
      .nsc-app-ref-wrap input { flex: 1; min-width: 0; font-variant-numeric: tabular-nums; }
      .nsc-app-modal-title-ico {
        display: inline-flex; align-items: center; justify-content: center;
        width: 18px; height: 18px; flex: 0 0 18px;
      }
      .nsc-app-modal-title-ico img,
      .nsc-app-modal-title-ico svg { width: 18px; height: 18px; object-fit: contain; display: block; }
      .nsc-vote-create-opts {
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        padding-top: 2px;
      }
      body.nsc-app-active .msc-dialog {
        font-family: var(--mac-font) !important;
        border-radius: 14px !important;
        background: var(--nsc-bg-card) !important;
        color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important;
        box-shadow: var(--nsc-shadow) !important;
      }
      body.nsc-app-active .msc-dialog input,
      body.nsc-app-active .msc-dialog textarea,
      body.nsc-app-active .msc-dialog select {
        background: var(--nsc-hover) !important;
        color: var(--nsc-text) !important;
        border: 1px solid var(--nsc-border) !important;
        border-radius: 7px !important;
      }
      body.nsc-app-active .msc-dialog .msc-action button {
        border-radius: 7px !important;
        font-family: var(--mac-font) !important;
      }

      /* macOS 风格 nsapp:// 星辰收款卡与投票卡片 */
      .nsc-sd-card,
      .nsc-vote-card {
        position: relative; overflow: hidden;
        margin: 8px 0; padding: 13px 15px; border-radius: 15px; box-sizing: border-box;
        background: var(--nsc-bg-card); color: var(--nsc-text); text-align: left;
        border: 1px solid var(--nsc-border);
        box-shadow: 0 3px 14px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.45);
        font-family: var(--mac-font);
      }
      .nsc-sd-card::before {
        content: ""; position: absolute; top: 0; left: 0; right: 0; height: 2.5px;
        background: linear-gradient(90deg, rgba(0, 122, 255, 0.55), rgba(88, 86, 214, 0.55), rgba(52, 199, 89, 0.45));
        opacity: 0.72; pointer-events: none;
      }
      body.nsc-theme-dusk .nsc-sd-card::before {
        background: linear-gradient(90deg, rgba(184, 98, 28, 0.65), rgba(68, 104, 158, 0.55));
      }
      .nsc-sd-card.is-empty::before { opacity: 0.42; }
      body.nsc-app-active.dark-layout .nsc-sd-card,
      body.nsc-app-active.dark-layout .nsc-vote-card {
        box-shadow: 0 5px 18px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      }
      .nsc-sd-card { width: min(100%, 364px); }
      .nsc-vote-card { width: min(100%, 400px); padding: 13px 15px; }
      .nsc-sd-card a,
      .nsc-vote-card a { color: var(--nsc-accent) !important; text-decoration: none; }
      .nsc-sd-card a:hover,
      .nsc-vote-card a:hover { text-decoration: underline; }

      .nsc-sd-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
      .nsc-sd-peer { display: flex; align-items: center; gap: 10px; min-width: 0; cursor: pointer; }
      .nsc-bubble img.nsc-sd-avatar,
      .nsc-thread-content img.nsc-sd-avatar {
        width: 40px !important; height: 40px !important;
        max-width: 40px !important; max-height: 40px !important;
        margin: 0 !important; border-radius: 11px !important;
        object-fit: cover !important; cursor: pointer !important;
        flex: 0 0 40px; border: 1px solid var(--nsc-border);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
      }
      .nsc-sd-peer-info { min-width: 0; }
      .nsc-sd-name-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .nsc-sd-name {
        font-size: 13.5px; font-weight: 700; color: var(--nsc-text);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 148px;
      }
      .nsc-sd-tag {
        font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 5px;
        background: rgba(245, 158, 11, 0.14); color: #d97706;
      }
      body.dark-layout .nsc-sd-tag { background: rgba(255, 159, 10, 0.20); color: #ffb340; }
      .nsc-sd-ref { font-size: 11px; color: var(--nsc-muted); margin-top: 2px; }
      .nsc-sd-amount-pill {
        display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px;
        border-radius: 9px; font-size: 12px; font-weight: 700; flex: 0 0 auto;
        background: linear-gradient(135deg, rgba(0, 122, 255, 0.10), rgba(88, 86, 214, 0.12));
        color: var(--nsc-accent); border: 1px solid rgba(0, 122, 255, 0.22);
      }
      .nsc-sd-amount-pill svg { width: 14px; height: 14px; }
      body.dark-layout .nsc-sd-amount-pill {
        background: linear-gradient(135deg, rgba(10, 132, 255, 0.20), rgba(94, 92, 230, 0.22));
        color: #7cc0ff; border-color: rgba(10, 132, 255, 0.34);
      }
      body.nsc-theme-dusk .nsc-sd-amount-pill {
        background: linear-gradient(135deg, rgba(184, 98, 28, 0.13), rgba(68, 104, 158, 0.13));
        border-color: rgba(184, 98, 28, 0.26);
      }
      .nsc-sd-amount-pill.is-invalid {
        background: var(--nsc-hover); color: var(--nsc-muted); border-color: var(--nsc-border);
        font-weight: 600; font-size: 11px;
      }
      .nsc-sd-desc {
        margin-top: 9px; padding: 8px 11px; border-radius: 9px;
        background: var(--nsc-hover); border-left: 2.5px solid var(--nsc-accent);
        font-size: 12.5px; line-height: 1.5; color: var(--nsc-text);
      }
      .nsc-sd-foot {
        margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      }
      .nsc-sd-status {
        display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;
        font-size: 11px; color: var(--nsc-muted); min-width: 0;
      }
      .nsc-sd-dot {
        width: 6px; height: 6px; border-radius: 50%; background: var(--nsc-muted);
        display: inline-block; margin-right: 4px; vertical-align: 1px; opacity: 0.7;
      }
      .nsc-sd-dot.is-paid { background: var(--nsc-green); opacity: 1; }
      .nsc-sd-dot.is-pending { background: #f59e0b; opacity: 1; }
      .nsc-sd-state { font-weight: 600; color: var(--nsc-muted); }
      .nsc-sd-state.is-paid { color: #15803d; }
      body.dark-layout .nsc-sd-state.is-paid { color: #30d158; }
      .nsc-sd-link { font-size: 11px; font-weight: 600; }
      .nsc-sd-refresh {
        width: 22px; height: 22px; padding: 0; border-radius: 6px;
        border: 1px solid transparent; background: transparent; color: var(--nsc-muted);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
        flex: 0 0 22px; transition: all 0.12s ease;
      }
      .nsc-sd-refresh svg { width: 12px; height: 12px; }
      .nsc-sd-refresh:hover { background: var(--nsc-hover); color: var(--nsc-accent); border-color: var(--nsc-border); }
      @keyframes nscSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .nsc-sd-refresh.is-spinning svg { animation: nscSpin 0.8s linear infinite; }
      .nsc-sd-pay-btn {
        height: 27px; padding: 0 11px; border-radius: 8px; border: none;
        background: var(--nsc-accent); color: #fff; font-size: 11.5px; font-weight: 600;
        cursor: pointer; transition: filter 0.12s ease, opacity 0.12s ease;
        font-family: var(--mac-font);
      }
      .nsc-sd-pay-btn:hover:not(:disabled) { filter: brightness(1.08); }
      .nsc-sd-pay-btn.is-paid {
        background: var(--nsc-accent-soft); color: var(--nsc-accent);
        border: 1px solid rgba(0, 122, 255, 0.26);
      }
      .nsc-sd-pay-btn.is-done,
      .nsc-sd-pay-btn:disabled {
        background: var(--nsc-hover); color: var(--nsc-muted);
        border: 1px solid var(--nsc-border); cursor: default;
      }

      .nsc-vote-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
      .nsc-vote-title-wrap { min-width: 0; flex: 1; }
      .nsc-vote-title { font-size: 13.5px; font-weight: 700; line-height: 1.42; color: var(--nsc-text); }
      .nsc-vote-badges { display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap; }
      .nsc-vote-badge {
        font-size: 10.5px; font-weight: 600; padding: 1px 6px; border-radius: 5px;
        background: var(--nsc-hover); color: var(--nsc-muted); border: 1px solid var(--nsc-border);
      }
      .nsc-vote-id { font-size: 10.5px; color: var(--nsc-muted); font-weight: 500; }
      .nsc-vote-body { display: flex; flex-direction: column; gap: 6px; }
      .nsc-vote-opt {
        width: 100%; display: flex; align-items: center; gap: 9px; padding: 8px 10px;
        border-radius: 10px; border: 1px solid var(--nsc-border); background: var(--nsc-hover);
        color: var(--nsc-text); font-size: 12.5px; font-weight: 500; text-align: left;
        cursor: pointer; transition: all 0.13s ease; font-family: var(--mac-font);
      }
      .nsc-vote-opt:hover:not(:disabled) { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-vote-opt.is-selected { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); font-weight: 600; }
      .nsc-vote-opt:disabled { opacity: 0.68; cursor: default; }
      .nsc-vote-indicator {
        width: 16px; height: 16px; flex: 0 0 16px; border-radius: 50%;
        border: 1.5px solid var(--nsc-muted); background: var(--nsc-bg-card);
        display: inline-flex; align-items: center; justify-content: center;
        transition: all 0.13s ease;
      }
      .nsc-vote-opt.is-multi .nsc-vote-indicator { border-radius: 5px; }
      .nsc-vote-opt.is-selected .nsc-vote-indicator {
        border-color: var(--nsc-accent); background: var(--nsc-accent); color: #fff;
      }
      .nsc-vote-indicator svg { width: 11px; height: 11px; }
      .nsc-vote-dot { width: 6px; height: 6px; border-radius: 50%; background: #fff; display: block; }
      .nsc-vote-opt-text { flex: 1; min-width: 0; line-height: 1.4; word-break: break-word; }

      .nsc-vote-res-row {
        padding: 7px 10px; border-radius: 10px;
        border: 1px solid var(--nsc-border); background: var(--nsc-hover);
      }
      .nsc-vote-res-row.is-mine { border-color: var(--nsc-accent); background: var(--nsc-accent-soft); }
      .nsc-vote-res-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 500; }
      .nsc-vote-res-row.is-mine .nsc-vote-opt-text { font-weight: 600; }
      .nsc-vote-res-meta {
        display: inline-flex; align-items: center; gap: 5px; flex: 0 0 auto;
        font-size: 11px; color: var(--nsc-muted); font-weight: 600;
      }
      .nsc-vote-mine-tag {
        font-size: 10px; padding: 0 5px; border-radius: 5px;
        background: var(--nsc-accent); color: #fff; font-weight: 600;
      }
      .nsc-vote-bar-track {
        height: 6px; border-radius: 999px; background: rgba(128, 128, 128, 0.16);
        overflow: hidden; margin-top: 6px;
      }
      .nsc-vote-bar-fill {
        height: 100%; border-radius: 999px; background: rgba(128, 128, 128, 0.44);
        transition: width 0.25s ease;
      }
      .nsc-vote-bar-fill.is-mine { background: var(--nsc-accent); }

      .nsc-vote-foot {
        margin-top: 10px; padding-top: 9px; border-top: 1px solid var(--nsc-border);
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      }
      .nsc-vote-note { font-size: 11px; color: var(--nsc-muted); line-height: 1.4; }
      .nsc-vote-note.is-error { color: #ff3b30; font-weight: 600; }
      .nsc-vote-confirm-bar {
        width: 100%; display: flex; align-items: center; justify-content: space-between;
        gap: 8px; flex-wrap: wrap;
      }
      .nsc-vote-confirm-btns { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; }

  `);
