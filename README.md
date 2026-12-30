# UpMart.lk â€” Free Classifieds Marketplace

A Next.js App Router + Node.js + MySQL starter for a Sri Lankan classifieds marketplace. The UI follows the supplied UpMart logo: warm golden yellow, charcoal, white surfaces, frosted navigation and fluid card interactions. No payment gateway, paid placement, subscription, or premium badge flow is included.

> **Project status:** This is a runnable MVP foundation, not a fully audited production deployment. The homepage uses clearly labelled sample listings when MySQL is not available. Production deployment still needs managed image storage, abuse/rate limiting, monitoring/backups, operational contact details, policy review, and security testing.

## Stack

- Next.js 14 App Router, React 18, TypeScript
- Tailwind CSS, Lucide React, Framer Motion
- Node.js Route Handlers
- MySQL 8+ accessed directly with `mysql2` (no ORM)
- NextAuth Credentials provider with JWT sessions; bcrypt password hashes
- Zod request validation and content-sniffed JPEG/PNG/WebP uploads
- Local MobileNetV2 image screening for ad photos and member-shop images; rejected adult-content upload requests count one violation, and the fourth blocks the account

## Features included

- Responsive marketplace home, sticky frosted header, district selector, search, 16 marketplace categories (including Rental Services), sorting, sample/live listing cards and dark footer
- English, Sinhala and Tamil UI language selector with a saved browser preference; common storefront, listing, sign-in, chat and ad-posting screens are translated. Edit translation strings in `lib/i18n.ts`. User-created listing text and custom CMS content remain in the language supplied by their author.
- Listing detail page with photo gallery, category attributes, click-to-reveal seller contact, WhatsApp and safety guidance
- Four-step free-ad wizard with category-specific specifications, drag/drop photo preview, Sri Lankan province â†’ district â†’ city selection and direct publishing
- Listing posting quotas of 5 per calendar month for regular accounts and 20 for approved members; ads expire one calendar month after posting
- Account registration and email/password sign-in with automatic sign-out after 20 minutes of inactivity
- Signed-in account settings for profile name, province/district/city, password changes, and confirmed account deletion
- Signed-in membership request flow with admin approval/decline; requests are free and do not initiate payment
- `GET /api/listings`: keyword, category, subcategory, district, city, condition, minimum/maximum price, sorting and pagination
- `POST /api/listings`: authenticated multipart ad submission, schema-driven required attributes, 1â€“8 image checks, safe generated filenames and immediate `ACTIVE` status. Regular accounts may post 5 ads per calendar month; approved membership requests allow 20. Quotas count all posts (including sold or manually deleted ads). Ads expire one calendar month after posting.
- `GET /api/categories`: category/subcategory hierarchy and JSON attribute schemas
- `POST /api/favorites` toggle and `GET /api/favorites` for saved listings
- Signed-in user dashboard for managing owned listing status and removing ads
- Private, listing-based buyer/seller messaging with an inbox, unread indicators, and automatic message refresh
- Admin panel for moderating listing visibility, removing listings and managing user roles/access
- Admin CMS for editing the Terms, Privacy and Safety pages and managing marketplace category visibility, labels, descriptions and ordering
- Inventory-backed SEO landing pages for active categories, subcategories, Sri Lankan districts, vehicle types, brands and models; thin combinations stay out of the index
- Dynamic listing metadata and vehicle specifications, XML sitemap index/parts, robots policy, structured data and listing Open Graph cards
- Admin SEO panel with real listing-quality counters, optional Google Search Console performance reports and an editorial draft/review/publish queue
- MySQL schema and indexes for users, categories, subcategories, listings, listing images and saved listings
- Safety page and starter Terms/Privacy content (replace with reviewed legal policies before launch)

## Requirements

- Node.js 20 LTS recommended
- MySQL 8+ (local or managed)
- npm

## Local setup

1. Install packages:

   ```bash
   npm install
   ```

2. Create a MySQL database and a least-privilege application user. For example:

   ```sql
   CREATE DATABASE upmart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'upmart_user'@'localhost' IDENTIFIED BY 'replace_with_a_strong_password';
   GRANT ALL PRIVILEGES ON upmart.* TO 'upmart_user'@'localhost';
   FLUSH PRIVILEGES;
   ```

3. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `NEXTAUTH_SECRET`, and `NEXTAUTH_URL`. The MySQL URL must use valid account credentials; URL-encode special characters in the username or password (for example, `@` as `%40`).

   ```env
   DATABASE_URL="mysql://upmart_user:replace_with_a_strong_password@127.0.0.1:3306/upmart"
   NEXTAUTH_SECRET="a-long-random-secret"
   NEXTAUTH_URL="http://localhost:3000"
   UPLOAD_DIR=".uploads"
   MAX_UPLOAD_SIZE_MB="5"
   ```

   Generate a secret with `openssl rand -base64 32`. Keep `.env` out of source control.

