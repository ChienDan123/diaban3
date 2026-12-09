# Quản lý đầu việc và chấm điểm hiệu quả công việc

Web app tiếng Việt cho nhóm nhỏ (1 người quản lý + 7 thành viên): quản lý đầu việc, danh mục, giao việc, theo dõi tiến độ và chấm điểm hiệu quả. Chạy trên GitHub Pages.

## 1. Công nghệ
- React 18 + Vite, Tailwind CSS, HashRouter, lucide-react, date-fns.
- Supabase (Postgres + Auth + Realtime + RLS). Không có server riêng.
- PWA bằng vite-plugin-pwa: cài lên màn hình chính, đọc được dữ liệu đã tải khi mạng yếu.
- Xuất Excel bằng SheetJS (xlsx).

## 2. Tạo dự án Supabase
1. Vào https://supabase.com, tạo dự án mới, ghi lại `Project URL` và `anon public key`.
2. Mở **SQL Editor**, chạy lần lượt:
   - `supabase/schema.sql` (bảng, RLS, trigger, hàm sinh việc lặp).
   - `supabase/seed.sql` (tùy chọn, chỉ để thử).
3. Bật **Realtime** cho bảng `tasks` (Database > Replication).
4. Người đăng nhập đầu tiên khi `profiles` còn trống trở thành người quản lý. Cách làm: chạy schema.sql rồi đăng nhập bằng Google đúng một lần; trigger sẽ gán vai trò quản lý cho hồ sơ đầu tiên và ghi vào `invites` để các lần sau đối chiếu.

## 3. Bật đăng nhập Google
1. Trong Google Cloud Console tạo **OAuth 2.0 Client ID** loại Web application.
2. Authorized redirect URI: `https://<mã-dự-án>.supabase.co/auth/v1/callback`.
3. Trong Supabase: Authentication > Providers > Google, dán Client ID và Client Secret.
4. Authentication > URL Configuration:
   - Site URL: `https://<tên-tài-khoản>.github.io/<tên-repo>/`
   - Redirect URLs: `https://<tên-tài-khoản>.github.io/<tên-repo>/**`
5. Trong mã, nút đăng nhập gọi `signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + import.meta.env.BASE_URL } })`.

## 4. Cấu hình máy và biến môi trường
1. Sao chép `.env.example` thành `.env.local`, điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.
2. Không commit khóa. File `.gitignore` đã chặn `.env.local`.
3. Chạy thử: `npm install`, `npm run dev`.
4. Nếu chưa có khóa Supabase, ứng dụng tự chạy **chế độ dữ liệu mẫu** trong bộ nhớ (localStorage). Có thể đặt lại ở trang Tôi.

## 5. Đưa lên GitHub và bật GitHub Pages
1. Tạo repo mới, đẩy mã lên nhánh `main`.
2. Vào **Settings > Secrets and variables > Actions**, thêm hai secret: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. Vào **Settings > Pages**, chọn Source = **GitHub Actions**.
4. Mỗi lần đẩy lên `main`, workflow `.github/workflows/deploy.yml` sẽ chạy kiểm thử, build và phát hành.
5. Đường dẫn `base` của Vite lấy theo tên repo qua biến `GITHUB_REPOSITORY`; có thể ép bằng `VITE_BASE`.

## 6. Mời thành viên
1. Người quản lý đăng nhập, mở trang **Nhóm**, nhập email và vai trò rồi bấm Mời.
2. Người được mời đăng nhập bằng Google đúng email đó.
3. Email chưa được mời sẽ thấy màn hình "Chờ được cấp quyền".

## 7. Chấm điểm và xuất báo cáo
- Trang **Điểm** hiển thị A, B, C, KPI, điểm chung, tổng điểm, nhóm, xếp loại.
- Nút in tạo bản A4 ngang; nút Excel xuất tệp `.xlsx` gồm bảng chi tiết và phần tóm tắt.
- Quy ước việc chậm chọn ở `group_settings` khóa `late_mode`: `reminder` (mặc định) hoặc `zero`.

## 8. Sao lưu và khôi phục
- Trang **Tôi** có nút **Sao lưu JSON** để tải toàn bộ dữ liệu người dùng đang thấy.
- Thùng rác: đầu việc xóa mềm được giữ 30 ngày, khôi phục được trong thời gian đó.

## Siết quyền (bắt buộc)
Sau khi chạy `supabase/schema.sql`, chạy tiếp `supabase/security.sql` trong SQL Editor.
Cuối cùng chạy `supabase/upgrade.sql` (bắt buộc trước khi dùng bản mới).
Sau đó chạy `supabase/admin.sql`. Nếu chạy lại `security.sql` thì phải chạy lại `admin.sql`.

