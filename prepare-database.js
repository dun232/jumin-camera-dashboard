const fs = require('fs');

const sheetCsv = fs.readFileSync('sheet.csv', 'utf8');
fs.writeFileSync('database-seed.json', JSON.stringify({ sheetCsv }), 'utf8');
