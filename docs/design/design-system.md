# Design system Journal (Aurevo)

Base: `docs/design/marca-e-design-system.md` (marca, voz, acessibilidade). Este arquivo diz **como montar telas**. Fonte da verdade dos valores: `apps/web/src/app/globals.css`. Tipografia: Newsreader (títulos, números, menu) e IBM Plex Sans (interface).

## Regras

1. Cor, canto, sombra e espaço vêm de tokens (`bg-surface-200`, `text-ink-muted`, `rounded-md`). Nunca valor fixo.
2. Telas usam as peças de `@/components/ui` em vez de repetir classes. As classes antigas (`card`, `button-primary`, `button-ghost`, `field`, `sticky-note`) seguem valendo como apelidos, até a Etapa 5 migrar as telas.
3. Todo estado leva palavra ou ícone, não só cor. Alvo de toque mínimo 44px. Foco visível (já global).
4. Pares de cor novos entram em `src/design/contrast.test.ts`.

## Tokens de forma

| Token | Valor | Uso |
|---|---|---|
| `rounded-md` | 8px | campos, botões, itens de menu |
| `rounded-lg` | 10px | listas |
| `rounded-xl` | 11px | cartões |
| `rounded-2xl` | 15px | folhas e diálogos |
| `rounded-full` | pílula | chips, selos, botão de lançar |
| `shadow-sm` / `shadow-md` / `shadow-lg` | borda de papel / destaque / folha | cartão comum / cartão deep e bilhete / modal |
| `tracking-label` | 0,14em | rótulos em caixa alta |

## Peças (`components/ui`)

| Peça | Para quê | Notas |
|---|---|---|
| `Button` (`primary`, `ghost`, `aura`), `buttonClass()` | ações | `type="button"` por padrão; `buttonClass` dá a mesma cara a um `<Link>` |
| `Card` (`tone="paper"` ou `"deep"`, `as`) | cartão sobre a folha; `deep` é o azul-marinho do Dinheiro livre | |
| `Note` | bilhete com fita: avisos e destaques sem alarme | substitui `sticky-note` |
| `Label` | rótulo pequeno em caixa alta | |
| `Heading` (`level`, `accent`) | títulos em Newsreader com palavra em itálico azul | a ordem dos níveis é de quem usa |
| `Mark` | marca-texto num trecho | |
| `Progress` (`value`, `max`, `label`, `tone`) | barra com `role="progressbar"` | `label` obrigatório |
| `Chip`, `Tabs` | filtros e escolhas em pílula (`aria-pressed`) | `Tabs` é um grupo de botões; o conteúdo troca por conta de quem usa |
| `Badge` (`neutral`, `info`, `couple`, `family`) | selo curto sem ação | leve sempre uma palavra |
| `Field`, `MoneyField`, `CheckField`, `SelectField` | campos com rótulo | re-exportados de `components/fields.tsx` |
| `RuledTextarea` | texto em folha pautada (diário, respostas) | cresce com o texto |
| `EmptyState` | área sem conteúdo | |

## Responsivo

Largura de conteúdo até 1120px; margem lateral 16px (celular), 24px (tablet), 40px (desktop). Navegação: barra inferior no celular, menu lateral de 96px no tablet e 248px no desktop (recolhível para 76px). Modais: folha que sobe no celular, janela de 34rem a partir de 640px.

## Temas

Claro (padrão), Escuro e Automático, por aparelho, por `light-dark()` nos tokens e `data-theme` no `<html>`. Texto grande (112,5% e 125%) e movimento reduzido são preferências à parte, em Perfil.
