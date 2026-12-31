import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Também para links que se comportam como botão.
 *
 * As cores são as do lugar em que o botão está: o mesmo serve na página e em cima de uma folha. O contorno do
 * foco é o de globals.css. Indisponível é tracejado, e não apagado, para continuar legível.
 */
export const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 text-balance rounded border-[1.5px] px-[18px] py-2 text-center font-semibold leading-tight disabled:cursor-not-allowed disabled:border-dashed disabled:border-control disabled:bg-transparent disabled:text-ink-2 aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:border-control aria-disabled:bg-transparent aria-disabled:text-ink-2",
  {
    variants: {
      variant: {
        /** Azul: um só em cada parte da tela, o que ela quer que se faça. */
        primary:
          "border-action bg-action text-action-ink hover:border-action-hover hover:bg-action-hover",
        secondary: "border-control bg-transparent text-ink hover:border-ink hover:bg-quiet",
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  }
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
