-- =============================================================================
-- Paper and Peach - Supabase Schema, Storage Buckets, RLS Policies & RPCs
-- Jalankan seluruh skrip ini di SQL Editor dashboard Supabase Anda.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. TABEL: original_designs (Katalog Desain Orisinal Brand)
-- -----------------------------------------------------------------------------
create table if not exists public.original_designs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null check (category in ('pins', 'stickers')),
  shape text not null default 'round' check (shape in ('round', 'square', 'heart', 'die-cut', 'sheet')),
  size_label text not null default '32mm',
  finish text not null default 'glossy' check (finish in ('glossy', 'matte', 'holographic')),
  price integer not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  description text not null default '',
  image_url text not null,
  accent_color text not null default '#EA431B',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_original_designs_published
  on public.original_designs (is_published, created_at desc);

-- -----------------------------------------------------------------------------
-- 2. TABEL: orders & order_items (Transaksi Pesanan Tamu)
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id text primary key,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'processing', 'in_production', 'shipped', 'completed', 'cancelled')),
  subtotal integer not null check (subtotal >= 0),
  shipping_id text,
  shipping_name text not null,
  shipping_cost integer not null default 0 check (shipping_cost >= 0),
  total integer not null check (total >= 0),
  payment_method text not null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  customer_address text not null,
  customer_city text not null,
  customer_province text not null,
  customer_postal_code text not null,
  customer_note text not null default '',
  resi text not null default '',
  scheduled_date date not null default (current_date + interval '2 days')::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_scheduled_date on public.orders (scheduled_date);
create index if not exists idx_orders_phone on public.orders (customer_phone);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  item_type text not null default 'custom_print'
    check (item_type in ('original_brand', 'custom_print')),
  original_design_id uuid references public.original_designs(id) on delete set null,
  product_id text,
  product_name text not null,
  category text,
  shape text not null default 'round',
  size_label text not null default '-',
  finish text not null default 'glossy',
  quantity integer not null check (quantity > 0 and quantity <= 999),
  price_per_unit integer not null check (price_per_unit >= 0),
  thumbnail_url text not null default '',
  design_file_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

-- Trigger otomatis untuk updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_original_designs_updated_at on public.original_designs;
create trigger trg_original_designs_updated_at
  before update on public.original_designs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. HAK AKSES SCHEMA/TABEL (GRANT) & ROW LEVEL SECURITY (RLS) KETAT
-- -----------------------------------------------------------------------------
-- Catatan penting PostgreSQL/Supabase:
-- RLS policy saja TIDAK cukup jika role belum memiliki hak GRANT pada schema & tabel
-- (tanpa GRANT, PostgreSQL mengembalikan error 42501: "permission denied for table ...").

grant usage on schema public to anon, authenticated, service_role;

-- Pastikan role anon hanya mendapat hak minimal (prinsip least privilege)
revoke all on table public.original_designs from anon;
revoke all on table public.orders from anon;
revoke all on table public.order_items from anon;

grant select on table public.original_designs to anon;
grant insert on table public.orders to anon;
grant insert on table public.order_items to anon;

-- Role authenticated (admin yang masuk lewat Supabase Auth) mendapat CRUD penuh
grant select, insert, update, delete on table public.original_designs to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_items to authenticated;

-- Role service_role & sequence
grant all privileges on table public.original_designs, public.orders, public.order_items to service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on function public.set_updated_at() to authenticated, service_role;

-- Aktifkan RLS pada seluruh tabel
alter table public.original_designs enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- ---- Policy: public.original_designs ----
drop policy if exists "Public can view published original designs" on public.original_designs;
drop policy if exists "Authenticated admin full access original designs" on public.original_designs;
drop policy if exists "Authenticated admin select original designs" on public.original_designs;
drop policy if exists "Authenticated admin insert original designs" on public.original_designs;
drop policy if exists "Authenticated admin update original designs" on public.original_designs;
drop policy if exists "Authenticated admin delete original designs" on public.original_designs;

create policy "Public can view published original designs"
  on public.original_designs
  for select
  to anon
  using (is_published = true);

create policy "Authenticated admin select original designs"
  on public.original_designs
  for select
  to authenticated
  using (true);

