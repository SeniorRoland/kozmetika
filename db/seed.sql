-- Kezdő adatok. FELTÉTELEZÉS: a kezelések, árak és a nyitvatartás minta adatok,
-- az admin felületen bármikor átírhatók.

insert into public.opening_hours (weekday, open_time, close_time) values
  (1, '09:00', '18:00'),
  (2, '09:00', '18:00'),
  (3, '09:00', '18:00'),
  (4, '10:00', '19:00'),
  (5, '09:00', '17:00'),
  (6, '09:00', '13:00'),
  (7, null, null)
on conflict (weekday) do nothing;

insert into public.treatments (category, name, description, duration_min, price_huf, sort_order) values
  ('Arckezelések', 'Klasszikus arctisztító kezelés',
   'Bőrdiagnosztika, mélytisztítás, radírozás, tisztítás, bőrtípusnak megfelelő pakolás és nyugtató masszázs.', 75, 14900, 10),
  ('Arckezelések', 'Hidratáló kezelés',
   'Intenzív hidratálás hialuronsavas hatóanyagokkal, száraz és fáradt bőrre.', 60, 13900, 20),
  ('Arckezelések', 'Anti-aging kezelés',
   'Feszesítő, ránctalanító kezelés peptidekkel és arcmasszázzsal.', 90, 18900, 30),
  ('Arckezelések', 'Kémiai hámlasztás',
   'Gyümölcssavas hámlasztás egyenletesebb bőrtónusért és finomabb bőrfelszínért.', 45, 12900, 40),
  ('Szempilla és szemöldök', 'Szemöldökformázás', 'Formázás gyantával vagy csipesszel.', 20, 3500, 50),
  ('Szempilla és szemöldök', 'Szemöldök- és szempillafestés', 'Tartós festés a természetes hatásért.', 30, 4500, 60),
  ('Szempilla és szemöldök', 'Szempilla lifting', 'Szempilla göndörítés és festés, 6–8 hétig tartó hatással.', 60, 12900, 70),
  ('Gyantázás', 'Arc gyantázás', 'Bajusz, áll vagy teljes arc.', 15, 2500, 80),
  ('Gyantázás', 'Láb gyantázás (teljes)', 'Teljes láb gyantázása.', 45, 8900, 90);
