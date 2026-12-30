import { z } from "zod";

// Keys are specimen- and section-specific. Do not use the serum test aliases.
export const urineKeys = [
  "transparency",
  "colour",
  "sg",
  "ph",
  "chemLeucocytes",
  "blood",
  "nitrite",
  "ketones",
  "bilirubin",
  "urobilinogen",
  "protein",
  "glucose",
  "microLeucocytes",
  "erythrocytes",
  "epithelialCells",
] as const;
export type UrineKey = (typeof urineKeys)[number];
export const urineSections = [
  "Urine appearance",
  "Chemistry",
  "Microscopy",
] as const;
const countUnit = "×10⁶/L";
const definitions: Record<UrineKey, [string, string, string?, string?]> = {
  transparency: ["Transparency", "透明度"],
  colour: ["Colour", "顏色"],
  sg: ["SG (Specific gravity)", "尿比重", "1.003–1.035"],
  ph: ["pH", "酸鹼值", "5.0–9.0"],
  chemLeucocytes: ["Leucocytes", "白細胞", "Negative"],
  blood: ["Blood", "血", "Negative"],
  nitrite: ["Nitrite", "亞硝酸鹽", "Negative"],
  ketones: ["Ketones", "酮體", "Negative"],
  bilirubin: ["Bilirubin", "尿膽紅素", "Negative"],
  urobilinogen: ["Urobilinogen", "尿膽元", "Normal"],
  protein: ["Protein", "蛋白質", "Negative"],
  glucose: ["Glucose", "葡萄糖", "Normal"],
  microLeucocytes: ["Leucocytes", "白血球", "<10", countUnit],
  erythrocytes: ["Erythrocytes", "紅血球", "<3", countUnit],
  epithelialCells: ["Epithelial cells", "表皮細胞"],
};
export const urineDefaults = urineKeys.map((key) => {
  const [name, translatedName, reference = "", unit = ""] = definitions[key];
  return { key, name, translatedName, reference, unit };
});
export type UrineTest = (typeof urineDefaults)[number] & { groupId?: string };
export function urineSection(key: UrineKey) {
  const i = urineKeys.indexOf(key);
  return urineSections[i < 2 ? 0 : i < 12 ? 1 : 2];
}
export const isCount = (key: UrineKey) =>
  key === "microLeucocytes" || key === "erythrocytes";
export const isNumeric = (key: UrineKey) =>
  isCount(key) || key === "sg" || key === "ph";
export const urineReading = z.strictObject({
  key: z.enum(urineKeys),
  value: z.string().trim().min(1).max(100),
  reference: z.string().trim().max(80),
  unit: z.string().trim().max(40),
});
export type UrineReading = z.infer<typeof urineReading>;
export const urineSchema = z
  .strictObject({
    rows: z.array(urineReading).max(urineKeys.length),
    notes: z.string().trim().max(500),
  })
  .refine(
    (p) =>
      !!(p.rows.length || p.notes) &&
      new Set(p.rows.map((r) => r.key)).size === p.rows.length,
  );
export type Urine = z.infer<typeof urineSchema>;
export const urineDefinition = z.strictObject({
  name: z.string().trim().min(1).max(80),
  translatedName: z.string().trim().min(1).max(80),
  unit: urineReading.shape.unit,
  reference: urineReading.shape.reference,
});
const normalize = (s: string) => s.normalize("NFKC").trim().toLowerCase();
function qualitative(s: string) {
  const value = normalize(s);
  if (["negative", "neg", "陰性", "阴性"].includes(value)) return "negative";
  if (["normal", "正常"].includes(value)) return "normal";
  return value;
}
export function urineStatus({ key, value, reference }: UrineReading) {
  if (!value.trim() || !reference.trim()) return "";
  if (!isNumeric(key))
    return qualitative(value) === qualitative(reference) ? "Matches" : "Review";
  if (!/^\d*\.?\d+$/.test(value.trim())) return "Review";
  const ref = normalize(reference);
  const pair = ref.match(/^(\d*\.?\d+)\s*[-–~]\s*(\d*\.?\d+)$/);
  if (pair && +pair[1] <= +pair[2])
    return +value < +pair[1] ? "Low" : +value > +pair[2] ? "High" : "In range";
  const upper = ref.match(/^(<|≤|<=)\s*(\d*\.?\d+)$/);
  if (upper)
    return +value < +upper[2] || (upper[1] !== "<" && +value === +upper[2])
      ? "In range"
      : "High";
  return "Review";
}
export function urineUnit(unit: string) {
  return unit
    .normalize("NFKC")
    .replace(/\s|\^/g, "")
    .replace(/^[xX×]/, "")
    .replace(/\/l$/, "/L");
}
export function sortedUrine(tests?: UrineTest[]): UrineTest[] {
  return urineDefaults.map((d) => tests?.find((t) => t.key === d.key) ?? d);
}
