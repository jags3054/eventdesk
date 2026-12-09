'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { eventsOnDate, errMsg } from '@/lib/data';
import { EVENT_TYPES, LEAD_SOURCES, LEAD_STATUSES, fmtDate } from '@/lib/format';
import { Button, ErrorBox, Field, Input, Select, Textarea } from './ui';

const EMPTY = {
  customer_name: '', phone: '', email: '', event_type: '', event_date: '', event_end_date: '', event_time: '',
  venue: '', guests: '', budget: '', source: '', status: 'new', notes: '',
};

export default function LeadForm({ lead }) {
  const router = useRouter();
  const [form, setForm] = useState(() => (lead ? { ...EMPTY, ...nullsToEmpty(lead) } : EMPTY));
  const [clashes, setClashes] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Double-booking check whenever the date changes
  useEffect(() => {
    let cancelled = false;
    eventsOnDate(form.event_date, lead?.id).then((rows) => !cancelled && setClashes(rows));
    return () => { cancelled = true; };
  }, [form.event_date, lead?.id]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const row = {
      customer_name: form.customer_name.trim(),
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      event_type: form.event_type || null,
      event_date: form.event_date || null,
      event_end_date: form.event_end_date && form.event_end_date !== form.event_date ? form.event_end_date : null,
      event_time: form.event_time || null,
      venue: form.venue || null,
      guests: form.guests === '' ? null : parseInt(form.guests, 10),
      budget: form.budget === '' ? null : parseFloat(form.budget),
      source: form.source || null,
      status: form.status,
      notes: form.notes || null,
    };
    try {
      if (lead) {
        const { error } = await supabase.from('leads').update(row).eq('id', lead.id);
        if (error) throw error;
        router.push(`/leads/${lead.id}`);
      } else {
        const { data, error } = await supabase.from('leads').insert(row).select('id').single();
        if (error) throw error;
        router.push(`/leads/${data.id}`);
      }
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <ErrorBox error={error} />
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-semibold">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name *" className="sm:col-span-2">
            <Input required value={form.customer_name} onChange={set('customer_name')} placeholder="e.g. Priya Deshmukh" />
          </Field>
          <Field label="Phone / WhatsApp">
            <Input type="tel" value={form.phone} onChange={set('phone')} placeholder="98XXXXXXXX" />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Enquiry came from">
            <Select value={form.source} onChange={set('source')} options={LEAD_SOURCES} placeholder="Select" />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={set('status')} options={LEAD_STATUSES} />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-semibold">Event</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Event type">
            <Select value={form.event_type} onChange={set('event_type')} options={EVENT_TYPES} placeholder="Select" />
          </Field>
          <Field label="Venue">
            <Input value={form.venue} onChange={set('venue')} placeholder="Hall / lawn / city" />
          </Field>
          <Field label="Event date (first day)">
            <Input type="date" value={form.event_date} onChange={set('event_date')} />
          </Field>
          <Field label="Last day" hint="Only for events longer than one day">
            <Input type="date" min={form.event_date || undefined} value={form.event_end_date} onChange={set('event_end_date')} />
          </Field>
          <Field label="Time">
            <Input value={form.event_time} onChange={set('event_time')} placeholder="e.g. 7 PM onwards" />
          </Field>
          <Field label="Guests (pax)">
            <Input type="number" min="0" value={form.guests} onChange={set('guests')} />
          </Field>
          <Field label="Customer budget (₹)">
            <Input type="number" min="0" value={form.budget} onChange={set('budget')} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={set('notes')} placeholder="Theme, colours, special requests..." />
          </Field>
        </div>
        {clashes.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Heads up:</strong> {fmtDate(form.event_date)} already has {clashes.length} event{clashes.length > 1 ? 's' : ''}:
            <ul className="mt-1 list-disc pl-5">
              {clashes.map((c) => (
                <li key={c.id}>
                  {c.customer_name} - {c.event_type || 'event'}{c.venue ? ` at ${c.venue}` : ''} ({c.status})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={busy} size="lg">{busy ? 'Saving...' : lead ? 'Save changes' : 'Save enquiry'}</Button>
        <Button type="button" variant="secondary" size="lg" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}

function nullsToEmpty(obj) {
  const out = {};
  for (const k of Object.keys(EMPTY)) out[k] = obj[k] === null || obj[k] === undefined ? '' : String(obj[k]);
  return out;
}
