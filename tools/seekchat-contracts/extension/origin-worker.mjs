import { siteOrigin } from './policy.mjs';

// DevTools pages need not have access to chrome.tabs. This one-shot bridge
// only returns an approved origin, never a tab URL or any other tab details.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('devtools.html') ||
      message?.kind !== 'inspected-origin' || !Number.isSafeInteger(message.tabId) || message.tabId < 0) return;
  chrome.tabs.get(message.tabId).then(tab => respond(siteOrigin(tab.url)), () => respond(null));
  return true;
});
