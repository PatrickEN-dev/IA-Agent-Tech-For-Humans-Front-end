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
      <legend className="font-semibold">{label}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label
            key={String(option.value)}
            // Marcada, a borda engrossa e a letra também: a cor não é o único sinal.
            className="relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded border-[1.5px] border-control px-3 py-2 text-center font-semibold leading-tight [overflow-wrap:anywhere] hover:bg-quiet has-[:checked]:forced-fill has-[:checked]:border-2 has-[:checked]:border-pen has-[:checked]:font-bold has-[:checked]:text-pen has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-pen"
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
