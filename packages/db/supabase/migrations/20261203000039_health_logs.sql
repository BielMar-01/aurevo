-- Aurevo: saúde leve (água, sono e humor). Só da própria pessoa: não aparece para ninguém, nem em
-- Casal, Família ou Grupos.

create table health_logs (
  owner_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('water', 'sleep', 'mood')),
  -- Água: copos (0 a 40). Sono: décimos de hora (0,5 a 24 h). Humor: 1 (muito mal) a 5 (muito bem).
  value int not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, kind, day),
  check (day between date '2000-01-01' and date '2100-01-01'),
  check (
    case kind
      when 'water' then value between 0 and 40
      when 'sleep' then value between 5 and 240
      else value between 1 and 5
    end
  )
);
create index on health_logs (owner_id, day desc);

revoke all on health_logs from anon, authenticated;
grant select, delete, insert (owner_id, day, kind, value), update (value) on health_logs to authenticated;
alter table health_logs enable row level security;
create policy health_logs_own on health_logs for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
