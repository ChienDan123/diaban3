// YÊU CẦU (KPI2): kiểm tra truy vấn ẩn danh bị chặn bằng REST thật. KPI2-MARK:8
// Chạy: set SUPABASE_URL=... && set SUPABASE_ANON_KEY=... && node tests/anon-access.test.js
(async () => {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) {
    console.log('SKIP: chưa đặt SUPABASE_URL và SUPABASE_ANON_KEY');
    return;
  }
  const tables = ['profiles', 'tasks', 'plans', 'plan_items', 'progress_logs', 'holidays', 'app_settings'];
  const headers = { apikey: key, Authorization: 'Bearer ' + key };
  let failed = 0;

  for (const t of tables) {
    const res = await fetch(url + '/rest/v1/' + t + '?select=*&limit=1', { headers });
    let rows = null;
    try { rows = await res.json(); } catch (e) { rows = null; }
    const blocked = res.status === 401 || res.status === 403 || res.status === 404 ||
      (res.ok && Array.isArray(rows) && rows.length === 0);
    console.log((blocked ? 'ok - ' : 'FAIL - ') + 'ẩn danh bị chặn: ' + t + ' (mã ' + res.status + ')');
    if (!blocked) failed++;
  }

  const rpc = await fetch(url + '/rest/v1/rpc/kpi_health_check', {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
    body: '{}'
  });
  const rpcBlocked = !rpc.ok;
  console.log((rpcBlocked ? 'ok - ' : 'FAIL - ') + 'ẩn danh không gọi được kpi_health_check (mã ' + rpc.status + ')');
  if (!rpcBlocked) failed++;

  if (failed) { console.log('FAIL'); process.exit(1); }
  console.log('PASS');
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
