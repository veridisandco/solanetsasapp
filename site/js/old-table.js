// tableau.html?racine=<id> was the table's own page; it is now at the bottom of each dashboard.
(function () {
  'use strict';
  var id = new URLSearchParams(location.search).get('racine');
  location.replace(id ? 'fiche.html?id=' + encodeURIComponent(id) + '#tableau' : 'societes.html');
})();
