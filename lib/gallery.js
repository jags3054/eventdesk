// Website event albums: the photos of one event, cover first.
export function albumPhotos(g) {
  const list = [...(g?.photos || [])];
  if (g?.image_url && !list.includes(g.image_url)) list.unshift(g.image_url);
  return [...new Set(list.filter(Boolean))];
}

// "Feb 2026" style date for an event
export function eventMonth(d) {
  if (!d) return '';
  const dt = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// The service cards in "What we celebrate". The key is how a service photo is stored.
export const SERVICE_SLOTS = [
  { key: 'weddings', title: 'Weddings' },
  { key: 'haldi', title: 'Haldi' },
  { key: 'mehendi', title: 'Mehendi' },
  { key: 'sangeet', title: 'Sangeet' },
  { key: 'receptions', title: 'Receptions' },
  { key: 'engagements', title: 'Engagements' },
  { key: 'birthdays', title: 'Birthdays & baby showers' },
  { key: 'corporate', title: 'Corporate events' },
];
