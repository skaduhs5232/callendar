import {
  ACCESSORY_MAP,
  FOOD_MAP,
  FOODS,
  isAccessoryId,
  isSceneId,
  MEDICINE_COST,
  RESCUE_COST,
  SCENE_MAP,
  TASK_REWARD_COINS,
  TASK_REWARD_XP,
  type AccessoryId,
  type FoodId,
  type PetMood,
  type PetStage,
  type PetState,
  type PetStats,
  type SceneId,
} from "./pet";

const MS_PER_HOUR = 3_600_000;
const MAX_OFFLINE_HOURS = 96; // até 4 dias simulados continuamente
const CUDDLE_XP_COOLDOWN_MS = 12_000;

export function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

export function xpForNextLevel(level: number): number {
  return 80 + Math.max(0, level - 1) * 35;
}

export function getPetStage(level: number): PetStage {
  if (level >= 15) return "mestre";
  if (level >= 8) return "adulto";
  if (level >= 4) return "jovem";
  return "filhote";
}

export function createEmptyInventory(): Record<FoodId, number> {
  return {
    bamboo_shoot: 0,
    onigiri: 0,
    matcha: 0,
    honey_cake: 0,
    golden_bamboo: 0,
  };
}

export function createInitialPetState(name = "Bambu", now = Date.now()): PetState {
  const cleanName = name.trim().slice(0, 22) || "Bambu";
  return {
    name: cleanName,
    level: 1,
    xp: 0,
    coins: 65,
    stats: {
      health: 100,
      hunger: 82,
      happiness: 86,
      energy: 90,
      hygiene: 88,
    },
    isSleeping: false,
    status: "active",
    awaySince: null,
    inventory: {
      ...createEmptyInventory(),
      bamboo_shoot: 4,
      onigiri: 1,
    },
    ownedAccessories: [],
    equippedAccessory: null,
    ownedScenes: ["bamboo_forest"],
    activeScene: "bamboo_forest",
    totalTasksRewarded: 0,
    soundEnabled: true,
    lastCuddleAt: 0,
    createdAt: now,
    lastUpdatedAt: now,
  };
}

