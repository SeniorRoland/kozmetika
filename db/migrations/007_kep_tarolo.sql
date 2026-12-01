-- Melyik tárban van a kép fájlja: 'netlify' (Netlify Blobs, helyben .data/blobs) vagy 'ftp'
-- (saját webtárhely, pl. kepek.jucakozmetika.hu, a böngésző közvetlenül onnan tölti le).
-- A meglévő képek a Netlify Blobsban vannak, ezért az alapérték 'netlify'. Visszafelé
-- kompatibilis: a régi kód nem ismeri az oszlopot, és az alapértékkel szúr be.
alter table public.treatment_images
  add column storage text not null default 'netlify' check (storage in ('netlify', 'ftp'));
