'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { displayLogin } from '@/lib/env';
import { useAuth } from '@/components/AppShell';
import { Button, Card, ErrorBox, Field, Input, PageHeader } from '@/components/ui';

export default function AccountPage() {
  const { session, member, isAdmin } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const changePassword = async (e) => {
    e.preventDefault();
    setError('');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setError(error.message);
    else { setPassword(''); setNotice('Password changed'); }
  };

  return (
    <>
      <PageHeader title="My account" />
      <Card>
        <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase text-slate-500">Name</dt><dd>{member.name || '-'}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">Login</dt><dd>{displayLogin(session.user.email)}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">Access</dt><dd>{isAdmin ? 'Admin' : 'Employee'}</dd></div>
        </dl>
        <ErrorBox error={error} />
        {notice && <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
        <form onSubmit={changePassword} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="New password" className="flex-1"><Input type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Button type="submit" variant="secondary">Change password</Button>
        </form>
      </Card>
    </>
  );
}
