var SPREADSHEET_ID = '1e3_LQn2tlZKm1XXkgCaY_vrZJ7KJnll-1som0dEAlcU';
var SYNC_SHEET = 'Đồng bộ Website';
var FIREBASE_API_KEY = 'AIzaSyDVPufaKynEALQbROqEak-v4U4nBr744w8';

var ALLOWED_EMAILS = [
  'thangvn6@jumin.local',
  'apeach232@gmail.com',
  'juminchaocau@gmail.com'
];

var HEADERS = [
  'ID', 'Ngày bắt đầu', 'Ngày kết thúc', 'Giờ nhận', 'Giờ trả',
  'Khách hàng', 'Thiết bị', 'Số điện thoại', 'Giá thuê', 'Trạng thái', 'Ghi chú',
  'Mạng xã hội liên hệ', 'Cập nhật lúc'
];

function doGet(event) {
  var parameters = event && event.parameter ? event.parameter : {};
  var callback = String(parameters.callback || 'callback').replace(/[^a-zA-Z0-9_.$]/g, '');
  var result;

  try {
    var email = verifyFirebaseToken_(parameters.idToken);
    result = isAllowedEmail_(email)
      ? { ok: true, entries: readEntries_() }
      : { ok: false, error: 'Không có quyền truy cập' };
  } catch (error) {
    result = { ok: false, error: error.message };
  }

  return ContentService
    .createTextOutput(callback + '(' + JSON.stringify(result) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function doPost(event) {
  try {
    var contents = event && event.postData && event.postData.contents
      ? event.postData.contents
      : '{}';
    var body = JSON.parse(contents);
    var email = verifyFirebaseToken_(body.idToken);

    if (!isAllowedEmail_(email)) {
      return json_({ ok: false, error: 'Không có quyền truy cập' });
    }
    if (body.action === 'read') {
      return json_({ ok: true, entries: readEntries_() });
    }
    if (body.action === 'write') {
      writeEntries_(Array.isArray(body.entries) ? body.entries : []);
      return json_({ ok: true, updatedAt: new Date().toISOString() });
    }
    return json_({ ok: false, error: 'Thao tác không hợp lệ' });
  } catch (error) {
    return json_({ ok: false, error: error.message });
  }
}

function isAllowedEmail_(email) {
  return ALLOWED_EMAILS.indexOf(String(email || '').toLowerCase()) !== -1;
}

function verifyFirebaseToken_(idToken) {
  if (!idToken) throw new Error('Thiếu phiên đăng nhập');

  var tokenLookupUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY;
  var response = UrlFetchApp.fetch(tokenLookupUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ idToken: idToken }),
    muteHttpExceptions: true
  });
  var result = JSON.parse(response.getContentText() || '{}');
  var email = result.users && result.users[0] && result.users[0].email;
  if (!email) throw new Error('Phiên đăng nhập không hợp lệ');
  return String(email).toLowerCase();
}

function getSyncSheet_() {
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SYNC_SHEET);
  if (!sheet) throw new Error('Không tìm thấy trang tính Đồng bộ Website');
  return sheet;
}

function readEntries_() {
  var sheet = getSyncSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet.getRange(2, 1, lastRow - 1, HEADERS.length)
    .getDisplayValues()
    .filter(function(row) { return row[0]; })
    .map(function(row) {
      return {
        id: row[0], startDate: row[1], endDate: row[2],
        rentalStartTime: row[3], rentalEndTime: row[4], name: row[5],
        device: normalizeDevice_(row[6]), phone: row[7], price: row[8],
        status: row[9], note: row[10], socialContact: row[11], updatedAt: row[12]
      };
    });
}

function writeEntries_(entries) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var sheet = getSyncSheet_();
    var updatedAt = new Date().toISOString();
    var rows = entries.map(function(entry) {
      return [
        entry.id || Utilities.getUuid(), entry.startDate || '', entry.endDate || '',
        entry.rentalStartTime || '', entry.rentalEndTime || '', entry.name || '',
        normalizeDevice_(entry.device), normalizePhoneForSheet_(entry.phone), entry.price || '', entry.status || '', entry.note || '',
        entry.socialContact || '', updatedAt
      ];
    });
    var oldRows = Math.max(sheet.getLastRow() - 1, 0);
    if (rows.length > 0) {
      sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
    }

    if (oldRows > rows.length) {
      sheet
        .getRange(rows.length + 2, 1, oldRows - rows.length, HEADERS.length)
        .clearContent();
    }
  } finally {
    lock.releaseLock();
  }
}

function normalizePhoneForSheet_(phone) {
  return String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
}

var DEVICES_ = [
  'Canon R50 #1',
  'Canon R50 #2',
  'Fuji XS10 + XC 15-45',
  'Fuji XS10 + Sigma 18-50',
  'Lens Sigma 18-50',
  'DJI Pocket 4',
  'DJI Osmo Nano'
];

function normalizeDevice_(device) {
  var raw = String(device || '').trim();
  for (var index = 0; index < DEVICES_.length; index++) {
    if (DEVICES_[index].toLowerCase() === raw.toLowerCase()) return DEVICES_[index];
  }
  if (/nano/i.test(raw)) return 'DJI Osmo Nano';
  if (/pocket/i.test(raw)) return 'DJI Pocket 4';
  // Thứ tự quan trọng: "Lens ..." là bản thuê lẻ, còn lại có "sigma" là bản kèm body.
  if (/^\s*lens/i.test(raw)) return 'Lens Sigma 18-50';
  if (/sigma/i.test(raw)) return 'Fuji XS10 + Sigma 18-50';
  if (/fuji|x-?s\s?10|xc\s*15/i.test(raw)) return 'Fuji XS10 + XC 15-45';
  // Hai body Canon giống nhau, phân biệt bằng số máy; đơn cũ không ghi số về máy 1.
  if (/#\s*2|máy\s*2/i.test(raw)) return 'Canon R50 #2';
  return DEVICES_[0];
}

/**
 * Chạy tay từ trình chỉnh sửa Apps Script (không cần triển khai lại) sau khi
 * thêm máy mới vào DEVICES_. Đặt lại danh sách chọn ở cột Thiết bị cho khớp.
 */
function capNhatDropdownThietBi() {
  var sheet = getSyncSheet_();
  var column = HEADERS.indexOf('Thiết bị') + 1;
  var rows = Math.max(sheet.getMaxRows() - 1, 1);
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(DEVICES_, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, column, rows, 1).setDataValidation(rule);
  return 'Đã cập nhật danh sách chọn: ' + DEVICES_.join(', ');
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
