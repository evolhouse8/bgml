(function () {
  const cfg = window.APP_CONFIG;

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getAppsScriptUrl() {
    return (localStorage.getItem(cfg.STORAGE_KEYS.APPS_SCRIPT_URL) || "").trim();
  }

  function setAppsScriptUrl(url) {
    localStorage.setItem(cfg.STORAGE_KEYS.APPS_SCRIPT_URL, (url || "").trim());
  }

  async function loadFallbackProducts() {
    if (Array.isArray(window.FALLBACK_PRODUCTS) && window.FALLBACK_PRODUCTS.length) {
      return window.FALLBACK_PRODUCTS;
    }
    const res = await fetch("./data/products.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("Không tải được data/products.json");
    return await res.json();
  }

  async function fetchAppsScript(url, params) {
    const target = new URL(url);
    Object.entries(params || {}).forEach(([k, v]) => target.searchParams.set(k, v));
    const res = await fetch(target.toString(), { method: "GET", redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Apps Script trả về lỗi");
    return data;
  }

  async function postAppsScript(url, payload) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Apps Script trả về lỗi");
    return data;
  }

  async function bootstrap() {
    const scriptUrl = getAppsScriptUrl();
    const cachedSettings = Object.assign(
      {},
      cfg.DEFAULT_SETTINGS,
      readStorage(cfg.STORAGE_KEYS.SETTINGS_CACHE, {})
    );
    const cachedQuotes = readStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, []);

    if (scriptUrl) {
      try {
        const remote = await fetchAppsScript(scriptUrl, { action: "bootstrap" });
        const products = Array.isArray(remote.products) && remote.products.length
          ? remote.products
          : await loadFallbackProducts();
        const settings = Object.assign({}, cfg.DEFAULT_SETTINGS, remote.settings || {});
        const quotes = Array.isArray(remote.quotes) ? remote.quotes : cachedQuotes;

        writeStorage(cfg.STORAGE_KEYS.SETTINGS_CACHE, settings);
        writeStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, quotes);

        return {
          mode: "google-sheets",
          products,
          settings,
          quotes,
          message: `Đã đồng bộ Google Sheets (${products.length.toLocaleString("en-US")} sản phẩm)`
        };
      } catch (err) {
        const products = await loadFallbackProducts();
        return {
          mode: "offline-fallback",
          error: err.message,
          products,
          settings: cachedSettings,
          quotes: cachedQuotes,
          message: `Lỗi kết nối Apps Script (${err.message}). Đang dùng dữ liệu dự phòng.`
        };
      }
    }

    const products = await loadFallbackProducts();
    return {
      mode: "local",
      products,
      settings: cachedSettings,
      quotes: cachedQuotes,
      message: `Chế độ cục bộ (${products.length.toLocaleString("en-US")} sản phẩm) — kết nối Apps Script để lưu lên Google Sheets`
    };
  }

  async function testConnection(url) {
    const clean = (url || "").trim();
    if (!clean) throw new Error("Vui lòng nhập URL Web App của Google Apps Script");
    return await fetchAppsScript(clean, { action: "ping" });
  }

  async function saveQuote(quoteObj) {
    const quotes = readStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, []);
    const nowIso = new Date().toISOString();
    const record = {
      id: quoteObj.id,
      soBg: quoteObj.soBg,
      ngayBg: quoteObj.ngayBg,
      tenKhachHang: quoteObj.tenKhachHang,
      nguoiLienHe: quoteObj.nguoiLienHe,
      diaChi: quoteObj.diaChi,
      telKh: quoteObj.telKh,
      tenNvkd: quoteObj.tenNvkd,
      telNvkd: quoteObj.telNvkd,
      emailNvkd: quoteObj.emailNvkd,
      chietKhauMacDinh: quoteObj.chietKhauMacDinh,
      vatPercent: quoteObj.vatPercent,
      tongSl: quoteObj.tongSl,
      tongTruocVat: quoteObj.tongTruocVat,
      tienVat: quoteObj.tienVat,
      tongThanhToan: quoteObj.tongThanhToan,
      payload: quoteObj,
      updatedAt: nowIso
    };

    const idx = quotes.findIndex((q) => q.id === record.id);
    if (idx >= 0) quotes[idx] = record;
    else quotes.unshift(record);
    writeStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, quotes);

    const scriptUrl = getAppsScriptUrl();
    if (!scriptUrl) {
      return { synced: false, quotes };
    }
    await postAppsScript(scriptUrl, { action: "saveQuote", quote: quoteObj });
    return { synced: true, quotes };
  }

  async function deleteQuote(id) {
    const quotes = readStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, []).filter((q) => q.id !== id);
    writeStorage(cfg.STORAGE_KEYS.QUOTES_CACHE, quotes);

    const scriptUrl = getAppsScriptUrl();
    if (!scriptUrl) return { synced: false, quotes };
    await postAppsScript(scriptUrl, { action: "deleteQuote", id });
    return { synced: true, quotes };
  }

  async function saveSettings(settings) {
    const merged = Object.assign({}, cfg.DEFAULT_SETTINGS, settings);
    writeStorage(cfg.STORAGE_KEYS.SETTINGS_CACHE, merged);

    const scriptUrl = getAppsScriptUrl();
    if (!scriptUrl) return { synced: false, settings: merged };
    await postAppsScript(scriptUrl, { action: "saveSettings", settings: merged });
    return { synced: true, settings: merged };
  }

  window.SheetsAPI = {
    getAppsScriptUrl,
    setAppsScriptUrl,
    bootstrap,
    testConnection,
    saveQuote,
    deleteQuote,
    saveSettings
  };
})();
