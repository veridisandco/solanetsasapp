// The list of people and the list of companies. Each name opens its page; a second link opens the table view from it.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var ui = App.ui, el = ui.el;
  var type = document.getElementById('list').getAttribute('data-type');
  var search = document.getElementById('search');

  (async function () {
    var me = await App.guard();
    if (!me) return;
    var entities;
    try {
      entities = await App.all(function () {
        return App.client.from('entities').select('id, name, first_name, family_branch, legal_form')
          .eq('entity_type', type).order('name').order('first_name').order('id');
      });
    } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }

    function draw() {
      var words = ui.plain(search.value).split(/\s+/).filter(Boolean);
      var found = entities.filter(function (e) {
        var text = ui.plain([ui.fullName(e), e.legal_form, e.family_branch].join(' '));
        return words.every(function (w) { return text.indexOf(w) !== -1; });
      });
      document.getElementById('items').replaceChildren.apply(document.getElementById('items'), found.map(function (e) {
        var link = ui.entity(e);
        var note = type === 'company' ? e.legal_form : e.family_branch && App.t('list.branch', { name: e.family_branch });
        link.replaceChildren(el('span', '', ui.fullName(e)));
        if (note) link.append(el('span', 'muted', note));
        var table = el('a', 'to-table', App.t('view.table'));
        table.href = ui.tableOf(e.id);
        table.setAttribute('aria-label', App.t('view.table.of', { name: ui.fullName(e) }));
        return el('li', '', [link, table]);
      }));
      document.getElementById('count').textContent = App.t('list.results', { n: found.length });
    }
    search.addEventListener('input', draw);
    App.onLang(draw);
    draw();
    App.show('ready');
  })();
})();
