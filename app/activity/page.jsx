'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getTeam } from '@/lib/data';
import { addDays, todayISO } from '@/lib/format';
import ActivityFeed from '@/components/ActivityFeed';
import { Card, Empty, ErrorBox, PageHeader, Select, Spinner } from '@/components/ui';

const RANGES = [
  { value: '0', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
];

const COUNTED = [
  { key: 'enquiry_added', label: 'Enquiries added' },
  { key: 'quotation_created', label: 'Quotations made' },
  { key: 'quotation_sent', label: 'Quotations sent' },
  { key: 'quotation_accepted', label: 'Accepted' },
  { key: 'followup_done', label: 'Follow-ups done' },
  { key: 'task_done', label: 'Tasks done' },
];

export default function ActivityPage() {
  const [rows, setRows] = useState(null);
  const [team, setTeam] = useState([]);
  const [range, setRange] = useState('7');
  const [person, setPerson] = useState('');
  const [error, setError] = useState('');

  const from = range === 'month' ? todayISO().slice(0, 8) + '01' : addDays(todayISO(), -Number(range));

  const load = useCallback(async () => {
    setRows(null);
    const start = new Date(`${from}T00:00:00`).toISOString();
    let q = supabase.from('activity_log').select('*, leads(id, customer_name), quotations(id)').gte('created_at', start).order('created_at', { ascending: false }).limit(500);
    if (person) q = q.eq('user_id', person);
    const [a, t] = await Promise.all([q, getTeam()]);
    if (a.error) setError(a.error.message.includes('activity_log') ? 'Run supabase/upgrade-v3.sql in Supabase to turn on the activity log.' : a.error.message);
    setRows(a.data || []);
    setTeam(t);
  }, [from, person]);
  useEffect(() => { load(); }, [load]);

  // Count per person for the summary table
  const summary = useMemo(() => {
    const byUser = {};
    for (const r of rows || []) {
      const u = (byUser[r.user_id] ||= {});
      u[r.action] = (u[r.action] || 0) + 1;
    }
    return team.filter((m) => byUser[m.user_id] || m.active).map((m) => ({ ...m, counts: byUser[m.user_id] || {} }));
  }, [rows, team]);

  return (
    <>
      <PageHeader title="Team activity" subtitle="Everything your team did: enquiries, quotations, follow-ups and tasks" />
      <ErrorBox error={error} />
      <div className="mb-4 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button key={r.value} onClick={() => setRange(r.value)} className={`rounded-full border px-3 py-1 text-sm ${range === r.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'}`}>
            {r.label}
          </button>
        ))}
        <div className="w-48">
          <Select value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Everyone" options={team.map((m) => ({ value: m.user_id, label: m.name || m.login }))} />
        </div>
      </div>

      {!rows ? <Spinner /> : (
        <div className="space-y-5">
          <Card title="Work done by each person">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Person</th>
                    {COUNTED.map((c) => <th key={c.key} className="px-2 py-2 text-right">{c.label}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.map((m) => (
                    <tr key={m.user_id}>
                      <td className="py-2 pr-3 font-medium">{m.name || m.login}<span className="ml-1 text-xs text-slate-400">{m.role === 'admin' ? 'admin' : ''}</span></td>
                      {COUNTED.map((c) => <td key={c.key} className="px-2 py-2 text-right">{m.counts[c.key] || <span className="text-slate-300">0</span>}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title={`Timeline (${rows.length})`}>
            {rows.length === 0 ? <Empty>No activity in this period.</Empty> : <ActivityFeed rows={rows} team={team} />}
          </Card>
        </div>
      )}
    </>
  );
}
