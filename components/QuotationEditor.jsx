'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { errMsg, getSettings, getTeam, nextQuoteNumber, scheduleFollowup, setFinalAmount, uploadFile } from '@/lib/data';
import {
  DEFAULT_TERMS, QUOTE_SECTIONS, QUOTE_STATUSES, addDays, amountIN, dateRangeText, fmtDate, itemAmount, money, num,
  quoteTotals, statusInfo, todayISO, whatsappLink,
} from '@/lib/format';
import { useAuth } from './AppShell';
import { Badge, Button, ErrorBox, Field, Input, Modal, Select, Spinner, Textarea } from './ui';
import LibraryPicker from './LibraryPicker';

const uid = () => Math.random().toString(36).slice(2);
const newRow = (section, extra = {}) => ({ key: uid(), section, title: '', style: 'normal', details: '', quantity: '', rate: '', amount: '', ...extra });

// Turns pasted lines (e.g. copied from a Word quotation) into rows.
// A number at the end of a line becomes its amount; lines ending in ":" become bold.
function parsePasted(section, text) {
  const rows = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\t+/g, '  ').trimEnd();
    if (!line.trim()) { rows.push(newRow(section)); continue; }
    let title = line.trim();
    let amount = '';
    const m = title.match(/^(.*\S)\s{1,}([\d,]{3,})$/);
    if (m && num(m[2].replace(/,/g, '')) >= 100) { title = m[1].trim(); amount = m[2].replace(/,/g, ''); }
    const style = /:\s*$/.test(title) || /day\b/i.test(title) && title.length < 30 ? 'bold' : 'normal';
    rows.push(newRow(section, { title, amount, style }));
  }
  while (rows.length && !rows[rows.length - 1].title) rows.pop();
  return rows;
}

function sectionNames(items) {
  const out = [];
  for (const it of items) if (!out.includes(it.section)) out.push(it.section);
  return out;
}

function fromLead(lead) {
  if (!lead) return {};
  return {
    client_title: lead.customer_name || '',
    event_name: lead.event_type ? `${lead.event_type}${/event/i.test(lead.event_type) ? '' : ' Event'}` : '',
    venue: lead.venue || '',
    date_text: dateRangeText(lead.event_date, lead.event_end_date),
    pax_text: lead.guests ? `${lead.guests} Pax` : '',
  };
}

