// YÊU CẦU (KPI): dữ liệu mẫu chạy trong bộ nhớ, dùng khi chưa có khóa Supabase KPI-MARK:27

const MGR = 'demo-manager';
const M1 = 'demo-m1';
const M2 = 'demo-m2';
const M3 = 'demo-m3';
const M4 = 'demo-m4';
const M5 = 'demo-m5';
const M6 = 'demo-m6';
const M7 = 'demo-m7';

const iso = (d) => d.toISOString().slice(0, 10);
const today = () => iso(new Date());
const daysFrom = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const monthStart = () => {
  const d = new Date();
  d.setDate(1);
  return iso(d);
};
const isoNow = () => new Date().toISOString();

/** Hồ sơ mẫu: 1 người quản lý + 7 thành viên. */
export const DEMO_PROFILES = [
  { id: MGR, email: 'quan.ly@vi-du.com', full_name: 'Lê Văn An', role: 'manager', avatar_url: null, active: true },
  { id: M1, email: 'thanh.vien1@vi-du.com', full_name: 'Trần Thị Bình', role: 'member', avatar_url: null, active: true },
  { id: M2, email: 'thanh.vien2@vi-du.com', full_name: 'Nguyễn Văn Cường', role: 'member', avatar_url: null, active: true },
  { id: M3, email: 'thanh.vien3@vi-du.com', full_name: 'Phạm Thị Dung', role: 'member', avatar_url: null, active: true },
  { id: M4, email: 'thanh.vien4@vi-du.com', full_name: 'Hoàng Văn Đạt', role: 'member', avatar_url: null, active: true },
  { id: M5, email: 'thanh.vien5@vi-du.com', full_name: 'Vũ Thị Hoa', role: 'member', avatar_url: null, active: true },
  { id: M6, email: 'thanh.vien6@vi-du.com', full_name: 'Đặng Văn Khánh', role: 'member', avatar_url: null, active: true },
  { id: M7, email: 'thanh.vien7@vi-du.com', full_name: 'Bùi Thị Lan', role: 'member', avatar_url: null, active: true }
];

/** Danh mục mẫu: các mục văn phòng chung, không có dữ liệu định danh. */
export const DEMO_CATALOG = [
  {
    id: 'cat-bc-tuan', scope: 'shared', owner_id: null,
    name: 'Báo cáo tuần', product_label: 'Báo cáo', base_points: 70, unit_label: 'bản',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'weekly', interval: 1, weekdays: [5], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-kh-thang', scope: 'shared', owner_id: null,
    name: 'Kế hoạch tháng', product_label: 'Kế hoạch', base_points: 60, unit_label: 'bản',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'monthly', interval: 1, weekdays: [], day_of_month: 1 },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-hs-de-xuat', scope: 'shared', owner_id: null,
    name: 'Hồ sơ đề xuất', product_label: 'Hồ sơ', base_points: 80, unit_label: 'bộ',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'none', interval: 1, weekdays: [], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-bc-quy', scope: 'shared', owner_id: null,
    name: 'Báo cáo quý', product_label: 'Báo cáo', base_points: 75, unit_label: 'bản',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'none', interval: 1, weekdays: [], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-tong-hop', scope: 'shared', owner_id: null,
    name: 'Tổng hợp số liệu', product_label: 'Bảng tổng hợp', base_points: 50, unit_label: 'bảng',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'weekly', interval: 1, weekdays: [3], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-ra-soat', scope: 'shared', owner_id: null,
    name: 'Rà soát văn bản nội bộ', product_label: 'Bản rà soát', base_points: 40, unit_label: 'bản',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'none', interval: 1, weekdays: [], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  },
  {
    id: 'cat-rieng-m1', scope: 'personal', owner_id: M1,
    name: 'Theo dõi hồ sơ của tôi', product_label: 'Bản ghi', base_points: 40, unit_label: 'bản',
    default_qty: 1, active: true, status: 'approved',
    recurrence: { freq: 'none', interval: 1, weekdays: [], day_of_month: null },
    source_item_id: null, created_at: isoNow()
  }
];

