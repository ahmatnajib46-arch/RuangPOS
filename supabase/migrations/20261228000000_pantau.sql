-- Tahap 2: data satu arah dari tablet kasir, dibaca pemilik dari HP.
-- Hanya akun yang terdaftar di tabel akses yang boleh membaca/menulis. Tidak ada yang boleh menghapus.

create table public.akses (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'tablet'))
);

create table public.sales (
  id text primary key,
  date timestamptz not null,
  items jsonb not null,
  subtotal bigint not null,
  discount bigint not null,
  tax bigint not null,
  total bigint not null,
  method text not null,
  cash bigint not null,
  voided boolean not null,
  void_reason text,
  voided_at timestamptz,
  table_number text,
  shift_id text
);
create index sales_date on public.sales (date);
create index sales_voided_at on public.sales (voided_at) where voided;

create table public.shifts (
  id text primary key,
  opened_at timestamptz not null,
  closed_at timestamptz,
  status text not null check (status in ('open', 'closed')),
  cashier_name text,
  note text,
  opening_cash bigint not null,
  revenue bigint,
  sale_count integer,
  expected_cash bigint,
  counted_cash bigint,
  difference bigint
);
create index shifts_opened_at on public.shifts (opened_at);

create table public.products (
  id text primary key,
  name text not null,
  category text,
  price bigint not null,
  stock bigint,
  min_stock bigint,
  active boolean not null
);

create table public.sync_status (
  id integer primary key check (id = 1),
  last_sync timestamptz not null default now()
);

-- Riwayat tidak boleh mundur (mis. tablet memulihkan cadangan lama):
-- transaksi hanya bisa berubah menjadi batal, shift yang sudah tutup tidak berubah.
create function public.keep_sale() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.voided and not old.voided then return new; end if;
  return old;
end $$;
create trigger keep_sale before update on public.sales for each row execute function public.keep_sale();

create function public.keep_shift() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'closed' then return old; end if;
  return new;
end $$;
create trigger keep_shift before update on public.shifts for each row execute function public.keep_shift();

create function public.stamp_sync() returns trigger language plpgsql set search_path = '' as $$
begin
  new.last_sync := now();
  return new;
end $$;
create trigger stamp_sync before insert or update on public.sync_status for each row execute function public.stamp_sync();

alter table public.akses enable row level security;
alter table public.sales enable row level security;
alter table public.shifts enable row level security;
alter table public.products enable row level security;
alter table public.sync_status enable row level security;

revoke all on public.akses, public.sales, public.shifts, public.products, public.sync_status from anon, authenticated;
grant select on public.akses to authenticated;
grant select, insert, update on public.sales, public.shifts, public.products, public.sync_status to authenticated;

-- Daftar akses hanya diisi lewat SQL Editor; tiap akun cuma bisa melihat barisnya sendiri.
create policy akses_sendiri on public.akses for select to authenticated using (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['sales', 'shifts', 'products', 'sync_status'] loop
    execute format('create policy baca on public.%I for select to authenticated using (exists (select 1 from public.akses a where a.user_id = (select auth.uid())))', t);
    execute format('create policy tambah on public.%I for insert to authenticated with check (exists (select 1 from public.akses a where a.user_id = (select auth.uid()) and a.role = ''tablet''))', t);
    execute format('create policy ubah on public.%I for update to authenticated using (exists (select 1 from public.akses a where a.user_id = (select auth.uid()) and a.role = ''tablet'')) with check (exists (select 1 from public.akses a where a.user_id = (select auth.uid()) and a.role = ''tablet''))', t);
  end loop;
end $$;
