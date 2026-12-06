-- Aurevo: o valor inicial de uma conta pode ser corrigido depois de criada (RN-183). O saldo de hoje continua
-- sendo o valor inicial mais os lançamentos, então mudar o inicial ajusta o saldo na mesma quantia.
grant update (opening_balance_cents) on accounts to authenticated;