/** Đầu việc mẫu: trải đủ trạng thái quá hạn / hôm nay / sắp đến hạn / đã xong / đang làm. */
export const DEMO_TASKS = [
  {
    id: 't1', catalog_item_id: 'cat-bc-quy', title: 'Báo cáo quý',
    product_label: 'Báo cáo', base_points: 75, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M1, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(-3), status: 'in_progress',
    quality_level: null, rework_count: 0, reminder_count: 1, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't2', catalog_item_id: 'cat-bc-tuan', title: 'Báo cáo tuần',
    product_label: 'Báo cáo', base_points: 70, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M1, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: today(), status: 'in_progress',
    quality_level: null, rework_count: 0, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't3', catalog_item_id: 'cat-tong-hop', title: 'Tổng hợp số liệu',
    product_label: 'Bảng tổng hợp', base_points: 50, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M2, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(2), status: 'planned',
    quality_level: null, rework_count: 0, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't4', catalog_item_id: 'cat-hs-de-xuat', title: 'Hồ sơ đề xuất',
    product_label: 'Hồ sơ', base_points: 80, planned_qty: 1, done_qty: 1,
    on_time_qty: 1, late_qty: 0, assignee_id: M3, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(-5), status: 'done',
    quality_level: 'ok', rework_count: 0, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: daysFrom(-6) + 'T10:00:00Z'
  },
  {
    id: 't5', catalog_item_id: 'cat-bc-tuan', title: 'Báo cáo tuần',
    product_label: 'Báo cáo', base_points: 70, planned_qty: 1, done_qty: 1,
    on_time_qty: 1, late_qty: 0, assignee_id: M4, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(-7), status: 'done',
    quality_level: 'exceed', rework_count: 0, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: daysFrom(-8) + 'T09:00:00Z'
  },
  {
    id: 't6', catalog_item_id: 'cat-ra-soat', title: 'Rà soát văn bản nội bộ',
    product_label: 'Bản rà soát', base_points: 40, planned_qty: 2, done_qty: 1,
    on_time_qty: 1, late_qty: 0, assignee_id: M5, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(1), status: 'in_progress',
    quality_level: null, rework_count: 1, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't7', catalog_item_id: 'cat-kh-thang', title: 'Kế hoạch tháng',
    product_label: 'Kế hoạch', base_points: 60, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M6, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(3), status: 'planned',
    quality_level: null, rework_count: 0, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't8', catalog_item_id: 'cat-rieng-m1', title: 'Theo dõi hồ sơ của tôi',
    product_label: 'Bản ghi', base_points: 40, planned_qty: 3, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M1, assigned_by: null, created_by: M1,
    period_month: monthStart(), due_date: daysFrom(5), status: 'planned',
    quality_level: null, rework_count: 0, reminder_count: 0, note: '',
    source: 'self', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't9', catalog_item_id: 'cat-bc-tuan', title: 'Báo cáo tuần',
    product_label: 'Báo cáo', base_points: 70, planned_qty: 1, done_qty: 0,
    on_time_qty: 0, late_qty: 0, assignee_id: M2, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(-1), status: 'in_progress',
    quality_level: null, rework_count: 0, reminder_count: 2, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: null
  },
  {
    id: 't10', catalog_item_id: 'cat-bc-tuan', title: 'Báo cáo tuần',
    product_label: 'Báo cáo', base_points: 70, planned_qty: 1, done_qty: 1,
    on_time_qty: 1, late_qty: 0, assignee_id: M7, assigned_by: MGR, created_by: MGR,
    period_month: monthStart(), due_date: daysFrom(-4), status: 'done',
    quality_level: 'ok', rework_count: 2, reminder_count: 0, note: '',
    source: 'assigned', template_id: null, deleted_at: null,
    created_at: isoNow(), completed_at: daysFrom(-4) + 'T17:00:00Z'
  }
];

/** Bản ghi gốc của chế độ dữ liệu mẫu. */
export const demoInitialData = {
  profiles: DEMO_PROFILES,
  invites: [],
  catalog_items: DEMO_CATALOG,
  member_catalog: [],
  tasks: DEMO_TASKS,
  task_events: [],
  period_scores: [],
  group_settings: {
    late_mode: 'reminder',
    sensitive_ack: { show_once_per_session: true }
  }
};

/**
 * Tạo kho dữ liệu mẫu trong bộ nhớ.
 * Cùng giao diện đơn giản với store app dùng ở chế độ Supabase:
 *  - get() / getTable(name)
 *  - upsert(table, row) / remove(table, id)
 *  - subscribe(fn) → huỷ đăng ký
 *  - currentUser() → hồ sơ mặc định (manager đầu tiên)
 */
export function createDemoStore() {
  let data = JSON.parse(JSON.stringify(demoInitialData));
  const listeners = new Set();
  const notify = () => {
    for (const fn of listeners) {
      try { fn(); } catch (e) { console.error(e); }
    }
  };

  return {
    get() { return data; },
    getTable(name) { return data[name] || []; },
    upsert(table, row) {
      const arr = data[table] || (data[table] = []);
      const idx = arr.findIndex((r) => r.id === row.id);
      if (idx >= 0) arr[idx] = { ...arr[idx], ...row };
      else arr.push(row);
      notify();
    },
    remove(table, id) {
      data[table] = (data[table] || []).filter((r) => r.id !== id);
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    currentUser() {
      return data.profiles.find((p) => p.role === 'manager') || null;
    }
  };
}
