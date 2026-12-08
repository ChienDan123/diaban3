// YÊU CẦU (KPI): theo dõi nhóm, rà soát, giao việc; tài khoản chuyển sang trang riêng KPI-MARK:86
import { useEffect, useState } from 'react';
import AssignForm from '../components/AssignForm.jsx';
import TeamBoard from '../components/TeamBoard.jsx';
import ReviewPanel from '../components/ReviewPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfiles, listTasks, subscribeTasks } from '../lib/data.js';
import { accountLabel, isTeamMember } from '../lib/roles.js';
import { localDate } from '../lib/taskActions.js';

export default function Nhom() {
  const { profile, isManager } = useAuth();
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [busy, setBusy] = useState(true);
  const [msg, setMsg] = useState('');

  const reload = async () => {
    try {
      const [p, t] = await Promise.all([listProfiles(), listTasks()]);
      setMembers(p.filter((x) => x.active !== false && isTeamMember(x)));
      setTasks(t);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => { reload().catch((e) => setMsg(e.message)); }, []);
  useEffect(() => subscribeTasks(() => listTasks().then(setTasks).catch(() => {})), []);

  const done = async (text) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2200);
    await reload();
  };

  if (!isManager) {
    return <main className="p-4">{'Chỉ người quản lý xem được trang này.'}</main>;
  }

  const today = localDate();

  return (
    <main className="mx-auto w-full max-w-4xl p-4">
      <h1 className="text-xl font-semibold">{'Theo dõi nhóm'}</h1>
      {busy ? (
        <div className="mt-4 h-20 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-700" />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800">
                {['Họ tên', 'Vai trò', 'Việc đang làm', 'Đang trễ'].map((h) => <th key={h} scope="col" className="border p-2">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const open = tasks.filter((t) => t.assignee_id === m.id && !t.deleted_at && t.status !== 'done' && t.status !== 'cancelled');
                const late = open.filter((t) => t.due_date && String(t.due_date).slice(0, 10) < today).length;
                return (
                  <tr key={m.id}>
                    <td className="border p-2">{m.full_name}</td>
                    <td className="border p-2 text-center">{accountLabel(m)}</td>
                    <td className="border p-2 text-center">{open.length}</td>
                    <td className="border p-2 text-center">{late}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TeamBoard members={members} tasks={tasks} />
      <ReviewPanel members={members} tasks={tasks} managerId={profile.id} onDone={done} />
      <AssignForm members={members} managerId={profile.id} onDone={done} />

      {msg ? (
        <div role="status" className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs text-white dark:bg-slate-100 dark:text-slate-900">{msg}</div>
      ) : null}
    </main>
  );
}
