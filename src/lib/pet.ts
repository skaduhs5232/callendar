export type PetStats = {
  health: number;
  hunger: number;
  happiness: number;
  energy: number;
  hygiene: number;
};

export type PetStage = "filhote" | "jovem" | "adulto" | "mestre";

export type PetMood =
  | "ausente"
  | "dormindo"
  | "doente"
  | "faminto"
  | "sujo"
  | "cansado"
  | "radiante"
  | "feliz"
  | "tranquilo";

export type FoodId = "bamboo_shoot" | "onigiri" | "matcha" | "honey_cake" | "golden_bamboo";

export type AccessoryId =
  | "leaf_sprout"
  | "red_bow"
  | "round_glasses"
  | "bamboo_hat"
  | "knit_scarf"
  | "royal_crown";

export type SceneId =
  | "bamboo_forest"
  | "cozy_room"
  | "zen_garden"
  | "starry_sky"
  | "snow_mountain";

export type MiniGameId = "bamboo_catch" | "memory_match" | "jokenpo";

export type FoodDefinition = {
  id: FoodId;
  name: string;
  emoji: string;
  sprite: string;
  description: string;
  price: number;
  hunger: number;
  happiness: number;
  energy: number;
  health: number;
  xp: number;
};

export type AccessoryDefinition = {
  id: AccessoryId;
  name: string;
  emoji: string;
  description: string;
  price: number;
};

export type SceneDefinition = {
  id: SceneId;
  name: string;
  emoji: string;
  image: string;
  description: string;
  price: number;
};

export type PetState = {
  name: string;
  level: number;
  xp: number;
  coins: number;
  stats: PetStats;
  isSleeping: boolean;
  status: "active" | "away";
  awaySince: number | null;
  inventory: Record<FoodId, number>;
  ownedAccessories: AccessoryId[];
  equippedAccessory: AccessoryId | null;
  ownedScenes: SceneId[];
  activeScene: SceneId;
  totalTasksRewarded: number;
  soundEnabled: boolean;
  lastCuddleAt: number;
  createdAt: number;
  lastUpdatedAt: number;
};

export const RESCUE_COST = 80;
export const MEDICINE_COST = 25;
export const TASK_REWARD_COINS = 15;
export const TASK_REWARD_XP = 20;

export const STAGE_INFO: Record<
  PetStage,
  { label: string; subtitle: string; scale: number }
> = {
  filhote: {
    label: "Filhote",
    subtitle: "Pequeno explorador curioso",
    scale: 0.84,
  },
  jovem: {
    label: "Jovem",
    subtitle: "Aprendiz de bambuzal",
    scale: 0.94,
  },
  adulto: {
    label: "Adulto",
    subtitle: "Guardião sereno do santuário",
    scale: 1.02,
  },
  mestre: {
    label: "Mestre Zen",
    subtitle: "Sábio lendário da floresta",
    scale: 1.06,
  },
};

export const FOODS: readonly FoodDefinition[] = [
  {
    id: "bamboo_shoot",
    name: "Brotinho de Bambu",
    emoji: "🎋",
    sprite: "/pet/items/bamboo_shoot.webp",
    description: "Crocante e fresquinho, o favorito do dia a dia.",
    price: 8,
    hunger: 24,
    happiness: 6,
    energy: 4,
    health: 2,
    xp: 10,
  },
  {
    id: "onigiri",
    name: "Onigiri Caseiro",
    emoji: "🍙",
    sprite: "/pet/items/onigiri.webp",
    description: "Bolinho de arroz quentinho que sustenta por horas.",
    price: 16,
    hunger: 38,
    happiness: 10,
    energy: 8,
    health: 4,
    xp: 15,
  },
  {
    id: "matcha",
    name: "Matcha com Mel",
    emoji: "🍵",
    sprite: "/pet/items/matcha.webp",
    description: "Chá verde aromático que renova o ânimo e a energia.",
    price: 20,
    hunger: 14,
    happiness: 16,
    energy: 26,
    health: 6,
    xp: 16,
  },
  {
    id: "honey_cake",
    name: "Panquecas de Mel",
    emoji: "🥞",
    sprite: "/pet/items/honey_cake.webp",
    description: "Doce macio que deixa qualquer panda radiante.",
    price: 28,
    hunger: 28,
    happiness: 28,
    energy: 12,
    health: 4,
    xp: 22,
  },
  {
    id: "golden_bamboo",
    name: "Bambu Dourado",
    emoji: "✨",
    sprite: "/pet/items/golden_bamboo.webp",
    description: "Iguaria rara da montanha: restaura quase tudo!",
    price: 55,
    hunger: 55,
    happiness: 35,
    energy: 30,
    health: 25,
    xp: 40,
  },
] as const;

