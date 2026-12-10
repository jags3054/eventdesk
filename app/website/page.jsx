'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { errMsg, getSettings, uploadFile, uploadFileWithProgress } from '@/lib/data';
import { compressImage } from '@/lib/image';
import { SERVICE_SLOTS, albumPhotos } from '@/lib/gallery';
import { VIDEO_BUCKET, VIDEO_MAX_MB, coverFromVideo, storagePathFromUrl, videoSource } from '@/lib/video';
import { useAuth } from '@/components/AppShell';
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Textarea } from '@/components/ui';

const FIELDS = ['site_city', 'site_hero_title', 'site_hero_subtitle', 'site_hero_image_url', 'site_about', 'site_testimonials', 'google_form_url', 'map_url', 'whatsapp_number'];

export default function WebsitePage() {
  const { member } = useAuth();
  const [form, setForm] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [editing, setEditing] = useState(null);
  const [videos, setVideos] = useState([]);
  const [videosReady, setVideosReady] = useState(true);
  const [servicePhotos, setServicePhotos] = useState(null); // null = upgrade-v11 not run yet
  const [editingVideo, setEditingVideo] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await getSettings();
      if (!('site_city' in s)) setError('Run supabase/upgrade-v8.sql in Supabase to turn on the website settings.');
      setForm(Object.fromEntries(FIELDS.map((k) => [k, s[k] ?? ''])));
      setServicePhotos('site_service_photos' in s ? (s.site_service_photos || {}) : null);
      const { data } = await supabase.from('website_gallery').select('*').eq('business_id', member.business_id).order('sort').order('created_at');
      setGallery(data || []);
      const vids = await supabase.from('website_videos').select('*').eq('business_id', member.business_id).order('sort').order('created_at');
      setVideosReady(!vids.error);
      setVideos(vids.data || []);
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
      const url = await uploadFile('branding', member.business_id, await compressImage(file, 2400), 'hero');
      setForm((f) => ({ ...f, site_hero_image_url: url }));
      flash('Photo uploaded. Press Save website to keep it.');
    } catch (err) { setError(errMsg(err)); }
    setUploading(false);
  };

  const move = async (g, dir, list = gallery, table = 'website_gallery') => {
    const i = list.findIndex((x) => x.id === g.id);
    const other = list[i + dir];
    if (!other) return;
    await Promise.all([
      supabase.from(table).update({ sort: i + dir }).eq('id', g.id),
      supabase.from(table).update({ sort: i }).eq('id', other.id),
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

      <Card title="Event photos" className="mb-5" action={<Button size="sm" onClick={() => setEditing({ title: '', category: '', location: '', description: '', event_date: '', image_url: '', photos: [], sort: gallery.length })}>+ Add event</Button>}>
        <p className="mb-4 text-sm text-slate-600">
          Every photo on the home page comes from here. Add each event you have done with its photos: the first event is featured at the top
          of the website, and photos are also used for the matching services (for example a Haldi event for the Haldi card).
        </p>
        {gallery.length === 0 ? <Empty>No events added yet. Until you add some, the website shows designs without photos.</Empty> : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {gallery.map((g, i) => {
              const pics = albumPhotos(g);
              return (
                <div key={g.id} className="overflow-hidden rounded-lg border border-slate-200">
                  <div className="relative">
                    {pics[0] ? <img src={pics[0]} alt="" className="aspect-[4/3] w-full object-cover" /> : <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-sm text-slate-400">No photo</div>}
                    <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">{pics.length} photo{pics.length === 1 ? '' : 's'}</span>
                    {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-semibold text-amber-950">Featured</span>}
                  </div>
                  <div className="p-3">
                    <div className="truncate font-medium">{g.title}</div>
                    <div className="truncate text-xs text-slate-500">{[g.category, g.location].filter(Boolean).join(', ') || ' '}</div>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <button onClick={() => setEditing(g)} className="font-medium text-brand-700">Edit</button>
                      <span className="text-slate-400">
                        <button onClick={() => move(g, -1)} className="inline-flex h-9 w-9 items-center justify-center rounded hover:bg-slate-100" aria-label="Move earlier">&uarr;</button>
                        <button onClick={() => move(g, 1)} className="inline-flex h-9 w-9 items-center justify-center rounded hover:bg-slate-100" aria-label="Move later">&darr;</button>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <ServicePhotosCard value={servicePhotos} businessId={member.business_id} onChange={setServicePhotos} onError={setError} onSaved={() => flash('Service photo saved.')} />

      <Card title="Event videos" className="mb-5" action={videosReady && <Button size="sm" onClick={() => setEditingVideo({ title: '', category: '', location: '', video_url: '', poster_url: '', sort: videos.length })}>+ Add video</Button>}>
        {!videosReady ? (
          <p className="text-sm text-amber-700">Run supabase/upgrade-v9.sql in Supabase to turn on event videos.</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-600">
              Short clips of your real events. Upload a video from your phone (up to {VIDEO_MAX_MB} MB, about 1 minute), or paste a YouTube,
              Instagram or Facebook link for longer films. The website shows a &quot;Watch our celebrations&quot; section once you add one.
            </p>
            {videos.length === 0 ? <Empty>No videos added yet.</Empty> : (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {videos.map((v) => <VideoTile key={v.id} v={v} onEdit={() => setEditingVideo(v)} onMove={(d) => move(v, d, videos, 'website_videos')} />)}
              </div>
            )}
          </>
        )}
      </Card>

      <form onSubmit={save} className="space-y-5">
        <Card title="Top of the home page">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4">
              <Field label="Main heading" hint="Leave empty for: Where love meets grandeur"><Input value={form.site_hero_title} onChange={set('site_hero_title')} /></Field>
              <Field label="Text under the heading"><Textarea rows={4} value={form.site_hero_subtitle} onChange={set('site_hero_subtitle')} /></Field>
              <Field label="City"><Input value={form.site_city} onChange={set('site_city')} placeholder="Solapur" /></Field>
            </div>
            <Field label="Main photo" hint="Your best photo, shown first in the arch at the top of the home page. If empty, photos from your events are used.">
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

      <VideoModal item={editingVideo} businessId={member.business_id} onClose={() => setEditingVideo(null)} onSaved={() => { setEditingVideo(null); load(); }} />
      <GalleryModal item={editing} businessId={member.business_id} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </>
  );
}

const CATEGORY_HINTS = ['Wedding', 'Engagement', 'Haldi', 'Mehendi', 'Sangeet', 'Reception', 'Birthday', 'Baby shower', 'Corporate', 'Catering', 'Decor'];

function GalleryModal({ item, businessId, onClose, onSaved }) {
  const [f, setF] = useState({});
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null); // { done, total }
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState([]); // uploaded in this dialog (removed again if not saved)
  useEffect(() => {
    if (!item) return;
    setF({ title: item.title || '', category: item.category || '', location: item.location || '', description: item.description || '', event_date: item.event_date || '' });
    setPhotos(albumPhotos(item));
    setError(''); setProgress(null); setAdded([]);
  }, [item]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const uploading = !!progress;

  const removeStored = async (urls) => {
    const paths = urls.map((u) => storagePathFromUrl(u, 'branding')).filter(Boolean);
    if (paths.length) await supabase.storage.from('branding').remove(paths);
  };

  const upload = async (e) => {
    const files = [...(e.target.files || [])].filter((x) => x.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    setError('');
    const tooBig = files.filter((x) => x.size > 25 * 1024 * 1024);
    const ok = files.filter((x) => x.size <= 25 * 1024 * 1024).slice(0, 40);
    setProgress({ done: 0, total: ok.length });
    const failed = [];
    for (let i = 0; i < ok.length; i++) {
      try {
        const small = await compressImage(ok[i]);
        const url = await uploadFile('branding', businessId, small, 'event');
        setPhotos((x) => [...x, url]);
        setAdded((x) => [...x, url]);
      } catch (err) { failed.push(ok[i].name); }
      setProgress({ done: i + 1, total: ok.length });
    }
    setProgress(null);
    if (tooBig.length || failed.length) setError([tooBig.length && `${tooBig.length} photo(s) were over 25 MB and skipped.`, failed.length && `Could not upload: ${failed.join(', ')}`].filter(Boolean).join(' '));
  };

  const move = (i, to) => setPhotos((x) => { const a = [...x]; const [p] = a.splice(i, 1); a.splice(to, 0, p); return a; });
  const drop = (i) => setPhotos((x) => x.filter((_, j) => j !== i));

  const close = async () => {
    const unsaved = added.filter((u) => !albumPhotos(item).includes(u));
    if (unsaved.length) await removeStored(unsaved);
    onClose();
  };

  const save = async (e) => {
    e.preventDefault();
    if (!photos.length) return setError('Add at least one photo.');
    setSaving(true);
    const row = { title: f.title.trim(), category: f.category.trim() || null, location: f.location.trim() || null, description: f.description.trim() || null,
      event_date: f.event_date || null, image_url: photos[0], photos };
    const res = item.id ? await supabase.from('website_gallery').update(row).eq('id', item.id) : await supabase.from('website_gallery').insert({ ...row, sort: item.sort ?? 0 });
    setSaving(false);
    if (res.error) {
      return setError(/photos|event_date/.test(res.error.message) ? 'Run supabase/upgrade-v10.sql in Supabase to turn on photo albums.' : res.error.message);
    }
    // Photos taken out of the album are deleted from storage
    const gone = [...albumPhotos(item), ...added].filter((u) => !photos.includes(u));
    if (gone.length) await removeStored(gone);
    onSaved();
  };

  const remove = async () => {
    if (!confirm('Remove this event and its photos from the website?')) return;
    await supabase.from('website_gallery').delete().eq('id', item.id);
    await removeStored([...albumPhotos(item), ...added]);
    onSaved();
  };

  return (
    <Modal open={!!item} onClose={uploading ? () => {} : close} title={item?.id ? 'Edit event photos' : 'Add event photos'} wide>
      <form onSubmit={save} className="space-y-4">
        <ErrorBox error={error} />
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-700">Photos ({photos.length})</span>
            <label className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-white ${uploading ? 'bg-slate-400' : 'bg-brand-600 hover:bg-brand-700'}`}>
              {uploading ? `Uploading ${progress.done} of ${progress.total}...` : '+ Add photos'}
              <input type="file" accept="image/*" multiple className="hidden" onChange={upload} disabled={uploading} />
            </label>
          </div>
          {uploading && <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} /></div>}
          {photos.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
              Choose several photos at once from your phone gallery. They are resized automatically so the website stays fast.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map((u, i) => (
                <div key={u} className={`group relative overflow-hidden rounded-lg border ${i === 0 ? 'border-brand-500 ring-2 ring-brand-200' : 'border-slate-200'}`}>
                  <img src={u} alt="" className="aspect-square w-full object-cover" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-brand-600 px-1.5 py-0.5 text-[11px] font-medium text-white">Cover</span>}
                  <button type="button" onClick={() => drop(i)} aria-label="Remove photo" className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white">&times;</button>
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/70 to-transparent p-1 pt-5">
                    {i > 0 ? <button type="button" onClick={() => move(i, 0)} className="rounded bg-white/90 px-2 py-1 text-[11px] font-medium text-slate-800">Make cover</button> : <span />}
                    {i > 0 && <button type="button" onClick={() => move(i, i - 1)} aria-label="Move earlier" className="rounded bg-white/90 px-2 py-1 text-[11px] font-medium text-slate-800">&larr;</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <Field label="Event name *"><Input required value={f.title || ''} onChange={set('title')} placeholder="e.g. Waychal & Haval Wedding" /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Category" hint="Used for the filter buttons and service photos">
            <Input list="event-categories" value={f.category || ''} onChange={set('category')} placeholder="Wedding, Haldi..." />
            <datalist id="event-categories">{CATEGORY_HINTS.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Place"><Input value={f.location || ''} onChange={set('location')} placeholder="Vithal Rukmini Hall, Solapur" /></Field>
          <Field label="Date"><Input type="date" value={f.event_date || ''} onChange={set('event_date')} /></Field>
        </div>
        <Field label="A few words about it" hint="Shown with the photos on the website"><Textarea rows={3} value={f.description || ''} onChange={set('description')} placeholder="Floral mandap in white and peach, live counters for 600 guests..." /></Field>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={uploading || saving}>{saving ? 'Saving...' : 'Save event'}</Button>
          {item?.id && <Button type="button" variant="danger" onClick={remove} disabled={uploading}>Remove</Button>}
        </div>
      </form>
    </Modal>
  );
}

// Small preview of a saved video in the admin list
function VideoTile({ v, onEdit, onMove }) {
  const src = videoSource(v.video_url);
  const poster = v.poster_url || src?.poster;
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="relative aspect-[4/5] bg-slate-900">
        {poster ? <img src={poster} alt="" className="h-full w-full object-cover" />
          : src?.kind === 'file' ? <video src={`${src.src}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-sm text-slate-400">{src?.label || 'Video'}</div>}
        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">{src?.label || 'Link'}</span>
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow"><svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
        </span>
      </div>
      <div className="p-3">
        <div className="truncate font-medium">{v.title}</div>
        <div className="truncate text-xs text-slate-500">{[v.category, v.location].filter(Boolean).join(', ') || ' '}</div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <button onClick={onEdit} className="font-medium text-brand-700">Edit</button>
          <span className="text-slate-400">
            <button onClick={() => onMove(-1)} className="inline-flex h-9 w-9 items-center justify-center rounded hover:bg-slate-100" aria-label="Move earlier">&uarr;</button>
            <button onClick={() => onMove(1)} className="inline-flex h-9 w-9 items-center justify-center rounded hover:bg-slate-100" aria-label="Move later">&darr;</button>
          </span>
        </div>
      </div>
    </div>
  );
}

function VideoModal({ item, businessId, onClose, onSaved }) {
  const [f, setF] = useState({});
  const [mode, setMode] = useState('upload');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(-1); // -1 = not uploading
  const [coverBusy, setCoverBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadedNow, setUploadedNow] = useState([]); // files uploaded in this dialog, removed if not saved

  useEffect(() => {
    if (!item) return;
    setF({ title: item.title || '', category: item.category || '', location: item.location || '', video_url: item.video_url || '', poster_url: item.poster_url || '' });
    const src = videoSource(item.video_url);
    setMode(item.video_url && src?.kind !== 'file' ? 'link' : 'upload');
    setError(''); setProgress(-1); setUploadedNow([]);
  }, [item]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const src = videoSource(f.video_url);
  const uploading = progress >= 0;

  const removeStored = async (urls) => {
    const paths = urls.map((u) => storagePathFromUrl(u)).filter(Boolean);
    if (paths.length) await supabase.storage.from(VIDEO_BUCKET).remove(paths);
  };

  const pickVideo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!file.type.startsWith('video/')) return setError('Please choose a video file.');
    const mb = file.size / 1024 / 1024;
    if (mb > VIDEO_MAX_MB) {
      return setError(`This video is ${Math.round(mb)} MB. Uploads can be up to ${VIDEO_MAX_MB} MB. Trim it on your phone (or send it to yourself on WhatsApp, which makes it smaller), or put it on YouTube or Instagram and paste the link instead.`);
    }
    if (!f.title) setF((x) => ({ ...x, title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80) }));
    setProgress(0);
    try {
      const url = await uploadFileWithProgress(VIDEO_BUCKET, businessId, file, 'video', setProgress);
      setUploadedNow((x) => [...x, url]);
      setF((x) => ({ ...x, video_url: url }));
      // Make a cover photo from the video if there is none yet
      if (!f.poster_url) {
        setCoverBusy(true);
        const blob = await coverFromVideo(file);
        if (blob) {
          const cover = new File([blob], 'cover.jpg', { type: 'image/jpeg' });
          const coverUrl = await uploadFile('branding', businessId, cover, 'video-cover');
          setF((x) => ({ ...x, poster_url: x.poster_url || coverUrl }));
        }
        setCoverBusy(false);
      }
    } catch (err) { setError(errMsg(err)); setCoverBusy(false); }
    setProgress(-1);
  };

  const pickCover = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) return setError('Cover photo must be under 6 MB.');
    setCoverBusy(true);
    try { const url = await uploadFile('branding', businessId, await compressImage(file, 1400), 'video-cover'); setF((x) => ({ ...x, poster_url: url })); }
    catch (err) { setError(errMsg(err)); }
    setCoverBusy(false);
  };

  const close = async () => {
    // Clean up a video uploaded in this dialog that was never saved
    const unsaved = uploadedNow.filter((u) => u !== item?.video_url);
    if (unsaved.length) await removeStored(unsaved);
    onClose();
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!f.video_url) return setError(mode === 'upload' ? 'Upload a video first.' : 'Paste a video link.');
    if (!videoSource(f.video_url)) return setError('This link is not supported. Use a YouTube, Instagram or Facebook video link.');
    setSaving(true);
    const row = { title: f.title.trim(), category: f.category || null, location: f.location || null, video_url: f.video_url.trim(), poster_url: f.poster_url || null };
    const res = item.id ? await supabase.from('website_videos').update(row).eq('id', item.id) : await supabase.from('website_videos').insert({ ...row, sort: item.sort ?? 0 });
    setSaving(false);
    if (res.error) return setError(res.error.message);
    // The old uploaded file is no longer used when it was replaced
    const leftovers = [...uploadedNow, item.video_url].filter((u) => u && u !== row.video_url);
    if (leftovers.length) await removeStored(leftovers);
    onSaved();
  };

  const remove = async () => {
    if (!confirm('Remove this video from the website?')) return;
    await supabase.from('website_videos').delete().eq('id', item.id);
    await removeStored([item.video_url, ...uploadedNow]);
    onSaved();
  };

  const tab = (m, label) => (
    <button type="button" onClick={() => { setMode(m); setError(''); }} disabled={uploading}
      className={`flex-1 rounded-md px-3 py-2 text-sm font-medium ${mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>{label}</button>
  );

  return (
    <Modal open={!!item} onClose={uploading ? () => {} : close} title={item?.id ? 'Edit video' : 'Add a video to the website'}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBox error={error} />
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">{tab('upload', 'Upload a video')}{tab('link', 'Paste a link')}</div>

        {mode === 'upload' ? (
          <Field label="Video" hint={`MP4 or MOV from your phone, up to ${VIDEO_MAX_MB} MB.`}>
            {src?.kind === 'file' && !uploading && <video src={src.src} poster={f.poster_url || undefined} controls playsInline preload="metadata" className="mb-2 max-h-72 w-full rounded bg-black" />}
            {uploading ? (
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex justify-between text-sm"><span>Uploading... keep this page open</span><span className="font-medium">{progress}%</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} /></div>
              </div>
            ) : (
              <label className="inline-block cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
                {src?.kind === 'file' ? 'Choose a different video' : 'Choose video'}
                <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*" className="hidden" onChange={pickVideo} />
              </label>
            )}
          </Field>
        ) : (
          <Field label="Video link" hint="Copy the link from YouTube, Instagram or Facebook (Share → Copy link).">
            <Input value={src?.kind === 'file' ? '' : f.video_url} onChange={set('video_url')} placeholder="https://www.instagram.com/reel/... or https://youtu.be/..." />
            {f.video_url && src?.kind !== 'file' && (
              <div className={`mt-1.5 text-xs ${src ? 'text-emerald-700' : 'text-amber-700'}`}>{src ? `${src.label} video found` : 'Not a supported video link yet'}</div>
            )}
          </Field>
        )}

        <Field label="Cover photo" hint={src?.kind === 'youtube' ? 'Optional. YouTube videos use their own thumbnail if you leave this empty.' : 'Optional, but makes the website look better. Made automatically from uploaded videos when possible.'}>
          <div className="flex items-center gap-3">
            {f.poster_url && <img src={f.poster_url} alt="" className="h-20 w-16 rounded object-cover" />}
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
              {coverBusy ? 'Working...' : f.poster_url ? 'Change cover' : 'Upload cover'}
              <input type="file" accept="image/*" className="hidden" onChange={pickCover} disabled={coverBusy} />
            </label>
            {f.poster_url && <button type="button" onClick={() => setF((x) => ({ ...x, poster_url: '' }))} className="text-sm text-slate-500">Remove</button>}
          </div>
        </Field>

        <Field label="Title *"><Input required value={f.title || ''} onChange={set('title')} placeholder="e.g. Haldi at Vithal Rukmini Hall" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Input value={f.category || ''} onChange={set('category')} placeholder="Wedding, Haldi..." /></Field>
          <Field label="Place"><Input value={f.location || ''} onChange={set('location')} placeholder="Hall, city" /></Field>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={uploading || coverBusy || saving}>{saving ? 'Saving...' : 'Save video'}</Button>
          {item?.id && <Button type="button" variant="danger" onClick={remove} disabled={uploading}>Remove</Button>}
        </div>
      </form>
    </Modal>
  );
}

// One photo for each card in "What we celebrate". Saved as soon as it is uploaded.
function ServicePhotosCard({ value, businessId, onChange, onError, onSaved }) {
  const [busyKey, setBusyKey] = useState('');
  if (value === null) {
    return (
      <Card title="Service photos" className="mb-5">
        <p className="text-sm text-amber-700">Run supabase/upgrade-v11.sql in Supabase to add a photo for each service.</p>
      </Card>
    );
  }
  const store = async (next) => {
    const { error } = await supabase.from('business_settings').update({ site_service_photos: next }).eq('business_id', businessId);
    if (error) { onError(error.message); return false; }
    onChange(next);
    return true;
  };
  const pick = (key) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyKey(key);
    try {
      const url = await uploadFile('branding', businessId, await compressImage(file, 1600), `service-${key}`);
      const old = value[key];
      if (await store({ ...value, [key]: url })) {
        const path = storagePathFromUrl(old, 'branding');
        if (path) await supabase.storage.from('branding').remove([path]);
        onSaved();
      }
    } catch (err) { onError(errMsg(err)); }
    setBusyKey('');
  };
  const clear = async (key) => {
    const old = value[key];
    const next = { ...value };
    delete next[key];
    if (await store(next)) {
      const path = storagePathFromUrl(old, 'branding');
      if (path) await supabase.storage.from('branding').remove([path]);
    }
  };
  return (
    <Card title="Service photos" className="mb-5">
      <p className="mb-4 text-sm text-slate-600">
        One photo for each card in &quot;What we celebrate&quot;. A tall (portrait) photo looks best. If a card has no photo here,
        the cover of a matching event is used, otherwise a gold design.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SERVICE_SLOTS.map((sv) => (
          <div key={sv.key} className="overflow-hidden rounded-lg border border-slate-200">
            <div className="relative aspect-[3/4] bg-slate-100">
              {value[sv.key] ? <img src={value[sv.key]} alt="" className="h-full w-full object-cover" />
                : <div className="flex h-full items-center justify-center px-3 text-center text-xs text-slate-400">No photo yet</div>}
              {busyKey === sv.key && <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-medium">Uploading...</div>}
            </div>
            <div className="p-2.5">
              <div className="truncate text-sm font-medium">{sv.title}</div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <label className="inline-flex min-h-[36px] cursor-pointer items-center text-sm font-medium text-brand-700">
                  {value[sv.key] ? 'Change' : 'Upload'}
                  <input type="file" accept="image/*" className="hidden" onChange={pick(sv.key)} disabled={!!busyKey} aria-label={`Photo for ${sv.title}`} />
                </label>
                {value[sv.key] && <button type="button" onClick={() => clear(sv.key)} className="min-h-[36px] text-sm text-slate-500">Remove</button>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
