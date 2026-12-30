import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const db = new PrismaClient();
const baseURL = "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "chrome" });
const prefix = crypto.randomUUID();
const email = prefix + "@example.invalid";
const password = crypto.randomUUID();
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1340, height: 880 },
  });
  page.on("pageerror", console.error);
  await page.goto("/");
  await page.locator(".sign-in-window").waitFor({ timeout: 8000 });
  for (const [width, height] of [
    [1340, 880],
    [390, 844],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({
      path: (process.env.TEMP || "/tmp") + "/care" + width + ".png",
    });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await page.getByText("Create account", { exact: true }).click();
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Hello, Test").waitFor({ timeout: 6000 });
  const fixture = await browser.newPage();
  await fixture.setContent(
    "<p>Sample report</p><p>Glucose 87 mg/dL 70 - 99</p>",
  );
  const original = await fixture.pdf();
  await fixture.setContent("<p>Supplement</p><p>Protein 6.8 g/dL 6-8</p>");
  const extra = await fixture.pdf();
  await fixture.setContent(
    "<p>Visit date: 2025-03-07</p><p>Clinic: South clinic</p><p>Treatment: Follow-up review</p><p>Notes: Synthetic visit</p>",
  );
  const followup = await fixture.pdf();
  await fixture.close();
  await page.getByText("Add record").click();
  await page.getByLabel("Report title").fill("Synthetic report");
  for (const [name, value] of Object.entries({
    Test: "Sample",
    Value: "15",
    Unit: "U",
    Low: "1",
    High: "10",
  }))
    await page.getByLabel(name, { exact: true }).fill(value);
  await page.getByText("Add test", { exact: true }).click();
  await page.locator("[type=file]").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: original,
  });
  await page.getByRole("checkbox").waitFor({ timeout: 10000 });
  assert.equal(
    await page
      .locator("[data-row]")
      .getByLabel("Test", { exact: true })
      .first()
      .inputValue(),
    "Sample",
  );
  await page.getByLabel("Value", { exact: true }).last().fill("88");
  await page.getByRole("checkbox").check();
  await page.getByText("Save record").click();
  await page
    .locator(".columns em.warn")
    .filter({ hasText: "High" })
    .waitFor({ timeout: 6000 });
  await page.reload();
  await page
    .locator(".columns em.warn")
    .filter({ hasText: "High" })
    .waitFor({ timeout: 6000 });
  await page.getByRole("link", { name: "Treatments", exact: true }).click();
  await page.getByText("Add record").click();
  await page.getByLabel("Illness or concern").fill("Test concern");
  await page.getByLabel("Treatment received").fill("Test visit");
  await page.getByText("Save record").click();
  await page.getByText("Test concern").click({ timeout: 5000 });
  await page
    .getByText("Test visit", { exact: true })
    .waitFor({ timeout: 5000 });
  page.setDefaultTimeout(9000);
  await page.getByRole("button", { name: "Edit treatment" }).click();
  await page.locator("[name=treatment]").fill("Updated visit");
  await page.getByText("Add treatment", { exact: true }).click();
  await page.locator("[name^=visitTreatment]").fill("Manual visit");
  await page.getByText("Save changes").click();
  await page.locator("dialog, .record-page form").waitFor({ state: "hidden" });
  await page.reload();
  await page.getByText("Test concern").click();
  await page.getByText("Manual visit").waitFor();
  await page.getByRole("button", { name: "Edit treatment" }).click();
  await page.locator("[type=file]").setInputFiles({
    name: "followup.pdf",
    mimeType: "application/pdf",
    buffer: followup,
  });
  await page.getByRole("checkbox").waitFor();
  assert.equal(
    await page.locator("[name^=visitTreatment]").last().inputValue(),
    "Follow-up review",
  );
  assert.equal(
    await page.locator("[name^=visitDate]").last().inputValue(),
    "2025-03-07",
  );
  assert(await page.getByText("Save changes").isDisabled());
  await page.getByRole("checkbox").check();
  await page.getByText("Save changes").click();
  await page.locator("dialog, .record-page form").waitFor({ state: "hidden" });
  await page.reload();
  await page.getByRole("searchbox").fill("South clinic");
  await page.getByText("Test concern").click();
  for (const text of [
    "Updated visit",
    "Manual visit",
    "Follow-up review",
    "Synthetic visit",
    "followup.pdf",
  ])
    await page.getByText(text, { exact: true }).waitFor();
  await page.getByLabel("Close", { exact: true }).click();
  console.log(
    "Manual treatment, appended PDF, persisted visits and search passed",
  );
  await page.getByRole("searchbox").fill("No matches");
  await page.getByText("No matching records.").waitFor({ timeout: 5000 });
  const request = page.request;
  const headers = { "X-Care": "1" };
  const saved = (await (await request.get("/api/home")).json()).records.find(
    (r) => r.fileName,
  );
  const id = saved.id;
  assert.deepEqual(
    saved.details.results.map((r) => r.value),
    [15, 88],
  );
  assert.deepEqual(
    await (await request.get("/api/files/" + id)).body(),
    original,
  );
  page.setDefaultTimeout(8000);
  await page.getByRole("link", { name: "Checkups", exact: true }).click();
  const openEdit = async () => {
    await page.getByText("Synthetic report", { exact: true }).click();
    await page.getByRole("button", { name: "Edit checkup" }).click();
    assert.equal(
      await page.getByLabel("Report title").inputValue(),
      "Synthetic report",
    );
  };
  const saveEdit = async () => {
    assert.deepEqual(
      await page
        .locator("form input:invalid")
        .evaluateAll((inputs) => inputs.map((input) => input.name)),
      [],
    );
    await page.getByText("Save changes").click();
    await page.waitForFunction(
      () =>
        !document.querySelector(".record-page") ||
        document.querySelector("form [role=alert]")?.textContent,
    );
    assert.deepEqual(
      await page.locator("form [role=alert]").allTextContents(),
      [],
    );
    await page
      .locator("dialog, .record-page form")
      .waitFor({ state: "hidden" });
    await page.reload();
    await page.getByText("Synthetic report", { exact: true }).waitFor();
  };
  await openEdit();

  for (const [label, value] of Object.entries({
    Test: "Extra",
    Value: "4.1",
    Unit: "U",
    Low: "1",
    High: "9",
  })) {
    await page
      .locator(".test-entry")
      .getByLabel(label, { exact: true })
      .fill(value);
  }
  await page.getByText("Add test", { exact: true }).click();
  await page.locator("textarea[name=notes]").fill("Keep my notes");
  await saveEdit();
  await openEdit();
  assert.equal(await page.locator("[data-row] .fields").count(), 3);
  assert.equal(
    await page.locator("textarea[name=notes]").inputValue(),
    "Keep my notes",
  );
  await page.locator("[type=file]").setInputFiles({
    name: "extra.pdf",
    mimeType: "application/pdf",
    buffer: extra,
  });
  await page.getByRole("checkbox").waitFor();
  assert.equal(await page.locator("[data-row] .fields").count(), 4);
  assert(await page.getByText("Save changes").isDisabled());
  await page.getByRole("checkbox").check();
  await saveEdit();
  const records = (await (await request.get("/api/home")).json()).records;
  assert.equal(records.length, 2);
  const treatment = records.find((r) => r.kind === "Treatment");
  assert.equal(treatment.details.visits.length, 2);
  assert.equal(
    (
      await request.delete("/api/records/" + treatment.id, { headers })
    ).status(),
    204,
  );
  const edited = records.find((r) => r.id === id);
  assert.deepEqual(
    edited.details.results.map((r) => r.value),
    [15, 88, 4.1, 6.8],
  );
  const path = "/api/files/" + id + "/" + edited.attachments[0].id;
  assert.deepEqual(await (await request.get(path)).body(), extra);
  assert.deepEqual(
    await (await request.get("/api/files/" + id)).body(),
    original,
  );
  const update = { headers, multipart: { record: JSON.stringify(saved) } };
  assert.equal(
    (await request.patch("/api/records/" + id, update)).status(),
    409,
  );
  await page.getByText("Synthetic report", { exact: true }).click();
  await page.getByText("extra.pdf", { exact: true }).waitFor();
  await page.getByText("test.pdf", { exact: true }).waitFor();
  console.log(
    "Checkup manual edits, imported results, both attachments and stale edit protection passed",
  );
  const other = await browser.newContext({ baseURL });
  assert.equal(
    (
      await other.request.post("/api/register", {
        headers,
        data: { name: "Other", password, email: "two" + email },
      })
    ).status(),
    200,
  );
  assert.equal((await other.request.get("/api/files/" + id)).status(), 404);
  assert.equal((await other.request.get(path)).status(), 404);
  assert.equal(
    (await other.request.patch("/api/records/" + id, update)).status(),
    404,
  );
  assert.equal((await other.request.get("/api/home")).status(), 200);
  assert.equal(
    (await (await other.request.get("/api/home")).json()).records.length,
    0,
  );
  assert.equal((await request.post("/api/refresh", { headers })).status(), 200);
  assert.equal(
    (await request.delete("/api/records/" + id, { headers })).status(),
    204,
  );
  assert.equal((await request.post("/api/logout", { headers })).status(), 204);
  assert.equal((await request.get("/api/home")).status(), 401);
  assert.equal(
    (
      await request.post("/api/login", { headers, data: { email, password } })
    ).status(),
    200,
  );
  await db.user.update({ where: { email }, data: { role: "VIEWER" } });
  assert.equal(
    (await request.patch("/api/records/" + id, update)).status(),
    403,
  );
  assert.equal((await request.post("/api/records", { headers })).status(), 403);
  console.log(
    "Responsive layouts, sign up, checkup, file isolation, refresh, deletion, logout, login and RBAC passed",
  );
} finally {
  const owned = await db.record.findMany({ where: { user: { email } } });
  for (const item of owned)
    await pageForCleanup(browser, item.id).catch(() => {});
  await browser.close();
  await db.user.deleteMany({
    where: { email: { in: [email, "two" + email] } },
  });
  await db.$disconnect();
}
async function pageForCleanup(browser, id) {
  const context = browser.contexts()[0];
  if (context)
    await context.request.delete("/api/records/" + id, {
      headers: { "X-Care": "1" },
    });
}
