'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { EVENT_TYPES, whatsappLink } from '@/lib/format';
import { IMG } from './images';

/* ================================================================== */
/* Look and feel                                                       */
/* ================================================================== */
const C = { ivory: '#faf6f0', cream: '#f1e9dc', sand: '#e4d5bd', gold: '#b08d57', goldSoft: '#d4b98a', deep: '#1c1511', deep2: '#2a201a' };
// Dropdown list items: dark text on ivory so they are readable on every browser
const OPTION = { color: '#1c1511', background: '#faf6f0' };
const serif = { fontFamily: 'var(--font-serif), Georgia, "Times New Roman", serif' };
const sans = { fontFamily: 'var(--font-sans), "Segoe UI", Arial, sans-serif' };

const SERVICES = [
  { title: 'Weddings', text: 'Chouri, mandap and main-stage décor, widhi arrangements, band, ghoda and a grand couple entry.', img: IMG.stageFlowers },
  { title: 'Haldi', text: 'Banana-leaf backdrops, shevanti ladi, tub seating and fresh-flower haldi props.', img: IMG.haldi },
  { title: 'Mehendi', text: 'Colourful seating, marigold garlands and a relaxed setting for the mehendi artists and family.', img: IMG.mehendi },
  { title: 'Sangeet', text: 'Stage, neon and LED lighting, sound, dance floor and an anchor to keep the night alive.', img: IMG.sangeet },
  { title: 'Receptions', text: 'Statement stages, entrance gates, selfie points and lighting made for photographs.', img: IMG.stageSofa },
  { title: 'Engagements', text: 'Elegant ring-ceremony setups, intimate or grand, with décor and catering together.', img: IMG.canopyCouple },
  { title: 'Birthdays & Baby Showers', text: 'Theme décor, balloon work, cake tables and menus loved by every age.', img: IMG.birthday },
  { title: 'Corporate Events', text: 'Conferences, annual meets and launches with stage, AV, branding and hospitality.', img: IMG.corporate },
];

const SIGNATURE = [
  ['Décor & florals', 'Original flowers, banana leaf, drapes, mandaps, stages, entrance gates and selfie points.'],
  ['Catering', 'High tea, live counters, breakfast, lunch and dinner. Traditional and Jain menus.'],
  ['Light & sound', 'LED, focus and par lighting, sound sets with cordless mikes and a trained operator.'],
  ['Entries & rituals', 'Couple entry, band & ghoda, cold fire, garlands, rangoli, akshada and widhi material.'],
];

const INSPIRATION = [
  { title: 'Floral wedding stage', category: 'Wedding', image_url: IMG.stageWedding },
  { title: 'Haldi in yellow', category: 'Haldi', image_url: IMG.haldiGarland },
  { title: 'Bridal moments', category: 'Wedding', image_url: IMG.bride },
  { title: 'Reception lounge', category: 'Reception', image_url: IMG.stageSofa },
  { title: 'Mehendi details', category: 'Mehendi', image_url: IMG.henna },
  { title: 'Floral aisle', category: 'Wedding', image_url: IMG.arch },
  { title: 'Celebration décor', category: 'Reception', image_url: IMG.venueFlowers },
  { title: 'Traditional feast', category: 'Catering', image_url: IMG.thali2 },
  { title: 'Under the canopy', category: 'Wedding', image_url: IMG.heroCanopy },
];

const STEPS = [
  ['Enquiry', 'Tell us your date, guests, venue and ideas, by form, call or WhatsApp.'],
  ['Design & quotation', 'We meet, suggest themes and menus, and share a clear itemised quotation.'],
  ['Planning', 'Vendors, décor, catering and a day-by-day schedule, coordinated by one team.'],
  ['Your celebration', 'Our team runs everything on site while you enjoy every moment.'],
];

/* ================================================================== */
/* Small pieces                                                        */
/* ================================================================== */
function Icon({ name, className = 'h-5 w-5' }) {
  const p = {
    phone: <path d="M5 4h3l2 5-2.5 1.5a11 11 0 005 5L14 13l5 2v3a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
    insta: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" /></>,
    fb: <path d="M14 8h3V4h-3a4 4 0 00-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />,
    whatsapp: <path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-4-1.1L4 20zm5-12c-.5 0-1 .6-1 1.5 0 2.5 3 5.5 5.5 5.5.9 0 1.5-.5 1.5-1l-.2-.8-1.8-.7-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8L10 8.2 9 8z" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    pin: <><path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  }[name];
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{p}</svg>
  );
}

