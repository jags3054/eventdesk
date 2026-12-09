'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SERVICE_UNITS, money, num, quoteTotals } from '@/lib/format';
import LibraryManager from '@/components/LibraryManager';
import { Button, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Tabs, Textarea } from '@/components/ui';

// A starter price list based on a typical 2-day wedding. Edit the prices after loading.
// The category becomes the "Particular" column of the quotation.
const SAMPLE_SERVICES = [
  ['Catering', 'High tea (tea, coffee, biscuits, welcome drink)', 'per plate', 70],
  ['Catering', 'Dinner - live counter', 'per plate', 260],
  ['Catering', 'Breakfast', 'per plate', 120],
  ['Catering', 'Lunch - veg thali / buffet', 'per plate', 320],
  ['Decoration', 'Haldi decoration (backdrop with banana leaf and shevanti ladi)', 'lump sum', 15000],
  ['Decoration', 'Main gate', 'per piece', 4000],
  ['Decoration', 'Entrance decoration panel', 'per piece', 2500],
  ['Decoration', 'Selfie point', 'lump sum', 15000],
  ['Decoration', 'Mirror welcome board', 'per piece', 3000],
  ['Decoration', 'Sangeet decoration', 'lump sum', 25000],
  ['Decoration', 'Chouri decoration', 'lump sum', 50000],
  ['Decoration', 'Main stage decoration for wedding', 'lump sum', 110000],
  ['Decoration', 'Stage matting', 'lump sum', 1500],
  ['Decoration', 'Acrylic logo', 'per piece', 3000],
  ['Light', 'LED lights', 'per piece', 150],
  ['Light', 'Light stand', 'per piece', 1000],
  ['Sound', 'Sound set (2 top, 2 base, 2 cordless mikes, operator)', 'per day', 8000],
  ['Couple Entry', 'Couple entry (band, phoolo ki chaddar, cold fire)', 'lump sum', 15000],
  ['Garland', 'Haar', 'per piece', 1750],
  ['Garland', 'Gajre', 'per piece', 50],
  ['Band & Ghoda', 'Band (8 people)', 'lump sum', 12000],
  ['Band & Ghoda', 'Ghoda', 'lump sum', 3000],
  ['Akshada Potali', 'Akshada potali with 2 ladies for distribution', 'lump sum', 2000],
  ['Rangoli', 'Rangoli at entrance', 'lump sum', 2000],
  ['Rangoli', 'Flower saptapadi for widhi with designer supari', 'lump sum', 4000],
  ['Anchor', 'Anchor for sangeet', 'lump sum', 8000],
  ['Stages', 'Stage 5x10', 'per piece', 3000],
  ['Stages', 'Stage 12x12', 'per piece', 4000],
  ['Fete', 'Fete', 'per piece', 70],
];

const BLANK = { name: '', category: '', unit: 'lump sum', price: '', description: '', active: true };

