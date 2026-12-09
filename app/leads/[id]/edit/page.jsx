'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import LeadForm from '@/components/LeadForm';
import { ErrorBox, PageHeader, Spinner } from '@/components/ui';

export default function EditLeadPage() {
  const { id } = useParams();
  const [lead, setLead] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('leads').select('*').eq('id', id).single().then(({ data, error }) => {
      if (error) setError(error.message);
      setLead(data);
    });
  }, [id]);

  return (
    <>
      <PageHeader title="Edit enquiry" />
      <ErrorBox error={error} />
      {lead ? <LeadForm lead={lead} /> : !error && <Spinner />}
    </>
  );
}
