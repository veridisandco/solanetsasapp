// Supabase client and sign-in helpers shared by every page.
// These checks only decide what a page shows: the database refuses the data itself.
(function () {
  'use strict';

  var App = window.App;
  var cfg = window.APP_CONFIG;

  // Shows the blocks whose data-state lists "name" and hides the others.
  App.show = function (name) {
    document.querySelectorAll('[data-state]').forEach(function (node) {
      node.hidden = node.getAttribute('data-state').split(' ').indexOf(name) === -1;
    });
    document.body.setAttribute('aria-busy', String(name === 'loading'));
  };

  // A message that follows the language switch.
  App.message = function (id, key, values) {
    var node = document.getElementById(id);
    node._say = key ? function () { node.textContent = App.t(key, values); } : null;
    node.textContent = '';
    if (node._say) node._say();
  };
  App.onLang(function () {
    document.querySelectorAll('.message').forEach(function (n) { if (n._say) n._say(); });
  });

  if (!window.supabase || !window.supabase.createClient) {
    App.failed = true;
    return;
  }

  // Pages work at any address: links are built from where this script lives.
  var root = new URL('../', document.currentScript.src);
  App.url = function (path) { return new URL(path, root).href; };

  // Read a failed link's error code before the client clears the address bar.
  // Only known codes are used; text from the address is never displayed.
  var hash = new URLSearchParams(location.hash.slice(1));
  var query = new URLSearchParams(location.search);
  App.linkError = hash.get('error_code') || hash.get('error') || query.get('error') || null;

  App.client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, {
    // "implicit" lets an emailed link work in another browser than the one that asked for it.
    auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true }
  });

  App.errorKey = function (error) {
    var text = [error && error.code, error && error.message, typeof error === 'string' ? error : ''].join(' ');
    if (/failed to fetch|networkerror|load failed/i.test(text)) return 'error.network';
    if (/rate.?limit|too many/i.test(text) || (error && error.status === 429)) return 'error.rate';
    if (/session_ended/.test(text)) return 'error.session';
    if (/otp|expired|access_denied/i.test(text)) return 'error.link';
    return 'error.generic';
  };

  function isSessionProblem(error) {
    return error.status === 401 || /PGRST30[1-3]|jwt|refresh.token|session_not_found/i.test((error.code || '') + ' ' + (error.message || ''));
  }

  var leaving = false;
  function toLogin(code) {
    if (leaving) return;
    leaving = true;
    location.replace(App.url('login.html') + (code ? '?error=' + encodeURIComponent(code) : ''));
  }

  App.signOut = async function () {
    try { await App.client.auth.signOut({ scope: 'local' }); } catch (e) { /* the local session is cleared anyway */ }
    toLogin();
  };
  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-action="sign-out"]')) App.signOut();
  });

  document.addEventListener('change', function (event) {
    var id = event.target.getAttribute('data-shows');
    if (id) document.getElementById(id).type = event.target.checked ? 'text' : 'password';
  });

  // Runs at the top of every private page. Resolves with { id, role, name, email } or null
  // when the visitor was sent to the login page or shown the "denied" or "error" block.
  App.guard = async function () {
    App.show('loading');
    try {
      var got = await App.client.auth.getSession();
      if (got.error) throw got.error;
      var session = got.data.session;
      if (!session) { toLogin(App.linkError); return null; }

      App.client.auth.onAuthStateChange(function (event) { if (event === 'SIGNED_OUT') toLogin(); });

      // Empty for anyone unlisted, inactive or without a V1 role.
      var me = await App.client.from('users')
        .select('id, role, person:entities(first_name, name)')
        .eq('auth_user_id', session.user.id).maybeSingle();
      if (me.error) throw Object.assign(new Error(me.error.message), { code: me.error.code, status: me.status });

      if (!me.data) {
        document.querySelectorAll('[data-slot="email"]').forEach(function (n) { n.textContent = session.user.email || ''; });
        App.show('denied');
        return null;
      }
      var person = me.data.person;
      return { id: me.data.id, role: me.data.role, email: session.user.email, name: (person && (person.first_name || person.name)) || (session.user.email || '').split('@')[0] };
    } catch (error) {
      if (isSessionProblem(error)) {
        try { await App.client.auth.signOut({ scope: 'local' }); } catch (e) { /* ignore */ }
        toLogin('session_ended');
        return null;
      }
      App.message('page-error', App.errorKey(error));
      App.show('error');
      return null;
    }
  };

  // Every row of a query, past the server's limit of 1000 a time.
  // "query" builds a fresh, ordered query on each call.
  App.all = async function (query) {
    var rows = [];
    for (;;) {
      var result = await query().range(rows.length, rows.length + 999);
      if (result.error) throw result.error;
      rows = rows.concat(result.data);
      if (result.data.length < 1000) return rows;
    }
  };
})();
