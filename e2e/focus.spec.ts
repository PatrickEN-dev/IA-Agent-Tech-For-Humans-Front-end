
import { expect, gate, SAFARI, test } from "./fixtures";

test("ir para a última mensagem pelo teclado não perde o foco", SAFARI, async ({ page, api, copy, home }) => {
  const history = Array.from({ length: 30 }, (_, index) => ({
    role: index % 2 ? ("assistant" as const) : ("user" as const),
    content: `Mensagem ${index}`,
  }));
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot(history));
  await page.goto(home);
  const log = page.getByRole("log");
  await expect(log).toContainText("Mensagem 29");
  await log.focus();
  await page.keyboard.press("Home");

  const button = page.getByRole("button", { name: copy.conversation.go_to_last });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveCount(0);
  await expect(log).toBeFocused();
});

test("dá para escrever a próxima mensagem enquanto a resposta não chega", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  const answer = gate();
  await api.on("unified/chat", async (route) => {
    await answer.opened;
    await route.fulfill({ json: api.limit() });
  });
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("primeira");
  await field.press("Enter");
  await field.pressSequentially("segunda");
  await field.press("Enter");

  await expect(field).toHaveValue("segunda");
  await expect(field).toBeFocused();
  expect(api.callsTo("unified/chat")).toHaveLength(1);
  answer.open();
  await expect(page.getByRole("log")).toContainText(/R\$\s500/);
  await expect(field).toHaveValue("segunda");
});
