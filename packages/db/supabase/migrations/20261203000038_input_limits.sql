-- Aurevo: limites de tamanho no banco. O aplicativo já limita o que a pessoa digita, mas a API do
-- banco é pública para quem tem conta: sem estes limites, dá para gravar textos e blocos gigantes
-- por fora do aplicativo (e, em espaço compartilhado, estourar a tela de quem divide).

alter table profiles add constraint profile_name_is_valid
  check (length(btrim(display_name)) between 1 and 80);

alter table items add constraint item_title_is_valid
  check (length(btrim(title)) between 1 and 200);

-- O maior item legítimo (tarefa com 20 etapas e 5 etiquetas) fica abaixo de 5 mil caracteres.
alter table items add constraint item_data_is_small
  check (length(data::text) <= 20000);

alter table receivables add constraint receivable_text_is_valid
  check (length(btrim(debtor_name)) between 1 and 80 and (reason is null or length(reason) <= 200));

alter table money_settings add constraint muted_alerts_are_small
  check (cardinality(muted_alerts) <= 50 and length(array_to_string(muted_alerts, ',')) <= 2000);
