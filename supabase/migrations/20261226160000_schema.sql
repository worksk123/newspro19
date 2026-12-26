-- Core schema: tables, constraints, indexes.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

create type public.app_role as enum ('super_admin', 'editor', 'author');
create type public.article_status as enum ('draft', 'review', 'scheduled', 'published', 'trash');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '',
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_created_idx on public.profiles (created_at desc);

-- One role per person. No row means an ordinary reader.
create table public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index user_roles_granted_by_idx on public.user_roles (granted_by);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[^\s/?#%&"<>]{1,120}$'),
  description text not null default '',
  image_url text,
  seo_title text not null default '',
  seo_description text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index categories_parent_idx on public.categories (parent_id, sort_order);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  slug text not null unique check (slug ~ '^[^\s/?#%&"<>]{1,120}$'),
  created_at timestamptz not null default now()
);
create unique index tags_name_key on public.tags (lower(name));

create table public.authors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[^\s/?#%&"<>]{1,120}$'),
  designation text not null default '',
  bio text not null default '',
  photo_url text,
  twitter_url text not null default '',
  linkedin_url text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null default '' check (char_length(title) <= 300),
  subtitle text not null default '' check (char_length(subtitle) <= 500),
  slug text not null unique check (slug ~ '^[^\s/?#%&"<>]{1,200}$'),
  excerpt text not null default '' check (char_length(excerpt) <= 1000),
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb check (jsonb_typeof(content) = 'object'),
  content_text text not null default '',
  featured_image text,
  image_alt text not null default '',
  image_caption text not null default '',
  gallery jsonb not null default '[]'::jsonb check (jsonb_typeof(gallery) = 'array'),
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  author_id uuid references public.authors(id) on delete set null,
  source_name text not null default '',
  source_url text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  focus_keyword text not null default '',
  canonical_url text not null default '',
  status public.article_status not null default 'draft',
  published_at timestamptz,
  is_featured boolean not null default false,
  is_breaking boolean not null default false,
  is_editors_pick boolean not null default false,
  reading_minutes int not null default 1,
  view_count bigint not null default 0,
  version int not null default 1,
  search_vector tsvector,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('scheduled', 'published') or published_at is not null)
);
create index articles_live_idx on public.articles (published_at desc) where status in ('published', 'scheduled');
create index articles_category_idx on public.articles (category_id, published_at desc);
create index articles_subcategory_idx on public.articles (subcategory_id, published_at desc);
create index articles_author_idx on public.articles (author_id, published_at desc);
create index articles_status_idx on public.articles (status, updated_at desc);
create index articles_created_by_idx on public.articles (created_by);
create index articles_updated_by_idx on public.articles (updated_by);
create index articles_views_idx on public.articles (view_count desc);
create index articles_breaking_idx on public.articles (published_at desc) where is_breaking;
create index articles_featured_idx on public.articles (published_at desc) where is_featured;
create index articles_search_idx on public.articles using gin (search_vector);
create index articles_title_trgm_idx on public.articles using gin (title extensions.gin_trgm_ops);

-- Old addresses keep working after a headline or slug change.
create table public.article_redirects (
  old_slug text primary key,
  article_id uuid not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index article_redirects_article_idx on public.article_redirects (article_id);

create table public.article_tags (
  article_id uuid not null references public.articles(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (article_id, tag_id)
);
create index article_tags_tag_idx on public.article_tags (tag_id);

create table public.article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  excerpt text not null default '',
  content jsonb not null,
  status public.article_status not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index article_revisions_article_idx on public.article_revisions (article_id, created_at desc);
create index article_revisions_created_by_idx on public.article_revisions (created_by);

-- Recent de-duplication records. The visitor hash uses a salt that changes daily
-- and is deleted, so it cannot be traced back to a person or joined across days.
create table public.article_views (
  id bigint generated always as identity primary key,
  article_id uuid not null references public.articles(id) on delete cascade,
  visitor_hash text not null,
  network_hash text not null,
  viewed_at timestamptz not null default now()
);
create index article_views_dedupe_idx on public.article_views (article_id, visitor_hash, viewed_at desc);
create index article_views_network_idx on public.article_views (network_hash, viewed_at desc);

create table public.article_views_daily (
  article_id uuid not null references public.articles(id) on delete cascade,
  day date not null,
  views int not null default 0,
  primary key (article_id, day)
);
create index article_views_daily_day_idx on public.article_views_daily (day);

create table public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  article_id uuid not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create index bookmarks_article_idx on public.bookmarks (article_id);

create table public.reading_history (
  user_id uuid not null references public.profiles(id) on delete cascade,
  article_id uuid not null references public.articles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, article_id)
);
create index reading_history_article_idx on public.reading_history (article_id);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  slug text not null unique check (slug ~ '^[^\s/?#%&"<>]{1,120}$'
    and slug not in ('admin','api','account','news','category','tag','author','search','login','register','forgot-password','reset-password','auth','sitemap.xml','robots.txt','fonts','_next','newsletter','feed.xml','latest')),
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  is_published boolean not null default false,
  seo_title text not null default '',
  seo_description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  url text not null,
  file_name text not null default '',
  mime_type text not null,
  width int not null default 0,
  height int not null default 0,
  size_bytes int not null default 0,
  alt_text text not null default '',
  caption text not null default '',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index media_created_idx on public.media (created_at desc);
create index media_uploaded_by_idx on public.media (uploaded_by);

create table public.navigation_items (
  id uuid primary key default gen_random_uuid(),
  location text not null check (location in ('header', 'footer')),
  group_label text not null default '',
  label text not null check (char_length(label) between 1 and 80),
  kind text not null check (kind in ('page', 'category', 'url')),
  page_id uuid references public.pages(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  url text check (url is null or url ~ '^(/|https?://|mailto:)'),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((kind = 'page' and page_id is not null) or (kind = 'category' and category_id is not null) or (kind = 'url' and url is not null))
);
create index navigation_location_idx on public.navigation_items (location, sort_order);
create index navigation_page_idx on public.navigation_items (page_id);
create index navigation_category_idx on public.navigation_items (category_id);

create table public.website_settings (
  key text primary key check (key in ('general', 'header', 'footer', 'theme', 'seo')),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index website_settings_updated_by_idx on public.website_settings (updated_by);

create table public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('featured','latest','trending','editors_picks','category','popular','most_read','newsletter')),
  heading text not null default '' check (char_length(heading) <= 120),
  layout text not null default 'grid' check (layout in ('lead','grid','list','split','ranked')),
  article_limit int not null default 6 check (article_limit between 1 and 20),
  category_id uuid references public.categories(id) on delete cascade,
  article_ids uuid[] not null default '{}',
  sort_order int not null default 0,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'category' or category_id is not null)
);
create index homepage_sections_order_idx on public.homepage_sections (sort_order);
create index homepage_sections_category_idx on public.homepage_sections (category_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  link text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null default 'System',
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  label text not null default '',
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  status text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);

create table private.daily_salts (day date primary key, salt text not null);
create table private.rate_hits (key text primary key, window_start timestamptz not null, hits int not null);
