<!-- YÊU CẦU (KPI2): hướng dẫn triển khai đăng nhập, vai trò, kế hoạch. KPI2-MARK:70 -->
# Hướng dẫn triển khai (KPI2)

Không ghi mật khẩu khởi tạo, khóa service_role hay file .env lên GitHub.

<a id="cau-hinh-env"></a>
## Bước 0. Biến cấu hình giao diện

Tạo file .env ở thư mục gốc (không đưa lên GitHub):

    VITE_SUPABASE_URL=địa chỉ dự án Supabase
    VITE_SUPABASE_ANON_KEY=khóa anon (công khai)
    VITE_SITE_URL=địa chỉ trang đang chạy, ví dụ https://ten.github.io/ten-kho
    VITE_ENABLE_GOOGLE_LOGIN=false

Khi đưa lên mạng, nhập các biến này vào Secrets/Variables của nơi triển khai. Khóa service_role KHÔNG đặt ở đây.

<a id="chay-migration"></a>
## Bước 1. Chạy migration

Trong Supabase: SQL Editor, dán nội dung supabase/migrations/002_auth_plans.sql rồi chạy. Chạy lại nhiều lần không hỏng dữ liệu. Nếu báo thiếu bảng tasks, chạy supabase/schema.sql trước.

<a id="tat-xac-nhan-email"></a>
## Bước 2. Tắt xác nhận email

Authentication, Sign In / Providers (hoặc Providers), Email, tắt "Confirm email". Cần tắt vì tên đăng nhập được đổi thành email giả dạng ten@kpi.local.

<a id="dat-secret"></a>
## Bước 3. Đặt Secret mật khẩu khởi tạo

Tự chọn mật khẩu khởi tạo cho admin. Đặt bằng giao diện (Edge Functions, Secrets, tên ADMIN_BOOTSTRAP_PASSWORD) hoặc bằng lệnh:

    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=<mật khẩu khởi tạo bạn tự chọn>

<a id="deploy-ham"></a>
## Bước 4. Triển khai Edge Function

    supabase login
    supabase link --project-ref <mã dự án>
    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

<a id="goi-bootstrap"></a>
## Bước 5. Tạo admin (chỉ chạy một lần)

    curl.exe -X POST "https://<mã dự án>.supabase.co/functions/v1/bootstrap-admin" -H "Authorization: Bearer <khóa anon>" -H "Content-Type: application/json" -d "{}"

Kết quả {"ok":true} nghĩa là đã tạo. Chạy lần hai sẽ bị từ chối. Đăng nhập với tên "admin" và mật khẩu khởi tạo bạn đã đặt ở Bước 3; web bắt đổi mật khẩu ngay.

<a id="url-dang-nhap"></a>
## Bước 6. Địa chỉ trang (Site URL)

Authentication, URL Configuration: đặt Site URL đúng bằng địa chỉ trang đang chạy; thêm địa chỉ đó (kèm /#/ nếu cần) vào Redirect URLs. Đặt VITE_SITE_URL cùng giá trị.

<a id="kiem-tra-he-thong"></a>
## Bước 7. Kiểm tra bằng nút "Kiểm tra hệ thống"

Đăng nhập admin, vào Quản trị, bấm "Kiểm tra hệ thống". Mỗi mục ✗ có nút "Sao chép lệnh sửa" và liên kết về đúng bước ở trên. Bấm "Xuất kết quả" để lấy văn bản gửi nhờ hỗ trợ (đã che email và khóa).
