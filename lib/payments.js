import { daysFromToday, num } from './format';

// Applies the money received so far to the plan instalments, in order.
// Returns each instalment with paid / remaining / status.
export function allocatePlan(plan, received) {
  let left = num(received);
  return [...(plan || [])]
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    .map((p) => {
      const amount = num(p.amount);
      const paid = Math.min(amount, Math.max(0, left));
      left -= paid;
      const remaining = amount - paid;
      const d = p.due_date ? daysFromToday(p.due_date) : null;
      let status = 'upcoming';
      if (remaining <= 0.5) status = 'paid';
      else if (d !== null && d < 0) status = 'overdue';
      else if (d !== null && d <= 7) status = 'due';
      else if (paid > 0) status = 'part';
      return { ...p, paid, remaining, status, days: d };
    });
}

export const PLAN_STATUS = {
  paid: { label: 'Paid', color: 'bg-emerald-100 text-emerald-800' },
  part: { label: 'Part paid', color: 'bg-sky-100 text-sky-800' },
  due: { label: 'Due soon', color: 'bg-amber-100 text-amber-800' },
  overdue: { label: 'Overdue', color: 'bg-rose-100 text-rose-700' },
  upcoming: { label: 'Upcoming', color: 'bg-slate-100 text-slate-700' },
};
