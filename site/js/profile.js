// "Mon profil": the visitor's own list of favourite entities. Their password is in password.js.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var ui = App.ui, el = ui.el;
  var select = document.getElementById('entity');
  var items = document.getElementById('items');

  (async function () {
    var me = await App.guard();
    if (!me) return;
    var entities, chosen;
    try {
      var got = await Promise.all([
        App.all(function () { return App.client.from('entities').select('id, entity_type, name, first_name, legal_form').order('name').order('first_name').order('id'); }),
        App.client.from('favourite_entities').select('entity_id')
      ]);
      if (got[1].error) throw got[1].error;
      entities = got[0];
      chosen = new Set(got[1].data.map(function (f) { return f.entity_id; }));
    } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }

    function draw() {
      document.getElementById('who').textContent = me.name;
      select.replaceChildren.apply(select, [['company', 'home.companies'], ['person', 'home.people']].map(function (g) {
        var group = el('optgroup');
        group.label = App.t(g[1]);
        entities.forEach(function (e) { if (e.entity_type === g[0] && !chosen.has(e.id)) group.append(new Option(ui.fullName(e), e.id)); });
        return group;
      }));
      items.replaceChildren.apply(items, entities.filter(function (e) { return chosen.has(e.id); }).map(function (e) {
        var link = ui.entity(e);
        var remove = el('button', '', App.t('profile.remove'));
        remove.type = 'button';
        remove.setAttribute('aria-label', App.t('profile.remove.of', { name: ui.fullName(e) }));
        remove.addEventListener('click', function () { change(e.id, false); });
        return el('li', '', [link, remove]);
      }));
      if (!chosen.size) App.message('status', 'profile.none');
    }

    async function change(id, add) {
      App.message('status', null);
      var table = App.client.from('favourite_entities');
      var result = await (add ? table.insert({ entity_id: id }) : table.delete().eq('entity_id', id));
      // Already there, from another tab: nothing left to add.
      if (result.error && !(add && result.error.code === '23505')) { App.message('status', App.errorKey(result.error)); return; }
      if (add) chosen.add(id); else chosen.delete(id);
      draw();
      select.focus();
    }

    document.getElementById('add').addEventListener('submit', function (event) {
      event.preventDefault();
      if (select.value) change(select.value, true);
    });
    document.getElementById('own-email').value = me.email || '';
    App.onLang(draw);
    draw();
    App.show('ready');
  })();
})();
