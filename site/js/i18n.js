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
    'home.soon': ['Bientôt disponible', 'Coming soon'],
    'home.pins': ['{n} lieux', '{n} places'],
    'home.pins.one': ['{n} lieu', '{n} place'],
    'home.people.count': ['{n} personnes', '{n} people'],
    'home.people.count.one': ['{n} personne', '{n} person'],
    'home.companies.count': ['{n} sociétés', '{n} companies'],
    'home.companies.count.one': ['{n} société', '{n} company'],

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
  var lang = 'fr';
  try { if (localStorage.getItem(STORE) === 'en') lang = 'en'; } catch (e) { /* private browsing */ }
  var listeners = [];

  function t(key, values) {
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

  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (n) { n.textContent = t(n.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-label]').forEach(function (n) { n.setAttribute('aria-label', t(n.getAttribute('data-i18n-label'))); });
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)); });
    var page = document.body.getAttribute('data-page');
    document.title = (page ? t(page) + ' · ' : '') + t('app.name');
    listeners.forEach(function (fn) { fn(); });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-lang]');
    if (!button) return;
    lang = button.getAttribute('data-lang') === 'en' ? 'en' : 'fr';
    try { localStorage.setItem(STORE, lang); } catch (e) { /* the choice lasts for this page only */ }
    apply();
  });

  window.App = { t: t, lang: function () { return lang; }, onLang: function (fn) { listeners.push(fn); } };
  apply();
})();
