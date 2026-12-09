'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getTeam } from '@/lib/data';
import { useAuth } from '@/components/AppShell';
import { TaskList, TaskModal } from '@/components/Tasks';
import { Button, ErrorBox, PageHeader, Select, Spinner } from '@/components/ui';

export default function TasksPage() {
  const { session, isAdmin } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [team, setTeam] = useState([]);
  const [leads, setLeads] = useState([]);
  const [error, setError] = useState('');
  const [view, setView] = useState('mine');
  const [person, setPerson] = useState('');
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const [t, tm, l] = await Promise.all([
      supabase.from('tasks').select('*, leads(id, customer_name, event_date)').order('done').order('due_date', { ascending: true, nullsFirst: false }).order('created_at'),
      getTeam(),
      supabase.from('leads').select('id, customer_name, event_date').not('status', 'in', '(lost,completed)').order('event_date', { ascending: true, nullsFirst: false }),
    ]);
    if (t.error) setError(t.error.message);
    setTasks(t.data || []);
    setTeam(tm);
    setLeads(l.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const me = session.user.id;
    return (tasks || []).filter((t) => {
      if (view === 'done') return t.done && (!person || t.assigned_to === person);
      if (t.done) return false;
      if (view === 'mine') return t.assigned_to === me || !t.assigned_to;
      return !person || t.assigned_to === person;
    });
  }, [tasks, view, person, session]);

  const views = [
    { key: 'mine', label: 'My tasks' },
    { key: 'all', label: 'All open' },
    { key: 'done', label: 'Done' },
  ];

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle={isAdmin ? 'Give work to your team and see what is done' : 'Your work for upcoming events. Tick a task when it is done.'}
        actions={<Button onClick={() => setOpen(true)}>+ Task</Button>}
      />
      <ErrorBox error={error} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {views.map((v) => (
          <button key={v.key} onClick={() => setView(v.key)} className={`rounded-full border px-3 py-1 text-sm ${view === v.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'}`}>
            {v.label}
          </button>
        ))}
        {view !== 'mine' && (
          <div className="w-48">
            <Select value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Everyone" options={team.map((m) => ({ value: m.user_id, label: m.name || m.login }))} />
          </div>
        )}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-4">
        {!tasks ? <Spinner /> : <TaskList tasks={shown} team={team} onChange={load} />}
      </div>
      <TaskModal open={open} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} team={team} leads={leads} />
    </>
  );
}
