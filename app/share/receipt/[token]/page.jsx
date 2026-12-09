'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import ReceiptDocument from '@/components/ReceiptDocument';
import { Spinner } from '@/components/ui';

// Public receipt page the customer opens from WhatsApp. No login needed.
export default function SharedReceiptPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.rpc('get_shared_receipt', { token }).then(({ data, error }) => {
      if (error || !data) setError('This receipt link is not valid.');
      else {
        setData(data);
        document.title = `Receipt ${data.payment.receipt_number || ''} - ${data.business?.business_name || ''}`;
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
        <div className="min-w-[600px] print:min-w-0">
          <ReceiptDocument payment={data.payment} lead={data.lead} clientTitle={data.client_title} business={data.business}
            finalAmount={data.final_amount} receivedTotal={data.received_total} />
        </div>
      </div>
    </div>
  );
}
