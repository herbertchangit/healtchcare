import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(6000);
  await page.goto("/");
  const card = page.locator(".sign-in-window");
  await card.waitFor();
  assert.equal(await page.locator("nav,aside,.demo,.stats").count(), 0);
  await page.getByLabel("Email").fill("visitor@example.invalid");
  const start = await card.boundingBox();
  await page.waitForTimeout(14000);
  assert.deepEqual(await card.boundingBox(), start);
  await page
    .locator(".sign-in-window[data-idle=true]")
    .waitFor({ timeout: 2500 });
  await page.waitForTimeout(1300);
  assert.equal(
    await card.evaluate((el) => getComputedStyle(el).opacity),
    "0.5",
  );
  assert.notDeepEqual(await card.boundingBox(), start);
  await page.mouse.move(20, 20);
  await page.waitForTimeout(400);
  const stopped = await card.boundingBox();
  assert.equal(await card.evaluate((el) => getComputedStyle(el).opacity), "1");
  await page.waitForTimeout(350);
  assert.deepEqual(await card.boundingBox(), stopped);
  assert.equal(
    await page.getByLabel("Email").inputValue(),
    "visitor@example.invalid",
  );
  await page.getByRole("button", { name: "Create account" }).click();
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [740, 360],
  ]) {
    await page.setViewportSize({ width, height });
    for (const t of [0, 16800, 35280, 52920, 74760]) {
      await card.evaluate(
        (el, t) => (el.getAnimations()[0].currentTime = t),
        t,
      );
      const box = await card.boundingBox();
      assert(
        box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height,
      );
      assert(await card.evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
  }
  await page.getByText("Sign in instead").click();
  await page.locator(".language").selectOption("zh-Hant");
  await page.locator('html[lang="zh-Hant"] .sign-in-window').waitFor();
  console.log(
    "Idle timing, drift, opacity, activity, responsive bounds and language switch passed",
  );
} finally {
  await browser.close();
}
