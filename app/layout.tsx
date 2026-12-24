import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { cookies } from 'next/headers';
import { isLocale, type Locale } from '@/lib/i18n';
import { Inter, Noto_Sans_Sinhala, Noto_Sans_Tamil } from 'next/font/google';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const notoSansSinhala = Noto_Sans_Sinhala({
  subsets: ['sinhala'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-sinhala',
  display: 'swap',
});
const notoSansTamil = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-tamil',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'UpMart.lk — Find it. Sell it. Move up.', template: '%s | UpMart.lk' },
  description: 'Sri Lanka’s friendly free classifieds marketplace. Discover vehicles, property, electronics, fashion, services, jobs and more.',
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? 'http://localhost:3000'),
  openGraph: { title: 'UpMart.lk', description: 'Discover more. Sell for free.', type: 'website', siteName: 'UpMart.lk' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const savedLocale = cookies().get('upmart-locale')?.value;
  const locale: Locale = isLocale(savedLocale) ? savedLocale : 'en';
  return <html lang={locale} className={`${inter.variable} ${notoSansSinhala.variable} ${notoSansTamil.variable}`}><body><Providers initialLocale={locale}><Header /><main>{children}</main><Footer /></Providers></body></html>;
}
