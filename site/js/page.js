// The page of one thing: fiche.html?id=<id>. Its content depends on what it is:
// a hotel or another business, a building or land, a company, or a person.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var ui = App.ui, el = ui.el, row = ui.row, G = App.group;
  var box = document.getElementById('page');
  var YEARS = 6;     // how many years the charts and the table show
  var toTable = location.hash === '#tableau';   // read before signing in changes the address
  var held = null;   // what a company or person holds, from the database: [{ owned_id, right_type, pct, unknown_paths }]
  var gold = new Set();   // what the visitor's favourite entities hold

  var paths = [];    // and every path to it: [{ owned_id, path, right_type, pct }]

  // ---- figures at the top ----

  function tile(label, figure, note) {
    var plain = typeof figure === 'string' && !/\d/.test(figure);
    return el('div', 'tile', [el('div', 'label', label), el('div', 'figure' + (plain ? ' is-text' : ''), figure), note ? el('div', 'note', note) : '']);
  }

  // The latest known year of a figure, compared with the year before.
  function yearTile(id, field, note) {
    var years = G.get(G.financials, id);
    var now = years.find(function (f) { return f[field] !== null; });
    if (!now) return null;
    var before = years.find(function (f) { return f.fiscal_year === now.fiscal_year - 1 && f.currency === now.currency && f[field] !== null; });
    var change = '';
    if (before && before[field] > 0) {
      var pct = new Intl.NumberFormat(App.lang(), { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
        .format(now[field] / before[field] - 1);
      change = App.t('tile.change', { pct: pct, year: String(before.fiscal_year) });
    }
    var label = el('span', '', [ui.term('span', 'fin.' + field), ' ' + now.fiscal_year]);
    return tile(label, ui.money(now[field], now.currency, true), (note && note(now)) || change);
  }

  function valueTile(t, kind) {
    var v = ui.latestValue(t.values, kind);
    return v && tile(el('span', '', [ui.term('span', 'value.' + kind), ' ' + v.as_of_date.slice(0, 4)]), ui.money(v.amount, v.currency, true));
  }

  // The direct owners of one or several assets, by name.
  function ownerTile(list, key) {
    var owners = new Map();
    list.forEach(function (t) { G.ownerLinks(t.id).forEach(function (o) { if (o.owner) owners.set(o.owner.id, o.owner); }); });
    if (!list.length || !owners.size) return tile(App.t(key), App.t('unknown'));
    var made = tile(App.t(key), el('span', '', Array.from(owners.values()).flatMap(function (o, i) { return (i ? [', '] : []).concat(ui.entity(o)); })));
    made.querySelector('.figure').classList.add('is-text');
    return made;
  }

  // ---- charts ----

  // One measure over the years, as columns. Years without a figure keep their place.
  function chart(id, field) {
    var years = G.get(G.financials, id).filter(function (f) { return f[field] !== null; });
    if (!years.length) return null;
    var currency = years[0].currency;
    years = years.filter(function (f) { return f.currency === currency; });
    var last = years[0].fiscal_year;
    var first = Math.max(last - YEARS + 1, years[years.length - 1].fiscal_year);
    var points = [];
    for (var y = first; y <= last; y++) points.push(years.find(function (f) { return f.fiscal_year === y; }) || { fiscal_year: y });
    var values = points.map(function (f) { return f[field]; }).filter(function (v) { return v !== undefined; });
    var top = Math.max.apply(null, [0].concat(values));
    var bottom = Math.min.apply(null, [0].concat(values));
    var room = 170 - 20 - 20 - (bottom < 0 ? 20 : 0);   // years below, labels above and, for losses, under
    var scale = room / ((top - bottom) || 1);
    var zero = 20 + top * scale;                        // distance of the baseline from the top

    return el('div', 'chart', [ui.term('h4', 'fin.' + field), el('div', 'columns-chart', points.map(function (f) {
      var value = f[field];
      var base = el('div', 'base');
      base.style.top = zero + 'px';
      var year = el('div', 'year', String(f.fiscal_year));
      if (value === undefined) return el('div', 'column', [base, year]);
      var height = Math.max(Math.abs(value) * scale, value ? 1 : 0);
      var bar = el('div', 'bar' + (value < 0 ? ' is-negative' : ''));
      bar.style.height = height + 'px';
      bar.style.top = (value < 0 ? zero : zero - height) + 'px';
      var cap = el('div', 'cap', ui.money(value, currency, true));
      cap.style.top = (value < 0 ? zero + height : zero - height - 20) + 'px';
      var exact = f.fiscal_year + ' : ' + ui.money(value, currency);
      var column = el('div', 'column', [base, bar, cap, year, el('div', 'tip', exact)]);
      column.tabIndex = 0;
      column.setAttribute('role', 'img');
      column.setAttribute('aria-label', App.t('fin.' + field) + ', ' + exact);
      return column;
    }))]);
  }

  function yearsCard(id, fields) {
    var card = G.figuresCard(id, YEARS);
    var charts = fields.map(function (f) { return chart(id, f); }).filter(Boolean);
    if (charts.length) card.querySelector('h3').after(el('div', 'charts', charts));
    var table = card.querySelector('table');
    if (table) table.replaceWith(el('div', 'scroll', table.cloneNode(true)));
    return wide(card);
  }

  // ---- cards ----

  function wide(card) { card.classList.add('is-wide'); return card; }

  // Direct owners, then who is behind them when there are companies in between.
  function ownerBlock(t) {
    var direct = G.ownerLinks(t.id);
    var nodes = ui.ownerRows(direct);
    if (direct.some(function (o) { return o.owner && G.get(G.linksByOwned, o.owner.id).length; })) {
      nodes.push(el('h4', '', App.t('page.final')));
      nodes = nodes.concat(ui.ownerRows(G.finalOwners(t.id).map(function (o) { o.note = pathNote(t, o.owner); return o; }), ui.role === 'admin' ? 'page.rest' : 'page.rest.family'));
    }
    return nodes;
  }

  // " (chemin)" after the name of an owner who holds something through companies.
  function pathNote(t, owner) {
    var list = owner ? routes(G.pathsFrom(owner.id, t.id)) : [];
    if (!list.some(isIndirect)) return [];
    return [' ', el('span', 'kind', ['(', pathButton('path.link', ui.fullName(owner), t, list), ')'])];
  }

  // The owners of a building or of a business, with its values.
  function assetCard(key, list, here) {
    if (!list.length) return ui.card(key, [ui.unknownRow()]);
    return ui.card(key, list.map(function (t) {
      return el('div', 'block', (t.kind === 'business_asset' ? [ui.businessRow(t)] : t.id === here ? [] : [ui.buildingRow(t)]).concat(ui.ownedBy(), ownerBlock(t), el('h4', '', App.t('page.values')), ui.valueRows(t.values)));
    }));
  }

  function managerCard(list) {
    var managers = list.filter(G.isHotel).map(function (b) { return G.hotels.get(b.id) || {}; });
    return managers.length ? ui.card('card.management', managers.map(function (h) {
      var m = h.manager_entity_id && G.thing(h.manager_entity_id);
      return row(ui.entity(m && m.data));
    })) : null;
  }

  function placed(b) { return typeof b.data.latitude === 'number' && typeof b.data.longitude === 'number'; }
  function whereCard(list) {
    if (!list.length) return null;
    var card = ui.card('page.where', list.map(function (b) {
      var address = [b.data.address, b.data.city, b.data.country].filter(Boolean).join(', ');
      return row(list.length > 1 ? b.name + (address ? ' : ' + address : '') : address || ui.unknown());
    }));
    if (list.some(placed) && window.L) card.append(el('div', 'map place-map'));
    return card;
  }
  function drawMap(list) {
    var node = box.querySelector('.place-map');
    if (!node) return;
    var map = window.L.map(node, { scrollWheelZoom: false });
    map.attributionControl.setPrefix(false);
    App.addBasemap(map);
    var points = list.filter(placed).map(function (b) { return { lat: b.data.latitude, lng: b.data.longitude, name: b.name }; });
    map.fitBounds(points.map(function (p) { return [p.lat, p.lng]; }), { maxZoom: 14, padding: [30, 30], animate: false });
    var here = list.concat(list.flatMap(G.businesses).flatMap(function (b) { return [b].concat(G.buildings(b)); }));
    var isGold = here.some(function (x) { return gold.has(x.id); });
    points.forEach(function (p) { App.pin(p, { interactive: false, gold: isGold }).addTo(map); });
  }

  function linksCard(key, list, none) {
    return ui.card(key, list.length ? list.map(function (t) {
      return row(G.isAsset(t) ? ui.asset(t) : ui.entity(t.data), G.subtitle(t), 'is-value');
    }) : [row(App.t(none), undefined, 'is-unknown')]);
  }

  // ---- what a company or person holds ----

  function holdings() {
    var byId = new Map();
    held.slice().sort(G.sortRights).forEach(function (h) { G.push(byId, h.owned_id, h); });
    return Array.from(byId, function (x) {
      var t = G.thing(x[0]);
      if (!t) return null;
      var v = ui.latestValue(t.values, 'estimated');
      // Only a full ownership with a known share of a known value can be counted.
      var full = x[1].length === 1 && x[1][0].right_type === 'full_ownership' && x[1][0].pct !== null && !x[1][0].unknown_paths;
      return { thing: t, rights: x[1], value: v, part: v && full ? v.amount * x[1][0].pct / 100 : null };
    }).filter(Boolean);
  }

  // The hotels a company manages, itself or through companies it holds: [{ manager, hotels }], itself first.
  function managedBy(t, list) {
    return [t].concat(list.map(function (h) { return h.thing; }).filter(function (x) { return x.kind === 'company' && x.id !== t.id; }).sort(G.byName))
      .map(function (m) {
        return { manager: m, hotels: Array.from(G.hotels.values()).filter(function (h) { return h.manager_entity_id === m.id; })
          .map(function (h) { return G.thing(h.business_asset_id); }).filter(Boolean).sort(G.byName) };
      }).filter(function (x) { return x.hotels.length; });
  }

  function managedTile(groups) {
    var hotels = groups.flatMap(function (x) { return x.hotels; });
    var only = hotels.filter(function (b) { return G.managedOnly(b.id); }).length;
    return hotels.length ? tile(App.t('tile.managed'), ui.number(hotels.length), [App.t('tile.managed.help'), only ? App.t('map.managed', { n: only }) : ''].filter(Boolean).join(', ')) : null;
  }

  function managedCard(t, groups) {
    return ui.card('page.managed', groups.flatMap(function (x) {
      return (x.manager === t ? [] : [el('h4', '', App.t('page.managed.by', { name: x.manager.name }))]).concat(x.hotels.map(function (b) {
        return row(ui.asset(b), G.managedOnly(b.id) ? App.t('hotel.managed') : '');
      }));
    }));
  }

  // groups: the hotels it manages, for a company.
  function holderTiles(list, groups) {
    var assets = list.filter(function (h) { return G.isAsset(h.thing); });
    var hotels = new Set();
    assets.forEach(function (h) { G.businesses(h.thing).forEach(function (b) { if (G.isHotel(b)) hotels.add(b.id); }); });
    var sums = {};
    assets.forEach(function (h) { if (h.part !== null) sums[h.value.currency] = (sums[h.value.currency] || 0) + h.part; });
    var missing = assets.filter(function (h) { return h.part === null; }).length;
    var amounts = Object.keys(sums).sort().map(function (c) { return ui.money(sums[c], c, true); });
    return [
      hotels.size || !(groups && groups.length) ? tile(App.t('tile.hotels'), ui.number(hotels.size), App.t('tile.hotels.help')) : null,
      groups ? managedTile(groups) : null,
      tile(App.t('tile.companies'), ui.number(list.length - assets.length), App.t('tile.companies.help')),
      assets.length ? tile(App.t('tile.valueshare'), amounts.join(' + ') || '—', missing ? App.t('tile.notcounted', { n: missing }) : '') : null
    ];
  }

  // The chains of companies between an owner and what it holds, the largest first; several rights may share one.
  function routes(list) {
    var byPath = new Map();
    list.forEach(function (p) { G.push(byPath, p.path.join('/'), p); });
    function size(route) { return Math.max.apply(null, route.map(function (p) { return p.pct === null ? -1 : p.pct; })); }
    return Array.from(byPath.values()).sort(function (a, b) { return size(b) - size(a) || a[0].path.length - b[0].path.length; });
  }

  function isIndirect(route) { return route[0].path.length > 2; }

  // "30 % + 20 % (usufruit)"
  function shares(list) {
    return el('span', 'share', list.slice().sort(G.sortRights).flatMap(function (x, i) {
      return (i ? [' + '] : []).concat(ui.share(x.pct, x.unknown_paths > 0), ui.right(x.right_type));
    }));
  }

  // "Direct" or "Indirect", with a link to the window that shows how.
  function heldHow(h) {
    var list = routes(paths.filter(function (p) { return p.owned_id === h.thing.id; }));
    var direct = !list.every(isIndirect);
    var indirect = list.some(isIndirect);
    var tag = el('span', direct && !indirect ? 'tag' : '', App.t(!indirect ? 'path.direct' : direct ? 'path.both' : 'path.indirect'));
    if (!indirect) return el('div', 'how', tag);
    return el('div', 'how', [tag, ' · ', pathButton('path.details', h.thing.name, h.thing, list)]);
  }

  // Opens the window that shows how "thing" is held through these paths; about: what this button is next to.
  function pathButton(key, about, thing, list) {
    var more = el('button', 'link-button', App.t(key));
    more.type = 'button';
    more.setAttribute('aria-haspopup', 'dialog');
    more.setAttribute('aria-label', App.t(key) + ' : ' + about);
    more.addEventListener('click', function () { showPaths(thing, list); });
    return more;
  }

  // One path, from the owner down to the asset, with the share held at each step.
  function pathCard(route, number) {
    var path = route[0].path;
    var steps = path.flatMap(function (id, i) {
      var t = G.thing(id);
      var node = el('li', '', i === 0 ? el('strong', '', G.name(t)) : t && G.isAsset(t) ? ui.asset(t) : ui.entity(t && t.data));
      if (!i) return [node];
      var links = G.get(G.linksByOwner, path[i - 1]).filter(function (l) { return l.owned_id === id; });
      return [el('li', 'step', ['↓ ', shares(links)]), node];
    });
    return el('section', 'card', [
      el('h3', 'row', [el('span', '', isIndirect(route) ? App.t('path.number', { n: number }) : App.t('path.direct')), shares(route)]),
      el('ol', 'chain', steps)
    ]);
  }

  // "Direct", "Indirect" and "Total", under the paths they add up.
  function totals(list) {
    function line(key, some) {
      var sum = some.flat().reduce(function (all, p) { return G.addShare(all, p.right_type, p.pct); }, []);
      return el('div', 'row' + (key === 'detail.total' ? ' is-total' : ''), [el('span', '', App.t(key)), shares(sum)]);
    }
    var direct = list.filter(function (r) { return !isIndirect(r); });
    if (list.length < 2) return [];
    return el('div', 'totals', (direct.length ? [line('path.direct', direct), line('path.indirect', list.filter(isIndirect))] : []).concat(line('detail.total', list)));
  }

  function showPaths(thing, list) {
    var owner = G.name(G.thing(list[0][0].path[0]));
    var dialog = el('dialog', 'window');
    var close = function () { dialog.close(); dialog.remove(); };
    var number = 0;
    var inside = el('div', 'window-inside', [ui.head(G.name(thing), close),
      el('div', 'muted', App.t(G.isAsset(thing) ? 'path.title' : 'path.title.company', { name: owner }))]
      .concat(list.map(function (r) { return pathCard(r, isIndirect(r) ? ++number : 0); }), totals(list)));
    dialog.append(inside);
    dialog.setAttribute('aria-label', G.name(thing));
    dialog.addEventListener('click', function (event) { if (event.target === dialog) close(); });   // outside the window
    dialog.addEventListener('close', function () { dialog.remove(); });   // closed with the Escape key
    document.body.append(dialog);
    dialog.showModal();
  }

  function assetsCard(list) {
    var assets = list.filter(function (h) { return G.isAsset(h.thing); })
      .sort(function (a, b) { return (b.part || 0) - (a.part || 0) || G.byName(a.thing, b.thing); });
    if (!assets.length) return wide(ui.card('page.assets', [row(App.t('page.assets.none'), undefined, 'is-unknown')]));
    function head(key) { var th = el('th', '', App.t(key)); th.scope = 'col'; return th; }
    var table = el('table', 'assets', [
      el('thead', '', el('tr', '', ['page.asset', 'page.held', 'value.estimated', 'page.shareof'].map(head))),
      el('tbody', '', assets.map(function (h) {
        var th = el('th', '', [ui.asset(h.thing), el('small', '', G.subtitle(h.thing)), heldHow(h)]);
        th.scope = 'row';
        return el('tr', '', [th,
          el('td', '', h.rights.map(function (r) { return el('div', '', [ui.share(r.pct, r.unknown_paths > 0)].concat(ui.right(r.right_type))); })),
          el('td', '', h.value ? ui.money(h.value.amount, h.value.currency, true) : '—'),
          el('td', '', h.part === null ? '—' : ui.money(h.part, h.value.currency, true))]);
      }))
    ]);
    return wide(ui.card('page.assets', el('div', 'scroll', table)));
  }

  function directCard(id) {
    var links = G.get(G.linksByOwner, id).filter(function (l) { return G.thing(l.owned_id) && !G.isAsset(G.thing(l.owned_id)); })
      .sort(function (a, b) { return G.byName(G.thing(a.owned_id), G.thing(b.owned_id)) || G.sortRights(a, b); });
    return ui.card('detail.holdings', links.length ? links.map(function (l) {
      return row(el('span', '', [ui.entity(G.thing(l.owned_id).data)].concat(ui.right(l.right_type), G.crossNote(id, l.owned_id))), ui.share(l.pct));
    }) : [row(App.t('detail.none'), undefined, 'is-unknown')]);
  }

  // ---- one layout per type ----

  function button(text, href, quiet) {
    var a = el('a', 'button' + (quiet ? ' quiet' : ''), text);
    a.href = href;
    return a;
  }

  function business(t) {
    var hotel = G.hotels.get(t.id);
    var buildings = G.buildings(t);
    var facts = hotel ? [hotel.brand, hotel.stars && App.t('hotel.stars', { n: hotel.stars }), hotel.rooms && App.t('hotel.rooms', { n: hotel.rooms })] : [];
    facts.unshift(Array.from(new Set(buildings.map(function (b) { return b.data.city; }).filter(Boolean))).join(', '));
    var badges = [];
    if (hotel && hotel.status !== 'operating') badges.push('status.' + hotel.status);
    if (G.managedOnly(t.id)) badges.unshift('hotel.managed');
    if (hotel && hotel.is_group_placeholder) badges.push('hotel.group');
    var revenue = G.get(G.financials, t.id).find(function (f) { return f.revenue !== null; });
    return {
      kind: App.t('business.' + t.data.business_type), facts: facts, badges: badges, places: buildings,
      actions: buildings.some(placed) ? [button(App.t('page.map'), 'carte.html?lieu=' + encodeURIComponent(t.id), true)] : [],
      tiles: [
        yearTile(t.id, 'revenue'),
        yearTile(t.id, 'ebitda', function (f) { return f.revenue > 0 ? App.t('tile.margin', { pct: ui.percent(Math.round(1000 * f.ebitda / f.revenue) / 10) }) : ''; }),
        hotel && hotel.rooms && revenue ? tile(App.t('tile.perroom') + ' ' + revenue.fiscal_year, ui.money(revenue.revenue / hotel.rooms, revenue.currency)) : null,
        ownerTile(buildings, 'tile.owner.walls'), ownerTile([t], 'tile.owner.business')
      ],
      cards: [assetCard('card.walls', buildings), assetCard('card.business', [t], t.id), yearsCard(t.id, ['revenue', 'ebitda']),
        managerCard([t]), G.leaseCard(G.leasesOn(t)), whereCard(buildings)]
    };
  }

  function building(t) {
    var inside = G.businesses(t);
    var rents = G.leasesOn(t).filter(function (l) { return l.real_asset_id === t.id && l.annual_rent !== null; });
    return {
      kind: G.subtitle(t), facts: [t.data.city], places: [t],
      actions: placed(t) ? [button(App.t('page.map'), 'carte.html?lieu=' + encodeURIComponent(t.id), true)] : [],
      tiles: [valueTile(t, 'estimated'), valueTile(t, 'book'), ownerTile([t], 'owner.by')]
        .concat(rents.map(function (l) { return tile(App.t('tile.rent'), ui.money(l.annual_rent, l.currency)); })),
      cards: [assetCard('card.property', [t], t.id), inside.length || t.data.real_asset_type === 'hotel' ? linksCard('page.occupants', inside, 'unknown') : null,
        G.leaseCard(G.leasesOn(t)), whereCard([t])]
    };
  }

  function tableButtons(t) {
    return [hasOwners(t) ? button(App.t('owners.title'), '#associes', true) : '', held.length ? button(App.t('table.title'), '#tableau', true) : ''].filter(Boolean);
  }
  function hasOwners(t) { return t.kind === 'company' && G.get(G.linksByOwned, t.id).length > 0; }

  function company(t) {
    var list = holdings();
    var managed = managedBy(t, list);
    var leases = G.leasesOf(t.id);
    return {
      kind: App.t('kind.company'), facts: [t.data.legal_form, t.data.siren && App.t('detail.siren', { number: t.data.siren }),
        t.data.total_shares && App.t('detail.shares', { n: t.data.total_shares })],
      actions: tableButtons(t),
      tiles: [yearTile(t.id, 'revenue'), yearTile(t.id, 'net_result'), yearTile(t.id, 'equity'), yearTile(t.id, 'debt'),
        valueTile(t, 'estimated')].concat(holderTiles(list, managed)),
      cards: [ui.card('detail.shareholders', ownerBlock(t)), directCard(t.id), assetsCard(list), yearsCard(t.id, ['revenue', 'net_result']),
        managed.length ? managedCard(t, managed) : null, leases.length ? retitle(G.leaseCard(leases, true), 'page.leases') : null,
        ui.card('page.values', ui.valueRows(t.values))]
    };
  }
  function retitle(card, key) { card.querySelector('h3').replaceWith(ui.term('h3', key)); return card; }

  function person(t) {
    var list = holdings();
    return {
      kind: App.t('kind.person'), facts: [t.data.family_branch && App.t('list.branch', { name: t.data.family_branch })],
      actions: tableButtons(t),
      tiles: holderTiles(list), cards: [wide(directCard(t.id)), assetsCard(list)]
    };
  }

  var LAYOUTS = { business_asset: business, real_asset: building, company: company, person: person };

  function draw(t) {
    var page = LAYOUTS[t.kind](t);
    var tiles = page.tiles.filter(Boolean);
    box.replaceChildren.apply(box, [
      el('p', 'eyebrow', page.kind), el('h1', '', t.name),
      el('div', 'muted', page.facts.filter(Boolean).join(' · '))
    ].concat((page.badges || []).map(function (b) { return el('span', 'badge', App.t(b)); }), [
      page.actions.length ? el('div', 'actions', page.actions) : '',
      tiles.length ? el('div', 'tiles', tiles) : el('div', 'tiles'),
      el('div', 'cards', page.cards.filter(Boolean))
    ]));
    if (page.places) drawMap(page.places);
    document.title = t.name + ' · ' + App.t('app.name');
  }

  // ---- start ----

  (async function () {
    var me = await App.guard();
    if (!me) return;
    ui.role = me.role;
    var id = new URLSearchParams(location.search).get('id');
    try {
      await G.load();
      var t = G.thing(id);
      if (!t) { App.message('page-error', 'page.missing'); App.show('error'); return; }
      if (G.isAsset(t)) gold = await App.favouriteAssets();
      else {
        var got = await Promise.all([
          App.all(function () { return App.client.rpc('effective_holdings', { root_id: id }).order('owned_id').order('right_type'); }),
          App.all(function () { return App.client.rpc('holding_paths', { root_id: id }).order('path').order('right_type').order('pct'); })
        ]);
        held = got[0];
        paths = got[1];
      }
      App.show('ready');
      App.onLang(function () { draw(t); });
      draw(t);
      if (hasOwners(t)) App.owners.start(id);
      if (held && held.length) {
        App.table.start(id, held, paths);
        if (toTable) document.getElementById('tableau').scrollIntoView();
      }
    } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
    }
  })();
})();
