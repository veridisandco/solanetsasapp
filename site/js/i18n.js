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
    'map.gold': ['Lié à une entité favorite', 'Linked to a favourite entity'],
    'map.holder': ['Détenu par', 'Held by'],
    'map.manager': ['Géré par', 'Managed by'],
    'map.type': ['Type de bien', 'Property type'],
    'map.link': ['Propriété', 'Ownership'],
    'map.notmanaged': ['Hors gestion seule', 'Not management only'],
    'map.any': ['Tous', 'All'],
    'map.empty': ['Aucun lieu pour ces filtres.', 'No place matches these filters.'],
    'map.legend': ['Hôtel ou autre bien', 'Hotel or other property'],
    'map.hotels': ['{n} hôtels', '{n} hotels'],
    'map.hotels.one': ['{n} hôtel', '{n} hotel'],
    'map.managed': ['dont {n} en gestion seule', 'of which {n} management only'],
    'map.here': ['{n} établissements ici', '{n} businesses here'],
    'map.businesses': ['{n} autres établissements', '{n} other businesses'],
    'map.businesses.one': ['{n} autre établissement', '{n} other business'],
    'map.others': ['{n} autres biens', '{n} other properties'],
    'map.others.one': ['{n} autre bien', '{n} other property'],
    'map.total': ['CA {year} : {amount}', '{year} revenue: {amount}'],
    'map.total.managed': ['CA {year} en gestion seule : {amount}', '{year} revenue, management only: {amount}'],
    'map.missing': ['{n} hôtels sans chiffre', '{n} hotels without a figure'],
    'map.missing.one': ['{n} hôtel sans chiffre', '{n} hotel without a figure'],
    'map.unplaced': ['{n} établissements sans emplacement', '{n} businesses without a location'],
    'map.unplaced.one': ['{n} établissement sans emplacement', '{n} business without a location'],
    'map.close': ['Fermer', 'Close'],
    'map.details': ['Détails', 'Details'],

    'type.hotel': ['Hôtel', 'Hotel'],
    'type.forest': ['Forêt', 'Forest'],
    'type.residential': ['Résidentiel', 'Residential'],
    'type.office': ['Bureaux', 'Offices'],
    'type.land': ['Terrain', 'Land'],
    'status.development': ['En développement', 'In development'],
    'status.closed': ['Fermé', 'Closed'],
    'hotel.managed': ['Gestion seule', 'Management only'],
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
    'profile.page': ['Mon profil', 'My profile'],
    'profile.favourites': ['Entités favorites', 'Favourite entities'],
    'profile.help': ['Sur votre carte, les lieux dont elles détiennent les murs ou le fonds, directement ou non, sont en doré. Cette liste n’est que pour vous et ne change rien d’autre.',
      'On your map, places whose building or business they hold, directly or not, are gold. This list is yours only and changes nothing else.'],
    'profile.choose': ['Ajouter une entité', 'Add an entity'],
    'profile.add': ['Ajouter', 'Add'],
    'profile.remove': ['Retirer', 'Remove'],
    'profile.remove.of': ['Retirer {name}', 'Remove {name}'],
    'profile.none': ['Aucune entité favorite pour le moment.', 'No favourite entity yet.'],
    'list.results': ['{n} résultats', '{n} results'],
    'list.results.one': ['{n} résultat', '{n} result'],
    'list.branch': ['Branche {name}', '{name} branch'],

    'owners.title': ['Tableau des associés', 'Table of shareholders'],
    'owners.name': ['Associé', 'Shareholder'],
    'owners.direct': ['Part directe', 'Direct share'],
    'owners.contribution': ['Contribution', 'Contribution'],
    'owners.total': ['Part totale dans {name}', 'Total share in {name}'],
    'owners.shares': ['Nombre de parts', 'Number of shares'],
    'table.title': ['Tableau des participations', 'Table of holdings'],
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
    'detail.shareholders': ['Associés', 'Shareholders'],
    'detail.holdings': ['Participations directes', 'Direct holdings'],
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

    'admin.page': ['Administration', 'Administration'],
    'users.title': ['Utilisateurs', 'Users'],
    'users.add': ['Inviter une personne', 'Invite someone'],
    'users.role': ['Rôle', 'Role'],
    'users.person': ['Personne', 'Person'],
    'users.person.help': ['La fiche de la personne décide de ce qu’elle voit : sa branche et ses participations. Sans fiche, elle voit seulement le groupe.',
      'The person’s record decides what they see: their branch and their holdings. Without one, they only see the group.'],
    'users.noperson': ['Aucune fiche', 'No record'],
    'users.invite': ['Inviter', 'Invite'],
    'users.resend': ['Envoyer un lien', 'Send a link'],
    'users.deactivate': ['Désactiver', 'Deactivate'],
    'users.reactivate': ['Réactiver', 'Reactivate'],
    'users.you': ['vous', 'you'],
    'users.inactive': ['Désactivé', 'Deactivated'],
    'users.ready': ['Peut se connecter', 'Can sign in'],
    'users.pending': ['Compte à créer', 'No account yet'],
    'users.saved': ['Modification enregistrée pour {email}.', 'Change saved for {email}.'],
    'users.sent': ['Lien envoyé à {email}.', 'Link sent to {email}.'],
    'users.notsent.sender': ['{email} peut se connecter, mais l’e-mail n’est pas parti : l’envoi d’e-mails de Supabase est réservé à votre équipe. Il faut d’abord configurer un expéditeur.',
      '{email} can sign in, but the email was not sent: Supabase’s own sender only writes to your team. Set up an email sender first.'],
    'users.notsent.rate': ['{email} peut se connecter, mais l’e-mail n’est pas parti : trop d’envois. Réessayez plus tard.',
      '{email} can sign in, but the email was not sent: too many were sent. Try again later.'],
    'users.notsent': ['{email} peut se connecter, mais l’e-mail n’est pas parti. Réessayez avec « Envoyer un lien ».',
      '{email} can sign in, but the email was not sent. Try again with “Send a link”.'],
    'users.invitefailed': ['{email} est dans la liste, mais son compte n’a pas pu être créé. Réessayez avec « Envoyer un lien ».',
      '{email} is on the list, but their account could not be created. Try again with “Send a link”.'],
    'users.exists': ['Cette adresse est déjà dans la liste.', 'This address is already on the list.'],
    'role.admin': ['Administrateur : voit et modifie tout', 'Admin: sees and edits everything'],
    'role.family': ['Famille : consulte seulement', 'Family: read only'],
    'role.staff': ['Équipe : pas encore d’accès', 'Staff: no access yet'],

    'hotel.add': ['Ajouter un hôtel', 'Add a hotel'],
    'hotel.name': ['Nom de l’hôtel', 'Hotel name'],
    'hotel.brand': ['Enseigne', 'Brand'],
    'hotel.status': ['Statut', 'Status'],
    'hotel.rooms.label': ['Nombre de chambres', 'Number of rooms'],
    'hotel.stars.label': ['Étoiles', 'Stars'],
    'hotel.newmanager': ['Ou nouveau gestionnaire', 'Or a new manager'],
    'hotel.building': ['Nom du bâtiment', 'Building name'],
    'hotel.building.help': ['Vide : le nom de l’hôtel.', 'Empty: the hotel’s name.'],
    'hotel.address': ['Adresse', 'Address'],
    'hotel.city': ['Ville', 'City'],
    'hotel.country': ['Pays (deux lettres)', 'Country (two letters)'],
    'hotel.position': ['Emplacement (latitude, longitude)', 'Location (latitude, longitude)'],
    'hotel.position.help': ['Touchez la carte, ou collez les coordonnées. Sans emplacement, l’hôtel n’apparaît pas sur la carte.',
      'Tap the map, or paste the coordinates. Without a location, the hotel is not shown on the map.'],
    'hotel.owners.help': ['Les propriétaires des murs et du fonds restent « inconnu ». Tant qu’ils le sont, toute la famille voit cet hôtel.',
      'The owners of the building and the business stay “unknown”. Until they are recorded, the whole family sees this hotel.'],
    'hotel.save': ['Ajouter l’hôtel', 'Add the hotel'],
    'hotel.saved': ['{name} est ajouté.', '{name} has been added.'],
    'hotel.needname': ['Indiquez le nom de l’hôtel.', 'Enter the hotel’s name.'],
    'hotel.badnumber': ['Chambres : un nombre entier positif. Étoiles : de 1 à 5.', 'Rooms: a positive whole number. Stars: 1 to 5.'],
    'hotel.badposition': ['Emplacement non reconnu. Exemple : 43.2951, 5.3740', 'Location not recognised. Example: 43.2951, 5.3740'],
    'hotel.badcountry': ['Pays : deux lettres, par exemple FR ou CH.', 'Country: two letters, for example FR or CH.'],
    'hotel.twomanagers': ['Choisissez un gestionnaire existant ou un nouveau, pas les deux.', 'Choose an existing manager or a new one, not both.'],
    'hotel.exists': ['Un hôtel porte déjà ce nom.', 'A hotel already has this name.'],
    'status.operating': ['En activité', 'Operating'],

    'page.title': ['Fiche', 'Details'],
    'page.open': ['Ouvrir la fiche', 'Open the page'],
    'page.home': ['Retour à l’accueil', 'Back to home'],
    'page.missing': ['Cette fiche n’existe pas ou ne vous est pas accessible.', 'This page does not exist or is not available to you.'],
    'view.table': ['Tableau', 'Table'],
    'view.table.of': ['Tableau de {name}', 'Table of {name}'],
    'page.map': ['Voir sur la carte', 'See on the map'],
    'page.final': ['Au bout de la chaîne', 'At the end of the chain'],
    'page.rest': ['reste : inconnu ou participations croisées', 'rest: unknown or cross-holdings'],
    'page.rest.family': ['reste : inconnu, non visible ou participations croisées', 'rest: unknown, not visible or cross-holdings'],
    'page.direct': ['Propriétaires directs', 'Direct owners'],
    'page.values': ['Valeurs', 'Values'],
    'page.where': ['Emplacement', 'Location'],
    'page.occupants': ['Dans ce bâtiment', 'In this building'],
    'page.assets': ['Biens et fonds détenus, directement ou non', 'Property and businesses held, directly or not'],
    'page.assets.none': ['aucun connu', 'none known'],
    'page.asset': ['Bien', 'Asset'],
    'path.direct': ['Direct', 'Direct'],
    'path.indirect': ['Indirect', 'Indirect'],
    'path.both': ['Direct et indirect', 'Direct and indirect'],
    'path.details': ['Détails', 'Details'],
    'path.title': ['Comment {name} détient ce bien', 'How {name} holds this asset'],
    'path.number': ['Chemin {n}', 'Path {n}'],
    'page.held': ['% détenu', '% held'],
    'page.shareof': ['Sa part', 'Its share'],
    'page.managed': ['Hôtels gérés', 'Hotels managed'],
    'page.managed.by': ['Par {name}', 'By {name}'],
    'page.leases': ['Baux', 'Leases'],
    'page.years': ['Évolution', 'Over the years'],
    'kind.person': ['Personne physique', 'Person'],
    'kind.company': ['Société', 'Company'],
    'tile.margin': ['{pct} du chiffre d’affaires', '{pct} of revenue'],
    'tile.change': ['{pct} par rapport à {year}', '{pct} on {year}'],
    'tile.perroom': ['CA par chambre', 'Revenue per room'],
    'tile.owner.walls': ['Propriétaire des murs', 'Owner of the building'],
    'tile.owner.business': ['Propriétaire du fonds', 'Owner of the business'],
    'owner.building': ['Bâtiment', 'Building'],
    'owner.by': ['Appartient à', 'Owned by'],
    'owner.cross': ['participation croisée', 'cross-holding'],
    'owner.company': ['société', 'company'],
    'tile.rent': ['Loyer annuel', 'Annual rent'],
    'tile.hotels': ['Hôtels détenus', 'Hotels held'],
    'tile.hotels.help': ['murs ou fonds, directement ou non', 'building or business, directly or not'],
    'tile.managed': ['Hôtels gérés', 'Hotels managed'],
    'tile.managed.help': ['directement ou par une société détenue', 'directly or through a company held'],
    'tile.companies': ['Sociétés détenues', 'Companies held'],
    'tile.companies.help': ['directement ou non', 'directly or not'],
    'tile.valueshare': ['Sa part des biens estimés', 'Its share of valued assets'],
    'tile.notcounted': ['{n} biens non comptés, sans valeur ou part connue', '{n} assets not counted, value or share unknown'],
    'tile.notcounted.one': ['{n} bien non compté, sans valeur ou part connue', '{n} asset not counted, value or share unknown'],
    'detail.about': ['Porte sur', 'About'],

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
