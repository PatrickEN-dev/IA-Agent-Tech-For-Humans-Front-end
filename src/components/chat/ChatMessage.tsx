"use client";

import type { ReactNode } from "react";
import { Unbroken } from "@/components/ui/Unbroken";
import { parseBlocks } from "@/lib/blocks";
import { cn } from "@/lib/utils";
import type { ChatMessage as Message } from "@/types/chat";

function renderInline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-semibold">
        <Unbroken>{part.slice(2, -2)}</Unbroken>
      </strong>
    ) : (
      <Unbroken key={index}>{part}</Unbroken>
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
              <ul key={index} className="list-disc space-y-1 pl-5 marker:text-ink-muted">
                {block.items.map((item, position) => (
                  <li key={position}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case "kv":
            // Tabela de dados simples: sem caixa dentro de caixa. No começo ou no fim do balão a
            // borda dele já faz a linha de fora.
            return (
              <dl
                key={index}
                className="divide-y divide-line border-y border-line first:-mt-1.5 first:border-t-0 last:-mb-1.5 last:border-b-0"
              >
                {block.rows.map((row, position) => (
                  <div key={position} className="flex items-baseline justify-between gap-4 py-1.5">
                    <dt className="max-w-[55%] shrink-0 text-ink-muted">{row.label}</dt>
                    <dd className="min-w-0 text-right font-semibold tabular-nums text-ink [overflow-wrap:anywhere]">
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

/** O balão. `lang` é o da mensagem: ela pode ter sido escrita antes de a interface trocar de idioma. */
export function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div
      lang={message.locale}
      className={cn(
        "max-w-full break-words rounded border px-4 py-3 text-sm leading-relaxed text-ink",
        isUser ? "border-navy-ink/20 bg-navy-tint" : "border-line bg-surface",
        isUser && message.status === "failed" && "border-dashed border-danger/60"
      )}
    >
      {isUser ? (
        <p className="whitespace-pre-wrap">{message.content}</p>
      ) : (
        <RichContent content={message.content} />
      )}
    </div>
  );
}