<!-- YÊU CẦU (NC): hướng dẫn đăng nhập bằng tên đăng nhập, quản trị, kiểm tra hệ thống NC-MARK:70 -->
## Nâng cấp NC: đăng nhập bằng tên đăng nhập và quản trị

<!-- YÊU CẦU (NC): bổ sung cờ Google, thứ tự triển khai, giới hạn đã biết NC-MARK:71 -->
### Bổ sung bắt buộc đọc

Nút đăng nhập Google được giữ trong mã nhưng ẩn mặc định. Muốn bật, đặt `VITE_ENABLE_GOOGLE=true` khi build (trong `.env.local` hoặc Secrets của GitHub Actions). Mặc định chỉ có đăng nhập bằng tên đăng nhập.
<!-- YÊU CẦU (NC): trình tự triển khai và giới hạn đã biết NC-MARK:72 -->
- Trình tự: chạy `supabase/migrations/NC_001_upgrade.sql` rồi `supabase/migrations/NC_002_must_change.sql`, triển khai Edge Function `admin-user`, chạy `node scripts/create-admin.mjs` một lần, đăng nhập tên admin để đổi mật khẩu, bấm nút Kiểm tra hệ thống ở trang Quản trị, rồi chạy `supabase/tests/NC_rls_check.sql`.
- Tắt đăng ký công khai: Supabase, mục Authentication, Providers, Email, tắt Allow new users to sign up. Tài khoản chỉ do admin tạo qua Edge Function.
- Đặt mật khẩu khởi tạo bằng lệnh `supabase secrets set ADMIN_INITIAL_PASSWORD=MAT_KHAU_KHOI_TAO --project-ref MA_DU_AN`.
- Khi chạy create-admin, đặt địa chỉ dự án, khóa dịch vụ và mật khẩu khởi tạo thành biến môi trường ngay trong cửa sổ lệnh (tên biến ghi ở đầu tệp), không lưu vào tệp nào.
- Giới hạn dò tên đăng nhập: hàm `login_lookup` cho người chưa đăng nhập tra tên, nên ai gọi thẳng API vẫn có thể dò xem tên có tồn tại. Hạn chế bằng tên khó đoán, mật khẩu mạnh, khóa tạm 5 lần sai trong 15 phút và xem nhật ký Supabase.
- Giới hạn khóa tạm: khóa theo tên đăng nhập nên người ngoài có thể cố ý khóa tạm một tài khoản 15 phút. Nếu admin bị khóa, chờ 15 phút hoặc chạy trong SQL Editor: `delete from public.login_attempts where username = 'admin';`

<!-- YÊU CẦU (KPI2): luồng triển khai KPI2, thay cho phần NC ở trên khi hai phần khác nhau. KPI2-MARK:73 -->
## Nâng cấp KPI2: đăng nhập, quản trị, kế hoạch, kiểm tra hệ thống

<!-- YÊU CẦU (KPI2): các bước KPI2 trỏ về hướng dẫn chi tiết, không ghi mật khẩu. KPI2-MARK:74 -->
Làm theo `docs/HUONG-DAN-KPI2.md` (Bước 1 đến Bước 10). Tóm tắt thứ tự:
- Chạy `supabase/migrations/002_auth_plans.sql` trong SQL Editor.
- Tắt xác nhận email: vào Authentication, Providers, Email, tắt "Confirm email" (email đăng nhập là email giả dạng `<mã-tài-khoản>@app.invalid`, tên đăng nhập chỉ nằm trong bảng profiles). <!-- YÊU CẦU (KPI2): README nêu rõ bước tắt Confirm email. KPI2-MARK:79 --> <!-- YÊU CẦU (KPI2): khớp thiết kế app.invalid. KPI2-MARK:74 -->
- Tự đặt Secret `ADMIN_BOOTSTRAP_PASSWORD` bằng lệnh `supabase secrets set`, không ghi mật khẩu vào mã nguồn hay tệp nào.
- Triển khai 3 Edge Function: `bootstrap-admin`, `change-username`, `admin-manage-user`.
- Gọi `bootstrap-admin` đúng một lần để tạo tài khoản admin, đăng nhập `admin` và đổi mật khẩu ngay.
- Khai báo Site URL và Redirect URLs, rồi bấm "Kiểm tra hệ thống" ở trang Quản trị.
- Khi hai phần khác nhau, phần KPI2 này thay cho phần NC ở trên.
<!-- YÊU CẦU (KPI2): bổ sung hàm quản trị đang được gọi và các mục cũ không còn áp dụng. KPI2-MARK:77 -->
- Triển khai thêm `admin-user` (trang Quản trị đang gọi hàm này): `supabase functions deploy admin-user`.
- Bước 4 của mục 2, mục 3 và mục 6 ở trên dùng cho đăng nhập Google, mặc định không áp dụng.
