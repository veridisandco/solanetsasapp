// Login page: a sign-in link by email, for invited addresses only.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('error', 'error.load'); App.show('none'); return; }

  var form = document.getElementById('login-form');
  var email = document.getElementById('email');
  var send = document.getElementById('send');

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    var address = email.value.trim().toLowerCase();
    App.message('status');
    App.message('error');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      App.message('error', 'login.invalid');
      email.focus();
      return;
    }
    send.disabled = true;
    send.textContent = App.t('login.sending');
    var result;
    try {
      result = await App.client.auth.signInWithOtp({
        email: address,
        options: { shouldCreateUser: false, emailRedirectTo: App.url('index.html') }
      });
    } catch (error) { result = { error: error }; }
    send.disabled = false;
    send.textContent = App.t('login.send');

    var error = result.error;
    // Same answer for an uninvited address, so the page never reveals who is invited.
    var uninvited = error && (error.code === 'otp_disabled' || error.code === 'user_not_found' || /signups not allowed/i.test(error.message || ''));
    if (error && !uninvited) App.message('error', App.errorKey(error));
    else App.message('status', 'login.sent', { email: address });
  });

  (async function () {
    if (App.linkError) App.message('error', App.errorKey(App.linkError));
    try {
      var got = await App.client.auth.getSession();
      if (got.data.session) { location.replace(App.url('index.html')); return; }
    } catch (e) { /* show the form */ }
    App.show('ready');
  })();
})();
