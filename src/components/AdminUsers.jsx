// YÊU CẦU (KPI2): quản lý tài khoản cho Quản trị, gọi Edge Function admin-manage-user (nhận supabase qua props). KPI2-MARK:43
import { useCallback, useEffect, useState } from 'react';

const ROLE_LABEL = { admin: 'Quản trị', leader: 'Tổ trưởng', deputy: 'Tổ phó', member: 'Thành viên' };

export default function AdminUsers({ supabase }) {
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'member' });
  const [pending, setPending] = useState(null);
  const [newPw, setNewPw] = useState('');

  const call = useCallback(async (body) => {
    const { data, error } = await supabase.functions.invoke('admin-manage-user', { body });
    if (error || !data || data.ok !== true) {
      let m = 'Thao tác không thành công.';
      try {
        if (error && error.context && error.context.json) {
          const j = await error.context.json();
          if (j && j.error) m = j.error;
        }
      } catch (e) { /* giữ thông báo chung */ }
      throw new Error(m);
    }
    return data;
  }, [supabase]);

  const load = useCallback(async () => {
    try {
      const d = await call({ action: 'list' });
      setUsers(Array.isArray(d.users) ? d.users : []);
    } catch (e) {
      setMsg(e.message);
    }
  }, [call]);

  useEffect(() => { load(); }, [load]);

  async function run(body, okMsg) {
    setBusy(true);
    setMsg('');
    try {
      await call(body);
      setMsg(okMsg);
      setPending(null);
      setNewPw('');
      await load();
    } catch (e) {
      setMsg(e.message);
    }
    setBusy(false);
  }

  const inp = 'min-h-[44px] rounded-lg border border-green-300 bg-white px-3 py-2 text-green-900';
  const btn = 'min-h-[44px] rounded-lg border border-green-300 bg-white px-3 py-2 font-semibold text-green-900 hover:bg-green-50 disabled:opacity-60';

  return (
    <section className="rounded-xl border border-green-200 bg-white p-4">
      <h2 className="text-xl font-bold text-green-900">Quản lý tài khoản</h2>
      {msg && <p role="status" className="mt-2 text-green-900">{msg}</p>}

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="text-sm text-green-900">Tên đăng nhập
          <input className={inp + ' block'} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" />
        </label>
        <label className="text-sm text-green-900">Mật khẩu tạm
          <input className={inp + ' block'} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
        </label>
        <label className="text-sm text-green-900">Vai trò
          <select className={inp + ' block'} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {Object.keys(ROLE_LABEL).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy} className="min-h-[44px] rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700 disabled:opacity-60"
          onClick={async () => { await run({ action: 'create', ...form }, 'Đã tạo tài khoản. Người dùng sẽ phải đổi mật khẩu khi đăng nhập lần đầu.'); setForm({ username: '', password: '', role: 'member' }); }}>
          Tạo tài khoản
        </button>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-green-200 text-green-900">
              <th className="py-2 pr-3">Tên đăng nhập</th>
              <th className="py-2 pr-3">Vai trò</th>
              <th className="py-2 pr-3">Trạng thái</th>
              <th className="py-2">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-green-100 align-top">
                <td className="py-2 pr-3 font-semibold text-green-900">{u.username}</td>
                <td className="py-2 pr-3">
                  <select className={inp} value={u.role} disabled={busy} onChange={(e) => run({ action: 'set_role', user_id: u.id, role: e.target.value }, 'Đã đổi vai trò.')}>
                    {Object.keys(ROLE_LABEL).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
                  </select>
                </td>
                <td className="py-2 pr-3 text-green-900">
                  {u.locked ? 'Đã khóa' : 'Đang dùng'}{u.must_change_password ? ' · chờ đổi mật khẩu' : ''}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btn} disabled={busy}
                      onClick={() => run({ action: u.locked ? 'unlock' : 'lock', user_id: u.id }, u.locked ? 'Đã mở khóa.' : 'Đã khóa tài khoản.')}>
                      {u.locked ? 'Mở khóa' : 'Khóa'}
                    </button>
                    <button type="button" className={btn} disabled={busy} onClick={() => { setPending({ id: u.id, kind: 'reset' }); setNewPw(''); }}>Đặt lại mật khẩu</button>
                    <button type="button" className={btn} disabled={busy} onClick={() => setPending({ id: u.id, kind: 'delete' })}>Xóa</button>
                  </div>
                  {pending && pending.id === u.id && pending.kind === 'reset' && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input className={inp} type="password" placeholder="Mật khẩu mới" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
                      <button type="button" className={btn} disabled={busy} onClick={() => run({ action: 'reset_password', user_id: u.id, password: newPw }, 'Đã đặt lại mật khẩu. Người dùng sẽ phải đổi khi đăng nhập.')}>Xác nhận</button>
                      <button type="button" className={btn} onClick={() => setPending(null)}>Hủy</button>
                    </div>
                  )}
                  {pending && pending.id === u.id && pending.kind === 'delete' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-red-700">Xóa vĩnh viễn tài khoản này?</span>
                      <button type="button" className={btn} disabled={busy} onClick={() => run({ action: 'delete', user_id: u.id }, 'Đã xóa tài khoản.')}>Đồng ý xóa</button>
                      <button type="button" className={btn} onClick={() => setPending(null)}>Hủy</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
