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
  var TYPES = ['hotel', 'forest', 'residential', 'office', 'land'];

  var me, places, holders, map;
  var markers = new Map();   // place -> marker
  var shown = [];
  var selected = null;
  var held = null;           // ids the chosen holding owns, directly or not; null when no holding is chosen
  var heldCache = {};
  var request = 0;

  var ui = App.ui, el = ui.el, row = ui.row, card = ui.card;

  // ---- filters ----

  function matches(place) {
    if (type.value && place.kind !== type.value) return false;
    if (manager.value && !(place.hotel && place.hotel.manager && place.hotel.manager.id === manager.value)) return false;
    if (held && !(place.business && held.has(place.business.id)) &&
      !place.buildings.some(function (b) { return held.has(b.id); })) return false;
    return true;
  }

  // Every choice offered leads somewhere: only holders, managers and types present in the data.
  function fill(select, options) {
    var value = select.value;
    select.replaceChildren(new Option(App.t('map.any'), ''));
    options.forEach(function (o) { select.add(new Option(o[1], o[0])); });
    select.value = value;
  }
  function fillFilters() {
    var managers = new Map();
    places.forEach(function (p) { if (p.hotel && p.hotel.manager) managers.set(p.hotel.manager.id, p.hotel.manager.name); });
    fill(holder, holders.map(function (h) { return [h.id, h.name]; }));
    fill(manager, Array.from(managers).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }));
    fill(type, TYPES.filter(function (k) { return places.some(function (p) { return p.kind === k; }); })
      .map(function (k) { return [k, App.t('type.' + k)]; }));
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

  // Hotels only. One year for everyone, and one sum per currency.
  function drawBar() {
    var hotels = shown.filter(function (p) { return p.hotel && App.isPlaced(p); });
    var unplaced = shown.filter(function (p) { return !App.isPlaced(p); }).length;
    var others = shown.length - unplaced - hotels.length;
    var years = places.flatMap(function (p) { return p.business ? p.business.financials : []; })
      .filter(function (f) { return f.revenue !== null; }).map(function (f) { return f.fiscal_year; });
    var parts = [el('strong', '', App.t('map.hotels', { n: hotels.length }))];
    if (others) parts.push(App.t('map.others', { n: others }));
    if (years.length && hotels.length) {
      var year = Math.max.apply(null, years);
      var sums = {};
      var missing = 0;
      hotels.forEach(function (p) {
        var f = p.business.financials.find(function (x) { return x.fiscal_year === year && x.revenue !== null; });
        if (f) sums[f.currency] = (sums[f.currency] || 0) + f.revenue; else missing++;
      });
      var amounts = Object.keys(sums).sort().map(function (c) { return ui.money(sums[c], c, true); });
      parts.push(el('strong', '', App.t('map.total', { year: String(year), amount: amounts.join(' + ') || '—' })));
      if (missing) parts.push(App.t('map.missing', { n: missing }));
    }
    if (unplaced) parts.push(App.t('map.unplaced', { n: unplaced }));
    var bar = document.getElementById('bar');
    bar.replaceChildren();
    parts.forEach(function (part, i) { if (i) bar.append(' · '); bar.append(part); });
  }

  // ---- details ----

  function owners(asset) {
    return ui.ownerRows(asset.asset_ownerships.filter(function (o) { return !o.end_date; })
      .map(function (o) { return { owner: o.owner, right_type: o.right_type, pct: o.ownership_pct }; }));
  }

  function buildingRows(place) {
    if (!place.buildings.length) return [ui.unknownRow()];
    return place.buildings.flatMap(function (b) {
      var title = place.buildings.length > 1 ? [el('h4', '', b.name)] : [];
      return title.concat(owners(b), ui.valueRows(b.valuations));
    });
  }

  function drawDetails() {
    if (!selected) return;
    var place = selected;
    var hotel = place.hotel;
    var where = [place.city, place.country && place.country !== 'FR' ? place.country : null].filter(Boolean).join(', ');
    var facts = [hotel ? hotel.brand : App.t('type.' + place.kind), where];
    if (hotel && hotel.stars) facts.push(App.t('hotel.stars', { n: hotel.stars }));
    if (hotel && hotel.rooms) facts.push(App.t('hotel.rooms', { n: hotel.rooms }));
    var nodes = [ui.head(place.name, function () { select(null); }), el('div', 'muted', facts.filter(Boolean).join(' · '))];
    if (hotel && hotel.status !== 'operating') nodes.push(el('span', 'badge', App.t('status.' + hotel.status)));
    if (hotel && hotel.is_group_placeholder) nodes.push(el('span', 'badge', App.t('hotel.group')));

    nodes.push(el('div', 'actions', ui.pageButton(hotel ? place.business.id : place.id)));
    if (hotel) {
      nodes.push(card('card.walls', buildingRows(place)));
      nodes.push(card('card.business', owners(place.business).concat(ui.valueRows(place.business.valuations))));
      nodes.push(card('card.management', hotel.manager ? [row(ui.entity(hotel.manager))] : [ui.unknownRow()]));
      var figures = place.business.financials.filter(function (f) { return f.revenue !== null; })
        .sort(function (a, b) { return b.fiscal_year - a.fiscal_year; });
      nodes.push(card('value.revenue', figures.length
        ? figures.slice(0, 2).map(function (f) { return row(String(f.fiscal_year), ui.money(f.revenue, f.currency)); })
        : [row(App.t('unknown'), undefined, 'is-unknown')]));
    } else {
      nodes.push(card('card.property', buildingRows(place)));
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

  function select(place) {
    var before = selected;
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
        App.client.from('current_links').select('owner_id')
      ]);
      [results[1], results[2]].forEach(function (r) { if (r.error) throw r.error; });
      places = results[0];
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
      var marker = App.pin(place, {});
      marker.on('click', function () { select(place); });
      marker.on('keypress', function (event) { if (event.originalEvent.key === 'Enter') select(place); });
      markers.set(place, marker);
    });
    fillFilters();
    holder.addEventListener('change', chooseHolder);
    manager.addEventListener('change', draw);
    type.addEventListener('change', draw);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && selected) select(null); });
    App.onLang(function () { fillFilters(); drawBar(); drawDetails(); });
    draw();
    // carte.html?lieu=<id of a business or a building> opens that place.
    var wanted = new URLSearchParams(location.search).get('lieu');
    var place = wanted && places.filter(App.isPlaced).find(function (p) {
      return (p.business && p.business.id === wanted) || p.buildings.some(function (b) { return b.id === wanted; });
    });
    if (place) select(place);
  })();
})();
