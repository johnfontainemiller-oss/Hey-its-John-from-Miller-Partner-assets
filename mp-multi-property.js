/*
  Miller & Partner - property owners form: multiple properties (mp-multi-property.js) v1
  Adds a "How many properties" question to the property owners quote form.
  Default is 1 and the form looks exactly as before. Choosing 2 to 10 opens a
  full set of property questions for each extra property (address, build,
  type, listing, flats and blocks, construction, roof, flood, subsidence,
  claims, floors, heating, rebuild, contents, letting, rent, unoccupancy,
  walls and roof). Property 1's rent, unoccupancy, walls and roof questions
  move up into the Property 1 block while more than one property is chosen,
  and go back to Cover and declarations when the count returns to 1.
  Extra properties submit with the same field names plus _p2, _p3 and so on,
  and each label starts "Property 2", so Formspree emails, the PDF and the
  intranet all show which property an answer belongs to.
  Show and hide rules for the extra properties are copied from the form's own
  stylesheet, so they behave exactly like Property 1.
  Written with no tag-like text so it is safe anywhere.
*/
(function () {
  'use strict';
  if (window.MPMultiProperty) return;

  var CFG = {
    formId: 'mp-property-quote-form',
    max: 10,
    firstField: 'property_full_address',
    lastField: 'tenant_type',
    movedFields: ['annual_rent', 'property_unoccupied', 'property_unoccupied_details', 'wall_construction', 'roof_construction'],
    countName: 'number_of_properties'
  };

  var state = null;

  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }

  function wrapperOf(grid, name) {
    var el = grid.querySelector('[name="' + name + '"]');
    if (!el) return null;
    var node = el;
    while (node && node.parentNode !== grid) node = node.parentNode;
    return node;
  }

  function fieldWrapper(el) {
    var n = el;
    while (n && !(n.classList && n.classList.contains('mp-quote-field'))) n = n.parentNode;
    return n;
  }

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function resetControls(root) {
    each(root.querySelectorAll('input, select, textarea'), function (c) {
      if (c.tagName === 'SELECT') {
        var any = false;
        each(c.options, function (o) { o.selected = o.defaultSelected; if (o.defaultSelected) any = true; });
        if (!any) c.selectedIndex = 0;
      } else if (c.type === 'radio' || c.type === 'checkbox') {
        c.checked = c.defaultChecked;
      } else {
        c.value = c.defaultValue || '';
      }
    });
  }

  function renameTree(root, n, ids, names) {
    var sfx = '_p' + n;
    var all = [root].concat(Array.prototype.slice.call(root.querySelectorAll('*')));
    each(all, function (el) {
      if (!el.getAttribute) return;
      if (el.id) { ids[el.id] = 1; el.id = el.id + sfx; }
      var nm = el.getAttribute('name');
      if (nm && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { names[nm] = 1; el.setAttribute('name', nm + sfx); }
      each(['for', 'aria-describedby', 'aria-labelledby', 'aria-controls', 'list'], function (a) {
        var v = el.getAttribute(a);
        if (v) el.setAttribute(a, v.split(/\s+/).map(function (x) { return x ? x + sfx : x; }).join(' '));
      });
    });
  }

  function prefixLabels(root, n) {
    each(root.querySelectorAll('label, legend'), function (lb) {
      if (lb.querySelector('input[type="radio"], input[type="checkbox"]')) return;
      var p = lb.parentNode;
      if (p && p.classList && (p.classList.contains('mp-radio-group') || p.classList.contains('mp-checkbox-group'))) return;
      lb.insertBefore(document.createTextNode('Property ' + n + ' \u2013 '), lb.firstChild);
    });
  }

  function sectionTitle(text) {
    var t = document.createElement('div');
    t.className = 'mp-section-title mp-mprop-title';
    t.setAttribute('style', 'grid-column:1/-1;margin:14px 0 0;padding-top:14px;border-top:2px solid #e3e9f2');
    t.textContent = text;
    return t;
  }

  // Split a selector list on top-level commas only.
  function splitSelectors(s) {
    var out = [], depth = 0, cur = '', q = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (q) { cur += ch; if (ch === q) q = ''; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === '(' || ch === '[') depth++;
      if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  // Copy every style rule that targets a Property 1 id or field name, renamed
  // for properties 2 to max, so show/hide rules and defaults carry over.
  function buildCss(widget, ids, names) {
    var idList = Object.keys(ids), nameList = Object.keys(names);
    if (!idList.length && !nameList.length) return '';
    var idRe = idList.length ? new RegExp('#(' + idList.map(escRe).join('|') + ')(?![\\w-])', 'g') : null;
    var nameRe = nameList.length ? new RegExp('\\[name="(' + nameList.map(escRe).join('|') + ')"\\]', 'g') : null;
    var css = [];

    function hits(sel) {
      if (idRe) { idRe.lastIndex = 0; if (idRe.test(sel)) return true; }
      if (nameRe) { nameRe.lastIndex = 0; if (nameRe.test(sel)) return true; }
      return false;
    }

    function doRules(rules, wrapOpen) {
      each(rules, function (r) {
        if (r.selectorText) {
          var sels = splitSelectors(r.selectorText).filter(hits);
          if (!sels.length) return;
          var outSel = [];
          for (var n = 2; n <= CFG.max; n++) {
            each(sels, function (s) {
              var x = s;
              if (idRe) x = x.replace(idRe, function (m, id) { return '#' + id + '_p' + n; });
              if (nameRe) x = x.replace(nameRe, function (m, nm) { return '[name="' + nm + '_p' + n + '"]'; });
              outSel.push(x);
            });
          }
          var block = outSel.join(',') + '{' + r.style.cssText + '}';
          css.push(wrapOpen ? wrapOpen + '{' + block + '}' : block);
        } else if (r.cssRules) {
          var w = null;
          if (typeof CSSMediaRule !== 'undefined' && r instanceof CSSMediaRule) w = '@media ' + r.conditionText;
          else if (typeof CSSSupportsRule !== 'undefined' && r instanceof CSSSupportsRule) w = '@supports ' + r.conditionText;
          if (w && !wrapOpen) doRules(r.cssRules, w);
        }
      });
    }

    each(document.querySelectorAll('style'), function (st) {
      if (st.id === 'mpmp-css') return;
      var sheet = st.sheet;
      if (!sheet) return;
      try { doRules(sheet.cssRules, null); } catch (e) {}
    });
    return css.join('\n');
  }

  function makeClone(n) {
    var box = document.createElement('div');
    box.className = 'mp-mprop-block';
    box.setAttribute('data-mp-property', String(n));
    box.setAttribute('style', 'grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 20px');
    box.appendChild(sectionTitle('Property ' + n));
    each(state.template, function (node) { box.appendChild(node.cloneNode(true)); });
    resetControls(box);
    renameTree(box, n, {}, {});
    prefixLabels(box, n);
    return box;
  }

  function moveUp(on) {
    var grid = state.grid;
    if (on && !state.moved) {
      var after = state.lastNode;
      each(state.movedNodes, function (m) {
        var ph = document.createComment('mpmp');
        m.node.parentNode.insertBefore(ph, m.node);
        m.ph = ph;
        grid.insertBefore(m.node, after.nextSibling);
        after = m.node;
      });
      state.moved = true;
    } else if (!on && state.moved) {
      each(state.movedNodes, function (m) {
        if (m.ph && m.ph.parentNode) { m.ph.parentNode.insertBefore(m.node, m.ph); m.ph.parentNode.removeChild(m.ph); }
      });
      state.moved = false;
    }
  }

  function apply(count) {
    count = Math.max(1, Math.min(CFG.max, parseInt(count, 10) || 1));
    var multi = count > 1;
    state.p1Title.style.display = multi ? '' : 'none';
    moveUp(multi);
    var anchor = state.movedNodes.length && state.moved ? state.movedNodes[state.movedNodes.length - 1].node : state.lastNode;
    for (var n = 2; n <= CFG.max; n++) {
      var b = state.blocks[n];
      if (n <= count) {
        if (!b) { b = makeClone(n); state.blocks[n] = b; }
        if (b.parentNode !== state.grid || b.previousSibling !== anchor) state.grid.insertBefore(b, anchor.nextSibling);
        anchor = b;
      } else if (b && b.parentNode) {
        b.parentNode.removeChild(b);
      }
    }
    try { if (window.MPQuotePDF && typeof window.MPQuotePDF.rescan === 'function') window.MPQuotePDF.rescan(); } catch (e) {}
  }

  function countField(grid) {
    var wrap = document.createElement('div');
    wrap.className = 'mp-quote-field full-width mp-mprop-count';
    var lab = document.createElement('label');
    lab.className = 'mp-quote-label';
    lab.setAttribute('for', 'mppo-number-of-properties');
    lab.appendChild(document.createTextNode('How many properties do you want to insure? '));
    var star = document.createElement('span'); star.textContent = '*'; lab.appendChild(star);
    var sel = document.createElement('select');
    sel.id = 'mppo-number-of-properties';
    sel.name = CFG.countName;
    sel.className = 'mp-quote-select';
    sel.required = true;
    for (var i = 1; i <= CFG.max; i++) {
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = i === CFG.max ? i + ' (more? tell us below)' : String(i);
      if (i === 1) { o.selected = true; o.defaultSelected = true; }
      sel.appendChild(o);
    }
    var hint = document.createElement('p');
    hint.className = 'mp-quote-hint';
    hint.textContent = 'Insuring more than one property? Choose how many and we will ask the property questions for each one.';
    wrap.appendChild(lab); wrap.appendChild(sel); wrap.appendChild(hint);
    sel.addEventListener('change', function () { apply(sel.value); });
    return { wrap: wrap, sel: sel };
  }

  function init(form) {
    if (form.getAttribute('data-mp-multi') === 'on') return true;
    var grid = form.querySelector('.mp-quote-grid');
    if (!grid) return false;
    var first = wrapperOf(grid, CFG.firstField);
    var last = wrapperOf(grid, CFG.lastField);
    if (!first || !last) return false;

    var nodes = [], n = first, ok = false;
    while (n) {
      if (n.nodeType === 1 && n.tagName !== 'STYLE' && n.tagName !== 'SCRIPT') nodes.push(n);
      if (n === last) { ok = true; break; }
      n = n.nextSibling;
    }
    if (!ok) return false;

    var moved = [];
    each(CFG.movedFields, function (nm) {
      var el = form.querySelector('[name="' + nm + '"]');
      var w = el && fieldWrapper(el);
      if (w && moved.every(function (m) { return m.node !== w; })) moved.push({ node: w, ph: null });
    });

    var template = nodes.concat(moved.map(function (m) { return m.node; })).map(function (x) { return x.cloneNode(true); });

    // Record Property 1 ids and names (clone so nothing live is touched) and copy their CSS.
    var ids = {}, names = {};
    var probe = document.createElement('div');
    each(template, function (t) { probe.appendChild(t.cloneNode(true)); });
    renameTree(probe, 0, ids, names);
    var widget = form.closest('#mp-quote-widget') || document;
    var st = document.createElement('style');
    st.id = 'mpmp-css';
    st.textContent = buildCss(widget, ids, names) +
      '\n#' + CFG.formId + ' .mp-mprop-block .mp-section-title{margin-bottom:0}' +
      '\n@media (max-width:768px){#' + CFG.formId + ' .mp-mprop-block{grid-template-columns:1fr!important}}';
    document.head.appendChild(st);

    var cf = countField(grid);
    var p1 = sectionTitle('Property 1');
    p1.style.display = 'none';
    grid.insertBefore(cf.wrap, first);
    grid.insertBefore(p1, first);

    state = { form: form, grid: grid, template: template, lastNode: last, movedNodes: moved, moved: false, blocks: {}, p1Title: p1, sel: cf.sel };
    form.setAttribute('data-mp-multi', 'on');

    form.addEventListener('reset', function () { setTimeout(function () { cf.sel.value = '1'; apply(1); }, 0); });
    return true;
  }

  function start() {
    var tries = 0;
    (function poll() {
      var form = document.getElementById(CFG.formId);
      if (form && init(form)) return;
      if (++tries < 80) setTimeout(poll, 250);
    })();
  }

  window.MPMultiProperty = {
    version: 1,
    set: function (n) { if (state) { state.sel.value = String(n); apply(n); } },
    count: function () { return state ? parseInt(state.sel.value, 10) : 0; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
