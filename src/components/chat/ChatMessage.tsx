"use client";

import type { ReactNode } from "react";
import { Unbroken } from "@/components/ui/Unbroken";
import { parseBlocks, splitBold } from "@/lib/blocks";

function renderInline(text: string): ReactNode {
  return splitBold(text).map((part, index) =>
    part.bold ? (
      <strong key={index} className="font-semibold">
        <Unbroken>{part.text}</Unbroken>
      </strong>
    ) : (
      <Unbroken key={index}>{part.text}</Unbroken>
    )
  );
}

interface AnswerTextProps {
  content: string;
  /** A hora, que flutua no fim da última linha quando ela é de um parágrafo. */
  stamp?: ReactNode;
}

/** O texto de uma resposta do banco: parágrafos, listas e linhas de dados. */
export function AnswerText({ content, stamp }: AnswerTextProps) {
  const blocks = parseBlocks(content);
  const endsInText = blocks.at(-1)?.type === "p";
  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "ul":
            return (
              // role: o Safari deixa de anunciar como lista a que não tem o marcador do navegador.
              <ul key={index} role="list" className="marks space-y-1">
                {block.items.map((item, position) => (
                  <li key={position}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case "kv":
            return (
              <dl key={index} className="grid grid-cols-[fit-content(55%)_minmax(0,1fr)] gap-x-5 gap-y-1 [@container_(max-width:14em)]:grid-cols-1">
                {block.rows.map((row, position) => (
                  <div key={position} className="contents">
                    <dt className="text-ink-2">{row.label}</dt>
                    <dd className="font-semibold tabular-nums [overflow-wrap:anywhere]">
                      {renderInline(row.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            );
          case "p":
            return (
              <p key={index} className="whitespace-pre-wrap">
                {renderInline(block.text)}
                {index === blocks.length - 1 && stamp}
              </p>
            );
        }
      })}
      {!endsInText && stamp}
    </div>
  );
}
