'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errMsg } from '@/lib/data';
import { todayISO } from '@/lib/format';
import { Button, ErrorBox, Field, Input, Modal, Select, Textarea } from './ui';

export default function MeetingModal({ open, onClose, leadId, leads, defaultDate, onSaved }) {
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) setForm({ title: 'Meeting with customer', meeting_date: defaultDate || todayISO(), meeting_time: '', location: '', notes: '', lead_id: leadId || '' });
  }, [open, leadId, defaultDate]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('meetings').insert({ ...form, lead_id: form.lead_id || null });
    if (error) setError(errMsg(error));
    else onSaved();
  };
  return (
    <Modal open={open} onClose={onClose} title="New meeting">
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Title"><Input required value={form.title || ''} onChange={set('title')} /></Field>
        {leads && (
          <Field label="Customer (optional)">
            <Select value={form.lead_id || ''} onChange={set('lead_id')} placeholder="None" options={leads.map((l) => ({ value: l.id, label: l.customer_name }))} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><Input type="date" required value={form.meeting_date || ''} onChange={set('meeting_date')} /></Field>
          <Field label="Time"><Input value={form.meeting_time || ''} onChange={set('meeting_time')} placeholder="e.g. 4:30 PM" /></Field>
        </div>
        <Field label="Location"><Input value={form.location || ''} onChange={set('location')} placeholder="Office / venue visit / phone" /></Field>
        <Field label="Notes"><Textarea value={form.notes || ''} onChange={set('notes')} /></Field>
        <Button type="submit" className="w-full">Save meeting</Button>
      </form>
    </Modal>
  );
}
