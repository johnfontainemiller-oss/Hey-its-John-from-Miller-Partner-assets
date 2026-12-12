/*
  Miller & Partner - quote form exit callback (mp-exit-callback.js) v6
  Shows a "Form too long?" callback box when someone has started a quote form
  and then actually tries to leave the page without submitting it:
  clicking or tapping any link off the page (Home, the logo, a menu item),
  or pressing the browser's back button (desktop and mobile).
  v5: mouse movement alone no longer triggers it - moving towards the top of
  the screen, hovering the menu or leaving the window does nothing.
  v6: the back-button catch is set the moment someone clicks, taps or types in
  a quote form. Chrome ignores a page's extra history step unless it was added
  during a real click or key press, so arming it on autofill alone let Back
  go straight past the box.
  Shown once per browser session. Sends to Formspree only if the visitor
  asks for a call. Fires GA4 events callback_popup_shown and callback_request.
  Written with no tag-like text so it is safe anywhere.
*/
(function () {
  'use strict';
  if (window.MPExitCallback) return;

  var CFG = {
    endpoint: 'https://formspree.io/f/mjyyrbbb',
    sessionKey: 'mpExitCbShown',
    minArmDelayMs: 0,
    debug: false
  };

  var state = {
    started: false,
    submitted: false,
    form: null,
    startedAt: 0,
    shown: false,
    historyArmed: false,
    modal: null,
    pendingHref: null,
    pendingBack: false,
    trapUrl: ''
  };

  function log() { if (CFG.debug && window.console) console.log.apply(console, ['[MPExitCallback]'].concat([].slice.call(arguments))); }

  function ss(get, val) {
    try {
      if (get) return window.sessionStorage.getItem(CFG.sessionKey);
      window.sessionStorage.setItem(CFG.sessionKey, val);
    } catch (e) { return null; }
  }

  function isQuoteForm(f) {
    if (!f || f.tagName !== 'FORM') return false;
    var a = (f.getAttribute('action') || '').toLowerCase();
    if (a.indexOf('formspree.io') > -1 && a.indexOf(CFG.endpoint.split('/f/')[1]) === -1) return true;
    if (f.id === 'mp-quote-form') return true;
    return false;
  }

  function ga(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }

  function formName(f) {
    var t = '';
    if (f) {
      var h = f.querySelector('h1, h2, .mp-form-title, .mp-header-title');
      if (!h) {
        var p = f.parentElement, i = 0;
        while (p && i < 4 && !h) { h = p.querySelector('h1, h2'); p = p.parentElement; i++; }
      }
      if (h) t = (h.textContent || '').replace(/\s+/g, ' ').trim();
    }
    return (t || document.title || 'Quote form').slice(0, 120);
  }

  function fieldLabel(el) {
    var l = '';
    if (el.id) {
      var lab = document.querySelector('label[for="' + el.id.replace(/"/g, '') + '"]');
      if (lab) l = lab.textContent;
    }
    if (!l) { var c = el.closest('label'); if (c) l = c.textContent; }
    if (!l) l = el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || '';
    return l.replace(/\s+/g, ' ').replace(/\*/g, '').trim().slice(0, 80);
  }

  function findValue(f, patterns) {
    if (!f) return '';
    var els = f.querySelectorAll('input, select, textarea');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'file') continue;
      var key = ((el.name || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('autocomplete') || '') + ' ' + fieldLabel(el)).toLowerCase();
      for (var p = 0; p < patterns.length; p++) {
        if (patterns[p].test(key) && el.value && el.value.trim()) return el.value.trim();
      }
    }
    return '';
  }

  function answersSoFar(f) {
    if (!f) return '';
    var out = [], seen = {};
    var els = f.querySelectorAll('input, select, textarea');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'submit' || el.type === 'button') continue;
      if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) continue;
      var v = (el.value || '').trim();
      if (!v) continue;
      var lab = fieldLabel(el) || el.name || 'Field';
      var line = lab + ': ' + v.slice(0, 300);
      if (seen[line]) continue;
      seen[line] = 1;
      out.push(line);
      if (out.length >= 60) break;
    }
    return out.join('\n');
  }

  /* ---------- tracking form progress ---------- */

  function onFieldActivity(e) {
    var t = e.target;
    if (!t || !t.form || !isQuoteForm(t.form)) return;
    if (t.type === 'hidden' || t.type === 'submit' || t.type === 'button') return;
    var hasVal = (t.type === 'checkbox' || t.type === 'radio') ? t.checked : !!(t.value && t.value.trim());
    if (!hasVal) return;
    if (!state.started) {
      state.started = true;
      state.startedAt = Date.now();
      log('form started', formName(t.form));
    }
    state.form = t.form;
    armHistoryTrap();
  }

  function onSubmit(e) {
    if (isQuoteForm(e.target)) { state.submitted = true; log('form submitted'); }
  }

  function canShow() {
    if (state.shown || state.submitted || !state.started) return false;
    if (Date.now() - state.startedAt < CFG.minArmDelayMs) return false;
    if (ss(true) === '1') return false;
    return true;
  }

  /* ---------- exit triggers ---------- */

  function leavesPage(a) {
    var h = a.getAttribute('href') || '';
    if (!h || h.charAt(0) === '#' || /^(tel:|mailto:|sms:|javascript:)/i.test(h)) return false;
    if (a.target === '_blank') return false;
    try {
      var u = new URL(a.href, location.href);
      if (u.pathname === location.pathname && u.host === location.host) return false;
    } catch (x) { return false; }
    return true;
  }

  function onLinkClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || (state.modal && state.modal.contains(a))) return;
    if (!leavesPage(a) || !canShow()) return;
    e.preventDefault();
    e.stopPropagation();
    state.pendingHref = a.href;
    show('link_click');
  }

  /* Back button: once a form is started, one extra history entry is added for
     this same page, so the first press of Back lands here instead of leaving. */
  function armHistoryTrap() {
    if (state.historyArmed || ss(true) === '1') return;
    try {
      history.pushState({ mpExitCb: 1 }, '', location.href);
      state.trapUrl = location.href;
      state.historyArmed = true;
      log('history trap armed');
    } catch (e) {}
  }

  function onPopState(e) {
    if (!state.historyArmed) return;
    /* a jump link on the page (#section) also fires this - only a step back
       to the page as it was before the extra entry counts as leaving */
    if (e && e.state && e.state.mpExitCb) return;
    if (location.href !== state.trapUrl) return;
    state.historyArmed = false;
    if (canShow()) {
      state.pendingBack = true;
      show('back_button');
    } else {
      history.back();
    }
  }

  /* a real click, tap or key press inside a quote form: set the back-button
     catch now, while Chrome counts it as the visitor's own action */
  function onGesture(e) {
    var t = e.target;
    var f = t && t.closest ? t.closest('form') : null;
    if (f && isQuoteForm(f)) armHistoryTrap();
  }

  /* ---------- modal ---------- */

  function css() {
    if (document.getElementById('mpxcb-css')) return;
    var s = document.createElement('style');
    s.id = 'mpxcb-css';
    s.textContent = [
      '.mpxcb-ov{position:fixed;inset:0;background:rgba(10,24,48,.6);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Poppins,Arial,sans-serif;animation:mpxcbf .2s ease}',
      '@keyframes mpxcbf{from{opacity:0}to{opacity:1}}',
      '.mpxcb-box{background:#fff;border-radius:14px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.3);overflow:hidden;position:relative}',
      '.mpxcb-top{background:#153866;color:#fff;padding:22px 24px 18px}',
      '.mpxcb-top h2{margin:0 0 6px;font:700 22px/1.25 Poppins,Arial,sans-serif;color:#fff}',
      '.mpxcb-top p{margin:0;font:400 15px/1.5 Poppins,Arial,sans-serif;color:#d4e2f5}',
      '.mpxcb-x{position:absolute;top:10px;right:12px;background:none;border:0;color:#fff;font-size:26px;line-height:1;cursor:pointer;width:44px;height:44px}',
      '.mpxcb-body{padding:20px 24px 22px}',
      '.mpxcb-body label{display:block;font:600 14px/1.4 Poppins,Arial,sans-serif;color:#153866;margin:0 0 6px}',
      '.mpxcb-body input,.mpxcb-body select{display:block;width:100%;box-sizing:border-box;font:400 16px Poppins,Arial,sans-serif;padding:12px 14px;border:1px solid #cfd8e3;border-radius:8px;margin:0 0 14px;background:#fff;color:#2c3e50;min-height:46px}',
      '.mpxcb-body input:focus,.mpxcb-body select:focus{outline:2px solid #BF9C10;border-color:#BF9C10}',
      '.mpxcb-btn{display:block;width:100%;background:#ff7a33;color:#fff;border:0;border-radius:8px;padding:14px;font:700 16px Poppins,Arial,sans-serif;cursor:pointer;min-height:48px}',
      '.mpxcb-btn:hover{background:#ff6815}',
      '.mpxcb-btn[disabled]{opacity:.6;cursor:default}',
      '.mpxcb-no{display:block;margin:12px auto 0;background:none;border:0;color:#4b5868;font:500 14px Poppins,Arial,sans-serif;text-decoration:underline;cursor:pointer;padding:8px}',
      '.mpxcb-note{font:400 12px/1.5 Poppins,Arial,sans-serif;color:#6b7280;margin:12px 0 0;text-align:center}',
      '.mpxcb-err{color:#b42318;font:500 13px Poppins,Arial,sans-serif;margin:-8px 0 12px;display:none}',
      '.mpxcb-ok{text-align:center;padding:8px 0}',
      '.mpxcb-ok strong{display:block;font:700 18px Poppins,Arial,sans-serif;color:#153866;margin:0 0 6px}',
      '.mpxcb-ok p{font:400 15px/1.5 Poppins,Arial,sans-serif;color:#4b5868;margin:0 0 14px}',
      '.mpxcb-call{color:#153866;font-weight:700;text-decoration:none}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]); }
    if (text) e.textContent = text;
    return e;
  }

  function close(reason) {
    if (!state.modal) return;
    state.modal.parentNode && state.modal.parentNode.removeChild(state.modal);
    state.modal = null;
    document.removeEventListener('keydown', onKey, true);
    if (reason) ga('callback_popup_closed', { reason: reason, form_name: formName(state.form) });
    var go = state.pendingHref, back = state.pendingBack;
    state.pendingHref = null;
    state.pendingBack = false;
    /* they were leaving: unless they chose to carry on with the form, let them go */
    if (reason && reason !== 'carry_on') {
      if (go) { setTimeout(function () { location.href = go; }, 60); }
      else if (back) { setTimeout(function () { history.back(); }, 60); }
    }
  }

  function onKey(e) { if (e.key === 'Escape') close('escape'); }

  function show(trigger) {
    state.shown = true;
    ss(false, '1');
    css();
    var f = state.form;
    var fname = formName(f);

    var ov = el('div', { 'class': 'mpxcb-ov', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mpxcb-h' });
    var box = el('div', { 'class': 'mpxcb-box' });
    var top = el('div', { 'class': 'mpxcb-top' });
    var x = el('button', { 'class': 'mpxcb-x', type: 'button', 'aria-label': 'Close' }, '×');
    top.appendChild(x);
    top.appendChild(el('h2', { id: 'mpxcb-h' }, 'Form too long?'));
    top.appendChild(el('p', null, 'Leave your number and one of our brokers will call you to finish your quote over the phone.'));

    var body = el('div', { 'class': 'mpxcb-body' });
    var form = el('form', { novalidate: 'novalidate' });

    var first = findValue(f, [/first/, /forename/]);
    var last = findValue(f, [/last name|surname|last_name/]);
    var full = findValue(f, [/full name|contact name|contact_name|your name|^name /]);
    var nameVal = (full || (first + ' ' + last)).trim();
    var phoneVal = findValue(f, [/phone|tel|mobile/]);

    form.appendChild(el('label', { 'for': 'mpxcb-name' }, 'Your name'));
    var nIn = el('input', { id: 'mpxcb-name', name: 'name', type: 'text', autocomplete: 'name' });
    nIn.value = nameVal;
    form.appendChild(nIn);

    form.appendChild(el('label', { 'for': 'mpxcb-phone' }, 'Phone number'));
    var pIn = el('input', { id: 'mpxcb-phone', name: 'phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', required: 'required' });
    pIn.value = phoneVal;
    form.appendChild(pIn);
    var err = el('div', { 'class': 'mpxcb-err', role: 'alert' }, 'Please enter a valid UK phone number.');
    form.appendChild(err);

    form.appendChild(el('label', { 'for': 'mpxcb-when' }, 'Best time to call'));
    var sel = el('select', { id: 'mpxcb-when', name: 'best_time' });
    ['As soon as possible', 'This morning', 'This afternoon', 'Tomorrow'].forEach(function (o) { sel.appendChild(el('option', null, o)); });
    form.appendChild(sel);

    var btn = el('button', { 'class': 'mpxcb-btn', type: 'submit' }, 'Call me back');
    form.appendChild(btn);
    var no = el('button', { 'class': 'mpxcb-no', type: 'button' }, 'No thanks, I’ll carry on with the form');
    form.appendChild(no);
    form.appendChild(el('p', { 'class': 'mpxcb-note' }, 'We’ll only use your number to call you about this quote.'));

    body.appendChild(form);
    box.appendChild(top);
    box.appendChild(body);
    ov.appendChild(box);
    document.body.appendChild(ov);
    state.modal = ov;
    document.addEventListener('keydown', onKey, true);

    x.addEventListener('click', function () { close('close_button'); });
    no.addEventListener('click', function () { close('carry_on'); });
    ov.addEventListener('click', function (e) { if (e.target === ov) close('backdrop'); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var digits = (pIn.value || '').replace(/[^\d]/g, '');
      if (digits.length < 10 || digits.length > 13) { err.style.display = 'block'; pIn.focus(); return; }
      err.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Sending…';

      var payload = {
        _subject: 'Callback request - left quote form part-way - ' + fname,
        name: nIn.value.trim(),
        phone: pIn.value.trim(),
        best_time: sel.value,
        email: findValue(f, [/email/]),
        business_name: findValue(f, [/business|trading name|company name/]),
        form_name: fname,
        page: location.href.split('#')[0],
        trigger: trigger,
        answers_so_far: answersSoFar(f)
      };

      var done = function (ok) {
        if (!ok) {
          btn.disabled = false;
          btn.textContent = 'Call me back';
          err.textContent = 'Sorry, that didn’t send. Please call us on 01792 001350.';
          err.style.display = 'block';
          return;
        }
        ga('callback_request', { form_name: fname, page_path: location.pathname, trigger: trigger });
        body.textContent = '';
        var ok2 = el('div', { 'class': 'mpxcb-ok' });
        ok2.appendChild(el('strong', null, 'Thanks, we’ll call you shortly'));
        ok2.appendChild(el('p', null, 'One of our brokers will ring you to finish your quote. If it’s urgent, call us on 01792 001350.'));
        var b2 = el('button', { 'class': 'mpxcb-btn', type: 'button' }, 'Close');
        b2.addEventListener('click', function () { close(null); });
        ok2.appendChild(b2);
        body.appendChild(ok2);
      };

      try {
        fetch(CFG.endpoint, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) { done(r.ok); }).catch(function () { done(false); });
      } catch (ex) { done(false); }
    });

    ga('callback_popup_shown', { form_name: fname, page_path: location.pathname, trigger: trigger });
    setTimeout(function () { (pIn.value ? btn : pIn).focus(); }, 50);
    log('shown via', trigger);
  }

  /* ---------- init ---------- */

  document.addEventListener('input', onFieldActivity, true);
  document.addEventListener('change', onFieldActivity, true);
  document.addEventListener('keyup', onFieldActivity, true);
  document.addEventListener('paste', function (e) { setTimeout(function () { onFieldActivity(e); }, 0); }, true);
  document.addEventListener('submit', onSubmit, true);
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('touchstart', onGesture, { capture: true, passive: true });
  document.addEventListener('keydown', onGesture, true);
  document.addEventListener('click', onLinkClick, true);
  window.addEventListener('popstate', onPopState);

  window.MPExitCallback = {
    config: CFG,
    state: state,
    test: function () { state.started = true; state.startedAt = 0; state.form = state.form || document.querySelector('form'); state.shown = false; try { sessionStorage.removeItem(CFG.sessionKey); } catch (e) {} show('manual_test'); }
  };
})();
