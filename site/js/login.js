// Login page: email and password, or a sign-in link by email. Accounts are only made by an admin.
(function () {
  'use strict';

  var App = window.App;
  if (App.failed) { App.message('error', 'error.load'); App.show('none'); return; }

  var form = document.getElementById('login-form');
  var email = document.getElementById('email');
  var password = document.getElementById('password');
  var enter = document.getElementById('enter');
  var send = document.getElementById('send');

  // The address typed, or null after saying what is wrong with it.
  function address() {
    var value = email.value.trim().toLowerCase();
    App.message('status');
    App.message('error');
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return value;
    App.message('error', 'login.invalid');
    email.focus();
    return null;
  }

  // Runs one request with both buttons off. Resolves with its error, if any.
  async function attempt(button, busy, idle, request) {
    enter.disabled = send.disabled = true;
    button.textContent = App.t(busy);
    var error;
    try { error = (await request()).error; } catch (e) { error = e; }
    enter.disabled = send.disabled = false;
    button.textContent = App.t(idle);
    return error;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    var who = address();
    if (!who) return;
    if (!password.value) { App.message('error', 'login.nopassword'); password.focus(); return; }
    var error = await attempt(enter, 'login.entering', 'login.enter', function () {
      return App.client.auth.signInWithPassword({ email: who, password: password.value });
    });
    if (!error) { location.replace(App.url('index.html')); return; }
    App.message('error', error.code === 'invalid_credentials' ? 'login.wrong' : App.errorKey(error));
  });

  send.addEventListener('click', async function () {
    var who = address();
    if (!who) return;
    var error = await attempt(send, 'login.sending', 'login.send', function () {
      return App.client.auth.signInWithOtp({ email: who, options: { shouldCreateUser: false, emailRedirectTo: App.url('index.html') } });
    });
    // Same answer for an address that is uninvited or that Supabase will not write to,
    // so the page never reveals who is invited.
    var quiet = error && (/^(otp_disabled|user_not_found|email_address_not_authorized)$/.test(error.code) || /signups not allowed/i.test(error.message || ''));
    if (error && !quiet) App.message('error', App.errorKey(error));
    else App.message('status', 'login.sent', { email: who });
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