export const ACCESSORIES: readonly AccessoryDefinition[] = [
  {
    id: "leaf_sprout",
    name: "Folhinha da Sorte",
    emoji: "🌱",
    description: "Um brotinho simpático no topo da cabeça.",
    price: 35,
  },
  {
    id: "red_bow",
    name: "Laço Carmim",
    emoji: "🎀",
    description: "Charmoso laço de fita preso na orelha.",
    price: 50,
  },
  {
    id: "round_glasses",
    name: "Óculos Intelectuais",
    emoji: "👓",
    description: "Armação redonda digna de um panda estudioso.",
    price: 65,
  },
  {
    id: "knit_scarf",
    name: "Cachecol de Tricô",
    emoji: "🧣",
    description: "Quentinho e aconchegante para dias frios.",
    price: 80,
  },
  {
    id: "bamboo_hat",
    name: "Chapéu do Bambuzal",
    emoji: "👒",
    description: "Chapéu cônico tradicional de viajante zen.",
    price: 110,
  },
  {
    id: "royal_crown",
    name: "Coroa Imperial",
    emoji: "👑",
    description: "Brilho dourado para o soberano do santuário.",
    price: 180,
  },
] as const;

export const SCENES: readonly SceneDefinition[] = [
  {
    id: "bamboo_forest",
    name: "Floresta de Bambu",
    emoji: "🎋",
    image: "/pet/scenes/bamboo_forest.webp",
    description: "Clareira tranquila cercada por bambus verdes e raios de sol.",
    price: 0,
  },
  {
    id: "cozy_room",
    name: "Quarto Aconchegante",
    emoji: "🛋️",
    image: "/pet/scenes/cozy_room.webp",
    description: "Tapete trançado, janela iluminada, livros e luzes quentinhas.",
    price: 60,
  },
  {
    id: "zen_garden",
    name: "Jardim de Sakura",
    emoji: "🌸",
    image: "/pet/scenes/zen_garden.webp",
    description: "Cerejeiras floridas, lanterna de pedra e pétalas ao vento.",
    price: 95,
  },
  {
    id: "starry_sky",
    name: "Noite Estrelada",
    emoji: "🌙",
    image: "/pet/scenes/starry_sky.webp",
    description: "Colina silenciosa sob vagalumes dourados e lua crescente.",
    price: 130,
  },
  {
    id: "snow_mountain",
    name: "Pico Nevado",
    emoji: "🏔️",
    image: "/pet/scenes/snow_mountain.webp",
    description: "Clareira alpina cristalina cercada por pinheiros nevados.",
    price: 165,
  },
] as const;

export const POU_TOOL_SPRITES = {
  medicine: "/pet/items/medicine.webp",
  sponge: "/pet/items/sponge.webp",
  shower: "/pet/items/shower.webp",
  ball: "/pet/items/ball.webp",
} as const;

export const FOOD_MAP: Record<FoodId, FoodDefinition> = Object.fromEntries(
  FOODS.map((f) => [f.id, f]),
) as Record<FoodId, FoodDefinition>;

export const ACCESSORY_MAP: Record<AccessoryId, AccessoryDefinition> = Object.fromEntries(
  ACCESSORIES.map((a) => [a.id, a]),
) as Record<AccessoryId, AccessoryDefinition>;

export const SCENE_MAP: Record<SceneId, SceneDefinition> = Object.fromEntries(
  SCENES.map((s) => [s.id, s]),
) as Record<SceneId, SceneDefinition>;

export function isFoodId(value: unknown): value is FoodId {
  return typeof value === "string" && value in FOOD_MAP;
}

export function isAccessoryId(value: unknown): value is AccessoryId {
  return typeof value === "string" && value in ACCESSORY_MAP;
}

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === "string" && value in SCENE_MAP;
}
