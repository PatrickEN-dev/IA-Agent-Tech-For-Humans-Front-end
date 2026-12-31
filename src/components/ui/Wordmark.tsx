import { cn } from "@/lib/utils";
import { BrandSymbol } from "./BrandSymbol";

/** O símbolo e o nome do banco, lado a lado. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[0.6em] whitespace-nowrap text-lg font-semibold leading-none",
        className
      )}
    >
      <BrandSymbol className="h-[1.53em] w-auto shrink-0" />
      <span>Cimbre</span>
    </span>
  );
}
