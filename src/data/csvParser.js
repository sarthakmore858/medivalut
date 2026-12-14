/**
 * Fast, streaming RFC-4180 CSV parser for browser and Web Worker use.
 * Handles quoted fields, embedded commas, escaped quotes (""), and CRLF/LF endings.
 */

export function parseCSVStream(text, onRecord) {
  if (!text) return [];
  const len = text.length;
  let i = 0;
  // Strip optional UTF-8 BOM
  if (text.charCodeAt(0) === 0xfeff) i = 1;

  let headers = null;
  let row = [];
  let field = '';
  let inQuotes = false;

  const flushRow = () => {
    // Ignore completely empty trailing lines
    if (row.length === 1 && row[0] === '' && headers !== null) {
      row = [];
      return;
    }
    if (headers === null) {
      headers = row.map((h) => h.trim());
    } else {
      onRecord(row, headers);
    }
    row = [];
  };

  while (i < len) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += ch;
        i += 1;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      flushRow();
      if (i + 1 < len && text[i + 1] === '\n') i += 2;
      else i += 1;
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      flushRow();
      i += 1;
    } else {
      field += ch;
      i += 1;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    flushRow();
  }

  return headers || [];
}

export function parseCSVObjects(text, blacklistColumns = null) {
  const items = [];
  parseCSVStream(text, (values, headers) => {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      const col = headers[j];
      if (blacklistColumns && blacklistColumns.has(col)) continue;
      obj[col] = values[j] ?? '';
    }
    items.push(obj);
  });
  return items;
}
