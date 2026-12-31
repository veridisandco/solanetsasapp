// Building blocks of the details panels, shared by the map and the table view.
(function () {
  'use strict';

  var App = window.App;

  var ui = App.ui = {};
  ui.role = null;   // set by each page once the visitor is known

  ui.el = function (tag, className, content) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    [].concat(content === undefined || content === null ? [] : content).forEach(function (c) { node.append(c); });
    return node;
  };
  var el = ui.el;

  // An accounting word, with the other language as a tooltip.
  ui.term = function (tag, key) {
    var node = App.term(el(tag), key);
    node.setAttribute('data-term', '');
    return node;
  };

  ui.number = function (value) { return new Intl.NumberFormat(App.lang(), { maximumFractionDigits: 2 }).format(value); };
  ui.money = function (amount, currency, compact) {
    return new Intl.NumberFormat(App.lang(), { style: 'currency', currency: currency,
      maximumFractionDigits: compact ? 1 : 0, notation: compact ? 'compact' : 'standard' }).format(amount);
  };
  ui.percent = function (value) {
    return new Intl.NumberFormat(App.lang(), { style: 'percent', maximumFractionDigits: 2 }).format(value / 100);
  };

  // Family users may be missing a name because it is hidden from them: never say which.
  ui.unknown = function () { return App.t(ui.role === 'admin' ? 'unknown' : 'unknown.family'); };
  ui.fullName = function (entity) { return entity ? [entity.first_name, entity.name].filter(Boolean).join(' ') : ui.unknown(); };

  // Everything has a page of its own: a hotel or another business, a building or land, a company, a person.
  ui.pageOf = function (id) { return 'fiche.html?id=' + encodeURIComponent(id); };
  function link(id, text, className) {
    var a = el('a', className, text);
    a.href = ui.pageOf(id);
    return a;
  }
  ui.entity = function (entity) { return entity ? link(entity.id, ui.fullName(entity)) : el('span', 'is-unknown', ui.unknown()); };
  ui.asset = function (asset) { return asset ? link(asset.id, asset.name) : el('span', 'is-unknown', ui.unknown()); };
  ui.tableOf = function (id) { return ui.pageOf(id) + '#tableau'; };   // the table at the bottom of the page
  ui.pageButton = function (id) { return link(id, App.t('page.open'), 'button'); };

  ui.row = function (label, value, className) {
    return el('div', 'row' + (className ? ' ' + className : ''), value === undefined ? [label] : [label, el('span', '', value)]);
  };
  ui.unknownRow = function () { return ui.row(ui.unknown(), undefined, 'is-unknown'); };
  ui.card = function (key, content) { return el('section', 'card', [ui.term('h3', key)].concat(content)); };

  // " (usufruit)" after a name or a figure; nothing for full ownership.
  ui.right = function (right) {
    if (!right || right === 'full_ownership') return [];
    var word = right === 'mixed' ? el('span', 'is-mixed', App.t('right.mixed')) : ui.term('span', 'right.' + right);
    if (right === 'mixed') word.title = App.t('right.mixed.help');
    return [' (', word, ')'];
  };

  // "≥" when the known figure is only part of the answer.
  ui.share = function (pct, partial) {
    if (pct === null) return App.t('unknown.pct');
    var text = el('span', '', (partial ? '≥ ' : '') + ui.percent(pct));
    if (partial) text.title = App.t('table.partial');
    return text;
  };

  // Which building a card is about, so that its name is not read as an owner.
  ui.buildingRow = function (asset) { return ui.row(ui.term('span', 'owner.building'), ui.asset(asset), 'is-value'); };
  // Plain text: only shown on the page of that business. It lines up with the building beside it.
  ui.businessRow = function (asset) { return ui.row(ui.term('span', 'owner.business'), asset.name, 'is-value'); };
  ui.ownedBy = function () { return ui.term('h4', 'owner.by'); };

  // Full ownership counts for both rights; the two are never added together.
  ui.total = function (links, right) {
    return links.reduce(function (sum, o) { return o.right_type === 'full_ownership' || o.right_type === right ? sum + (o.pct || 0) : sum; }, 0);
  };

  // What is missing to reach 100 %: [{ right_type, pct }], empty when a share is unknown.
  ui.missing = function (links) {
    if (!links.every(function (o) { return o.pct !== null && !o.partial && o.right_type !== 'mixed'; })) return [];
    var use = ui.total(links, 'usufruct');
    var bare = ui.total(links, 'bare_ownership');
    var list = Math.abs(use - bare) < 0.01 ? [{ right_type: 'full_ownership', pct: 100 - use }]
      : [{ right_type: 'usufruct', pct: 100 - use }, { right_type: 'bare_ownership', pct: 100 - bare }];
    return list.filter(function (m) { return m.pct > 0.01; });
  };

  // links: [{ owner, right_type, pct, partial, note }], all the owners of one thing.
  // restKey: the words for what is missing to reach 100 %; "unknown" by default.
  ui.ownerRows = function (links, restKey) {
    if (!links.length) return [ui.unknownRow()];
    var rows = links.slice().sort(function (a, b) { return (b.pct || 0) - (a.pct || 0); }).map(function (o) {
      var company = o.owner && o.owner.entity_type === 'company';
      return ui.row(el('span', '', [ui.entity(o.owner)].concat(ui.right(o.right_type), company ? el('span', 'kind', ' · ' + App.t('owner.company')) : [], o.note || [])),
        ui.share(o.pct, o.partial));
    });
    ui.missing(links).forEach(function (m) {
      rows.push(ui.row(el('span', 'is-unknown', [restKey ? App.t(restKey) : ui.unknown()].concat(ui.right(m.right_type))), ui.percent(m.pct)));
    });
    if (Math.max(ui.total(links, 'usufruct'), ui.total(links, 'bare_ownership')) > 100.01) rows.push(el('div', 'warning', App.t('over100')));
    return rows;
  };

  ui.latestValue = function (valuations, kind) {
    return valuations.filter(function (v) { return v.valuation_type === kind; })
      .sort(function (a, b) { return a.as_of_date < b.as_of_date ? 1 : -1; })[0];
  };
  ui.valueRows = function (valuations) {
    return ['book', 'estimated'].map(function (kind) {
      var latest = ui.latestValue(valuations, kind);
      var label = ui.term('span', 'value.' + kind);
      if (!latest) return ui.row(label, '—', 'is-value');
      return ui.row(el('span', '', [label, ' ' + latest.as_of_date.slice(0, 4)]), ui.money(latest.amount, latest.currency), 'is-value');
    });
  };

  // Title and close button at the top of a details panel.
  ui.head = function (title, onClose) {
    var heading = el('h2', '', title);
    heading.tabIndex = -1;
    var close = el('button', 'close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', App.t('map.close'));
    close.addEventListener('click', onClose);
    return el('div', 'details-head', [heading, close]);
  };

  // For searching: no accents, no capitals.
  ui.plain = function (text) { return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };

})();
