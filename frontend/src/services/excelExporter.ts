import {
  buildCsvRowsForRecords,
  minorUnitsToExactDecimalString,
  sanitizeSpreadsheetText,
  type AuditExportRecord,
} from '../domain/exportFormatter';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    crc = (CRC32_TABLE[(crc ^ b) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function stripInvalidXmlChars(raw: string): string {
  let cleaned = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code !== 0xfffe && code !== 0xffff)
    ) {
      cleaned += raw[i] ?? '';
    }
  }
  return cleaned;
}

function escapeXml(raw: string): string {
  return stripInvalidXmlChars(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(zeroIdx: number): string {
  let n = zeroIdx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

type CellSpec = { value: string | number | null; untrusted: boolean; numeric?: boolean };

function buildWorksheetXml(headers: string[], rows: CellSpec[][]): string {
  const rowXmls: string[] = [];

  const headerCells = headers
    .map(
      (h, cIdx) =>
        `<c r="${colLetter(cIdx)}1" t="inlineStr"><is><t>${escapeXml(h)}</t></is></c>`,
    )
    .join('');
  rowXmls.push(`<row r="1">${headerCells}</row>`);

  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 2;
    const cellXmls: string[] = [];
    row.forEach((cell, cIdx) => {
      if (cell.value === null || cell.value === '') return;
      const ref = `${colLetter(cIdx)}${rowNum}`;
      if (cell.numeric) {
        const numStr = String(cell.value).trim();
        if (/^-?\d+(?:\.\d+)?$/.test(numStr)) {
          cellXmls.push(`<c r="${ref}" t="n"><v>${numStr}</v></c>`);
          return;
        }
      }
      const rawText = String(cell.value);
      const safe = cell.untrusted ? sanitizeSpreadsheetText(rawText) : rawText;
      cellXmls.push(`<c r="${ref}" t="inlineStr"><is><t>${escapeXml(safe)}</t></is></c>`);
    });
    rowXmls.push(`<row r="${rowNum}">${cellXmls.join('')}</row>`);
  });

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${rowXmls.join('')}</sheetData>` +
    '</worksheet>'
  );
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function writeUint16LE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val & 0xff;
  buf[offset + 1] = (val >>> 8) & 0xff;
}

function writeUint32LE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = val & 0xff;
  buf[offset + 1] = (val >>> 8) & 0xff;
  buf[offset + 2] = (val >>> 16) & 0xff;
  buf[offset + 3] = (val >>> 24) & 0xff;
}

/**
 * Assemble a deterministic Stored (method 0) ZIP container compliant with OOXML (.xlsx)
 * with zero third-party npm dependencies.
 */
function buildStoredZip(entries: ZipEntry[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const sum = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    writeUint32LE(localHeader, 0, 0x04034b50);
    writeUint16LE(localHeader, 4, 20);
    writeUint16LE(localHeader, 6, 0x0800); // UTF-8
    writeUint16LE(localHeader, 8, 0); // STORE
    writeUint16LE(localHeader, 10, 0);
    writeUint16LE(localHeader, 12, 0);
    writeUint32LE(localHeader, 14, sum);
    writeUint32LE(localHeader, 18, data.length);
    writeUint32LE(localHeader, 22, data.length);
    writeUint16LE(localHeader, 26, nameBytes.length);
    writeUint16LE(localHeader, 28, 0);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const central = new Uint8Array(46 + nameBytes.length);
    writeUint32LE(central, 0, 0x02014b50);
    writeUint16LE(central, 4, 20);
    writeUint16LE(central, 6, 20);
    writeUint16LE(central, 8, 0x0800);
    writeUint16LE(central, 10, 0);
    writeUint16LE(central, 12, 0);
    writeUint16LE(central, 14, 0);
    writeUint32LE(central, 16, sum);
    writeUint32LE(central, 20, data.length);
    writeUint32LE(central, 24, data.length);
    writeUint16LE(central, 28, nameBytes.length);
    writeUint16LE(central, 30, 0);
    writeUint16LE(central, 32, 0);
    writeUint16LE(central, 34, 0);
    writeUint16LE(central, 36, 0);
    writeUint32LE(central, 38, 0);
    writeUint32LE(central, 42, offset);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  writeUint32LE(eocd, 0, 0x06054b50);
  writeUint16LE(eocd, 4, 0);
  writeUint16LE(eocd, 6, 0);
  writeUint16LE(eocd, 8, entries.length);
  writeUint16LE(eocd, 10, entries.length);
  writeUint32LE(eocd, 12, centralSize);
  writeUint32LE(eocd, 16, offset);
  writeUint16LE(eocd, 20, 0);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function exportAuditToXlsxBytes(records: AuditExportRecord[]): Uint8Array {
  const enc = new TextEncoder();
  const { headers: summaryHeaders, rows: summaryRows } = buildCsvRowsForRecords(records);

  const itemHeaders = [
    'Document File',
    'Item #',
    'Description',
    'Quantity',
    'Unit Price',
    'Line Total',
    'Currency',
  ];
  const itemRows: CellSpec[][] = [];
  for (const r of records) {
    const ccy = r.extracted.currency;
    r.extracted.lineItems.forEach((item, idx) => {
      itemRows.push([
        { value: r.documentName, untrusted: true },
        { value: idx + 1, untrusted: false, numeric: true },
        { value: item.description, untrusted: true },
        { value: item.quantity, untrusted: false, numeric: true },
        {
          value: minorUnitsToExactDecimalString(item.unitPriceMinorUnits, ccy),
          untrusted: false,
          numeric: item.unitPriceMinorUnits !== null,
        },
        {
          value: minorUnitsToExactDecimalString(item.totalMinorUnits, ccy),
          untrusted: false,
          numeric: item.totalMinorUnits !== null,
        },
        { value: ccy, untrusted: false },
      ]);
    });
  }

  const sheet1 = buildWorksheetXml(summaryHeaders, summaryRows);
  const sheet2 = buildWorksheetXml(itemHeaders, itemRows);

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    '<sheet name="Audit Summary" sheetId="1" r:id="rId1"/>' +
    '<sheet name="Line Items" sheetId="2" r:id="rId2"/>' +
    '</sheets>' +
    '</workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
    '</Relationships>';

  return buildStoredZip([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rootRels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRels) },
    { name: 'xl/worksheets/sheet1.xml', data: enc.encode(sheet1) },
    { name: 'xl/worksheets/sheet2.xml', data: enc.encode(sheet2) },
  ]);
}

export function triggerBrowserDownload(
  filename: string,
  payload: BlobPart,
  mimeType: string,
): void {
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
