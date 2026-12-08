(trống, file mới)

THAY BẰNG:

```sql
-- YÊU CẦU (KPI2): kiểm tra truy vấn ẩn danh bị chặn trên mọi bảng. KPI2-MARK:8
-- Chạy trong SQL Editor sau khi đã có tài khoản admin. Kỳ vọng: toàn dòng PASS, không có FAIL.
do $$
declare
  t text;
  n bigint;
begin
  set local role anon;
  foreach t in array array['profiles','tasks','plans','plan_items','progress_logs','holidays','app_settings'] loop
    if to_regclass('public.' || t) is null then
      raise notice 'BO QUA: khong co bang %', t;
      continue;
    end if;
    begin
      execute format('select count(*) from public.%I', t) into n;
      if n > 0 then
        raise exception 'FAIL: nguoi chua dang nhap doc duoc % dong tu bang %', n, t;
      end if;
      raise notice 'PASS: % tra ve rong cho nguoi chua dang nhap', t;
    exception when insufficient_privilege then
      raise notice 'PASS: % bi tu choi cho nguoi chua dang nhap', t;
    end;
  end loop;
  reset role;
end $$;
