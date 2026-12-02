# Área pública: apresentação do Aurevo

A parte do site que qualquer pessoa vê, sem conta. Serve para explicar o que o Aurevo faz, para quem
é, e levar ao cadastro. **Só apresentação de produto**, sem termo técnico.

## Mapa de páginas

| Endereço | Página | Para que serve | Chamada principal |
| --- | --- | --- | --- |
| `/` | Início | Em 10 segundos: o que é, uma amostra da tela Hoje, as áreas, para quem, cuidados. | Criar conta |
| `/o-que-faz` | O que faz | Lista as sete áreas, uma frase cada. | Abrir uma área |
| `/o-que-faz/tarefas` | Tarefas e listas | Uma página por área: título, introdução, cinco pontos, uma cena do dia a dia, para quem faz sentido. | Criar conta |
| `/o-que-faz/habitos` | Hábitos e metas | idem | idem |
| `/o-que-faz/dinheiro` | Dinheiro | idem | idem |
| `/o-que-faz/treinos` | Treinos | idem | idem |
| `/o-que-faz/agenda` | Agenda | idem | idem |
| `/o-que-faz/casal-e-familia` | Casal e Família | idem (inclui o Modo Kids) | idem |
| `/o-que-faz/grupos` | Grupos | idem | idem |
| `/para-quem-e` | Para quem é | Seis públicos, cada um com "você se reconhece se…" e as áreas que mais ajudam. | Criar conta |
| `/planos` | Planos | Esboço: avisa que os planos estão sendo definidos e o que a página vai mostrar. **Sem preços.** | Criar conta |
| `/cadastrar`, `/entrar` | Entrada | Já existiam. | — |

Quem já está conectado vê as mesmas páginas; só a raiz `/` o leva direto para Hoje.

## Públicos

1. Quem quer organizar o dia a dia (tarefas, hábitos, agenda)
2. Quem quer ver o dinheiro com clareza
3. Casais
4. Famílias com crianças
5. Quem treina
6. Amigos, turmas e clubes

## Tom e linguagem

- Fala direta, no "você", frases curtas, com cenas do dia a dia em vez de lista de recursos.
- Prometer só o que o produto faz hoje. Nada de "em breve" fora da página de Planos.
- Dizer o benefício antes do recurso ("saiba quanto está livre", não "cálculo de saldo projetado").

### Palavras a evitar, e o que dizer no lugar

| Evite | Diga |
| --- | --- |
| offline | sem internet / sem sinal |
| sincronizar | atualizar depois / subir quando a internet voltar |
| notificação push | aviso no celular |
| app, PWA, instalar | aplicativo; "fica na tela inicial do celular" |
| login, autenticação | entrar |
| dashboard | tela inicial / Hoje |
| API, banco de dados, servidor, nuvem | (não falar) |
| criptografia, token, RLS | "só você vê", "você escolhe o que compartilha" |
| importar CSV/OFX | "traga o extrato do banco" |
| cronômetro HIIT/EMOM/AMRAP | "treinos por tempo, como intervalado e circuitos" |
| streak | sequência |

Há um teste automático (`publico.mjs`) que lê as páginas públicas e falha se alguma dessas palavras
aparecer.

## Onde está o texto

Todo o conteúdo fica em `apps/web/src/lib/marketing.ts` (áreas, públicos, menu). Para mudar um texto
ou incluir uma área, é só esse arquivo; as páginas, o mapa do site (`sitemap.xml`) e os links se
atualizam sozinhos.

## Buscadores e compartilhamento

Cada página tem título, descrição e endereço canônico próprios; o `robots.txt` libera só as páginas
públicas e o resto do aplicativo fica fora das buscas. A imagem de prévia é a mesma do Início.

## Ainda falta (precisa de decisão ou de revisão de especialista)

- **Termos de uso e Política de privacidade:** obrigatórios antes de divulgar de verdade e de cobrar.
  Precisam de revisão jurídica (LGPD; o Modo Kids envolve dados de crianças). Não escrevi texto jurídico.
- **Planos e preços:** dependem do desenho de assinaturas (ver `administracao-e-assinaturas.md`).
- **Provas sociais** (depoimentos, números), **perguntas frequentes** e **contato/suporte:** só quando existirem de verdade.
- **Imagens do produto:** capturas de tela reais de cada área, para substituir a amostra ilustrativa do Início.
- **Domínio próprio:** hoje o endereço é o da hospedagem. Ao mudar, ajustar `NEXT_PUBLIC_SITE_URL` e os endereços permitidos no Supabase.
- **Blog ou novidades:** opcional, para busca orgânica.
