import { Prisma, type LabTest, type PendingTest } from "@prisma/client";
import { z } from "zod";
import { lookupTest, testKey } from "./test-names";
import { bandsSchema, referenceBands, type Band } from "./reference";
import type { Result } from "./model";

type Definition = LabTest | PendingTest;
export function hasRules(test: Definition) {
  return !!referenceBands({ ...test, bands: test.bands as Band[] | null });
}
function matches(test: Definition, name: string, unit: string) {
  const key = testKey(name, unit);
  return (
    testKey(test.name, test.unit) === key ||
    testKey(test.translatedName, test.unit) === key
  );
}

export function personalCatalog<T extends LabTest>(
  shared: T[],
  pending: Omit<PendingTest, "userId">[],
) {
  const catalog: (T | Omit<PendingTest, "userId">)[] = [...shared];
  for (const proposal of pending) {
    const index = shared.findIndex((t) =>
      matches(t, proposal.name, proposal.unit),
    );
    if (index < 0) catalog.push(proposal);
    else if (proposal.bands && !hasRules(shared[index])) {
      const { low, high, bands } = proposal;
      catalog[index] = { ...shared[index], low, high, bands };
    }
  }
  return catalog;
}

// Only the definition of a reviewed, newly imported row may leave the record.
export async function queueRanges(
  tx: Prisma.TransactionClient,
  userId: string,
  results: Result[],
  input: unknown,
) {
  const indices = z
    .array(z.number().int().min(0).max(99))
    .max(100)
    .parse(input ?? []);
  if (!indices.length) return;
  const shared = await tx.labTest.findMany();
  const personal = await tx.pendingTest.findMany({ where: { userId } });
  const proposals = new Map<string, Prisma.PendingTestCreateManyInput>();
  const conflicts = new Set<string>();
  for (const i of indices) {
    const row = results[i];
    if (!row?.bands?.length) continue;
    const candidates = shared.filter((t) => matches(t, row.name, row.unit));
    const existing = candidates[0];
    if (candidates.length > 1 || (existing && hasRules(existing))) continue;
    const pending = personal.filter((t) =>
      matches(t, existing?.name ?? row.name, row.unit),
    );
    if (pending.length > 1 || (pending[0] && hasRules(pending[0]))) continue;
    const target = existing ?? pending[0];
    const name = target?.name ?? row.name;
    const unit = target?.unit ?? row.unit;
    const key = testKey(name, unit);
    const previous = proposals.get(key);
    if (
      previous &&
      JSON.stringify(previous.bands) !== JSON.stringify(row.bands)
    )
      conflicts.add(key);
    proposals.set(key, {
      userId,
      name,
      unit,
      translatedName: target?.translatedName ?? lookupTest(name)?.[1] ?? name,
      low: row.low,
      high: row.high,
      bands: row.bands,
    });
  }
  for (const [key, data] of proposals) {
    if (conflicts.has(key)) continue;
    const prior = personal.find((t) => matches(t, data.name, data.unit));
    if (prior) {
      await tx.pendingTest.updateMany({
        where: { id: prior.id, bands: { equals: Prisma.DbNull } },
        data: { low: data.low, high: data.high, bands: data.bands },
      });
    } else
      await tx.pendingTest.createMany({ data: [data], skipDuplicates: true });
  }
}

export async function approveDefinition(
  tx: Prisma.TransactionClient,
  id: string,
) {
  const {
    name,
    translatedName,
    unit,
    low,
    high,
    bands: raw,
  } = await tx.pendingTest.delete({ where: { id } });
  const bands = raw ? bandsSchema.parse(raw) : undefined;
  const candidates = (await tx.labTest.findMany()).filter((t) =>
    matches(t, name, unit),
  );
  const existing = candidates[0];
  if (!existing)
    await tx.labTest.create({
      data: { name, translatedName, unit, low, high, bands },
    });
  else if (candidates.length === 1 && bands?.length && !hasRules(existing)) {
    await tx.labTest.updateMany({
      where: {
        id: existing.id,
        bands: { equals: existing.bands === null ? Prisma.DbNull : [] },
      },
      data: { low, high, bands },
    });
  }
}
