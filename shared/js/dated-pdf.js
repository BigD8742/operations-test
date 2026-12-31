// Copies a one-page PDF made by tools/build-forms.sh, one page per day, and writes the date and an X for the weekday on each. iPhones print this one.
// Nothing in the form itself is changed: new pages that all use the same drawing are added at the end of the file, the way PDF allows.
// spots: see data-dated in forms/forms.html
export function datedPdf(bytes, spots, days) {
  const text = new TextDecoder('latin1').decode(bytes), [m, d, y, line, ...rest] = spots, boxes = rest.slice(0, 7), mid = rest[7];
  const object = n => { const a = text.lastIndexOf(`\n${n} 0 obj`), b = text.indexOf('endobj', a); if (a < 0) throw new Error('The form could not be read.'); return text.slice(text.indexOf('<<', a), b).trim(); };
  const find = (re, where = text) => { const x = re.exec(where)?.[1]; if (!x) throw new Error('The form could not be read.'); return x; };
  const end = text.slice(text.lastIndexOf('trailer')), size = Number(find(/\/Size (\d+)/, end)), root = find(/\/Root (\d+) 0 R/, end), before = find(/startxref\s+(\d+)/, end);
  const catalog = object(root), pages = find(/\/Pages (\d+) 0 R/, catalog), page = object(find(/\/Kids \[(\d+) 0 R\]/, object(pages))), drawing = find(/\/Contents (\d+) 0 R/, page);
  let out = '', at = bytes.length, next = size; const places = [];
  const put = (n, body) => { places.push([n, at + out.length + 1]); out += `\n${n} 0 obj\n${body}\nendobj\n`; return n; }, stream = s => `<</Length ${s.length}>>\nstream\n${s}\nendstream`;
  const font = put(next++, '<</Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding>>'), first = put(next++, stream('q'));
  const type = (word, x) => `BT /Fdate 10 Tf ${(x - String(word).length * 2.78).toFixed(2)} ${line} Td (${word}) Tj ET\n`;   // every digit is 5.56 wide at this size
  const kids = days.map(day => {
    const [yy, mm, dd] = day.split('-').map(Number), x = boxes[(new Date(yy, mm - 1, dd, 12).getDay() + 6) % 7];
    const ink = put(next++, stream(`Q q 0 g 0 G 1.5 w\n${type(mm, m)}${type(dd, d)}${type(yy, y)}${x - 3.6} ${mid - 3.6} m ${x + 3.6} ${mid + 3.6} l ${x - 3.6} ${mid + 3.6} m ${x + 3.6} ${mid - 3.6} l S Q`));
    return put(next++, page.replace(/\/StructParents \d+/, '').replace('/Font <<', `/Font <</Fdate ${font} 0 R `).replace(/\/Contents \d+ 0 R/, `/Contents [${first} 0 R ${drawing} 0 R ${ink} 0 R]`));
  });
  put(pages, `<</Type /Pages /Count ${kids.length} /Kids [${kids.map(k => `${k} 0 R`).join(' ')}]>>`);
  put(root, `<</Type /Catalog /Pages ${pages} 0 R /Lang (en)>>`);
  const table = at + out.length;
  out += `xref\n${places.map(([n, p]) => `${n} 1\n${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${next} /Root ${root} 0 R /Prev ${before}>>\nstartxref\n${table}\n%%EOF\n`;
  const all = new Uint8Array(at + out.length); all.set(bytes); all.set(new TextEncoder().encode(out), at); return all;
}
