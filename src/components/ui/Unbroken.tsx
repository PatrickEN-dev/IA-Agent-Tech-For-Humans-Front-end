import { Fragment } from "react";
import { keepMoneyTogether, splitCodes } from "@/lib/format";

/** Texto do back-end em que um valor em reais, um protocolo ou um código de regra nunca se parte. */
export function Unbroken({ children }: { children: string }) {
  return splitCodes(keepMoneyTogether(children)).map(({ text, isCode }, index) =>
    isCode ? (
      // Um código maior que a linha ainda quebra, em vez de sair da tela.
      <span key={index} className="inline-block max-w-full">
        {text}
      </span>
    ) : (
      <Fragment key={index}>{text}</Fragment>
    )
  );
}
