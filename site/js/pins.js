// The places on the map, for the entry tile and the map page.
(function () {
  'use strict';

  var App = window.App;

  // One look for every pin for now. Change shapes and sizes here, colours in css/style.css (--pin).
  App.pinStyle = function (place, small) {
    return { className: 'pin', radius: small ? 5 : 8, weight: 1.5, fillOpacity: 0.95 };
  };

  // The basemap: light or dark with the rest of the page, also when the setting changes.
  App.addBasemap = function (map) {
    var cfg = window.APP_CONFIG;
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    function address() { return cfg.MAP_TILES.replace('{look}', dark.matches ? 'dark_all' : 'light_all'); }
    var layer = window.L.tileLayer(address(), { attribution: cfg.MAP_ATTRIBUTION, maxZoom: 19, subdomains: 'abcd' }).addTo(map);
    dark.addEventListener('change', function () { layer.setUrl(address()); });
  };

  function one(value) { return Array.isArray(value) ? value[0] : value; }

  // One place per hotel, at its main building, and one per other real asset.
  App.loadPlaces = async function () {
    var results = await Promise.all([
      App.client.from('business_locations')
        .select('building:real_assets(latitude, longitude, city), business:business_assets(hotels(id, name))')
        .eq('is_main', true).is('end_date', null),
      App.client.from('real_assets')
        .select('id, name, real_asset_type, latitude, longitude, city').neq('real_asset_type', 'hotel')
    ]);
    results.forEach(function (r) { if (r.error) throw r.error; });
    var places = [];
    results[0].data.forEach(function (row) {
      var hotel = row.business && one(row.business.hotels);
      if (hotel && row.building) places.push({ kind: 'hotel', id: hotel.id, name: hotel.name, city: row.building.city, lat: row.building.latitude, lng: row.building.longitude });
    });
    results[1].data.forEach(function (a) {
      places.push({ kind: a.real_asset_type, id: a.id, name: a.name, city: a.city, lat: a.latitude, lng: a.longitude });
    });
    return places.filter(function (p) { return p.lat !== null && p.lng !== null; });
  };
})();
