-- ============================================================
-- Portfolio DB Schema (PostgreSQL / Supabase)
-- Run this in Supabase SQL Editor, or let Backend/server.js create it on start.
-- ============================================================

CREATE TABLE IF NOT EXISTS contacts (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_settings (
  id BIGSERIAL PRIMARY KEY,
  location_text VARCHAR(160) NOT NULL,
  map_embed_url VARCHAR(1200) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  role VARCHAR(160),
  rating SMALLINT NOT NULL,
  text TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id BIGSERIAL PRIMARY KEY,
  ip VARCHAR(120),
  page VARCHAR(255),
  time_spent BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chatbot_events (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(60) NOT NULL,
  question VARCHAR(500),
  service_interest VARCHAR(120),
  page VARCHAR(255),
  ip VARCHAR(120),
  user_agent VARCHAR(500),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chatbot_leads (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  requirement TEXT NOT NULL,
  interested_service VARCHAR(120),
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  ip VARCHAR(120),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resume_downloads (
  id BIGSERIAL PRIMARY KEY,
  ip VARCHAR(120),
  action_type VARCHAR(30) NOT NULL DEFAULT 'download',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seo_settings (
  id BIGSERIAL PRIMARY KEY,
  page_key VARCHAR(60) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '',
  keywords VARCHAR(500),
  og_image VARCHAR(500),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS uploaded_images (
  id BIGSERIAL PRIMARY KEY,
  owner_type VARCHAR(30),
  file_name VARCHAR(255),
  mime_type VARCHAR(120) NOT NULL,
  file_data BYTEA NOT NULL,
  byte_size INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id BIGSERIAL PRIMARY KEY,
  category VARCHAR(20) NOT NULL DEFAULT 'web',
  category_label VARCHAR(60),
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(220),
  tech VARCHAR(220),
  description TEXT NOT NULL,
  content TEXT,
  image_url VARCHAR(500),
  image_id BIGINT,
  live_demo_url VARCHAR(500),
  github_url VARCHAR(500),
  linkedin_url VARCHAR(500),
  video_url VARCHAR(500),
  extra_label VARCHAR(80),
  extra_url VARCHAR(500),
  tags VARCHAR(500),
  is_published SMALLINT NOT NULL DEFAULT 1,
  is_home_top SMALLINT NOT NULL DEFAULT 0,
  is_featured SMALLINT NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blogs (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(240),
  summary TEXT NOT NULL,
  content TEXT,
  image_url VARCHAR(500),
  image_id BIGINT,
  read_more_url VARCHAR(500),
  github_url VARCHAR(500),
  linkedin_url VARCHAR(500),
  video_url VARCHAR(500),
  extra_label VARCHAR(80),
  extra_url VARCHAR(500),
  is_published SMALLINT NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS services (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  service_type VARCHAR(20) NOT NULL DEFAULT 'new',
  category VARCHAR(80),
  short_description VARCHAR(500) NOT NULL,
  description TEXT,
  price_label VARCHAR(80),
  demo_url VARCHAR(500),
  cta_label VARCHAR(80),
  is_active SMALLINT NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS faqs (
  id BIGSERIAL PRIMARY KEY,
  question VARCHAR(220) NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_provided_items (
  id BIGSERIAL PRIMARY KEY,
  label VARCHAR(120) NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS about_content (
  id BIGSERIAL PRIMARY KEY,
  tagline VARCHAR(220) NOT NULL,
  headline VARCHAR(220) NOT NULL,
  paragraph_1 TEXT NOT NULL,
  paragraph_2 TEXT,
  paragraph_3 TEXT,
  experience_summary VARCHAR(160) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS about_experiences (
  id BIGSERIAL PRIMARY KEY,
  year_label VARCHAR(60) NOT NULL,
  company_name VARCHAR(160) NOT NULL,
  job_role VARCHAR(160) NOT NULL,
  position_title VARCHAR(160) NOT NULL,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resume_content (
  id BIGSERIAL PRIMARY KEY,
  full_name VARCHAR(160) NOT NULL,
  headline VARCHAR(220) NOT NULL,
  email VARCHAR(180),
  phone VARCHAR(80),
  location VARCHAR(160),
  website VARCHAR(500),
  linkedin_url VARCHAR(500),
  github_url VARCHAR(500),
  summary TEXT,
  skills TEXT,
  experience TEXT,
  education TEXT,
  projects TEXT,
  certifications TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resume_uploads (
  id BIGSERIAL PRIMARY KEY,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(140) NOT NULL,
  file_data BYTEA NOT NULL,
  byte_size INTEGER NOT NULL,
  ats_text TEXT,
  ats_score INTEGER NOT NULL DEFAULT 0,
  ats_feedback JSONB,
  active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
