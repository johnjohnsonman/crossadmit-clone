-- CrossAdmit Global Production Schema for Supabase (PostgreSQL)
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run

-- 1. Universities Catalog (410+ global universities across 48 countries)
-- Uses `ca_universities` so any legacy `universities` table stays untouched.
create table if not exists public.ca_universities (
  slug text primary key,
  region text not null,
  country text not null,
  country_code text not null,
  name_ko text not null,
  name_en text not null,
  short_name text not null,
  yield_rate numeric default 50,
  has_medical boolean default false,
  official_stats jsonb,
  profile jsonb not null,
  updated_at timestamptz default now()
);

create index if not exists idx_ca_universities_region on public.ca_universities (region);
create index if not exists idx_ca_universities_country_code on public.ca_universities (country_code);

-- 2. Cross-Admit Multi-Offer Submissions
create table if not exists public.crossadmit_submissions (
  id text primary key,
  registered_slug text,
  registered_university text not null,
  registered_major text,
  admitted_slugs text[] default '{}',
  admitted_universities text[] default '{}',
  year integer,
  admission_type text,
  verified boolean default false,
  source text default 'user',
  review text,
  reason_tags text[] default '{}',
  specs jsonb,
  created_at timestamptz default now(),
  payload jsonb not null
);

create index if not exists idx_ca_registered_slug on public.crossadmit_submissions (registered_slug);
create index if not exists idx_ca_year on public.crossadmit_submissions (year desc);
create index if not exists idx_ca_source on public.crossadmit_submissions (source);
create index if not exists idx_ca_admitted_slugs on public.crossadmit_submissions using gin (admitted_slugs);

-- 3. Individual Admissions DB Records
create table if not exists public.admissions_records (
  id text primary key,
  university_slug text,
  university text not null,
  university_en text,
  major text,
  year integer,
  admission_type text,
  status text default '합격',
  source text default 'web',
  also_admitted text[] default '{}',
  review text,
  likes integer default 0,
  created_at timestamptz default now(),
  payload jsonb not null
);

create index if not exists idx_adm_univ_slug on public.admissions_records (university_slug);
create index if not exists idx_adm_year on public.admissions_records (year desc);
create index if not exists idx_adm_also on public.admissions_records using gin (also_admitted);

-- 4. University Lounge Posts (Free Board, Life Q&A, Career, Campus Gallery)
create table if not exists public.university_posts (
  id text primary key,
  university_slug text not null,
  board text not null check (board in ('free', 'lifeQA', 'career', 'gallery')),
  author text not null,
  title text not null,
  content text,
  tag text,
  likes integer default 0,
  created_at timestamptz default now(),
  payload jsonb not null
);

create index if not exists idx_uposts_slug_board on public.university_posts (university_slug, board, created_at desc);

-- Row Level Security (Public Read, Service-Role Write via Next.js Server APIs)
alter table public.ca_universities enable row level security;
alter table public.crossadmit_submissions enable row level security;
alter table public.admissions_records enable row level security;
alter table public.university_posts enable row level security;

drop policy if exists "Public read ca_universities" on public.ca_universities;
create policy "Public read ca_universities" on public.ca_universities for select using (true);

drop policy if exists "Public read crossadmit" on public.crossadmit_submissions;
create policy "Public read crossadmit" on public.crossadmit_submissions for select using (true);

drop policy if exists "Public read admissions" on public.admissions_records;
create policy "Public read admissions" on public.admissions_records for select using (true);

drop policy if exists "Public read university_posts" on public.university_posts;
create policy "Public read university_posts" on public.university_posts for select using (true);
