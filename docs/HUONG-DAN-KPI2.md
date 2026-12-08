<!-- YÊU CẦU (KPI2): hướng dẫn triển khai đăng nhập, Edge Function, kiểm tra hệ thống. KPI2-MARK:70 -->
# Hướng dẫn triển khai (KPI2)

File này không chứa mật khẩu khởi tạo. Các mục "Bước n" là đích liên kết cho nút trong trang Kiểm tra hệ thống.

## Bước 1. Biến môi trường
Tạo file .env ở thư mục gốc (không đẩy lên GitHub):

    VITE_SUPABASE_URL=https://<project-ref>.supabase.co
    VITE_SUPABASE_ANON_KEY=<khóa anon công khai>

Khóa service_role chỉ nằm trong Supabase, không bao giờ đặt vào .env của giao diện.

## Bước 2. Chạy migration
Cài và liên kết Supabase CLI, rồi đẩy migration:

    supabase login
    supabase link --project-ref <project-ref>
    supabase db push

Hoặc mở SQL Editor trên trang Supabase và dán nội dung file trong supabase/migrations.

## Bước 3. Bật Realtime cho tasks và progress_logs
Trong SQL Editor chạy:

    alter publication supabase_realtime add table public.tasks;
    alter publication supabase_realtime add table public.progress_logs;

## Bước 4. Tắt xác nhận email
Vào Authentication > Providers > Email, tắt "Confirm email" (vì email là email giả dạng ten@kpi.local).

## Bước 5. Đặt Secret mật khẩu khởi tạo
Tự chọn mật khẩu khởi tạo cho admin rồi đặt trong terminal của bạn (không ghi vào file nào):

    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD="<mật khẩu khởi tạo bạn tự chọn>"

## Bước 6. Triển khai Edge Function

    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

## Bước 7. Tạo tài khoản admin (chạy ngay sau khi triển khai, chỉ chạy được một lần)

    curl -X POST "https://<project-ref>.supabase.co/functions/v1/bootstrap-admin" -H "Authorization: Bearer <khóa anon>" -H "Content-Type: application/json" -d "{}"

Kết quả {"ok":true} là thành công. Nếu trả về already_bootstrapped nghĩa là admin đã tồn tại.
Sau đó xóa Secret cho an toàn:

    supabase secrets unset ADMIN_BOOTSTRAP_PASSWORD

Đăng nhập bằng tên "admin" và mật khẩu khởi tạo, hệ thống sẽ bắt đổi mật khẩu ngay lần đầu.

## Bước 8. Site URL và Redirect URL
Vào Authentication > URL Configuration, đặt Site URL và Redirect URL đúng địa chỉ trang đang chạy
(ví dụ http://localhost:5173 khi chạy thử, địa chỉ GitHub Pages khi đã đưa lên).

## Bước 9. Kiểm tra bằng nút "Kiểm tra hệ thống"
Đăng nhập admin, vào Quản trị, bấm "Kiểm tra hệ thống". Mục nào ✗ thì bấm "Sao chép lệnh sửa"
và làm theo bước tương ứng ở trên. Có thể xuất kết quả ra văn bản để gửi hỗ trợ (không chứa khóa, mật khẩu, email).

<!-- YÊU CẦU (KPI2): bổ sung thứ tự chạy SQL. KPI2-MARK:71 -->
## Bổ sung cho Bước 2 (đọc trước khi chạy)
Dán lần lượt vào SQL Editor, không dùng "supabase db push" vì các file tên NC_ không đúng mẫu tên của công cụ:
schema.sql, security.sql, upgrade.sql, admin.sql, NC_001_upgrade.sql, NC_002_must_change.sql, 002_auth_plans.sql.
Nếu đã chạy các file cũ rồi thì chỉ chạy 002_auth_plans.sql. Nếu chạy lại file cũ thì phải chạy lại 002 sau cùng.
Triển khai thêm hàm admin-user (trang Quản trị đang dùng): supabase functions deploy admin-user
Đăng nhập sai 5 lần liên tiếp sẽ bị khóa 5 phút (thay cho mốc 15 phút ghi ở tài liệu cũ).