create policy "Authenticated admin insert original designs"
  on public.original_designs
  for insert
  to authenticated
  with check (true);

create policy "Authenticated admin update original designs"
  on public.original_designs
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admin delete original designs"
  on public.original_designs
  for delete
  to authenticated
  using (true);

-- ---- Policy: public.orders ----
drop policy if exists "Guest can create orders" on public.orders;
drop policy if exists "Authenticated admin manage orders" on public.orders;
drop policy if exists "Authenticated admin select orders" on public.orders;
drop policy if exists "Authenticated admin insert orders" on public.orders;
drop policy if exists "Authenticated admin update orders" on public.orders;
drop policy if exists "Authenticated admin delete orders" on public.orders;

create policy "Guest can create orders"
  on public.orders
  for insert
  to anon
  with check (true);

create policy "Authenticated admin select orders"
  on public.orders
  for select
  to authenticated
  using (true);

create policy "Authenticated admin insert orders"
  on public.orders
  for insert
  to authenticated
  with check (true);

create policy "Authenticated admin update orders"
  on public.orders
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admin delete orders"
  on public.orders
  for delete
  to authenticated
  using (true);

-- ---- Policy: public.order_items ----
drop policy if exists "Guest can create order items" on public.order_items;
drop policy if exists "Authenticated admin manage order items" on public.order_items;
drop policy if exists "Authenticated admin select order items" on public.order_items;
drop policy if exists "Authenticated admin insert order items" on public.order_items;
drop policy if exists "Authenticated admin update order items" on public.order_items;
drop policy if exists "Authenticated admin delete order items" on public.order_items;

create policy "Guest can create order items"
  on public.order_items
  for insert
  to anon
  with check (true);

create policy "Authenticated admin select order items"
  on public.order_items
  for select
  to authenticated
  using (true);

create policy "Authenticated admin insert order items"
  on public.order_items
  for insert
  to authenticated
  with check (true);

create policy "Authenticated admin update order items"
  on public.order_items
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admin delete order items"
  on public.order_items
  for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 4. RPC AMAN UNTUK PELACAKAN PESANAN TAMU & PENGURANGAN STOK
--    (Memungkinkan pembeli melacak pesanan sendiri tanpa membuka SELECT tabel orders ke publik)
-- -----------------------------------------------------------------------------
create or replace function public.lookup_order_by_id(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'id', o.id,
    'status', o.status,
    'subtotal', o.subtotal,
    'shipping_id', o.shipping_id,
    'shipping_name', o.shipping_name,
    'shipping_cost', o.shipping_cost,
    'total', o.total,
    'payment_method', o.payment_method,
    'customer_name', o.customer_name,
    'customer_phone', o.customer_phone,
    'customer_email', o.customer_email,
    'customer_address', o.customer_address,
    'customer_city', o.customer_city,
    'customer_province', o.customer_province,
    'customer_postal_code', o.customer_postal_code,
    'customer_note', o.customer_note,
    'resi', o.resi,
    'scheduled_date', o.scheduled_date,
    'created_at', o.created_at,
    'updated_at', o.updated_at,
    'order_items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.created_at asc)
      from public.order_items i
      where i.order_id = o.id
    ), '[]'::jsonb)
  )
  into v_result
  from public.orders o
  where upper(o.id) = upper(trim(p_order_id))
  limit 1;

  return v_result;
end;
$$;

create or replace function public.lookup_orders_by_phone(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_norm text;
  v_result jsonb;
begin
  v_norm := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if left(v_norm, 2) = '62' then
    v_norm := '0' || substring(v_norm from 3);
  end if;

  if length(v_norm) < 8 then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'status', o.status,
      'subtotal', o.subtotal,
      'shipping_id', o.shipping_id,
      'shipping_name', o.shipping_name,
      'shipping_cost', o.shipping_cost,
      'total', o.total,
      'payment_method', o.payment_method,
      'customer_name', o.customer_name,
      'customer_phone', o.customer_phone,
      'customer_email', o.customer_email,
      'customer_address', o.customer_address,
      'customer_city', o.customer_city,
      'customer_province', o.customer_province,
      'customer_postal_code', o.customer_postal_code,
      'customer_note', o.customer_note,
      'resi', o.resi,
      'scheduled_date', o.scheduled_date,
      'created_at', o.created_at,
      'updated_at', o.updated_at,
      'order_items', coalesce((
        select jsonb_agg(to_jsonb(i) order by i.created_at asc)
        from public.order_items i
        where i.order_id = o.id
      ), '[]'::jsonb)
    ) order by o.created_at desc
  ), '[]'::jsonb)
  into v_result
  from public.orders o
  where (
    case
      when left(regexp_replace(o.customer_phone, '[^0-9]', '', 'g'), 2) = '62'
        then '0' || substring(regexp_replace(o.customer_phone, '[^0-9]', '', 'g') from 3)
      else regexp_replace(o.customer_phone, '[^0-9]', '', 'g')
    end
  ) = v_norm;

  return v_result;
