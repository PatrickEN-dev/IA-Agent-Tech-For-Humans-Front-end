import { cn } from "@/lib/utils";
import { BrandSymbol } from "./BrandSymbol";

/**
 * O símbolo e o nome do banco, em pé na mesma linha.
 *
 * `items-baseline` põe a base do símbolo na linha em que as letras se apoiam. Só com a tela baixa e a letra
 * muito aumentada a marca não cresce junto: a barra tomava a altura de duas linhas da conversa.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline gap-[0.34em] whitespace-nowrap text-[1.22rem] font-bold leading-none tracking-[-0.012em] [word-spacing:0] md:text-[1.5rem] md:leading-none md:short:text-[1.22rem] md:cramped:text-[24px]",
        className
      )}
    >
      <BrandSymbol className="h-[1.33em] w-auto shrink-0" />
      <span>Banco Ágil</span>
    </span>
  );
}