export function normalizePetState(raw: unknown, fallbackNow = Date.now()): PetState {
  const base = createInitialPetState("Bambu", fallbackNow);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;

  const rawStats =
    obj.stats && typeof obj.stats === "object"
      ? (obj.stats as Record<string, unknown>)
      : {};

  const stats: PetStats = {
    health:
      typeof rawStats.health === "number" ? clampStat(rawStats.health) : base.stats.health,
    hunger:
      typeof rawStats.hunger === "number" ? clampStat(rawStats.hunger) : base.stats.hunger,
    happiness:
      typeof rawStats.happiness === "number"
        ? clampStat(rawStats.happiness)
        : base.stats.happiness,
    energy:
      typeof rawStats.energy === "number" ? clampStat(rawStats.energy) : base.stats.energy,
    hygiene:
      typeof rawStats.hygiene === "number"
        ? clampStat(rawStats.hygiene)
        : base.stats.hygiene,
  };

  const rawInv =
    obj.inventory && typeof obj.inventory === "object"
      ? (obj.inventory as Record<string, unknown>)
      : {};
  const inventory = createEmptyInventory();
  for (const food of FOODS) {
    const count = rawInv[food.id];
    inventory[food.id] =
      typeof count === "number" && Number.isFinite(count) && count > 0
        ? Math.floor(count)
        : 0;
  }

  const ownedAccessories = Array.isArray(obj.ownedAccessories)
    ? Array.from(new Set(obj.ownedAccessories.filter(isAccessoryId)))
    : [];

  const equippedAccessory =
    isAccessoryId(obj.equippedAccessory) && ownedAccessories.includes(obj.equippedAccessory)
      ? obj.equippedAccessory
      : null;

  const ownedScenesRaw = Array.isArray(obj.ownedScenes)
    ? obj.ownedScenes.filter(isSceneId)
    : [];
  const ownedScenes = Array.from(new Set<SceneId>(["bamboo_forest", ...ownedScenesRaw]));

  const activeScene =
    isSceneId(obj.activeScene) && ownedScenes.includes(obj.activeScene)
      ? obj.activeScene
      : "bamboo_forest";

  const status = obj.status === "away" || stats.health <= 0 ? "away" : "active";

  return {
    name:
      typeof obj.name === "string" && obj.name.trim().length > 0
        ? obj.name.trim().slice(0, 22)
        : base.name,
    level:
      typeof obj.level === "number" && Number.isFinite(obj.level) && obj.level >= 1
        ? Math.floor(obj.level)
        : 1,
    xp:
      typeof obj.xp === "number" && Number.isFinite(obj.xp) && obj.xp >= 0
        ? Math.floor(obj.xp)
        : 0,
    coins:
      typeof obj.coins === "number" && Number.isFinite(obj.coins) && obj.coins >= 0
        ? Math.floor(obj.coins)
        : base.coins,
    stats: status === "away" ? { ...stats, health: 0 } : stats,
    isSleeping: status === "away" ? false : Boolean(obj.isSleeping),
    status,
    awaySince:
      status === "away"
        ? typeof obj.awaySince === "number" && Number.isFinite(obj.awaySince)
          ? obj.awaySince
          : fallbackNow
        : null,
    inventory,
    ownedAccessories,
    equippedAccessory,
    ownedScenes,
    activeScene,
    totalTasksRewarded:
      typeof obj.totalTasksRewarded === "number" && Number.isFinite(obj.totalTasksRewarded)
        ? Math.max(0, Math.floor(obj.totalTasksRewarded))
        : 0,
    soundEnabled: typeof obj.soundEnabled === "boolean" ? obj.soundEnabled : true,
    lastCuddleAt:
      typeof obj.lastCuddleAt === "number" && Number.isFinite(obj.lastCuddleAt)
        ? obj.lastCuddleAt
        : 0,
    createdAt:
      typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : fallbackNow,
    lastUpdatedAt:
      typeof obj.lastUpdatedAt === "number" && Number.isFinite(obj.lastUpdatedAt)
        ? obj.lastUpdatedAt
        : fallbackNow,
  };
}

export function addXp(state: PetState, amount: number): { state: PetState; leveledUp: boolean } {
  if (amount <= 0 || state.status === "away") return { state, leveledUp: false };
  let level = state.level;
  let xp = state.xp + Math.round(amount);
  let coinsBonus = 0;
  let leveledUp = false;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    coinsBonus += 25;
    leveledUp = true;
  }

  return {
    leveledUp,
    state: {
      ...state,
      level,
      xp,
      coins: state.coins + coinsBonus,
    },
  };
}

/**
 * Simula a passagem de tempo (modo Tamagotchi clássico com risco).
 * Avança em passos máximos de 15 minutos para manter precisão entre sono, fome e perda de saúde.
 */