// Image that falls back to a soft gold gradient if it cannot load
function Photo({ src, alt = '', className = '', imgClass = '' }) {
  const [failed, setFailed] = useState(!src);
  return (
    <div className={`${/\babsolute\b/.test(className) ? '' : 'relative'} overflow-hidden ${className}`} style={{ background: `radial-gradient(circle at 30% 20%, ${C.goldSoft}66, transparent 60%), linear-gradient(135deg, ${C.deep2}, ${C.deep})` }}>
      {!failed && <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`h-full w-full object-cover ${imgClass}`} />}
    </div>
  );
}

function Diamond({ className = 'h-3 w-3' }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" /></svg>;
}

function Kicker({ children, light }) {
  return (
    <div className="mb-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.42em]" style={{ ...sans, color: light ? C.goldSoft : C.gold }}>
      <span className="h-px w-10" style={{ background: 'currentColor' }} /> {children}
    </div>
  );
}

function Heading({ children, light, className = '' }) {
  return <h2 className={`text-[40px] font-light leading-[1.08] sm:text-6xl ${light ? 'text-[#faf6f0]' : 'text-[#1c1511]'} ${className}`} style={serif}>{children}</h2>;
}

/* ================================================================== */
/* Enquiry form                                                        */
/* ================================================================== */
function EnquiryForm({ site, phoneForWa }) {
  const blank = { name: '', phone: '', email: '', event_type: '', event_date: '', guests: '', venue: '', message: '', website: '' };
  const [f, setF] = useState(blank);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);

  const submit = async (e) => {
    e.preventDefault();
    if (f.website) return; // spam trap
    setState('sending');
    setError('');
    const { error } = await supabase.rpc('submit_enquiry', {
      p_business: site?.business_id || null, p_name: f.name, p_phone: f.phone, p_email: f.email || null,
      p_event_type: f.event_type || null, p_event_date: f.event_date || null, p_guests: f.guests ? parseInt(f.guests, 10) : null,
      p_venue: f.venue || null, p_message: f.message || null,
    });
    if (error) {
      setState('idle');
      setError(error.message.includes('function') ? 'Sorry, the form is not available right now. Please call or WhatsApp us.' : error.message);
      return;
    }
    setState('done');
  };

  const input = 'w-full border-0 border-b border-white/25 bg-transparent px-0 py-3 text-[15px] text-white outline-none transition placeholder:text-white/40 focus:border-[#d4b98a] [color-scheme:dark]';
  const label = 'block text-[10px] font-medium uppercase tracking-[0.28em] text-[#d4b98a]';

  if (state === 'done') {
    return (
      <div className="rounded-sm border border-white/15 bg-white/[0.06] p-10 text-center backdrop-blur-xl" style={sans}>
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border" style={{ borderColor: C.goldSoft, color: C.goldSoft }}>
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 13l4 4L19 7" /></svg>
        </div>
        <h3 className="text-4xl font-light text-white" style={serif}>Thank you, {f.name.split(' ')[0]}</h3>
        <p className="mt-3 text-white/70">Your enquiry has reached us. We will call you shortly on {f.phone}.</p>
        {phoneForWa && (
          <a href={whatsappLink(phoneForWa, `Namaste, I just sent an enquiry on your website for a ${f.event_type || 'celebration'}${f.event_date ? ` on ${f.event_date}` : ''}. - ${f.name}`)}
            target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-3 text-[12px] uppercase tracking-[0.2em] text-white">
            <Icon name="whatsapp" /> Continue on WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-sm border border-white/15 bg-white/[0.06] p-7 backdrop-blur-xl sm:p-10" style={sans}>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={label}>Your name *</span><input className={input} required value={f.name} onChange={set('name')} placeholder="Full name" /></label>
        <label><span className={label}>Phone / WhatsApp *</span><input className={input} required type="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" /></label>
        <label><span className={label}>Email</span><input className={input} type="email" value={f.email} onChange={set('email')} placeholder="Optional" /></label>
        <label>
          <span className={label}>Occasion</span>
          <select className={`${input} cursor-pointer [color-scheme:light] ${f.event_type ? '' : 'text-white/40'}`} value={f.event_type} onChange={set('event_type')}>
            <option value="" style={OPTION}>Select occasion</option>
            {EVENT_TYPES.map((t) => <option key={t} style={OPTION}>{t}</option>)}
          </select>
        </label>
        <label><span className={label}>Date</span><input className={input} type="date" min={today} value={f.event_date} onChange={set('event_date')} /></label>
        <label><span className={label}>Guests</span><input className={input} type="number" min="1" value={f.guests} onChange={set('guests')} placeholder="Approx." /></label>
        <label><span className={label}>Venue / city</span><input className={input} value={f.venue} onChange={set('venue')} placeholder="Hall, lawn or city" /></label>
        <label className="sm:col-span-2"><span className={label}>Your vision</span><textarea className={input} rows={3} value={f.message} onChange={set('message')} placeholder="Theme, colours, services you need, budget..." /></label>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden="true" />
      </div>
      {error && <div className="mt-5 rounded bg-rose-500/20 px-4 py-2 text-sm text-rose-100">{error}</div>}
      <button type="submit" disabled={state === 'sending'}
        className="group mt-9 inline-flex w-full items-center justify-center gap-3 px-8 py-4 text-[12px] font-medium uppercase tracking-[0.3em] text-[#1c1511] transition hover:brightness-110 disabled:opacity-60"
        style={{ background: `linear-gradient(135deg, ${C.goldSoft}, ${C.gold})` }}>
        {state === 'sending' ? 'Sending...' : <>Request a consultation <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" /></>}
      </button>
      {site?.google_form_url && (
        <p className="mt-5 text-center text-[13px] text-white/60">
          Prefer Google Forms? <a href={site.google_form_url} target="_blank" rel="noreferrer" className="text-[#d4b98a] underline underline-offset-4">Fill our Google Form</a>
        </p>
      )}
    </form>
  );
}

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */
export default function Site({ site }) {
  const s = site || {};
  const name = s.business_name || 'Elegance';
  const tagline = s.tagline || 'Events & Wedding Planners';
  const city = s.site_city || 'Solapur';
  const phones = String(s.phone || '').split(/[|,/]/).map((x) => x.trim()).filter(Boolean);
  const waNumber = s.whatsapp_number || phones[0] || '';
  const heroTitle = s.site_hero_title || 'Celebrations crafted with elegance';
  const heroSub = s.site_hero_subtitle || `Luxury weddings and celebrations in ${city}. Décor, catering, light and sound, designed and managed by one devoted team.`;
  const about = s.site_about || `${name} ${tagline} creates weddings and celebrations across ${city} and nearby. We take care of décor, catering, lighting, sound, entries and every vendor, so your family can be fully present for every ritual and every smile.\n\nEach celebration begins with listening. You get a clear itemised quotation, a day-by-day schedule and a dedicated team on site from the first setup to the final farewell.`;
  const testimonials = String(s.site_testimonials || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0] && x[1]);
  const ownGallery = (s.gallery || []).filter((g) => g.image_url);
  const gallery = ownGallery.length ? ownGallery : INSPIRATION;
  const usingOwn = ownGallery.length > 0;
  const logo = s.logo_url || '/elegance-logo.svg';
  const instaHandle = s.instagram ? s.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '') : '';

  const slides = [s.site_hero_image_url, IMG.heroRitual, IMG.heroStage, IMG.heroCanopy].filter(Boolean);
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSlide((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [slides.length]);

  const categories = useMemo(() => ['All', ...new Set(gallery.map((g) => g.category).filter(Boolean))], [gallery]);
  const [cat, setCat] = useState('All');
  const shown = gallery.filter((g) => cat === 'All' || g.category === cat);
  const [lightbox, setLightbox] = useState(null);

  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setLightbox(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const links = [['#about', 'About'], ['#services', 'Services'], ['#gallery', 'Gallery'], ['#process', 'Process'], ['#contact', 'Contact']];
  const solid = scrolled || menu;

  return (
    <div className="min-h-screen overflow-x-hidden text-[#2a2420] antialiased" style={{ ...sans, background: C.ivory }}>
      {/* ============ Navbar ============ */}
      <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-700 ${solid ? 'bg-[#faf6f0]/90 shadow-[0_1px_0_rgba(0,0,0,0.06)] backdrop-blur-xl' : ''}`}>
        <div className={`hidden border-b transition-all duration-700 lg:block ${solid ? 'h-0 overflow-hidden border-transparent opacity-0' : 'border-white/10 opacity-100'}`}>
          <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-2.5 text-[11px] uppercase tracking-[0.25em] text-white/70">
            <span>{tagline} · {city}</span>
            <div className="flex items-center gap-6">
              {phones[0] && <a href={`tel:${phones[0].replace(/[^\d+]/g, '')}`} className="flex items-center gap-2 hover:text-white"><Icon name="phone" className="h-3.5 w-3.5" />{phones.join('  ·  ')}</a>}
              {instaHandle && <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-white"><Icon name="insta" className="h-3.5 w-3.5" />Instagram</a>}
            </div>
          </div>
        </div>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-3 lg:px-8 lg:py-4">
          {/* Brand: logo + name, set apart from the menu by a gold divider */}
          <a href="#top" className="flex shrink-0 items-center gap-3.5">
            <img src={logo} alt={`${name} logo`} className={`object-contain transition-all duration-700 ${solid ? 'h-12 w-12' : 'h-14 w-14 drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]'}`} />
            <div className="leading-none">
              <div className="text-[30px] font-normal uppercase tracking-[0.16em]" style={{ ...serif, color: solid ? C.deep : C.goldSoft }}>{name}</div>
              <div className={`mt-1.5 text-[8.5px] uppercase tracking-[0.4em] ${solid ? 'text-stone-500' : 'text-white/80'}`}>{tagline}</div>
            </div>
          </a>
          <span className={`hidden h-10 w-px lg:block ${solid ? 'bg-stone-300' : 'bg-white/25'}`} aria-hidden="true" />
          <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex">
            {links.map(([h, l]) => (
              <a key={h} href={h} className={`group relative rounded-full px-4 py-2 text-[14px] font-normal tracking-wide transition ${solid ? 'text-stone-600 hover:bg-stone-900/5 hover:text-stone-900' : 'text-white/90 hover:bg-white/10 hover:text-white'}`}>
                {l}<span className="absolute bottom-1 left-1/2 h-px w-0 -translate-x-1/2 transition-all duration-500 group-hover:w-6" style={{ background: C.gold }} />
              </a>
            ))}
          </nav>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <Link href="/login?as=staff" className={`rounded-full border px-5 py-2.5 text-[12px] tracking-wide transition ${solid ? 'border-stone-300 text-stone-600 hover:border-stone-800 hover:text-stone-900' : 'border-white/30 text-white/85 hover:bg-white hover:text-stone-900'}`}>Staff login</Link>
            <a href="#enquire" className="rounded-full px-6 py-2.5 text-[12px] font-medium uppercase tracking-[0.18em] text-[#1c1511] shadow-lg shadow-black/10 transition hover:brightness-110" style={{ background: `linear-gradient(135deg, ${C.goldSoft}, ${C.gold})` }}>Book consultation</a>
          </div>
          <button onClick={() => setMenu(!menu)} className={`lg:hidden ${solid ? 'text-stone-800' : 'text-white'}`} aria-label="Menu"><Icon name={menu ? 'close' : 'menu'} className="h-6 w-6" /></button>
        </div>
        {menu && (
          <div className="border-t border-stone-200 bg-[#faf6f0] px-6 pb-8 pt-2 lg:hidden">
            {links.map(([h, l]) => (
              <a key={h} href={h} onClick={() => setMenu(false)} className="block border-b border-stone-200 py-4 text-2xl font-light text-stone-800" style={serif}>{l}</a>
            ))}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href="/login?as=staff" className="border border-stone-400 py-3 text-center text-[11px] uppercase tracking-[0.22em] text-stone-700">Staff login</Link>
              <a href="#enquire" onClick={() => setMenu(false)} className="py-3 text-center text-[11px] uppercase tracking-[0.22em] text-[#1c1511]" style={{ background: C.goldSoft }}>Enquire</a>
            </div>
          </div>
        )}
      </header>

      {/* ============ Hero slideshow ============ */}
      <section id="top" className="relative h-[100svh] min-h-[640px] overflow-hidden bg-[#1c1511]">
        {slides.map((src, i) => (
          <div key={src} className={`absolute inset-0 transition-opacity duration-[2000ms] ${i === slide ? 'opacity-100' : 'opacity-0'}`}>
            <Photo src={src} className="h-full w-full" imgClass={i === slide ? '[animation:kenburns_9s_ease-out_both]' : ''} />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-black/75" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.45)_100%)]" />

        <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
          <div className="[animation:rise_1.2s_ease-out_both]">
            <div className="mb-8 flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.5em] text-[#e9dcc5]">
              <span className="h-px w-10 bg-[#d4b98a]" /> {city} <span className="h-px w-10 bg-[#d4b98a]" />
            </div>
            <h1 className="mx-auto max-w-5xl text-[52px] font-light leading-[0.98] text-white sm:text-7xl lg:text-[104px]" style={serif}>
              {heroTitle.split(' ').map((w, i, arr) => (
                i === arr.length - 1
                  ? <em key={i} className="font-normal" style={{ color: C.goldSoft }}>{w}</em>
                  : <span key={i}>{w} </span>
              ))}
            </h1>
            <p className="mx-auto mt-8 max-w-2xl text-[17px] font-light leading-relaxed text-white/80 sm:text-lg">{heroSub}</p>
            <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <a href="#enquire" className="group inline-flex items-center gap-3 px-9 py-4 text-[12px] font-medium uppercase tracking-[0.3em] text-[#1c1511] transition hover:brightness-110" style={{ background: `linear-gradient(135deg, ${C.goldSoft}, ${C.gold})` }}>
                Plan your celebration <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </a>
              <a href="#gallery" className="border border-white/50 px-9 py-4 text-[12px] uppercase tracking-[0.3em] text-white backdrop-blur-sm transition hover:bg-white hover:text-[#1c1511]">
                View our work
              </a>
            </div>
          </div>
        </div>

        <div className="absolute bottom-10 left-1/2 flex -translate-x-1/2 gap-3">
          {slides.map((_, i) => (
            <button key={i} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} className="h-[2px] w-10 overflow-hidden bg-white/30">
              <span className={`block h-full bg-[#d4b98a] ${i === slide ? '[animation:progress_6.5s_linear_both]' : 'w-0'}`} />
            </button>
          ))}
        </div>
        <div className="absolute bottom-10 right-8 hidden text-[10px] uppercase tracking-[0.4em] text-white/60 [writing-mode:vertical-rl] lg:block">Scroll to explore</div>
      </section>

      {/* ============ Marquee ============ */}
      <div className="overflow-hidden border-y border-[#e4d5bd] py-5" style={{ background: C.cream }}>
        <div className="flex w-max [animation:marquee_40s_linear_infinite]">
          {[0, 1].map((k) => (
            <div key={k} className="flex items-center gap-10 pr-10">
              {['Weddings', 'Haldi', 'Mehendi', 'Sangeet', 'Receptions', 'Engagements', 'Baby Showers', 'Birthdays', 'Corporate Events', 'Catering', 'Décor', 'Light & Sound'].map((t) => (
                <span key={t} className="flex items-center gap-10 whitespace-nowrap text-2xl font-light italic text-[#6b5641]" style={serif}>
                  {t} <Diamond className="h-2.5 w-2.5 text-[#b08d57]" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ============ About ============ */}
      <section id="about" className="px-5 py-28 lg:px-8 lg:py-40">
        <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <div className="grid grid-cols-5 gap-4">
              <Photo src={IMG.bride} alt="Bride" className="col-span-3 row-span-2 aspect-[3/4.4]" />
              <Photo src={IMG.mehendi} alt="Mehendi" className="col-span-2 aspect-square" />
              <Photo src={IMG.marigolds} alt="Marigold garlands" className="col-span-2 aspect-square" />
            </div>
            <div className="absolute -bottom-8 left-8 hidden border bg-[#faf6f0] px-8 py-6 shadow-2xl shadow-stone-900/10 sm:block" style={{ borderColor: C.sand }}>
              <div className="text-5xl font-light italic" style={{ ...serif, color: C.gold }}>{city}</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.35em] text-stone-500">& nearby cities</div>
            </div>
          </div>
          <div className="lg:col-span-6 lg:pl-8">
            <Kicker>Welcome to {name}</Kicker>
            <Heading>Where every ritual becomes a <em style={{ color: C.gold }}>memory</em></Heading>
            <div className="mt-8 space-y-5 text-[17px] font-light leading-[1.85] text-stone-600">
              {about.split('\n').filter((x) => x.trim()).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            <div className="mt-10 grid grid-cols-3 border-y py-7" style={{ borderColor: C.sand }}>
              {[['One', 'team for everything'], ['Itemised', 'clear quotations'], ['On-site', 'from setup to vidaai']].map(([a, b]) => (
                <div key={a} className="border-r px-3 text-center last:border-r-0" style={{ borderColor: C.sand }}>
                  <div className="text-3xl font-light text-[#1c1511]" style={serif}>{a}</div>
                  <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-stone-500">{b}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ Services ============ */}
      <section id="services" className="px-5 pb-28 lg:px-8 lg:pb-40">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <Kicker>Our services</Kicker>
              <Heading>Celebrations we <em style={{ color: C.gold }}>design</em></Heading>
            </div>
            <p className="max-w-md text-[16px] font-light leading-relaxed text-stone-600">From intimate family functions to grand two-day weddings, every detail is planned, styled and managed by us.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((sv, i) => (
              <a key={sv.title} href="#enquire" className="group relative block aspect-[3/4] overflow-hidden">
                <Photo src={sv.img} alt={sv.title} className="absolute inset-0" imgClass="transition duration-[1.4s] ease-out group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent transition duration-700 group-hover:from-black/90 group-hover:via-black/50" />
                <div className="absolute inset-x-0 bottom-0 p-7">
                  <div className="text-[11px] tracking-[0.3em] text-[#d4b98a]">{String(i + 1).padStart(2, '0')}</div>
                  <h3 className="mt-2 text-[30px] font-light leading-tight text-white" style={serif}>{sv.title}</h3>
                  <div className="grid grid-rows-[0fr] transition-all duration-700 group-hover:grid-rows-[1fr] max-lg:grid-rows-[1fr]">
                    <p className="overflow-hidden text-[14px] font-light leading-relaxed text-white/80"><span className="block pt-3">{sv.text}</span></p>
                  </div>
                  <span className="mt-5 block h-px w-10 transition-all duration-700 group-hover:w-24" style={{ background: C.goldSoft }} />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ============ Signature / under one roof ============ */}
      <section className="relative overflow-hidden" style={{ background: C.deep }}>
        <div className="mx-auto grid max-w-[1600px] lg:grid-cols-2">
          <Photo src={IMG.table} alt="Elegant table setting" className="min-h-[420px] lg:min-h-[760px]" />
          <div className="px-6 py-24 sm:px-12 lg:px-20 lg:py-32">
            <Kicker light>Under one roof</Kicker>
            <Heading light>Everything your celebration <em style={{ color: C.goldSoft }}>needs</em></Heading>
            <p className="mt-6 max-w-lg text-[16px] font-light leading-relaxed text-white/65">No running between vendors. One team plans, books and manages it all, and you get one clear quotation.</p>
            <div className="mt-12 space-y-0">
              {SIGNATURE.map(([t, d], i) => (
                <div key={t} className="group flex gap-7 border-t border-white/10 py-7 last:border-b">
                  <div className="text-4xl font-light italic transition group-hover:translate-x-1" style={{ ...serif, color: C.goldSoft }}>{String(i + 1).padStart(2, '0')}</div>
                  <div>
                    <h3 className="text-2xl font-light text-white" style={serif}>{t}</h3>
                    <p className="mt-2 text-[15px] font-light leading-relaxed text-white/60">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ Parallax quote ============ */}
      <section className="relative flex min-h-[520px] items-center justify-center overflow-hidden px-6 py-32 text-center">
        <div className="absolute inset-0 bg-cover bg-center bg-fixed max-lg:bg-scroll" style={{ backgroundImage: `url(${IMG.marigolds}), linear-gradient(135deg, ${C.deep2}, ${C.deep})` }} />
        <div className="absolute inset-0 bg-black/55" />
        <div className="relative max-w-4xl">
          <Diamond className="mx-auto mb-8 h-4 w-4 text-[#d4b98a]" />
          <p className="text-[34px] font-light italic leading-[1.25] text-white sm:text-5xl" style={serif}>
            Every celebration tells a story. We make sure yours is told beautifully.
          </p>
          <div className="mt-8 text-[11px] uppercase tracking-[0.5em] text-[#d4b98a]">{name}</div>
        </div>
      </section>

      {/* ============ Catering highlight ============ */}
      <section className="px-5 py-28 lg:px-8 lg:py-40" style={{ background: C.cream }}>
        <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <Kicker>Catering</Kicker>
            <Heading>Menus your guests will <em style={{ color: C.gold }}>remember</em></Heading>
            <p className="mt-6 text-[17px] font-light leading-[1.85] text-stone-600">
              Welcome drinks and high tea, live counters, traditional breakfast, grand lunches and dinners, with Jain and regional menus on request.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-4 text-[15px] text-stone-700">
              {['High tea & welcome drinks', 'Live dosa & chaat counters', 'Maharashtrian thali', 'Jain menus', 'Sweets & desserts', 'Paan & mocktail counters'].map((x) => (
                <div key={x} className="flex items-center gap-3 border-b pb-3" style={{ borderColor: C.sand }}><Diamond className="h-2 w-2 shrink-0 text-[#b08d57]" />{x}</div>
              ))}
            </div>
          </div>
          <div className="relative order-1 lg:order-2">
            <Photo src={IMG.thali} alt="Indian meal" className="aspect-[4/5]" />
            <div className="absolute -left-6 -top-6 -z-0 hidden h-full w-full border lg:block" style={{ borderColor: C.goldSoft }} />
          </div>
        </div>
      </section>

      {/* ============ Gallery ============ */}
      <section id="gallery" className="px-5 py-28 lg:px-8 lg:py-40">
        <div className="mx-auto max-w-7xl">
          <div className="mb-14 text-center">
            <div className="flex justify-center"><Kicker>{usingOwn ? 'Our work' : 'Inspiration'}</Kicker></div>
            <Heading>{usingOwn ? <>From our <em style={{ color: C.gold }}>celebrations</em></> : <>Moments we <em style={{ color: C.gold }}>create</em></>}</Heading>
          </div>
          {categories.length > 2 && (
            <div className="mb-12 flex flex-wrap justify-center gap-x-8 gap-y-3">
              {categories.map((c) => (
                <button key={c} onClick={() => setCat(c)}
                  className={`border-b pb-1 text-[11.5px] uppercase tracking-[0.28em] transition ${cat === c ? 'border-[#b08d57] text-[#1c1511]' : 'border-transparent text-stone-400 hover:text-stone-700'}`}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {shown.map((g, i) => (
              <button key={(g.id || g.title) + i} onClick={() => setLightbox(g)} className="group relative mb-5 block w-full break-inside-avoid overflow-hidden text-left">
                <Photo src={g.image_url} alt={g.title} className={i % 3 === 0 ? 'aspect-[3/4]' : i % 3 === 1 ? 'aspect-[4/3]' : 'aspect-square'} imgClass="transition duration-[1.4s] group-hover:scale-105" />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-transparent to-transparent p-6 opacity-0 transition duration-500 group-hover:opacity-100">
                  {g.category && <div className="text-[10px] uppercase tracking-[0.3em] text-[#d4b98a]">{g.category}</div>}
                  <div className="mt-1 text-2xl font-light text-white" style={serif}>{g.title}</div>
                  {g.location && <div className="mt-1 text-[13px] text-white/70">{g.location}</div>}
                </div>
              </button>
            ))}
          </div>
          {instaHandle && (
            <div className="mt-14 text-center">
              <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 border border-stone-800 px-8 py-4 text-[11.5px] uppercase tracking-[0.28em] text-stone-800 transition hover:bg-stone-900 hover:text-white">
                <Icon name="insta" className="h-4 w-4" /> More on Instagram
              </a>
            </div>
          )}
        </div>
      </section>

      {/* ============ Process ============ */}
      <section id="process" className="relative overflow-hidden px-5 py-28 lg:px-8 lg:py-40" style={{ background: C.deep }}>
        <div className="absolute inset-0 opacity-[0.12]"><Photo src={IMG.stageEvent} className="h-full w-full" /></div>
        <div className="relative mx-auto max-w-7xl">
          <div className="mb-20 text-center">
            <div className="flex justify-center"><Kicker light>How we work</Kicker></div>
            <Heading light>From first call to the <em style={{ color: C.goldSoft }}>final farewell</em></Heading>
          </div>
          <div className="relative grid gap-12 md:grid-cols-4 md:gap-8">
            <div className="absolute left-0 right-0 top-[30px] hidden h-px md:block" style={{ background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)` }} />
            {STEPS.map(([t, d], i) => (
              <div key={t} className="relative text-center">
                <div className="relative mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-full border text-xl font-light italic" style={{ ...serif, borderColor: C.goldSoft, color: C.goldSoft, background: C.deep }}>
                  {i + 1}
                </div>
                <h3 className="mt-7 text-2xl font-light text-white" style={serif}>{t}</h3>
                <p className="mx-auto mt-3 max-w-[240px] text-[15px] font-light leading-relaxed text-white/60">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ Testimonials (only real ones from the admin) ============ */}
      {testimonials.length > 0 && (
        <section className="px-5 py-28 lg:px-8 lg:py-36" style={{ background: C.cream }}>
          <div className="mx-auto max-w-6xl">
            <div className="mb-16 text-center">
              <div className="flex justify-center"><Kicker>Kind words</Kicker></div>
              <Heading>Loved by our <em style={{ color: C.gold }}>families</em></Heading>
            </div>
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map(([who, words]) => (
                <figure key={who + words} className="border bg-[#faf6f0] p-10" style={{ borderColor: C.sand }}>
                  <div className="text-7xl leading-none" style={{ ...serif, color: C.goldSoft }}>“</div>
                  <blockquote className="-mt-6 text-xl font-light italic leading-relaxed text-stone-700" style={serif}>{words}</blockquote>
                  <figcaption className="mt-6 text-[11px] uppercase tracking-[0.3em] text-stone-500">{who}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============ Enquiry ============ */}
      <section id="enquire" className="relative overflow-hidden px-5 py-28 lg:px-8 lg:py-40">
        <Photo src={IMG.venueFlowers} className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1c1511]/95 via-[#1c1511]/85 to-[#1c1511]/70" />
        <div className="relative mx-auto grid max-w-7xl gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Kicker light>Begin your story</Kicker>
            <Heading light>Let&apos;s plan your <em style={{ color: C.goldSoft }}>celebration</em></Heading>
            <p className="mt-6 max-w-md text-[17px] font-light leading-relaxed text-white/70">
              Share a few details and we will call you to talk about your event, ideas and budget. No obligation.
            </p>
            <div className="mt-12 space-y-6">
              {phones.map((p) => (
                <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-[#d4b98a] transition group-hover:bg-[#d4b98a] group-hover:text-[#1c1511]"><Icon name="phone" /></span>
                  <span className="text-xl font-light tracking-wide" style={serif}>{p}</span>
                </a>
              ))}
              {s.email && (
                <a href={`mailto:${s.email}`} className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-[#d4b98a] transition group-hover:bg-[#d4b98a] group-hover:text-[#1c1511]"><Icon name="mail" /></span>
                  <span className="break-all text-lg font-light" style={serif}>{s.email}</span>
                </a>
              )}
              {waNumber && (
                <a href={whatsappLink(waNumber, 'Namaste, I would like to plan an event with you.')} target="_blank" rel="noreferrer" className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-[#d4b98a] transition group-hover:bg-emerald-500 group-hover:text-white"><Icon name="whatsapp" /></span>
                  <span className="text-lg font-light" style={serif}>Chat on WhatsApp</span>
                </a>
              )}
            </div>
          </div>
          <div className="lg:col-span-7"><EnquiryForm site={s} phoneForWa={waNumber} /></div>
        </div>
      </section>

      {/* ============ Footer ============ */}
      <footer id="contact" className="px-5 pt-24 text-white/70 lg:px-8" style={{ background: '#120d0a' }}>
        <div className="mx-auto max-w-7xl">
          <div className="border-b border-white/10 pb-16 text-center">
            <img src={logo} alt={`${name} logo`} className="mx-auto mb-6 h-20 w-20 object-contain" />
            <div className="text-5xl font-light uppercase tracking-[0.25em] text-white sm:text-7xl" style={serif}>{name}</div>
            <div className="mt-4 text-[11px] uppercase tracking-[0.5em]" style={{ color: C.goldSoft }}>{tagline}</div>
            <div className="mt-8 flex justify-center gap-3">
              {instaHandle && <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" aria-label="Instagram" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 transition hover:border-[#d4b98a] hover:text-[#d4b98a]"><Icon name="insta" /></a>}
              {s.facebook && <a href={/^https?:/.test(s.facebook) ? s.facebook : `https://www.facebook.com/search/top?q=${encodeURIComponent(s.facebook)}`} target="_blank" rel="noreferrer" aria-label="Facebook" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 transition hover:border-[#d4b98a] hover:text-[#d4b98a]"><Icon name="fb" /></a>}
              {waNumber && <a href={whatsappLink(waNumber, 'Namaste, I would like to know more about your event services.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 transition hover:border-[#d4b98a] hover:text-[#d4b98a]"><Icon name="whatsapp" /></a>}
            </div>
          </div>
          <div className="grid gap-12 py-16 text-[14px] md:grid-cols-3">
            <div>
              <div className="mb-5 text-[10.5px] uppercase tracking-[0.35em]" style={{ color: C.goldSoft }}>Visit</div>
              <p className="whitespace-pre-line font-light leading-relaxed">{s.address || `${city}, Maharashtra`}</p>
            </div>
            <div>
              <div className="mb-5 text-[10.5px] uppercase tracking-[0.35em]" style={{ color: C.goldSoft }}>Contact</div>
              <ul className="space-y-2 font-light">
                {phones.map((p) => <li key={p}><a href={`tel:${p.replace(/[^\d+]/g, '')}`} className="hover:text-white">{p}</a></li>)}
                {s.email && <li><a href={`mailto:${s.email}`} className="break-all hover:text-white">{s.email}</a></li>}
              </ul>
            </div>
            <div>
              <div className="mb-5 text-[10.5px] uppercase tracking-[0.35em]" style={{ color: C.goldSoft }}>Explore</div>
              <ul className="grid grid-cols-2 gap-2 font-light">
                {links.map(([h, l]) => <li key={h}><a href={h} className="hover:text-white">{l}</a></li>)}
                <li><a href="#enquire" className="hover:text-white">Enquire</a></li>
                <li><Link href="/login?as=staff" className="hover:text-white">Staff login</Link></li>
                <li><Link href="/login?as=admin" className="hover:text-white">Admin login</Link></li>
              </ul>
            </div>
          </div>
          {s.map_url && <iframe src={s.map_url} title="Map" className="mb-12 h-72 w-full border-0 opacity-80 grayscale" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-7 text-[12px] text-white/40">
            <span>© {new Date().getFullYear()} {name} {tagline}. All rights reserved.</span>
            <span>Crafted with care in {city}</span>
          </div>
        </div>
      </footer>

      {/* ============ Lightbox ============ */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur" onClick={() => setLightbox(null)}>
          <button className="absolute right-5 top-5 text-white/80 hover:text-white" aria-label="Close"><Icon name="close" className="h-8 w-8" /></button>
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.image_url} alt={lightbox.title} className="max-h-[80vh] w-auto object-contain" />
            <figcaption className="mt-4 text-center text-white">
              <div className="text-2xl font-light" style={serif}>{lightbox.title}</div>
              {(lightbox.category || lightbox.location) && <div className="mt-1 text-[12px] uppercase tracking-[0.25em] text-white/60">{[lightbox.category, lightbox.location].filter(Boolean).join(' · ')}</div>}
            </figcaption>
          </figure>
        </div>
      )}

      {/* Floating WhatsApp */}
      {waNumber && (
        <a href={whatsappLink(waNumber, 'Namaste, I would like to know more about your event services.')} target="_blank" rel="noreferrer"
          className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-2xl shadow-emerald-900/30 transition hover:scale-110" aria-label="WhatsApp us">
          <Icon name="whatsapp" className="h-7 w-7" />
        </a>
      )}
    </div>
  );
}
