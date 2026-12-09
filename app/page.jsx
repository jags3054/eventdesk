// Public company website at /
import { Cinzel, Cormorant_Garamond, Jost } from 'next/font/google';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/env';
import Site from '@/components/site/Site';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['300', '400', '500', '600'], style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const display = Cinzel({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-display', display: 'swap' });
const sans = Jost({ subsets: ['latin'], weight: ['300', '400', '500', '600'], variable: '--font-sans', display: 'swap' });

export const revalidate = 60; // refresh website content every minute

async function loadSite() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    const { data } = await sb.rpc('get_public_site', { p_business: process.env.NEXT_PUBLIC_BUSINESS_ID || null });
    return data || null;
  } catch {
    return null;
  }
}

export async function generateMetadata() {
  const s = await loadSite();
  const name = s?.business_name || 'Elegance';
  const tagline = s?.tagline || 'Events & Wedding Planners';
  const city = s?.site_city || 'Solapur';
  return {
    title: `${name} ${tagline} | ${city}`,
    description: s?.site_hero_subtitle || `${name} plans weddings, receptions, haldi, sangeet, birthdays and corporate events in ${city}: décor, catering, light & sound under one roof.`,
  };
}

export default async function Home() {
  const site = await loadSite();
  return (
    <div className={`${serif.variable} ${sans.variable} ${display.variable}`}>
      <Site site={site} />
    </div>
  );
}
