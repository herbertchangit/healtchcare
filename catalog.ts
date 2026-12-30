import type { PrismaClient } from "@prisma/client";
import { lookupTest, testKey } from "./test-names";
type Definition = { name: string; unit: string; low: number; high: number };
export function planCatalog(history: Definition[], catalog: Definition[]) {
  const keys = new Set(catalog.map((row) => testKey(row.name, row.unit)));
  const groups = new Map<string, Definition & { translatedName: string }>();
  const conflicts = new Set<string>();
  let unknown = 0,
    duplicates = 0;
  for (const row of history) {
    const term = lookupTest(row.name);
    if (
      !term ||
      !row.unit.trim() ||
      row.unit.length > 120 ||
      !Number.isFinite(row.low) ||
      !Number.isFinite(row.high) ||
      row.low > row.high
    ) {
      unknown++;
      continue;
    }
    const key = testKey(row.name, row.unit);
    if (keys.has(key)) {
      duplicates++;
      continue;
    }
    const previous = groups.get(key);
    if (previous) {
      if (previous.low !== row.low || previous.high !== row.high)
        conflicts.add(key);
      else duplicates++;
      continue;
    }
    groups.set(key, {
      name: term[0],
      translatedName: term[1],
      unit: row.unit.trim(),
      low: row.low,
      high: row.high,
    });
  }
  for (const key of conflicts) groups.delete(key);
  return {
    rows: [...groups.values()],
    duplicates,
    conflicts: conflicts.size,
    unknown,
  };
}
export async function syncCatalog(db: PrismaClient) {
  return db.$transaction(async (tx) => {
    const history = await tx.$queryRaw<Definition[]>`
 SELECT DISTINCT result->>'name' AS name,result->>'unit' AS unit,
 (result->>'low')::float8 AS low,(result->>'high')::float8 AS high
 FROM "Record" CROSS JOIN LATERAL jsonb_array_elements(details->'results') result
 WHERE kind='Checkup' AND jsonb_typeof(result->'name')='string'
 AND jsonb_typeof(result->'unit')='string'
 AND jsonb_typeof(result->'low')='number' AND jsonb_typeof(result->'high')='number'
 ORDER BY name,unit`;
    const { rows, ...stats } = planCatalog(
      history,
      await tx.labTest.findMany(),
    );
    const added = rows.length
      ? (await tx.labTest.createMany({ data: rows, skipDuplicates: true }))
          .count
      : 0;
    return { ...stats, added, total: await tx.labTest.count() };
  });
}
