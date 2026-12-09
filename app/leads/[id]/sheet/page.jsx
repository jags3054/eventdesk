'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSettings, getTeam } from '@/lib/data';
import { addDays, fmtDate, telLink } from '@/lib/format';
import { rich } from '@/components/QuotationDocument';
import PrintBar from '@/components/PrintBar';
import { Button, ErrorBox, Input, Spinner } from '@/components/ui';

// A typical day; added with one click and then edited
const STANDARD_DAY = [
  ['7:00 AM', 'Decor team reaches venue, setup starts'],
  ['10:00 AM', 'Light and sound setup, sound check'],
  ['12:00 PM', 'Caterer arrives, counters set up'],
  ['3:00 PM', 'Final décor check with photos to client'],
  ['5:00 PM', 'Team in position, welcome desk ready'],
  ['6:00 PM', 'Guests start arriving'],
  ['8:00 PM', 'Main programme'],
  ['9:00 PM', 'Dinner service'],
  ['11:00 PM', 'Pack up, collect rented items, check for damage'],
];

function eventDays(lead) {
  if (!lead?.event_date) return [];
  const days = [lead.event_date];
  if (lead.event_end_date) {
    let d = lead.event_date;
    while (d < lead.event_end_date && days.length < 10) { d = addDays(d, 1); days.push(d); }
  }
  return days;
}

