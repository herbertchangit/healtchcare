import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLine, candidates, matchImport } from "./parseReport.ts";
import { validateDraft } from "./vision.ts";
test("Vision separates summary readings and holds ambiguous fields for review", () => {
  const measurements = [
    ["weight", "150", "lbs"],
    ["height", "170", null],
    ["pulse", "72", "bpm"],
    ["pulse", "78", "bpm"],
    ["bloodPressure", "120", "mmHg"],
    ["spo2", "102", "%"],
    ["bmi", null, null],
  ].map(([field, value, unit]) => ({
    field,
    value,
    unit,
    page: 1,
    source: [field, value, unit].join(" "),
  }));
  const result = validateDraft(
    {
      title: null,
      provider: null,
      date: null,
      treatment: null,
      results: [],
      measurements,
    },
    "Checkup",
  );
  assert.equal(result.skipped.length, 6);
  assert.deepEqual(
    result.measurements.map((x) => x.values),
    [{ weight: 68.04 }],
  );
  assert.deepEqual(result.rows, []);
});
const testDef = {
  name: "Haemoglobin",
  translatedName: "血紅蛋白",
  unit: "g/L",
  low: 110,
  high: 160,
};
test("local import ignores page numbers and fills only missing fields", () => {
  const rows = candidates(
    "頁碼 1\n页码 1\nHGB 144 H\nHGB | 123 | g/L | 0 |",
    1,
    true,
  );
  assert.equal(rows.length, 2);
  const [a, b] = rows.map((row) => matchImport(row, [testDef]));
  assert.deepEqual([a.unit, a.low, a.high], ["g/L", 110, 160]);
  assert.deepEqual(b.defaults, ["High"]);
  assert.equal(b.low, 0);
});
test("Vision preserves a supplied limit and matches translated names", () => {
  const { rows } = validateDraft(
    {
      title: null,
      provider: null,
      treatment: null,
      date: null,
      measurements: [],
      results: [
        {
          name: "血紅蛋白",
          value: "141",
          unit: null,
          low: null,
          high: "155",
          page: 1,
          source: "血紅蛋白 141",
          ranges: [],
        },
      ],
    },
    "Checkup",
  );
  const r = matchImport(rows[0], [testDef]);
  assert.deepEqual([r.value, r.unit, r.low, r.high], [141, "g/L", 110, 155]);
});
test("unknown, conflicting and ambiguous names receive no defaults", () => {
  const [row] = candidates("HGB 144", 1, false);
  const catalog = [testDef, { ...testDef, unit: "g/dL", low: 11, high: 16 }];
  assert.equal(matchImport(row, catalog).ambiguous, true);
  assert.equal(matchImport({ ...row, unit: "mg/L" }, catalog).low, undefined);
  assert.equal(
    matchImport({ ...row, name: "Unknown" }, catalog).ambiguous,
    false,
  );
  assert.equal(matchImport({ ...row, unit: "g/dL" }, catalog).high, 16);
});
test("ranges, flags, signs and units", () => {
  for (const line of [
    "Glucose 92 mg/dL 70 - 99",
    "Glucose: 92 70 to 99 mg/dL",
    "Glucose | 92 | mg/dL | (70–99)",
  ]) {
    assert.deepEqual(parseLine(line), {
      name: "Glucose",
      value: 92,
      unit: "mg/dL",
      low: 70,
      high: 99,
    });
  }
  assert.deepEqual(parseLine("Test −3.9 L mmol/L −2.5 – 1"), {
    name: "Test",
    value: -3.9,
    unit: "mmol/L",
    low: -2.5,
    high: 1,
  });
  assert.equal(parseLine("WBC 6.2 10^9/L 4-11").unit, "10^9/L");
  assert.equal(parseLine("HbA1c 6.8 H % 4.0-5.6").value, 6.8);
});
test("incomplete, ambiguous or reversed results stay out of the form", () => {
  for (const line of [
    "Glucose <92 mg/dL 70-99",
    "Test 10 mg/L <20",
    "Test 10,8 mg/L 10-20",
    "Test 10 mg/L 20-10",
    "Date 2024-10-02",
    "Test 2 3 mg/L 4-8",
    "Result negative",
    "Test 1.3 2 - 5",
    "Test 123 mg/L 0-2 unrelated text",
  ])
    assert.equal(parseLine(line), undefined, line);
});
test("inequalities are excluded and page and source retained", () => {
  const rows = candidates(
    "Header\nLDL 110 mg/dL <120\nProtein 6.8 g/dL 6-8",
    3,
    true,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, "Protein 6.8 g/dL 6-8");
  assert.equal(rows[0].page, 3);
  assert.equal(rows[0].ocr, true);
});
