// Keep related but distinct assays (e.g. calcium and corrected calcium) separate.
const terms: string[][] = [
  ["Calcium", "鈣", "钙"],
  [
    "Corrected Calcium",
    "校正鈣",
    "校正钙",
    "Adjusted calcium",
    "Albumin corrected calcium",
  ],
  ["Chloride", "氯離子", "氯离子"],
  ["Creatinine", "肌酸酐", "肌酐", "肌酸酐"],
  ["Haemoglobin", "血紅素", "血红蛋白", "Hemoglobin", "HGB", "Hb", "血紅蛋白"],
  [
    "MCHC",
    "平均紅血球血紅素濃度",
    "平均红细胞血红蛋白浓度",
    "Mean corpuscular haemoglobin concentration",
    "Mean corpuscular hemoglobin concentration",
  ],
  ["MCV", "平均紅血球體積", "平均红细胞体积", "Mean corpuscular volume"],
  ["MPV", "平均血小板體積", "平均血小板体积", "Mean platelet volume"],
  [
    "PCV",
    "紅血球壓積",
    "红细胞压积",
    "Packed cell volume",
    "Haematocrit",
    "Hematocrit",
    "HCT",
    "血球容積比",
  ],
  ["PDW", "血小板分布寬度", "血小板分布宽度", "Platelet distribution width"],
  ["Phosphate", "磷酸鹽", "磷酸盐"],
  ["Platelets", "血小板計數", "血小板计数", "Platelet count", "PLT"],
  ["Potassium", "鉀", "钾"],
  [
    "RBC",
    "紅血球計數",
    "红细胞计数",
    "Red cell count",
    "Red blood cell count",
    "RBC count",
  ],
  ["RDW", "紅血球分布寬度", "红细胞分布宽度", "Red cell distribution width"],
  ["Sodium", "鈉", "钠"],
  ["Urea", "尿素", "尿素"],
  ["Uric Acid", "尿酸", "尿酸"],
  [
    "White Cell Count",
    "白血球計數",
    "白细胞计数",
    "WBC",
    "White blood cell count",
    "WBC count",
  ],
  [
    "MCH",
    "平均紅血球血紅素量",
    "平均红细胞血红蛋白量",
    "Mean corpuscular hemoglobin",
    "Mean corpuscular haemoglobin",
  ],
  ["Glucose", "血糖", "血糖", "Blood glucose"],
  ["Fasting Glucose", "空腹血糖", "空腹血糖", "Fasting blood glucose"],
  [
    "HbA1c",
    "糖化血紅素",
    "糖化血红蛋白",
    "Glycated haemoglobin",
    "Glycated hemoglobin",
  ],
  ["Total cholesterol", "總膽固醇", "总胆固醇"],
  ["HDL cholesterol", "高密度脂蛋白膽固醇", "高密度脂蛋白胆固醇", "HDL-C"],
  ["LDL cholesterol", "低密度脂蛋白膽固醇", "低密度脂蛋白胆固醇", "LDL-C"],
  ["Triglycerides", "三酸甘油脂", "甘油三酯"],
  ["Albumin", "白蛋白", "白蛋白"],
  ["Total protein", "總蛋白", "总蛋白"],
  ["ALT", "丙胺酸轉氨酶", "丙氨酸氨基转移酶", "Alanine aminotransferase"],
  [
    "AST",
    "天門冬胺酸轉氨酶",
    "天冬氨酸氨基转移酶",
    "Aspartate aminotransferase",
  ],
  ["TSH", "促甲狀腺激素", "促甲状腺激素", "Thyroid stimulating hormone"],
  ["Vitamin D", "維他命 D", "维生素 D"],
  ["Vitamin B12", "維他命 B12", "维生素 B12"],
  ["Ferritin", "鐵蛋白", "铁蛋白"],
  ["Magnesium", "鎂", "镁"],
];
const normalize = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const names = new Map(
  terms.flatMap((term) =>
    term.map((alias) => [normalize(alias), term] as const),
  ),
);
export const lookupTest = (name: string) => names.get(normalize(name));
export function pairedName(name: string, chinese: string) {
  const label = chinese.trim();
  return label &&
    !/^(nil|n\/a|—|-)$/i.test(label) &&
    normalize(label) !== normalize(name)
    ? name.trim() + "/" + label
    : name.trim();
}
export function testLabel(
  test: { name: string; translatedName?: string },
  language: string,
) {
  const term = lookupTest(test.name);
  const text = test.translatedName?.trim();
  const fallback =
    term?.[language === "zh-Hans" ? 2 : 1] ??
    (normalize(test.name) === "n:l ratio"
      ? language === "zh-Hans"
        ? "中性粒细胞与淋巴细胞比值"
        : "嗜中性球與淋巴球比值"
      : "");
  const chinese =
    text &&
    !/^(nil|n\/a|—|-)$/i.test(text) &&
    normalize(text) !== normalize(test.name)
      ? translatedTest(test.name, text, language)
      : fallback;
  return pairedName(
    term && /\p{Script=Han}/u.test(test.name) ? term[0] : test.name,
    chinese,
  );
}
export function translatedTest(
  name: string,
  translation: string,
  language: string,
) {
  const term = lookupTest(name);
  return term && translation === term[1] && language === "zh-Hans"
    ? term[2]
    : translation;
}
export function testKey(name: string, unit: string) {
  // SI prefixes are case-sensitive. Normalize micro symbols and count notation only.
  const u = unit
    .normalize("NFKC")
    .replace(/\s/g, "")
    .replace(/^μ/, "u")
    .replace(/^[xX×](?=10)/, "")
    .replace(/\/l$/, "/L");
  return JSON.stringify([normalize(lookupTest(name)?.[0] ?? name), u]);
}

type TestName = { name: string; unit: string };
type CatalogName = TestName & { translatedName: string };
export function catalogNames(catalog: CatalogName[] = [], language: string) {
  const index = new Map<string, CatalogName[]>();
  for (const test of catalog) {
    for (const key of new Set([
      testKey(test.name, ""),
      testKey(test.translatedName, ""),
    ])) {
      const matches = index.get(key) ?? [];
      matches.push(test);
      index.set(key, matches);
    }
  }
  function match(result: TestName) {
    const matches = index.get(testKey(result.name, ""));
    if (!matches?.length) return;
    const exact = matches.filter(
      (test) => testKey("", test.unit) === testKey("", result.unit),
    );
    if (exact.length === 1) return exact[0];
    if (new Set(matches.map((test) => testKey(test.name, ""))).size > 1) return;
    // A unit mismatch is harmless for a label only when all translations agree.
    if (
      matches.every((test) => test.translatedName === matches[0].translatedName)
    )
      return matches[0];
  }
  function display(result: TestName) {
    const test = match(result);
    if (!test) return testLabel(result, language);
    const name = /\p{Script=Han}/u.test(result.name) ? test.name : result.name;
    return testLabel({ name, translatedName: test.translatedName }, language);
  }
  function searchLabels(result: TestName) {
    const test = match(result);
    if (!test)
      return [result.name, display(result), ...(lookupTest(result.name) ?? [])];
    return [
      display(result),
      result.name,
      test.name,
      test.translatedName,
      translatedTest(test.name, test.translatedName, "zh-Hans"),
      ...(lookupTest(test.name) ?? []),
    ];
  }
  return { display, searchLabels };
}
