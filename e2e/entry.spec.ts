
import { expect, test } from "./fixtures";

test("um servidor que responde 503 enquanto acorda não vira erro na tela", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/init", {}, 503);
  await page.clock.install();
  await page.goto(`${home}?scene=denial`);
  await expect.poll(() => api.callsTo("unified/init").length).toBe(1);
  for (let calls = 2; calls <= 6; calls++) {
    await page.clock.runFor(4_500);
    await expect.poll(() => api.callsTo("unified/init").length).toBeGreaterThanOrEqual(calls);
  }
  await expect(page.getByText(copy.entry.wake.text)).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: copy.errors.init })).toHaveCount(0);

  await api.reply("unified/init", api.response());
  await page.clock.runFor(4_500);
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
});
