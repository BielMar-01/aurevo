"use client";

/**
 * Os avisos dos cronômetros: sons curtos e, onde o aparelho permite, vibração. Com a tela
 * apagada ou o app em segundo plano, o navegador pode não tocar.
 */
const STORAGE = "aurevo-som-descanso";
let audio: AudioContext | null = null;
const listeners = new Set<() => void>();

export function soundOn() {
  try {
    return localStorage.getItem(STORAGE) !== "off";
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(STORAGE, on ? "on" : "off");
  } catch {
    // Sem armazenamento, vale até fechar a tela.
  }
  for (const listener of listeners) listener();
}

export function watchSound(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** O navegador só deixa tocar depois de um toque da pessoa: chamar num clique. */
export function primeAlarm() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Sem áudio neste navegador.
  }
}

/** Cada aviso tem o seu desenho: [frequência, começo em segundos, duração]. */
const CUES = {
  /** Começa o esforço: agudo e longo. */
  work: { vibrate: [400], tones: [[1175, 0, 0.5]] },
  /** Começa a pausa: grave, duas vezes. */
  rest: { vibrate: [150, 100, 150], tones: [[587, 0, 0.18], [587, 0.25, 0.18]] },
  /** Os 3 segundos finais. */
  tick: { vibrate: [], tones: [[880, 0, 0.08]] },
  /** Falta pouco para acabar o round: três batidas secas. */
  warn: { vibrate: [80, 80, 80, 80, 80], tones: [[1568, 0, 0.07], [1568, 0.14, 0.07], [1568, 0.28, 0.07]] },
  /** Acabou. */
  end: { vibrate: [200, 100, 200, 100, 400], tones: [[880, 0, 0.18], [880, 0.25, 0.18], [1175, 0.5, 0.6]] },
} satisfies Record<string, { vibrate: number[]; tones: number[][] }>;

export function cue(name: keyof typeof CUES) {
  const { vibrate, tones } = CUES[name];
  if (vibrate.length) navigator.vibrate?.(vibrate);
  if (!audio || !soundOn()) return;
  const context = audio;
  for (const [frequency, at, length] of tones as [number, number, number][]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, context.currentTime + at);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + length);
    tone.connect(volume).connect(context.destination);
    tone.start(context.currentTime + at);
    tone.stop(context.currentTime + at + length + 0.02);
  }
}
