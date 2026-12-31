// Tells our mailer each time somebody checks a tool on the site, types a name without finishing, or opens the ranking.
// The same tool is not repeated within 10 minutes. Bots are ignored. Open the site with ?me=1 once to silence a browser, ?me=0 to undo.
(() => {
  window.tmAlert = { check() {}, typing() {}, opened() {} };
  const URL_ = 'https://script.google.com/macros/s/AKfycbxAezENKaw8JiDDgmcrm89lIg_ZuNnbTWpAi8iYOrRUYlCEYDrIu6oDgyLxTnt5JE_-rg/exec';
  try {
    const me = new URLSearchParams(location.search).get('me');
    if (me === '1') localStorage.setItem('tm_me', '1'); else if (me === '0') localStorage.removeItem('tm_me');
    if (localStorage.getItem('tm_me')) return;
  } catch (e) { /* storage blocked: alerts still work */ }
  if (!URL_ || !/(^|\.)toolmonsters\.com$/.test(location.hostname) || navigator.webdriver || /bot|crawl|spider|headless|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent)) return;

  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const AGAIN = 10 * 60 * 1000;
  let seen = {}, from = document.referrer || 'direct', sent = 0, wait = null, timer = 0;
  try {
    seen = JSON.parse(sessionStorage.getItem('tm_seen2') || '{}');
    from = sessionStorage.getItem('tm_from') || from; sessionStorage.setItem('tm_from', from);
  } catch (e) { /* no storage: one page is one visit */ }

  const send = (keys, d) => {
    if (Date.now() - (seen[keys[0]] || 0) < AGAIN || ++sent > 20) return;
    keys.forEach(k => seen[k] = Date.now());
    try { sessionStorage.setItem('tm_seen2', JSON.stringify(seen)); } catch (e) { /* same */ }
    // text/plain + no-cors: a simple request that still leaves when the tab is being closed
    fetch(URL_, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ alert: { ...d, from, page: location.href } }) }).catch(() => {});
  };
  const cancel = () => { clearTimeout(timer); wait = null; };
  const flush = () => { const w = wait; cancel(); if (w) w(); };
  const later = (ms, fn) => { cancel(); wait = fn; timer = setTimeout(flush, ms); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  window.tmAlert = {
    // a result was shown
    check(name, rank) { cancel(); send([norm(name)], { kind: 'check', tool: name, rank: rank || 0 }); },
    // a name was typed: sent only if no result follows
    typing(text, match) {
      text = String(text || '').trim().slice(0, 80);
      if (norm(text).length < 2) { cancel(); return; }
      later(8000, () => send(['typed:' + norm(text)], { kind: 'typed', tool: text, near: match ? match.n : '', rank: match ? match.r : 0 }));
    },
    // a page was opened with no search: counts once a person moves, scrolls or touches, so crawlers stay out
    opened(name, rank) {
      const evs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel'];
      const go = e => {
        if (!e.isTrusted) return;
        evs.forEach(v => removeEventListener(v, go));
        if (name) send([norm(name)], { kind: 'opened', tool: name, rank: rank || 0 });
        else if (!wait) later(20000, () => send(['ranking'], { kind: 'ranking' }));
      };
      evs.forEach(v => addEventListener(v, go, { passive: true }));
    }
  };
})();
