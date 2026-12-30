'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { recordDeviceView } from '@/lib/device-view';

export function ShopViewCounter({ slug, initialViewsCount }: { slug: string; initialViewsCount: number }) {
  const [viewsCount, setViewsCount] = useState(initialViewsCount);
  const trackedShop = useRef<string | null>(null);

  useEffect(() => {
    setViewsCount(initialViewsCount);
    if (trackedShop.current === slug) return;
    trackedShop.current = slug;

    void recordDeviceView(`/api/shops/${encodeURIComponent(slug)}/view`)
      .then(setViewsCount)
      .catch((error: unknown) => console.error('Could not record shop view.', error));
  }, [initialViewsCount, slug]);

  return <div className="flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500" aria-live="polite">
    <Eye size={15} />{viewsCount.toLocaleString()} views
  </div>;
}
