Aurevo organiza a vida de quem usa: dinheiro, tarefas, rotina, metas, listas, casa, pets e filhos, sozinho, em casal ou em família. A promessa é **Sua vida com mais clareza.** A marca nasce de *aura* (a luz que torna as coisas visíveis) e *evo* (evolução). Todo visual deve passar calma, confiança e inteligência, com sofisticação que nunca atrapalha a leitura.

## Conteúdo e voz

- Escreva em português do Brasil, trate a pessoa por **você**, use frases curtas e verbos no presente. Títulos e botões em *sentence case*; nomes de espaço sempre **Pessoal**, **Casal**, **Família**.
- Coloque o número primeiro e explique de onde veio. Bom: "Alimentação subiu 28% em relação à média dos últimos três meses, principalmente delivery e restaurantes." Ruim: "Você gastou demais!"
- Sem culpa, sem cobrança, sem alarme. Bom: "Lazer chegou a 92% do planejado. Restam R$ 48 até dia 30." Ruim: "Você estourou o orçamento!"
- O assistente nunca registra em silêncio quando há dúvida. Pergunte com os dados à vista: "Identifiquei uma compra de R$ 89,90 no Mercado Livre, ontem. Registrar como Compras no cartão Nubank?" Ações: **Registrar**, **Editar**, **Descartar**.
- Moeda como `R$ 1.400,00` (espaço depois de R$, vírgula decimal). Datas curtas: "ontem", "amanhã", "27 nov".
- Diga sempre quem vê o quê: "Só você vê isto", "Mariana também vê isto", "Só o resumo é compartilhado".
- Não use emoji como decoração nem em botões. No Modo Kids use ícones e ilustração, nunca emoji.

## Direção visual: Caderno

Escolhida em 2026-11-30, no lugar do violeta com Manrope e Inter. A ideia é uma agenda de papel: fundo pontilhado, tinta azul, linhas pautadas, marca-texto amarelo e bilhetes colados. Os valores que valem estão em `apps/web/src/app/globals.css`; `tokens.json`, o protótipo em `mock/` e os ícones do app ainda são da direção anterior.

## Cor

- Fundo `surface-100` (papel, com pontos); cartões `surface-200`; campos e trilhas `surface-300`; divisores `line`; bordas de controle `line-strong`; pautas das listas `rule`.
- Texto `ink`; apoio `ink-muted`.
- **Tinta azul (`brand`)**: links, marcações e progresso.
- **Marca-texto (`aura`)**: o botão de lançar, o item atual do menu e o que importa agora, sempre com `on-aura` por cima ou sobre fundo escuro.
- **Tinta escura (`brand-deep`)**: menu, botão principal e o cartão do Dinheiro livre. No tema escuro, o botão principal vira marca-texto.
- **Bilhete (`note`)**: destaque colado na página, como as Listas em Hoje.
- **Dinheiro**: gasto comum nunca é vermelho; `negative` só para atraso, erro e exclusão. Todo estado leva palavra ou ícone junto.
- **Espaços** têm cor própria (`space-couple`, `space-family`), usada só para identificar o espaço.
- **Tema:** o claro é o padrão. A pessoa escolhe Claro, Escuro ou Automático em Perfil, por aparelho.

## Tipografia

- Títulos, números e menu em **Newsreader** (`font-display`), com itálico para o mês e a saudação. Interface e texto corrido em **IBM Plex Sans**.
- Títulos em peso 600: o negrito pesado cansa na serifa.
- Valores com numerais tabulares. Texto de leitura nunca abaixo de 15px.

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