export function applyElapsedTime(state: PetState, now = Date.now()): PetState {
  if (state.status === "away") {
    return { ...state, lastUpdatedAt: Math.max(state.lastUpdatedAt, now) };
  }

  const elapsedMs = now - state.lastUpdatedAt;
  if (elapsedMs < 10_000) return state;

  const totalHours = Math.min(MAX_OFFLINE_HOURS, elapsedMs / MS_PER_HOUR);
  const stepHours = 0.25; // 15 min por sub-passo
  let remaining = totalHours;

  let { health, hunger, happiness, energy, hygiene } = state.stats;
  let isSleeping = state.isSleeping;
  let status: "active" | "away" = state.status;
  let awaySince = state.awaySince;
  let simulatedHours = 0;

  while (remaining > 1e-6) {
    const dt = Math.min(stepHours, remaining);
    remaining -= dt;
    simulatedHours += dt;

    if (isSleeping) {
      energy = clampStat(energy + 20 * dt);
      hunger = clampStat(hunger - 2.2 * dt);
      hygiene = clampStat(hygiene - 1.2 * dt);
      happiness = clampStat(happiness - 1.0 * dt);
      if (energy >= 100) {
        isSleeping = false;
      }
    } else {
      hunger = clampStat(hunger - 4.8 * dt);
      hygiene = clampStat(hygiene - 3.2 * dt);
      energy = clampStat(energy - 3.8 * dt);
      const moodDrain = (hunger < 30 ? 2.2 : 0) + (hygiene < 25 ? 1.6 : 0);
      happiness = clampStat(happiness - (3.4 + moodDrain) * dt);
    }

    // Cálculo de saúde (Tamagotchi clássico)
    let healthDeltaPerHour = 0;
    if (hunger <= 0) healthDeltaPerHour -= 6.5;
    else if (hunger < 20) healthDeltaPerHour -= 2.8;

    if (hygiene <= 0) healthDeltaPerHour -= 4.0;
    else if (hygiene < 15) healthDeltaPerHour -= 1.8;

    if (energy <= 0 && !isSleeping) healthDeltaPerHour -= 3.0;
    if (happiness <= 0) healthDeltaPerHour -= 1.8;

    if (
      healthDeltaPerHour === 0 &&
      hunger >= 55 &&
      hygiene >= 50 &&
      energy >= 45 &&
      happiness >= 50
    ) {
      healthDeltaPerHour = 4.5;
    }

    health = clampStat(health + healthDeltaPerHour * dt);

    if (health <= 0) {
      health = 0;
      status = "away";
      isSleeping = false;
      awaySince = Math.round(state.lastUpdatedAt + simulatedHours * MS_PER_HOUR);
      break;
    }
  }

  return {
    ...state,
    stats: { health, hunger, happiness, energy, hygiene },
    isSleeping,
    status,
    awaySince,
    lastUpdatedAt: now,
  };
}

export function deriveMood(state: PetState): {
  mood: PetMood;
  label: string;
  speech: string;
} {
  const { stats, isSleeping, status, name } = state;

  if (status === "away") {
    return {
      mood: "ausente",
      label: "Fugiu para a floresta",
      speech: `${name} ficou fraco demais sem cuidados e se escondeu no bambuzal…`,
    };
  }
  if (isSleeping) {
    return {
      mood: "dormindo",
      label: "Dormindo",
      speech: "Zzz… sonhando com uma montanha de brotinhos de bambu…",
    };
  }
  if (stats.health < 38) {
    return {
      mood: "doente",
      label: "Fraco / Doente",
      speech: "Não estou me sentindo muito bem… preciso de remédio e cuidado.",
    };
  }
  if (stats.hunger < 28) {
    return {
      mood: "faminto",
      label: "Com fome",
      speech: "Minha barriguinha está roncando! Tem um bambuzinho aí?",
    };
  }
  if (stats.hygiene < 28) {
    return {
      mood: "sujo",
      label: "Precisando de banho",
      speech: "Rolei demais na grama… um banho de espuma cairia super bem!",
    };
  }
  if (stats.energy < 25) {
    return {
      mood: "cansado",
      label: "Com sono",
      speech: "*Bocejo*… meus olhinhos estão pesando, hora de tirar uma soneca.",
    };
  }

  const avg =
    (stats.health + stats.hunger + stats.happiness + stats.energy + stats.hygiene) / 5;

  if (avg >= 82 && stats.happiness >= 85) {
    return {
      mood: "radiante",
      label: "Radiante",
      speech: "Que dia maravilhoso! Vamos brincar ou completar tarefas juntos!",
    };
  }
  if (avg >= 58) {
    return {
      mood: "feliz",
      label: "Feliz",
      speech: "Adoro ficar aqui no santuário com você!",
    };
  }
  return {
    mood: "tranquilo",
    label: "Tranquilo",
    speech: "Observando o vento balançar as folhas… faz um carinho em mim?",
  };
}

