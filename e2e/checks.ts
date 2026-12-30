import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** O que toda tela precisa passar, em qualquer largura e nos dois temas. */

/** Nada passa da borda: nem na página, nem na conversa, nem em uma janela aberta. */
export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("[role=log], dialog, dialog > div")].map(
      (box) => box.scrollWidth - box.clientWidth
    )
  );
  expect(Math.max(...overflow)).toBe(0);
}

/** O app da conversa ocupa a janela: se a página rola, a barra do topo sai da tela. */
export async function expectNoPageScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight
  );
  expect(extra).toBe(0);
}

export async function expectAccessible(page: Page) {
  // Sem as animações: no meio de uma entrada o texto ainda está claro, e o contraste sai errado.
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Nem as trocas de cor: um botão que acabou de ser liberado leva 150 ms para ficar legível.
  // O quadro antes da primeira conta é o que deixa o navegador começar uma troca que acabou de nascer.
  await page.evaluate(async () => {
    const transitions = () =>
      document.getAnimations().filter((animation) => animation instanceof CSSTransition);
    do {
      await new Promise(requestAnimationFrame);
      await Promise.allSettled(transitions().map((transition) => transition.finished));
    } while (transitions().length > 0);
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

export async function expectSound(page: Page) {
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
}
