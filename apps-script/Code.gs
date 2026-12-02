/**
 * Google Apps Script Web App Backend cho Ứng dụng Báo giá Minh Long I
 * Hướng dẫn triển khai:
 * 1. Mở Google Sheet -> Tiện ích mở rộng (Extensions) -> Apps Script
 * 2. Dán toàn bộ mã này vào Code.gs và Lưu (Ctrl+S)
 * 3. Nhấn Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment) -> Loại: Ứng dụng web (Web app)
 *    - Thực thi dưới dạng (Execute as): Tôi (Me)
 *    - Người có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 * 4. Sao chép URL Web App và dán vào mục "Cấu hình Google Sheets" trên web báo giá.
 */

var FALLBACK_SPREADSHEET_ID = "1zFyuoilawTcTmjXGaNyMf06ANJdiF8U8iOuSkPq3INM";

function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.openById(FALLBACK_SPREADSHEET_ID);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "bootstrap";
    var ss = getSpreadsheet_();

    if (action === "ping") {
      var prodSheet = ss.getSheetByName("SanPham");
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        productCount: prodSheet ? Math.max(0, prodSheet.getLastRow() - 1) : 0
      });
    }

    if (action === "products") {
      return jsonResponse_({ ok: true, products: readProducts_(ss) });
    }

    if (action === "quotes") {
      return jsonResponse_({ ok: true, quotes: readQuotes_(ss) });
    }

    if (action === "settings") {
      return jsonResponse_({ ok: true, settings: readSettings_(ss) });
    }

    if (action === "image") {
      var msp = (e && e.parameter && e.parameter.msp) ? String(e.parameter.msp).trim() : "";
      if (!msp) return jsonResponse_({ ok: false, error: "Thiếu mã MSP" });
      var imgUrl = "https://product.minhlong.com/product/" + encodeURIComponent(msp) + "/avatar.png";
      var resp = UrlFetchApp.fetch(imgUrl, {
        muteHttpExceptions: true,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      var code = resp.getResponseCode();
      if (code === 200) {
        var blob = resp.getBlob();
        return jsonResponse_({
          ok: true,
          contentType: blob.getContentType() || "image/png",
          base64: Utilities.base64Encode(resp.getContent())
        });
      }
      return jsonResponse_({ ok: false, error: "HTTP " + code });
    }

    // Default: bootstrap (products + settings + quotes)
    return jsonResponse_({
      ok: true,
      spreadsheetName: ss.getName(),
      products: readProducts_(ss),
      settings: readSettings_(ss),
      quotes: readQuotes_(ss)
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = body.action || "";
    var ss = getSpreadsheet_();

    if (action === "saveQuote") {
      var id = saveQuote_(ss, body.quote || {});
      return jsonResponse_({ ok: true, id: id });
    }

    if (action === "deleteQuote") {
      var deleted = deleteQuote_(ss, String(body.id || ""));
      return jsonResponse_({ ok: true, deleted: deleted });
    }

    if (action === "saveSettings") {
      saveSettings_(ss, body.settings || {});
      return jsonResponse_({ ok: true });
    }

    if (action === "upsertProduct") {
      var msp = upsertProduct_(ss, body.product || {});
      return jsonResponse_({ ok: true, msp: msp });
    }

    return jsonResponse_({ ok: false, error: "Hành động không hợp lệ: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function readProducts_(ss) {
  var sheet = ss.getSheetByName("SanPham");
  if (!sheet || sheet.getLastRow() < 2) return [];
  var lastRow = sheet.getLastRow();
  // Dùng getDisplayValues cho cột A để luôn giữ số 0 ở đầu mã MSP
  var displayValues = sheet.getRange(2, 1, lastRow - 1, 7).getDisplayValues();
  var rawValues = sheet.getRange(2, 7, lastRow - 1, 1).getValues();
  var list = [];
  for (var i = 0; i < displayValues.length; i++) {
    var r = displayValues[i];
    var msp = String(r[0] || "").trim();
    if (!msp) continue;
    var gia = Number(rawValues[i][0]) || 0;
    list.push({
      msp: msp,
      ten: String(r[1] || "").trim(),
      bo: String(r[2] || "").trim(),
      hoaVan: String(r[3] || "").trim(),
      dvt: String(r[4] || "").trim(),
      cl: String(r[5] || "").trim(),
      gia: gia
    });
  }
  return list;
}

function readSettings_(ss) {
  var sheet = ss.getSheetByName("CauHinh");
  var settings = {};
  if (!sheet || sheet.getLastRow() < 2) return settings;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][0] || "").trim();
    if (!key) continue;
    settings[key] = rows[i][1];
  }
  return settings;
}

function saveSettings_(ss, settings) {
  var sheet = ss.getSheetByName("CauHinh");
  if (!sheet) return;
  var lastRow = sheet.getLastRow();
  var existing = {};
  if (lastRow >= 2) {
    var keys = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < keys.length; i++) {
      var k = String(keys[i][0] || "").trim();
      if (k) existing[k] = i + 2;
    }
  }
  Object.keys(settings).forEach(function (key) {
    var val = settings[key] == null ? "" : String(settings[key]);
    if (existing[key]) {
      sheet.getRange(existing[key], 2).setValue(val);
    } else {
      sheet.appendRow([key, val, ""]);
    }
  });
}

function readQuotes_(ss) {
  var sheet = ss.getSheetByName("LichSuBaoGia");
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 18).getDisplayValues();
  var quotes = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var id = String(r[0] || "").trim();
    if (!id) continue;
    var payload = null;
    try {
      payload = r[16] ? JSON.parse(r[16]) : null;
    } catch (err) {
      payload = null;
    }
    quotes.push({
      id: id,
      soBg: r[1],
      ngayBg: r[2],
      tenKhachHang: r[3],
      nguoiLienHe: r[4],
      diaChi: r[5],
      telKh: r[6],
      tenNvkd: r[7],
      telNvkd: r[8],
      emailNvkd: r[9],
      chietKhauMacDinh: Number(r[10]) || 0,
      vatPercent: Number(r[11]) || 8,
      tongSl: Number(r[12]) || 0,
      tongTruocVat: Number(r[13]) || 0,
      tienVat: Number(r[14]) || 0,
      tongThanhToan: Number(r[15]) || 0,
      payload: payload,
      updatedAt: r[17]
    });
  }
  quotes.sort(function (a, b) {
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });
  return quotes;
}

