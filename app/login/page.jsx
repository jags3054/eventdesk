'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { loginToEmail } from '@/lib/env';
import { IMG } from '@/components/site/images';

const gold = '#a8834f';

export default function LoginPage() {
  const router = useRouter();
  const [who, setWho] = useState('staff'); // 'admin' | 'staff'
  const [mode, setMode] = useState('signin'); // signin | signup | reset (admin only)
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [site, setSite] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) router.replace('/dashboard'); });
    supabase.rpc('get_public_site', { p_business: process.env.NEXT_PUBLIC_BUSINESS_ID || null }).then(({ data }) => setSite(data || null));
    const q = new URLSearchParams(window.location.search).get('as');
    if (q === 'admin' || q === 'staff') setWho(q);
  }, [router]);

  const name = site?.business_name || 'Elegance';
  const tagline = site?.tagline || 'Events & Wedding Planners';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: loginToEmail(login), password });
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong login or password.' : error.message);
        router.replace('/dashboard');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: login.trim(), password });
        if (error) throw error;
        if (data.session) router.replace('/dashboard');
        else setInfo('Account created. Check your email to confirm, then sign in.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(login.trim(), { redirectTo: window.location.origin + '/account' });
        if (error) throw error;
        setInfo('Password reset link sent to your email.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (w) => { setWho(w); setMode('signin'); setError(''); setInfo(''); };
  const field = 'w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-[15px] text-stone-900 outline-none focus:border-[#a8834f] focus:ring-2 focus:ring-[#a8834f]/20';

  return (
    <div className="grid min-h-screen bg-[#f7f3ec] lg:grid-cols-2">
      {/* Brand side */}
      <div className="relative hidden overflow-hidden bg-[#2b211a] lg:block">
        <img src={site?.site_hero_image_url || IMG.heroStage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="absolute inset-0 bg-gradient-to-br from-[#2b211a]/90 via-[#3b2c20]/70 to-[#a8834f]/40" />
        <div className="relative flex h-full flex-col justify-between p-12 text-[#f7f3ec]">
          <Link href="/" className="text-sm tracking-[0.3em] text-[#e8d9bf] hover:text-white">← BACK TO WEBSITE</Link>
          <div>
            <div className="text-6xl font-light uppercase tracking-[0.15em]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>{name}</div>
            <div className="mt-3 text-sm uppercase tracking-[0.4em] text-[#e8d9bf]">{tagline}</div>
            <p className="mt-10 max-w-sm text-lg font-light leading-relaxed text-[#efe6d6]">
              Enquiries, quotations, payments and event-day planning for the whole team, in one place.
            </p>
          </div>
          <div className="text-xs text-[#cbb796]">{site?.phone}</div>
        </div>
      </div>

      {/* Form side */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="text-3xl font-light uppercase tracking-[0.15em] text-stone-800" style={{ fontFamily: 'Georgia, serif' }}>{name}</Link>
            <div className="mt-1 text-[11px] uppercase tracking-[0.35em] text-stone-500">{tagline}</div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-7 shadow-xl shadow-stone-300/30">
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-medium">
              {[['staff', 'Staff login'], ['admin', 'Admin login']].map(([k, label]) => (
                <button key={k} onClick={() => switchTo(k)}
                  className={`rounded-lg py-2.5 transition ${who === k ? 'bg-white text-stone-900 shadow' : 'text-stone-500 hover:text-stone-800'}`}>
                  {label}
                </button>
              ))}
            </div>

            <h1 className="text-xl font-semibold text-stone-900">
              {mode === 'signup' ? 'Create the admin account' : mode === 'reset' ? 'Reset password' : who === 'admin' ? 'Welcome back' : 'Team sign in'}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              {mode === 'signup' ? 'Only for the business owner, the first time.' :
                mode === 'reset' ? 'We will email you a link.' :
                who === 'admin' ? 'Sign in with your email to manage everything.' : 'Use the login ID and password from your admin.'}
            </p>

            {error && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
            {info && <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</div>}

            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-stone-700">{who === 'staff' && mode === 'signin' ? 'Login ID' : 'Email'}</span>
                <input className={field} required value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none" autoComplete="username"
                  type={who === 'staff' && mode === 'signin' ? 'text' : 'email'} placeholder={who === 'staff' && mode === 'signin' ? 'e.g. rahul' : 'you@example.com'} />
              </label>
              {mode !== 'reset' && (
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-stone-700">Password</span>
                  <input className={field} type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
                </label>
              )}
              <button type="submit" disabled={busy} className="w-full rounded-lg py-3 text-[15px] font-semibold text-white transition hover:brightness-110 disabled:opacity-60" style={{ background: gold }}>
                {busy ? 'Please wait...' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create admin account' : 'Send reset link'}
              </button>
            </form>

            <div className="mt-5 space-y-1 text-center text-sm">
              {who === 'admin' && mode === 'signin' && (
                <>
                  <button className="text-stone-500 hover:text-stone-800" onClick={() => setMode('reset')}>Forgot password?</button>
                  <div><button className="text-[#8a6a3f] hover:underline" onClick={() => setMode('signup')}>First time? Create the admin account</button></div>
                </>
              )}
              {who === 'staff' && <p className="text-stone-500">Forgot your password? Ask your admin to reset it.</p>}
              {mode !== 'signin' && <button className="text-[#8a6a3f] hover:underline" onClick={() => setMode('signin')}>Back to sign in</button>}
            </div>
          </div>
          <div className="mt-6 text-center text-sm lg:hidden"><Link href="/" className="text-stone-500 hover:text-stone-800">← Back to website</Link></div>
        </div>
      </div>
    </div>
  );
}
