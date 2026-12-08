"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  Bath,
  CalendarCheck2,
  Check,
  Gamepad2,
  Hand,
  Heart,
  HeartPulse,
  Moon,
  Pencil,
  Sparkles,
  Store,
  Sun,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { fireConfetti } from "@/lib/confetti";
import {
  FOODS,
  MEDICINE_COST,
  STAGE_INFO,
  TASK_REWARD_COINS,
  TASK_REWARD_XP,
  type AccessoryId,
  type FoodId,
  type SceneId,
} from "@/lib/pet";
import {
  adoptNewPet,
  applyMiniGameReward,
  bathPet,
  bounceBallOnPet,
  buyFood,
  buyOrEquipAccessory,
  buyOrSelectScene,
  cuddlePet,
  deriveMood,
  feedPet,
  getPetStage,
  healPet,
  rescuePet,
  scrubRinseStep,
  toggleSleepPet,
  xpForNextLevel,
} from "@/lib/pet-engine";
import { playPetSound } from "@/lib/pet-sound";
import { usePet } from "@/lib/pet-store";
import { HamsterLoader } from "@/components/ui/hamster-loader";
import { PandaStage, type StageParticle } from "./panda-stage";
import { PetMiniGamesModal } from "./pet-minigames-modal";
import { PetShopModal } from "./pet-shop-modal";

function createParticleBatch(
  startId: number,
  emojis: string[],
  count: number,
): StageParticle[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: startId + idx,
    emoji: emojis[idx % emojis.length] ?? "✨",
    x: 34 + Math.random() * 32,
    y: 38 + Math.random() * 20,
  }));
}