export function needsUrgentCare(state: PetState): boolean {
  if (state.status === "away") return true;
  const { health, hunger, hygiene, happiness, energy } = state.stats;
  return health < 40 || hunger < 25 || hygiene < 22 || happiness < 20 || (energy < 15 && !state.isSleeping);
}

export type PetActionResult = {
  state: PetState;
  ok: boolean;
  leveledUp?: boolean;
  message?: string;
};

export function feedPet(state: PetState, foodId: FoodId, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false, message: "Resgate seu panda primeiro." };
  }
  if (current.isSleeping) {
    return { state: current, ok: false, message: "Acorde o panda antes de alimentá-lo." };
  }

  const food = FOOD_MAP[foodId];
  const stock = current.inventory[foodId] ?? 0;

  let nextCoins = current.coins;
  const nextInventory = { ...current.inventory };

  if (stock > 0) {
    nextInventory[foodId] = stock - 1;
  } else if (foodId === "bamboo_shoot" && current.coins < food.price) {
    // Bambu emergencial gratuito quando o jogador está sem moedas e sem estoque
  } else if (current.coins >= food.price) {
    nextCoins -= food.price;
  } else {
    return {
      state: current,
      ok: false,
      message: `Moedas insuficientes para ${food.name}. Jogue um mini-game ou conclua uma tarefa!`,
    };
  }

  const updated: PetState = {
    ...current,
    coins: nextCoins,
    inventory: nextInventory,
    stats: {
      health: clampStat(current.stats.health + food.health),
      hunger: clampStat(current.stats.hunger + food.hunger),
      happiness: clampStat(current.stats.happiness + food.happiness),
      energy: clampStat(current.stats.energy + food.energy),
      hygiene: current.stats.hygiene,
    },
    lastUpdatedAt: now,
  };

  const { state: withXp, leveledUp } = addXp(updated, food.xp);
  return { state: withXp, ok: true, leveledUp };
}

export function cuddlePet(state: PetState, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false, message: "Seu panda está escondido na floresta." };
  }
  if (current.isSleeping) {
    return { state: current, ok: false, message: "Shhh… ele está dormindo tão gostoso!" };
  }

  const offCooldown = now - current.lastCuddleAt >= CUDDLE_XP_COOLDOWN_MS;
  const updated: PetState = {
    ...current,
    stats: {
      ...current.stats,
      happiness: clampStat(current.stats.happiness + (offCooldown ? 10 : 3)),
      health: clampStat(current.stats.health + (offCooldown ? 2 : 0.5)),
    },
    lastCuddleAt: offCooldown ? now : current.lastCuddleAt,
    lastUpdatedAt: now,
  };

  if (!offCooldown) {
    return { state: updated, ok: true, leveledUp: false };
  }
  const { state: withXp, leveledUp } = addXp(updated, 8);
  return { state: withXp, ok: true, leveledUp };
}

export function bathPet(state: PetState, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false, message: "Resgate seu panda primeiro." };
  }
  if (current.isSleeping) {
    return { state: current, ok: false, message: "Acorde o panda antes do banho." };
  }

  const updated: PetState = {
    ...current,
    stats: {
      ...current.stats,
      hygiene: 100,
      happiness: clampStat(current.stats.happiness + 8),
      health: clampStat(current.stats.health + 4),
    },
    lastUpdatedAt: now,
  };

  const { state: withXp, leveledUp } = addXp(updated, 12);
  return { state: withXp, ok: true, leveledUp };
}

/** Incremento progressivo ao esfregar esponja / enxaguar chuveirinho estilo Pou */
export function scrubRinseStep(
  state: PetState,
  hygieneGain: number,
  grantFinishXp = false,
  now = Date.now(),
): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away" || current.isSleeping) {
    return { state: current, ok: false };
  }
  const updated: PetState = {
    ...current,
    stats: {
      ...current.stats,
      hygiene: clampStat(current.stats.hygiene + hygieneGain),
      happiness: clampStat(current.stats.happiness + (grantFinishXp ? 5 : 1)),
    },
    lastUpdatedAt: now,
  };
  if (!grantFinishXp) return { state: updated, ok: true, leveledUp: false };
  const { state: withXp, leveledUp } = addXp(updated, 10);
  return { state: withXp, ok: true, leveledUp };
}

