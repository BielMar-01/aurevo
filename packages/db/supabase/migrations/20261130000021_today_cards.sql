-- Aurevo: o que a pessoa escolheu não ver em Hoje. Guarda o que está escondido, para um bloco
-- novo aparecer para quem já tinha escolhido. A versão anterior do app ignora a coluna.
alter table profiles add column hidden_today text[] not null default '{}'
  check (hidden_today <@ array['tasks','habits','money','bills','lists','week']);
grant update (hidden_today) on profiles to authenticated;
