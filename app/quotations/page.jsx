'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getTeam } from '@/lib/data';
import { useAuth } from '@/components/AppShell';
import { QUOTE_STATUSES, fmtDate, money, quoteTotals, statusInfo } from '@/lib/format';
import { Badge, Empty, ErrorBox, Input, PageHeader, Select, Spinner } from '@/components/ui';

export default function QuotationsPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [team, setTeam] = useState([]);
  const [person, setPerson] = useState('');
  const { isAdmin } = useAuth();

  useEffect(() => { getTeam().then(setTeam); }, []);

  useEffect(() => {
    supabase
      .from('quotations')
      .select('*, quotation_items(quantity, rate, amount), leads(customer_name, event_type, event_date)')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setRows(data || []);
      });
  }, []);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return (rows || []).filter(
      (r) =>
        (status === 'all' || r.status === status) &&
        (!person || r.created_by === person || r.sent_by === person) &&
        `${r.quote_number} ${r.client_title || ''} ${r.event_name || ''} ${r.leads?.customer_name || ''}`.toLowerCase().includes(q)
    );
  }, [rows, status, search, person]);

  const nameOf = (id) => team.find((m) => m.user_id === id)?.name || '';

  return (
    <>
      <PageHeader title="Quotations" subtitle="All quotations, who made them and who sent them" actions={
        <Link href="/quotations/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">+ New quotation</Link>
      } />
      <ErrorBox error={error} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <Input placeholder="Search number, title, customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
        {isAdmin && (
          <div className="sm:w-48">
            <Select value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Everyone" options={team.map((m) => ({ value: m.user_id, label: m.name || m.login }))} />
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto">
          {[{ value: 'all', label: 'All' }, ...QUOTE_STATUSES].map((s) => (
            <button key={s.value} onClick={() => setStatus(s.value)} className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${status === s.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {!rows ? <Spinner /> : shown.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white"><Empty>No quotations found.</Empty></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {shown.map((r) => {
              const s = statusInfo(QUOTE_STATUSES, r.status);
              const total = quoteTotals(r.quotation_items, r.discount, r.gst_percent).total;
              return (
                <li key={r.id}>
                  <Link href={`/quotations/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="font-semibold">{r.client_title || r.leads?.customer_name || '-'}</div>
                      <div className="truncate text-sm text-slate-500">
                        {r.quote_number}{r.version > 1 ? ` v${r.version}` : ''} · {r.event_name || r.leads?.event_type || 'Quotation'}{r.date_text ? ` · ${r.date_text}` : ''}
                      </div>
                      <div className="text-xs text-slate-400">
                        By {nameOf(r.created_by) || '-'}{r.sent_at ? ` · sent ${fmtDate(r.sent_at.slice(0, 10))}${r.sent_by && r.sent_by !== r.created_by ? ` by ${nameOf(r.sent_by)}` : ''}` : ''}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-semibold">{money(total)}</div>
                      <Badge className={s.color}>{s.label}</Badge>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
