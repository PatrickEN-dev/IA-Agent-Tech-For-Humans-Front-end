import { ProjectCredits, type PageId } from "./ProjectLinks";

/** O fim das páginas fora da conversa: no celular é daqui que se vai de uma para a outra. */
export function SiteFooter({ current }: { current: PageId }) {
  return (
    <footer className="mt-auto border-t border-line px-gutter py-6">
      <ProjectCredits page={current === "how" ? "desk" : "how"} />
    </footer>
  );
}
