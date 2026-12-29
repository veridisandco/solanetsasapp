// The places on the map, for the entry tile and the map page.
(function () {
  'use strict';

  var App = window.App;

  // One look for every pin for now: its size and colours are under ".pin" in css/style.css.
  App.pin = function (place, options) {
    var size = 32;
    return window.L.marker([place.lat, place.lng], {
      icon: window.L.divIcon({ className: 'pin' + (options.small ? ' is-small' : ''), iconSize: [size, size] }),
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

  // One place per hotel, at its main building, and one per other real asset.
  // lat and lng are null for a hotel with no known location.
  App.loadPlaces = async function () {
    var results = await Promise.all([
      App.client.from('hotels').select('id, name, brand, rooms, stars, status, is_group_placeholder, manager:entities(id, name), ' +
        'business:business_assets(id, financials(fiscal_year, revenue, currency), ' + OWNERS + ', ' + VALUES + ', ' +
        'business_locations(is_main, end_date, building:real_assets(' + BUILDING + ')))').order('name'),
      App.client.from('real_assets').select(BUILDING).neq('real_asset_type', 'hotel').order('name')
    ]);
    results.forEach(function (r) { if (r.error) throw r.error; });

    var hotelBuildings = new Set();
    var places = results[0].data.map(function (hotel) {
      var locations = hotel.business.business_locations
        .filter(function (l) { return !l.end_date && l.building; })
        .sort(function (a, b) { return b.is_main - a.is_main; });
      var buildings = locations.map(function (l) { return l.building; });
      buildings.forEach(function (b) { hotelBuildings.add(b.id); });
      var main = locations.length && locations[0].is_main ? buildings[0] : {};
      return { kind: 'hotel', id: hotel.id, name: hotel.name, city: main.city, country: main.country,
        lat: main.latitude, lng: main.longitude, hotel: hotel, business: hotel.business, buildings: buildings };
    });
    results[1].data.forEach(function (b) {
      if (hotelBuildings.has(b.id)) return;
      places.push({ kind: b.real_asset_type, id: b.id, name: b.name, city: b.city, country: b.country,
        lat: b.latitude, lng: b.longitude, buildings: [b] });
    });
    return places;
  };

  App.isPlaced = function (place) { return typeof place.lat === 'number' && typeof place.lng === 'number'; };
})();
