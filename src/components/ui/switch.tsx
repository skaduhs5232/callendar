"use client";

import { Switch as BaseSwitch } from "@base-ui/react/switch";

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  labelledBy: string;
  describedBy?: string;
};

export function Switch({ checked, onChange, disabled, labelledBy, describedBy }: Props) {
  return (
    <BaseSwitch.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="pressable relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-soil/30 bg-surface transition-colors duration-200 data-[checked]:border-sceptre data-[checked]:bg-sceptre disabled:cursor-not-allowed disabled:opacity-50"
    >
      <BaseSwitch.Thumb className="inline-block size-4 translate-x-[3px] rounded-full bg-soil/70 transition-transform duration-200 ease-[var(--ease-out)] data-[checked]:translate-x-[22px] data-[checked]:bg-on-sceptre" />
    </BaseSwitch.Root>
  );
}
