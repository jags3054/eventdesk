'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { EVENT_TYPES, whatsappLink } from '@/lib/format';
import { videoSource } from '@/lib/video';
import { albumPhotos, eventMonth } from '@/lib/gallery';

/* ================================================================== */
/* Royal palette: oxblood, antique gold and ivory                       */
/* The signature shape is the jharokha, the pointed palace window.      */
/* ================================================================== */
const C = {
  night: '#1c060b', wine: '#2c0a13', oxblood: '#43101d', rose: '#7a2337',
  gold: '#c2a061', goldLight: '#ead39c', goldDeep: '#94702f',
  ivory: '#fbf6ec', blush: '#f3e8dc', line: '#e3d2b8', ink: '#2b1b17', muted: '#6e5a4f',
};
const display = { fontFamily: 'var(--font-display), "Cinzel", Georgia, serif' };
const serif = { fontFamily: 'var(--font-serif), "Cormorant Garamond", Georgia, serif' };
const sans = { fontFamily: 'var(--font-sans), "Jost", "Segoe UI", Arial, sans-serif' };
const OPTION = { color: C.ink, background: C.ivory };

// The jharokha (ogee arch) in a 1 x 1 box, stretched to fit any frame
const ARCH = 'M0 1V.4C0 .25.18 .2.33 .13C.42 .09.47 .05.5 0C.53 .05.58 .09.67 .13C.82 .2 1 .25 1 .4V1Z';
const ARCH_MASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'><path d='${ARCH}'/></svg>`)}")`;
const archMask = { WebkitMaskImage: ARCH_MASK, maskImage: ARCH_MASK, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' };

// Each service card shows the admin's service photo, or else a photo from an event whose category or name matches
const SERVICES = [
  { key: 'weddings', title: 'Weddings', occasion: 'Wedding', match: /wedding|marriage|shaadi|lagna|vivah/i, text: 'Floral chouri and mandap, the main stage, band, ghoda and a couple entry to remember.' },
  { key: 'haldi', title: 'Haldi', occasion: 'Haldi / Mehendi', match: /haldi/i, text: 'Banana-leaf backdrops, shevanti ladi and fresh-flower props in sunshine yellow.' },
  { key: 'mehendi', title: 'Mehendi', occasion: 'Haldi / Mehendi', match: /mehendi|mehndi|henna/i, text: 'Colourful seating and marigold garlands for the artists, the bride and the family.' },
  { key: 'sangeet', title: 'Sangeet', occasion: 'Sangeet', match: /sangeet|dance|dj/i, text: 'Stage, lighting, sound, dance floor and an anchor to keep the night going.' },
  { key: 'receptions', title: 'Receptions', occasion: 'Reception', match: /reception/i, text: 'Statement stages, entrance gates and lighting made for photographs.' },
  { key: 'engagements', title: 'Engagements', occasion: 'Engagement', match: /engagement|ring|sakharpuda|sagai/i, text: 'Ring ceremonies, intimate or grand, with décor and catering planned together.' },
  { key: 'birthdays', title: 'Birthdays & baby showers', occasion: 'Birthday', match: /birthday|baby|naming|barsa|shower|kids/i, text: 'Theme décor, balloon work, cake tables and menus loved by every age.' },
  { key: 'corporate', title: 'Corporate events', occasion: 'Corporate event', match: /corporate|conference|launch|office|company|seminar/i, text: 'Stage, AV, branding and hospitality for launches and annual meets.' },
];

const PROMISES = [
  ['One team', 'Décor, catering, light, sound and every vendor'],
  ['Clear pricing', 'Itemised quotations with no surprises'],
  ['A plan for each day', 'A written schedule for every function'],
  ['With you on site', 'From the first setup to the vidaai'],
];

const STEPS = [
  ['Tell us about your event', 'Share the date, guests, venue and your ideas through the form, a call or WhatsApp.'],
  ['Meet and get a quotation', 'We suggest themes and menus and send a clear, itemised quotation.'],
  ['We plan every detail', 'Vendors, décor, catering and a day-by-day schedule, run by one team.'],
  ['You celebrate', 'Our team manages everything on site so your family can enjoy every moment.'],
];

const MENU_ITEMS = ['High tea and welcome drinks', 'Live dosa and chaat counters', 'Maharashtrian thali', 'Jain menus on request', 'Sweets and desserts', 'Paan and mocktail counters'];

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
    menu: <path d="M4 8h16M4 16h16" />,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    right: <path d="M9 5l7 7-7 7" />,
    left: <path d="M15 5l-7 7 7 7" />,
    pin: <><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
    images: <><rect x="3" y="5" width="15" height="13" rx="2" /><path d="M7 21h12a2 2 0 002-2V8" /><circle cx="8" cy="9.5" r="1.5" /><path d="M3 15l4-4 4 4 2-2 5 5" /></>,
    calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  }[name];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{p}</svg>;
}

// Image with a wine-and-gold fallback if it cannot load
function Photo({ src, alt = '', className = '', imgClass = '' }) {
  const [failed, setFailed] = useState(!src);
  return (
    <div className={`overflow-hidden ${className}`} style={{ background: `radial-gradient(circle at 30% 25%, ${C.gold}66, transparent 55%), linear-gradient(150deg, ${C.rose}, ${C.wine})` }}>
      {!failed && <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`h-full w-full object-cover ${imgClass}`} />}
    </div>
  );
}

// Adds .is-in when the element scrolls into view (used for gentle reveals)
function useInView() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { el.classList.add('is-in'); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }) {
  const ref = useInView();
  return <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</Tag>;
}

// A photo inside the palace-window arch, with a fine gold outline.
// Without a photo it shows a carved-screen pattern and an emblem (a letter or the logo).
function Arch({ src, alt, className = '', imgClass = '', outline = true, draw = false, unveil = true, emblem = null, children }) {
  // The outer frame is watched (an element hidden by clip-path never counts as "on screen"); the inner one animates
  const ref = useInView();
  return (
    <div ref={ref} className={`unveil-host relative ${className}`}>
      <div className={`absolute inset-0 ${unveil ? 'unveil' : ''}`}>
      <div className="absolute inset-0" style={archMask}>
        <Photo src={src} alt={alt} className="h-full w-full" imgClass={imgClass} />
        {!src && emblem && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="jaali-solid absolute inset-0" aria-hidden="true" />
            <div className="absolute inset-[9%] top-[14%] opacity-60" aria-hidden="true">
              <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="h-full w-full"><path d={ARCH} fill="none" stroke={C.gold} strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>
            </div>
            <div className="relative flex w-full items-center justify-center pt-[12%]">{emblem}</div>
          </div>
        )}
        {children}
      </div>
      {outline && (
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className={`pointer-events-none absolute -inset-[7px] h-[calc(100%+14px)] w-[calc(100%+14px)] overflow-visible ${draw ? 'arch-draw' : ''}`} aria-hidden="true">
          <path d={ARCH} fill="none" stroke={C.gold} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      </div>
    </div>
  );
}

// Thin gold rule with a tiny arch in the middle
function Ornament({ light, className = '' }) {
  return (
    <div className={`flex items-center gap-3 ${light ? 'text-[#ead39c]' : 'text-[#c2a061]'} ${className}`} aria-hidden="true">
      <span className="h-px w-10 bg-current opacity-60" />
      <span className="h-2 w-2 rotate-45 bg-current" />
      <span className="h-px w-10 bg-current opacity-60" />
    </div>
  );
}

function Heading({ title, intro, light, center }) {
  return (
    <Reveal className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <h2 className={`text-[34px] font-light leading-[1.08] sm:text-5xl lg:text-[56px] ${light ? 'text-[#fbf6ec]' : 'text-[#2b1b17]'}`} style={serif}>{title}</h2>
      <Ornament light={light} className={`mt-5 ${center ? 'justify-center' : ''}`} />
      {intro && <p className={`mt-5 text-[16px] leading-relaxed sm:text-[17px] ${light ? 'text-[#f3e8dc]/75' : 'text-[#6e5a4f]'}`}>{intro}</p>}
    </Reveal>
  );
}

/* ================================================================== */
/* Hero effects                                                        */
/* ================================================================== */
// A fine gold mandala that turns slowly behind the palace window
function Mandala({ className = '' }) {
  const petals = Array.from({ length: 24 }, (_, i) => i * 15);
  const inner = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const dots = Array.from({ length: 48 }, (_, i) => i * 7.5);
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true" fill="none" stroke="#c2a061">
      <g className="spin-slow" style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
        <circle r="96" strokeWidth=".35" opacity=".55" />
        <circle r="92" strokeWidth=".25" opacity=".4" strokeDasharray="1 2.2" />
        {dots.map((a) => <circle key={a} r=".7" cx={Math.cos((a * Math.PI) / 180) * 88} cy={Math.sin((a * Math.PI) / 180) * 88} fill="#ead39c" stroke="none" opacity=".55" />)}
        {petals.map((a) => <path key={a} d="M0 -84 C 7 -72 7 -60 0 -50 C -7 -60 -7 -72 0 -84 Z" strokeWidth=".4" opacity=".6" transform={`rotate(${a})`} />)}
      </g>
      <g className="spin-slow-rev" style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
        <circle r="46" strokeWidth=".3" opacity=".45" />
        {inner.map((a) => <path key={a} d="M0 -46 Q 9 -34 0 -22 Q -9 -34 0 -46 Z" strokeWidth=".35" opacity=".5" transform={`rotate(${a})`} />)}
        <circle r="20" strokeWidth=".3" opacity=".45" strokeDasharray="1.5 1.5" />
      </g>
    </svg>
  );
}

