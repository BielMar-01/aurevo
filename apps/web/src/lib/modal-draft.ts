/**
 * Percebe se há algo preenchido num modal. Antes de a pessoa mexer, guarda como cada campo estava;
 * ao fechar, compara. Escrever e apagar não conta como mudança.
 */
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Fora da conta: o que salva na hora e o que só muda a vista ficam sob data-no-draft. */
const IGNORED = 'input[type="hidden"], input[type="file"], [data-no-draft], [data-no-draft] *';

const valueOf = (field: Control) =>
  field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")
    ? String(field.checked)
    : field.value;

export function watchDraft(root: HTMLElement) {
  const before = new Map<Control, string>();
  const remember = () => {
    for (const field of root.querySelectorAll<Control>("input, textarea, select")) {
      if (!before.has(field) && !field.matches(IGNORED)) before.set(field, valueOf(field));
    }
  };
  // Todos acontecem antes de o valor mudar.
  const events = ["focusin", "pointerdown", "keydown"];
  for (const name of events) root.addEventListener(name, remember, true);

  return {
    changed: () =>
      [...before].some(([field, value]) => root.contains(field) && valueOf(field) !== value),
    stop: () => {
      for (const name of events) root.removeEventListener(name, remember, true);
    },
  };
}
