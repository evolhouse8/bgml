# Web Tạo Báo Giá Minh Long I (Google Sheets)

Ứng dụng web cá nhân giúp tra mã sản phẩm Minh Long I, tự động điền thông số + hình ảnh sản phẩm, đồng bộ dữ liệu trên Google Sheets và xuất file báo giá HTML/PDF chuẩn theo form mẫu.

## Tính năng chính
- **Tự động tra mã sản phẩm (`MSP`)**: Nhập mã (hoặc tìm theo tên/bộ/hoa văn) để tự động điền `TÊN HÀNG`, `BỘ`, `HOA VĂN`, `ĐVT`, `GIÁ LẺ (-VAT)` từ danh mục 10,566 sản phẩm.
- **Tự động tải hình ảnh**: Ảnh sản phẩm lấy trực tiếp theo mẫu `https://product.minhlong.com/product/{MSP}/avatar.png`.
- **Nhập nhanh nhiều mã**: Dán danh sách `MSP [tab/dấu cách] SL` từ Excel hoặc Zalo.
- **Tùy chọn kiểu chữ báo giá**: Chuyển đổi tức thì giữa **Font chuẩn mẫu (`Times New Roman`)** và **Font hiện đại (`Be Vietnam Pro`)**.
- **Xuất báo giá HTML độc lập & In PDF**: Nhúng sẵn logo Minh Long, bảng 11 cột chuẩn A4, tính VAT & tổng tiền thanh toán, thông tin chuyển khoản và phần ký xác nhận.
- **Lưu trữ & đồng bộ Google Sheets**: Đọc/ghi trực tiếp 3 sheet `SanPham`, `LichSuBaoGia`, `CauHinh` thông qua Google Apps Script (`apps-script/Code.gs`).

## Đưa lên GitHub Pages (xem online miễn phí)
1. Tạo một repository mới trên GitHub (ví dụ `minhlong-bao-gia`).
2. Tải toàn bộ mã nguồn trong thư mục này lên repository (file `.gitignore` đã loại trừ sẵn các file `.xlsx` và `.pdf` nội bộ).
3. Vào **Settings** &rarr; **Pages** &rarr; chọn **Deploy from a branch** (`main` / `(root)`) &rarr; **Save**.
4. Sau khoảng 1 phút, mở link `https://<ten-tai-khoan>.github.io/<ten-repo>/` trên máy tính hoặc điện thoại.

## Bật đồng bộ 2 chiều với Google Sheets (làm 1 lần)
1. Mở Google Sheet dữ liệu &rarr; **Tiện ích mở rộng (Extensions)** &rarr; **Apps Script**.
2. Dán nội dung trong `apps-script/Code.gs` vào `Code.gs` và lưu (`Ctrl+S`).
3. Chọn **Triển khai (Deploy)** &rarr; **Tùy chọn triển khai mới** &rarr; **Ứng dụng web (Web app)**:
   - Thực thi dưới dạng: **Tôi (Me)**
   - Người có quyền truy cập: **Bất kỳ ai (Anyone)**
4. Copy URL Web App, mở web bấm **Cấu hình Google Sheets** &rarr; dán URL vào và nhấn **Lưu & Đồng bộ**.
