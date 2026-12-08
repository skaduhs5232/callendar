"use client";

import { doc, onSnapshot, runTransaction, setDoc } from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "./firebase";
import type { PetState } from "./pet";
import {
  applyElapsedTime,
  applyTaskCompletionReward,
  createInitialPetState,
  needsUrgentCare,
  normalizePetState,
} from "./pet-engine";

function userDoc(uid: string) {
  return doc(db(), "users", uid);
}

function storageKey(uid: string) {
  return `panda-pet-v1:${uid}`;
}

function readLocalCache(uid: string): PetState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return null;
    return normalizePetState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalCache(uid: string, state: PetState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(state));
  } catch {
    // quota / modo privado
  }
}

export function usePet(uid: string | undefined) {
  const [bundle, setBundle] = useState<{
    uid: string;
    pet: PetState;
    synced: boolean;
  } | null>(null);
  const latestRef = useRef<PetState | null>(null);

  const persist = useCallback(
    async (next: PetState) => {
      if (!uid) return;
      latestRef.current = next;
      writeLocalCache(uid, next);
      setBundle({ uid, pet: next, synced: true });
      await setDoc(userDoc(uid), { pet: next }, { merge: true }).catch(() => undefined);
    },
    [uid],
  );

  useEffect(() => {
    if (!uid) return;

    const cached = readLocalCache(uid);
    if (cached) {
      const simulated = applyElapsedTime(cached, Date.now());
      latestRef.current = simulated;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBundle({ uid, pet: simulated, synced: false });
    }

    const unsub = onSnapshot(
      userDoc(uid),
      (snap) => {
        const rawPet = snap.data()?.pet;
        const now = Date.now();
        if (!rawPet) {
          const initial = cached
            ? applyElapsedTime(cached, now)
            : createInitialPetState("Bambu", now);
          latestRef.current = initial;
          writeLocalCache(uid, initial);
          setBundle({ uid, pet: initial, synced: true });
          setDoc(userDoc(uid), { pet: initial }, { merge: true }).catch(() => undefined);
          return;
        }

        const normalized = normalizePetState(rawPet, now);
        const simulated = applyElapsedTime(normalized, now);
        latestRef.current = simulated;
        writeLocalCache(uid, simulated);
        setBundle({ uid, pet: simulated, synced: true });

        if (
          now - normalized.lastUpdatedAt >= 45_000 ||
          simulated.status !== normalized.status ||
          simulated.isSleeping !== normalized.isSleeping
        ) {
          setDoc(userDoc(uid), { pet: simulated }, { merge: true }).catch(() => undefined);
        }
      },
      () => {
        const fallback = latestRef.current ?? createInitialPetState("Bambu", Date.now());
        latestRef.current = fallback;
        setBundle({ uid, pet: fallback, synced: true });
      },
    );

    return () => unsub();
  }, [uid]);

  // Tick ao vivo a cada 15s enquanto a tela do panda estiver aberta
  useEffect(() => {
    if (!uid) return;
    const interval = window.setInterval(() => {
      const current = latestRef.current;
      if (!current) return;
      const next = applyElapsedTime(current, Date.now());
      if (next !== current) {
        latestRef.current = next;
        writeLocalCache(uid, next);
        setBundle({ uid, pet: next, synced: true });
        setDoc(userDoc(uid), { pet: next }, { merge: true }).catch(() => undefined);
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [uid]);

  const active = bundle && bundle.uid === uid ? bundle : null;

  const commit = useCallback(
    (updater: PetState | ((prev: PetState) => PetState)) => {
      const base = latestRef.current ?? createInitialPetState("Bambu", Date.now());
      const next = typeof updater === "function" ? updater(base) : updater;
      void persist(next);
      return next;
    },
    [persist],
  );

  return {
    pet: active?.pet ?? null,
    loading: active === null,
    commit,
  };
}

/**
 * Indicador leve para o botão de pata na header:
 * verifica se o panda precisa de atenção urgente sem criar documento antes da hora.
 */
export function usePetIndicator(uid: string | undefined) {
  const [info, setInfo] = useState<{
    uid: string;
    urgent: boolean;
    isAway: boolean;
    name: string;
  } | null>(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      userDoc(uid),
      (snap) => {
        const rawPet = snap.data()?.pet;
        if (!rawPet) {
          setInfo({ uid, urgent: false, isAway: false, name: "Bambu" });
          return;
        }
        const simulated = applyElapsedTime(normalizePetState(rawPet), Date.now());
        setInfo({
          uid,
          urgent: needsUrgentCare(simulated),
          isAway: simulated.status === "away",
          name: simulated.name,
        });
      },
      () => undefined,
    );
  }, [uid]);

  if (!uid || !info || info.uid !== uid) {
    return { urgent: false, isAway: false, name: "Bambu" };
  }
  return { urgent: info.urgent, isAway: info.isAway, name: info.name };
}

export async function rewardPetForTaskCompletion(uid: string): Promise<{
  name: string;
  coinsEarned: number;
  leveledUp: boolean;
  level: number;
} | null> {
  try {
    const ref = userDoc(uid);
    const result = await runTransaction(db(), async (tx) => {
      const snap = await tx.get(ref);
      const now = Date.now();
      const rawPet = snap.exists() ? snap.data()?.pet : null;
      const base = rawPet
        ? normalizePetState(rawPet, now)
        : createInitialPetState("Bambu", now);
      const { state: rewarded, leveledUp, coinsEarned } = applyTaskCompletionReward(base, now);
      tx.set(ref, { pet: rewarded }, { merge: true });
      return {
        state: rewarded,
        name: rewarded.name,
        coinsEarned,
        leveledUp,
        level: rewarded.level,
      };
    });

    writeLocalCache(uid, result.state);
    return {
      name: result.name,
      coinsEarned: result.coinsEarned,
      leveledUp: result.leveledUp,
      level: result.level,
    };
  } catch {
    return null;
  }
}
