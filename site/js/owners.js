// The table of shareholders on a company's dashboard: who owns it, then who owns its owners,
// up to the people. App.owners.start(id) fills it; see page.js.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) return;

  var ui = App.ui, el = ui.el, G = App.group;
  var body = document.getElementById('owners-rows');
  var rootId = null;
  var totals = new Map();   // owner id -> its share of the company, all paths added: see G.holders
  var open = new Set();     // keys of the expanded rows

  // What one line brings to the company at the top: the shares multiplied along its own path.
  // The lines below a company add up to its contribution; the lines of one owner to its total share.
  function contribution(above, links) {
    var list = [];
    above.forEach(function (a) {
      links.forEach(function (l) {
        var right = G.through(a.right_type, l.right_type);
        var sum = list.find(function (x) { return x.right_type === right; });
        if (!sum) { sum = { right_type: right, pct: null, unknown_paths: 0 }; list.push(sum); }
        if (a.pct !== null && l.pct !== null) sum.pct = (sum.pct || 0) + a.pct * l.pct / 100;
        if (a.pct === null || l.pct === null || a.unknown_paths) sum.unknown_paths++;
      });
    });
    return list.sort(G.sortRights);
  }
  function shares(list) { return lines(list, function (x) { return ui.share(x.pct, x.unknown_paths > 0); }); }

  // The share of the income ("usufruct") or of the capital ("bare_ownership"), all paths added:
  // full ownership carries both. It assumes that what companies receive keeps going up, so mixed
  // paths count too, on the side given by G.holders. The figure is then in italics: it is not
  // a firm right, and a column with such figures may go over 100 %.
  function equivalent(rights, right) {
    var parts = [];
    rights.forEach(function (x) {
      if (x.right_type === 'full_ownership' || x.right_type === right) parts.push(x);
      else if (x.later[right]) parts.push(x.later[right]);
    });
    var known = parts.filter(function (x) { return x.pct !== null; });
    var partial = parts.some(function (x) { return x.unknown_paths > 0; });
    var pct = known.reduce(function (sum, x) { return sum + x.pct; }, 0);
    var cell = el('div', '', ui.share(known.length || !partial ? pct : null, partial));
    if (rights.some(function (x) { return x.later[right]; })) {
      cell.className = 'is-later';
      cell.title = App.t('right.mixed.help');
    }
    return cell;
  }

  // One row per owner of a company; several rights share the row.
  // A company already on the way up is shown, without opening it again.
  function owners(n) {
    if (n.loop || n.path.length > G.MAX_LINKS) return [];
    var groups = new Map();
    G.get(G.linksByOwned, n.id).forEach(function (l) { G.push(groups, l.owner_id, l); });
    function largest(links) { return Math.max.apply(null, links.map(function (l) { return l.pct === null ? -1 : l.pct; })); }
    return Array.from(groups, function (g) {
      return { id: g[0], links: g[1].sort(G.sortRights), brings: contribution(n.brings, g[1]), path: n.path.concat(g[0]), key: n.key + '/' + g[0], loop: n.path.indexOf(g[0]) !== -1 };
    }).sort(function (a, b) { return largest(b.links) - largest(a.links) || G.byName(G.thing(a.id), G.thing(b.id)); });
  }

  function root() { return { id: rootId, links: null, brings: [{ right_type: 'full_ownership', pct: 100, unknown_paths: 0 }], path: [rootId], key: rootId, loop: false }; }

  function lines(list, text) {
    return list.length ? list.map(function (x) { return el('div', '', [text(x)].concat(ui.right(x.right_type))); }) : '—';
  }
  function known(links, field) { return links.filter(function (l) { return l[field] !== null; }); }

  function row(n, depth, children) {
    var t = G.thing(n.id);
    var cell = el('div', 'cell-name');
    cell.style.paddingLeft = Math.min(depth, 8) * 14 + 'px';
    if (!children.length) cell.append(el('span', 'no-toggle'));
    else {
      var toggle = el('button', 'toggle', el('span', '', '▸'));
      toggle.type = 'button';
      toggle.setAttribute('data-key', n.key);
      toggle.setAttribute('aria-expanded', String(open.has(n.key)));
      toggle.setAttribute('aria-label', App.t('table.toggle', { name: G.name(t) }));
      toggle.addEventListener('click', function () {
        if (open.has(n.key)) open.delete(n.key); else open.add(n.key);
        draw();
        Array.from(body.querySelectorAll('.toggle')).find(function (b) { return b.getAttribute('data-key') === n.key; }).focus({ preventScroll: true });
      });
      cell.append(toggle);
    }
    var note = [t && (t.kind === 'person' ? App.t('kind.person') : App.t('kind.company') + (G.subtitle(t) ? ' ' + G.subtitle(t) : '')),
      n.loop ? App.t('owner.cross') : ''].filter(Boolean).join(' · ');
    cell.append(el('div', 'owner-name', [n.links ? ui.entity(t && t.data) : el('strong', '', G.name(t)), el('small', '', note)]));
    var th = el('th', '', cell);
    th.scope = 'row';
    var links = n.links || [];
    function equivalents(right) { return el('td', '', n.links ? (n.loop ? '—' : equivalent(G.get(totals, n.id), right)) : ui.percent(100)); }
    return el('tr', '', [th,
      el('td', '', lines(links, function (l) { return ui.share(l.pct); })),
      el('td', '', shares(n.brings)),
      equivalents('usufruct'),
      equivalents('bare_ownership'),
      el('td', '', lines(known(links, 'number_of_shares'), function (l) { return ui.number(l.number_of_shares); })),
      el('td', '', lines(known(links, 'amount_invested'), function (l) { return ui.money(l.amount_invested, 'EUR'); }))]);
  }

  // The part of a company whose owners are not recorded.
  function missingRow(list, above, depth) {
    var cell = el('div', 'cell-name', [el('span', 'no-toggle'), el('span', 'is-unknown', ui.unknown())]);
    cell.style.paddingLeft = Math.min(depth, 8) * 14 + 'px';
    var th = el('th', '', cell);
    th.scope = 'row';
    return el('tr', '', [th, el('td', '', lines(list, function (m) { return ui.percent(m.pct); })), el('td', '', shares(contribution(above, list))), el('td', '', '—'), el('td', '', '—'), el('td', '', '—'), el('td', '', '—')]);
  }

  function draw() {
    document.getElementById('owners-head').replaceChildren.apply(document.getElementById('owners-head'),
      [App.t('owners.name'), App.t('owners.direct'), App.t('owners.contribution'), App.t('owners.income'), App.t('owners.capital'), App.t('owners.shares'), App.t('col.invested')]
        .map(function (text) { var th = el('th', '', text); th.scope = 'col'; return th; }));
    var rows = [];
    (function add(n, depth) {
      var children = owners(n);
      rows.push(row(n, depth, children));
      if (!children.length || !open.has(n.key)) return;
      children.forEach(function (c) { add(c, depth + 1); });
      var missing = ui.missing(G.ownerLinks(n.id));
      if (missing.length) rows.push(missingRow(missing, n.brings, depth + 1));
    })(root(), 0);
    body.replaceChildren.apply(body, rows);
    document.getElementById('owners-note').textContent = App.t('owners.note', { name: G.name(G.thing(rootId)) });
  }

  App.owners = {
    start: function (id) {
      rootId = id;
      totals = G.holders(id);
      open.add(id);
      document.getElementById('owners-open').addEventListener('click', function () {
        (function all(n) {
          var children = owners(n);
          if (children.length) open.add(n.key);
          children.forEach(all);
        })(root());
        draw();
      });
      document.getElementById('owners-close').addEventListener('click', function () { open = new Set([rootId]); draw(); });
      App.onLang(draw);
      draw();
      document.getElementById('associes').hidden = false;
    }
  };
})();
