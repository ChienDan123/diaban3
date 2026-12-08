(không có, file mới)

THAY BẰNG:
```markdown
<!-- YÊU CẦU (KPI2): hướng dẫn Edge Function và Secret. KPI2-MARK:24 -->
# Edge Function: hướng dẫn triển khai

Ba hàm: `bootstrap-admin`, `change-username`, `admin-manage-user`. Thư mục `_shared` là module dùng chung.

## Bước 1. Đặt Secret mật khẩu khởi tạo (chỉ một lần)
Mật khẩu khởi tạo do bạn tự chọn, KHÔNG ghi vào mã nguồn hay file đẩy lên GitHub.

Cách 1 (giao diện): Supabase → Edge Functions → Secrets → thêm
`ADMIN_BOOTSTRAP_PASSWORD` = `<mật khẩu khởi tạo của bạn>`.

Cách 2 (dòng lệnh, Windows cmd):
    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=<mật khẩu khởi tạo của bạn>

Mật khẩu phải có tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số, ký tự đặc biệt.

## Bước 2. Triển khai ba hàm
    supabase login
    supabase link --project-ref <mã dự án>
    supabase functions deploy bootstrap-admin
    supabase functions deploy change-username
    supabase functions deploy admin-manage-user

## Bước 3. Gọi bootstrap-admin một lần
Thay `<mã dự án>` và `<khóa anon>` (khóa công khai trong Settings → API):

    curl.exe -X POST https://<mã dự án>.supabase.co/functions/v1/bootstrap-admin -H "Authorization: Bearer <khóa anon>" -H "Content-Type: application/json" -d "{}"

Kết quả mong đợi: `"ok":true`. Gọi lần hai sẽ trả `already_bootstrapped`.
Sau khi xong, nên xóa Secret `ADMIN_BOOTSTRAP_PASSWORD` trong Supabase.

## Bước 4. Kiểm tra ping (không cần dữ liệu)
    curl.exe -X POST https://<mã dự án>.supabase.co/functions/v1/change-username -H "Authorization: Bearer <khóa anon>" -H "Content-Type: application/json" -d "{\"ping\":true}"

Kết quả mong đợi: `"ok":true,"ping":true`.

## Lưu ý
- Khóa service_role chỉ nằm trong môi trường của Edge Function, không đưa vào giao diện.
- Phải tắt xác nhận email: Authentication → Providers → Email → tắt "Confirm email".
- Sau khi đổi tên đăng nhập, giao diện nên gọi `supabase.auth.refreshSession()`.
