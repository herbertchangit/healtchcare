import type { PrismaClient } from "@prisma/client";
import { lookupTest } from "./test-names";

// Use complete names only. A substring such as "albumin" can refer to different specimens.
const categories = [
  {
    name: "Haematology",
    translatedName: "血液學",
    tests: [
      "Haemoglobin",
      "Haemoglobin (Hb)",
      "Hemoglobin (Hb)",
      "RBC",
      "Total RBC",
      "White Cell Count",
      "Total WBC",
      "Platelets",
      "Polymorphs",
      "Neutrophils",
      "Basophils",
      "Eosinophils",
      "Monocytes",
      "Lymphocytes",
      "MCH",
      "MCHC",
      "MCV",
      "MPV",
      "PDW",
      "PCV",
      "RDW",
      "ESR",
      "ESR (Westergren)",
      "Erythrocyte sedimentation rate",
    ],
  },
  {
    name: "Renal Function",
    translatedName: "腎功能",
    tests: [
      "Creatinine",
      "Urea",
      "Uric Acid",
      "eGFR",
      "Calcium",
      "Corrected Calcium",
      "Phosphate",
      "Phosphorus",
    ],
  },
  {
    name: "Electrolytes",
    translatedName: "電解質",
    tests: ["Sodium", "Potassium", "Chloride", "Bicarbonate", "Magnesium"],
  },
  {
    name: "Liver Function",
    translatedName: "肝功能",
    aliases: ["liver funciton"],
    tests: [
      "ALT",
      "AST",
      "SGPT",
      "SGOT",
      "SGOT/AST",
      "SGPT/ALT",
      "GGT",
      "Gamma Glutamyl Transpeptidase(GGT)",
      "ALP",
      "Alkaline Phosphatase",
      "Albumin",
      "Globulin",
      "Total Protein",
      "Total Bilirubin",
      "A/G Ratio",
      "Albumin/Globulin ratio",
    ],
  },
  {
    name: "Iron Studies",
    translatedName: "鐵代謝檢查",
    tests: [
      "Serum Iron",
      "Ferritin",
      "Transferrin",
      "Transferrin saturation",
      "TIBC",
    ],
  },
  {
    name: "Thyroid Function Assays",
    translatedName: "甲狀腺功能檢測",
    tests: ["TSH", "Free Thyroxine (FT4)", "Free T4", "FT4", "Free T3", "FT3"],
  },
  {
    name: "Lipids",
    translatedName: "脂質",
    tests: [
      "Total Cholesterol",
      "HDL cholesterol",
      "LDL cholesterol",
      "Non-HDL",
      "Triglycerides",
      "Triglyceride",
      "LDL Cholesterol/HDL ratio",
      "Total Cholesterol/HDL ratio",
    ],
  },
  {
    name: "Hepatitis Serology",
    translatedName: "肝炎血清學",
    tests: [
      "Anti-HBs",
      "HBsAb",
      "Hepatitis B surface antibody",
      "HBsAg",
      "Anti-HBc",
      "Anti-HCV",
      "乙型肝炎表面抗體",
      "乙型肝炎表面抗体",
    ],
  },
  {
    name: "General Biochemistry",
    translatedName: "一般生物化學",
    tests: ["Glucose", "Fasting Glucose", "HbA1c"],
  },
];
export const demoGroupNames = categories.map((group) => group.name);
const key = (name: string) =>
  (lookupTest(name)?.[0] ?? name)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, "");
const byTest = new Map(
  categories.flatMap((group) =>
    group.tests.map((name) => [key(name), group] as const),
  ),
);
export function classifyTest(name: string) {
  return byTest.get(key(name));
}

export async function assignTestGroups(db: PrismaClient) {
  return db.$transaction(async (tx) => {
    const tests = await tx.labTest.findMany({
      where: { groupId: null },
      select: { id: true, name: true },
    });
    const groups = await tx.testGroup.findMany();
    const batches = new Map<(typeof categories)[number], string[]>();
    for (const test of tests) {
      const group = classifyTest(test.name);
      if (!group) continue;
      const ids = batches.get(group) ?? [];
      ids.push(test.id);
      batches.set(group, ids);
    }
    let assigned = 0,
      created = 0;
    const counts: Record<string, number> = {};
    for (const [group, ids] of batches) {
      const nameKey = group.name.toLowerCase();
      let target =
        groups.find((g) => g.nameKey === nameKey) ??
        groups.find((g) => group.aliases?.includes(g.nameKey));
      if (!target) {
        target = await tx.testGroup.create({
          data: {
            name: group.name,
            translatedName: group.translatedName,
            nameKey,
          },
        });
        created++;
      }
      const { count } = await tx.labTest.updateMany({
        where: { id: { in: ids }, groupId: null },
        data: { groupId: target.id },
      });
      counts[target.name] = count;
      assigned += count;
    }
    return {
      assigned,
      created,
      counts,
      remaining: await tx.labTest.count({ where: { groupId: null } }),
    };
  });
}
