import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { ageOn, emptyProfile, bloodGroups } from "./profile.ts";
assert.equal(ageOn("2000-05-02", "2026-05-01"), 25);
assert.equal(ageOn("2000-05-02", "2026-05-02"), 26);
assert.equal(ageOn("2000-02-29", "2025-03-01"), 25);
assert.equal(ageOn("2026-05-02", "2026-05-02"), 0);
assert.equal(ageOn("", "2026-05-02"), undefined);
const browser = await chromium.launch({ channel: "chrome" });
const db = new PrismaClient(),
  baseURL = "http://127.0.0.1:4173",
  headers = { "X-Care": "1" };
const emails = [
  crypto.randomUUID() + "@example.invalid",
  crypto.randomUUID() + "@example.invalid",
];
try {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const other = await browser.newContext({ baseURL });
  p.setDefaultTimeout(7000);
  assert.equal((await p.request.get("/api/profile")).status(), 401);
  for (const [i, req] of [p.request, other.request].entries()) {
    assert.equal(
      (
        await req.post("/api/register", {
          headers,
          data: {
            name: "Test Profile",
            email: emails[i],
            password: crypto.randomUUID(),
          },
        })
      ).status(),
      200,
    );
  }
  await p.goto("/");
  const field = (name) => p.locator('.profile-form [name="' + name + '"]');
  await p.locator(".user").click();
  await field("bioName").fill("Fictional Bio");
  await field("dob").fill("2000-01-01");
  assert.equal(
    await field("age").inputValue(),
    String(new Date().getFullYear() - 2000),
  );
  await field("sex").selectOption("Female");
  await field("nric").fill("SAMPLE-PRIVATE-123");
  assert.equal(await field("nric").getAttribute("type"), "password");
  await p.getByRole("button", { name: "Show NRIC" }).click();
  assert.equal(await field("nric").getAttribute("type"), "text");
  for (const group of bloodGroups)
    await field("bloodGroup").selectOption(group);
  await p.getByText("Save profile", { exact: true }).click();
  await p.getByText("Profile saved").waitFor();
  assert.equal(await field("nric").getAttribute("type"), "password");
  const row = await db.userProfile.findFirstOrThrow({
    where: { user: { email: emails[0] } },
  });
  assert(!Buffer.from(row.encrypted).includes("SAMPLE-PRIVATE-123"));
  assert.deepEqual(
    await (await other.request.get("/api/profile")).json(),
    emptyProfile,
  );
  assert(
    !(await (await p.request.get("/api/home")).text()).includes(
      "SAMPLE-PRIVATE-123",
    ),
  );
  assert.equal(
    (
      await p.request.put("/api/profile", {
        headers,
        data: { ...emptyProfile, dob: "2999-01-01" },
      })
    ).status(),
    400,
  );
  await p.reload();
  await p.locator(".user").click();
  assert.equal(await field("nric").inputValue(), "SAMPLE-PRIVATE-123");
  assert.equal(await field("bioName").inputValue(), "Fictional Bio");
  assert.equal(await field("sex").inputValue(), "Female");
  assert.equal(await field("bloodGroup").inputValue(), "O-");
  assert(
    await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await field("bloodGroup").selectOption("Other");
  await field("otherBloodGroup").fill("Sample");
  await p.getByText("Save profile", { exact: true }).click();
  await p.getByText("Profile saved").waitFor();
  assert.equal(
    (await (await p.request.get("/api/profile")).json()).otherBloodGroup,
    "Sample",
  );
  console.log(
    "Age, mobile form, all blood groups, persistence, NRIC masking, encrypted storage and isolation passed",
  );
} finally {
  await browser.close();
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
}
