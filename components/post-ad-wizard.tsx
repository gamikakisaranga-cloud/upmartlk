'use client';

import { useEffect, useMemo, useState, type DragEvent, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CheckCircle2, ChevronDown, CloudUpload, ImagePlus, LoaderCircle, MapPin, ShieldCheck, X } from 'lucide-react';
import { DISTRICTS_BY_PROVINCE, PROVINCES } from '@/lib/locations';
import { getListingAttributes, getListingConditionOptions } from '@/lib/listing-display';
import { getVehicleMakes, getVehicleModels } from '@/lib/vehicle-catalog';
import { VehicleCatalogSelect } from '@/components/vehicle-catalog-select';
import { getCategoryNameKey } from '@/lib/i18n';
import type { TranslationKey } from '@/lib/i18n';
import { useLanguage } from '@/components/language-provider';

type AttributeField = { key: string; label: string; type: 'text' | 'number' | 'select'; required?: boolean; options?: string[]; suffix?: string; min?: number };
type Subcategory = { id: string; name: string; slug: string; attributeSchema: unknown };
type Category = { id: string; name: string; slug: string; subcategories: Subcategory[] };
type FormState = {
  title: string; description: string; categoryId: string; subcategoryId: string; price: string; condition: string;
  province: string; district: string; city: string; contactPhone: string; allowWhatsApp: boolean; dynamicAttributes: Record<string, string>;
};

const STEPS: { title: TranslationKey; description: TranslationKey }[] = [
  { title: 'post.category', description: 'post.categoryHint' },
  { title: 'post.details', description: 'post.detailsHint' },
  { title: 'post.photos', description: 'post.photosHint' },
  { title: 'post.location', description: 'post.locationHint' },
];
const CREATE_STEP_TITLES: TranslationKey[] = ['post.categoryStep', 'post.details', 'post.photosStep', 'post.locationStep'];
const EDIT_STEP_TITLES: TranslationKey[] = ['post.category', 'post.editDetailsStep', 'post.currentPhotosStep', 'post.locationStep'];
const CREATE_STEP_HINTS: TranslationKey[] = ['post.categoryStepHint', 'post.detailsStepHint', 'post.photosStepHint', 'post.locationStepHint'];
const EDIT_STEP_HINTS: TranslationKey[] = ['post.editCategoryHint', 'post.editDetailsHint', 'post.currentPhotosHint', 'post.editLocationHint'];

const emptyForm: FormState = { title: '', description: '', categoryId: '', subcategoryId: '', price: '', condition: 'GOOD', province: '', district: '', city: '', contactPhone: '', allowWhatsApp: true, dynamicAttributes: {} };

type ExistingImage = { id: string; url: string; altText?: string | null };

