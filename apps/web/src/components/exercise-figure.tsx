"use client";

import {
  ANIMATIONS,
  animationSeconds,
  figureAt,
  FLOOR,
  type AnimationKey,
  type Figure,
  type FigurePart,
  type Point,
} from "@aurevo/core";
import { useEffect, useState } from "react";

const BODY = "var(--ink)";
const BODY_FAR = "color-mix(in srgb, var(--ink) 38%, var(--surface-300))";
const WORK = "var(--brand)";
const WORK_FAR = "color-mix(in srgb, var(--brand) 48%, var(--surface-300))";
const GEAR = "var(--warning)";

function Line({ points, color, width }: { points: Point[]; color: string; width: number }) {
  return (
    <polyline
      points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Dot({ at, radius, color }: { at: Point; radius: number; color: string }) {
  return <circle cx={at[0].toFixed(1)} cy={at[1].toFixed(1)} r={radius} fill={color} />;
}

function Plate({ at, radius }: { at: Point; radius: number }) {
  return (
    <>
      <circle cx={at[0]} cy={at[1]} r={radius} fill="var(--aura)" fillOpacity={0.65} stroke={GEAR} strokeWidth={3} />
      <Dot at={at} radius={Math.min(3.5, radius / 2)} color={GEAR} />
    </>
  );
}

function Drawing({ figure, label }: { figure: Figure; label: string }) {
  const front = figure.view === "front";
  const works = (part: FigurePart) => figure.work.includes(part);
  // De frente, os dois lados estão à mesma distância: nenhum é esmaecido.
  const paint = (part: FigurePart, behind: boolean) => {
    const far = behind && !front;
    return works(part) ? (far ? WORK_FAR : WORK) : far ? BODY_FAR : BODY;
  };
  const tone = (behind: boolean) => (behind && !front ? BODY_FAR : BODY);

  const leg = (far: boolean) => {
    const side = far ? figure.far : figure.near;
    return (
      <>
        <Line points={[side.hip, side.knee]} color={paint("thigh", far)} width={13} />
        <Line points={[side.knee, side.ankle]} color={paint("shin", far)} width={9} />
        <Line points={[side.ankle, side.toe]} color={tone(far)} width={7} />
      </>
    );
  };
  const arm = (far: boolean) => {
    const side = far ? figure.far : figure.near;
    return (
      <>
        {/* Contorno na cor do fundo: separa o braço da frente do tronco. */}
        {(!far || front) && (
          <Line points={[side.shoulder, side.elbow, side.hand]} color="var(--surface-300)" width={12} />
        )}
        <Line points={[side.shoulder, side.elbow]} color={paint("upper", far)} width={9} />
        <Line points={[side.elbow, side.hand]} color={paint("fore", far)} width={7} />
        <Dot at={side.hand} radius={4} color={tone(far)} />
      </>
    );
  };
  const barbell = figure.barbell && (
    <>
      <circle
        cx={figure.barbell[0]}
        cy={figure.barbell[1]}
        r={16}
        fill="var(--aura)"
        fillOpacity={0.6}
        stroke={GEAR}
        strokeWidth={3}
      />
      <Dot at={figure.barbell} radius={3.5} color={GEAR} />
    </>
  );

  const gear = (
    <>
      {figure.bar && <Line points={figure.bar} color={GEAR} width={5} />}
      {figure.plates?.map((plate, i) => <Plate key={i} {...plate} />)}
    </>
  );

  return (
    // A folga acima é para o que passa da cabeça, como os halteres no alto.
    <svg
      viewBox="0 -12 200 208"
      role="img"
      aria-label={label}
      className="block h-auto w-full rounded-lg bg-surface-300"
    >
      {figure.scenery?.map(([x, y, width, height], i) => (
        <rect key={i} x={x} y={y} width={width} height={height} rx={2} fill="var(--line-strong)" fillOpacity={0.55} />
      ))}
      {figure.cable && <Line points={figure.cable} color="var(--line-strong)" width={2} />}
      <line x1={0} x2={200} y1={FLOOR + 3} y2={FLOOR + 3} stroke="var(--line-strong)" strokeWidth={2} />
      {figure.groundShift !== undefined &&
        [0, 40, 80, 120, 160, 200].map((x) => (
          <line
            key={x}
            x1={x - figure.groundShift!}
            x2={x - figure.groundShift! - 8}
            y1={FLOOR + 6}
            y2={FLOOR + 14}
            stroke="var(--line-strong)"
            strokeWidth={2}
          />
        ))}
      {front ? (
        <>
          {leg(true)}
          {leg(false)}
          <polygon
            points={[figure.far.shoulder, figure.near.shoulder, figure.near.hip, figure.far.hip]
              .map(([x, y]) => `${x},${y}`)
              .join(" ")}
            fill={paint("torso", false)}
            stroke={paint("torso", false)}
            strokeWidth={9}
            strokeLinejoin="round"
          />
          <Dot at={figure.head} radius={11} color={BODY} />
          {arm(true)}
          {arm(false)}
          {works("shoulder") && (
            <>
              <Dot at={figure.far.shoulder} radius={7} color={WORK} />
              <Dot at={figure.near.shoulder} radius={7} color={WORK} />
            </>
          )}
        </>
      ) : (
        <>
          {arm(true)}
          {leg(true)}
          <Line points={[figure.hip, figure.shoulder]} color={paint("torso", false)} width={19} />
          <Dot
            at={figure.hip}
            radius={works("glute") ? 11.5 : 9.5}
            color={works("glute") || works("torso") ? WORK : BODY}
          />
          <Dot at={figure.head} radius={11} color={BODY} />
          {leg(false)}
          {barbell}
          {arm(false)}
        </>
      )}
      {gear}
      {figure.kettlebell && (
        <>
          <Line points={[figure.near.hand, figure.kettlebell]} color={GEAR} width={5} />
          <circle
            cx={figure.kettlebell[0]}
            cy={figure.kettlebell[1]}
            r={10}
            fill="var(--aura)"
            stroke={GEAR}
            strokeWidth={3}
          />
        </>
      )}
    </svg>
  );
}

const SLOW = 0.35;

/** O exercício em movimento, com pausa, câmera lenta e posições paradas. */
export function ExerciseAnimation({ exercise, name }: { exercise: AnimationKey; name: string }) {
  const total = animationSeconds(exercise);
  const [time, setTime] = useState(0);
  // Quem pede menos movimento no aparelho começa com a figura parada. Só aparece em modais, que
  // não são montados no servidor.
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const passed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      setTime((current) => (current + passed * (slow ? SLOW : 1)) % total);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, slow, total]);

  const figure = figureAt(exercise, time);

  return (
    // Nada daqui é salvo: fechar não precisa de pergunta.
    <div data-no-draft className="flex flex-col gap-2">
      <div className="mx-auto w-full max-w-80">
        <Drawing figure={figure} label={`Animação: ${name}`} />
      </div>
      <p className="font-semibold">{figure.phase}</p>
      <input
        type="range"
        aria-label="Posição do movimento"
        min={0}
        max={1000}
        value={Math.round((time / total) * 1000)}
        onChange={(event) => {
          setPlaying(false);
          setTime((Number(event.target.value) / 1000) * total * 0.999);
        }}
        className="min-h-8 w-full accent-brand"
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button-ghost" onClick={() => setPlaying(!playing)}>
          {playing ? "Pausar" : "Tocar"}
        </button>
        <button
          type="button"
          aria-pressed={slow}
          className={`button-ghost ${slow ? "!border-brand !bg-brand-soft !text-brand-soft-ink" : ""}`}
          onClick={() => setSlow(!slow)}
        >
          Câmera lenta
        </button>
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
          Ver posições paradas
        </summary>
        <div className="grid grid-cols-3 gap-2">
          {ANIMATIONS[exercise].stills.map(([at, label]) => (
            <figure key={label} className="m-0 text-center text-[0.8125rem] text-ink-muted">
              <Drawing figure={figureAt(exercise, at as number)} label={`${name}: ${label}`} />
              <figcaption>{label}</figcaption>
            </figure>
          ))}
        </div>
      </details>
      <p className="text-[0.8125rem] text-ink-muted">
        Em azul, o que mais trabalha. É uma ilustração, não um guia de técnica.
      </p>
    </div>
  );
}
