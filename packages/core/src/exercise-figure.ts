/**
 * A figura animada dos exercícios: um boneco de perfil, olhando para a direita, num quadro de
 * 200 por 196. Os comprimentos são fixos, então ele não estica entre uma posição e outra.
 * São ilustrações, não um guia de técnica.
 */
export type Point = [number, number];

export const BODY = { thigh: 42, shin: 40, torso: 52, upper: 30, fore: 28 } as const;
export const FLOOR = 176;
const ANKLE_Y = 172;

export type FigurePart = "thigh" | "shin" | "torso" | "upper" | "fore" | "glute";

/** Os valores que mudam de uma posição para a outra. */
type Pose = Record<string, number | number[]>;

interface Animation {
  /** As partes pintadas como as que mais trabalham. */
  work: FigurePart[];
  /** O quanto o lado de trás aparece deslocado. */
  farShift: number;
  gear?: "barbell" | "kettlebell";
  /** Pés parados no chão. */
  ankle?: Point;
  /** Mãos paradas no chão: o corpo fica reto dos pés aos ombros. */
  hands?: Point;
  /** Braços segurando a barra nas costas. */
  holdsBar?: boolean;
  /** Corrida: pernas e braços por ângulos, e o chão passa. */
  running?: boolean;
  /** Duração em segundos até a próxima posição, nome da fase e a posição. */
  frames: [number, string, Pose][];
  /** Momentos parados, para ver sem movimento: [segundos, nome]. */
  stills: [number, string][];
}

const runA: Pose = { nearLeg: [28, 8], farLeg: [-25, -80], nearArm: [-35, 50], farArm: [35, 125], torso: 9, lift: 0 };
const runB: Pose = { nearLeg: [6, -20], farLeg: [22, -88], nearArm: [-8, 82], farArm: [10, 100], torso: 9, lift: 0 };
const runC: Pose = { nearLeg: [-26, -48], farLeg: [52, -18], nearArm: [26, 116], farArm: [-30, 60], torso: 9, lift: 7 };
/** A outra metade da passada: os lados trocam. */
const mirrored = (p: Pose): Pose => ({
  ...p,
  nearLeg: p.farLeg!,
  farLeg: p.nearLeg!,
  nearArm: p.farArm!,
  farArm: p.nearArm!,
});

export const ANIMATIONS = {
  "agachamento-barra": {
    work: ["thigh", "glute"],
    ankle: [102, ANKLE_Y],
    holdsBar: true,
    gear: "barbell",
    farShift: 5,
    frames: [
      [0.35, "Em pé", { hip: [99, 91.5], torso: 4 }],
      [1.5, "Descendo", { hip: [99, 91.5], torso: 4 }],
      [0.35, "Embaixo", { hip: [74, 133], torso: 40 }],
      [1.1, "Subindo", { hip: [74, 133], torso: 40 }],
    ],
    stills: [[0, "Em pé"], [1.1, "Meio"], [2, "Embaixo"]],
  },
  flexao: {
    work: ["torso", "upper"],
    ankle: [22, 166],
    hands: [146, 173],
    farShift: 4,
    frames: [
      [0.35, "Em cima", { shoulder: [146, 117] }],
      [1.4, "Descendo", { shoulder: [146, 117] }],
      [0.35, "Embaixo", { shoulder: [155, 157] }],
      [1.1, "Subindo", { shoulder: [155, 157] }],
    ],
    stills: [[0, "Em cima"], [1.05, "Meio"], [1.9, "Embaixo"]],
  },
  "kettlebell-swing": {
    work: ["thigh", "glute"],
    ankle: [98, ANKLE_Y],
    gear: "kettlebell",
    farShift: 5,
    frames: [
      [0.12, "Atrás", { hip: [74, 112], torso: 68, arm: -34 }],
      [0.34, "Quadril à frente", { hip: [74, 112], torso: 68, arm: -34 }],
      [0.42, "Subindo", { hip: [94, 93], torso: 12, arm: 14 }],
      [0.22, "No alto", { hip: [97, 91.5], torso: -4, arm: 92 }],
      [0.45, "Descendo", { hip: [97, 91.5], torso: -4, arm: 92 }],
      [0.4, "Quadril para trás", { hip: [92, 94], torso: 16, arm: 8 }],
    ],
    stills: [[0, "Atrás"], [0.46, "Meio"], [1, "No alto"]],
  },
  corrida: {
    work: ["thigh", "shin", "glute"],
    running: true,
    farShift: 0,
    frames: [
      [0.13, "Pisada", runA],
      [0.13, "Apoio", runB],
      [0.13, "Impulso", runC],
      [0.13, "Pisada", mirrored(runA)],
      [0.13, "Apoio", mirrored(runB)],
      [0.13, "Impulso", mirrored(runC)],
    ],
    stills: [[0, "Pisada"], [0.13, "Apoio"], [0.26, "Impulso"]],
  },
} satisfies Record<string, Animation>;

