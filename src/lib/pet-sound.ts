"use client";

export type PetSoundKind =
  | "cuddle"
  | "eat"
  | "bath"
  | "sleep"
  | "coin"
  | "levelup"
  | "win"
  | "miss";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  endFreq?: number,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playPetSound(kind: PetSoundKind, enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (kind) {
      case "cuddle":
        playTone(ctx, 520, 0, 0.11, "sine", 0.07, 680);
        playTone(ctx, 720, 0.09, 0.14, "sine", 0.07, 880);
        break;
      case "eat":
        playTone(ctx, 360, 0, 0.07, "triangle", 0.08, 430);
        playTone(ctx, 440, 0.09, 0.08, "triangle", 0.08, 530);
        playTone(ctx, 560, 0.19, 0.11, "sine", 0.07, 650);
        break;
      case "bath":
        playTone(ctx, 600, 0, 0.09, "sine", 0.06, 920);
        playTone(ctx, 740, 0.08, 0.09, "sine", 0.06, 1080);
        playTone(ctx, 860, 0.16, 0.12, "sine", 0.06, 1240);
        break;
      case "sleep":
        playTone(ctx, 480, 0, 0.18, "sine", 0.06, 360);
        playTone(ctx, 350, 0.16, 0.24, "sine", 0.05, 260);
        break;
      case "coin":
        playTone(ctx, 880, 0, 0.07, "sine", 0.06);
        playTone(ctx, 1175, 0.06, 0.14, "sine", 0.07);
        break;
      case "levelup":
        playTone(ctx, 523.25, 0, 0.1, "triangle", 0.08);
        playTone(ctx, 659.25, 0.09, 0.1, "triangle", 0.08);
        playTone(ctx, 783.99, 0.18, 0.11, "triangle", 0.08);
        playTone(ctx, 1046.5, 0.28, 0.25, "sine", 0.09);
        break;
      case "win":
        playTone(ctx, 587.33, 0, 0.09, "triangle", 0.07);
        playTone(ctx, 783.99, 0.09, 0.1, "triangle", 0.07);
        playTone(ctx, 987.77, 0.18, 0.2, "sine", 0.08);
        break;
      case "miss":
        playTone(ctx, 310, 0, 0.13, "triangle", 0.06, 210);
        break;
    }
  } catch {
    // Ignora caso o navegador bloqueie autoplay de áudio
  }
}
