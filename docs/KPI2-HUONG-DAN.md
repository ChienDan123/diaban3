<!-- YÊU CẦU (KPI2): hướng dẫn cài đặt đăng nhập, Edge Function và kiểm tra hệ thống. KPI2-MARK:70 -->
# Hướng dẫn cài đặt (KPI2)

Không ghi mật khẩu khởi tạo vào bất kỳ tệp nào trong dự án. Khóa service_role chỉ nằm trong Edge Function, không đưa vào mã giao diện.

<a id="buoc-env"></a>
## Bước 1. Biến môi trường

Tạo tệp `.env.local` (không đẩy lên GitHub):

    VITE_SUPABASE_URL=https://<ma-du-an>.supabase.co
    VITE_SUPABASE_ANON_KEY=<khóa anon>

Lấy ở Supabase > Project Settings > API. Khi triển khai lên máy chủ web, thêm hai biến này vào phần Environment Variables rồi xây dựng lại.

<a id="buoc-migration"></a>
## Bước 2. Chạy migration

Mở Supabase > SQL Editor, dán toàn bộ `supabase/migrations/002_auth_plans.sql` và chạy. Có thể chạy lại nhiều lần.

<a id="buoc-email"></a>
## Bước 3. Tắt xác nhận email

Email của tài khoản là email giả nên không thể nhận thư. Vào Supabase > Authentication > Providers > Email, tắt "Confirm email", rồi lưu.

<a id="buoc-secret"></a>
## Bước 4. Đặt Secret mật khẩu khởi tạo admin

Tự chọn mật khẩu khởi tạo (tối thiểu 8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt) và đặt vào Secret, không ghi vào tệp:

    supabase login
    supabase link --project-ref <ma-du-an>
    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=<mật-khẩu-khởi-tạo>

Hoặc đặt trong Supabase > Edge Functions > Secrets.

<a id="buoc-edge"></a>
## Bước 5. Triển khai Edge Function

    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

<a id="buoc-bootstrap"></a>
## Bước 6. Tạo tài khoản admin (chỉ chạy được một lần)

    curl -X POST https://<ma-du-an>.supabase.co/functions/v1/bootstrap-admin -H "Authorization: Bearer <khóa anon>" -H "Content-Type: application/json" -d "{}"

Hoặc dùng nút Test của hàm trong Supabase > Edge Functions. Kết quả đúng có `"ok":true`. Đăng nhập với tên "admin" và mật khẩu đã đặt ở Bước 4; hệ thống sẽ bắt đổi mật khẩu ngay lần đầu.

<a id="buoc-url"></a>
## Bước 7. Site URL và Redirect URL

Supabase > Authentication > URL Configuration: đặt Site URL bằng địa chỉ trang web đang chạy và thêm địa chỉ đó vào Redirect URLs.

<a id="buoc-kiemtra"></a>
## Bước 8. Kiểm tra bằng nút "Kiểm tra hệ thống"

Đăng nhập admin, vào trang Quản trị, bấm "Kiểm tra hệ thống". Mục nào ✗ có nút "Sao chép lệnh sửa". Dùng nút xuất báo cáo để gửi nhờ hỗ trợ (báo cáo không chứa khóa, mật khẩu, email).
