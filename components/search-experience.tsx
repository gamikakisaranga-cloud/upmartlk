'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Filter, LoaderCircle, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { DISTRICTS_BY_PROVINCE, PROVINCES } from '@/lib/locations';
import { useLanguage } from '@/components/language-provider';
import { getCategoryNameKey } from '@/lib/i18n';
import { getListingConditionOptions } from '@/lib/listing-display';
import { getVehicleMakes, getVehicleModels } from '@/lib/vehicle-catalog';
import { VehicleCatalogSelect } from '@/components/vehicle-catalog-select';

type AttributeField = {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  suffix?: string;
};
type Subcategory = { id: string; name: string; slug: string; attributeSchema: AttributeField[] };
type Category = { id: string; name: string; slug: string; subcategories: Subcategory[] };
type Suggestion = { kind: 'category' | 'subcategory' | 'listing'; label: string; category?: string; subcategory?: string; href?: string; parent?: string };
type SearchResponse = {
  data: ListingCardData[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

const initialKeys = ['q', 'category', 'subcategory', 'province', 'district', 'city', 'minPrice', 'maxPrice', 'condition', 'sort', 'verified', 'dateFrom', 'dateTo', 'minYear', 'maxYear', 'minMileage', 'maxMileage'];

function readFilters(search: string) {
  const params = new URLSearchParams(search);
  const values: Record<string, string> = {};
  for (const key of initialKeys) {
    const value = params.get(key);
    if (value) values[key] = value;
  }
  for (const [key, value] of params.entries()) {
    if ((key.startsWith('attr[') || key.startsWith('attr.')
      || key.startsWith('minAttr[') || key.startsWith('maxAttr[')) && value) values[key] = value;
  }
  return values;
}

function serializeFilters(filters: Record<string, string>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim());
  }
  return params;
}

function humanize(key: string, categories: Category[]) {
  if (key === 'q') return 'Search';
  if (key === 'category') return 'Category';
  if (key === 'subcategory') return 'Subcategory';
  if (key === 'province' || key === 'district' || key === 'city') return key[0].toUpperCase() + key.slice(1);
  if (key === 'minPrice') return 'Minimum price';
  if (key === 'maxPrice') return 'Maximum price';
  if (key === 'dateFrom') return 'Listed from';
  if (key === 'dateTo') return 'Listed through';
  if (key === 'minYear') return 'Year from';
  if (key === 'maxYear') return 'Year to';
  if (key === 'minMileage') return 'Mileage from';
  if (key === 'maxMileage') return 'Mileage to';
  if (key === 'condition') return 'Condition';
  if (key === 'verified') return 'Verified seller';
  const attribute = /^attr\[(.+)\]$/.exec(key)?.[1] ?? /^attr\.(.+)$/.exec(key)?.[1];
  if (attribute) {
    const field = categories.flatMap((category) => category.subcategories).flatMap((subcategory) => subcategory.attributeSchema)
      .find((item) => item.key === attribute);
    return field?.label ?? attribute;
  }
  const attributeRange = /^(?:minAttr|maxAttr)\[(.+)\]$/.exec(key)?.[1];
  if (attributeRange) {
    const field = categories.flatMap((category) => category.subcategories).flatMap((subcategory) => subcategory.attributeSchema)
      .find((item) => item.key === attributeRange);
    return `${key.startsWith('min') ? 'Minimum' : 'Maximum'} ${field?.label ?? attributeRange}`;
  }
  return key;
}

