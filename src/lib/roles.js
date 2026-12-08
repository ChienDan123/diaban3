// YÊU CẦU (KPI): loại tài khoản và quyền (hàm thuần) KPI-MARK:81
export const ACCOUNT_TYPES = [
  { value: 'member', label: 'Thành viên', role: 'member', is_admin: false },
  { value: 'manager', label: 'Người quản lý', role: 'manager', is_admin: false },
  { value: 'admin', label: 'Quản trị viên', role: 'member', is_admin: true },
  { value: 'admin_manager', label: 'Quản trị viên kiêm quản lý', role: 'manager', is_admin: true }
];

export function typeOf(person) {
  const isManagerRole = person?.role === 'manager';
  if (person?.is_admin) return isManagerRole ? 'admin_manager' : 'admin';
  return isManagerRole ? 'manager' : 'member';
}

export function typeFields(value) {
  const found = ACCOUNT_TYPES.find((t) => t.value === value) || ACCOUNT_TYPES[0];
  return { role: found.role, is_admin: found.is_admin };
}

export const accountLabel = (person) => ACCOUNT_TYPES.find((t) => t.value === typeOf(person)).label;

export const canManage = (person) =>
  Boolean(person && person.active !== false && (person.role === 'manager' || person.is_admin));

export const isTeamMember = (person) => !(person.is_admin && person.role !== 'manager');

export const canSee = (item, profile) =>
  (!item.managerOnly || canManage(profile)) && (!item.adminOnly || Boolean(profile?.is_admin));

export function assertKeepsAdmin(profiles, person, next) {
  const isLosing = person.is_admin && person.active !== false && (!next.is_admin || next.active === false);
  if (isLosing && !profiles.some((p) => p !== person && p.is_admin && p.active !== false)) {
    throw new Error('Phải còn ít nhất một quản trị viên.');
  }
}

export function mergeAccounts(profiles = [], invites = []) {
  const byEmail = new Map();
  for (const i of invites) {
    const email = String(i.email).toLowerCase();
    byEmail.set(email, { email, full_name: i.full_name || '', type: typeOf(i), status: 'waiting' });
  }
  for (const p of profiles) {
    const email = String(p.email).toLowerCase();
    byEmail.set(email, {
      email,
      full_name: p.full_name || byEmail.get(email)?.full_name || '',
      type: typeOf(p),
      status: p.active === false ? 'locked' : 'active'
    });
  }
  return [...byEmail.values()].sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email, 'vi'));
}
