import { pairedName } from "./test-names";
import { useState } from "react";
import { language, t, bilingual, resultLabel } from "./locale";
import {
  isNumeric,
  sortedUrine,
  urineSection,
  urineSections,
  urineStatus,
  urineUnit,
  type Urine,
  type UrineReading,
  type UrineTest,
} from "./urine";
import type { UrineField } from "./vision";
import type { useResultFilters } from "./ResultFilters";

type Filters = ReturnType<typeof useResultFilters>;
export function urineLabels(test: UrineTest) {
  const section = urineSection(test.key);
  return [
    "Urine FEME",
    "尿液檢查",
    "尿液检查",
    test.name,
    test.translatedName,
    pairedName(test.name, t(test.translatedName)),
    t(test.translatedName),
    section,
    t(section),
    test.unit,
  ];
}
export function inPanel(test: UrineTest, filters: Filters) {
  return filters.matches({
    groupId: test.groupId ?? "urine",
    labels: urineLabels(test),
  });
}
export function useUrine(
  tests: UrineTest[] | undefined,
  initial?: Urine,
  fields: UrineField[] = [],
) {
  const [manual, setManual] = useState<Urine>({
    rows: initial?.rows ?? [],
    notes: initial?.notes ?? "",
  });
  const [edits, setEdits] = useState<Partial<Urine>>({});
  const catalog = sortedUrine(tests);
  const rows = catalog.map((test) => {
    const { key, unit, reference } = test;
    const existing = manual.rows.find((r) => r.key === key);
    const field = fields.find((f) => f.key === key);
    const original = edits.rows?.find((r) => r.key === key) ?? existing;
    if (!field || original)
      return original ?? { key, value: "", unit, reference };
    const printedUnit = field.unit?.trim() || unit;
    return {
      key,
      value: field.value ?? "",
      unit: printedUnit,
      reference:
        field.reference?.trim() ||
        (urineUnit(printedUnit) === urineUnit(unit) ? reference : ""),
    };
  });
  const notes =
    edits.notes ??
    (manual.notes || fields.find((f) => f.key === "notes")?.value || "");
  const filled = rows.filter((r) => r.value.trim());
  function change(row: UrineReading) {
    const update = (items: UrineReading[]) => [
      ...items.filter((r) => r.key !== row.key),
      row,
    ];
    if (
      fields.some((f) => f.key === row.key) &&
      !manual.rows.some((r) => r.key === row.key)
    )
      setEdits((old) => ({ ...old, rows: update(old.rows ?? []) }));
    else setManual((old) => ({ ...old, rows: update(old.rows) }));
  }
  function note(value: string) {
    if (fields.some((f) => f.key === "notes"))
      setEdits((old) => ({ ...old, notes: value }));
    else setManual((old) => ({ ...old, notes: value }));
  }
  return {
    catalog,
    rows,
    notes,
    fields,
    change,
    note,
    reset: () => setEdits({}),
    value: filled.length || notes.trim() ? { rows: filled, notes } : undefined,
  };
}

