"use client";

import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Exportado para um link que se apresenta como botão. */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded border font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-default aria-disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "border-navy bg-navy text-white hover:bg-navy-hover",
        secondary: "border-line-strong bg-surface text-ink hover:bg-surface-muted",
        inverse:
          "border-white/40 bg-transparent text-white hover:bg-white/10 focus-visible:ring-white focus-visible:ring-offset-navy",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
