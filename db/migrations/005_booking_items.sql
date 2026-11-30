-- Több kezelés egy foglalásban (docs/FEJLESZTESI-TERV.md, 2. fejlesztés).
--
-- A foglalás kezelései a booking_items táblába kerülnek, a foglalás pillanatában érvényes
-- névvel, időtartammal és árral. A bookings tábla treatment_name és price_huf oszlopa
-- összesítés marad (összefűzött nevek, árak összege), a treatment_id csak egy kezelésnél
-- töltődik ki. A foglalás hossza (end_at - start_at) a kezelések idejének összege.

create table public.booking_items (
  id             uuid primary key default gen_random_uuid(),
  booking_id     uuid not null references public.bookings (id) on delete cascade,
  treatment_id   uuid references public.treatments (id) on delete set null,
  treatment_name text not null,                                   -- pillanatkép
  duration_min   integer not null check (duration_min between 5 and 480), -- pillanatkép
  price_huf      integer not null check (price_huf >= 0),          -- pillanatkép
  sort_order     integer not null default 0
);
create index booking_items_booking_idx on public.booking_items (booking_id, sort_order);

-- A meglévő foglalások átmásolása, foglalásonként egy tétellel. Az időtartam a foglalás
-- hosszából jön, mert a kezelés ideje azóta változhatott.
insert into public.booking_items (booking_id, treatment_id, treatment_name, duration_min, price_huf, sort_order)
select id, treatment_id, treatment_name,
       least(greatest(round(extract(epoch from (end_at - start_at)) / 60)::integer, 5), 480),
       price_huf, 1
  from public.bookings;

-- A régi, egy kezeléses függvény helyére a kezeléslistát fogadó változat jön.
drop function public.create_booking(uuid, timestamptz, text, text, text, text, text);

-- ---------------------------------------------------------------------------
-- Foglalás létrehozása egy vagy több kezelésre: minden szabályt az adatbázis ellenőriz.
-- A kezelések a beállított sorrendjük (sort_order, név) szerint kerülnek a foglalásba.
-- ---------------------------------------------------------------------------
create function public.create_booking(
  p_treatment_ids uuid[],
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
  v_count     integer := coalesce(cardinality(p_treatment_ids), 0);
  v_found     integer;
  v_duration  integer;
  v_price     integer;
  v_names     text;
  v_s         public.settings;
  v_oh        public.opening_hours;
  v_end_at    timestamptz;
  v_local     timestamp;
  v_local_e   timestamp;
  v_minutes   integer;
  v_id        uuid;
begin
  -- 1–5 kezelés, ismétlődés nélkül
  if v_count < 1 or v_count > 5
     or (select count(distinct x) from unnest(p_treatment_ids) as x) <> v_count then
    raise exception 'INVALID_TREATMENTS';
  end if;

  select count(*), sum(duration_min), sum(price_huf),
         string_agg(name, ' + ' order by sort_order, name)
    into v_found, v_duration, v_price, v_names
    from public.treatments
   where id = any (p_treatment_ids) and active;
  if v_found <> v_count then
    raise exception 'TREATMENT_NOT_FOUND';
  end if;

  select * into v_s from public.settings where id = 1;
  v_end_at := p_start_at + make_interval(mins => v_duration);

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

  -- A lejárt, meg nem erősített foglalások felszabadítása az adott sávban.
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
      case when v_count = 1 then p_treatment_ids[1] end, v_names, v_price,
      p_customer_name, lower(p_email), p_phone, nullif(p_note, ''),
      p_start_at, v_end_at, 'pending', p_token_hash,
      now() + make_interval(mins => v_s.pending_expiry_min)
    )
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;

  insert into public.booking_items (booking_id, treatment_id, treatment_name, duration_min, price_huf, sort_order)
  select v_id, t.id, t.name, t.duration_min, t.price_huf,
         row_number() over (order by t.sort_order, t.name)
    from public.treatments t
   where t.id = any (p_treatment_ids);

  return v_id;
end;
$$;