4. Create the tables, apply migrations and insert starter categories and sample ads:

   ```bash
   npm run db:setup
   ```

   This executes `database/schema.sql`, then applies all SQL migrations in `database/migrations`. Create the `upmart` database first as shown above; the application user needs permission to create tables and insert/update rows in it. Setup refreshes expired starter sample ads and ensures every active category has a sample. For a complete fresh manual import, use [`database/fresh-install.sql`](./database/fresh-install.sql), which includes the full schema, all 16 marketplace categories and subcategories, sample listings, and a local demo user. It drops any existing `upmart` database first. `database/upmart_mysql_only.sql` is also maintained as a standalone schema-and-seed export. After importing either SQL snapshot, run `npm run db:setup` to apply the current additive migrations. `npm run db:seed` safely reapplies the idempotent schema, migrations and seed statements.

   Schedule `npm run db:cleanup-expired` to run daily on the application host. It hard-deletes listings whose one-month expiry has passed and removes their uploaded photos; public queries hide expired listings immediately. For Windows deployments, configure this command as a daily Task Scheduler job from the project directory.

   To seed 100 additional shuffled sample ads across all 16 active categories, run `npm run db:seed-100-ads`. This is safe to rerun: existing sample slugs are skipped, and sample ads are owned by the disabled demo seller.

5. Start the app:

   ```bash
   npm run dev
   ```

6. Visit `http://localhost:3000`, choose **Sign in â†’ Create an account**, then publish a free ad.

If `DATABASE_URL` is absent or the database cannot be reached, the homepage falls back to sample cards so the visual design can still be reviewed. Posting and account endpoints need a working database and seeded categories.

Local demo user (regular `USER` role): **demo.user@upmart.lk** / **Umm1Jh_cxdBODF!7**. The setup SQL seeds this account with a bcrypt password hash. This shared demo credential is for local development only; change or remove it before deploying publicly.

## Organic search and Google Search Console

Set `NEXTAUTH_URL` to the canonical production HTTPS origin before deployment. `/sitemap.xml` provides a sitemap index; listing parts are generated in batches, and category, district, subcategory, brand/model and guide URLs are included only when backed by active records. Indexable inventory is refreshed from the database, not seeded with estimated ranking or search-volume figures. English/Sinhala/Tamil UI preferences are cookie-based today, not separate translated URL versions, so the app intentionally does not emit hreflang until language-specific routes and translations exist.

The SEO tab in `/admin` can display Search Console query and landing-page metrics for Sri Lanka. To enable it:

1. Verify the production site in Google Search Console and add the OAuth user as a property owner/user.
2. Create OAuth credentials with the `https://www.googleapis.com/auth/webmasters.readonly` scope and obtain a refresh token through Google's OAuth consent flow.
3. Configure `GOOGLE_SEARCH_CONSOLE_PROPERTY` (the exact URL-prefix property or `sc-domain:example.lk`), `GOOGLE_SEARCH_CONSOLE_CLIENT_ID`, `GOOGLE_SEARCH_CONSOLE_CLIENT_SECRET`, and `GOOGLE_SEARCH_CONSOLE_REFRESH_TOKEN` as server-only environment variables.
4. Restart/redeploy, open **Admin → SEO**, and submit `https://<production-host>/sitemap.xml` in Search Console.

The dashboard uses Search Console's Sri Lanka country filter and a completed 28-day range with a four-day reporting delay. Search Console reports UpMart's clicks, impressions, CTR and average position; it does not provide market-wide keyword volume or competitor rankings. Target phrases and intent labels in the UI are planning hypotheses, not volume research. Validate monthly search volume and paid-search competition in Google Ads Keyword Planner before assigning quantitative targets. No third-party rank tracker or Google Analytics/Tag Manager integration is configured.

### Public competitor observations