/** Rebater a bolinha física no palco estilo Pou */
export function bounceBallOnPet(state: PetState, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away" || current.isSleeping) {
    return { state: current, ok: false };
  }
  const bonusCoin = current.stats.energy >= 12 ? 1 : 0;
  const updated: PetState = {
    ...current,
    coins: current.coins + bonusCoin,
    stats: {
      ...current.stats,
      happiness: clampStat(current.stats.happiness + 4),
      energy: clampStat(current.stats.energy - 1.2),
    },
    lastUpdatedAt: now,
  };
  const { state: withXp, leveledUp } = addXp(updated, 4);
  return { state: withXp, ok: true, leveledUp };
}

export function toggleSleepPet(state: PetState, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false, message: "Resgate seu panda primeiro." };
  }
  return {
    state: {
      ...current,
      isSleeping: !current.isSleeping,
      lastUpdatedAt: now,
    },
    ok: true,
  };
}

export function healPet(state: PetState, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false, message: "Use a opção de resgate para trazê-lo de volta." };
  }
  if (current.stats.health >= 96) {
    return { state: current, ok: false, message: "Seu panda já está cheio de saúde!" };
  }
  const cost = current.coins >= MEDICINE_COST ? MEDICINE_COST : 0;
  const healAmount = current.coins >= MEDICINE_COST ? 45 : 22;

  const updated: PetState = {
    ...current,
    isSleeping: false,
    coins: current.coins - cost,
    stats: {
      ...current.stats,
      health: clampStat(current.stats.health + healAmount),
      happiness: clampStat(current.stats.happiness + 5),
    },
    lastUpdatedAt: now,
  };

  const { state: withXp, leveledUp } = addXp(updated, 10);
  return {
    state: withXp,
    ok: true,
    leveledUp,
    message:
      cost > 0
        ? "Chá medicinal preparado! Seu panda já está bem melhor."
        : "Cuidado emergencial aplicado gratuitamente!",
  };
}

export function buyFood(state: PetState, foodId: FoodId, now = Date.now()): PetActionResult {
  const current = applyElapsedTime(state, now);
  const food = FOOD_MAP[foodId];
  if (current.coins < food.price) {
    return { state: current, ok: false, message: "Moedas de bambu insuficientes." };
  }
  return {
    ok: true,
    message: `${food.name} adicionado à despensa!`,
    state: {
      ...current,
      coins: current.coins - food.price,
      inventory: {
        ...current.inventory,
        [foodId]: (current.inventory[foodId] ?? 0) + 1,
      },
      lastUpdatedAt: now,
    },
  };
}

export function buyOrEquipAccessory(
  state: PetState,
  accessoryId: AccessoryId,
  now = Date.now(),
): PetActionResult {
  const current = applyElapsedTime(state, now);
  const item = ACCESSORY_MAP[accessoryId];
  const owned = current.ownedAccessories.includes(accessoryId);

  if (owned) {
    const nextEquipped = current.equippedAccessory === accessoryId ? null : accessoryId;
    return {
      ok: true,
      message: nextEquipped ? `${item.name} equipado!` : `${item.name} guardado.`,
      state: {
        ...current,
        equippedAccessory: nextEquipped,
        lastUpdatedAt: now,
      },
    };
  }

  if (current.coins < item.price) {
    return { state: current, ok: false, message: "Moedas de bambu insuficientes." };
  }

  return {
    ok: true,
    message: `${item.name} comprado e equipado!`,
    state: {
      ...current,
      coins: current.coins - item.price,
      ownedAccessories: [...current.ownedAccessories, accessoryId],
      equippedAccessory: accessoryId,
      lastUpdatedAt: now,
    },
  };
}