// Marigold petals drifting down and gold dust rising, spread across the hero
const PETALS = [
  [6, 14, 0, '#e9a23b', 11], [15, 18, 6, '#c2a061', 9], [24, 16, 2.5, '#d9772b', 12], [33, 21, 9, '#ead39c', 8], [42, 15, 4, '#e9a23b', 10],
  [51, 19, 11, '#b8394e', 9], [60, 17, 1.5, '#ead39c', 11], [69, 22, 7.5, '#e9a23b', 8], [78, 16, 3.5, '#d9772b', 12], [87, 20, 10, '#c2a061', 9],
  [94, 18, 5.5, '#e9a23b', 10], [11, 23, 13, '#ead39c', 8], [47, 24, 14, '#d9772b', 9], [73, 19, 15.5, '#b8394e', 10],
];
const DUST = Array.from({ length: 22 }, (_, i) => [((i * 37) % 97) + 1.5, 7 + (i % 5) * 1.6, (i * 0.83) % 9, 1.5 + (i % 3)]);

function HeroParticles() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {PETALS.map(([x, dur, delay, color, size], i) => (
        <span key={`p${i}`} className={`petal absolute top-0 ${i > 8 ? 'hidden sm:block' : ''}`}
          style={{ left: `${x}%`, width: size, height: size * 1.5, background: color, animationDuration: `${dur}s`, animationDelay: `${delay}s`, '--sway': `${i % 2 ? 60 : -60}px` }} />
      ))}
      {DUST.map(([x, dur, delay, size], i) => (
        <span key={`d${i}`} className={`dust absolute bottom-0 rounded-full ${i > 12 ? 'hidden sm:block' : ''}`}
          style={{ left: `${x}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `${delay}s` }} />
      ))}
    </div>
  );
}

// Headline appears word by word
function WordRise({ text, start = 0.55, step = 0.09 }) {
  return String(text).split(' ').map((w, i, all) => (
    <span key={i} className="hero-word inline-block" style={{ animationDelay: `${start + i * step}s` }}>
      {w}{i < all.length - 1 ? '\u00a0' : ''}
    </span>
  ));
}

/* ================================================================== */
/* Event photos                                                        */
/* ================================================================== */
// Hero: the admin's photos fade one into the next inside the arch
function HeroSlides({ pics }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (pics.length < 2) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % pics.length), 5200);
    return () => clearInterval(t);
  }, [pics.length]);
  return (
    <div className="hero-photo absolute inset-0">
      {pics.map((p, j) => (
        <img key={p} src={p} alt="" aria-hidden={j !== i} loading={j === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ease-out ${j === i ? 'kenburns opacity-100' : 'opacity-0'}`} />
      ))}
      <span className="absolute inset-0 bg-gradient-to-t from-[#1c060b]/45 via-transparent to-transparent" />
      {pics.length > 1 && (
        <div className="absolute inset-x-0 bottom-9 flex justify-center gap-1.5" aria-hidden="true">
          {pics.map((p, j) => <span key={p} className={`h-1 rounded-full transition-all duration-500 ${j === i ? 'w-6 bg-[#ead39c]' : 'w-1.5 bg-[#ead39c]/45'}`} />)}
        </div>
      )}
    </div>
  );
}

