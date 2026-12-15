import { createElement as h } from "react";
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge, Button, buttonClass, Card, Chip, Cover, Gallery, Heading, Label, Mark, Note, PageState, Progress, Row, RowList, Stat, StatGrid, Subtitle, Tabs, Tile } from "./index";

describe("design system: primitivas", () => {
  it("Button não envia formulário por engano e aceita variantes", () => {
    expect(html(h(Button, null, "Salvar"))).toContain('type="button"');
    expect(html(h(Button, { type: "submit" }, "Salvar"))).toContain('type="submit"');
    expect(html(h(Button, { variant: "ghost" }, "Cancelar"))).toContain("button-ghost");
    expect(buttonClass("aura", "w-full")).toBe("button-primary !bg-aura !text-on-aura w-full");
  });

  it("Card muda de tom e de tag", () => {
    expect(html(h(Card, null, "x"))).toMatch(/^<section class="card"/);
    expect(html(h(Card, { tone: "deep", as: "div", className: "mb-4" }, "x"))).toBe('<div class="card-deep mb-4">x</div>');
  });

  it("Note, Label e Mark levam a classe do sistema", () => {
    expect(html(h(Note, { role: "status" }, "Aviso"))).toBe('<div class="note" role="status">Aviso</div>');
    expect(html(h(Label, null, "Tarefas"))).toBe('<p class="label">Tarefas</p>');
    expect(html(h(Mark, null, "3 tarefas"))).toBe('<mark class="mark">3 tarefas</mark>');
  });

  it("Heading usa o nível pedido e põe o destaque em itálico", () => {
    const out = html(h(Heading, { level: 1 as const, accent: "dezembro", children: "15 de" }));
    expect(out).toMatch(/^<h1 /);
    expect(out).toContain("15 de");
    expect(out).toContain("<em");
    expect(out).toContain(">dezembro</em>");
    expect(html(h(Heading, { children: "Sem destaque" }))).not.toContain("<em");
  });

  it("Progress limita o valor e descreve para o leitor de tela", () => {
    const out = html(h(Progress, { value: 3, max: 4, label: "Tarefas concluídas" }));
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-label="Tarefas concluídas"');
    expect(out).toContain('aria-valuenow="3"');
    expect(out).toContain("width:75%");
    expect(html(h(Progress, { value: 9, max: 4, label: "x" }))).toContain("width:100%");
    expect(html(h(Progress, { value: -2, max: 4, label: "x" }))).toContain("width:0%");
    expect(html(h(Progress, { value: 1, max: 0, label: "x" }))).toContain("width:0%");
  });

  it("Chip diz se está marcado e Badge leva a cor do tom", () => {
    expect(html(h(Chip, { pressed: true }, "Tudo"))).toContain('aria-pressed="true"');
    expect(html(h(Chip, { pressed: false }, "Tudo"))).toContain('aria-pressed="false"');
    expect(html(h(Badge, { tone: "couple" }, "Casal"))).toContain("text-space-couple");
  });

  it("Tabs marca só a opção escolhida", () => {
    const out = html(
      h(Tabs, {
        label: "Ver por área",
        value: "work",
        onChange: () => {},
        options: [
          { value: "all", label: "Tudo" },
          { value: "work", label: "Trabalho" },
        ],
      }),
    );
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Ver por área"');
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out).toMatch(/aria-pressed="true"[^>]*>Trabalho/);
  });
});

describe("design system: peças da repaginação", () => {
  it("Subtitle é itálico serifado", () => {
    expect(html(h(Subtitle, null, "Bom dia"))).toMatch(/^<p class="font-display[^"]*italic"/);
  });

  it("Row mostra título, apoio, controles e risca o que está feito", () => {
    const row = html(h(RowList, null, h(Row, { title: "Treino", meta: "18:30", done: true, leading: h("input", { type: "checkbox" }), trailing: h("button", null, "Editar") })));
    expect(row).toMatch(/^<ul/);
    expect(row).toContain("line-through");
    expect(row).toContain("18:30");
    expect(row).toContain("Editar");
    expect(html(h(Row, { title: "Sem ilustração" }))).not.toContain("<svg");
  });

  it("Gallery e Tile: grade e item com ilustração e nome", () => {
    const out = html(h(Gallery, null, h(Tile, { art: "plant", label: "Pet" })));
    expect(out).toContain("grid-cols-3");
    expect(out).toContain("Pet");
    expect(html(h(Tile, { as: "button", art: null, label: "Sem arte", type: "button" }))).toMatch(/^<button/);
  });

  it("Stat mostra rótulo, número, nota, barra e ação; deep usa o cartão marinho", () => {
    const out = html(
      h(StatGrid, null, h(Stat, { label: "Tarefas", value: "1 / 5", progress: { value: 1, max: 5, label: "Tarefas feitas" }, action: h("a", { href: "/tarefas" }, "Ver tarefas"), tone: "deep" })),
    );
    expect(out).toContain("card-deep");
    expect(out).toContain('role="progressbar"');
    expect(out).toContain("Ver tarefas");
    expect(out).toContain("1 / 5");
  });

  it("Cover leva título com destaque e rótulo", () => {
    const out = html(h(Cover, { label: "Treinos", title: "Seu diário de", accent: "treinos" }));
    expect(out).toContain("<h1");
    expect(out).toContain(">treinos</em>");
    expect(out).toContain("Treinos");
  });

  it("PageState: erro avisa com alert, offline com status, vazio sem papel, carregando é esqueleto", () => {
    expect(html(h(PageState, { kind: "error" }, "Falhou"))).toContain('role="alert"');
    expect(html(h(PageState, { kind: "offline" }, "Sem rede"))).toContain('role="status"');
    expect(html(h(PageState, { kind: "empty" }, "Nada"))).not.toContain("role=");
    expect(html(h(PageState, { kind: "loading" }))).toContain("Carregando");
  });
});
