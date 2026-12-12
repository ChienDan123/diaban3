<!-- YÊU CẦU (KPI2): hướng dẫn cài đặt, neo buoc-N khớp Kiểm tra hệ thống. KPI2-MARK:71 -->
<!-- YÊU CẦU (KPI2): hướng dẫn cài đặt và kiểm tra KPI2. KPI2-MARK:70 -->
# Hướng dẫn cài đặt KPI2

Làm lần lượt từ Bước 1 đến Bước 10.

Lưu ý chung:
- Chỉ nhập nội dung không mật.
- Không ghi mật khẩu, khóa service_role hay mã truy cập vào bất kỳ file nào đẩy lên GitHub.
- Thay <PROJECT_REF>, <ANON_KEY>, <TAI_KHOAN>, <KHO_MA> bằng giá trị của bạn.

<!-- YÊU CẦU (KPI2): mã bước cho bảng kiểm tra. KPI2-MARK:78 -->
<a id="cau-hinh-env"></a>
<a id="buoc-1"></a>
## Bước 1. Chuẩn bị và khai báo biến môi trường

Cài Node.js bản LTS, mở terminal tại thư mục gốc của dự án rồi chạy:

    npm install
    npx supabase login
    npx supabase link --project-ref <PROJECT_REF>

Tạo file .env.local ở thư mục gốc:

    VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
    VITE_SUPABASE_ANON_KEY=<ANON_KEY>
    VITE_SITE_URL=http://localhost:5173

VITE_SITE_URL là địa chỉ trang bạn đang mở, dùng để đối chiếu khi kiểm tra hệ thống.
Không đặt khóa service_role vào file này. File .env.local không được đẩy lên GitHub.

<!-- YÊU CẦU (KPI2): mã bước cho bảng kiểm tra. KPI2-MARK:78 -->
<a id="chay-migration"></a>
<a id="buoc-2"></a>
## Bước 2. Cơ sở dữ liệu: chạy schema và migration
<!-- YÊU CẦU (KPI2): tiêu đề Bước 2 khớp lời nhắc kiểm tra hệ thống. KPI2-MARK:75 -->

Mở SQL Editor trên Supabase, chạy lần lượt:

1. supabase/schema.sql
2. supabase/security.sql
3. supabase/upgrade.sql
4. supabase/admin.sql
5. supabase/migrations/NC_001_upgrade.sql
6. supabase/migrations/NC_002_must_change.sql
7. supabase/migrations/002_auth_plans.sql

Dự án đã chạy một phần thì chỉ chạy các file còn thiếu, không xóa bảng.
Nếu chạy lại security.sql thì phải chạy lại admin.sql.

Sau đó kiểm tra: các bảng đều bật RLS; Realtime đã bật cho tasks và progress_logs (Database > Publications > supabase_realtime).

<!-- YÊU CẦU (KPI2): mã bước cho bảng kiểm tra. KPI2-MARK:78 -->
<a id="url-dang-nhap"></a>
<a id="buoc-3"></a>
## Bước 3. Địa chỉ trang

Vào Authentication > URL Configuration:

1. Site URL: https://<TAI_KHOAN>.github.io/<KHO_MA>/
2. Redirect URLs: https://<TAI_KHOAN>.github.io/<KHO_MA>/** và http://localhost:5173/**

<!-- YÊU CẦU (KPI2): mã bước cho bảng kiểm tra. KPI2-MARK:78 -->
<a id="tat-xac-nhan-email"></a>
<a id="buoc-4"></a>
## Bước 4. Cài đặt đăng nhập

Vào Authentication > Sign In / Providers:

1. Tắt Confirm email. Email đăng nhập là email giả dạng <mã>@app.invalid, không nhận được thư.
2. Tắt Allow new users to sign up. Tài khoản chỉ do admin tạo.

<!-- YÊU CẦU (KPI2): mã bước cho bảng kiểm tra. KPI2-MARK:78 -->
<a id="deploy-ham"></a>
<a id="buoc-5"></a>
## Bước 5. Triển khai Edge Function

    npx supabase functions deploy bootstrap-admin
    npx supabase functions deploy change-username
    npx supabase functions deploy admin-manage-user
    npx supabase functions deploy admin-user

Trang Quản trị còn gọi hàm admin-user nên cần triển khai cả bốn.
Khóa service_role được Supabase cấp sẵn cho Edge Function.

<a id="buoc-6"></a>
## Bước 6. Tạo admin bằng Edge Function và đổi mật khẩu
<!-- YÊU CẦU (KPI2): tiêu đề Bước 6 khớp lời nhắc kiểm tra hệ thống. KPI2-MARK:75 -->

1. Vào Edge Functions > Secrets, thêm ADMIN_BOOTSTRAP_PASSWORD với mật khẩu khởi tạo bạn đã chọn. Chỉ nhập trên Supabase.
2. Gọi hàm một lần bằng Windows PowerShell:

        $key = "<ANON_KEY>"
        Invoke-RestMethod -Method Post -Uri "https://<PROJECT_REF>.supabase.co/functions/v1/bootstrap-admin" -Headers @{ Authorization = "Bearer $key"; apikey = $key } -ContentType "application/json" -Body "{}"

3. Đăng nhập tên admin và đổi mật khẩu ngay: ít nhất 8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt, không trùng tên đăng nhập.
4. Đổi xong thì xóa Secret ADMIN_BOOTSTRAP_PASSWORD.

Nếu đã đặt thêm Secret ADMIN_BOOTSTRAP_KEY, thay "{}" bằng '{"key":"<giá trị đã đặt>"}'.
Hàm chỉ tạo admin một lần. Không cần chạy scripts/create-admin.mjs.
Nếu một Edge Function không phản hồi, triển khai lại theo Bước 5.

<a id="buoc-7"></a>
## Bước 7. Đưa lên GitHub Pages

1. Vào Settings > Secrets and variables > Actions của kho mã, thêm VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.
2. Vào Settings > Pages, chọn Source là GitHub Actions.
3. Đẩy mã lên nhánh main.

<a id="buoc-8"></a>
## Bước 8. Đối chiếu địa chỉ trang với Site URL
<!-- YÊU CẦU (KPI2): tiêu đề Bước 8 khớp lời nhắc kiểm tra hệ thống. KPI2-MARK:75 -->

Mở trang đã đưa lên mạng. Địa chỉ đó phải trùng Site URL và nằm trong Redirect URLs ở Bước 3.

<a id="buoc-9"></a>
## Bước 9. Kiểm tra hệ thống

Đăng nhập admin, vào trang Quản trị, bấm Kiểm tra hệ thống. Xử lý đến khi không còn mục ✗.

| Mục báo lỗi | Xem lại |
| --- | --- |
| Thiếu biến VITE_ hoặc không kết nối được | Bước 1 |
| Thiếu bảng, RLS, trigger, hàm, Realtime | Bước 2 |
| Địa chỉ trang chưa khớp | Bước 3 và Bước 8 |
| Edge Function không phản hồi | Bước 5 |
| Chưa có admin hoặc chưa đổi mật khẩu | Bước 6 |

<a id="buoc-10"></a>
## Bước 10. Khi cần hỗ trợ

Đăng nhập sai nhiều lần sẽ bị khóa tạm, chờ tối đa 15 phút rồi thử lại.
Nếu tài khoản admin bị khóa tạm, có thể chạy trong SQL Editor:

    delete from public.login_attempts where username = 'admin';

Dùng nút xuất kết quả ra văn bản. Xem lại để chắc chắn không có khóa, mật khẩu hay email trước khi gửi.
