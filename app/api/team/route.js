// Server-only: creates and manages employee logins.
// Uses SUPABASE_SECRET_KEY, which never reaches the browser.
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, loginToEmail, displayLogin } from '@/lib/env';

export const dynamic = 'force-dynamic';

function serviceClient() {
  const key = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!key) throw httpError(500, 'SUPABASE_SECRET_KEY is missing in .env.local (or in Vercel settings). Add it and restart the app.');
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// Checks the caller is a signed-in, active admin
async function requireAdmin(req) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) throw httpError(401, 'Please sign in again.');
  const sb = serviceClient();
  const { data: userData, error } = await sb.auth.getUser(token);
  if (error || !userData?.user) throw httpError(401, 'Please sign in again.');
  const { data: me } = await sb.from('members').select('*').eq('user_id', userData.user.id).maybeSingle();
  if (!me || !me.active || me.role !== 'admin') throw httpError(403, 'Only an admin can manage the team.');
  return { sb, me };
}

async function getTarget(sb, me, userId) {
  const { data: target } = await sb.from('members').select('*').eq('user_id', userId).maybeSingle();
  if (!target || target.business_id !== me.business_id) throw httpError(404, 'Team member not found.');
  return target;
}

function fail(e) {
  return NextResponse.json({ error: e.message || String(e) }, { status: e.status || 500 });
}

// Create an employee (or another admin)
export async function POST(req) {
  try {
    const { sb, me } = await requireAdmin(req);
    const body = await req.json();
    const name = String(body.name || '').trim();
    const login = String(body.login || '').trim();
    const password = String(body.password || '');
    const role = body.role === 'admin' ? 'admin' : 'employee';
    if (!name || !login) throw httpError(400, 'Name and login ID are required.');
    if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters.');

    const email = loginToEmail(login);
    const { data: created, error } = await sb.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { name },
    });
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? 'This login ID or email is already taken. Choose another.' : error.message;
      throw httpError(400, msg);
    }
    const { error: e2 } = await sb.from('members').insert({
      user_id: created.user.id, business_id: me.business_id, role, name,
      login: displayLogin(email), phone: body.phone || null,
    });
    if (e2) {
      await sb.auth.admin.deleteUser(created.user.id);
      throw httpError(400, e2.message);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

// Update name / role / phone / active / password
export async function PATCH(req) {
  try {
    const { sb, me } = await requireAdmin(req);
    const body = await req.json();
    const target = await getTarget(sb, me, body.user_id);
    const isSelf = target.user_id === me.user_id;

    const update = {};
    if (body.name !== undefined) update.name = String(body.name).trim();
    if (body.phone !== undefined) update.phone = body.phone || null;
    if (body.role !== undefined) {
      if (isSelf && body.role !== 'admin') throw httpError(400, 'You cannot remove your own admin access.');
      update.role = body.role === 'admin' ? 'admin' : 'employee';
    }
    if (body.active !== undefined) {
      if (isSelf && !body.active) throw httpError(400, 'You cannot turn off your own login.');
      update.active = !!body.active;
      await sb.auth.admin.updateUserById(target.user_id, { ban_duration: body.active ? 'none' : '876000h' });
    }
    if (body.password) {
      if (String(body.password).length < 6) throw httpError(400, 'Password must be at least 6 characters.');
      const { error } = await sb.auth.admin.updateUserById(target.user_id, { password: String(body.password) });
      if (error) throw httpError(400, error.message);
    }
    if (Object.keys(update).length) {
      const { error } = await sb.from('members').update(update).eq('user_id', target.user_id);
      if (error) throw httpError(400, error.message);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

// Delete a login completely
export async function DELETE(req) {
  try {
    const { sb, me } = await requireAdmin(req);
    const userId = new URL(req.url).searchParams.get('user_id');
    const target = await getTarget(sb, me, userId);
    if (target.user_id === me.user_id) throw httpError(400, 'You cannot delete your own login.');
    const { error } = await sb.auth.admin.deleteUser(target.user_id);
    if (error) throw httpError(400, error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
