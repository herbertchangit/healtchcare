import { chromium } from "playwright";
import assert from "node:assert/strict";
import { catalogNames, testLabel } from "./test-names.ts";
const tests = [
  {
    name: "Haemoglobin",
    translatedName: "血紅素",
    unit: "g/L",
    low: 110,
    high: 160,
  },
  { name: "Calcium", translatedName: "鈣", unit: "mmol/L" },
  { name: "Corrected Calcium", translatedName: "校正鈣", unit: "mmol/L" },
  { name: "Custom", translatedName: "甲", unit: "U", low: 1, high: 25 },
  { name: "Custom", translatedName: "乙", unit: "mU", low: 5, high: 30 },
];
const { display } = catalogNames(tests, "zh-Hant");
assert.equal(display({ name: "血紅素", unit: "g/L" }), "Haemoglobin/血紅素");
assert.equal(display({ name: "乙", unit: "mU" }), "Custom/乙");
assert.equal(
  testLabel({ name: "N:L Ratio", translatedName: "nil" }, "en"),
  "N:L Ratio/嗜中性球與淋巴球比值",
);
assert.equal(display({ name: "custom", unit: "mU" }), "custom/乙");
assert.equal(display({ name: "custom", unit: "other" }), "custom");
assert.equal(
  display({ name: "Adjusted calcium", unit: "mmol/L" }),
  "Adjusted calcium/校正鈣",
);
const results = ["hGb", "Custom", "Not in catalog"].map((name, i) => ({
  name,
  unit: i ? "U" : "g/L",
  value: 12,
  low: 1,
  high: 18,
}));
const record = {
  id: "synthetic",
  kind: "Checkup",
  date: "2025-05-01",
  title: "Example",
  details: { results, notes: "", treatment: "", provider: "" },
};
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(6000);
  await page.route("**/api/home", (route) =>
    route.fulfill({
      json: {
        name: "Synthetic",
        role: "MEMBER",
        tests,
        records: [record],
        notices: [],
      },
    }),
  );
  for (const [lang, label, custom] of [
    ["zh-Hant", "hGb/血紅素", "Custom/甲"],
    ["zh-Hans", "hGb/血红蛋白", "Custom/甲"],
    ["en", "hGb/血紅素", "Custom/甲"],
  ]) {
    await page.goto("/checkups");
    await page.locator("select.language").selectOption(lang);
    await page.locator('html[lang="' + lang + '"] .row').waitFor();
    assert((await page.locator(".row").innerText()).includes(label));
    for (const query of ["血紅素", "血红蛋白", "Haemoglobin", "hGb"]) {
      await page.getByRole("searchbox").fill(query);
      assert.equal(await page.locator(".row").count(), 1);
    }
    await page.locator(".row").click();
    assert.deepEqual(
      await page.locator(".record-page .result strong").allTextContents(),
      [label, custom, "Not in catalog"],
    );
    await page.getByRole("searchbox").fill("血紅素");
    assert.equal(await page.locator(".result strong").innerText(), label);
    await page.locator(".result-filters button").click();
    assert.equal(await page.locator(".result").count(), 3);
    await page.locator(".checkup-heading button").click();
    await page
      .locator(".result-group:has(.edit-results) summary")
      .first()
      .click();
    await page.locator(".test-entry summary").click();
    assert.equal(await page.locator("[name=name1]").inputValue(), "hGb");
    const rows = page.locator("[data-row]");
    assert.equal(await rows.locator(".catalog-match").count(), 2);
    assert.equal(
      await rows.nth(2).locator(".unmatched-test button").count(),
      1,
    );
    const edited = rows.nth(2);
    await edited.locator("[name=name3]").fill(" 甲 ");
    await edited.locator(".catalog-match").waitFor();
    await edited.locator("[name=unit3]").fill("mg");
    await edited.locator(".catalog-warning").waitFor();
    assert.equal(await edited.locator(".unmatched-test").count(), 0);
    await edited.locator("[name=name3]").fill("Unknown test");
    await edited.locator(".unmatched-test button").waitFor();
    assert.equal(await edited.locator("[name=value3]").inputValue(), "12");
    const draft = page.locator(".test-entry");
    const draftName = draft.locator("[name=draftname]");
    await draft.locator("[name=draftvalue]").fill("123");
    await draftName.fill("hGB");
    await draft
      .getByRole("option")
      .filter({ hasText: "Haemoglobin" })
      .and(draft.locator("li"))
      .waitFor();
    await draftName.press("ArrowDown");
    await draftName.press("Enter");
    const values = (row) =>
      row
        .locator(".fields input")
        .evaluateAll((inputs) => inputs.map((input) => input.value));
    assert.deepEqual(await values(draft), [
      "Haemoglobin",
      "123",
      "g/L",
      "110",
      "160",
    ]);
    const name = edited.locator("[name=name3]");
    await edited.locator("[name=unit3]").fill("");
    await edited.locator("[name=low3]").fill("0");
    await edited.locator("[name=high3]").fill("");
    await name.fill("usto");
    assert.equal(await edited.getByRole("option").count(), 2);
    await edited.getByRole("option").filter({ hasText: "mU" }).click();
    assert.deepEqual(await values(edited), ["Custom", "12", "mU", "0", "30"]);
    await edited.locator("[name=high3]").fill("");
    await name.fill("血红");
    await edited.getByRole("option").click();
    assert.deepEqual(await values(edited), [
      "Haemoglobin",
      "12",
      "mU",
      "0",
      "",
    ]);
    await name.fill("甲");
    await name.press("Escape");
    assert.equal(await edited.getByRole("listbox").count(), 0);
    assert.equal(await name.inputValue(), "甲");
    if (lang !== "en")
      await page
        .locator("[data-row]")
        .first()
        .getByText(label, { exact: true })
        .waitFor();
    await page.goto("/trends");
    await page.locator(".group-controls button").first().click();
    await page
      .locator(".trends h2 span")
      .getByText(label, { exact: true })
      .or(page.locator(".trends h2 span").filter({ hasText: label }))
      .first()
      .waitFor();
    await page.goto("/");
    await page.locator(".group-controls button").first().click();
    await page
      .locator(".result strong")
      .filter({ hasText: label })
      .first()
      .waitFor();
  }
  console.log(
    "Catalog matching, search, original edit names, history, overview and trends passed in all languages",
  );
} finally {
  await browser.close();
}
