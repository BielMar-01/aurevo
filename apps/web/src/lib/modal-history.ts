/**
 * Faz o "voltar" do celular fechar o modal. Cada modal aberto ganha uma entrada no histórico, no
 * mesmo endereço. O histórico é acertado depois de a tela assentar, então trocar um modal por outro
 * não mexe nele.
 */
const MARK = "aurevoModal";

export interface Layer {
  /** O voltar chegou neste modal. false: a pessoa quis continuar nele. */
  back: () => boolean;
}

const layers: Layer[] = [];
/** O endereço onde os modais foram abertos. */
let home = "";
/** Esperando o popstate de uma volta pedida por aqui. */
let going = false;
/** A pessoa tocou num link dentro do modal: voltar agora desfaria a navegação. */
let leaving = false;

const depth = () => Number((window.history.state as Record<string, unknown> | null)?.[MARK] ?? 0);

function settle() {
  if (going) return;
  if (leaving) {
    leaving = false;
    return;
  }
  const have = depth();
  if (have < layers.length) {
    home = window.location.href;
    for (let level = have + 1; level <= layers.length; level++) {
      // Mantém o que o Next.js guarda na entrada.
      window.history.pushState({ ...window.history.state, [MARK]: level }, "");
    }
  } else if (have > layers.length) {
    home = window.location.href;
    going = true;
    window.history.go(layers.length - have);
  }
}

const later = () => void setTimeout(settle, 0);

function popped(event: PopStateEvent) {
  const ours = going || (layers.length > 0 && window.location.href === home);
  // Mudou só a camada de modal: a página é a mesma, e o Next.js não precisa saber.
  if (ours && window.location.href === home) event.stopImmediatePropagation();
  if (going) {
    going = false;
  } else if (layers.length > depth()) {
    const top = layers[layers.length - 1]!;
    if (top.back()) layers.splice(layers.indexOf(top), 1);
  }
  later();
}

if (typeof window !== "undefined") {
  // Na captura, para rodar antes do Next.js.
  window.addEventListener("popstate", popped, true);
  // Recarregar com um modal aberto deixa a marca na entrada: ela não vale mais.
  if (depth() > 0) {
    const state = { ...(window.history.state as Record<string, unknown>) };
    delete state[MARK];
    window.history.replaceState(state, "");
  }
}

export function addLayer(layer: Layer) {
  layers.push(layer);
  later();
  return () => {
    const at = layers.indexOf(layer);
    if (at >= 0) layers.splice(at, 1);
    later();
  };
}

export function leaveByLink() {
  leaving = true;
}
