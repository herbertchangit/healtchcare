import { z } from "zod";

const band = z.strictObject({
  label: z.string().trim().min(1).max(48),
  translated: z.string().trim().max(48),
  upper: z.string().trim().max(32),
  inclusive: z.boolean(),
  warn: z.boolean(),
});
export type Band = z.infer<typeof band>;

// Each boundary is entered once. Its complement starts the following interval.
export const bandsSchema = z
  .array(band)
  .max(20)
  .refine((rows) => {
    if (!rows.length) return true;
    if (rows.length < 2 || rows.at(-1)?.upper !== "") return false;
    return rows
      .slice(0, -1)
      .every(
        ({ upper }, i) =>
          /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(upper) &&
          Number.isFinite(+upper) &&
          (!i || +upper > +rows[i - 1].upper),
      );
  });
export function bandLimits(rows: Band[]) {
  return {
    low: Number(rows[0].upper),
    high: Number(rows[rows.length - 2].upper),
  };
}
export function bandIndex(rows: Band[], value: number) {
  return rows.findIndex(
    (row) =>
      row.upper === "" ||
      value < +row.upper ||
      (row.inclusive && value === +row.upper),
  );
}
export function interval(rows: Band[], i: number) {
  const previous = rows[i - 1],
    row = rows[i];
  if (!previous) return (row.inclusive ? "≤ " : "< ") + row.upper;
  if (row.upper === "")
    return (previous.inclusive ? "> " : "≥ ") + previous.upper;
  if (!previous.inclusive && row.inclusive)
    return previous.upper + "–" + row.upper;
  return (
    (previous.inclusive ? "> " : "≥ ") +
    previous.upper +
    " / " +
    (row.inclusive ? "≤ " : "< ") +
    row.upper
  );
}
export const vcaBands: Band[] = [
  {
    label: "Negative",
    translated: "",
    upper: "11.1",
    inclusive: false,
    warn: false,
  },
  {
    label: "Equivocal",
    translated: "",
    upper: "12.0",
    inclusive: true,
    warn: true,
  },
  {
    label: "Positive",
    translated: "",
    upper: "",
    inclusive: false,
    warn: true,
  },
];
type Definition = {
  name: string;
  unit: string;
  low: number;
  high: number;
  bands?: Band[] | null;
};
export function referenceBands(r: Definition) {
  if (r.bands != null) return r.bands.length ? r.bands : undefined;
  // Keep the supplied IgA report readable on older catalogs and offline samples.
  if (
    /^(?:ebv[\s-]*vca[\s-]*iga|eb病毒[殼壳]抗原iga抗[體体])$/i.test(
      r.name.normalize("NFKC").trim(),
    ) &&
    /^AU\/mL$/i.test(r.unit.trim()) &&
    r.low === 11.1 &&
    r.high === 12
  )
    return vcaBands;
}
