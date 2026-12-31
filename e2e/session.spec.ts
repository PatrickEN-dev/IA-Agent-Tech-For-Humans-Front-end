
import { expect, test } from "./fixtures";

test("uma conversa retomada sem mensagens ainda tem onde escrever", async ({ page, api, copy, home }) => {
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot([]));
  await page.goto(home);
  await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();
});
