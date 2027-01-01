// A small Excel file writer: no library, nothing is sent anywhere. A book is a list of sheets; a sheet is { name, cells, widths, heights, merges, print, wide }.
// A cell is { v: value, f: formula without "=", s: style name }. Text is always written as text, so nothing somebody typed can run as a formula.
const clean = t => String(t).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const FILLS = ['FF1A3A5C', 'FF2E75B6', 'FFD6E4F0', 'FFFFF9C4', 'FFD5F5E3', 'FF5B4FCF', 'FFB9560B', 'FF1E7E45', 'FF17618A', 'FFFBE3DE'];
const MONEY = 164, INT = 3, PCT = 165, DAY = 166;
// name: [fill number (0 = none), bold, white, border, number format, alignment]
const STYLES = { plain: [0], title: [1, 1, 1], pos: [2, 1, 1], head: [3, 1, 0, 1, 0, 'center'], bill: [3, 1, 0, 1, MONEY], type: [4, 0, 0, 1, INT], typemoney: [4, 0, 0, 1, MONEY], money: [0, 0, 0, 1, MONEY], count: [0, 0, 0, 1, INT], total: [5, 1, 0, 1, MONEY], totalcount: [5, 1, 0, 1, INT],
  label: [0, 1, 0, 1], words: [0, 0, 0, 1], buys: [6, 1, 1], std: [7, 1, 1], req: [8, 1, 1], band: [9, 1, 1], day: [0, 0, 0, 1, DAY, 'left'], percent: [0, 0, 0, 1, PCT], totalpercent: [5, 1, 0, 1, PCT], totalword: [5, 1, 0, 1], note: [4, 0, 0, 1, 0, 'wrap'], warn: [10, 1, 0, 1], bold: [0, 1] };
const names = Object.keys(STYLES);
const styles = () => `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="${MONEY}" formatCode="&quot;$&quot;#,##0.00;-&quot;$&quot;#,##0.00"/><numFmt numFmtId="${PCT}" formatCode="0.0%"/><numFmt numFmtId="${DAY}" formatCode="ddd, mmm d, yyyy"/></numFmts>
<fonts count="4">${[[0, 0], [1, 0], [0, 1], [1, 1]].map(([b, w]) => `<font>${b ? '<b/>' : ''}<sz val="11"/><color rgb="${w ? 'FFFFFFFF' : 'FF14202B'}"/><name val="Calibri"/></font>`).join('')}</fonts>
<fills count="${FILLS.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILLS.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/></patternFill></fill>`).join('')}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(e => `<${e} style="thin"><color rgb="FFB9C4CF"/></${e}>`).join('')}<diagonal/></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${names.length}">${names.map(n => { const [fill, bold = 0, white = 0, edge = 0, format = 0, align] = STYLES[n]; return `<xf numFmtId="${format}" fontId="${bold + white * 2}" fillId="${fill ? fill + 1 : 0}" borderId="${edge}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align ? `<alignment ${align === 'wrap' ? 'wrapText="1" vertical="top"' : `horizontal="${align}"`}/>` : ''}</xf>`; }).join('')}</cellXfs></styleSheet>`;

const column = ref => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), row = ref => Number(ref.replace(/\D/g, ''));
const cell = (ref, { v, f, s = 'plain' }) => {
  const st = names.indexOf(s), at = `r="${ref}" s="${st}"`; if (st < 0) throw new Error(`No style ${s}`);
  if (f) return `<c ${at}><f>${clean(f)}</f>${Number.isFinite(v) ? `<v>${v}</v>` : ''}</c>`;
  if (v === undefined || v === null || v === '') return `<c ${at}/>`;
  return typeof v === 'number' ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${clean(v)}</t></is></c>`;
};
const sheet = (x, first) => {
  const rows = new Map(); Object.entries(x.cells).forEach(([ref, c]) => { const n = row(ref); if (!rows.has(n)) rows.set(n, []); rows.get(n).push([column(ref), cell(ref, c)]); });
  return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"${first ? ' tabSelected="1"' : ''} workbookViewId="0"/></sheetViews><cols>${x.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${[...rows].sort((a, b) => a[0] - b[0]).map(([n, cells]) => `<row r="${n}"${x.heights?.[n] ? ` ht="${x.heights[n]}" customHeight="1"` : ''}>${cells.sort((a, b) => a[0] - b[0]).map(c => c[1]).join('')}</row>`).join('')}</sheetData>${x.merges?.length ? `<mergeCells count="${x.merges.length}">${x.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.35" right="0.35" top="0.35" bottom="0.35" header="0.2" footer="0.2"/><pageSetup orientation="${x.wide ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="1"/></worksheet>`;
};

// A zip file with the parts as they are (not squeezed)
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const bytes = (...list) => { const d = new DataView(new ArrayBuffer(list.reduce((n, [, size]) => n + size, 0))); let at = 0; list.forEach(([v, size]) => { size === 2 ? d.setUint16(at, v, true) : d.setUint32(at, v, true); at += size; }); return new Uint8Array(d.buffer); };
  const text = new TextEncoder(), out = [], index = []; let at = 0, size = 0;
  files.forEach(([name, body]) => {
    const n = text.encode(name), b = text.encode(body), same = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc(b), 4], [b.length, 4], [b.length, 4], [n.length, 2], [0, 2]], head = bytes([0x04034b50, 4], ...same);
    index.push(bytes([0x02014b50, 4], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n); size += 46 + n.length; out.push(head, n, b); at += head.length + n.length + b.length;
  });
  return [...out, ...index, bytes([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])];
}
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
export const XLSX = `${TYPE}.sheet`;
export function workbook(sheets) {
  const print = sheets.map((s, i) => (s.print ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${clean(s.name)}'!${s.print.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '')).join('');
  return new Blob(zip([
    ['[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${clean(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${print ? `<definedNames>${print}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles()], ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s, !i)])
  ].map(([n, x]) => [n, XML + x])), { type: XLSX });
}
