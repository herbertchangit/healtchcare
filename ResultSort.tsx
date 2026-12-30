import { useState } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { status, type Result } from "./model";
import { t, language, bilingual, resultLabel } from "./locale";
import { referenceBands, bandIndex, interval, type Band } from "./reference";
const resultColumns = [
  ["name", "Test name"],
  ["value", "Value"],
  ["unit", "Unit"],
  ["low", "Low"],
  ["high", "High"],
  ["status", "Status"],
] as const;
type ResultColumn = (typeof resultColumns)[number][0];
function bandLabel(row: Band) {
  return resultLabel(row.label, row.translated);
}
export function ReferenceRange({ rows, unit }: { rows: Band[]; unit: string }) {
  return (
    <small className="vca-range">
      {rows
        .map((row, i) => bandLabel(row) + " " + interval(rows, i))
        .join(" · ")}{" "}
      {unit}
    </small>
  );
}
const collator = new Intl.Collator(language, {
  numeric: true,
  sensitivity: "base",
});

function complete(r: Result) {
  return [r.value, r.low, r.high].every(Number.isFinite) && r.low <= r.high;
}
export function ResultStatus({ result }: { result: Result }) {
  if (!complete(result)) return <span>—</span>;
  const rows = referenceBands(result);
  if (rows) {
    const band = rows[bandIndex(rows, result.value)];
    return <em className={band.warn ? "warn" : ""}>{bandLabel(band)}</em>;
  }
  const tag = status(result);
  return (
    <em className={tag === "In range" ? "" : "warn"}>{resultLabel(tag)}</em>
  );
}

export function useResultSort(display: (r: Result) => string) {
  const [sort, setSort] = useState<{
    column: ResultColumn;
    direction: "ascending" | "descending";
  }>();

  function order<T>(items: T[], read: (item: T) => Result) {
    if (!sort) return;
    const { column, direction } = sort;
    function key(r: Result) {
      switch (column) {
        case "name":
          return display(r).trim();
        case "unit":
          return r.unit.trim();
        case "status": {
          if (!complete(r)) return NaN;
          const rows = referenceBands(r);
          return rows
            ? bandIndex(rows, r.value)
            : r.value < r.low
              ? 0
              : r.value > r.high
                ? 2
                : 1;
        }
        default:
          return r[column];
      }
    }
    items.sort((left, right) => {
      const a = key(read(left)),
        b = key(read(right));
      const missingA = a === "" || Number.isNaN(a),
        missingB = b === "" || Number.isNaN(b);
      if (missingA || missingB) return Number(missingA) - Number(missingB);
      const diff =
        typeof a === "number" && typeof b === "number"
          ? a - b
          : collator.compare(String(a), String(b));
      return direction === "ascending" ? diff : -diff;
    });
  }
  const headers = (
    <thead>
      <tr>
        {resultColumns.map(([column, label]) => {
          const direction =
            sort?.column === column ? sort.direction : undefined;
          const Icon =
            direction === "ascending"
              ? ArrowUp
              : direction === "descending"
                ? ArrowDown
                : ArrowUpDown;
          return (
            <th key={column} scope="col" aria-sort={direction}>
              <button
                type="button"
                onClick={() =>
                  setSort({
                    column,
                    direction:
                      direction === "ascending" ? "descending" : "ascending",
                  })
                }
              >
                {["low", "high", "status"].includes(column)
                  ? bilingual(label)
                  : t(label)}
                <Icon size={15} aria-hidden="true" />
              </button>
            </th>
          );
        })}
      </tr>
    </thead>
  );
  return { order, headers, resetOrder: () => setSort(undefined) };
}
