-- BirthdayWish: skema database (tahap 2)
-- Jalankan berurutan: 0001 -> 0002 -> 0003 -> 0004 -> 0005.
-- Semua logika sensitif (harga, status, publikasi, peran) dijaga di database, bukan di frontend.

-- ---------------------------------------------------------------- fungsi umum
create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '' check (char_length(full_name) <= 80),
  phone       text check (phone is null or char_length(phone) <= 20),
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email)) where email <> '';
create index profiles_role_idx on public.profiles (role) where role = 'admin';
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cek admin. SECURITY DEFINER agar tidak rekursif terhadap RLS profiles.
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Profil dibuat otomatis saat akun Auth dibuat. Peran SELALU 'customer';
-- metadata dari klien tidak pernah dipakai untuk menentukan peran.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''),
          left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- ---------------------------------------------------------------- templates
create table public.templates (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 1 and 60),
  tagline     text not null default '',
  description text not null default '',
  eyebrow     text not null default '',
  colors      text[] not null default '{}' check (cardinality(colors) <= 6),
  price_idr   integer not null check (price_idr >= 0),
  preview_path text,                       -- path objek di bucket template-assets
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index templates_active_idx on public.templates (sort_order) where is_active;
create trigger templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- orders
create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  template_id  uuid not null references public.templates (id) on delete restrict,
  status       text not null default 'awaiting_payment'
               check (status in ('awaiting_payment', 'pending_verification', 'active', 'rejected')),
  price_idr    integer not null check (price_idr >= 0),
  unique_code  integer not null default 0 check (unique_code between 0 and 999),
  total_idr    integer generated always as (price_idr + unique_code) stored,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  paid_at      timestamptz,
  verified_at  timestamptz,
  verified_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index orders_user_idx     on public.orders (user_id, created_at desc);
create index orders_status_idx   on public.orders (status, created_at desc);
create index orders_template_idx on public.orders (template_id);
create index orders_verifier_idx on public.orders (verified_by) where verified_by is not null;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Harga, kode unik, kode pesanan, dan status awal SELALU ditentukan server.
create or replace function public.orders_before_insert()
returns trigger language plpgsql
set search_path = ''
as $$
declare
  v_price integer;
begin
  select t.price_idr into v_price from public.templates t where t.id = new.template_id and t.is_active;
  if v_price is null then
    raise exception 'Template tidak tersedia' using errcode = '22023';
  end if;
  new.price_idr   := v_price;
  new.unique_code := 100 + floor(random() * 900)::int;
  new.status      := 'awaiting_payment';
  new.reject_reason := null; new.paid_at := null; new.verified_at := null; new.verified_by := null;
  loop
    new.code := 'BW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.orders o where o.code = new.code);
  end loop;
  return new;
end;
$$;
create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();

-- ---------------------------------------------------------------- birthday_sites
create table public.birthday_sites (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null unique references public.orders (id) on delete cascade,
  owner_id      uuid not null references public.profiles (id) on delete cascade,
  template_id   uuid not null references public.templates (id) on delete restrict,
  slug          text not null unique
                check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  recipient_name text not null check (char_length(btrim(recipient_name)) between 1 and 40),
  sender_name   text not null check (char_length(btrim(sender_name)) between 1 and 40),
  message       text not null check (char_length(btrim(message)) between 1 and 900),
  extra_messages text[] not null default '{}'
                check (cardinality(extra_messages) <= 5),
  music         text not null default 'happy' check (music in ('none', 'happy', 'ambient')),
  is_published  boolean not null default false,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint birthday_sites_publish_ck check (not is_published or published_at is not null)
);
create index birthday_sites_owner_idx    on public.birthday_sites (owner_id);
create index birthday_sites_template_idx on public.birthday_sites (template_id);
create index birthday_sites_published_idx on public.birthday_sites (slug) where is_published;
create trigger birthday_sites_updated_at before update on public.birthday_sites
  for each row execute function public.set_updated_at();

-- Pemilik, template, dan status publikasi diturunkan dari pesanan, bukan dari klien.
create or replace function public.birthday_sites_before_insert()
returns trigger language plpgsql
set search_path = ''
as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = new.order_id;
  if o.id is null then
    raise exception 'Pesanan tidak ditemukan' using errcode = '22023';
  end if;
  new.owner_id := o.user_id;
  new.template_id := o.template_id;
  new.is_published := false;
  new.published_at := null;
  return new;
end;
$$;
create trigger birthday_sites_before_insert before insert on public.birthday_sites
  for each row execute function public.birthday_sites_before_insert();

-- ---------------------------------------------------------------- site_photos
create table public.site_photos (
  id           uuid primary key default gen_random_uuid(),
  site_id      uuid not null references public.birthday_sites (id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) between 10 and 300),
  sort_order   smallint not null default 0 check (sort_order between 0 and 99),
  created_at   timestamptz not null default now()
);
create index site_photos_site_idx on public.site_photos (site_id, sort_order);

create or replace function public.site_photos_before_insert()
returns trigger language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select owner_id into v_owner from public.birthday_sites where id = new.site_id;
  -- Path harus di folder milik pemilik situs: {owner_id}/{order_id}/{file}
  if v_owner is null or split_part(new.storage_path, '/', 1) <> v_owner::text then
    raise exception 'Path foto tidak valid' using errcode = '22023';
  end if;
  if (select count(*) from public.site_photos where site_id = new.site_id) >= 6 then
    raise exception 'Maksimal 6 foto per website' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger site_photos_before_insert before insert on public.site_photos
  for each row execute function public.site_photos_before_insert();

-- ---------------------------------------------------------------- payments
create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  method        text not null check (method in ('transfer', 'qris')),
  amount_idr    integer not null check (amount_idr > 0),
  proof_path    text check (proof_path is null or char_length(proof_path) between 10 and 300),
  status        text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint payments_review_ck check (status = 'pending' or reviewed_at is not null)
);
create index payments_order_idx    on public.payments (order_id, created_at desc);
create index payments_user_idx     on public.payments (user_id);
create index payments_status_idx   on public.payments (status, created_at desc);
create index payments_reviewer_idx on public.payments (reviewed_by) where reviewed_by is not null;
-- Satu pembayaran 'pending' per pesanan.
create unique index payments_one_pending_idx on public.payments (order_id) where status = 'pending';
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- app_settings
create table public.app_settings (
  key         text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  value       jsonb not null default '{}'::jsonb,
  description text not null default '',
  visibility  text not null default 'admin' check (visibility in ('public', 'authenticated', 'admin')),
  updated_by  uuid references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now()
);
create index app_settings_updater_idx on public.app_settings (updated_by) where updated_by is not null;
create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();