export type AnimationKey = keyof typeof ANIMATIONS;

export const hasAnimation = (exercise: string): exercise is AnimationKey =>
  Object.hasOwn(ANIMATIONS, exercise);

const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** Ângulo: 0 aponta para baixo, 90 para a frente (direita), 180 para cima. */
const step = (from: Point, angle: number, length: number): Point => [
  from[0] + Math.sin(rad(angle)) * length,
  from[1] + Math.cos(rad(angle)) * length,
];

/** Duas partes que precisam alcançar um ponto (mão ou pé apoiado): devolve o meio e a ponta. */
function reach(root: Point, target: Point, first: number, second: number, bend: 1 | -1): [Point, Point] {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const wanted = Math.hypot(dx, dy) || 0.001;
  const far = Math.min(Math.max(wanted, Math.abs(first - second) + 0.01), first + second - 0.01);
  const base = Math.atan2(dy, dx);
  const open = Math.acos(
    Math.min(1, Math.max(-1, (first * first + far * far - second * second) / (2 * first * far))),
  );
  return [
    [root[0] + Math.cos(base + bend * open) * first, root[1] + Math.sin(base + bend * open) * first],
    [root[0] + Math.cos(base) * far, root[1] + Math.sin(base) * far],
  ];
}

/** Membro por ângulos: [parte de cima, parte de baixo]. */
function limb(root: Point, angles: number[], first: number, second: number): [Point, Point] {
  const middle = step(root, angles[0]!, first);
  return [middle, step(middle, angles[1]!, second)];
}

export const animationSeconds = (key: AnimationKey) =>
  ANIMATIONS[key].frames.reduce((sum, [duration]) => sum + duration, 0);

/** A posição e o nome da fase num instante; o movimento recomeça no fim. */
function poseAt(key: AnimationKey, time: number): { phase: string; pose: Pose } {
  const animation: Animation = ANIMATIONS[key];
  let left = time % animationSeconds(key);
  for (const [index, [duration, phase, pose]] of animation.frames.entries()) {
    if (left <= duration) {
      const next = animation.frames[(index + 1) % animation.frames.length]![2];
      const linear = left / duration;
      // Na corrida o ritmo é contínuo; nos outros, o movimento acelera e freia.
      const k = animation.running ? linear : linear * linear * (3 - 2 * linear);
      const mix = (a: number, b: number) => a + (b - a) * k;
      return {
        phase,
        pose: Object.fromEntries(
          Object.entries(pose).map(([name, value]) => {
            const to = next[name] ?? value;
            return [
              name,
              Array.isArray(value)
                ? value.map((v, i) => mix(v, (to as number[])[i]!))
                : mix(value, to as number),
            ];
          }),
        ),
      };
    }
    left -= duration;
  }
  const [, phase, pose] = animation.frames[0]!;
  return { phase, pose };
}

export interface Side {
  hip: Point;
  knee: Point;
  ankle: Point;
  toe: Point;
  shoulder: Point;
  elbow: Point;
  hand: Point;
}

