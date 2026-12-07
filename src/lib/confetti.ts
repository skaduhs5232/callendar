import confetti from "canvas-confetti";
import { getTheme } from "./themes";

export type ConfettiOptions = {
  x?: number;
  y?: number;
  grand?: boolean;
  extraColor?: string | null;
};

export function fireConfetti({ x, y, grand = false, extraColor }: ConfettiOptions = {}) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const activeTheme = document.documentElement.dataset.theme;
  const baseColors = [...getTheme(activeTheme).confettiColors];
  if (extraColor) baseColors.push(extraColor);

  const origin = {
    x: x !== undefined ? Math.max(0.05, Math.min(0.95, x / window.innerWidth)) : 0.5,
    y: y !== undefined ? Math.max(0.1, Math.min(0.9, y / window.innerHeight)) : 0.45,
  };

  confetti({
    particleCount: grand ? 75 : 42,
    spread: grand ? 80 : 62,
    startVelocity: grand ? 38 : 28,
    ticks: 180,
    zIndex: 120,
    origin,
    colors: baseColors,
    disableForReducedMotion: true,
  });

  if (grand) {
    window.setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 60,
        spread: 60,
        startVelocity: 45,
        zIndex: 120,
        origin: { x: 0.08, y: 0.78 },
        colors: baseColors,
        disableForReducedMotion: true,
      });
      confetti({
        particleCount: 50,
        angle: 120,
        spread: 60,
        startVelocity: 45,
        zIndex: 120,
        origin: { x: 0.92, y: 0.78 },
        colors: baseColors,
        disableForReducedMotion: true,
      });
    }, 120);
  }
}
