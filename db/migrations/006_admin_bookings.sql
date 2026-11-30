-- Admin által rögzített foglalás (docs/FEJLESZTESI-TERV.md, 1. fejlesztés).
--
-- Az admin felületen (pl. telefonos bejelentkezésnél) rögzített foglalás azonnal megerősített,
-- nincs vendég linkje (token), nem jár le, és nem megy ki róla email. Az email cím és a
-- telefonszám nem kötelező. A foglalási szabályokból az előre jelzés és a foglalási horizont
-- nem vonatkozik rá; a nyitvatartás, a lépésköz és a zárva tartó nap igen, de ezeket az admin
-- egy „mégis rögzítem” jelöléssel (p_force) felülbírálhatja. Az ütközés mindig tiltott.

alter table public.bookings
  add column created_by text not null default 'customer' check (created_by in ('customer', 'admin'));

alter table public.bookings alter column email drop not null;
alter table public.bookings alter column phone drop not null;
alter table public.bookings alter column token_hash drop not null;

-- Online foglalásnál továbbra is kötelező az email, a telefonszám és a token.
alter table public.bookings add constraint bookings_customer_fields check (
  created_by = 'admin' or (email is not null and phone is not null and token_hash is not null)
);

-- ---------------------------------------------------------------------------
-- Közös ellenőrzés: kezelések, időpont szabályai. Kiszámolja a foglalás végét, az összefűzött
-- kezelésneveket és a végösszeget. Hibakódok: INVALID_TREATMENTS, TREATMENT_NOT_FOUND, IN_PAST,
-- TOO_SOON, TOO_FAR, OUTSIDE_OPENING_HOURS, INVALID_SLOT, CLOSED_DAY.
--   p_admin: az előre jelzés és a horizont nem vonatkozik rá (de múltbeli időpont nem lehet)
--   p_force: a nyitvatartás, a lépésköz és a zárva tartó nap ellenőrzése kimarad (csak adminnak)
-- ---------------------------------------------------------------------------
create function public.check_booking(
  p_treatment_ids uuid[],
  p_start_at      timestamptz,
  p_admin         boolean,
  p_force         boolean,
  out end_at          timestamptz,
  out treatment_names text,
  out price_huf       integer
)
language plpgsql
set search_path = public
as $$
declare
  v_count     integer := coalesce(cardinality(p_treatment_ids), 0);
  v_found     integer;
  v_duration  integer;
  v_s         public.settings;
  v_oh        public.opening_hours;
  v_local     timestamp;
  v_local_e   timestamp;
  v_minutes   integer;
begin
  -- 1–5 kezelés, ismétlődés nélkül
  if v_count < 1 or v_count > 5
     or (select count(distinct x) from unnest(p_treatment_ids) as x) <> v_count then
    raise exception 'INVALID_TREATMENTS';
  end if;

  select count(*), sum(t.duration_min), sum(t.price_huf),
         string_agg(t.name, ' + ' order by t.sort_order, t.name)
    into v_found, v_duration, price_huf, treatment_names
    from public.treatments t
   where t.id = any (p_treatment_ids) and t.active;
  if v_found <> v_count then
    raise exception 'TREATMENT_NOT_FOUND';
  end if;

  select * into v_s from public.settings where id = 1;
  end_at := p_start_at + make_interval(mins => v_duration);

  if p_admin then
    if p_start_at < now() then
      raise exception 'IN_PAST';
    end if;
  else
    if p_start_at < now() + make_interval(hours => v_s.min_notice_hours) then
      raise exception 'TOO_SOON';
    end if;
    if p_start_at > now() + make_interval(days => v_s.booking_horizon_days) then
      raise exception 'TOO_FAR';
    end if;
  end if;

  if p_admin and p_force then
    return;
  end if;

  v_local   := p_start_at at time zone 'Europe/Budapest';
  v_local_e := end_at     at time zone 'Europe/Budapest';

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
end;
$$;

-- A lejárt, meg nem erősített foglalások felszabadítása egy idősávban.
create function public.release_expired(p_start_at timestamptz, p_end_at timestamptz)
returns void
language sql
set search_path = public
as $$
  update public.bookings
     set status = 'expired'
   where status = 'pending'
     and expires_at < now()
     and tstzrange(start_at, end_at, '[)') && tstzrange(p_start_at, p_end_at, '[)');
$$;

-- A foglalás kezeléseinek mentése a foglaláskori adatokkal, a kezelések sorrendjében.
create function public.insert_booking_items(p_booking_id uuid, p_treatment_ids uuid[])
returns void
language sql
set search_path = public
as $$
  insert into public.booking_items (booking_id, treatment_id, treatment_name, duration_min, price_huf, sort_order)
  select p_booking_id, t.id, t.name, t.duration_min, t.price_huf,
         row_number() over (order by t.sort_order, t.name)
    from public.treatments t
   where t.id = any (p_treatment_ids);
$$;

-- ---------------------------------------------------------------------------
-- Online foglalás (változatlan működés, a közös ellenőrzéssel).
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(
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
  v_c   record;
  v_s   public.settings;
  v_id  uuid;
begin
  select * into v_c from public.check_booking(p_treatment_ids, p_start_at, false, false);
  select * into v_s from public.settings where id = 1;
  perform public.release_expired(p_start_at, v_c.end_at);

  begin
    insert into public.bookings (
      treatment_id, treatment_name, price_huf,
      customer_name, email, phone, note,
      start_at, end_at, status, token_hash, expires_at, created_by
    ) values (
      case when cardinality(p_treatment_ids) = 1 then p_treatment_ids[1] end,
      v_c.treatment_names, v_c.price_huf,
      p_customer_name, lower(p_email), p_phone, nullif(p_note, ''),
      p_start_at, v_c.end_at, 'pending', p_token_hash,
      now() + make_interval(mins => v_s.pending_expiry_min), 'customer'
    )
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;

  perform public.insert_booking_items(v_id, p_treatment_ids);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin által rögzített foglalás: azonnal megerősített, token és lejárat nélkül. Az admin
-- nyilatkozott arról, hogy a vendég elmúlt 18 éves (az űrlapon kötelező).
-- ---------------------------------------------------------------------------
create function public.create_booking_admin(
  p_treatment_ids uuid[],
  p_start_at      timestamptz,
  p_customer_name text,
  p_email         text,
  p_phone         text,
  p_note          text,
  p_force         boolean
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_c   record;
  v_id  uuid;
begin
  select * into v_c from public.check_booking(p_treatment_ids, p_start_at, true, coalesce(p_force, false));
  perform public.release_expired(p_start_at, v_c.end_at);

  begin
    insert into public.bookings (
      treatment_id, treatment_name, price_huf,
      customer_name, email, phone, note,
      start_at, end_at, status, confirmed_at, adult_confirmed_at, created_by
    ) values (
      case when cardinality(p_treatment_ids) = 1 then p_treatment_ids[1] end,
      v_c.treatment_names, v_c.price_huf,
      p_customer_name, nullif(lower(trim(p_email)), ''), nullif(trim(p_phone), ''), nullif(p_note, ''),
      p_start_at, v_c.end_at, 'confirmed', now(), now(), 'admin'
    )
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;

  perform public.insert_booking_items(v_id, p_treatment_ids);
  return v_id;
end;
$$;
