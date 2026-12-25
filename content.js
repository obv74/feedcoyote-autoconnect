// Feedcoyote Auto Connect – content script
(() => {
  if (window.__fcAutoConnect) return;
  window.__fcAutoConnect = true;

  const SEL = {
    card: 'app-grid .grid-element',
    actionBtn: '.grid-element__actions button',
    name: '.grid-element__name h3',
    location: '.grid-element__location',
    scroller: 'main.scroll-wrapper',
    overlay: '.cdk-overlay-container',
  };
  const CONNECT_ICON = 'user_plus';                 // icon shown on not-yet-connected profiles
  const SEND_TEXT = /^(add|send( request| invite)?|connect|confirm|yes|ok|submit|request)\b/i;
  const CANCEL_TEXT = /cancel|close|no\b|not now|later|dismiss/i;

  let running = false;
  let settings = {};
  let stats = {};

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const visible = el => !!el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';

  function save(extra = {}) {
    Object.assign(stats, extra);
    chrome.storage.local.set({ stats: { ...stats } });
  }
  function log(msg) { console.log('[FC Auto Connect]', msg); save({ msg }); }

  const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

  // Card layout: name / occupation / pin icon + location / interests / action button
  function cardName(card) {
    return text(card.querySelector(SEL.name)) || 'profile';
  }

  // Returns '' when the profile shows no location
  function cardLocation(card) {
    const box = card.querySelector(SEL.location);
    if (!box) return '';
    // the pin is a <mat-icon> whose text is "location_on" – read the text next to it
    return text(box.querySelector('span')) || text(box).replace(/^location_on\s*/, '');
  }

  async function waitFor(fn, timeout = 5000, step = 200) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const r = fn();
      if (r) return r;
      await sleep(step);
    }
    return null;
  }

  // Find the "Add" button in the "Do you want to add this contact?" popup
  function findAddButton() {
    return [...document.querySelectorAll('button, [role=button]')].find(b =>
      visible(b) && b.innerText.trim().toLowerCase() === 'add' && !b.closest(SEL.card) &&
      /add this contact/i.test((b.closest('mat-dialog-container, [role=dialog], .cdk-overlay-pane, .modal') || b.parentElement.parentElement || b).innerText)
    ) || [...document.querySelectorAll(`${SEL.overlay} button`)].find(b => visible(b) && b.innerText.trim().toLowerCase() === 'add') || null;
  }

  // Find the confirm button inside the popup that opens after clicking the connect icon
  function findModalSendButton() {
    const add = findAddButton();
    if (add) return add;
    const overlay = document.querySelector(SEL.overlay);
    if (!overlay) return null;
    const dialog = overlay.querySelector('mat-dialog-container, .mat-dialog-container, [role=dialog], .cdk-overlay-pane');
    if (!dialog || !visible(dialog)) return null;
    const btns = [...dialog.querySelectorAll('button, [role=button], a.btn')].filter(visible);
    const byText = btns.find(b => SEND_TEXT.test(b.innerText.trim()) && !CANCEL_TEXT.test(b.innerText));
    if (byText) return byText;
    // fallback: primary button that isn't a cancel/close button
    return btns.find(b => /mat-primary|primary|submit/i.test(b.className) && !CANCEL_TEXT.test(b.innerText) && b.innerText.trim()) || null;
  }

  function modalOpen() {
    if (findAddButton()) return true;
    const o = document.querySelector(SEL.overlay);
    return !!(o && [...o.querySelectorAll('mat-dialog-container, [role=dialog]')].some(visible));
  }

  function iconSrc(btn) {
    const img = btn && btn.querySelector('img');
    return img ? img.getAttribute('src') || '' : '';
  }

  async function loadMore() {
    const scroller = document.querySelector(SEL.scroller) || document.scrollingElement;
    const before = document.querySelectorAll(SEL.card).length;
    for (let i = 0; i < 3 && running; i++) {
      scroller.scrollTop = scroller.scrollHeight;
      const grew = await waitFor(() => document.querySelectorAll(SEL.card).length > before, 6000);
      if (grew) return true;
    }
    return false;
  }

  async function connect(card, btn) {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(rand(500, 1000));
    const srcBefore = iconSrc(btn);
    btn.click();

    const sendBtn = await waitFor(findModalSendButton, 5000);
    if (sendBtn) {
      await sleep(rand(400, 900));
      sendBtn.click();
      await waitFor(() => !modalOpen(), 5000);
    }
    // success = icon changed (or button disappeared)
    const changed = await waitFor(() => {
      const b = card.querySelector(SEL.actionBtn);
      return !b || iconSrc(b) !== srcBefore;
    }, 4000);
    if (!changed && modalOpen()) {
      // modal still open and nothing happened – close it so we don't get stuck
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(500);
    }
    return !!changed || !!sendBtn;
  }

  async function run() {
    let position = 0;
    let idleRounds = 0;
    log('Started');
    while (running) {
      const pending = [...document.querySelectorAll(SEL.card)].filter(c => !c.dataset.fcDone);
      if (!pending.length) {
        if (++idleRounds > 1 || !(await loadMore())) { log('No more profiles – finished'); break; }
        continue;
      }
      idleRounds = 0;

      for (const card of pending) {
        if (!running) break;
        card.dataset.fcDone = '1';
        const btn = card.querySelector(SEL.actionBtn);
        if (!btn) continue;                        // promo / ad card – not a profile
        position++;
        stats.scrolled = position;                 // total profiles passed so far

        if (position <= settings.skip) {
          stats.skipped++;
          card.scrollIntoView({ block: 'center' });
          save({ msg: `Skipping ${position}/${settings.skip}` });
          await sleep(60);
          continue;
        }

        if (!iconSrc(btn).includes(CONNECT_ICON) || btn.disabled) {
          stats.already++; save();
          continue;                                // already connected / request pending
        }

        const name = cardName(card);
        const loc = cardLocation(card);
        if (settings.countries.length && !settings.countries.includes(window.__fcCountryOf(loc))) {
          stats.otherCountry++;
          card.scrollIntoView({ block: 'center' });
          save({ msg: `Other country, skipped: ${name} (${loc || 'no location'})` });
          await sleep(80);
          continue;
        }
        const ok = await connect(card, btn);
        if (ok) { stats.sent++; log(`Connected: ${name}`); }
        else log(`Could not confirm: ${name}`);

        if (settings.max && stats.sent >= settings.max) { log(`Reached max (${settings.max})`); running = false; break; }
        await sleep(rand(settings.dmin * 1000, settings.dmax * 1000));
      }
    }
    running = false;
    save({ running: false });
  }

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.cmd === 'start' && !running) {
      settings = { skip: 0, max: 0, dmin: 4, dmax: 9, countries: ['US'], ...msg.settings };
      stats = { running: true, sent: 0, skipped: 0, already: 0, otherCountry: 0, scrolled: 0, msg: '' };
      document.querySelectorAll('[data-fc-done]').forEach(c => delete c.dataset.fcDone);
      running = true;
      save();
      run().catch(e => { running = false; log('Error: ' + e.message); save({ running: false }); });
    } else if (msg.cmd === 'stop') {
      running = false;
      log('Stopped by user');
      save({ running: false });
    }
  });

  // reset stale "running" state after page reload
  chrome.storage.local.get('stats', ({ stats: s }) => {
    if (s && s.running) chrome.storage.local.set({ stats: { ...s, running: false, msg: 'Page reloaded – stopped' } });
  });
})();
