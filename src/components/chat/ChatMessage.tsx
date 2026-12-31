"use client";

import type { ReactNode } from "react";
import { Unbroken } from "@/components/ui/Unbroken";
import { parseBlocks, splitBold } from "@/lib/blocks";
import { cn } from "@/lib/utils";
import type { ChatMessage as Message } from "@/types/chat";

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

function RichContent({ content }: { content: string }) {
  return (
    <div className="space-y-2.5">
      {parseBlocks(content).map((block, index) => {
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
            // O valor fica ao lado do rótulo, e não na outra ponta da linha: na largura desta coluna o olho
            // se perdia no caminho.
            return (
              <dl
                key={index}
                className="grid grid-cols-[fit-content(55%)_minmax(0,1fr)] gap-x-6 gap-y-1"
              >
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
              </p>
            );
        }
      })}
    </div>
  );
}

/**
 * O texto de uma mensagem, sem balão. O do banco é preto; o do cliente é azul, como o que ele escreve à mão.
 *
 * `lang` é o da mensagem: ela pode ter sido escrita antes de a interface trocar de idioma.
 */
export function ChatMessage({ message }: { message: Message }) {
  if (message.role === "assistant") {
    return (
      <div lang={message.locale} className="max-w-[35em] break-words">
        <RichContent content={message.content} />
      </div>
    );
  }
  return (
    <p
      lang={message.locale}
      className={cn(
        "max-w-[35em] whitespace-pre-wrap break-words font-semibold text-pen",
        // O risco não mexe no tamanho: a mensagem não anda quando a falha chega.
        message.status === "failed" &&
          "underline decoration-fail decoration-dashed underline-offset-[0.3em]"
      )}
    >
      {message.content}
    </p>
  );
}