export function PostAdWizard({ listingId }: { listingId?: string }) {
  const { data: session } = useSession();
  const { t } = useLanguage();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [files, setFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<ExistingImage[]>([]);
  const [listingLoading, setListingLoading] = useState(Boolean(listingId));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [success, setSuccess] = useState('');
  const [isMember, setIsMember] = useState(false);
  const imageLimit = isMember ? 15 : 5;

  useEffect(() => {
    if (!session?.user) {
      setIsMember(false);
      return;
    }
    let alive = true;
    fetch('/api/membership-request', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json();
      })
      .then((result) => {
        if (alive) setIsMember(result?.request?.status === 'APPROVED');
      })
      .catch(() => {
        if (alive) setIsMember(false);
      });
    return () => { alive = false; };
  }, [session?.user]);

  useEffect(() => {
    let alive = true;
    fetch('/api/categories').then(async (response) => {
      if (!response.ok) throw new Error('Categories could not be loaded. Make sure MySQL is running and the seed command has been completed.');
      return response.json();
    }).then((result) => { if (alive) setCategories(result.data ?? []); }).catch((cause: Error) => { if (alive) setError(cause.message); }).finally(() => { if (alive) setCategoriesLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!listingId) {
      setListingLoading(false);
      return;
    }
    let alive = true;
    fetch(`/api/dashboard/listings/${encodeURIComponent(listingId)}`, { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load this ad for editing.');
        return result.data;
      })
      .then((listing) => {
        if (!alive) return;
        const attributes = getListingAttributes(listing.dynamicAttributes);
        setForm({
          title: listing.title,
          description: listing.description,
          categoryId: String(listing.categoryId),
          subcategoryId: String(listing.subcategoryId),
          price: listing.price == null ? '' : String(listing.price),
          condition: listing.condition,
          province: listing.province,
          district: listing.district,
          city: listing.city,
          contactPhone: listing.contactPhone ?? '',
          allowWhatsApp: Boolean(listing.allowWhatsApp),
          dynamicAttributes: Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, value == null ? '' : String(value)])),
        });
        setExistingImages(listing.images ?? []);
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof Error ? cause.message : 'Unable to load this ad for editing.');
      })
      .finally(() => {
        if (alive) setListingLoading(false);
      });
    return () => { alive = false; };
  }, [listingId]);

  const selectedCategory = categories.find((category) => category.id === form.categoryId);
  const selectedSubcategory = selectedCategory?.subcategories.find((subcategory) => subcategory.id === form.subcategoryId);
  const selectedCategoryNameKey = selectedCategory ? getCategoryNameKey(selectedCategory.slug) : undefined;
  const conditionOptions = getListingConditionOptions(selectedCategory?.slug);
  const attributeFields: AttributeField[] = Array.isArray(selectedSubcategory?.attributeSchema) ? selectedSubcategory!.attributeSchema as AttributeField[] : [];
  const isLandListing = selectedCategory?.slug === 'property' && selectedSubcategory?.slug === 'land';
  const visibleAttributeFields = isLandListing
    ? attributeFields.filter((field) => field.key !== 'land_size_unit')
    : attributeFields;
  const landUnit = form.dynamicAttributes.land_size_unit;
  const landPriceLabel = `${t('post.price')} · ${landUnit === 'Perch' ? t('listing.pricePerPerch').replace('{price}', '').trim() : landUnit === 'Sqft' ? t('listing.pricePerSqft').replace('{price}', '').trim() : ''}`;
  const titlePlaceholder = isLandListing
    ? `e.g. ${landUnit === 'Sqft' ? '5,000 Sqft' : '10 Perches'} residential land in Colombo`
    : selectedSubcategory
      ? `e.g. ${selectedSubcategory.name}${visibleAttributeFields.length > 0 ? ` — ${visibleAttributeFields.slice(0, 3).map((field) => field.label.toLowerCase()).join(', ')}` : ' with key details'}`
      : selectedCategory
        ? `e.g. ${selectedCategory.name} listing with key details`
        : 'e.g. A clear title with key details';
  const districts = form.province ? (DISTRICTS_BY_PROVINCE[form.province] ?? []) : [];
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) { setForm((current) => ({ ...current, [key]: value })); }
  function updateAttribute(key: string, value: string) {
    setForm((current) => {
      const dynamicAttributes = { ...current.dynamicAttributes, [key]: value };
      if (selectedCategory?.slug === 'vehicles' && key === 'make' && value !== current.dynamicAttributes.make) {
        delete dynamicAttributes.model;
      }
      return { ...current, dynamicAttributes };
    });
  }
  function addFiles(input: FileList | File[]) {
    const picked = Array.from(input).filter((file) => file.type.startsWith('image/'));
    const next = [...files, ...picked];
    if (next.length > imageLimit) setError(`You can upload up to ${imageLimit} photos${isMember ? ' with membership' : ''}.`);
    else setError('');
    setFiles(next.slice(0, imageLimit));
  }
  function onDrop(event: DragEvent<HTMLDivElement>) { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }
  function onPick(event: ChangeEvent<HTMLInputElement>) { if (event.target.files) addFiles(event.target.files); event.target.value = ''; }

  function validateStep(currentStep: number) {
    if (currentStep === 0 && (!form.categoryId || !form.subcategoryId)) return 'Select a category and a subcategory to continue.';
    if (currentStep === 1) {
      if (form.title.trim().length < 5) return 'Add a title with at least 5 characters.';
      if (form.description.trim().length < 20) return 'Write a description with at least 20 characters.';
      for (const field of attributeFields) if (field.required && !String(form.dynamicAttributes[field.key] ?? '').trim()) return `${field.label} is required.`;
      if (isLandListing && (!Number.isFinite(Number(form.dynamicAttributes.land_size)) || Number(form.dynamicAttributes.land_size) < 0.01)) return 'Enter a land size of at least 0.01.';
      if (isLandListing && landUnit !== 'Perch' && landUnit !== 'Sqft') return 'Choose whether the land price is per perch or per sqft.';
      if (form.price && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)) return 'Enter a valid price or leave it blank for negotiation.';
    }
    if (currentStep === 2 && files.length === 0 && existingImages.length === 0) return 'This ad needs at least one photo.';
    if (currentStep === 3) {
      if (!form.province || !form.district || !form.city.trim()) return 'Choose your province and district, then enter your city or area.';
      if (form.contactPhone.trim().length < 7) return 'Enter a phone number buyers can reach you on.';
    }
    return '';
  }

  function nextStep() {
    const validation = validateStep(step);
    if (validation) { setError(validation); return; }
    setError(''); setStep((current) => Math.min(STEPS.length - 1, current + 1));
  }

  async function publishAd() {
    const validation = validateStep(3);
    if (validation) { setError(validation); return; }
    if (!session?.user) {
      const callbackUrl = listingId ? `/dashboard/listings/${listingId}/edit` : '/post-ad';
      router.push(`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`);
      return;
    }
    setLoading(true); setError(''); setSuccess('');
    try {
      const payload = {
        ...form,
        title: form.title.trim(), description: form.description.trim(), price: form.price.trim() ? Number(form.price) : null,
        dynamicAttributes: form.dynamicAttributes,
      };
      let request: RequestInit;
      if (listingId) {
        request = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
      } else {
        const body = new FormData();
        body.append('data', JSON.stringify(payload));
        files.forEach((file) => body.append('images', file, file.name));
        request = { method: 'POST', body };
      }
      const response = await fetch(listingId ? `/api/dashboard/listings/${encodeURIComponent(listingId)}` : '/api/listings', request);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Your ad could not be published.');
      setSuccess(listingId ? 'Your ad has been updated. Returning to your dashboard…' : 'Your free ad is live! Taking you to the listing…');
      router.push(listingId ? '/dashboard' : `/listings/${result.data.slug}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
    } finally { setLoading(false); }
  }

  return <div className="container-page py-8 sm:py-12">
    <div className="mx-auto max-w-[920px]">
      <div className="mb-7"><Link href={listingId ? '/dashboard' : '/'} className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-mart"><ArrowLeft size={14} /> {listingId ? t('post.backDashboard') : t('post.backUpmart')}</Link><p className="section-kicker mt-6">{listingId ? t('post.manageListing') : t('post.simpleProcess')}</p><h1 className="mt-2 text-3xl font-black tracking-[-.055em] text-mart sm:text-4xl">{listingId ? t('post.editAd') : t('post.createAd')}<span className="text-amber-500">.</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">{listingId ? t('post.editDescription') : t('post.createDescription')}</p></div>
      <div className="grid gap-6 md:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="h-fit rounded-[23px] border border-slate-200 bg-white p-4 shadow-[0_3px_18px_rgba(30,35,42,.025)] md:sticky md:top-28">
          <div className="mb-4 flex items-center justify-between px-1"><span className="text-xs font-extrabold text-mart">{t('post.progress')}</span><span className="text-[11px] font-bold text-slate-400">{step + 1} {t('search.of')} 4</span></div>
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          <div className="grid grid-cols-4 gap-2 md:grid-cols-1 md:gap-1.5">{STEPS.map((item, index) => <button type="button" key={item.title} onClick={() => { if (index < step) { setStep(index); setError(''); } }} className={`flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-left transition ${step === index ? 'bg-amber-50' : index < step ? 'cursor-pointer hover:bg-slate-50' : 'cursor-default'}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${step === index ? 'bg-brand text-mart' : index < step ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>{index < step ? <Check size={15} /> : `0${index + 1}`}</span><span className="hidden min-w-0 md:block"><strong className={`block truncate text-xs font-extrabold ${step === index ? 'text-mart' : 'text-slate-500'}`}>{t(item.title)}</strong><span className="mt-0.5 block truncate text-[10px] text-slate-400">{t(item.description)}</span></span></button>)}</div>
          <div className="mt-5 hidden rounded-2xl bg-slate-50 p-3.5 md:block"><div className="flex items-center gap-2 text-xs font-extrabold text-slate-700"><ShieldCheck size={15} className="text-emerald-600" /> {t('post.freeStart')}</div><p className="mt-1.5 text-[11px] leading-5 text-slate-500">{t('post.noCheckout')}</p></div>
        </aside>

        <section className="min-w-0 rounded-[26px] border border-slate-200 bg-white p-5 shadow-soft sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4"><div><p className="text-[11px] font-black uppercase tracking-[.14em] text-amber-700">STEP 0{step + 1}</p><h2 className="mt-1.5 text-xl font-black tracking-[-.04em] text-mart">{t((listingId ? EDIT_STEP_TITLES : CREATE_STEP_TITLES)[step])}</h2><p className="mt-1.5 text-xs leading-5 text-slate-500">{t((listingId ? EDIT_STEP_HINTS : CREATE_STEP_HINTS)[step])}</p></div><span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 sm:flex">{[<BadgeCheck key="c" size={22} />, <CheckCircle2 key="d" size={22} />, <ImagePlus key="p" size={22} />, <MapPin key="l" size={22} />][step]}</span></div>

          {categoriesLoading && <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> {t('search.loadingFilters')}</div>}
          {listingLoading && <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> {t('post.editDetailsHint')}</div>}
          {!categoriesLoading && categories.length === 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">{error || 'Categories are not available.'} <span className="block mt-2 text-xs">Setup: configure DATABASE_URL, run migrations, then run <code className="rounded bg-white/75 px-1.5 py-0.5">npm run db:seed</code>.</span></div>}

          <AnimatePresence mode="wait">
            {step === 0 && <motion.div key="category" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} className="grid gap-5 sm:grid-cols-2">
              <label><span className="label-base">{t('post.mainCategory')} <span className="text-rose-500">*</span></span><div className="relative"><select className="input-base appearance-none pr-10" disabled={Boolean(listingId)} value={form.categoryId} onChange={(event) => { const categoryId = event.target.value; const category = categories.find((item) => item.id === categoryId); const options = getListingConditionOptions(category?.slug); setForm((current) => ({ ...current, categoryId, subcategoryId: '', dynamicAttributes: {}, condition: options.some((option) => option.value === current.condition) ? current.condition : 'GOOD' })); }}><option value="">{t('post.selectCategory')}</option>{categories.map((category) => { const nameKey = getCategoryNameKey(category.slug); return <option key={category.id} value={category.id}>{nameKey ? t(nameKey) : category.name}</option>; })}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div></label>
              <label><span className="label-base">{t('post.subcategory')} <span className="text-rose-500">*</span></span><div className="relative"><select className="input-base appearance-none pr-10" value={form.subcategoryId} disabled={!selectedCategory || Boolean(listingId)} onChange={(event) => { update('subcategoryId', event.target.value); update('dynamicAttributes', {}); }}><option value="">{t('post.selectSubcategory')}</option>{selectedCategory?.subcategories.map((subcategory) => <option key={subcategory.id} value={subcategory.id}>{subcategory.name}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div></label>
              {selectedCategory && <div className="sm:col-span-2 rounded-2xl border border-amber-100 bg-[#FFFBEC] p-4"><p className="text-xs font-extrabold text-mart">{t('post.category')}: {selectedCategoryNameKey ? t(selectedCategoryNameKey) : selectedCategory.name}{selectedSubcategory ? ` / ${selectedSubcategory.name}` : ''}</p><p className="mt-1 text-xs leading-5 text-slate-500">{listingId ? t('post.editCategoryHint') : t('post.fieldsBased')}</p></div>}
            </motion.div>}

            {step === 1 && <motion.div key="details" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} className="grid gap-5 sm:grid-cols-2">
              <label className="sm:col-span-2"><span className="label-base">{t('post.adTitle')} <span className="text-rose-500">*</span></span><input className="input-base" maxLength={160} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder={titlePlaceholder} /><span className="mt-1.5 block text-right text-[10px] text-slate-400">{form.title.length}/160</span></label>
              <label className="sm:col-span-2"><span className="label-base">{t('post.description')} <span className="text-rose-500">*</span></span><textarea className="input-base min-h-[130px] resize-y" maxLength={10000} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder={t('post.detailsStepHint')} /><span className="mt-1.5 block text-right text-[10px] text-slate-400">{form.description.length}/10000</span></label>
              <div className="space-y-2">
                <span className="label-base block">{isLandListing ? landPriceLabel : t('post.price')}</span>
                <div className="flex items-center gap-2">
                  <input className="input-base min-w-0 flex-1" aria-label={isLandListing ? landPriceLabel : t('post.price')} inputMode="decimal" type="number" min="0" value={form.price} onChange={(event) => update('price', event.target.value)} placeholder={t('post.priceNegotiable')} />
                  {isLandListing && <span className="shrink-0 rounded-xl bg-amber-50 px-3 py-3.5 text-xs font-extrabold text-amber-800">{landUnit === 'Perch' ? 'Per perch' : landUnit === 'Sqft' ? 'Per sqft' : 'Select unit'}</span>}
                </div>
                {isLandListing ? <fieldset aria-required="true">
                  <legend className="mb-1.5 text-[11px] font-bold text-slate-500">Set price per</legend>
                  <div className="flex gap-2">
                    {(['Perch', 'Sqft'] as const).map((unit) => <label key={unit} className="cursor-pointer">
                      <input className="peer sr-only" type="radio" name="land-price-unit" value={unit} checked={landUnit === unit} onChange={() => updateAttribute('land_size_unit', unit)} />
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition peer-checked:border-amber-300 peer-checked:bg-amber-50 peer-checked:text-amber-900">{landUnit === unit && <Check size={14} />}Per {unit === 'Perch' ? 'perch' : 'sqft'}</span>
                    </label>)}
                  </div>
                </fieldset> : <span className="block text-[10px] text-slate-400">No posting fees or payment gateway.</span>}
                {isLandListing && <span className="block text-[10px] text-slate-400">Choose whether the price is per perch or per sqft.</span>}
              </div>
              <label><span className="label-base">{t('post.condition')}</span><div className="relative"><select className="input-base appearance-none pr-10" value={form.condition} onChange={(event) => update('condition', event.target.value)}>{listingId && selectedCategory?.slug === 'vehicles' && (form.condition === 'NEW' || form.condition === 'LIKE_NEW') && <option value={form.condition} hidden>{t(form.condition === 'NEW' ? 'search.new' : 'search.likeNew')}</option>}{conditionOptions.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div></label>
              {visibleAttributeFields.length > 0 && <div className="sm:col-span-2"><div className="mb-3 border-b border-slate-100 pb-3"><h3 className="text-sm font-extrabold text-mart">{t('post.specifications')}</h3><p className="mt-1 text-xs text-slate-500">{t('post.fieldsBased')}</p></div><div className="grid gap-4 sm:grid-cols-2">{visibleAttributeFields.map((field) => {
                const hasVehicleSuggestions = selectedCategory?.slug === 'vehicles' && (field.key === 'make' || field.key === 'model');
                const suggestions = hasVehicleSuggestions
                  ? field.key === 'make'
                    ? getVehicleMakes(selectedSubcategory?.slug)
                    : getVehicleModels(selectedSubcategory?.slug, form.dynamicAttributes.make ?? '')
                  : [];
                return <label key={field.key}><span className="label-base">{field.label}{field.required && <span className="ml-1 text-rose-500">*</span>}</span>{field.type === 'select' && !(isLandListing && field.key === 'land_size') ? <div className="relative"><select className="input-base appearance-none pr-10" value={form.dynamicAttributes[field.key] ?? ''} onChange={(event) => updateAttribute(field.key, event.target.value)}><option value="">{t('post.choose')} {field.label.toLowerCase()}</option>{(field.options ?? []).map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div> : hasVehicleSuggestions
                  ? <VehicleCatalogSelect
                    key={`${field.key}-${field.key === 'model' ? form.dynamicAttributes.make ?? '' : ''}`}
                    value={form.dynamicAttributes[field.key] ?? ''}
                    options={suggestions}
                    placeholder={`Select ${field.label.toLowerCase()}`}
                    customPlaceholder={`Enter a custom ${field.label.toLowerCase()}`}
                    onChange={(value) => updateAttribute(field.key, value)}
                  />
                  : <input className="input-base" type={isLandListing && field.key === 'land_size' ? 'number' : field.type === 'number' ? 'number' : 'text'} min={isLandListing && field.key === 'land_size' ? 0.01 : field.type === 'number' ? field.min : undefined} value={form.dynamicAttributes[field.key] ?? ''} onChange={(event) => updateAttribute(field.key, event.target.value)} placeholder={field.suffix ? `Enter ${field.label.toLowerCase()} (${field.suffix})` : `Enter ${field.label.toLowerCase()}`} />}{isLandListing && field.key === 'land_size' && <span className="mt-1.5 block text-[10px] text-slate-400">{t('post.fieldsBased')}</span>}</label>;
              })}</div></div>}
            </motion.div>}

            {step === 2 && <motion.div key="photos" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}>
              {listingId ? <div className="rounded-[22px] border border-slate-200 bg-slate-50 p-5"><p className="text-sm font-extrabold text-mart">{t('post.photosWillStay')}</p><p className="mt-1 text-xs text-slate-500">{t('post.photoEditUnavailable')}</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{existingImages.map((image, index) => <div key={image.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><img src={image.url} alt={image.altText ?? `Listing photo ${index + 1}`} className="aspect-square w-full object-cover" /><span className="block px-2 py-1.5 text-[10px] font-bold text-slate-500">{t('post.photos')} {index + 1}</span></div>)}</div></div> : <>
                <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop} className={`rounded-[22px] border-2 border-dashed p-7 text-center transition sm:p-10 ${dragging ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-slate-50/70 hover:border-amber-300'}`}>
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-amber-700 shadow-sm"><CloudUpload size={25} /></span><h3 className="mt-4 text-sm font-extrabold text-mart">{t('post.dragPhotos')}</h3><p className="mt-1.5 text-xs text-slate-500">{t('post.chooseImages')}</p><label className="btn-secondary mt-4 cursor-pointer">{t('post.choosePhotos')}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onPick} className="sr-only" /></label><p className="mt-4 text-[10px] text-slate-400">JPEG, PNG or WebP · Up to {imageLimit} photos · 5 MB per photo{isMember ? ' · Member benefit' : ''}</p>
                </div>
                {files.length > 0 && <div className="mt-5"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-extrabold text-mart">{t('post.photos')} ({files.length}/{imageLimit})</p><button onClick={() => { setFiles([]); setError(''); }} className="text-xs font-bold text-rose-600 hover:text-rose-700">{t('post.removeAll')}</button></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{previews.map((preview, index) => <div key={`${files[index].name}-${index}`} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"><img src={preview} alt={`${t('post.photos')} ${index + 1}`} className="aspect-square w-full object-cover" /><span className="absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-1 text-[10px] font-bold text-white">{t('post.photos')} {index + 1}</span><button aria-label={`${t('post.removeAll')} ${index + 1}`} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-700 opacity-100 shadow-sm transition hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"><X size={14} /></button></div>)}</div></div>}
                <div className="mt-5 flex gap-3 rounded-2xl bg-amber-50 p-4"><ImagePlus size={17} className="mt-0.5 shrink-0 text-amber-700" /><p className="text-xs leading-5 text-amber-950"><strong className="font-extrabold">{t('post.photoTip')}</strong> {t('post.photoTipDescription')}</p></div>
              </>}
            </motion.div>}

            {step === 3 && <motion.div key="location" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} className="grid gap-5 sm:grid-cols-2">
              <label><span className="label-base">{t('post.province')} <span className="text-rose-500">*</span></span><div className="relative"><select className="input-base appearance-none pr-10" value={form.province} onChange={(event) => { update('province', event.target.value); update('district', ''); }}><option value="">{t('post.selectProvince')}</option>{PROVINCES.map((province) => <option key={province}>{province}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div></label>
              <label><span className="label-base">{t('post.district')} <span className="text-rose-500">*</span></span><div className="relative"><select className="input-base appearance-none pr-10" disabled={!form.province} value={form.district} onChange={(event) => update('district', event.target.value)}><option value="">{t('post.selectDistrict')}</option>{districts.map((district) => <option key={district}>{district}</option>)}</select><ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" /></div></label>
              <label className="sm:col-span-2"><span className="label-base">{t('post.cityArea')} <span className="text-rose-500">*</span></span><input className="input-base" value={form.city} onChange={(event) => update('city', event.target.value)} placeholder={t('post.cityArea')} /></label>
              <label className="sm:col-span-2"><span className="label-base">{t('post.contactPhone')} <span className="text-rose-500">*</span></span><input className="input-base" type="tel" autoComplete="tel" value={form.contactPhone} onChange={(event) => update('contactPhone', event.target.value)} placeholder="077 123 4567" /><span className="mt-1.5 block text-[10px] text-slate-400">{t('post.phoneHint')}</span></label>
              <label className="sm:col-span-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4"><input type="checkbox" checked={form.allowWhatsApp} onChange={(event) => update('allowWhatsApp', event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#FFC000]" /><span><strong className="block text-xs font-extrabold text-mart">{t('post.allowWhatsapp')}</strong><span className="mt-1 block text-xs leading-5 text-slate-500">{t('post.whatsappHint')}</span></span></label>
              <div className="sm:col-span-2 rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4"><div className="flex items-start gap-3"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-emerald-700" /><div><p className="text-xs font-extrabold text-emerald-950">{t('post.noCheckoutTitle')}</p><p className="mt-1 text-xs leading-5 text-emerald-900">{t('post.freePublish')}</p></div></div></div>
            </motion.div>}
          </AnimatePresence>

          {error && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-semibold leading-5 text-rose-700"><X size={15} className="mt-0.5 shrink-0" />{error}</div>}
          {success && <div role="status" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{success}</div>}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><button type="button" onClick={() => { setStep((current) => Math.max(0, current - 1)); setError(''); }} disabled={step === 0 || loading || listingLoading} className="btn-secondary disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeft size={16} /> {t('post.back')}</button><div className="flex items-center gap-3">{!session?.user && <span className="hidden text-[10px] text-slate-400 sm:inline">{t('post.signInRequired')}</span>}{step < STEPS.length - 1 ? <button type="button" onClick={nextStep} disabled={listingLoading || categoriesLoading} className="btn-primary disabled:cursor-not-allowed disabled:opacity-60">{t('post.continue')} <ArrowRight size={16} /></button> : <button type="button" onClick={publishAd} disabled={loading || listingLoading || categories.length === 0} className="btn-primary disabled:cursor-not-allowed disabled:opacity-60">{loading ? <><LoaderCircle size={16} className="animate-spin" /> {t(listingId ? 'post.saving' : 'post.publishing')}</> : listingId ? <>{t('post.saveChanges')} <ArrowRight size={16} /></> : <>{t('post.publish')} <ArrowRight size={16} /></>}</button>}</div></div>
        </section>
      </div>
    </div>
  </div>;
}
