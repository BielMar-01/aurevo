import { ART_KEYS } from "@aurevo/core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Art } from "./art";
import { JOURNAL_DRAWINGS } from "./art-journal";

describe("Art", () => {
  it("desenha toda chave da galeria (nenhuma cai na folha genérica)", () => {
    for (const key of ART_KEYS) {
      const html = renderToStaticMarkup(createElement(Art, { name: key }));
      expect(html, key).toContain(`data-art="${key}"`);
    }
  });

  it("as ilustrações do Journal não têm script, estilo nem referência externa", () => {
    for (const [key, drawing] of Object.entries(JOURNAL_DRAWINGS)) {
      expect(drawing.svg, key).not.toMatch(/<script|<style|href|<image|\son\w+=/i);
    }
  });

  it("a chave do Journal existe na galeria do core", () => {
    for (const key of Object.keys(JOURNAL_DRAWINGS)) expect(ART_KEYS, key).toContain(key);
    expect(Object.keys(JOURNAL_DRAWINGS)).toHaveLength(46);
  });
});
