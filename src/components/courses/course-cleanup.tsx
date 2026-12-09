"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { courseStatus, deleteCourse, useCourses } from "@/lib/courses";
import { useToday } from "@/lib/use-today";

/**
 * Apaga as cadeiras cujo período já terminou, abrindo espaço para as do próximo
 * semestre. Atividades e lembretes ligados a elas continuam (só perdem a etiqueta).
 */
export function CourseCleanup({ uid }: { uid: string }) {
  const { courses, loading } = useCourses(uid);
  const today = useToday();
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (loading) return;
    const ended = courses.filter(
      (c) => courseStatus(c, today) === "ended" && !handled.current.has(c.id),
    );
    if (ended.length === 0) return;
    ended.forEach((c) => handled.current.add(c.id));
    Promise.all(ended.map((c) => deleteCourse(uid, c)))
      .then(() => {
        toast(
          ended.length === 1
            ? `A cadeira “${ended[0]!.name}” terminou e saiu da grade.`
            : `${ended.length} cadeiras terminaram e saíram da grade.`,
        );
      })
      .catch(() => {
        // Tenta de novo na próxima mudança da lista.
        ended.forEach((c) => handled.current.delete(c.id));
      });
  }, [courses, loading, today, uid]);

  return null;
}
