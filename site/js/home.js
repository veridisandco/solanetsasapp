// Entry page: the live mini-map and the two counts.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  function count(type) {
    return App.client.from('entities').select('id', { count: 'exact', head: true }).eq('entity_type', type)
      .then(function (r) { if (r.error) throw r.error; return r.count; });
  }

  // A picture of the map: it never moves, so scrolling the page is not caught by it.
  function drawMap(places) {
    var L = window.L;
    if (!L) return;
    var map = L.map('home-map', { zoomControl: false, dragging: false, touchZoom: false, doubleClickZoom: false,
      scrollWheelZoom: false, boxZoom: false, keyboard: false, zoomSnap: 0.25 });
    map.attributionControl.setPrefix(false);
    App.addBasemap(map);
    var points = places.map(function (p) { return [p.lat, p.lng]; });
    function frame() {
      map.invalidateSize({ animate: false });
      if (points.length) map.fitBounds(points, { paddingTopLeft: [24, 24], paddingBottomRight: [24, 72], maxZoom: 11, animate: false });
      else map.setView([46.8, 2.5], 5, { animate: false });
    }
    frame();
    places.forEach(function (p) {
      App.pin(p, { small: true, interactive: false, gold: p.gold }).addTo(map);
    });
    window.addEventListener('resize', frame);
  }

  (async function () {
    var me = await App.guard();
    if (!me) return;
    document.getElementById('admin-link').hidden = me.role !== 'admin';

    // A tile that cannot load stays without a figure instead of blocking the page.
    var results = await Promise.allSettled([App.loadPlaces(), count('person'), count('company')]);
    function value(i) { return results[i].status === 'fulfilled' ? results[i].value : null; }
    var places = value(0) && value(0).filter(App.isPlaced);

    function say() {
      document.getElementById('hello').textContent = App.t('home.hello', { name: me.name });
      [['map-count', 'home.pins', places && places.length], ['people-count', 'home.people.count', value(1)],
        ['companies-count', 'home.companies.count', value(2)]].forEach(function (x) {
        document.getElementById(x[0]).textContent = x[2] === null ? '—' : App.t(x[1], { n: x[2] });
      });
    }
    App.onLang(say);
    say();
    App.show('ready');
    drawMap(places || []);
  })();
})();
