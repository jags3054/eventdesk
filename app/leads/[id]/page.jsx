'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSettings, getTeam, setFinalAmount } from '@/lib/data';
import {
  LEAD_STATUSES, PAYMENT_MODES, QUOTE_STATUSES, addDays, daysFromToday, fmtDate, money, num,
  quoteTotals, statusInfo, telLink, todayISO, whatsappLink,
} from '@/lib/format';
import {
  Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, Select, Spinner, Stat, Tabs, Textarea,
} from '@/components/ui';
import MeetingModal from '@/components/MeetingModal';
import { useAuth } from '@/components/AppShell';
import { TaskList, TaskModal } from '@/components/Tasks';
import { PLAN_STATUS, allocatePlan } from '@/lib/payments';

const STANDARD_CHECKLIST = [
  'Venue booked', 'Advance received', 'Theme and decor finalised', 'Decorator confirmed', 'Caterer confirmed',
  'Menu finalised', 'Photographer / videographer confirmed', 'DJ / sound confirmed', 'Guest count confirmed',
  'Vendor timings shared', 'Balance payment received', 'Thank-you message sent',
];

export default function LeadDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [lead, setLead] = useState(null);
  const [quotes, setQuotes] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [costs, setCosts] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [team, setTeam] = useState([]);
  const [deal, setDeal] = useState(null);
  const [plan, setPlan] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [settings, setSettings] = useState(null);
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    const none = Promise.resolve({ data: [] });
    const [l, f, m, t, tm, s, q, p, c, v, d, pl] = await Promise.all([
      supabase.from('leads').select('*').eq('id', id).single(),
      supabase.from('followups').select('*').eq('lead_id', id).order('due_date'),
      supabase.from('meetings').select('*').eq('lead_id', id).order('meeting_date'),
      supabase.from('tasks').select('*').eq('lead_id', id).order('done').order('sort').order('created_at'),
      getTeam(),
      getSettings().catch(() => null),
      // Money: admin only
      supabase.from('quotations').select('*, quotation_items(quantity, rate, amount)').eq('lead_id', id).order('created_at', { ascending: false }),
      isAdmin ? supabase.from('payments').select('*').eq('lead_id', id).order('paid_on') : none,
      isAdmin ? supabase.from('event_costs').select('*, vendors(name, phone)').eq('lead_id', id).order('created_at') : none,
      isAdmin ? supabase.from('vendors').select('id, name, category').order('name') : none,
      isAdmin ? supabase.from('lead_deals').select('*').eq('lead_id', id).maybeSingle() : Promise.resolve({ data: null }),
      isAdmin ? supabase.from('payment_plan').select('*').eq('lead_id', id).order('sort') : none,
    ]);
    const firstErr = [l, f, m, t, q, p, c, v].find((r) => r.error);
    if (firstErr) setError(firstErr.error.message);
    setLead(l.data);
    setFollowups(f.data || []);
    setMeetings(m.data || []);
    setTasks(t.data || []);
    setTeam(tm);
    setSettings(s);
    setQuotes(q.data || []);
    setPayments(p.data || []);
    setCosts(c.data || []);
    setVendors(v.data || []);
    setDeal(d.data || null);
    setPlan(pl.data || []);
  }, [id, isAdmin]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t) setTab(t);
  }, []);

  const quoteTotal = (q) => quoteTotals(q.quotation_items, q.discount, q.gst_percent).total;

  const money_ = useMemo(() => {
    if (!lead) return null;
    const accepted = quotes.find((q) => q.status === 'accepted');
    const latest = quotes[0];
    const suggested = accepted ? quoteTotal(accepted) : latest ? quoteTotal(latest) : 0;
    const finalAmount = deal?.final_amount;
    const agreed = finalAmount != null ? num(finalAmount) : suggested;
    const received = payments.reduce((s, p) => s + num(p.amount), 0);
    const cost = costs.reduce((s, c) => s + num(c.amount), 0);
    const vendorPaid = costs.reduce((s, c) => s + num(c.paid_amount), 0);
    return { deal: agreed, finalAmount, suggested, received, balance: agreed - received, cost, vendorPaid, vendorDue: cost - vendorPaid, profit: agreed - cost };
  }, [lead, quotes, payments, costs, deal]);

  if (!lead) return error ? <ErrorBox error={error} /> : <Spinner />;

  const st = statusInfo(LEAD_STATUSES, lead.status);
  const days = daysFromToday(lead.event_date);

  const changeStatus = async (status) => {
    if (status === 'confirmed' && isAdmin && money_.finalAmount == null) {
      setConfirmOpen(true);
      return;
    }
    const { error } = await supabase.from('leads').update({ status }).eq('id', id);
    if (error) setError(error.message);
    else load();
  };

  const deleteLead = async () => {
    if (!confirm(`Delete ${lead.customer_name} and everything linked to it (quotations, payments, follow-ups)? This cannot be undone.`)) return;
    const { error } = await supabase.from('leads').delete().eq('id', id);
    if (error) setError(error.message);
    else router.replace('/leads');
  };

  const openFollowups = followups.filter((f) => !f.done).length;
  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'quotes', label: 'Quotations', count: quotes.length },
    { key: 'tasks', label: 'Tasks', count: tasks.filter((c) => !c.done).length },
    { key: 'followups', label: 'Follow-ups', count: openFollowups },
    { key: 'meetings', label: 'Meetings', count: meetings.length },
    isAdmin && { key: 'payments', label: 'Payments', count: payments.length },
    isAdmin && { key: 'costs', label: 'Vendor costs', count: costs.length },
  ].filter(Boolean);

  return (
    <>
      <div className="mb-2 text-sm"><Link href="/leads" className="text-slate-500 hover:underline">&larr; Enquiries</Link></div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{lead.customer_name}</h1>
            <Badge className={st.color}>{st.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {[lead.event_type, lead.event_date && fmtDate(lead.event_date, true), lead.venue].filter(Boolean).join(' · ') || 'No event details yet'}
            {days != null && days >= 0 && ['confirmed', 'negotiating', 'quoted', 'new'].includes(lead.status) && (
              <span className="ml-2 font-medium text-brand-700">{days === 0 ? 'Today!' : `in ${days} day${days > 1 ? 's' : ''}`}</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {lead.phone && (
            <>
              <a href={telLink(lead.phone)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">Call</a>
              <a href={whatsappLink(lead.phone, `Namaste ${lead.customer_name},`)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">WhatsApp</a>
            </>
          )}
          <Link href={`/leads/${id}/sheet`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">Day sheet</Link>
          {<Link href={`/quotations/new?lead=${id}`} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">+ Quotation</Link>}
        </div>
      </div>

      <ErrorBox error={error} />

      {isAdmin && <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Deal amount" value={money(money_.deal)} sub={money_.finalAmount == null ? 'From quotation' : 'Final agreed'} />
        <Stat label="Received" value={money(money_.received)} tone="good" />
        <Stat label="Balance due" value={money(money_.balance)} tone={money_.balance > 0 ? 'warn' : 'good'} />
        <Stat label="Profit" value={money(money_.profit)} sub={`Vendor cost ${money(money_.cost)}`} tone={money_.profit >= 0 ? 'good' : 'bad'} />
      </div>}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'overview' && (
        <>
          {isAdmin && ['confirmed', 'completed'].includes(lead.status) && (
            <PaymentSummary plan={plan} summary={money_} onOpen={() => setTab('payments')} onSetAmount={() => setConfirmOpen(true)} />
          )}
          <Overview lead={lead} isAdmin={isAdmin} finalAmount={money_.finalAmount} onStatus={changeStatus} onDelete={deleteLead} onEditAmount={() => setConfirmOpen(true)} />
        </>
      )}
      {tab === 'quotes' && <QuotesTab quotes={quotes} leadId={id} total={quoteTotal} />}
      {tab === 'followups' && <FollowupsTab lead={lead} items={followups} reload={load} settings={settings} />}
      {tab === 'meetings' && <MeetingsTab leadId={id} items={meetings} reload={load} />}
      {tab === 'payments' && <PaymentsTab lead={lead} items={payments} plan={plan} summary={money_} reload={load} settings={settings} onSetAmount={() => setConfirmOpen(true)} />}
      {tab === 'costs' && <CostsTab leadId={id} items={costs} vendors={vendors} reload={load} summary={money_} />}
      {tab === 'tasks' && <TasksTab leadId={id} items={tasks} team={team} reload={load} isAdmin={isAdmin} />}

      <FinalAmountModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        lead={lead}
        current={money_.finalAmount}
        suggested={money_.suggested}
        onSaved={() => { setConfirmOpen(false); load(); }}
      />
    </>
  );
}

/* ---------------- Overview ---------------- */
function Overview({ lead, isAdmin, finalAmount, onStatus, onDelete, onEditAmount }) {
  const rows = [
    ['Phone', lead.phone], ['Email', lead.email], ['Event type', lead.event_type],
    ['Event date', lead.event_date && (fmtDate(lead.event_date, true) + (lead.event_end_date ? ` to ${fmtDate(lead.event_end_date, true)}` : ''))],
    ['Time', lead.event_time], ['Venue', lead.venue],
    ['Guests', lead.guests], ['Customer budget', lead.budget != null && money(lead.budget)],
    isAdmin && ['Final amount', finalAmount != null && money(finalAmount)], ['Source', lead.source],
    ['Added on', fmtDate(lead.created_at)],
  ].filter(Boolean);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Details" className="lg:col-span-2" action={<Link href={`/leads/${lead.id}/edit`} className="text-sm font-medium text-brand-700">Edit</Link>}>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
              <dd className="text-sm text-slate-900">{v || '-'}</dd>
            </div>
          ))}
        </dl>
        {lead.notes && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">{lead.notes}</div>
        )}
        {lead.status === 'lost' && lead.lost_reason && (
          <div className="mt-3 text-sm text-rose-700">Lost reason: {lead.lost_reason}</div>
        )}
      </Card>
      <Card title="Move to stage">
        <div className="space-y-2">
          {LEAD_STATUSES.map((s) => (
            <button
              key={s.value}
              onClick={() => s.value === 'lost' ? markLost(lead, onStatus) : onStatus(s.value)}
              disabled={lead.status === s.value}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${
                lead.status === s.value ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.label}
              {lead.status === s.value && <span>&#10003;</span>}
            </button>
          ))}
        </div>
        {isAdmin && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" className="w-full" onClick={onEditAmount}>Set final agreed amount</Button>
            <Button variant="danger" className="w-full" onClick={onDelete}>Delete enquiry</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

async function markLost(lead, onStatus) {
  const reason = prompt('Why was this enquiry lost? (optional)\ne.g. Budget too low, chose another planner, event cancelled');
  if (reason === null) return;
  await supabase.from('leads').update({ lost_reason: reason || null }).eq('id', lead.id);
  onStatus('lost');
}

function FinalAmountModal({ open, onClose, lead, current, suggested, onSaved }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) setAmount(String(current ?? Math.round(suggested || 0)));
  }, [open, current, suggested]);
  const save = async (e) => {
    e.preventDefault();
    const { error } = await setFinalAmount(lead.id, amount === '' ? null : num(amount));
    if (error) return setError(error.message);
    if (['new', 'quoted', 'negotiating'].includes(lead.status)) await supabase.from('leads').update({ status: 'confirmed' }).eq('id', lead.id);
    if (amount !== '') await supabase.rpc('make_default_plan', { p_lead: lead.id, p_total: num(amount) });
    onSaved();
  };
  return (
    <Modal open={open} onClose={onClose} title="Final agreed amount">
      <form onSubmit={save} className="space-y-4">
        <ErrorBox error={error} />
        <p className="text-sm text-slate-600">
          The total the customer agreed to pay, including GST. Balance due is worked out from this.
          {['new', 'quoted', 'negotiating'].includes(lead.status) && ' Saving will mark the event as Confirmed.'}
        </p>
        <Field label="Amount (₹)">
          <Input type="number" min="0" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Button type="submit" className="w-full">Save</Button>
      </form>
    </Modal>
  );
}

/* ---------------- Quotations ---------------- */
function QuotesTab({ quotes, leadId, total }) {
  return (
    <Card title="Quotations" action={<Link href={`/quotations/new?lead=${leadId}`} className="text-sm font-medium text-brand-700">+ New quotation</Link>}>
      {quotes.length === 0 ? (
        <Empty>No quotation yet. Create one from your price list in a couple of minutes.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {quotes.map((q) => {
            const s = statusInfo(QUOTE_STATUSES, q.status);
            return (
              <li key={q.id}>
                <Link href={`/quotations/${q.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                  <div>
                    <div className="font-medium">{q.quote_number} {q.version > 1 && <span className="text-slate-500">(v{q.version})</span>}</div>
                    <div className="text-sm text-slate-500">{q.event_name || 'Quotation'}{q.date_text ? ` · ${q.date_text}` : ''} · {fmtDate(q.quote_date)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{money(total(q))}</div>
                    <Badge className={s.color}>{s.label}</Badge>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ---------------- Follow-ups ---------------- */
function FollowupsTab({ lead, items, reload, settings }) {
  const [date, setDate] = useState(addDays(todayISO(), settings?.followup_days || 3));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const add = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('followups').insert({ lead_id: lead.id, due_date: date, note: note || null });
    if (error) return setError(error.message);
    setNote('');
    reload();
  };
  const toggle = async (f) => {
    await supabase.from('followups').update({ done: !f.done, done_at: f.done ? null : new Date().toISOString() }).eq('id', f.id);
    reload();
  };
  const remove = async (f) => {
    if (!confirm('Delete this follow-up?')) return;
    await supabase.from('followups').delete().eq('id', f.id);
    reload();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Follow-ups" className="lg:col-span-2">
        {items.length === 0 ? <Empty>No follow-ups scheduled.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {items.map((f) => {
              const d = daysFromToday(f.due_date);
              const overdue = !f.done && d < 0;
              return (
                <li key={f.id} className="flex items-start gap-3 py-3">
                  <input type="checkbox" checked={f.done} onChange={() => toggle(f)} className="mt-1 h-5 w-5 accent-brand-600" />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-medium ${f.done ? 'text-slate-400 line-through' : overdue ? 'text-rose-700' : 'text-slate-900'}`}>
                      {fmtDate(f.due_date, true)} {overdue && '(overdue)'} {d === 0 && !f.done && '(today)'}
                    </div>
                    {f.note && <div className={`text-sm ${f.done ? 'text-slate-400' : 'text-slate-600'}`}>{f.note}</div>}
                  </div>
                  <button onClick={() => remove(f)} className="text-sm text-slate-400 hover:text-rose-600">Delete</button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Schedule a follow-up">
        <form onSubmit={add} className="space-y-3">
          <ErrorBox error={error} />
          <Field label="Date"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="flex flex-wrap gap-1">
            {[1, 2, 3, 7].map((n) => (
              <button type="button" key={n} onClick={() => setDate(addDays(todayISO(), n))} className="rounded-full border border-slate-300 px-2.5 py-0.5 text-xs">
                +{n} day{n > 1 ? 's' : ''}
              </button>
            ))}
          </div>
          <Field label="What to discuss"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Ask about final guest count" /></Field>
          <Button type="submit" className="w-full">Add follow-up</Button>
        </form>
      </Card>
    </div>
  );
}

/* ---------------- Meetings ---------------- */
function MeetingsTab({ leadId, items, reload }) {
  const [open, setOpen] = useState(false);
  const remove = async (m) => {
    if (!confirm('Delete this meeting?')) return;
    await supabase.from('meetings').delete().eq('id', m.id);
    reload();
  };
  return (
    <Card title="Meetings and visits" action={<Button size="sm" onClick={() => setOpen(true)}>+ Meeting</Button>}>
      {items.length === 0 ? <Empty>No meetings yet.</Empty> : (
        <ul className="divide-y divide-slate-100">
          {items.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-3">
              <div>
                <div className="font-medium">{m.title}</div>
                <div className="text-sm text-slate-500">{fmtDate(m.meeting_date, true)}{m.meeting_time ? ` · ${m.meeting_time}` : ''}{m.location ? ` · ${m.location}` : ''}</div>
                {m.notes && <div className="mt-1 text-sm whitespace-pre-wrap text-slate-600">{m.notes}</div>}
              </div>
              <button onClick={() => remove(m)} className="text-sm text-slate-400 hover:text-rose-600">Delete</button>
            </li>
          ))}
        </ul>
      )}
      <MeetingModal open={open} onClose={() => setOpen(false)} leadId={leadId} onSaved={() => { setOpen(false); reload(); }} />
    </Card>
  );
}

/* ---------------- Payments ---------------- */
function PaymentSummary({ plan, summary, onOpen, onSetAmount }) {
  const rows = allocatePlan(plan, summary.received);
  const next = rows.find((r) => r.status !== 'paid');
  if (summary.finalAmount == null) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <span>This event is confirmed but has no final amount yet, so payments cannot be tracked.</span>
        <Button size="sm" onClick={onSetAmount}>Set final amount</Button>
      </div>
    );
  }
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm">
        <div className="font-semibold">Payment</div>
        <div className="text-slate-600">
          {money(summary.received)} received of {money(summary.deal)} · <strong className={summary.balance > 0 ? 'text-amber-700' : 'text-emerald-700'}>{summary.balance > 0 ? `${money(summary.balance)} pending` : 'Fully paid'}</strong>
        </div>
        {next && (
          <div className="mt-1">
            Next: {next.label} <strong>{money(next.remaining)}</strong>{next.due_date ? ` · ${fmtDate(next.due_date)}` : ''}{' '}
            <Badge className={PLAN_STATUS[next.status].color}>{PLAN_STATUS[next.status].label}</Badge>
          </div>
        )}
      </div>
      <Button onClick={onOpen}>Payments</Button>
    </div>
  );
}

function PaymentsTab({ lead, items, plan, summary, reload, settings, onSetAmount }) {
  const blank = { amount: '', paid_on: todayISO(), mode: 'upi', note: '' };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [editingPlan, setEditingPlan] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const rows = allocatePlan(plan, summary.received);
  const planTotal = plan.reduce((s, p) => s + num(p.amount), 0);
  const balance = summary.balance;

  const add = async (e) => {
    e.preventDefault();
    setError('');
    const { error } = await supabase.from('payments').insert({ ...form, amount: num(form.amount), lead_id: lead.id, note: form.note || null });
    if (error) return setError(error.message);
    setForm(blank);
    reload();
  };
  const payInstalment = (r) => setForm({ amount: String(Math.round(r.remaining)), paid_on: todayISO(), mode: 'upi', note: r.label });
  const remove = async (p) => {
    if (!confirm('Delete this payment entry?')) return;
    await supabase.from('payments').delete().eq('id', p.id);
    reload();
  };
  const makePlan = async () => {
    const { error } = await supabase.rpc('make_default_plan', { p_lead: lead.id, p_total: summary.deal });
    if (error) setError(error.message.includes('make_default_plan') ? 'Run supabase/upgrade-v6.sql in Supabase first.' : error.message);
    reload();
  };
  const removePlan = async (p) => {
    if (!confirm(`Remove "${p.label}" from the plan?`)) return;
    await supabase.from('payment_plan').delete().eq('id', p.id);
    reload();
  };

  const receiptText = (p) =>
    `Namaste ${lead.customer_name}, we have received ${money(p.amount)} on ${fmtDate(p.paid_on)} via ${statusLabel(p.mode)}${p.note ? ` (${p.note})` : ''} for your ${lead.event_type || 'event'}${lead.event_date ? ` on ${fmtDate(lead.event_date)}` : ''}. Total received: ${money(summary.received)}. Balance: ${money(balance)}.${p.share_token ? `\n\nReceipt ${p.receipt_number || ''}: ${window.location.origin}/share/receipt/${p.share_token}` : ''}\n\nThank you! - ${settings?.business_name || ''}`;
  const nextDue = rows.find((r) => r.status !== 'paid');
  const reminderText =
    `Namaste ${lead.customer_name}, a gentle reminder for your ${lead.event_type || 'event'}${lead.event_date ? ` on ${fmtDate(lead.event_date)}` : ''}: ` +
    (nextDue ? `${nextDue.label} of ${money(nextDue.remaining)}${nextDue.due_date ? ` is due on ${fmtDate(nextDue.due_date)}` : ' is due'}.` : `${money(balance)} is pending.`) +
    ` Total pending: ${money(balance)}.${settings?.bank_details ? `\n\nPayment details:\n${settings.bank_details}` : ''}\n\nThank you! - ${settings?.business_name || ''}`;

  return (
    <div className="space-y-4">
      {summary.finalAmount == null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <span>No final amount set. Accept a quotation or set the amount to track the balance.</span>
          <Button size="sm" onClick={onSetAmount}>Set final amount</Button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Final amount" value={money(summary.deal)} />
        <Stat label="Received" value={money(summary.received)} tone="good" />
        <Stat label="Balance" value={money(balance)} tone={balance > 0 ? 'warn' : 'good'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card
            title="Payment plan"
            action={
              <div className="flex gap-3 text-sm">
                {plan.length === 0 && summary.deal > 0 && <button onClick={makePlan} className="font-medium text-brand-700">Make 50 / 30 / 20 plan</button>}
                <button onClick={() => setEditingPlan({ label: '', due_date: '', amount: '', sort: plan.length })} className="font-medium text-brand-700">+ Instalment</button>
              </div>
            }
          >
            {rows.length === 0 ? <Empty>No plan yet. Make the standard plan or add instalments.</Empty> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-slate-500">
                    <tr><th className="py-2">Instalment</th><th className="py-2">Due</th><th className="py-2 text-right">Amount</th><th className="py-2 text-right">Paid</th><th className="py-2 pl-2">Status</th><th /></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 font-medium">{r.label}</td>
                        <td className="py-2 whitespace-nowrap">{r.due_date ? fmtDate(r.due_date) : '-'}</td>
                        <td className="py-2 text-right">{money(r.amount)}</td>
                        <td className="py-2 text-right">{money(r.paid)}</td>
                        <td className="py-2 pl-2"><Badge className={PLAN_STATUS[r.status].color}>{PLAN_STATUS[r.status].label}</Badge></td>
                        <td className="py-2 pl-2 text-right whitespace-nowrap">
                          {r.status !== 'paid' && <button onClick={() => payInstalment(r)} className="text-brand-700">Record</button>}
                          <button onClick={() => setEditingPlan(r)} className="ml-3 text-slate-500">Edit</button>
                          <button onClick={() => removePlan(r)} className="ml-3 text-slate-400 hover:text-rose-600">&times;</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {Math.abs(planTotal - summary.deal) > 1 && (
                  <p className="mt-2 text-xs text-amber-700">The plan adds up to {money(planTotal)} but the final amount is {money(summary.deal)}. Edit the instalments to match.</p>
                )}
              </div>
            )}
          </Card>

          <Card
            title="Payments received"
            action={balance > 0 && lead.phone ? (
              <a href={whatsappLink(lead.phone, reminderText)} target="_blank" rel="noreferrer" className="text-sm font-medium text-emerald-700">Send reminder</a>
            ) : null}
          >
            {items.length === 0 ? <Empty>No payments recorded yet.</Empty> : (
              <ul className="divide-y divide-slate-100">
                {items.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-semibold">{money(p.amount)}</div>
                      <div className="text-sm text-slate-500">{p.receipt_number ? `${p.receipt_number} · ` : ''}{fmtDate(p.paid_on)} · {statusLabel(p.mode)}{p.note ? ` · ${p.note}` : ''}</div>
                    </div>
                    <div className="flex gap-3 text-sm">
                      <Link href={`/receipts/${p.id}`} className="text-brand-700">Receipt PDF</Link>
                      {lead.phone && <a href={whatsappLink(lead.phone, receiptText(p))} target="_blank" rel="noreferrer" className="text-emerald-700">WhatsApp</a>}
                      <button onClick={() => remove(p)} className="text-slate-400 hover:text-rose-600">Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Record payment">
          <form onSubmit={add} className="space-y-3">
            <ErrorBox error={error} />
            <Field label="Amount (₹)"><Input type="number" min="1" step="1" required value={form.amount} onChange={set('amount')} /></Field>
            <Field label="Date"><Input type="date" required value={form.paid_on} onChange={set('paid_on')} /></Field>
            <Field label="Mode"><Select value={form.mode} onChange={set('mode')} options={PAYMENT_MODES} /></Field>
            <Field label="For"><Input value={form.note} onChange={set('note')} placeholder="e.g. Advance" /></Field>
            <Button type="submit" className="w-full">Save payment</Button>
            {nextDue && (
              <button type="button" onClick={() => payInstalment(nextDue)} className="w-full text-sm text-brand-700">
                Fill next: {nextDue.label} ({money(nextDue.remaining)})
              </button>
            )}
          </form>
        </Card>
      </div>

      <PlanModal row={editingPlan} leadId={lead.id} onClose={() => setEditingPlan(null)} onSaved={() => { setEditingPlan(null); reload(); }} />
    </div>
  );
}

function PlanModal({ row, leadId, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  useEffect(() => { if (row) { setForm({ label: row.label || '', due_date: row.due_date || '', amount: row.amount ?? '' }); setError(''); } }, [row]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const data = { label: form.label.trim(), due_date: form.due_date || null, amount: num(form.amount) };
    const res = row.id
      ? await supabase.from('payment_plan').update(data).eq('id', row.id)
      : await supabase.from('payment_plan').insert({ ...data, lead_id: leadId, sort: row.sort ?? 0 });
    if (res.error) setError(res.error.message.includes('payment_plan') ? 'Run supabase/upgrade-v6.sql in Supabase first.' : res.error.message);
    else onSaved();
  };
  return (
    <Modal open={!!row} onClose={onClose} title={row?.id ? 'Edit instalment' : 'New instalment'}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Name"><Input required value={form.label || ''} onChange={set('label')} placeholder="e.g. Advance to confirm booking" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due date"><Input type="date" value={form.due_date || ''} onChange={set('due_date')} /></Field>
          <Field label="Amount (₹)"><Input type="number" min="0" required value={form.amount} onChange={set('amount')} /></Field>
        </div>
        <Button type="submit" className="w-full">Save</Button>
      </form>
    </Modal>
  );
}

function statusLabel(mode) {
  return PAYMENT_MODES.find((m) => m.value === mode)?.label || mode;
}

/* ---------------- Vendor costs ---------------- */
function CostsTab({ leadId, items, vendors, reload, summary }) {
  const blank = { vendor_id: '', description: '', amount: '', paid_amount: '' };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = async (e) => {
    e.preventDefault();
    const vendor = vendors.find((v) => v.id === form.vendor_id);
    const { error } = await supabase.from('event_costs').insert({
      lead_id: leadId,
      vendor_id: form.vendor_id || null,
      description: form.description || vendor?.category || vendor?.name || 'Cost',
      amount: num(form.amount),
      paid_amount: num(form.paid_amount),
    });
    if (error) return setError(error.message);
    setForm(blank);
    reload();
  };
  const markPaid = async (c) => {
    const val = prompt(`Total paid to ${c.vendors?.name || 'vendor'} so far (₹):`, String(c.paid_amount || 0));
    if (val === null) return;
    await supabase.from('event_costs').update({ paid_amount: num(val) }).eq('id', c.id);
    reload();
  };
  const remove = async (c) => {
    if (!confirm('Delete this cost?')) return;
    await supabase.from('event_costs').delete().eq('id', c.id);
    reload();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="What this event costs us" className="lg:col-span-2">
        {items.length === 0 ? <Empty>No vendor costs added yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr><th className="py-2">Vendor / item</th><th className="py-2 text-right">Cost</th><th className="py-2 text-right">Paid</th><th className="py-2 text-right">Due</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => {
                  const due = num(c.amount) - num(c.paid_amount);
                  return (
                    <tr key={c.id}>
                      <td className="py-2">
                        <div className="font-medium">{c.vendors?.name || '-'}</div>
                        <div className="text-slate-500">{c.description}</div>
                      </td>
                      <td className="py-2 text-right">{money(c.amount)}</td>
                      <td className="py-2 text-right">{money(c.paid_amount)}</td>
                      <td className={`py-2 text-right font-medium ${due > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{money(due)}</td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <button onClick={() => markPaid(c)} className="text-brand-700">Update paid</button>
                        <button onClick={() => remove(c)} className="ml-3 text-slate-400 hover:text-rose-600">Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 font-semibold">
                <tr>
                  <td className="py-2">Total</td>
                  <td className="py-2 text-right">{money(summary.cost)}</td>
                  <td className="py-2 text-right">{money(summary.vendorPaid)}</td>
                  <td className="py-2 text-right">{money(summary.vendorDue)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
          Deal {money(summary.deal)} − vendor costs {money(summary.cost)} = <strong className={summary.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>profit {money(summary.profit)}</strong>
        </div>
      </Card>
      <Card title="Add cost">
        <form onSubmit={add} className="space-y-3">
          <ErrorBox error={error} />
          <Field label="Vendor" hint={vendors.length === 0 ? 'Add vendors on the Vendors page first (optional).' : null}>
            <Select value={form.vendor_id} onChange={set('vendor_id')} placeholder="Select vendor" options={vendors.map((v) => ({ value: v.id, label: `${v.name}${v.category ? ` (${v.category})` : ''}` }))} />
          </Field>
          <Field label="What for"><Input value={form.description} onChange={set('description')} placeholder="e.g. Stage decoration" /></Field>
          <Field label="Cost (₹)"><Input type="number" min="0" required value={form.amount} onChange={set('amount')} /></Field>
          <Field label="Already paid (₹)"><Input type="number" min="0" value={form.paid_amount} onChange={set('paid_amount')} /></Field>
          <Button type="submit" className="w-full">Add cost</Button>
        </form>
      </Card>
    </div>
  );
}

/* ---------------- Tasks ---------------- */
function TasksTab({ leadId, items, team, reload, isAdmin }) {
  const [open, setOpen] = useState(false);
  const addStandard = async () => {
    const existing = new Set(items.map((i) => i.title));
    const rows = STANDARD_CHECKLIST.filter((t) => !existing.has(t)).map((t, i) => ({ lead_id: leadId, title: t, sort: items.length + i }));
    if (rows.length) await supabase.from('tasks').insert(rows);
    reload();
  };
  const done = items.filter((i) => i.done).length;
  return (
    <Card
      title={`Tasks ${items.length ? `(${done}/${items.length} done)` : ''}`}
      action={
        <div className="flex gap-2">
          {isAdmin && <Button size="sm" variant="secondary" onClick={addStandard}>Add standard list</Button>}
          <Button size="sm" onClick={() => setOpen(true)}>+ Task</Button>
        </div>
      }
    >
      {items.length > 0 && (
        <div className="mb-1 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-emerald-500" style={{ width: `${(done / items.length) * 100}%` }} />
        </div>
      )}
      <TaskList tasks={items} team={team} onChange={reload} showEvent={false} />
      <TaskModal open={open} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); reload(); }} team={team} leadId={leadId} />
    </Card>
  );
}
