const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('password');
const togglePassword = document.getElementById('togglePassword');

if (togglePassword) {
  togglePassword.addEventListener('click', () => {
    if (passwordInput.type === 'password') {
      passwordInput.type = 'text';
      togglePassword.textContent = '🙈';
    } else {
      passwordInput.type = 'password';
      togglePassword.textContent = '👁️';
    }
  });
}

if (loginForm) {
  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    window.location.href = 'dashboard.html';
  });
}

function parseCSV(csvText) {
  const rows = [];
  let current = '';
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(current);
      current = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i += 1;
      }
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += char;
    }
  }
  if (current !== '' || row.length > 0) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}

function normalizeText(value) {
  return value ? value.trim().replace(/\s+/g, ' ') : '';
}

function buildScheduleEntries(rows) {
  const sections = [];
  let month = '';
  let dateRow = null;
  let stepRows = {};
  let collecting = false;
  for (let i = 0; i < rows.length; i++) {
    const first = normalizeText(rows[i][0]);
    if (first.startsWith('Tháng')) {
      month = first;
      dateRow = rows[i + 1] || null;
      stepRows = {};
      collecting = false;
      continue;
    }
    if (!month) continue;
    if (first === 'Họ và Tên') {
      stepRows.name = rows[i];
      stepRows.phone = rows[i + 1] || [];
      stepRows.time = rows[i + 2] || [];
      stepRows.price = rows[i + 3] || [];
      stepRows.status = rows[i + 4] || [];
      stepRows.note = rows[i + 5] || [];
      collecting = true;
      sections.push({ month, dateRow, ...stepRows });
      continue;
    }
  }

  const entries = [];
  sections.forEach(section => {
    const { month, dateRow, name, phone, time, price, status, note } = section;
    const columnCount = Math.max(
      name.length,
      phone.length,
      time.length,
      price.length,
      status.length,
      note.length,
      dateRow ? dateRow.length : 0
    );
    for (let col = 1; col < columnCount; col++) {
      const rawName = normalizeText(name[col]);
      const timeValue = normalizeText(time[col]);
      const priceValue = normalizeText(price[col]);
      if (!rawName && !timeValue && !priceValue) continue;
      const entry = {
        month,
        date: dateRow && normalizeText(dateRow[col]) ? normalizeText(dateRow[col]) : '',
        name: rawName || 'Chưa có thông tin',
        phone: normalizeText(phone[col]),
        time: timeValue,
        price: priceValue,
        status: normalizeText(status[col]),
        note: normalizeText(note[col])
      };
      entries.push(entry);
    }
  });
  return entries;
}

function renderSchedule(entries) {
  const tableBody = document.querySelector('#scheduleTable tbody');
  if (!tableBody) return;
  if (!entries.length) {
    tableBody.innerHTML = '<tr><td colspan="7">Không có dữ liệu lịch thuê.</td></tr>';
    return;
  }
  const escapeHTML = (text) =>
    text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  tableBody.innerHTML = entries
  // sort by nearest date first (entries without parseable date go to the end)
  entries.sort((a, b) => (a.dateDiff || Number.MAX_SAFE_INTEGER) - (b.dateDiff || Number.MAX_SAFE_INTEGER));
    .map(entry => `
      <tr>
        <td>${entry.month}</td>
        <td>${entry.date}</td>
        <td>${escapeHTML(entry.name)}${entry.phone ? `<br/><small>${escapeHTML(entry.phone)}</small>` : ''}</td>
        <td>${escapeHTML(entry.time)}</td>
        <td>${escapeHTML(entry.price)}</td>
        <td>${escapeHTML(entry.status)}</td>
        <td>${escapeHTML(entry.note)}</td>
      </tr>`
    )
        <td>${entry.dateObj ? entry.dateObj.toLocaleDateString('vi-VN') : entry.date}</td>
}

function loadSheetData() {
  const scheduleTable = document.getElementById('scheduleTable');
  if (!scheduleTable) return;
  fetch('sheet.csv')
    .then(response => response.text())
    .then(csvText => {
      const rows = parseCSV(csvText);
      const entries = buildScheduleEntries(rows);
      renderSchedule(entries);
      // update revenue total based on price column only
      try {
        const total = entries.reduce((sum, e) => {
          const s = (e.price || '').toString();
          const digits = s.replace(/[^0-9]/g, '');
          const val = digits ? parseInt(digits, 10) : 0;
          return sum + val;
        }, 0);
        const formatVND = (num) => {
          return '₫ ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        };
        const revEl = document.getElementById('revenueTotal');
        if (revEl) revEl.textContent = formatVND(total);
      } catch (err) {
        console.error('Error computing revenue:', err);
      }
    })
    .catch(() => {
      const tableBody = document.querySelector('#scheduleTable tbody');
      if (tableBody) {
        tableBody.innerHTML = '<tr><td colspan="7">Không thể đọc dữ liệu từ sheet.csv.</td></tr>';
      }
    });
}

window.addEventListener('DOMContentLoaded', loadSheetData);
