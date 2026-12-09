'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import QuotationEditor from '@/components/QuotationEditor';
import { Spinner } from '@/components/ui';

function NewQuotation() {
  const params = useSearchParams();
  return <QuotationEditor initialLeadId={params.get('lead') || ''} />;
}

export default function NewQuotationPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <NewQuotation />
    </Suspense>
  );
}
