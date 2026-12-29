// Every wording, in French (default) and English.
// In a page: data-i18n="key" for text, data-i18n-label="key" for aria-label.
// In a script: App.t('key', { n: 3 }). Counts use a "key.one" variant when n is 0-1 (French) or 1 (English).
(function () {
  'use strict';

  var WORDS = {
    'app.name': ['Solanet', 'Solanet'],
    'skip': ['Aller au contenu', 'Skip to content'],
    'lang.label': ['Langue', 'Language'],
    'signout': ['Se déconnecter', 'Sign out'],
    'retry': ['Réessayer', 'Try again'],
    'noscript': ['Cette page a besoin de JavaScript.', 'This page needs JavaScript.'],

    'login.page': ['Connexion', 'Sign in'],
    'login.title': ['Connexion', 'Sign in'],
    'login.intro': ['Accès sur invitation. Pas de mot de passe : nous vous envoyons un lien par e-mail.',
      'By invitation only. No password: we email you a link.'],
    'login.email': ['Adresse e-mail', 'Email address'],
    'login.send': ['Recevoir mon lien', 'Email me a link'],
    'login.sending': ['Envoi…', 'Sending…'],
    'login.checking': ['Vérification de votre connexion…', 'Checking your sign-in…'],
    'login.sent': ['Si {email} figure parmi les invités, un lien de connexion vient d’être envoyé. Pensez à vérifier les indésirables.',
      'If {email} has been invited, a sign-in link is on its way. Remember to check your spam folder.'],
    'login.invalid': ['Merci de saisir une adresse e-mail valide.', 'Please enter a valid email address.'],

    'home.page': ['Accueil', 'Home'],
    'home.loading': ['Vérification de votre accès…', 'Checking your access…'],
    'home.hello': ['Bonjour, {name}', 'Welcome, {name}'],
    'home.tiles': ['Rubriques', 'Sections'],
    'home.map': ['Carte', 'Map'],
    'home.people': ['Personnes physiques', 'People'],
    'home.companies': ['Personnes morales', 'Companies'],
    'home.pins': ['{n} lieux', '{n} places'],
    'home.pins.one': ['{n} lieu', '{n} place'],
    'home.people.count': ['{n} personnes', '{n} people'],
    'home.people.count.one': ['{n} personne', '{n} person'],
    'home.companies.count': ['{n} sociétés', '{n} companies'],
    'home.companies.count.one': ['{n} société', '{n} company'],

    'map.page': ['Carte', 'Map'],
    'map.filters': ['Filtres', 'Filters'],
    'map.holder': ['Détenu par', 'Held by'],
    'map.manager': ['Géré par', 'Managed by'],
    'map.type': ['Type de bien', 'Property type'],
    'map.any': ['Tous', 'All'],
    'map.empty': ['Aucun lieu pour ces filtres.', 'No place matches these filters.'],
    'map.legend': ['Hôtel ou autre bien', 'Hotel or other property'],
    'map.hotels': ['{n} hôtels', '{n} hotels'],
    'map.hotels.one': ['{n} hôtel', '{n} hotel'],
    'map.others': ['{n} autres biens', '{n} other properties'],
    'map.others.one': ['{n} autre bien', '{n} other property'],
    'map.total': ['CA {year} : {amount}', '{year} revenue: {amount}'],
    'map.missing': ['{n} hôtels sans chiffre', '{n} hotels without a figure'],
    'map.missing.one': ['{n} hôtel sans chiffre', '{n} hotel without a figure'],
    'map.unplaced': ['{n} hôtels sans emplacement', '{n} hotels without a location'],
    'map.unplaced.one': ['{n} hôtel sans emplacement', '{n} hotel without a location'],
    'map.close': ['Fermer', 'Close'],
    'map.details': ['Détails', 'Details'],

    'type.hotel': ['Hôtel', 'Hotel'],
    'type.forest': ['Forêt', 'Forest'],
    'type.residential': ['Résidentiel', 'Residential'],
    'type.office': ['Bureaux', 'Offices'],
    'type.land': ['Terrain', 'Land'],
    'status.development': ['En développement', 'In development'],
    'status.closed': ['Fermé', 'Closed'],
    'hotel.group': ['Groupe d’hôtels : détail à compléter', 'Hotel group: details to come'],
    'hotel.rooms': ['{n} chambres', '{n} rooms'],
    'hotel.rooms.one': ['{n} chambre', '{n} room'],
    'hotel.stars': ['{n} étoiles', '{n} stars'],
    'hotel.stars.one': ['{n} étoile', '{n} star'],

    'card.walls': ['Murs', 'Building'],
    'card.business': ['Fonds', 'Business'],
    'card.management': ['Gestion', 'Management'],
    'card.property': ['Propriété', 'Ownership'],
    'card.values': ['Valeurs', 'Values'],
    'card.figures': ['Chiffres', 'Figures'],
    'value.revenue': ['Chiffre d’affaires', 'Revenue'],
    'value.book': ['Valeur comptable', 'Book value'],
    'value.estimated': ['Valeur estimée', 'Estimated value'],
    'right.usufruct': ['usufruit', 'usufruct'],
    'right.bare_ownership': ['nue-propriété', 'bare ownership'],
    'unknown': ['inconnu', 'unknown'],
    'unknown.family': ['inconnu ou non visible', 'unknown or not visible'],
    'unknown.pct': ['part inconnue', 'unknown share'],
    'over100': ['Total supérieur à 100 % : à vérifier', 'Total above 100%: to be checked'],

    'search': ['Rechercher', 'Search'],
    'list.results': ['{n} résultats', '{n} results'],
    'list.results.one': ['{n} résultat', '{n} result'],
    'list.branch': ['Branche {name}', '{name} branch'],

    'table.page': ['Qui possède quoi', 'Who owns what'],
    'table.root': ['À partir de', 'Starting from'],
    'table.open': ['Tout déplier', 'Expand all'],
    'table.close': ['Tout replier', 'Collapse all'],
    'table.show': ['Afficher', 'Show'],
    'table.companies': ['Sociétés', 'Companies'],
    'table.assets': ['Biens et fonds', 'Property and businesses'],
    'table.people': ['Associés personnes', 'People as co-owners'],
    'table.outside': ['Associés tiers', 'Outside co-owners'],
    'table.columns': ['Colonnes', 'Columns'],
    'table.empty': ['Aucune participation connue.', 'No known holding.'],
    'table.nomatch': ['Aucun résultat.', 'No result.'],
    'table.toggle': ['Déplier ou replier {name}', 'Expand or collapse {name}'],
    'table.partial': ['un chemin a une part inconnue : le total réel peut être plus élevé', 'one path has an unknown share: the real total may be higher'],
    'table.coowner': ['Associé', 'Co-owner'],
    'table.at': ['chez {name}', 'held by {name}'],
    'col.name': ['Nom', 'Name'],
    'col.pctParent': ['% dans le parent', '% in parent'],
    'col.pctRoot': ['% depuis la racine', '% from root'],
    'col.sharesParent': ['Parts dans le parent', 'Shares in parent'],
    'col.sharesRoot': ['Parts depuis la racine', 'Shares from root'],
    'col.book': ['Valeur comptable', 'Book value'],
    'col.estimated': ['Valeur estimée', 'Estimated value'],
    'col.invested': ['Montant investi', 'Amount invested'],
    'col.walls': ['Propriétaire des murs', 'Building owner'],
    'col.business': ['Propriétaire du fonds', 'Business owner'],

    'detail.from': ['Depuis {name}', 'From {name}'],
    'detail.total': ['Total', 'Total'],
    'detail.root': ['Partir d’ici', 'Start from here'],
    'detail.shareholders': ['Associés', 'Shareholders'],
    'detail.holdings': ['Participations', 'Holdings'],
    'detail.none': ['aucune connue', 'none known'],
    'detail.lease': ['Bail', 'Lease'],
    'detail.shares': ['{n} parts', '{n} shares'],
    'detail.shares.one': ['{n} part', '{n} share'],
    'detail.rent': ['Loyer annuel', 'Annual rent'],
    'detail.landlord': ['Bailleur', 'Landlord'],
    'detail.tenant': ['Preneur', 'Tenant'],
    'detail.siren': ['SIREN {number}', 'SIREN {number}'],
    'lease.commercial_lease': ['Bail commercial', 'Commercial lease'],
    'lease.management_lease': ['Location-gérance', 'Management lease'],
    'business.hotel': ['Hôtel', 'Hotel'],
    'business.restaurant': ['Restaurant', 'Restaurant'],
    'business.outfitter': ['Pourvoirie', 'Outfitter'],
    'business.other': ['Autre', 'Other'],
    'fin.revenue': ['Chiffre d’affaires', 'Revenue'],
    'fin.ebitda': ['Excédent brut d’exploitation', 'EBITDA'],
    'fin.net_result': ['Résultat net', 'Net result'],
    'fin.equity': ['Capitaux propres', 'Equity'],
    'fin.total_assets': ['Total du bilan', 'Total assets'],
    'fin.debt': ['Dettes', 'Debt'],
    'fin.dividends': ['Dividendes', 'Dividends'],
    'right.mixed': ['usufruit et nue-propriété mêlés', 'usufruct and bare ownership mixed'],

    'denied.title': ['Accès non autorisé', 'No access'],
    'denied.text': ['Ce compte n’a pas accès à l’application. Contactez l’administrateur si c’est une erreur.',
      'This account cannot open the app. Contact the administrator if this is a mistake.'],
    'denied.as': ['Connecté en tant que', 'Signed in as'],

    'error.title': ['Un problème est survenu', 'Something went wrong'],
    'error.generic': ['Un problème est survenu. Merci de réessayer.', 'Something went wrong. Please try again.'],
    'error.network': ['Serveur injoignable. Vérifiez votre connexion et réessayez.', 'Could not reach the server. Check your connection and try again.'],
    'error.rate': ['Trop de demandes. Patientez quelques minutes avant de réessayer.', 'Too many attempts. Please wait a few minutes and try again.'],
    'error.link': ['Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.', 'That link has expired or was already used. Please ask for a new one.'],
    'error.session': ['Votre session a pris fin. Merci de vous reconnecter.', 'Your session has ended. Please sign in again.'],
    'error.load': ['L’application n’a pas pu se charger. Vérifiez votre connexion, désactivez un éventuel bloqueur de contenu, puis rechargez la page.',
      'The app could not load. Check your connection, turn off any content blocker, then reload the page.']
  };

  var STORE = 'app-lang';
  var current = 'fr';
  try { if (localStorage.getItem(STORE) === 'en') current = 'en'; } catch (e) { /* private browsing */ }
  var listeners = [];

  function t(key, values, as) {
    var lang = as || current;
    var n = values && values.n;
    if (typeof n === 'number' && WORDS[key + '.one'] && (lang === 'fr' ? n < 2 : n === 1)) key += '.one';
    var entry = WORDS[key];
    if (!entry) return key;
    return entry[lang === 'fr' ? 0 : 1].replace(/\{(\w+)\}/g, function (all, name) {
      var value = values && values[name];
      if (value === undefined || value === null) return all;
      return typeof value === 'number' ? value.toLocaleString(lang) : String(value);
    });
  }

  // An accounting word, with the term in the other language as a tooltip.
  function term(node, key) {
    node.textContent = t(key);
    node.title = t(key, null, current === 'fr' ? 'en' : 'fr');
    return node;
  }

  function apply() {
    document.documentElement.lang = current;
    document.querySelectorAll('[data-i18n]').forEach(function (n) { n.textContent = t(n.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-label]').forEach(function (n) { n.setAttribute('aria-label', t(n.getAttribute('data-i18n-label'))); });
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === current)); });
    var page = document.body.getAttribute('data-page');
    document.title = (page ? t(page) + ' · ' : '') + t('app.name');
    listeners.forEach(function (fn) { fn(); });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-lang]');
    if (!button) return;
    current = button.getAttribute('data-lang') === 'en' ? 'en' : 'fr';
    try { localStorage.setItem(STORE, current); } catch (e) { /* the choice lasts for this page only */ }
    apply();
  });

  window.App = { t: t, term: term, lang: function () { return current; }, onLang: function (fn) { listeners.push(fn); } };
  apply();
})();
