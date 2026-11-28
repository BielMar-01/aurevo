"use client";

export default function TodayError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-start gap-4">
      <p>Não consegui salvar. Confira sua conexão e tente de novo.</p>
      <button type="button" onClick={reset} className="button-primary">
        Tentar de novo
      </button>
    </div>
  );
}
