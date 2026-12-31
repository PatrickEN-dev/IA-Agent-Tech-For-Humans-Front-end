import { CircleX, UserRoundSearch } from "lucide-react";
import { cn } from "@/lib/utils";

/*
  O desenho de cada resposta do banco. Cheio é o que está decidido; em contorno, o que segue aberto ou foi
  encerrado. Todos acompanham a palavra ao lado, que é o que o leitor de tela lê.
*/

interface IconProps {
  /** O tamanho, e a cor quando não é a do texto. Sem ele, 20 px. */
  className?: string;
}

function Disc({ className, mark }: IconProps & { mark: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-5 w-5 shrink-0", className)}>
      <circle cx="12" cy="12" r="12" fill="currentColor" />
      {/* Com as cores do sistema o disco muda de cor sozinho e o vazado não: `Canvas` é o fundo desse modo. */}
      <path
        d={mark}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-page forced-colors:stroke-[color:Canvas]"
      />
    </svg>
  );
}

const CHECK = "M17.5 7.9 9.9 15.4 6.5 12";

/** Só para "Aprovado": é o único verde do site. */
export function ApprovedIcon({ className }: IconProps) {
  return <Disc mark={CHECK} className={cn("text-yes forced-colors:text-[CanvasText]", className)} />;
}

/** Feito, sem ser uma aprovação: um score refeito, um dado guardado, uma proposta confirmada. */
export function DoneIcon({ className }: IconProps) {
  return <Disc mark={CHECK} className={className} />;
}

export function DeniedIcon({ className }: IconProps) {
  return <Disc mark="M16.1 7.9 7.9 16.1M7.9 7.9l8.2 8.2" className={className} />;
}

/** Uma pessoa vai decidir. */
export function HumanReviewIcon({ className }: IconProps) {
  return <UserRoundSearch className={cn("h-5 w-5 shrink-0", className)} aria-hidden="true" />;
}

/** Encerrado sem resposta do banco: o cliente desistiu, ou o prazo passou. */
export function ClosedIcon({ className }: IconProps) {
  return <CircleX className={cn("h-5 w-5 shrink-0", className)} aria-hidden="true" />;
}
