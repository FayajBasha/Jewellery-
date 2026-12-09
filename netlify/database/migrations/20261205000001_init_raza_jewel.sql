CREATE TABLE IF NOT EXISTS metal_rates (
  purity_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  short_label TEXT NOT NULL,
  rate_per_gram NUMERIC(12, 2) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO metal_rates (purity_key, label, short_label, rate_per_gram)
VALUES
  ('24K', '24K Gold (999)', '24K Gold', 7980.00),
  ('22K', '22K Gold (916 BIS)', '22K • 916', 7315.00),
  ('18K', '18K Gold (750)', '18K Gold', 5985.00),
  ('999_SILVER', '999 Pure Silver', '999 Silver', 96.00)
ON CONFLICT (purity_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS jewelry_items (
  id SERIAL PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  metal_purity TEXT NOT NULL,
  gross_weight NUMERIC(10, 3) NOT NULL DEFAULT 0,
  stone_weight NUMERIC(10, 3) NOT NULL DEFAULT 0,
  net_weight NUMERIC(10, 3) NOT NULL DEFAULT 0,
  wastage_percent NUMERIC(6, 2) NOT NULL DEFAULT 0,
  making_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  stone_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gst_applicable BOOLEAN NOT NULL DEFAULT TRUE,
  use_live_rate BOOLEAN NOT NULL DEFAULT TRUE,
  custom_rate_per_gram NUMERIC(12, 2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT 'In Stock',
  cover_image_url TEXT NOT NULL,
  cutout_image_url TEXT,
  gallery_images_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  shop_name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT NOT NULL,
  city_state_pin TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  opening_hours TEXT NOT NULL,
  map_url TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO store_settings (
  id,
  shop_name,
  tagline,
  address_line1,
  address_line2,
  city_state_pin,
  phone,
  whatsapp,
  opening_hours,
  map_url
)
VALUES (
  1,
  'Raza Jewel',
  'Heritage Gold, Bridal Temple Craftsmanship & Pure 999 Silver',
  'Main Bazar, Near Clock Tower Circle',
  'Tadipatri Main Bazar',
  'Tadipatri, Anantapur Dist., Andhra Pradesh - 515411',
  '+91 98765 43210',
  '919876543210',
  'Mon - Sun: 10:00 AM - 8:30 PM',
  'https://www.google.com/maps/search/?api=1&query=Tadipatri+Main+Bazar+Andhra+Pradesh+515411'
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS visit_inquiries (
  id SERIAL PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  preferred_date TEXT NOT NULL DEFAULT '',
  item_skus_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
