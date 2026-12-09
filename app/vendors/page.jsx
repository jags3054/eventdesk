'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { VENDOR_CATEGORIES, money, num, telLink, whatsappLink } from '@/lib/format';
import { useAuth } from '@/components/AppShell';
import { Button, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Textarea } from '@/components/ui';

const BLANK = { name: '', category: '', phone: '', email: '', notes: '' };

export default function VendorsPage() {
  const { isAdmin } = useAuth();
  const [vendors, setVendors] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('vendors').select('*, event_costs(amount, paid_amount)').order('name');
    if (error) setError(error.message);
    setVendors(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(
    () => (vendors || []).filter((v) => (!cat || v.category === cat) && `${v.name} ${v.phone || ''}`.toLowerCase().includes(search.toLowerCase())),
    [vendors, search, cat]
  );

  return (
    <>
      <PageHeader title="Vendors" subtitle="Decorators, caterers, photographers and everyone you work with" actions={isAdmin ? <Button onClick={() => setEditing(BLANK)}>+ Vendor</Button> : null} />
      <ErrorBox error={error} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Input placeholder="Search vendors..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={cat} onChange={(e) => setCat(e.target.value)} options={VENDOR_CATEGORIES} placeholder="All categories" />
      </div>
      {!vendors ? <Spinner /> : shown.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white"><Empty>No vendors yet. Add the people you book for events.</Empty></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((v) => {
            const costs = v.event_costs || [];
            const due = costs.reduce((s, c) => s + num(c.amount) - num(c.paid_amount), 0);
            return (
              <div key={v.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{v.name}</div>
                    <div className="text-sm text-slate-500">{v.category || 'Vendor'}</div>
                  </div>
                  {isAdmin && <button onClick={() => setEditing(v)} className="text-sm font-medium text-brand-700">Edit</button>}
                </div>
                <div className="mt-2 text-sm text-slate-600">{v.phone}{v.email ? ` · ${v.email}` : ''}</div>
                {v.notes && <div className="mt-1 text-sm text-slate-500">{v.notes}</div>}
                <div className="mt-2 text-xs text-slate-500">
                  {isAdmin && `${costs.length} job${costs.length === 1 ? '' : 's'}`}
                  {isAdmin && due > 0 && <span className="ml-2 font-semibold text-rose-700">Due {money(due)}</span>}
                </div>
                {v.phone && (
                  <div className="mt-3 flex gap-2">
                    <a href={telLink(v.phone)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">Call</a>
                    <a href={whatsappLink(v.phone, `Namaste ${v.name}, `)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white">WhatsApp</a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <VendorModal vendor={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </>
  );
}

function VendorModal({ vendor, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');
  useEffect(() => { if (vendor) { setForm({ ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, vendor[k] || ''])) }); setError(''); } }, [vendor]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const row = { ...form, category: form.category || null, phone: form.phone || null, email: form.email || null, notes: form.notes || null };
    const res = vendor?.id
      ? await supabase.from('vendors').update(row).eq('id', vendor.id)
      : await supabase.from('vendors').insert(row);
    if (res.error) setError(res.error.message);
    else onSaved();
  };
  const remove = async () => {
    if (!confirm(`Delete ${vendor.name}? Their past costs stay on events.`)) return;
    await supabase.from('vendors').delete().eq('id', vendor.id);
    onSaved();
  };
  return (
    <Modal open={!!vendor} onClose={onClose} title={vendor?.id ? 'Edit vendor' : 'New vendor'}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Name *"><Input required value={form.name} onChange={set('name')} /></Field>
        <Field label="Category"><Select value={form.category} onChange={set('category')} options={VENDOR_CATEGORIES} placeholder="Select" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone"><Input type="tel" value={form.phone} onChange={set('phone')} /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
        </div>
        <Field label="Notes"><Textarea value={form.notes} onChange={set('notes')} placeholder="Rates, quality, reliability..." /></Field>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">Save</Button>
          {vendor?.id && <Button type="button" variant="danger" onClick={remove}>Delete</Button>}
        </div>
      </form>
    </Modal>
  );
}
