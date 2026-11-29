-- A vendég nyilatkozata arról, hogy elmúlt 18 éves. A foglaláskor kötelező, az időpontját
-- mentjük. A korábbi foglalásoknál üres (akkor még nem kértük).
alter table public.bookings add column adult_confirmed_at timestamptz;
