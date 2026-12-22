-- ============================================================================
-- PaySmart Supabase Schema (在 Supabase Dashboard -> SQL Editor 貼上執行一次即可)
-- ============================================================================

-- 1. 讚 / 倒讚與錯誤回報表 (店家 & 信用卡)
create table if not exists public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('store', 'card')),
  target_id text not null,
  target_name text,
  vote_type text not null check (vote_type in ('up', 'down')),
  reason text,
  detail text,
  device_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_reports_target
  on public.feedback_reports (target_type, target_id, created_at desc);

alter table public.feedback_reports enable row level security;

drop policy if exists "Allow anon insert feedback" on public.feedback_reports;
create policy "Allow anon insert feedback"
  on public.feedback_reports
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow anon read feedback" on public.feedback_reports;
create policy "Allow anon read feedback"
  on public.feedback_reports
  for select
  to anon, authenticated
  using (true);

-- 2. 雲端信用卡回饋設定表 (管理員在後台更新後，所有使用者自動同步)
create table if not exists public.cards_config (
  card_id text primary key,
  name text not null,
  bank text not null,
  image_url text default '',
  base_rate numeric not null default 1.0,
  overseas_base_rate numeric not null default 1.0,
  plans jsonb default '[]'::jsonb,
  plan_details jsonb default '[]'::jsonb,
  rewards jsonb not null default '[]'::jsonb,
  excluded_base_store_ids jsonb default '[]'::jsonb,
  official_url text,
  affiliate_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.cards_config enable row level security;

drop policy if exists "Allow public read active cards" on public.cards_config;
create policy "Allow public read active cards"
  on public.cards_config
  for select
  to anon, authenticated
  using (is_active = true);

-- 3. 使用者行為統計表 (瀏覽、精算、地圖搜尋、切換策略)
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  device_id text not null,
  event_type text not null,
  page_path text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_events_created_at
  on public.usage_events (created_at desc);

create index if not exists idx_usage_events_device
  on public.usage_events (device_id, created_at desc);

alter table public.usage_events enable row level security;

drop policy if exists "Allow anon insert usage_events" on public.usage_events;
create policy "Allow anon insert usage_events"
  on public.usage_events
  for insert
  to anon, authenticated
  with check (true);

-- 4. 聯盟推廣卡片表 (首頁與地圖推廣橫幅用，若無資料則自動使用本地預設)
create table if not exists public.promoted_cards (
  id uuid primary key default gen_random_uuid(),
  card_id text unique,
  name text not null,
  bank text not null,
  image_url text default '/cards/cube.png',
  base_rate numeric default 1.0,
  overseas_base_rate numeric default 1.0,
  plans jsonb,
  plan_details jsonb,
  rewards jsonb default '[]'::jsonb,
  excluded_base_store_ids jsonb,
  official_url text,
  affiliate_url text,
  promo_highlight text,
  priority_weight integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.promoted_cards enable row level security;

drop policy if exists "Allow public read active promoted_cards" on public.promoted_cards;
create policy "Allow public read active promoted_cards"
  on public.promoted_cards
  for select
  to anon, authenticated
  using (is_active = true);

-- 5. 行動支付推廣表 (可選)
create table if not exists public.payment_affiliates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  affiliate_url text,
  promo_highlight text,
  priority_weight integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.payment_affiliates enable row level security;

drop policy if exists "Allow public read active payment_affiliates" on public.payment_affiliates;
create policy "Allow public read active payment_affiliates"
  on public.payment_affiliates
  for select
  to anon, authenticated
  using (is_active = true);

-- 6. 全站共用店家座標快取表 (任何人搜尋過即存入，API 滿額時亦可讀取；超過半年未更新會漸進變半透明)
create table if not exists public.cached_stores (
  id text primary key,
  name text not null,
  category text not null default '一般店家',
  lat double precision not null,
  lng double precision not null,
  grid_key text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_cached_stores_grid
  on public.cached_stores (grid_key, updated_at desc);

create index if not exists idx_cached_stores_coords
  on public.cached_stores (lat, lng);

alter table public.cached_stores enable row level security;

drop policy if exists "Allow public read cached_stores" on public.cached_stores;
create policy "Allow public read cached_stores"
  on public.cached_stores
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow anon insert cached_stores" on public.cached_stores;
create policy "Allow anon insert cached_stores"
  on public.cached_stores
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow anon update cached_stores" on public.cached_stores;
create policy "Allow anon update cached_stores"
  on public.cached_stores
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- 7. 使用者個人設定跨平台同步表 (選用登入：登入後可跨裝置同步卡片、支付方式、偏好與金鑰)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "Users can read own settings" on public.user_settings;
create policy "Users can read own settings"
  on public.user_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own settings" on public.user_settings;
create policy "Users can insert own settings"
  on public.user_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own settings" on public.user_settings;
create policy "Users can update own settings"
  on public.user_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own settings" on public.user_settings;
create policy "Users can delete own settings"
  on public.user_settings
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 8. 方便在 Supabase SQL Editor 直接查看使用者概況的統計檢視表
create or replace view public.daily_usage_summary as
select
  date_trunc('day', created_at at time zone 'Asia/Taipei')::date as day,
  count(distinct device_id) as unique_devices,
  count(*) filter (where event_type = 'page_view') as page_views,
  count(*) filter (where event_type = 'feedback') as feedbacks,
  count(*) as total_events
from public.usage_events
group by 1
order by 1 desc;

