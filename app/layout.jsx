import './globals.css';
import AppShell from '@/components/AppShell';

export const metadata = {
  title: 'EventDesk',
  description: 'Enquiries, quotations, follow-ups and bookings for event management',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export const viewport = { themeColor: '#be185d', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
