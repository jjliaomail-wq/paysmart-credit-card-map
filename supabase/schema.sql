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

-- ============================================================================
-- 9. 店家支付方式社群修訂表 (登入後可提交修訂；需 2~3 位使用者實測正確後生效並發放積分)
-- ============================================================================
create table if not exists public.store_payment_submissions (
  id uuid primary key default gen_random_uuid(),
  store_id text not null,
  store_name text not null,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  supported_methods jsonb not null default '[]'::jsonb, -- 例如 ["cash", "physical", "linepay"]
  cash_only boolean not null default false,
  note text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  upvotes_count integer not null default 0,
  downvotes_count integer not null default 0,
  reward_granted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_store_payment_submissions_store
  on public.store_payment_submissions (store_id, status, created_at desc);

alter table public.store_payment_submissions enable row level security;

drop policy if exists "Anyone can read store submissions" on public.store_payment_submissions;
create policy "Anyone can read store submissions"
  on public.store_payment_submissions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can insert own submissions" on public.store_payment_submissions;
create policy "Authenticated users can insert own submissions"
  on public.store_payment_submissions
  for insert
  to authenticated
  with check (auth.uid() = author_user_id);

-- ============================================================================
-- 10. 店家支付修訂實測投票表 (每人對同一筆限投一次，且不可投自己的修訂)
-- ============================================================================
create table if not exists public.submission_votes (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.store_payment_submissions(id) on delete cascade,
  voter_user_id uuid not null references auth.users(id) on delete cascade,
  vote text not null check (vote in ('accurate', 'inaccurate')),
  reward_granted boolean not null default false,
  created_at timestamptz not null default now(),
  unique (submission_id, voter_user_id)
);

alter table public.submission_votes enable row level security;

drop policy if exists "Anyone can read submission votes" on public.submission_votes;
create policy "Anyone can read submission votes"
  on public.submission_votes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can vote on others submissions" on public.submission_votes;
create policy "Authenticated users can vote on others submissions"
  on public.submission_votes
  for insert
  to authenticated
  with check (
    auth.uid() = voter_user_id
    and exists (
      select 1 from public.store_payment_submissions s
      where s.id = submission_id and s.author_user_id <> auth.uid()
    )
  );

drop policy if exists "Authenticated users can update own vote" on public.submission_votes;
create policy "Authenticated users can update own vote"
  on public.submission_votes
  for update
  to authenticated
  using (auth.uid() = voter_user_id)
  with check (auth.uid() = voter_user_id);

-- ============================================================================
-- 11. 使用者積分流水帳本 (可稽核、可扣點兌換店家回饋)
-- ============================================================================
create table if not exists public.user_points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  reason text not null,
  submission_id uuid references public.store_payment_submissions(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_points_ledger_user
  on public.user_points_ledger (user_id, created_at desc);

alter table public.user_points_ledger enable row level security;

drop policy if exists "Users can read own points ledger" on public.user_points_ledger;
create policy "Users can read own points ledger"
  on public.user_points_ledger
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 12. 合作店家積分兌換表 (預留未來店家優惠兌換)
-- ============================================================================
create table if not exists public.merchant_perks (
  id uuid primary key default gen_random_uuid(),
  store_id text,
  store_name text not null,
  title text not null,
  description text,
  points_cost integer not null check (points_cost > 0),
  stock integer, -- null = 無限量
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.merchant_perks enable row level security;

drop policy if exists "Anyone can read active merchant perks" on public.merchant_perks;
create policy "Anyone can read active merchant perks"
  on public.merchant_perks
  for select
  to anon, authenticated
  using (is_active = true);

create table if not exists public.perk_redemptions (
  id uuid primary key default gen_random_uuid(),
  perk_id uuid not null references public.merchant_perks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  points_spent integer not null,
  redeem_code text not null,
  status text not null default 'issued' check (status in ('issued', 'used', 'expired')),
  created_at timestamptz not null default now()
);

alter table public.perk_redemptions enable row level security;

drop policy if exists "Users can read own perk redemptions" on public.perk_redemptions;
create policy "Users can read own perk redemptions"
  on public.perk_redemptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 13. Trigger：當有實測投票時自動統計並發放積分 (需 >= 2 票正確且正確率 >= 70%)
-- ============================================================================
create or replace function public.handle_submission_vote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_up integer;
  v_down integer;
  v_sub record;
  v_vote_row record;
begin
  select
    count(*) filter (where vote = 'accurate'),
    count(*) filter (where vote = 'inaccurate')
  into v_up, v_down
  from public.submission_votes
  where submission_id = new.submission_id;

  select * into v_sub
  from public.store_payment_submissions
  where id = new.submission_id
  for update;

  if not found then
    return new;
  end if;

  if v_up >= 2 and (v_up * 10) >= ((v_up + v_down) * 7) then
    update public.store_payment_submissions
    set
      upvotes_count = v_up,
      downvotes_count = v_down,
      status = 'verified',
      reward_granted = true,
      updated_at = now()
    where id = new.submission_id;

    -- 首次達標：發放 +10 積分給原修訂者
    if not v_sub.reward_granted then
      insert into public.user_points_ledger (user_id, delta, reason, submission_id)
      values (
        v_sub.author_user_id,
        10,
        '修訂「' || v_sub.store_name || '」支付方式通過社群實測',
        v_sub.id
      );
    end if;

    -- 獎勵前 3 位投下實測正確的驗證者 (+2 積分)
    for v_vote_row in
      select id, voter_user_id
      from public.submission_votes
      where submission_id = new.submission_id
        and vote = 'accurate'
        and reward_granted = false
      order by created_at asc
      limit 3
    loop
      update public.submission_votes set reward_granted = true where id = v_vote_row.id;
      insert into public.user_points_ledger (user_id, delta, reason, submission_id)
      values (
        v_vote_row.voter_user_id,
        2,
        '實測驗證「' || v_sub.store_name || '」支付資訊',
        v_sub.id
      );
    end loop;
  elsif v_down >= 2 and (v_down * 10) > ((v_up + v_down) * 5) then
    update public.store_payment_submissions
    set
      upvotes_count = v_up,
      downvotes_count = v_down,
      status = 'rejected',
      updated_at = now()
    where id = new.submission_id;
  else
    update public.store_payment_submissions
    set
      upvotes_count = v_up,
      downvotes_count = v_down,
      updated_at = now()
    where id = new.submission_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_submission_vote_points on public.submission_votes;
create trigger trg_submission_vote_points
  after insert or update on public.submission_votes
  for each row execute function public.handle_submission_vote();

-- 積分兌換合作店家優惠 RPC
create or replace function public.redeem_merchant_perk(p_perk_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_perk record;
  v_balance integer;
  v_code text;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', '請先登入');
  end if;

  select * into v_perk from public.merchant_perks where id = p_perk_id and is_active = true for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', '優惠不存在或已下架');
  end if;

  if v_perk.stock is not null and v_perk.stock <= 0 then
    return jsonb_build_object('ok', false, 'error', '此優惠已兌換完畢');
  end if;

  select coalesce(sum(delta), 0) into v_balance
  from public.user_points_ledger
  where user_id = v_user_id;

  if v_balance < v_perk.points_cost then
    return jsonb_build_object('ok', false, 'error', '積分不足');
  end if;

  v_code := 'PS-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));

  insert into public.user_points_ledger (user_id, delta, reason)
  values (v_user_id, -v_perk.points_cost, '兌換「' || v_perk.store_name || ' - ' || v_perk.title || '」');

  insert into public.perk_redemptions (perk_id, user_id, points_spent, redeem_code)
  values (v_perk.id, v_user_id, v_perk.points_cost, v_code);

  if v_perk.stock is not null then
    update public.merchant_perks set stock = stock - 1 where id = v_perk.id;
  end if;

  return jsonb_build_object('ok', true, 'redeem_code', v_code, 'balance', v_balance - v_perk.points_cost);
end;
$$;

