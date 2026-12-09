'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { addDays, daysFromToday, fmtDate, todayISO } from '@/lib/format';
import { useAuth } from './AppShell';
import { Button, Empty, ErrorBox, Field, Input, Modal, Select, Textarea } from './ui';

// List of tasks with tick boxes. Used on the Tasks page and inside an event.
export function TaskList({ tasks, team, onChange, showEvent = true }) {
  const { session, isAdmin } = useAuth();
  const [error, setError] = useState('');
  const nameOf = (id) => team.find((m) => m.user_id === id)?.name || 'Unassigned';

  const toggle = async (t) => {
    setError('');
    const { error } = await supabase.from('tasks').update({
      done: !t.done,
      done_at: t.done ? null : new Date().toISOString(),
      done_by: t.done ? null : session.user.id,
    }).eq('id', t.id);
    if (error) setError(error.message.includes('row-level') ? 'Only the assigned person or an admin can tick this task.' : error.message);
    onChange();
  };
  const remove = async (t) => {
    if (!confirm('Delete this task?')) return;
    await supabase.from('tasks').delete().eq('id', t.id);
    onChange();
  };

  if (tasks.length === 0) return <Empty>No tasks here.</Empty>;
  return (
    <>
      <ErrorBox error={error} />
      <ul className="divide-y divide-slate-100">
        {tasks.map((t) => {
          const d = t.due_date ? daysFromToday(t.due_date) : null;
          const late = !t.done && d !== null && d < 0;
          const canTick = isAdmin || !t.assigned_to || t.assigned_to === session.user.id;
          return (
            <li key={t.id} className="flex items-start gap-3 py-3">
              <input type="checkbox" checked={t.done} disabled={!canTick} onChange={() => toggle(t)} className="mt-1 h-5 w-5 accent-brand-600 disabled:opacity-40" />
              <div className="min-w-0 flex-1">
                <div className={`text-sm font-medium ${t.done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{t.title}</div>
                {t.notes && <div className={`text-sm whitespace-pre-wrap ${t.done ? 'text-slate-400' : 'text-slate-600'}`}>{t.notes}</div>}
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                  <span>{nameOf(t.assigned_to)}</span>
                  {t.due_date && <span className={late ? 'font-semibold text-rose-700' : d === 0 && !t.done ? 'font-semibold text-brand-700' : ''}>
                    Due {fmtDate(t.due_date)}{late ? ' (overdue)' : d === 0 && !t.done ? ' (today)' : ''}
                  </span>}
                  {showEvent && t.leads && <Link href={`/leads/${t.leads.id}`} className="text-brand-700">{t.leads.customer_name}{t.leads.event_date ? ` · ${fmtDate(t.leads.event_date)}` : ''}</Link>}
                </div>
              </div>
              {isAdmin && <button onClick={() => remove(t)} className="text-xs text-slate-400 hover:text-rose-600">Delete</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

// Add-task form in a popup
export function TaskModal({ open, onClose, onSaved, team, leads, leadId }) {
  const { session, isAdmin } = useAuth();
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setForm({ title: '', notes: '', lead_id: leadId || '', assigned_to: isAdmin ? '' : session.user.id, due_date: addDays(todayISO(), 1) });
      setError('');
    }
  }, [open, leadId, isAdmin, session]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('tasks').insert({
      title: form.title.trim(), notes: form.notes || null, lead_id: form.lead_id || null,
      assigned_to: form.assigned_to || null, due_date: form.due_date || null,
    });
    if (error) setError(error.message);
    else onSaved();
  };
  return (
    <Modal open={open} onClose={onClose} title="New task">
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Task *"><Input required value={form.title || ''} onChange={set('title')} placeholder="e.g. Confirm flower order with florist" /></Field>
        <Field label="Details"><Textarea value={form.notes || ''} onChange={set('notes')} /></Field>
        {leads && (
          <Field label="Event (optional)">
            <Select value={form.lead_id || ''} onChange={set('lead_id')} placeholder="Not linked to an event"
              options={leads.map((l) => ({ value: l.id, label: `${l.customer_name}${l.event_date ? ` - ${fmtDate(l.event_date)}` : ''}` }))} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Assign to">
            <Select value={form.assigned_to || ''} onChange={set('assigned_to')} placeholder="Anyone"
              options={team.filter((m) => m.active).map((m) => ({ value: m.user_id, label: m.name || m.login }))} />
          </Field>
          <Field label="Due date"><Input type="date" value={form.due_date || ''} onChange={set('due_date')} /></Field>
        </div>
        <Button type="submit" className="w-full">Add task</Button>
      </form>
    </Modal>
  );
}
