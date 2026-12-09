'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { EVENT_TYPES, whatsappLink } from '@/lib/format';
import { IMG } from './images';

/* ================================================================== */
/* Royal wine & gold theme                                             */
/* ================================================================== */
const C = {
  wine: '#2a0a12', wine2: '#3d0e1b', maroon: '#5c1526', rose: '#8a2a3e',
  ivory: '#fbf6ee', blush: '#f4e9df', sand: '#e8d6bd', gold: '#c9a35b', goldLight: '#ecd49b', goldDeep: '#9c7433', ink: '#2b1a16',
};
const display = { fontFamily: 'var(--font-display), "Cinzel", Georgia, serif' };
const serif = { fontFamily: 'var(--font-serif), "Cormorant Garamond", Georgia, serif' };
const sans = { fontFamily: 'var(--font-sans), "Jost", "Segoe UI", Arial, sans-serif' };
const OPTION = { color: '#2b1a16', background: '#fbf6ee' };

const SERVICES = [
  { title: 'Weddings', line: 'Chouri, mandap & grand main stage', text: 'Floral chouri and mandap, the main stage, widhi arrangements, band, ghoda and a couple entry your guests will talk about.', img: IMG.stageFlowers },
  { title: 'Haldi', line: 'Banana leaf, marigold & sunshine', text: 'Original banana-leaf backdrops, shevanti ladi, tub seating for the couple and fresh-flower haldi props.', img: IMG.haldi },
  { title: 'Mehendi', line: 'Colour, music & marigolds', text: 'Colourful seating, marigold garlands and a relaxed setting for the artists, the bride and the whole family.', img: IMG.mehendi },
  { title: 'Sangeet', line: 'Lights, stage & dance floor', text: 'Stage, neon arches and LED lighting, sound, dance floor and an anchor to keep the night alive.', img: IMG.sangeet },
  { title: 'Receptions', line: 'Statement stages & lounges', text: 'Grand stages, entrance gates, selfie points and lighting designed for beautiful photographs.', img: IMG.stageSofa },
  { title: 'Engagements', line: 'Intimate or grand ring ceremonies', text: 'Elegant ring-ceremony setups with décor and catering planned together.', img: IMG.canopyCouple },
  { title: 'Birthdays & Baby Showers', line: 'Themes, balloons & joy', text: 'Theme décor, balloon work, cake tables and menus loved by every age.', img: IMG.birthday },
  { title: 'Corporate Events', line: 'Launches, meets & conferences', text: 'Stage, AV, branding and hospitality for conferences, annual meets and launches.', img: IMG.corporate },
];

const SIGNATURE = [
  { title: 'The Floral Mandap', tag: 'Wedding', img: IMG.heroCanopy },
  { title: 'Golden Haldi', tag: 'Haldi', img: IMG.haldiGarland },
  { title: 'The Bridal Story', tag: 'Wedding', img: IMG.bride },
  { title: 'Reception Lounge', tag: 'Reception', img: IMG.stageWedding },
  { title: 'Mehendi Afternoon', tag: 'Mehendi', img: IMG.henna },
  { title: 'The Floral Aisle', tag: 'Wedding', img: IMG.arch },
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
];

const PROMISES = [
  ['One team', 'Décor, catering, light, sound and vendors'],
  ['Clear pricing', 'Itemised quotations, no surprises'],
  ['Day-by-day plan', 'A schedule for every function'],
  ['On site, always', 'From the first setup to vidaai'],
];

const STEPS = [
  ['Tell us your dream', 'Share your date, guests, venue and ideas through the form, a call or WhatsApp.'],
  ['Design & quotation', 'We meet you, suggest themes and menus, and send a clear itemised quotation.'],
  ['We plan every detail', 'Vendors, décor, catering and a day-by-day schedule, coordinated by one team.'],
  ['You celebrate', 'Our team runs everything on site, so you can live every moment.'],
];

/* ================================================================== */
/* Helpers                                                             */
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
    left: <path d="M19 12H5M11 6l-6 6 6 6" />,
  }[name];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{p}</svg>;
}

// Image with a wine-and-gold fallback if it cannot load
function Photo({ src, alt = '', className = '', imgClass = '', style }) {
  const [failed, setFailed] = useState(!src);
  return (
    <div className={`${/\babsolute\b/.test(className) ? '' : 'relative'} overflow-hidden ${className}`} style={{ background: `radial-gradient(circle at 30% 25%, ${C.gold}55, transparent 55%), linear-gradient(150deg, ${C.maroon}, ${C.wine})`, ...style }}>
      {!failed && <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`h-full w-full object-cover ${imgClass}`} />}
    </div>
  );
}

// Fades children up when they scroll into view
function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { el.classList.add('is-in'); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</Tag>;
}

function Lotus({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 64 40" className={className} fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M32 36C24 28 24 14 32 4c8 10 8 24 0 32z" />
      <path d="M32 36c-6-4-16-6-22-16 10-2 18 4 22 16z" />
      <path d="M32 36c6-4 16-6 22-16-10-2-18 4-22 16z" />
      <path d="M32 36C24 34 10 34 2 28c10-4 22 0 30 8zM32 36c8-2 22-2 30-8-10-4-22 0-30 8z" opacity=".7" />
    </svg>
  );
}

function Divider({ light, left }) {
  return (
    <div className={`flex items-center gap-4 ${left ? 'justify-center lg:justify-start' : 'justify-center'} ${light ? 'text-[#ecd49b]' : 'text-[#c9a35b]'}`} aria-hidden="true">
      <span className="h-px w-16 bg-current opacity-60" />
      <Lotus className="h-5 w-8" />
      <span className="h-px w-16 bg-current opacity-60" />
    </div>
  );
}

