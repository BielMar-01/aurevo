# Repaginação Aurevo-Lab

Referência oficial: `Aurevo-Lab/` (protótipo com 82 telas, não editar). Fase 1 (análise e plano) concluída; **implementação aguarda aprovação**.

| Documento | Conteúdo |
|---|---|
| [01-inventario-de-telas.md](01-inventario-de-telas.md) | as 82 telas do Lab × as rotas do app |
| [02-design-system.md](02-design-system.md) | tokens e componentes: o que já é igual e o que difere |
| [03-mapeamento-de-componentes.md](03-mapeamento-de-componentes.md) | peça do Lab → componente do app |
| [04-plano-e-checklist.md](04-plano-e-checklist.md) | etapas R0 a R11 e checklist |
| [05-matriz-de-testes.md](05-matriz-de-testes.md) | 9 larguras, perfis, camadas de teste |
| [06-pendencias-e-decisoes.md](06-pendencias-e-decisoes.md) | decisões D1 a D6 e pendências |

## Resumo da análise

- **78 das 82 telas já existem no app com a mesma rota.** Só `/diario`, `/devocional` e `/atlas` são novas; `/lab` é o console de testes do protótipo.
- **Paleta, formas, ilustrações e primitivas** já foram adotadas na `main` (Journal 2.0). O que o Lab muda de fato: **menu lateral com grupos e recolher persistente, cabeçalho em todas as telas, menu rápido e Índice, barra de baixo com Menu, composição de cada tela (ex.: Hoje com 3 cartões-resumo), estados padronizados e 3 telas novas.**
- O app Android existente é uma TWA do site; acompanha a versão web.
