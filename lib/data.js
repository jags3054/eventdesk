import { supabase } from './supabase';
import { SUPABASE_KEY, SUPABASE_URL } from './env';
import { addDays, todayISO } from './format';

// Business settings (one row per business; created when the business is set up)
export async function getSettings() {
  const { data, error } = await supabase.from('business_settings').select('*').maybeSingle();
  if (error) throw error;
  return data || {};
}

// Team members of this business
export async function getTeam() {
  const { data } = await supabase.from('members').select('user_id, name, role, active, login, phone').order('name');
  return data || [];
}

// Next quotation number like QT-2026-0007
export async function nextQuoteNumber(prefix = 'QT') {
  const year = new Date().getFullYear();
  const { count } = await supabase
    .from('quotations')
    .select('id', { count: 'exact', head: true })
    .eq('version', 1)
    .gte('created_at', `${year}-01-01`);
  return `${prefix}-${year}-${String((count || 0) + 1).padStart(4, '0')}`;
}

// Events running on a date (to warn about double booking). Multi-day events count on every day.
export async function eventsOnDate(date, excludeLeadId) {
  if (!date) return [];
  let q = supabase
    .from('leads')
    .select('id, customer_name, event_type, venue, status, event_date, event_end_date')
    .lte('event_date', date)
    .or(`event_end_date.gte.${date},event_date.eq.${date}`)
    .in('status', ['confirmed', 'negotiating', 'quoted']);
  if (excludeLeadId) q = q.neq('id', excludeLeadId);
  const { data } = await q;
  return data || [];
}

// Sets the final agreed amount of an event (admin only)
export async function setFinalAmount(leadId, amount) {
  return supabase.from('lead_deals').upsert({ lead_id: leadId, final_amount: amount, updated_at: new Date().toISOString() });
}

// Creates a follow-up a few days from today (used after sending a quotation)
export async function scheduleFollowup(leadId, days, note) {
  return supabase.from('followups').insert({
    lead_id: leadId,
    due_date: addDays(todayISO(), days || 3),
    note: note || 'Follow up on quotation',
  });
}

// Uploads a file to a public bucket inside this business's folder; returns its URL
export async function uploadFile(bucket, businessId, file, prefix = 'file') {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${businessId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// Upload with a progress callback (0-100). Used for large files such as event videos.
export async function uploadFileWithProgress(bucket, businessId, file, prefix = 'file', onProgress = () => {}) {
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();
  const path = `${businessId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token || typeof XMLHttpRequest === 'undefined') {
    // Fallback without progress
    const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
    if (error) throw error;
    onProgress(100);
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = `Upload failed (${xhr.status})`;
      try { const j = JSON.parse(xhr.responseText); msg = j.message || j.error || msg; } catch {}
      if (xhr.status === 413 || /size|large/i.test(msg)) msg = 'This file is larger than the upload limit (50 MB).';
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your internet connection and try again.'));
    xhr.send(file);
  });
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export function errMsg(e) {
  return e?.message || String(e);
}

// Next invoice number like INV-2026-0003
export async function nextInvoiceNumber() {
  const year = new Date().getFullYear();
  const { count } = await supabase
    .from('quotations')
    .select('id', { count: 'exact', head: true })
    .like('invoice_number', `INV-${year}-%`);
  return `INV-${year}-${String((count || 0) + 1).padStart(4, '0')}`;
}

// Gives an accepted quotation an invoice number (once) and returns the updated row
export async function createInvoice(quotationId) {
  const { data: q, error } = await supabase.from('quotations').select('id, invoice_number').eq('id', quotationId).single();
  if (error) throw error;
  if (q.invoice_number) return q;
  const number = await nextInvoiceNumber();
  const { data, error: e2 } = await supabase
    .from('quotations')
    .update({ invoice_number: number, invoice_date: new Date().toISOString().slice(0, 10) })
    .eq('id', quotationId)
    .select('id, invoice_number, invoice_date, share_token')
    .single();
  if (e2) throw e2;
  return data;
}
