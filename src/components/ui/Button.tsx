import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Também para links que se comportam como botão.
 *
 * `reply` é uma fala do cliente que ainda não foi enviada: tem a forma de um balão dele, só com o contorno. Os
 * outros são botões de um pedido ou de uma página. O contorno do foco é o de globals.css.
 */
export const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 py-2 leading-tight transition-colors disabled:cursor-default disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50",
  {
    variants: {
      variant: {
        /** Azul: um só em cada parte da tela, o que ela quer que se faça. */
        primary:
          "rounded-full border border-action bg-action px-[18px] text-center text-md font-semibold text-action-ink hover:border-action-hover hover:bg-action-hover",
        secondary:
          "rounded-full border border-control bg-transparent px-[18px] text-center text-md font-semibold text-ink hover:bg-pen/10",
        reply:
          "rounded-bubble rounded-br-tail border-[1.5px] border-pen bg-page px-4 text-left text-base text-pen hover:bg-pen/10 active:bg-sent active:text-sent-ink short:min-h-[44px]",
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
