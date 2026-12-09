'use client';

import LeadForm from '@/components/LeadForm';
import { PageHeader } from '@/components/ui';

export default function NewLeadPage() {
  return (
    <>
      <PageHeader title="New enquiry" subtitle="Add the customer and whatever event details you know so far" />
      <LeadForm />
    </>
  );
}
