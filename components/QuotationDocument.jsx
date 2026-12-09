import { Fragment } from 'react';
import { amountIN, fmtDate, itemAmount, num, quoteTotals } from '@/lib/format';

// Printable quotation in the Elegance format:
// letterhead, "Quotation", To-block, Particular | Description | Amount table, Total, reference photos.

const FOOTER_HEIGHT = '14mm';
const BEIGE = '#ECE8E1';
const MODE_LABEL = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', cheque: 'Cheque', card: 'Card' };

// **bold** markup and 1st/2nd/27th superscripts
export function rich(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    const bold = p.startsWith('**') && p.endsWith('**') && p.length > 4;
    const inner = bold ? p.slice(2, -2) : p;
    const pieces = inner.split(/(\d+(?:st|nd|rd|th)\b)/g).map((q, j) => {
      const m = q.match(/^(\d+)(st|nd|rd|th)$/);
      return m ? <Fragment key={j}>{m[1]}<sup className="text-[0.65em]">{m[2]}</sup></Fragment> : <Fragment key={j}>{q}</Fragment>;
    });
    return bold ? <strong key={i}>{pieces}</strong> : <Fragment key={i}>{pieces}</Fragment>;
  });
}

export function Letterhead({ b }) {
  if (b.header_image_url) return <img src={b.header_image_url} alt="" className="block w-full" />;
  const services = String(b.services_line || '').split(/[•,|]/).map((s) => s.trim()).filter(Boolean);
  return (
    <div className="flex flex-col items-start justify-between gap-3 px-4 pb-4 pt-5 sm:flex-row sm:gap-6 sm:px-[14mm] print:flex-row print:gap-6 print:px-[14mm]" style={{ background: BEIGE }}>
      <div className="flex min-w-0 items-center gap-3">
        {b.logo_url && <img src={b.logo_url} alt="" className="h-12 w-auto shrink-0 object-contain sm:h-16 print:h-16" />}
        <div>
          <div className="break-words text-[22px] font-light uppercase leading-none tracking-[0.08em] text-slate-800 sm:text-[30px] sm:tracking-[0.12em] print:text-[30px] print:tracking-[0.12em]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
            {b.business_name}
          </div>
          {b.tagline && <div className="mt-1 text-[10px] uppercase tracking-[0.25em] text-slate-600">{b.tagline}</div>}
        </div>
      </div>
      <div className="sm:text-right print:text-right">
        {b.phone && <div className="text-[13px] font-medium text-[#8a6a4f]">&#9742; {b.phone}</div>}
        {services.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-x-4 text-left sm:mt-5 sm:grid-cols-3 print:mt-5 print:grid-cols-3 text-[9px] uppercase tracking-wide text-slate-600">
            {services.map((s) => <span key={s}>&bull; {s}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}

export function Footer({ b }) {
  if (b.footer_image_url) return <img src={b.footer_image_url} alt="" className="block w-full object-cover" style={{ height: FOOTER_HEIGHT }} />;
  const parts = [b.email && `✉ ${b.email}`, b.facebook && `f ${b.facebook}`, b.instagram && `◎ ${b.instagram}`].filter(Boolean);
  if (parts.length === 0 && !b.address) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 px-6 text-[11px] text-slate-700" style={{ background: BEIGE, minHeight: FOOTER_HEIGHT }}>
      {parts.map((p) => <span key={p}>{p}</span>)}
      {parts.length === 0 && <span>{b.address}</span>}
    </div>
  );
}

// Letterhead on top and footer at the bottom of every printed page
export function PrintFrame({ business, children }) {
  const b = business || {};
  return (
    <div className="quote-doc bg-white text-[14px] leading-[1.55] text-black" style={{ fontFamily: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' }}>
      <table className="w-full border-collapse">
        <thead><tr><td className="p-0"><Letterhead b={b} /></td></tr></thead>
        <tbody><tr><td className="px-4 pb-8 pt-3 align-top sm:px-[14mm] print:px-[14mm]">{children}</td></tr></tbody>
        <tfoot className="hidden print:table-footer-group"><tr><td className="p-0"><div style={{ height: FOOTER_HEIGHT }} /></td></tr></tfoot>
      </table>
      <div className="quote-footer"><Footer b={b} /></div>
    </div>
  );
}

// Group lines by section, keeping the order they were entered
function groupSections(items) {
  const sorted = [...(items || [])].sort((a, c) => (a.sort ?? 0) - (c.sort ?? 0));
  const groups = [];
  for (const it of sorted) {
    const name = it.section || '';
    let g = groups.find((x) => x.name === name);
    if (!g) { g = { name, items: [] }; groups.push(g); }
    g.items.push(it);
  }
  return groups;
}

const cell = 'border-x border-black px-2 align-top';

export default function QuotationDocument({ quotation, items, images = [], lead, business, kind = 'quotation', payments = [], finalAmount = null }) {
  const isInvoice = kind === 'invoice';
  const b = business || {};
  const q = quotation;
  const t = quoteTotals(items, q.discount, q.gst_percent);
  const groups = groupSections(items);
  const toLines = [
    q.event_name && `Event: ${q.event_name}`,
    q.venue && `Venue: ${q.venue}`,
    q.date_text && `Date: ${q.date_text}`,
    q.pax_text && `Pax: ${q.pax_text}`,
  ].filter(Boolean);
  const extraTotals = t.discount > 0 || num(q.gst_percent) > 0;
  const pics = [...(images || [])].sort((a, c) => (a.sort ?? 0) - (c.sort ?? 0));

  return (
    <div className="quote-doc bg-white text-[14px] leading-[1.55] text-black" style={{ fontFamily: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' }}>
      <table className="w-full border-collapse">
        <thead>
          <tr><td className="p-0"><Letterhead b={b} /></td></tr>
        </thead>
        <tbody>
          <tr>
            <td className="px-4 pb-8 pt-3 align-top sm:px-[14mm] print:px-[14mm]">
              <h1 className="text-center text-[22px] font-bold underline underline-offset-4">
                {isInvoice ? (num(q.gst_percent) > 0 ? 'Tax Invoice' : 'Invoice') : 'Quotation'}
              </h1>
              {isInvoice ? (
                <div className="mt-2 flex justify-between text-[13px]">
                  <div><strong>Invoice No:</strong> {q.invoice_number}<br /><span className="text-slate-500">Against quotation {q.quote_number}{q.version > 1 ? ` (Rev ${q.version})` : ''}</span></div>
                  <div className="text-right"><strong>Date:</strong> {fmtDate(q.invoice_date)}{b.gstin ? <><br /><strong>GSTIN:</strong> {b.gstin}</> : null}</div>
                </div>
              ) : (
                <div className="mt-1 text-right text-[11px] text-slate-500">
                  Ref: {q.quote_number}{q.version > 1 ? ` (Rev ${q.version})` : ''} &nbsp;·&nbsp; {fmtDate(q.quote_date)}
                </div>
              )}

              <div className={`${isInvoice ? 'mt-6' : 'mt-10'} font-bold leading-[1.75]`}>
                <div>{isInvoice ? 'Bill To,' : 'To,'}</div>
                <div>{rich(q.client_title || lead?.customer_name)}</div>
                {toLines.map((l) => <div key={l}>{rich(l)}</div>)}
              </div>

              <table className="mt-8 w-full border-collapse border border-black">
                <colgroup>
                  <col style={{ width: '19%' }} />
                  <col style={{ width: '63%' }} />
                  <col style={{ width: '18%' }} />
                </colgroup>
                <tbody>
                  <tr className="font-bold">
                    <td className="border border-black px-2 text-center">Particular</td>
                    <td className="border border-black px-2 text-center">Description</td>
                    <td className="border border-black px-2 text-center">Amount</td>
                  </tr>
                  {groups.map((g) =>
                    g.items.map((it, i) => {
                      const first = i === 0;
                      const prev = g.items[i - 1];
                      const gap = !first && it.style !== 'normal' && prev && (prev.style === 'normal' || prev.details);
                      const amt = itemAmount(it);
                      const edge = `${first ? 'border-t' : ''} ${i === g.items.length - 1 ? 'border-b' : ''}`;
                      return (
                        <tr key={it.id || it.key || `${g.name}-${i}`} style={{ breakInside: 'avoid' }}>
                          <td className={`${cell} ${edge} font-bold`}>{first ? g.name : ''}</td>
                          <td className={`${cell} ${edge} ${gap ? 'pt-5' : ''}`}>
                            {it.title ? (
                              <div className={it.style === 'underline' ? 'font-bold underline' : it.style === 'bold' ? 'font-bold' : ''}>{rich(it.title)}</div>
                            ) : (!it.details && <div>&nbsp;</div>)}
                            {it.details && String(it.details).split('\n').map((line, j) => <div key={j}>{line.trim() ? rich(line) : ' '}</div>)}
                          </td>
                          <td className={`${cell} ${edge} ${gap ? 'pt-5' : ''}`}>{amt ? amountIN(amt) : ''}</td>
                        </tr>
                      );
                    })
                  )}
                  {extraTotals && (
                    <>
                      <tr><td className="border border-black px-2 font-bold">Sub Total</td><td className="border border-black px-2" /><td className="border border-black px-2">{amountIN(t.subtotal)}</td></tr>
                      {t.discount > 0 && <tr><td className="border border-black px-2 font-bold">Discount</td><td className="border border-black px-2" /><td className="border border-black px-2">- {amountIN(t.discount)}</td></tr>}
                      {num(q.gst_percent) > 0 && <tr><td className="border border-black px-2 font-bold">GST</td><td className="border border-black px-2">GST @ {num(q.gst_percent)}%</td><td className="border border-black px-2">{amountIN(t.gst)}</td></tr>}
                    </>
                  )}
                  <tr className="font-bold">
                    <td className="border border-black px-2">Total</td>
                    <td className="border border-black px-2">Total</td>
                    <td className="border border-black px-2">{amountIN(t.total)}</td>
                  </tr>
                </tbody>
              </table>

              {isInvoice && (() => {
                const agreed = finalAmount != null ? num(finalAmount) : t.total;
                const received = (payments || []).reduce((a, p) => a + num(p.amount), 0);
                return (
                  <table className="mt-6 w-full border-collapse border border-black text-[13px]" style={{ breakInside: 'avoid' }}>
                    <tbody>
                      {Math.abs(agreed - t.total) > 0.5 && (
                        <tr className="font-bold"><td className="border border-black px-2" colSpan={3}>Final agreed amount</td><td className="border border-black px-2 text-right">{amountIN(agreed)}</td></tr>
                      )}
                      <tr className="bg-slate-100 font-bold"><td className="border border-black px-2" colSpan={4}>Payments received</td></tr>
                      {(payments || []).length === 0 && <tr><td className="border border-black px-2 text-slate-500" colSpan={4}>No payments yet</td></tr>}
                      {(payments || []).map((p, i) => (
                        <tr key={i}>
                          <td className="border border-black px-2 whitespace-nowrap">{fmtDate(p.paid_on)}</td>
                          <td className="border border-black px-2">{p.receipt_number || ''}</td>
                          <td className="border border-black px-2">{[MODE_LABEL[p.mode] || p.mode, p.note].filter(Boolean).join(' · ')}</td>
                          <td className="border border-black px-2 text-right">{amountIN(p.amount)}</td>
                        </tr>
                      ))}
                      <tr className="font-bold"><td className="border border-black px-2" colSpan={3}>Total received</td><td className="border border-black px-2 text-right">{amountIN(received)}</td></tr>
                      <tr className="text-[14px] font-bold"><td className="border border-black px-2" colSpan={3}>Balance due</td><td className="border border-black px-2 text-right">{amountIN(Math.max(0, agreed - received))}</td></tr>
                    </tbody>
                  </table>
                );
              })()}

              {q.notes && (
                <div className="mt-6" style={{ breakInside: 'avoid' }}>
                  <div className="font-bold">Note:</div>
                  <div className="whitespace-pre-line">{q.notes}</div>
                </div>
              )}
              {!isInvoice && q.terms && (
                <div className="mt-4" style={{ breakInside: 'avoid' }}>
                  <div className="font-bold">Terms &amp; Conditions:</div>
                  {String(q.terms).split('\n').filter((l) => l.trim()).map((line, i) => {
                    const m = line.match(/^\s*(\d+[.)])\s*([^:]{1,40}:)?\s*(.*)$/);
                    if (!m) return <div key={i}>{rich(line)}</div>;
                    return (
                      <div key={i} className="flex gap-1.5 text-[13px]">
                        <span className="w-5 shrink-0">{m[1]}</span>
                        <span>{m[2] && <strong>{m[2]} </strong>}{rich(m[3])}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {b.bank_details && (
                <div className="mt-4" style={{ breakInside: 'avoid' }}>
                  <div className="font-bold">Payment Details:</div>
                  <div className="whitespace-pre-line">{b.bank_details}</div>
                </div>
              )}

              {isInvoice && (
                <div className="mt-12 flex items-end justify-between gap-4 text-[12px]" style={{ breakInside: 'avoid' }}>
                  <div className="text-slate-500">This is a computer generated invoice.</div>
                  <div className="text-center"><div className="h-10" /><div className="border-t border-slate-500 px-6 pt-1">For {b.business_name}</div></div>
                </div>
              )}

              {!isInvoice && pics.length > 0 && (
                <div className="mt-12 print:mt-0" style={{ breakBefore: 'page' }}>
                  {pics.map((im, i) => (
                    <div key={im.id || im.key || i} className="mb-6" style={{ breakInside: 'avoid' }}>
                      {im.caption && <div className="mb-2">{im.caption} :</div>}
                      <img src={im.image_url} alt={im.caption || ''} className="max-h-[300px] max-w-[75%] object-contain" />
                    </div>
                  ))}
                </div>
              )}
            </td>
          </tr>
        </tbody>
        <tfoot className="hidden print:table-footer-group">
          <tr><td className="p-0"><div style={{ height: FOOTER_HEIGHT }} /></td></tr>
        </tfoot>
      </table>
      <div className="quote-footer">
        <Footer b={b} />
      </div>
    </div>
  );
}
