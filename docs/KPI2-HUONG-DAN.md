(trống, file mới)

THAY BẰNG:

```md
<!-- YÊU CẦU (KPI2): hướng dẫn cài đặt đăng nhập, Edge Function, kiểm tra hệ thống. KPI2-MARK:70 -->
# Hướng dẫn cài đặt KPI2

Không ghi mật khẩu thật vào file nào trong dự án hoặc đẩy lên GitHub.

## Bước 1: Chạy migration
Mở Supabase, vào SQL Editor, dán toàn bộ `supabase/migrations/002_auth_plans.sql` rồi chạy. Chạy lại nhiều lần không sao.

## Bước 2: Tắt xác nhận email
Vào Authentication, Providers, Email, tắt "Confirm email". Bắt buộc, vì email đăng nhập là email giả dạng `<tên>@kpi.local`.

## Bước 3: Đặt Secret cho mật khẩu khởi tạo
Vào Edge Functions, Secrets, thêm Secret tên `ADMIN_BOOTSTRAP_PASSWORD`. Giá trị là mật khẩu khởi tạo bạn tự chọn và tự gõ tại đây. Chỉ nhập trong trang Secrets, không dán vào file mã nguồn.

## Bước 4: Triển khai các Edge Function
Trong thư mục dự án, đã đăng nhập Supabase CLI và liên kết dự án, chạy lần lượt:

    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

## Bước 5: Tạo tài khoản admin
Gọi hàm một lần (thay `<PROJECT_REF>` và `<ANON_KEY>` bằng giá trị trong Project Settings, API):

    curl.exe -X POST "https://<PROJECT_REF>.supabase.co/functions/v1/bootstrap-admin" -H "Authorization: Bearer <ANON_KEY>" -H "Content-Type: application/json" -d "{}"

Kết quả `{"ok":true}` là xong. Gọi lần hai sẽ bị từ chối (`already_bootstrapped`). Sau đó có thể xóa Secret `ADMIN_BOOTSTRAP_PASSWORD`.

## Bước 6: Đăng nhập lần đầu
Đăng nhập tên `admin` với mật khẩu khởi tạo của bạn, đổi mật khẩu ngay khi được yêu cầu.

## Bước 7: Site URL và Redirect URL
Vào Authentication, URL Configuration. Site URL và Redirect URLs phải khớp địa chỉ trang web đang chạy (ví dụ địa chỉ GitHub Pages của bạn).

## Bước 8: Kiểm tra hệ thống
Đăng nhập admin, vào Quản trị, bấm "Kiểm tra hệ thống". Mục nào ✗ thì bấm "Sao chép lệnh sửa", chạy trong SQL Editor, rồi kiểm tra lại.
Có thể chạy thêm `supabase/tests/002_anon_block.sql` trong SQL Editor, kỳ vọng toàn dòng PASS.

## Đăng nhập Google (tùy chọn)
Mặc định ẩn. Chỉ bật bằng cờ cấu hình khi bạn đã cấu hình nhà cung cấp Google trong Supabase.
