'use client';

import { useParams } from 'next/navigation';
import QuotationEditor from '@/components/QuotationEditor';

export default function QuotationPage() {
  const { id } = useParams();
  return <QuotationEditor key={id} quotationId={id} />;
}