end;
$$;

create or replace function public.lookup_orders_by_ids(p_ids text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if p_ids is null or array_length(p_ids, 1) is null then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'status', o.status,
      'subtotal', o.subtotal,
      'shipping_id', o.shipping_id,
      'shipping_name', o.shipping_name,
      'shipping_cost', o.shipping_cost,
      'total', o.total,
      'payment_method', o.payment_method,
      'customer_name', o.customer_name,
      'customer_phone', o.customer_phone,
      'customer_email', o.customer_email,
      'customer_address', o.customer_address,
      'customer_city', o.customer_city,
      'customer_province', o.customer_province,
      'customer_postal_code', o.customer_postal_code,
      'customer_note', o.customer_note,
      'resi', o.resi,
      'scheduled_date', o.scheduled_date,
      'created_at', o.created_at,
      'updated_at', o.updated_at,
      'order_items', coalesce((
        select jsonb_agg(to_jsonb(i) order by i.created_at asc)
        from public.order_items i
        where i.order_id = o.id
      ), '[]'::jsonb)
    ) order by o.created_at desc
  ), '[]'::jsonb)
  into v_result
  from public.orders o
  where upper(o.id) = any(select upper(unnest(p_ids)));

  return v_result;
end;
$$;

create or replace function public.decrement_original_design_stock(p_design_id uuid, p_qty integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.original_designs
  set stock = greatest(0, stock - greatest(0, p_qty))
  where id = p_design_id;
end;
$$;

grant execute on function public.lookup_order_by_id(text) to anon, authenticated, service_role;
grant execute on function public.lookup_orders_by_phone(text) to anon, authenticated, service_role;
grant execute on function public.lookup_orders_by_ids(text[]) to anon, authenticated, service_role;
grant execute on function public.decrement_original_design_stock(uuid, integer) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('brand-designs', 'brand-designs', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('custom-uploads', 'custom-uploads', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']),
  ('photobooth-frames', 'photobooth-frames', true, 15728640, array['image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Bucket brand-designs: public read, admin authenticated write/update/delete
drop policy if exists "Public read brand-designs" on storage.objects;
create policy "Public read brand-designs"
  on storage.objects for select
  to public
  using (bucket_id = 'brand-designs');

drop policy if exists "Admin upload brand-designs" on storage.objects;
create policy "Admin upload brand-designs"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'brand-designs');

drop policy if exists "Admin update brand-designs" on storage.objects;
create policy "Admin update brand-designs"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'brand-designs');

drop policy if exists "Admin delete brand-designs" on storage.objects;
create policy "Admin delete brand-designs"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'brand-designs');

-- Bucket custom-uploads: guest upload saat checkout, admin kelola
drop policy if exists "Public read custom-uploads" on storage.objects;
create policy "Public read custom-uploads"
  on storage.objects for select
  to public
  using (bucket_id = 'custom-uploads');

drop policy if exists "Guest upload custom-uploads" on storage.objects;
create policy "Guest upload custom-uploads"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'custom-uploads');

drop policy if exists "Admin delete custom-uploads" on storage.objects;
create policy "Admin delete custom-uploads"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'custom-uploads');

-- Bucket photobooth-frames: public read untuk rendering Canvas (CORS), admin kelola
drop policy if exists "Public read photobooth-frames" on storage.objects;
create policy "Public read photobooth-frames"
  on storage.objects for select
  to public
  using (bucket_id = 'photobooth-frames');

