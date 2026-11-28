"use client";

export default function MoneyError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-start gap-4">
      <p>Não consegui carregar seu dinheiro. Confira sua conexão e tente de novo.</p>
      <button type="button" onClick={reset} className="button-primary">
        Tentar de novo
      </button>
    </div>
  );
}
