/*
 * From Uiverse.io by Nawsome - https://uiverse.io/Nawsome/wet-mayfly-23
 * MIT License, Copyright (c) Nawsome
 */

import styles from "./hamster-loader.module.css";

type Size = "sm" | "md" | "lg";

const FONT_SIZE: Record<Size, string> = {
  sm: "8px",
  md: "11px",
  lg: "14px",
};

export function HamsterLoader({
  size = "md",
  label,
  className = "",
}: {
  size?: Size;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center gap-3 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div
        aria-label={label ?? "Carregando"}
        role="img"
        className={styles.wheelAndHamster}
        style={{ fontSize: FONT_SIZE[size] }}
      >
        <div className={styles.wheel} />
        <div className={styles.hamster}>
          <div className={styles.body}>
            <div className={styles.head}>
              <div className={styles.ear} />
              <div className={styles.eye} />
              <div className={styles.nose} />
            </div>
            <div className={styles.limbFr} />
            <div className={styles.limbFl} />
            <div className={styles.limbBr} />
            <div className={styles.limbBl} />
            <div className={styles.tail} />
          </div>
        </div>
        <div className={styles.spoke} />
      </div>
      {label && <p className="font-serif text-sm italic text-soil">{label}</p>}
    </div>
  );
}
