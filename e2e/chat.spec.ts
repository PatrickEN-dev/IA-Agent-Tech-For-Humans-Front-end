import { expect, SAFARI, test } from "./fixtures";

test("o aviso de dados fictícios aparece antes da identificação", async ({ page, copy }) => {
  await page.goto("/");
  await expect(page.getByText(copy.composer.notice)).toBeVisible();
});

test.describe("máscaras no campo real", () => {
  for (const [typed, shown] of [
    ["criar conta", "criar conta"],
  ]) {
    test(`CPF: ${typed}`, async ({ page, copy }) => {
      await page.goto("/");
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await field.pressSequentially(typed);
      await expect(field).toHaveValue(shown);
    });
  }

  for (const [typed, sent] of [
    ["5/3/1990", "05/03/1990"],
    ["15/5/1990", "15/05/1990"],
    ["1990-05-15", "1990-05-15"],
    ["15051990", "15/05/1990"],
    ["5-3-90", "05-03-90"],
  ]) {
    test(`data: ${typed} chega inteira ao servidor`, async ({ page, api, copy }) => {
      await api.reply(
        "unified/init",
        api.response({ state: "collecting_birthdate", expects: "date" })
      );
      await page.goto("/");
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await expect(field).toHaveAttribute("placeholder", copy.composer.placeholder.date);
      await field.pressSequentially(typed);
      await field.press("Enter");
      await expect.poll(() => api.callsTo("unified/chat")[0]?.body.message).toBe(sent);
    });
  }
});

test("um texto colado longo demais não é cortado em silêncio", SAFARI, async ({
  page,
  api,
  clipboard,
  copy,
  home,
}) => {
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.click();
  const text = "a".repeat(999) + " 10 mil";
  await clipboard.paste(text);

  await expect(field).toHaveValue(text);
  await field.press("Enter");
  await expect(page.getByText(home === "/en" ? /1,000 characters/ : /1\.000 caracteres/)).toBeVisible();
  expect(api.callsTo("unified/chat")).toHaveLength(0);
});

test("o chat continua utilizável quando a demonstração está desligada", async ({
  page,
  api,
  copy,
}) => {
  await api.reply("demo/personas", {}, 404);
  await page.goto("/");

  await expect(page.getByRole("log")).toContainText("CPF");
  await expect(page.getByRole("button", { name: /Maria/ })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();
});
