Dán thành file mới (không đụng README hiện có). File này không chứa mật khẩu khởi tạo. Các mục `buoc-1`…`buoc-7` là đích liên kết cho nút trong "Kiểm tra hệ thống".

````md
<!-- YÊU CẦU (KPI2): Hướng dẫn cài đặt đăng nhập, Edge Function, kiểm tra hệ thống KPI2-MARK:70 -->
# Hướng dẫn cài đặt nâng cấp KPI2

Không ghi mật khẩu thật vào bất kỳ file nào được đẩy lên GitHub. Khóa `service_role` chỉ dùng trong Supabase, không đưa vào mã giao diện.

<a id="buoc-1"></a>
## Bước 1. Cấu hình biến môi trường

Tạo file `.env` ở thư mục gốc (đã nằm trong `.gitignore`):