export interface Figure {
  phase: string;
  hip: Point;
  shoulder: Point;
  head: Point;
  near: Side;
  far: Side;
  work: readonly FigurePart[];
  barbell?: Point;
  kettlebell?: Point;
  /** Na corrida, quanto as marcas do chão já andaram (de 0 a 40). */
  groundShift?: number;
}

/** O boneco num instante da animação, em segundos. */
export function figureAt(key: AnimationKey, time: number): Figure {
  const animation: Animation = ANIMATIONS[key];
  const { phase, pose } = poseAt(key, time);
  const point = (name: string) => pose[name] as Point;
  const number = (name: string) => pose[name] as number;

  let torso: number;
  let hip: Point;
  if (animation.hands) {
    // Corpo reto: o quadril fica na linha entre o pé e o ombro.
    const dx = point("shoulder")[0] - animation.ankle![0];
    const dy = point("shoulder")[1] - animation.ankle![1];
    const length = Math.hypot(dx, dy);
    const legs = BODY.thigh + BODY.shin;
    hip = [animation.ankle![0] + (dx / length) * legs, animation.ankle![1] + (dy / length) * legs];
    torso = (Math.atan2(dx, -dy) * 180) / Math.PI;
  } else if (animation.running) {
    torso = number("torso");
    // O quadril sobe e desce conforme o pé que está no chão.
    const lowest = Math.max(
      ...["nearLeg", "farLeg"].map(
        (name) => limb([0, 0], point(name), BODY.thigh, BODY.shin)[1][1],
      ),
    );
    hip = [100, ANKLE_Y - lowest - number("lift")];
  } else {
    torso = number("torso");
    hip = point("hip");
  }
  const shoulder: Point = [
    hip[0] + Math.sin(rad(torso)) * BODY.torso,
    hip[1] - Math.cos(rad(torso)) * BODY.torso,
  ];

  const side = (which: "near" | "far"): Side => {
    const shift = which === "far" ? animation.farShift : 0;
    const from: Point = [hip[0] + shift, hip[1]];
    const top: Point = [shoulder[0] + shift, shoulder[1]];
    const [knee, ankle] = animation.running
      ? limb(from, pose[`${which}Leg`] as number[], BODY.thigh, BODY.shin)
      : reach(from, [animation.ankle![0] + shift, animation.ankle![1]], BODY.thigh, BODY.shin, -1);
    let toe: Point;
    if (animation.hands) toe = [ankle[0] - 3, FLOOR - 2];
    else if (animation.running) {
      const shinAngle = (Math.atan2(ankle[0] - knee[0], ankle[1] - knee[1]) * 180) / Math.PI;
      toe = step(ankle, shinAngle + 90, 12);
    } else toe = [ankle[0] + 14, FLOOR - 2];

    let arm: [Point, Point];
    if (animation.hands) {
      arm = reach(top, [animation.hands[0] + shift, animation.hands[1]], BODY.upper, BODY.fore, 1);
    } else if (animation.running) {
      arm = limb(top, pose[`${which}Arm`] as number[], BODY.upper, BODY.fore);
    } else if (animation.holdsBar) {
      arm = limb(top, [torso * -0.5 - 40, 150 - torso * 0.5], BODY.upper, BODY.fore);
    } else {
      arm = limb(top, [number("arm"), number("arm")], BODY.upper, BODY.fore);
    }
    return { hip: from, knee, ankle, toe, shoulder: top, elbow: arm[0], hand: arm[1] };
  };

  const near = side("near");
  return {
    phase,
    hip,
    shoulder,
    head: step(shoulder, 180 - torso, 18),
    near,
    far: side("far"),
    work: animation.work,
    ...(animation.gear === "barbell" ? { barbell: [shoulder[0] - 9, shoulder[1] + 1] as Point } : {}),
    ...(animation.gear === "kettlebell" ? { kettlebell: step(near.hand, number("arm"), 13) } : {}),
    ...(animation.running ? { groundShift: (time * 160) % 40 } : {}),
  };
}
