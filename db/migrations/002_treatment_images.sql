-- Kezelésekhez tartozó képek. A képfájlok a Netlify Blobsban vannak, itt csak a hivatkozásuk.
create table public.treatment_images (
  id           uuid primary key default gen_random_uuid(),
  treatment_id uuid not null references public.treatments (id) on delete cascade,
  blob_key     text not null unique,           -- a nagy kép kulcsa a tárban (a kis kép: <kulcs>-thumb)
  width        integer not null check (width > 0),
  height       integer not null check (height > 0),
  alt          text not null default '' check (char_length(alt) <= 200),
  sort_order   integer not null default 0,
  is_cover     boolean not null default false,
  created_at   timestamptz not null default now()
);

create index treatment_images_treatment_idx on public.treatment_images (treatment_id, sort_order);
-- Kezelésenként legfeljebb egy borítókép
create unique index treatment_images_one_cover on public.treatment_images (treatment_id) where is_cover;
