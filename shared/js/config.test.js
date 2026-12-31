// The TEST database's settings (backstock-test, shared with Backstock Manager's test app). Takes the place of js/config.js in the test copy of the app.
// The address and the "publishable" key are meant to be public: signing in and the database's own rules protect the data.
// NEVER put a secret key, service_role key or password here.
window.OPS_CONFIG = {
  practice: false, env: 'test',   // test: shows the orange TEST bar
  supabaseUrl: 'https://ossjzhvjtvgoyxumkglr.supabase.co',
  publishableKey: 'sb_publishable_DZytfo8H0LXbo2YksWk2Yw_0sGjqllC',
  forms: [
    { base: 'forms/', page: 'forms.html' },
    { base: '/backstock/sheets/', page: 'sheets.html', only: ['log'], locked: true }
  ]
};
