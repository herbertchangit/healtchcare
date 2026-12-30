import { t } from "./locale";
import type { Entry, Result } from "./model";
export const day = (ago = 0) => {
  const now = new Date();
  now.setDate(now.getDate() - ago);
  return new Date(+now - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
function labs(v: number[]): Result[] {
  return [
    { name: t("Glucose"), value: v[0], unit: "mg/dL", low: 70, high: 99 },
    {
      name: t("Total cholesterol"),
      value: v[1],
      unit: "mg/dL",
      low: 120,
      high: 200,
    },
    { name: t("Hemoglobin"), value: v[2], unit: "g/dL", low: 13, high: 17 },
    { name: t("Vitamin D"), value: v[3], unit: "ng/mL", low: 30, high: 80 },
  ];
}
function entry(
  ago: number,
  title: string,
  provider: string,
  treatment = "",
  results: Result[] = [],
): Entry {
  return {
    id: String(ago),
    kind: treatment ? "Treatment" : "Checkup",
    date: day(ago),
    title,
    details: { provider, notes: "", treatment, results },
  };
}
export const sample = [
  entry(
    3,
    t("Annual health screening"),
    t("Greenfield Medical Center"),
    "",
    labs([92, 216, 14.6, 38]),
  ),
  entry(
    12,
    t("Seasonal allergies"),
    t("Westside Clinic"),
    t("Prescription review"),
  ),
  entry(
    29,
    t("Lower back pain"),
    t("Oak Physiotherapy"),
    t("Physiotherapy session"),
  ),
  entry(
    65,
    t("Routine blood work"),
    t("Greenfield Medical Center"),
    "",
    labs([98, 220, 14.1, 34]),
  ),
  entry(
    85,
    t("Lower back pain"),
    t("Oak Physiotherapy"),
    t("Initial assessment"),
  ),
  entry(
    125,
    t("Blood panel"),
    t("Greenfield Medical Center"),
    "",
    labs([95, 204, 14.9, 29]),
  ),
];
