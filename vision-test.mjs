import "dotenv/config";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const baseURL = "http://127.0.0.1:4196";
if (process.argv.includes("--mock")) {
  process.env.OPENAI_API_KEY = "synthetic-test-key";
  process.env.PORT = "4196";
  process.env.HOST = "127.0.0.1";
  for (const name of ["SMTP_URL", "MAIL_FROM", "S3_BUCKET", "S3_ENDPOINT"])
    delete process.env[name];
  globalThis.fetch = async (url, opts) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(opts.headers.Authorization, "Bearer synthetic-test-key");
    const body = JSON.parse(opts.body);
    assert.equal(body.store, false);
    assert(body.text.format.strict);
    assert(!opts.body.includes("patient-name"));
    const [text, file] = body.input[0].content;
    const lab = text.text.includes("Checkup");
    assert.equal(
      body.text.format.schema.required.includes("measurements"),
      lab,
    );
    if (lab && file.type === "input_file") {
      assert.equal(file.type, "input_file");
      assert(file.file_data.startsWith("data:application/pdf;base64,"));
    } else {
      assert.equal(file.type, "input_image");
      assert(file.image_url.startsWith("data:image/png;base64,"));
    }
    const result = {
      name: "Synthetic custom assay",
      unit: "AU/mL",
      value: "87",
      low: null,
      high: null,
      source: "Synthetic custom assay 87 AU/mL",
      ranges: [
        {
          label: "Negative",
          lower: null,
          upper: "88",
          includeLower: false,
          includeUpper: false,
          source: "Negative <88",
        },
        {
          label: "Equivocal",
          lower: "88",
          upper: "90",
          includeLower: true,
          includeUpper: true,
          source: "Equivocal 88–90",
        },
        {
          label: "Positive",
          lower: "90",
          upper: null,
          includeLower: false,
          includeUpper: false,
          source: "Positive >90",
        },
      ],
      page: 1,
    };
    const value = {
      ...(lab
        ? {
            urine: [
              ["transparency", "Clear", null, null],
              ["sg", "1.015", null, "1.003–1.035"],
              ["ph", "7.0", null, "5.0–9.0"],
              ["chemLeucocytes", "Negative", null, "Negative"],
              ["microLeucocytes", "0", "×10⁶/L", "<10"],
              ["erythrocytes", "0", "×10⁶/L", "<3"],
              ["glucose", "Normal", null, null],
              ["epithelialCells", "Not Seen", null, null],
              ["notes", "No casts or crystals seen.", null, null],
            ].map(([key, value, unit, reference]) => ({
              key,
              value,
              unit,
              reference,
              source: key + " " + value,
              page: 1,
            })),
            measurements: [
              ["height", "1.70", "m", "身高 1.70 m"],
              ["weight", "68", "kg", "Weight 68 kg"],
              ["bloodPressure", "120/80", "mmHg", "血壓 120/80 mmHg"],
              ["pulse", "72", "bpm", "Pulse 72 bpm"],
              ["spo2", "98", "%", "SpO2 98%"],
              ["bmi", "23.6", "kg/m²", "BMI 23.6 kg/m²"],
            ].map(([field, value, unit, source]) => ({
              field,
              value,
              unit,
              source,
              page: 1,
            })),
          }
        : {}),
      title: lab ? "Sample report" : "咳嗽",
      date: "2025-01-02",
      provider: "Example clinic",
      treatment: lab ? null : "門診覆診",
      results: lab
        ? [result, { ...result, value: "<5", source: "Less than 5" }]
        : [],
    };
    return Response.json({
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify(value) }],
        },
      ],
    });
  };
  await import("./server.ts");
} else {
  const app = spawn(
    process.execPath,
    [
      "--import",
      "tsx",
      fileURLToPath(import.meta.url),
      "--mock",
      "--production",
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
  );
  const db = new PrismaClient(),
    email = crypto.randomUUID() + "@example.invalid";
  let browser;
  try {
    await new Promise((resolve, reject) => {
      app.stdout.once("data", resolve);
      app.once("exit", () => reject(Error("Server stopped")));
    });
    browser = await chromium.launch({ channel: "chrome" });
    const p = await browser.newPage({
      baseURL,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(7000);
    p.on("pageerror", console.error);
    const req = p.request,
      headers = { "X-Care": "1" };
    assert.equal((await req.post("/api/capture", { headers })).status(), 401);
    assert.equal(
      (
        await req.post("/api/register", {
          headers,
          data: { name: "Test", email, password: crypto.randomUUID() },
        })
      ).status(),
      200,
    );
    let posts = 0;
    p.on("request", (r) => {
      if (r.url().endsWith("/api/capture")) posts++;
    });
    await p.goto("/checkups");
    const fixture = await browser.newPage();
    await fixture.setContent(
      "<p>Sample report</p><p>Synthetic custom assay 87 AU/mL</p><p>Negative &lt;88 Equivocal 88–90 Positive &gt;90</p>",
    );
    const pdf = {
      name: "patient-name.pdf",
      mimeType: "application/pdf",
      buffer: await fixture.pdf(),
    };
    assert.equal(
      (
        await req.post("/api/capture", {
          headers,
          multipart: { kind: "Checkup", file: pdf },
        })
      ).status(),
      400,
    );
    const home = async () => await (await req.get("/api/home")).json();
    for (const kind of process.argv.includes("--visits")
      ? ["Treatment"]
      : ["Checkup", "Treatment"]) {
      const lab = kind === "Checkup";
      await p.getByText("Add record", { exact: true }).click();
      if (!lab)
        await p.getByRole("button", { name: "Treatment", exact: true }).click();
      await p.getByRole("button", { name: "OpenAI Vision" }).click();
      const expected = posts;
      await p.locator("[type=file]").setInputFiles(
        lab
          ? pdf
          : {
              name: "patient-name.png",
              mimeType: "image/png",
              buffer: await fixture.screenshot(),
            },
      );
      const save = p.getByText("Save record");
      assert(await save.isDisabled());
      assert.equal(posts, expected);
      await p.getByText("Send to OpenAI and extract").click();
      const box = p.getByRole("checkbox");
      await box.waitFor();
      assert.equal(posts, expected + 1);
      assert.equal((await home()).records.length, 0);
      assert.equal(await p.locator("[name=date]").inputValue(), "2025-01-02");
      assert.equal(
        await p.locator("[name=title]").inputValue(),
        lab ? "Sample report" : "咳嗽",
      );
      if (lab) {
        assert(
          !(await home()).tests.some(
            (t) => t.name === "Synthetic custom assay",
          ),
        );
        await p.getByText(/Saving adds these ranges/).waitFor();
        await p.locator("[name=urine-sg]").waitFor();
        assert.equal(
          await p.locator("[name=urine-microLeucocytes]").inputValue(),
          "0",
        );
        await p.locator("[name=urine-colour]").fill("Yellow");
        for (const [key, expected] of Object.entries({
          height: 170,
          weight: 68,
          systolic: 120,
          diastolic: 80,
          pulse: 72,
          spo2: 98,
          bmi: 23.6,
        })) {
          assert.equal(
            await p.locator('[name="' + key + '"]').inputValue(),
            String(expected),
          );
        }
        await p.getByText(/身高 1.70 m/).waitFor();
        await p.locator("[name=pulse]").fill("75");
        await p.locator("[name=spo2]").fill("");
        await p.getByText("Less than 5").waitFor();
        assert.equal(await p.locator("[data-row] .fields").count(), 1);
        assert.equal(
          await p
            .locator("[data-row]")
            .getByLabel("Value", { exact: true })
            .inputValue(),
          "87",
        );
      } else
        assert.equal(
          await p.locator("[name=treatment]").inputValue(),
          "門診覆診",
        );
      assert(await save.isDisabled());
      await box.check();
      assert(await save.isEnabled());
      await p.locator("[name=provider]").fill("Reviewed");
      assert(await save.isDisabled());
      await box.check();
      await save.click();
      await p.locator("dialog, .record-page form").waitFor({ state: "hidden" });
      const record = (await home()).records[0];
      assert.equal(record.details.provider, "Reviewed");
      if (lab) {
        assert.equal(record.details.urine.rows.length, 9);
        assert.equal(record.details.urine.notes, "No casts or crystals seen.");
        assert.equal(
          record.details.urine.rows.find((r) => r.key === "glucose").reference,
          "Normal",
        );
        const test = (await home()).tests.find(
          (t) => t.name === "Synthetic custom assay",
        );
        assert.deepEqual(
          test.bands.map((b) => b.label),
          ["Negative", "Equivocal", "Positive"],
        );
        assert.deepEqual(record.details.results[0].bands, test.bands);
        assert(!("value" in test));
        await p.locator(".row").filter({ hasText: "Sample report" }).click();
        await p.getByRole("button", { name: "Expand All" }).click();
        await p
          .locator("[data-urine=chemLeucocytes]")
          .getByText("Negative/陰性")
          .first()
          .waitFor();
        await p
          .locator("[data-urine=microLeucocytes]")
          .getByText("0 ×10⁶/L")
          .waitFor();
        assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
        await p.locator(".result-filters input").fill("Leucocytes");
        assert.equal(await p.locator("[data-urine]").count(), 2);
        await p.getByRole("button", { name: "Edit checkup" }).click();
        await p.locator(".result-group:has(.urine-panel) summary").click();
        await p.locator(".import-box > details > summary").click();
        await p.locator("[name=urine-erythrocytes]").fill("3");
        await p
          .locator("[data-urine=erythrocytes]")
          .getByText("High/偏高", { exact: true })
          .waitFor();
        await p.getByRole("button", { name: "OpenAI Vision" }).click();
        await p.locator("[type=file]").setInputFiles({
          name: "image.png",
          mimeType: "image/png",
          buffer: await fixture.screenshot(),
        });
        await p.getByText("Send to OpenAI and extract").click();
        await box.waitFor();
        assert.equal(await p.locator("[name=pulse]").inputValue(), "75");
        assert.equal(await p.locator("[name=spo2]").inputValue(), "98");
        assert.equal(await p.locator("[data-row] .fields").count(), 2);
        assert.equal(
          await p.locator("[name=provider]").inputValue(),
          "Reviewed",
        );
        await p.locator(".edit-results [name^=value]").first().fill("91");
        await box.check();
        await p.getByText("Save changes").click();
        await p
          .locator("dialog, .record-page form")
          .waitFor({ state: "hidden" });
        const checkups = (await home()).records;
        assert.equal(
          checkups[0].details.urine.rows.find((r) => r.key === "erythrocytes")
            .value,
          "3",
        );
        assert.deepEqual(checkups[0].details.results[1].bands, test.bands);
        assert.equal(
          (await home()).tests.filter((t) => t.name === test.name).length,
          1,
        );
        assert.equal(checkups.length, 1);
        assert.deepEqual(checkups[0].details.vitals, {
          height: 170,
          weight: 68,
          systolic: 120,
          diastolic: 80,
          pulse: 75,
          spo2: 98,
          bmi: 23.6,
        });
        assert.deepEqual(
          checkups[0].details.results.map((row) => row.value),
          [87, 91],
        );
      } else if (process.argv.includes("--visits")) {
        await p.goto("/treatments");
        await p.locator(".row").filter({ hasText: "咳嗽" }).click();
        await p.getByRole("button", { name: "Edit treatment" }).click();
        await p.getByRole("button", { name: "OpenAI Vision" }).click();
        await p.locator("[type=file]").setInputFiles({
          name: "followup.png",
          mimeType: "image/png",
          buffer: await fixture.screenshot(),
        });
        await p.getByText("Send to OpenAI and extract").click();
        await box.waitFor();
        assert.equal(
          await p.locator("[name^=visitTreatment]").inputValue(),
          "門診覆診",
        );
        await p.locator("[name^=visitTreatment]").fill("後續治療");
        await box.check();
        await p.getByText("Save changes").click();
        await p
          .locator("dialog, .record-page form")
          .waitFor({ state: "hidden" });
        const [edited] = (await home()).records;
        assert.equal(edited.details.provider, "Reviewed");
        assert.equal(edited.details.visits[0].treatment, "後續治療");
        assert.equal(edited.fileName, record.fileName);
        assert.equal(edited.attachments.length, 1);
      }
      assert.equal(
        (await req.delete("/api/records/" + record.id, { headers })).status(),
        204,
      );
    }
    await p.goto("/checkups");
    await p.getByText("Add record", { exact: true }).click();
    await p.locator("[name=height]").fill("175");
    await p.getByRole("button", { name: "OpenAI Vision" }).click();
    await p.route("**/api/capture", (route) =>
      route.fulfill({
        json: {
          title: "Summary only",
          date: "2025-01-02",
          provider: "",
          treatment: "",
          rows: [],
          skipped: [],
          measurements: [
            { values: { height: 170 }, page: 1, source: "Height 170 cm" },
            { values: { weight: 70 }, page: 1, source: "Weight 70 kg" },
          ],
        },
      }),
    );
    await p.locator("[type=file]").setInputFiles(pdf);
    await p.getByText("Send to OpenAI and extract").click();
    await p.getByText("Existing value kept", { exact: false }).waitFor();
    assert.equal(await p.locator("[name=height]").inputValue(), "175");
    assert.equal(await p.locator("[name=bmi]").inputValue(), "22.9");
    p.once("dialog", (d) => d.accept());
    await p.getByRole("button", { name: "Remove", exact: true }).click();
    await p.locator("[type=file]").waitFor();
    assert.equal(await p.locator("[name=weight]").inputValue(), "");
    assert.equal(await p.locator("[name=bmi]").inputValue(), "");
    assert.equal(await p.locator("[name=height]").inputValue(), "175");
    await p.goto("/checkups/new");
    await p.locator("[name=title]").fill("Urine only");
    await p.locator(".result-group:has(.urine-panel) > summary").click();
    assert.equal(await p.locator("[data-urine]").count(), 15);
    await p.locator("[name=urine-ph]").fill("7.0");
    await p.locator("[name=urine-chemLeucocytes]").fill("Negative");
    await p.locator("[name=urine-microLeucocytes]").fill("0");
    await p.locator("[name=urine-notes]").fill("No casts or crystals seen.");
    await p.getByText("Save record").click();
    await p.waitForURL("**/checkups");
    const urineRecord = (await home()).records[0];
    assert.equal(urineRecord.details.urine.rows.length, 3);
    assert.equal(urineRecord.details.results.length, 0);
    await p.goto("/trends");
    await p
      .locator(".trend-filters select")
      .first()
      .selectOption({ label: "Urine/尿液檢查" });
    assert.equal(await p.locator(".trends article").count(), 3);
    await p.getByPlaceholder("Search tests").fill("Leucocytes");
    assert.equal(await p.locator(".trends article").count(), 2);
    assert.equal(
      (
        await req.delete("/api/records/" + urineRecord.id, { headers })
      ).status(),
      204,
    );
    await db.user.update({ where: { email }, data: { role: "VIEWER" } });
    assert.equal((await req.post("/api/capture", { headers })).status(), 403);
    console.log(
      "Mock Responses API, PDF and image capture, consent, validation, review, persistence and access checks passed",
    );
  } finally {
    await browser?.close();
    app.kill();
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
}
