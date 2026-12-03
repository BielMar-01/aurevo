import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { ANDROID_APP } from "@/lib/android-app";

export const metadata: Metadata = {
  title: "Baixar o aplicativo",
  description: "Baixe o Aurevo para o seu celular Android, ou instale pelo navegador no iPhone e no computador.",
  alternates: { canonical: "/baixar" },
};

/** O tamanho e o código do arquivo que está no site, lidos na hora de publicar. */
function apkFacts() {
  const path = join(process.cwd(), "public", ANDROID_APP.file);
  const bytes = readFileSync(path);
  return {
    megabytes: (statSync(path).size / 1_048_576).toFixed(1).replace(".", ","),
    code: createHash("sha256").update(bytes).digest("hex"),
  };
}

const STEPS = [
  "Toque em “Baixar para Android” aqui embaixo.",
  "Quando o arquivo terminar de baixar, toque nele para abrir.",
  "Se o celular avisar que o navegador não pode instalar aplicativos, toque em “Configurações” e permita só desta vez.",
  "Toque em “Instalar” e depois em “Abrir”. O ícone do Aurevo fica na sua tela inicial.",
];

export default function DownloadPage() {
  const { megabytes, code } = apkFacts();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="font-display text-[40px] leading-[44px] font-semibold text-balance sm:text-5xl">Baixar o aplicativo</h1>
      <p className="mt-3 text-lg text-ink-muted text-pretty">
        O Aurevo abre em tela cheia no celular, com ícone próprio, e continua funcionando sem internet. Você usa a mesma
        conta e os mesmos dados do site.
      </p>

      <section aria-labelledby="android" className="card mt-6">
        <h2 id="android" className="font-display text-2xl font-semibold">
          Celular Android
        </h2>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-ink-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <a href={ANDROID_APP.file} download="aurevo.apk" className="button-primary mt-4 inline-flex">
          Baixar para Android
        </a>
        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          Versão {ANDROID_APP.version} · {megabytes} MB. O aplicativo se atualiza sozinho junto com o site: você só baixa
          de novo se avisarmos.
        </p>
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">Quero conferir o arquivo</summary>
          <p className="text-[0.8125rem] text-ink-muted">
            Este é o código de conferência do arquivo (SHA-256). Se o do seu celular for diferente, não instale.
          </p>
          <p className="mt-1 font-mono text-[0.75rem] break-all">{code}</p>
        </details>
      </section>

      <section aria-labelledby="outros" className="card mt-4">
        <h2 id="outros" className="font-display text-2xl font-semibold">
          iPhone e computador
        </h2>
        <p className="mt-2 text-ink-muted">
          No iPhone, abra o Aurevo no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”. No computador, o
          navegador mostra um botão de instalar na barra de endereço. Nos dois casos fica um ícone, como um aplicativo.
        </p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/cadastrar" className="button-primary">
          Criar conta
        </Link>
        <Link href="/entrar" className="button-ghost">
          Já tenho conta
        </Link>
      </div>
    </div>
  );
}
