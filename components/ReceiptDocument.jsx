import { PrintFrame, rich } from './QuotationDocument';
import { amountIN, amountInWords, fmtDate, num } from '@/lib/format';

const MODE_LABEL = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', cheque: 'Cheque', card: 'Card' };

// Payment receipt on the letterhead.
// payment: { receipt_number, paid_on, amount, mode, note }
// receivedTotal: everything received for this event up to and including this payment
export default function ReceiptDocument({ payment, lead, clientTitle, business, finalAmount, receivedTotal }) {
  const p = payment;
  const total = finalAmount != null ? num(finalAmount) : null;
  const balance = total != null ? Math.max(0, total - num(receivedTotal)) : null;
  const eventDates = lead?.event_date
    ? fmtDate(lead.event_date) + (lead.event_end_date ? ` – ${fmtDate(lead.event_end_date)}` : '')
    : '';

  const Row = ({ k, v, bold }) => (
    <tr>
      <td className="w-[38%] border border-black px-3 py-1.5 font-bold">{k}</td>
      <td className={`border border-black px-3 py-1.5 ${bold ? 'font-bold' : ''}`}>{v}</td>
    </tr>
  );

  return (
    <PrintFrame business={business}>
      <h1 className="text-center text-[22px] font-bold underline underline-offset-4">Payment Receipt</h1>
      <div className="mt-3 flex justify-between text-[13px]">
        <div><strong>Receipt No:</strong> {p.receipt_number || '-'}</div>
        <div><strong>Date:</strong> {fmtDate(p.paid_on)}</div>
      </div>

      <p className="mt-8 text-[15px] leading-relaxed">
        Received with thanks from <strong>{rich(clientTitle || lead?.customer_name)}</strong> the sum of{' '}
        <strong>₹{amountIN(p.amount)}</strong> (<em>{amountInWords(p.amount)}</em>)
        {p.note ? <> towards <strong>{p.note}</strong></> : null} for the {lead?.event_type || 'event'}
        {eventDates ? <> on <strong>{eventDates}</strong></> : null}
        {lead?.venue ? <> at {lead.venue}</> : null}.
      </p>

      <table className="mt-8 w-full border-collapse border border-black text-[14px]">
        <tbody>
          <Row k="Amount received" v={`₹${amountIN(p.amount)}`} bold />
          <Row k="Payment mode" v={MODE_LABEL[p.mode] || p.mode || '-'} />
          {p.note && <Row k="Towards" v={p.note} />}
          {total != null && <Row k="Total event amount" v={`₹${amountIN(total)}`} />}
          <Row k="Total received till date" v={`₹${amountIN(receivedTotal)}`} />
          {balance != null && <Row k="Balance due" v={`₹${amountIN(balance)}`} bold />}
        </tbody>
      </table>

      {business?.bank_details && balance > 0 && (
        <div className="mt-6 text-[13px]">
          <div className="font-bold">Payment Details:</div>
          <div className="whitespace-pre-line">{business.bank_details}</div>
        </div>
      )}

      <div className="mt-16 flex items-end justify-between gap-4 text-[12px]">
        <div className="text-slate-500">Thank you for your payment. This is a computer generated receipt.</div>
        <div className="text-center"><div className="h-10" /><div className="border-t border-slate-500 px-6 pt-1">For {business?.business_name}</div></div>
      </div>
    </PrintFrame>
  );
}
