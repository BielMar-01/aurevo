-- Aurevo: mini devocional (um versículo por dia). É um recurso opcional, desligado por padrão: nem
-- todo mundo quer. Quem liga em Configurações vê o versículo em Hoje; desligado, nada aparece.
alter table profiles add column devotional boolean not null default false;
grant update (devotional) on profiles to authenticated;
