// YÊU CẦU (NC): trang Quản trị tài khoản theo tên đăng nhập và nút Kiểm tra hệ thống NC-MARK:32
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfiles } from '../lib/data.js';
import { callAdmin, listTeams, createTeam, runSystemCheck } from '../lib/ncdata.js';
import { usernameProblem, passwordProblem } from '../lib/gate.js';
import { accountLabel } from '../lib/roles.js';
import { buildReport, reportText } from '../lib/syscheck.js';
import { validateFields } from '../lib/sensitive.js';

const FIELD = 'mt-1 min-h-touch w-full rounded-xl border border-slate-300 px-3 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900';
const BTN = 'mt-2 min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600';
const ROLES = [['member', 'Thành viên'], ['lead', 'Tổ trưởng'], ['deputy', 'Tổ phó'], ['manager', 'Quản lý']];
const BLANK = { username: '', full_name: '', role: 'member', team_id: '', is_admin: false, password: '' };
const MARK = { ok: '✓', miss: '✗', todo: '!' };

export default function QuanTri() {
  const { profile, isAdmin, changePassword } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [teams, setTeams] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [teamName, setTeamName] = useState('');
  const [message, setMessage] = useState('');
  const [secret, setSecret] = useState(null);
  const [rows, setRows] = useState(null);
  const [checking, setChecking] = useState(false);
  const [ownPassword, setOwnPassword] = useState('');

  const reload = async () => {
    const [p, t] = await Promise.all([listProfiles(), listTeams()]);
    setAccounts(p.filter((x) => x.username || x.id === profile.id));
    setTeams(t);
  };
  useEffect(() => {
    if (isAdmin) reload().catch((e) => setMessage(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const run = async (job, done, who = '') => {
    setMessage('');
    setSecret(null);
    try {
      const res = await job();
      await reload();
      setMessage(done);
      if (res && res.temp_password) setSecret({ who, value: res.temp_password });
    } catch (e) {
      setMessage(e.message || 'Không thực hiện được.');
    }
  };

  const copy = (text) => {
    if (!navigator.clipboard) return setMessage('Trình duyệt không cho sao chép.');
    navigator.clipboard.writeText(text).then(() => setMessage('Đã sao chép.'), () => setMessage('Không sao chép được.'));
  };

  const submit = (e) => {
    e.preventDefault();
    const problem = usernameProblem(form.username) || (form.password ? passwordProblem(form.password, form.username) : '');
    if (problem) return setMessage(problem);
    const check = validateFields([{ field: 'full_name', label: 'Họ tên', value: form.full_name }]);
    if (!check.ok) return setMessage(check.errors[0].message);
    run(async () => {
      const res = await callAdmin('create', { ...form, team_id: form.team_id || null, password: form.password || undefined });
      setForm(BLANK);
      return res;
    }, 'Đã tạo tài khoản. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu.', form.username);
  };

  const rename = (a) => {
    const name = window.prompt('Tên đăng nhập mới', a.username || '');
    if (name === null) return;
    const problem = usernameProblem(name.trim());
    if (problem) return setMessage(problem);
    run(() => callAdmin('rename', { id: a.id, username: name.trim() }), 'Đã đổi tên đăng nhập.');
  };

  const editName = (a) => {
    const name = window.prompt('Họ tên', a.full_name || '');
    if (name === null) return;
    const check = validateFields([{ field: 'full_name', label: 'Họ tên', value: name }]);
    if (!check.ok) return setMessage(check.errors[0].message);
    run(() => callAdmin('update_profile', { id: a.id, full_name: name }), 'Đã lưu họ tên.');
  };

  const resetPassword = (a) => {
    if (!window.confirm(`Đặt lại mật khẩu của ${a.username}?`)) return;
    run(() => callAdmin('reset_password', { id: a.id }), 'Đã đặt mật khẩu tạm.', a.username);
  };

  const remove = (a) => {
    if (!window.confirm(`Xóa tài khoản ${a.username}? Không hoàn tác được.`)) return;
    run(() => callAdmin('delete', { id: a.id }), 'Đã xóa tài khoản.');
  };

  const changeOwn = async () => {
    const problem = passwordProblem(ownPassword, profile.username);
    if (problem) return setMessage(problem);
    run(async () => {
      await changePassword(ownPassword);
      setOwnPassword('');
    }, 'Đã đổi mật khẩu của bạn.');
  };

  // YÊU CẦU (KPI2): báo lỗi rõ khi không chạy được Kiểm tra hệ thống, không để lỗi trôi mất. KPI2-MARK:47
  const check = async () => {
    setChecking(true);
    setMessage('');
    try {
      setRows(buildReport(await runSystemCheck()));
    } catch (e) {
      setRows(null);
      setMessage('Không chạy được Kiểm tra hệ thống. Kiểm tra kết nối mạng rồi thử lại.');
    } finally {
      setChecking(false);
    }
  };

  if (!isAdmin) return <main className="p-4">{'Chỉ quản trị viên xem được trang này.'}</main>;

  const roleOptions = ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>);
  const teamOptions = [<option key="none" value="">{'Chưa có tổ'}</option>, ...teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)];

  return (
    <main className="mx-auto w-full max-w-3xl p-4 text-sm">
      <h1 className="text-xl font-semibold">{'Quản trị'}</h1>

      <section className="mt-4">
        <h2 className="text-base font-semibold">{'Tài khoản của tôi'}</h2>
        <p>{`Tên đăng nhập: ${profile.username || '—'}`}</p>
        <button type="button" className={BTN} onClick={() => rename(profile)}>{'Đổi tên đăng nhập'}</button>
        <label className="mt-2 block">{'Mật khẩu mới'}
          <input type="password" autoComplete="new-password" className={FIELD} value={ownPassword} onChange={(e) => setOwnPassword(e.target.value)} />
        </label>
        <button type="button" className={BTN} onClick={changeOwn}>{'Đổi mật khẩu'}</button>
      </section>

      <section className="mt-6">
        <h2 className="text-base font-semibold">{'Tạo tài khoản'}</h2>
        <form onSubmit={submit} className="mt-2 space-y-2">
          <label className="block">{'Tên đăng nhập'}
            <input className={FIELD} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </label>
          <label className="block">{'Họ tên'}
            <input className={FIELD} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </label>
          <label className="block">{'Vai trò'}
            <select className={FIELD} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{roleOptions}</select>
          </label>
          <label className="block">{'Tổ'}
            <select className={FIELD} value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>{teamOptions}</select>
          </label>
          <label className="block">{'Mật khẩu tạm (để trống để hệ thống tự tạo)'}
            <input type="text" autoComplete="off" className={FIELD} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label className="flex min-h-touch items-center gap-2">
            <input type="checkbox" className="h-5 w-5" checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} />
            <span>{'Quản trị viên'}</span>
          </label>
          <button type="submit" className="min-h-touch w-full rounded-xl bg-brand-700 px-4 font-medium text-white">{'Tạo tài khoản'}</button>
        </form>
        <div className="mt-3 flex gap-2">
          <input aria-label="Tên tổ mới" placeholder="Tên tổ mới" className={`${FIELD} mt-0`} value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          <button type="button" className="min-h-touch rounded-xl border border-slate-300 px-3 dark:border-slate-600" onClick={() => run(async () => { await createTeam(teamName); setTeamName(''); }, 'Đã tạo tổ.')}>{'Thêm tổ'}</button>
        </div>
      </section>

      {message ? <p role="status" className="mt-3">{message}</p> : null}
      {secret ? (
        <div role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          <p>{`Mật khẩu tạm của ${secret.who}: `}<code>{secret.value}</code></p>
          <p>{'Chỉ hiện một lần. Hãy chuyển cho người dùng ngay; họ sẽ phải đổi mật khẩu khi đăng nhập.'}</p>
          <button type="button" className={BTN} onClick={() => copy(secret.value)}>{'Sao chép'}</button>
        </div>
      ) : null}

      <ul className="mt-4 space-y-2">
        {accounts.map((a) => (
          <li key={a.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="font-medium">{`${a.full_name || a.username || 'Tài khoản'} (${a.username || 'chưa có tên đăng nhập'})`}</p>
            <p className="text-slate-600 dark:text-slate-300">{`${accountLabel(a)} · ${a.disabled ? 'Đã khóa' : 'Đang hoạt động'}${a.must_change_password ? ' · chờ đổi mật khẩu' : ''}`}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <select aria-label={`Vai trò của ${a.username}`} className={FIELD} value={a.role} onChange={(e) => run(() => callAdmin('update_profile', { id: a.id, role: e.target.value }), 'Đã đổi vai trò.')}>{roleOptions}</select>
              <select aria-label={`Tổ của ${a.username}`} className={FIELD} value={a.team_id || ''} onChange={(e) => run(() => callAdmin('update_profile', { id: a.id, team_id: e.target.value || null }), 'Đã đổi tổ.')}>{teamOptions}</select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN} onClick={() => editName(a)}>{'Họ tên'}</button>
              <button type="button" className={BTN} onClick={() => rename(a)}>{'Đổi tên đăng nhập'}</button>
              <button type="button" className={BTN} onClick={() => resetPassword(a)}>{'Đặt lại mật khẩu'}</button>
              <button type="button" className={BTN} onClick={() => run(() => callAdmin('update_profile', { id: a.id, is_admin: !a.is_admin }), a.is_admin ? 'Đã bỏ quyền quản trị.' : 'Đã cấp quyền quản trị.')}>{a.is_admin ? 'Bỏ quyền quản trị' : 'Cấp quyền quản trị'}</button>
              {a.id !== profile.id ? (
                <>
                  <button type="button" className={BTN} onClick={() => run(() => callAdmin('set_disabled', { id: a.id, disabled: !a.disabled }), a.disabled ? 'Đã mở khóa.' : 'Đã khóa.')}>{a.disabled ? 'Mở khóa' : 'Khóa'}</button>
                  <button type="button" className={`${BTN} border-rose-400`} onClick={() => remove(a)}>{'Xóa'}</button>
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-6">
        <h2 className="text-base font-semibold">{'Kiểm tra hệ thống'}</h2>
        <button type="button" disabled={checking} className="mt-2 min-h-touch rounded-xl bg-brand-700 px-4 font-medium text-white disabled:opacity-60" onClick={check}>{checking ? 'Đang kiểm tra…' : 'Kiểm tra hệ thống'}</button>
        {rows ? (
          <>
            <button type="button" className={`${BTN} ml-2`} onClick={() => copy(reportText(rows))}>{'Sao chép báo cáo'}</button>
            {/* YÊU CẦU (KPI2): tổng kết KPI2-MARK:43 */}
            <p className="mt-2 font-medium">{`Còn ${rows.filter((r) => r.status === 'miss').length} mục cần làm, ${rows.filter((r) => r.status === 'todo').length} mục kiểm bằng tay.`}</p>
            <ul className="mt-3 space-y-2">
              {rows.map((r, i) => (
                <li key={i} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">
                  <p>{`${MARK[r.status]} ${r.label}`}</p>
                  {r.fix ? <p className="text-slate-600 dark:text-slate-300">{`Cách sửa: ${r.fix}`}</p> : null}
                                    {/* YÊU CẦU (KPI2): chỉ về bước trong hướng dẫn KPI2-MARK:45 */}
                                    {r.ref ? <p className="text-xs text-slate-600 dark:text-slate-300">{`Xem hướng dẫn: ${r.ref}`}</p> : null}
                  {r.sql ? (
                    <div>
                      <pre className="overflow-x-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-800">{r.sql}</pre>
                      <button type="button" className={BTN} onClick={() => copy(r.sql)}>{'Sao chép SQL'}</button>
                    </div>
                  ) : null}
                  {/* YÊU CẦU (KPI2): sao chép lệnh sửa KPI2-MARK:43 */}
                  {r.cmd ? <button type="button" className={BTN} onClick={() => copy(r.cmd)}>{'Sao chép lệnh sửa'}</button> : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </main>
  );
}
