"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeft, Gamepad2, Trophy, X } from "lucide-react";
import type { MiniGameId } from "@/lib/pet";
import { playPetSound } from "@/lib/pet-sound";
import { Button } from "@/components/ui/button";

type RewardPayload = {
  coins: number;
  xp: number;
  happiness: number;
  energyCost: number;
  summary: string;
};

type Props = {
  open: boolean;
  pandaName: string;
  energy: number;
  soundEnabled: boolean;
  onClose: () => void;
  onCompleteGame: (reward: RewardPayload) => void;
};

const GAMES: readonly {
  id: MiniGameId;
  name: string;
  emoji: string;
  tagline: string;
  energyCost: number;
}[] = [
  {
    id: "bamboo_catch",
    name: "Chuva de Bambu",
    emoji: "🎋",
    tagline: "Mova a cestinha por 20s para pegar bambus fresquinhos e desviar das pedras!",
    energyCost: 10,
  },
  {
    id: "memory_match",
    name: "Memória do Santuário",
    emoji: "🃏",
    tagline: "Encontre os 6 pares favoritos do panda com o menor número de jogadas.",
    energyCost: 8,
  },
  {
    id: "jokenpo",
    name: "Jokenpô com o Panda",
    emoji: "✌️",
    tagline: "Melhor de 3 rápido contra o seu panda! Rápido e divertido.",
    energyCost: 6,
  },
];

