type SearchAnalyticsRow = {
  keys?: string[];
  clicks?: number;
  impressions?: number;
  ctr?: number;
  position?: number;
};

type SearchAnalyticsResponse = { rows?: SearchAnalyticsRow[] };

export type SearchPerformanceRow = {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

let tokenCache: { value: string; expiresAt: number } | null = null;

function getConfiguration() {
  const siteUrl = process.env.GOOGLE_SEARCH_CONSOLE_PROPERTY;
  const clientId = process.env.GOOGLE_SEARCH_CONSOLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_SEARCH_CONSOLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_SEARCH_CONSOLE_REFRESH_TOKEN;
  if (!siteUrl || !clientId || !clientSecret || !refreshToken) return null;
  return { siteUrl, clientId, clientSecret, refreshToken };
}

export function isSearchConsoleConfigured() {
  return getConfiguration() !== null;
}

async function getAccessToken(configuration: NonNullable<ReturnType<typeof getConfiguration>>) {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.value;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: configuration.clientId,
      client_secret: configuration.clientSecret,
      refresh_token: configuration.refreshToken,
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  });
  if (!response.ok) {
    console.error('Google Search Console token refresh failed.', response.status);
    throw new Error('Google Search Console authorization failed. Check the configured OAuth credentials.');
  }
  const token = await response.json() as { access_token?: string; expires_in?: number };
  if (!token.access_token) throw new Error('Google did not return an access token for Search Console.');
  tokenCache = { value: token.access_token, expiresAt: Date.now() + (token.expires_in ?? 3600) * 1000 };
  return token.access_token;
}

function dateOffset(daysAgo: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

async function queryAnalytics(
  token: string,
  siteUrl: string,
  startDate: string,
  endDate: string,
  dimension: 'query' | 'page',
) {
  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      startDate,
      endDate,
      type: 'web',
      dimensions: [dimension],
      dimensionFilterGroups: [{
        groupType: 'and',
        filters: [{ dimension: 'country', operator: 'equals', expression: 'LKA' }],
      }],
      rowLimit: 25000,
    }),
    cache: 'no-store',
  });
  if (!response.ok) {
    console.error('Google Search Console analytics request failed.', response.status);
    throw new Error('Unable to load Google Search Console performance data.');
  }
  const result = await response.json() as SearchAnalyticsResponse;
  return (result.rows ?? []).map((row) => ({
    key: row.keys?.[0] ?? '',
    clicks: Number(row.clicks ?? 0),
    impressions: Number(row.impressions ?? 0),
    ctr: Number(row.ctr ?? 0),
    position: Number(row.position ?? 0),
  })).filter((row) => row.key);
}

export async function getSearchConsolePerformance() {
  const configuration = getConfiguration();
  if (!configuration) return null;
  const token = await getAccessToken(configuration);
  const startDate = dateOffset(31);
  const endDate = dateOffset(4);
  const [queries, pages] = await Promise.all([
    queryAnalytics(token, configuration.siteUrl, startDate, endDate, 'query'),
    queryAnalytics(token, configuration.siteUrl, startDate, endDate, 'page'),
  ]);
  return { startDate, endDate, queries, pages };
}
