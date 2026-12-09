'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { STAFF_DOMAIN } from '@/lib/env';
import { useAuth } from '@/components/AppShell';
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner } from '@/components/ui';

async function callTeamApi(session, method, body, query = '') {
  const res = await fetch(`/api/team${query}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

export default function TeamPage() {
  const { session, member } = useAuth();
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('members').select('*').order('role').order('name');
    if (error) setError(error.message);
    setTeam(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(''), 3000); };

  const act = async (fn, msg) => {
    setError('');
    try { await fn(); flash(msg); load(); } catch (e) { setError(e.message); }
  };

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Create logins for your employees. Employees see enquiries, follow-ups, tasks and the calendar, but not prices, payments or revenue."
        actions={<Button onClick={() => setAdding(true)}>+ Add employee</Button>}
      />
      <ErrorBox error={error} />
      {notice && <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}

      {!team ? <Spinner /> : team.length === 0 ? <Empty>No team members.</Empty> : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {team.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{m.name || '-'}</span>
                    <Badge className={m.role === 'admin' ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-700'}>{m.role === 'admin' ? 'Admin' : 'Employee'}</Badge>
                    {!m.active && <Badge className="bg-rose-100 text-rose-700">Login off</Badge>}
                    {m.user_id === member.user_id && <span className="text-xs text-slate-500">(you)</span>}
                  </div>
                  <div className="text-sm text-slate-500">Login: {m.login}{m.phone ? ` · ${m.phone}` : ''}</div>
                </div>
                {m.user_id !== member.user_id && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>Edit</Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => act(() => callTeamApi(session, 'PATCH', { user_id: m.user_id, active: !m.active }), m.active ? 'Login turned off' : 'Login turned on')}
                    >
                      {m.active ? 'Turn off login' : 'Turn on login'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => confirm(`Delete ${m.name}'s login permanently? Their tasks stay but become unassigned.`) &&
                        act(() => callTeamApi(session, 'DELETE', null, `?user_id=${m.user_id}`), 'Login deleted')}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Card title="How employees sign in" className="mt-5">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Add the employee here with a <strong>login ID</strong> (for example <em>rahul</em>) and a password.</li>
          <li>Share the website link, login ID and password with them.</li>
          <li>They type the login ID (no email needed) and password on the sign-in page.</li>
        </ol>
      </Card>

      <AddModal open={adding} onClose={() => setAdding(false)} onSave={(body) => act(async () => { await callTeamApi(session, 'POST', body); setAdding(false); }, 'Login created')} />
      <EditModal member={editing} onClose={() => setEditing(null)} onSave={(body) => act(async () => { await callTeamApi(session, 'PATCH', body); setEditing(null); }, 'Saved')} />
    </>
  );
}

function AddModal({ open, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', login: '', password: '', phone: '', role: 'employee' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setForm({ name: '', login: '', password: '', phone: '', role: 'employee' }); }, [open]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSave(form);
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} title="Add team member">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name *"><Input required value={form.name} onChange={set('name')} /></Field>
        <Field label="Login ID *" hint="Letters and numbers, e.g. rahul or priya.k. You can also use a real email.">
          <Input required value={form.login} onChange={set('login')} autoCapitalize="none" placeholder="rahul" />
        </Field>
        <Field label="Password *" hint="At least 6 characters. Share it with the employee.">
          <Input required minLength={6} value={form.password} onChange={set('password')} />
        </Field>
        <Field label="Phone"><Input type="tel" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Access">
          <Select value={form.role} onChange={set('role')} options={[
            { value: 'employee', label: 'Employee (tasks, enquiries, follow-ups)' },
            { value: 'admin', label: 'Admin (everything, including revenue)' },
          ]} />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Creating...' : 'Create login'}</Button>
        <p className="text-xs text-slate-400">Login IDs are stored as id@{STAFF_DOMAIN}. No email is sent.</p>
      </form>
    </Modal>
  );
}

function EditModal({ member, onClose, onSave }) {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (member) setForm({ name: member.name || '', phone: member.phone || '', role: member.role, password: '' }); }, [member]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { user_id: member.user_id, name: form.name, phone: form.phone, role: form.role };
    if (form.password) body.password = form.password;
    await onSave(body);
    setBusy(false);
  };
  return (
    <Modal open={!!member} onClose={onClose} title={`Edit ${member?.name || ''}`}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><Input value={form.name || ''} onChange={set('name')} /></Field>
        <Field label="Phone"><Input value={form.phone || ''} onChange={set('phone')} /></Field>
        <Field label="Access">
          <Select value={form.role || 'employee'} onChange={set('role')} options={[{ value: 'employee', label: 'Employee' }, { value: 'admin', label: 'Admin' }]} />
        </Field>
        <Field label="New password" hint="Leave empty to keep the current password"><Input minLength={6} value={form.password || ''} onChange={set('password')} /></Field>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Saving...' : 'Save'}</Button>
      </form>
    </Modal>
  );
}
