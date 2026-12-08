"use client";

import { useEffect, useRef, useState } from "react";
import {
  Compass,
  HeartHandshake,
  Lamp,
  RefreshCw,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import {
  FOODS,
  MEDICINE_COST,
  POU_TOOL_SPRITES,
  RESCUE_COST,
  SCENE_MAP,
  STAGE_INFO,
  type FoodId,
  type PetMood,
  type PetStage,
  type PetState,
} from "@/lib/pet";
import { playPetSound } from "@/lib/pet-sound";
import { Button } from "@/components/ui/button";
import {
  PANDA_MOUTH_NORM,
  PandaCanvas,
  type PandaInteractiveSignals,
} from "./panda-canvas";

export type StageParticle = {
  id: number;
  emoji: string;
  x: number; // %
  y: number; // %
};

function clockNow(): number {
  return performance.now();
}

type DockMode = "kitchen" | "care";

type DragPayload =
  | { kind: "food"; foodId: FoodId; sprite: string; label: string }
  | { kind: "medicine"; sprite: string; label: string }
  | { kind: "sponge"; sprite: string; label: string }
  | { kind: "shower"; sprite: string; label: string };

type Props = {
  pet: PetState;
  mood: PetMood;
  moodLabel: string;
  speech: string;
  stage: PetStage;
  particles: StageParticle[];
  onCuddle: () => void;
  onFeed: (foodId: FoodId) => boolean;
  onHeal: () => boolean;
  onScrubRinse: (hygieneGain: number, finishBonus?: boolean) => void;
  onBallBounce: () => void;
  onToggleSleep: () => void;
  onOpenShop: () => void;
  onRescue: () => void;
  onAdoptNew: () => void;
};

export function PandaStage({
  pet,
  mood,
  moodLabel,
  speech,
  stage,
  particles,
  onCuddle,
  onFeed,
  onHeal,
  onScrubRinse,
  onBallBounce,
  onToggleSleep,
  onOpenShop,
  onRescue,
  onAdoptNew,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pandaBoxRef = useRef<HTMLDivElement>(null);
  const dragFloatRef = useRef<HTMLDivElement>(null);
  const dragImgRef = useRef<HTMLImageElement>(null);
  const mouthRingRef = useRef<HTMLDivElement>(null);
  const ballElRef = useRef<HTMLDivElement>(null);

  const [dockMode, setDockMode] = useState<DockMode>("kitchen");
  const [ballActive, setBallActive] = useState(false);
  const [foamCount, setFoamCount] = useState(0);

  // Sinais compartilhados a 60fps com o PandaCanvas sem re-renderizar o React a cada pointermove
  const signalsRef = useRef<PandaInteractiveSignals>({
    targetX: 0,
    targetY: 0,
    mouthOpenTarget: 0,
    isRubbing: false,
    eatUntil: 0,
    boingUntil: 0,
    foamBubbles: [],
    showerPoint: null,
  });

  // Estado mutável de arraste 1:1
  const dragStateRef = useRef<{
    payload: DragPayload;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    lastScrubX: number;
    lastScrubY: number;
    scrubAccum: number;
  } | null>(null);

  // Estado mutável de esfregar carinho direto no panda
  const rubStateRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastY: number;
    dist: number;
    cuddledOnce: boolean;
  }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    dist: 0,
    cuddledOnce: false,
  });

  // Estado físico 60fps da bolinha estilo Pou
  const ballPhysicsRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    grabbed: boolean;
    pointerId: number;
    lastPX: number;
    lastPY: number;
    lastPT: number;
    lastBounceAt: number;
  }>({
    x: 90,
    y: 110,
    vx: 150,
    vy: 0,
    grabbed: false,
    pointerId: -1,
    lastPX: 0,
    lastPY: 0,
    lastPT: 0,
    lastBounceAt: 0,
  });

  const bubbleIdRef = useRef(1);
  const callbacksRef = useRef({ onBallBounce, soundEnabled: pet.soundEnabled, isSleeping: pet.isSleeping });
  useEffect(() => {
    callbacksRef.current = {
      onBallBounce,
      soundEnabled: pet.soundEnabled,
      isSleeping: pet.isSleeping,
    };
  }, [onBallBounce, pet.soundEnabled, pet.isSleeping]);

  // Física 60fps da Bola no Palco (gravidade, paredes, arremesso com velocidade e cabeceio do panda!)
  useEffect(() => {
    if (!ballActive) return;
    let animId = 0;
    let lastTime = performance.now();
    const R = 28;

    // Posiciona inicialmente no canto superior esquerdo do palco
    ballPhysicsRef.current.x = 76;
    ballPhysicsRef.current.y = 92;
    ballPhysicsRef.current.vx = 165;
    ballPhysicsRef.current.vy = -40;

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      const stageEl = stageRef.current;
      const pandaEl = pandaBoxRef.current;
      const ballEl = ballElRef.current;
      if (!stageEl || !ballEl) {
        animId = window.requestAnimationFrame(step);
        return;
      }

      const sw = stageEl.clientWidth;
      const sh = stageEl.clientHeight;
      const floorY = sh - 108; // acima da bandeja inferior
      const b = ballPhysicsRef.current;

      if (!b.grabbed) {
        b.vy += 980 * dt; // gravidade real
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.996;

        // Colisão com paredes laterais e teto
        if (b.x < R + 8) {
          b.x = R + 8;
          b.vx = Math.abs(b.vx) * 0.78;
        } else if (b.x > sw - R - 8) {
          b.x = sw - R - 8;
          b.vx = -Math.abs(b.vx) * 0.78;
        }
        if (b.y < R + 44) {
          b.y = R + 44;
          b.vy = Math.abs(b.vy) * 0.75;
        }
        if (b.y > floorY - R) {
          b.y = floorY - R;
          b.vy = -Math.abs(b.vy) * 0.72;
          b.vx *= 0.92;
          if (Math.abs(b.vy) < 38) b.vy = 0;
        }

        // Colisão com a cabeça/corpo do Panda → Panda cabeceia a bola pra cima rindo!
        if (pandaEl && !callbacksRef.current.isSleeping) {
          const sRect = stageEl.getBoundingClientRect();
          const pRect = pandaEl.getBoundingClientRect();
          const pcx = pRect.left - sRect.left + pRect.width * 0.5;
          const pcy = pRect.top - sRect.top + pRect.height * 0.46;
          const hitRadius = pRect.width * 0.3 + R;
          const dx = b.x - pcx;
          const dy = b.y - pcy;
          const dist = Math.hypot(dx, dy);

          if (dist < hitRadius && dist > 1 && (Math.abs(b.vx) > 25 || Math.abs(b.vy) > 45)) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x = pcx + nx * (hitRadius + 2);
            b.y = pcy + ny * (hitRadius + 2);
            const speed = Math.max(340, Math.hypot(b.vx, b.vy) * 0.92);
            b.vx = nx * speed * 0.85;
            b.vy = -Math.max(290, Math.abs(ny * speed));

            if (now - b.lastBounceAt > 360) {
              b.lastBounceAt = now;
              signalsRef.current.boingUntil = now + 680;
              playPetSound("cuddle", callbacksRef.current.soundEnabled);
              callbacksRef.current.onBallBounce();
            }
          }
        }
      }

      // Panda acompanha a bolinha com os olhos quando não está arrastando comida!
      if (!dragStateRef.current && pandaEl) {
        const sRect = stageEl.getBoundingClientRect();
        const pRect = pandaEl.getBoundingClientRect();
        const eyeX = pRect.left - sRect.left + pRect.width * 0.5;
        const eyeY = pRect.top - sRect.top + pRect.height * 0.3;
        signalsRef.current.targetX = Math.max(-1, Math.min(1, (b.x - eyeX) / 160));
        signalsRef.current.targetY = Math.max(-1, Math.min(1, (b.y - eyeY) / 130));
      }

      ballEl.style.transform = `translate3d(${b.x - R}px, ${b.y - R}px, 0) rotate(${b.x * 1.4}deg)`;
      animId = window.requestAnimationFrame(step);
    };

    animId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animId);
  }, [ballActive]);

  /** Atualiza olhar do panda para olhar para (clientX, clientY) */
  function pointGazeAt(clientX: number, clientY: number) {
    const pandaEl = pandaBoxRef.current;
    if (!pandaEl) return;
    const rect = pandaEl.getBoundingClientRect();
    const eyeCenterX = rect.left + rect.width * 0.5;
    const eyeCenterY = rect.top + rect.height * 0.3;
    const nx = (clientX - eyeCenterX) / (rect.width * 0.75);
    const ny = (clientY - eyeCenterY) / (rect.height * 0.65);
    signalsRef.current.targetX = Math.max(-1, Math.min(1, nx));
    signalsRef.current.targetY = Math.max(-1, Math.min(1, ny));
  }

  /** Retorna posição em tela (clientX, clientY) da boca do panda */
  function getMouthScreenPos(): { x: number; y: number } | null {
    const pandaEl = pandaBoxRef.current;
    if (!pandaEl) return null;
    const rect = pandaEl.getBoundingClientRect();
    // Dentro do canvas 380x380, o sprite ocupa 336px centralizado na base (groundY=352)
    const spriteRatio = 336 / 380;
    const offsetX = (1 - spriteRatio) * 0.5;
    const offsetY = (352 - 336 + 8) / 380;
    return {
      x: rect.left + rect.width * (offsetX + PANDA_MOUTH_NORM.x * spriteRatio),
      y: rect.top + rect.height * (offsetY + PANDA_MOUTH_NORM.y * spriteRatio),
    };
  }

  // =========================================================================
  // ARRASTAR ITENS 1:1 ESTILO POU (Comidas, Poção, Esponja e Chuveirinho)
  // =========================================================================
  function startItemDrag(e: React.PointerEvent<HTMLButtonElement>, payload: DragPayload) {
    if (pet.status === "away" || pet.isSleeping) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    dragStateRef.current = {
      payload,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: clockNow(),
      lastScrubX: e.clientX,
      lastScrubY: e.clientY,
      scrubAccum: 0,
    };

    if (dragFloatRef.current && dragImgRef.current) {
      dragImgRef.current.src = payload.sprite;
      dragImgRef.current.alt = payload.label;
      dragFloatRef.current.style.opacity = "1";
      dragFloatRef.current.style.transform = `translate3d(${e.clientX - 34}px, ${e.clientY - 34}px, 0) scale(1.08)`;
    }

    updateDraggedItemPosition(e.clientX, e.clientY);
  }

  function updateDraggedItemPosition(clientX: number, clientY: number) {
    const drag = dragStateRef.current;
    if (!drag) return;

    if (dragFloatRef.current) {
      dragFloatRef.current.style.transform = `translate3d(${clientX - 34}px, ${clientY - 34}px, 0) scale(1.12)`;
    }

    // Olhos do panda travam no item arrastado!
    pointGazeAt(clientX, clientY);

    const { payload } = drag;

    if (payload.kind === "food" || payload.kind === "medicine") {
      const mouth = getMouthScreenPos();
      if (mouth) {
        const dist = Math.hypot(clientX - mouth.x, clientY - mouth.y);
        // Abre a boca progressivamente conforme a comida chega a menos de 175px da boca!
        const openAmount = Math.max(0, Math.min(1, 1 - (dist - 30) / 145));
        signalsRef.current.mouthOpenTarget = openAmount;

        if (mouthRingRef.current && stageRef.current) {
          const sRect = stageRef.current.getBoundingClientRect();
          const inDropZone = dist < 74;
          mouthRingRef.current.style.opacity = openAmount > 0.18 ? "1" : "0";
          mouthRingRef.current.style.transform = `translate3d(${mouth.x - sRect.left - 24}px, ${mouth.y - sRect.top - 24}px, 0) scale(${inDropZone ? 1.12 : 0.88})`;
        }
      }
    } else if (payload.kind === "sponge") {
      const pandaEl = pandaBoxRef.current;
      if (!pandaEl) return;
      const rect = pandaEl.getBoundingClientRect();
      const inside =
        clientX >= rect.left + rect.width * 0.18 &&
        clientX <= rect.right - rect.width * 0.18 &&
        clientY >= rect.top + rect.height * 0.12 &&
        clientY <= rect.bottom - rect.height * 0.08;

      if (inside) {
        const stepDist = Math.hypot(clientX - drag.lastScrubX, clientY - drag.lastScrubY);
        if (stepDist >= 16) {
          drag.lastScrubX = clientX;
          drag.lastScrubY = clientY;
          drag.scrubAccum += stepDist;

          const ox = ((clientX - (rect.left + rect.width * 0.5)) / rect.width) * 330;
          const oy = ((clientY - (rect.top + rect.height * 0.52)) / rect.height) * 330;

          if (signalsRef.current.foamBubbles.length < 38) {
            signalsRef.current.foamBubbles.push({
              id: bubbleIdRef.current++,
              ox,
              oy,
              r: 10 + (bubbleIdRef.current % 4) * 3.5,
              alpha: 0.92,
            });
            setFoamCount(signalsRef.current.foamBubbles.length);
          }
          signalsRef.current.isRubbing = true;

          if (drag.scrubAccum >= 95) {
            drag.scrubAccum = 0;
            playPetSound("bath", pet.soundEnabled);
            onScrubRinse(5, false);
          }
        }
      } else {
        signalsRef.current.isRubbing = false;
      }
    } else if (payload.kind === "shower") {
      const pandaEl = pandaBoxRef.current;
      if (!pandaEl) return;
      const rect = pandaEl.getBoundingClientRect();
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;

      if (nx >= 0.05 && nx <= 0.95 && ny >= -0.05 && ny <= 0.85) {
        signalsRef.current.showerPoint = { nx, ny };
        const ox = (nx - 0.5) * 340;
        const before = signalsRef.current.foamBubbles.length;

        // A água caindo abaixo do chuveirinho enxágua as bolhas alinhadas na coluna!
        signalsRef.current.foamBubbles = signalsRef.current.foamBubbles.filter(
          (b) => Math.abs(b.ox - ox) > 48 || b.oy < (ny - 0.55) * 340,
        );
        const removed = before - signalsRef.current.foamBubbles.length;
        if (removed > 0) {
          setFoamCount(signalsRef.current.foamBubbles.length);
          playPetSound("bath", pet.soundEnabled);
          const allClean = signalsRef.current.foamBubbles.length === 0;
          onScrubRinse(removed * 3.5 + (allClean ? 12 : 0), allClean);
        } else {
          const stepDist = Math.hypot(clientX - drag.lastScrubX, clientY - drag.lastScrubY);
          if (stepDist >= 75) {
            drag.lastScrubX = clientX;
            drag.lastScrubY = clientY;
            onScrubRinse(3, false);
          }
        }
      } else {
        signalsRef.current.showerPoint = null;
      }
    }
  }

  function endItemDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    if (dragFloatRef.current) {
      dragFloatRef.current.style.opacity = "0";
    }
    if (mouthRingRef.current) {
      mouthRingRef.current.style.opacity = "0";
    }

    signalsRef.current.mouthOpenTarget = 0;
    signalsRef.current.isRubbing = false;
    signalsRef.current.showerPoint = null;

    const { payload, startX, startY, startTime } = drag;
    const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
    const quickTap = clockNow() - startTime < 230 && moved < 10;

    if (payload.kind === "food" || payload.kind === "medicine") {
      const mouth = getMouthScreenPos();
      const nearMouth = mouth ? Math.hypot(e.clientX - mouth.x, e.clientY - mouth.y) < 78 : false;

      if (nearMouth || quickTap) {
        const fed =
          payload.kind === "food" ? onFeed(payload.foodId) : onHeal();
        if (fed) {
          signalsRef.current.eatUntil = clockNow() + 1850;
        }
      }
    }
  }

  // =========================================================================
  // ESFREGAR CARINHO DIRETO NO PANDA ESTILO POU
  // =========================================================================
  function onPandaPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (pet.status === "away" || dragStateRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    rubStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
      dist: 0,
      cuddledOnce: false,
    };
    if (!pet.isSleeping) {
      signalsRef.current.isRubbing = true;
    }
  }

  function onPandaPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    pointGazeAt(e.clientX, e.clientY);
    const rub = rubStateRef.current;
    if (!rub.active || rub.pointerId !== e.pointerId) return;

    const step = Math.hypot(e.clientX - rub.lastX, e.clientY - rub.lastY);
    rub.lastX = e.clientX;
    rub.lastY = e.clientY;
    rub.dist += step;

    if (rub.dist >= 75) {
      rub.dist = 0;
      rub.cuddledOnce = true;
      onCuddle();
    }
  }

  function onPandaPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const rub = rubStateRef.current;
    if (!rub.active || rub.pointerId !== e.pointerId) return;
    const wasTap = !rub.cuddledOnce;
    rubStateRef.current.active = false;
    signalsRef.current.isRubbing = false;
    if (wasTap) {
      onCuddle();
    }
  }

  // =========================================================================
  // AGARRAR E ARREMESSAR A BOLA FÍSICA 1:1
  // =========================================================================
  function onBallPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const b = ballPhysicsRef.current;
    b.grabbed = true;
    b.pointerId = e.pointerId;
    b.x = e.clientX - rect.left;
    b.y = e.clientY - rect.top;
    b.vx = 0;
    b.vy = 0;
    b.lastPX = b.x;
    b.lastPY = b.y;
    b.lastPT = performance.now();
  }

  function onBallPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const b = ballPhysicsRef.current;
    if (!b.grabbed || b.pointerId !== e.pointerId) return;
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const now = performance.now();
    const nx = Math.max(28, Math.min(rect.width - 28, e.clientX - rect.left));
    const ny = Math.max(40, Math.min(rect.height - 115, e.clientY - rect.top));
    const dt = Math.max(0.008, (now - b.lastPT) / 1000);
    b.vx = ((nx - b.lastPX) / dt) * 0.65;
    b.vy = ((ny - b.lastPY) / dt) * 0.65;
    b.x = nx;
    b.y = ny;
    b.lastPX = nx;
    b.lastPY = ny;
    b.lastPT = now;
  }

  function onBallPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const b = ballPhysicsRef.current;
    if (!b.grabbed || b.pointerId !== e.pointerId) return;
    b.grabbed = false;
    b.vx = Math.max(-900, Math.min(900, b.vx));
    b.vy = Math.max(-950, Math.min(900, b.vy));
  }

  const sceneMeta = SCENE_MAP[pet.activeScene];
  const isDisabledCare = pet.status === "away" || pet.isSleeping;

  return (
    <div
      ref={stageRef}
      onPointerMove={(e) => {
        if (!dragStateRef.current) pointGazeAt(e.clientX, e.clientY);
      }}
      onPointerLeave={() => {
        if (!dragStateRef.current && !ballActive) {
          signalsRef.current.targetX = 0;
          signalsRef.current.targetY = 0;
        }
      }}
      className="relative flex min-h-[470px] flex-col justify-between overflow-hidden rounded-2xl border border-soil/25 bg-slate-900 shadow-md select-none sm:min-h-[535px]"
    >
      {/* Cenário 3D Ilustrado */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={sceneMeta.image}
        alt={sceneMeta.name}
        draggable={false}
        className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-700"
      />

      {/* Vinheta suave superior e inferior para leitura cristalina */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45"
      />

      {/* Abajur apagado quando dormindo */}
      {pet.isSleeping && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-slate-950/62 backdrop-blur-[1px] transition-opacity duration-300"
        />
      )}

      {/* Barra Superior do Palco: Cenário + Humor + Interruptor de Luz estilo Pou */}
      <div className="relative z-10 flex w-full flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3 py-1 text-xs font-medium text-white shadow-2xs backdrop-blur-md">
            <span aria-hidden="true">{sceneMeta.emoji}</span>
            <span>{sceneMeta.name}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3 py-1 text-xs font-medium text-white shadow-2xs backdrop-blur-md">
            <Sparkles className="size-3.5 text-amber-300" aria-hidden="true" />
            <span>
              {STAGE_INFO[stage].label} • {moodLabel}
            </span>
          </span>
        </div>

        {pet.status !== "away" && (
          <button
            type="button"
            onClick={onToggleSleep}
            title={pet.isSleeping ? "Acender a luz e acordar" : "Apagar a luz para dormir"}
            className={`pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-xs backdrop-blur-md transition-colors ${
              pet.isSleeping
                ? "border-amber-300/60 bg-amber-400/90 text-slate-950"
                : "border-white/25 bg-black/45 text-white hover-fine:bg-black/65"
            }`}
          >
            <Lamp className="size-3.5" aria-hidden="true" />
            <span>{pet.isSleeping ? "Acender luz" : "Apagar luz"}</span>
          </button>
        )}
      </div>

      {/* Centro do Palco: Resgate Tamagotchi OU Panda 3D Interativo */}
      {pet.status === "away" ? (
        <div className="relative z-10 mx-4 my-auto flex max-w-md flex-col items-center self-center rounded-2xl border border-soil/25 bg-surface/95 p-5 text-center text-ink shadow-xl backdrop-blur-md sm:p-6">
          <div className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-danger/15 text-danger">
            <Compass className="size-6" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-xl text-ink">{pet.name} se escondeu no bambuzal</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-soil sm:text-sm">
            A saúde chegou a zero por falta de cuidados. Prepare uma cesta especial de resgate para
            trazê-lo de volta com nível e itens intactos, ou adote um novo filhote.
          </p>
          <div className="mt-4 flex w-full flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={onRescue}
              disabled={pet.coins < RESCUE_COST}
              className="flex-1"
            >
              <HeartHandshake className="size-4" aria-hidden="true" />
              <span>Resgatar ({RESCUE_COST} 🎋)</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onAdoptNew}
              className="border border-soil/25"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Adotar novo</span>
            </Button>
          </div>
          {pet.coins < RESCUE_COST && (
            <p className="mt-2.5 text-[11px] text-soil">
              Faltam <strong>{RESCUE_COST - pet.coins}</strong> moedas — conclua tarefas no
              calendário para ganhar bambus!
            </p>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-end pb-1">
          {/* Balão de fala */}
          <div className="relative mb-1 max-w-md rounded-2xl border border-white/30 bg-surface/92 px-4 py-2 text-center text-xs leading-relaxed text-ink shadow-md backdrop-blur-md sm:text-[13px]">
            <p>{speech}</p>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r border-b border-white/30 bg-surface/92"
            />
          </div>

          {/* Área física do Panda 3D (esfregue carinho, arraste comida até a boca, ensaboe!) */}
          <div
            ref={pandaBoxRef}
            onPointerDown={onPandaPointerDown}
            onPointerMove={onPandaPointerMove}
            onPointerUp={onPandaPointerUp}
            onPointerCancel={onPandaPointerUp}
            className="relative flex w-64 cursor-grab touch-none items-center justify-center active:cursor-grabbing sm:w-80"
          >
            <PandaCanvas
              mood={mood}
              stage={stage}
              accessory={pet.equippedAccessory}
              hygiene={pet.stats.hygiene}
              signalsRef={signalsRef}
            />
          </div>
        </div>
      )}

      {/* Anel indicador sutil na boca ao aproximar comida */}
      <div
        ref={mouthRingRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute top-0 left-0 z-20 size-12 rounded-full border-2 border-dashed border-amber-300 bg-amber-300/20 transition-opacity duration-100"
      />

      {/* Bola Física 3D Estilo Pou no Palco */}
      {ballActive && pet.status !== "away" && (
        <div
          ref={ballElRef}
          onPointerDown={onBallPointerDown}
          onPointerMove={onBallPointerMove}
          onPointerUp={onBallPointerUp}
          onPointerCancel={onBallPointerUp}
          title="Agarre e arremesse a bola para o panda rebater!"
          className=" absolute top-0 left-0 z-30 size-14 cursor-grab touch-none active:cursor-grabbing"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={POU_TOOL_SPRITES.ball}
            alt="Bola de brincar"
            draggable={false}
            className="size-full object-contain drop-shadow-lg"
          />
        </div>
      )}

      {/* Bandeja Interativa Estilo Pou (Arraste Comidas, Poção, Esponja, Chuveirinho ou ative a Bola!) */}
      {pet.status !== "away" && (
        <div className="relative z-20 mx-2.5 mb-2.5 rounded-2xl border border-white/25 bg-black/55 p-2.5 text-white shadow-lg backdrop-blur-md sm:mx-4 sm:mb-3.5 sm:p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-white/12 p-0.5">
              <button
                type="button"
                onClick={() => setDockMode("kitchen")}
                className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  dockMode === "kitchen"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-white/85 hover-fine:text-white"
                }`}
              >
                <UtensilsCrossed className="size-3.5" aria-hidden="true" />
                <span>Comidas</span>
              </button>
              <button
                type="button"
                onClick={() => setDockMode("care")}
                className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  dockMode === "care"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-white/85 hover-fine:text-white"
                }`}
              >
                <span aria-hidden="true">🫧</span>
                <span>Banho & Bola</span>
              </button>
            </div>

            <span className="text-[11px] text-white/80">
              {dockMode === "kitchen"
                ? "Arraste até a boca dele (ou toque)!"
                : foamCount > 0
                  ? `Enxágue as ${foamCount} bolhas com o chuveirinho!`
                  : "Esfregue a esponja no panda ou jogue a bola!"}
            </span>
          </div>

          {dockMode === "kitchen" ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {FOODS.map((food) => {
                const count = pet.inventory[food.id] ?? 0;
                const canAfford =
                  count > 0 || pet.coins >= food.price || food.id === "bamboo_shoot";
                const disabled = isDisabledCare || !canAfford;

                return (
                  <button
                    key={food.id}
                    type="button"
                    disabled={disabled}
                    onPointerDown={(e) =>
                      startItemDrag(e, {
                        kind: "food",
                        foodId: food.id,
                        sprite: food.sprite,
                        label: food.name,
                      })
                    }
                    onPointerMove={(e) => {
                      if (dragStateRef.current?.pointerId === e.pointerId) {
                        updateDraggedItemPosition(e.clientX, e.clientY);
                      }
                    }}
                    onPointerUp={endItemDrag}
                    onPointerCancel={endItemDrag}
                    title={`${food.name} — arraste até a boca de ${pet.name}`}
                    className="group relative flex h-16 w-[4.25rem] shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-xl border border-white/20 bg-white/12 p-1.5 transition-colors hover-fine:border-white/45 hover-fine:bg-white/20 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={food.sprite}
                      alt={food.name}
                      draggable={false}
                      className="size-9 object-contain drop-shadow-sm transition-transform group-hover-fine:scale-110"
                    />
                    <span className="mt-0.5 rounded-full bg-black/55 px-1.5 text-[10px] font-semibold text-white">
                      {count > 0 ? `${count}x` : `${food.price}🎋`}
                    </span>
                  </button>
                );
              })}

              {/* Poção Medicinal arrastável até a boca */}
              <button
                type="button"
                disabled={isDisabledCare || pet.stats.health >= 96}
                onPointerDown={(e) =>
                  startItemDrag(e, {
                    kind: "medicine",
                    sprite: POU_TOOL_SPRITES.medicine,
                    label: "Poção Medicinal",
                  })
                }
                onPointerMove={(e) => {
                  if (dragStateRef.current?.pointerId === e.pointerId) {
                    updateDraggedItemPosition(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={endItemDrag}
                onPointerCancel={endItemDrag}
                title="Poção Medicinal — arraste até a boca quando estiver doente"
                className="group relative flex h-16 w-[4.25rem] shrink-0 cursor-grab touch-none flex-col items-center justify-center rounded-xl border border-emerald-300/30 bg-emerald-500/20 p-1.5 transition-colors hover-fine:bg-emerald-500/30 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-35"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={POU_TOOL_SPRITES.medicine}
                  alt="Poção Medicinal"
                  draggable={false}
                  className="size-9 object-contain drop-shadow-sm transition-transform group-hover-fine:scale-110"
                />
                <span className="mt-0.5 rounded-full bg-black/55 px-1.5 text-[10px] font-semibold text-emerald-200">
                  {pet.coins >= MEDICINE_COST ? `${MEDICINE_COST}🎋` : "Grátis"}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="pressable ml-auto flex h-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3 text-[11px] font-semibold text-white/90 hover-fine:bg-white/20"
              >
                <span>+ Loja</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-0.5">
              {/* Esponja de Sabão */}
              <button
                type="button"
                disabled={isDisabledCare}
                onPointerDown={(e) =>
                  startItemDrag(e, {
                    kind: "sponge",
                    sprite: POU_TOOL_SPRITES.sponge,
                    label: "Esponja de Sabão",
                  })
                }
                onPointerMove={(e) => {
                  if (dragStateRef.current?.pointerId === e.pointerId) {
                    updateDraggedItemPosition(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={endItemDrag}
                onPointerCancel={endItemDrag}
                className="group flex h-16 flex-1 cursor-grab touch-none items-center justify-center gap-2 rounded-xl border border-pink-300/35 bg-pink-500/20 px-3 transition-colors hover-fine:bg-pink-500/30 active:cursor-grabbing disabled:opacity-40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={POU_TOOL_SPRITES.sponge}
                  alt="Esponja"
                  draggable={false}
                  className="size-10 shrink-0 object-contain drop-shadow-sm"
                />
                <div className="text-left">
                  <span className="block text-xs font-semibold">Esponja</span>
                  <span className="block text-[10px] text-white/80">Arraste p/ ensaboar</span>
                </div>
              </button>

              {/* Chuveirinho */}
              <button
                type="button"
                disabled={isDisabledCare}
                onPointerDown={(e) =>
                  startItemDrag(e, {
                    kind: "shower",
                    sprite: POU_TOOL_SPRITES.shower,
                    label: "Chuveirinho",
                  })
                }
                onPointerMove={(e) => {
                  if (dragStateRef.current?.pointerId === e.pointerId) {
                    updateDraggedItemPosition(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={endItemDrag}
                onPointerCancel={endItemDrag}
                className="group flex h-16 flex-1 cursor-grab touch-none items-center justify-center gap-2 rounded-xl border border-sky-300/35 bg-sky-500/20 px-3 transition-colors hover-fine:bg-sky-500/30 active:cursor-grabbing disabled:opacity-40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={POU_TOOL_SPRITES.shower}
                  alt="Chuveirinho"
                  draggable={false}
                  className="size-10 shrink-0 object-contain drop-shadow-sm"
                />
                <div className="text-left">
                  <span className="block text-xs font-semibold">Chuveirinho</span>
                  <span className="block text-[10px] text-white/80">Arraste p/ enxaguar</span>
                </div>
              </button>

              {/* Bola Física no Quarto */}
              <button
                type="button"
                disabled={isDisabledCare}
                onClick={() => setBallActive((v) => !v)}
                className={`pressable flex h-16 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 transition-colors disabled:opacity-40 ${
                  ballActive
                    ? "border-amber-300 bg-amber-400/90 text-slate-950"
                    : "border-amber-300/35 bg-amber-500/20 text-white hover-fine:bg-amber-500/30"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={POU_TOOL_SPRITES.ball}
                  alt="Bola"
                  draggable={false}
                  className="size-10 shrink-0 object-contain drop-shadow-sm"
                />
                <div className="text-left">
                  <span className="block text-xs font-semibold">
                    {ballActive ? "Guardar Bola" : "Jogar Bola"}
                  </span>
                  <span
                    className={`block text-[10px] ${
                      ballActive ? "text-slate-900/80" : "text-white/80"
                    }`}
                  >
                    {ballActive ? "Bola ativa no palco!" : "Arremesse no palco"}
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Partículas flutuantes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {particles.map((p) => (
          <span
            key={p.id}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className="pet-particle-float absolute text-2xl drop-shadow-sm select-none"
          >
            {p.emoji}
          </span>
        ))}
      </div>

      {/* Item 3D flutuante que segue o ponteiro 1:1 durante o arraste (fixed na viewport) */}
      <div
        ref={dragFloatRef}
        aria-hidden="true"
        style={{ opacity: 0, transform: "translate3d(-200px, -200px, 0)" }}
        className="pointer-events-none fixed top-0 left-0 z-[120] size-[68px] transition-opacity duration-75 will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={dragImgRef}
          src={POU_TOOL_SPRITES.ball}
          alt=""
          draggable={false}
          className="size-full object-contain drop-shadow-xl"
        />
      </div>
    </div>
  );
}