export default function DaySheetPage() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [row, setRow] = useState({ day_date: '', time_text: '', activity: '', person: '' });

  const load = useCallback(async () => {
    const [l, sch, tk, team, ven, qs, mt, settings] = await Promise.all([
      supabase.from('leads').select('*').eq('id', id).single(),
      supabase.from('event_schedule').select('*').eq('lead_id', id).order('day_date', { ascending: true, nullsFirst: true }).order('sort').order('created_at'),
      supabase.from('tasks').select('*').eq('lead_id', id).order('done').order('due_date', { ascending: true, nullsFirst: false }),
      getTeam(),
      supabase.rpc('get_event_vendors', { p_lead: id }),
      supabase.from('quotations').select('id, status, quote_number, version, client_title, created_at, quotation_items(*)').eq('lead_id', id).order('created_at', { ascending: false }),
      supabase.from('meetings').select('*').eq('lead_id', id).order('meeting_date'),
      getSettings().catch(() => ({})),
    ]);
    if (l.error) return setError(l.error.message);
    if (sch.error) setError(sch.error.message.includes('event_schedule') ? 'Run supabase/upgrade-v7.sql in Supabase to use the schedule.' : sch.error.message);
    const quotes = qs.data || [];
    const quote = quotes.find((q) => q.status === 'accepted') || quotes[0] || null;
    setD({
      lead: l.data, schedule: sch.data || [], tasks: tk.data || [], team, vendors: ven.data || [],
      quote, meetings: mt.data || [], settings,
    });
    setRow((r) => ({ ...r, day_date: r.day_date || l.data.event_date || '' }));
    document.title = `Day sheet - ${l.data.customer_name}`;
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error && !d) return <ErrorBox error={error} />;
  if (!d) return <Spinner />;

  const { lead, schedule, tasks, team, vendors, quote, settings } = d;
  const days = eventDays(lead);
  const nameOf = (uid) => team.find((m) => m.user_id === uid)?.name || 'Anyone';

  // People working on this event (assigned tasks), with phone numbers
  const crewIds = [...new Set(tasks.map((t) => t.assigned_to).filter(Boolean))];
  const crew = team.filter((m) => crewIds.includes(m.user_id));

  const addRow = async (e) => {
    e.preventDefault();
    if (!row.activity.trim()) return;
    const { error } = await supabase.from('event_schedule').insert({
      lead_id: id, day_date: row.day_date || null, time_text: row.time_text || null,
      activity: row.activity.trim(), person: row.person || null, sort: schedule.length,
    });
    if (error) return setError(error.message);
    setRow((r) => ({ ...r, time_text: '', activity: '', person: '' }));
    load();
  };
  const addStandard = async () => {
    const targets = days.length ? days : [null];
    const rows = targets.flatMap((day, di) => STANDARD_DAY.map(([time, act], i) => ({
      lead_id: id, day_date: day, time_text: time, activity: act, sort: di * 100 + i,
    })));
    const { error } = await supabase.from('event_schedule').insert(rows);
    if (error) setError(error.message);
    load();
  };
  const removeRow = async (r) => {
    await supabase.from('event_schedule').delete().eq('id', r.id);
    load();
  };
  const toggleTask = async (t) => {
    const { error } = await supabase.from('tasks').update({ done: !t.done, done_at: t.done ? null : new Date().toISOString() }).eq('id', t.id);
    if (error) setError('Only the assigned person or an admin can tick this task.');
    load();
  };

  // Group schedule rows by day
  const byDay = [];
  for (const r of schedule) {
    const k = r.day_date || '';
    let g = byDay.find((x) => x.day === k);
    if (!g) { g = { day: k, rows: [] }; byDay.push(g); }
    g.rows.push(r);
  }

  // What we provide, from the quotation (no amounts)
  const sections = [];
  for (const it of [...(quote?.quotation_items || [])].sort((a, b) => a.sort - b.sort)) {
    let s = sections.find((x) => x.name === it.section);
    if (!s) { s = { name: it.section || 'Other', items: [] }; sections.push(s); }
    if (it.title || it.details) s.items.push(it);
  }

  const H2 = ({ children }) => <h2 className="mb-2 mt-6 border-b-2 border-slate-800 pb-1 text-base font-bold uppercase tracking-wide">{children}</h2>;

  return (
    <div>
      <div className="no-print mb-2 text-sm"><Link href={`/leads/${id}`} className="text-slate-500 hover:underline">&larr; {lead.customer_name}</Link></div>
      <PrintBar hint={false}>
        {schedule.length === 0 && <Button variant="secondary" onClick={addStandard}>Add standard timeline</Button>}
      </PrintBar>
      <ErrorBox error={error} />

      <div className="mx-auto max-w-[210mm] bg-white p-6 text-[14px] text-slate-900 shadow-md sm:p-10 print:max-w-none print:p-[12mm] print:shadow-none">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-300 pb-3">
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-500">{settings?.business_name} · Event day sheet</div>
            <h1 className="text-2xl font-bold">{rich(quote?.client_title || lead.customer_name)}</h1>
            <div className="text-slate-700">{[lead.event_type, lead.guests && `${lead.guests} guests`].filter(Boolean).join(' · ')}</div>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{lead.event_date ? fmtDate(lead.event_date, true) : 'Date not set'}{lead.event_end_date ? ` – ${fmtDate(lead.event_end_date, true)}` : ''}</div>
            {lead.event_time && <div>{lead.event_time}</div>}
            {lead.venue && <div>{lead.venue}</div>}
          </div>
        </div>

        {/* Contacts */}
        <H2>Contacts</H2>
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <div><span className="text-slate-500">Customer:</span> <strong>{lead.customer_name}</strong>{lead.phone && <> · <a href={telLink(lead.phone)} className="text-brand-700 print:text-black">{lead.phone}</a></>}</div>
          {settings?.phone && <div><span className="text-slate-500">Office:</span> {settings.phone}</div>}
          {crew.map((m) => (
            <div key={m.user_id}><span className="text-slate-500">Team:</span> {m.name}{m.phone && <> · <a href={telLink(m.phone)} className="text-brand-700 print:text-black">{m.phone}</a></>}</div>
          ))}
        </div>

        {/* Schedule */}
        <H2>Schedule</H2>
        {byDay.length === 0 && <p className="text-sm text-slate-500">No schedule yet. Add rows below or press "Add standard timeline".</p>}
        {byDay.map((g) => (
          <div key={g.day} className="mb-3" style={{ breakInside: 'avoid' }}>
            {g.day && <div className="mb-1 font-semibold">{fmtDate(g.day, true)}</div>}
            <table className="w-full border-collapse text-[13px]">
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-200">
                    <td className="w-24 py-1 pr-2 align-top font-semibold whitespace-nowrap">{r.time_text || ''}</td>
                    <td className="py-1 pr-2 align-top">{r.activity}</td>
                    <td className="w-40 py-1 pr-2 align-top text-slate-600">{r.person || ''}</td>
                    <td className="no-print w-8 py-1 text-right align-top"><button onClick={() => removeRow(r)} className="text-slate-400 hover:text-rose-600">&times;</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <form onSubmit={addRow} className="no-print mt-2 grid grid-cols-12 gap-2 rounded-lg bg-slate-50 p-2">
          <div className="col-span-6 sm:col-span-3">
            {days.length > 1 ? (
              <select className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm" value={row.day_date} onChange={(e) => setRow({ ...row, day_date: e.target.value })}>
                {days.map((dd) => <option key={dd} value={dd}>{fmtDate(dd, true)}</option>)}
              </select>
            ) : (
              <Input type="date" value={row.day_date} onChange={(e) => setRow({ ...row, day_date: e.target.value })} />
            )}
          </div>
          <div className="col-span-6 sm:col-span-2"><Input value={row.time_text} onChange={(e) => setRow({ ...row, time_text: e.target.value })} placeholder="Time" /></div>
          <div className="col-span-12 sm:col-span-4"><Input value={row.activity} onChange={(e) => setRow({ ...row, activity: e.target.value })} placeholder="What happens" /></div>
          <div className="col-span-8 sm:col-span-2"><Input value={row.person} onChange={(e) => setRow({ ...row, person: e.target.value })} placeholder="Who" /></div>
          <div className="col-span-4 sm:col-span-1"><Button type="submit" className="w-full">Add</Button></div>
        </form>

        {/* Vendors */}
        <H2>Vendors</H2>
        {vendors.length === 0 ? <p className="text-sm text-slate-500">No vendors added to this event yet (admin adds them under Vendor costs).</p> : (
          <table className="w-full border-collapse text-[13px]">
            <tbody>
              {vendors.map((v, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="py-1 pr-2 font-semibold">{v.name}</td>
                  <td className="py-1 pr-2 text-slate-600">{v.category || ''}</td>
                  <td className="py-1 pr-2">{v.work}</td>
                  <td className="py-1 text-right whitespace-nowrap">{v.phone ? <a href={telLink(v.phone)} className="text-brand-700 print:text-black">{v.phone}</a> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* What we provide */}
        <H2>What we are providing{quote ? ` (quotation ${quote.quote_number}${quote.version > 1 ? ` v${quote.version}` : ''}${quote.status === 'accepted' ? '' : ', not yet accepted'})` : ''}</H2>
        {sections.length === 0 ? <p className="text-sm text-slate-500">No quotation yet.</p> : (
          <div className="space-y-3">
            {sections.map((s) => (
              <div key={s.name} style={{ breakInside: 'avoid' }}>
                <div className="font-bold">{s.name}</div>
                <ul className="ml-4 list-disc text-[13px]">
                  {s.items.map((it) => (
                    <li key={it.id}>
                      {it.title && <span className={it.style !== 'normal' ? 'font-semibold' : ''}>{rich(it.title)}</span>}
                      {it.details && <span className="text-slate-600"> {it.title ? '— ' : ''}{it.details.split('\n').filter((x) => x.trim()).join(', ')}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Tasks */}
        <H2>Checklist</H2>
        {tasks.length === 0 ? <p className="text-sm text-slate-500">No tasks for this event.</p> : (
          <ul className="space-y-1 text-[13px]">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-start gap-2">
                <input type="checkbox" checked={t.done} onChange={() => toggleTask(t)} className="mt-0.5 h-4 w-4 accent-brand-600" />
                <span className={t.done ? 'text-slate-400 line-through' : ''}>{t.title}</span>
                <span className="ml-auto shrink-0 text-slate-500">{nameOf(t.assigned_to)}{t.due_date ? ` · ${fmtDate(t.due_date)}` : ''}</span>
              </li>
            ))}
          </ul>
        )}

        {lead.notes && (
          <>
            <H2>Notes</H2>
            <p className="whitespace-pre-wrap text-[13px]">{lead.notes}</p>
          </>
        )}
      </div>
    </div>
  );
}
