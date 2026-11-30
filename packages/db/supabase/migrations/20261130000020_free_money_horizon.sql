-- Aurevo: até quando o dinheiro livre conta as contas a pagar (RN-062), por pessoa.
-- A versão anterior do app não lê nem grava a coluna; o valor padrão vale para quem não escolheu.
alter table money_settings
  add column free_horizon text not null default 'next_income'
    check (free_horizon in ('next_income', 'month_end', '30_days'));
