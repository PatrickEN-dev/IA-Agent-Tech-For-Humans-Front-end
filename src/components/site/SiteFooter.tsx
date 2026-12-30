import { TEXT_LINK } from "./links";
import { OtherPages, ProjectByline, type PageId } from "./ProjectLinks";

/** O fim das páginas fora da conversa: no celular é daqui que se vai de uma para a outra. */
export function SiteFooter({ current }: { current: PageId }) {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-4 pb-8 pt-5 text-sm leading-relaxed">
      <ProjectByline />
      <ul className="flex flex-wrap gap-x-5">
        <OtherPages current={current} className={`${TEXT_LINK} inline-block py-2.5`} />
      </ul>
    </footer>
  );
}
