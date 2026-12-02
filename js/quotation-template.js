(function () {
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtInt(n) {
    const num = Math.round(Number(n) || 0);
    return num.toLocaleString("en-US");
  }

  function fmtMoney(n) {
    const num = Math.round(Number(n) || 0);
    return num.toLocaleString("en-US");
  }

  function formatDisplayDate(isoDate, mode) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    const dt = new Date(y, m - 1, d);
    if (Number.isNaN(dt.getTime())) return isoDate;

    if (mode === "vi") {
      const dd = String(d).padStart(2, "0");
      const mm = String(m).padStart(2, "0");
      return `${dd}/${mm}/${y}`;
    }
    return dt.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
  }

  function formatDmy(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2].padStart(2, "0")}/${parts[1].padStart(2, "0")}/${parts[0]}`;
  }

  function getImageUrl(msp, template) {
    const tpl = template || window.APP_CONFIG.IMAGE_URL_TEMPLATE;
    return tpl.replace(/\{MSP\}/gi, encodeURIComponent(String(msp || "").trim()));
  }

  function computeTotals(items, vatPercent) {
    let totalQty = 0;
    let subtotal = 0;
    const rows = (items || []).map((item, idx) => {
      const sl = Math.max(0, Number(item.sl) || 0);
      const giaLe = Math.max(0, Number(item.giaLe) || 0);
      const giaBan = Math.max(0, Number(item.giaBan) || 0);
      const thanhTien = Math.round(sl * giaBan);
      totalQty += sl;
      subtotal += thanhTien;
      return Object.assign({}, item, {
        stt: idx + 1,
        sl,
        giaLe,
        giaBan,
        thanhTien
      });
    });
    const vatRate = Number(vatPercent != null ? vatPercent : 8);
    const vatAmount = Math.round((subtotal * vatRate) / 100);
    const grandTotal = subtotal + vatAmount;
    return { rows, totalQty, subtotal, vatRate, vatAmount, grandTotal };
  }

  function buildQuotationHTML(quote, settings) {
    const s = Object.assign({}, window.APP_CONFIG.DEFAULT_SETTINGS, settings || {});
    const totals = computeTotals(quote.items, quote.vatPercent != null ? quote.vatPercent : s.vat_percent);
    const headerImgSrc = window.MINHLONG_HEADER_DATA_URI || "";
    const quoteYear = (quote.ngayBg && String(quote.ngayBg).slice(0, 4)) || String(new Date().getFullYear());
    const dateText = formatDisplayDate(quote.ngayBg, quote.dateFormat || "en");
    const validUntilText = formatDmy(quote.hieuLucDen);
    const greetingTarget = quote.nguoiLienHe || quote.tenKhachHang || "";
    const imageTemplate = s.image_url_template || window.APP_CONFIG.IMAGE_URL_TEMPLATE;

    const itemRowsHtml = totals.rows.length
      ? totals.rows
          .map((row) => {
            const imgSrc = row.msp ? getImageUrl(row.msp, imageTemplate) : "";
            const thanhTienCell = row.sl === 0 || row.thanhTien === 0 ? "-" : fmtMoney(row.thanhTien);
            return `
          <tr class="item-row">
            <td class="col-stt">${row.stt}</td>
            <td class="col-msp">${escapeHtml(row.msp)}</td>
            <td class="col-ten">${escapeHtml(row.ten)}</td>
            <td class="col-bo">${escapeHtml(row.bo)}</td>
            <td class="col-hv">${escapeHtml(row.hoaVan)}</td>
            <td class="col-dvt">${escapeHtml(row.dvt)}</td>
            <td class="col-sl">${fmtInt(row.sl)}</td>
            <td class="col-img">${
              imgSrc
                ? `<img src="${escapeHtml(imgSrc)}" referrerpolicy="no-referrer" alt="${escapeHtml(row.msp)}" onerror="this.style.display='none'">`
                : ""
            }</td>
            <td class="col-num">${fmtMoney(row.giaLe)}</td>
            <td class="col-num">${fmtMoney(row.giaBan)}</td>
            <td class="col-num">${thanhTienCell}</td>
          </tr>`;
          })
          .join("\n")
      : `
          <tr class="item-row">
            <td colspan="11" style="text-align:center;color:#666;padding:18px;">Chưa có sản phẩm trong báo giá</td>
          </tr>`;

    const ghiChuText = quote.ghiChu != null ? quote.ghiChu : `Giá trên đã bao gồm VAT (${totals.vatRate}%).`;
    const ptttTitle = quote.ptttTitle != null ? quote.ptttTitle : s.pttt_title;
    const ptttLine1 = quote.ptttLine1 != null ? quote.ptttLine1 : s.pttt_line1;
    const ptttLine2 = quote.ptttLine2 != null ? quote.ptttLine2 : s.pttt_line2;
    const tkTen = quote.tkTen != null ? quote.tkTen : s.tk_ten;
    const tkSo = quote.tkSo != null ? quote.tkSo : s.tk_so;
    const diaDiemGiaoHang = quote.diaDiemGiaoHang != null ? quote.diaDiemGiaoHang : s.dia_diem_giao_hang;
    const diaDanhKy = quote.diaDanhKy != null ? quote.diaDanhKy : s.dia_danh_ky;
    const fontStyle = quote.fontStyle === "modern" ? "modern" : "classic";
    const isModern = fontStyle === "modern";
    const fontHeadLink = isModern
      ? `\n  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet">`
      : "";

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bảng Báo Giá - ${escapeHtml(quote.tenKhachHang || quote.soBg || "Minh Long I")}</title>${fontHeadLink}
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px 0;
      background: #eef1f5;
      font-family: ${isModern ? '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif' : '"Times New Roman", Times, Georgia, serif'};
      color: ${isModern ? "#111827" : "#000"};
      font-size: ${isModern ? "9.5pt" : "10.5pt"};
      line-height: ${isModern ? "1.48" : "1.42"};
      -webkit-font-smoothing: antialiased;
    }
    .page-wrap {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      padding: 10mm 12mm 14mm 12mm;
      background: #fff;
      box-shadow: 0 2px 14px rgba(0, 0, 0, 0.12);
    }
    .banner {
      text-align: center;
      margin-bottom: 4px;
    }
    .banner img {
      width: 100%;
      max-width: 685px;
      height: auto;
      display: block;
      margin: 0 auto;
    }
    .doc-title {
      text-align: center;
      font-size: ${isModern ? "16pt" : "16.5pt"};
      font-weight: ${isModern ? "700" : "bold"};
      color: ${isModern ? "#1b365d" : "#000"};
      margin: 8px 0 10px 0;
      letter-spacing: ${isModern ? "1.2px" : "0.6px"};
    }
    .info-box {
      width: 100%;
      border: ${isModern ? "1px solid #1b365d" : "1.25pt solid #000"};
      border-radius: ${isModern ? "3px" : "0"};
      border-collapse: ${isModern ? "separate" : "collapse"};
      border-spacing: 0;
      margin-bottom: 9px;
      font-size: ${isModern ? "9pt" : "10pt"};
    }
    .info-box td {
      padding: ${isModern ? "4px 9px" : "3.5px 8px"};
      vertical-align: top;
      border: none;
    }
    .info-label {
      width: 118px;
      white-space: nowrap;
      font-weight: 600;
      color: ${isModern ? "#334155" : "#000"};
    }
    .info-label-right {
      width: 86px;
      white-space: nowrap;
      font-weight: 600;
      color: ${isModern ? "#334155" : "#000"};
    }
    .greeting {
      font-size: ${isModern ? "9pt" : "10pt"};
      margin: 7px 0 9px 0;
      line-height: 1.45;
    }
    .quote-table {
      width: 100%;
      border-collapse: collapse;
      font-size: ${isModern ? "9pt" : "9.5pt"};
      font-variant-numeric: tabular-nums;
      border: ${isModern ? "1.25px solid #1b365d" : "1.25pt solid #000"};
    }
    .quote-table thead {
      display: table-header-group;
    }
    .quote-table th,
    .quote-table td {
      border: ${isModern ? "1px solid #94a3b8" : "0.75pt solid #222"};
      padding: ${isModern ? "5px 6px" : "5px 6px"};
      vertical-align: middle;
    }
    .quote-table thead th {
      background: ${isModern ? "#dce6f5" : "#b4c6e7"};
      color: ${isModern ? "#1b365d" : "#000"};
      font-weight: 700;
      font-size: ${isModern ? "8.5pt" : "9.5pt"};
      letter-spacing: ${isModern ? "0.2px" : "0"};
      text-align: center;
      line-height: 1.28;
      padding: ${isModern ? "7px 5px" : "7px 5px"};
    }
    .item-row {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    ${isModern ? ".quote-table tbody tr.item-row:nth-child(even) { background: #fafbfd; }" : ""}
    .col-stt { width: 30px; text-align: center; }
    .col-msp { width: 76px; text-align: left; white-space: nowrap; font-variant-numeric: tabular-nums; letter-spacing: 0.15px; }
    .col-ten { min-width: 112px; text-align: left; }
    .col-bo { width: 66px; text-align: center; }
    .col-hv { width: 64px; text-align: center; }
    .col-dvt { width: 36px; text-align: center; }
    .col-sl { width: 34px; text-align: center; }
    .col-img { width: 84px; text-align: center; padding: 3px; }
    .col-img img {
      max-width: 78px;
      max-height: 66px;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .col-num { width: 68px; text-align: right; white-space: nowrap; }
    .summary-label {
      text-align: right;
      font-weight: 700;
      padding: 5px 7px;
    }
    .summary-val {
      text-align: right;
      font-weight: 700;
      padding: 5px 6px;
      white-space: nowrap;
    }
    .summary-qty {
      text-align: center;
      font-weight: 700;
    }
    .no-border {
      border: none !important;
      background: transparent !important;
    }
    .highlight-yellow {
      background: ${isModern ? "#fff200" : "#ffff00"} !important;
      ${isModern ? "color: #1b365d;" : ""}
    }
    .terms-block {
      margin-top: 18px;
      font-size: ${isModern ? "9pt" : "10pt"};
      line-height: 1.5;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .terms-section {
      margin-bottom: 10px;
    }
    .indent {
      padding-left: 26px;
    }
    .bank-block {
      color: #c00000;
      margin-bottom: 8px;
    }
    .sign-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: ${isModern ? "9pt" : "10pt"};
    }
    .sign-table td {
      border: none;
      vertical-align: top;
      padding: 0 0 52px 0;
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: 10mm 10mm;
      }
      body {
        margin: 0;
        padding: 0;
        background: #fff;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .page-wrap {
        width: 100%;
        min-height: auto;
        padding: 0;
        margin: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="page-wrap">
    <div class="banner">
      ${headerImgSrc ? `<img src="${headerImgSrc}" alt="CÔNG TY TNHH MINH LONG I">` : `<div style="font-weight:bold;color:#1b4f9c;font-size:14pt;">CÔNG TY TNHH MINH LONG I</div>`}
    </div>

    <div class="doc-title">BẢNG BÁO GIÁ</div>

    <table class="info-box">
      <tr>
        <td class="info-label">Số BG:</td>
        <td style="width: 42%;">${escapeHtml(quote.soBg)}</td>
        <td class="info-label-right">Ngày:</td>
        <td>${escapeHtml(dateText)}</td>
      </tr>
      <tr>
        <td class="info-label">Tên khách hàng:</td>
        <td>${escapeHtml(quote.tenKhachHang)}</td>
        <td class="info-label-right">Tên NVKD:</td>
        <td>${escapeHtml(quote.tenNvkd)}</td>
      </tr>
      <tr>
        <td class="info-label">Địa chỉ:</td>
        <td>${escapeHtml(quote.diaChi)}</td>
        <td class="info-label-right">Tel:</td>
        <td>${escapeHtml(quote.telNvkd)}</td>
      </tr>
      <tr>
        <td class="info-label">Tel:</td>
        <td>${escapeHtml(quote.telKh)}</td>
        <td class="info-label-right">Email:</td>
        <td>${escapeHtml(quote.emailNvkd)}</td>
      </tr>
    </table>

    <div class="greeting">
      <div><strong>Kính gửi:</strong> ${escapeHtml(greetingTarget)};</div>
      <div>Rất cám ơn sự quan tâm của Quý khách đến sản phẩm của Công ty chúng tôi.</div>
      <div>Theo yêu cầu của Quý khách, chúng tôi xin gửi bảng chào giá các sản phẩm sứ theo chi tiết như sau:</div>
    </div>

    <table class="quote-table">
      <thead>
        <tr>
          <th class="col-stt">STT</th>
          <th class="col-msp">MÃ HÀNG</th>
          <th class="col-ten">TÊN HÀNG</th>
          <th class="col-bo">BỘ</th>
          <th class="col-hv">HOA VĂN</th>
          <th class="col-dvt">ĐVT</th>
          <th class="col-sl">SL</th>
          <th class="col-img">Hình Ảnh</th>
          <th class="col-num">GIÁ LẺ<br>(-VAT)</th>
          <th class="col-num">GIÁ BÁN<br>(-VAT)</th>
          <th class="col-num">THÀNH TIỀN<br>(-VAT)</th>
        </tr>
      </thead>
      <tbody>
        ${itemRowsHtml}
        <tr>
          <td colspan="6" class="summary-label">SỐ LƯỢNG</td>
          <td class="summary-qty">${fmtInt(totals.totalQty)}</td>
          <td colspan="3" class="summary-label">TỔNG TIỀN (-VAT)</td>
          <td class="summary-val">${fmtMoney(totals.subtotal)}</td>
        </tr>
        <tr>
          <td colspan="7" class="no-border"></td>
          <td colspan="3" class="summary-label">VAT ${totals.vatRate}%</td>
          <td class="summary-val">${fmtMoney(totals.vatAmount)}</td>
        </tr>
        <tr>
          <td colspan="7" class="no-border"></td>
          <td colspan="3" class="summary-label highlight-yellow">TỔNG TIỀN THANH TOÁN</td>
          <td class="summary-val highlight-yellow">${fmtMoney(totals.grandTotal)}</td>
        </tr>
      </tbody>
    </table>

    <div class="terms-block">
      <div class="terms-section">
        <div><strong><em><u>Ghi chú:</u></em></strong></div>
        <div class="indent"><em>${escapeHtml(ghiChuText)}</em></div>
      </div>

      <div class="terms-section">
        <div><strong><em><u>Phương thức thanh toán:</u></em></strong> ${escapeHtml(ptttTitle)}</div>
        ${ptttLine1 ? `<div class="indent">${escapeHtml(ptttLine1)}</div>` : ""}
        ${ptttLine2 ? `<div class="indent">${escapeHtml(ptttLine2)}</div>` : ""}
      </div>

      <div class="bank-block">
        <div><strong><em><u>Thông tin chuyển khoản:</u></em></strong></div>
        ${tkTen ? `<div>- Tên tài khoản: ${escapeHtml(tkTen)}</div>` : ""}
        ${tkSo ? `<div>- Số tài khoản : ${escapeHtml(tkSo)}</div>` : ""}
      </div>

      <div style="margin-bottom: 4px;">
        <strong><em><u>Địa điểm giao hàng:</u></em></strong> ${escapeHtml(diaDiemGiaoHang)}
      </div>

      <div style="margin-bottom: 4px;">
        <strong><em>Báo giá có hiệu lực đến ngày</em></strong>
        <span style="display:inline-block; min-width:90px;"></span>
        <strong>${escapeHtml(validUntilText)}</strong>
      </div>

      <table class="sign-table">
        <tr>
          <td style="width: 55%;">
            <div>Trân trọng,</div>
            <div style="padding-left: 48px; margin-top: 2px;">KHÁCH HÀNG XÁC NHẬN</div>
          </td>
          <td style="width: 45%; text-align: left; padding-left: 16px;">
            ${escapeHtml(diaDanhKy)}, Ngày &nbsp;&nbsp; tháng &nbsp;&nbsp; năm ${escapeHtml(quoteYear)}
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>`;
  }

  window.QuotationTemplate = {
    computeTotals,
    buildQuotationHTML,
    getImageUrl,
    fmtMoney,
    fmtInt,
    formatDmy
  };
})();
