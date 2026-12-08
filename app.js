/* Doffy's picnic: each basket opens one website inside it. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);

  // On the internet (not on Doffy's computer) DayDream is public, Kiwi opens online behind Doffy's password, and
  // Cut It Studio opens through a link to Doffy's computer while it is on (also behind the password), so the online
  // picnic never tries to reach a visitor's own "localhost".
  const HOSTED = document.documentElement.dataset.hosted === 'link'; // a share page that only allows plain links
  const ONLINE = HOSTED || !['localhost', '127.0.0.1', ''].includes(location.hostname) || /[?&]online=1/.test(location.search);
  const PUBLIC = {
    daydream: 'https://dzoro.pythonanywhere.com/',
    kiwi: 'https://doffypicnic.pythonanywhere.com/kiwi/',
    cutit: 'https://doffypicnic.pythonanywhere.com/cutit/', // says "asleep" when Doffy's computer is off
  };
  const FRAMEABLE = new Set([PUBLIC.kiwi, PUBLIC.cutit, PUBLIC.daydream]); // online sites that allow opening inside the basket
  const AT_HOME = `<p class="warn">This one is Doffy's private studio. It runs on Doffy's own computer, so it can't be opened from the internet.</p>`;

  // Each site is tried at these addresses in order; the first one that answers is used.
  const SITES = {
    cutit: { name: 'Cut It Studio', urls: ONLINE ? [PUBLIC.cutit] : ['http://localhost:8787/', PUBLIC.cutit] },
    kiwi: { name: 'Kiwi', urls: ONLINE ? [PUBLIC.kiwi] : ['http://localhost:8765/', PUBLIC.kiwi] },
    daydream: { name: 'DayDream', urls: ONLINE ? [PUBLIC.daydream] : ['http://localhost:8766/', PUBLIC.daydream] },
  };
  const where = (url) => url.startsWith('http://localhost') ? 'on this computer' : url.replace(/^https:\/\//, '').replace(/\/$/, '');

  // ---------------------------------------------------------------- what the girl says
  const ASLEEP = '<p class="warn">It\'s still waking up. Give it a few seconds and tap the basket again.</p>';
  const PAGES = {
    hello: {
      label: 'How it works',
      html: `<h2>Hi! Welcome to Doffy's picnic 🍓</h2>
        <p>Each basket holds one website. Tap a basket and the website opens inside it, and works right there.</p>
        <p><b>Back to the picnic</b> (or Esc) brings you back here. <b>New tab</b> opens the site on its own.</p>`,
    },
    cutit: {
      label: 'Cut It Studio',
      html: `<h2>Cut It Studio ✂️</h2>
        <p>Turns one long video into short captioned clips. Add a video, it finds the best moments, frames the face and adds captions.</p>
        <div class="need">What you need</div>
        <ul><li>A video file</li><li>A few GB of free space</li><li>Optional: a free AI key for smarter titles</li></ul>`,
    },
    kiwi: {
      label: 'Kiwi',
      html: `<h2>Kiwi 🥝</h2>
        <p>Doffy's private studio: make a Pin or carousel, add the Amazon product, write the caption, and publish it to DayDream.</p>
        <div class="need">What you need</div>
        <ul><li>A Pin picture or a Pinterest board</li><li>The product's Amazon affiliate link</li><li>Optional: Pinterest, Amazon or AI keys in Settings</li></ul>`,
    },
    daydream: {
      label: 'DayDream',
      html: `<h2>DayDream ☁️</h2>
        <p>Doffy's shop-the-look site. See every post, try outfits in the Dressing Room, tap <b>Buy in Dollar</b>, like and vote.</p>
        <div class="need">What you need</div>
        <ul><li>An email (a 6-digit code is sent to it) or Google, to like and vote</li></ul>`,
    },
  };
  if (ONLINE) {
    PAGES.hello.html = `<h2>Hi! Welcome to Doffy's picnic 🍓</h2>
      <p>Each basket holds one website. <b>DayDream</b> is open to everyone: tap its basket.</p>
      <p><b>Kiwi</b> is Doffy's private studio: it opens, then asks for Doffy's password. <b>Cut It Studio</b> does the same, but only while Doffy's computer is switched on. Tap their names below to see what they do.</p>`;
    PAGES.kiwi.html += `<p class="warn">Online, Kiwi asks for Doffy's password.</p>`;
    PAGES.cutit.html += `<p class="warn">Online, Cut It asks for Doffy's password, and opens only while Doffy's computer is on.</p>`;
  }
  const ORDER = Object.keys(PAGES);

  // ---------------------------------------------------------------- the two questions at the door
  // "Who are you?" and "Who gave it to you?". The page keeps only a fingerprint to check the answers; a second
  // fingerprint of the same answers is the key that lets Cut It (on Doffy's computer) in without a password.
  // A browser that answered right once isn't asked again.
  const CHECK = 'c7ad114255f48a4b0519569365ea762cba5f806b1d1d5cb7b9d155c04e2061b6';
  const KEY_STORE = 'picnic-key';
  let picnicKey = '';
  try { picnicKey = localStorage.getItem(KEY_STORE) || ''; } catch { /* private mode: asked each visit */ }
  const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  const ask = $('#ask'), askForm = $('#askForm');
  const stage = $('.stage');
  if (/^[0-9a-f]{64}$/.test(picnicKey)) ask.hidden = true;
  else { stage.inert = true; setTimeout(() => askForm.who.focus(), 50); }
  askForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = `${askForm.who.value.trim().toLowerCase()}|${askForm.giver.value.trim().toLowerCase()}`;
    if (await sha('picnic-check:' + a) !== CHECK) {
      $('#askErr').textContent = "Hmm, that's not right. Try again.";
      askForm.classList.remove('shake'); void askForm.offsetWidth; askForm.classList.add('shake');
      return;
    }
    picnicKey = await sha('picnic-key:' + a);
    try { localStorage.setItem(KEY_STORE, picnicKey); } catch { /* fine: just for this visit */ }
    ask.hidden = true;
    stage.inert = false;
    preload('cutit');
  });
  // only Cut It's online address takes the key
  const withKey = (url) => url === PUBLIC.cutit && picnicKey ? `${url}?k=${picnicKey}` : url;

  const bubble = $('#bubble'), body = $('#bubbleBody'), nav = $('#bubbleNav'), girl = $('#girl');
  let page = 'hello';
  function say(key, extra = '') {
    page = key;
    body.innerHTML = PAGES[key].html + extra;
    nav.innerHTML = ORDER.map((k) => `<button type="button" data-page="${k}"${k === key ? ' aria-current="true"' : ''}>${PAGES[k].label}</button>`).join('');
    bubble.scrollTop = 0;
    showBubble(true);
  }
  function showBubble(on) {
    bubble.classList.toggle('hide', !on);
    girl.setAttribute('aria-expanded', String(on));
  }
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) say(b.dataset.page); });
  $('#bubbleX').addEventListener('click', () => showBubble(false));
  girl.addEventListener('click', () => {
    if (bubble.classList.contains('hide')) say(page);
    else say(ORDER[(ORDER.indexOf(page) + 1) % ORDER.length]);
  });

  // ---------------------------------------------------------------- which address answers
  async function answers(url) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3500);
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
      return true;
    } catch { return false; } finally { clearTimeout(t); }
  }
  async function find(s) {
    // an online site that opens inside the basket says "asleep" by itself, and its first answer can take
    // longer than the check waits (Cut It goes PythonAnywhere -> link -> Doffy's computer), so it isn't checked
    for (const u of s.urls) { if (FRAMEABLE.has(u) || await answers(u)) return u; }
    return null;
  }
  if (!ONLINE) Object.values(SITES).forEach(async (s) => { s.live = await find(s); });

  document.querySelectorAll('.shot').forEach((img) => {
    const miss = () => img.classList.add('missing');
    img.addEventListener('error', miss);
    if (img.complete && !img.naturalWidth) miss();
  });

  // ---------------------------------------------------------------- Doffy's links
  // Open in a new tab; if this browser blocks new tabs, go there in this one instead of doing nothing.
  document.querySelectorAll('.sign a').forEach((a) => a.addEventListener('click', (e) => {
    if (HOSTED || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const tab = window.open(a.href, '_blank');
    if (tab) tab.opener = null; else location.href = a.href;
  }));

  // ---------------------------------------------------------------- baskets
  const open = $('#open'), crate = $('#crate'), veil = $('#veil'), crateIn = $('#crateIn'), wait = $('#crateWait');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let opener = null, closeTicket = 0, byKeyboard = false;
  const frames = new Map(); // one window per site, kept alive so your work is still there when you come back

  document.querySelectorAll('.basket').forEach((b) => {
    const s = SITES[b.dataset.site];
    b.setAttribute('aria-label', `Open ${s.name}`);
    // e.detail is 0 when the basket was opened with the keyboard
    b.addEventListener('click', (e) => { byKeyboard = e.detail === 0; if (ONLINE) openOnline(b.dataset.site, b); else openSite(b.dataset.site, b); });
    let hoverT = 0;
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || bubble.classList.contains('hide')) return;
      hoverT = setTimeout(() => say(b.dataset.site), 220);
    });
    b.addEventListener('pointerleave', () => clearTimeout(hoverT));
  });

  // The opened website grows out of the print lying in the basket, at the basket's own angle
  // (and goes back into it when closed).
  function fromFloor(el) {
    const site = $('.site', el), r = site.getBoundingClientRect(), f = crate.getBoundingClientRect();
    const css = getComputedStyle(el), n = (k) => parseFloat(css.getPropertyValue(k));
    const u = site.offsetWidth / n('--sw');
    const dx = r.left + r.width / 2 - (f.left + f.width / 2), dy = r.top + r.height / 2 - (f.top + f.height / 2);
    return `translate(${dx}px, ${dy}px) rotate(${n('--r')}deg) scale(${n('--fw') * u / f.width}, ${n('--fh') * u / f.height})`;
  }

  function openOnline(id, from) {
    if (from.tagName === 'A') return; // a real link: the browser follows it
    const url = PUBLIC[id];
    if (FRAMEABLE.has(url)) return openSite(id, from); // opens inside the basket, like at home
    if (!url) {
      from.classList.remove('shake'); void from.offsetWidth; from.classList.add('shake');
      say(id, AT_HOME);
      return;
    }
    // a public site that isn't in FRAMEABLE doesn't allow being shown inside another page, so it opens on its own
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null; else location.href = url;
  }

  async function openSite(id, from) {
    const s = SITES[id];
    // check again: a site may have woken up (or gone to sleep) since the page loaded
    if (!s.live || !s.live.startsWith('http://localhost') || !(await answers(s.live))) s.live = await find(s);
    if (!s.live) {
      from.classList.remove('shake'); void from.offsetWidth; from.classList.add('shake');
      say(id, ASLEEP);
      return;
    }
    opener = from;
    closeTicket += 1;
    crate.getAnimations().forEach((x) => x.cancel()); veil.getAnimations().forEach((x) => x.cancel());
    $('#crateName').textContent = s.name;
    $('#crateWhere').textContent = where(s.live);
    $('#crateNew').href = withKey(s.live);

    showSite(id, s);

    open.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!history.state?.basket) history.pushState({ basket: id }, ''); // so the browser's Back button closes the basket
    if (!reduce.matches) {
      crate.style.transformOrigin = '50% 50%';
      crate.animate([{ transform: fromFloor(from), opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' });
      veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    }
    $('#crateClose').focus();
  }

  // Makes (or reuses) the iframe for a site, without showing it. Called early (as soon as the basket's
  // address is known) so a slow online link has already loaded by the time the basket is tapped.
  function makeFrame(id, s) {
    let f = frames.get(id);
    if (f && f.dataset.src === s.live) return f;
    if (f) f.remove();
    f = document.createElement('iframe');
    f.dataset.site = id; f.dataset.src = s.live;
    f.title = s.name;
    f.allow = 'clipboard-read; clipboard-write; fullscreen; autoplay';
    f.hidden = true;
    f.addEventListener('load', () => { f.dataset.loaded = '1'; }, { once: true });
    f.src = withKey(s.live);
    frames.set(id, f);
    crateIn.appendChild(f);
    return f;
  }

  // Starts Cut It loading quietly in the background (right after the picnic's two questions are answered,
  // or at once for a browser that answered them before), so the slow online link isn't waited on at the basket.
  function preload(id) {
    const s = SITES[id];
    if (!FRAMEABLE.has(PUBLIC[id]) || !picnicKey) return;
    s.live = PUBLIC[id];
    makeFrame(id, s);
  }
  if (ONLINE && picnicKey) preload('cutit');

  function showSite(id, s) {
    frames.forEach((f) => { f.hidden = true; });
    wait.hidden = true;
    if (!s.live.startsWith('http://localhost') && !FRAMEABLE.has(s.live)) {
      // the online copy doesn't allow being shown inside another page, so it opens in its own tab
      wait.innerHTML = `${s.name} on this computer is asleep.<br><a class="go" href="${s.live}" target="_blank" rel="noopener">Open ${s.name} online ↗</a>`;
      wait.hidden = false;
      return;
    }
    const f = makeFrame(id, s);
    if (f.dataset.loaded) { f.hidden = false; return; }
    wait.textContent = `Opening ${s.name}…`;
    wait.hidden = false;
    f.addEventListener('load', () => {
      if (opener?.dataset.site === id) { f.hidden = false; wait.hidden = true; }
    }, { once: true });
  }

  function closeSite() {
    if (open.hidden) return;
    if (history.state?.basket) history.replaceState(null, '');
    let finished = false;
    const ticket = ++closeTicket;
    const done = () => {
      if (finished || ticket !== closeTicket) return;
      finished = true;
      open.hidden = true; document.body.style.overflow = '';
      crate.getAnimations().forEach((x) => x.cancel()); veil.getAnimations().forEach((x) => x.cancel());
      // give focus back only to keyboard users; for the mouse it would leave the basket stuck lifted
      if (opener && byKeyboard) opener.focus({ preventScroll: true });
      else document.activeElement?.blur();
    };
    if (reduce.matches || !opener) return done();
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    crate.animate([{ transform: 'none', opacity: 1 }, { transform: fromFloor(opener), opacity: .3 }], { duration: 300, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' })
      .finished.then(done, () => {});
    setTimeout(done, 450); // close even when the browser pauses animations
  }
  $('#crateClose').addEventListener('click', closeSite);
  veil.addEventListener('click', closeSite);
  addEventListener('popstate', () => { if (!history.state?.basket) closeSite(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!open.hidden) closeSite(); else showBubble(false); } });

  say('hello');
  showBubble(false); // the note would cover the baskets, so the girl waits until she's clicked
})();
