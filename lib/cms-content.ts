import type { RowDataPacket } from 'mysql2/promise';
import { queryRows } from '@/lib/mysql';

export type CmsSection = { heading: string; body: string };
export type CmsPage = {
  slug: 'terms' | 'privacy' | 'safety';
  title: string;
  eyebrow: string;
  intro: string;
  sections: CmsSection[];
};

const defaultPages: Record<CmsPage['slug'], CmsPage> = {
  terms: {
    slug: 'terms',
    title: 'Terms of use',
    eyebrow: 'Please read',
    intro: '',
    sections: [
      { heading: 'Using UpMart', body: 'Use the service lawfully and provide accurate information. You are responsible for the content you publish and for checking an item or service before making an agreement.' },
      { heading: 'Listings and prohibited conduct', body: 'Do not publish misleading, unlawful, unsafe, counterfeit, or rights-infringing content. Do not impersonate others, misuse contact details, send spam, or attempt to bypass platform security.' },
      { heading: 'Transactions', body: 'UpMart is a classifieds platform, not a party to transactions between users. Buyers and sellers should independently verify identity, condition, ownership, and payment arrangements.' },
      { heading: 'Availability and changes', body: 'The service is provided as available. We may remove content that violates these rules, suspend abusive accounts, or update the service and these terms as it evolves.' },
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy policy',
    eyebrow: 'Your information',
    intro: '',
    sections: [
      { heading: 'Information collected', body: 'Account creation stores your name, email address, optional account phone number, a password hash, and timestamps. Listings may include contact details, location, descriptions, photos, and category-specific attributes.' },
      { heading: 'How information is used', body: 'Information is used to operate accounts, publish and search listings, support saved listings, prevent abuse, and maintain the service. Public listing fields may be visible to visitors, so do not add private information to a listing.' },
      { heading: 'Security and retention', body: 'Passwords are stored as hashes, not plain text. No website can promise absolute security; production operators should configure HTTPS, database backups, access controls, durable image storage, monitoring, and a retention/deletion process.' },
      { heading: 'Your choices', body: 'Contact the marketplace operator to request account assistance or deletion. Before public launch, replace this placeholder with the operator’s real contact details and a policy that matches the deployed infrastructure and Sri Lankan law.' },
    ],
  },
  safety: {
    slug: 'safety',
    title: 'Buy and sell with confidence.',
    eyebrow: 'Safety first',
    intro: 'Use common-sense checks when connecting with people online. UpMart helps you discover listings, but buyers and sellers should verify details before making a deal.',
    sections: [
      { heading: 'Meet somewhere public', body: 'Whenever possible, meet in a busy public place during daylight. Consider bringing a friend, especially for high-value items.' },
      { heading: 'Inspect before you pay', body: 'Check the item carefully, verify documents where relevant, and make sure it matches the description before handing over money.' },
      { heading: 'Be careful with payments', body: 'Avoid paying in advance to strangers. Never share PINs, passwords, one-time passcodes, or banking verification codes.' },
      { heading: 'Report suspicious behaviour', body: 'Stop communication if a seller or buyer pressures you, asks for sensitive details, or offers an arrangement that feels unsafe.' },
    ],
  },
};

export async function getCmsPage(slug: CmsPage['slug']): Promise<CmsPage> {
  if (!process.env.DATABASE_URL) return defaultPages[slug];
  const rows = await queryRows<RowDataPacket & { slug: CmsPage['slug']; title: string; eyebrow: string; intro: string; sections: CmsSection[] | string }>(
    'SELECT slug, title, eyebrow, intro, sections FROM cms_pages WHERE slug = ? LIMIT 1',
    [slug],
  );
  const page = rows[0];
  if (!page) throw new Error(`CMS page "${slug}" is missing. Run npm run db:setup to apply database migrations.`);
  const sections = typeof page.sections === 'string' ? JSON.parse(page.sections) as CmsSection[] : page.sections;
  return { slug: page.slug, title: page.title, eyebrow: page.eyebrow, intro: page.intro, sections };
}
