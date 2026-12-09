// Shared constants and helper functions

export const LEAD_STATUSES = [
  { value: 'new', label: 'New enquiry', color: 'bg-sky-100 text-sky-800' },
  { value: 'quoted', label: 'Quotation sent', color: 'bg-violet-100 text-violet-800' },
  { value: 'negotiating', label: 'Negotiating', color: 'bg-amber-100 text-amber-800' },
  { value: 'confirmed', label: 'Confirmed', color: 'bg-emerald-100 text-emerald-800' },
  { value: 'completed', label: 'Completed', color: 'bg-slate-200 text-slate-700' },
  { value: 'lost', label: 'Lost', color: 'bg-rose-100 text-rose-700' },
];

export const QUOTE_STATUSES = [
  { value: 'draft', label: 'Draft', color: 'bg-slate-100 text-slate-700' },
  { value: 'sent', label: 'Sent', color: 'bg-violet-100 text-violet-800' },
  { value: 'accepted', label: 'Accepted', color: 'bg-emerald-100 text-emerald-800' },
  { value: 'rejected', label: 'Rejected', color: 'bg-rose-100 text-rose-700' },
];

export const EVENT_TYPES = [
  'Wedding', 'Engagement', 'Haldi / Mehendi', 'Sangeet', 'Reception', 'Birthday',
  'Baby shower', 'Naming ceremony', 'Anniversary', 'Corporate event', 'Conference',
  'Product launch', 'Religious function', 'Other',
];

export const LEAD_SOURCES = ['Phone call', 'WhatsApp', 'Instagram', 'Facebook', 'Walk-in', 'Referral', 'Website', 'Other'];

export const PAYMENT_MODES = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
];

export const VENDOR_CATEGORIES = [
  'Decorator', 'Caterer', 'Photographer', 'Videographer', 'DJ / Sound', 'Lighting',
  'Florist', 'Tent / Mandap', 'Makeup artist', 'Mehendi artist', 'Band / Dhol',
  'Venue', 'Transport', 'Printing', 'Anchor / Host', 'Other',
];

export const SERVICE_UNITS = ['lump sum', 'per plate', 'per person', 'per day', 'per hour', 'per piece', 'per set'];

export function statusInfo(list, value) {
  return list.find((s) => s.value === value) || { label: value || '-', color: 'bg-slate-100 text-slate-700' };
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function money(n) {
  const v = Number(n || 0);
  return '₹' + inr.format(Math.round(v * 100) / 100);
}

export function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

// Dates are stored as 'YYYY-MM-DD' strings. These helpers avoid timezone shifts.
export function todayISO() {
  const d = new Date();
  return toISO(d);
}

export function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISO(dt);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function fmtDate(iso, withDay = false) {
  if (!iso) return '-';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const base = `${d} ${MONTHS[m - 1]} ${y}`;
  return withDay ? `${WEEKDAYS[dt.getDay()]}, ${base}` : base;
}

export function monthName(m) {
  return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
}

export function daysFromToday(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const a = new Date(y, m - 1, d);
  const t = new Date();
  const b = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((a - b) / 86400000);
}

// Amount of one quotation line: qty x rate when both are given, otherwise the typed amount
export function itemAmount(it) {
  const q = num(it.quantity), r = num(it.rate);
  if (q > 0 && r > 0) return q * r;
  return num(it.amount);
}

// Quotation maths: subtotal -> minus discount -> plus GST
export function quoteTotals(items, discount, gstPercent) {
  const subtotal = (items || []).reduce((s, it) => s + itemAmount(it), 0);
  const disc = Math.min(num(discount), subtotal);
  const taxable = subtotal - disc;
  const gst = (taxable * num(gstPercent)) / 100;
  const total = taxable + gst;
  return { subtotal, discount: disc, taxable, gst, total };
}

// Indian number format without the rupee sign: 646300 -> 6,46,300
export function amountIN(n) {
  return inr.format(Math.round(num(n) * 100) / 100);
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// "27th – 28th Feb. 2026" style date text for quotations
export function dateRangeText(start, end) {
  if (!start) return '';
  const [y1, m1, d1] = start.split('-').map(Number);
  if (!end || end === start) return `${ordinal(d1)} ${MONTHS[m1 - 1]}. ${y1}`;
  const [y2, m2, d2] = end.split('-').map(Number);
  if (y1 === y2 && m1 === m2) return `${ordinal(d1)} – ${ordinal(d2)} ${MONTHS[m1 - 1]}. ${y1}`;
  if (y1 === y2) return `${ordinal(d1)} ${MONTHS[m1 - 1]}. – ${ordinal(d2)} ${MONTHS[m2 - 1]}. ${y1}`;
  return `${ordinal(d1)} ${MONTHS[m1 - 1]}. ${y1} – ${ordinal(d2)} ${MONTHS[m2 - 1]}. ${y2}`;
}

export const QUOTE_SECTIONS = [
  'Catering', 'Decoration', 'Light', 'Sound', 'Banner', 'Couple Entry', 'Garland', 'Band & Ghoda',
  'Akshada Potali', 'Rangoli', 'Anchor', 'Stages', 'Widhi Material', 'Fete', 'Photography', 'DJ', 'Other',
];

// WhatsApp link. Indian 10-digit numbers get +91 added.
export function whatsappLink(phone, text) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) digits = '91' + digits;
  if (digits.length === 11 && digits.startsWith('0')) digits = '91' + digits.slice(1);
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text || '')}`;
}

export function telLink(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;
}

// Default terms printed on every new quotation (admin can change them in Settings)
export const DEFAULT_TERMS = "1. Validity: This quotation is valid for 15 days from the date it was issued. After that, prices may change depending on vendor rates and availability.\n2. Postponement: You may move the event to a new date once without extra charge, if you tell us at least 15 days before the original date and the new date is available. Any price difference on the new date applies.\n3. Venue and permissions: The client must arrange venue permissions, police or society permissions, and any music or sound licences, unless this quotation says otherwise.\n4. Damages: The client is responsible for any damage or loss to décor, props, equipment or rented items caused by guests.\n5. Photography and promotion: We may use photos of our décor and setup on our website and social media, unless the client asks us in writing not to.\n6. Final décor: Flowers, fabrics and colours may vary slightly from reference images, depending on what is in season and available.\n7. Acceptance: Paying the advance means the client accepts all of these terms and conditions.";

// 6,46,300 -> "Six Lakh Forty Six Thousand Three Hundred Rupees Only"
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}

export function amountInWords(amount) {
  let n = Math.round(num(amount));
  if (n === 0) return 'Zero Rupees Only';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  const hundred = Math.floor(n / 100); n %= 100;
  if (crore) parts.push(`${crore >= 100 ? amountInWords(crore).replace(' Rupees Only', '') : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (n) parts.push(twoDigits(n));
  return `${parts.join(' ')} Rupees Only`;
}
