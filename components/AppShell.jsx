'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button, ErrorBox, Field, Input, Spinner } from './ui';

const AuthContext = createContext({ session: null, member: null, isAdmin: false });
export const useAuth = () => useContext(AuthContext);

const I = {
  home: 'M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10',
  users: 'M17 20h5v-2a4 4 0 00-5-3.9M9 20H2v-2a4 4 0 015-3.9m5-4.1a4 4 0 100-8 4 4 0 000 8zm6 2a3 3 0 100-6 3 3 0 000 6z',
  doc: 'M9 12h6m-6 4h6M7 3h7l5 5v13H7a2 2 0 01-2-2V5a2 2 0 012-2z',
  phone: 'M3 5a2 2 0 012-2h3l2 5-2.5 1.5a11 11 0 005 5L14 12l5 2v3a2 2 0 01-2 2A16 16 0 013 5z',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  cal: 'M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z',
  card: 'M3 10h18M7 15h2m-4 5h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  tag: 'M7 7h.01M7 3h5l9 9-7 7-9-9V5a2 2 0 012-2z',
  team: 'M12 4.35a4 4 0 110 5.3M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.2M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14.5 3h-5l-.4 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2l.4 2.6h5l.4-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  plus: 'M12 5v14M5 12h14',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.5 3.5-5.5 3.5-9S14.5 5.5 12 3m0 18c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3M3.5 9h17M3.5 15h17',
  menu: 'M4 6h16M4 12h16M4 18h16',
};

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: I.home },
  { href: '/leads', label: 'Enquiries', icon: I.users },
  { href: '/quotations', label: 'Quotations', icon: I.doc },
  { href: '/followups', label: 'Follow-ups', icon: I.phone },
  { href: '/tasks', label: 'Tasks', icon: I.check },
  { href: '/calendar', label: 'Calendar', icon: I.cal },
  { href: '/payments', label: 'Payments', icon: I.card, admin: true },
  { href: '/activity', label: 'Team activity', icon: I.pulse, admin: true },
  { href: '/vendors', label: 'Vendors', icon: I.box },
  { href: '/services', label: 'Price list', icon: I.tag, admin: true },
  { href: '/team', label: 'Team', icon: I.team, admin: true },
  { href: '/website', label: 'Website', icon: I.globe, admin: true },
  { href: '/settings', label: 'Settings', icon: I.gear, admin: true },
];

const ADMIN_ROUTES = [...NAV.filter((n) => n.admin).map((n) => n.href), '/receipts'];

function Icon({ d }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0">
      <path d={d} />
    </svg>
  );
}

