import type { ReactNode } from "react";

interface FullPageNoticeProps {
  title: string;
  text: string;
  /** Um alerta é lido na hora pelo leitor de tela. Serve à falha, e não a um endereço errado. */
  role?: "alert";
  /** A saída. */
  children: ReactNode;
}

/** Uma página inteira para dizer uma coisa só: endereço que não existe, ou tela que falhou. */
export function FullPageNotice({ title, text, role, children }: FullPageNoticeProps) {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4">
      <div className="w-full max-w-md rounded border border-line bg-surface p-6" role={role}>
        <h1 className="text-lg font-semibold text-ink">{title}</h1>
        <p className="mb-4 mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
        {children}
      </div>
    </main>
  );
}
