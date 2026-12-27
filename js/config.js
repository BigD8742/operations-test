// Where the printable forms come from. Each place has one original page and a PDF per form.
// The inventory log belongs to Backstock Manager, whose photo reader expects that exact page: always show its own file, never a copy.
window.OPS_CONFIG = {
  practice: true,   // shows the practice bar and the parts that only work with made-up numbers so far. Only the test address may be online with this on; the real app must have it false.
  forms: [
    { base: 'forms/', page: 'forms.html' },
    { base: '/backstock/sheets/', page: 'sheets.html', only: ['log'], locked: true }
  ]
};
