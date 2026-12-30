// Choosing a password: from the one-time link an admin passes on (mot-de-passe.html),
// or for oneself on "Mon profil".
(function () {
  'use strict';

  var App = window.App;
  var form = document.getElementById('password-form');
  var fromLink = form.hasAttribute('data-from-link');
  if (App.failed) { if (fromLink) { App.message('password-error', 'error.load'); App.show('none'); } return; }

  var input = document.getElementById('new-password');
  var save = form.querySelector('[type="submit"]');
  // After the #, so it is never sent to the web server. Previews of the link in a
  // messaging app cannot use it up either: only the Save button does.
  var link = new URLSearchParams(location.hash.slice(1));
  var token = fromLink && link.get('token');

  async function store() {
    if (token) {
      var opened = await App.client.auth.verifyOtp({ type: 'recovery', token_hash: token });
      if (opened.error) return opened.error;
      // Used up. The person is signed in now, so a refused password can be tried again.
      token = null;
      history.replaceState(null, '', location.pathname);
    }
    var saved = await App.client.auth.updateUser({ password: input.value });
    return saved.error && saved.error.code !== 'same_password' ? saved.error : null;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    App.message('password-status');
    App.message('password-error');
    if (input.value.length < 10) { App.message('password-error', 'password.rule'); input.focus(); return; }
    save.disabled = true;
    var error;
    try { error = await store(); } catch (e) { error = e; }
    save.disabled = false;
    if (error) {
      App.message('password-error', { weak_password: 'password.weak', reauthentication_needed: 'password.again' }[error.code] || App.errorKey(error));
      return;
    }
    if (fromLink) { location.replace(App.url('index.html')); return; }
    input.value = '';
    App.message('password-status', 'password.saved');
  });

  if (!fromLink) return;
  document.getElementById('own-email').value = link.get('email') || '';
  if (!token) App.message('password-error', 'error.link');
  App.show(token ? 'ready' : 'none');
})();
