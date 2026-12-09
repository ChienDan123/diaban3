<!-- YÊU CẦU (KPI2): hướng dẫn thiết lập đăng nhập, Edge Function, kiểm tra hệ thống; mã neo trùng mã bước trong src/lib/healthCheck.js. KPI2-MARK:70 -->
# Hướng dẫn thiết lập KPI2

Làm lần lượt từ Bước 1 đến Bước 10. Không ghi mật khẩu hay khóa bí mật vào bất kỳ file nào trong dự án.

<a id="buoc-1"></a><a id="cau-hinh-env"></a>
## Bước 1. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env.local` rồi điền:

    VITE_SUPABASE_URL=https://<MÃ_DỰ_ÁN>.supabase.co
    VITE_SUPABASE_ANON_KEY=<KHÓA_ANON>
    VITE_SITE_URL=<ĐỊA_CHỈ_TRANG_ĐANG_CHẠY>

Khóa anon là khóa công khai. Khi đưa lên GitHub Pages, thêm cùng các tên này ở Settings, Secrets and variables, Actions và bảo đảm bước build trong workflow truyền chúng vào. Không bao giờ đưa khóa service_role vào các biến `VITE_*`.

<a id="buoc-2"></a><a id="chay-migration"></a>
## Bước 2. Chạy migration cơ sở dữ liệu

Mở Supabase, vào SQL Editor. Nếu chưa chạy các file nâng cấp trước (`supabase/migrations/NC_001_upgrade.sql`, `supabase/migrations/NC_002_must_change.sql`) thì chạy trước. Sau đó dán toàn bộ `supabase/migrations/002_auth_plans.sql` và bấm Run.

<a id="buoc-3"></a><a id="tat-xac-nhan-email"></a>
## Bước 3. Tắt xác nhận email

Email đăng nhập là email giả dạng `<tên>@kpi.local` nên phải tắt xác nhận email. Vào Authentication, Providers, Email, tắt "Confirm email", rồi lưu. Nên tắt thêm "Allow new users to sign up": tài khoản chỉ do admin tạo.

<a id="buoc-4"></a>
## Bước 4. Cài và liên kết Supabase CLI

    npm install -g supabase
    supabase login
    supabase link --project-ref <MÃ_DỰ_ÁN>

<a id="buoc-5"></a>
## Bước 5. Đặt Secret mật khẩu khởi tạo cho admin

Tự chọn mật khẩu khởi tạo rồi đặt vào Secret. Mật khẩu chỉ nằm trong Supabase, không nằm trong mã nguồn:

    supabase secrets set ADMIN_BOOTSTRAP_PASSWORD=<MẬT_KHẨU_KHỞI_TẠO> --project-ref <MÃ_DỰ_ÁN>

Cũng có thể vào Edge Functions, mục Secrets, thêm khóa `ADMIN_BOOTSTRAP_PASSWORD`. Khóa dịch vụ do Supabase tự cấp cho Edge Function, không dán vào mã.

<a id="buoc-6"></a><a id="deploy-ham"></a>
## Bước 6. Triển khai 3 Edge Function

    supabase functions deploy bootstrap-admin --project-ref <MÃ_DỰ_ÁN>
    supabase functions deploy change-username --project-ref <MÃ_DỰ_ÁN>
    supabase functions deploy admin-manage-user --project-ref <MÃ_DỰ_ÁN>

<a id="buoc-7"></a>
## Bước 7. Gọi bootstrap-admin để tạo tài khoản admin (chỉ một lần)

Thay `<MÃ_DỰ_ÁN>` và `<KHÓA_ANON>`:

    curl.exe -X POST "https://<MÃ_DỰ_ÁN>.supabase.co/functions/v1/bootstrap-admin" -H "Authorization: Bearer <KHÓA_ANON>" -H "Content-Type: application/json" -d "{}"

Kết quả có `"ok":true` là thành công. Gọi lần hai bị từ chối với mã `already_bootstrapped` vì đã có admin.

<a id="buoc-8"></a><a id="url-dang-nhap"></a>
## Bước 8. Khai báo địa chỉ trang web (Site URL)

Vào Authentication, URL Configuration. Site URL là địa chỉ trang đang chạy, ví dụ `https://<tên-tài-khoản>.github.io/<tên-repo>/`. Redirect URLs là cùng địa chỉ kèm `/**`, thêm `http://localhost:5173/**` khi chạy thử trên máy.

<a id="buoc-9"></a>
## Bước 9. Đăng nhập admin và đổi mật khẩu

Mở web, đăng nhập bằng tên đăng nhập `admin` và mật khẩu khởi tạo bạn đã đặt ở Bước 5. Hệ thống bắt đổi mật khẩu ngay: tối thiểu 8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt, không trùng tên đăng nhập.

<a id="buoc-10"></a>
## Bước 10. Kiểm tra bằng nút "Kiểm tra hệ thống"

Vào trang Quản trị, bấm "Kiểm tra hệ thống". Mục nào ✗ có lệnh sửa và mã bước tương ứng ở trên. Khi cần hỗ trợ, bấm nút xuất văn bản rồi gửi (nội dung xuất đã che email và khóa).

<!-- YÊU CẦU (KPI2): lưu ý bảo mật, không ghi mật khẩu khởi tạo vào file nào. KPI2-MARK:71 -->
## Lưu ý bảo mật

Chỉ đưa `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` và `VITE_SITE_URL` vào cấu hình giao diện. Việc chặn người chưa đăng nhập do chính sách RLS trong Supabase đảm nhiệm, không chỉ dựa vào giao diện.
