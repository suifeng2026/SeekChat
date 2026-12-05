import { MAX_ROWS, isUnlistedApiRequest, prepareEntry, siteOrigin } from './policy.mjs';

const MAX_PENDING = 4;

export function createCapture(network, changed, now = Date.now) {
  let origin = null;
  let visible = false;
  let ready = false;
  let since = Infinity;
  let pending = 0;
  let revision = 0;
  let unlisted = 0;
  const entries = [];

  function setPage(url) {
    const next = siteOrigin(url);
    if (next !== origin) {
      entries.length = 0;
      unlisted = 0;
    }
    // Keep the cutoff on same-origin commits so the navigation request
    // itself (e.g. a same-tab payment page) can finish after onNavigated.
    if (!ready || next !== origin) since = now();
    origin = next;
    ready = true;
    syncListener();
    changed();
  }
  function navigated(url) { revision++; setPage(url); }
  network.onNavigated.addListener(navigated);

  function finished(har) {
    if (!visible || !ready || !origin) return;
    const started = har?.startedDateTime;
    if (typeof started !== 'string' || started.length > 32 || !(Date.parse(started) >= since)) return;
    const observation = prepareEntry(har, origin);
    if (!observation) {
      if (isUnlistedApiRequest(har?.request, origin) && unlisted < Number.MAX_SAFE_INTEGER) {
        unlisted++;
        changed();
      }
      return;
    }
    const { entry, summarizeResponse } = observation;
    if (entries.length === MAX_ROWS) entries.shift();
    entries.push(entry);
    changed();
    if (!summarizeResponse || pending >= MAX_PENDING || typeof har.getContent !== 'function') return;
    pending++;
    const ticket = revision;
    let waiting = true;
    function complete(text, encoding) {
      if (!waiting) return;
      waiting = false;
      pending--;
      if (!visible || ticket !== revision || !entries.includes(entry)) return;
      entry.response = summarizeResponse(text, encoding);
      changed();
    }
    try { har.getContent(complete); } catch { complete(); }
  }

  let listening = false;
  function syncListener() {
    const next = visible && ready && origin !== null;
    if (next === listening) return;
    if (next) network.onRequestFinished.addListener(finished);
    else network.onRequestFinished.removeListener(finished);
    listening = next;
  }

  return {
    async show(getPage) {
      visible = true;
      ready = false;
      syncListener();
      changed();
      const ticket = ++revision;
      // A navigation event supersedes a delayed initial tab lookup.
      let url;
      try { url = await getPage(); } catch { /* unknown target: fail closed */ }
      if (visible && ticket === revision) setPage(url);
    },
    hide() { visible = false; revision++; syncListener(); },
    clear() { entries.length = 0; unlisted = 0; changed(); },
    unlistedCount: () => visible && ready ? unlisted : 0,
    active: () => visible && ready && origin !== null,
    sample: () => ({ version: 1, entries: visible && ready ? entries.slice() : [] }),
  };
}
