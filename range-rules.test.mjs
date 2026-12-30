import { test } from "node:test";
import assert from "node:assert/strict";
import { bandsSchema, bandLimits, bandIndex } from "./reference.ts";
import { status } from "./model.ts";
import { indexCatalog, withReference } from "./parseReport.ts";

const band = (label, upper = "", inclusive = false) => ({
  label,
  translated: "",
  upper,
  inclusive,
  warn: false,
});
test("two ranges share one boundary, including zero", () => {
  const rows = bandsSchema.parse([band("A", "0", true), band("B")]);
  assert.deepEqual(bandLimits(rows), { low: 0, high: 0 });
  assert.deepEqual(
    [-1, 0, 0.01].map((x) => bandIndex(rows, x)),
    [0, 0, 1],
  );
});
test("four bands use both boundary operators and respect the report limits and unit", () => {
  const bands = bandsSchema.parse([
    band("A", "-1"),
    band("B", "0", true),
    band("C", "2"),
    band("D"),
  ]);
  const test = {
    name: "Sample",
    translatedName: "示例",
    unit: "U",
    low: -1,
    high: 2,
    bands,
  };
  const lookup = indexCatalog([test]);
  const row = { name: "sample", unit: "U", low: -1, high: 2, value: 0 };
  assert.deepEqual(
    [-2, -1, 0, 0.1, 2, 4].map((value) =>
      status(withReference({ ...row, value }, lookup)),
    ),
    ["A", "B", "B", "C", "D", "D"],
  );
  assert.equal(
    status(withReference({ ...row, unit: "mU" }, lookup)),
    "In range",
  );
  assert.equal(status(withReference({ ...row, high: 3 }, lookup)), "In range");
});
test("reject missing, repeated, reversed and invalid cutoffs and empty labels", () => {
  for (const values of [
    [""],
    ["", ""],
    ["1", "1", ""],
    ["2", "1", ""],
    ["bad", ""],
    ["1", "2"],
  ]) {
    assert(
      !bandsSchema.safeParse(values.map((v) => band("Sample", v))).success,
    );
  }
  assert(!bandsSchema.safeParse([band(" ", "10"), band("B")]).success);
});
