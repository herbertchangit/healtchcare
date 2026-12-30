import { chromium } from "playwright";
import { checkGroups } from "./check-groups.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ baseURL: "http://127.0.0.1:4173" });
  p.setDefaultTimeout(6000);
  const results = [
    { name: "Zeta", value: 12, unit: "U", low: 10, high: 15 },
    { name: "Alpha", value: 2, unit: "mg/L", low: 3, high: 4 },
    { name: "Beta", value: 100, unit: "g/L", low: 1, high: 20 },
  ];
  const tests = results.map((r, i) => ({
    ...r,
    id: String(i),
    translatedName: ["甲", "乙", "丙"][i],
    groupId: i === 0 ? null : "g",
    group: i === 0 ? null : { id: "g", name: "Blood", translatedName: "血" },
  }));
  await p.route("**/api/home", (route) =>
    route.fulfill({
      json: {
        name: "Demo",
        role: "MEMBER",
        notices: [],
        tests,
        records: [
          {
            id: "demo",
            title: "Report",
            kind: "Checkup",
            date: "2025-01-01",
            details: { provider: "", treatment: "", notes: "", results },
          },
        ],
      },
    }),
  );
  await p.goto("/checkups/demo");
  const heads = p.getByRole("columnheader");
  await checkGroups(p);
  await heads.first().waitFor();
  const values = () => p.locator(".result b").allTextContents();
  assert.deepEqual(await values(), ["2", "100", "12"]);
  assert.deepEqual(await p.locator(".result em").allTextContents(), [
    "Low/偏低",
    "High/偏高",
    "In range/範圍內",
  ]);
  const sections = p.locator(".result-group");
  assert.deepEqual(
    await sections.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute("aria-label")),
    ),
    ["Blood/血", "Ungrouped/未分組"],
  );
  assert.deepEqual(
    await sections.locator(".trend-heading span").allTextContents(),
    ["2", "1"],
  );
  const colors = await sections
    .locator(".trend-heading")
    .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).color));
  assert.equal(new Set(colors).size, 2);
  for (const [index, order] of [
    [0, [2, 100]],
    [1, [2, 100]],
    [2, [100, 2]],
    [3, [100, 2]],
    [4, [2, 100]],
    [5, [2, 100]],
  ]) {
    const head = heads.nth(index);
    await head.getByRole("button").click();
    assert.equal(await head.getAttribute("aria-sort"), "ascending");
    const sorted = order.map(String);
    assert.deepEqual(await values(), [...sorted, "12"]);
    await head.getByRole("button").click();
    assert.equal(await head.getAttribute("aria-sort"), "descending");
    assert.deepEqual(await values(), [...sorted.reverse(), "12"]);
  }
  await p.locator(".result-filters select").selectOption("g");
  assert.deepEqual(await values(), ["100", "2"]);
  await p.getByRole("searchbox").fill("alpha");
  assert.deepEqual(await values(), ["2"]);
  await p.locator(".result-filters button").click();
  assert.deepEqual(await values(), ["100", "2", "12"]);
  for (const width of [1280, 800, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (let i = 0; i < 6; i++) {
      const header = await heads.nth(i).boundingBox(),
        cell = await p
          .locator("tbody tr")
          .first()
          .locator("td")
          .nth(i)
          .boundingBox();
      assert(Math.abs(header.x - cell.x) < 9);
    }
  }
  for (const [url, selector] of [
    ["/", ".result-group"],
    ["/trends", ".trend-group"],
    ["/checkups/demo/edit", ".result-group"],
  ]) {
    await p.goto(url);
    if (url.endsWith("/edit")) {
      const groups = p.locator("details.result-group");
      await groups.first().waitFor();
      assert.equal(await p.locator("form details[open]").count(), 0);
      assert.equal(
        await p.getByRole("button", { name: "Expand All" }).count(),
        0,
      );
      await groups.first().locator("summary").click();
      await groups.last().locator("summary").click();
      assert.equal(await p.locator("details.result-group[open]").count(), 1);
      await p.locator(".test-entry summary").click();
      for (const [key, value] of Object.entries({
        name: "Zeta",
        unit: "U",
        low: "10",
        high: "15",
        value: "13",
      })) {
        await p.locator("[name=draft" + key + "]").fill(value);
      }
      await p.getByRole("button", { name: "Add test", exact: true }).click();
      await p.locator(".results-heading button").waitFor();
      assert.equal(
        await groups.first().getAttribute("aria-label"),
        "Ungrouped/未分組",
      );
      assert.equal(
        await groups.first().locator("[name^=value]").first().inputValue(),
        "13",
      );
      assert.equal(await p.locator("details.result-group[open]").count(), 1);
      assert(await groups.first().locator("table").isVisible());
      assert.equal(
        await p.getByRole("button", { name: "Save changes" }).count(),
        1,
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    } else await checkGroups(p);
    for (const [i, name] of ["Blood/血", "Ungrouped/未分組"].entries()) {
      const heading = p.locator(
        selector + '[aria-label="' + name + '"] .trend-heading',
      );
      assert.equal(
        await heading.evaluate((n) => getComputedStyle(n).color),
        colors[i],
      );
    }
  }
  await p.goto("/checkups/demo");
  await p.locator(".language").selectOption("zh-Hant");
  await p
    .locator('html[lang="zh-Hant"] .group-controls button')
    .first()
    .click();
  await heads.nth(1).getByRole("button").click();
  assert.deepEqual(await values(), ["2", "100", "12"]);
  console.log(
    "All six columns, numeric and reverse order, filters, Chinese and responsive alignment passed",
  );
} finally {
  await browser.close();
}
