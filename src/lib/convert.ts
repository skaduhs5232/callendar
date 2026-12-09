"use client";

import {
  createActivity,
  deleteActivitiesByIds,
  deleteActivity,
  restoreActivity,
  type Activity,
} from "./activities";
import { todayKey, type DateKey } from "./dates";
import {
  createMemo,
  deleteMemo,
  MEMO_MAX_LENGTH,
  MEMO_PRESET_INFO,
  MEMO_PRESETS,
  memoOccurrence,
  restoreMemo,
  type Memo,
  type MemoPreset,
} from "./memos";

/**
 * Lembrete ↔ atividade. A original é apagada e a nova criada no mesmo dia,
 * com cor, cadeira e aviso (se ainda for no futuro). Cada função devolve o
 * desfazer, que apaga a nova e restaura a original.
 */

/** Lembretes anuais (aniversários) não viram tarefa: perderiam a repetição. */
export function canConvertMemo(memo: Memo): boolean {
  return memo.repeat !== "yearly";
}

export async function convertMemoToActivity(
  uid: string,
  memo: Memo,
  today: DateKey = todayKey(),
): Promise<{ date: DateKey; undo: () => Promise<void> }> {
  const date = memoOccurrence(memo, today) ?? today;
  const remindAt =
    memo.notifyAt && memo.repeat === "none" && memo.notifyAt > Date.now() ? memo.notifyAt : null;
  const id = await createActivity(
    uid,
    {
      title: memo.text,
      date,
      color: memo.color,
      courseId: memo.courseId,
      remindAt,
      isFeatured: memo.preset === "prova",
    },
    Date.now(),
  );
  await deleteMemo(uid, memo);
  return {
    date,
    undo: async () => {
      await deleteActivitiesByIds(uid, [id]);
      await restoreMemo(uid, memo);
    },
  };
}

function presetFromTitle(title: string): MemoPreset | null {
  const lower = title.toLowerCase();
  return (
    MEMO_PRESETS.find((p) => lower.startsWith(MEMO_PRESET_INFO[p].prefix.toLowerCase().trim())) ??
    null
  );
}

export async function convertActivityToMemo(
  uid: string,
  activity: Activity,
): Promise<{ undo: () => Promise<void> }> {
  const notifyAt = activity.remindAt && activity.remindAt > Date.now() ? activity.remindAt : null;
  const memoId = await createMemo(uid, {
    text: activity.title.slice(0, MEMO_MAX_LENGTH),
    color: activity.color ?? null,
    date: activity.date,
    preset: presetFromTitle(activity.title),
    notifyAt,
    repeat: "none",
    courseId: activity.courseId ?? null,
  });
  await deleteActivity(uid, activity);
  return {
    undo: async () => {
      await restoreActivity(uid, activity);
      const created: Memo = {
        id: memoId,
        text: "",
        color: null,
        date: null,
        preset: null,
        notifyAt,
        repeat: "none",
        courseId: null,
        createdAt: 0,
        updatedAt: 0,
      };
      await deleteMemo(uid, created);
    },
  };
}
