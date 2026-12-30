export const SEO_KEYWORD_GROUPS = [
  { id: 'cars', label: 'Cars', intent: 'Transactional', targets: ['cars for sale in Sri Lanka', 'used cars in Sri Lanka', 'Toyota cars for sale in Sri Lanka', 'SUVs for sale in Sri Lanka', 'electric cars for sale in Sri Lanka'] },
  { id: 'vans', label: 'Vans', intent: 'Transactional', targets: ['vans for sale in Sri Lanka', 'used vans in Sri Lanka', 'Toyota KDH for sale in Sri Lanka'] },
  { id: 'motorcycles', label: 'Motorcycles', intent: 'Transactional', targets: ['motorcycles for sale in Sri Lanka', 'bikes for sale in Sri Lanka'] },
  { id: 'three-wheelers', label: 'Three-wheelers', intent: 'Transactional', targets: ['three wheelers for sale in Sri Lanka'] },
  { id: 'trucks', label: 'Trucks', intent: 'Transactional', targets: ['trucks for sale in Sri Lanka', 'commercial vehicles for sale in Sri Lanka'] },
  { id: 'property', label: 'Property', intent: 'Transactional', targets: ['houses for sale in Sri Lanka', 'land for sale in Sri Lanka', 'apartments for sale in Sri Lanka', 'houses for rent in Sri Lanka'] },
  { id: 'electronics', label: 'Electronics', intent: 'Transactional', targets: ['mobile phones for sale in Sri Lanka', 'used phones in Sri Lanka', 'laptops for sale in Sri Lanka', 'computers for sale in Sri Lanka'] },
  { id: 'jobs', label: 'Jobs', intent: 'Transactional / navigational', targets: ['jobs in Sri Lanka'] },
  { id: 'other-categories', label: 'Home, business and services', intent: 'Transactional', targets: ['furniture for sale in Sri Lanka', 'home appliances for sale in Sri Lanka', 'business opportunities in Sri Lanka', 'agricultural equipment for sale in Sri Lanka', 'construction equipment for sale in Sri Lanka', 'services in Sri Lanka'] },
  { id: 'general', label: 'General classifieds', intent: 'Mixed', targets: ['items for sale in Sri Lanka', 'classified ads in Sri Lanka'] },
] as const;

export type KeywordGroupId = (typeof SEO_KEYWORD_GROUPS)[number]['id'];

export function getKeywordGroup(query: string): KeywordGroupId {
  const value = query.toLowerCase();
  if (/\b(van|vans|kdh|hiace)\b/.test(value)) return 'vans';
  if (/\b(motorcycle|motorcycles|bike|bikes|motorbike|scooter)\b/.test(value)) return 'motorcycles';
  if (/\b(three.?wheel|tuk.?tuk|trishaw)\b/.test(value)) return 'three-wheelers';
  if (/\b(truck|trucks|lorry|commercial vehicle)\b/.test(value)) return 'trucks';
  if (/\b(car|cars|toyota|honda|suzuki|nissan|vehicle|vehicles|suv|electric car)\b/.test(value)) return 'cars';
  if (/\b(house|houses|land|apartment|property|properties|home for rent)\b/.test(value)) return 'property';
  if (/\b(phone|mobile|laptop|computer|electronics|iphone|samsung)\b/.test(value)) return 'electronics';
  if (/\b(job|jobs|career|vacancy|vacancies)\b/.test(value)) return 'jobs';
  if (/\b(furniture|appliance|business opportunity|agricultural equipment|construction equipment|service|services)\b/.test(value)) return 'other-categories';
  return 'general';
}

export function aggregateKeywordGroups(rows: { key: string; clicks: number; impressions: number; ctr: number; position: number }[]) {
  const aggregates = new Map<KeywordGroupId, { clicks: number; impressions: number; weightedPosition: number; queries: number }>();
  for (const row of rows) {
    const id = getKeywordGroup(row.key);
    const aggregate = aggregates.get(id) ?? { clicks: 0, impressions: 0, weightedPosition: 0, queries: 0 };
    aggregate.clicks += row.clicks;
    aggregate.impressions += row.impressions;
    aggregate.weightedPosition += row.position * row.impressions;
    aggregate.queries += 1;
    aggregates.set(id, aggregate);
  }
  return SEO_KEYWORD_GROUPS.map((group) => {
    const aggregate = aggregates.get(group.id);
    return {
      ...group,
      clicks: aggregate?.clicks ?? 0,
      impressions: aggregate?.impressions ?? 0,
      ctr: aggregate && aggregate.impressions ? aggregate.clicks / aggregate.impressions : 0,
      position: aggregate && aggregate.impressions ? aggregate.weightedPosition / aggregate.impressions : null,
      observedQueries: aggregate?.queries ?? 0,
      hasData: Boolean(aggregate),
    };
  });
}
