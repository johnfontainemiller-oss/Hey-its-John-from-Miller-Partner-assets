/*
  Miller & Partner - conversion helpers (mp-convert.js) v1
  1. Blog posts on phones: slim sticky bar with Get a Quote and Call.
  2. Blog posts: short callback box part-way through the article.
  3. Quote forms: Google review and rating beside the submit button.
  4. General proposal form: staff and sub-contractor section made optional.
  Callback requests go to Formspree. GA4 events: sticky_quote_click,
  sticky_call_click, inline_callback_request.
  Written with no tag-like text so it is safe anywhere.
*/
(function () {
  'use strict';
  if (window.MPConvert) return;

  var CFG = {
    endpoint: 'https://formspree.io/f/mjyyrbbb',
    phoneDisplay: '01792 001350',
    phoneHref: 'tel:+441792001350',
    defaultQuote: '/proposal-form',
    mobileMax: 768
  };

  var path = location.pathname.replace(/\/+$/, '') || '/';
  var isPost = path.indexOf('/post/') === 0;

  function ga(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]); }
    if (text) e.textContent = text;
    return e;
  }

  function css() {
    if (document.getElementById('mpcv-css')) return;
    var s = document.createElement('style');
    s.id = 'mpcv-css';
    s.textContent = [
      '.mpcv-bar{position:fixed;left:0;right:0;bottom:0;z-index:2147482000;display:none;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:#153866;box-shadow:0 -4px 16px rgba(0,0,0,.18);transform:translateY(110%);transition:transform .25s ease;font-family:Poppins,Arial,sans-serif}',
      '.mpcv-bar.mpcv-on{transform:translateY(0)}',
      '.mpcv-bar a{flex:1;display:flex;align-items:center;justify-content:center;min-height:46px;border-radius:8px;font:700 15px Poppins,Arial,sans-serif;text-decoration:none!important}',
      '.mpcv-bar .q{background:#ff7a33;color:#fff!important}',
      '.mpcv-bar .c{background:transparent;color:#fff!important;border:2px solid rgba(255,255,255,.6)}',
      '@media (max-width:768px){.mpcv-bar{display:flex}}',
      '.mpcv-cb{max-width:1100px;margin:2rem auto;background:#f0f5ff;border:1px solid #ccd9f0;border-left:5px solid #ff7a33;border-radius:0 12px 12px 0;padding:1.4rem 1.5rem;font-family:Poppins,Arial,sans-serif;box-sizing:border-box}',
      '.mpcv-cb *{box-sizing:border-box}',
      '.mpcv-cb .t{font:700 1.2rem/1.3 Poppins,Arial,sans-serif;color:#153866;margin:0 0 .35rem}',
      '.mpcv-cb .s{font:400 .97rem/1.55 Poppins,Arial,sans-serif;color:#4a5568;margin:0 0 1rem}',
      '.mpcv-cb form{display:grid;grid-template-columns:1fr 1fr 1.3fr auto;gap:.6rem;align-items:end;margin:0}',
      '.mpcv-cb label{display:block;font:600 .8rem Poppins,Arial,sans-serif;color:#153866;margin:0 0 .25rem}',
      '.mpcv-cb input{display:block;width:100%;font:400 16px Poppins,Arial,sans-serif;padding:.7rem .8rem;border:1px solid #cfd8e3;border-radius:8px;background:#fff;color:#2c3e50;min-height:46px;margin:0}',
      '.mpcv-cb input:focus{outline:2px solid #BF9C10;border-color:#BF9C10}',
      '.mpcv-cb button{min-height:46px;padding:0 1.3rem;background:#ff7a33;color:#fff;border:0;border-radius:8px;font:700 1rem Poppins,Arial,sans-serif;cursor:pointer;white-space:nowrap}',
      '.mpcv-cb button:hover{background:#ff6815}',
      '.mpcv-cb button[disabled]{opacity:.6;cursor:default}',
      '.mpcv-cb .n{font:400 .78rem/1.5 Poppins,Arial,sans-serif;color:#6b7280;margin:.7rem 0 0}',
      '.mpcv-cb .n a{color:#153866;font-weight:700}',
      '.mpcv-cb .e{display:none;color:#b42318;font:500 .85rem Poppins,Arial,sans-serif;margin:.6rem 0 0}',
      '.mpcv-cb .ok{font:600 1rem/1.5 Poppins,Arial,sans-serif;color:#153866;margin:0}',
      '@media (max-width:760px){.mpcv-cb{padding:1.2rem 1.1rem;margin:1.6rem 0}.mpcv-cb form{grid-template-columns:1fr}.mpcv-cb button{width:100%}}',
      '.mpcv-rev{margin:1.2rem 0 1rem;padding:1rem 1.1rem;background:#f7f9fc;border:1px solid #e0e8f0;border-radius:10px;font-family:Poppins,Arial,sans-serif}',
      '.mpcv-rev .st{color:#f5a623;font-size:1.05rem;letter-spacing:2px;margin:0 0 .35rem}',
      '.mpcv-rev .st span{color:#153866;font:700 .85rem Poppins,Arial,sans-serif;letter-spacing:0;margin-left:.4rem}',
      '.mpcv-rev q{display:block;font:italic 400 .93rem/1.55 Poppins,Arial,sans-serif;color:#2c3e50;quotes:none}',
      '.mpcv-rev .by{display:block;font:500 .8rem Poppins,Arial,sans-serif;color:#6b7280;margin-top:.35rem}',
      '.mpcv-opt{font-weight:400;color:#6b7280}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- helpers for blog posts ---------- */

  function articleRoot() {
    var h2s = document.querySelectorAll('h2');
    var counts = [], best = null, bestN = 0;
    for (var i = 0; i < h2s.length; i++) {
      var p = h2s[i].parentElement;
      if (!p) continue;
      var found = false;
      for (var j = 0; j < counts.length; j++) { if (counts[j].p === p) { counts[j].n++; found = true; break; } }
      if (!found) counts.push({ p: p, n: 1 });
    }
    for (var k = 0; k < counts.length; k++) { if (counts[k].n > bestN) { bestN = counts[k].n; best = counts[k].p; } }
    return bestN >= 2 ? best : null;
  }

  function quoteHref(root) {
    var scope = root || document;
    var links = scope.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var t = (links[i].textContent || '').toLowerCase();
      if (t.indexOf('get a quote') > -1 || t.indexOf('get a specialist quote') > -1) return links[i].href;
    }
    return CFG.defaultQuote;
  }

  /* ---------- 1. mobile sticky bar on posts ---------- */

  function stickyBar(root) {
    var bar = el('div', { 'class': 'mpcv-bar', role: 'region', 'aria-label': 'Get a quote' });
    var q = el('a', { 'class': 'q', href: quoteHref(root) }, 'Get a Quote');
    var c = el('a', { 'class': 'c', href: CFG.phoneHref }, 'Call ' + CFG.phoneDisplay);
    q.addEventListener('click', function () { ga('sticky_quote_click', { page_path: path }); });
    c.addEventListener('click', function () { ga('sticky_call_click', { page_path: path }); });
    bar.appendChild(q);
    bar.appendChild(c);
    document.body.appendChild(bar);

    function update() {
      if (window.innerWidth > CFG.mobileMax) { bar.classList.remove('mpcv-on'); document.body.style.paddingBottom = ''; return; }
      var y = window.pageYOffset || document.documentElement.scrollTop;
      var nearEnd = (window.innerHeight + y) >= (document.documentElement.scrollHeight - 700);
      var on = y > 500 && !nearEnd;
      bar.classList.toggle('mpcv-on', on);
      document.body.style.paddingBottom = on ? '80px' : '';
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- 2. inline callback box on posts ---------- */

  function callbackBox(root) {
    if (!root) return;
    var h2s = [];
    for (var i = 0; i < root.children.length; i++) {
      var ch = root.children[i];
      if (ch.tagName === 'H2' && !/frequently asked|related|faq/i.test(ch.textContent)) h2s.push(ch);
    }
    if (h2s.length < 2) return;
    var target = h2s[Math.max(1, Math.floor(h2s.length * 0.45))];
    if (!target) return;

    var title = (document.querySelector('h1') || {}).textContent || document.title;
    title = (title || '').replace(/\s+/g, ' ').trim().slice(0, 120);

    var box = el('div', { 'class': 'mpcv-cb' });
    box.appendChild(el('p', { 'class': 't' }, 'Rather talk it through?'));
    box.appendChild(el('p', { 'class': 's' }, 'Leave your name and number and one of our brokers will call you back to talk about your cover. No forms to fill in.'));

    var f = el('form', { novalidate: 'novalidate' });
    function field(id, lab, type, ac, extra) {
      var w = el('div');
      w.appendChild(el('label', { 'for': id }, lab));
      var a = { id: id, name: id.replace('mpcv-', ''), type: type, autocomplete: ac };
      if (extra) for (var k in extra) { if (extra.hasOwnProperty(k)) a[k] = extra[k]; }
      var inp = el('input', a);
      w.appendChild(inp);
      f.appendChild(w);
      return inp;
    }
    var nIn = field('mpcv-name', 'Your name', 'text', 'name');
    var pIn = field('mpcv-phone', 'Phone number', 'tel', 'tel', { inputmode: 'tel' });
    var wIn = field('mpcv-need', 'What do you need cover for?', 'text', 'off', { placeholder: 'e.g. ' + title.split(/[:|]/)[0].replace(/ uk$/i, '').slice(0, 40) });
    var b = el('button', { type: 'submit' }, 'Call me back');
    f.appendChild(b);
    box.appendChild(f);
    var err = el('p', { 'class': 'e', role: 'alert' }, 'Please enter your name and a valid UK phone number.');
    box.appendChild(err);
    var note = el('p', { 'class': 'n' });
    note.appendChild(document.createTextNode('We’ll only use your number to call you about your insurance. Prefer to call us? '));
    note.appendChild(el('a', { href: CFG.phoneHref }, CFG.phoneDisplay));
    box.appendChild(note);

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var digits = (pIn.value || '').replace(/[^\d]/g, '');
      if (!nIn.value.trim() || digits.length < 10 || digits.length > 13) { err.style.display = 'block'; return; }
      err.style.display = 'none';
      b.disabled = true;
      b.textContent = 'Sending…';
      var payload = {
        _subject: 'Callback request - blog post - ' + title,
        name: nIn.value.trim(),
        phone: pIn.value.trim(),
        cover_needed: wIn.value.trim(),
        article: title,
        page: location.href.split('#')[0],
        source: 'Blog callback box'
      };
      var done = function (ok) {
        if (!ok) {
          b.disabled = false;
          b.textContent = 'Call me back';
          err.textContent = 'Sorry, that didn’t send. Please call us on ' + CFG.phoneDisplay + '.';
          err.style.display = 'block';
          return;
        }
        ga('inline_callback_request', { page_path: path });
        f.parentNode.removeChild(f);
        err.style.display = 'none';
        box.querySelector('.s').textContent = '';
        box.querySelector('.t').textContent = 'Thanks, we’ll call you shortly';
        box.insertBefore(el('p', { 'class': 'ok' }, 'One of our brokers will ring you back. If it’s urgent, call us on ' + CFG.phoneDisplay + '.'), note);
      };
      try {
        fetch(CFG.endpoint, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) { done(r.ok); }).catch(function () { done(false); });
      } catch (x) { done(false); }
    });

    root.insertBefore(box, target);
  }

  /* ---------- 3. review beside submit on quote forms ---------- */

  var REVIEWS = [
    'John was very helpful in an area where other brokers could not find policies that met the needs of my business. Quick responses and always friendly!',
    'John M provided excellent support in arranging a policy suited to our needs. Despite our niche requirements, he communicated everything clearly and made the process simple. Highly recommended!'
  ];

  function formReviews() {
    var forms = document.querySelectorAll('form');
    for (var i = 0; i < forms.length; i++) {
      var f = forms[i];
      var a = (f.getAttribute('action') || '').toLowerCase();
      if (a.indexOf('formspree.io') === -1 || f.querySelector('.mpcv-rev')) continue;
      var subs = f.querySelectorAll('button[type="submit"], input[type="submit"], button:not([type])');
      var sub = subs.length ? subs[subs.length - 1] : null;
      if (!sub) continue;
      var anchor = sub;
      var p = sub.parentElement;
      if (p && p !== f && p.children.length <= 3) anchor = p;
      var r = el('div', { 'class': 'mpcv-rev' });
      var st = el('div', { 'class': 'st' }, '★★★★★');
      st.appendChild(el('span', null, 'Five star rated on Google'));
      r.appendChild(st);
      r.appendChild(el('q', null, REVIEWS[i % REVIEWS.length]));
      r.appendChild(el('span', { 'class': 'by' }, 'Google review'));
      anchor.parentNode.insertBefore(r, anchor);
    }
  }

  /* ---------- 4. proposal form: staff section optional ---------- */

  function proposalStaffOptional() {
    if (path !== '/proposal-form') return;
    var titles = document.querySelectorAll('.mp-section-title');
    var sec = null, title = null;
    for (var i = 0; i < titles.length; i++) {
      if (/^\s*Staff\s*&\s*sub-contractors/i.test(titles[i].textContent)) { title = titles[i]; sec = titles[i].parentElement; break; }
    }
    if (!sec || sec.getAttribute('data-mpcv') === '1') return;
    sec.setAttribute('data-mpcv', '1');
    var req = title.querySelector('.mp-required');
    if (req) req.parentNode.removeChild(req);
    var first = title.querySelector('span');
    if (first) first.appendChild(el('span', { 'class': 'mpcv-opt' }, ' (optional)'));
    var sub = title.querySelector('.mp-sub');
    if (sub) sub.textContent = 'Skip this if you’d rather go through staff and wages with us on the phone';

    function relax() {
      var ins = sec.querySelectorAll('input, select, textarea');
      for (var j = 0; j < ins.length; j++) {
        ins[j].required = false;
        ins[j].removeAttribute('required');
        ins[j].removeAttribute('aria-required');
      }
    }
    relax();
    sec.addEventListener('input', function () { setTimeout(relax, 0); });
    sec.addEventListener('change', function () { setTimeout(relax, 0); });
    var lbls = sec.querySelectorAll('label .mp-required, label abbr');
    for (var k = 0; k < lbls.length; k++) lbls[k].parentNode.removeChild(lbls[k]);
  }

  var postDone = false;
  function postInit(tries) {
    if (postDone) return;
    var root = articleRoot();
    if (!root && tries < 20) { setTimeout(function () { postInit(tries + 1); }, 400); return; }
    postDone = true;
    callbackBox(root);
    stickyBar(root);
  }

  /* ---------- init ---------- */

  function init() {
    css();
    if (isPost) postInit(0);
    formReviews();
    proposalStaffOptional();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(function () { formReviews(); proposalStaffOptional(); }, 2500);

  window.MPConvert = { config: CFG, init: init };
})();
