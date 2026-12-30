import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const fixture = await browser.newPage({
    viewport: { width: 920, height: 190 },
  });
  await page.goto("http://127.0.0.1:4173/checkups");
  for (const [language, add, name] of [
    ["zh-Hant", "新增紀錄", "血糖"],
    ["zh-Hans", "添加记录", "血糖"],
  ]) {
    await page.locator("select.language").selectOption(language);
    await page.getByText(add, { exact: true }).click();
    await fixture.setContent(
      "<style>body{padding:40px;font:40px Arial}</style>" +
        name +
        " &nbsp; 92 &nbsp; mg/dL &nbsp; 70 - 99",
    );
    await page.locator("[type=file]").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: await fixture.screenshot(),
    });
    await page.locator("details pre").waitFor({ state: "attached" });
    console.log(language, await page.locator("pre").textContent());
    assert.deepEqual(
      await page
        .locator("[data-row] .fields input")
        .evaluateAll((nodes) => nodes.map((n) => n.value)),
      [name, "92", "mg/dL", "70", "99"],
    );
    await page.locator(".back-link").click();
  }
} finally {
  await browser.close();
}
