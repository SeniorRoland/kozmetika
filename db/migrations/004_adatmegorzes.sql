-- Adatmegőrzés: a foglalási adatokat a foglalt időponttól számított 6 hónapig tároljuk
-- (adatkezelési tájékoztató 2.1. pont), utána töröljük. A törlést a napi ütemezett
-- Netlify függvény (netlify/functions/adattorles.mts) futtatja.
create or replace function public.purge_old_bookings()
returns integer
language sql
set search_path = public
as $$
  with deleted as (
    delete from public.bookings
     where start_at < now() - interval '6 months'
    returning 1
  )
  select count(*)::integer from deleted;
$$;