// Category, place and month of an event
function EventMeta({ ev, className = '', light }) {
  const bits = [
    ev.category && ['', ev.category],
    ev.location && ['pin', ev.location],
    eventMonth(ev.event_date) && ['calendar', eventMonth(ev.event_date)],
  ].filter(Boolean);
  if (!bits.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] ${className}`}>
      {bits.map(([icon, text]) => (
        icon ? (
          <span key={text} className="inline-flex items-center gap-1.5"><Icon name={icon} className={`h-4 w-4 ${light ? 'text-[#ead39c]' : 'text-[#c2a061]'}`} />{text}</span>
        ) : (
          <span key={text} className={`rounded-full px-3 py-1 text-[13px] ${light ? 'bg-[#ead39c]/15 text-[#ead39c]' : 'bg-[#2c0a13] text-[#ead39c]'}`}>{text}</span>
        )
      ))}
    </div>
  );
}

// An event in the gallery: its cover photo, and the second photo on hover
function EventCard({ ev, onOpen }) {
  const n = ev.pics.length;
  return (
    <button type="button" onClick={onOpen} className="group relative block w-full overflow-hidden rounded-[26px] text-left shadow-[0_26px_50px_-30px_rgba(44,10,19,0.7)] ring-1 ring-[#c2a061]/25" aria-label={`Open photos of ${ev.title}`}>
      <div className="relative aspect-[5/4] sm:aspect-[4/5]">
        <Photo src={ev.pics[0]} alt={ev.title} className="absolute inset-0" imgClass="transition duration-[1.4s] ease-out group-hover:scale-[1.05]" />
        {ev.pics[1] && <Photo src={ev.pics[1]} alt="" className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100" imgClass="scale-[1.05]" />}
        <span className="absolute inset-0 bg-gradient-to-t from-[#1c060b]/90 via-[#1c060b]/10 to-transparent" />
        <span className="absolute inset-3 rounded-[20px] border border-[#ead39c]/0 transition duration-500 group-hover:border-[#ead39c]/45" />
        <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[13px] text-white backdrop-blur">
          <Icon name="images" className="h-4 w-4" />{n}
        </span>
        <span className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          {ev.category && <span className="text-[15px] italic text-[#ead39c]" style={serif}>{ev.category}</span>}
          <span className="mt-0.5 block text-[25px] leading-tight text-white sm:text-[27px]" style={serif}>{ev.title}</span>
          {(ev.location || ev.event_date) && (
            <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13.5px] text-[#f3e8dc]/80">
              {ev.location && <span className="inline-flex items-center gap-1"><Icon name="pin" className="h-3.5 w-3.5" />{ev.location}</span>}
              {eventMonth(ev.event_date) && <span className="inline-flex items-center gap-1"><Icon name="calendar" className="h-3.5 w-3.5" />{eventMonth(ev.event_date)}</span>}
            </span>
          )}
          <span className="mt-3 inline-flex items-center gap-1 text-[14px] text-[#ead39c] transition-all duration-300 group-hover:gap-2">View {n} photo{n === 1 ? '' : 's'}<Icon name="right" className="h-3.5 w-3.5" /></span>
        </span>
      </div>
    </button>
  );
}

// Full-screen album: swipe or use the arrows, thumbnails underneath
function AlbumViewer({ ev, start = 0, onClose }) {
  const n = ev.pics.length;
  const [i, setI] = useState(Math.min(start, n - 1));
  const go = (d) => setI((x) => (x + d + n) % n);
  const thumbs = useRef(null);
  const touch = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    const el = thumbs.current?.children[i];
    if (el && thumbs.current) thumbs.current.scrollTo({ left: el.offsetLeft - thumbs.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [i]);
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1);
    touch.current = null;
  };
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#140408]/[0.97] backdrop-blur" role="dialog" aria-modal="true" aria-label={`${ev.title} photos`}>
      <div className="flex items-start justify-between gap-3 px-4 pt-3 sm:px-6">
        <div className="min-w-0 pt-1">
          <div className="truncate text-[21px] font-light text-white sm:text-[24px]" style={serif}>{ev.title}</div>
          <div className="mt-0.5 truncate text-[13.5px] text-[#ead39c]/85">{[ev.location, eventMonth(ev.event_date)].filter(Boolean).join(', ') || ev.category}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="px-2 text-[14px] text-[#f3e8dc]/60">{i + 1} / {n}</span>
          <button onClick={onClose} className="flex h-12 w-12 items-center justify-center text-[#ead39c]" aria-label="Close"><Icon name="close" className="h-7 w-7" /></button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 py-3 sm:px-20" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <img key={ev.pics[i]} src={ev.pics[i]} alt={`${ev.title}, photo ${i + 1}`} className="album-img max-h-full max-w-full select-none rounded-[14px] object-contain shadow-2xl" draggable="false" />
        {n > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#ead39c]/30 bg-black/30 text-[#ead39c] sm:flex"><Icon name="left" /></button>
            <button onClick={() => go(1)} aria-label="Next photo" className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#ead39c]/30 bg-black/30 text-[#ead39c] sm:flex"><Icon name="right" /></button>
          </>
        )}
      </div>
      {ev.description && <p className="mx-auto line-clamp-2 max-w-2xl px-5 text-center text-[14.5px] leading-relaxed text-[#f3e8dc]/70">{ev.description}</p>}
      {n > 1 && (
        <div ref={thumbs} className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:justify-center">
          {ev.pics.map((p, j) => (
            <button key={p} onClick={() => setI(j)} aria-label={`Photo ${j + 1}`}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg transition ${j === i ? 'ring-2 ring-[#ead39c] ring-offset-2 ring-offset-[#140408]' : 'opacity-50 hover:opacity-90'}`}>
              <img src={p} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {n <= 1 && <div className="h-[calc(1rem+env(safe-area-inset-bottom))]" />}
    </div>
  );
}

/* ================================================================== */
/* Event videos                                                        */
/* ================================================================== */
function PlayBadge({ big }) {
  return (
    <span className={`play-pulse relative flex items-center justify-center rounded-full bg-[#fbf6ec]/95 text-[#2c0a13] shadow-xl ${big ? 'h-16 w-16' : 'h-14 w-14'}`}>
      <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>
    </span>
  );
}

