import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-sceptre text-on-sceptre shadow-xs hover-fine:brightness-110 disabled:opacity-55",
  secondary:
    "border border-soil/30 bg-surface text-ink hover-fine:border-soil/55 hover-fine:bg-cerulean/35 disabled:opacity-50",
  ghost:
    "text-ink/80 hover-fine:bg-soil/10 hover-fine:text-ink disabled:opacity-45",
  danger:
    "text-danger hover-fine:bg-danger/10 disabled:opacity-45",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  icon: "size-9 justify-center",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return [
    "pressable inline-flex items-center justify-center rounded-lg font-medium cursor-pointer select-none",
    "transition-[background-color,border-color,color,filter,opacity,transform] duration-150",
    "disabled:cursor-not-allowed touch-manipulation",
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(" ");
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className = "", type = "button", ...props }: Props) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
