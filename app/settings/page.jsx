'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getSettings, errMsg, uploadFile } from '@/lib/data';
import { useAuth } from '@/components/AppShell';
import { DEFAULT_TERMS } from '@/lib/format';
import { Button, Card, ErrorBox, Field, Input, PageHeader, Spinner, Textarea } from '@/components/ui';

const FIELDS = [
  'business_name', 'tagline', 'phone', 'email', 'address', 'gstin', 'facebook', 'instagram', 'services_line',
  'logo_url', 'header_image_url', 'footer_image_url', 'bank_details', 'terms', 'default_gst', 'quote_prefix', 'followup_days',
];

export default function SettingsPage() {
  const { session, member, refreshMember } = useAuth();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    getSettings()
      .then((s) => setForm({ ...Object.fromEntries(FIELDS.map((k) => [k, s[k] ?? ''])), terms: s.terms || DEFAULT_TERMS }))
      .catch((e) => setError(errMsg(e)));
  }, []);

  if (!form) return error ? <ErrorBox error={error} /> : <Spinner />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3000); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const row = { ...form, default_gst: Number(form.default_gst) || 0, followup_days: parseInt(form.followup_days, 10) || 3, updated_at: new Date().toISOString() };
    for (const k of Object.keys(row)) if (row[k] === '') row[k] = null;
    const { error } = await supabase.from('business_settings').update(row).eq('business_id', member.business_id);
    if (!error && form.business_name) await supabase.from('businesses').update({ name: form.business_name }).eq('id', member.business_id);
    setBusy(false);
    if (error) setError(error.message);
    else { flash('Settings saved'); refreshMember(); }
  };

  const upload = (field) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) return setError('Image must be under 3 MB.');
    setUploading(field);
    try {
      const url = await uploadFile('branding', member.business_id, file, field.replace('_url', ''));
      setForm((f) => ({ ...f, [field]: url }));
      flash('Uploaded. Press Save settings to keep it.');
    } catch (err) {
      setError(errMsg(err));
    }
    setUploading('');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setError(error.message);
    else { setPassword(''); flash('Password changed'); }
  };

  const ImageField = ({ field, label, hint, tall }) => (
    <Field label={label} hint={hint}>
      <div className="space-y-2">
        {form[field] && <img src={form[field]} alt="" className={`w-full rounded border object-contain ${tall ? 'max-h-40' : 'max-h-16'}`} />}
        <div className="flex items-center gap-3">
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
            {uploading === field ? 'Uploading...' : form[field] ? 'Change' : 'Upload'}
            <input type="file" accept="image/*" className="hidden" onChange={upload(field)} disabled={!!uploading} />
          </label>
          {form[field] && <button type="button" onClick={() => setForm((f) => ({ ...f, [field]: '' }))} className="text-sm text-slate-500 hover:text-rose-600">Remove</button>}
        </div>
      </div>
    </Field>
  );

  return (
    <>
      <PageHeader title="Settings" subtitle="Your letterhead and details appear on every quotation" />
      <ErrorBox error={error} />
      {notice && <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
      <form onSubmit={save} className="space-y-5">
        <Card title="Letterhead">
          <p className="mb-4 text-sm text-slate-600">
            Best result: upload the <strong>top band</strong> and <strong>bottom band</strong> of your Word letterhead as images
            (take a screenshot of the header and footer and crop them). If you skip this, a header is made from the details below.
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <ImageField field="header_image_url" label="Header image (top of every page)" hint="Wide image, e.g. 2480 × 420 px" tall />
            <ImageField field="footer_image_url" label="Footer image (bottom of every page)" hint="Thin wide strip, e.g. 2480 × 140 px" />
            <ImageField field="logo_url" label="Logo (used only when there is no header image)" />
          </div>
        </Card>

        <Card title="Business details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name"><Input value={form.business_name} onChange={set('business_name')} placeholder="Elegance" /></Field>
            <Field label="Tagline"><Input value={form.tagline} onChange={set('tagline')} placeholder="Events & Wedding Planners" /></Field>
            <Field label="Phone numbers"><Input value={form.phone} onChange={set('phone')} placeholder="9689428419 | 7249027599" /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
            <Field label="Facebook"><Input value={form.facebook} onChange={set('facebook')} placeholder="Elegance Events Solapur" /></Field>
            <Field label="Instagram"><Input value={form.instagram} onChange={set('instagram')} placeholder="the_elegance_events_Solapur" /></Field>
            <Field label="Services shown in header" className="sm:col-span-2" hint="Separate with •">
              <Input value={form.services_line} onChange={set('services_line')} />
            </Field>
            <Field label="Address"><Textarea value={form.address} onChange={set('address')} /></Field>
            <Field label="GSTIN"><Input value={form.gstin} onChange={set('gstin')} /></Field>
          </div>
        </Card>

        <Card title="Quotation defaults">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Default GST %" hint="0 means no GST line"><Input type="number" min="0" step="0.01" value={form.default_gst} onChange={set('default_gst')} /></Field>
            <Field label="Quotation number prefix" hint="QT gives QT-2026-0001"><Input value={form.quote_prefix} onChange={set('quote_prefix')} /></Field>
            <Field label="Follow up after (days)" hint="Auto follow-up after sending"><Input type="number" min="1" value={form.followup_days} onChange={set('followup_days')} /></Field>
            <Field label="Bank / UPI details" className="sm:col-span-3" hint="Shown on quotations and payment reminders. Leave empty to hide.">
              <Textarea value={form.bank_details} onChange={set('bank_details')} />
            </Field>
            <Field label="Default terms and conditions" className="sm:col-span-3" hint="Added to every new quotation. One point per line.">
              <Textarea rows={9} value={form.terms} onChange={set('terms')} />
              <button type="button" onClick={() => setForm((f) => ({ ...f, terms: DEFAULT_TERMS }))} className="mt-1 text-xs font-medium text-brand-700">Use standard Elegance terms</button>
            </Field>
          </div>
        </Card>

        <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving...' : 'Save settings'}</Button>
      </form>

      <div className="mt-8">
        <Card title="Your account">
          <p className="mb-3 text-sm text-slate-600">Signed in as {session.user.email}</p>
          <form onSubmit={changePassword} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label="New password" className="flex-1"><Input type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            <Button type="submit" variant="secondary">Change password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
