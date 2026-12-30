import { chromium } from "playwright";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:4173";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const fixture = await browser.newPage({
    viewport: { width: 1200, height: 460 },
  });
  await fixture.setContent(
    "<style>body{padding:30px;font:32px Arial;line-height:2.2}</style><div>Sample laboratory report</div><div>Glucose &nbsp; 92 &nbsp; mg/dL &nbsp; 70 - 99</div><div>Hemoglobin &nbsp; 14.6 &nbsp; g/dL &nbsp; 13 - 17</div>",
  );
  const image = await fixture.screenshot();
  const pdf = await fixture.pdf({ width: "1200px", height: "460px" });
  await fixture.setContent(
    '<style>body{margin:0}img{width:100%;display:block}</style><img src="data:image/png;base64,' +
      image.toString("base64") +
      '">',
  );
  const scan = await fixture.pdf({ width: "1200px", height: "460px" });
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type()))
      console.log(msg.text().slice(0, 150));
  });
  const external = [];
  page.on("request", (req) => {
    if (
      (req.method() === "POST" && !req.url().endsWith("/api/refresh")) ||
      (/^https?:/.test(req.url()) && !req.url().startsWith(baseURL))
    )
      external.push(req.url());
  });
  await page.goto("/checkups");
  for (const [name, buffer, mimeType] of [
    ["text.pdf", pdf, "application/pdf"],
    ["photo.png", image, "image/png"],
    ["scan.pdf", scan, "application/pdf"],
  ]) {
    await page.getByText("Add record").click({ timeout: 5000 });
    await page.getByLabel("Report title").fill("Lab review");
    await page.locator("[type=file]").setInputFiles({ name, mimeType, buffer });
    await page.waitForFunction(
      () =>
        /filled|could not|no complete|timed out/i.test(
          document.querySelector("[role=status]")?.textContent,
        ),
      null,
      { timeout: 40000 },
    );
    console.log(
      name,
      await page.getByRole("status").textContent(),
      await page
        .locator("pre")
        .textContent({ timeout: 1000 })
        .catch(() => ""),
    );
    assert.deepEqual(
      await page
        .locator("[data-row] .fields input")
        .evaluateAll((nodes) => nodes.map((n) => n.value)),
      [
        "Glucose",
        "92",
        "mg/dL",
        "70",
        "99",
        "Hemoglobin",
        "14.6",
        "g/dL",
        "13",
        "17",
      ],
    );
    assert(
      await page
        .locator(".record-page")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
    const save = page.getByText("Save record");
    assert(await save.isDisabled());
    await page.getByRole("checkbox").check();
    assert(await save.isEnabled());
    await page
      .locator("[data-row]")
      .getByLabel("Value", { exact: true })
      .first()
      .fill("93");
    assert(await save.isDisabled());
    await page.getByRole("checkbox").check();
    await save.click();
    await page
      .locator(".record-page")
      .waitFor({ state: "hidden", timeout: 3000 });
  }
  await page.getByText("Add record").click();
  await page.getByLabel("Test", { exact: true }).fill("Manual entry");
  await page.locator("[type=file]").setInputFiles({
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  await page.getByText(/Could not read this file/).waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  assert.equal(
    await page.getByLabel("Test", { exact: true }).inputValue(),
    "Manual entry",
  );
  assert.deepEqual(external, []);
  console.log("Review gate, mobile sizing and local-only extraction passed");
} finally {
  await browser.close();
}