export default function QuotationEditor({ quotationId, initialLeadId }) {
  const router = useRouter();
  const { member, isAdmin } = useAuth();
  const [team, setTeam] = useState([]);
  const [settings, setSettings] = useState(null);
  const [leads, setLeads] = useState([]);
  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [library, setLibrary] = useState([]);
  const [libFor, setLibFor] = useState(null);
  const [dealInfo, setDealInfo] = useState(null);
  const loadDealRef = useRef(null);
  const [quote, setQuote] = useState(null);
  const [items, setItems] = useState([]);
  const [images, setImages] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pasteFor, setPasteFor] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const s = await getSettings();
        setSettings(s);
        getTeam().then(setTeam);
        const [l, sv, pk, lib] = await Promise.all([
          supabase.from('leads').select('id, customer_name, phone, event_type, event_date, event_end_date, venue, guests, status').order('created_at', { ascending: false }),
          supabase.from('services').select('*').eq('active', true).order('category').order('name'),
          supabase.from('packages').select('*, package_items(*)').order('name'),
          supabase.from('item_groups').select('*').order('sort').order('created_at'),
        ]);
        setLibrary(lib.data || []);
        setLeads(l.data || []);
        setServices(sv.data || []);
        setPackages(pk.data || []);

        if (quotationId) {
          const { data, error } = await supabase.from('quotations').select('*, quotation_items(*), quotation_images(*)').eq('id', quotationId).single();
          if (error) throw error;
          const { quotation_items, quotation_images, ...q } = data;
          setQuote(q);
          setItems((quotation_items || []).sort((a, b) => a.sort - b.sort).map((it) => ({
            key: it.id, section: it.section || '', title: it.title || '', style: it.style || 'normal', details: it.details || '',
            quantity: it.quantity ?? '', rate: it.rate ?? '', amount: it.amount ?? '',
          })));
          setImages((quotation_images || []).sort((a, b) => a.sort - b.sort).map((im) => ({ key: im.id, caption: im.caption || '', image_url: im.image_url })));
        } else {
          const lead = (l.data || []).find((x) => x.id === initialLeadId);
          setQuote({
            lead_id: initialLeadId || '', ...fromLead(lead),
            quote_date: todayISO(), valid_until: addDays(todayISO(), 15),
            discount: 0, gst_percent: s.default_gst ?? 0, notes: '', terms: s.terms || DEFAULT_TERMS, status: 'draft',
          });
          setItems([newRow('Catering')]);
        }
      } catch (e) {
        setError(errMsg(e));
      }
    })();
  }, [quotationId, initialLeadId]);

  useEffect(() => {
    if (quote?.status === 'accepted' && quote?.lead_id && isAdmin) loadDealRef.current?.(quote.lead_id);
  }, [quote?.status, quote?.lead_id, isAdmin]);

  const totals = useMemo(() => quoteTotals(items, quote?.discount, quote?.gst_percent), [items, quote?.discount, quote?.gst_percent]);
  const sections = useMemo(() => sectionNames(items), [items]);
  const lead = leads.find((l) => l.id === quote?.lead_id);

  if (error && !quote) return <ErrorBox error={error} />;
  if (!quote || !settings) return <Spinner />;

  const touch = () => setDirty(true);
  const setQ = (k) => (e) => { setQuote((q) => ({ ...q, [k]: e.target.value })); touch(); };

  const chooseLead = (e) => {
    const id = e.target.value;
    const l = leads.find((x) => x.id === id);
    setQuote((q) => {
      const auto = fromLead(l);
      const next = { ...q, lead_id: id };
      for (const k of Object.keys(auto)) if (!q[k]) next[k] = auto[k];
      return next;
    });
    touch();
  };
  const refillFromLead = () => { if (lead) { setQuote((q) => ({ ...q, ...fromLead(lead) })); touch(); } };

  /* ----- rows ----- */
  const setItem = (key, k, v) => { setItems((arr) => arr.map((it) => (it.key === key ? { ...it, [k]: v } : it))); touch(); };
  const removeItem = (key) => { setItems((arr) => arr.filter((it) => it.key !== key)); touch(); };
  const addRowTo = (section, afterKey) => {
    setItems((arr) => {
      const a = [...arr];
      const idx = afterKey ? a.findIndex((x) => x.key === afterKey) : a.map((x) => x.section).lastIndexOf(section);
      a.splice(idx + 1, 0, newRow(section));
      return a;
    });
    touch();
  };
  const moveRow = (key, dir) => {
    setItems((arr) => {
      const a = [...arr];
      const i = a.findIndex((x) => x.key === key);
      let j = i + dir;
      while (j >= 0 && j < a.length && a[j].section !== a[i].section) j += dir;
      if (j < 0 || j >= a.length) return a;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });
    touch();
  };
  const regroup = (arr, order) => order.flatMap((s) => arr.filter((x) => x.section === s));
  const addSection = (name) => {
    const n = (name || '').trim();
    if (!n) return;
    if (sections.includes(n)) { setNotice(`"${n}" is already in this quotation`); return; }
    setItems((arr) => [...arr, newRow(n)]);
    touch();
  };
  const renameSection = (oldName) => {
    const n = prompt('Rename section', oldName);
    if (!n || n === oldName) return;
    setItems((arr) => arr.map((x) => (x.section === oldName ? { ...x, section: n.trim() } : x)));
    touch();
  };
  const moveSection = (name, dir) => {
    const order = [...sections];
    const i = order.indexOf(name);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setItems((arr) => regroup(arr, order));
    touch();
  };
  const removeSection = (name) => {
    if (!confirm(`Remove the whole "${name}" section?`)) return;
    setItems((arr) => arr.filter((x) => x.section !== name));
    touch();
  };
  const insertRows = (rows) => {
    // Put each row into its section, creating sections at the end if needed
    setItems((arr) => {
      const clean = arr.filter((x) => x.title || x.details || num(x.amount));
      const order = sectionNames(clean);
      for (const r of rows) if (!order.includes(r.section)) order.push(r.section);
      return regroup([...clean, ...rows], order);
    });
    touch();
  };
  const addService = (s) => {
    const perHead = ['per plate', 'per person'].includes(s.unit);
    insertRows([newRow(s.category || 'Other', {
      title: s.name, details: s.description || '',
      ...(perHead && lead?.guests ? { quantity: lead.guests, rate: s.price } : { amount: s.price }),
    })]);
  };
  const addPackage = (pkgId) => {
    const p = packages.find((x) => x.id === pkgId);
    if (!p) return;
    insertRows((p.package_items || []).sort((a, b) => a.sort - b.sort).map((it) => newRow(it.section || 'Other', {
      title: it.title || '', style: it.style || 'normal', details: it.details || '',
      quantity: it.quantity ?? '', rate: it.rate ?? '', amount: it.amount ?? '',
    })));
    setNotice(`Package "${p.name}" added`);
  };
  const saveAsPackage = async () => {
    const name = prompt('Package name (e.g. "2-day Wedding - Standard")');
    if (!name) return;
    try {
      const { data, error } = await supabase.from('packages').insert({ name }).select('id').single();
      if (error) throw error;
      const rows = items.filter((x) => x.title || x.details).map((it, i) => ({
        package_id: data.id, section: it.section, title: it.title || null, style: it.style, details: it.details || null,
        quantity: it.quantity === '' ? null : num(it.quantity), rate: it.rate === '' ? null : num(it.rate),
        amount: it.amount === '' ? null : num(it.amount), sort: i,
      }));
      if (rows.length) {
        const { error: e2 } = await supabase.from('package_items').insert(rows);
        if (e2) throw e2;
      }
      setPackages((p) => [...p, { id: data.id, name, package_items: rows }]);
      setNotice(`Saved as package "${name}". Use it from "Insert package" in new quotations.`);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  /* ----- photos ----- */
  const uploadImages = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      for (const f of files) {
        if (f.size > 5 * 1024 * 1024) throw new Error(`${f.name} is larger than 5 MB.`);
        const url = await uploadFile('quote-images', member.business_id, f, 'ref');
        setImages((arr) => [...arr, { key: uid(), caption: f.name.replace(/\.[^.]+$/, ''), image_url: url }]);
      }
      touch();
    } catch (err) {
      setError(errMsg(err));
    }
    setUploading(false);
  };
  const moveImage = (i, dir) => {
    setImages((arr) => {
      const a = [...arr];
      const j = i + dir;
      if (j < 0 || j >= a.length) return a;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });
    touch();
  };

  /* ----- save ----- */
  const save = async () => {
    setError('');
    if (!quote.lead_id) { setError('Choose the customer (enquiry) for this quotation.'); return null; }
    const clean = items.filter((it) => it.title.trim() || it.details.trim() || num(it.amount));
    if (clean.length === 0) { setError('Add at least one line.'); return null; }
    setSaving(true);
    try {
      const row = {
        lead_id: quote.lead_id,
        client_title: quote.client_title || null, event_name: quote.event_name || null, venue: quote.venue || null,
        date_text: quote.date_text || null, pax_text: quote.pax_text || null,
        quote_date: quote.quote_date || todayISO(), valid_until: quote.valid_until || null,
        discount: num(quote.discount), gst_percent: num(quote.gst_percent),
        notes: quote.notes || null, terms: quote.terms || null,
      };
      let id = quote.id;
      let saved = quote;
      if (id) {
        const { error } = await supabase.from('quotations').update(row).eq('id', id);
        if (error) throw error;
        for (const t of ['quotation_items', 'quotation_images']) {
          const { error: e2 } = await supabase.from(t).delete().eq('quotation_id', id);
          if (e2) throw e2;
        }
      } else {
        row.quote_number = await nextQuoteNumber(settings.quote_prefix || 'QT');
        row.version = 1;
        const { data, error } = await supabase.from('quotations').insert(row).select('*').single();
        if (error) throw error;
        id = data.id;
        saved = data;
      }
      const itemRows = clean.map((it, i) => ({
        quotation_id: id, sort: i, section: it.section || 'Other', title: it.title.trim() || null, style: it.style,
        details: it.details.replace(/\s+$/, '') || null,
        quantity: it.quantity === '' ? null : num(it.quantity), rate: it.rate === '' ? null : num(it.rate),
        amount: itemAmount(it) || null,
      }));
      const { error: e3 } = await supabase.from('quotation_items').insert(itemRows);
      if (e3) throw e3;
      if (images.length) {
        const { error: e4 } = await supabase.from('quotation_images').insert(
          images.map((im, i) => ({ quotation_id: id, caption: im.caption || null, image_url: im.image_url, sort: i }))
        );
        if (e4) throw e4;
      }
      setDirty(false);
      setSaving(false);
      if (!quote.id) { router.replace(`/quotations/${id}`); return id; }
      setQuote((q) => ({ ...q, ...saved, ...row }));
      setNotice('Saved');
      return id;
    } catch (e) {
      setError(errMsg(e));
      setSaving(false);
      return null;
    }
  };

  const shareUrl = quote.share_token && typeof window !== 'undefined' ? `${window.location.origin}/share/${quote.share_token}` : '';

  const shareWhatsApp = async () => {
    if (dirty) { const ok = await save(); if (!ok) return; }
    const name = quote.client_title || lead?.customer_name || '';
    const text =
      `Namaste ${name},\n\nThank you for choosing ${settings.business_name || 'us'}. Please find the quotation for your ${quote.event_name || lead?.event_type || 'event'}` +
      `${quote.date_text ? ` (${quote.date_text})` : ''}.\n\nTotal: ₹${amountIN(totals.total)}\n\nView / download: ${shareUrl}\n\nPlease let us know if you would like any changes.\n- ${settings.business_name || ''}`;
    window.open(whatsappLink(lead?.phone, text), '_blank');
    if (quote.status === 'draft') {
      await supabase.from('quotations').update({ status: 'sent' }).eq('id', quote.id);
      setQuote((q) => ({ ...q, status: 'sent', sent_by: member.user_id, sent_at: new Date().toISOString() }));
      if (lead && lead.status === 'new') await supabase.from('leads').update({ status: 'quoted' }).eq('id', lead.id);
      if (lead) await scheduleFollowup(lead.id, settings.followup_days || 3, `Follow up on quotation ${quote.quote_number}`);
      setNotice(`Marked as sent. Follow-up added for ${fmtDate(addDays(todayISO(), settings.followup_days || 3))}.`);
    }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(shareUrl); setNotice('Link copied'); } catch { prompt('Copy this link:', shareUrl); }
  };

  const openPrint = async () => {
    if (dirty) { const ok = await save(); if (!ok) return; }
    window.open(`/quotations/${quote.id}/print`, '_blank');
  };

  // Loads the event amount and plan so the "Payment" box can show them
  const loadDeal = async (leadId) => {
    if (!isAdmin || !leadId) return;
    const [d, p, pl] = await Promise.all([
      supabase.from('lead_deals').select('final_amount').eq('lead_id', leadId).maybeSingle(),
      supabase.from('payments').select('amount').eq('lead_id', leadId),
      supabase.from('payment_plan').select('*').eq('lead_id', leadId).order('sort'),
    ]);
    setDealInfo({
      final: d.data?.final_amount ?? null,
      received: (p.data || []).reduce((s, x) => s + num(x.amount), 0),
      plan: pl.data || [],
    });
  };

  loadDealRef.current = loadDeal;

  const setStatus = async (status) => {
    if (dirty) { const ok = await save(); if (!ok) return; }
    const { error } = await supabase.from('quotations').update({ status }).eq('id', quote.id);
    if (error) return setError(error.message);
    setQuote((q) => ({ ...q, status }));
    if (status !== 'accepted' || !lead) return;

    // Confirm the event. The database also does this; doing it here too means it works
    // even if an upgrade file was not run.
    await supabase.from('leads').update({ status: 'confirmed' }).eq('id', lead.id).in('status', ['new', 'quoted', 'negotiating']);
    if (isAdmin) {
      const { data: deal } = await supabase.from('lead_deals').select('final_amount').eq('lead_id', lead.id).maybeSingle();
      let amount = deal?.final_amount;
      if (amount == null) {
        amount = Math.round(totals.total);
        const { error: e2 } = await setFinalAmount(lead.id, amount);
        if (e2) setError(`Could not save the event amount: ${e2.message}`);
      }
      await supabase.rpc('make_default_plan', { p_lead: lead.id, p_total: amount });
      await loadDeal(lead.id);
    }
    setNotice('Accepted. The event is Confirmed.');
  };

  const newVersion = async () => {
    if (dirty) { const ok = await save(); if (!ok) return; }
    setSaving(true);
    try {
      const { data: maxV } = await supabase.from('quotations').select('version').eq('quote_number', quote.quote_number).order('version', { ascending: false }).limit(1);
      const { id, share_token, created_at, business_id, created_by, sent_by, sent_at, updated_by, updated_at, ...rest } = quote;
      const { data, error } = await supabase.from('quotations')
        .insert({ ...rest, version: (maxV?.[0]?.version || quote.version || 1) + 1, status: 'draft', quote_date: todayISO() })
        .select('id').single();
      if (error) throw error;
      const rows = items.filter((it) => it.title || it.details || num(it.amount)).map((it, i) => ({
        quotation_id: data.id, sort: i, section: it.section, title: it.title || null, style: it.style, details: it.details || null,
        quantity: it.quantity === '' ? null : num(it.quantity), rate: it.rate === '' ? null : num(it.rate), amount: itemAmount(it) || null,
      }));
      if (rows.length) { const { error: e2 } = await supabase.from('quotation_items').insert(rows); if (e2) throw e2; }
      if (images.length) {
        const { error: e3 } = await supabase.from('quotation_images').insert(images.map((im, i) => ({ quotation_id: data.id, caption: im.caption || null, image_url: im.image_url, sort: i })));
        if (e3) throw e3;
      }
      router.push(`/quotations/${data.id}`);
    } catch (e) {
      setError(errMsg(e));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm('Delete this quotation?')) return;
    await supabase.from('quotations').delete().eq('id', quote.id);
    router.replace(lead ? `/leads/${lead.id}` : '/quotations');
  };

  const nameOf = (id) => team.find((m) => m.user_id === id)?.name || (id ? 'team member' : '-');
  const st = statusInfo(QUOTE_STATUSES, quote.status);
  const unusedSections = QUOTE_SECTIONS.filter((s) => !sections.includes(s));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {lead && <Link href={`/leads/${lead.id}`} className="text-sm text-slate-500 hover:underline">&larr; {lead.customer_name}</Link>}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{quote.id ? `${quote.quote_number}${quote.version > 1 ? ` (v${quote.version})` : ''}` : 'New quotation'}</h1>
            {quote.id && <Badge className={st.color}>{st.label}</Badge>}
          </div>
          {quote.id && (
            <p className="mt-1 text-xs text-slate-500">
              Made by {nameOf(quote.created_by)} on {fmtDate(quote.created_at?.slice(0, 10))}
              {quote.sent_at ? ` · Sent by ${nameOf(quote.sent_by)} on ${fmtDate(quote.sent_at.slice(0, 10))}` : ''}
              {quote.updated_by && quote.updated_by !== quote.created_by ? ` · Last edited by ${nameOf(quote.updated_by)}` : ''}
            </p>
          )}
        </div>
        {quote.id && (
          <div className="flex flex-wrap gap-2">
            <Button variant="whatsapp" onClick={shareWhatsApp} disabled={saving}>Send on WhatsApp</Button>
            <Button variant="secondary" onClick={openPrint} disabled={saving}>PDF / Print</Button>
            <Button variant="secondary" onClick={copyLink}>Copy link</Button>
          </div>
        )}
      </div>

      <ErrorBox error={error} />
      {notice && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" onClick={() => setNotice('')}>{notice}</div>}

      {quote.status === 'accepted' && lead && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-semibold text-emerald-900">Event confirmed · Payment</div>
              {isAdmin && dealInfo ? (
                <div className="mt-1 text-sm text-emerald-900">
                  Final amount <strong>{money(dealInfo.final ?? totals.total)}</strong> · Received <strong>{money(dealInfo.received)}</strong> ·
                  Balance <strong>{money(num(dealInfo.final ?? totals.total) - dealInfo.received)}</strong>
                  {dealInfo.plan.length > 0 && (
                    <ul className="mt-2 space-y-0.5">
                      {dealInfo.plan.map((p) => (
                        <li key={p.id}>{p.label}: <strong>{money(p.amount)}</strong>{p.due_date ? ` · due ${fmtDate(p.due_date)}` : ''}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="mt-1 text-sm text-emerald-900">{isAdmin ? 'Loading...' : 'The admin can now record the advance payment.'}</div>
              )}
            </div>
            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                <Link href={`/leads/${lead.id}?tab=payments`} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white">Record payment →</Link>
                <Link href={`/quotations/${quote.id}/invoice`} className="rounded-lg border border-emerald-700 bg-white px-4 py-2 text-sm font-medium text-emerald-800">
                  {quote.invoice_number ? `Invoice ${quote.invoice_number}` : 'Create invoice'}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* To block */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Customer and event (the "To," block)</h2>
          {lead && <button onClick={refillFromLead} className="text-sm font-medium text-brand-700">Refill from enquiry</button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Enquiry *">
            <Select value={quote.lead_id || ''} onChange={chooseLead} placeholder="Select customer"
              options={leads.filter((l) => l.status !== 'lost' || l.id === quote.lead_id).map((l) => ({ value: l.id, label: `${l.customer_name}${l.event_date ? ` - ${fmtDate(l.event_date)}` : ''}` }))} />
          </Field>
          <Field label="To (name on quotation)"><Input value={quote.client_title || ''} onChange={setQ('client_title')} placeholder="Waychal weds Haval" /></Field>
          <Field label="Event"><Input value={quote.event_name || ''} onChange={setQ('event_name')} placeholder="Wedding Event" /></Field>
          <Field label="Venue"><Input value={quote.venue || ''} onChange={setQ('venue')} placeholder="Vithal Rukmini Hall" /></Field>
          <Field label="Date"><Input value={quote.date_text || ''} onChange={setQ('date_text')} placeholder="27th – 28th Feb. 2026" /></Field>
          <Field label="Pax"><Input value={quote.pax_text || ''} onChange={setQ('pax_text')} placeholder="150 – 600 Pax" /></Field>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 lg:grid-cols-4">
          <Field label="Quotation date"><Input type="date" value={quote.quote_date || ''} onChange={setQ('quote_date')} /></Field>
          <Field label="Valid until"><Input type="date" value={quote.valid_until || ''} onChange={setQ('valid_until')} /></Field>
          <Field label="GST %" hint="0 = no GST line"><Input type="number" min="0" step="0.01" value={quote.gst_percent} onChange={setQ('gst_percent')} /></Field>
          <Field label="Discount (₹)"><Input type="number" min="0" value={quote.discount} onChange={setQ('discount')} /></Field>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setLibFor(sections[sections.length - 1] || '')}>+ Add from item library</Button>
        <Button size="sm" variant="secondary" onClick={() => setPickerOpen(true)}>+ From price list</Button>
        <select className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value="" onChange={(e) => addPackage(e.target.value)}>
          <option value="">{packages.length ? '+ Insert package' : 'No packages yet'}</option>
          {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value="" onChange={(e) => e.target.value === '__new' ? addSection(prompt('Section name (Particular)')) : addSection(e.target.value)}>
          <option value="">+ Add section</option>
          {unusedSections.map((s) => <option key={s} value={s}>{s}</option>)}
          <option value="__new">Other name...</option>
        </select>
        <Button size="sm" variant="ghost" onClick={saveAsPackage}>Save as package</Button>
      </div>

      {/* Sections */}
      <p className="text-xs text-slate-500">
        Tip: write <code className="rounded bg-slate-100 px-1">**text**</code> for bold words inside a line. 1st / 2nd / 27th get the small raised letters automatically.
        Leave the title empty for a blank line.
      </p>
      {sections.map((sec, si) => {
        const rows = items.filter((x) => x.section === sec);
        const secTotal = rows.reduce((s, x) => s + itemAmount(x), 0);
        return (
          <div key={sec || si} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2">
              <button onClick={() => renameSection(sec)} className="font-semibold text-slate-900 hover:underline" title="Rename">{sec || '(no name)'}</button>
              <div className="flex items-center gap-1 text-sm">
                <span className="mr-2 font-semibold text-slate-700">{money(secTotal)}</span>
                <button onClick={() => setLibFor(sec)} className="rounded px-2 py-1 font-medium text-brand-700 hover:bg-white">+ From library</button>
                <button onClick={() => setPasteFor(sec)} className="rounded px-2 py-1 text-brand-700 hover:bg-white">Paste lines</button>
                <button onClick={() => moveSection(sec, -1)} className="rounded px-1.5 py-1 text-slate-500 hover:bg-white" title="Move section up">&uarr;</button>
                <button onClick={() => moveSection(sec, 1)} className="rounded px-1.5 py-1 text-slate-500 hover:bg-white" title="Move section down">&darr;</button>
                <button onClick={() => removeSection(sec)} className="rounded px-1.5 py-1 text-slate-400 hover:bg-white hover:text-rose-600" title="Remove section">&times;</button>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map((it) => <RowEditor key={it.key} it={it} setItem={setItem} onMove={moveRow} onRemove={removeItem} onAddBelow={() => addRowTo(sec, it.key)} />)}
            </div>
            <div className="px-4 py-2">
              <button onClick={() => addRowTo(sec)} className="text-sm font-medium text-brand-700">+ Add line</button>
            </div>
          </div>
        );
      })}

      {/* Totals */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <dl className="ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-slate-600"><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
          {totals.discount > 0 && <div className="flex justify-between text-slate-600"><dt>Discount</dt><dd>− {money(totals.discount)}</dd></div>}
          {num(quote.gst_percent) > 0 && <div className="flex justify-between text-slate-600"><dt>GST {num(quote.gst_percent)}%</dt><dd>{money(totals.gst)}</dd></div>}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
        </dl>
      </div>

      {/* Reference photos */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Reference photos</h2>
            <p className="text-xs text-slate-500">Shown after the table, like Haldi / Sangeet / Entry gate in your quotation.</p>
          </div>
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
            {uploading ? 'Uploading...' : '+ Add photos'}
            <input type="file" accept="image/*" multiple className="hidden" onChange={uploadImages} disabled={uploading} />
          </label>
        </div>
        {images.length === 0 ? <p className="text-sm text-slate-500">No photos added.</p> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((im, i) => (
              <div key={im.key} className="rounded-lg border border-slate-200 p-2">
                <img src={im.image_url} alt="" className="h-36 w-full rounded object-cover" />
                <input className="mt-2 w-full rounded border border-slate-300 px-2 py-1 text-sm" placeholder="Caption, e.g. Haldi" value={im.caption}
                  onChange={(e) => { const v = e.target.value; setImages((a) => a.map((x) => (x.key === im.key ? { ...x, caption: v } : x))); touch(); }} />
                <div className="mt-1 flex justify-end gap-1 text-sm text-slate-500">
                  <button onClick={() => moveImage(i, -1)} className="px-1.5">&uarr;</button>
                  <button onClick={() => moveImage(i, 1)} className="px-1.5">&darr;</button>
                  <button onClick={() => { setImages((a) => a.filter((x) => x.key !== im.key)); touch(); }} className="px-1.5 hover:text-rose-600">Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2">
        <Field label="Note (optional)"><Textarea rows={4} value={quote.notes || ''} onChange={setQ('notes')} /></Field>
        <Field label="Terms and conditions" hint="Filled from Settings. Change it here for this quotation only.">
          <Textarea rows={9} value={quote.terms || ''} onChange={setQ('terms')} />
          <button type="button" onClick={() => { setQuote((q) => ({ ...q, terms: settings.terms || DEFAULT_TERMS })); touch(); }} className="mt-1 text-xs font-medium text-brand-700">Reset to default terms</button>
        </Field>
      </div>

      <div className="sticky bottom-16 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 backdrop-blur lg:bottom-4">
        <Button onClick={save} disabled={saving} size="lg">{saving ? 'Saving...' : quote.id ? (dirty ? 'Save changes' : 'Saved') : 'Save quotation'}</Button>
        <span className="mr-auto text-sm font-semibold text-slate-700">Total {money(totals.total)}</span>
        {quote.id && (
          <>
            {quote.status !== 'accepted' && <Button variant="secondary" onClick={() => setStatus('accepted')}>Customer accepted</Button>}
            {quote.status !== 'rejected' && quote.status !== 'accepted' && <Button variant="secondary" onClick={() => setStatus('rejected')}>Rejected</Button>}
            <Button variant="secondary" onClick={newVersion} disabled={saving}>New version</Button>
            {isAdmin && <Button variant="danger" onClick={remove}>Delete</Button>}
          </>
        )}
      </div>

      <ServicePicker open={pickerOpen} onClose={() => setPickerOpen(false)} services={services} onPick={addService} />
      <LibraryPicker
        open={libFor !== null}
        onClose={() => setLibFor(null)}
        groups={library}
        startSection={libFor}
        guests={lead?.guests}
        onAdd={(section, rows) => {
          insertRows(rows.map((r) => newRow(section, r)));
          setLibFor(null);
          setNotice(`Added to ${section}. Pick more from the library or edit the lines below.`);
        }}
      />
      <PasteModal section={pasteFor} onClose={() => setPasteFor(null)} onAdd={(rows) => { insertRows(rows); setPasteFor(null); }} />
    </div>
  );
}

function RowEditor({ it, setItem, onMove, onRemove, onAddBelow }) {
  const [calc, setCalc] = useState(num(it.quantity) > 0 && num(it.rate) > 0);
  const computed = num(it.quantity) > 0 && num(it.rate) > 0;
  const styles = [
    { v: 'normal', label: 'A', cls: '' },
    { v: 'bold', label: 'B', cls: 'font-bold' },
    { v: 'underline', label: 'U', cls: 'font-bold underline' },
  ];
  const lines = Math.min(12, Math.max(1, String(it.details || '').split('\n').length));
  return (
    <div className="grid grid-cols-12 gap-2 px-3 py-2.5 sm:px-4">
      <div className="col-span-12 sm:col-span-8">
        <div className="flex gap-1">
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-slate-300">
            {styles.map((s) => (
              <button key={s.v} type="button" title={s.v === 'normal' ? 'Normal' : s.v === 'bold' ? 'Bold' : 'Bold + underline'}
                onClick={() => setItem(it.key, 'style', s.v)}
                className={`w-7 text-sm ${s.cls} ${it.style === s.v ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}>{s.label}</button>
            ))}
          </div>
          <input
            className={`w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm ${it.style === 'bold' ? 'font-bold' : it.style === 'underline' ? 'font-bold underline' : ''}`}
            placeholder="Line, e.g. Dinner for 150pax:"
            value={it.title}
            onChange={(e) => setItem(it.key, 'title', e.target.value)}
          />
        </div>
        <textarea
          rows={lines}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700"
          placeholder="More lines under it (optional, one per line)"
          value={it.details}
          onChange={(e) => setItem(it.key, 'details', e.target.value)}
        />
      </div>
      <div className="col-span-12 flex flex-col gap-1 sm:col-span-4">
        <div className="flex items-center gap-1">
          {computed ? (
            <div className="w-full rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-semibold">{amountIN(itemAmount(it))}</div>
          ) : (
            <input type="number" min="0" step="any" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" placeholder="Amount"
              value={it.amount} onChange={(e) => setItem(it.key, 'amount', e.target.value)} />
          )}
          <button type="button" onClick={() => setCalc(!calc)} className={`rounded px-2 py-1 text-xs ${calc ? 'bg-brand-50 text-brand-700' : 'text-slate-500'}`} title="Pax × rate">×</button>
        </div>
        {calc && (
          <div className="flex items-center gap-1 text-xs">
            <input type="number" min="0" className="w-full rounded border border-slate-300 px-2 py-1" placeholder="Pax / qty" value={it.quantity} onChange={(e) => setItem(it.key, 'quantity', e.target.value)} />
            <span>×</span>
            <input type="number" min="0" className="w-full rounded border border-slate-300 px-2 py-1" placeholder="Rate" value={it.rate} onChange={(e) => setItem(it.key, 'rate', e.target.value)} />
          </div>
        )}
        <div className="flex justify-end gap-1 text-slate-400">
          <button type="button" onClick={onAddBelow} className="px-1 text-xs hover:text-brand-700" title="Add line below">+ line</button>
          <button type="button" onClick={() => onMove(it.key, -1)} className="px-1 hover:text-slate-700" title="Move up">&uarr;</button>
          <button type="button" onClick={() => onMove(it.key, 1)} className="px-1 hover:text-slate-700" title="Move down">&darr;</button>
          <button type="button" onClick={() => onRemove(it.key)} className="px-1 hover:text-rose-600" title="Remove">&times;</button>
        </div>
      </div>
    </div>
  );
}

function PasteModal({ section, onClose, onAdd }) {
  const [text, setText] = useState('');
  useEffect(() => { if (section !== null) setText(''); }, [section]);
  const preview = section !== null ? parsePasted(section, text) : [];
  return (
    <Modal open={section !== null} onClose={onClose} title={`Paste lines into ${section || ''}`} wide>
      <p className="mb-2 text-sm text-slate-600">
        Copy lines from your Word quotation and paste them here. One line = one row. A number at the end of a line (like <em>Main gate -1 &nbsp; 4000</em>) becomes the amount. Lines ending with ":" become bold.
      </p>
      <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1st Day:\nDinner for 150pax:  10500\nTea\nCoffee'} />
      {preview.length > 0 && (
        <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2 text-sm">
          {preview.map((r) => (
            <div key={r.key} className="flex justify-between gap-2">
              <span className={r.style === 'bold' ? 'font-bold' : ''}>{r.title || ' '}</span>
              <span>{r.amount ? amountIN(r.amount) : ''}</span>
            </div>
          ))}
        </div>
      )}
      <Button className="mt-3 w-full" onClick={() => onAdd(preview)} disabled={!preview.length}>Add {preview.length} line{preview.length === 1 ? '' : 's'}</Button>
    </Modal>
  );
}

function ServicePicker({ open, onClose, services, onPick }) {
  const [q, setQ] = useState('');
  const [added, setAdded] = useState(0);
  useEffect(() => { if (open) { setQ(''); setAdded(0); } }, [open]);
  const shown = services.filter((s) => `${s.name} ${s.category || ''}`.toLowerCase().includes(q.toLowerCase()));
  const groups = {};
  for (const s of shown) (groups[s.category || 'Other'] ||= []).push(s);
  return (
    <Modal open={open} onClose={onClose} title="Add from price list" wide>
      {services.length === 0 ? (
        <p className="text-sm text-slate-600">
          Your price list is empty. <Link href="/services" className="font-medium text-brand-700">Add your services</Link> once and reuse them in every quotation.
        </p>
      ) : (
        <>
          <Input placeholder="Search services..." value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          {added > 0 && <p className="mt-2 text-sm text-emerald-700">{added} added. Tap more or close.</p>}
          <div className="mt-3 space-y-4">
            {Object.entries(groups).map(([cat, list]) => (
              <div key={cat}>
                <div className="mb-1 text-xs font-semibold uppercase text-slate-500">{cat}</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((s) => (
                    <button key={s.id} onClick={() => { onPick(s); setAdded((n) => n + 1); }} className="rounded-lg border border-slate-200 p-3 text-left hover:border-brand-500 hover:bg-brand-50">
                      <div className="text-sm font-medium">{s.name}</div>
                      <div className="text-xs text-slate-500">{money(s.price)} {s.unit}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4"><Button onClick={onClose} className="w-full">Done</Button></div>
        </>
      )}
    </Modal>
  );
}
