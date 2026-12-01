import { describe, expect, it } from "vitest";
import {
  ANIMATIONS,
  animationSeconds,
  BODY,
  figureAt,
  FLOOR,
  hasAnimation,
  type AnimationKey,
  type Point,
} from "./exercise-figure";

const KEYS = Object.keys(ANIMATIONS) as AnimationKey[];
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** 40 instantes ao longo do movimento. */
const moments = (key: AnimationKey) =>
  Array.from({ length: 40 }, (_, i) => figureAt(key, (animationSeconds(key) * i) / 40));

describe("figura animada", () => {
  it("não estica nem encolhe em nenhum instante", () => {
    for (const key of KEYS) {
      for (const figure of moments(key)) {
        expect(length(figure.hip, figure.shoulder)).toBeCloseTo(BODY.torso, 0);
        for (const side of [figure.near, figure.far]) {
          expect(length(side.hip, side.knee)).toBeCloseTo(BODY.thigh, 0);
          expect(length(side.knee, side.ankle)).toBeCloseTo(BODY.shin, 0);
          expect(length(side.shoulder, side.elbow)).toBeCloseTo(BODY.upper, 0);
          expect(length(side.elbow, side.hand)).toBeCloseTo(BODY.fore, 0);
        }
      }
    }
  });

  it("cabe no quadro e não atravessa o chão", () => {
    for (const key of KEYS) {
      for (const figure of moments(key)) {
        const points = [figure.head, ...Object.values(figure.near), ...Object.values(figure.far)];
        for (const [x, y] of points) {
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(200);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThanOrEqual(FLOOR + 0.5);
        }
      }
    }
  });

  it("mantém parados os apoios de quem não corre", () => {
    for (const key of KEYS.filter((k) => k !== "corrida")) {
      const first = figureAt(key, 0);
      for (const figure of moments(key)) {
        expect(length(figure.near.ankle, first.near.ankle)).toBeLessThan(1);
        if (key === "flexao") expect(length(figure.near.hand, first.near.hand)).toBeLessThan(1);
      }
    }
  });

  it("dá nome às fases, repete o movimento e não dá saltos", () => {
    expect(figureAt("agachamento-barra", 0).phase).toBe("Em pé");
    for (const key of KEYS) {
      const total = animationSeconds(key);
      expect(figureAt(key, total * 3 + 0.2).near.hand[0]).toBeCloseTo(figureAt(key, 0.2).near.hand[0], 3);
      let before = figureAt(key, 0);
      for (let time = 0.01; time <= total + 0.01; time += 0.01) {
        const now = figureAt(key, time);
        expect(length(now.hip, before.hip)).toBeLessThan(6);
        expect(length(now.near.hand, before.near.hand)).toBeLessThan(10);
        before = now;
      }
    }
  });

  it("de frente, os dois lados são iguais, espelhados", () => {
    const fronts = KEYS.filter((key) => figureAt(key, 0).view === "front");
    expect(fronts).toEqual(["desenvolvimento", "elevacao-lateral", "puxada-frontal"]);
    for (const key of fronts) {
      for (const figure of moments(key)) {
        for (const part of ["shoulder", "elbow", "hand", "knee", "ankle"] as const) {
          expect(figure.near[part][0] - 100).toBeCloseTo(100 - figure.far[part][0], 6);
          expect(figure.near[part][1]).toBeCloseTo(figure.far[part][1], 6);
        }
      }
    }
  });

  it("os equipamentos acompanham as mãos", () => {
    for (const key of KEYS) {
      for (const figure of moments(key)) {
        for (const plate of figure.plates ?? []) {
          expect([figure.near.hand, figure.far.hand]).toContainEqual(plate.at);
        }
        if (figure.bar) expect(figure.bar[0][1]).toBeCloseTo(figure.near.hand[1], 6);
        if (figure.cable && figure.view === "side") expect(figure.cable[1]).toEqual(figure.near.hand);
      }
    }
  });

  it("há 16 exercícios animados", () => {
    expect(KEYS).toHaveLength(16);
  });

  it("só diz que há animação para o que tem", () => {
    expect(hasAnimation("flexao")).toBe(true);
    expect(hasAnimation("leg-press")).toBe(false);
    expect(hasAnimation("toString")).toBe(false);
  });
});