function VideoCard({ v, onPlay, wide }) {
  const ref = useRef(null);
  const poster = v.poster_url || v.src.poster;
  const isFile = v.src.kind === 'file';
  // On laptops an uploaded clip plays silently while the mouse is over it
  const hover = (on) => {
    const el = ref.current;
    if (!el || !isFile || !window.matchMedia('(hover: hover)').matches) return;
    if (on) { el.muted = true; el.play().catch(() => {}); } else { el.pause(); }
  };
  return (
    <button type="button" onClick={onPlay} onMouseEnter={() => hover(true)} onMouseLeave={() => hover(false)}
      className={`group relative w-[58vw] max-w-[250px] shrink-0 snap-start overflow-hidden rounded-[22px] text-left ring-1 ring-[#ead39c]/20 ${wide ? 'lg:w-[280px] lg:max-w-none' : 'lg:w-[260px]'}`}
      aria-label={`Play video: ${v.title}`}>
      <div className="relative aspect-[9/14] bg-[#2c0a13]">
        {isFile ? (
          <video ref={ref} src={`${v.src.src}#t=0.5`} poster={poster || undefined} muted loop playsInline preload="metadata"
            className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
        ) : (
          <Photo src={poster} alt={v.title} className="absolute inset-0" imgClass="transition duration-700 group-hover:scale-[1.04]" />
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />
        <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[12px] text-[#f3e8dc] backdrop-blur">{v.src.kind === 'file' ? 'Video' : v.src.label}</span>
        <span className="absolute inset-0 flex items-center justify-center transition duration-300 group-hover:scale-105"><PlayBadge /></span>
        <span className="absolute inset-x-0 bottom-0 px-4 pb-4">
          <span className="block text-[19px] leading-tight text-white" style={serif}>{v.title}</span>
          {(v.category || v.location) && <span className="mt-1 block truncate text-[13px] text-[#ead39c]/90">{[v.category, v.location].filter(Boolean).join(', ')}</span>}
        </span>
      </div>
    </button>
  );
}

function VideoPlayer({ v, count, index, onClose, onStep }) {
  const src = v.src;
  const tall = src.vertical || src.kind === 'instagram';
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#140408]/95 backdrop-blur" onClick={onClose} role="dialog" aria-modal="true" aria-label={v.title}>
      <div className="flex items-center justify-between gap-3 px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <div className="truncate text-[20px] font-light text-white" style={serif}>{v.title}</div>
          {(v.category || v.location) && <div className="truncate text-[13px] text-[#ead39c]">{[v.category, v.location].filter(Boolean).join(', ')}</div>}
        </div>
        <button onClick={onClose} className="flex h-12 w-12 shrink-0 items-center justify-center text-[#ead39c]" aria-label="Close">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="lightbox-in flex min-h-0 flex-1 items-center justify-center px-3" onClick={(e) => e.stopPropagation()}>
        {src.kind === 'file' ? (
          <video key={src.src} src={src.src} poster={v.poster_url || undefined} controls autoPlay playsInline className="max-h-full max-w-full rounded-[14px] bg-black" />
        ) : (
          <div className={`overflow-hidden rounded-[14px] bg-black ${tall ? 'h-full max-h-[720px] w-full max-w-[400px]' : 'aspect-video w-full max-w-[1000px]'}`}>
            <iframe key={src.embed} src={src.embed} title={v.title} className="h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          </div>
        )}
      </div>
      {count > 1 ? (
        <div className="flex justify-center gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => onStep(-1)} aria-label="Previous video" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <span className="flex items-center text-[14px] text-[#f3e8dc]/60">{index + 1} / {count}</span>
          <button onClick={() => onStep(1)} aria-label="Next video" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      ) : <div className="h-[calc(1rem+env(safe-area-inset-bottom))]" />}
    </div>
  );
}

/* ================================================================== */
/* Enquiry form                                                        */
/* ================================================================== */
function EnquiryForm({ site, phoneForWa, preset }) {
  const blank = { name: '', phone: '', email: '', event_type: '', event_date: '', guests: '', venue: '', message: '', website: '' };
  const [f, setF] = useState(blank);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const today = new Date().toISOString().slice(0, 10);

  // A service card can pick the occasion for the visitor
  useEffect(() => { if (preset?.value) setF((x) => ({ ...x, event_type: preset.value })); }, [preset]);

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
      setError(error.message.includes('function') ? 'The form is not available right now. Please call or WhatsApp us.' : error.message);
      return;
    }
    setState('done');
  };

  const input = 'mt-1.5 w-full rounded-xl border border-[#e3d2b8] bg-white/70 px-4 py-3 text-[16px] text-[#2b1b17] outline-none transition placeholder:text-[#a8968a] focus:border-[#94702f] focus:bg-white focus:ring-4 focus:ring-[#c2a061]/15';
  const label = 'block text-[14px] font-medium text-[#5b4840]';

  if (state === 'done') {
    return (
      <div className="rounded-[28px] bg-[#fbf6ec] px-6 py-14 text-center shadow-2xl sm:px-10" style={sans}>
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="arch-draw mx-auto h-14 w-10 text-[#c2a061]" aria-hidden="true"><path d={ARCH} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
        <h3 className="mt-6 text-4xl font-light text-[#2b1b17]" style={serif}>Thank you, {f.name.split(' ')[0]}</h3>
        <p className="mx-auto mt-3 max-w-sm text-[16px] text-[#6e5a4f]">We have your enquiry and will call you soon on {f.phone}.</p>
        {phoneForWa && (
          <a href={whatsappLink(phoneForWa, `Namaste, I just sent an enquiry on your website for a ${f.event_type || 'celebration'}${f.event_date ? ` on ${f.event_date}` : ''}. - ${f.name}`)}
            target="_blank" rel="noreferrer" className="mt-8 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#1f8a5b] px-7 text-[15px] font-medium text-white">
            <Icon name="whatsapp" /> Continue on WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] bg-[#fbf6ec] px-5 py-7 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.6)] sm:px-9 sm:py-10" style={sans}>
      <h3 className="text-[28px] font-light leading-tight text-[#2b1b17] sm:text-[32px]" style={serif}>Tell us about your event</h3>
      <p className="mt-1 text-[15px] text-[#6e5a4f]">We reply within a day. Fields marked * are needed.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5">
        <label className="sm:col-span-2"><span className={label}>Your name *</span><input className={input} required autoComplete="name" value={f.name} onChange={set('name')} placeholder="Full name" /></label>
        <label><span className={label}>Phone or WhatsApp *</span><input className={input} required type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" /></label>
        <label><span className={label}>Email</span><input className={input} type="email" autoComplete="email" value={f.email} onChange={set('email')} placeholder="Optional" /></label>
        <label>
          <span className={label}>Occasion</span>
          <select className={`${input} cursor-pointer ${f.event_type ? '' : 'text-[#a8968a]'}`} value={f.event_type} onChange={set('event_type')}>
            <option value="" style={OPTION}>Choose an occasion</option>
            {EVENT_TYPES.map((t) => <option key={t} style={OPTION}>{t}</option>)}
          </select>
        </label>
        <label><span className={label}>Event date</span><input className={input} type="date" min={today} value={f.event_date} onChange={set('event_date')} /></label>
        <label><span className={label}>Guests</span><input className={input} type="number" inputMode="numeric" min="1" value={f.guests} onChange={set('guests')} placeholder="Approx." /></label>
        <label><span className={label}>Venue or city</span><input className={input} value={f.venue} onChange={set('venue')} placeholder="Hall, lawn or city" /></label>
        <label className="sm:col-span-2"><span className={label}>Anything else</span><textarea className={input} rows={3} value={f.message} onChange={set('message')} placeholder="Theme, colours, services you need, budget" /></label>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden="true" />
      </div>
      {error && <div className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-[15px] text-rose-700">{error}</div>}
      <button type="submit" disabled={state === 'sending'}
        className="gold-bg mt-7 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full px-8 text-[16px] font-medium text-[#2c0a13] shadow-lg shadow-[#94702f]/25 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60">
        {state === 'sending' ? 'Sending...' : 'Request a consultation'}
      </button>
      {site?.google_form_url && (
        <p className="mt-5 text-center text-[14px] text-[#6e5a4f]">
          Prefer Google Forms? <a href={site.google_form_url} target="_blank" rel="noreferrer" className="font-medium text-[#94702f] underline underline-offset-4">Fill our Google Form</a>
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
  const tel = phones[0] ? `tel:${phones[0].replace(/[^\d+]/g, '')}` : '';
  const waNumber = s.whatsapp_number || phones[0] || '';
  const waHello = waNumber ? whatsappLink(waNumber, 'Namaste, I would like to plan an event with you.') : '';
  const logo = s.logo_url || '/elegance-logo.svg';
  const heroLine = s.site_hero_title || 'Where love meets grandeur';
  const heroSub = s.site_hero_subtitle || 'Décor, catering, light and sound for your whole celebration, planned and run by one devoted team.';
  const about = s.site_about || `${name} ${tagline} creates weddings and celebrations across ${city} and nearby. We look after décor, catering, lighting, sound, entries and every vendor, so your family can be present for every ritual.\n\nEvery celebration starts with listening. You get a clear itemised quotation, a day-by-day schedule and our team on site from the first setup to the final farewell.`;
  const testimonials = String(s.site_testimonials || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0] && x[1]);
  const instaHandle = s.instagram ? s.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '') : '';
  const fbUrl = s.facebook ? (/^https?:/.test(s.facebook) ? s.facebook : `https://www.facebook.com/search/top?q=${encodeURIComponent(s.facebook)}`) : '';

  // ---------- Everything visual comes from the admin's uploads ----------
  const events = useMemo(() => (s.gallery || []).map((g) => ({ ...g, pics: albumPhotos(g) })).filter((g) => g.pics.length), [s.gallery]);
  const allPics = useMemo(() => events.flatMap((e) => e.pics.map((src, i) => ({ src, ev: e, i }))), [events]);
  const heroPics = useMemo(() => [...new Set([s.site_hero_image_url, ...events.map((e) => e.pics[0]), ...allPics.map((p) => p.src)].filter(Boolean))].slice(0, 5), [s.site_hero_image_url, events, allPics]);
  const findEvent = (re) => events.find((e) => re.test(`${e.category || ''} ${e.title || ''}`));
  const featured = events[0];
  const aboutPics = heroPics.length > 2 ? [heroPics[1], heroPics[2]] : heroPics.length === 2 ? [heroPics[1], heroPics[0]] : heroPics;
  const cateringEv = findEvent(/cater|food|menu|feast|buffet|lunch|dinner|thali/i);
  const strip = allPics.slice(0, 16);
  const videos = (s.videos || []).map((v) => ({ ...v, src: videoSource(v.video_url) })).filter((v) => v.src);

  // Header turns solid after the top of the page; the phone action bar appears after the hero
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => { setScrolled(window.scrollY > 40); setPastHero(window.scrollY > window.innerHeight * 0.7); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Laptop: the palace window tilts gently towards the mouse, the mandala drifts the other way
  const heroRef = useRef(null);
  const onHeroMove = (e) => {
    const el = heroRef.current;
    if (!el || e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(-x * 26).toFixed(1)}px`);
    el.style.setProperty('--my', `${(-y * 18).toFixed(1)}px`);
  };
  const onHeroLeave = () => { const el = heroRef.current; if (el) ['--rx', '--ry', '--mx', '--my'].forEach((k) => el.style.setProperty(k, k.includes('r') ? '0deg' : '0px')); };

  // Service cards scroll sideways on phones
  const railRef = useRef(null);
  const [railAt, setRailAt] = useState(0);
  const onRail = () => {
    const el = railRef.current;
    if (!el) return;
    const card = el.firstElementChild?.getBoundingClientRect().width || 1;
    setRailAt(Math.min(SERVICES.length - 1, Math.round(el.scrollLeft / (card + 16))));
  };
  const nudge = (dir) => railRef.current?.scrollBy({ left: dir * railRef.current.clientWidth * 0.8, behavior: 'smooth' });

  // Choosing a service fills the occasion in the enquiry form
  const [preset, setPreset] = useState(null);
  const enquireFor = (occasion) => {
    setPreset({ value: occasion, at: Date.now() });
    document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Events gallery: filters, "show all" on phones, and the photo album viewer
  const categories = useMemo(() => ['All', ...new Set(events.map((e) => e.category).filter(Boolean))], [events]);
  const [cat, setCat] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const shownEvents = events.filter((e) => cat === 'All' || e.category === cat);
  const [album, setAlbum] = useState(null); // { ev, i }
  const openAlbum = (ev, i = 0) => setAlbum({ ev, i });
  const [player, setPlayer] = useState(-1);
  const playStep = (d) => setPlayer((i) => (i + d + videos.length) % videos.length);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setAlbum(null); setMenu(false); setPlayer(-1); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // Stop the page scrolling behind the menu, the album or the video player
  useEffect(() => {
    document.body.style.overflow = menu || album || player >= 0 ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menu, album, player]);

  const links = [['#services', 'Services'], ...(events.length ? [['#events', 'Events']] : []), ...(videos.length ? [['#videos', 'Videos']] : []), ['#about', 'About us'], ['#process', 'How we work'], ['#enquire', 'Contact']];
  const solid = scrolled || menu;

  return (
    <div className="site-motion min-h-screen overflow-x-clip antialiased" style={{ ...sans, background: C.ivory, color: C.ink }}>
      <a href="#enquire" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Skip to enquiry</a>

      {/* ============ Header ============ */}
      <header className={`fixed inset-x-0 top-0 z-50 transition-[background,box-shadow] duration-500 ${solid ? 'bg-[#1c060b]/95 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md' : 'bg-transparent'}`}>
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-20 lg:px-8">
          <a href="#top" className="flex min-w-0 items-center gap-2.5" onClick={() => setMenu(false)}>
            <img src={logo} alt="" className="h-10 w-10 shrink-0 object-contain lg:h-12 lg:w-12" />
            <span className="min-w-0 leading-none">
              <span className="gold-text block text-[20px] uppercase tracking-[0.16em] lg:text-[24px]" style={display}>{name}</span>
              <span className="mt-1 block truncate text-[11px] uppercase tracking-[0.18em] text-[#f3e8dc]/70">{tagline}</span>
            </span>
          </a>
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
            {links.filter(([h]) => h !== '#enquire' && h !== '#process').map(([h, l]) => (
              <a key={h} href={h} className="nav-link text-[15px] text-[#f3e8dc]/85 transition hover:text-white">{l}</a>
            ))}
          </nav>
          <div className="hidden shrink-0 items-center gap-4 lg:flex">
            <Link href="/login?as=staff" className="text-[14px] text-[#f3e8dc]/70 transition hover:text-white">Staff login</Link>
            <a href="#enquire" className="gold-bg inline-flex min-h-[44px] items-center rounded-full px-6 text-[15px] font-medium text-[#2c0a13] transition hover:brightness-105">Plan your event</a>
          </div>
          <button onClick={() => setMenu(!menu)} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#ead39c] lg:hidden" aria-label="Menu" aria-expanded={menu}>
            <Icon name={menu ? 'close' : 'menu'} className="h-7 w-7" />
          </button>
        </div>
      </header>

      {/* ============ Phone menu ============ */}
      {menu && (
        <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-24 lg:hidden" style={{ background: C.night }}>
          <nav className="flex-1" aria-label="Menu">
            {links.map(([h, l], i) => (
              <a key={h} href={h} onClick={() => setMenu(false)} className="menu-item flex items-center justify-between border-b border-[#ead39c]/12 py-4 text-[30px] font-light text-[#fbf6ec]" style={{ ...serif, animationDelay: `${60 + i * 55}ms` }}>
                {l}<Icon name="right" className="h-5 w-5 text-[#c2a061]" />
              </a>
            ))}
          </nav>
          <div className="menu-item mt-8 grid grid-cols-2 gap-3" style={{ animationDelay: '360ms' }}>
            {tel && <a href={tel} className="flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[#ead39c]/35 text-[15px] text-[#ead39c]"><Icon name="phone" className="h-4 w-4" />Call us</a>}
            {waHello && <a href={waHello} target="_blank" rel="noreferrer" className="flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#1f8a5b] text-[15px] text-white"><Icon name="whatsapp" className="h-4 w-4" />WhatsApp</a>}
          </div>
          <div className="menu-item mt-6 flex justify-center gap-6 text-[15px] text-[#f3e8dc]/65" style={{ animationDelay: '420ms' }}>
            <Link href="/login?as=staff" className="py-2">Staff login</Link>
            <Link href="/login?as=admin" className="py-2">Admin login</Link>
          </div>
        </div>
      )}

      {/* ============ Hero ============ */}
      <section id="top" ref={heroRef} onPointerMove={onHeroMove} onPointerLeave={onHeroLeave} className="relative overflow-hidden" style={{ background: `radial-gradient(120% 70% at 50% 0%, ${C.oxblood} 0%, ${C.wine} 55%, ${C.night} 100%)` }}>
        <div className="jaali absolute inset-0 opacity-[0.5]" aria-hidden="true" />
        <div className="rays absolute left-[-30%] top-[-30%] h-[120%] w-[160%] lg:left-[27%] lg:w-[90%]" aria-hidden="true" />
        <div className="glow absolute left-[calc(50%-210px)] top-[18%] h-[420px] w-[420px] rounded-full lg:left-[calc(72%-280px)]" aria-hidden="true" />
        <HeroParticles />
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-11 px-5 pb-12 pt-[5.5rem] sm:px-8 sm:pt-28 lg:min-h-[100svh] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-20 lg:pt-28">
          {/* The palace window, showing the admin's photos one after another */}
          <div className="relative mx-auto w-[min(62vw,290px)] sm:w-[330px] lg:order-2 lg:w-[min(100%,430px)]" style={{ perspective: '1200px' }}>
            <div className="mandala-in pointer-events-none absolute left-[-37.5%] top-[-21.6%] w-[175%]" aria-hidden="true">
              <div className="hero-parallax"><Mandala className="h-auto w-full" /></div>
            </div>
            <div className="hero-tilt relative">
              <Arch src={null} alt="" className="aspect-[3/4]" draw unveil={false} emblem={heroPics.length ? null : <img src={logo} alt="" className="w-[38%] opacity-90" />}>
                {heroPics.length > 0 && <HeroSlides pics={heroPics} />}
                <span className="arch-sheen" aria-hidden="true" />
              </Arch>
            </div>
            <div className="hero-rise absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#ead39c]/30 bg-[#1c060b]/85 px-5 py-2.5 text-[14px] text-[#ead39c] backdrop-blur" style={{ animationDelay: '1.1s' }}>
              Weddings and celebrations in {city}
            </div>
          </div>

          {/* Words */}
          <div className="text-center lg:order-1 lg:text-left">
            <h1 className="text-[42px] font-light leading-[1.02] text-[#fbf6ec] sm:text-6xl lg:text-[76px]" style={serif}>
              <WordRise text={heroLine} />
            </h1>
            <p className="hero-rise mx-auto mt-5 max-w-[34rem] text-[16px] leading-relaxed text-[#f3e8dc]/75 sm:text-[17px] lg:mx-0" style={{ animationDelay: '.8s' }}>{heroSub}</p>
            <div className="hero-rise mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ animationDelay: '.95s' }}>
              <a href="#enquire" className="gold-bg shine inline-flex min-h-[54px] items-center justify-center rounded-full px-8 text-[16px] font-medium text-[#2c0a13] shadow-[0_14px_36px_-12px_rgba(194,160,97,0.7)] transition hover:brightness-105 active:scale-[0.99]">
                Plan your celebration
              </a>
              {events.length > 0 ? (
                <a href="#events" className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full border border-[#ead39c]/40 px-7 text-[16px] text-[#ead39c] transition hover:bg-[#ead39c]/10">
                  <Icon name="images" className="h-[18px] w-[18px]" /> See our events
                </a>
              ) : tel && (
                <a href={tel} className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full border border-[#ead39c]/40 px-7 text-[16px] text-[#ead39c] transition hover:bg-[#ead39c]/10">
                  <Icon name="phone" className="h-4 w-4" /> {phones[0]}
                </a>
              )}
            </div>
          </div>
        </div>
        <a href={featured ? '#featured' : '#services'} className="hero-rise absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[12px] tracking-[0.2em] text-[#ead39c]/70 lg:flex" style={{ animationDelay: '1.6s' }} aria-label="Scroll down">
          <span className="relative h-10 w-6 rounded-full border border-[#ead39c]/45"><span className="scroll-dot absolute left-1/2 top-2 h-2 w-1 -translate-x-1/2 rounded-full bg-[#ead39c]" /></span>
        </a>
      </section>

      {/* ============ Promises ============ */}
      <section className="border-b border-[#e3d2b8] px-5 py-10 sm:px-8 lg:py-14">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4 lg:gap-10">
          {PROMISES.map(([a, b], i) => (
            <Reveal key={a} delay={i * 80} className="border-l border-[#c2a061]/60 pl-4">
              <div className="text-[21px] leading-tight text-[#2b1b17] sm:text-[24px]" style={serif}>{a}</div>
              <div className="mt-1 text-[14px] leading-snug text-[#6e5a4f] sm:text-[15px]">{b}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ============ Featured event ============ */}
      {featured && (
        <section id="featured" className="px-5 py-16 sm:px-8 sm:py-20 lg:py-28">
          <div className="mx-auto grid max-w-[1240px] items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <div className="flex items-end gap-3 sm:gap-4">
              <button type="button" onClick={() => openAlbum(featured, 0)} className="group min-w-0 flex-1" aria-label={`Open photos of ${featured.title}`}>
                <Arch src={featured.pics[0]} alt={featured.title} className="aspect-[4/5]" imgClass="transition duration-[1.4s] ease-out group-hover:scale-[1.05]" />
              </button>
              {featured.pics.length > 1 && (
                <Reveal delay={300} className="flex w-[28%] max-w-[170px] flex-col gap-3 sm:gap-4">
                  {featured.pics.slice(1, 4).map((p, k) => (
                    <button key={p} type="button" onClick={() => openAlbum(featured, k + 1)} className="group relative block overflow-hidden rounded-[18px] shadow-lg" aria-label={`Photo ${k + 2}`}>
                      <Photo src={p} alt="" className="aspect-square" imgClass="transition duration-700 group-hover:scale-110" />
                      {k === 2 && featured.pics.length > 4 && (
                        <span className="absolute inset-0 flex items-center justify-center bg-[#2c0a13]/65 text-[22px] text-[#fbf6ec]" style={serif}>+{featured.pics.length - 4}</span>
                      )}
                    </button>
                  ))}
                </Reveal>
              )}
            </div>
            <div>
              <Reveal>
                <p className="text-[17px] italic text-[#94702f]" style={serif}>Our latest celebration</p>
                <h2 className="mt-2 text-[36px] font-light leading-[1.06] text-[#2b1b17] sm:text-5xl lg:text-[58px]" style={serif}>{featured.title}</h2>
                <Ornament className="mt-5" />
                <EventMeta ev={featured} className="mt-5 text-[#5b4840]" />
                {featured.description && <p className="mt-5 max-w-xl text-[16.5px] leading-[1.8] text-[#5b4840] sm:text-[17.5px]">{featured.description}</p>}
              </Reveal>
              <Reveal className="mt-8 flex flex-wrap gap-3">
                <button type="button" onClick={() => openAlbum(featured, 0)} className="inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#2c0a13] px-6 text-[15px] text-[#ead39c] transition hover:bg-[#43101d]">
                  <Icon name="images" className="h-[18px] w-[18px]" /> View all {featured.pics.length} photo{featured.pics.length === 1 ? '' : 's'}
                </button>
                <a href="#enquire" className="inline-flex min-h-[50px] items-center rounded-full border border-[#c2a061] px-6 text-[15px] text-[#5b4840] transition hover:bg-[#f3e8dc]">Plan one like this</a>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {/* ============ Event videos ============ */}
      {videos.length > 0 && (
        <section id="videos" className="relative overflow-hidden py-16 sm:py-20 lg:py-28" style={{ background: C.night }}>
          <div className="jaali absolute inset-0 opacity-25" aria-hidden="true" />
          <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
            <Heading light center title="Watch our celebrations" intro="Moments filmed at events we have planned. Tap a video to play it with sound." />
          </div>
          <div className={`no-scrollbar relative mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:scroll-px-8 sm:px-8 ${videos.length <= 4 ? 'lg:justify-center lg:gap-6 lg:overflow-visible' : 'lg:gap-6'} ${videos.length <= 2 ? 'sm:justify-center' : ''}`}>
            {videos.map((v, i) => <VideoCard key={v.id || v.video_url} v={v} onPlay={() => setPlayer(i)} wide={videos.length <= 4} />)}
          </div>
        </section>
      )}

      {/* ============ Events gallery ============ */}
      {events.length > 0 && (
        <section id="events" className="px-5 py-16 sm:px-8 sm:py-20 lg:py-28" style={{ background: C.blush }}>
          <div className="mx-auto max-w-[1240px]">
            <Heading center title="Our celebrations" intro="Real events we have planned. Open any event to see all its photos." />
            {categories.length > 2 && (
              <div className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0" role="tablist">
                {categories.map((c) => (
                  <button key={c} role="tab" aria-selected={cat === c} onClick={() => { setCat(c); setShowAll(false); }}
                    className={`min-h-[42px] shrink-0 rounded-full px-5 text-[15px] transition ${cat === c ? 'bg-[#2c0a13] text-[#ead39c]' : 'border border-[#c2a061]/50 text-[#5b4840] hover:bg-[#fbf6ec]'}`}>
                    {c}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:justify-center lg:gap-7">
              {shownEvents.map((ev, i) => (
                <Reveal key={ev.id || ev.title + i} delay={(i % 3) * 90} className={`lg:w-[calc((100%-3.5rem)/3)] ${!showAll && i >= 4 ? 'hidden sm:block' : ''}`}>
                  <EventCard ev={ev} onOpen={() => openAlbum(ev, 0)} />
                </Reveal>
              ))}
            </div>
            {!showAll && shownEvents.length > 4 && (
              <div className="mt-8 text-center sm:hidden">
                <button onClick={() => setShowAll(true)} className="min-h-[48px] rounded-full border border-[#c2a061] px-7 text-[15px] text-[#5b4840]">Show all {shownEvents.length} events</button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ============ Services ============ */}
      <section id="services" className="relative overflow-hidden py-16 sm:py-20 lg:py-28" style={{ background: C.wine }}>
        <div className="jaali absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1240px] px-5 sm:px-8">
          <div className="flex items-end justify-between gap-6">
            <Heading light title="What we celebrate" intro="Tap a celebration to start your enquiry with it already chosen." />
            <div className="hidden shrink-0 gap-2 sm:flex lg:hidden">
              <button onClick={() => nudge(-1)} aria-label="Previous" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]"><Icon name="left" /></button>
              <button onClick={() => nudge(1)} aria-label="Next" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]"><Icon name="right" /></button>
            </div>
          </div>
        </div>
        <div ref={railRef} onScroll={onRail}
          className="no-scrollbar relative mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 pt-3 sm:scroll-px-8 sm:px-8 lg:mx-auto lg:grid lg:max-w-[1240px] lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12 lg:overflow-visible">
          {SERVICES.map((sv) => {
            // The admin's photo for this service first, then a matching event's cover
            const pic = s.site_service_photos?.[sv.key] || findEvent(sv.match)?.pics[0];
            return (
              <button key={sv.title} type="button" onClick={() => enquireFor(sv.occasion)}
                className="group flex w-[64vw] max-w-[260px] shrink-0 snap-start flex-col self-start text-left sm:w-[240px] lg:w-auto lg:max-w-none">
                <Arch src={pic} alt={sv.title} className="aspect-[3/4] w-full" imgClass="transition duration-[1.2s] ease-out group-hover:scale-[1.06]"
                  emblem={<span className="gold-text text-[64px] leading-none" style={display}>{sv.title[0]}</span>} />
                <div className="mt-5 text-[23px] leading-tight text-[#fbf6ec]" style={serif}>{sv.title}</div>
                <p className="mt-1.5 text-[14.5px] leading-snug text-[#f3e8dc]/65">{sv.text}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[14px] text-[#ead39c] underline-offset-4 group-hover:underline">Enquire for this<Icon name="right" className="h-3.5 w-3.5" /></span>
              </button>
            );
          })}
        </div>
        <div className="mt-6 flex justify-center gap-1.5 lg:hidden" aria-hidden="true">
          {SERVICES.map((sv, i) => <span key={sv.title} className={`h-1.5 rounded-full transition-all duration-300 ${railAt === i ? 'w-6 bg-[#ead39c]' : 'w-1.5 bg-[#ead39c]/30'}`} />)}
        </div>
      </section>

      {/* ============ About ============ */}
      <section id="about" className="px-5 py-16 sm:px-8 sm:py-20 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="relative mx-auto w-full max-w-[460px] pb-6 pr-6 sm:pb-10 sm:pr-10">
            <Arch src={aboutPics[0]} alt={`${name} at work`} className="aspect-[4/5]" emblem={<img src={logo} alt="" className="w-[34%] opacity-90" />} />
            {aboutPics[1] && aboutPics[1] !== aboutPics[0] && (
              <Reveal delay={450} className="absolute bottom-0 right-0 w-[42%]"><Photo src={aboutPics[1]} alt="" className="aspect-square rounded-full border-[5px] border-[#fbf6ec] shadow-xl" /></Reveal>
            )}
          </div>
          <div>
            <Heading title="Every ritual, cared for" />
            <Reveal className="mt-6 space-y-4 text-[16.5px] leading-[1.8] text-[#5b4840] sm:text-[17.5px]">
              {about.split('\n').filter((x) => x.trim()).map((para, i) => <p key={i}>{para}</p>)}
            </Reveal>
            <Reveal className="mt-8 flex flex-wrap gap-3">
              <a href="#enquire" className="inline-flex min-h-[48px] items-center rounded-full bg-[#2c0a13] px-6 text-[15px] text-[#ead39c] transition hover:bg-[#43101d]">Talk to us</a>
              {instaHandle && <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#c2a061] px-6 text-[15px] text-[#5b4840] transition hover:bg-[#f3e8dc]"><Icon name="insta" className="h-4 w-4" />See our Instagram</a>}
            </Reveal>
          </div>
        </div>
      </section>

      {/* ============ Catering ============ */}
      <section className="px-5 py-16 sm:px-8 sm:py-20 lg:py-28" style={{ background: C.blush }}>
        <div className="mx-auto grid max-w-[1240px] items-center gap-10 lg:grid-cols-2 lg:gap-20">
          <div className={cateringEv ? 'lg:order-2' : 'grid items-center gap-8 lg:col-span-2 lg:grid-cols-2 lg:gap-20'}>
            <div>
              <Heading title="Menus your guests will talk about" intro="Welcome drinks to the last sweet, planned with the décor so the whole day feels like one celebration." />
              {cateringEv && (
                <button type="button" onClick={() => openAlbum(cateringEv, 0)} className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-[15px] text-[#94702f] underline-offset-4 hover:underline">
                  <Icon name="images" className="h-4 w-4" /> See the food at {cateringEv.title}
                </button>
              )}
            </div>
            <ul className={`grid gap-x-6 sm:grid-cols-2 ${cateringEv ? 'mt-6' : ''}`}>
              {MENU_ITEMS.map((x) => (
                <li key={x} className="flex items-center gap-3 border-b border-[#e3d2b8] py-3 text-[16px] text-[#3d2b24]">
                  <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#c2a061]" aria-hidden="true" />{x}
                </li>
              ))}
            </ul>
          </div>
          {cateringEv && (
            <div className="grid grid-cols-5 gap-3 sm:gap-4 lg:order-1">
              <button type="button" onClick={() => openAlbum(cateringEv, 0)} className={cateringEv.pics.length > 1 ? 'col-span-3' : 'col-span-5'} aria-label={`Open photos of ${cateringEv.title}`}>
                <Arch src={cateringEv.pics[0]} alt={cateringEv.title} className="aspect-[3/4.2]" />
              </button>
              {cateringEv.pics.length > 1 && (
                <Reveal delay={250} className="col-span-2 flex flex-col justify-end gap-3 sm:gap-4">
                  <Photo src={cateringEv.pics[1]} alt="" className="aspect-square rounded-full shadow-lg" />
                  {cateringEv.pics[2] && <Photo src={cateringEv.pics[2]} alt="" className="aspect-[3/4] rounded-[22px] shadow-lg" />}
                </Reveal>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ============ Photo strip ============ */}
      {strip.length >= 6 && (
        <section className="relative overflow-hidden py-14 sm:py-20" style={{ background: C.night }} aria-label="More moments">
          <div className="px-5 text-center">
            <h2 className="text-[32px] font-light leading-tight text-[#fbf6ec] sm:text-[44px]" style={serif}>More moments from our events</h2>
            {instaHandle && (
              <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-[15px] text-[#ead39c] underline-offset-4 hover:underline">
                <Icon name="insta" className="h-4 w-4" /> Follow @{instaHandle}
              </a>
            )}
          </div>
          <div className="strip mt-10 flex w-max" style={{ '--dur': `${Math.max(40, strip.length * 5)}s` }}>
            {[...strip, ...strip].map((p, k) => (
              <button key={k} type="button" onClick={() => openAlbum(p.ev, p.i)} tabIndex={k >= strip.length ? -1 : 0} aria-hidden={k >= strip.length}
                aria-label={`${p.ev.title}, photo ${p.i + 1}`} className="w-[150px] shrink-0 pr-4 sm:w-[210px] sm:pr-6">
                <Arch src={p.src} alt="" className="aspect-[3/4]" unveil={false} />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ============ How we work ============ */}
      <section id="process" className="px-5 py-16 sm:px-8 sm:py-20 lg:py-28">
        <div className="mx-auto max-w-[1240px]">
          <Heading center title="How we work" intro="Four simple steps from your first call to the last guest leaving." />
          <ol className="relative mx-auto mt-12 max-w-xl lg:mt-16 lg:grid lg:max-w-none lg:grid-cols-4 lg:gap-8">
            <span className="absolute bottom-6 left-[21px] top-6 w-px bg-gradient-to-b from-[#c2a061] to-[#c2a061]/10 lg:bottom-auto lg:left-6 lg:right-6 lg:top-[22px] lg:h-px lg:w-auto lg:bg-gradient-to-r" aria-hidden="true" />
            {STEPS.map(([t, d], i) => (
              <Reveal as="li" key={t} delay={i * 100} className="relative flex gap-5 pb-9 last:pb-0 lg:block lg:pb-0">
                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#c2a061] bg-[#fbf6ec] text-[18px] text-[#94702f]" style={display}>{i + 1}</span>
                <div className="pt-1.5 lg:pt-6">
                  <h3 className="text-[23px] leading-tight text-[#2b1b17] sm:text-[25px]" style={serif}>{t}</h3>
                  <p className="mt-1.5 text-[15.5px] leading-relaxed text-[#6e5a4f]">{d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ============ Testimonials (only real ones added by the admin) ============ */}
      {testimonials.length > 0 && (
        <section className="py-16 sm:py-20 lg:py-28" style={{ background: C.blush }}>
          <div className="px-5 sm:px-8"><Heading center title="Words from our families" /></div>
          <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:px-8 lg:mx-auto lg:grid lg:max-w-[1240px] lg:grid-cols-3 lg:gap-6 lg:overflow-visible">
            {testimonials.map(([who, words]) => (
              <figure key={who + words} className="w-[82vw] max-w-[360px] shrink-0 snap-start rounded-[24px] border border-[#e3d2b8] bg-[#fbf6ec] p-7 lg:w-auto lg:max-w-none">
                <div className="text-[54px] leading-[0.6] text-[#c2a061]" style={serif} aria-hidden="true">&ldquo;</div>
                <blockquote className="mt-3 text-[19px] italic leading-relaxed text-[#3d2b24]" style={serif}>{words}</blockquote>
                <figcaption className="mt-5 text-[15px] font-medium text-[#94702f]">{who}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ============ Enquiry ============ */}
      <section id="enquire" className="relative overflow-hidden px-4 py-16 sm:px-8 sm:py-20 lg:py-28" style={{ background: `linear-gradient(180deg, ${C.wine}, ${C.night})` }}>
        <div className="jaali absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
          <div className="px-1 lg:pt-6">
            <Heading light title="Let's plan your celebration" intro="Share a few details and we will call you to talk about your event, your ideas and your budget. There is no obligation." />
            <div className="mt-8 grid gap-3">
              {phones.map((p) => (
                <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="flex min-h-[52px] items-center gap-4 text-[#fbf6ec]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]"><Icon name="phone" className="h-[18px] w-[18px]" /></span>
                  <span className="text-[22px] font-light tracking-wide" style={serif}>{p}</span>
                </a>
              ))}
              {waHello && (
                <a href={waHello} target="_blank" rel="noreferrer" className="flex min-h-[52px] items-center gap-4 text-[#fbf6ec]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1f8a5b] text-white"><Icon name="whatsapp" className="h-[18px] w-[18px]" /></span>
                  <span className="text-[20px] font-light" style={serif}>Chat on WhatsApp</span>
                </a>
              )}
              {s.email && (
                <a href={`mailto:${s.email}`} className="flex min-h-[52px] items-center gap-4 text-[#fbf6ec]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#ead39c]/30 text-[#ead39c]"><Icon name="mail" className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 break-all text-[18px] font-light" style={serif}>{s.email}</span>
                </a>
              )}
            </div>
          </div>
          <Reveal><EnquiryForm site={s} phoneForWa={waNumber} preset={preset} /></Reveal>
        </div>
      </section>

      {/* ============ Footer ============ */}
      <footer id="contact" className="px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-14 text-[#f3e8dc]/70 sm:px-8 lg:pb-10" style={{ background: '#140408' }}>
        <div className="mx-auto max-w-[1240px]">
          <div className="flex flex-col gap-10 border-b border-[#ead39c]/12 pb-10 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-sm">
              <div className="flex items-center gap-3">
                <img src={logo} alt="" className="h-12 w-12 object-contain" />
                <div className="leading-none">
                  <div className="gold-text text-[24px] uppercase tracking-[0.16em]" style={display}>{name}</div>
                  <div className="mt-1.5 text-[11px] uppercase tracking-[0.18em] text-[#f3e8dc]/60">{tagline}</div>
                </div>
              </div>
              <p className="mt-5 text-[15px] leading-relaxed">Weddings and celebrations planned and run with care in {city} and nearby.</p>
              <div className="mt-5 flex gap-2">
                {instaHandle && <a href={`https://instagram.com/${instaHandle}`} target="_blank" rel="noreferrer" aria-label="Instagram" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ead39c]/25 text-[#ead39c] transition hover:bg-[#ead39c] hover:text-[#2c0a13]"><Icon name="insta" /></a>}
                {fbUrl && <a href={fbUrl} target="_blank" rel="noreferrer" aria-label="Facebook" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ead39c]/25 text-[#ead39c] transition hover:bg-[#ead39c] hover:text-[#2c0a13]"><Icon name="fb" /></a>}
                {waHello && <a href={waHello} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ead39c]/25 text-[#ead39c] transition hover:bg-[#ead39c] hover:text-[#2c0a13]"><Icon name="whatsapp" /></a>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8 text-[15px] sm:grid-cols-3 lg:gap-16">
              <div>
                <div className="mb-3 text-[15px] text-[#ead39c]" style={serif}>Visit</div>
                <p className="whitespace-pre-line leading-relaxed">{s.address || `${city}, Maharashtra`}</p>
              </div>
              <div>
                <div className="mb-3 text-[15px] text-[#ead39c]" style={serif}>Explore</div>
                <ul>
                  {links.map(([h, l]) => <li key={h}><a href={h} className="inline-block py-1.5 hover:text-white">{l}</a></li>)}
                </ul>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="mb-3 text-[15px] text-[#ead39c]" style={serif}>Team</div>
                <ul className="flex gap-6 sm:block">
                  <li><Link href="/login?as=staff" className="inline-block py-1.5 hover:text-white">Staff login</Link></li>
                  <li><Link href="/login?as=admin" className="inline-block py-1.5 hover:text-white">Admin login</Link></li>
                </ul>
              </div>
            </div>
          </div>
          {s.map_url && <iframe src={s.map_url} title="Map" className="mt-10 h-64 w-full rounded-[20px] border-0 opacity-85" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
          <div className="flex flex-col gap-1 py-6 text-[13px] text-[#f3e8dc]/45 sm:flex-row sm:justify-between">
            <span>© {new Date().getFullYear()} {name} {tagline}</span>
            <span>Desined by Capware Systems,{city}</span>
          </div>
        </div>
      </footer>

      {/* ============ Phone action bar ============ */}
      <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-[#ead39c]/15 bg-[#1c060b]/95 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md transition-transform duration-500 lg:hidden ${pastHero && !menu ? 'translate-y-0' : 'translate-y-full'}`}>
        <div className="mx-auto grid max-w-md grid-cols-[1fr_1fr_1.4fr] gap-2">
          {tel ? <a href={tel} className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-[#ead39c]/35 text-[15px] text-[#ead39c]"><Icon name="phone" className="h-4 w-4" />Call</a> : <span />}
          {waHello ? <a href={waHello} target="_blank" rel="noreferrer" className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-[#1f8a5b] text-[15px] text-white"><Icon name="whatsapp" className="h-4 w-4" />WhatsApp</a> : <span />}
          <a href="#enquire" className="gold-bg flex min-h-[46px] items-center justify-center rounded-full text-[15px] font-medium text-[#2c0a13]">Enquire</a>
        </div>
      </div>

      {/* Laptop: floating WhatsApp */}
      {waHello && (
        <a href={waHello} target="_blank" rel="noreferrer" aria-label="WhatsApp us"
          className="fixed bottom-6 right-6 z-30 hidden h-14 w-14 items-center justify-center rounded-full bg-[#1f8a5b] text-white shadow-2xl transition hover:scale-105 lg:flex">
          <Icon name="whatsapp" className="h-7 w-7" />
        </a>
      )}

      {/* ============ Video player ============ */}
      {player >= 0 && videos[player] && <VideoPlayer v={videos[player]} count={videos.length} index={player} onClose={() => setPlayer(-1)} onStep={playStep} />}

      {/* ============ Photo album ============ */}
      {album && <AlbumViewer ev={album.ev} start={album.i} onClose={() => setAlbum(null)} />}
    </div>
  );
}
