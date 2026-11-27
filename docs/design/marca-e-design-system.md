Aurevo organiza a vida de quem usa: dinheiro, tarefas, rotina, metas, listas, casa, pets e filhos, sozinho, em casal ou em família. A promessa é **Sua vida com mais clareza.** A marca nasce de *aura* (a luz que torna as coisas visíveis) e *evo* (evolução). Todo visual deve passar calma, confiança e inteligência, com sofisticação que nunca atrapalha a leitura.

## Conteúdo e voz

- Escreva em português do Brasil, trate a pessoa por **você**, use frases curtas e verbos no presente. Títulos e botões em *sentence case*; nomes de espaço sempre **Pessoal**, **Casal**, **Família**.
- Coloque o número primeiro e explique de onde veio. Bom: "Alimentação subiu 28% em relação à média dos últimos três meses, principalmente delivery e restaurantes." Ruim: "Você gastou demais!"
- Sem culpa, sem cobrança, sem alarme. Bom: "Lazer chegou a 92% do planejado. Restam R$ 48 até dia 30." Ruim: "Você estourou o orçamento!"
- O assistente nunca registra em silêncio quando há dúvida. Pergunte com os dados à vista: "Identifiquei uma compra de R$ 89,90 no Mercado Livre, ontem. Registrar como Compras no cartão Nubank?" Ações: **Registrar**, **Editar**, **Descartar**.
- Moeda como `R$ 1.400,00` (espaço depois de R$, vírgula decimal). Datas curtas: "ontem", "amanhã", "27 nov".
- Diga sempre quem vê o quê: "Só você vê isto", "Mariana também vê isto", "Só o resumo é compartilhado".
- Não use emoji como decoração nem em botões. No Modo Kids use ícones e ilustração, nunca emoji.

## Cor

- Fundo da página: `surface-100`. Cartões e listas: `surface-200`. Campos, trilhas e rascunhos: `surface-300`. Divisores: `line`; bordas de controle: `line-strong`.
- Texto: `ink`; apoio: `ink-muted`; placeholder e desativado: `ink-subtle`. Nunca escreva texto em `aura` sobre fundo claro: use `aura-text`.
- **Violeta (`brand`)** é confiança e inteligência: ação primária, link, item ativo e o anel do logotipo. Texto sobre ele usa `on-brand`. Uma ação primária por tela.
- **Ouro (`aura`)** é "o que importa agora": botão de lançamento rápido, pontos, o ponto do logotipo e segmentos preenchidos sobre `brand-deep`. Texto sobre ele usa `on-aura`. Nunca use `aura` como único indicador de progresso sobre fundo claro.
- **`brand-deep`** é o violeta profundo para o cartão de destaque (Dinheiro livre) e faixas de marca, com `on-brand-deep` e `on-brand-deep-muted` por cima.
- **Dinheiro**: `positive` só para o que é livre, a receber ou concluído. `negative` só para atraso, erro e ação destrutiva. **Gasto comum nunca é vermelho**: use `ink`. Verde e vermelho têm luminosidade parecida, então todo estado leva palavra ou ícone junto ("Atrasada", "A receber").
- **Espaços** têm cor própria: `space-personal`, `space-couple`, `space-family`, cada um com seu `-soft` para chips. A cor identifica o espaço; nunca a use para outro fim.
- Avisos usam `warning`/`warning-soft`; informação usa `info`/`info-soft`.
- Sem gradientes. Profundidade vem de superfícies e `shadow-sm`, `shadow-md`, `shadow-lg`.
- O tema escuro não inverte o claro: ele clareia `brand`, `aura` e os estados e troca o texto sobre eles (`on-brand`, `on-negative`). Sempre use os tokens, nunca valores fixos.

## Tipografia

- Títulos e números em **Manrope** (`display`, `h1`–`h3`, `money-hero`, `money-lg`, `money`). Interface e texto corrido em **Inter** (`body`, `body-strong`, `body-lg`, `caption`, `overline`).
- Valores em dinheiro sempre com numerais tabulares (classe `.money` ou `font-variant-numeric: tabular-nums`). `money-hero` aparece uma vez por tela.
- `overline` só acima de números e seções, em caixa alta, com no máximo três palavras.
- Texto de leitura nunca abaixo de 15px; `caption` é para metadados.

