import "dotenv/config";
import { checkGroups } from "./check-groups.mjs";
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const browser = await chromium.launch({ channel: "chrome" });
const baseURL = "http://127.0.0.1:4173";
const seed = crypto.randomUUID(),
  email = seed + "@example.invalid",
  password = crypto.randomUUID(),
  name = "Synthetic" + seed.slice(0, 8);
const headers = { "X-Care": "1" };
const p = await browser.newPage({
  baseURL,
  viewport: { width: 390, height: 844 },
});
const a = await browser.newPage({ baseURL });
p.setDefaultTimeout(8000);
a.setDefaultTimeout(8000);
try {
  await db.user.create({
    data: {
      name: "Demo admin",
      role: "ADMIN",
      email: "admin" + email,
      password: await bcrypt.hash(password, 12),
    },
  });
  await a.request.post("/api/login", {
    headers,
    data: { email: "admin" + email, password },
  });
  await p.request.post("/api/register", {
    headers,
    data: { name: "Demo", email, password },
  });
  const fixture = await browser.newPage();
  await fixture.setContent(
    "<p>HGB 144</p><p>Calcium 2.2 mmol/L 1.8 - 2.9</p><p>" +
      name +
      " 12 U 5 - 15</p>",
  );
  await p.goto("/checkups");
  await p.getByText("Add record", { exact: true }).click();
  await p.waitForURL("**/checkups/new");
  await checkGroups(p);
  const measurements = {
    height: 170,
    weight: 68,
    systolic: 120,
    diastolic: 80,
    pulse: 72,
    spo2: 98,
  };
  for (const [field, value] of Object.entries(measurements)) {
    await p.locator('[name="' + field + '"]').fill(String(value));
  }
  assert.equal(await p.locator("[name=bmi]").inputValue(), "23.5");
  assert.equal(await p.locator("dialog").count(), 0);
  await p.locator("[type=file]").setInputFiles({
    name: "report.pdf",
    mimeType: "application/pdf",
    buffer: await fixture.pdf(),
  });
  await p.getByText("Add new test", { exact: true }).waitFor();
  assert.equal(await p.locator("[data-row] .fields").count(), 3);
  const read = (i) =>
    p
      .locator("[data-row] .fields")
      .nth(i)
      .locator("input")
      .evaluateAll((nodes) => nodes.map((n) => n.value));
  const catalog = (await (await p.request.get("/api/home")).json()).tests;
  const hb = catalog.find((t) => t.name === "Haemoglobin");
  assert.deepEqual(await read(0), [
    "HGB",
    "144",
    hb.unit,
    String(hb.low),
    String(hb.high),
  ]);
  assert.deepEqual(await read(1), ["Calcium", "2.2", "mmol/L", "1.8", "2.9"]);
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.getByText("Add new test", { exact: true }).click();
  await p.getByLabel("Translated name").fill("示範");
  await p.getByText("Add to catalog", { exact: true }).click();
  await p.getByText(/pending admin review/).waitFor();
  assert(!(await db.labTest.count({ where: { name } })));
  assert.equal((await p.request.get("/api/admin/pending-tests")).status(), 403);
  await a.goto("/admin");
  await a.getByRole("button", { name: "Tests", exact: true }).click();
  await a
    .locator(".admin-row")
    .filter({ hasText: name })
    .getByText("Approve")
    .click();
  await a
    .locator(".result-group .admin-row")
    .filter({ hasText: name })
    .waitFor({ state: "attached" });
  await a.getByRole("button", { name: "Expand All" }).click();
  await a
    .locator(".admin-row")
    .filter({ hasText: name })
    .getByText("Edit", { exact: true })
    .waitFor();
  assert.equal(await db.labTest.count({ where: { name } }), 1);
  await p.getByLabel("Report title").fill("Catalog demo");
  const fold = async () => {
    const sections = p.locator("details.checkup-section:not(.urine-panel)");
    assert.equal(await sections.count(), 3);
    for (let i = 0; i < 3; i++)
      await sections.nth(i).locator(":scope > summary").click();
    assert.equal(await p.locator("details.checkup-section[open]").count(), 0);
  };
  const search = p.locator(".result-filters input");
  const group = p.locator(".result-filters select");
  const visible = p.locator("[data-row]:visible");
  await fold();
  await p.getByRole("checkbox").check();
  const valueSort = p.locator(".edit-results th").nth(1).getByRole("button");
  const sortedValues = () =>
    visible
      .locator("input[name^=value]")
      .evaluateAll((inputs) => inputs.map((input) => input.value));
  await valueSort.click();
  assert.deepEqual(await sortedValues(), ["144", "2.2", "12"]);
  await valueSort.click();
  assert.deepEqual(await sortedValues(), ["144", "2.2", "12"]);
  await search.fill("血紅素");
  assert.equal(await visible.count(), 1);
  await group.selectOption(hb.groupId ?? "ungrouped");
  assert.equal(await visible.count(), 1);
  await search.fill("unmatched-search");
  await p.getByText("No results match these filters.").waitFor();
  assert(await p.getByRole("checkbox").isChecked());
  await p.getByText("Clear filters").click();
  assert.equal(await visible.count(), 3);
  await search.fill("calcium");
  await p.getByRole("button", { name: "Collapse All" }).click();
  await p.getByText("Save record").click();
  await p.waitForURL("**/checkups");
  await p.getByText("Catalog demo", { exact: true }).click();
  await checkGroups(p);
  await p.locator(".record-page .result").first().waitFor();
  assert.match(await p.locator("dl.vitals").innerText(), /120\/80/);
  const summary = p.locator(".view-summary summary");
  await summary.click();
  assert(await p.locator("dl.vitals").isHidden());
  await search.fill("血红蛋白");
  await group.selectOption(hb.groupId ?? "ungrouped");
  assert.equal(await p.locator(".result strong").innerText(), "HGB/血紅素");
  await search.fill("no-match");
  await p.getByText("No results match these filters.").waitFor();
  await p.getByText("Clear filters").click();
  assert.equal(await p.locator(".result").count(), 3);
  assert(await p.locator("dl.vitals").isHidden());
  await summary.click();
  assert(await p.locator("dl.vitals").isVisible());
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: 844 });
    const heading = await p.locator(".checkup-heading").boundingBox();
    const button = await p.locator(".checkup-heading button").boundingBox();
    assert(
      Math.abs(heading.x + heading.width - button.x - button.width) < 2 &&
        Math.abs(button.y - heading.y) < 2,
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.equal(await p.locator("dialog").count(), 0);
  await p.getByRole("button", { name: "Edit checkup" }).click();
  await p.waitForURL("**/edit");
  await p.reload();
  await p.locator(".result-group summary").first().click();
  await p.locator(".report-summary summary").click();
  await p.locator(".test-entry summary").click();
  await p.locator("[data-row] .fields").first().waitFor();
  assert.equal(await p.locator("[name=bmi]").inputValue(), "23.5");
  await p.locator("[name=weight]").fill("70");
  assert.equal(await p.locator(".results-heading button").count(), 0);
  assert.equal(await p.locator("[name=bmi]").inputValue(), "24.2");
  await p.locator("[name=draftname]").fill("Pending");
  await p.locator(".test-entry .unmatched-test").waitFor();
  await p.locator(".test-entry details > summary").click();
  await p.getByText("Save changes").click();
  await p.locator(".test-entry [role=alert]").waitFor();
  await p.getByText("Clear", { exact: true }).click();
  const first = p.locator('[data-row="1"]');
  await first.locator(".catalog-match").waitFor();
  const proposed = name + "Edit";
  await first.locator("[name=name1]").fill(proposed);
  await first.getByText("Add new test", { exact: true }).click();
  await first.getByLabel("Translated name").fill("新項目");
  await first.getByText("Add to catalog", { exact: true }).click();
  await first.getByText(/pending admin review/).waitFor();
  assert.equal(await db.pendingTest.count({ where: { name: proposed } }), 1);
  assert.equal(await first.locator("[name=value1]").inputValue(), "144");
  await first.locator("[name=name1]").fill("HGB");
  await first.getByText(/Catalog match/).waitFor();
  assert.equal(await p.locator("dialog").count(), 0);
  assert.equal(await p.locator("[data-row] .fields").count(), 3);
  await first.locator("[name=name1]").blur();
  await p.locator("[name=name1]").waitFor();
  if (!(await p.locator("[name=value2]").isVisible()))
    await p.locator(".result-group:has([name=value2]) summary").click();
  await p.locator("[name=value2]").fill("");
  await p.locator(".results-heading button").waitFor();
  await search.fill("HGB");
  await p.getByRole("button", { name: "Collapse All" }).click();
  await p.getByRole("button", { name: "Save changes" }).click();
  await p.locator("[name=value2]").waitFor();
  await p.locator("[name=value2]").fill("2.4");
  assert.deepEqual(await sortedValues(), ["2.4"]);
  await search.fill("HGB");
  assert.equal(await visible.count(), 1);
  await p.getByRole("button", { name: "Save changes" }).click();
  await p.waitForURL("**/checkups");
  const saved = (await (await p.request.get("/api/home")).json()).records[0];
  assert.deepEqual(saved.details.results[1], {
    name: "Calcium",
    value: 2.4,
    unit: "mmol/L",
    low: 1.8,
    high: 2.9,
  });
  assert.deepEqual(
    saved.details.results.map((r) => r.value),
    [144, 2.4, 12],
  );
  assert.deepEqual(saved.details.vitals, {
    ...measurements,
    weight: 70,
    bmi: 24.2,
  });
  await p.getByText("Add record", { exact: true }).click();
  await p.getByLabel("Report title").fill("Summary only");
  await p.locator("[name=bmi]").fill("21");
  await p.getByText("Save record").click();
  await p.getByText("Summary only", { exact: true }).click();
  assert.match(await p.locator("dl.vitals").innerText(), /21/);
  console.log(
    "Routed add/view/edit, mobile layout, missing data, report precedence and new test approval passed",
  );
} finally {
  const records = await db.record.findMany({ where: { user: { email } } });
  for (const r of records)
    await p.request.delete("/api/records/" + r.id, { headers });
  await browser.close();
  await db.user.deleteMany({
    where: { email: { in: [email, "admin" + email] } },
  });
  await db.labTest.deleteMany({ where: { name } });
  await db.$disconnect();
}
