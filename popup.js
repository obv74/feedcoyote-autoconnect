const $ = id => document.getElementById(id);
const FIELDS = ['skip', 'max', 'dmin', 'dmax'];

chrome.storage.local.get(['settings', 'stats'], ({ settings, stats }) => {
  if (settings) {
    FIELDS.forEach(f => settings[f] != null && ($(f).value = settings[f]));
    if (settings.usOnly != null) $('usOnly').checked = settings.usOnly;
  }
  render(stats);
});
chrome.storage.onChanged.addListener(ch => ch.stats && render(ch.stats.newValue));

function render(s = {}) {
  $('status').textContent = s.running ? 'Running…' : 'Idle';
  $('sent').textContent = s.sent || 0;
  $('skipped').textContent = s.skipped || 0;
  $('already').textContent = s.already || 0;
  $('scrolled').textContent = s.scrolled || 0;
  $('notUS').textContent = s.notUS || 0;
  $('msg').textContent = s.msg || '';
  $('start').disabled = !!s.running;
  $('stop').disabled = !s.running;
}

async function send(cmd, payload) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/feedcoyote\.com/.test(tab.url || '')) {
    $('msg').textContent = 'Open the Feedcoyote Coyotes page first.';
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { cmd, ...payload });
  } catch {
    // content script not injected yet (page opened before install) – inject and retry
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['us-location.js', 'content.js'] });
    await chrome.tabs.sendMessage(tab.id, { cmd, ...payload });
  }
}

$('start').onclick = () => {
  const settings = {};
  FIELDS.forEach(f => settings[f] = Math.max(0, parseInt($(f).value, 10) || 0));
  settings.usOnly = $('usOnly').checked;
  if (settings.dmin < 1) settings.dmin = 1;
  if (settings.dmax < settings.dmin) settings.dmax = settings.dmin;
  chrome.storage.local.set({ settings });
  send('start', { settings });
};
$('stop').onclick = () => send('stop');
