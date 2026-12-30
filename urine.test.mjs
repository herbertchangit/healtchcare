import { test } from "node:test";
import assert from "node:assert/strict";
import { urineDefaults, urineStatus, urineSchema, urineUnit } from "./urine.ts";
import { validateDraft } from "./vision.ts";

test("Urine FEME reference limits and findings from the provided template", () => {
  assert.equal(urineDefaults.length, 15);
  const check = (key, value) =>
    urineStatus({ ...urineDefaults.find((t) => t.key === key), value });
  for (const value of ["1.003", "1.015", "1.035"])
    assert.equal(check("sg", value), "In range");
  assert.equal(check("ph", "9.1"), "High");
  assert.equal(check("ph", "4.9"), "Low");
  assert.equal(check("colour", "Yellow"), "");
  assert.equal(check("epithelialCells", "Not Seen"), "");
  assert.equal(check("glucose", "正常"), "Matches");
  assert.equal(check("chemLeucocytes", "陰性"), "Matches");
  assert.equal(check("protein", "Trace"), "Review");
  assert.equal(check("microLeucocytes", "0"), "In range");
  assert.equal(check("microLeucocytes", "10"), "High");
  assert.equal(check("erythrocytes", "3"), "High");
  assert.equal(check("erythrocytes", "<3"), "Review");
  assert.equal(urineUnit("x 10^6/L"), urineUnit("×10⁶/L"));
  assert.notEqual(urineUnit("/HPF"), urineUnit("×10⁶/L"));
});
test("Ambiguous urine rows stay out of both the panel and general results", () => {
  const field = {
    key: "glucose",
    value: "Normal",
    unit: null,
    reference: null,
    source: "Glucose Normal",
    page: 1,
  };
  const result = validateDraft(
    {
      title: null,
      provider: null,
      date: null,
      treatment: null,
      measurements: [],
      results: [],
      urine: [field, field, { ...field, key: "ph", value: null }],
    },
    "Checkup",
  );
  assert.equal(result.skipped.length, 3);
  assert.deepEqual(result.urine, []);
  assert.deepEqual(result.rows, []);
  const row = { key: "sg", value: "1.015", unit: "", reference: "1.003–1.035" };
  assert(!urineSchema.safeParse({ rows: [row, row], notes: "" }).success);
});
