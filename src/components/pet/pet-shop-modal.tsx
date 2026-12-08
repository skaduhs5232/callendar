"use client";

import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Check, ShoppingBag, Sparkles, Store, UtensilsCrossed, X } from "lucide-react";
import {
  ACCESSORIES,
  FOODS,
  SCENES,
  type AccessoryId,
  type FoodId,
  type PetState,
  type SceneId,
} from "@/lib/pet";

type Tab = "foods" | "accessories" | "scenes";

type Props = {
  open: boolean;
  pet: PetState;
  onClose: () => void;
  onBuyFood: (foodId: FoodId) => void;
  onFeedFood: (foodId: FoodId) => void;
  onAccessoryAction: (accessoryId: AccessoryId) => void;
  onSceneAction: (sceneId: SceneId) => void;
};

export function PetShopModal({
  open,
  pet,
  onClose,
  onBuyFood,
  onFeedFood,
  onAccessoryAction,
  onSceneAction,
}: Props) {
  const [tab, setTab] = useState<Tab>("foods");

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="base-dialog-backdrop fixed inset-0 z-[75] bg-ink/45 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto overscroll-contain sm:items-center sm:p-4">
          <Dialog.Popup className="base-dialog-popup quick-add-popup flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-soil/25 bg-surface-elevated pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none sm:my-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:border-b sm:pb-0">
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-soil/15 px-5 pt-5 pb-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-cerulean text-sceptre">
                  <Store className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <Dialog.Title className="font-serif text-xl leading-tight text-ink">
                    Empório do Bambuzal
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-soil">
                    Comidas frescas, acessórios e cenários para {pet.name}
                  </Dialog.Description>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-soil/25 bg-surface px-3 py-1 text-xs font-semibold text-ink">
                  <span aria-hidden="true">🎋</span>
                  <span>{pet.coins}</span>
                </span>
                <Dialog.Close
                  aria-label="Fechar lojinha"
                  className="pressable inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink/80 transition-colors duration-150 hover-fine:bg-soil/10 hover-fine:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </Dialog.Close>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex shrink-0 gap-1.5 border-b border-soil/15 bg-surface/60 px-5 py-2.5 sm:px-6">
              {(
                [
                  { id: "foods", label: "Comidas", icon: UtensilsCrossed },
                  { id: "accessories", label: "Acessórios", icon: Sparkles },
                  { id: "scenes", label: "Cenários", icon: ShoppingBag },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`pressable inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "bg-sceptre text-on-sceptre shadow-2xs"
                        : "border border-soil/20 bg-surface text-ink/80 hover-fine:text-ink"
                    }`}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Content */}
            <div className="custom-scrollbar flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
              {tab === "foods" &&
                FOODS.map((food) => {
                  const stock = pet.inventory[food.id] ?? 0;
                  const canAfford = pet.coins >= food.price;
                  return (
                    <div
                      key={food.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-soil/20 bg-surface p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-cerulean/70 p-1.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={food.sprite}
                            alt={food.name}
                            className="size-full object-contain drop-shadow-xs"
                          />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">{food.name}</h3>
                            <span className="rounded-full bg-soil/10 px-2 py-0.5 text-[11px] font-medium text-soil">
                              Na despensa: {stock}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-soil">{food.description}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-medium text-sceptre">
                            <span>+{food.hunger} Fome</span>
                            <span>•</span>
                            <span>+{food.happiness} Humor</span>
                            {food.energy > 0 && (
                              <>
                                <span>•</span>
                                <span>+{food.energy} Energia</span>
                              </>
                            )}
                            <span>•</span>
                            <span>+{food.xp} XP</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        {stock > 0 && (
                          <button
                            type="button"
                            disabled={pet.isSleeping || pet.status === "away"}
                            onClick={() => onFeedFood(food.id)}
                            className="pressable inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-sceptre/40 bg-cerulean/50 px-3 text-xs font-medium text-sceptre transition-colors hover-fine:bg-cerulean disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Dar agora
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyFood(food.id)}
                          className="pressable inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-lg bg-sceptre px-3 text-xs font-medium text-on-sceptre shadow-2xs transition-[filter,transform] hover-fine:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <span>Comprar</span>
                          <span>({food.price} 🎋)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

              {tab === "accessories" &&
                ACCESSORIES.map((acc) => {
                  const owned = pet.ownedAccessories.includes(acc.id);
                  const equipped = pet.equippedAccessory === acc.id;
                  const canAfford = pet.coins >= acc.price;
                  return (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-soil/20 bg-surface p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-cerulean/70 text-2xl">
                          {acc.emoji}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">{acc.name}</h3>
                            {equipped && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-sceptre/15 px-2 py-0.5 text-[11px] font-semibold text-sceptre">
                                <Check className="size-3" aria-hidden="true" />
                                Equipado
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-soil">{acc.description}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onAccessoryAction(acc.id)}
                        className={`pressable inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-3.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          equipped
                            ? "border border-soil/30 bg-surface-elevated text-ink hover-fine:bg-soil/10"
                            : owned
                              ? "border border-sceptre/40 bg-cerulean/60 text-sceptre hover-fine:bg-cerulean"
                              : "bg-sceptre text-on-sceptre shadow-2xs hover-fine:brightness-110"
                        }`}
                      >
                        {equipped ? (
                          "Tirar"
                        ) : owned ? (
                          "Equipar"
                        ) : (
                          <>
                            <span>Comprar</span>
                            <span>({acc.price} 🎋)</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}

              {tab === "scenes" &&
                SCENES.map((scene) => {
                  const owned = pet.ownedScenes.includes(scene.id);
                  const active = pet.activeScene === scene.id;
                  const canAfford = pet.coins >= scene.price;
                  return (
                    <div
                      key={scene.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-soil/20 bg-surface p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-soil/20 bg-cerulean/70">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={scene.image}
                            alt={scene.name}
                            className="size-full object-cover"
                          />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">{scene.name}</h3>
                            {active && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-sceptre/15 px-2 py-0.5 text-[11px] font-semibold text-sceptre">
                                <Check className="size-3" aria-hidden="true" />
                                Ativo
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-soil">{scene.description}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={active || (!owned && !canAfford)}
                        onClick={() => onSceneAction(scene.id)}
                        className={`pressable inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-3.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          active
                            ? "border border-soil/20 bg-soil/10 text-soil"
                            : owned
                              ? "border border-sceptre/40 bg-cerulean/60 text-sceptre hover-fine:bg-cerulean"
                              : "bg-sceptre text-on-sceptre shadow-2xs hover-fine:brightness-110"
                        }`}
                      >
                        {active ? (
                          "Em uso"
                        ) : owned ? (
                          "Usar"
                        ) : (
                          <>
                            <span>Desbloquear</span>
                            <span>({scene.price} 🎋)</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
