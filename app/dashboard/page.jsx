'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getSettings, getTeam } from '@/lib/data';
import { useAuth } from '@/components/AppShell';
import { TaskList } from '@/components/Tasks';
import ActivityFeed from '@/components/ActivityFeed';
import { PLAN_STATUS, allocatePlan } from '@/lib/payments';
import {
  LEAD_STATUSES, addDays, daysFromToday, fmtDate, money, num, statusInfo, telLink, toISO, todayISO, whatsappLink,
} from '@/lib/format';
import { Badge, Card, Empty, ErrorBox, Spinner, Stat } from '@/components/ui';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Dashboard() {
  const { session, member, isAdmin } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const today = todayISO();
    const monthStart = today.slice(0, 8) + '01';
    const monthEnd = addDays(toISO(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)), -1);
    const me = session.user.id;

    const common = await Promise.all([
      getSettings().catch(() => null),
      supabase.from('followups').select('*, leads(id, customer_name, phone, status)').eq('done', false).lte('due_date', today).order('due_date'),
      supabase.from('leads').select('id, customer_name, event_type, event_date, event_end_date, venue, status')
        .gte('event_date', today).lte('event_date', addDays(today, 45)).in('status', ['confirmed', 'negotiating', 'quoted']).order('event_date'),
      supabase.from('meetings').select('*, leads(id, customer_name)').gte('meeting_date', today).lte('meeting_date', addDays(today, 7)).order('meeting_date'),
      supabase.from('tasks').select('*, leads(id, customer_name, event_date)').eq('done', false).or(`assigned_to.eq.${me},assigned_to.is.null`)
        .order('due_date', { ascending: true, nullsFirst: false }).limit(10),
      getTeam(),
    ]);
    const [settings, fu, ev, mt, tk, team] = common;
    const err = [fu, ev, mt, tk].find((r) => r.error);
    if (err) setError(err.error.message);
    const base = { settings, followups: fu.data || [], events: ev.data || [], meetings: mt.data || [], tasks: tk.data || [], team };

    if (!isAdmin) { setD(base); return; }

    // ---- Revenue (admin only) ----
    const sixAgo = toISO(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 6, 1));
    const [monthLeads, monthEvents, pays, booked, costs, openTasks, activity, plans] = await Promise.all([
      supabase.from('leads').select('id, status').gte('created_at', monthStart),
      supabase.from('leads').select('id, lead_deals(final_amount), event_costs(amount)').gte('event_date', monthStart).lte('event_date', monthEnd).in('status', ['confirmed', 'completed']),
      supabase.from('payments').select('amount, paid_on').gte('paid_on', sixAgo),
      supabase.from('leads').select('id, customer_name, event_date, lead_deals(final_amount), payments(amount)').in('status', ['confirmed', 'completed']),
      supabase.from('event_costs').select('amount, paid_amount'),
      supabase.from('tasks').select('id, assigned_to, due_date').eq('done', false),
      supabase.from('activity_log').select('*, leads(id, customer_name), quotations(id)').order('created_at', { ascending: false }).limit(12),
      supabase.from('payment_plan').select('*').order('sort'),
    ]);
    const ml = monthLeads.data || [];
    const confirmed = ml.filter((l) => ['confirmed', 'completed'].includes(l.status)).length;
    const meRows = monthEvents.data || [];
    const monthRevenue = meRows.reduce((s, l) => s + num(l.lead_deals?.final_amount), 0);
    const monthCost = meRows.reduce((s, l) => s + (l.event_costs || []).reduce((a, c) => a + num(c.amount), 0), 0);
    const payRows = pays.data || [];
    const received = payRows.filter((p) => p.paid_on >= monthStart).reduce((s, p) => s + num(p.amount), 0);
    const toCollect = (booked.data || []).reduce((s, l) => {
      const bal = num(l.lead_deals?.final_amount) - (l.payments || []).reduce((a, p) => a + num(p.amount), 0);
      return s + Math.max(0, bal);
    }, 0);
    const dueSoon = [];
    for (const l of booked.data || []) {
      const received = (l.payments || []).reduce((a, p) => a + num(p.amount), 0);
      for (const inst of allocatePlan((plans.data || []).filter((p) => p.lead_id === l.id), received)) {
        if (['overdue', 'due'].includes(inst.status)) dueSoon.push({ ...inst, lead: l });
      }
    }
    dueSoon.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
    const vendorDue = (costs.data || []).reduce((s, c) => s + Math.max(0, num(c.amount) - num(c.paid_amount)), 0);

    const months = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, 1);
      const key = toISO(dt).slice(0, 7);
      months.push({ key, label: SHORT_MONTHS[dt.getMonth()], value: payRows.filter((p) => (p.paid_on || '').startsWith(key)).reduce((s, p) => s + num(p.amount), 0) });
    }

    const teamLoad = team.filter((m) => m.active).map((m) => {
      const mine = (openTasks.data || []).filter((t) => t.assigned_to === m.user_id);
      return { ...m, open: mine.length, late: mine.filter((t) => t.due_date && daysFromToday(t.due_date) < 0).length };
    });

    setD({
      ...base,
      newCount: ml.length, confirmedCount: confirmed, open: ml.filter((l) => ['new', 'quoted', 'negotiating'].includes(l.status)).length,
      monthRevenue, monthProfit: monthRevenue - monthCost, monthEventCount: meRows.length,
      received, toCollect, vendorDue, months, teamLoad, activity: activity.data || [], dueSoon,
    });
  }, [isAdmin, session]);

  useEffect(() => { load(); }, [load]);

  if (!d) return error ? <ErrorBox error={error} /> : <Spinner />;

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const conversion = d.newCount ? Math.round((d.confirmedCount / d.newCount) * 100) : 0;
  const maxMonth = Math.max(1, ...(d.months || []).map((m) => m.value));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{greet}{member.name ? `, ${member.name.split(' ')[0]}` : ''}</h1>
          <p className="text-sm text-slate-500">{fmtDate(todayISO(), true)}{d.settings?.business_name ? ` · ${d.settings.business_name}` : ''}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/leads/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">+ New enquiry</Link>
          {<Link href="/quotations/new" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">+ Quotation</Link>}
        </div>
      </div>
      <ErrorBox error={error} />

      {isAdmin && (
        <>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Revenue this month</h2>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Events revenue" value={money(d.monthRevenue)} sub={`${d.monthEventCount} event${d.monthEventCount === 1 ? '' : 's'} this month`} />
            <Stat label="Profit" value={money(d.monthProfit)} sub="Revenue − vendor costs" tone={d.monthProfit >= 0 ? 'good' : 'bad'} />
            <Stat label="Received" value={money(d.received)} sub="Payments this month" tone="good" />
            <Stat label="To collect" value={money(d.toCollect)} sub={`Vendors to pay ${money(d.vendorDue)}`} tone="warn" />
          </div>
          <div className="mb-6 grid gap-4 lg:grid-cols-3">
            <Card title="Payments received, last 6 months" className="lg:col-span-2">
              <div className="flex h-40 items-end gap-3">
                {d.months.map((m) => (
                  <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[11px] text-slate-500">{m.value ? money(m.value).replace('.00', '') : ''}</span>
                    <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(2, (m.value / maxMonth) * 110)}px` }} />
                    <span className="text-xs text-slate-600">{m.label}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card title="Enquiries this month">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span>New enquiries</span><strong>{d.newCount}</strong></div>
                <div className="flex justify-between"><span>Still open</span><strong>{d.open}</strong></div>
                <div className="flex justify-between"><span>Confirmed</span><strong className="text-emerald-700">{d.confirmedCount}</strong></div>
                <div className="flex justify-between border-t border-slate-100 pt-2"><span>Conversion</span><strong>{conversion}%</strong></div>
              </div>
            </Card>
          </div>
        </>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {isAdmin && (
          <Card title={`Payments to collect this week (${d.dueSoon.length})`} className="lg:col-span-2" action={<Link href="/payments" className="text-sm font-medium text-brand-700">Payments</Link>}>
            {d.dueSoon.length === 0 ? <Empty>No instalments overdue or due in the next 7 days.</Empty> : (
              <ul className="divide-y divide-slate-100">
                {d.dueSoon.slice(0, 8).map((x) => (
                  <li key={x.id}>
                    <Link href={`/leads/${x.lead.id}?tab=payments`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2"><span className="truncate font-medium">{x.lead.customer_name}</span><Badge className={`shrink-0 ${PLAN_STATUS[x.status].color}`}>{PLAN_STATUS[x.status].label}</Badge></div>
                        <div className="truncate text-sm text-slate-500">{x.label}{x.due_date ? ` · due ${fmtDate(x.due_date)}` : ''}</div>
                      </div>
                      <span className="shrink-0 font-semibold text-amber-700">{money(x.remaining)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Card title={`My tasks (${d.tasks.length})`} action={<Link href="/tasks" className="text-sm font-medium text-brand-700">All tasks</Link>}>
          {d.tasks.length === 0 ? <Empty>No open tasks for you.</Empty> : <TaskList tasks={d.tasks} team={d.team} onChange={load} />}
        </Card>

        <Card title={`Call today (${d.followups.length})`} action={<Link href="/followups" className="text-sm font-medium text-brand-700">All follow-ups</Link>}>
          {d.followups.length === 0 ? <Empty>No follow-ups due.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {d.followups.slice(0, 8).map((f) => {
                const late = daysFromToday(f.due_date) < 0;
                return (
                  <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
                    <Link href={`/leads/${f.leads?.id}`} className="min-w-0">
                      <div className="font-medium">{f.leads?.customer_name}</div>
                      <div className={`truncate text-sm ${late ? 'text-rose-700' : 'text-slate-500'}`}>
                        {late ? `Overdue since ${fmtDate(f.due_date)} · ` : ''}{f.note || 'Follow up'}
                      </div>
                    </Link>
                    {f.leads?.phone && (
                      <div className="flex shrink-0 gap-1">
                        <a href={telLink(f.leads.phone)} className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm">Call</a>
                        <a href={whatsappLink(f.leads.phone, `Namaste ${f.leads.customer_name}, `)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-2.5 py-1 text-sm text-white">WA</a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Upcoming events (45 days)" action={<Link href="/calendar" className="text-sm font-medium text-brand-700">Calendar</Link>}>
          {d.events.length === 0 ? <Empty>No upcoming events.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {d.events.slice(0, 8).map((e) => {
                const st = statusInfo(LEAD_STATUSES, e.status);
                const days = daysFromToday(e.event_date);
                return (
                  <li key={e.id}>
                    <Link href={`/leads/${e.id}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{e.customer_name}</span>
                          <Badge className={st.color}>{st.label}</Badge>
                        </div>
                        <div className="truncate text-sm text-slate-500">{[e.event_type, e.venue].filter(Boolean).join(' · ')}</div>
                      </div>
                      <div className="shrink-0 text-right text-sm">
                        <div className="font-medium">{fmtDate(e.event_date)}</div>
                        <div className="text-xs text-slate-500">{days === 0 ? 'Today' : `in ${days} days`}</div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Meetings this week">
          {d.meetings.length === 0 ? <Empty>No meetings in the next 7 days.</Empty> : (
            <ul className="space-y-2">
              {d.meetings.map((m) => (
                <li key={m.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="font-medium">{m.title}</div>
                  <div className="text-sm text-slate-500">{fmtDate(m.meeting_date, true)}{m.meeting_time ? ` · ${m.meeting_time}` : ''}{m.location ? ` · ${m.location}` : ''}</div>
                  {m.leads && <Link href={`/leads/${m.leads.id}`} className="text-sm text-brand-700">{m.leads.customer_name}</Link>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {isAdmin && (
          <Card title="Recent team activity" className="lg:col-span-2" action={<Link href="/activity" className="text-sm font-medium text-brand-700">See all</Link>}>
            {d.activity.length === 0 ? <Empty>Activity appears here as your team works.</Empty> : <ActivityFeed rows={d.activity} team={d.team} />}
          </Card>
        )}

        {isAdmin && d.teamLoad.length > 1 && (
          <Card title="Team work" className="lg:col-span-2" action={<Link href="/team" className="text-sm font-medium text-brand-700">Team</Link>}>
            <ul className="grid gap-2 sm:grid-cols-3">
              {d.teamLoad.map((m) => (
                <li key={m.user_id} className="rounded-lg border border-slate-200 p-3">
                  <div className="font-medium">{m.name || m.login}</div>
                  <div className="text-sm text-slate-500">
                    {m.open} open task{m.open === 1 ? '' : 's'}{m.late ? <span className="ml-1 font-semibold text-rose-700">· {m.late} overdue</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
