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