export function PetMiniGamesModal({
  open,
  pandaName,
  energy,
  soundEnabled,
  onClose,
  onCompleteGame,
}: Props) {
  const [selected, setSelected] = useState<MiniGameId | null>(null);
  const [lastResult, setLastResult] = useState<RewardPayload | null>(null);

  function handleClose() {
    setSelected(null);
    setLastResult(null);
    onClose();
  }

  function finishGame(reward: RewardPayload) {
    playPetSound("win", soundEnabled);
    setLastResult(reward);
    setSelected(null);
    onCompleteGame(reward);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && handleClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup className="base-dialog-popup quick-add-popup flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                {selected ? (
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Voltar aos jogos"
                    className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-soil/25 bg-surface text-ink"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                    <Gamepad2 className="size-4" aria-hidden="true" />
                  </span>
                )}
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    {selected
                      ? GAMES.find((g) => g.id === selected)?.name
                      : `Brincar com ${pandaName}`}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Energia disponível: {Math.round(energy)}%
                  </Dialog.Description>
                </div>
              </div>

              <Dialog.Close
                aria-label="Fechar mini-games"
                className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Dialog.Close>
            </div>

            <div className="custom-scrollbar flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
              {!selected && (
                <div className="space-y-3">
                  {lastResult && (
                    <div className="celebrate-banner flex items-center gap-3 rounded-xl border border-sceptre/35 bg-cerulean/55 p-3.5 text-xs text-ink">
                      <Trophy className="size-5 shrink-0 text-sceptre" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">{lastResult.summary}</p>
                        <p className="mt-0.5 text-soil">
                          Recompensa: <strong>+{lastResult.coins} 🎋</strong> •{" "}
                          <strong>+{lastResult.xp} XP</strong> •{" "}
                          <strong>+{lastResult.happiness}% Humor</strong>
                        </p>
                      </div>
                    </div>
                  )}

                  {GAMES.map((game) => {
                    const tired = energy < game.energyCost;
                    return (
                      <div
                        key={game.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-soil/20 bg-surface p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3">
                          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-cerulean/70 text-2xl">
                            {game.emoji}
                          </span>
                          <div>
                            <h3 className="text-sm font-semibold text-ink">{game.name}</h3>
                            <p className="mt-0.5 text-xs leading-relaxed text-soil">
                              {game.tagline}
                            </p>
                            <span className="mt-1.5 inline-block text-[11px] font-medium text-sceptre">
                              Custo: -{game.energyCost}% Energia
                            </span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          disabled={tired}
                          onClick={() => {
                            setLastResult(null);
                            setSelected(game.id);
                          }}
                          className="shrink-0 self-end sm:self-center"
                        >
                          {tired ? "Sem energia" : "Jogar"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}

              {selected === "bamboo_catch" && (
                <BambooCatchGame
                  soundEnabled={soundEnabled}
                  onFinish={(score) => {
                    const coins = Math.max(6, Math.min(38, Math.round(score * 1.6)));
                    const xp = Math.max(10, Math.round(score * 1.8));
                    finishGame({
                      coins,
                      xp,
                      happiness: 18,
                      energyCost: 10,
                      summary: `Você colheu ${score} pontos na Chuva de Bambu!`,
                    });
                  }}
                />
              )}

              {selected === "memory_match" && (
                <MemoryMatchGame
                  soundEnabled={soundEnabled}
                  onFinish={(moves) => {
                    const efficiencyBonus = Math.max(0, 18 - moves);
                    const coins = 14 + efficiencyBonus;
                    const xp = 18 + efficiencyBonus;
                    finishGame({
                      coins,
                      xp,
                      happiness: 16,
                      energyCost: 8,
                      summary: `Pares completos em ${moves} jogadas!`,
                    });
                  }}
                />
              )}

              {selected === "jokenpo" && (
                <JokenpoGame
                  pandaName={pandaName}
                  soundEnabled={soundEnabled}
                  onFinish={(playerWins, pandaWins) => {
                    const won = playerWins > pandaWins;
                    finishGame({
                      coins: won ? 18 : 9,
                      xp: won ? 20 : 12,
                      happiness: 15,
                      energyCost: 6,
                      summary: won
                        ? `Vitória por ${playerWins} a ${pandaWins} no Jokenpô!`
                        : `${pandaName} venceu por ${pandaWins} a ${playerWins} e ficou todo prosa!`,
                    });
                  }}
                />
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ============================================================================
   MINI-GAME 1: Chuva de Bambu (Canvas 20s, mouse / toque / teclado)
   ============================================================================ */
type FallingItem = {
  x: number;
  y: number;
  vy: number;
  kind: "bamboo" | "gold" | "rock";
};

function BambooCatchGame({
  soundEnabled,
  onFinish,
}: {
  soundEnabled: boolean;
  onFinish: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const basketXRef = useRef(0.5); // 0..1
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const [score, setScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(20);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let spawnTimer = 0;
    let elapsed = 0;
    let currentScore = 0;
    let finished = false;
    const items: FallingItem[] = [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") {
        basketXRef.current = Math.max(0.1, basketXRef.current - 0.08);
      } else if (e.key === "ArrowRight" || e.key === "d") {
        basketXRef.current = Math.min(0.9, basketXRef.current + 0.08);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      spawnTimer += dt;

      const remaining = Math.max(0, Math.ceil(20 - elapsed));
      setSecondsLeft(remaining);

      if (elapsed >= 20 && !finished) {
        finished = true;
        onFinishRef.current(currentScore);
        return;
      }

      if (spawnTimer >= 0.48) {
        spawnTimer = 0;
        const roll = Math.random();
        const kind: FallingItem["kind"] =
          roll < 0.16 ? "gold" : roll < 0.36 ? "rock" : "bamboo";
        items.push({
          x: 0.1 + Math.random() * 0.8,
          y: -0.06,
          vy: 0.36 + Math.random() * 0.22 + elapsed * 0.008,
          kind,
        });
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bx = basketXRef.current * w;
      const by = h - 34;

      // Atualiza e desenha itens
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "26px sans-serif";

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]!;
        it.y += it.vy * dt;
        const ix = it.x * w;
        const iy = it.y * h;

        if (Math.abs(ix - bx) < 38 && Math.abs(iy - by) < 26) {
          items.splice(i, 1);
          if (it.kind === "bamboo") {
            currentScore += 1;
            playPetSound("coin", soundEnabled);
          } else if (it.kind === "gold") {
            currentScore += 3;
            playPetSound("coin", soundEnabled);
          } else {
            currentScore = Math.max(0, currentScore - 2);
            playPetSound("miss", soundEnabled);
          }
          setScore(currentScore);
          continue;
        }

        if (it.y > 1.08) {
          items.splice(i, 1);
          continue;
        }

        const glyph = it.kind === "gold" ? "✨" : it.kind === "rock" ? "🪨" : "🎋";
        ctx.fillText(glyph, ix, iy);
      }

      // Desenha panda/cestinha na base
      ctx.fillStyle = "rgba(15, 118, 110, 0.22)";
      ctx.beginPath();
      ctx.roundRect(bx - 36, by - 16, 72, 32, 16);
      ctx.fill();
      ctx.font = "30px sans-serif";
      ctx.fillText("🐼", bx, by);

      animId = window.requestAnimationFrame(loop);
    };

    animId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [soundEnabled]);

  function updatePointer(clientX: number) {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    basketXRef.current = Math.max(0.08, Math.min(0.92, ratio));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-soil/20 bg-surface px-3.5 py-2 text-xs font-medium text-ink">
        <span>
          Pontos: <strong className="text-sceptre">{score}</strong>
        </span>
        <span>🎋 +1 • ✨ +3 • 🪨 -2</span>
        <span>
          Tempo: <strong>{secondsLeft}s</strong>
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={480}
        height={300}
        onPointerMove={(e) => updatePointer(e.clientX)}
        onPointerDown={(e) => updatePointer(e.clientX)}
        className="h-64 w-full touch-none rounded-2xl border border-soil/25 bg-gradient-to-b from-emerald-100/70 to-teal-50/80 dark:from-emerald-950/70 dark:to-slate-900"
      />
      <p className="text-center text-xs text-soil">
        Deslize o dedo/mouse sobre a área (ou use as setas ◀ ▶) para guiar o panda.
      </p>
    </div>
  );
}

/* ============================================================================
   MINI-GAME 2: Memória do Santuário (6 pares = 12 cartas)
   ============================================================================ */
const MEMORY_SYMBOLS = ["🎋", "🍙", "🌸", "🍵", "🐾", "🌙"] as const;

type MemoryCard = {
  id: number;
  symbol: string;
  matched: boolean;
};

function createShuffledDeck(): MemoryCard[] {
  const doubled = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = doubled[i]!;
    doubled[i] = doubled[j]!;
    doubled[j] = tmp;
  }
  return doubled.map((symbol, idx) => ({ id: idx, symbol, matched: false }));
}

function MemoryMatchGame({
  soundEnabled,
  onFinish,
}: {
  soundEnabled: boolean;
  onFinish: (moves: number) => void;
}) {
  const [cards, setCards] = useState<MemoryCard[]>(() => createShuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  function flipCard(index: number) {
    if (locked) return;
    if (flipped.includes(index) || cards[index]?.matched) return;

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstIdx, secondIdx] = nextFlipped as [number, number];
      const first = cards[firstIdx]!;
      const second = cards[secondIdx]!;

      if (first.symbol === second.symbol) {
        playPetSound("coin", soundEnabled);
        const updated = cards.map((c, idx) =>
          idx === firstIdx || idx === secondIdx ? { ...c, matched: true } : c,
        );
        setCards(updated);
        setFlipped([]);
        if (updated.every((c) => c.matched)) {
          window.setTimeout(() => onFinish(nextMoves), 420);
        }
      } else {
        setLocked(true);
        playPetSound("miss", soundEnabled);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 650);
      }
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-soil/20 bg-surface px-3.5 py-2 text-xs font-medium text-ink">
        <span>Encontre os 6 pares do santuário</span>
        <span>
          Jogadas: <strong className="text-sceptre">{moves}</strong>
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {cards.map((card, idx) => {
          const revealed = card.matched || flipped.includes(idx);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              aria-label={revealed ? `Carta ${card.symbol}` : `Virar carta ${idx + 1}`}
              className={`pressable flex h-20 cursor-pointer items-center justify-center rounded-xl border text-2xl font-semibold transition-colors duration-150 ${
                card.matched
                  ? "border-sceptre/40 bg-cerulean/70"
                  : revealed
                    ? "border-sceptre bg-surface"
                    : "border-soil/25 bg-surface hover-fine:border-sceptre/50"
              }`}
            >
              {revealed ? card.symbol : "🐾"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
   MINI-GAME 3: Jokenpô com o Panda (Melhor de 3)
   ============================================================================ */
const HANDS = [
  { id: "pedra", label: "Pedra", emoji: "✊", beats: "tesoura" },
  { id: "papel", label: "Papel", emoji: "✋", beats: "pedra" },
  { id: "tesoura", label: "Tesoura", emoji: "✌️", beats: "papel" },
] as const;

type HandId = (typeof HANDS)[number]["id"];

function pickRandomHand() {
  return HANDS[Math.floor(Math.random() * HANDS.length)]!;
}

function JokenpoGame({
  pandaName,
  soundEnabled,
  onFinish,
}: {
  pandaName: string;
  soundEnabled: boolean;
  onFinish: (playerWins: number, pandaWins: number) => void;
}) {
  const [playerWins, setPlayerWins] = useState(0);
  const [pandaWins, setPandaWins] = useState(0);
  const [roundMsg, setRoundMsg] = useState(`Escolha sua jogada contra ${pandaName}!`);
  const [lastPair, setLastPair] = useState<{ you: string; panda: string } | null>(null);

  function playHand(choice: HandId) {
    if (playerWins >= 2 || pandaWins >= 2) return;
    const youHand = HANDS.find((h) => h.id === choice)!;
    const pandaHand = pickRandomHand();
    setLastPair({ you: youHand.emoji, panda: pandaHand.emoji });

    if (youHand.id === pandaHand.id) {
      playPetSound("cuddle", soundEnabled);
      setRoundMsg(`Empate! Ambos jogaram ${youHand.label}. Jogue de novo!`);
      return;
    }

    if (youHand.beats === pandaHand.id) {
      const nextYou = playerWins + 1;
      setPlayerWins(nextYou);
      playPetSound("coin", soundEnabled);
      setRoundMsg(`Ponto seu! ${youHand.label} vence ${pandaHand.label}.`);
      if (nextYou >= 2) {
        window.setTimeout(() => onFinish(nextYou, pandaWins), 550);
      }
    } else {
      const nextPanda = pandaWins + 1;
      setPandaWins(nextPanda);
      playPetSound("miss", soundEnabled);
      setRoundMsg(`Ponto de ${pandaName}! ${pandaHand.label} vence ${youHand.label}.`);
      if (nextPanda >= 2) {
        window.setTimeout(() => onFinish(playerWins, nextPanda), 550);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-soil/20 bg-surface px-4 py-2.5 text-xs font-medium text-ink">
        <span>
          Você: <strong className="text-sceptre">{playerWins}</strong>
        </span>
        <span>Melhor de 3</span>
        <span>
          {pandaName}: <strong className="text-accent">{pandaWins}</strong>
        </span>
      </div>

      <div className="flex flex-col items-center justify-center rounded-2xl border border-soil/20 bg-surface p-5 text-center">
        {lastPair ? (
          <div className="mb-2 flex items-center gap-5 text-4xl">
            <span title="Você">{lastPair.you}</span>
            <span className="text-sm font-semibold text-soil">vs</span>
            <span title={pandaName}>{lastPair.panda}</span>
          </div>
        ) : (
          <div className="mb-2 text-4xl">🐼</div>
        )}
        <p className="text-xs font-medium text-ink sm:text-sm">{roundMsg}</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {HANDS.map((hand) => (
          <button
            key={hand.id}
            type="button"
            onClick={() => playHand(hand.id)}
            className="pressable flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-soil/25 bg-surface py-3.5 text-ink transition-colors hover-fine:border-sceptre hover-fine:bg-cerulean/40"
          >
            <span className="text-2xl">{hand.emoji}</span>
            <span className="text-xs font-medium">{hand.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
