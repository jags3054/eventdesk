'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LEAD_STATUSES, addDays, daysFromToday, fmtDate, statusInfo, telLink, todayISO, whatsappLink } from '@/lib/format';
import { Badge, Empty, ErrorBox, PageHeader, Spinner } from '@/components/ui';

export default function FollowupsPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(async () => {
    let q = supabase.from('followups').select('*, leads(id, customer_name, phone, event_type, event_date, status)').order('due_date');
    if (!showDone) q = q.eq('done', false);
    else q = q.eq('done', true).gte('due_date', addDays(todayISO(), -30));
    const { data, error } = await q;
    if (error) setError(error.message);
    setRows(data || []);
  }, [showDone]);

  useEffect(() => { load(); }, [load]);

  const markDone = async (f) => {
    await supabase.from('followups').update({ done: !f.done, done_at: f.done ? null : new Date().toISOString() }).eq('id', f.id);
    load();
  };
  const snooze = async (f, days) => {
    await supabase.from('followups').update({ due_date: addDays(todayISO(), days) }).eq('id', f.id);
    load();
  };

  const groups = { Overdue: [], Today: [], Tomorrow: [], 'This week': [], Later: [] };
  for (const f of rows || []) {
    if (showDone) break;
    const d = daysFromToday(f.due_date);
    if (d < 0) groups.Overdue.push(f);
    else if (d === 0) groups.Today.push(f);
    else if (d === 1) groups.Tomorrow.push(f);
    else if (d <= 7) groups['This week'].push(f);
    else groups.Later.push(f);
  }

  return (
    <>
      <PageHeader
        title="Follow-ups"
        subtitle="Who to call today so no enquiry is forgotten"
        actions={
          <button onClick={() => setShowDone(!showDone)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">
            {showDone ? 'Show pending' : 'Show done (last 30 days)'}
          </button>
        }
      />
      <ErrorBox error={error} />
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <Empty>{showDone ? 'Nothing completed recently.' : 'All caught up. Follow-ups are added automatically when you send a quotation.'}</Empty>
        </div>
      ) : showDone ? (
        <List rows={rows} markDone={markDone} snooze={snooze} />
      ) : (
        <div className="space-y-5">
          {Object.entries(groups).filter(([, list]) => list.length).map(([name, list]) => (
            <div key={name}>
              <h2 className={`mb-2 text-sm font-semibold uppercase tracking-wide ${name === 'Overdue' ? 'text-rose-700' : 'text-slate-500'}`}>
                {name} ({list.length})
              </h2>
              <List rows={list} markDone={markDone} snooze={snooze} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function List({ rows, markDone, snooze }) {
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {rows.map((f) => {
        const l = f.leads || {};
        const st = statusInfo(LEAD_STATUSES, l.status);
        return (
          <li key={f.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
            <input type="checkbox" checked={f.done} onChange={() => markDone(f)} className="mt-1 h-5 w-5 accent-brand-600" title="Mark done" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/leads/${l.id}`} className="font-semibold hover:underline">{l.customer_name}</Link>
                <Badge className={st.color}>{st.label}</Badge>
              </div>
              <div className="text-sm text-slate-600">{f.note || 'Follow up'}</div>
              <div className="text-xs text-slate-500">
                Due {fmtDate(f.due_date, true)}{l.event_date ? ` · Event ${fmtDate(l.event_date)}` : ''}
              </div>
            </div>
            <div className="flex w-full flex-wrap gap-1.5 sm:w-auto">
              {l.phone && (
                <>
                  <a href={telLink(l.phone)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">Call</a>
                  <a href={whatsappLink(l.phone, `Namaste ${l.customer_name}, `)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white">WhatsApp</a>
                </>
              )}
              {!f.done && (
                <>
                  <button onClick={() => snooze(f, 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">Tomorrow</button>
                  <button onClick={() => snooze(f, 3)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">+3 days</button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
