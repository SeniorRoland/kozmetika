-- Juca Kozmetika – kezdeti adatbázis séma
-- Futtatás: `npm run db:migrate` (a DATABASE_URL adatbázison).

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Kezelések
-- ---------------------------------------------------------------------------
create table public.treatments (
  id           uuid primary key default gen_random_uuid(),
  category     text not null,
  name         text not null,
  description  text not null default '',
  duration_min integer not null check (duration_min between 5 and 480),
  price_huf    integer not null check (price_huf >= 0),
  active       boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Beállítások (egyetlen sor)
-- ---------------------------------------------------------------------------
create table public.settings (
  id                   integer primary key default 1 check (id = 1),
  -- Lemondás csak a kezelés előtt legalább ennyi nappal lehetséges (X).
  cancel_deadline_days integer not null default 2 check (cancel_deadline_days between 0 and 60),
  -- Időpontok kezdési lépésköze percben.
  slot_step_min        integer not null default 30 check (slot_step_min between 5 and 240),
  -- Legalább ennyi órával előre lehet foglalni.
  min_notice_hours     integer not null default 12 check (min_notice_hours between 0 and 720),
  -- Legfeljebb ennyi nappal előre lehet foglalni.
  booking_horizon_days integer not null default 60 check (booking_horizon_days between 1 and 365),
  -- Ennyi perc alatt kell a vendégnek megerősítenie a foglalást az emailben kapott linkkel.
  pending_expiry_min   integer not null default 60 check (pending_expiry_min between 5 and 1440),
  -- Ide érkeznek az értesítések és a kapcsolat üzenetek (üresen: SALON_EMAIL env).
  notification_email   text,
  updated_at           timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- ---------------------------------------------------------------------------
-- Nyitvatartás (ISO hét napja: 1 = hétfő … 7 = vasárnap; null = zárva)
-- ---------------------------------------------------------------------------
create table public.opening_hours (
  weekday    smallint primary key check (weekday between 1 and 7),
  open_time  time,
  close_time time,
  check (
    (open_time is null and close_time is null)
    or (open_time is not null and close_time is not null and open_time < close_time)
  )
);

-- Zárva tartó napok (szabadság, ünnepnap)
create table public.closures (
  id         uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date   date not null,
  reason     text not null default '',
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- ---------------------------------------------------------------------------
-- Foglalások
-- ---------------------------------------------------------------------------
create type public.booking_status as enum ('pending', 'confirmed', 'cancelled', 'expired');

create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  treatment_id   uuid references public.treatments (id) on delete set null,
  treatment_name text not null,          -- pillanatkép a foglalás idejéből
  price_huf      integer not null,       -- pillanatkép a foglalás idejéből
  customer_name  text not null check (char_length(customer_name) between 2 and 120),
  email          text not null check (char_length(email) between 3 and 254),
  phone          text not null check (char_length(phone) between 6 and 30),
  note           text check (note is null or char_length(note) <= 1000),
  start_at       timestamptz not null,
  end_at         timestamptz not null,
  status         public.booking_status not null default 'pending',
  token_hash     text not null unique,   -- a linkben lévő token SHA-256 lenyomata
  expires_at     timestamptz,            -- meddig erősíthető meg (pending állapotban)
  created_at     timestamptz not null default now(),
  confirmed_at   timestamptz,
  cancelled_at   timestamptz,
  cancelled_by   text check (cancelled_by in ('customer', 'admin')),
  check (end_at > start_at),
  -- Dupla foglalás kizárása: aktív foglalások ideje nem fedhet át.
  constraint bookings_no_overlap exclude using gist (
    tstzrange(start_at, end_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);
create index bookings_start_idx on public.bookings (start_at);
create index bookings_status_idx on public.bookings (status);

-- ---------------------------------------------------------------------------
-- Adminok (az admin felületre belépő felhasználók). Létrehozás: `npm run admin:create`
-- ---------------------------------------------------------------------------
create table public.admin_users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  name          text not null default '',
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Foglalás létrehozása: minden szabályt az adatbázis ellenőriz.
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(
  p_treatment_id  uuid,
  p_start_at      timestamptz,
  p_customer_name text,
  p_email         text,
  p_phone         text,
  p_note          text,
  p_token_hash    text
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_t        public.treatments;
  v_s        public.settings;
  v_oh       public.opening_hours;
  v_end_at   timestamptz;
  v_local    timestamp;
  v_local_e  timestamp;
  v_minutes  integer;
  v_id       uuid;
begin
  select * into v_t from public.treatments where id = p_treatment_id and active;
  if not found then
    raise exception 'TREATMENT_NOT_FOUND';
  end if;

  select * into v_s from public.settings where id = 1;
  v_end_at := p_start_at + make_interval(mins => v_t.duration_min);

  if p_start_at < now() + make_interval(hours => v_s.min_notice_hours) then
    raise exception 'TOO_SOON';
  end if;
  if p_start_at > now() + make_interval(days => v_s.booking_horizon_days) then
    raise exception 'TOO_FAR';
  end if;

  v_local   := p_start_at at time zone 'Europe/Budapest';
  v_local_e := v_end_at   at time zone 'Europe/Budapest';

  select * into v_oh from public.opening_hours
   where weekday = extract(isodow from v_local)::smallint;
  if not found or v_oh.open_time is null
     or v_local::date <> v_local_e::date
     or v_local::time < v_oh.open_time
     or v_local_e::time > v_oh.close_time then
    raise exception 'OUTSIDE_OPENING_HOURS';
  end if;

  v_minutes := extract(epoch from (v_local::time - v_oh.open_time))::integer / 60;
  if v_minutes % v_s.slot_step_min <> 0 or extract(second from v_local) <> 0 then
    raise exception 'INVALID_SLOT';
  end if;

  if exists (select 1 from public.closures
              where v_local::date between start_date and end_date) then
    raise exception 'CLOSED_DAY';
  end if;

  -- A le nem jár, meg nem erősített foglalások felszabadítása az adott sávban.
  update public.bookings
     set status = 'expired'
   where status = 'pending'
     and expires_at < now()
     and tstzrange(start_at, end_at, '[)') && tstzrange(p_start_at, v_end_at, '[)');

  begin
    insert into public.bookings (
      treatment_id, treatment_name, price_huf,
      customer_name, email, phone, note,
      start_at, end_at, status, token_hash, expires_at
    ) values (
      v_t.id, v_t.name, v_t.price_huf,
      p_customer_name, lower(p_email), p_phone, nullif(p_note, ''),
      p_start_at, v_end_at, 'pending', p_token_hash,
      now() + make_interval(mins => v_s.pending_expiry_min)
    )
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;

  return v_id;
end;
$$;