export function SearchExperience() {
  const { locale, t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [results, setResults] = useState<ListingCardData[]>([]);
  const [pagination, setPagination] = useState<SearchResponse['pagination']>({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestionError, setSuggestionError] = useState('');
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  useEffect(() => {
    setDraft(readFilters(queryString));
  }, [queryString]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/categories', { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? 'Could not load categories.');
        setCategories(payload.data.map((category: Category) => ({
          ...category,
          subcategories: category.subcategories.map((subcategory) => ({
            ...subcategory,
            attributeSchema: typeof subcategory.attributeSchema === 'string'
              ? JSON.parse(subcategory.attributeSchema)
              : subcategory.attributeSchema ?? [],
          })),
        })));
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name !== 'AbortError') setError(cause.message);
      })
      .finally(() => setCategoryLoading(false));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/listings?${queryString}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? 'Could not load listings.');
        return payload as SearchResponse;
      })
      .then((payload) => {
        setResults(payload.data);
        setPagination(payload.pagination);
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name !== 'AbortError') setError(cause.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [queryString]);

  useEffect(() => {
    const q = draft.q?.trim() ?? '';
    if (q.length < 2) {
      setSuggestions([]);
      setSuggestionError('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/listings/suggestions?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then(async (response) => {
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error ?? 'Suggestions unavailable.');
          setSuggestions(payload.data);
          setSuggestionError('');
        })
        .catch((cause: unknown) => {
          if (cause instanceof Error && cause.name !== 'AbortError') {
            setSuggestions([]);
            setSuggestionError(cause.message);
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft.q]);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.slug === draft.category),
    [categories, draft.category],
  );
  const selectedSubcategory = useMemo(
    () => selectedCategory?.subcategories.find((subcategory) => subcategory.slug === draft.subcategory),
    [selectedCategory, draft.subcategory],
  );
  const attributes = selectedSubcategory?.attributeSchema ?? [];
  const searchAttributes = selectedCategory?.slug === 'vehicles'
    ? [
      { key: 'make', label: 'Make', type: 'text' as const },
      { key: 'model', label: 'Model', type: 'text' as const },
      ...attributes.filter((field) => field.key !== 'make' && field.key !== 'model'),
    ]
    : attributes;
  const conditionOptions = getListingConditionOptions(selectedCategory?.slug);
  const districts = draft.province ? DISTRICTS_BY_PROVINCE[draft.province] ?? [] : [];

  const navigate = useCallback((params: URLSearchParams, replace = false) => {
    params.delete('page');
    const href = params.size ? `/ads?${params.toString()}` : '/ads';
    if (replace) router.replace(href, { scroll: false });
    else router.push(href);
  }, [router]);

  function updateDraft(key: string, value: string) {
    setDraft((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    setValidationError('');
  }

  function updateVehicleFilter(key: string, value: string) {
    setDraft((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      if (key === 'attr[make]') delete next['attr[model]'];
      return next;
    });
    setValidationError('');
  }

  function applyFilters(event?: FormEvent) {
    event?.preventDefault();
    const min = Number(draft.minPrice);
    const max = Number(draft.maxPrice);
    if (draft.minPrice && (!Number.isFinite(min) || min < 0) || draft.maxPrice && (!Number.isFinite(max) || max < 0)) {
      setValidationError(t('search.minimumPriceError'));
      return;
    }
    if (draft.minPrice && draft.maxPrice && min > max) {
      setValidationError(t('search.priceOrderError'));
      return;
    }
    for (const [minKey, maxKey] of [['minYear', 'maxYear'], ['minMileage', 'maxMileage']]) {
      if (draft[minKey] && draft[maxKey] && Number(draft[minKey]) > Number(draft[maxKey])) {
        setValidationError(`${humanize(minKey, categories)} cannot exceed ${humanize(maxKey, categories).toLowerCase()}.`);
        return;
      }
    }
    setSuggestionsOpen(false);
    navigate(serializeFilters(draft));
    setMobileFiltersOpen(false);
  }

  function clearAll() {
    setDraft({});
    setValidationError('');
    setSuggestions([]);
    setSuggestionsOpen(false);
    navigate(new URLSearchParams());
    setMobileFiltersOpen(false);
  }

  function selectSuggestion(suggestion: Suggestion) {
    if (suggestion.kind === 'listing' && suggestion.href) {
      router.push(`${suggestion.href}?returnTo=${encodeURIComponent(`/ads${queryString ? `?${queryString}` : ''}`)}`);
      setSuggestionsOpen(false);
      return;
    }
    const next: Record<string, string> = { q: draft.q ?? '' };
    if (suggestion.category) next.category = suggestion.category;
    if (suggestion.subcategory) next.subcategory = suggestion.subcategory;
    setDraft(next);
    setSuggestionsOpen(false);
    navigate(serializeFilters(next));
  }

  function removeChip(key: string) {
    const params = new URLSearchParams(queryString);
    params.delete(key);
    if (key === 'category') {
      params.delete('subcategory');
      for (const name of [...params.keys()]) if (name.startsWith('attr[') || name.startsWith('attr.')) params.delete(name);
      for (const name of ['minYear', 'maxYear', 'minMileage', 'maxMileage']) params.delete(name);
    }
    if (key === 'subcategory') {
      for (const name of [...params.keys()]) if (name.startsWith('attr[') || name.startsWith('attr.')) params.delete(name);
      for (const name of ['minYear', 'maxYear', 'minMileage', 'maxMileage']) params.delete(name);
    }
    navigate(params);
  }

  function setPage(page: number) {
    const params = new URLSearchParams(queryString);
    if (page <= 1) params.delete('page');
    else params.set('page', String(page));
    const href = params.size ? `/ads?${params.toString()}` : '/ads';
    router.push(href, { scroll: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setCategory(slug: string) {
    const next = { ...draft };
    delete next.subcategory;
    for (const key of Object.keys(next)) {
      if (key.startsWith('attr[') || key.startsWith('attr.')) delete next[key];
    }
    for (const key of ['minYear', 'maxYear', 'minMileage', 'maxMileage']) delete next[key];
    if (slug) next.category = slug;
    else delete next.category;
    setDraft(next);
  }

  function setSubcategory(slug: string) {
    const next = { ...draft };
    for (const key of Object.keys(next)) {
      if (key.startsWith('attr[') || key.startsWith('attr.')) delete next[key];
    }
    for (const key of ['minYear', 'maxYear', 'minMileage', 'maxMileage']) delete next[key];
    if (slug) next.subcategory = slug;
    else delete next.subcategory;
    setDraft(next);
  }

  const filterControls = <form onSubmit={applyFilters} className="space-y-5">
    <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-extrabold text-mart"><Filter size={17} /> {t('search.filters')}</h2><button type="button" onClick={clearAll} className="text-xs font-bold text-amber-700 hover:text-amber-900">{t('search.reset')}</button></div>
    <label className="block"><span className="label-base">{t('search.category')}</span><select className="input-base" value={draft.category ?? ''} onChange={(event) => setCategory(event.target.value)}><option value="">{t('search.allCategories')}</option>{categories.map((category) => { const nameKey = getCategoryNameKey(category.slug); return <option key={category.id} value={category.slug}>{nameKey ? t(nameKey) : category.name}</option>; })}</select></label>
    {selectedCategory && <label className="block"><span className="label-base">{t('search.subcategory')}</span><select className="input-base" value={draft.subcategory ?? ''} onChange={(event) => setSubcategory(event.target.value)}><option value="">{t('search.allSubcategories')}</option>{selectedCategory.subcategories.map((subcategory) => <option key={subcategory.id} value={subcategory.slug}>{subcategory.name}</option>)}</select></label>}

    <fieldset className="space-y-3"><legend className="label-base">{t('search.location')}</legend>
      <label className="block"><span className="sr-only">Province</span><select className="input-base" value={draft.province ?? ''} onChange={(event) => { updateDraft('province', event.target.value); updateDraft('district', ''); }}><option value="">{t('search.allProvinces')}</option>{PROVINCES.map((province) => <option key={province}>{province}</option>)}</select></label>
      <label className="block"><span className="sr-only">District</span><select className="input-base" value={draft.district ?? ''} disabled={!draft.province} onChange={(event) => updateDraft('district', event.target.value)}><option value="">{draft.province ? t('search.allDistricts') : t('search.selectProvince')}</option>{districts.map((district) => <option key={district}>{district}</option>)}</select></label>
      <label className="block"><span className="sr-only">{t('search.cityArea')}</span><input className="input-base" value={draft.city ?? ''} onChange={(event) => updateDraft('city', event.target.value)} placeholder={t('search.cityArea')} /></label>
    </fieldset>

    <fieldset className="space-y-3"><legend className="label-base">{t('search.price')}</legend><div className="grid grid-cols-2 gap-2"><label><span className="sr-only">{t('search.minimum')}</span><input className="input-base" type="number" min="0" inputMode="numeric" value={draft.minPrice ?? ''} onChange={(event) => updateDraft('minPrice', event.target.value)} placeholder={t('search.minimum')} /></label><label><span className="sr-only">{t('search.maximum')}</span><input className="input-base" type="number" min="0" inputMode="numeric" value={draft.maxPrice ?? ''} onChange={(event) => updateDraft('maxPrice', event.target.value)} placeholder={t('search.maximum')} /></label></div></fieldset>

    <label className="block"><span className="label-base">{t('search.condition')}</span><select className="input-base" value={draft.condition ?? ''} onChange={(event) => updateDraft('condition', event.target.value)}><option value="">{t('search.anyCondition')}</option>{conditionOptions.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</select></label>
    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={draft.verified === 'true'} onChange={(event) => updateDraft('verified', event.target.checked ? 'true' : '')} className="h-4 w-4 accent-[#FFC000]" />{t('search.verified')}</label>
    <fieldset className="space-y-3"><legend className="label-base">{t('search.dateListed')}</legend><label className="block"><span className="sr-only">{t('search.listedFrom')}</span><input className="input-base" type="date" value={draft.dateFrom ?? ''} onChange={(event) => updateDraft('dateFrom', event.target.value)} /></label><label className="block"><span className="sr-only">{t('search.listedThrough')}</span><input className="input-base" type="date" value={draft.dateTo ?? ''} onChange={(event) => updateDraft('dateTo', event.target.value)} /></label></fieldset>

    {searchAttributes.length > 0 && <fieldset className="space-y-3 border-t border-slate-100 pt-4"><legend className="label-base">{selectedSubcategory?.name ?? selectedCategory?.name} details</legend>
      {searchAttributes.map((field) => {
        const keyLower = field.key.toLowerCase();
        if (field.type === 'number') {
          const isYear = keyLower === 'year';
          const isMileage = keyLower.includes('mileage');
          const minKey = isYear ? 'minYear' : isMileage ? 'minMileage' : `minAttr[${field.key}]`;
          const maxKey = isYear ? 'maxYear' : isMileage ? 'maxMileage' : `maxAttr[${field.key}]`;
          return <div key={field.key}><span className="label-base">{field.label} range</span><div className="grid grid-cols-2 gap-2"><input className="input-base" type="number" min="0" inputMode="numeric" aria-label={`Minimum ${field.label}`} placeholder="Min" value={draft[minKey] ?? ''} onChange={(event) => updateDraft(minKey, event.target.value)} /><input className="input-base" type="number" min="0" inputMode="numeric" aria-label={`Maximum ${field.label}`} placeholder="Max" value={draft[maxKey] ?? ''} onChange={(event) => updateDraft(maxKey, event.target.value)} /></div></div>;
        }
        const key = `attr[${field.key}]`;
        const hasVehicleSuggestions = selectedCategory?.slug === 'vehicles' && (field.key === 'make' || field.key === 'model');
        const suggestions = hasVehicleSuggestions
          ? field.key === 'make'
            ? getVehicleMakes(selectedSubcategory?.slug)
            : getVehicleModels(selectedSubcategory?.slug, draft['attr[make]'] ?? '')
          : [];
        return <label key={field.key} className="block"><span className="label-base">{field.label}{field.suffix ? ` (${field.suffix})` : ''}</span>{field.type === 'select' ? <select className="input-base" value={draft[key] ?? ''} onChange={(event) => updateDraft(key, event.target.value)}><option value="">Any</option>{(field.options ?? []).map((option) => <option key={option}>{option}</option>)}</select> : hasVehicleSuggestions
          ? <VehicleCatalogSelect
            key={`${field.key}-${field.key === 'model' ? draft['attr[make]'] ?? '' : ''}`}
            value={draft[key] ?? ''}
            options={suggestions}
            placeholder={`Any ${field.label.toLowerCase()}`}
            customPlaceholder={`Enter a custom ${field.label.toLowerCase()}`}
            onChange={(value) => updateVehicleFilter(key, value)}
          />
          : <input className="input-base" type="text" value={draft[key] ?? ''} onChange={(event) => updateDraft(key, event.target.value)} placeholder={`Any ${field.label.toLowerCase()}`} />}</label>;
      })}
    </fieldset>}

    {validationError && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{validationError}</p>}
    <button type="submit" className="btn-primary w-full py-3"><Search size={16} /> {t('search.applyFilters')}</button>
  </form>;

  const selected = readFilters(queryString);
  const chips = Object.entries(selected).filter(([key, value]) => key !== 'sort' && key !== 'page' && key !== 'limit' && Boolean(value));
  const categoryLabel = categories.find((category) => category.slug === selected.category)?.name;
  const subcategoryLabel = categories.flatMap((category) => category.subcategories).find((subcategory) => subcategory.slug === selected.subcategory)?.name;

  return <main className="container-page min-h-[650px] py-8 sm:py-11">
    <div className="mb-6"><p className="section-kicker">{t('search.kicker')}</p><h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">{t('search.title')}</h1><p className="mt-2 text-sm text-slate-500">{t('search.description')}</p></div>
    <form onSubmit={applyFilters} className="relative z-20 mb-5 flex gap-2">
      <div className="relative min-w-0 flex-1">
        <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 shadow-[0_3px_14px_rgba(30,35,42,.035)]"><Search size={18} className="shrink-0 text-slate-400" /><input className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none sm:text-sm" value={draft.q ?? ''} onFocus={() => setSuggestionsOpen(true)} onChange={(event) => { updateDraft('q', event.target.value); setSuggestionsOpen(true); }} placeholder={t('search.placeholder')} aria-label={t('header.searchListings')} /><button type="button" aria-label={t('search.clear')} onClick={() => { updateDraft('q', ''); setSuggestions([]); }} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={16} /></button></div>
        {suggestionsOpen && (suggestions.length > 0 || suggestionError) && <div className="absolute left-0 right-0 top-full mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-lift">
          {suggestions.map((suggestion, index) => <button type="button" key={`${suggestion.kind}-${suggestion.label}-${index}`} onClick={() => selectSuggestion(suggestion)} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm hover:bg-amber-50"><span className="min-w-0 truncate font-semibold text-mart">{suggestion.label}<span className="ml-2 text-xs font-normal text-slate-400">{suggestion.kind === 'category' ? t('search.categoryType') : suggestion.kind === 'subcategory' ? suggestion.parent : t('search.listingType')}</span></span><Search size={14} className="shrink-0 text-slate-400" /></button>)}
          {suggestionError && <p className="px-3 py-2 text-xs text-rose-700">{suggestionError}</p>}
        </div>}
      </div>
      <button type="submit" onClick={() => setSuggestionsOpen(false)} className="btn-primary px-4 sm:px-6"><Search size={17} /><span className="hidden sm:inline">{t('header.search')}</span></button>
    </form>
    {suggestionsOpen && <button aria-label={t('search.closeSuggestions')} className="fixed inset-0 z-10 cursor-default" onClick={() => setSuggestionsOpen(false)} />}

    {chips.length > 0 && <div className="mb-5 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs font-bold text-slate-500">{t('search.activeFilters')}</span>{chips.map(([key, value]) => {
      const label = key === 'category' ? categoryLabel ?? value : key === 'subcategory' ? subcategoryLabel ?? value : key === 'condition' ? value.replaceAll('_', ' ') : key === 'verified' ? 'Verified sellers' : `${humanize(key, categories)}: ${value}`;
      return <button key={key} onClick={() => removeChip(key)} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"><span className="truncate">{label}</span><X size={13} className="shrink-0" /></button>;
    })}<button onClick={clearAll} className="px-2 py-1.5 text-xs font-extrabold text-slate-500 underline underline-offset-2 hover:text-mart">{t('search.clearAll')}</button></div>}

    <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_14px_rgba(30,35,42,.025)] lg:block">
        {categoryLoading ? <p className="text-sm text-slate-500">{t('search.loadingFilters')}</p> : filterControls}
      </aside>
      <section className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><button onClick={() => setMobileFiltersOpen(true)} className="btn-secondary px-3 py-2.5 lg:hidden"><SlidersHorizontal size={16} /> {t('search.filters')}</button><p className="text-sm text-slate-600">{loading ? t('search.searching') : <><strong className="font-extrabold text-mart">{pagination.total.toLocaleString(`${locale}-LK`)}</strong> {pagination.total === 1 ? t('search.listing') : t('search.listings')}</>}</p></div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-500">{t('search.sort')}
            <select value={draft.sort ?? (selected.q ? 'relevance' : 'newest')} onChange={(event) => { const params = new URLSearchParams(queryString); if (event.target.value === 'newest' && !selected.q) params.delete('sort'); else params.set('sort', event.target.value); navigate(params); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 outline-none focus:border-amber-300"><option value="relevance" disabled={!selected.q}>{t('search.relevance')}</option><option value="newest">{t('search.newest')}</option><option value="oldest">{t('search.oldest')}</option><option value="price_asc">{t('search.priceLowHigh')}</option><option value="price_desc">{t('search.priceHighLow')}</option><option value="popular">{t('search.mostViewed')}</option></select>
          </label>
        </div>

        {error && <div role="alert" className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {loading && <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> {t('search.searchingLive')}</div>}
        {!loading && !error && results.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><MapPin size={23} /></span><h2 className="mt-4 text-lg font-extrabold text-mart">{t('search.noMatches')}</h2><p className="mt-2 text-sm text-slate-500">{t('search.broader')}</p><button onClick={clearAll} className="btn-secondary mt-5">{t('search.clearFilters')}</button></div>}
        {!loading && results.length > 0 && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{results.map((item, index) => <ListingCard key={item.id} item={item} index={index} returnTo={`/ads${queryString ? `?${queryString}` : ''}`} />)}</div>}
        {!loading && pagination.totalPages > 1 && <nav aria-label="Listing pages" className="mt-8 flex flex-wrap items-center justify-center gap-2"><button disabled={pagination.page <= 1} onClick={() => setPage(pagination.page - 1)} className="btn-secondary disabled:opacity-40">{t('search.previous')}</button><span className="px-2 text-xs font-bold text-slate-500">{t('search.page')} {pagination.page} {t('search.of')} {pagination.totalPages}</span><button disabled={pagination.page >= pagination.totalPages} onClick={() => setPage(pagination.page + 1)} className="btn-secondary disabled:opacity-40">{t('search.next')}</button></nav>}
      </section>
    </div>

    {mobileFiltersOpen && <div className="fixed inset-0 z-[70] flex justify-end bg-mart/45 lg:hidden"><button aria-label={t('search.filterListings')} onClick={() => setMobileFiltersOpen(false)} className="absolute inset-0 cursor-default" /><section className="relative flex h-full w-full max-w-md flex-col bg-white shadow-lift"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h2 className="font-extrabold text-mart">{t('search.filterListings')}</h2><button onClick={() => setMobileFiltersOpen(false)} aria-label={t('search.filterListings')} className="rounded-lg p-2 hover:bg-slate-100"><X size={19} /></button></div><div className="flex-1 overflow-y-auto p-5">{categoryLoading ? <LoaderCircle className="animate-spin" /> : filterControls}</div></section></div>}
  </main>;
}
