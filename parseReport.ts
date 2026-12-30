import type { Result } from "./model";
import type { LabTest } from "./api";
import { testKey } from "./test-names";
import { referenceBands } from "./reference";
export function withReference(
  result: Result,
  lookup: ReturnType<typeof indexCatalog>,
): Result {
  if (result.bands?.length) return result;
  const { test } = lookup(result.name, result.unit);
  if (
    !test ||
    !result.unit.trim() ||
    result.low !== test.low ||
    result.high !== test.high
  )
    return result;
  // Keep this display metadata out of the saved checkup and preserve report limits.
  return { ...result, bands: referenceBands(test) ?? test.bands ?? undefined };
}
export type Candidate = Pick<Result, "name" | "value"> &
  Partial<Pick<Result, "unit" | "low" | "high" | "bands">> & {
    defaults?: string[];
    matched?: string;
    ambiguous?: boolean;
    source: string;
    page: number;
    ocr: boolean;
    vision?: boolean;
  };
const number = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
export function indexCatalog(catalog: LabTest[]) {
  const index = new Map<string, LabTest[]>();
  for (const test of catalog) {
    for (const key of new Set([
      testKey(test.name, ""),
      testKey(test.translatedName, ""),
    ])) {
      const list = index.get(key) ?? [];
      list.push(test);
      index.set(key, list);
    }
  }
  return (name: string, unit = "") => {
    const names = index.get(testKey(name, "")) ?? [];
    const matches = unit.trim()
      ? names.filter((test) => testKey("", test.unit) === testKey("", unit))
      : names;
    return { test: matches.length === 1 ? matches[0] : undefined, names };
  };
}
export function matchImport(
  row: Candidate,
  catalog: LabTest[] | ReturnType<typeof indexCatalog>,
): Candidate {
  const lookup = Array.isArray(catalog) ? indexCatalog(catalog) : catalog;
  const { test, names } = lookup(row.name, row.unit);
  if (!test) return { ...row, ambiguous: names.length > 0 };
  const filled = { ...row, matched: test.name, defaults: [] as string[] };
  if (!filled.unit) {
    filled.unit = test.unit;
    filled.defaults.push("Unit");
  }
  if ((row.low ?? test.low) <= (row.high ?? test.high)) {
    if (row.low == null) {
      filled.low = test.low;
      filled.defaults.push("Low");
    }
    if (row.high == null) {
      filled.high = test.high;
      filled.defaults.push("High");
    }
  }
  return filled;
}
const range = String.raw`\s*[\[(]?\s*(${number})\s*(?:-|to|~)\s*(${number})\s*[\])]?\s*`;
const unit = String.raw`([a-zµμ%][a-z0-9µμ%./^·²³-]*|(?:10\^?|[x×]10\^?)\d+\/[a-zµμ]+)`;
const start = String.raw`^([\p{L}][\p{L}\d .(),/_+%-]{0,79}?)\s*:?\s+(${number})(?:\s*(?:high|low|[HL*↑↓]))?\s+`;
const patterns = [
  new RegExp(start + unit + "\\s+" + range + "$", "iu"),
  new RegExp(start + range + unit + "$", "iu"),
];
export function parseLine(source: string): Result | undefined {
  const line = source
    .replace(/[（）：～％]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0),
    )
    .replace(/(\p{Script=Han})\s+(?=\p{Script=Han})/gu, "$1")
    .replace(/[−–—‐]/g, "-")
    .replace(/[|]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (line.length > 220) return;
  for (const [i, re] of patterns.entries()) {
    const m = re.exec(line);
    if (!m) continue;
    const name = m[1].trim(),
      value = Number(m[2]),
      unit = m[i ? 5 : 3],
      low = Number(m[i ? 3 : 4]),
      high = Number(m[i ? 4 : 5]);
    if (
      low > high ||
      ![low, value, high].every(Number.isFinite) ||
      /^(high|low|h|l|to)$/i.test(unit)
    )
      return;
    if (
      /\s\d+(?:\.\d+)?$/.test(name) &&
      !/\b(?:vitamin|factor|type|t|b) \d+$/i.test(name)
    )
      return;
    return { name, value, unit, low, high };
  }
}
const partialStart = start.replace(/\\s\+$/, "");
const partialPatterns = [
  new RegExp(partialStart + "\\s+" + range + "$", "iu"),
  new RegExp(partialStart + "\\s+" + unit + "$", "iu"),
  new RegExp(partialStart + "$", "iu"),
];
function partialLine(source: string) {
  const line = source
    .trim()
    .replace(/[−–—‐]/g, "-")
    .replace(/：/g, ":")
    .replace(/\s+/g, " ");
  if (line.length > 220 || /[<>≤≥]/.test(line)) return;
  // Explicitly empty table cells preserve which limit is missing.
  const cells = line.split("|").map((x) => x.trim());
  if (cells.length === 5 && cells.some((x) => !x)) {
    const [name, value, u, lo, hi] = cells;
    const numeric = new RegExp("^" + number + "$");
    if (
      !/^\p{L}/u.test(name) ||
      !numeric.test(value) ||
      [lo, hi].some((x) => x && !numeric.test(x)) ||
      (lo && hi && +lo > +hi)
    )
      return;
    return {
      name,
      value: +value,
      unit: u || undefined,
      low: lo ? +lo : undefined,
      high: hi ? +hi : undefined,
    };
  }
  for (const [i, re] of partialPatterns.entries()) {
    const m = re.exec(line);
    if (!m) continue;
    const name = m[1].trim(),
      value = Number(m[2]);
    if (
      !Number.isFinite(value) ||
      /\s\d+(\.\d+)?$/.test(name) ||
      /^(?:page|age|id|patient|date|dob|year|time|phone|report|sample|reference|total pages|頁碼|页码|年齡|年龄|日期|編號|编号)(?:\s|$)/i.test(
        name,
      )
    )
      return;
    if (i === 0)
      return +m[3] <= +m[4]
        ? { name, value, low: +m[3], high: +m[4] }
        : undefined;
    if (i === 1 && !/^(high|low|h|l)$/i.test(m[3]))
      return { name, value, unit: m[3] };
    return { name, value };
  }
}
export function candidates(text: string, page: number, ocr: boolean) {
  return text.split(/\r?\n/).flatMap((source) => {
    const row = parseLine(source) ?? partialLine(source);
    return row ? [{ ...row, source: source.trim(), page, ocr }] : [];
  });
}
