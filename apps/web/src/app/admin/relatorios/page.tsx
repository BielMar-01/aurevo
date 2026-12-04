import { FEATURE_LABELS } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart } from "@/components/bar-chart";
import { adminCall, requireAdmin, type AdminReport } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Relatórios" };

const PERIODS = [7, 30, 90] as const;
const label = (key: string) => FEATURE_LABELS[key] ?? key;
const percent = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)}%` : "–");
const dayLabel = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

function Figure({ title, value, hint }: { title: string; value: string | number; hint?: string }) {
  return (
    <div className="card">
      <p className="text-[0.8125rem] text-ink-muted">{title}</p>
      <p className="font-display text-4xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-[0.8125rem] text-ink-muted">{hint}</p>}
    </div>
  );
}

export default async function AdminReportPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const supabase = await requireAdmin();
  const asked = Number((await searchParams).dias);
  const days = (PERIODS as readonly number[]).includes(asked) ? asked : 30;
  const r = await adminCall<AdminReport>(supabase, "admin_report", { p_days: days });
  const maxHits = Math.max(1, ...r.screens.map((s) => Number(s.hits)));
  const maxPeople = Math.max(1, ...r.features.map((f) => Number(f.people)));

  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Relatórios</h1>
      <nav aria-label="Período" className="mt-3 flex flex-wrap gap-1.5">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/admin/relatorios?dias=${p}`}
            aria-current={p === days ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-[0.8125rem] font-semibold ${p === days ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
          >
            {p} dias
          </Link>
        ))}
      </nav>

      <div className="stagger mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Figure title="Contas" value={Number(r.accounts)} hint={`${Number(r.new_in_period)} novas em ${days} dias`} />
        <Figure title="Ativas hoje" value={Number(r.dau)} hint="Fizeram algo no app hoje" />
        <Figure title="Ativas em 7 dias" value={Number(r.wau)} hint={`${Number(r.mau)} em 30 dias`} />
        <Figure
          title="Voltaram depois de 7 dias"
          value={percent(Number(r.retention.returned), Number(r.retention.cohort))}
          hint={`${Number(r.retention.returned)} de ${Number(r.retention.cohort)} que entraram há 8 a 37 dias`}
        />
      </div>

      <section aria-labelledby="novos" className="card mt-6">
        <h2 id="novos" className="font-display text-2xl font-semibold">Novos membros por dia</h2>
        <BarChart
          title="Novos membros por dia"
          valueHeader="Novos membros"
          bars={r.signups.map((s) => ({ key: s.day, label: dayLabel(s.day).slice(0, 2), name: dayLabel(s.day), value: Number(s.n), text: `${Number(s.n)} novos` }))}
        />
      </section>

      <section aria-labelledby="ativos" className="card mt-4">
        <h2 id="ativos" className="font-display text-2xl font-semibold">Contas ativas por dia</h2>
        <BarChart
          title="Contas ativas por dia"
          valueHeader="Contas ativas"
          bars={r.active.map((s) => ({ key: s.day, label: dayLabel(s.day).slice(0, 2), name: dayLabel(s.day), value: Number(s.n), text: `${Number(s.n)} ativas` }))}
        />
      </section>

      <section aria-labelledby="funil" className="card mt-4">
        <h2 id="funil" className="font-display text-2xl font-semibold">Do cadastro ao uso</h2>
        <ul className="ruled mt-2">
          <li className="flex justify-between py-2"><span>Se cadastraram</span><strong className="tabular-nums">{Number(r.funnel.signed_up)}</strong></li>
          <li className="flex justify-between py-2"><span>Criaram alguma coisa</span><strong className="tabular-nums">{Number(r.funnel.created_something)} ({percent(Number(r.funnel.created_something), Number(r.funnel.signed_up))})</strong></li>
          <li className="flex justify-between py-2"><span>Foram ativas em 3 dias ou mais</span><strong className="tabular-nums">{Number(r.funnel.active_3_days)} ({percent(Number(r.funnel.active_3_days), Number(r.funnel.signed_up))})</strong></li>
        </ul>
      </section>

      <section aria-labelledby="funcoes" className="card mt-4">
        <h2 id="funcoes" className="font-display text-2xl font-semibold">O que mais se usa</h2>
        <p className="text-[0.8125rem] text-ink-muted">Pessoas que já usaram cada função e o que foi criado em {days} dias.</p>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-[0.8125rem] text-ink-muted">
              <th scope="col" className="py-1 font-semibold">Função</th>
              <th scope="col" className="py-1 text-right font-semibold">Pessoas</th>
              <th scope="col" className="py-1 text-right font-semibold">Criado no período</th>
            </tr>
          </thead>
          <tbody>
            {[...r.features].sort((a, b) => Number(b.people) - Number(a.people)).map((f) => (
              <tr key={f.key} className="border-t border-line">
                <th scope="row" className="py-2 font-normal">
                  {label(f.key)}
                  <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-brand" style={{ width: `${(Number(f.people) / maxPeople) * 100}%` }} />
                </th>
                <td className="py-2 text-right tabular-nums">{Number(f.people)}</td>
                <td className="py-2 text-right tabular-nums">{Number(f.created)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="telas" className="card mt-4">
        <h2 id="telas" className="font-display text-2xl font-semibold">Telas mais abertas</h2>
        {r.screens.length === 0 ? (
          <p className="mt-2 text-ink-muted">Ainda sem aberturas contadas neste período. A contagem começa a partir da publicação desta tela.</p>
        ) : (
          <ul className="ruled mt-2">
            {r.screens.map((s) => (
              <li key={s.feature} className="py-2">
                <div className="flex justify-between"><span>{label(s.feature)}</span><strong className="tabular-nums">{Number(s.hits)}</strong></div>
                <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-brand" style={{ width: `${(Number(s.hits) / maxHits) * 100}%` }} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          Cada aparelho conta no máximo uma abertura por tela e por dia. Não guarda quem abriu nem o que havia na tela.
        </p>
      </section>
    </>
  );
}