const options: Record<string, string[]> = {
  transparency: ["Clear", "Slightly cloudy", "Cloudy", "Turbid"],
  colour: ["Yellow", "Pale yellow", "Dark yellow", "Amber", "Colourless"],
  epithelialCells: ["Not Seen", "Few", "Moderate", "Many"],
};
function preview(value: string) {
  const label = resultLabel(value);
  return label !== value.trim() ? (
    <small className="result-preview">{label}</small>
  ) : null;
}
export function UrinePanel({
  catalog,
  rows,
  notes,
  filters,
  editor,
}: Urine & {
  catalog: UrineTest[];
  filters: Filters;
  editor?: ReturnType<typeof useUrine>;
}) {
  const visible = catalog.filter(
    (test) => inPanel(test, filters) && rows.some((r) => r.key === test.key),
  );
  const noteMatches = filters.matches({
    groupId: catalog[0]?.groupId ?? "urine",
    labels: [
      "Urine FEME",
      bilingual("Urine FEME"),
      "Microscopy",
      t("Microscopy"),
      notes,
    ],
  });
  if (!visible.length && !(noteMatches && notes)) return null;
  return (
    <div className="urine-panel">
      <strong>{bilingual("Urine FEME")}</strong>
      {urineSections.map((section) => {
        const members = visible.filter(
          (test) => urineSection(test.key) === section,
        );
        const showNotes =
          section === "Microscopy" && noteMatches && (editor || notes);
        if (!members.length && !showNotes) return null;
        return (
          <section key={section}>
            <h3>{bilingual(section)}</h3>
            {!!members.length && (
              <div className="urine-grid urine-head">
                <span>{t("Test name")}</span>
                <span>{t("Finding")}</span>
                <span>{bilingual("Reference")}</span>
                <span>{bilingual("Status")}</span>
              </div>
            )}
            {members.map((test) => {
              const { key } = test;
              const row = rows.find((r) => r.key === key)!;
              const label = pairedName(test.name, t(test.translatedName));
              const name = t(section) + " · " + label;
              const field = editor?.fields.find((f) => f.key === key);
              const status = urineStatus(row);
              const list = isNumeric(key) ? undefined : "choices-" + key;
              return (
                <div
                  key={key}
                  className="urine-grid urine-row"
                  data-urine={key}
                >
                  <strong>{label}</strong>
                  {editor ? (
                    <div className="urine-value">
                      <input
                        aria-label={name}
                        name={"urine-" + key}
                        list={list}
                        maxLength={100}
                        autoComplete="off"
                        value={row.value}
                        onChange={(e) =>
                          editor.change({ ...row, value: e.target.value })
                        }
                      />
                      {list && (
                        <datalist id={list}>
                          {(
                            options[key] ?? [
                              "Negative",
                              "Normal",
                              "Trace",
                              "Positive",
                              "1+",
                              "2+",
                              "3+",
                            ]
                          ).map((value) => (
                            <option
                              key={value}
                              value={
                                value === "Clear" && language !== "en"
                                  ? t("Clear urine")
                                  : t(value)
                              }
                              label={resultLabel(value)}
                            />
                          ))}
                        </datalist>
                      )}
                      {(row.unit || test.unit || field?.unit) && (
                        <input
                          aria-label={name + " · " + t("Unit")}
                          maxLength={40}
                          value={row.unit}
                          onChange={(e) =>
                            editor.change({
                              ...row,
                              unit: e.target.value,
                              reference:
                                urineUnit(e.target.value) ===
                                urineUnit(row.unit)
                                  ? row.reference
                                  : "",
                            })
                          }
                        />
                      )}
                      {preview(row.value)}
                    </div>
                  ) : (
                    <b>
                      {resultLabel(row.value)} {row.unit}
                    </b>
                  )}
                  {editor ? (
                    <div>
                      <input
                        aria-label={name + " · " + t("Reference")}
                        placeholder={t("Reference")}
                        maxLength={80}
                        value={row.reference}
                        onChange={(e) =>
                          editor.change({ ...row, reference: e.target.value })
                        }
                      />
                      {preview(row.reference)}
                    </div>
                  ) : (
                    <span data-caption={bilingual("Reference")}>
                      {resultLabel(row.reference) || "—"}
                    </span>
                  )}
                  <span
                    className={
                      status && status !== "Matches" && status !== "In range"
                        ? "urine-review"
                        : ""
                    }
                  >
                    {status ? resultLabel(status) : "—"}
                  </span>
                  {field && (
                    <small className="source">
                      {t("Page")} {field.page} · {field.source}
                      {row.value !== field.value && (
                        <>
                          {" "}
                          ·{" "}
                          {t(
                            "Check the urine findings against the original report.",
                          )}
                        </>
                      )}
                    </small>
                  )}
                </div>
              );
            })}
            {showNotes &&
              (editor ? (
                <label>
                  {t("Casts, crystals and other findings")}
                  <textarea
                    name="urine-notes"
                    maxLength={500}
                    value={notes}
                    onChange={(e) => editor.note(e.target.value)}
                  />
                </label>
              ) : (
                <p>{notes}</p>
              ))}
          </section>
        );
      })}
    </div>
  );
}
