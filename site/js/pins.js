// The places on the map, for the entry tile and the map page.
(function () {
  'use strict';

  var App = window.App;

  // Sizes and colours are under ".pin" in css/style.css; gold: linked to a favourite entity.
  App.pin = function (place, options) {
    var size = 32;
    return window.L.marker([place.lat, place.lng], {
      icon: window.L.divIcon({ className: 'pin' + (options.small ? ' is-small' : '') + (options.gold ? ' is-gold' : ''), iconSize: [size, size] }),
      title: place.name, interactive: options.interactive !== false, keyboard: options.interactive !== false, riseOnHover: true
    });
  };

  // The basemap: light or dark with the rest of the page, also when the setting changes.
  App.addBasemap = function (map) {
    var cfg = window.APP_CONFIG;
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    function address() { return cfg.MAP_TILES.replace('{look}', dark.matches ? 'dark_all' : 'light_all'); }
    var layer = window.L.tileLayer(address(), { attribution: cfg.MAP_ATTRIBUTION, maxZoom: 19, subdomains: 'abcd' }).addTo(map);
    dark.addEventListener('change', function () { layer.setUrl(address()); });
  };

  var OWNERS = 'asset_ownerships(right_type, ownership_pct, end_date, owner:entities(id, entity_type, name, first_name))';
  var VALUES = 'valuations(valuation_type, amount, currency, as_of_date)';
  var BUILDING = 'id, name, real_asset_type, city, country, latitude, longitude, ' + OWNERS + ', ' + VALUES;

  // The buildings and businesses held, directly or not, by the visitor's favourite entities.
  // Display only: if the list cannot be read, the map simply has no gold pins.
  App.favouriteAssets = async function () {
    try {
      var list = await App.client.from('favourite_entities').select('entity_id');
      if (list.error) throw list.error;
      var held = await Promise.all(list.data.map(function (f) {
        return App.all(function () {
          return App.client.rpc('effective_holdings', { root_id: f.entity_id }).select('owned_id, right_type').order('owned_id').order('right_type');
        });
      }));
      return new Set(held.flat().map(function (h) { return h.owned_id; }));
    } catch (error) { return new Set(); }
  };

  // One place per location: the businesses that share a building or an address, and their
  // buildings; or a building or land without any business. Hotels come first in a place.
  // lat and lng are null for a business with no known location.
  App.loadPlaces = async function () {
    var results = await Promise.all([
      App.all(function () {
        return App.client.from('business_assets').select('id, name, business_type, ' +
          'hotel_details(brand, rooms, stars, status, is_group_placeholder, manager:entities(id, name)), ' +
          'financials(fiscal_year, revenue, currency), ' + OWNERS + ', ' + VALUES + ', business_locations(is_main, end_date, real_asset_id)').order('id');
      }),
      App.all(function () { return App.client.from('real_assets').select(BUILDING).order('id'); }),
      App.favouriteAssets()
    ]);
    var buildings = new Map(results[1].map(function (b) { return [b.id, b]; }));
    var businesses = results[0].map(function (b) {
      b.hotel = [].concat(b.hotel_details || [])[0] || null;   // its details, if recorded
      b.isHotel = b.business_type === 'hotel';
      b.buildings = b.business_locations.filter(function (l) { return !l.end_date && buildings.has(l.real_asset_id); })
        .sort(function (x, y) { return y.is_main - x.is_main; }).map(function (l) { return buildings.get(l.real_asset_id); });
      return b;
    });
    function byName(a, b) { return a.name.localeCompare(b.name, 'fr'); }
    businesses.sort(function (a, b) { return b.isHotel - a.isHotel || byName(a, b); });

    // Buildings go together when a business uses both, or when they have the same address on the map.
    var groups = new Map();   // building id -> the set of buildings it belongs with
    function join(a, b) {
      var from = groups.get(b.id);
      var into = groups.get(a.id);
      if (from !== into) from.forEach(function (x) { into.add(x); groups.set(x.id, into); });
    }
    var spots = new Map();
    buildings.forEach(function (b) { groups.set(b.id, new Set([b])); });
    buildings.forEach(function (b) {
      if (!App.isPlaced({ lat: b.latitude, lng: b.longitude })) return;
      var spot = b.latitude + ',' + b.longitude;
      if (spots.has(spot)) join(spots.get(spot), b); else spots.set(spot, b);
    });
    businesses.forEach(function (b) { b.buildings.forEach(function (x) { join(b.buildings[0], x); }); });

    function place(list, all) {
      var main = all.find(function (b) { return App.isPlaced({ lat: b.latitude, lng: b.longitude }); }) || all[0] || {};
      var used = new Set(list.flatMap(function (b) { return b.buildings; }));
      return { name: list.length ? list.map(function (b) { return b.name; }).join(', ') : main.name,
        city: main.city, country: main.country, lat: main.latitude, lng: main.longitude,
        gold: list.concat(all).some(function (x) { return results[2].has(x.id); }),
        businesses: list, buildings: all, empty: all.filter(function (b) { return !used.has(b); }) };
    }
    var places = businesses.filter(function (b) { return !b.buildings.length; }).map(function (b) { return place([b], []); });
    new Set(groups.values()).forEach(function (group) {
      var list = businesses.filter(function (b) { return b.buildings.length && group.has(b.buildings[0]); });
      // The main building of the first business comes first.
      places.push(place(list, Array.from(new Set(list.flatMap(function (b) { return b.buildings; }).concat(Array.from(group).sort(byName))))));
    });
    return places.sort(byName);
  };

  App.isPlaced = function (place) { return typeof place.lat === 'number' && typeof place.lng === 'number'; };
})();
