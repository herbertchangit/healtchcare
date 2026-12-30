import {
  referenceBands,
  bandIndex,
  bandsSchema,
  bandLimits,
} from "./reference";
import { z } from "zod";
import { urineSchema } from "./urine";
const label = z.string().trim().min(1).max(120);
const visit = z.object({
  date: z.iso.date(),
  provider: z.string().max(120),
  treatment: z.string().trim().min(1).max(500),
  notes: z.string().max(5000),
});
export type Visit = z.infer<typeof visit>;
const positive = z.number().positive().optional();
const vitals = z
  .object({
    height: positive,
    weight: positive,
    systolic: positive,
    diastolic: positive,
    pulse: positive,
    spo2: z.number().min(0).max(100).optional(),
    bmi: positive,
  })
  .refine((v) => (v.systolic == null) === (v.diastolic == null));
export type Vitals = z.infer<typeof vitals>;
const result = z
  .object({
    name: label,
    value: z.number(),
    unit: label,
    low: z.number(),
    high: z.number(),
    bands: bandsSchema.optional(),
  })
  .refine(
    (r) =>
      !r.bands ||
      (r.bands.length >= 2 &&
        r.low === bandLimits(r.bands).low &&
        r.high === bandLimits(r.bands).high),
  )
  .refine((r) => r.low <= r.high, "Check reference range");
export const schema = z
  .object({
    kind: z.enum(["Checkup", "Treatment"]),
    title: label,
    date: z.iso.date(),
    details: z.object({
      provider: z.string().max(120),
      notes: z.string().max(5000),
      treatment: z.string().max(500),
      visits: z.array(visit).max(100).optional(),
      vitals: vitals.optional(),
      urine: urineSchema.optional(),
      results: z.array(result).max(100),
    }),
  })
  .refine(
    (r) =>
      r.kind === "Treatment"
        ? !!r.details.treatment.trim() &&
          !r.details.results.length &&
          !r.details.vitals &&
          !r.details.urine
        : (!!r.details.results.length ||
            !!r.details.urine ||
            Object.values(r.details.vitals ?? {}).some((v) => v != null)) &&
          !r.details.visits?.length,
    "Enter a treatment or checkup result",
  );
export type Entry = z.infer<typeof schema> & {
  importedRanges?: number[];
  id: string;
  fileName?: string;
  revision?: number;
  attachments?: { id: string; fileName: string }[];
};
export type Result = z.infer<typeof result>;
export function status(r: Result) {
  const rows = referenceBands(r);
  if (rows) return rows[bandIndex(rows, r.value)]?.label ?? "—";
  return r.value < r.low ? "Low" : r.value > r.high ? "High" : "In range";
}
export function trend(records: Entry[], r: Result) {
  return records
    .flatMap((e) =>
      e.details.results
        .filter(
          (x) =>
            x.unit === r.unit && x.name.toLowerCase() === r.name.toLowerCase(),
        )
        .map((x) => ({ ...x, date: e.date })),
    )
    .reverse();
}
