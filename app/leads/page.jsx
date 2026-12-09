'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LEAD_STATUSES, fmtDate, money, statusInfo, telLink, whatsappLink } from '@/lib/format';
import { Badge, Empty, ErrorBox, Input, PageHeader, Spinner } from '@/components/ui';

export default function LeadsPage() {
  const [leads, setLeads] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');

  useEffect(() => {
    supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setLeads(data || []);
      });
  }, []);

  const counts = useMemo(() => {
    const c = { all: 0, active: 0 };
    for (const l of leads || []) {
      c.all++;
      c[l.status] = (c[l.status] || 0) + 1;
      if (['new', 'quoted', 'negotiating'].includes(l.status)) c.active++;
    }
    return c;
  }, [leads]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (leads || []).filter((l) => {
      if (status === 'active' && !['new', 'quoted', 'negotiating'].includes(l.status)) return false;
      if (status !== 'active' && status !== 'all' && l.status !== status) return false;
      if (!q) return true;
      return [l.customer_name, l.phone, l.venue, l.event_type].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [leads, status, search]);

  const filters = [
    { value: 'active', label: 'Open' },
    ...LEAD_STATUSES,
    { value: 'all', label: 'All' },
  ];

  return (
    <>
      <PageHeader
        title="Enquiries"
        subtitle="Every customer enquiry, from first call to completed event"
        actions={<Link href="/leads/new" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">+ New enquiry</Link>}
      />
      <ErrorBox error={error} />
      <div className="mb-4 space-y-3">
        <Input placeholder="Search name, phone, venue..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="flex min-w-max gap-2">
            {filters.map((f) => (
              <button
                key={f.value}
                onClick={() => setStatus(f.value)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  status === f.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                {f.label} <span className="opacity-70">{counts[f.value] || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {!leads ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <Empty>No enquiries here yet.</Empty>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {shown.map((l) => {
              const st = statusInfo(LEAD_STATUSES, l.status);
              return (
                <li key={l.id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <Link href={`/leads/${l.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{l.customer_name}</span>
                      <Badge className={st.color}>{st.label}</Badge>
                    </div>
                    <div className="mt-0.5 text-sm text-slate-500">
                      {[l.event_type, l.event_date && (fmtDate(l.event_date) + (l.event_end_date ? ` – ${fmtDate(l.event_end_date)}` : '')), l.venue, l.guests && `${l.guests} guests`]
                        .filter(Boolean)
                        .join(' · ') || 'No event details yet'}
                    </div>
                    {l.budget ? <div className="text-xs text-slate-500">Budget: {money(l.budget)}</div> : null}
                  </Link>
                  {l.phone && (
                    <div className="flex shrink-0 gap-1">
                      <a href={telLink(l.phone)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm" title="Call">Call</a>
                      <a href={whatsappLink(l.phone, `Namaste ${l.customer_name},`)} target="_blank" rel="noreferrer" className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-sm text-emerald-700" title="WhatsApp">WA</a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
