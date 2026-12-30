import "dotenv/config";
import { checkGroups } from "./check-groups.mjs";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:4173";
const db = new PrismaClient();
const browser = await chromium.launch({ channel: "chrome" });
const seed = crypto.randomUUID();
const admin = seed + "@example.invalid",
  email = "member" + admin,
  temporary = crypto.randomUUID(),
  password = crypto.randomUUID();
const name = "Sample-" + seed.slice(0, 8);
const groupName = "Group-" + seed;
const headers = { "X-Care": "1" };
const click = (p, label) =>
  p.getByRole("button", { name: label, exact: true }).click();
const fill = (p, n, v) => p.locator('[name="' + n + '"]').fill(v);
async function change(p) {
  await fill(p, "current", temporary);
  await fill(p, "password", password);
  await fill(p, "confirm", password);
  await click(p, "Change password");
}
try {
  const u = await db.user.create({
    data: {
      name: "Test Admin",
      email: admin,
      role: "ADMIN",
      password: await bcrypt.hash(temporary, 12),
      mustChangePassword: true,
    },
  });
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", console.error);
  await p.goto("/admin");
  await fill(p, "email", admin);
  await fill(p, "password", temporary);
  await click(p, "Sign in");
  await p.getByText("Choose your password").waitFor();
  assert.equal((await p.request.get("/api/admin/users")).status(), 403);
  await change(p);
  await p.getByText("Administration").waitFor();
  assert.equal(
    (
      await p.request.delete("/api/admin/users/" + u.id, {
        headers,
        data: { email: admin },
      })
    ).status(),
    403,
  );
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click(p, "Add user");
  await fill(p, "name", "Demo member");
  await fill(p, "email", email);
  await fill(p, "password", temporary);
  await click(p, "Save changes");
  const row = p.locator(".admin-row").filter({ hasText: email });
  await row.waitFor();
  await click(row, "Edit");
  await fill(p, "name", "Updated person");
  await click(p, "Save changes");
  await row.getByText("Updated person").waitFor();
  const member = await browser.newPage({ baseURL });
  member.setDefaultTimeout(8000);
  const login = async (pass) =>
    member.request.post("/api/login", {
      headers,
      data: { email, password: pass },
    });
  assert.equal((await login(temporary)).status(), 200);
  await member.goto("/");
  await change(member);
  await member.getByText("Hello, Updated").waitFor();
  assert.equal((await member.request.get("/api/admin/users")).status(), 403);
  assert.equal(
    (await member.request.get("/api/admin/tests/scan")).status(),
    403,
  );
  assert.equal(
    (await member.request.post("/api/admin/tests/scan", { headers })).status(),
    403,
  );
  assert.equal(
    (
      await member.request.post("/api/admin/tests/import", { headers })
    ).status(),
    403,
  );
  assert.equal(
    (await member.request.get("/api/admin/test-groups")).status(),
    403,
  );
  await click(p, "Test groups");
  await click(p, "Add group");
  await fill(p, "name", groupName);
  await fill(p, "translatedName", "分組");
  await click(p, "Save changes");
  const groupRow = p.locator(".admin-row").filter({ hasText: groupName });
  await groupRow.waitFor();
  assert.equal(
    (
      await p.request.post("/api/admin/test-groups", {
        headers,
        data: { name: "  " + groupName.toUpperCase() + " " },
      })
    ).status(),
    409,
  );
  await click(groupRow, "Edit");
  await fill(p, "name", groupName + " updated");
  await click(p, "Save changes");
  await groupRow.getByText(groupName + " updated").waitFor();
  await click(p, "Tests");
  const sections = p.locator(".result-group");
  await sections.first().waitFor();
  await checkGroups(p);
  const colors = await sections
    .locator(".trend-heading")
    .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).color));
  assert.equal(new Set(colors).size, colors.length);
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.getByPlaceholder("Search tests").fill("Urine");
  await p.locator(".urine-panel .admin-row").first().waitFor();
  assert.equal(await p.locator(".urine-panel .admin-row").count(), 15);
  assert.equal(await sections.count(), 1);
  assert.equal(await sections.locator(".trend-heading span").innerText(), "15");
  assert.equal(
    await p
      .locator(".urine-panel .admin-row")
      .filter({ hasText: "Leucocytes" })
      .count(),
    2,
  );
  await p.getByPlaceholder("Search tests").fill("");
  await click(p, "Scan checkup reports");
  await p.getByText(/Checkup attachments/).waitFor();
  await p.getByRole("button", { name: "Send to OpenAI and scan" }).waitFor();
  const scan = await (await p.request.get("/api/admin/tests/scan")).json();
  assert(!("files" in scan));
  if (scan.configured) {
    assert.equal(
      (
        await p.request.post("/api/admin/tests/scan", {
          headers,
          data: { version: scan.version },
        })
      ).status(),
      400,
    );
    assert.equal(
      (
        await p.request.post("/api/admin/tests/scan", {
          headers,
          data: { version: "stale", consent: "yes" },
        })
      ).status(),
      409,
    );
  }
  await click(p, "Scan checkup reports");
  await p.getByRole("button", { name: "Import from checkups" }).waitFor();
  if (process.argv.includes("--verify-import")) {
    await click(p, "Import from checkups");
    await p.getByRole("status").filter({ hasText: "Added 0 ·" }).waitFor();
    const count = await p.locator(".admin-row").count();
    assert(count > 0);
    const translated = await p.locator(".admin-row strong").allTextContents();
    assert.equal(
      translated.filter((value) => /\p{Script=Han}/u.test(value)).length,
      count,
    );
    console.log("Repeat import added 0. Chinese names displayed:", count);
  }
  await click(p, "Add test");
  await fill(p, "name", "Hemoglobin");
  assert.equal(await p.locator("[name=translatedName]").inputValue(), "血紅素");
  await fill(p, "name", name);
  await fill(p, "translatedName", "測試");
  await p
    .locator("select[name=groupId]")
    .selectOption({ label: groupName + " updated/分組" });
  await fill(p, "unit", "U");
  await fill(p, "low", "10");
  await fill(p, "high", "1");
  await click(p, "Save changes");
  await p.getByText("Low must not exceed high.").waitFor();
  await fill(p, "high", "30");
  await click(p, "Save changes");
  const testRow = p.locator(".admin-row").filter({ hasText: name });
  await testRow.waitFor({ state: "attached" });
  await click(p, "Expand All");
  await testRow.waitFor();
  const containingGroup = sections.filter({ has: testRow });
  await containingGroup
    .getByRole("heading", { name: groupName + " updated" })
    .waitFor();
  await click(testRow, "Edit");
  assert.equal(
    await p.locator("select[name=groupId] option:checked").innerText(),
    groupName + " updated/分組",
  );
  await fill(p, "low", "12.5");
  await p.getByLabel("Reference ranges").selectOption("custom");
  const bands = p.locator(".range-editor fieldset");
  await click(p, "Add range");
  assert.equal(await bands.count(), 4);
  await click(bands.nth(2), "Remove");
  await bands.nth(1).getByLabel("Status", { exact: true }).fill("Review");
  await bands.nth(1).getByLabel("Chinese status").fill("覆核");
  await p.getByLabel("Cutoff 2").fill("10");
  await click(p, "Save changes");
  await p.getByText(/strictly increasing cutoffs/).waitFor();
  await p.getByLabel("Cutoff 2").fill("30");
  await click(p, "Save changes");
  await testRow.getByText(/Review\/覆核 12.5–30/).waitFor();
  await member.reload();
  await click(member, "Add record");
  const selector = member.locator(".test-entry select");
  const value = await selector
    .locator("option")
    .filter({ hasText: name })
    .getAttribute("value");
  await selector.selectOption(value);
  assert.deepEqual(
    await member
      .locator(".test-entry .fields input")
      .evaluateAll((nodes) => nodes.map((n) => n.value)),
    [name, "", "U", "12.5", "30"],
  );
  await fill(member, "title", "Synthetic");
  await member.getByLabel("Value", { exact: true }).fill("17");
  await click(member, "Add test");
  await member
    .locator(".edit-results em")
    .filter({ hasText: "Review" })
    .waitFor();
  await click(member, "Save record");
  await member.locator(".record-page form").waitFor({ state: "hidden" });
  await member.goto("/checkups");
  await member.getByText("Synthetic", { exact: true }).click();
  await click(member, "Expand All");
  await member
    .locator(".checkup-table em")
    .filter({ hasText: "Review" })
    .waitFor();
  await member.locator(".language").selectOption("zh-Hant");
  await member
    .locator('html[lang="zh-Hant"] .group-controls button')
    .first()
    .click();
  await member
    .locator(".checkup-table em")
    .filter({ hasText: "覆核" })
    .waitFor();
  await click(testRow, "Edit");
  assert.equal(
    await bands.nth(1).getByLabel("Status", { exact: true }).inputValue(),
    "Review",
  );
  await p.getByLabel("Reference ranges").selectOption("standard");
  await click(p, "Save changes");
  await testRow.getByText(/Low\/下限 12.5/).waitFor();
  await click(p, "Test groups");
  await groupRow.getByText("Tests · 1").waitFor();
  await click(groupRow, "Delete");
  await click(p.locator("dialog"), "Delete");
  await groupRow.waitFor({ state: "hidden" });
  assert.equal(
    (await db.labTest.findFirstOrThrow({ where: { name } })).groupId,
    null,
  );
  await click(p, "Tests");
  await containingGroup.getByRole("heading", { name: /Ungrouped/ }).waitFor();
  await click(p, "Expand All");
  assert.equal(
    await sections.last().getAttribute("aria-label"),
    "Ungrouped/未分組",
  );
  assert.equal(
    (
      await member.request.post("/api/admin/tests/assign-groups", { headers })
    ).status(),
    403,
  );
  if (process.argv.includes("--verify-groups")) {
    await click(p, "Auto-assign groups");
    await p
      .getByRole("status")
      .filter({ hasText: "Tests assigned 0 · Groups created 0 · Ungrouped 1" })
      .waitFor();
    await containingGroup.getByRole("heading", { name: /Ungrouped/ }).waitFor();
    console.log(
      "Group assignment preserved existing groups and skipped the unknown test.",
    );
  }
  await click(testRow, "Delete");
  await click(p.locator("dialog"), "Delete");
  await testRow.waitFor({ state: "hidden" });
  assert.equal(
    (await (await member.request.get("/api/home")).json()).records[0].details
      .results[0].low,
    12.5,
  );
  await click(p, "Users");
  await click(row, "Reset password");
  const reset = crypto.randomUUID();
  await fill(p, "password", reset);
  await click(p.locator("dialog"), "Reset password");
  await row.getByText("Password change required").waitFor();
  assert.equal((await member.request.get("/api/home")).status(), 401);
  assert.equal(
    (await member.request.post("/api/refresh", { headers })).status(),
    401,
  );
  assert.equal((await login(password)).status(), 401);
  assert.equal((await login(reset)).status(), 200);
  assert.equal(
    (await (await member.request.get("/api/home")).json()).mustChangePassword,
    true,
  );
  await click(row, "Delete");
  await fill(p, "email", email);
  await click(p.locator("dialog"), "Delete");
  await row.waitFor({ state: "hidden" });
  assert.equal((await member.request.get("/api/home")).status(), 401);
  console.log(
    "Admin login, forced password, role checks, user CRUD, session invalidation, reset, test CRUD, autofill and historical preservation passed",
  );
} finally {
  await browser.close();
  await db.labTest.deleteMany({ where: { name } });
  await db.testGroup.deleteMany({
    where: { name: { in: [groupName, groupName + " updated"] } },
  });
  await db.user.deleteMany({ where: { email: { in: [admin, email] } } });
  await db.$disconnect();
}
