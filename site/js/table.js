// Table view: who owns what, as an expandable tree starting from any person or company.
// The address keeps the starting point: tableau.html?racine=<id>.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var ui = App.ui, el = ui.el, row = ui.row;
  var G = App.group, get = G.get, push = G.push, thing = G.thing, isAsset = G.isAsset, name = G.name, byName = G.byName;
  var buildings = G.buildings, businesses = G.businesses, linksByOwner = G.linksByOwner, linksByOwned = G.linksByOwned;
  var view = document.getElementById('app-view');
  var panel = document.getElementById('details');
  var rootSelect = document.getElementById('root');
  var search = document.getElementById('search');
  var body = document.getElementById('grid-rows');

  var rootId = null;
  var totals = new Map();        // id -> [{ right_type, pct, unknown_paths }], from the database
  var paths = [];                // every path from the root, from the database
  var open = new Set();          // keys of the expanded rows
  var show = { company: true, asset: true, people: false, outside: false };
  var sort = null;               // { id, down }
  var selected = null;           // id of the thing in the details panel
  var request = 0;

  // ---- tree ----

  // One row per thing owned by a parent; several rights in it share the row.
  function node(id, parent, links) {
    return { id: id, thing: thing(id), parent: parent, links: links,
      path: parent ? parent.path.concat(id) : [id], key: parent ? parent.key + '/' + id : id };
  }

  function owned(n) {
    if (n.coowner || n.path.length > G.MAX_LINKS) return [];
    var groups = new Map();
    get(linksByOwner, n.id).forEach(function (l) {
      if (n.path.indexOf(l.owned_id) === -1 && thing(l.owned_id)) push(groups, l.owned_id, l);
    });
    return Array.from(groups, function (g) { return node(g[0], n, g[1]); });
  }

  // The other owners of a row's company or property: people, and companies outside the root's own holdings.
  function coowners(n) {
    if (n.coowner || !(show.people || show.outside)) return [];
    var groups = new Map();
    get(linksByOwned, n.id).forEach(function (l) {
      var t = thing(l.owner_id);
      if (!t || (n.parent && n.parent.id === t.id) || t.id === rootId) return;
      if (t.kind === 'person' ? show.people : show.outside && !totals.has(t.id)) push(groups, t.id, l);
    });
    return Array.from(groups, function (g) {
      var c = node(g[0], n, g[1]);
      c.coowner = true;
      c.key = n.key + '/by/' + g[0];
      return c;
    });
  }

  function children(n) {
    if (!n.children) {
      var below = owned(n).filter(function (c) { return isAsset(c.thing) ? show.asset : true; });
      n.children = coowners(n).sort(order).concat(below.sort(order));
    }
    return n.children;
  }

  // Every row of the tree, whether expanded or not.
  function everyNode(n, list) {
    list.push(n);
    children(n).forEach(function (c) { everyNode(c, list); });
    return list;
  }

  function visibleRows(root) {
    var words = ui.plain(search.value).split(/\s+/).filter(Boolean);
    function found(n) { var text = ui.plain(name(n.thing)); return words.every(function (w) { return text.indexOf(w) !== -1; }); }
    function put(list, n, depth, expanded) { n.depth = depth; n.expanded = expanded; list.push(n); }
    var rows = [];

    // Without the companies, everything else is one flat list, one row per direct owner.
    if (!show.company) {
      var seen = new Set();
      everyNode(root, []).forEach(function (n) {
        if (!n.parent || (n.thing.kind === 'company' && !n.coowner) || !found(n)) return;
        var key = n.parent.id + n.id + Boolean(n.coowner);
        if (seen.has(key)) return;
        seen.add(key);
        n.flat = true;
        put(rows, n, 0, null);
      });
      return rows.sort(order);
    }
    // A search shows what matches, with the rows above it.
    if (words.length) {
      var keep = new Set();
      everyNode(root, []).filter(found).forEach(function (n) { for (var x = n; x; x = x.parent) keep.add(x); });
      (function walk(n, depth) {
        if (!keep.has(n)) return;
        put(rows, n, depth, null);
        children(n).forEach(function (c) { walk(c, depth + 1); });
      })(root, 0);
      return rows;
    }
    (function walk(n, depth) {
      var has = children(n).length > 0;
      put(rows, n, depth, has ? open.has(n.key) : null);
      if (has && open.has(n.key)) children(n).forEach(function (c) { walk(c, depth + 1); });
    })(root, 0);
    return rows;
  }

  // ---- columns ----

  function sum(list, field) {
    var known = list.filter(function (x) { return x[field] !== null; });
    return known.length ? known.reduce(function (s, x) { return s + x[field]; }, 0) : null;
  }
  // One line per right: usufruct and bare ownership are never added together.
  function byRight(list, write) {
    return list.slice().sort(G.sortRights).map(function (x) { return el('div', '', [write(x)].concat(ui.right(x.right_type))); });
  }
  function dash() { return el('span', 'muted', '—'); }
  function largest(list) { return list.length ? Math.max.apply(null, list.map(function (x) { return x === null ? -1 : x; })) : null; }

  function rootTotals(n) {
    if (n.coowner) return [];
    return n.id === rootId ? [{ right_type: 'full_ownership', pct: 100, unknown_paths: 0 }] : get(totals, n.id);
  }
  function totalText(t) {
    if (t.pct === null) return App.t('unknown.pct');
    if (!t.unknown_paths) return ui.percent(t.pct);
    var text = el('span', '', '≥ ' + ui.percent(t.pct));
    text.title = App.t('table.partial');
    return text;
  }
  function value(n, kind) { return n.coowner ? null : ui.latestValue(n.thing.values, kind); }
  function valueColumn(kind) {
    return {
      id: kind,
      cell: function (n) { var v = value(n, kind); return v ? ui.money(v.amount, v.currency) : dash(); },
      sort: function (n) { var v = value(n, kind); return v ? v.amount : null; }
    };
  }
  function ownerColumn(id, list) {
    function text(n) { return n.coowner || !isAsset(n.thing) || !list(n.thing).length ? null : G.ownerNames(list(n.thing)); }
    return { id: id, text: true, cell: function (n) { return text(n) || dash(); }, sort: text };
  }

  var COLUMNS = [
    { id: 'pctParent',
      cell: function (n) { return n.links ? byRight(n.links, function (l) { return l.pct === null ? App.t('unknown.pct') : ui.percent(l.pct); }) : dash(); },
      sort: function (n) { return n.links ? largest(n.links.map(function (l) { return l.pct; })) : null; } },
    { id: 'pctRoot',
      cell: function (n) { var t = rootTotals(n); return t.length ? byRight(t, totalText) : dash(); },
      sort: function (n) { return largest(rootTotals(n).map(function (t) { return t.pct; })); } },
    { id: 'sharesParent',
      cell: function (n) {
        var known = (n.links || []).filter(function (l) { return l.number_of_shares !== null; });
        return known.length ? byRight(known, function (l) { return ui.number(l.number_of_shares); }) : dash();
      },
      sort: function (n) { return n.links ? largest(n.links.map(function (l) { return l.number_of_shares; })) : null; } },
    { id: 'sharesRoot',
      cell: function (n) {
        var all = n.thing.data.total_shares;
        var known = all && n.id !== rootId ? rootTotals(n).filter(function (t) { return t.pct !== null; }) : [];
        return known.length ? byRight(known, function (t) { return (t.unknown_paths ? '≥ ' : '') + ui.number(t.pct * all / 100); }) : dash();
      },
      sort: function (n) {
        var pct = largest(rootTotals(n).map(function (t) { return t.pct; }));
        return n.thing.data.total_shares && pct !== null && n.id !== rootId ? pct * n.thing.data.total_shares : null;
      } },
    valueColumn('book'),
    valueColumn('estimated'),
    { id: 'invested',
      cell: function (n) { var s = n.links ? sum(n.links, 'amount_invested') : null; return s === null ? dash() : ui.money(s, 'EUR'); },
      sort: function (n) { return n.links ? sum(n.links, 'amount_invested') : null; } },
    ownerColumn('walls', buildings),
    ownerColumn('business', businesses)
  ];

  // Hidden columns are remembered on this device.
  var STORE = 'app-hidden-columns';
  var hidden = [];
  try { hidden = JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { /* all columns shown */ }
  function columns() { return COLUMNS.filter(function (c) { return hidden.indexOf(c.id) === -1; }); }

  // Companies first, then by name, unless a column was chosen. Unknown values always come last.
  function order(a, b) {
    var column = sort && COLUMNS.find(function (c) { return c.id === sort.id; });
    if (column) {
      var x = column.sort(a);
      var y = column.sort(b);
      if (x !== y && (x === null || y === null)) return x === null ? 1 : -1;
      var diff = x === y ? 0 : typeof x === 'string' ? x.localeCompare(y, 'fr') : x - y;
      if (diff) return sort.down ? -diff : diff;
    } else if (!sort && isAsset(a.thing) !== isAsset(b.thing)) return isAsset(a.thing) ? 1 : -1;
    return (sort && sort.id === 'name' && sort.down ? -1 : 1) * byName(a.thing, b.thing);
  }

  // ---- drawing the table ----

  function button(className, content, onClick) {
    var b = el('button', className, content);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function drawHead() {
    var head = document.getElementById('grid-head');
    head.replaceChildren();
    [{ id: 'name' }].concat(columns()).forEach(function (c) {
      var mark = sort && sort.id === c.id ? (sort.down ? ' ↓' : ' ↑') : '';
      var b = App.term(button('', '', function () {
        // First the largest figures (or A to Z), then the reverse, then the usual order.
        var textual = c.text || c.id === 'name';
        if (!sort || sort.id !== c.id) sort = { id: c.id, down: !textual };
        else if (sort.down !== !textual) sort = null;
        else sort = { id: c.id, down: textual };
        draw();
        document.querySelector('[data-column="' + c.id + '"]').focus();
      }), 'col.' + c.id);
      b.append(mark);
      b.setAttribute('data-column', c.id);
      var th = el('th', c.text ? 'is-text' : '', b);
      th.scope = 'col';
      if (mark) th.setAttribute('aria-sort', sort.down ? 'descending' : 'ascending');
      head.append(th);
    });
  }

  function drawRow(n) {
    var cell = el('div', 'cell-name');
    cell.style.paddingLeft = Math.min(n.depth, 8) * 14 + 'px';
    if (n.expanded === null) cell.append(el('span', 'no-toggle'));
    else {
      var toggle = button('toggle', el('span', '', '▸'), function () {
        if (open.has(n.key)) open.delete(n.key); else open.add(n.key);
        draw();
        var again = Array.from(body.querySelectorAll('.toggle')).find(function (b) { return b.getAttribute('data-key') === n.key; });
        if (again) again.focus({ preventScroll: true });
      });
      toggle.setAttribute('data-key', n.key);
      toggle.setAttribute('aria-expanded', String(n.expanded));
      toggle.setAttribute('aria-label', App.t('table.toggle', { name: name(n.thing) }));
      cell.append(toggle);
    }
    var label = button('open', name(n.thing), function () { select(n.id); });
    var note = [n.coowner ? App.t('table.coowner') : '', G.subtitle(n.thing), n.flat ? App.t('table.at', { name: name(n.parent.thing) }) : ''];
    note = note.filter(Boolean).join(' · ');
    if (note) label.append(el('small', '', note));
    cell.append(label);
    var first = el('th', '', cell);
    first.scope = 'row';
    var tr = el('tr', n.coowner ? 'is-coowner' : '', [first].concat(columns().map(function (c) {
      return el('td', c.text ? 'is-text' : '', c.cell(n));
    })));
    tr.setAttribute('data-id', n.id);
    return tr;
  }

  function markSelected() {
    body.querySelectorAll('tr').forEach(function (tr) { tr.classList.toggle('is-selected', tr.getAttribute('data-id') === selected); });
  }

  function draw() {
    drawHead();
    var root = node(rootId, null, null);
    var rows = visibleRows(root);
    body.replaceChildren.apply(body, rows.map(drawRow));
    markSelected();
    App.message('grid-note', !get(linksByOwner, rootId).length ? 'table.empty' : rows.length ? null : 'table.nomatch');
    document.querySelectorAll('[data-show]').forEach(function (b) { b.setAttribute('aria-pressed', String(show[b.getAttribute('data-show')])); });
  }

  function drawColumnChoice() {
    var box = document.getElementById('columns');
    box.replaceChildren.apply(box, COLUMNS.map(function (c) {
      var input = el('input');
      input.type = 'checkbox';
      input.checked = hidden.indexOf(c.id) === -1;
      input.addEventListener('change', function () {
        hidden = hidden.filter(function (id) { return id !== c.id; });
        if (!input.checked) hidden.push(c.id);
        if (sort && hidden.indexOf(sort.id) !== -1) sort = null;
        try { localStorage.setItem(STORE, JSON.stringify(hidden)); } catch (e) { /* the choice lasts for this page only */ }
        draw();
      });
      return el('label', '', [input, App.t('col.' + c.id)]);
    }));
  }

  // ---- details ----

  function pathCard(t) {
    var title = el('h3', '', App.t('detail.from', { name: name(thing(rootId)) }));
    var mine = paths.filter(function (p) { return p.owned_id === t.id; })
      .sort(function (a, b) { return (b.pct || 0) - (a.pct || 0); });
    var rows = mine.map(function (p) {
      var chain = p.path.slice(1).map(function (id) { return name(thing(id)); }).join(' → ');
      return row(el('span', '', [chain].concat(ui.right(p.right_type))), p.pct === null ? App.t('unknown.pct') : ui.percent(p.pct), 'path');
    });
    get(totals, t.id).forEach(function (x) {
      rows.push(row(el('span', '', [App.t('detail.total')].concat(ui.right(x.right_type))), totalText(x), 'is-total'));
      if (x.unknown_paths && x.pct !== null) rows.push(el('div', 'muted', '≥ : ' + App.t('table.partial')));
    });
    return el('section', 'card', [title].concat(rows));
  }

  function holdingRows(id) {
    var list = get(linksByOwner, id).filter(function (l) { return thing(l.owned_id); });
    if (!list.length) return [row(App.t('detail.none'), undefined, 'is-unknown')];
    return list.sort(function (a, b) { return byName(thing(a.owned_id), thing(b.owned_id)); }).map(function (l) {
      var t = thing(l.owned_id);
      var label = isAsset(t) ? button('link-button', name(t), function () { select(t.id); }) : ui.entity(t.data);
      return row(el('span', '', [label].concat(ui.right(l.right_type))), l.pct === null ? App.t('unknown.pct') : ui.percent(l.pct));
    });
  }

  function drawDetails() {
    var t = selected && thing(selected);
    if (!t) return;
    var d = t.data;
    var hotel = t.kind === 'business_asset' ? G.hotels.get(t.id) : null;
    var facts = isAsset(t) ? [G.subtitle(t), d.city] : [d.legal_form, d.siren && App.t('detail.siren', { number: d.siren }),
      d.total_shares && App.t('detail.shares', { n: d.total_shares })];
    if (hotel) facts = facts.concat([hotel.brand, hotel.stars && App.t('hotel.stars', { n: hotel.stars }), hotel.rooms && App.t('hotel.rooms', { n: hotel.rooms })]);

    var nodes = [ui.head(name(t), function () { select(null); }), el('div', 'muted', facts.filter(Boolean).join(' · '))];
    if (hotel && hotel.status !== 'operating') nodes.push(el('span', 'badge', App.t('status.' + hotel.status)));
    var actions = el('div', 'actions', ui.pageButton(t.id));
    if (!isAsset(t) && t.id !== rootId) {
      var start = el('a', 'button quiet', App.t('detail.root'));
      start.href = '?racine=' + encodeURIComponent(t.id);
      start.setAttribute('data-root', t.id);
      actions.append(start);
    }
    nodes.push(actions);
    if (totals.has(t.id)) nodes.push(pathCard(t));
    if (isAsset(t)) {
      nodes.push(G.ownerCard('card.walls', buildings(t)));
      if (businesses(t).length) nodes.push(G.ownerCard('card.business', businesses(t)));
      nodes.push(G.leaseCard(G.leasesOn(t)));
      var managers = businesses(t).map(function (b) { return G.hotels.get(b.id); }).filter(Boolean);
      if (managers.length) nodes.push(ui.card('card.management', managers.map(function (h) {
        return row(ui.entity(h.manager_entity_id && thing(h.manager_entity_id) && thing(h.manager_entity_id).data));
      })));
    } else {
      if (t.kind === 'company') nodes.push(ui.card('detail.shareholders', ui.ownerRows(G.ownerLinks(t.id))));
      nodes.push(ui.card('detail.holdings', holdingRows(t.id)));
    }
    if (t.kind !== 'person') {
      nodes.push(ui.card('card.values', ui.valueRows(t.values)));
      if (t.kind !== 'real_asset') nodes.push(G.figuresCard(t.id, 3));
    }
    panel.replaceChildren.apply(panel, nodes);
  }

  function select(id) {
    var before = selected;
    selected = id;
    panel.hidden = !id;
    view.classList.toggle('has-details', Boolean(id));
    markSelected();
    if (id) {
      drawDetails();
      panel.scrollTop = 0;
      panel.querySelector('h2').focus({ preventScroll: true });
      var line = body.querySelector('.is-selected');
      if (line) line.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      panel.replaceChildren();
      var back = before && Array.from(body.querySelectorAll('tr')).find(function (tr) { return tr.getAttribute('data-id') === before; });
      if (back) back.querySelector('.open').focus({ preventScroll: true });
    }
  }

  // ---- starting point ----

  function fillRoots() {
    var all = Array.from(G.things.values()).filter(function (t) { return !isAsset(t); }).sort(byName);
    rootSelect.replaceChildren.apply(rootSelect, [['company', 'home.companies'], ['person', 'home.people']].map(function (g) {
      var group = el('optgroup', '', all.filter(function (t) { return t.kind === g[0]; }).map(function (t) { return new Option(t.name, t.id); }));
      group.label = App.t(g[1]);
      return group;
    }));
    rootSelect.value = rootId || '';
  }

  function wantedRoot() {
    var ids = [new URLSearchParams(location.search).get('racine'), window.APP_CONFIG.MAIN_HOLDING];
    var first = rootSelect.options[0];
    return ids.find(function (id) { var t = thing(id); return t && !isAsset(t); }) || (first && first.value);
  }

  async function start(id) {
    var mine = ++request;
    var got;
    try {
      got = await Promise.all([
        App.all(function () { return App.client.rpc('effective_holdings', { root_id: id }).order('owned_id').order('right_type'); }),
        App.all(function () { return App.client.rpc('holding_paths', { root_id: id }).order('path').order('right_type').order('pct'); })
      ]);
    } catch (error) {
      if (mine !== request) return;
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }
    if (mine !== request) return;   // another starting point was chosen meanwhile
    rootId = id;
    rootSelect.value = id;
    drawViews();
    totals = new Map();
    got[0].sort(G.sortRights).forEach(function (r) { push(totals, r.owned_id, r); });
    paths = got[1];
    open = new Set([id]);
    search.value = '';
    select(null);
    draw();
    document.getElementById('grid-area').scrollTo(0, 0);
  }

  function drawViews() { document.getElementById('views').replaceChildren(ui.views(rootId, 'table')); }

  function goTo(id) {
    history.pushState(null, '', '?racine=' + encodeURIComponent(id));
    start(id);
  }

  // ---- start ----

  (async function () {
    var me = await App.guard();
    if (!me) return;
    ui.role = me.role;
    try { await G.load(); } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }
    fillRoots();
    var id = wantedRoot();
    if (id) await start(id);
    if (!rootId) { if (!id) { App.message('page-error', 'table.empty'); App.show('error'); } return; }
    drawColumnChoice();
    App.show('ready');

    rootSelect.addEventListener('change', function () { goTo(rootSelect.value); });
    window.addEventListener('popstate', function () { start(wantedRoot()); });
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[data-root]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      goTo(link.getAttribute('data-root'));
    });
    search.addEventListener('input', draw);
    document.getElementById('open-all').addEventListener('click', function () {
      everyNode(node(rootId, null, null), []).forEach(function (n) { open.add(n.key); });
      draw();
    });
    document.getElementById('close-all').addEventListener('click', function () { open = new Set(); draw(); });
    document.querySelectorAll('[data-show]').forEach(function (b) {
      b.addEventListener('click', function () { var k = b.getAttribute('data-show'); show[k] = !show[k]; draw(); });
    });
    var columnsButton = document.getElementById('columns-button');
    columnsButton.addEventListener('click', function () {
      var box = document.getElementById('columns');
      box.hidden = !box.hidden;
      columnsButton.setAttribute('aria-expanded', String(!box.hidden));
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && selected) select(null); });
    App.onLang(function () { fillRoots(); drawViews(); drawColumnChoice(); draw(); drawDetails(); });
  })();
})();
