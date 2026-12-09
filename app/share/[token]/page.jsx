'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import QuotationDocument from '@/components/QuotationDocument';
import { Spinner } from '@/components/ui';

// Public page the customer opens from WhatsApp. No login needed.
export default function SharedQuotationPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.rpc('get_shared_quotation', { token }).then(({ data, error }) => {
      if (error || !data) setError('This quotation link is not valid or has been removed.');
      else {
        setData(data);
        const q = data.quotation;
        document.title = `Quotation for ${q.client_title || data.lead?.customer_name || ''} - ${data.business?.business_name || ''}`;
      }
    });
  }, [token]);

  if (error) return <div className="p-10 text-center text-slate-600">{error}</div>;
  if (!data) return <Spinner />;

  return (
    <div className="min-h-screen bg-slate-200 py-4 sm:py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-3 flex max-w-[210mm] justify-end px-4">
        <button onClick={() => window.print()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Download PDF</button>
      </div>
      <div className="mx-auto max-w-[210mm] overflow-x-auto shadow-md print:overflow-visible print:shadow-none">
        <div className="min-w-[640px] print:min-w-0">
          <QuotationDocument quotation={data.quotation} items={data.items} images={data.images} lead={data.lead} business={data.business} />
        </div>
      </div>
    </div>
  );
}
