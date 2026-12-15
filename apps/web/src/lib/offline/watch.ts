/**
 * Quando vale perguntar ao servidor "mudou?" mesmo sem nada para enviar (RN-202).
 *
 * Com Casal ou Família, a outra pessoa muda listas e tarefas; com a tela visível, a pergunta é
 * repetida em intervalo curto. A resposta é leve: o servidor compara a versão dos dados e devolve
 * 304 sem refazer as consultas. Tela escondida, sem rede ou sem espaço compartilhado: não pergunta.
 */
export const WATCH_MS = 10_000;

export interface WatchContext {
  /** Há Casal ou Família no que está guardado no aparelho. */
  shared: boolean;
  visible: boolean;
  online: boolean;
  /** "idle": a última sincronização deu certo. Em erro, quem cuida é a nova tentativa em 30 s. */
  status: string;
  /** Ações esperando envio: o intervalo normal de reenvio já cuida delas. */
  queued: number;
}

export function shouldWatch({ shared, visible, online, status, queued }: WatchContext): boolean {
  return shared && visible && online && status === "idle" && queued === 0;
}