function Title({ kicker, children, light, center, className = '' }) {
  return (
    <div className={`${center ? 'text-center' : ''} ${className}`}>
      <div className={`mb-4 text-[11px] font-medium uppercase tracking-[0.5em] ${light ? 'text-[#ecd49b]' : 'text-[#9c7433]'}`} style={sans}>{kicker}</div>
      <h2 className={`text-[42px] font-light leading-[1.05] sm:text-6xl lg:text-[68px] ${light ? 'text-[#fbf6ee]' : 'text-[#2b1a16]'}`} style={serif}>{children}</h2>
      <div className="mt-6"><Divider light={light} left={!center} /></div>
    </div>
  );
}

// Damask-like gold pattern for dark sections
const PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Cg fill='none' stroke='%23c9a35b' stroke-width='0.6' opacity='0.35'%3E%3Cpath d='M40 6c8 10 8 22 0 34-8-12-8-24 0-34zM40 74c8-10 8-22 0-34-8 12-8 24 0 34zM6 40c10-8 22-8 34 0-12 8-24 8-34 0zM74 40c-10-8-22-8-34 0 12 8 24 8 34 0z'/%3E%3Ccircle cx='40' cy='40' r='3'/%3E%3Ccircle cx='0' cy='0' r='2'/%3E%3Ccircle cx='80' cy='0' r='2'/%3E%3Ccircle cx='0' cy='80' r='2'/%3E%3Ccircle cx='80' cy='80' r='2'/%3E%3C/g%3E%3C/svg%3E")`;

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

  const input = 'w-full border-0 border-b border-[#d9c3a0] bg-transparent px-0 py-3 text-[16px] text-[#2b1a16] outline-none transition placeholder:text-[#a89383] focus:border-[#9c7433]';
  const label = 'block text-[11px] font-semibold uppercase tracking-[0.3em] text-[#9c7433]';

  if (state === 'done') {
    return (
      <div className="relative overflow-hidden rounded-tl-[50%_150px] rounded-tr-[50%_150px] bg-[#fbf6ee] px-8 pb-12 pt-24 text-center shadow-2xl" style={sans}>
        <Lotus className="mx-auto h-10 w-16 text-[#c9a35b]" />
        <h3 className="mt-6 text-5xl font-light text-[#2b1a16]" style={serif}>Thank you, {f.name.split(' ')[0]}</h3>
        <p className="mx-auto mt-4 max-w-sm text-[#6b5448]">Your enquiry has reached us. We will call you shortly on {f.phone}.</p>
        {phoneForWa && (
          <a href={whatsappLink(phoneForWa, `Namaste, I just sent an enquiry on your website for a ${f.event_type || 'celebration'}${f.event_date ? ` on ${f.event_date}` : ''}. - ${f.name}`)}
            target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-3 text-[12px] uppercase tracking-[0.2em] text-white">
            <Icon name="whatsapp" /> Continue on WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative rounded-tl-[50%_150px] rounded-tr-[50%_150px] bg-[#fbf6ee] px-7 pb-10 pt-28 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.55)] sm:px-12" style={sans}>
      <div className="absolute inset-x-0 top-10 text-center">
        <Lotus className="mx-auto h-8 w-14 text-[#c9a35b]" />
        <div className="mt-2 text-[11px] uppercase tracking-[0.45em] text-[#9c7433]">Enquiry</div>
      </div>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={label}>Your name *</span><input className={input} required value={f.name} onChange={set('name')} placeholder="Full name" /></label>
        <label><span className={label}>Phone / WhatsApp *</span><input className={input} required type="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" /></label>
        <label><span className={label}>Email</span><input className={input} type="email" value={f.email} onChange={set('email')} placeholder="Optional" /></label>
        <label>
          <span className={label}>Occasion</span>
          <select className={`${input} cursor-pointer ${f.event_type ? '' : 'text-[#a89383]'}`} value={f.event_type} onChange={set('event_type')}>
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
      {error && <div className="mt-5 rounded bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</div>}
      <button type="submit" disabled={state === 'sending'}
        className="gold-bg group mt-10 inline-flex w-full items-center justify-center gap-3 rounded-full px-8 py-4 text-[12px] font-semibold uppercase tracking-[0.32em] text-[#2a0a12] shadow-lg shadow-[#9c7433]/30 transition hover:brightness-110 disabled:opacity-60">
        {state === 'sending' ? 'Sending...' : <>Request a consultation <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" /></>}
      </button>
      {site?.google_form_url && (
        <p className="mt-5 text-center text-[13px] text-[#6b5448]">
          Prefer Google Forms? <a href={site.google_form_url} target="_blank" rel="noreferrer" className="font-medium text-[#9c7433] underline underline-offset-4">Fill our Google Form</a>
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
  const logo = s.logo_url || '/elegance-logo.svg';
  const heroLine = s.site_hero_title || 'Where love meets grandeur';
  const heroSub = s.site_hero_subtitle || `Luxury weddings and celebrations in ${city}. Décor, catering, light and sound, designed and managed by one devoted team.`;
  const about = s.site_about || `${name} ${tagline} creates weddings and celebrations across ${city} and nearby. We take care of décor, catering, lighting, sound, entries and every vendor, so your family can be fully present for every ritual and every smile.\n\nEach celebration begins with listening. You get a clear itemised quotation, a day-by-day schedule and a dedicated team on site from the first setup to the final farewell.`;
  const testimonials = String(s.site_testimonials || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0] && x[1]);
  const ownGallery = (s.gallery || []).filter((g) => g.image_url);
  const gallery = ownGallery.length ? ownGallery : INSPIRATION;
  const usingOwn = ownGallery.length > 0;
  const instaHandle = s.instagram ? s.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '') : '';
  const heroMain = s.site_hero_image_url || IMG.heroRitual;

  // Intro curtain: once per visit
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    try {
      if (!sessionStorage.getItem('intro-seen') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setIntro(true);
        sessionStorage.setItem('intro-seen', '1');
        const t = setTimeout(() => setIntro(false), 2600);
        return () => clearTimeout(t);
      }
    } catch { /* storage blocked: skip intro */ }
  }, []);

  // Header style on scroll
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Hero images follow the mouse a little
  const heroRef = useRef(null);
  const onHeroMove = (e) => {
    const el = heroRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  const par = (depth) => ({ transform: `translate3d(calc(var(--mx, 0) * ${depth}px), calc(var(--my, 0) * ${depth}px), 0)`, transition: 'transform .6s cubic-bezier(.2,.7,.2,1)' });

  // Services: hover a name to change the large photo
  const [svc, setSvc] = useState(0);

  // Signature celebrations slider
  const sliderRef = useRef(null);
  const slide = (dir) => sliderRef.current?.scrollBy({ left: dir * (sliderRef.current.clientWidth * 0.7), behavior: 'smooth' });

  // Gallery
  const categories = useMemo(() => ['All', ...new Set(gallery.map((g) => g.category).filter(Boolean))], [gallery]);
  const [cat, setCat] = useState('All');
  const shown = gallery.filter((g) => cat === 'All' || g.category === cat);
  const [lightbox, setLightbox] = useState(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setLightbox(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const links = [['#about', 'About'], ['#services', 'Services'], ['#signature', 'Celebrations'], ['#gallery', 'Gallery'], ['#contact', 'Contact']];
  const solid = scrolled || menu;

  return (
    <div className="site-motion min-h-screen overflow-x-hidden antialiased" style={{ ...sans, background: C.ivory, color: C.ink }}>
      {/* ============ Intro curtain ============ */}
      {intro && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center [animation:introOut_2.6s_ease-in-out_forwards]" style={{ background: C.wine, backgroundImage: PATTERN }}>
          <div className="text-center">
            <img src={logo} alt="" className="mx-auto h-24 w-24 [animation:introLogo_1.4s_ease-out_both]" />
            <div className="gold-text mt-6 text-4xl uppercase [animation:introLogo_1.6s_ease-out_both,shimmer_3s_linear_infinite] sm:text-5xl" style={display}>{name}</div>
            <div className="mt-3 text-[11px] uppercase tracking-[0.5em] text-[#ecd49b]/80">{tagline}</div>
          </div>
        </div>
      )}

      {/* ============ Header ============ */}
      <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-700 ${solid ? 'bg-[#2a0a12]/92 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] backdrop-blur-xl' : 'bg-gradient-to-b from-black/50 to-transparent'}`}>
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-5 lg:px-10">
          <a href="#top" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img src={logo} alt={`${name} logo`} className={`object-contain transition-all duration-700 shrink-0 ${solid ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-12 w-12 sm:h-14 sm:w-14'}`} />
            <div className="leading-none">
              <div className="gold-text text-[21px] uppercase tracking-[0.18em] sm:text-[26px] sm:tracking-[0.22em]" style={display}>{name}</div>
              <div className="mt-1.5 truncate text-[11px] uppercase tracking-[0.2em] text-[#f4e9df]/75 sm:tracking-[0.42em]">{tagline}</div>
            </div>
          </a>
          <nav className="hidden items-center gap-1 rounded-full border border-[#ecd49b]/20 bg-black/15 px-2 py-1.5 backdrop-blur lg:flex">
            {links.map(([h, l]) => (
              <a key={h} href={h} className="rounded-full px-4 py-2 text-[13.5px] text-[#f4e9df]/90 transition hover:bg-[#ecd49b]/15 hover:text-white">{l}</a>
            ))}
          </nav>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <Link href="/login?as=staff" className="rounded-full px-4 py-2.5 text-[12.5px] text-[#f4e9df]/80 transition hover:text-white">Staff login</Link>
            <a href="#enquire" className="gold-bg rounded-full px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a0a12] shadow-lg shadow-black/20 transition hover:brightness-110">Book consultation</a>
          </div>
          <button onClick={() => setMenu(!menu)} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center text-[#ecd49b] lg:hidden" aria-label="Menu" aria-expanded={menu}><Icon name={menu ? 'close' : 'menu'} className="h-7 w-7" /></button>
        </div>
        {menu && (
          <div className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-[#ecd49b]/15 px-6 pb-8 pt-2 lg:hidden" style={{ background: C.wine }}>
            {links.map(([h, l]) => (
              <a key={h} href={h} onClick={() => setMenu(false)} className="block border-b border-[#ecd49b]/10 py-4 text-3xl font-light text-[#fbf6ee]" style={serif}>{l}</a>
            ))}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href="/login?as=staff" className="rounded-full border border-[#ecd49b]/40 py-3 text-center text-[11px] uppercase tracking-[0.22em] text-[#ecd49b]">Staff login</Link>
              <a href="#enquire" onClick={() => setMenu(false)} className="gold-bg rounded-full py-3 text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-[#2a0a12]">Enquire</a>
            </div>
          </div>
        )}
      </header>

      {/* ============ Hero ============ */}
      <section id="top" ref={heroRef} onMouseMove={onHeroMove} className="relative min-h-[100svh] overflow-hidden" style={{ background: `radial-gradient(ellipse at 75% 40%, ${C.maroon} 0%, ${C.wine2} 45%, ${C.wine} 80%)` }}>
        <div className="absolute inset-0 opacity-60" style={{ backgroundImage: PATTERN }} />
        <div className="absolute -left-40 top-20 h-[520px] w-[520px] rounded-full blur-[120px] [animation:glow_7s_ease-in-out_infinite]" style={{ background: `${C.gold}40` }} />
        {/* twinkling gold specks */}
        {[[12, 22], [28, 70], [46, 14], [62, 82], [80, 30], [90, 66], [36, 44], [70, 56]].map(([x, y], i) => (
          <span key={i} className="absolute h-1.5 w-1.5 rounded-full bg-[#ecd49b] [animation:twinkle_4s_ease-in-out_infinite]" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.6}s` }} />
        ))}

        <div className="relative mx-auto grid min-h-[100svh] max-w-[1400px] items-center gap-12 px-5 pb-20 pt-32 lg:grid-cols-12 lg:px-10">
          {/* Words */}
          <div className="text-center lg:col-span-6 lg:text-left">
            <div className="mb-8 inline-flex items-center gap-3 rounded-full border border-[#ecd49b]/30 bg-white/5 px-5 py-2 text-[11px] uppercase tracking-[0.25em] text-[#ecd49b] backdrop-blur sm:text-[11px] sm:tracking-[0.4em] [animation:rise_1s_ease-out_.2s_both]">
              <Lotus className="h-3.5 w-6" /> {city} · Weddings & Celebrations
            </div>
            <div className="gold-text whitespace-nowrap text-[clamp(44px,11vw,64px)] uppercase leading-none tracking-[0.06em] sm:text-[clamp(64px,9vw,84px)] lg:text-[clamp(64px,6.2vw,96px)] [animation:rise_1.2s_ease-out_.35s_both,shimmer_6s_linear_infinite]" style={display}>
              {name}
            </div>
            <div className="mt-3 text-[11px] uppercase tracking-[0.6em] text-[#f4e9df]/70 [animation:rise_1.2s_ease-out_.5s_both]">{tagline}</div>
            <h1 className="mt-10 text-[38px] font-light italic leading-[1.1] text-[#fbf6ee] sm:text-5xl lg:text-[58px] [animation:rise_1.2s_ease-out_.65s_both]" style={serif}>
              {heroLine}
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] font-light leading-relaxed text-[#f4e9df]/75 lg:mx-0 [animation:rise_1.2s_ease-out_.8s_both]">{heroSub}</p>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row lg:justify-start [animation:rise_1.2s_ease-out_.95s_both] sm:justify-center">
              <a href="#enquire" className="gold-bg group inline-flex items-center gap-3 rounded-full px-9 py-4 text-[12px] font-semibold uppercase tracking-[0.28em] text-[#2a0a12] shadow-[0_15px_40px_-10px_rgba(201,163,91,0.6)] transition hover:scale-[1.03]">
                Plan your celebration <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </a>
              {phones[0] && (
                <a href={`tel:${phones[0].replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-3 rounded-full border border-[#ecd49b]/40 px-8 py-4 text-[12px] uppercase tracking-[0.24em] text-[#ecd49b] transition hover:bg-[#ecd49b]/10">
                  <Icon name="phone" className="h-4 w-4" /> {phones[0]}
                </a>
              )}
            </div>
          </div>

          {/* Arch photos */}
          <div className="relative mx-auto h-[520px] w-full max-w-[560px] sm:h-[620px] lg:col-span-6 lg:h-[700px]">
            <div className="absolute left-1/2 top-1/2 h-[92%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-t-full border border-[#ecd49b]/25" style={par(-10)} />
            <div className="absolute left-[18%] top-[4%] h-[76%] w-[56%] [animation:floaty_9s_ease-in-out_infinite]" style={par(18)}>
              <div className="h-full w-full rounded-t-full p-[3px] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.7)]" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37 60%,#f1d99a)' }}>
                <Photo src={heroMain} alt="Wedding ritual under a floral canopy" className="h-full w-full rounded-t-full" imgClass="[animation:kenburns_14s_ease-out_both]" />
              </div>
            </div>
            <div className="absolute bottom-[4%] left-0 h-[42%] w-[36%] [animation:floaty_8s_ease-in-out_1.5s_infinite]" style={par(32)}>
              <div className="h-full w-full rounded-t-full p-[3px] shadow-2xl" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37)' }}>
                <Photo src={IMG.haldi} alt="Haldi" className="h-full w-full rounded-t-full" />
              </div>
            </div>
            <div className="absolute bottom-[10%] right-0 h-[46%] w-[38%] [animation:floaty_10s_ease-in-out_.8s_infinite]" style={par(26)}>
              <div className="h-full w-full rounded-t-full p-[3px] shadow-2xl" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37)' }}>
                <Photo src={IMG.mehendi} alt="Mehendi" className="h-full w-full rounded-t-full" />
              </div>
            </div>
            <div className="absolute right-[6%] top-[6%] rounded-2xl border border-[#ecd49b]/30 bg-[#2a0a12]/70 px-5 py-4 text-left backdrop-blur-md [animation:floaty_7s_ease-in-out_infinite]" style={par(40)}>
              <div className="text-[11px] uppercase tracking-[0.3em] text-[#ecd49b]">Everything</div>
              <div className="text-2xl font-light italic text-white" style={serif}>under one roof</div>
            </div>
          </div>
        </div>

        <a href="#about" className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-[11px] uppercase tracking-[0.4em] text-[#ecd49b]/70">
          Scroll <span className="h-10 w-px origin-top bg-[#ecd49b]/60 [animation:drawLine_2s_ease-in-out_infinite]" />
        </a>
      </section>

      {/* ============ Gold marquee ============ */}
      <div className="gold-bg overflow-hidden py-4">
        <div className="flex w-max [animation:marquee_45s_linear_infinite]">
          {[0, 1].map((k) => (
            <div key={k} className="flex items-center gap-10 pr-10">
              {['Weddings', 'Haldi', 'Mehendi', 'Sangeet', 'Receptions', 'Engagements', 'Baby Showers', 'Birthdays', 'Corporate', 'Catering', 'Décor', 'Light & Sound'].map((t) => (
                <span key={t} className="flex items-center gap-10 whitespace-nowrap text-[15px] uppercase tracking-[0.3em] text-[#2a0a12]" style={display}>
                  {t} <Lotus className="h-3 w-5 text-[#5c1526]" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ============ About ============ */}
      <section id="about" className="relative px-5 py-28 lg:px-10 lg:py-40">
        <div className="mx-auto grid max-w-[1300px] items-center gap-20 lg:grid-cols-2">
          <Reveal className="relative mx-auto w-full max-w-[540px]">
            <div className="relative aspect-[4/5]">
              <div className="absolute inset-0 translate-x-5 translate-y-5 rounded-t-full border border-[#c9a35b]" />
              <Photo src={IMG.bride} alt="Bride" className="h-full w-full rounded-t-full shadow-2xl" />
            </div>
            <div className="absolute -bottom-10 -right-4 w-[46%] sm:-right-10">
              <div className="aspect-square rounded-full p-[3px] shadow-2xl" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37)' }}>
                <Photo src={IMG.marigolds} alt="Marigold garlands" className="h-full w-full rounded-full" />
              </div>
            </div>
            <div className="absolute -left-4 top-10 rounded-2xl px-6 py-5 text-center shadow-xl sm:-left-10" style={{ background: C.wine }}>
              <div className="gold-text text-4xl" style={display}>{city}</div>
              <div className="mt-1 text-[11px] uppercase tracking-[0.35em] text-[#f4e9df]/70">& nearby cities</div>
            </div>
          </Reveal>
          <Reveal delay={150}>
            <Title kicker={`Welcome to ${name}`}>Every ritual, <em className="text-[#9c7433]">beautifully</em> remembered</Title>
            <div className="mt-8 space-y-5 text-[17.5px] font-light leading-[1.9] text-[#5a463c]">
              {about.split('\n').filter((x) => x.trim()).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            <div className="mt-12 grid grid-cols-2 gap-4">
              {PROMISES.map(([a, b]) => (
                <div key={a} className="group rounded-2xl border border-[#e8d6bd] bg-white/60 p-5 transition duration-500 hover:-translate-y-1 hover:border-[#c9a35b] hover:shadow-xl">
                  <div className="text-2xl text-[#2b1a16]" style={serif}>{a}</div>
                  <div className="mt-1 text-[13px] text-[#7a6559]">{b}</div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============ Services (interactive) ============ */}
      <section id="services" className="relative overflow-hidden px-5 py-28 lg:px-10 lg:py-40" style={{ background: C.wine }}>
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: PATTERN }} />
        <div className="relative mx-auto max-w-[1300px]">
          <Reveal><Title kicker="What we create" light center>Celebrations, <em className="text-[#ecd49b]">designed</em> by us</Title></Reveal>
          <div className="mt-20 grid items-center gap-14 lg:grid-cols-2">
            <div>
              {SERVICES.map((sv, i) => (
                <button key={sv.title} onMouseEnter={() => setSvc(i)} onFocus={() => setSvc(i)} onClick={() => setSvc(i)}
                  className={`group flex w-full items-baseline gap-6 border-b border-[#ecd49b]/15 py-5 text-left transition ${svc === i ? 'pl-3' : ''}`}>
                  <span className={`text-[13px] tracking-[0.2em] transition ${svc === i ? 'text-[#ecd49b]' : 'text-[#ecd49b]/40'}`} style={display}>{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1">
                    <span className={`block text-[30px] font-light leading-tight transition sm:text-[38px] ${svc === i ? 'text-white' : 'text-white/45 group-hover:text-white/80'}`} style={serif}>
                      {svc === i ? <em className="gold-text not-italic" style={{ fontStyle: 'italic' }}>{sv.title}</em> : sv.title}
                    </span>
                    <span className={`grid transition-all duration-500 ${svc === i ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                      <span className="overflow-hidden"><span className="block pt-2 text-[15px] font-light leading-relaxed text-[#f4e9df]/70">{sv.text}</span></span>
                    </span>
                  </span>
                  <Icon name="arrow" className={`h-5 w-5 shrink-0 transition ${svc === i ? 'translate-x-0 text-[#ecd49b] opacity-100' : '-translate-x-2 opacity-0'}`} />
                </button>
              ))}
            </div>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[520px]">
              <div className="absolute -inset-4 rounded-t-full border border-[#ecd49b]/30" />
              <div className="relative h-full w-full overflow-hidden rounded-t-full p-[3px]" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37 60%,#f1d99a)' }}>
                <div className="relative h-full w-full overflow-hidden rounded-t-full">
                  {SERVICES.map((sv, i) => (
                    <div key={sv.title} className={`absolute inset-0 transition-all duration-[900ms] ${svc === i ? 'scale-100 opacity-100' : 'scale-110 opacity-0'}`}>
                      <Photo src={sv.img} alt={sv.title} className="h-full w-full" />
                    </div>
                  ))}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-8 pt-24">
                    <div className="text-[11px] uppercase tracking-[0.4em] text-[#ecd49b]">{SERVICES[svc].line}</div>
                    <div className="mt-2 text-4xl font-light text-white" style={serif}>{SERVICES[svc].title}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ Signature celebrations (slider) ============ */}
      <section id="signature" className="py-28 lg:py-40" style={{ background: C.blush }}>
        <div className="mx-auto mb-14 flex max-w-[1300px] flex-col justify-between gap-8 px-5 sm:flex-row sm:items-end lg:px-10">
          <Reveal><Title kicker="Signature celebrations">Moments made <em className="text-[#9c7433]">magical</em></Title></Reveal>
          <div className="flex gap-3">
            <button onClick={() => slide(-1)} aria-label="Previous" className="flex h-14 w-14 items-center justify-center rounded-full border border-[#2b1a16]/20 text-[#2b1a16] transition hover:bg-[#2a0a12] hover:text-[#ecd49b]"><Icon name="left" /></button>
            <button onClick={() => slide(1)} aria-label="Next" className="flex h-14 w-14 items-center justify-center rounded-full border border-[#2b1a16]/20 text-[#2b1a16] transition hover:bg-[#2a0a12] hover:text-[#ecd49b]"><Icon name="arrow" /></button>
          </div>
        </div>
        <div ref={sliderRef} className="no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth px-5 pb-6 lg:px-[max(2.5rem,calc((100vw-1300px)/2+2.5rem))]">
          {SIGNATURE.map((c, i) => (
            <a key={c.title} href="#enquire" className="group relative w-[78vw] shrink-0 snap-start sm:w-[380px]">
              <div className="aspect-[3/4.2] overflow-hidden rounded-t-full p-[3px] shadow-xl transition duration-700 group-hover:-translate-y-2 group-hover:shadow-2xl" style={{ background: 'linear-gradient(160deg,#f6e7b8,#a67c37)' }}>
                <Photo src={c.img} alt={c.title} className="h-full w-full rounded-t-full" imgClass="transition duration-[1.5s] group-hover:scale-110" />
              </div>
              <div className="mt-6 flex items-center justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.35em] text-[#9c7433]">{c.tag}</div>
                  <div className="mt-1 text-[28px] font-light text-[#2b1a16]" style={serif}>{c.title}</div>
                </div>
                <span className="text-2xl text-[#c9a35b]" style={display}>{String(i + 1).padStart(2, '0')}</span>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* ============ Parallax quote ============ */}
      <section className="relative flex min-h-[560px] items-center justify-center overflow-hidden px-6 py-32 text-center">
        <div className="absolute inset-0 bg-cover bg-center bg-fixed max-lg:bg-scroll" style={{ backgroundImage: `url(${IMG.marigolds}), linear-gradient(135deg, ${C.maroon}, ${C.wine})` }} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${C.wine}cc, ${C.wine}99, ${C.wine}dd)` }} />
        <Reveal className="relative max-w-4xl">
          <Lotus className="mx-auto mb-8 h-10 w-16 text-[#ecd49b]" />
          <p className="text-[36px] font-light italic leading-[1.25] text-white sm:text-[56px]" style={serif}>
            &ldquo;Every celebration tells a story. We make sure yours is told <span className="gold-text">beautifully</span>.&rdquo;
          </p>
          <div className="mt-10 text-[11px] uppercase tracking-[0.55em] text-[#ecd49b]">— {name}</div>
        </Reveal>
      </section>

      {/* ============ Catering ============ */}
      <section className="px-5 py-28 lg:px-10 lg:py-40">
        <div className="mx-auto grid max-w-[1300px] items-center gap-20 lg:grid-cols-2">
          <Reveal>
            <Title kicker="The feast">Menus your guests will <em className="text-[#9c7433]">remember</em></Title>
            <p className="mt-8 text-[17.5px] font-light leading-[1.9] text-[#5a463c]">
              Welcome drinks and high tea, live counters, traditional breakfast, grand lunches and dinners, with Jain and regional menus on request.
            </p>
            <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {['High tea & welcome drinks', 'Live dosa & chaat counters', 'Maharashtrian thali', 'Jain menus', 'Sweets & desserts', 'Paan & mocktail counters'].map((x) => (
                <div key={x} className="flex items-center gap-3 rounded-full border border-[#e8d6bd] bg-white/70 px-5 py-3 text-[15px] text-[#3d2b24]">
                  <Lotus className="h-3 w-5 shrink-0 text-[#c9a35b]" />{x}
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={150} className="relative mx-auto w-full max-w-[560px]">
            <div className="grid grid-cols-5 gap-4">
              <Photo src={IMG.thali} alt="Indian feast" className="col-span-3 aspect-[3/4] rounded-t-full shadow-2xl" />
              <div className="col-span-2 flex flex-col gap-4 pt-16">
                <Photo src={IMG.thali2} alt="Thali" className="aspect-square rounded-full shadow-xl" />
                <Photo src={IMG.table} alt="Table setting" className="aspect-[3/4] rounded-b-full shadow-xl" />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============ Gallery (bento) ============ */}
      <section id="gallery" className="relative overflow-hidden px-5 py-28 lg:px-10 lg:py-40" style={{ background: C.wine }}>
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: PATTERN }} />
        <div className="relative mx-auto max-w-[1300px]">
          <Reveal><Title kicker={usingOwn ? 'Our work' : 'Inspiration'} light center>{usingOwn ? <>From our <em className="text-[#ecd49b]">celebrations</em></> : <>A world of <em className="text-[#ecd49b]">beauty</em></>}</Title></Reveal>
          {categories.length > 2 && (
            <div className="mb-12 mt-10 flex flex-wrap justify-center gap-2">
              {categories.map((c) => (
                <button key={c} onClick={() => setCat(c)}
                  className={`rounded-full px-5 py-2 text-[11.5px] uppercase tracking-[0.25em] transition ${cat === c ? 'gold-bg text-[#2a0a12]' : 'border border-[#ecd49b]/25 text-[#f4e9df]/70 hover:text-white'}`}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="grid auto-rows-[220px] grid-cols-2 gap-4 sm:auto-rows-[260px] lg:grid-cols-4">
            {shown.map((g, i) => {
              const big = i % 6 === 0, tall = i % 6 === 3;
              return (
                <button key={(g.id || g.title) + i} onClick={() => setLightbox(g)}
                  className={`group relative overflow-hidden ${big ? 'col-span-2 row-span-2 rounded-t-[999px]' : tall ? 'row-span-2 rounded-t-full' : 'rounded-3xl'}`}>
                  <Photo src={g.image_url} alt={g.title} className="absolute inset-0" imgClass="transition duration-[1.4s] group-hover:scale-110" />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/10 to-transparent p-6 text-left opacity-90 transition duration-500 group-hover:opacity-100">
                    {g.category && <div className="text-[11px] uppercase tracking-[0.35em] text-[#ecd49b]">{g.category}</div>}
                    <div className="mt-1 translate-y-1 text-2xl font-light text-white transition duration-500 group-hover:translate-y-0" style={serif}>{g.title}</div>
                  </div>
                </button>
              );
            })}
          </div>
          {instaHandle && (
            <div className="mt-14 text-center">
              <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 rounded-full border border-[#ecd49b]/40 px-8 py-4 text-[11.5px] uppercase tracking-[0.28em] text-[#ecd49b] transition hover:bg-[#ecd49b] hover:text-[#2a0a12]">
                <Icon name="insta" className="h-4 w-4" /> Follow us on Instagram
              </a>
            </div>
          )}
        </div>
      </section>

      {/* ============ Process ============ */}
      <section className="px-5 py-28 lg:px-10 lg:py-40" style={{ background: C.ivory }}>
        <div className="mx-auto max-w-[1100px]">
          <Reveal><Title kicker="How we work" center>Your journey <em className="text-[#9c7433]">with us</em></Title></Reveal>
          <div className="relative mt-20">
            <div className="absolute bottom-0 left-6 top-0 w-px origin-top bg-gradient-to-b from-[#c9a35b] via-[#c9a35b]/60 to-transparent md:left-1/2" />
            {STEPS.map(([t, d], i) => (
              <Reveal key={t} delay={i * 120} className={`relative mb-14 pl-16 md:w-1/2 ${i % 2 ? 'md:ml-auto md:pl-16' : 'md:pl-0 md:pr-16 md:text-right'}`}>
                <div className={`gold-bg absolute top-1 flex h-12 w-12 items-center justify-center rounded-full text-lg text-[#2a0a12] shadow-lg ${i % 2 ? 'left-0 md:left-[-24px]' : 'left-0 md:left-auto md:right-[-24px]'}`} style={display}>{i + 1}</div>
                <div>
                  <h3 className="text-[32px] font-light text-[#2b1a16]" style={serif}>{t}</h3>
                  <p className="mt-2 text-[16px] font-light leading-relaxed text-[#6b5448]">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============ Testimonials (only real ones added by the admin) ============ */}
      {testimonials.length > 0 && (
        <section className="px-5 py-28 lg:px-10 lg:py-36" style={{ background: C.blush }}>
          <div className="mx-auto max-w-[1200px]">
            <Reveal><Title kicker="Kind words" center>Loved by our <em className="text-[#9c7433]">families</em></Title></Reveal>
            <div className="mt-16 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map(([who, words], i) => (
                <Reveal key={who + words} delay={i * 100} as="figure" className="rounded-t-[120px] bg-[#fbf6ee] px-9 pb-10 pt-16 text-center shadow-lg">
                  <div className="gold-text text-7xl leading-none" style={serif}>“</div>
                  <blockquote className="mt-2 text-xl font-light italic leading-relaxed text-[#3d2b24]" style={serif}>{words}</blockquote>
                  <figcaption className="mt-6 text-[11px] uppercase tracking-[0.32em] text-[#9c7433]">{who}</figcaption>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============ Enquiry ============ */}
      <section id="enquire" className="relative overflow-hidden px-5 py-28 lg:px-10 lg:py-40" style={{ background: C.wine }}>
        <Photo src={IMG.venueFlowers} className="absolute inset-0 opacity-25" />
        <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${C.wine} 30%, ${C.wine}cc 60%, ${C.wine}99)` }} />
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: PATTERN }} />
        <div className="relative mx-auto grid max-w-[1300px] items-center gap-16 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <Title kicker="Begin your story" light>Let&apos;s plan something <em className="text-[#ecd49b]">unforgettable</em></Title>
            <p className="mt-8 max-w-md text-[17px] font-light leading-relaxed text-[#f4e9df]/75">
              Share a few details and we will call you to talk about your event, your ideas and your budget. No obligation.
            </p>
            <div className="mt-12 space-y-5">
              {phones.map((p) => (
                <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/30 text-[#ecd49b] transition group-hover:bg-[#ecd49b] group-hover:text-[#2a0a12]"><Icon name="phone" /></span>
                  <span className="text-2xl font-light tracking-wide" style={serif}>{p}</span>
                </a>
              ))}
              {s.email && (
                <a href={`mailto:${s.email}`} className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/30 text-[#ecd49b] transition group-hover:bg-[#ecd49b] group-hover:text-[#2a0a12]"><Icon name="mail" /></span>
                  <span className="break-all text-xl font-light" style={serif}>{s.email}</span>
                </a>
              )}
              {waNumber && (
                <a href={whatsappLink(waNumber, 'Namaste, I would like to plan an event with you.')} target="_blank" rel="noreferrer" className="group flex items-center gap-5 text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/30 text-[#ecd49b] transition group-hover:bg-emerald-500 group-hover:text-white"><Icon name="whatsapp" /></span>
                  <span className="text-xl font-light" style={serif}>Chat on WhatsApp</span>
                </a>
              )}
            </div>
          </Reveal>
          <Reveal delay={150} className="lg:col-span-7"><EnquiryForm site={s} phoneForWa={waNumber} /></Reveal>
        </div>
      </section>

      {/* ============ Footer ============ */}
      <footer id="contact" className="relative overflow-hidden px-5 pt-24 text-[#f4e9df]/70 lg:px-10" style={{ background: '#1a060b' }}>
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: PATTERN }} />
        <div className="relative mx-auto max-w-[1300px]">
          <div className="border-b border-[#ecd49b]/15 pb-16 text-center">
            <img src={logo} alt={`${name} logo`} className="mx-auto mb-6 h-24 w-24 object-contain" />
            <div className="gold-text text-5xl uppercase tracking-[0.2em] sm:text-7xl" style={display}>{name}</div>
            <div className="mt-4 text-[11px] uppercase tracking-[0.55em] text-[#ecd49b]/80">{tagline}</div>
            <div className="mt-8 flex justify-center gap-3">
              {instaHandle && <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" aria-label="Instagram" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/25 transition hover:bg-[#ecd49b] hover:text-[#2a0a12]"><Icon name="insta" /></a>}
              {s.facebook && <a href={/^https?:/.test(s.facebook) ? s.facebook : `https://www.facebook.com/search/top?q=${encodeURIComponent(s.facebook)}`} target="_blank" rel="noreferrer" aria-label="Facebook" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/25 transition hover:bg-[#ecd49b] hover:text-[#2a0a12]"><Icon name="fb" /></a>}
              {waNumber && <a href={whatsappLink(waNumber, 'Namaste, I would like to know more about your event services.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ecd49b]/25 transition hover:bg-[#ecd49b] hover:text-[#2a0a12]"><Icon name="whatsapp" /></a>}
            </div>
          </div>
          <div className="grid gap-12 py-16 text-[14.5px] md:grid-cols-3">
            <div>
              <div className="mb-5 text-[11px] uppercase tracking-[0.4em] text-[#ecd49b]">Visit</div>
              <p className="whitespace-pre-line font-light leading-relaxed">{s.address || `${city}, Maharashtra`}</p>
            </div>
            <div>
              <div className="mb-5 text-[11px] uppercase tracking-[0.4em] text-[#ecd49b]">Contact</div>
              <ul className="space-y-0.5 font-light">
                {phones.map((p) => <li key={p}><a href={`tel:${p.replace(/[^\d+]/g, '')}`} className="inline-block py-2 hover:text-white">{p}</a></li>)}
                {s.email && <li><a href={`mailto:${s.email}`} className="inline-block break-all py-2 hover:text-white">{s.email}</a></li>}
              </ul>
            </div>
            <div>
              <div className="mb-5 text-[11px] uppercase tracking-[0.4em] text-[#ecd49b]">Explore</div>
              <ul className="grid grid-cols-2 gap-x-4 font-light">
                {links.map(([h, l]) => <li key={h}><a href={h} className="inline-block py-2 hover:text-white">{l}</a></li>)}
                <li><a href="#enquire" className="inline-block py-2 hover:text-white">Enquire</a></li>
                <li><Link href="/login?as=staff" className="inline-block py-2 hover:text-white">Staff login</Link></li>
                <li><Link href="/login?as=admin" className="inline-block py-2 hover:text-white">Admin login</Link></li>
              </ul>
            </div>
          </div>
          {s.map_url && <iframe src={s.map_url} title="Map" className="mb-12 h-72 w-full rounded-3xl border-0 opacity-80" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ecd49b]/10 py-7 text-[12px] text-[#f4e9df]/40">
            <span>© {new Date().getFullYear()} {name} {tagline}. All rights reserved.</span>
            <span>Crafted with love in {city}</span>
          </div>
        </div>
      </footer>

      {/* ============ Lightbox ============ */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1a060b]/95 p-4 backdrop-blur" onClick={() => setLightbox(null)}>
          <button className="absolute right-5 top-5 text-[#ecd49b]" aria-label="Close"><Icon name="close" className="h-8 w-8" /></button>
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.image_url} alt={lightbox.title} className="max-h-[80vh] w-auto rounded-2xl object-contain" />
            <figcaption className="mt-4 text-center">
              <div className="text-3xl font-light text-white" style={serif}>{lightbox.title}</div>
              {(lightbox.category || lightbox.location) && <div className="mt-1 text-[11px] uppercase tracking-[0.3em] text-[#ecd49b]">{[lightbox.category, lightbox.location].filter(Boolean).join(' · ')}</div>}
            </figcaption>
          </figure>
        </div>
      )}

      {/* Floating WhatsApp */}
      {waNumber && (
        <a href={whatsappLink(waNumber, 'Namaste, I would like to know more about your event services.')} target="_blank" rel="noreferrer"
          className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-2xl shadow-emerald-900/40 transition hover:scale-110" aria-label="WhatsApp us">
          <Icon name="whatsapp" className="h-7 w-7" />
        </a>
      )}
    </div>
  );
}
