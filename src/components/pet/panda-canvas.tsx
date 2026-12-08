"use client";

import { useEffect, useRef } from "react";
import {
  STAGE_INFO,
  type AccessoryId,
  type PetMood,
  type PetStage,
} from "@/lib/pet";

export type FoamBubble = {
  id: number;
  /** Coordenadas lógicas no canvas 380x380 relativas ao centro (cx, cy) */
  ox: number;
  oy: number;
  r: number;
  alpha: number;
};

export type WaterDrop = {
  x: number;
  y: number;
  vy: number;
  len: number;
};

export type PandaInteractiveSignals = {
  /** Posição normalizada (-1..1) para onde o panda deve olhar */
  targetX: number;
  targetY: number;
  /** 0..1: abertura progressiva da boca ao aproximar comida/poção */
  mouthOpenTarget: number;
  /** Verdadeiro enquanto o usuário esfrega carinho no pelo */
  isRubbing: boolean;
  /** Timestamp até quando o panda mastiga após soltar comida na boca */
  eatUntil: number;
  /** Timestamp até quando o panda faz "boing" feliz (ex: rebater a bola / cura) */
  boingUntil: number;
  /** Bolhas de sabão grudadas no pelo durante o banho com esponja */
  foamBubbles: FoamBubble[];
  /** Posição ativa do chuveirinho em coordenadas normalizadas (0..1) do canvas, ou null */
  showerPoint: { nx: number; ny: number } | null;
};

type Props = {
  mood: PetMood;
  stage: PetStage;
  accessory: AccessoryId | null;
  hygiene: number;
  signalsRef: React.RefObject<PandaInteractiveSignals>;
  className?: string;
};

const LOGICAL_SIZE = 380;

/**
 * Coordenadas sub-pixel calibradas diretamente sobre os sprites 640x640 em /public/pet/panda/*.webp:
 * - LEFT_EYE:  (0.3885, 0.2938)
 * - RIGHT_EYE: (0.6176, 0.2960)
 * - MOUTH:     (0.5006, 0.4364)
 */
const LEFT_EYE_NORM = { x: 0.3885, y: 0.2938 };
const RIGHT_EYE_NORM = { x: 0.6176, y: 0.296 };
export const PANDA_MOUTH_NORM = { x: 0.5006, y: 0.4364 };

type LoadedFrames = {
  eyeless: HTMLImageElement | null;
  eyelessOpen: HTMLImageElement | null;
  happy: HTMLImageElement | null;
  sleeping: HTMLImageElement | null;
};

