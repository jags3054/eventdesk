'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getSettings } from '@/lib/data';
import { PAYMENT_MODES, fmtDate, money, num, todayISO, whatsappLink } from '@/lib/format';
import { Badge, Empty, ErrorBox, PageHeader, Spinner, Stat, Tabs } from '@/components/ui';
import { PLAN_STATUS, allocatePlan } from '@/lib/payments';

export default function PaymentsPage() {
  const [leads, setLeads] = useState(null);
  const [recent, setRecent] = useState([]);
  const [vendorDues, setVendorDues] = useState([]);
  const [settings, setSettings] = useState(null);
  const [thisMonth, setThisMonth] = useState(0);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('due');

  useEffect(() => {
    (async () => {
      const monthStart = todayISO().slice(0, 8) + '01';
      const [l, p, c, s, mp, pl] = await Promise.all([
        supabase.from('leads').select('id, customer_name, phone, event_type, event_date, status, lead_deals(final_amount), payments(amount)').in('status', ['confirmed', 'completed']).order('event_date'),
        supabase.from('payments').select('*, leads(id, customer_name)').order('paid_on', { ascending: false }).limit(30),
        supabase.from('event_costs').select('*, vendors(name, phone), leads(id, customer_name, event_date)'),
        getSettings().catch(() => null),
        supabase.from('payments').select('amount').gte('paid_on', monthStart),
        supabase.from('payment_plan').select('*').order('sort'),
      ]);
      const err = [l, p, c].find((r) => r.error);
      if (err) setError(err.error.message);
      setLeads(l.data || []);
      setRecent(p.data || []);
      setVendorDues((c.data || []).filter((x) => num(x.amount) - num(x.paid_amount) > 0));
      setSettings(s);
      setThisMonth((mp.data || []).reduce((sum, x) => sum + num(x.amount), 0));
      setPlans(pl.data || []);
    })();
  }, []);

  const rows = useMemo(
    () =>
      (leads || []).map((l) => {
        const received = (l.payments || []).reduce((s, p) => s + num(p.amount), 0);
        const total = num(l.lead_deals?.final_amount);
        return { ...l, received, total, balance: total - received };
      }),
    [leads]
  );

  // Unpaid instalments that are overdue or due in the next 15 days
  const dueRows = useMemo(() => {
    const out = [];
    for (const r of rows) {
      const leadPlan = plans.filter((p) => p.lead_id === r.id);
      for (const inst of allocatePlan(leadPlan, r.received)) {
        if (inst.status === 'paid') continue;
        if (inst.days === null || inst.days <= 15) out.push({ ...inst, lead: r });
      }
    }
    return out.sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  }, [rows, plans]);

  if (!leads) return error ? <ErrorBox error={error} /> : <Spinner />;

  const pending = rows.filter((r) => r.balance > 0);
  const totalDue = pending.reduce((s, r) => s + r.balance, 0);
  const totalVendorDue = vendorDues.reduce((s, c) => s + num(c.amount) - num(c.paid_amount), 0);

  const reminder = (r) =>
    `Namaste ${r.customer_name}, a gentle reminder that ${money(r.balance)} is pending for your ${r.event_type || 'event'}${r.event_date ? ` on ${fmtDate(r.event_date)}` : ''}.${settings?.bank_details ? `\n\nPayment details:\n${settings.bank_details}` : ''}\n\nThank you! - ${settings?.business_name || ''}`;

  return (
    <>
      <PageHeader title="Payments" subtitle="Money to collect from customers and to pay vendors" />
      <ErrorBox error={error} />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="To collect" value={money(totalDue)} sub={`${pending.length} event${pending.length === 1 ? '' : 's'}`} tone="warn" />
        <Stat label="To pay vendors" value={money(totalVendorDue)} sub={`${vendorDues.length} bill${vendorDues.length === 1 ? '' : 's'}`} tone="bad" />
        <Stat label="Received this month" value={money(thisMonth)} tone="good" />
      </div>

      <Tabs
        tabs={[
          { key: 'due', label: 'Due now', count: dueRows.length },
          { key: 'customers', label: 'Customer balances', count: pending.length },
          { key: 'vendors', label: 'Vendor dues', count: vendorDues.length },
          { key: 'recent', label: 'Recent payments' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'due' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {dueRows.length === 0 ? <Empty>No instalments overdue or due in the next 15 days.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {dueRows.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/leads/${d.lead.id}?tab=payments`} className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{d.lead.customer_name}</span>
                      <Badge className={PLAN_STATUS[d.status].color}>{PLAN_STATUS[d.status].label}</Badge>
                    </div>
                    <div className="text-sm text-slate-500">{d.label} · due {d.due_date ? fmtDate(d.due_date) : '-'} · event {fmtDate(d.lead.event_date)}</div>
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-amber-700">{money(d.remaining)}</span>
                    {d.lead.phone && (
                      <a href={whatsappLink(d.lead.phone, `Namaste ${d.lead.customer_name}, a gentle reminder that ${d.label} of ${money(d.remaining)} ${d.due_date ? `is due on ${fmtDate(d.due_date)}` : 'is due'} for your ${d.lead.event_type || 'event'}.${settings?.bank_details ? `\n\nPayment details:\n${settings.bank_details}` : ''}\n\nThank you! - ${settings?.business_name || ''}`)}
                        target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white">Remind</a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'customers' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {pending.length === 0 ? <Empty>No pending balances. Set a final amount on confirmed events to track them here.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {pending.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/leads/${r.id}?tab=payments`} className="min-w-0">
                    <div className="font-semibold">{r.customer_name}</div>
                    <div className="text-sm text-slate-500">{r.event_type || 'Event'} · {fmtDate(r.event_date)} · paid {money(r.received)} of {money(r.total)}</div>
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-amber-700">{money(r.balance)}</span>
                    {r.phone && <a href={whatsappLink(r.phone, reminder(r))} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white">Remind</a>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'vendors' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {vendorDues.length === 0 ? <Empty>Nothing pending to vendors.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {vendorDues.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/leads/${c.leads?.id}`} className="min-w-0">
                    <div className="font-semibold">{c.vendors?.name || c.description}</div>
                    <div className="text-sm text-slate-500">{c.description} · {c.leads?.customer_name} · {fmtDate(c.leads?.event_date)}</div>
                  </Link>
                  <span className="font-bold text-rose-700">{money(num(c.amount) - num(c.paid_amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'recent' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {recent.length === 0 ? <Empty>No payments recorded yet.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {recent.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/leads/${p.leads?.id}`}>
                    <div className="font-medium">{p.leads?.customer_name}</div>
                    <div className="text-sm text-slate-500">
                      {fmtDate(p.paid_on)} · {PAYMENT_MODES.find((m) => m.value === p.mode)?.label || p.mode}{p.note ? ` · ${p.note}` : ''}
                    </div>
                  </Link>
                  <div className="flex items-center gap-3">
                    <Link href={`/receipts/${p.id}`} className="text-sm text-brand-700">Receipt</Link>
                    <span className="font-semibold text-emerald-700">{money(p.amount)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
