-- Aurevo: "como fazer" do exercício criado pela pessoa (os do catálogo têm o texto no app).
-- Até 1000 caracteres; só quem criou lê e altera (a RLS de custom_exercises já garante).
alter table custom_exercises add column description text
  check (description is null or length(description) <= 1000);
grant insert (description), update (description) on custom_exercises to authenticated;
