import { createCapture } from './capture.mjs';
import { MAX_ROWS } from './policy.mjs';

let view;
const capture = createCapture(chrome.devtools.network, render);

function render() {
  if (!view) return;
  const sample = capture.sample();
  const count = sample.entries.length;
  view.status.textContent = capture.active()
    ? `观察中 · ${count}/${MAX_ROWS} 条` : '未观察：请确认当前受检页面为 HTTPS NodeSeek。';
  view.sample.textContent = count ? JSON.stringify(sample, null, 2) : '';
  const unlisted = capture.unlistedCount();
  view.discovery.textContent = capture.active() ? `未纳入策略的同源 /api 请求：${unlisted}` : '';
  view.copy.disabled = view.save.disabled = !count;
  view.clear.disabled = !count && !unlisted;
}

chrome.devtools.panels.create('NodeSeek 接口样本', '', 'panel.html', panel => {
  panel.onShown.addListener(panelWindow => {
    const doc = panelWindow.document;
    view = Object.fromEntries(['copy', 'save', 'clear', 'status', 'discovery', 'sample'].map(id => [id, doc.getElementById(id)]));
    const current = view;
    const serialize = () => JSON.stringify(capture.sample(), null, 2);
    current.copy.onclick = async () => {
      try {
        await panelWindow.navigator.clipboard.writeText(serialize());
        if (view === current) current.status.textContent = '已复制脱敏 JSON。';
      } catch { if (view === current) current.status.textContent = '无法复制，请使用导出。'; }
    };
    current.save.onclick = () => {
      const link = doc.createElement('a');
      link.href = `data:application/json;charset=utf-8,${encodeURIComponent(serialize())}`;
      link.download = 'nodeseek-contracts.json';
      link.click();
    };
    current.clear.onclick = () => capture.clear();
    render();
    void capture.show(() => chrome.runtime.sendMessage({ kind: 'inspected-origin', tabId: chrome.devtools.inspectedWindow.tabId }));
  });
  panel.onHidden.addListener(() => {
    capture.hide();
    if (view) {
      view.sample.textContent = view.discovery.textContent = '';
      for (const button of [view.copy, view.save, view.clear]) { button.disabled = true; button.onclick = null; }
    }
    view = undefined;
  });
});
