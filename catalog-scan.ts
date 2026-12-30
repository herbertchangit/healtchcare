import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Prisma, type PrismaClient, type LabTest } from "@prisma/client";
import type { Router } from "express";
import { retrieve } from "./storage";
import {
  fileType,
  readRanges,
  reserveCapture,
  scanDefinitions,
  visionConfigured,
} from "./vision";
import { testKey } from "./test-names";
import { bandLimits, referenceBands, type Band } from "./reference";

export async function reportFiles(db: PrismaClient) {
  const records = await db.record.findMany({
    where: { kind: "Checkup" },
    select: { fileKey: true, attachments: { select: { fileKey: true } } },
  });
  const files = [
    ...new Set(
      records
        .flatMap((r) => [r.fileKey, ...r.attachments.map((a) => a.fileKey)])
        .filter((x): x is string => !!x),
    ),
  ].sort();
  const version = createHash("sha256")
    .update(JSON.stringify(files))
    .digest("hex");
  return { files, version };
}

function summary(total: number) {
  return {
    total,
    processed: 0,
    scanned: 0,
    skipped: 0,
    failed: 0,
    invalid: 0,
    unmatched: 0,
    conflicts: 0,
    protected: 0,
    review: [] as string[],
    updated: [] as string[],
  };
}
export type ScanSummary = ReturnType<typeof summary>;
type Tables = Awaited<ReturnType<typeof scanDefinitions>>;
function definitionKey(name: string, unit: string) {
  // Litres may be printed l or L. Keep SI prefixes case-sensitive.
  return testKey(
    name.replace(/\s*([():])\s*/g, "$1"),
    unit.replace(/([/])([munµμ]?)l$/, "$1$2L"),
  );
}
function signature(rows: Band[]) {
  return JSON.stringify(
    rows.map((r) => [
      r.label.normalize("NFKC").trim().toLowerCase(),
      r.upper === "" ? null : Number(r.upper),
      r.inclusive,
    ]),
  );
}

export class RangePlan {
  candidates = new Map<string, { test: LabTest; bands: Band[] }>();
  blocked = new Set<string>();
  constructor(
    private catalog: LabTest[],
    readonly stats: ScanSummary,
  ) {}
  collect(tables: Tables) {
    for (const table of tables) {
      if (!table.name.trim() || !table.unit.trim()) {
        this.stats.unmatched++;
        continue;
      }
      if (table.ranges.length < 2) continue;
      const key = definitionKey(table.name, table.unit);
      const matches = this.catalog.filter(
        (t) =>
          definitionKey(t.name, t.unit) === key ||
          definitionKey(t.translatedName, t.unit) === key,
      );
      if (matches.length !== 1) {
        this.stats.unmatched++;
        continue;
      }
      const test = matches[0];
      if (Array.isArray(test.bands) && test.bands.length) {
        this.stats.protected++;
        continue;
      }
      const bands = readRanges(table.ranges);
      // Check the status and cutoffs against the transcription, including trailing zeros.
      if (
        !bands ||
        table.ranges.some((r) => {
          const source = r.source
            .normalize("NFKC")
            .replace(r.label.normalize("NFKC"), "");
          const numbers = (source.match(/(?:\d+(?:\.\d+)?|\.\d+)/g) ?? []).map(
            Number,
          );
          return (
            [r.lower, r.upper].some(
              (x) => x !== null && !numbers.includes(Math.abs(Number(x))),
            ) ||
            /[\r\n@]/.test(r.label) ||
            !/\p{L}/u.test(r.label)
          );
        })
      ) {
        this.stats.invalid++;
        this.blocked.add(test.id);
        continue;
      }
      const prior =
        this.candidates.get(test.id)?.bands ??
        referenceBands({ ...test, bands: test.bands as Band[] | null });
      if (prior && signature(prior) !== signature(bands)) {
        if (!this.blocked.has(test.id)) this.stats.conflicts++;
        this.blocked.add(test.id);
      } else this.candidates.set(test.id, { test, bands });
    }
  }
  async apply(db: PrismaClient, signal: AbortSignal) {
    this.stats.review = this.catalog
      .filter((test) => this.blocked.has(test.id))
      .map((test) => test.name + " (" + test.unit + ")")
      .sort();
    const updated = await db.$transaction(async (tx) => {
      const names: string[] = [];
      for (const [id, { test, bands }] of this.candidates) {
        if (this.blocked.has(id)) continue;
        signal.throwIfAborted();
        const { name, translatedName, unit, low, high } = test;
        const result = await tx.labTest.updateMany({
          where: {
            id,
            name,
            translatedName,
            unit,
            low,
            high,
            bands: { equals: test.bands === null ? Prisma.DbNull : [] },
          },
          data: { bands, ...bandLimits(bands) },
        });
        if (result.count) names.push(name + " (" + unit + ")");
        else this.stats.protected++;
      }
      signal.throwIfAborted();
      return names;
    });
    this.stats.updated = updated;
  }
}

export async function scanReports(
  db: PrismaClient,
  files: string[],
  id: string,
  signal: AbortSignal,
  stats = summary(files.length),
) {
  const plan = new RangePlan(await db.labTest.findMany(), stats);
  const seen = new Set<string>();
  for (const key of files) {
    signal.throwIfAborted();
    try {
      const file = await retrieve(key);
      const mime = fileType(file);
      const hash = createHash("sha256").update(file).digest("hex");
      if (!mime || file.length > 25 * 1024 * 1024 || seen.has(hash)) {
        stats.skipped++;
        continue;
      }
      seen.add(hash);
      signal.throwIfAborted();
      while (!reserveCapture(id)) await delay(1500, undefined, { signal });
      const tables = await scanDefinitions(
        file,
        mime,
        AbortSignal.any([signal, AbortSignal.timeout(105000)]),
      );
      plan.collect(tables);
      stats.scanned++;
    } catch {
      signal.throwIfAborted();
      stats.failed++;
    } finally {
      stats.processed++;
    }
  }
  signal.throwIfAborted();
  await plan.apply(db, signal);
  return stats;
}

export function scanRoutes(admin: Router, db: PrismaClient) {
  const path = "/tests/scan";
  let job:
    { state: string; stats: ScanSummary; abort: AbortController } | undefined;
  admin.get(path, async (_req, res) => {
    const { files, version } = await reportFiles(db);
    res.json({
      configured: visionConfigured,
      total: files.length,
      version,
      state: job?.state,
      stats: job?.stats,
    });
  });
  admin.post(path, async (req, res) => {
    if (!visionConfigured) return void res.sendStatus(503);
    if (req.body?.consent !== "yes") return void res.sendStatus(400);
    const { files, version } = await reportFiles(db);
    if (
      !files.length ||
      req.body.version !== version ||
      job?.state === "running"
    )
      return void res.sendStatus(409);
    const current = {
      state: "running",
      stats: summary(files.length),
      abort: new AbortController(),
    };
    job = current;
    void scanReports(
      db,
      files,
      res.locals.user.id,
      current.abort.signal,
      current.stats,
    )
      .then(() => {
        current.state = "complete";
      })
      .catch(() => {
        current.state = current.abort.signal.aborted ? "cancelled" : "failed";
      });
    res.sendStatus(202);
  });
  admin.delete(path, (_req, res) => {
    if (job?.state === "running") job.abort.abort();
    res.sendStatus(204);
  });
}
