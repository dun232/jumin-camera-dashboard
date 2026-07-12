const SPREADSHEET_ID = '1e3_LQn2tlZKm1XXkgCaY_vrZJ7KJnll-1som0dEAlcU';
const SYNC_SHEET = 'Đồng bộ Website';
const FIREBASE_API_KEY = 'AIzaSyDVPufaKynEALQbROqEak-v4U4nBr744w8';
const ALLOWED_EMAILS = ['thangvn6@jumin.local'];
const HEADERS = ['ID', 'Ngày bắt đầu', 'Ngày kết thúc', 'Giờ nhận', 'Giờ trả', 'Khách hàng', 'Số điện thoại', 'Giá thuê', 'Trạng thái', 'Ghi chú', 'Mạng xã hội liên hệ', 'Cập nhật lúc'];

function doGet(event) {
  const callback = String((event.parameter && event.parameter.callback) || 'callback').replace(/[^a-zA-Z0-9_.$]/g, '');
  let result;
  try {
    const email = verifyFirebaseToken_(event.parameter.idToken);
    if (!ALLOWED_EMAILS.includes(email)) result = { ok: false, error: 'Không có quyền truy cập' };
    else result = { ok: true, entries: readEntries_() };
  } catch (error) {
    result = { ok: false, error: error.message };
  }
  return ContentService.createTextOutput(`${callback}(${JSON.stringify(result)});`)
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function doPost(event) {
  try {
    const body = JSON.parse(event.postData.contents || '{}');
    const email = verifyFirebaseToken_(body.idToken);
    if (!ALLOWED_EMAILS.includes(email)) return json_({ ok: false, error: 'Không có quyền truy cập' });
    if (body.action === 'read') return json_({ ok: true, entries: readEntries_() });
    if (body.action === 'write') {
      writeEntries_(Array.isArray(body.entries) ? body.entries : []);
      return json_({ ok: true, updatedAt: new Date().toISOString() });
    }
    return json_({ ok: false, error: 'Thao tác không hợp lệ' });
  } catch (error) {
    return json_({ ok: false, error: error.message });
  }
}

function verifyFirebaseToken_(idToken) {
  if (!idToken) throw new Error('Thiếu phiên đăng nhập');
  const response = UrlFetchApp.fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken }), muteHttpExceptions: true
  });
  const result = JSON.parse(response.getContentText() || '{}');
  const email = result.users && result.users[0] && result.users[0].email;
  if (!email) throw new Error('Phiên đăng nhập không hợp lệ');
  return email.toLowerCase();
}

function readEntries_() {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SYNC_SHEET);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getDisplayValues().filter(row => row[0]).map(row => ({
    id: row[0], startDate: row[1], endDate: row[2], rentalStartTime: row[3], rentalEndTime: row[4],
    name: row[5], phone: row[6], price: row[7], status: row[8], note: row[9], socialContact: row[10], updatedAt: row[11]
  }));
}

function writeEntries_(entries) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SYNC_SHEET);
    const rows = entries.map(entry => [
      entry.id || Utilities.getUuid(), entry.startDate || '', entry.endDate || '', entry.rentalStartTime || '',
      entry.rentalEndTime || '', entry.name || '', entry.phone || '', entry.price || '', entry.status || '',
      entry.note || '', entry.socialContact || '', new Date().toISOString()
    ]);
    const oldRows = Math.max(sheet.getLastRow() - 1, 0);
    if (oldRows) sheet.getRange(2, 1, oldRows, HEADERS.length).clearContent();
    if (rows.length) sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
  } finally {
    lock.releaseLock();
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