On 2026-12-29, public car-search pages for [ikman.lk](https://ikman.lk/si/ads/sri-lanka/cars) and [riyasewana.com](https://riyasewana.com/search/cars) showed inventory-first search results with location, vehicle details, price and pagination. The rendered ikman page showed 9,131 car ads and Riyasewana showed 23,851 results at the time checked; these are volatile on-page listing counts, not search volumes or proof of organic rank. PatPat's guessed vehicle path was unavailable in the check, so no competitor ranking, link profile or technical weakness is claimed for it. UpMart's sustainable gap strategy is to improve listing completeness, keep relevant inventory pages crawlable, and build genuinely useful local editorial content. Competitor backlinks and SERP share still require a reputable SEO data source and manual review.

Editorial suggestions in the admin queue remain drafts until an administrator writes/validates the article and explicitly publishes it. Do not generate or publish unreviewed content or extrapolate local market prices without a reliable source.

### User dashboard and administrator access

After signing in, use **Dashboard** in the navigation or visit `/dashboard` to mark your ads sold, relist sold ads, delete your ads or open saved listings. Administrators can visit `/admin` to change listing visibility/status, remove listings, grant or remove admin roles, and disable or enable user accounts. The Users tab shows adult-image violations; enabling an account unblocks it and resets its violation count. These actions are checked against the current MySQL account on the server; the last active administrator cannot be disabled or demoted.

Ad photos and member-shop logos/covers are screened locally on the application server using the NSFWJS MobileNetV2 model and TensorFlow.js CPU backend. Images are not sent to an external moderation service. Porn/Hentai predictions at 0.55 or higher and Sexy predictions at 0.8 or higher are rejected. Every rejected upload request adds one violation, including repeated attempts to upload the same image; an upload with multiple offending images still counts once. The fourth violation disables the account. Run `npm run db:setup` to apply the moderation-strike column migration.

The **Content** tab in `/admin` edits the public Terms, Privacy and Safety pages and marketplace category labels, descriptions, display order and visibility. Changes are stored in MySQL and rendered as plain text (not HTML). Run `npm run db:setup` to apply the CMS migration before using this tab. Hidden categories keep their existing listings but no longer appear in category discovery.

Signed-in members can start a private chat with the seller from an active listing and continue it under **Messages** in the account navigation. Starting a conversation automatically posts an introductory message with the listing's cover photo when available. The inbox displays unread counts; messages refresh automatically while a conversation is open. Chats are tied to the listing, and only its buyer and seller can access them. Chat schema is applied by `npm run db:setup`.

Users can request the free UpMart Community membership from `/membership`. Admins review and accept or decline requests in the **Membership** tab at `/admin`; declined requests can be submitted again. This request flow does not collect payment.

To create the first administrator account with a generated one-time password:

```bash
npm run db:create-admin
```

The command prints the temporary password once. Sign in using the printed email and password, then change it immediately using **Password** in the navigation or `/account/security`. By default, the command creates `admin@upmart.lk`; pass another email as an argument with `npm run db:create-admin -- admin@example.com`. To promote an existing account instead, run `npm run db:promote-admin -- user@example.com`. Keep both administrator commands restricted to trusted server operators. Never put the generated password in source control or share it publicly.

## MySQL database

The app uses MySQL directly through `mysql2`; it does not use Prisma or another database system. The complete schema, idempotent starter categories and sample listings are in `database/schema.sql`; additive migrations create the membership, messaging, monthly listing-history, listing/shop device-view and listing contact-phone structures. Listing contact numbers are stored per ad and do not change the seller's unique account phone number. Ad and shop views count once per browser/device per page; clearing the browser's site data may create a new device identifier. It creates `users`, `categories`, `subcategories`, `listings`, `listing_images`, `member_shops`, `listing_device_views`, `shop_device_views`, `saved_listings` and the indexed `listing_attribute_values` search table, with their indexes and foreign keys. The sample listings belong to an inactive, non-login demo seller account and have no seller contact number. `subcategories.attribute_schema` is JSON and drives category-specific listing fields and filters. Land listings specify a size in Perches or Sqft, and the asking price is shown as a rate per selected unit.

Useful commands:

```bash
npm run db:setup       # apply schema, additive migrations and starter categories
npm run db:seed        # safely reapply schema/migrations/seed SQL
npm run db:cleanup-expired # hard-delete expired ads and uploaded images; schedule daily
npm run db:promote-admin -- user@example.com # grant admin to an existing user
```

Inspect and manage data with your MySQL client or phpMyAdmin.

For a completely fresh database, import [`database/fresh-install.sql`](./database/fresh-install.sql) in phpMyAdmin or run `mysql -u root -p < database/fresh-install.sql`. **This destructive script permanently drops the existing `upmart` database and all its data before recreating the complete schema and starter categories. Back up first.** For a non-destructive setup, create the database and use `npm run db:setup` instead. Setup automatically applies sorted SQL files in `database/migrations`; the listing-attribute migration backfills the indexed search table from existing `dynamic_attributes` JSON, and the listing contact-phone migration backfills existing ads from their seller's current contact number. It is safe to rerun. Before deploying code that reads `listings.contact_phone` to an existing production database, apply `database/migrations/20261230_listing_contact_phone.sql` in that database (or run `npm run db:setup` against it).

## API reference

### `GET /api/listings`

| Parameter | Meaning |
|---|---|
| `q` / `search` | Matches title, description, city, district or text attributes; `q` is also used for relevance sorting |
| `category` | Category slug, e.g. `vehicles` |
| `subcategory` | Subcategory slug, e.g. `cars` |
| `province` / `district` / `city` | Location filters; city is a prefix match |
| `minPrice` / `maxPrice` | Numeric LKR bounds |
| `condition` | `NEW`, `LIKE_NEW`, `GOOD`, `FAIR`, `FOR_PARTS`, `NOT_APPLICABLE` |
| `verified` | Set `true` or `false` to filter by seller email verification |
| `dateFrom` / `dateTo` | Inclusive listing date bounds in `YYYY-MM-DD` format |
| `attr[key]` | Exact category-schema attribute value, e.g. `attr[make]=Toyota` |
| `minAttr[key]` / `maxAttr[key]` | Numeric range for schema-defined attributes; `minYear` / `maxYear` and `minMileage` / `maxMileage` are supported shortcuts |
| `sort` | `newest`, `oldest`, `price_asc`, `price_desc`, `popular`, `relevance` |
| `page` / `limit` | Pagination; limit capped at 48 |

Returns `{ data, pagination, filters }`. Only `ACTIVE` listings are returned. Attribute filters are validated against the active selected category/subcategory schema.

### `GET /api/listings/suggestions?q=...`

Returns a short list of matching active listing titles, categories and subcategories for the search autocomplete. Suggestions require at least two characters.

### `POST /api/listings`

Requires a signed-in session and `multipart/form-data` with:

- `data`: JSON string containing `title`, `description`, `categoryId`, `subcategoryId`, `price` (number or null), `condition`, `province`, `district`, `city`, `contactPhone`, `allowWhatsApp`, and `dynamicAttributes`
- `images`: one or more image files (JPEG, PNG or WebP; up to eight images, 5 MB each by default)

On success it creates the listing as `ACTIVE`, expires it one calendar month later, and returns `201`. Regular accounts can publish 5 ads per calendar month; members with an `APPROVED` membership request can publish 20. Quotas count posts even if an ad is later sold or manually deleted; a reached quota returns `429`. The server verifies image file signatures instead of trusting browser MIME types, and required dynamic attributes come from the selected subcategory's JSON schema.

### `GET /api/categories`

Returns the category hierarchy, active listing counts and each subcategory's `attributeSchema` JSON array. Schema fields use keys such as `key`, `label`, `type`, `required` and optional `options` / `suffix`.

### Authentication and saved ads

- `POST /api/auth/register`: create account; password is bcrypt-hashed
- `/api/auth/[...nextauth]`: credentials-based session endpoints
- `POST /api/favorites`: authenticated toggle using `{ "listingId": "..." }`
- `GET /api/favorites`: authenticated user's saved listings
- `GET /api/messages`: list the signed-in user's conversations and unread counts
- `POST /api/messages`: start or resume a conversation using `{ "listingId": "..." }`
- `GET /api/messages/:conversationId`: read an authorized conversation (marks incoming messages read)
- `POST /api/messages/:conversationId`: send `{ "body": "..." }` (up to 4,000 characters)
- `GET /api/membership-request`, `POST /api/membership-request`: view or submit your membership request
- `GET /api/admin/membership`, `PATCH /api/admin/membership`: admin-only request review; PATCH accepts `{ "requestId": "...", "status": "APPROVED" | "REJECTED" }`
- `GET /api/dashboard/listings`, `PATCH`/`DELETE /api/dashboard/listings/:id`: owner-only listing management
- `/api/admin`: admin-only listing moderation and user access/role management

## Image storage and production deployment

The included upload adapter writes to `UPLOAD_DIR` and serves files from `/api/media/[filename]`. This is intended for local development or a single self-hosted Node server with persistent disk. **Do not rely on the local filesystem on serverless or multi-instance hosting.** Before production, replace this adapter with object storage (S3-compatible, R2, etc.), store durable object URLs, enforce request/body limits at the edge, scan images if required, and configure backup/retention rules.

Before launch, also configure HTTPS, strong secrets, least-privilege MySQL access, automated backups, persistent rate limiting, account recovery, email/phone verification, report/block/moderation flows, an admin dashboard, security headers, dependency scanning, automated API tests, load testing and monitoring. Review Sri Lankan data protection/consumer requirements and replace the starter Terms/Privacy copy with approved policies. The supplied starter does not yet implement these production operational controls.

## Project structure

```text
app/
  api/                 # listings, categories, auth, favorites, media
  listings/[slug]/     # listing details
  post-ad/             # multi-step free ad wizard
  signin/              # registration/sign-in
  saved/               # saved listings
components/             # header, footer, cards, wizard and detail UI
lib/                    # MySQL connection, auth, demo listings, location data, slug helper
database/schema.sql     # standalone MySQL schema and starter data
database/migrations/    # additive, rerunnable MySQL upgrades
database/fresh-install.sql # destructive full-install SQL snapshot
public/brand/           # supplied logo reference and compact wordmark
```

## License

MIT â€” see `LICENSE`.
