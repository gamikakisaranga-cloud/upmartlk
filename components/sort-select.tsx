'use client';

import { useRouter, useSearchParams } from 'next/navigation';

export function SortSelect() {
  const router = useRouter();
  const params = useSearchParams();
  const value = params.get('sort') ?? 'newest';
  function change(nextValue: string) {
    const next = new URLSearchParams(params.toString());
    if (nextValue === 'newest') next.delete('sort'); else next.set('sort', nextValue);
    next.delete('page');
    router.push(`/ads?${next.toString()}`);
  }
  return <select aria-label="Sort listings" value={value} onChange={(event) => change(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 outline-none focus:border-amber-300"><option value="newest">Newest first</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="popular">Most viewed</option></select>;
}
