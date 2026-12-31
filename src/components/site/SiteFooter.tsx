import { OtherPages, ProjectByline, type PageId } from "./ProjectLinks";

/** O fim das páginas fora da conversa: no celular é daqui que se vai de uma para a outra. */
export function SiteFooter({ current }: { current: PageId }) {
  return (
    <footer className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-gutter pb-8 pt-5">
      <ProjectByline />
      <ul className="flex flex-wrap gap-x-6 text-sm">
        <OtherPages current={current} />
      </ul>
    </footer>
  );
}
