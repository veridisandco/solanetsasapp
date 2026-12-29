// Map page: filters, pins, details and totals.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed || !window.L) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var view = document.getElementById('app-view');
  var panel = document.getElementById('details');
  var holder = document.getElementById('holder');
  var manager = document.getElementById('manager');
  var type = document.getElementById('type');
  var link = document.getElementById('link');   // '', 'held' or 'other'

  var me, places, holders, map;
  var markers = new Map();   // place -> marker
  var shown = [];
  var selected = null;
  var unfolded = new Set();   // open panels in the details: business ids, or 'walls'
  var held = null;           // ids the chosen holding owns, directly or not; null when no holding is chosen
  var heldCache = {};
  var request = 0;

  var ui = App.ui, el = ui.el, row = ui.row, card = ui.card;

  // ---- filters ----

  function isHeld(x) { return held.has(x.id) || (x.buildings || []).some(function (b) { return held.has(b.id); }); }
  function linkMatches(x) { return !link.value || x.ours === (link.value === 'held'); }
  function businessMatches(b) {
    if (type.value && kindsOf(b).indexOf(type.value) === -1) return false;
    if (manager.value && !(b.hotel && b.hotel.manager && b.hotel.manager.id === manager.value)) return false;
    if (!linkMatches(b)) return false;
    return !held || isHeld(b);
  }
  // A building or land without any business.
  function emptyMatches(b) {
    return !manager.value && linkMatches(b) && (!type.value || b.real_asset_type === type.value) && (!held || isHeld(b));
  }
  function matches(place) { return place.businesses.some(businessMatches) || place.empty.some(emptyMatches); }

  // A business is found by its own type, and by its building's unless that is just "hotel".
  function kindsOf(b) {
    return [b.business_type].concat(b.buildings.map(function (x) { return x.real_asset_type; }).filter(function (k) { return k !== 'hotel'; }));
  }
  var TYPES = [['hotel', 'type.hotel'], ['restaurant', 'business.restaurant'], ['outfitter', 'business.outfitter'], ['forest', 'type.forest'],
    ['residential', 'type.residential'], ['office', 'type.office'], ['land', 'type.land'], ['other', 'business.other']];

  // Every choice offered leads somewhere: only holders, managers and types present in the data.
  function fill(select, options) {
    var value = select.value;
    select.replaceChildren(new Option(App.t('map.any'), ''));
    options.forEach(function (o) { select.add(new Option(o[1], o[0])); });
    select.value = value;
  }
  function fillFilters() {
    var managers = new Map();
    var kinds = new Set();
    places.forEach(function (p) {
      p.empty.forEach(function (b) { kinds.add(b.real_asset_type); });
      p.businesses.forEach(function (b) {
        kindsOf(b).forEach(function (k) { kinds.add(k); });
        if (b.hotel && b.hotel.manager) managers.set(b.hotel.manager.id, b.hotel.manager.name);
      });
    });
    fill(holder, holders.map(function (h) { return [h.id, h.name]; }));
    fill(manager, Array.from(managers).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }));
    fill(type, TYPES.filter(function (k) { return kinds.has(k[0]); }).map(function (k) { return [k[0], App.t(k[1])]; }));
    fill(link, [['held', App.t('map.held')], ['other', App.t('map.notheld')]]);
  }

  async function chooseHolder() {
    var id = holder.value;
    var mine = ++request;
    if (id && !heldCache[id]) {
      var result = await App.client.rpc('effective_holdings', { root_id: id }).select('owned_id');
      if (mine !== request) return;   // another holding was chosen meanwhile
      if (result.error) {
        holder.value = '';
        held = null;
        draw();
        App.message('map-note', App.errorKey(result.error));
        return;
      }
      heldCache[id] = new Set(result.data.map(function (r) { return r.owned_id; }));
    }
    held = id ? heldCache[id] : null;
    draw();
  }

  // ---- pins and totals ----

  function draw() {
    shown = places.filter(matches);
    var pinned = shown.filter(App.isPlaced);
    markers.forEach(function (marker, place) {
      if (pinned.indexOf(place) === -1) marker.remove(); else marker.addTo(map);
    });
    if (selected && pinned.indexOf(selected) === -1) select(null);
    markSelected();
    App.message('map-note', pinned.length ? null : 'map.empty');
    drawBar();
    map.invalidateSize({ animate: false });   // the totals may have changed height
    if (pinned.length && !selected) frame(pinned);
  }

  function frame(list) {
    map.fitBounds(list.map(function (p) { return [p.lat, p.lng]; }), { padding: [40, 40], maxZoom: 12, animate: false });
  }

  // Revenue of hotels only, apart for those not held by a holding of interest. One year for everyone, and one sum per currency.
  function drawBar() {
    var pinned = shown.filter(App.isPlaced);
    var businesses = pinned.flatMap(function (p) { return p.businesses.filter(businessMatches); });
    var hotels = businesses.filter(function (b) { return b.isHotel; });
    var unplaced = shown.length - pinned.length;
    var others = pinned.flatMap(function (p) { return p.empty.filter(emptyMatches); }).length;
    var years = places.flatMap(function (p) { return p.businesses; }).filter(function (b) { return b.isHotel; })
      .flatMap(function (b) { return b.financials; })
      .filter(function (f) { return f.revenue !== null; }).map(function (f) { return f.fiscal_year; });
    var parts = [el('strong', '', App.t('map.hotels', { n: hotels.length }))];
    var outside = hotels.filter(function (b) { return !b.ours; }).length;
    if (outside && outside < hotels.length) parts.push(App.t('map.outside', { n: outside }));
    if (businesses.length > hotels.length) parts.push(App.t('map.businesses', { n: businesses.length - hotels.length }));
    if (others) parts.push(App.t('map.others', { n: others }));
    if (years.length && hotels.length) {
      var year = Math.max.apply(null, years);
      var sums = {}, outsideSums = {};
      var missing = 0;
      hotels.forEach(function (b) {
        var f = b.financials.find(function (x) { return x.fiscal_year === year && x.revenue !== null; });
        var into = b.ours ? sums : outsideSums;
        if (f) into[f.currency] = (into[f.currency] || 0) + f.revenue; else missing++;
      });
      var amounts = function (of) { return Object.keys(of).sort().map(function (c) { return ui.money(of[c], c, true); }).join(' + '); };
      if (hotels.length > outside) parts.push(el('strong', '', App.t('map.total', { year: String(year), amount: amounts(sums) || '—' })));
      if (outside && (amounts(outsideSums) || hotels.length === outside)) parts.push(App.t('map.total.outside', { year: String(year), amount: amounts(outsideSums) || '—' }));
      if (missing) parts.push(App.t('map.missing', { n: missing }));
    }
    if (unplaced) parts.push(App.t('map.unplaced', { n: unplaced }));
    var bar = document.getElementById('bar');
    bar.replaceChildren();
    parts.forEach(function (part, i) { if (i) bar.append(' · '); bar.append(part); });
  }

  // ---- details ----

  function owners(asset) {
    return [ui.ownedBy()].concat(ui.ownerRows(asset.asset_ownerships.filter(function (o) { return !o.end_date; })
      .map(function (o) { return { owner: o.owner, right_type: o.right_type, pct: o.ownership_pct }; })));
  }

  function buildingRows(place) {
    if (!place.buildings.length) return [ui.unknownRow()];
    return place.buildings.flatMap(function (b) {
      return [ui.buildingRow(b)].concat(owners(b), ui.valueRows(b.valuations));
    });
  }

  // Brand or type first; the caller leaves out what is empty.
  function facts(b) {
    var h = b.hotel;
    return (h ? [h.brand, h.stars && App.t('hotel.stars', { n: h.stars }), h.rooms && App.t('hotel.rooms', { n: h.rooms })]
      : [App.t('business.' + b.business_type)]);
  }

  function badges(b) {
    var keys = b.managedOnly ? ['hotel.managed'] : [];
    if (b.hotel && b.hotel.status !== 'operating') keys.push('status.' + b.hotel.status);
    if (b.hotel && b.hotel.is_group_placeholder) keys.push('hotel.group');
    return keys.map(function (k) { return el('span', 'badge', App.t(k)); });
  }

  function businessCards(b) {
    var figures = b.financials.filter(function (f) { return f.revenue !== null; })
      .sort(function (x, y) { return y.fiscal_year - x.fiscal_year; });
    return [
      card('card.business', owners(b).concat(ui.valueRows(b.valuations))),
      b.isHotel ? card('card.management', b.hotel && b.hotel.manager ? [row(ui.entity(b.hotel.manager))] : [ui.unknownRow()]) : '',
      card('value.revenue', figures.length
        ? figures.slice(0, 2).map(function (f) { return row(String(f.fiscal_year), ui.money(f.revenue, f.currency)); })
        : [row(App.t('unknown'), undefined, 'is-unknown')])
    ];
  }

  // A panel that opens and closes; it stays as it was when the language changes.
  function fold(id, title, note, content) {
    var node = el('details', 'fold', [el('summary', '', [el('span', 'fold-title', title), note ? el('span', 'muted', note) : '']), el('div', 'fold-inside', content)]);
    node.open = unfolded.has(id);
    node.addEventListener('toggle', function () { if (node.open) unfolded.add(id); else unfolded.delete(id); });
    return node;
  }

  function drawDetails() {
    if (!selected) return;
    var place = selected;
    var list = place.businesses;
    var where = [place.city, place.country && place.country !== 'FR' ? place.country : null].filter(Boolean).join(', ');
    var close = function () { select(null); };
    function head(name, line) { return [ui.head(name, close), el('div', 'muted', line.filter(Boolean).join(' · '))]; }
    var nodes;
    if (list.length > 1) {
      // Several businesses: one panel each, then the walls.
      nodes = head(place.buildings[0].name, [where, App.t('map.here', { n: list.length })]).concat(list.map(function (b) {
        var type = App.t('business.' + b.business_type);
        return fold(b.id, b.name, type, [el('div', 'muted', facts(b).filter(function (x) { return x && x !== type; }).join(' · '))]
          .concat(badges(b), el('div', 'actions', ui.pageButton(b.id)), businessCards(b)));
      }), fold('walls', App.t('card.walls'), place.buildings.length > 1 ? String(place.buildings.length) : '', el('div', 'card', buildingRows(place))));
    } else if (list.length) {
      nodes = head(list[0].name, facts(list[0]).slice(0, 1).concat(where, facts(list[0]).slice(1)))
        .concat(badges(list[0]), el('div', 'actions', ui.pageButton(list[0].id)), card('card.walls', buildingRows(place)), businessCards(list[0]));
    } else {
      nodes = head(place.name, [App.t('type.' + place.buildings[0].real_asset_type), where])
        .concat(place.buildings.length === 1 ? el('div', 'actions', ui.pageButton(place.buildings[0].id)) : [], card('card.property', buildingRows(place)));
    }
    panel.replaceChildren.apply(panel, nodes);
  }

  function markSelected() {
    markers.forEach(function (marker, place) {
      var node = marker.getElement();
      if (node) node.classList.toggle('is-selected', place === selected);
      marker.setZIndexOffset(place === selected ? 1000 : 0);
    });
  }

  // unfold: the panel to open, if any.
  function select(place, unfold) {
    var before = selected;
    if (place !== before) unfolded = new Set(unfold ? [unfold] : []);
    selected = place;
    panel.hidden = !place;
    view.classList.toggle('has-details', Boolean(place));
    markSelected();
    map.invalidateSize({ animate: false });
    if (place) {
      drawDetails();
      panel.scrollTop = 0;
      map.panInside([place.lat, place.lng], { padding: [48, 48], animate: false });   // moves only if needed
      panel.querySelector('h2').focus({ preventScroll: true });
    } else {
      panel.replaceChildren();
      var node = before && markers.get(before).getElement();
      if (node) node.focus({ preventScroll: true });
    }
  }

  // ---- start ----

  (async function () {
    me = await App.guard();
    if (!me) return;
    ui.role = me.role;
    try {
      var results = await Promise.all([
        App.loadPlaces(),
        App.client.from('entities').select('id, name').eq('entity_type', 'company').order('name'),
        App.client.from('current_links').select('owner_id'),
        App.group.load()
      ]);
      [results[1], results[2]].forEach(function (r) { if (r.error) throw r.error; });
      places = results[0];
      places.forEach(function (p) {
        p.businesses.concat(p.empty).forEach(function (x) { x.ours = App.group.isHeld(x.id); });
        p.businesses.forEach(function (b) { b.managedOnly = App.group.managedOnly(b.id); });
      });
      var owners = new Set(results[2].data.map(function (l) { return l.owner_id; }));
      holders = results[1].data.filter(function (c) { return owners.has(c.id); });
    } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }

    App.show('ready');
    map = window.L.map('map', { zoomSnap: 0.5 }).setView([46.8, 2.5], 5);
    map.attributionControl.setPrefix(false);
    App.addBasemap(map);
    places.filter(App.isPlaced).forEach(function (place) {
      var marker = App.pin(place, { outlined: !place.businesses.concat(place.empty).some(function (x) { return x.ours; }) });
      marker.on('click', function () { select(place); });
      marker.on('keypress', function (event) { if (event.originalEvent.key === 'Enter') select(place); });
      markers.set(place, marker);
    });
    fillFilters();
    holder.addEventListener('change', chooseHolder);
    manager.addEventListener('change', draw);
    type.addEventListener('change', draw);
    link.addEventListener('change', draw);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && selected) select(null); });
    App.onLang(function () { fillFilters(); drawBar(); drawDetails(); });
    draw();
    // carte.html?lieu=<id of a business or a building> opens that place.
    var wanted = new URLSearchParams(location.search).get('lieu');
    var place = wanted && places.filter(App.isPlaced).find(function (p) {
      return p.businesses.concat(p.buildings).some(function (x) { return x.id === wanted; });
    });
    if (place) select(place, place.businesses.some(function (b) { return b.id === wanted; }) ? wanted : 'walls');
  })();
})();
