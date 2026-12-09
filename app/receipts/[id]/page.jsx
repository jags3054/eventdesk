'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSettings } from '@/lib/data';
import { amountIN, fmtDate, num, whatsappLink } from '@/lib/format';
import ReceiptDocument from '@/components/ReceiptDocument';
import PrintBar from '@/components/PrintBar';
import { ErrorBox, Spinner } from '@/components/ui';

export default function ReceiptPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: p, error } = await supabase.from('payments').select('*, leads(*)').eq('id', id).single();
      if (error) return setError(error.message);
      const [all, deal, quote, business] = await Promise.all([
        supabase.from('payments').select('id, amount, paid_on, created_at').eq('lead_id', p.lead_id),
        supabase.from('lead_deals').select('final_amount').eq('lead_id', p.lead_id).maybeSingle(),
        supabase.from('quotations').select('client_title').eq('lead_id', p.lead_id).eq('status', 'accepted').order('created_at', { ascending: false }).limit(1),
        getSettings().catch(() => ({})),
      ]);
      const key = (x) => `${x.paid_on || ''}|${x.created_at}`;
      const receivedTotal = (all.data || []).filter((x) => key(x) <= key(p)).reduce((s, x) => s + num(x.amount), 0);
      const { leads, ...payment } = p;
      setData({ payment, lead: leads, finalAmount: deal.data?.final_amount ?? null, receivedTotal, clientTitle: quote.data?.[0]?.client_title, business });
      document.title = `Receipt ${payment.receipt_number || ''} - ${leads?.customer_name || ''}`;
    })();
  }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;

  const p = data.payment;
  const balance = data.finalAmount != null ? Math.max(0, num(data.finalAmount) - data.receivedTotal) : null;
  const link = p.share_token ? `${window.location.origin}/share/receipt/${p.share_token}` : '';
  const text = `Namaste ${data.clientTitle || data.lead?.customer_name || ''}, we have received ₹${amountIN(p.amount)} on ${fmtDate(p.paid_on)}${p.note ? ` towards ${p.note}` : ''}. Thank you!` +
    `${balance != null ? `\nBalance due: ₹${amountIN(balance)}` : ''}${link ? `\n\nReceipt ${p.receipt_number || ''}: ${link}` : ''}\n\n- ${data.business?.business_name || ''}`;

  return (
    <div>
      <div className="no-print mb-2 text-sm"><Link href={`/leads/${p.lead_id}?tab=payments`} className="text-slate-500 hover:underline">&larr; {data.lead?.customer_name}</Link></div>
      <PrintBar>
        <a href={whatsappLink(data.lead?.phone, text)} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">Send on WhatsApp</a>
      </PrintBar>
      <div className="mx-auto max-w-[210mm] shadow-md print:max-w-none print:shadow-none">
        <ReceiptDocument {...data} />
      </div>
    </div>
  );
}
