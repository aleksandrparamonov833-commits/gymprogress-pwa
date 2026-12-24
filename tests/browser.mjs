import { chromium, webkit } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const server = await preview({ preview: { host: "127.0.0.1", port: 4193 } });
let browser;
try {
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({ channel: "msedge" });
  const ctx = await browser.newContext({
    viewport: { width: 402, height: 874 },
    isMobile: true,
    hasTouch: true,
    locale: "ru-RU",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const click = async (name) =>
    p
      .getByText(name, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  const visible = async (s) =>
    p.getByText(s, { exact: true }).filter({ visible: true }).first().waitFor();
  const layout = async () =>
    assert(
      await p.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("main,section,dialog,.modal"),
        ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
    );
  await p.goto(server.resolvedUrls.local[0]);
  await visible("День А");
  await layout();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.screenshot({ path: ".playwright/training.png" });
  const card = p.locator("main:visible section").first();
  await card.locator("input").first().fill("60");
  await card.locator("input").last().fill("8");
  await card.getByRole("checkbox").click();
  await ctx.setOffline(true);
  await p.reload();
  await card.locator(".sets button").filter({ hasText: "60 × 8" }).waitFor();
  await card.getByRole("checkbox").click();
  await card.getByRole("checkbox").click();
  await visible(
    "8 повт. — в пределах цели (6–8). На следующий подход оставь 60 кг.",
  );
  await p.locator("textarea").fill("Тест");
  await click("Завершить");
  await click("История");
  await visible("1440 кг");
  await click("Посмотреть подходы");
  await visible("Тест");
  await click("Прогресс");
  await visible("76 кг");
  await p.locator("main:visible input").fill("75,5");
  await click("+ Добавить");
  await visible("75.5 кг");
  await layout();
  await click("База");
  await click("Приседания со штангой");
  await visible("Изменить упражнение");
  await layout();
  await p.screenshot({ path: ".playwright/editor.png" });
  await click("Отмена");
  await click("Программы");
  await click("+ Создать программу");
  await p.locator("dialog input").first().fill("Тестовый день");
  await click("+ Создать упражнение");
  await p
    .locator("dialog")
    .last()
    .locator("input")
    .first()
    .fill("Тестовое упражнение");
  await p.locator("dialog").last().getByText("Сохранить").click();
  await p.locator("dialog").getByText("Сохранить").click();
  await visible("Тестовый день");
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("Экспорт JSON"),
  ]);
  const buffer = await readFile(await download.path());
  assert.equal(JSON.parse(buffer).sessions.length, 1);
  await click("История");
  await click("Удалить тренировку");
  await p.locator("dialog").getByText("Удалить", { exact: true }).click();
  await visible("Сохранённых тренировок пока нет.");
  await click("База");
  await p.locator("input[type=file]").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer,
  });
  await click("Восстановить");
  await p.waitForLoadState();
  await visible("Тестовый день");
  await click("История");
  await visible("1440 кг");
  await click("База");
  await p.getByLabel("Секунды").fill("2");
  await click("Сохранить");
  await click("Тренировка");
  await card.locator("input").first().fill("20,5");
  await card.getByRole("checkbox").click();
  await visible("Отдых завершён");
  await click("Закрыть");
  await card.locator(".sets button").click();
  await card.locator("input").first().fill("22");
  assert(await p.getByText("Завершить", { exact: true }).isDisabled());
  await click("Обновить № 1");
  await card.locator(".sets button").filter({ hasText: "22 × 6" }).waitFor();
  await click("База");
  await click("Тестовое упражнение");
  await p.locator("dialog").getByText("Удалить", { exact: true }).click();
  await p
    .locator("dialog")
    .last()
    .getByText("Удалить", { exact: true })
    .click();
  await click("Тренировка");
  await visible("В программе пока нет упражнений");
  await p.setViewportSize({ width: 320, height: 640 });
  await click("Программы  ▾");
  await click("День А");
  await layout();
  assert.equal(await card.locator("input").first().inputValue(), "62.5");
  const weight = card.locator("input").first();
  const reps = card.locator("input").last();
  await weight.fill("25");
  for (const next of ["27.5", "30"]) {
    await reps.fill("11");
    await card.getByRole("checkbox").click();
    await visible(
      `11 повт. — выше цели (6–8). На следующий подход поставь ${next} кг.`,
    );
    assert.equal(await weight.inputValue(), next);
    assert.equal(await reps.inputValue(), "7");
  }
  await reps.fill("5");
  await card.getByRole("checkbox").click();
  await visible("5 повт. — ниже цели (6–8). На следующий подход оставь 30 кг.");
  assert.equal(await weight.inputValue(), "30");
  await layout();
  assert.deepEqual(errors, []);
  console.log("OK: workout, offline reload, charts, catalog, JSON restore");
} finally {
  await browser?.close();
  await server.close();
}
