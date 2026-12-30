"use client";

import { useId } from "react";

interface ChoiceFieldProps<T extends string | number | boolean> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Poucas opções, todas à vista. São rádios de verdade: setas do teclado e leitura de tela inclusas. */
export function ChoiceField<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
}: ChoiceFieldProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="font-medium text-ink">{label}</legend>
      <div className="mt-2 flex flex-wrap">
        {options.map((option) => (
          <label
            key={String(option.value)}
            className="relative -ml-px flex min-h-11 flex-1 cursor-pointer items-center justify-center border border-line-control px-3 text-center text-ink transition-colors first:ml-0 first:rounded-l last:rounded-r hover:bg-surface-muted has-[:checked]:forced-fill has-[:checked]:z-10 has-[:checked]:border-navy-ink has-[:checked]:bg-navy has-[:checked]:font-medium has-[:checked]:text-white has-[:focus-visible]:z-20 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-navy-ink has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-surface"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
