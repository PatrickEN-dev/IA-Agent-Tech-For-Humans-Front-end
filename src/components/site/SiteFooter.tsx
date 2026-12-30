import { ProjectByline } from "./ProjectLinks";

/** O fim das páginas fora da conversa: no celular é daqui que se vai de uma para a outra. */
export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-sm leading-relaxed">
      <ProjectByline />
    </footer>
  );
}