export function PandaCanvas({
  mood,
  stage,
  accessory,
  hygiene,
  signalsRef,
  className = "",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const propsRef = useRef({ mood, stage, accessory, hygiene });
  useEffect(() => {
    propsRef.current = { mood, stage, accessory, hygiene };
  }, [mood, stage, accessory, hygiene]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(LOGICAL_SIZE * dpr);
    canvas.height = Math.round(LOGICAL_SIZE * dpr);

    // Carrega os 4 frames 3D Pixar alinhados pixel a pixel
    const frames: LoadedFrames = {
      eyeless: null,
      eyelessOpen: null,
      happy: null,
      sleeping: null,
    };

    const loadImg = (src: string, assign: (img: HTMLImageElement) => void) => {
      const im = new Image();
      im.decoding = "async";
      im.src = src;
      im.onload = () => assign(im);
    };

    loadImg("/pet/panda/eyeless.webp", (im) => (frames.eyeless = im));
    loadImg("/pet/panda/eyeless_open.webp", (im) => (frames.eyelessOpen = im));
    loadImg("/pet/panda/happy.webp", (im) => (frames.happy = im));
    loadImg("/pet/panda/sleeping.webp", (im) => (frames.sleeping = im));

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lookX = 0;
    let lookY = 0;
    let mouthOpen = 0;
    let happyBlend = 0;
    let sleepBlend = propsRef.current.mood === "dormindo" ? 1 : 0;
    let rubTilt = 0;
    let squash = 0;
    let blink = 0;
    let nextBlinkAt = performance.now() + 2400;
    let blinkClosing = false;
    let lastNow = performance.now();
    let animId = 0;
    const waterDrops: WaterDrop[] = [];

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const {
        mood: curMood,
        stage: curStage,
        accessory: curAcc,
        hygiene: curHygiene,
      } = propsRef.current;
      const sig = signalsRef.current;

      const isSleeping = curMood === "dormindo";
      const isChewing = now < sig.eatUntil;
      const isBoing = now < sig.boingUntil;

      // Piscada orgânica
      if (!isSleeping) {
        if (!blinkClosing && now >= nextBlinkAt) {
          blinkClosing = true;
        }
        if (blinkClosing) {
          blink = Math.min(1, blink + dt * 16);
          if (blink >= 1) blinkClosing = false;
        } else if (blink > 0) {
          blink = Math.max(0, blink - dt * 13);
          if (blink === 0) {
            nextBlinkAt = now + 2200 + ((now * 97) % 3400);
          }
        }
      } else {
        blink = 1;
      }

      // Interpolação elástica 60fps
      const smooth = 1 - Math.exp(-13 * dt);
      const targetLX = isSleeping ? 0 : Math.max(-1, Math.min(1, sig.targetX));
      const targetLY = isSleeping ? 0.15 : Math.max(-1, Math.min(1, sig.targetY));
      lookX += (targetLX - lookX) * smooth;
      lookY += (targetLY - lookY) * smooth;

      // Boca abre progressivamente ao aproximar comida OU mastiga ritmicamente após comer!
      const chewOsc = isChewing ? (Math.sin(now * 0.026) + 1) * 0.46 + 0.08 : 0;
      const targetMouth = isSleeping
        ? 0
        : isChewing
          ? chewOsc
          : Math.max(0, Math.min(1, sig.mouthOpenTarget));
      mouthOpen += (targetMouth - mouthOpen) * (1 - Math.exp(-18 * dt));

      // Blend suave para o frame feliz (^ ^) quando recebe carinho ou rebate a bola
      const wantHappy = !isSleeping && !isChewing && (sig.isRubbing || isBoing) && sig.mouthOpenTarget < 0.15;
      happyBlend += ((wantHappy ? 1 : 0) - happyBlend) * (1 - Math.exp(-12 * dt));

      // Blend suave para o frame dormindo
      sleepBlend += ((isSleeping ? 1 : 0) - sleepBlend) * (1 - Math.exp(-8 * dt));

      // Inclinação carinhosa ao esfregar ou seguir o mouse
      const targetTilt =
        sig.isRubbing && !reducedMotion
          ? Math.sin(now * 0.009) * 0.085
          : !isSleeping && !reducedMotion
            ? lookX * 0.042
            : 0;
      rubTilt += (targetTilt - rubTilt) * smooth;

      // Squash & stretch físico
      const chewBob = isChewing && !reducedMotion ? Math.sin(now * 0.026) * 0.022 : 0;
      const boingWave =
        isBoing && !reducedMotion ? Math.sin((sig.boingUntil - now) * 0.026) * 0.065 : 0;
      const targetSquash = boingWave + chewBob + (sig.isRubbing && !reducedMotion ? 0.025 : 0);
      squash += (targetSquash - squash) * (1 - Math.exp(-15 * dt));

      const breathe = reducedMotion
        ? 0
        : Math.sin(now * (isSleeping ? 0.0018 : 0.0028)) * (isSleeping ? 0.02 : 0.013);

      const stageScale = STAGE_INFO[curStage].scale;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

      const cx = LOGICAL_SIZE * 0.5;
      const groundY = 352;
      const spriteSize = 336;
      const spriteX = cx - spriteSize * 0.5;
      const spriteY = groundY - spriteSize + 8;

      // 1. Sombra realista de contato com o chão do cenário
      const shadowGrad = ctx.createRadialGradient(
        cx,
        groundY - 4,
        12,
        cx,
        groundY - 4,
        118 * stageScale,
      );
      shadowGrad.addColorStop(0, "rgba(8, 12, 20, 0.48)");
      shadowGrad.addColorStop(0.55, "rgba(8, 12, 20, 0.22)");
      shadowGrad.addColorStop(1, "rgba(8, 12, 20, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 4, 114 * stageScale, 22 * stageScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Aura dourada sutil no estágio Mestre Zen
      if (curStage === "mestre") {
        const auraGrad = ctx.createRadialGradient(cx, 195, 50, cx, 195, 165);
        auraGrad.addColorStop(0, "rgba(253, 224, 71, 0.24)");
        auraGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(cx, 195, 165, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transformação física 2.5D ancorada na base do panda
      ctx.save();
      ctx.translate(cx + lookX * 4, groundY);
      ctx.rotate(rubTilt);
      ctx.scale(
        stageScale * (1 + squash - breathe * 0.45),
        stageScale * (1 - squash + breathe),
      );
      ctx.translate(-cx, -groundY);

      if (frames.eyeless) {
        // Camada base 3D Pixar (olhos limpos na pelagem escura para renderizar olhos vivos!)
        ctx.drawImage(frames.eyeless, spriteX, spriteY, spriteSize, spriteSize);

        // Morph contínuo da boca aberta 3D Pixar (0..1 ao aproximar comida ou mastigar!)
        if (mouthOpen > 0.02 && frames.eyelessOpen) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, mouthOpen);
          ctx.drawImage(frames.eyelessOpen, spriteX, spriteY, spriteSize, spriteSize);
          ctx.restore();
        }

        // Olhos 3D Pixar vivos que seguem o mouse, comida, esponja e bola a 60fps!
        const eyeVisibility = Math.max(0, 1 - Math.max(happyBlend, sleepBlend) * 1.15);
        if (eyeVisibility > 0.02) {
          ctx.save();
          ctx.globalAlpha = eyeVisibility;
          drawPixarTrackingEye(
            ctx,
            spriteX + LEFT_EYE_NORM.x * spriteSize,
            spriteY + LEFT_EYE_NORM.y * spriteSize,
            -1,
            lookX,
            lookY,
            mouthOpen,
            blink,
            curMood,
          );
          drawPixarTrackingEye(
            ctx,
            spriteX + RIGHT_EYE_NORM.x * spriteSize,
            spriteY + RIGHT_EYE_NORM.y * spriteSize,
            1,
            lookX,
            lookY,
            mouthOpen,
            blink,
            curMood,
          );
          ctx.restore();
        }

        // Expressão 3D Pixar rindo feliz (^ ^) no carinho ou rebatendo a bola
        if (happyBlend > 0.02 && frames.happy) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, happyBlend);
          ctx.drawImage(frames.happy, spriteX, spriteY, spriteSize, spriteSize);
          ctx.restore();
        }

        // Expressão 3D Pixar dormindo profundamente
        if (sleepBlend > 0.02 && frames.sleeping) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, sleepBlend);
          ctx.drawImage(frames.sleeping, spriteX, spriteY, spriteSize, spriteSize);
          ctx.restore();
        }
      }

      // Manchas de lama/sujeira realistas quando a higiene está baixa (saem no banho!)
      if (curHygiene < 68) {
        const dirtAlpha = Math.min(0.65, ((68 - curHygiene) / 68) * 0.72);
        ctx.save();
        ctx.globalAlpha = dirtAlpha;
        const spots = [
          { x: cx - 22, y: spriteY + spriteSize * 0.69, r: 16 },
          { x: cx + 26, y: spriteY + spriteSize * 0.75, r: 13 },
          { x: cx - 36, y: spriteY + spriteSize * 0.37, r: 10 },
          { x: cx + 8, y: spriteY + spriteSize * 0.61, r: 11 },
        ];
        for (const s of spots) {
          const dGrad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r);
          dGrad.addColorStop(0, "rgba(92, 60, 36, 0.85)");
          dGrad.addColorStop(0.65, "rgba(110, 74, 46, 0.55)");
          dGrad.addColorStop(1, "rgba(110, 74, 46, 0)");
          ctx.fillStyle = dGrad;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Acessórios equipáveis calibrados sobre a cabeça/pescoço 3D
      drawEquippedAccessory(ctx, curAcc, spriteX, spriteY, spriteSize, lookX);

      // Bolhas de espuma 3D grudadas no pelo (criadas ao esfregar a esponja estilo Pou!)
      if (sig.foamBubbles.length > 0) {
        for (const b of sig.foamBubbles) {
          const bx = cx + b.ox;
          const by = spriteY + spriteSize * 0.52 + b.oy;
          ctx.save();
          ctx.globalAlpha = b.alpha;
          const bGrad = ctx.createRadialGradient(
            bx - b.r * 0.32,
            by - b.r * 0.32,
            b.r * 0.08,
            bx,
            by,
            b.r,
          );
          bGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
          bGrad.addColorStop(0.62, "rgba(224, 242, 254, 0.88)");
          bGrad.addColorStop(1, "rgba(186, 230, 253, 0.58)");
          ctx.fillStyle = bGrad;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(bx - b.r * 0.32, by - b.r * 0.32, b.r * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore(); // Fim da transformação do corpo

      // Jatos de água animados saindo do chuveirinho quando o usuário enxágua!
      if (sig.showerPoint) {
        const sx = sig.showerPoint.nx * LOGICAL_SIZE;
        const sy = sig.showerPoint.ny * LOGICAL_SIZE;
        for (let i = 0; i < 3; i++) {
          const spread = (((now * 13 + i * 37) % 100) / 100 - 0.5) * 38;
          waterDrops.push({
            x: sx + spread,
            y: sy + 10,
            vy: 310 + ((i * 53) % 90),
            len: 10 + (i % 3) * 4,
          });
        }
      }

      if (waterDrops.length > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(125, 211, 252, 0.82)";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        for (let i = waterDrops.length - 1; i >= 0; i--) {
          const d = waterDrops[i]!;
          d.y += d.vy * dt;
          if (d.y > LOGICAL_SIZE - 24) {
            waterDrops.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x, d.y + d.len);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Zzz flutuante quando dormindo
      if (isSleeping) {
        const zFloat = reducedMotion ? 0 : (now * 0.024) % 24;
        ctx.fillStyle = "rgba(248, 250, 252, 0.9)";
        ctx.font = "700 20px sans-serif";
        ctx.fillText("Z", cx + 88, 92 - zFloat * 0.4);
        ctx.font = "700 15px sans-serif";
        ctx.fillText("z", cx + 106, 72 - zFloat * 0.5);
        ctx.font = "700 12px sans-serif";
        ctx.fillText("z", cx + 120, 56 - zFloat * 0.6);
      }

      ctx.restore();
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [signalsRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Seu panda 3D interativo"
      role="img"
      className={`aspect-square w-full max-w-[310px] select-none sm:max-w-[360px] ${className}`}
    />
  );
}

/**
 * Desenha o olho 3D estilo Pixar fiel à iluminação do sprite `panda_reference_3d`:
 * cavidade úmida, crescente sutil de esclera, íris castanho-âmbar profunda,
 * pupila que dilata ao ver comida, reflexo duplo de estúdio e pálpebra de pelagem escura.
 */
function drawPixarTrackingEye(
  ctx: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  side: -1 | 1,
  lookX: number,
  lookY: number,
  mouthOpen: number,
  blink: number,
  mood: PetMood,
) {
  const eyeR = 14.2;
  ctx.save();
  ctx.translate(ex, ey);

  // Cavidade escura suave ao redor do globo ocular
  ctx.fillStyle = "#0b0c10";
  ctx.beginPath();
  ctx.arc(0, 0, eyeR + 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Globo ocular (esclera quente sutil nas bordas)
  const scleraGrad = ctx.createRadialGradient(-2, -3, 2, 0, 0, eyeR);
  scleraGrad.addColorStop(0, "#f8fafc");
  scleraGrad.addColorStop(0.75, "#e2e8f0");
  scleraGrad.addColorStop(1, "#94a3b8");
  ctx.fillStyle = scleraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
  ctx.clip();

  // Deslocamento da íris seguindo o mouse/comida em tempo real!
  const gx = lookX * 5.2;
  const gy = lookY * 4.4;
  const irisR = 11.4 + mouthOpen * 0.7;

  // Íris castanho-mogno rica igual ao render Pixar original
  const irisGrad = ctx.createRadialGradient(gx, gy + 3, 1.5, gx, gy, irisR);
  irisGrad.addColorStop(0, "#a14d14");
  irisGrad.addColorStop(0.45, "#5c2808");
  irisGrad.addColorStop(0.85, "#271104");
  irisGrad.addColorStop(1, "#0d0703");
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(gx, gy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Pupila profunda (dilata quando vê comida chegando perto da boca!)
  const pupilR = 6.6 + mouthOpen * 1.3;
  ctx.fillStyle = "#050507";
  ctx.beginPath();
  ctx.arc(gx, gy, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Reflexo principal de janela de estúdio (catchlight superior)
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.beginPath();
  ctx.ellipse(gx - 3.4 * (side === 1 ? 0.85 : 1), gy - 3.8, 3.6, 2.7, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Reflexo secundário inferior úmido
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.arc(gx + 3.4, gy + 3.6, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Sombra da pálpebra superior para profundidade realista
  const topShadow = ctx.createLinearGradient(0, -eyeR, 0, -eyeR + 6);
  topShadow.addColorStop(0, "rgba(10, 11, 15, 0.62)");
  topShadow.addColorStop(1, "rgba(10, 11, 15, 0)");
  ctx.fillStyle = topShadow;
  ctx.fillRect(-eyeR, -eyeR, eyeR * 2, 7);

  // Pálpebra animada (piscada natural ou olhar sonolento/doente)
  const moodDroop =
    mood === "cansado" ? 0.46 : mood === "doente" ? 0.38 : mood === "faminto" ? 0.16 : 0;
  const lidAmount = Math.max(blink, moodDroop);
  if (lidAmount > 0.02) {
    ctx.fillStyle = "#1c1c1f";
    const h = lidAmount * (eyeR * 2 + 3);
    ctx.fillRect(-eyeR - 2, -eyeR - 2, eyeR * 2 + 4, h);
  }

  ctx.restore();

  // Borda úmida escura da pálpebra
  ctx.strokeStyle = "#0d0e12";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawEquippedAccessory(
  ctx: CanvasRenderingContext2D,
  accessory: AccessoryId | null,
  sx: number,
  sy: number,
  size: number,
  lookX: number,
) {
  if (!accessory) return;
  const cx = sx + size * 0.5;
  const parallax = lookX * 4;

  if (accessory === "round_glasses") {
    const lx = sx + LEFT_EYE_NORM.x * size + parallax * 0.4;
    const rx = sx + RIGHT_EYE_NORM.x * size + parallax * 0.4;
    const ey = sy + LEFT_EYE_NORM.y * size + 1;
    ctx.save();
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 3.2;
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.arc(lx, ey, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, ey, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx + 23, ey);
    ctx.quadraticCurveTo(cx + parallax * 0.4, ey - 6, rx - 23, ey);
    ctx.stroke();
    ctx.restore();
  } else if (accessory === "leaf_sprout") {
    ctx.save();
    ctx.translate(cx + parallax * 0.3, sy + size * 0.055);
    ctx.strokeStyle = "#15803d";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(2, -12, 0, -20);
    ctx.stroke();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(10, -18, 11, 5.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(-9, -16, 10, 5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (accessory === "red_bow") {
    ctx.save();
    ctx.translate(sx + size * 0.68, sy + size * 0.09);
    ctx.rotate(0.26);
    ctx.fillStyle = "#e11d48";
    ctx.strokeStyle = "#881337";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-21, -13);
    ctx.quadraticCurveTo(-25, 0, -21, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(21, -13);
    ctx.quadraticCurveTo(25, 0, 21, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (accessory === "bamboo_hat") {
    ctx.save();
    ctx.translate(cx + parallax * 0.25, sy + size * 0.065);
    const hatGrad = ctx.createLinearGradient(0, -34, 0, 18);
    hatGrad.addColorStop(0, "#fde047");
    hatGrad.addColorStop(1, "#ca8a04");
    ctx.fillStyle = hatGrad;
    ctx.strokeStyle = "#854d0e";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-98, 14);
    ctx.lineTo(0, -32);
    ctx.lineTo(98, 14);
    ctx.quadraticCurveTo(0, 25, -98, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (accessory === "royal_crown") {
    ctx.save();
    ctx.translate(cx + parallax * 0.25, sy + size * 0.055);
    const crownGrad = ctx.createLinearGradient(-34, -24, 34, 12);
    crownGrad.addColorStop(0, "#fef08a");
    crownGrad.addColorStop(0.5, "#facc15");
    crownGrad.addColorStop(1, "#ca8a04");
    ctx.fillStyle = crownGrad;
    ctx.strokeStyle = "#a16207";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, 12);
    ctx.lineTo(-35, -15);
    ctx.lineTo(-15, -2);
    ctx.lineTo(0, -23);
    ctx.lineTo(15, -2);
    ctx.lineTo(35, -15);
    ctx.lineTo(30, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(0, -3, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (accessory === "knit_scarf") {
    ctx.save();
    const ny = sy + size * 0.51;
    const scarfGrad = ctx.createLinearGradient(cx - 76, ny, cx + 76, ny + 26);
    scarfGrad.addColorStop(0, "#b91c1c");
    scarfGrad.addColorStop(0.5, "#ef4444");
    scarfGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = scarfGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 72, ny);
    ctx.quadraticCurveTo(cx, ny + 22, cx + 72, ny);
    ctx.quadraticCurveTo(cx + 78, ny + 16, cx + 64, ny + 22);
    ctx.quadraticCurveTo(cx, ny + 40, cx - 64, ny + 22);
    ctx.quadraticCurveTo(cx - 78, ny + 16, cx - 72, ny);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(cx + 20, ny + 16, 22, 42, 8);
    ctx.fill();
    ctx.restore();
  }
}
