'use client';

import { Button } from './ui';

// Toolbar shown above a printable document (hidden when printing)
export default function PrintBar({ children, hint = true }) {
  return (
    <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
      {hint ? (
        <p className="text-sm text-slate-600">
          PDF: press <strong>Print / Save PDF</strong>, choose <strong>Save as PDF</strong>, turn on <strong>Background graphics</strong>.
        </p>
      ) : <span />}
      <div className="flex flex-wrap gap-2">
        {children}
        <Button onClick={() => window.print()}>Print / Save PDF</Button>
      </div>
    </div>
  );
}
