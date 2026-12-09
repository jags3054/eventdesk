'use client';

import Link from 'next/link';
import { LEAD_STATUSES, fmtDate, statusInfo } from '@/lib/format';

const LABELS = {
  enquiry_added: 'added a new enquiry',
  status_changed: 'changed the stage of',
  quotation_created: 'made a quotation for',
  quotation_sent: 'sent a quotation to',
  quotation_accepted: 'marked a quotation accepted for',
  quotation_rejected: 'marked a quotation rejected for',
  quotation_draft: 'moved a quotation back to draft for',
  task_done: 'completed a task',
  followup_done: 'completed a follow-up with',
  meeting_added: 'added a meeting',
  payment_received: 'recorded a payment from',
};

const DOT = {
  enquiry_added: 'bg-sky-500', status_changed: 'bg-amber-500', quotation_created: 'bg-violet-400',
  quotation_sent: 'bg-violet-600', quotation_accepted: 'bg-emerald-600', quotation_rejected: 'bg-rose-500',
  task_done: 'bg-emerald-500', followup_done: 'bg-teal-500', meeting_added: 'bg-brand-500', payment_received: 'bg-emerald-700',
};

function time(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function stageText(details) {
  const [a, b] = String(details || '').split(' → ');
  if (!b) return details;
  return `${statusInfo(LEAD_STATUSES, a).label} → ${statusInfo(LEAD_STATUSES, b).label}`;
}

// rows: activity_log rows with leads(id, customer_name) and quotations(id)
export default function ActivityFeed({ rows, team, groupByDay = true }) {
  const nameOf = (id) => team.find((m) => m.user_id === id)?.name || 'Someone';
  let lastDay = '';
  return (
    <ul className="space-y-0">
      {rows.map((a) => {
        const local = new Date(a.created_at);
        const dayKey = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
        const header = groupByDay && dayKey !== lastDay ? dayKey : null;
        lastDay = dayKey;
        const customer = a.leads ? <Link href={`/leads/${a.leads.id}`} className="font-medium text-brand-700 hover:underline">{a.leads.customer_name}</Link> : null;
        const quoteLink = a.quotation_id && a.quotations ? <Link href={`/quotations/${a.quotation_id}`} className="text-slate-500 hover:underline">({a.details})</Link> : null;
        let extra = null;
        if (a.action === 'status_changed') extra = <span className="text-slate-500"> ({stageText(a.details)})</span>;
        else if (a.action.startsWith('quotation_')) extra = quoteLink ? <> {quoteLink}</> : <span className="text-slate-500"> ({a.details})</span>;
        else if (['task_done', 'meeting_added', 'payment_received'].includes(a.action) && a.details) extra = <span className="text-slate-600">: {a.details}</span>;
        return (
          <li key={a.id}>
            {header && <div className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500 first:mt-0">{fmtDate(header, true)}</div>}
            <div className="flex items-start gap-3 py-1.5 text-sm">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[a.action] || 'bg-slate-400'}`} />
              <div className="min-w-0 flex-1">
                <strong>{nameOf(a.user_id)}</strong> {LABELS[a.action] || a.action.replace(/_/g, ' ')}{' '}
                {!['task_done', 'meeting_added'].includes(a.action) ? customer : null}
                {extra}
                {['task_done', 'meeting_added'].includes(a.action) && customer ? <span className="text-slate-500"> · {customer}</span> : null}
              </div>
              <span className="shrink-0 text-xs text-slate-400">{time(a.created_at)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
