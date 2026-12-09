'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SAMPLE_LIBRARY, parseOptions } from '@/lib/library';
import { QUOTE_SECTIONS, amountIN } from '@/lib/format';
import { Button, Empty, ErrorBox, Field, Input, Modal, Select, Spinner, Textarea } from './ui';

// Admin screen: Price list → Item library
export default function LibraryManager() {
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('item_groups').select('*').order('sort').order('created_at');
    if (error) setError(error.message.includes('item_groups') ? 'Run supabase/upgrade-v4.sql in Supabase first.' : error.message);
    setGroups(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const sections = useMemo(() => {
    const out = [];
    for (const g of groups || []) if (!out.includes(g.section)) out.push(g.section);
    return out;
  }, [groups]);

  const loadSample = async () => {
    if (!confirm('Add the sample library (Catering menus, Decoration, Light, Sound and all other sections from your quotation)? You can edit everything afterwards.')) return;
    const rows = SAMPLE_LIBRARY.map(([section, name, mode, options], i) => ({ section, name, mode, options, sort: i }));
    const { error } = await supabase.from('item_groups').insert(rows);
    if (error) setError(error.message);
    load();
  };

  const move = async (g, dir) => {
    const list = (groups || []).filter((x) => x.section === g.section);
    const i = list.findIndex((x) => x.id === g.id);
    const other = list[i + dir];
    if (!other) return;
    await Promise.all([
      supabase.from('item_groups').update({ sort: other.sort }).eq('id', g.id),
      supabase.from('item_groups').update({ sort: g.sort === other.sort ? g.sort + dir : g.sort }).eq('id', other.id),
    ]);
    load();
  };

  if (!groups) return <Spinner />;

  return (
    <>
      <ErrorBox error={error} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Groups of items to tick while making a quotation. Example: <strong>Catering → Breakfast</strong> lists Idli, Wada, Sambar...
          The heading (like &quot;Breakfast for 300pax:&quot;) is typed in the quotation.
        </p>
        <div className="flex gap-2">
          {groups.length === 0 && <Button variant="secondary" onClick={loadSample}>Load sample library</Button>}
          <Button onClick={() => setEditing({ section: sections[0] || 'Catering', name: '', mode: 'list', options: '', sort: groups.length })}>+ Group</Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white"><Empty>No groups yet. Press <strong>Load sample library</strong> to start from your quotation.</Empty></div>
      ) : (
        <div className="space-y-4">
          {sections.map((sec) => (
            <div key={sec} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
                <span className="font-semibold">{sec}</span>
                <button onClick={() => setEditing({ section: sec, name: '', mode: 'list', options: '', sort: groups.length })} className="text-sm font-medium text-brand-700">+ Group in {sec}</button>
              </div>
              <ul className="divide-y divide-slate-100">
                {groups.filter((g) => g.section === sec).map((g) => {
                  const opts = parseOptions(g.options);
                  return (
                    <li key={g.id} className="flex items-start gap-3 px-4 py-3">
                      <button onClick={() => setEditing(g)} className="min-w-0 flex-1 text-left">
                        <div className="font-medium">{g.name} <span className="ml-1 text-xs font-normal text-slate-500">{g.mode === 'lines' ? 'separate lines with amounts' : 'heading + list'}</span></div>
                        <div className="line-clamp-2 text-sm text-slate-500">
                          {opts.map((o) => o.name.replace(/\*\*/g, '') + (o.amount !== '' ? ` (${amountIN(o.amount)})` : '')).join(' · ') || 'No items'}
                        </div>
                      </button>
                      <div className="flex shrink-0 gap-1 text-slate-400">
                        <button onClick={() => move(g, -1)} className="px-1 hover:text-slate-700">&uarr;</button>
                        <button onClick={() => move(g, 1)} className="px-1 hover:text-slate-700">&darr;</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <GroupModal group={editing} sections={[...new Set([...sections, ...QUOTE_SECTIONS])]} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </>
  );
}

function GroupModal({ group, sections, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  useEffect(() => { if (group) { setForm({ section: group.section, name: group.name, mode: group.mode, options: group.options || '', sort: group.sort ?? 0 }); setError(''); } }, [group]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const row = { section: form.section.trim(), name: form.name.trim(), mode: form.mode, options: form.options, sort: Number(form.sort) || 0 };
    const res = group.id ? await supabase.from('item_groups').update(row).eq('id', group.id) : await supabase.from('item_groups').insert(row);
    if (res.error) setError(res.error.message);
    else onSaved();
  };
  const remove = async () => {
    if (!confirm(`Delete the group "${group.name}"? Quotations already made are not changed.`)) return;
    await supabase.from('item_groups').delete().eq('id', group.id);
    onSaved();
  };

  return (
    <Modal open={!!group} onClose={onClose} title={group?.id ? `Edit ${group.name}` : 'New group'} wide>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Section (Particular)">
            <Input list="lib-sections" required value={form.section || ''} onChange={set('section')} />
            <datalist id="lib-sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Group name"><Input required value={form.name || ''} onChange={set('name')} placeholder="e.g. Breakfast" /></Field>
          <Field label="How it appears">
            <Select value={form.mode || 'list'} onChange={set('mode')} options={[
              { value: 'list', label: 'Heading + list of items (menus)' },
              { value: 'lines', label: 'Each item a line with its own amount' },
            ]} />
          </Field>
        </div>
        <Field label="Items (one per line)" hint='Add " | amount" after an item to fill its amount automatically, e.g. Main gate -1 | 4000. Use **bold** for bold words.'>
          <Textarea rows={14} value={form.options || ''} onChange={set('options')} placeholder={'Idli\nWada\nSambar\nCoconut chutney'} />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">Save</Button>
          {group?.id && <Button type="button" variant="danger" onClick={remove}>Delete</Button>}
        </div>
      </form>
    </Modal>
  );
}
