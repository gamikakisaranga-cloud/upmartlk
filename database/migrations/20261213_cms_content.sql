CREATE TABLE IF NOT EXISTS cms_pages (
  slug VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  eyebrow VARCHAR(100) NOT NULL,
  intro TEXT NOT NULL,
  sections JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO cms_pages (slug, title, eyebrow, intro, sections) VALUES
('terms', 'Terms of use', 'Please read', '', JSON_ARRAY(
  JSON_OBJECT('heading', 'Using UpMart', 'body', 'Use the service lawfully and provide accurate information. You are responsible for the content you publish and for checking an item or service before making an agreement.'),
  JSON_OBJECT('heading', 'Listings and prohibited conduct', 'body', 'Do not publish misleading, unlawful, unsafe, counterfeit, or rights-infringing content. Do not impersonate others, misuse contact details, send spam, or attempt to bypass platform security.'),
  JSON_OBJECT('heading', 'Transactions', 'body', 'UpMart is a classifieds platform, not a party to transactions between users. Buyers and sellers should independently verify identity, condition, ownership, and payment arrangements.'),
  JSON_OBJECT('heading', 'Availability and changes', 'body', 'The service is provided as available. We may remove content that violates these rules, suspend abusive accounts, or update the service and these terms as it evolves.')
)),
('privacy', 'Privacy policy', 'Your information', '', JSON_ARRAY(
  JSON_OBJECT('heading', 'Information collected', 'body', 'Account creation stores your name, email address, optional account phone number, a password hash, and timestamps. Listings may include contact details, location, descriptions, photos, and category-specific attributes.'),
  JSON_OBJECT('heading', 'How information is used', 'body', 'Information is used to operate accounts, publish and search listings, support saved listings, prevent abuse, and maintain the service. Public listing fields may be visible to visitors, so do not add private information to a listing.'),
  JSON_OBJECT('heading', 'Security and retention', 'body', 'Passwords are stored as hashes, not plain text. No website can promise absolute security; production operators should configure HTTPS, database backups, access controls, durable image storage, monitoring, and a retention/deletion process.'),
  JSON_OBJECT('heading', 'Your choices', 'body', 'Contact the marketplace operator to request account assistance or deletion. Before public launch, replace this placeholder with the operator’s real contact details and a policy that matches the deployed infrastructure and Sri Lankan law.')
)),
('safety', 'Buy and sell with confidence.', 'Safety first', 'Use common-sense checks when connecting with people online. UpMart helps you discover listings, but buyers and sellers should verify details before making a deal.', JSON_ARRAY(
  JSON_OBJECT('heading', 'Meet somewhere public', 'body', 'Whenever possible, meet in a busy public place during daylight. Consider bringing a friend, especially for high-value items.'),
  JSON_OBJECT('heading', 'Inspect before you pay', 'body', 'Check the item carefully, verify documents where relevant, and make sure it matches the description before handing over money.'),
  JSON_OBJECT('heading', 'Be careful with payments', 'body', 'Avoid paying in advance to strangers. Never share PINs, passwords, one-time passcodes, or banking verification codes.'),
  JSON_OBJECT('heading', 'Report suspicious behaviour', 'body', 'Stop communication if a seller or buyer pressures you, asks for sensitive details, or offers an arrangement that feels unsafe.')
));
