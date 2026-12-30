import { NextResponse } from 'next/server';
import { getActiveAdmin } from '@/lib/auth';
import { getSearchConsolePerformance, isSearchConsoleConfigured } from '@/lib/google-search-console';
import { aggregateKeywordGroups } from '@/lib/seo-keywords';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!await getActiveAdmin()) {
    return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  }
  if (!isSearchConsoleConfigured()) {
    return NextResponse.json({
      configured: false,
      message: 'Configure Google Search Console OAuth credentials and a verified property to show real search data.',
      keywordGroups: [],
      landingPages: [],
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  }
  try {
    const performance = await getSearchConsolePerformance();
    if (!performance) throw new Error('Search Console configuration is unavailable.');
    return NextResponse.json({
      configured: true,
      source: 'Google Search Console',
      country: 'Sri Lanka',
      startDate: performance.startDate,
      endDate: performance.endDate,
      keywordGroups: aggregateKeywordGroups(performance.queries),
      topQueries: performance.queries
        .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
        .slice(0, 20),
      landingPages: performance.pages
        .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
        .slice(0, 25),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin/seo-performance failed', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to load Search Console data.' }, { status: 502 });
  }
}
