'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LEAD_STATUSES, fmtDate, monthName, statusInfo, toISO, todayISO } from '@/lib/format';
import { Button, ErrorBox, PageHeader } from '@/components/ui';
import MeetingModal from '@/components/MeetingModal';

const DOT = {
  new: 'bg-sky-500', quoted: 'bg-violet-500', negotiating: 'bg-amber-500',
  confirmed: 'bg-emerald-600', completed: 'bg-slate-400',
};

export default function CalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [events, setEvents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [leads, setLeads] = useState([]);
  const [selected, setSelected] = useState(todayISO());
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);

  const first = new Date(year, month, 1);
  const startISO = toISO(first);
  const endISO = toISO(new Date(year, month + 1, 0));

  const load = useCallback(async () => {
    const [e, m, l] = await Promise.all([
      supabase.from('leads').select('id, customer_name, event_type, event_date, event_end_date, event_time, venue, status').lte('event_date', endISO).or(`event_date.gte.${startISO},event_end_date.gte.${startISO}`).neq('status', 'lost'),
      supabase.from('meetings').select('*, leads(id, customer_name)').gte('meeting_date', startISO).lte('meeting_date', endISO),
      supabase.from('leads').select('id, customer_name').neq('status', 'lost').order('customer_name'),
    ]);
    if (e.error || m.error) setError((e.error || m.error).message);
    setEvents(e.data || []);
    setMeetings(m.data || []);
    setLeads(l.data || []);
  }, [startISO, endISO]);

  useEffect(() => { load(); }, [load]);

  const shift = (d) => {
    const dt = new Date(year, month + d, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };

  // Build the grid (weeks start on Monday)
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toISO(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);

  const eventsOn = (iso) => events.filter((e) => e.event_date <= iso && iso <= (e.event_end_date || e.event_date));
  const meetingsOn = (iso) => meetings.filter((m) => m.meeting_date === iso);
  const today = todayISO();
  const dayEvents = eventsOn(selected);
  const dayMeetings = meetingsOn(selected);

  const removeMeeting = async (m) => {
    if (!confirm('Delete this meeting?')) return;
    await supabase.from('meetings').delete().eq('id', m.id);
    load();
  };

  return (
    <>
      <PageHeader title="Calendar" subtitle="Events and meetings by date" actions={<Button onClick={() => setModal(true)}>+ Meeting</Button>} />
      <ErrorBox error={error} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => shift(-1)} className="rounded-lg px-3 py-1.5 text-lg hover:bg-slate-100" aria-label="Previous month">&lsaquo;</button>
            <div className="text-center">
              <div className="font-semibold">{monthName(month)} {year}</div>
              <button onClick={() => { setYear(now.getFullYear()); setMonth(now.getMonth()); setSelected(today); }} className="text-xs text-brand-700">Today</button>
            </div>
            <button onClick={() => shift(1)} className="rounded-lg px-3 py-1.5 text-lg hover:bg-slate-100" aria-label="Next month">&rsaquo;</button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((iso, i) => {
              if (!iso) return <div key={i} />;
              const ev = eventsOn(iso);
              const mt = meetingsOn(iso);
              const isSel = iso === selected;
              return (
                <button
                  key={iso}
                  onClick={() => setSelected(iso)}
                  className={`flex min-h-[64px] flex-col items-stretch rounded-lg border p-1 text-left sm:min-h-[84px] ${
                    isSel ? 'border-brand-600 bg-brand-50' : 'border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <span className={`text-xs font-semibold ${iso === today ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white' : 'text-slate-700'}`}>
                    {Number(iso.slice(8))}
                  </span>
                  <span className="mt-0.5 hidden space-y-0.5 sm:block">
                    {ev.slice(0, 2).map((e) => (
                      <span key={e.id} className="flex items-center gap-1 truncate text-[11px] text-slate-700">
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[e.status] || 'bg-slate-400'}`} />
                        <span className="truncate">{e.customer_name}</span>
                      </span>
                    ))}
                    {mt.slice(0, 1).map((m) => <span key={m.id} className="block truncate text-[11px] text-brand-700">&#9679; {m.title}</span>)}
                    {ev.length + mt.length > 3 && <span className="block text-[10px] text-slate-500">+{ev.length + mt.length - 3} more</span>}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                    {ev.map((e) => <span key={e.id} className={`h-1.5 w-1.5 rounded-full ${DOT[e.status] || 'bg-slate-400'}`} />)}
                    {mt.map((m) => <span key={m.id} className="h-1.5 w-1.5 rounded-full bg-brand-600" />)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
            {LEAD_STATUSES.filter((s) => DOT[s.value]).map((s) => (
              <span key={s.value} className="flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${DOT[s.value]}`} />{s.label}</span>
            ))}
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-600" />Meeting</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{fmtDate(selected, true)}</h2>
            <button onClick={() => setModal(true)} className="text-sm font-medium text-brand-700">+ Meeting</button>
          </div>
          {dayEvents.length === 0 && dayMeetings.length === 0 && <p className="text-sm text-slate-500">Nothing on this day. The date is free.</p>}
          {dayEvents.length > 0 && (
            <>
              <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Events</h3>
              <ul className="mb-4 space-y-2">
                {dayEvents.map((e) => {
                  const st = statusInfo(LEAD_STATUSES, e.status);
                  return (
                    <li key={e.id}>
                      <Link href={`/leads/${e.id}`} className="block rounded-lg border border-slate-200 p-2 hover:bg-slate-50">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{e.customer_name}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] ${st.color}`}>{st.label}</span>
                        </div>
                        <div className="text-sm text-slate-500">{[e.event_type, e.event_time, e.venue].filter(Boolean).join(' · ')}</div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {dayMeetings.length > 0 && (
            <>
              <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Meetings</h3>
              <ul className="space-y-2">
                {dayMeetings.map((m) => (
                  <li key={m.id} className="rounded-lg border border-slate-200 p-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{m.title}</span>
                      <button onClick={() => removeMeeting(m)} className="text-xs text-slate-400 hover:text-rose-600">Delete</button>
                    </div>
                    <div className="text-sm text-slate-500">{[m.meeting_time, m.location].filter(Boolean).join(' · ')}</div>
                    {m.leads && <Link href={`/leads/${m.leads.id}`} className="text-sm text-brand-700">{m.leads.customer_name}</Link>}
                    {m.notes && <div className="mt-1 text-sm text-slate-600">{m.notes}</div>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <MeetingModal open={modal} onClose={() => setModal(false)} leads={leads} defaultDate={selected} onSaved={() => { setModal(false); load(); }} />
    </>
  );
}
