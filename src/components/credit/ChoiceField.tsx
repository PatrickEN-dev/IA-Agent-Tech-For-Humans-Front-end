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
      <legend className="text-md text-ink-2">{label}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={String(option.value)}
            // Marcada, a letra também engrossa: a cor não é o único sinal.
            className="relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-bubble border border-control px-3 py-2 text-center text-md leading-tight [overflow-wrap:anywhere] hover:bg-quiet has-[:checked]:forced-fill has-[:checked]:border-pen has-[:checked]:bg-pen/10 has-[:checked]:font-semibold has-[:checked]:text-pen has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pen"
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
