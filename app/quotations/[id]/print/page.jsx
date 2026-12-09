'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getSettings } from '@/lib/data';
import QuotationDocument from '@/components/QuotationDocument';
import { Button, ErrorBox, Spinner } from '@/components/ui';

export default function PrintQuotationPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: q, error } = await supabase
        .from('quotations')
        .select('*, quotation_items(*), quotation_images(*), leads(*)')
        .eq('id', id)
        .single();
      if (error) return setError(error.message);
      const business = await getSettings().catch(() => ({}));
      const { quotation_items, quotation_images, leads, ...quotation } = q;
      setData({ quotation, items: quotation_items, images: quotation_images, lead: leads, business });
      document.title = `Quotation for ${quotation.client_title || leads?.customer_name || ''} ${quotation.event_name || ''}`.trim();
    })();
  }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <p className="text-sm text-slate-600">
          Press <strong>Print / Save PDF</strong>, choose <strong>Save as PDF</strong>, and under More settings turn on <strong>Background graphics</strong>.
        </p>
        <div className="flex gap-2">
          <Button onClick={() => window.print()}>Print / Save PDF</Button>
          <Button variant="secondary" onClick={() => window.close()}>Close</Button>
        </div>
      </div>
      <div className="mx-auto max-w-[210mm] shadow-md print:max-w-none print:shadow-none">
        <QuotationDocument {...data} />
      </div>
    </div>
  );
}
