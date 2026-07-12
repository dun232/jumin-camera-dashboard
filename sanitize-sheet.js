const fs = require('fs');

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"') {
      if (quoted && next === '"') { value += '"'; i += 1; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(value); value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i += 1;
      row.push(value); rows.push(row); row = []; value = '';
    } else value += char;
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  return rows;
}

function csvCell(value) {
  const text = String(value || '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const rows = parseCSV(fs.readFileSync('sheet.csv', 'utf8'));
const privateLabels = new Set(['Họ và Tên', 'SĐT', 'Ghi Chú']);
const sanitized = rows.map((row) => {
  const label = (row[0] || '').trim();
  if (!privateLabels.has(label)) return row;
  return [row[0], ...row.slice(1).map(() => '')];
});

fs.writeFileSync('sheet-public.csv', sanitized.map(row => row.map(csvCell).join(',')).join('\r\n'), 'utf8');
