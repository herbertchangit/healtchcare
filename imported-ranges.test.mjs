import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { validateDraft } from "./vision.ts";
import { status } from "./model.ts";
import { withReference, indexCatalog } from "./parseReport.ts";
import {
  approveDefinition,
  queueRanges,
  personalCatalog,
} from "./imported-ranges.ts";

const ranges = [
  {
    label: "Negative",
    lower: null,
    upper: "11.1",
    includeLower: false,
    includeUpper: false,
    source: "Negative <11.1",
  },
  {
    label: "Equivocal",
    lower: "11.1",
    upper: "12.0",
    includeLower: true,
    includeUpper: true,
    source: "Equivocal 11.1–12.0",
  },
  {
    label: "Positive",
    lower: "12.0",
    upper: null,
    includeLower: false,
    includeUpper: false,
    source: "Positive >12.0",
  },
];
function capture(table) {
  return validateDraft(
    {
      title: null,
      provider: null,
      date: null,
      treatment: null,
      measurements: [],
      results: [
        {
          name: "Example",
          value: "2.2",
          unit: "AU/mL",
          low: null,
          high: null,
          page: 1,
          source: "Example 2.2 AU/mL",
          ranges: table,
        },
      ],
    },
    "Checkup",
  );
}
test("printed cutoffs drive status and survive catalog differences", () => {
  const [row] = capture(ranges).rows;
  assert.deepEqual(
    [2.2, 11.1, 12, 12.01].map((value) => status({ ...row, value })),
    ["Negative", "Equivocal", "Equivocal", "Positive"],
  );
  const lookup = indexCatalog([
    {
      ...row,
      translatedName: "示例",
      bands: row.bands.map((b) => ({ ...b, label: "Other" })),
    },
  ]);
  assert.equal(status(withReference(row, lookup)), "Negative");
  for (const change of [
    { includeLower: false },
    { lower: "11.2" },
    { upper: "11.1" },
    { label: "" },
  ]) {
    const bad = capture([ranges[0], { ...ranges[1], ...change }, ranges[2]]);
    assert.equal(bad.rows.length, 0);
    assert.equal(bad.skipped.length, 1);
  }
});
test("catalog approval fills missing rules and protects existing definitions", async () => {
  const db = new PrismaClient();
  const rollback = new Error("rollback fixtures");
  try {
    await assert.rejects(
      db.$transaction(async (tx) => {
        const name = crypto.randomUUID();
        const { id } = await tx.user.create({
          data: { name, email: name + "@example.invalid", password: "unused" },
        });
        const row = { ...capture(ranges).rows[0], name };
        const shared = await tx.labTest.create({
          data: {
            name,
            translatedName: name,
            unit: row.unit,
            low: 0,
            high: 1,
            bands: [],
          },
        });
        await queueRanges(tx, id, [row], [0]);
        const pending = await tx.pendingTest.findMany({
          where: { userId: id },
        });
        assert.deepEqual(
          personalCatalog([shared], pending)[0].bands,
          row.bands,
        );
        assert.deepEqual(personalCatalog([shared], [])[0].bands, []);
        await approveDefinition(tx, pending[0].id);
        const saved = await tx.labTest.findUniqueOrThrow({
          where: { id: shared.id },
        });
        assert.deepEqual(saved.bands, row.bands);
        assert.equal(saved.low, 11.1);
        await queueRanges(
          tx,
          id,
          [{ ...row, bands: row.bands.map((b) => ({ ...b, label: "Other" })) }],
          [0],
        );
        assert.equal(await tx.pendingTest.count({ where: { userId: id } }), 0);
        throw rollback;
      }),
      (e) => e.message === rollback.message,
    );
  } finally {
    await db.$disconnect();
  }
});
