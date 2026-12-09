// Supabase connection details, cleaned so small paste mistakes still work.
function cleanUrl(raw) {
  const v = (raw || '').trim();
  try { return new URL(v).origin; } catch { return v; }
}

export const SUPABASE_URL = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

// Employees can sign in with a simple login ID (e.g. "rahul").
// Internally it becomes rahul@staff.eventdesk.app - no email is ever sent there.
export const STAFF_DOMAIN = 'staff.eventdesk.app';

export function loginToEmail(login) {
  const v = String(login || '').trim().toLowerCase();
  if (v.includes('@')) return v;
  return `${v.replace(/[^a-z0-9._-]/g, '')}@${STAFF_DOMAIN}`;
}

export function displayLogin(email) {
  const v = String(email || '');
  return v.endsWith('@' + STAFF_DOMAIN) ? v.slice(0, -(STAFF_DOMAIN.length + 1)) : v;
}
