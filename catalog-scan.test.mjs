import { test } from "node:test";
import assert from "node:assert/strict";
process.env.OPENAI_API_KEY = "synthetic";
delete process.env.S3_BUCKET;
delete process.env.S3_ENDPOINT;
const { save, remove } = await import("./storage.ts");
const { scanReports, reportFiles } = await import("./catalog-scan.ts");
const table = (name, cut = "10", unit = "AU/mL") => ({
  name,
  unit,
  ranges: [
    {
      label: "Negative",
      lower: null,
      upper: cut,
      includeLower: false,
      includeUpper: false,
      source: "Negative <" + cut,
    },
    {
      label: "Positive",
      lower: cut,
      upper: null,
      includeLower: true,
      includeUpper: false,
      source: "Positive ≥" + cut,
    },
  ],
});
test("only matching missing custom definitions are applied after the entire scan", async (t) => {
  const files = [];
  try {
    for (const data of [
      Buffer.from("%PDF-synthetic"),
      Buffer.from("%PDF-synthetic"),
      Buffer.from("89504e470d0a1a0a", "hex"),
      Buffer.from("unsupported"),
    ])
      files.push(await save(data));
    const updated = [];
    const db = {
      record: {
        findMany: async ({ where }) => {
          assert.deepEqual(where, { kind: "Checkup" });
          return [
            {
              fileKey: files[0],
              attachments: files.slice(1).map((fileKey) => ({ fileKey })),
            },
          ];
        },
      },
      labTest: {
        findMany: async () =>
          ["Assay", "Conflicting", "Existing", "Invalid"].map((name) => ({
            name,
            id: name,
            translatedName: name === "Assay" ? "示例" : name,
            unit: "AU/mL",
            low: 1,
            high: 3,
            bands: name === "Existing" ? [{}] : null,
          })),
        updateMany: async ({ where, data }) => {
          updated.push({ where, data });
          return { count: 1 };
        },
      },
      $transaction: async (fn) => fn(db),
    };
    let requests = 0;
    t.mock.method(globalThis, "fetch", async (url, opts) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      const body = JSON.parse(opts.body);
      assert.equal(body.store, false);
      assert.equal(body.text.format.name, "catalog_ranges");
      assert(!body.text.format.schema.properties.tests.items.properties.value);
      assert.equal(updated.length, 0);
      requests++;
      const bad = table("Invalid");
      bad.ranges[0].source = "Negative <30";
      const tests =
        body.input[0].content[1].type === "input_file"
          ? [
              table("示例"),
              {
                ...table("Assay"),
                ranges: table("Assay", "5").ranges.slice(0, 1),
              },
              table("Conflicting"),
              table("Existing"),
              bad,
              table("Assay", "1", "U"),
            ]
          : [table("Assay", "10.0", "AU/ml"), table("Conflicting", "11")];
      return Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify({ tests }) }],
          },
        ],
      });
    });
    const scope = await reportFiles(db);
    const stats = await scanReports(
      db,
      scope.files,
      "test",
      new AbortController().signal,
    );
    assert.equal(requests, 2);
    assert.deepEqual(stats, {
      total: 4,
      processed: 4,
      scanned: 2,
      skipped: 2,
      failed: 0,
      invalid: 1,
      unmatched: 1,
      protected: 1,
      review: ["Conflicting (AU/mL)", "Invalid (AU/mL)"],
      conflicts: 1,
      updated: ["Assay (AU/mL)"],
    });
    assert.deepEqual(Object.keys(updated[0].data).sort(), [
      "bands",
      "high",
      "low",
    ]);
    assert.equal(updated[0].data.high, 10);
    assert.equal(updated[0].where.id, "Assay");
  } finally {
    await Promise.all(files.map(remove));
  }
});
