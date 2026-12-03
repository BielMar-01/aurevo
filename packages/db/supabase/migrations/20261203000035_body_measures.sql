-- Aurevo: medidas do corpo (peso e circunferências). São só da própria pessoa: não aparecem para
-- ninguém, nem em Casal, Família ou Grupos.

create table body_measures (
  owner_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('weight', 'waist', 'chest', 'hip', 'arm', 'thigh')),
  -- Em décimos: 72,5 kg vira 725; 85,5 cm vira 855. Entre 0,1 e 1000,0.
  value_x10 int not null check (value_x10 between 1 and 10000),
  created_at timestamptz not null default now(),
  primary key (owner_id, kind, day),
  -- Não aceita datas de um futuro distante nem de antes de qualquer histórico plausível.
  check (day between date '2000-01-01' and date '2100-01-01')
);
create index on body_measures (owner_id, day desc);

revoke all on body_measures from anon, authenticated;
grant select, delete, insert (owner_id, day, kind, value_x10), update (value_x10)
  on body_measures to authenticated;
alter table body_measures enable row level security;
create policy body_measures_own on body_measures for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
