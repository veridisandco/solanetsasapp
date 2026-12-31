// The whole group as the visitor may see it, loaded once: used by the table view and the pages
// of each hotel, property, business, company and person.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) return;

  var ui = App.ui, el = ui.el, row = ui.row;

  var MAX_LINKS = 15;            // as in the database's holding_paths()
  var things = new Map();        // id -> { id, kind: company|person|real_asset|business_asset, name, data, values }
  var linksByOwner = new Map();  // id -> current links it owns
  var linksByOwned = new Map();
  var hotels = new Map();        // business id -> its hotel details, if recorded
  var financials = new Map();    // company or business id -> its years, latest first
  var locations = [], leases = [];

  function get(map, key) { return map.get(key) || []; }
  function push(map, key, value) { if (map.has(key)) map.get(key).push(value); else map.set(key, [value]); }
  function thing(id) { return things.get(id); }
  function isAsset(t) { return t.kind === 'real_asset' || t.kind === 'business_asset'; }
  function name(t) { return t ? t.name : ui.unknown(); }
  function isHotel(t) { return t.kind === 'business_asset' && t.data.business_type === 'hotel'; }
  function byName(a, b) { return name(a).localeCompare(name(b), 'fr'); }

  async function load() {
    function table(from, columns) {
      return App.all(function () { return App.client.from(from).select(columns).order('id'); });
    }
    var data = await Promise.all([
      table('entities', 'id, entity_type, name, first_name, legal_form, family_branch, country, siren, total_shares'),
      table('real_assets', 'id, name, real_asset_type, address, city, country, latitude, longitude'),
      table('business_assets', 'id, name, business_type'),
      table('current_links', 'id, owner_id, owned_id, right_type, pct, number_of_shares, amount_invested'),
      table('valuations', 'id, company_id, real_asset_id, business_asset_id, valuation_type, amount, currency, as_of_date'),
      table('hotel_details', 'id, business_asset_id, brand, rooms, stars, status, is_group_placeholder, manager_entity_id'),
      App.all(function () { return App.client.from('business_locations').select('id, business_asset_id, real_asset_id').is('end_date', null).order('id'); }),
      App.all(function () { return App.client.from('leases').select('id, lease_type, landlord_entity_id, tenant_entity_id, real_asset_id, business_asset_id, annual_rent, currency').is('end_date', null).order('id'); }),
      table('financials', 'id, entity_id, business_asset_id, fiscal_year, currency, revenue, ebitda, net_result, equity, total_assets, debt, dividends')
    ]);
    function add(list, kind) {
      list.forEach(function (x) {
        things.set(x.id, { id: x.id, kind: kind || x.entity_type, name: ui.fullName(x), data: x, values: [] });
      });
    }
    add(data[0]);
    add(data[1], 'real_asset');
    add(data[2], 'business_asset');
    data[3].forEach(function (l) { push(linksByOwner, l.owner_id, l); push(linksByOwned, l.owned_id, l); });
    data[4].forEach(function (v) {
      var t = thing(v.company_id || v.real_asset_id || v.business_asset_id);
      if (t) t.values.push(v);
    });
    data[5].forEach(function (h) { hotels.set(h.business_asset_id, h); });
    locations = data[6];
    leases = data[7];
    data[8].forEach(function (f) { push(financials, f.entity_id || f.business_asset_id, f); });
    financials.forEach(function (list) { list.sort(function (a, b) { return b.fiscal_year - a.fiscal_year; }); });
  }

  // The building(s) of a business, or the business(es) in a building.
  function buildings(t) {
    return t.kind === 'real_asset' ? [t] : locations.filter(function (l) { return l.business_asset_id === t.id; })
      .map(function (l) { return thing(l.real_asset_id); }).filter(Boolean).sort(byName);
  }
  function businesses(t) {
    return t.kind === 'business_asset' ? [t] : locations.filter(function (l) { return l.real_asset_id === t.id; })
      .map(function (l) { return thing(l.business_asset_id); }).filter(Boolean).sort(byName);
  }
  function ownerNames(list) {
    var ids = new Set();
    list.forEach(function (t) { get(linksByOwned, t.id).forEach(function (l) { ids.add(l.owner_id); }); });
    return Array.from(ids, function (id) { return name(thing(id)); }).join(', ') || ui.unknown();
  }

  // The right held through a company that itself holds "right".
  function through(right, next) {
    return next === right || right === 'full_ownership' ? next : next === 'full_ownership' ? right : 'mixed';
  }

  // Every path that leads up from a thing, with the same rules as the database's holding_paths().
  // visit(the owner reached, the path from that owner down to the thing, right_type, pct or null)
  function climb(id, visit) {
    (function up(at, path, right, pct) {
      get(linksByOwned, at).forEach(function (l) {
        if (path.indexOf(l.owner_id) !== -1) return;
        var r = !right ? l.right_type : through(right, l.right_type);
        var p = pct === null || l.pct === null ? null : pct * l.pct / 100;
        visit(l.owner_id, [l.owner_id].concat(path), r, p);
        if (path.length < MAX_LINKS) up(l.owner_id, [l.owner_id].concat(path), r, p);
      });
    })(id, [id], null, 100);
  }

  // Adds one path to a list of shares, one entry per right: [{ right_type, pct, unknown_paths }].
  function addShare(list, right, pct) {
    var sum = list.find(function (x) { return x.right_type === right; });
    if (!sum) { sum = { right_type: right, pct: null, unknown_paths: 0 }; list.push(sum); }
    if (pct === null) sum.unknown_paths++; else sum.pct = (sum.pct || 0) + pct;
    return list;
  }

  // Everyone who holds a thing, directly or through companies: Map id -> their shares.
  function holders(id) {
    var found = new Map();
    climb(id, function (owner, path, right, pct) { found.set(owner, addShare(found.get(owner) || [], right, pct)); });
    found.forEach(function (list) { list.sort(sortRights); });
    return found;
  }

  // The paths from one owner to a thing, in the form of holding_paths().
  function pathsFrom(owner, id) {
    var list = [];
    climb(id, function (at, path, right, pct) {
      if (at === owner) list.push({ owned_id: id, path: path, right_type: right, pct: pct, unknown_paths: pct === null ? 1 : 0 });
    });
    return list;
  }

  // A hotel that is only managed: it has a manager, all owners of its building and business are
  // recorded, and none leads to the family. When the manager's own chain shows no family member
  // (not recorded, or hidden from this visitor), an owner in common with the manager counts instead.
  function managedOnly(id) {
    var hotel = hotels.get(id);
    if (!hotel || !hotel.manager_entity_id) return false;
    var walls = buildings(thing(id));
    var assets = walls.concat(thing(id));
    if (!walls.length || assets.some(function (t) { return !get(linksByOwned, t.id).length || ui.missing(ownerLinks(t.id)).length; })) return false;
    function family(x) { return Boolean(thing(x) && thing(x).data.family_branch); }
    var behind = new Set([hotel.manager_entity_id].concat(Array.from(holders(hotel.manager_entity_id).keys())));
    var known = Array.from(behind).some(family);
    return !assets.some(function (t) {
      return Array.from(holders(t.id).keys()).some(function (x) { return family(x) || (!known && behind.has(x)); });
    });
  }

  var RIGHTS = ['full_ownership', 'usufruct', 'bare_ownership', 'mixed'];
  function sortRights(a, b) { return RIGHTS.indexOf(a.right_type) - RIGHTS.indexOf(b.right_type); }

  // The people and companies at the top of the chain: those with no known owner of their own.
  function finalOwners(id) {
    var list = [];
    holders(id).forEach(function (rights, owner) {
      if (get(linksByOwned, owner).length) return;
      rights.forEach(function (r) {
        list.push({ owner: thing(owner) && thing(owner).data, right_type: r.right_type, pct: r.pct, partial: r.unknown_paths > 0 });
      });
    });
    return list;
  }

  function subtitle(t) {
    if (t.kind === 'company') return t.data.legal_form || '';
    if (t.kind === 'real_asset') return (t.data.real_asset_type === 'hotel' ? App.t('card.walls') + ' · ' : '') + App.t('type.' + t.data.real_asset_type);
    if (t.kind === 'business_asset') return App.t('card.business') + ' · ' + App.t('business.' + t.data.business_type);
    return '';
  }

  // A word next to a company that both owns shares in another and is partly owned by it.
  function crossNote(owner, owned) {
    return get(linksByOwned, owner).some(function (l) { return l.owner_id === owned; })
      ? el('span', 'kind', ' · ' + App.t('owner.cross')) : [];
  }

  function ownerLinks(id) {
    return get(linksByOwned, id).map(function (l) {
      var t = thing(l.owner_id);
      return { owner: t && t.data, right_type: l.right_type, pct: l.pct, note: crossNote(l.owner_id, id) };
    });
  }

  function assetOwnerCard(key, list) {
    if (!list.length) return ui.card(key, [ui.unknownRow()]);
    return ui.card(key, list.flatMap(function (t) {
      return (t.kind === 'real_asset' ? [ui.buildingRow(t)] : []).concat(ui.ownedBy(), ui.ownerRows(ownerLinks(t.id)));
    }));
  }

  function leasesOn(t) {
    var ids = buildings(t).concat(businesses(t)).map(function (x) { return x.id; });
    return leases.filter(function (l) { return ids.indexOf(l.real_asset_id || l.business_asset_id) !== -1; });
  }
  function leasesOf(id) { return leases.filter(function (l) { return l.landlord_entity_id === id || l.tenant_entity_id === id; }); }

  // "named" adds what each lease is about.
  function leaseCard(mine, named) {
    if (!mine.length) return ui.card('detail.lease', [ui.unknownRow()]);
    function party(id) { return ui.entity(thing(id) && thing(id).data); }
    return ui.card('detail.lease', mine.flatMap(function (l) {
      var about = named ? [row(App.t('detail.about'), ui.asset(thing(l.real_asset_id || l.business_asset_id)), 'is-value')] : [];
      return [ui.term('h4', 'lease.' + l.lease_type)].concat(about, [row(ui.term('span', 'detail.landlord'), party(l.landlord_entity_id), 'is-value'),
        row(ui.term('span', 'detail.tenant'), party(l.tenant_entity_id), 'is-value'),
        row(ui.term('span', 'detail.rent'), l.annual_rent === null ? ui.unknown() : ui.money(l.annual_rent, l.currency), 'is-value')]);
    }));
  }

  function figuresCard(id, years) {
    var mine = get(financials, id).slice(0, years);
    if (!mine.length) return ui.card('card.figures', [ui.unknownRow()]);
    var head = el('tr', '', [el('td')].concat(mine.map(function (f) { var th = el('th', '', String(f.fiscal_year)); th.scope = 'col'; return th; })));
    var lines = ['revenue', 'ebitda', 'net_result', 'equity', 'total_assets', 'debt', 'dividends']
      .filter(function (k) { return mine.some(function (f) { return f[k] !== null; }); })
      .map(function (k) {
        var th = el('th', '', ui.term('span', 'fin.' + k));
        th.scope = 'row';
        return el('tr', '', [th].concat(mine.map(function (f) { return el('td', '', f[k] === null ? '—' : ui.money(f[k], f.currency, true)); })));
      });
    return ui.card('card.figures', el('table', 'years', [el('thead', '', head), el('tbody', '', lines)]));
  }

  App.group = { MAX_LINKS: MAX_LINKS, things: things, linksByOwner: linksByOwner, linksByOwned: linksByOwned, hotels: hotels, isHotel: isHotel, managedOnly: managedOnly,
    financials: financials, load: load, get: get, push: push, thing: thing, isAsset: isAsset, name: name, byName: byName,
    buildings: buildings, businesses: businesses, ownerNames: ownerNames, ownerLinks: ownerLinks, holders: holders, pathsFrom: pathsFrom, addShare: addShare, through: through,
    finalOwners: finalOwners, sortRights: sortRights, crossNote: crossNote, subtitle: subtitle, ownerCard: assetOwnerCard,
    leasesOn: leasesOn, leasesOf: leasesOf, leaseCard: leaseCard, figuresCard: figuresCard };
})();
