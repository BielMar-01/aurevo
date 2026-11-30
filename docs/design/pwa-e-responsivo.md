# PWA e responsivo

A Aurevo é web primeiro e PWA instalável no celular. O mesmo design serve aos dois: nada de tela exclusiva de app.

## Navegação por tamanho de tela

| Largura | Navegação | Conteúdo |
| --- | --- | --- |
| até `bp-tablet` (639px) | Barra inferior de 5 itens (`BottomNav`), botão de lançamento no centro | Coluna única, margem `space-4` |
| `bp-tablet` a `bp-desktop` | Trilho lateral só com ícones e rótulos curtos | Uma ou duas colunas, margem `space-6` |
| a partir de `bp-desktop` (1024px) | Barra lateral de `sidebar-w` com seletor de espaço no topo | Até `content-max`, painel de detalhe à direita |

- Itens da barra inferior: **Hoje**, **Tarefas** (com a aba Listas), **lançar** (`aura`), **Hábitos**, **Dinheiro**. **Espaços** fica no topo no celular e no menu lateral nas telas maiores. O **Assistente** sai do menu até existir. Hoje é o resumo do dia. *(Mudado em 2026-11-30.)*
- O botão de lançamento rápido abre uma folha com: escrever ou falar, foto de comprovante, nova tarefa, novo item de lista.
- Em telas largas o assistente abre como painel lateral; no mobile, como tela cheia.

## Área segura e teclado

- Use `viewport-fit=cover` e `env(safe-area-inset-*)` no padding da navegação inferior e das folhas.
- Formulários curtos, um campo por passo quando possível, teclado numérico para valores, campo de valor sempre visível acima do teclado.

## Instalação

- `display: standalone`, `name: "Aurevo"`, `short_name: "Aurevo"`, `start_url: "/hoje"`.
- `theme_color` e `background_color`: `#f7f6fb` no tema claro e `#12101f` no escuro (valores de `surface-100`); use `<meta name="theme-color">` com `media="(prefers-color-scheme)"`.
- Ícones: 192 e 512 em PNG, mais versão `maskable` de 512, todos exportados de `assets/Logo/app-icon.svg` (o símbolo já respeita a zona segura de 80%). Gere também `apple-touch-icon` de 180.
- Atalhos do ícone: **Lançar gasto**, **Falar com a Aurevo**, **Ver Hoje**.
- Convite para instalar só depois do primeiro valor (primeiro lançamento ou primeiro fechamento), nunca na primeira tela. Texto: "Instale a Aurevo para lançar mais rápido."

## Estados que o PWA precisa desenhar

- **Carregando**: esqueletos em `surface-300` com a forma final do conteúdo.
- **Vazio**: uma frase útil e uma ação ("Nenhuma conta para esta semana. Adicionar conta").
- **Erro**: o que aconteceu e o que fazer, sem culpa ("Não consegui salvar. Tentar de novo").
- **Offline**: faixa `info-soft` "Sem conexão. Você pode lançar e a Aurevo envia depois." Lançamentos ficam na fila local com o chip **Aguardando envio**. Quando houver conflito de dados financeiros, nunca sincronize em silêncio: mostre as duas versões e peça a escolha.
- **Atualização disponível**: faixa discreta "Nova versão. Atualizar", sem recarregar sozinho.

## Notificações

- Peça permissão no momento em que faz sentido ("Quer ser avisado antes de uma conta vencer?"), nunca no primeiro acesso.
- Texto curto, com número e ação: "Fatura Nubank fecha amanhã: R$ 1.000,00." Sem tom de cobrança.
- Notificações de espaço compartilhado dizem quem fez a ação ("Mariana adicionou leite à lista Casa").