export function PetScreen() {
  const { user } = useAuth();
  const { pet, loading, commit } = usePet(user?.uid);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [shopOpen, setShopOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [particles, setParticles] = useState<StageParticle[]>([]);

  const particleIdRef = useRef(1);

  if (loading || !pet) {
    return (
      <div className="flex min-h-[70dvh] items-center justify-center p-6">
        <HamsterLoader size="md" label="Abrindo o santuário do seu panda…" />
      </div>
    );
  }

  const currentPet = pet;
  const stage = getPetStage(currentPet.level);
  const { mood, label: moodLabel, speech } = deriveMood(currentPet);
  const nextLevelXp = xpForNextLevel(currentPet.level);
  const xpPct = Math.min(100, Math.round((currentPet.xp / nextLevelXp) * 100));

  function spawnParticles(emojis: string[], count = 5) {
    const created = createParticleBatch(particleIdRef.current, emojis, count);
    particleIdRef.current += count;
    setParticles((prev) => [...prev.slice(-12), ...created]);
    window.setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1250);
  }

  function celebrateIfLeveledUp(leveledUp: boolean | undefined, newLevel: number) {
    if (!leveledUp) return;
    playPetSound("levelup", currentPet.soundEnabled);
    fireConfetti({ grand: true });
    toast.success(`🎉 ${currentPet.name} alcançou o nível ${newLevel}! (+25 moedas de bambu)`);
  }

  function handleCuddle() {
    const res = cuddlePet(currentPet);
    if (!res.ok) {
      if (res.message) toast(res.message);
      return;
    }
    commit(res.state);
    playPetSound("cuddle", currentPet.soundEnabled);
    spawnParticles(["❤️", "✨", "🐾"], 4);
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
  }

  function handleFeed(foodId: FoodId): boolean {
    const res = feedPet(currentPet, foodId);
    if (!res.ok) {
      if (res.message) toast.error(res.message);
      return false;
    }
    commit(res.state);
    playPetSound("eat", currentPet.soundEnabled);
    const foodEmoji = FOODS.find((f) => f.id === foodId)?.emoji ?? "🎋";
    spawnParticles([foodEmoji, "😋", "✨"], 5);
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
    return true;
  }

  function handleQuickFeed() {
    const stocked = FOODS.find((f) => (currentPet.inventory[f.id] ?? 0) > 0);
    handleFeed(stocked ? stocked.id : "bamboo_shoot");
  }

  function handleBath() {
    const res = bathPet(currentPet);
    if (!res.ok) {
      if (res.message) toast(res.message);
      return;
    }
    commit(res.state);
    playPetSound("bath", currentPet.soundEnabled);
    spawnParticles(["🫧", "✨", "💧"], 6);
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
  }

  function handleScrubRinse(hygieneGain: number, finishBonus = false) {
    const res = scrubRinseStep(currentPet, hygieneGain, finishBonus);
    if (!res.ok) return;
    commit(res.state);
    if (finishBonus) {
      spawnParticles(["✨", "🫧", "💎"], 5);
    }
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
  }

  function handleBallBounce() {
    const res = bounceBallOnPet(currentPet);
    if (!res.ok) return;
    commit(res.state);
    spawnParticles(["⚽", "✨", "❤️"], 3);
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
  }

  function handleToggleSleep() {
    const res = toggleSleepPet(currentPet);
    if (!res.ok) {
      if (res.message) toast(res.message);
      return;
    }
    commit(res.state);
    playPetSound("sleep", currentPet.soundEnabled);
    spawnParticles(res.state.isSleeping ? ["🌙", "💤"] : ["☀️", "✨"], 3);
  }

  function handleHeal(): boolean {
    const res = healPet(currentPet);
    if (!res.ok) {
      if (res.message) toast(res.message);
      return false;
    }
    commit(res.state);
    playPetSound("eat", currentPet.soundEnabled);
    spawnParticles(["💚", "🍵", "✨"], 5);
    if (res.message) toast.success(res.message);
    celebrateIfLeveledUp(res.leveledUp, res.state.level);
    return true;
  }

  function handleBuyFood(foodId: FoodId) {
    const res = buyFood(currentPet, foodId);
    if (!res.ok) {
      if (res.message) toast.error(res.message);
      return;
    }
    commit(res.state);
    playPetSound("coin", currentPet.soundEnabled);
    if (res.message) toast.success(res.message);
  }

  function handleAccessory(accessoryId: AccessoryId) {
    const res = buyOrEquipAccessory(currentPet, accessoryId);
    if (!res.ok) {
      if (res.message) toast.error(res.message);
      return;
    }
    commit(res.state);
    playPetSound("coin", currentPet.soundEnabled);
    spawnParticles(["✨", "🎀"], 4);
    if (res.message) toast.success(res.message);
  }

  function handleScene(sceneId: SceneId) {
    const res = buyOrSelectScene(currentPet, sceneId);
    if (!res.ok) {
      if (res.message) toast.error(res.message);
      return;
    }
    commit(res.state);
    playPetSound("coin", currentPet.soundEnabled);
    if (res.message) toast.success(res.message);
  }

  function handleRescue() {
    const res = rescuePet(currentPet);
    if (!res.ok) {
      if (res.message) toast.error(res.message);
      return;
    }
    commit(res.state);
    playPetSound("levelup", currentPet.soundEnabled);
    fireConfetti({ grand: true });
    if (res.message) toast.success(res.message);
  }

  function handleAdoptNew() {
    const fresh = adoptNewPet(currentPet.name, currentPet.soundEnabled);
    commit(fresh);
    playPetSound("cuddle", currentPet.soundEnabled);
    toast.success(`Um novo filhote chamado ${fresh.name} chegou ao santuário!`);
  }

  function saveName() {
    const cleaned = draftName.trim().slice(0, 22);
    setEditingName(false);
    if (!cleaned || cleaned === currentPet.name) return;
    commit({ ...currentPet, name: cleaned, lastUpdatedAt: Date.now() });
    toast.success(`Seu panda agora se chama ${cleaned}!`);
  }

  function toggleSound() {
    const next = !currentPet.soundEnabled;
    commit({ ...currentPet, soundEnabled: next });
    if (next) playPetSound("cuddle", true);
  }

  const isDisabledCare = currentPet.status === "away" || currentPet.isSleeping;

  const statItems = [
    {
      label: "Saúde",
      value: currentPet.stats.health,
      icon: HeartPulse,
      critical: 38,
      warn: 60,
    },
    {
      label: "Saciedade",
      value: currentPet.stats.hunger,
      icon: UtensilsCrossed,
      critical: 28,
      warn: 50,
    },
    {
      label: "Felicidade",
      value: currentPet.stats.happiness,
      icon: Heart,
      critical: 28,
      warn: 50,
    },
    {
      label: "Energia",
      value: currentPet.stats.energy,
      icon: Zap,
      critical: 25,
      warn: 45,
    },
    {
      label: "Higiene",
      value: currentPet.stats.hygiene,
      icon: Bath,
      critical: 28,
      warn: 50,
    },
  ] as const;

  return (
    <div className="view-enter mx-auto max-w-7xl space-y-5 px-3 py-5 sm:px-8 sm:py-7 2xl:max-w-[96rem]">
      {/* Cabeçalho do Santuário */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-soil/20 bg-surface/85 p-4 shadow-2xs backdrop-blur-sm sm:flex-row sm:items-center sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-soil/20 bg-cerulean p-1 shadow-2xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/pet/panda/happy.webp"
              alt=""
              className="size-full object-contain"
            />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveName();
                  }}
                  className="inline-flex items-center gap-1.5"
                >
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={saveName}
                    maxLength={22}
                    autoFocus
                    aria-label="Nome do panda"
                    className="h-8 w-40 rounded-lg border border-sceptre bg-surface px-2.5 font-serif text-lg text-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Salvar nome"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg bg-sceptre text-on-sceptre"
                  >
                    <Check className="size-4" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(currentPet.name);
                    setEditingName(true);
                  }}
                  title="Renomear panda"
                  className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg pr-1.5 text-left"
                >
                  <h1 className="font-serif text-2xl leading-tight text-ink">
                    {currentPet.name}
                  </h1>
                  <Pencil
                    className="size-3.5 text-soil/70 transition-colors group-hover-fine:text-sceptre"
                    aria-hidden="true"
                  />
                </button>
              )}

              <span className="inline-flex items-center gap-1 rounded-full bg-sceptre px-2.5 py-0.5 text-xs font-semibold text-on-sceptre">
                Nv. {currentPet.level}
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2.5">
              <div
                role="progressbar"
                aria-label="Experiência do nível"
                aria-valuenow={currentPet.xp}
                aria-valuemin={0}
                aria-valuemax={nextLevelXp}
                className="h-2 w-36 overflow-hidden rounded-full bg-soil/15 sm:w-44"
              >
                <div
                  style={{ width: `${xpPct}%` }}
                  className="h-full rounded-full bg-sceptre transition-[width] duration-300"
                />
              </div>
              <span className="text-[11px] font-medium tabular-nums text-soil">
                {currentPet.xp}/{nextLevelXp} XP • {STAGE_INFO[stage].subtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Moedas + Botões de Loja, Mini-games e Som */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            title="Moedas de bambu"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-soil/25 bg-surface px-3 text-xs font-semibold tabular-nums text-ink"
          >
            <span aria-hidden="true">🎋</span>
            <span>{currentPet.coins}</span>
          </div>

          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="pressable inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-soil/25 bg-surface px-3 text-xs font-medium text-ink transition-colors hover-fine:border-sceptre/50 hover-fine:bg-cerulean/35"
          >
            <Store className="size-4 text-sceptre" aria-hidden="true" />
            <span>Empório</span>
          </button>

          <button
            type="button"
            disabled={isDisabledCare}
            onClick={() => setGamesOpen(true)}
            className="pressable inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sceptre px-3 text-xs font-medium text-on-sceptre shadow-2xs transition-[filter,transform] hover-fine:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Gamepad2 className="size-4" aria-hidden="true" />
            <span>Mini-games</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={currentPet.soundEnabled ? "Desativar sons" : "Ativar sons"}
            title={currentPet.soundEnabled ? "Sons ativados" : "Sons silenciados"}
            className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-soil/25 bg-surface text-ink/80 transition-colors hover-fine:text-ink"
          >
            {currentPet.soundEnabled ? (
              <Volume2 className="size-4" aria-hidden="true" />
            ) : (
              <VolumeX className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </section>

      {/* Grade Principal: Palco Interativo Estilo Pou + Painel de Status */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.34fr_0.86fr]">
        {/* Coluna Esquerda: Palco 3D com Comidas, Esponja, Chuveirinho e Bola Arrastáveis */}
        <div className="space-y-3">
          <PandaStage
            pet={currentPet}
            mood={mood}
            moodLabel={moodLabel}
            speech={speech}
            stage={stage}
            particles={particles}
            onCuddle={handleCuddle}
            onFeed={handleFeed}
            onHeal={handleHeal}
            onScrubRinse={handleScrubRinse}
            onBallBounce={handleBallBounce}
            onToggleSleep={handleToggleSleep}
            onOpenShop={() => setShopOpen(true)}
            onRescue={handleRescue}
            onAdoptNew={handleAdoptNew}
          />

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-soil/20 bg-surface/85 px-4 py-3 text-xs text-soil shadow-2xs">
            <Hand className="size-4 shrink-0 text-sceptre" aria-hidden="true" />
            <span>
              <strong className="text-ink">Interações diretas estilo Pou:</strong> passe o mouse
              para ele acompanhar com o olhar, esfregue o pelo para fazer carinho, arraste comidas
              até a boca dele abrir, ou mude para <strong>Banho &amp; Bola</strong> para ensaboar,
              enxaguar com o chuveirinho e arremessar a bola!
            </span>
          </div>
        </div>

        {/* Coluna Direita: Status Vitais + Atalhos Rápidos + Conexão com Calendário */}
        <div className="flex flex-col gap-4">
          {/* Status Vitais */}
          <section className="rounded-2xl border border-soil/20 bg-surface/85 p-4 shadow-2xs sm:p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="font-serif text-lg text-ink">Status vitais</h2>
              <span className="text-[11px] text-soil">Modo Tamagotchi clássico</span>
            </div>

            <div className="space-y-3">
              {statItems.map((st) => {
                const Icon = st.icon;
                const pct = Math.round(st.value);
                const barColor =
                  pct < st.critical
                    ? "bg-danger"
                    : pct < st.warn
                      ? "bg-accent"
                      : "bg-sceptre";
                return (
                  <div key={st.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                        <Icon className="size-3.5 text-sceptre" aria-hidden="true" />
                        <span>{st.label}</span>
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          pct < st.critical ? "text-danger" : "text-soil"
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={st.label}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-soil/15"
                    >
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-[width,background-color] duration-300 ${barColor}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Atalhos Rápidos */}
          <section className="rounded-2xl border border-soil/20 bg-surface/85 p-4 shadow-2xs sm:p-5">
            <h2 className="mb-3 font-serif text-lg text-ink">Atalhos rápidos</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <CareActionButton
                icon={UtensilsCrossed}
                label="Alimentar"
                sublabel="1 clique rápido"
                disabled={isDisabledCare}
                onClick={handleQuickFeed}
              />
              <CareActionButton
                icon={Heart}
                label="Carinho"
                sublabel="+Humor e XP"
                disabled={isDisabledCare}
                onClick={handleCuddle}
              />
              <CareActionButton
                icon={Gamepad2}
                label="Arcade"
                sublabel="3 mini-games"
                disabled={isDisabledCare}
                onClick={() => setGamesOpen(true)}
              />
              <CareActionButton
                icon={Bath}
                label="Banho rápido"
                sublabel="100% Higiene"
                disabled={isDisabledCare}
                onClick={handleBath}
              />
              <CareActionButton
                icon={currentPet.isSleeping ? Sun : Moon}
                label={currentPet.isSleeping ? "Acordar" : "Dormir"}
                sublabel={currentPet.isSleeping ? "Acender a luz" : "Apagar a luz"}
                disabled={currentPet.status === "away"}
                active={currentPet.isSleeping}
                onClick={handleToggleSleep}
              />
              <CareActionButton
                icon={Sparkles}
                label="Curar"
                sublabel={
                  currentPet.coins >= MEDICINE_COST
                    ? `Poção (${MEDICINE_COST} 🎋)`
                    : "Socorro grátis"
                }
                disabled={currentPet.status === "away" || currentPet.stats.health >= 96}
                onClick={() => {
                  handleHeal();
                }}
              />
            </div>
          </section>

          {/* Sinergia com o Calendário */}
          <section className="flex items-start gap-3 rounded-2xl border border-sceptre/25 bg-cerulean/40 p-4 text-xs text-ink">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sceptre text-on-sceptre">
              <CalendarCheck2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">Conectado às suas tarefas</p>
              <p className="mt-0.5 leading-relaxed text-soil">
                Cada atividade marcada como <strong>Feito</strong> no{" "}
                <Link href="/" className="font-semibold text-sceptre underline underline-offset-2">
                  calendário
                </Link>{" "}
                rende <strong>+{TASK_REWARD_COINS} 🎋</strong> e{" "}
                <strong>+{TASK_REWARD_XP} XP</strong> para {currentPet.name}.
                {currentPet.totalTasksRewarded > 0 && (
                  <>
                    {" "}
                    Vocês já completaram{" "}
                    <strong>
                      {currentPet.totalTasksRewarded}{" "}
                      {currentPet.totalTasksRewarded === 1 ? "tarefa juntos" : "tarefas juntos"}
                    </strong>
                    !
                  </>
                )}
              </p>
            </div>
          </section>
        </div>
      </div>

      <PetShopModal
        open={shopOpen}
        pet={currentPet}
        onClose={() => setShopOpen(false)}
        onBuyFood={handleBuyFood}
        onFeedFood={(id) => {
          handleFeed(id);
        }}
        onAccessoryAction={handleAccessory}
        onSceneAction={handleScene}
      />

      <PetMiniGamesModal
        open={gamesOpen}
        pandaName={currentPet.name}
        energy={currentPet.stats.energy}
        soundEnabled={currentPet.soundEnabled}
        onClose={() => setGamesOpen(false)}
        onCompleteGame={(reward) => {
          const res = applyMiniGameReward(currentPet, reward);
          if (res.ok) {
            commit(res.state);
            spawnParticles(["🏆", "🎋", "✨"], 5);
            celebrateIfLeveledUp(res.leveledUp, res.state.level);
          }
        }}
      />
    </div>
  );
}

function CareActionButton({
  icon: Icon,
  label,
  sublabel,
  disabled,
  active,
  onClick,
}: {
  icon: typeof Heart;
  label: string;
  sublabel: string;
  disabled?: boolean;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`pressable flex cursor-pointer flex-col items-start rounded-xl border p-3 text-left transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? "border-sceptre bg-sceptre text-on-sceptre shadow-xs"
          : "border-soil/20 bg-surface text-ink hover-fine:border-sceptre/50 hover-fine:bg-cerulean/35"
      }`}
    >
      <Icon
        className={`size-4 ${active ? "text-on-sceptre" : "text-sceptre"}`}
        aria-hidden="true"
      />
      <span className="mt-2 text-xs font-semibold">{label}</span>
      <span
        className={`mt-0.5 text-[10px] ${active ? "text-on-sceptre/85" : "text-soil"}`}
      >
        {sublabel}
      </span>
    </button>
  );
}
