// Public settings. The publishable key only identifies the project: what each person
// may read is decided by the access rules in the database.
// NEVER put a secret key, a password or any real data in this repository.
window.APP_CONFIG = Object.freeze({
  SUPABASE_URL: 'https://uwgwozheiptfkgevhgqe.supabase.co',
  SUPABASE_KEY: 'sb_publishable_Zv1Fs58ckHxlirtJ7zqdwA_xlZvnU0S',
  // The company the table view opens on, by its id in the database (here the invented one).
  MAIN_HOLDING: '20000000-0000-0000-0000-000000000001',
  // {look} becomes light_all or dark_all, following the visitor's setting.
  MAP_TILES: 'https://{s}.basemaps.cartocdn.com/{look}/{z}/{x}/{y}{r}.png?key=cb1_5wo7_1_da31879b2fc60fabce98133a',
  MAP_ATTRIBUTION: '© OpenStreetMap © CARTO'
});