function saveQuote_(ss, q) {
  var sheet = ss.getSheetByName("LichSuBaoGia");
  if (!sheet) throw new Error("Không tìm thấy sheet LichSuBaoGia");
  var id = String(q.id || Utilities.getUuid());
  var nowIso = new Date().toISOString();
  var payloadStr = JSON.stringify(q);

  var rowValues = [
    "'" + id,
    "'" + String(q.soBg || ""),
    "'" + String(q.ngayBg || ""),
    String(q.tenKhachHang || ""),
    String(q.nguoiLienHe || ""),
    String(q.diaChi || ""),
    "'" + String(q.telKh || ""),
    String(q.tenNvkd || ""),
    "'" + String(q.telNvkd || ""),
    String(q.emailNvkd || ""),
    Number(q.chietKhauMacDinh || 0),
    Number(q.vatPercent != null ? q.vatPercent : 8),
    Number(q.tongSl || 0),
    Number(q.tongTruocVat || 0),
    Number(q.tienVat || 0),
    Number(q.tongThanhToan || 0),
    payloadStr,
    nowIso
  ];

  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || "").trim() === id) {
        sheet.getRange(i + 2, 1, 1, rowValues.length).setValues([rowValues]);
        return id;
      }
    }
  }
  sheet.appendRow(rowValues);
  return id;
}

function deleteQuote_(ss, id) {
  var sheet = ss.getSheetByName("LichSuBaoGia");
  if (!sheet || sheet.getLastRow() < 2) return false;
  var ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0] || "").trim() === id) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function upsertProduct_(ss, p) {
  var sheet = ss.getSheetByName("SanPham");
  if (!sheet) throw new Error("Không tìm thấy sheet SanPham");
  var msp = String(p.msp || "").trim();
  if (!msp) throw new Error("Thiếu mã sản phẩm (MSP)");

  var rowValues = [
    "'" + msp,
    String(p.ten || ""),
    String(p.bo || ""),
    String(p.hoaVan || ""),
    String(p.dvt || "Cái"),
    String(p.cl || "L1"),
    Number(p.gia || 0)
  ];

  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var codes = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < codes.length; i++) {
      if (String(codes[i][0] || "").trim().toUpperCase() === msp.toUpperCase()) {
        sheet.getRange(i + 2, 1, 1, 7).setValues([rowValues]);
        return msp;
      }
    }
  }
  sheet.appendRow(rowValues);
  return msp;
}
