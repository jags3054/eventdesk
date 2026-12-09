'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errMsg, getSettings, uploadFile } from '@/lib/data';
import { useAuth } from '@/components/AppShell';
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Textarea } from '@/components/ui';

const FIELDS = ['site_city', 'site_hero_title', 'site_hero_subtitle', 'site_hero_image_url', 'site_about', 'site_testimonials', 'google_form_url', 'map_url', 'whatsapp_number'];

export default function WebsitePage() {
  const { member } = useAuth();
  const [form, setForm] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await getSettings();
      if (!('site_city' in s)) setError('Run supabase/upgrade-v8.sql in Supabase to turn on the website settings.');
      setForm(Object.fromEntries(FIELDS.map((k) => [k, s[k] ?? ''])));
      const { data } = await supabase.from('website_gallery').select('*').eq('business_id', member.business_id).order('sort').order('created_at');
      setGallery(data || []);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [member.business_id]);
  useEffect(() => { load(); }, [load]);

  if (!form) return error ? <ErrorBox error={error} /> : <Spinner />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(''), 3000); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const row = { ...form };
    for (const k of Object.keys(row)) if (row[k] === '') row[k] = null;
    // Accept a full Google Maps <iframe> paste and keep only its link
    if (row.map_url && row.map_url.includes('<iframe')) row.map_url = (row.map_url.match(/src="([^"]+)"/) || [])[1] || null;
    const { error } = await supabase.from('business_settings').update(row).eq('business_id', member.business_id);
    setBusy(false);
    if (error) setError(error.message);
    else flash('Website saved. Changes show on the website within a minute.');
  };

  const uploadHero = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFile('branding', member.business_id, file, 'hero');
      setForm((f) => ({ ...f, site_hero_image_url: url }));
      flash('Photo uploaded. Press Save website to keep it.');
    } catch (err) { setError(errMsg(err)); }
    setUploading(false);
  };

  const move = async (g, dir) => {
    const i = gallery.findIndex((x) => x.id === g.id);
    const other = gallery[i + dir];
    if (!other) return;
    await Promise.all([
      supabase.from('website_gallery').update({ sort: i + dir }).eq('id', g.id),
      supabase.from('website_gallery').update({ sort: i }).eq('id', other.id),
    ]);
    load();
  };

  return (
    <>
      <PageHeader
        title="Website"
        subtitle="Edit what customers see on your company website"
        actions={<a href="/" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium">View website ↗</a>}
      />
      <ErrorBox error={error} />
      {notice && <div className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}

      <Card title="Events gallery" className="mb-5" action={<Button size="sm" onClick={() => setEditing({ title: '', category: '', location: '', description: '', image_url: '', sort: gallery.length })}>+ Add event</Button>}>
        <p className="mb-4 text-sm text-slate-600">
          Add photos of real events you have done. Until you add some, the gallery shows free stock photos (from Unsplash)
          labelled &quot;Inspiration&quot;. Once you add your own, the gallery shows only your photos as &quot;Our work&quot;.
        </p>
        {gallery.length === 0 ? <Empty>No events added yet.</Empty> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((g) => (
              <div key={g.id} className="overflow-hidden rounded-lg border border-slate-200">
                {g.image_url ? <img src={g.image_url} alt="" className="h-36 w-full object-cover" /> : <div className="flex h-36 items-center justify-center bg-slate-100 text-sm text-slate-400">No photo</div>}
                <div className="p-3">
                  <div className="font-medium">{g.title}</div>
                  <div className="text-xs text-slate-500">{[g.category, g.location].filter(Boolean).join(' · ')}</div>
                  <div className="mt-2 flex justify-between text-sm">
                    <button onClick={() => setEditing(g)} className="font-medium text-brand-700">Edit</button>
                    <span className="text-slate-400">
                      <button onClick={() => move(g, -1)} className="px-1">&uarr;</button>
                      <button onClick={() => move(g, 1)} className="px-1">&darr;</button>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <form onSubmit={save} className="space-y-5">
        <Card title="Top of the home page">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4">
              <Field label="Main heading" hint="Shown under the gold name. Leave empty for: Where love meets grandeur"><Input value={form.site_hero_title} onChange={set('site_hero_title')} /></Field>
              <Field label="Text under the heading"><Textarea rows={4} value={form.site_hero_subtitle} onChange={set('site_hero_subtitle')} /></Field>
              <Field label="City"><Input value={form.site_city} onChange={set('site_city')} placeholder="Solapur" /></Field>
            </div>
            <Field label="Background photo" hint="A wide, high-quality photo of your best décor. It is shown first in the moving photos at the top.">
              {form.site_hero_image_url && <img src={form.site_hero_image_url} alt="" className="mb-2 h-40 w-full rounded object-cover" />}
              <div className="flex items-center gap-3">
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
                  {uploading ? 'Uploading...' : form.site_hero_image_url ? 'Change photo' : 'Upload photo'}
                  <input type="file" accept="image/*" className="hidden" onChange={uploadHero} disabled={uploading} />
                </label>
                {form.site_hero_image_url && <button type="button" onClick={() => setForm((f) => ({ ...f, site_hero_image_url: '' }))} className="text-sm text-slate-500">Remove</button>}
              </div>
            </Field>
          </div>
        </Card>

        <Card title="About and reviews">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="About us" hint="Leave empty to use the standard text. Blank line = new paragraph."><Textarea rows={7} value={form.site_about} onChange={set('site_about')} /></Field>
            <Field label="Client reviews" hint='Only real reviews from your clients. One per line: Name | what they said. Leave empty to hide this section.'>
              <Textarea rows={7} value={form.site_testimonials} onChange={set('site_testimonials')} placeholder={'Priya & Rohan | The haldi décor was beautiful and everything ran on time.'} />
            </Field>
          </div>
        </Card>

        <Card title="Contact and forms">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="WhatsApp number" hint="For the green WhatsApp button. Default: first phone in Settings"><Input value={form.whatsapp_number} onChange={set('whatsapp_number')} /></Field>
            <Field label="Google Form link (optional)" hint="Shown as an extra option under the enquiry form"><Input value={form.google_form_url} onChange={set('google_form_url')} placeholder="https://forms.gle/..." /></Field>
            <Field label="Google Maps embed (optional)" hint="Google Maps → Share → Embed a map → copy and paste here"><Input value={form.map_url} onChange={set('map_url')} placeholder='<iframe src="https://www.google.com/maps/embed?...' /></Field>
          </div>
          <p className="mt-3 text-sm text-slate-500">Business name, phones, email, Instagram, Facebook and logo come from <a href="/settings" className="text-brand-700">Settings</a>.</p>
        </Card>

        <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving...' : 'Save website'}</Button>
      </form>

      <p className="mt-6 text-xs text-slate-400">Business ID (for NEXT_PUBLIC_BUSINESS_ID, only needed if you run more than one business): {member.business_id}</p>

      <GalleryModal item={editing} businessId={member.business_id} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </>
  );
}

function GalleryModal({ item, businessId, onClose, onSaved }) {
  const [f, setF] = useState({});
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  useEffect(() => { if (item) { setF({ title: item.title || '', category: item.category || '', location: item.location || '', description: item.description || '', image_url: item.image_url || '' }); setError(''); } }, [item]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) return setError('Photo must be under 6 MB.');
    setUploading(true);
    try { setF((x) => ({ ...x, image_url: '' })); const url = await uploadFile('branding', businessId, file, 'gallery'); setF((x) => ({ ...x, image_url: url })); }
    catch (err) { setError(errMsg(err)); }
    setUploading(false);
  };
  const save = async (e) => {
    e.preventDefault();
    const row = { title: f.title.trim(), category: f.category || null, location: f.location || null, description: f.description || null, image_url: f.image_url || null };
    const res = item.id ? await supabase.from('website_gallery').update(row).eq('id', item.id) : await supabase.from('website_gallery').insert({ ...row, sort: item.sort ?? 0 });
    if (res.error) setError(res.error.message);
    else onSaved();
  };
  const remove = async () => {
    if (!confirm('Remove this event from the website?')) return;
    await supabase.from('website_gallery').delete().eq('id', item.id);
    onSaved();
  };

  return (
    <Modal open={!!item} onClose={onClose} title={item?.id ? 'Edit event' : 'Add event to website'}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <Field label="Photo">
          {f.image_url && <img src={f.image_url} alt="" className="mb-2 h-44 w-full rounded object-cover" />}
          <label className="inline-block cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
            {uploading ? 'Uploading...' : f.image_url ? 'Change photo' : 'Upload photo'}
            <input type="file" accept="image/*" className="hidden" onChange={upload} disabled={uploading} />
          </label>
        </Field>
        <Field label="Title *"><Input required value={f.title || ''} onChange={set('title')} placeholder="e.g. Waychal & Haval Wedding" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" hint="Used for the filter buttons"><Input value={f.category || ''} onChange={set('category')} placeholder="Wedding, Haldi, Sangeet..." /></Field>
          <Field label="Place"><Input value={f.location || ''} onChange={set('location')} placeholder="Vithal Rukmini Hall, Solapur" /></Field>
        </div>
        <Field label="Short description"><Textarea value={f.description || ''} onChange={set('description')} /></Field>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">Save</Button>
          {item?.id && <Button type="button" variant="danger" onClick={remove}>Remove</Button>}
        </div>
      </form>
    </Modal>
  );
}
