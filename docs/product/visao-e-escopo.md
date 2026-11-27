# Visão e escopo

## Posicionamento
A Aurevo deixou de ser só um assistente financeiro. É um assistente de vida: o usuário fala ou escreve do seu jeito e a Aurevo organiza dinheiro, tarefas, rotinas, metas, hábitos, leituras, estudos e listas. Há uma área pessoal e áreas compartilhadas (casal, família, casa).

## Arquitetura de produto: Espaços + Itens
- **Espaço pessoal**: sempre existe e é privado por padrão.
- **Espaços compartilhados** (Casal, Família, Casa, Viagem): conexões entre contas.
- **Item**: unidade de tudo (tarefa, hábito, meta, lista, conta, transação, missão kids, cuidado de pet), com tipo, dono, visibilidade e data.

## Regras herdadas do documento mestre
- "Dinheiro realmente livre" é cálculo explicável: saldo − contas pendentes − fatura − metas − previstas − margem.
- A IA interpreta; serviços determinísticos do backend calculam.
- Na dúvida, o assistente nunca grava em silêncio: mostra um rascunho para confirmar.
- Multicanal: web, PWA, WhatsApp, áudio, foto, PDF.
- Fechamento mensal guiado, alertas explicáveis e simulador "Posso comprar?".

## Pilares do MVP (proposta)
1. **Hoje** (agenda, tarefas, hábitos)
2. **Dinheiro essencial** (dinheiro livre, contas, quem me deve, simulador)
3. **Listas e tarefas** (mercado, casa)

Casal, família e Kids entram na fase seguinte, com o modelo de dados já preparado.

## Stack (do documento mestre)
Next.js, React, TypeScript, Tailwind, shadcn; Fastify; Prisma + PostgreSQL/Supabase; n8n; Resend; Vercel; monorepo pnpm + Turborepo.
