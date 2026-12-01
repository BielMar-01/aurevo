"use client";

import { Plus, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { watchDraft } from "@/lib/modal-draft";
import { addLayer, leaveByLink } from "@/lib/modal-history";

const DISCARD = "Descartar o que você preencheu?";

/**
 * close: para depois de salvar. dismiss: para quando a pessoa sai por conta própria, que pergunta
 * antes de jogar fora o que foi preenchido.
 */
const ModalContext = createContext<{ close: () => void; dismiss: () => void } | null>(null);
export const useModal = () => useContext(ModalContext);

/** O primeiro campo de escrever: abrir já com o teclado nele. */
const FIRST_FIELD =
  'input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Folha que sobe de baixo no celular e janela no meio da tela no computador. Usa <dialog>: o foco
 * fica preso nela, Esc fecha e o resto da tela fica inerte. Tocar fora não fecha, para um toque
 * errado não apagar o que foi digitado. X, Esc e o "voltar" do celular perguntam antes de
 * descartar o que foi preenchido.
 */
export function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const draft = useRef<ReturnType<typeof watchDraft>>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  /** Fecha a pedido da pessoa. false: ela preferiu continuar. */
  const leave = () => {
    if (draft.current?.changed() && !window.confirm(DISCARD)) return false;
    latestClose.current();
    return true;
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const watching = watchDraft(dialog);
    draft.current = watching;
    const remove = addLayer({ back: () => leave() });
    const followed = (event: MouseEvent) => {
      if ((event.target as Element).closest("a[href]")) leaveByLink();
    };
    dialog.addEventListener("click", followed);
    return () => {
      dialog.removeEventListener("click", followed);
      watching.stop();
      remove();
    };
    // leave só lê referências, que não mudam.
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>(FIRST_FIELD)?.focus();
    return () => {
      dialog.close();
      // Volta para o botão que abriu, se ele ainda existir.
      if (before?.isConnected) before.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={heading}
      className="modal"
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      // O navegador pode fechar sozinho (Esc ou voltar duas vezes). Ignora o fechamento já
      // desfeito; se a pessoa quiser continuar, o modal reabre como estava.
      onClose={() => {
        if (ref.current && !ref.current.open && !leave()) ref.current.showModal();
      }}
    >
      <ModalContext.Provider value={{ close: onClose, dismiss: () => void leave() }}>
        <header className="flex items-start gap-3 border-b border-line px-5 pt-3 pb-2">
          <h2 id={heading} className="min-w-0 flex-1 py-2 font-display text-2xl font-semibold break-words">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={leave}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted"
          >
            <X aria-hidden className="size-6" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </ModalContext.Provider>
    </dialog>,
    document.body,
  );
}

const STYLES = {
  /** Incluir algo novo. */
  primary: "button-primary mt-3 gap-2",
  /** Ação de uma linha, como pagar. */
  ghost: "button-ghost mt-2",
  /** Editar e outras ações secundárias. */
  link: "mt-1 flex min-h-11 items-center font-semibold text-brand",
};

interface ModalButtonProps {
  /** O texto do botão. */
  label: string;
  /** O título do modal; sem ele, o texto do botão. */
  title?: string;
  /** Para leitor de tela, quando o texto sozinho não diz de que linha é. */
  ariaLabel?: string;
  variant?: keyof typeof STYLES;
  className?: string;
  children: React.ReactNode;
}

/** Um botão que abre o formulário num modal. O formulário só existe enquanto está aberto. */
export function ModalButton({
  label,
  title = label,
  ariaLabel,
  variant = "link",
  className = "",
  children,
}: ModalButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className={variant === "link" ? "w-full" : undefined}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
        className={`${STYLES[variant]} ${className}`}
      >
        {variant === "primary" && <Plus aria-hidden className="size-5" />}
        {label}
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          {children}
        </Modal>
      )}
    </div>
  );
}
