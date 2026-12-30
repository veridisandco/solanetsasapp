// Admin page: who may sign in, and "Add a hotel".
// The database refuses every change made by anyone but an active admin.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('page-error', 'error.load'); App.show('error'); return; }

  var ui = App.ui, el = ui.el;
  var me, users, entities;

  function field(id) { return document.getElementById(id); }
  function text(id) { return field(id).value.trim() || null; }

  async function ask(query) {
    var result = await query;
    if (result.error) throw result.error;
    return result.data;
  }

  // Redraws a list of choices in the current language, keeping the choice.
  function options(select, list, value) {
    var keep = value === undefined ? select.value : value;
    select.replaceChildren.apply(select, list.map(function (o) { return new Option(o[1], o[0]); }));
    select.value = keep || list[0][0];
  }

  // ---- users ----

  // The message is above the list, so bring it into view.
  function tell(id, other, key, email) {
    App.message(other);
    App.message(id, key, { email: email });
    field(id).scrollIntoView({ block: 'center' });
  }
  function say(key, email) { tell('users-status', 'users-error', key, email); }
  function complain(key, email) { tell('users-error', 'users-status', key, email); }

  function roles(current) {
    return ['family', 'admin'].concat(current === 'staff' ? 'staff' : []).map(function (r) { return [r, App.t('role.' + r)]; });
  }
  function people() {
    return [['', App.t('users.noperson')]].concat(entities.filter(function (e) { return e.entity_type === 'person'; })
      .map(function (e) { return [e.id, ui.fullName(e) + (e.family_branch ? ' (' + e.family_branch + ')' : '')]; }));
  }

  async function loadUsers() {
    users = await App.all(function () {
      return App.client.from('users').select('id, email, role, entity_id, is_active, auth_user_id').order('email');
    });
  }

  async function change(user, values) {
    field('link-box').hidden = true;
    try {
      var rows = await ask(App.client.from('users').update(values).eq('id', user.id).select('id'));
      if (!rows.length) throw new Error('nothing changed');
      await loadUsers();
      say('users.saved', user.email);
    } catch (error) { complain(App.errorKey(error)); }
    drawUsers();
  }

  // Shows a one-time link for the admin to pass on. It holds the code after the #.
  async function invite(email) {
    field('link-box').hidden = true;
    var result = await App.client.functions.invoke('invite', { body: { email: email } });
    var token = !result.error && result.data && result.data.token_hash;
    await loadUsers();
    drawUsers();
    if (!token) { complain('users.invitefailed', email); return; }
    field('link').value = App.url('mot-de-passe.html') + '#' + new URLSearchParams({ token: token, email: email });
    field('copy').textContent = App.t('users.link.copy');
    field('link-box').hidden = false;
    say('users.link', email);
  }
  field('copy').addEventListener('click', async function () {
    field('link').select();
    try { await navigator.clipboard.writeText(field('link').value); } catch (e) { return; /* selected, to copy by hand */ }
    field('copy').textContent = App.t('users.link.copied');
  });

  function button(key, onClick) {
    var b = el('button', 'button quiet', App.t(key));
    b.type = 'button';
    b.addEventListener('click', function () { b.disabled = true; onClick(); });
    return b;
  }

  function drawUsers() {
    field('users').replaceChildren.apply(field('users'), users.map(function (user) {
      var mine = user.id === me.id;
      var state = !user.is_active ? 'users.inactive' : user.auth_user_id ? 'users.ready' : 'users.pending';

      var role = el('select');
      role.setAttribute('aria-label', App.t('users.role') + ', ' + user.email);
      options(role, roles(user.role), user.role);
      role.disabled = mine;
      role.addEventListener('change', function () { change(user, { role: role.value }); });

      var person = el('select');
      person.setAttribute('aria-label', App.t('users.person') + ', ' + user.email);
      options(person, people(), user.entity_id || '');
      person.addEventListener('change', function () { change(user, { entity_id: person.value || null }); });

      var controls = [role, person];
      if (!mine) {
        if (user.is_active) controls.push(button('users.resend', function () { invite(user.email); }));
        controls.push(button(user.is_active ? 'users.deactivate' : 'users.reactivate', function () { change(user, { is_active: !user.is_active }); }));
      }
      return el('li', '', [
        el('div', 'who', [el('span', '', user.email + (mine ? ' (' + App.t('users.you') + ')' : '')), el('span', 'muted', App.t(state))]),
        el('div', 'controls', controls)
      ]);
    }));
  }

  field('user-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    var send = event.target.querySelector('[type="submit"]');
    var email = field('user-email').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { complain('login.invalid'); field('user-email').focus(); return; }
    send.disabled = true;
    try {
      await ask(App.client.from('users').insert({ email: email, role: field('user-role').value, entity_id: field('user-person').value || null }));
      field('user-email').value = '';
      field('user-person').value = '';
      field('user-role').value = 'family';
      await invite(email);
    } catch (error) { complain(error.code === '23505' ? 'users.exists' : App.errorKey(error)); }
    send.disabled = false;
  });

  // ---- add a hotel ----

  var map, pin;

  // "43.2951, 5.3740" -> [43.2951, 5.374]; null when it is not a location.
  function readPosition(value) {
    var found = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(value);
    var at = found && [Number(found[1]), Number(found[2])];
    return at && Math.abs(at[0]) <= 90 && Math.abs(at[1]) <= 180 ? at : null;
  }
  function placePin(at) {
    if (pin) pin.remove();
    pin = at && App.pin({ lat: at[0], lng: at[1], name: '' }, { interactive: false }).addTo(map);
  }

  function startMap() {
    if (!window.L) { field('map').hidden = true; return; }
    // The wheel scrolls the page; the buttons and two fingers zoom.
    map = window.L.map('map', { scrollWheelZoom: false }).setView([46.8, 2.5], 5);
    map.attributionControl.setPrefix(false);
    App.addBasemap(map);
    map.on('click', function (event) {
      var at = event.latlng.wrap();
      field('position').value = at.lat.toFixed(5) + ', ' + at.lng.toFixed(5);
      placePin([at.lat, at.lng]);
    });
    field('position').addEventListener('change', function () {
      var at = readPosition(field('position').value);
      placePin(at);
      if (at) map.setView(at, Math.max(map.getZoom(), 12), { animate: false });
    });
  }

  function fillChoices() {
    options(field('user-role'), roles());
    options(field('user-person'), people());
    options(field('status'), ['operating', 'development', 'closed'].map(function (s) { return [s, App.t('status.' + s)]; }));
    options(field('manager'), [['', ui.unknown()]].concat(entities.filter(function (e) { return e.entity_type === 'company'; })
      .map(function (e) { return [e.id, e.name]; })));
  }

  field('hotel-form').addEventListener('submit', async function (event) {
    event.preventDefault();
    var form = event.target;
    var name = text('hotel-name');
    var at = text('position') && readPosition(field('position').value);
    var country = text('country') && text('country').toUpperCase();
    App.message('hotel-status');
    App.message('hotel-error');
    function refuse(key, id) { App.message('hotel-error', key); field(id).focus(); }
    if (!name) return refuse('hotel.needname', 'hotel-name');
    if (!field('rooms').validity.valid) return refuse('hotel.badnumber', 'rooms');
    if (!field('stars').validity.valid) return refuse('hotel.badnumber', 'stars');
    if (text('manager') && text('new-manager')) return refuse('hotel.twomanagers', 'new-manager');
    if (country && !/^[A-Z]{2}$/.test(country)) return refuse('hotel.badcountry', 'country');
    if (text('position') && !at) return refuse('hotel.badposition', 'position');

    var save = form.querySelector('[type="submit"]');
    save.disabled = true;
    try {
      var known = await App.all(function () { return App.client.from('business_assets').select('id, name').eq('business_type', 'hotel').order('id'); });
      if (known.some(function (h) { return ui.plain(h.name) === ui.plain(name); })) refuse('hotel.exists', 'hotel-name');
      else {
        await ask(App.client.rpc('add_hotel', {
          hotel_name: name, brand: text('brand'), rooms: Number(text('rooms')) || null, stars: Number(text('stars')) || null,
          status: field('status').value, building_name: text('building'), address: text('address'), city: text('city'),
          country: country, latitude: at ? at[0] : null, longitude: at ? at[1] : null,
          manager_id: text('manager'), new_manager: text('new-manager')
        }));
        form.reset();
        if (map) placePin(null);
        App.message('hotel-status', 'hotel.saved', { name: name });
        await loadEntities();
        fillChoices();
      }
    } catch (error) { App.message('hotel-error', App.errorKey(error)); }
    save.disabled = false;
  });

  // ---- start ----

  async function loadEntities() {
    entities = await App.all(function () {
      return App.client.from('entities').select('id, entity_type, name, first_name, family_branch').order('name').order('first_name').order('id');
    });
  }

  (async function () {
    me = await App.guard();
    if (!me) return;
    if (me.role !== 'admin') { location.replace(App.url('index.html')); return; }
    ui.role = me.role;
    try { await Promise.all([loadUsers(), loadEntities()]); } catch (error) {
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return;
    }
    fillChoices();
    drawUsers();
    App.show('ready');
    startMap();
    App.onLang(function () { fillChoices(); drawUsers(); });
  })();
})();
