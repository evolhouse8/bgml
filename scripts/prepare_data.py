"""Prepare product catalog JSON, header banner asset, and Google Sheets upload chunks."""

import base64
import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF_PATH = os.path.join(BASE_DIR, "260819_BAO GIA_HALORA.pdf")
XLSX_PATH = os.path.join(BASE_DIR, "BANG GIA.xlsx")
FALLBACK_XLSX_PATH = os.path.join(BASE_DIR, "DM SP 2026 - T12.xlsx")

ASSETS_DIR = os.path.join(BASE_DIR, "assets")
JS_DIR = os.path.join(BASE_DIR, "js")
DATA_DIR = os.path.join(BASE_DIR, "data")


def extract_header_banner():
    """Extract the 1240x172 JPEG banner from the sample PDF (fallback to XLSX PNG)."""
    os.makedirs(ASSETS_DIR, exist_ok=True)
    os.makedirs(JS_DIR, exist_ok=True)

    pdf_bytes = open(PDF_PATH, "rb").read()
    img_bytes = None
    mime = "image/jpeg"
    out_img_path = os.path.join(ASSETS_DIR, "minhlong-header.jpg")

    # Find first /Subtype/Image with /DCTDecode and extract its stream
    pattern = re.compile(
        rb"<<[^>]*?/Subtype\s*/Image[^>]*?/Width\s+1240[^>]*?/Height\s+172[^>]*?>>\s*stream\r?\n",
        re.DOTALL,
    )
    m = pattern.search(pdf_bytes)
    if m:
        start = m.end()
        end = pdf_bytes.find(b"endstream", start)
        if end != -1:
            candidate = pdf_bytes[start:end].rstrip(b"\r\n")
            if candidate.startswith(b"\xff\xd8") and candidate.endswith(b"\xff\xd9"):
                img_bytes = candidate

    if img_bytes is None:
        # Fallback to image1.png from DM SP 2026 - T12.xlsx
        with zipfile.ZipFile(FALLBACK_XLSX_PATH) as z:
            img_bytes = z.read("xl/media/image1.png")
        mime = "image/png"
        out_img_path = os.path.join(ASSETS_DIR, "minhlong-header.png")

    with open(out_img_path, "wb") as f:
        f.write(img_bytes)

    b64 = base64.b64encode(img_bytes).decode("ascii")
    js_path = os.path.join(JS_DIR, "header-asset.js")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write(f'window.MINHLONG_HEADER_DATA_URI = "data:{mime};base64,{b64}";\n')

    print(f"Header asset written: {out_img_path} ({len(img_bytes)} bytes, {mime})")


def parse_products():
    """Parse BANG GIA.xlsx into deduplicated product list (keeping first occurrence)."""
    ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(XLSX_PATH) as z:
        shared_strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("s:si", ns):
                shared_strings.append(
                    "".join(t.text or "" for t in si.findall(".//s:t", ns))
                )

        sheet_root = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        rows = sheet_root.findall(".//s:sheetData/s:row", ns)

        products = []
        seen_msp = set()

        for row in rows[1:]:
            cells = {}
            for c in row.findall("s:c", ns):
                col = "".join(ch for ch in c.attrib["r"] if ch.isalpha())
                t = c.attrib.get("t")
                v = c.find("s:v", ns)
                if v is None:
                    cells[col] = ""
                elif t == "s":
                    cells[col] = shared_strings[int(v.text)]
                else:
                    cells[col] = v.text or ""

            msp = cells.get("A", "").strip()
            if not msp or msp in seen_msp:
                continue
            seen_msp.add(msp)

            raw_price = cells.get("H", "").strip()
            try:
                num = float(raw_price) if raw_price else 0.0
                gia = int(round(num)) if abs(num - round(num)) < 1e-6 else round(num, 2)
            except ValueError:
                gia = 0

            products.append(
                {
                    "msp": msp,
                    "ten": cells.get("B", "").strip(),
                    "bo": cells.get("C", "").strip(),
                    "hoaVan": cells.get("D", "").strip(),
                    "dvt": cells.get("E", "").strip(),
                    "cl": cells.get("F", "").strip(),
                    "gia": gia,
                }
            )

    return products


def write_products_and_chunks(products, include_chunks=False):
    """Write data/products.json, js/products-data.js, js/gas-code.js, and optional upload chunks."""
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(JS_DIR, exist_ok=True)
    products_path = os.path.join(DATA_DIR, "products.json")
    compact_json = json.dumps(products, ensure_ascii=False, separators=(",", ":"))
    with open(products_path, "w", encoding="utf-8") as f:
        f.write(compact_json)
    print(f"Products JSON written: {products_path} ({len(products)} items)")

    products_js_path = os.path.join(JS_DIR, "products-data.js")
    with open(products_js_path, "w", encoding="utf-8") as f:
        f.write(f"window.FALLBACK_PRODUCTS = {compact_json};\n")
    print(f"Products JS written: {products_js_path}")

    gas_src_path = os.path.join(BASE_DIR, "apps-script", "Code.gs")
    if os.path.exists(gas_src_path):
        with open(gas_src_path, "r", encoding="utf-8") as f:
            gas_src = f.read()
        gas_js_path = os.path.join(JS_DIR, "gas-code.js")
        with open(gas_js_path, "w", encoding="utf-8") as f:
            f.write(f"window.GAS_SOURCE_CODE = {json.dumps(gas_src, ensure_ascii=False)};\n")
        print(f"GAS source JS written: {gas_js_path}")

    if not include_chunks:
        return

    header = ["MSP", "TEN_HANG", "BO", "HOA_VAN", "DVT", "CL", "GIA"]
    all_rows = [
        [
            "'" + p["msp"],
            p["ten"],
            p["bo"],
            p["hoaVan"],
            p["dvt"],
            p["cl"],
            p["gia"],
        ]
        for p in products
    ]

    chunk_size = 2500
    # Chunk 1 includes header at A1
    chunks_dir = os.path.join(DATA_DIR, "upload_chunks")
    os.makedirs(chunks_dir, exist_ok=True)

    first_batch = [header] + all_rows[:chunk_size]
    with open(os.path.join(chunks_dir, "chunk_1.json"), "w", encoding="utf-8") as f:
        json.dump([{"op": "write", "range": "SanPham!A1", "data": first_batch}], f, ensure_ascii=False)

    start_row = 2 + chunk_size  # 2502
    idx = chunk_size
    chunk_num = 2
    while idx < len(all_rows):
        batch = all_rows[idx : idx + chunk_size]
        with open(os.path.join(chunks_dir, f"chunk_{chunk_num}.json"), "w", encoding="utf-8") as f:
            json.dump(
                [{"op": "write", "range": f"SanPham!A{start_row}", "data": batch}],
                f,
                ensure_ascii=False,
            )
        print(f"Chunk {chunk_num}: SanPham!A{start_row} ({len(batch)} rows)")
        start_row += len(batch)
        idx += chunk_size
        chunk_num += 1

    print(f"Chunk 1: SanPham!A1 ({len(first_batch)} rows including header)")


if __name__ == "__main__":
    extract_header_banner()
    items = parse_products()
    write_products_and_chunks(items)
