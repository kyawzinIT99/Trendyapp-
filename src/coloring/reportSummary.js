// Adds up the daily totals for the owner's report. Days are Bangkok days, written 2026-12-28.
export const dayBefore = (day, back) => new Date(Date.parse(day + 'T00:00:00Z') - back * 86400000).toISOString().slice(0, 10);

export function sumActions(rows, today) {
  const week = dayBefore(today, 6), sums = {};
  for (const { day, action, n } of rows) {
    const s = sums[action] ||= { today: 0, week: 0, month: 0 };
    s.month += n;
    if (day >= week) s.week += n;
    if (day === today) s.today += n;
  }
  return sums;
}
export function actionsByDay(rows, today, wanted = () => true) {
  return Array.from({ length: 30 }, (_, i) => {
    const day = dayBefore(today, 29 - i);
    return { date: new Date(day + 'T12:00:00'), count: rows.reduce((sum, r) => sum + (r.day === day && wanted(r.action) ? r.n : 0), 0) };
  });
}