export function buyOrSelectScene(
  state: PetState,
  sceneId: SceneId,
  now = Date.now(),
): PetActionResult {
  const current = applyElapsedTime(state, now);
  const scene = SCENE_MAP[sceneId];
  const owned = current.ownedScenes.includes(sceneId);

  if (owned) {
    return {
      ok: true,
      message: `Cenário alterado para ${scene.name}!`,
      state: {
        ...current,
        activeScene: sceneId,
        lastUpdatedAt: now,
      },
    };
  }

  if (current.coins < scene.price) {
    return { state: current, ok: false, message: "Moedas de bambu insuficientes." };
  }

  return {
    ok: true,
    message: `${scene.name} desbloqueado!`,
    state: {
      ...current,
      coins: current.coins - scene.price,
      ownedScenes: [...current.ownedScenes, sceneId],
      activeScene: sceneId,
      lastUpdatedAt: now,
    },
  };
}

export function applyMiniGameReward(
  state: PetState,
  reward: { coins: number; xp: number; happiness: number; energyCost: number },
  now = Date.now(),
): PetActionResult {
  const current = applyElapsedTime(state, now);
  if (current.status === "away") {
    return { state: current, ok: false };
  }

  const updated: PetState = {
    ...current,
    isSleeping: false,
    coins: current.coins + Math.max(0, Math.round(reward.coins)),
    stats: {
      ...current.stats,
      happiness: clampStat(current.stats.happiness + reward.happiness),
      energy: clampStat(current.stats.energy - reward.energyCost),
      hunger: clampStat(current.stats.hunger - Math.round(reward.energyCost * 0.4)),
    },
    lastUpdatedAt: now,
  };

  const { state: withXp, leveledUp } = addXp(updated, reward.xp);
  return { state: withXp, ok: true, leveledUp };
}

export function applyTaskCompletionReward(
  state: PetState,
  now = Date.now(),
): { state: PetState; leveledUp: boolean; coinsEarned: number } {
  const current = applyElapsedTime(state, now);
  const nextCoins = current.coins + TASK_REWARD_COINS;

  if (current.status === "away") {
    // Mesmo ausente, acumula moedas para ajudar o jogador a pagar o resgate!
    return {
      leveledUp: false,
      coinsEarned: TASK_REWARD_COINS,
      state: {
        ...current,
        coins: nextCoins,
        totalTasksRewarded: current.totalTasksRewarded + 1,
        lastUpdatedAt: now,
      },
    };
  }

  const boosted: PetState = {
    ...current,
    coins: nextCoins,
    totalTasksRewarded: current.totalTasksRewarded + 1,
    stats: {
      ...current.stats,
      happiness: clampStat(current.stats.happiness + 6),
      health: clampStat(current.stats.health + 3),
    },
    lastUpdatedAt: now,
  };

  const { state: withXp, leveledUp } = addXp(boosted, TASK_REWARD_XP);
  return { state: withXp, leveledUp, coinsEarned: TASK_REWARD_COINS };
}

export function rescuePet(state: PetState, now = Date.now()): PetActionResult {
  if (state.status !== "away") {
    return { state, ok: false };
  }
  if (state.coins < RESCUE_COST) {
    return {
      state,
      ok: false,
      message: `Você precisa de ${RESCUE_COST} moedas de bambu para montar a cesta de resgate (conclua tarefas no calendário para ganhar moedas!).`,
    };
  }

  return {
    ok: true,
    message: `${state.name} sentiu o cheiro de bambu fresco e voltou correndo para você!`,
    state: {
      ...state,
      coins: state.coins - RESCUE_COST,
      status: "active",
      awaySince: null,
      isSleeping: false,
      stats: {
        health: 75,
        hunger: 70,
        happiness: 75,
        energy: 75,
        hygiene: 70,
      },
      lastUpdatedAt: now,
    },
  };
}

export function adoptNewPet(name = "Bambu", keepSound = true, now = Date.now()): PetState {
  const fresh = createInitialPetState(name, now);
  return { ...fresh, soundEnabled: keepSound };
}
