'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { parseOptions } from '@/lib/library';
import { amountIN, num } from '@/lib/format';
import { Button, Field, Input, Modal } from './ui';

// Pick a section → group (High tea, Breakfast, Haldi...) → tick items.
// The heading (e.g. "Dinner for 150pax:") is always typed by hand.
export default function LibraryPicker({ open, onClose, groups, startSection, guests, onAdd }) {
  const sections = useMemo(() => {
    const out = [];
    for (const g of groups) if (!out.includes(g.section)) out.push(g.section);
    return out;
  }, [groups]);

  const [section, setSection] = useState('');
  const [groupId, setGroupId] = useState('');
  const [day, setDay] = useState('');
  const [heading, setHeading] = useState('');
  const [style, setStyle] = useState('underline');
  const [amount, setAmount] = useState('');
  const [qty, setQty] = useState('');
  const [rate, setRate] = useState('');
  const [items, setItems] = useState([]); // { name, amount, on }
  const [custom, setCustom] = useState('');
  const [filter, setFilter] = useState('');

  const group = groups.find((g) => g.id === groupId);
  const listMode = group?.mode !== 'lines';

  useEffect(() => {
    if (!open) return;
    const s = startSection && sections.includes(startSection) ? startSection : sections[0] || '';
    setSection(s);
    setGroupId('');
    setDay('');
  }, [open, startSection, sections]);

  useEffect(() => {
    if (!group) { setItems([]); return; }
    setItems(parseOptions(group.options).map((o) => ({ ...o, on: false })));
    setHeading('');
    setAmount('');
    setQty(group.mode !== 'lines' && guests ? String(guests) : '');
    setRate('');
    setStyle(group.mode === 'lines' ? 'bold' : 'underline');
    setCustom('');
    setFilter('');
  }, [groupId]); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = items.filter((i) => i.on);
  const calc = num(qty) > 0 && num(rate) > 0;
  const headingAmount = calc ? num(qty) * num(rate) : num(amount);
  const linesTotal = listMode ? 0 : picked.reduce((s, i) => s + num(i.amount), 0);
  const canAdd = !!group && (listMode ? !!heading.trim() : picked.length > 0 || !!heading.trim());

  const toggle = (idx) => setItems((a) => a.map((x, i) => (i === idx ? { ...x, on: !x.on } : x)));
  const setItem = (idx, k, v) => setItems((a) => a.map((x, i) => (i === idx ? { ...x, [k]: v } : x)));
  const addCustom = () => {
    const name = custom.trim();
    if (!name) return;
    setItems((a) => [...a, { name, amount: '', on: true }]);
    setCustom('');
  };

  const submit = () => {
    const rows = [];
    if (day.trim()) rows.push({ title: day.trim(), style: 'bold' });
    if (listMode) {
      rows.push({
        title: heading.trim(), style, details: picked.map((i) => i.name).join('\n'),
        ...(calc ? { quantity: qty, rate } : { amount }),
      });
    } else {
      if (heading.trim()) rows.push({ title: heading.trim(), style, ...(calc ? { quantity: qty, rate } : { amount }) });
      for (const i of picked) rows.push({ title: i.name, style: 'normal', amount: i.amount === '' ? '' : String(i.amount) });
    }
    onAdd(section, rows);
  };

  const shown = items.map((it, idx) => ({ ...it, idx })).filter((it) => !filter || it.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <Modal open={open} onClose={onClose} title="Add from item library" wide>
      {groups.length === 0 ? (
        <p className="text-sm text-slate-600">
          The item library is empty. Ask the admin to open <Link href="/services" className="font-medium text-brand-700">Price list → Item library</Link> and press <strong>Load sample library</strong>.
        </p>
      ) : (
        <div className="space-y-4">
          {/* 1. Section */}
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-slate-500">1. Section</div>
            <div className="flex flex-wrap gap-1.5">
              {sections.map((s) => (
                <button key={s} onClick={() => { setSection(s); setGroupId(''); }}
                  className={`rounded-full border px-3 py-1 text-sm ${section === s ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'}`}>{s}</button>
              ))}
            </div>
          </div>

          {/* 2. Group */}
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-slate-500">2. What to add</div>
            <div className="flex flex-wrap gap-1.5">
              {groups.filter((g) => g.section === section).map((g) => (
                <button key={g.id} onClick={() => setGroupId(g.id)}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${groupId === g.id ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-300 bg-white'}`}>{g.name}</button>
              ))}
            </div>
          </div>

          {group && (
            <>
              {/* 3. Heading typed by hand */}
              <div className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
                <Field label="Day line (optional)" hint="Shown in bold above, e.g. 1st Day: (Jain food)">
                  <Input value={day} onChange={(e) => setDay(e.target.value)} placeholder="1st Day:" />
                </Field>
                <Field label={listMode ? 'Heading (type it) *' : 'Heading (optional)'} hint={listMode ? `e.g. ${group.name} for ${guests || 150}pax:` : 'e.g. Sangeet decoration –'}>
                  <div className="flex gap-1">
                    <div className="flex shrink-0 overflow-hidden rounded-lg border border-slate-300">
                      {[{ v: 'normal', l: 'A', c: '' }, { v: 'bold', l: 'B', c: 'font-bold' }, { v: 'underline', l: 'U', c: 'font-bold underline' }].map((s) => (
                        <button key={s.v} type="button" onClick={() => setStyle(s.v)} className={`w-7 text-sm ${s.c} ${style === s.v ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}>{s.l}</button>
                      ))}
                    </div>
                    <Input value={heading} onChange={(e) => setHeading(e.target.value)} autoFocus />
                  </div>
                </Field>
                <Field label={listMode ? 'Amount for this heading' : 'Amount for heading (optional)'}>
                  <Input type="number" min="0" value={calc ? headingAmount : amount} onChange={(e) => setAmount(e.target.value)} disabled={calc} placeholder="e.g. 39000" />
                </Field>
                <Field label="or Pax × rate" hint={calc ? `= ₹${amountIN(headingAmount)}` : 'Fill both to calculate'}>
                  <div className="flex items-center gap-1">
                    <Input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Pax" />
                    <span>×</span>
                    <Input type="number" min="0" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate" />
                  </div>
                </Field>
              </div>

              {/* 4. Items */}
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase text-slate-500">
                    3. Tick items ({picked.length} selected){!listMode && ' · each becomes its own line'}
                  </div>
                  <div className="flex gap-3 text-sm">
                    <button onClick={() => setItems((a) => a.map((x) => ({ ...x, on: true })))} className="text-brand-700">Select all</button>
                    <button onClick={() => setItems((a) => a.map((x) => ({ ...x, on: false })))} className="text-slate-500">Clear</button>
                  </div>
                </div>
                {items.length > 10 && <div className="mb-2"><Input placeholder="Search items..." value={filter} onChange={(e) => setFilter(e.target.value)} /></div>}
                <div className={`grid gap-1.5 ${listMode ? 'sm:grid-cols-2' : ''}`}>
                  {shown.map((it) => (
                    <div key={it.idx} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${it.on ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                      <input type="checkbox" checked={it.on} onChange={() => toggle(it.idx)} className="h-4 w-4 shrink-0 accent-brand-600" />
                      {it.on ? (
                        <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" value={it.name} onChange={(e) => setItem(it.idx, 'name', e.target.value)} />
                      ) : (
                        <span className="min-w-0 flex-1 cursor-pointer text-sm" onClick={() => toggle(it.idx)}>{it.name.replace(/\*\*/g, '')}</span>
                      )}
                      {!listMode && it.on && (
                        <input type="number" min="0" className="w-24 rounded border border-slate-300 px-2 py-0.5 text-sm" placeholder="Amount"
                          value={it.amount} onChange={(e) => setItem(it.idx, 'amount', e.target.value)} />
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())} placeholder="Add another item (only for this quotation)" />
                  <Button variant="secondary" onClick={addCustom}>Add</Button>
                </div>
              </div>

              {/* Preview */}
              {canAdd && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                  <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Preview in {section}</div>
                  {day && <div className="font-bold">{day}</div>}
                  {heading && (
                    <div className="flex justify-between gap-3">
                      <span className={style === 'underline' ? 'font-bold underline' : style === 'bold' ? 'font-bold' : ''}>{heading}</span>
                      <span>{headingAmount ? amountIN(headingAmount) : ''}</span>
                    </div>
                  )}
                  {picked.map((i, k) => (
                    <div key={k} className="flex justify-between gap-3">
                      <span>{i.name.replace(/\*\*/g, '')}</span>
                      <span>{!listMode && num(i.amount) ? amountIN(i.amount) : ''}</span>
                    </div>
                  ))}
                  {!listMode && linesTotal > 0 && <div className="mt-1 text-right text-xs text-slate-500">Items total ₹{amountIN(linesTotal + headingAmount)}</div>}
                </div>
              )}

              <Button className="w-full" size="lg" onClick={submit} disabled={!canAdd}>
                {listMode && !heading.trim() ? 'Type a heading first' : `Add to ${section}`}
              </Button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
