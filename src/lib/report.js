// YÊU CẦU (KPI): điểm quý, năm là trung bình các tháng có việc KPI-MARK:70
import { computeTeam, selectTasks, averageOf, ratingOfTotal } from './scoring.js';

export function monthsOf(period, kind) {
  const year = period.slice(0, 4);
  const month = Number(period.slice(5, 7));
  const first = kind === 'quarter' ? Math.floor((month - 1) / 3) * 3 + 1 : 1;
  const count = kind === 'quarter' ? 3 : 12;
  return Array.from({ length: count }, (_, i) => `${year}-${String(first + i).padStart(2, '0')}`);
}

export function rangeScores(members, monthData, lateMode) {
  const found = new Map();
  for (const { month, tasks, scores } of monthData) {
    const active = members.filter((m) => selectTasks(tasks, { memberId: m.id, periodMonth: month }).length);
    for (const row of computeTeam(active, tasks, { periodMonth: month, scores, lateMode })) {
      if (!found.has(row.member.id)) found.set(row.member.id, []);
      found.get(row.member.id).push(row.computed);
    }
  }
  return members
    .filter((m) => found.has(m.id))
    .map((member) => {
      const list = found.get(member.id);
      const total = averageOf(list.map((c) => c.total));
      return { member, months: list.length, kpi: averageOf(list.map((c) => c.kpi)), total, rating: ratingOfTotal(total) };
    });
}
