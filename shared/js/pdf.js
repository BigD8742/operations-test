// A small writer for one-page PDF files: text and lines on a Letter page, in Helvetica, which every PDF reader has. No outside library.
// Everything is measured from the top left, in points (72 to an inch).
const W = 612, H = 792;
const WIDE = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
// Only letters the built-in font has; anything else becomes a question mark
const plain = t => String(t ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').replace(/[^\x20-\x7e\xa1-\xff]/g, '?');
export const widthOf = (t, size) => [...plain(t)].reduce((n, c) => n + (WIDE[c.charCodeAt(0) - 32] ?? 600), 0) * size / 1000;
const fit = (t, size, room) => { t = plain(t); if (!room || widthOf(t, size) <= room) return t; while (t && widthOf(`${t}...`, size) > room) t = t.slice(0, -1); return `${t.trimEnd()}...`; };
const n = x => Number(x.toFixed(2));

export function page(title) {
  const ops = [];
  const put = {
    // right: x is where the text ends. room: cut off with ... when it is longer
    text(x, y, t, { size = 10, bold = false, right = false, gray = 0, room = 0 } = {}) {
      const s = fit(t, bold ? size * 1.07 : size, room), from = right ? x - widthOf(s, size) * (bold && /[a-z]/i.test(s) ? 1.055 : 1) : x;      // bold letters are a little wider; bold digits are not
      ops.push(`BT ${gray} g /${bold ? 'B' : 'R'} ${size} Tf ${n(from)} ${n(H - y)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`);
    },
    line(x1, y, x2, { thick = .5, gray = 0 } = {}) { ops.push(`${gray} G ${thick} w ${n(x1)} ${n(H - y)} m ${n(x2)} ${n(H - y)} l S`); },
    box(x, y, w, h, { gray = .93 } = {}) { ops.push(`${gray} g ${n(x)} ${n(H - y - h)} ${n(w)} ${n(h)} re f`); },
    blob() {
      const body = ops.join('\n'), esc = s => plain(s).replace(/[\\()]/g, '\\$&'), objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>`,
        ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`),
        `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, `<< /Title (${esc(title)}) /Producer (SE Operations) >>`];
      let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at = objects.map((o, i) => { const here = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return here; }), xref = out.length;
      out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(a => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      return new Blob([Uint8Array.from(out, c => c.charCodeAt(0))], { type: 'application/pdf' });      // every letter is one byte
    }
  };
  return put;
}
