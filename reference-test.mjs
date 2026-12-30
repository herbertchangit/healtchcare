import { chromium } from "playwright";
import assert from "node:assert/strict";
import { status } from "./model.ts";
const assay = { name: "EBV VCA IgA", unit: "AU/mL", low: 11.1, high: 12 };
const values = [2.2, 11.1, 12, 12.1];
const results = values.map((value) => ({ ...assay, value }));
const expected = ["Negative", "Equivocal", "Equivocal", "Positive"];
const bilingual = [
  "Negative/陰性",
  "Equivocal/不確定",
  "Equivocal/不確定",
  "Positive/陽性",
];
assert.deepEqual(results.map(status), expected);
for (const name of ["EBV VCA IgG", "EBV VCA IgM", "Other"])
  assert.equal(status({ ...results[0], name }), "Low");
assert.equal(status({ ...results[0], unit: "U/mL" }), "Low");
assert.equal(status({ ...results[0], low: 1 }), "In range");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(5000);
  await p.route("**/api/home", (route) =>
    route.fulfill({
      json: {
        name: "Demo",
        role: "MEMBER",
        notices: [],
        tests: [
          { ...assay, id: "example", translatedName: "EB病毒壳抗原IgA抗体" },
        ],
        records: [
          {
            id: "demo",
            title: "Example",
            kind: "Checkup",
            date: "2025-01-01",
            details: { provider: "", treatment: "", notes: "", results },
          },
        ],
      },
    }),
  );
  await p.goto("/checkups/demo");
  await p.locator(".group-controls button").first().click();
  const badges = p.locator(".checkup-table em");
  await badges.first().waitFor();
  assert.deepEqual(await badges.allTextContents(), bilingual);
  assert.match(
    await p.locator(".vca-range").first().textContent(),
    /Negative\/陰性 < 11.1 .*Equivocal\/不確定 11.1–12.0 .*Positive\/陽性 > 12.0 AU\/mL/,
  );
  await p.locator(".checkup-heading button").click();
  await p.locator(".result-group:has(.edit-results) summary").first().click();
  const heads = p.locator(".edit-results th");
  await heads.first().waitFor();
  assert.deepEqual(await badges.allTextContents(), bilingual);
  for (const width of [390, 320, 800, 1280]) {
    await p.setViewportSize({ width, height: 844 });
    for (let i = 0; i < 6; i++) await heads.nth(i).getByRole("button").click();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await heads.last().getByRole("button").click();
  assert.deepEqual(await badges.allTextContents(), bilingual.slice().reverse());
  await p.locator("[name=value1]").fill("11.4");
  assert.equal(
    await p.locator("[data-row='1'] em").textContent(),
    "Equivocal/不確定",
  );
  await p.locator(".language").selectOption("zh-Hant");
  await p
    .locator('html[lang="zh-Hant"] .result-group:has(.edit-results) summary')
    .first()
    .click();
  await p.locator('html[lang="zh-Hant"] .edit-results em').first().waitFor();
  assert.deepEqual(await badges.allTextContents(), bilingual);
  await p.locator(".language").selectOption("zh-Hans");
  await p
    .locator('html[lang="zh-Hans"] .result-group:has(.edit-results) summary')
    .first()
    .click();
  assert.deepEqual(await badges.allTextContents(), [
    "Negative/阴性",
    "Equivocal/不确定",
    "Equivocal/不确定",
    "Positive/阳性",
  ]);
  console.log(
    "Assay boundaries, other assays, editable headers, status sorting, mobile and translation passed",
  );
} finally {
  await browser.close();
}
