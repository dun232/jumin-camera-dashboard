# Kích hoạt đồng bộ Google Sheets

1. Mở Google Sheet **Lịch Trình Cho Thuê - juminchaocau** bằng `juminchaocau@gmail.com`: `https://docs.google.com/spreadsheets/d/1e3_LQn2tlZKm1XXkgCaY_vrZJ7KJnll-1som0dEAlcU/edit`.
2. Chọn **Tiện ích mở rộng → Apps Script**.
3. Dán toàn bộ nội dung file `google-apps-script.gs` vào `Code.gs`, rồi lưu.
4. Chọn **Triển khai → Bản triển khai mới → Ứng dụng web**.
5. Chọn **Thực thi với tư cách: Tôi** và **Ai có quyền truy cập: Bất kỳ ai**.
6. Cấp quyền, sao chép URL kết thúc bằng `/exec` và gửi URL đó cho Codex.

API vẫn kiểm tra Firebase ID token và chỉ chấp nhận hai email quản trị; lựa chọn “Bất kỳ ai” chỉ cho phép trình duyệt gọi endpoint, không cấp quyền đọc Sheet trực tiếp.
