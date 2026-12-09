<!-- YÊU CẦU (KPI2): hướng dẫn đặt Secret, deploy và gọi các Edge Function. KPI2-MARK:24 -->
# Hướng dẫn Edge Function

Không ghi mật khẩu khởi tạo vào bất kỳ file nào của dự án. Chỉ gõ trực tiếp vào cửa sổ lệnh khi đặt Secret.

## 1. Chuẩn bị
Cài Supabase CLI, mở cửa sổ lệnh tại thư mục dự án rồi chạy:

    supabase login
    supabase link --project-ref <mã-dự-án>

Mã dự án là đoạn đầu của địa chỉ https://<mã-dự-án>.supabase.co.

## 2. Đặt Secret mật khẩu khởi tạo (tự đặt)

    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD="<mật khẩu khởi tạo bạn tự chọn>"

Mật khẩu cần tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.
Cách khác: Supabase Dashboard > Edge Functions > Secrets.

## 3. Triển khai ba hàm

    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

## 4. Gọi bootstrap-admin một lần
Chạy sau khi đã chạy migration tạo bảng profiles:

    curl -X POST "https://<mã-dự-án>.supabase.co/functions/v1/bootstrap-admin" -H "Authorization: Bearer <VITE_SUPABASE_ANON_KEY>" -H "Content-Type: application/json" -d "{}"

Kết quả mong đợi: ok là true. Gọi lần hai sẽ bị từ chối vì đã có admin.
Đăng nhập bằng tên "admin" và mật khẩu đã đặt ở Secret, hệ thống bắt đổi mật khẩu ngay lần đầu.

## 5. Dọn Secret sau khi xong (khuyến nghị)

    supabase secrets unset ADMIN_BOOTSTRAP_PASSWORD

## 6. Kiểm tra phản hồi (ping)

    curl -X POST "https://<mã-dự-án>.supabase.co/functions/v1/change-username" -H "Authorization: Bearer <VITE_SUPABASE_ANON_KEY>" -H "Content-Type: application/json" -d "{\"ping\":true}"

Thay change-username bằng bootstrap-admin hoặc admin-manage-user để kiểm tra từng hàm.
