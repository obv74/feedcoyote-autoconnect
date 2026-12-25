const $ = id => document.getElementById(id);
const FIELDS = ['skip', 'max', 'dmin', 'dmax'];
let selected = new Set(['US']);                   // country codes; empty = all countries

chrome.storage.local.get(['settings', 'stats'], ({ settings, stats }) => {
  if (settings) {
    FIELDS.forEach(f => settings[f] != null && ($(f).value = settings[f]));
    if (settings.countries) selected = new Set(settings.countries);
    else if (settings.usOnly === false) selected = new Set();       // setting from version 1.2 and older
  }
  renderCountries();
  render(stats);
});
chrome.storage.onChanged.addListener(ch => ch.stats && render(ch.stats.newValue));

function render(s = {}) {
  $('status').textContent = s.running ? 'Running…' : 'Idle';
  $('sent').textContent = s.sent || 0;
  $('skipped').textContent = s.skipped || 0;
  $('already').textContent = s.already || 0;
  $('scrolled').textContent = s.scrolled || 0;
  $('otherCountry').textContent = s.otherCountry || 0;
  $('msg').textContent = s.msg || '';
  $('start').disabled = !!s.running;
  $('stop').disabled = !s.running;
  $('countryBtn').disabled = !!s.running;         // a run keeps the countries it started with
  if (s.running) togglePanel(false);
}

// ---- country picker ----
function togglePanel(open) {
  $('countryPanel').hidden = !open;
  $('countryBtn').setAttribute('aria-expanded', open);
  if (!open) return;
  $('countrySearch').value = '';
  renderCountries();
  $('countryList').scrollTop = 0;
  $('countrySearch').focus();
}

function countryRow(name, checked, onChange) {
  const row = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = checked;
  box.onchange = onChange;
  row.append(box, name);
  return row;
}

function updateCountryLabel() {
  const names = window.__fcCountries.filter(c => selected.has(c.code)).map(c => c.name);
  $('countryLabel').textContent = !names.length ? 'All countries'
    : names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
  $('countryBtn').title = names.join(', ');
}

function setCountry(code, on) {
  if (code === null) selected.clear();
  else if (on) selected.add(code);
  else selected.delete(code);
  chrome.storage.local.get('settings', ({ settings }) =>
    chrome.storage.local.set({ settings: { ...settings, countries: [...selected] } }));
  updateCountryLabel();
  const all = $('countryList').querySelector('[data-all] input');
  if (all) all.checked = !selected.size;
}

function renderCountries() {
  updateCountryLabel();
  const query = $('countrySearch').value.trim();
  let found = window.__fcSearchCountries(query);
  const rows = [];
  if (!query) {
    const all = countryRow('All countries', !selected.size, () => { setCountry(null); renderCountries(); });
    all.dataset.all = '';
    rows.push(all);
    found = [...found.filter(c => selected.has(c.code)), ...found.filter(c => !selected.has(c.code))];
  }
  found.forEach(c => rows.push(countryRow(c.name, selected.has(c.code), e => setCountry(c.code, e.target.checked))));
  if (!rows.length) {
    const none = document.createElement('p');
    none.textContent = 'No country found';
    rows.push(none);
  }
  $('countryList').replaceChildren(...rows);
}

$('countryBtn').onclick = () => togglePanel($('countryPanel').hidden);
$('countrySearch').oninput = () => { renderCountries(); $('countryList').scrollTop = 0; };
$('countrySearch').onkeydown = e => {
  if (e.key !== 'Enter' || !e.target.value.trim()) return;
  const first = $('countryList').querySelector('input');
  if (first) first.click();                       // Enter picks the top result
};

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
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['us-location.js', 'countries.js', 'content.js'] });
    await chrome.tabs.sendMessage(tab.id, { cmd, ...payload });
  }
}

$('start').onclick = () => {
  const settings = {};
  FIELDS.forEach(f => settings[f] = Math.max(0, parseInt($(f).value, 10) || 0));
  settings.countries = [...selected];
  if (settings.dmin < 1) settings.dmin = 1;
  if (settings.dmax < settings.dmin) settings.dmax = settings.dmin;
  chrome.storage.local.set({ settings });
  send('start', { settings });
};
$('stop').onclick = () => send('stop');
