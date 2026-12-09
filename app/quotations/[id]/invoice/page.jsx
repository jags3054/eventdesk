'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { createInvoice, errMsg, getSettings } from '@/lib/data';
import { amountIN, num, quoteTotals, whatsappLink } from '@/lib/format';
import { useAuth } from '@/components/AppShell';
import QuotationDocument from '@/components/QuotationDocument';
import PrintBar from '@/components/PrintBar';
import { Button, ErrorBox, Spinner } from '@/components/ui';

export default function InvoicePage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: q, error } = await supabase.from('quotations').select('*, quotation_items(*), leads(*)').eq('id', id).single();
    if (error) return setError(error.message);
    const [pays, deal, business] = await Promise.all([
      supabase.from('payments').select('*').eq('lead_id', q.lead_id).order('paid_on').order('created_at'),
      supabase.from('lead_deals').select('final_amount').eq('lead_id', q.lead_id).maybeSingle(),
      getSettings().catch(() => ({})),
    ]);
    const { quotation_items, leads, ...quotation } = q;
    setData({ quotation, items: quotation_items, lead: leads, payments: pays.data || [], finalAmount: deal.data?.final_amount ?? null, business });
    if (quotation.invoice_number) document.title = `Invoice ${quotation.invoice_number} - ${quotation.client_title || leads?.customer_name || ''}`;
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (!isAdmin) return <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">Invoices are for admins only.</div>;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;

  const q = data.quotation;
  const make = async () => {
    setBusy(true);
    try { await createInvoice(q.id); await load(); } catch (e) { setError(errMsg(e)); }
    setBusy(false);
  };

  if (!q.invoice_number) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center">
        <h1 className="text-xl font-bold">Create invoice</h1>
        <p className="mt-2 text-sm text-slate-600">
          This gives quotation {q.quote_number} an invoice number and makes an invoice with the same items, the payments received and the balance due.
        </p>
        {q.status !== 'accepted' && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">This quotation is not marked accepted yet.</p>}
        <div className="mt-4 flex justify-center gap-2">
          <Button onClick={make} disabled={busy}>{busy ? 'Creating...' : 'Create invoice'}</Button>
          <Link href={`/quotations/${q.id}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Back</Link>
        </div>
      </div>
    );
  }

  const agreed = data.finalAmount != null ? num(data.finalAmount) : quoteTotals(data.items, q.discount, q.gst_percent).total;
  const received = data.payments.reduce((s, p) => s + num(p.amount), 0);
  const link = `${window.location.origin}/share/invoice/${q.share_token}`;
  const text = `Namaste ${q.client_title || data.lead?.customer_name || ''},\n\nPlease find invoice ${q.invoice_number} for your ${q.event_name || data.lead?.event_type || 'event'}.\nTotal: ₹${amountIN(agreed)}\nReceived: ₹${amountIN(received)}\nBalance due: ₹${amountIN(Math.max(0, agreed - received))}\n\nView / download: ${link}\n\nThank you! - ${data.business?.business_name || ''}`;

  return (
    <div>
      <div className="no-print mb-2 text-sm"><Link href={`/quotations/${q.id}`} className="text-slate-500 hover:underline">&larr; Quotation {q.quote_number}</Link></div>
      <PrintBar>
        <a href={whatsappLink(data.lead?.phone, text)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">Send on WhatsApp</a>
      </PrintBar>
      <div className="mx-auto max-w-[210mm] shadow-md print:max-w-none print:shadow-none">
        <QuotationDocument kind="invoice" quotation={q} items={data.items} lead={data.lead} business={data.business} payments={data.payments} finalAmount={data.finalAmount} />
      </div>
    </div>
  );
}
