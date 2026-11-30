# PWA instalado: modo offline e padrão de app nativo

## Navegação nativa (celular)
- Barra inferior fixa com 5 posições: Hoje, Tarefas, **Lançar** (botão dourado central), Hábitos, Dinheiro. Espaços fica no topo.
- Alvos de toque de 44px (56px no Modo Kids), respeitando a área segura (`env(safe-area-inset-*)`).
- Folhas de baixo para cima (bottom sheets) para ações como Lançar e Convidar; sem menu hambúrguer.
- `display: standalone` no manifest, sem barra de navegador, cor do tema violeta.
- Tablet usa trilho lateral; desktop usa barra lateral de 264px.

## Modo offline (obrigatório no PWA instalado)
**Princípio:** o app abre e funciona sem internet usando os dados salvos no aparelho; toda mudança entra numa fila e sobe quando a conexão volta.

| Recurso | Offline |
|---|---|
| Abrir o app, ver Hoje, Dinheiro, Espaços, Kids | Sim, com o último estado sincronizado |
| Marcar tarefa, hábito, item de lista, missão | Sim, entra na fila |
| Registrar gasto pelo assistente (texto) | Sim: rascunho local, grava na fila |
| Marcar conta como paga / valor recebido | Sim, entra na fila |
| Áudio e foto de comprovante | Ficam guardados e são interpretados ao reconectar |
| Convidar alguém, aceitar convite, sincronizar com banco | Não, precisa de internet (o app avisa) |

**Avisos na interface:** faixa "Sem conexão" no topo com a contagem de ações aguardando envio; ao voltar, "Sincronizando…" e depois confirmação com o total enviado. O número do Dinheiro livre mostra a data da última atualização enquanto offline.

## Implementação sugerida
- **Service worker** com cache do shell do app (estratégia cache-first para estáticos, network-first com fallback para dados).
- **IndexedDB** como armazenamento local (dados dos espaços, fila de ações).
- **Fila de mutações** com id de idempotência por ação, para não duplicar no reenvio.
- **Background Sync** onde houver suporte; senão, reenvio ao abrir o app ou ao evento `online`.
- **Conflitos:** último a gravar vence em campos simples; listas e contadores (pontos, aportes) mesclam por operação, não por valor final. Aprovação de missão exige servidor, então a missão fica "Aguardando aprovação" até sincronizar.
- **Privacidade:** dados privados em cache só no aparelho do dono; ao sair da conta, limpar cache e fila.
- Instalar o app só é sugerido depois do primeiro valor percebido.

## Como ver no protótipo
Botão **Sem internet** na barra superior: o app continua funcionando, a fila cresce e, ao voltar online, mostra a sincronização.