## Espaço, forma e elevação

- Grade de 4px; espaçamentos de `space-1` a `space-16`. Margem lateral: `space-4` no mobile, `space-6` no tablet, `space-10` no desktop. Conteúdo até `content-max`.
- Botões, chips e controles segmentados são `radius-pill`. Cartões, listas e folhas são `radius-xl`; campos e itens de navegação, `radius-md`.
- Bordas finas `line` mais `shadow-sm` em cartões comuns; `shadow-md` só no cartão de destaque e no botão de lançamento; `shadow-lg` em folhas e diálogos.
- Desfoque (`backdrop-filter`) só na navegação inferior e em folhas, com `surface-200` sólido como alternativa.

## Movimento

- Transições de 150 a 220 ms com *ease-out*. Microinterações: o check "pula" de leve ao concluir, os pontos do Modo Kids contam para cima, cartões entram deslizando 8px.
- Respeite `prefers-reduced-motion`: sem deslocamento nem contagem, apenas troca de estado.

## Privacidade na interface

- Todo item compartilhado mostra seu alcance com ícone e palavra: cadeado **Só você**, pessoas **Compartilhado**, olho **Só o resumo**. Nunca só o ícone.
- Itens privados jamais aparecem, nem como lacuna, em visões do Casal ou da Família.
- Antes de aceitar um convite, mostre o que será compartilhado e deixe a pessoa escolher (veja `InviteCard`).
- Troque de espaço pelo `SpaceSwitcher`, sempre visível no topo; a visão **Tudo** mistura itens e marca a origem com o chip do espaço.

## Modo Kids

- Mesmos tokens, com mais ar: alvos de 56px, `radius-lg`/`radius-xl`, `h3` e `body-lg`, texto curto e verbos de ação ("Arrumar a cama").
- Pontos aparecem em `aura` com `on-aura`; progresso usa `brand` sobre `surface-300`. A criança marca, o responsável aprova: o estado **Aguardando aprovação** é sempre visível.
- Sem comparação entre irmãos, sem punição visual, sem vermelho. Perfil de criança não tem e-mail, entra por PIN ou QR do responsável.

## Ícones

- Use Lucide (traço de 1,75px, pontas redondas, grade de 24px) em `currentColor`, 20px na interface e 24px na navegação. Todo ícone com função tem rótulo de texto ou `aria-label`.
- Modo Kids pode usar versões preenchidas e maiores do mesmo conjunto. Sem emoji.

## Logotipo

- O símbolo é um "a" minúsculo geométrico: anel (aura), haste (evolução) e um ponto de ouro no centro (foco). Sobre fundo claro use `assets/Logo/logo-mark.svg`; sobre fundo escuro use `logo-mark-dark.svg`; para ícone de app e PWA use `app-icon.svg`.
- O nome "Aurevo" fica ao lado do símbolo, em Manrope 800, cor `ink`. Veja `Logo`.
- Área livre ao redor: metade do diâmetro do anel. Tamanho mínimo do símbolo: 16px.
- Não recolora, não gire, não aplique sombra nem gradiente, não troque o ponto de ouro por outra cor.

## Acessibilidade

- Texto sempre com 4,5:1 ou mais sobre o fundo declarado, nos dois temas; 3:1 para bordas de controle, ícones com significado e anel de foco.
- Foco visível em tudo que se pode acionar: 3px de `focus`, afastado 2px.
- Alvo de toque mínimo `tap-min` (44px). Nunca use só cor para dizer algo; junte palavra ou ícone.
- Respeite o tamanho de texto do sistema e `prefers-reduced-motion`. Suporte `prefers-color-scheme`, com escolha manual Claro, Escuro ou Sistema.

## Componentes

`Logo`, `Button`, `FreeMoneyCard`, `SpaceSwitcher`, `ItemRow`, `AssistantDraft`, `InviteCard`, `BottomNav` e `KidsMission` cobrem as telas centrais. Veja também a seção **PWA e responsivo** para navegação por tamanho de tela, ícones de instalação e estados offline.
