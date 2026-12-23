'use client';

import { SessionProvider } from 'next-auth/react';
import { SessionIdleTimeout } from '@/components/session-idle-timeout';
import { LanguageProvider } from '@/components/language-provider';
import type { Locale } from '@/lib/i18n';

export function Providers({ children, initialLocale }: { children: React.ReactNode; initialLocale: Locale }) {
  return <SessionProvider><LanguageProvider initialLocale={initialLocale}><SessionIdleTimeout />{children}</LanguageProvider></SessionProvider>;
}
