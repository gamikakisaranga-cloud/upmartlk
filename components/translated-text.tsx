'use client';

import { useLanguage } from '@/components/language-provider';
import type { TranslationKey } from '@/lib/i18n';

export function TranslatedText({ id }: { id: TranslationKey }) {
  const { t } = useLanguage();
  return <>{t(id)}</>;
}