function isActive(pathname, href) {
  return pathname === href || pathname.startsWith(href + '/');
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [member, setMember] = useState(undefined); // undefined = loading, null = no business yet
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [memberError, setMemberError] = useState('');

  // The company website (/), login and customer share links work without signing in
  const isPublic = pathname === '/' || pathname.startsWith('/login') || pathname.startsWith('/share');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const loadMember = useCallback(async () => {
    if (!userId) { setMember(undefined); return; }
    const { data, error } = await supabase.from('members').select('*, businesses(name)').eq('user_id', userId).maybeSingle();
    if (error) setMemberError(error.message);
    setMember(data || null);
  }, [userId]);

  useEffect(() => { loadMember(); }, [loadMember]);

  useEffect(() => {
    if (!loading && !session && !isPublic) router.replace('/login');
  }, [loading, session, isPublic, router]);

  useEffect(() => setMenuOpen(false), [pathname]);

  const isAdmin = member?.role === 'admin' && member?.active;
  const ctx = { session, member, isAdmin, refreshMember: loadMember };

  if (isPublic) return <AuthContext.Provider value={ctx}>{children}</AuthContext.Provider>;
  if (loading || !session || member === undefined) {
    return memberError ? <div className="p-6"><ErrorBox error={memberError} /></div> : <Spinner />;
  }

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  if (member === null) return <Onboarding session={session} onDone={loadMember} onSignOut={signOut} />;
  if (!member.active) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-slate-700">Your login has been turned off. Please contact your admin.</p>
        <Button variant="secondary" onClick={signOut}>Sign out</Button>
      </div>
    );
  }

  const nav = NAV.filter((n) => isAdmin || !n.admin);
  const mobileNav = isAdmin ? ['/dashboard', '/leads', '/followups', '/calendar'] : ['/dashboard', '/leads', '/tasks', '/followups'];
  const blocked = !isAdmin && ADMIN_ROUTES.some((r) => pathname.startsWith(r));
  const businessName = member.businesses?.name || 'EventDesk';

  return (
    <AuthContext.Provider value={ctx}>
      <div className="min-h-screen bg-slate-50 print:bg-white">
        <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex print:hidden">
          <div className="flex items-center gap-2 px-5 py-5">
            <img src="/icon.svg" alt="" className="h-8 w-8" />
            <div className="min-w-0">
              <div className="truncate font-bold text-slate-900">{businessName}</div>
              <div className="text-xs text-slate-500">EventDesk</div>
            </div>
          </div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(pathname, n.href) ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon d={n.icon} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-slate-100 p-4 text-xs text-slate-500">
            <div className="truncate font-medium text-slate-700">{member.name || session.user.email}</div>
            <div>{isAdmin ? 'Admin' : 'Employee'} · <Link href="/account" className="hover:underline">My account</Link> · <a href="/" target="_blank" rel="noreferrer" className="hover:underline">View website</a></div>
            <button onClick={signOut} className="mt-1 font-medium text-brand-700 hover:underline">Sign out</button>
          </div>
        </aside>

        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white h-[65px] px-4 lg:hidden print:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/icon.svg" alt="" className="h-7 w-7" />
            <span className="truncate font-bold text-slate-900">{businessName}</span>
          </div>
          <button onClick={() => setMenuOpen(!menuOpen)} className="-mr-1 flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Menu" aria-expanded={menuOpen}>
            <Icon d={I.menu} />
          </button>
        </header>
        {menuOpen && <div className="fixed inset-0 top-[65px] z-20 bg-slate-900/30 lg:hidden print:hidden" onClick={() => setMenuOpen(false)} />}
        {menuOpen && (
          <div className="fixed inset-x-0 top-[65px] z-30 max-h-[calc(100dvh-65px-env(safe-area-inset-bottom))] overflow-y-auto border-b border-slate-200 bg-white p-3 shadow-lg lg:hidden print:hidden">
            <div className="grid grid-cols-2 gap-1">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className={`flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50 ${isActive(pathname, n.href) ? 'bg-brand-50 text-brand-700' : 'text-slate-700'}`}>
                  <Icon d={n.icon} />
                  <span className="truncate">{n.label}</span>
                </Link>
              ))}
            </div>
            <div className="mt-2 border-t border-slate-100 px-3 pt-3 text-xs text-slate-500">
              {member.name || session.user.email} · {isAdmin ? 'Admin' : 'Employee'} · <Link href="/account" className="text-brand-700">My account</Link>
            </div>
            <button onClick={signOut} className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-brand-700 hover:bg-slate-50">
              Sign out
            </button>
          </div>
        )}

        <main className="px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 lg:ml-60 lg:px-8 lg:pb-10 lg:pt-8 print:m-0 print:p-0">
          <div className="mx-auto max-w-6xl print:max-w-none">
            {blocked ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">This page is for admins only.</div>
            ) : (
              children
            )}
          </div>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
          {nav.filter((n) => mobileNav.includes(n.href)).map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2 text-[11px] font-medium ${isActive(pathname, n.href) ? 'text-brand-700' : 'text-slate-500'}`}
            >
              <Icon d={n.icon} />
              {n.label}
            </Link>
          ))}
          <Link href="/leads/new" className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-brand-700">
            <Icon d={I.plus} />
            New
          </Link>
        </nav>
      </div>
    </AuthContext.Provider>
  );
}

// Shown once after the first admin signs up
function Onboarding({ session, onDone, onSignOut }) {
  const [business, setBusiness] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.rpc('create_business', { p_name: business.trim(), p_owner_name: name.trim() });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">Set up your business</h1>
        <p className="mt-1 text-sm text-slate-500">
          You will be the <strong>admin</strong>. You can add employee logins later from the Team page.
        </p>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
          Employees: do not fill this in. Ask your admin to create your login, then sign out and sign in with it.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <ErrorBox error={error} />
          <Field label="Business name"><Input required value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="e.g. Elegance Events & Wedding Planners" /></Field>
          <Field label="Your name"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Creating...' : 'Create business'}</Button>
        </form>
        <div className="mt-4 text-center text-sm text-slate-500">
          Signed in as {session.user.email} · <button onClick={onSignOut} className="text-brand-700 hover:underline">Sign out</button>
        </div>
      </div>
    </div>
  );
}
