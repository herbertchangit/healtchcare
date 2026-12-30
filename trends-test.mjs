import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(5000);
  const groups = [
    { id: "blood", name: "Haematology", translatedName: "血液學" },
    {
      id: "chem",
      name: "General Biochemistry",
      translatedName: "一般生物化學",
    },
  ];
  const tests = groups.map((group, i) => ({
    id: "t" + i,
    group,
    groupId: group.id,
    name: i ? "Glucose" : "Haemoglobin",
    translatedName: i ? "血糖" : "血紅素",
    unit: i ? "mmol/L" : "g/L",
    low: 1,
    high: 160,
  }));
  const result = (name, value, unit = "g/L") => ({
    name,
    value,
    unit,
    low: 1,
    high: 160,
  });
  const records = [
    [2026, []],
    [2025, [result("HGB", 140), result("Glucose", 5, "mmol/L")]],
    [2023, [result("HGB", 127), result("Example", 12)]],
    [2022, []],
  ].map(([year, results], i) => ({
    id: String(i),
    title: "Example",
    date: year + "-04-01",
    kind: i === 3 ? "Treatment" : "Checkup",
    details: { results, provider: "", notes: "", treatment: "" },
  }));
  await p.route("**/api/home", (route) =>
    route.fulfill({
      json: { name: "Demo", role: "MEMBER", notices: [], tests, records },
    }),
  );
  await p.goto("/trends");
  let bloodColor;
  for (const lang of ["en", "zh-Hant", "zh-Hans"]) {
    if (lang !== "en") await p.locator(".language").selectOption(lang);
    await p
      .locator('html[lang="' + lang + '"] .group-controls button')
      .first()
      .click();
    const filters = p.locator(".trend-filters select"),
      group = filters.first(),
      year = filters.last();
    const search = p.getByRole("searchbox"),
      cards = p.locator(".trends article");
    assert.equal(await cards.count(), 3);
    const sections = p.locator(".trend-group");
    assert.equal(await sections.count(), 3);
    const accents = await sections
      .locator(".trend-heading")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).color),
      );
    assert.equal(new Set(accents).size, 3);
    const blood = sections.filter({
      has: p.locator(".bar strong").filter({ hasText: "140" }),
    });
    const currentColor = await blood
      .locator(".trend-heading")
      .evaluate((node) => getComputedStyle(node).color);
    bloodColor ??= currentColor;
    assert.equal(currentColor, bloodColor);
    assert.deepEqual(
      await year
        .locator("option")
        .evaluateAll((options) => options.map((o) => o.value)),
      ["", "2025", "2023"],
    );
    await search.fill("血红蛋白");
    assert.equal(await sections.count(), 1);
    assert.equal(
      await sections
        .locator(".bar > div > div")
        .first()
        .evaluate((node) => getComputedStyle(node).backgroundColor),
      bloodColor,
    );
    assert.equal(await cards.count(), 1);
    assert.equal(await cards.locator(".bar").count(), 2);
    await group.selectOption("blood");
    await year.selectOption("2023");
    assert.deepEqual(await cards.locator(".bar strong").allTextContents(), [
      "127",
    ]);
    await year.selectOption("2025");
    assert.deepEqual(await cards.locator(".bar strong").allTextContents(), [
      "140",
    ]);
    await search.fill("gluc");
    assert.equal(await sections.count(), 0);
    assert.equal(await cards.count(), 0);
    await group.selectOption("chem");
    assert.deepEqual(await cards.locator(".bar strong").allTextContents(), [
      "5",
    ]);
    await p.locator(".trend-filters button").click();
    assert.equal(await cards.count(), 3);
    await group.selectOption("ungrouped");
    assert.equal(await cards.locator("h2 span").innerText(), "Example");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  tests.push({
    ...tests[0],
    id: "t3",
    name: "Example",
    translatedName: "示例",
  });
  records[1].details.urine = {
    notes: "",
    rows: [{ key: "colour", value: "Yellow", unit: "", reference: "" }],
  };
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.reload();
  await p.locator(".group-controls button").first().click();
  await p.locator(".trend-group .trends article").first().waitFor();
  assert.equal(await p.locator(".trend-group").count(), 3);
  assert.equal(
    await p.locator(".trend-group:has(article + article) article").count(),
    2,
  );
  assert.equal(
    await p
      .locator(".trend-heading span")
      .allTextContents()
      .then((values) => values.sort().join()),
    "1,1,2",
  );
  console.log(
    "Search, group, result years, chart filtering, reset, mobile and all languages passed",
  );
} finally {
  await browser.close();
}
