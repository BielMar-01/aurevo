"use client";

/**
 * O aviso do fim do descanso: um som curto e, onde o aparelho permite, vibração. Com a tela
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

export function ringAlarm() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio || !soundOn()) return;
  const context = audio;
  for (const at of [0, 0.25, 0.5]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.25, context.currentTime + at);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + 0.18);
    tone.connect(volume).connect(context.destination);
    tone.start(context.currentTime + at);
    tone.stop(context.currentTime + at + 0.2);
  }
}