export default function ServicesPage() {
  const [tab, setTab] = useState('library');
  const [services, setServices] = useState(null);
  const [packages, setPackages] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [editingPkg, setEditingPkg] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      supabase.from('services').select('*').order('category').order('name'),
      supabase.from('packages').select('*, package_items(*)').order('name'),
    ]);
    if (s.error || p.error) setError((s.error || p.error).message);
    setServices(s.data || []);
    setPackages(p.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => [...new Set((services || []).map((s) => s.category).filter(Boolean))], [services]);

  const loadSample = async () => {
    if (!confirm('Add a sample price list of common event services? You can edit or delete any of them later.')) return;
    const rows = SAMPLE_SERVICES.map(([category, name, unit, price]) => ({ category, name, unit, price }));
    const { error } = await supabase.from('services').insert(rows);
    if (error) setError(error.message);
    load();
  };

  const groups = {};
  for (const s of (services || []).filter((x) => `${x.name} ${x.category || ''}`.toLowerCase().includes(search.toLowerCase()))) {
    (groups[s.category || 'Other'] ||= []).push(s);
  }

  return (
    <>
      <PageHeader
        title="Price list"
        subtitle="Save your services and packages once, then build quotations in a few taps"
        actions={tab === 'library' ? null : tab === 'services'
          ? <Button onClick={() => setEditing(BLANK)}>+ Service</Button>
          : <Button onClick={() => setEditingPkg({ name: '', description: '', package_items: [] })}>+ Package</Button>}
      />
      <ErrorBox error={error} />
      <Tabs tabs={[{ key: 'library', label: 'Item library' }, { key: 'services', label: 'Services', count: services?.length }, { key: 'packages', label: 'Packages', count: packages.length }]} active={tab} onChange={setTab} />

      {tab === 'library' && <LibraryManager />}

      {tab === 'services' && (!services ? <Spinner /> : services.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">Your price list is empty.</p>
          <div className="mt-3 flex justify-center gap-2">
            <Button onClick={() => setEditing(BLANK)}>Add a service</Button>
            <Button variant="secondary" onClick={loadSample}>Load sample list</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4"><Input placeholder="Search services..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="space-y-4">
            {Object.entries(groups).map(([cat, list]) => (
              <div key={cat} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase text-slate-500">{cat}</div>
                <ul className="divide-y divide-slate-100">
                  {list.map((s) => (
                    <li key={s.id}>
                      <button onClick={() => setEditing(s)} className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 ${s.active ? '' : 'opacity-50'}`}>
                        <div>
                          <div className="font-medium">{s.name} {!s.active && <span className="text-xs text-slate-500">(hidden)</span>}</div>
                          {s.description && <div className="text-sm text-slate-500">{s.description}</div>}
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-semibold">{money(s.price)}</div>
                          <div className="text-xs text-slate-500">{s.unit}</div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      ))}

      {tab === 'packages' && (
        packages.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white"><Empty>No packages yet. Make sets like &quot;Basic Wedding&quot; or &quot;Premium Birthday&quot; to add many items at once.</Empty></div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {packages.map((p) => (
              <button key={p.id} onClick={() => setEditingPkg(p)} className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-brand-500">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold">{p.name}</div>
                  <div className="font-semibold">{money(quoteTotals(p.package_items, 0, 0).total)}</div>
                </div>
                {p.description && <div className="text-sm text-slate-500">{p.description}</div>}
                <div className="mt-2 text-xs text-slate-500">{(p.package_items || []).length} items (before GST)</div>
              </button>
            ))}
          </div>
        )
      )}

      <ServiceModal service={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      <PackageModal pkg={editingPkg} services={services || []} onClose={() => setEditingPkg(null)} onSaved={() => { setEditingPkg(null); load(); }} />
    </>
  );
}

function ServiceModal({ service, categories, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');
  useEffect(() => {
    if (service) { setForm({ ...BLANK, ...service, price: service.price ?? '', description: service.description || '', category: service.category || '' }); setError(''); }
  }, [service]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const row = { name: form.name, category: form.category || null, unit: form.unit || null, price: num(form.price), description: form.description || null, active: form.active };
    const res = service?.id ? await supabase.from('services').update(row).eq('id', service.id) : await supabase.from('services').insert(row);
    if (res.error) setError(res.error.message);
    else onSaved();
  };
  const remove = async () => {
    if (!confirm('Delete this service? Old quotations keep their items.')) return;
    await supabase.from('services').delete().eq('id', service.id);
    onSaved();
  };
  return (
    <Modal open={!!service} onClose={onClose} title={service?.id ? 'Edit service' : 'New service'}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Service name *"><Input required value={form.name} onChange={set('name')} placeholder="e.g. Stage decoration" /></Field>
        <Field label="Section (Particular column)">
          <Input list="cats" value={form.category} onChange={set('category')} placeholder="e.g. Decoration, Catering" />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹) *"><Input type="number" min="0" step="any" required value={form.price} onChange={set('price')} /></Field>
          <Field label="Unit"><Select value={form.unit} onChange={set('unit')} options={SERVICE_UNITS} /></Field>
        </div>
        <Field label="Description (shown on quotation)"><Textarea value={form.description} onChange={set('description')} /></Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={set('active')} className="h-4 w-4 accent-brand-600" />
          Show in quotation picker
        </label>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">Save</Button>
          {service?.id && <Button type="button" variant="danger" onClick={remove}>Delete</Button>}
        </div>
      </form>
    </Modal>
  );
}

function PackageModal({ pkg, services, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pkg) return;
    setName(pkg.name || '');
    setDescription(pkg.description || '');
    setItems((pkg.package_items || []).sort((a, b) => a.sort - b.sort).map((i) => ({
      key: i.id || Math.random().toString(36).slice(2), section: i.section || '', title: i.title || '', style: i.style || 'normal',
      details: i.details || '', quantity: i.quantity ?? '', rate: i.rate ?? '', amount: i.amount ?? '',
    })));
    setError('');
  }, [pkg]);

  const addService = (id) => {
    const s = services.find((x) => x.id === id);
    if (s) setItems((a) => [...a, { key: Math.random().toString(36).slice(2), section: s.category || 'Other', title: s.name, style: 'normal', details: s.description || '', quantity: '', rate: '', amount: s.price }]);
  };
  const setItem = (key, k, v) => setItems((a) => a.map((i) => (i.key === key ? { ...i, [k]: v } : i)));

  const save = async (e) => {
    e.preventDefault();
    try {
      let id = pkg.id;
      if (id) {
        const { error } = await supabase.from('packages').update({ name, description: description || null }).eq('id', id);
        if (error) throw error;
        await supabase.from('package_items').delete().eq('package_id', id);
      } else {
        const { data, error } = await supabase.from('packages').insert({ name, description: description || null }).select('id').single();
        if (error) throw error;
        id = data.id;
      }
      const rows = items.filter((i) => i.title.trim() || i.details.trim()).map((i, idx) => ({
        package_id: id, section: i.section || 'Other', title: i.title || null, style: i.style, details: i.details || null,
        quantity: i.quantity === '' ? null : num(i.quantity), rate: i.rate === '' ? null : num(i.rate),
        amount: i.amount === '' ? null : num(i.amount), sort: idx,
      }));
      if (rows.length) {
        const { error } = await supabase.from('package_items').insert(rows);
        if (error) throw error;
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async () => {
    if (!confirm('Delete this package?')) return;
    await supabase.from('packages').delete().eq('id', pkg.id);
    onSaved();
  };

  return (
    <Modal open={!!pkg} onClose={onClose} title={pkg?.id ? 'Edit package' : 'New package'} wide>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">
          Easiest way: build a full quotation once, then press <strong>Save as package</strong> in the quotation. All its sections and lines are saved here.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Package name *"><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2-day Wedding - Standard" /></Field>
          <Field label="Description"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </div>
        <div className="rounded-lg border border-slate-200">
          {items.length === 0 && <Empty>No lines yet.</Empty>}
          {items.map((i) => (
            <div key={i.key} className="grid grid-cols-12 gap-2 border-b border-slate-100 p-2">
              <input className="col-span-4 rounded border border-slate-300 px-2 py-1.5 text-sm sm:col-span-3" value={i.section} onChange={(e) => setItem(i.key, 'section', e.target.value)} placeholder="Section" />
              <input className={`col-span-8 rounded border border-slate-300 px-2 py-1.5 text-sm sm:col-span-6 ${i.style !== 'normal' ? 'font-bold' : ''}`} value={i.title} onChange={(e) => setItem(i.key, 'title', e.target.value)} placeholder="Line" />
              <input type="number" className="col-span-9 rounded border border-slate-300 px-2 py-1.5 text-sm sm:col-span-2" value={i.amount} onChange={(e) => setItem(i.key, 'amount', e.target.value)} placeholder="Amount" />
              <button type="button" onClick={() => setItems((a) => a.filter((x) => x.key !== i.key))} className="col-span-3 text-slate-400 hover:text-rose-600 sm:col-span-1">&times;</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2">
            <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value="" onChange={(e) => addService(e.target.value)}>
              <option value="">+ Add service</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({money(s.price)})</option>)}
            </select>
            <span className="text-sm font-semibold">Total {money(quoteTotals(items, 0, 0).total)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">Save package</Button>
          {pkg?.id && <Button type="button" variant="danger" onClick={remove}>Delete</Button>}
        </div>
      </form>
    </Modal>
  );
}