drop policy if exists "Admin upload photobooth-frames" on storage.objects;
create policy "Admin upload photobooth-frames"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'photobooth-frames');

drop policy if exists "Admin update photobooth-frames" on storage.objects;
create policy "Admin update photobooth-frames"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'photobooth-frames');

drop policy if exists "Admin delete photobooth-frames" on storage.objects;
create policy "Admin delete photobooth-frames"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'photobooth-frames');

-- -----------------------------------------------------------------------------
-- 6. TABEL: photobooth_frames (Frame PNG Transparan Buatan Admin + Auto-Slot)
-- -----------------------------------------------------------------------------
create table if not exists public.photobooth_frames (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  layout_type text not null default 'strip_4'
    check (layout_type in ('single_1', 'strip_3', 'strip_4', 'grid_2x2', 'twin_strip')),
  frame_image_url text not null,
  canvas_width integer not null default 600 check (canvas_width > 0),
  canvas_height integer not null default 1800 check (canvas_height > 0),
  slots jsonb not null default '[]'::jsonb,
  is_twin_strip boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_photobooth_frames_active
  on public.photobooth_frames (is_active, created_at desc);

drop trigger if exists trg_photobooth_frames_updated_at on public.photobooth_frames;
create trigger trg_photobooth_frames_updated_at
  before update on public.photobooth_frames
  for each row execute function public.set_updated_at();

revoke all on table public.photobooth_frames from anon;
grant select on table public.photobooth_frames to anon;
grant select, insert, update, delete on table public.photobooth_frames to authenticated;
grant all privileges on table public.photobooth_frames to service_role;

alter table public.photobooth_frames enable row level security;

drop policy if exists "Public can view active photobooth frames" on public.photobooth_frames;
drop policy if exists "Authenticated admin select photobooth frames" on public.photobooth_frames;
drop policy if exists "Authenticated admin insert photobooth frames" on public.photobooth_frames;
drop policy if exists "Authenticated admin update photobooth frames" on public.photobooth_frames;
drop policy if exists "Authenticated admin delete photobooth frames" on public.photobooth_frames;

create policy "Public can view active photobooth frames"
  on public.photobooth_frames
  for select
  to anon
  using (is_active = true);

create policy "Authenticated admin select photobooth frames"
  on public.photobooth_frames
  for select
  to authenticated
  using (true);

create policy "Authenticated admin insert photobooth frames"
  on public.photobooth_frames
  for insert
  to authenticated
  with check (true);

create policy "Authenticated admin update photobooth frames"
  on public.photobooth_frames
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admin delete photobooth frames"
  on public.photobooth_frames
  for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 7. TABEL: store_settings (Pengaturan Toko Termasuk Foto QRIS Dinamis)
-- -----------------------------------------------------------------------------
create table if not exists public.store_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

revoke all on table public.store_settings from anon;
grant select on table public.store_settings to anon;
grant select, insert, update, delete on table public.store_settings to authenticated;
grant all privileges on table public.store_settings to service_role;

alter table public.store_settings enable row level security;

drop policy if exists "Public can read store settings" on public.store_settings;
drop policy if exists "Authenticated admin select store settings" on public.store_settings;
drop policy if exists "Authenticated admin insert store settings" on public.store_settings;
drop policy if exists "Authenticated admin update store settings" on public.store_settings;
drop policy if exists "Authenticated admin delete store settings" on public.store_settings;

create policy "Public can read store settings"
  on public.store_settings
  for select
  to anon
  using (true);

create policy "Authenticated admin select store settings"
  on public.store_settings
  for select
  to authenticated
  using (true);

create policy "Authenticated admin insert store settings"
  on public.store_settings
  for insert
  to authenticated
  with check (true);

create policy "Authenticated admin update store settings"
  on public.store_settings
  for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admin delete store settings"
  on public.store_settings
  for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 8. REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'original_designs'
  ) then
    alter publication supabase_realtime add table public.original_designs;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'photobooth_frames'
  ) then
    alter publication supabase_realtime add table public.photobooth_frames;
  end if;
end $$;

-- Segarkan cache skema & izin PostgREST agar perubahan GRANT/RLS langsung aktif
notify pgrst, 'reload schema';
