import { referenceBands } from "./reference";
import { testSections, TestSection, TestSections } from "./TestSections";
import {
  TestNameInput,
  selectDefinition,
  type TestFields,
} from "./TestNameInput";
import { Measurements, readVitals } from "./Vitals";
import { useUrine, UrinePanel, inPanel } from "./UrinePanel";
import type { UrineTest } from "./urine";
import { ResultStatus, useResultSort, ReferenceRange } from "./ResultSort";
import { language, t, bilingual } from "./locale";
import { catalogNames, testLabel, lookupTest } from "./test-names";
import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  Plus,
  X,
  ScanLine,
  ChevronDown,
  ClipboardList,
  FlaskConical,
} from "lucide-react";
import { ResultFilters, useResultFilters } from "./ResultFilters";
import { resultIndex } from "./result-filter";
import {
  withReference,
  indexCatalog,
  matchImport,
  type Candidate,
} from "./parseReport";
import { useQueryClient } from "@tanstack/react-query";
import type { Home } from "./api";
import type { Scan } from "./extract";
import type { Capture } from "./vision";
import { Button } from "./button";
import { schema, type Entry, type Result, type Visit } from "./model";
import { readVisit } from "./visits";
import { day } from "./sample";
import { api, message, type LabTest } from "./api";

export function Account({
  done,
  admin = false,
  landing = false,
}: {
  done: () => void;
  admin?: boolean;
  landing?: boolean;
}) {
  const [register, set] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          await api.post(register ? "/register" : "/login", {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            admin,
          });
          done();
        } catch (e) {
          fail(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h2>
        {admin
          ? t("Admin sign in")
          : register
            ? t("Create account")
            : t("Sign in")}
      </h2>
      {!admin && !landing && (
        <p>{t("Sample records stay separate from your account.")}</p>
      )}
      {register && (
        <label>
          {t("Full name")} <input name="name" required maxLength={60} />
        </label>
      )}
      <label>
        {t("Email")}{" "}
        <input type="email" autoComplete="username" name="email" required />
      </label>
      <label>
        {t("Password")}{" "}
        <input
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          name="password"
          minLength={10}
          maxLength={72}
          required
          placeholder={
            !landing || register ? t("At least 10 characters") : undefined
          }
        />
      </label>
      <p role="alert">{error}</p>
      <Button disabled={busy}>
        {register ? t("Create account") : t("Sign in")}
      </Button>
      {!admin && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            set(!register);
            fail("");
          }}
        >
          {register ? t("Sign in instead") : t("Create account")}
        </Button>
      )}
      {!admin && !register && (
        <a className="admin-link" href="/admin">
          {t("Admin sign in")}
        </a>
      )}
    </form>
  );
}
function CatalogStatus({
  added,
  name,
  unit,
  source,
  demo,
  lookup,
  onAdd,
}: {
  added: ReadonlySet<string>;
  name: string;
  unit: string;
  source?: Candidate;
  demo: boolean;
  lookup: ReturnType<typeof indexCatalog>;
  onAdd: (test: LabTest) => void;
}) {
  const [open, setOpen] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [translation, translate] = useState(lookupTest(name)?.[1] ?? "");
  if (!name.trim()) return null;
  const { test, names } = lookup(name, unit);
  if (source?.bands?.length && !demo && unit.trim()) {
    if (test && referenceBands(test))
      return (
        <small className="catalog-match">
          {t("Using report ranges. Existing catalog rules are unchanged.")}
        </small>
      );
    if (test || !names.length)
      return (
        <small className="catalog-match">
          {t(
            "Saving adds these ranges to your catalog and sends the definition for admin review.",
          )}
        </small>
      );
  }
  if (test && added.has(test.id))
    return (
      <small className="catalog-match">
        {t(demo ? "Added to demo" : "Added · pending admin review")}
      </small>
    );
  if (test)
    return (
      <small className="catalog-match">
        {t("Catalog match")} · {testLabel(test, language)}
        {source?.matched === test.name &&
          source.unit === unit &&
          !!source.defaults?.length && (
            <b>
              {" "}
              · {t("Filled from catalog")} · {source.defaults.map(t).join(", ")}
            </b>
          )}
      </small>
    );
  if (names.length)
    return (
      <small className="catalog-warning">
        {t("Check the unit and range manually. No unique catalog match.")}{" "}
        {t("Unit")} ·{" "}
        {Array.from(new Set(names.map((item) => item.unit))).join(", ")}
      </small>
    );
  return (
    <div className="catalog-warning unmatched-test">
      {t("No catalog match")}
      <Button type="button" variant="ghost" onClick={() => setOpen(!open)}>
        {t(open ? "Cancel" : "Add new test")}
      </Button>
      {open && (
        <div>
          <small>
            {t(
              "Check the name, unit and limits above. Only the test definition goes to the admin for review.",
            )}
          </small>
          <label>
            {t("Translated name")}
            <input
              maxLength={120}
              value={translation}
              onChange={(e) => translate(e.target.value)}
            />
          </label>
          <Button
            type="button"
            disabled={busy}
            onClick={async (e) => {
              const inputs = e.currentTarget
                .closest("[data-row], .test-entry")!
                .querySelectorAll<HTMLInputElement>(".fields input");
              const [name, , unit, low, high] = Array.from(inputs, (input) =>
                input.value.trim(),
              );
              if (
                !name ||
                !unit ||
                !low ||
                !high ||
                !translation.trim() ||
                +low > +high
              )
                return fail(t("Check your entries and reference ranges."));
              const data = {
                name,
                unit,
                low: +low,
                high: +high,
                translatedName: translation.trim(),
              };
              wait(true);
              try {
                const test = demo
                  ? { ...data, id: crypto.randomUUID() }
                  : (await api.post<LabTest>("/pending-tests", data)).data;
                onAdd(test);
              } catch (e) {
                fail(message(e));
              } finally {
                wait(false);
              }
            }}
          >
            {t("Add to catalog")}
          </Button>
          <p role="alert">{error}</p>
        </div>
      )}
    </div>
  );
}
function CheckupSection({
  lab,
  collapsed = false,
  title,
  children,
}: {
  lab: boolean;
  collapsed?: boolean;
  title: ReactNode;
  children: ReactNode;
}) {
  if (!lab)
    return (
      <>
        {title && <strong>{title}</strong>}
        {children}
      </>
    );
  return (
    <details className="checkup-section" open={!collapsed}>
      <summary>
        {title}
        <ChevronDown size={19} />
      </summary>
      {children}
    </details>
  );
}
export function Add({
  tests: catalog = [],
  urineTests,
  existing,
  visionConfigured,
  initial,
  demo,
  save,
}: {
  initial: Entry["kind"];
  tests?: LabTest[];
  urineTests?: UrineTest[];
  existing?: Entry;
  visionConfigured: boolean;
  demo: boolean;
  save: (e: Entry, file?: File) => Promise<void>;
}) {
  const [kind, set] = useState(initial),
    [rows, change] = useState<
      { id: number; source?: Candidate; saved?: Partial<Result> }[]
    >(
      () =>
        existing?.details.results.map((saved, index) => ({
          id: index + 1,
          saved,
        })) ?? [],
    ),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);

  const lab = kind === "Checkup";
  const editingCheckup = lab && !!existing;
  const accordionId = useId();
  const [pending, setPending] = useState<Record<string, string>>({});
  const [issue, setIssue] = useState("");
  const pendingRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<{ id: number; result: Result }>();
  const keys = ["name", "value", "unit", "low", "high"] as const;
  const labels = ["Test", "Value", "Unit", "Low", "High"];
  const dirty = Object.values(pending).some(Boolean);
  function addTest() {
    if (busy || reading || rows.length >= 100) return;
    for (const key of keys) {
      const el = pendingRef.current!.querySelector<HTMLInputElement>(
        '[name="draft' + key + '"]',
      )!;
      if (!el.value.trim() || !el.checkValidity()) {
        el.required = true;
        el.reportValidity();
        el.required = false;
        el.focus();
        return;
      }
    }
    if (+pending.low > +pending.high)
      return setIssue(t("Low must be at or below High."));
    const saved = {
      name: pending.name.trim(),
      value: +pending.value,
      unit: pending.unit.trim(),
      low: +pending.low,
      high: +pending.high,
    };
    const added = { id: next.current++, saved };
    if (editingCheckup) resetOrder();
    change(editingCheckup ? [added, ...rows] : [...rows, added]);
    clearFilters();
    setPending({});
    setIssue("");
    verify(false);
    fail("");
    if (editingCheckup) {
      const entry = pendingRef.current?.querySelector("details");
      if (entry) entry.open = false;
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector(".results-heading")
          ?.scrollIntoView({ block: "start" }),
      );
    } else pendingRef.current?.querySelector("input")?.focus();
  }
  const client = useQueryClient();
  const [localTests, setLocalTests] = useState<LabTest[]>([]);
  const [addedDefinitions, setAddedDefinitions] = useState<Set<string>>(
    () => new Set(),
  );
  const tests = [...catalog, ...localTests];
  const lookup = indexCatalog(tests);
  function addDefinition(test: LabTest) {
    setAddedDefinitions((previous) => new Set(previous).add(test.id));
    if (demo) setLocalTests((items) => [...items, test]);
    else
      client.setQueryData<Home | null>(["home"], (old) =>
        old
          ? {
              ...old,
              tests: [
                ...(old.tests ?? []).filter((item) => item.id !== test.id),
                test,
              ],
            }
          : old,
      );
    verify(false);
  }
  const { display, searchLabels } = catalogNames(tests, language);
  const { order, headers, resetOrder } = useResultSort(display);
  const [edits, setEdits] = useState<Record<number, TestFields>>({});
  const { groups, describe } = resultIndex(lookup, searchLabels, demo);
  const results = rows.map(({ id, source, saved }) => {
    const initial = source ?? saved;
    const fields =
      edits[id] ??
      Object.fromEntries(
        keys.map((key) => [key, String(initial?.[key] ?? "")]),
      );
    const numeric = (key: string) =>
      fields[key] === "" ? NaN : Number(fields[key]);
    const result: Result = {
      name: fields.name,
      unit: fields.unit,
      value: numeric("value"),
      low: numeric("low"),
      high: numeric("high"),
    };
    const reportBands =
      initial?.bands?.length &&
      initial.name === result.name.trim() &&
      (!initial.unit || initial.unit === result.unit.trim()) &&
      initial.low === result.low &&
      initial.high === result.high
        ? initial.bands
        : undefined;
    if (reportBands) result.bands = reportBands;
    return {
      id,
      source,
      reportBands,
      changed: keys.some((key) => fields[key] !== String(initial?.[key] ?? "")),
      fields,
      result: withReference(result, lookup),
      ...describe(id === focused?.id ? focused.result : result),
    };
  });
  // Sort the rendered copy only. Keep the active row still until focus leaves it.
  const originalCount = existing?.details.results.length ?? 0;
  if (editingCheckup)
    results.sort(
      (a, b) => Math.max(b.id, originalCount) - Math.max(a.id, originalCount),
    );
  order(results, (row) =>
    row.id === focused?.id ? focused.result : row.result,
  );
  const [draft, setDraft] = useState<Capture>();
  const urine = useUrine(urineTests, existing?.details.urine, draft?.urine);
  const urineRows = urine.value?.rows ?? [];
  const urineGroup = urine.catalog[0]?.groupId ?? "urine";
  if (lab) groups.set(urineGroup, bilingual("Urine"));
  const filters = useResultFilters(groups);
  const visibleUrine = urine.catalog.filter(
    (test) =>
      urineRows.some((r) => r.key === test.key) && inPanel(test, filters),
  );
  const { clearFilters, matches } = filters;
  const sections = testSections(groups, tests, urineGroup, demo);
  const newest = editingCheckup
    ? rows.reduce((id, row) => Math.max(id, row.id), originalCount)
    : originalCount;
  const topGroup =
    newest > originalCount
      ? results.find((row) => row.id === newest)?.groupId
      : editingCheckup && draft?.urine?.length
        ? urineGroup
        : undefined;
  if (topGroup)
    sections.sort(
      (a, b) => Number(b.id === topGroup) - Number(a.id === topGroup),
    );
  const moveSave =
    editingCheckup &&
    (newest > originalCount ||
      rows.length !== originalCount ||
      results.some((row) => row.changed) ||
      urine.notes !== (existing?.details.urine?.notes ?? "") ||
      urineRows.length !== (existing?.details.urine?.rows.length ?? 0) ||
      urineRows.some((row) => {
        const old = existing?.details.urine?.rows.find(
          (item) => item.key === row.key,
        );
        return (
          !old ||
          old.value !== row.value ||
          old.reference !== row.reference ||
          old.unit !== row.unit
        );
      }));
  const visible = results.filter(
    (item) => item.id === focused?.id || matches(item),
  );
  function renderFields(
    fields: TestFields,
    update: (next: TestFields) => void,
    id?: number,
  ) {
    const draft = id === undefined;
    const disabled = draft && (busy || reading || rows.length >= 100);
    return keys.map((key, j) => {
      const name = draft ? "draft" + key : key + id;
      const onType = (value: string) => update({ ...fields, [key]: value });
      return key === "name" ? (
        <TestNameInput
          key={key}
          name={name}
          tests={tests}
          value={fields.name ?? ""}
          disabled={disabled}
          required={!draft}
          onType={onType}
          onChoose={(test) => {
            verify(false);
            update(selectDefinition(fields, test));
          }}
        />
      ) : (
        <label key={key}>
          <span className="field-caption">
            {key === "low" || key === "high"
              ? bilingual(labels[j])
              : t(labels[j])}
          </span>
          <input
            name={name}
            type={key === "unit" ? "text" : "number"}
            step="any"
            maxLength={120}
            required={!draft}
            value={fields[key] ?? ""}
            disabled={disabled}
            onChange={(e) => onType(e.target.value)}
          />
        </label>
      );
    });
  }
  function translatedLabel(row: { name: string; unit: string }) {
    const label = display(row);
    return label !== row.name ? (
      <strong className="block mt-2 mb-1 text-sm text-emerald-800">
        {label}
      </strong>
    ) : null;
  }
  const editingVisits = !!existing && !lab;
  const [visits, setVisits] = useState<
    { id: number; visit: Visit; imported?: boolean }[]
  >(() => existing?.details.visits?.map((visit, id) => ({ id, visit })) ?? []);
  const nextVisit = useRef(visits.length);
  function addVisit(visit: Visit, imported = false) {
    const id = nextVisit.current++;
    setVisits((list) => [...list, { id, visit, imported }]);
    verify(false);
    requestAnimationFrame(() =>
      formRef.current
        ?.querySelector<HTMLElement>('[data-visit="' + id + '"]')
        ?.scrollIntoView({ block: "center" }),
    );
  }
  const [file, attach] = useState<File>();
  const [vision, useVisionMode] = useState(false);
  const filled = useRef(
    new Map<HTMLInputElement | HTMLTextAreaElement, string>(),
  );
  const [scan, result] = useState<Scan>();
  const [progress, update] = useState("");
  const [reading, working] = useState(false);
  const [reviewed, verify] = useState(false);
  const current = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dateEdited = useRef(false);
  const next = useRef(rows.length + 1);
  const imported =
    !!draft || rows.some((r) => r.source) || visits.some((v) => v.imported);
  useEffect(() => () => current.current?.abort(), []);
  function reset() {
    urine.reset();
    setVisits((list) => list.filter((v) => !v.imported));
    for (const [input, original] of filled.current) input.value = original;
    filled.current.clear();
    setDraft(undefined);
    current.current?.abort();
    attach(undefined);
    result(undefined);
    update("");
    working(false);
    verify(false);
    fail("");
    const manual = rows.filter((r) => !r.source);
    change(manual);
  }
  async function choose(f: File, send = false) {
    reset();
    if (f.size > 25 * 1024 * 1024 || !f.size)
      return fail(t("Choose a nonempty file up to 25 MB."));
    attach(f);
    if (vision && !send) return;
    if (
      !vision &&
      ((!lab && !editingVisits) || !/^(application\/pdf|image\/)/.test(f.type))
    )
      return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    working(true);
    update(t(vision ? "Reading with OpenAI Vision…" : "Opening report…"));
    const timeout = setTimeout(() => {
      controller.abort();
      working(false);
      update(
        t("Reading timed out. Try a smaller report or enter results manually."),
      );
    }, 120000);
    signal.addEventListener("abort", () => clearTimeout(timeout), {
      once: true,
    });
    try {
      let data: Scan | Capture;
      if (vision) {
        const body = new FormData();
        body.append("kind", kind);
        body.append("consent", "yes");
        body.append("file", f, "report");
        const capture = (await api.post<Capture>("/capture", body, { signal }))
          .data;
        if (signal.aborted) return;
        setDraft(capture);
        if (capture.urine?.length) clearFilters();
        for (const field of [
          "title",
          "provider",
          "date",
          "treatment",
        ] as const) {
          if (existing) break;
          const input = formRef.current?.elements.namedItem(field);
          if (!(
            input instanceof HTMLInputElement ||
            input instanceof HTMLTextAreaElement
          ))
            continue;
          if (
            !input.value ||
            (field === "date" && input.value === day() && !dateEdited.current)
          ) {
            filled.current.set(input, input.value);
            input.value = capture[field];
          }
        }
        data = capture;
      } else {
        const { extract } = await import("./extract");
        data = await extract(
          f,
          signal,
          (s) => {
            if (!signal.aborted) update(s);
          },
          editingVisits,
        );
        if (signal.aborted) return;
        result(data);
      }
      if (editingVisits) {
        const visit =
          "pages" in data
            ? readVisit(data.pages)
            : {
                date: data.date,
                provider: data.provider,
                treatment: data.treatment,
                notes: data.title,
              };
        addVisit(visit, true);
        update(
          t(
            "Check the visit details against the original. Fill in any missing fields.",
          ),
        );
        return;
      }
      const manual = rows.filter((r) => !r.source);
      const added = data.rows.slice(0, 100 - manual.length).map((source) => ({
        id: next.current++,
        source: matchImport(source, lookup),
      }));
      if (added.length) {
        clearFilters();
        if (editingCheckup) resetOrder();
        change([...manual, ...added]);
      }
      update(
        vision && !lab
          ? t(
              "Check the visit details against the original. Fill in any missing fields.",
            )
          : data.rows.length
            ? added.length +
              t(" of ") +
              data.rows.length +
              t(
                " matching results filled. Check for missing rows and transcription errors.",
              )
            : "urine" in data && data.urine?.length
              ? t("Check the urine findings against the original report.")
              : "measurements" in data && data.measurements.length
                ? t(
                    "Check the summary measurements against the original report.",
                  )
                : t(
                    "No complete results found. Enter results manually or try a clearer report.",
                  ),
      );
    } catch (e) {
      if (!signal.aborted)
        update(
          vision
            ? message(e)
            : t(
                "Could not read this file. Try an unlocked PDF or a clear image, or enter results manually.",
              ),
        );
    } finally {
      clearTimeout(timeout);
      if (!signal.aborted) working(false);
    }
  }
  const saveButton = (
    <Button
      disabled={
        busy ||
        reading ||
        (imported && !reviewed) ||
        !!(vision && file && !draft)
      }
    >
      {t(existing ? "Save changes" : "Save record")}{" "}
    </Button>
  );
  const reviewBlock = (
    <>
      {" "}
      {imported && (
        <label className="verify">
          <input
            type="checkbox"
            required
            checked={reviewed}
            onChange={(e) => verify(e.target.checked)}
          />
          {vision || editingVisits
            ? t("I checked every captured field against the original document.")
            : t(
                "I checked the date, results, units and ranges against the original report.",
              )}{" "}
        </label>
      )}
      <p role="alert">{error}</p>
    </>
  );
  return (
    <form
      ref={formRef}
      onInvalidCapture={(e) => {
        const input = e.target as HTMLElement;
        const section = input.closest(
          "details.checkup-section, details.result-group",
        );
        if (section instanceof HTMLDetailsElement) section.open = true;
        if (input.closest("[data-row][hidden]")) flushSync(clearFilters);
      }}
      onChange={(e) => {
        if (e.target.closest(".result-filters")) return;
        if (!(
          e.target instanceof HTMLInputElement && e.target.type === "checkbox"
        ))
          verify(false);
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          reading ||
          busy ||
          (imported && !reviewed) ||
          (vision && file && !draft)
        )
          return;
        const form = new FormData(e.currentTarget),
          read = (key: string) => String(form.get(key) ?? "");
        if (lab && dirty) {
          setIssue(t("Add the pending test or clear it before saving."));
          const section = pendingRef.current?.querySelector("details");
          if (section) section.open = true;
          pendingRef.current?.querySelector("input")?.focus();
          return;
        }
        const vitals = lab ? readVitals(form) : undefined;
        if (lab && !rows.length && !vitals && !urine.value)
          return fail(t("Enter a measurement or add a test."));
        const parsed = schema.safeParse({
          kind,
          title: read("title"),
          date: read("date"),
          details: {
            vitals,
            urine: lab ? urine.value : undefined,
            provider: read("provider"),
            notes: read("notes"),
            treatment: lab ? "" : read("treatment"),
            visits: editingVisits
              ? visits.map(({ id }) => ({
                  date: read("visitDate" + id),
                  provider: read("visitProvider" + id),
                  treatment: read("visitTreatment" + id),
                  notes: read("visitNotes" + id),
                }))
              : undefined,
            results: lab
              ? rows.map(({ id: i }) => ({
                  bands: results.find((row) => row.id === i)?.reportBands,
                  name: read("name" + i),
                  value: +read("value" + i),
                  unit: read("unit" + i),
                  low: +read("low" + i),
                  high: +read("high" + i),
                }))
              : [],
          },
        });
        if (!parsed.success) {
          if (lab) {
            flushSync(clearFilters);
            const bad = results.find(
              (row) =>
                row.result.low > row.result.high ||
                !row.fields.name.trim() ||
                !row.fields.unit.trim(),
            );
            const target = formRef.current?.querySelector<HTMLDetailsElement>(
              bad
                ? `details.result-group:has([data-row="${bad.id}"])`
                : ".report-summary details",
            );
            if (target) {
              target.open = true;
              target.scrollIntoView({ block: "nearest" });
            }
          }
          return fail(
            !lab
              ? t("Check the date and treatment for each visit.")
              : t(
                  "Check entries and make sure each lower limit is at or below its upper limit.",
                ),
          );
        }
        wait(true);
        try {
          await save(
            {
              ...parsed.data,
              importedRanges: rows.flatMap(({ source }, i) => {
                const row = parsed.data.details.results[i];
                if (!source?.vision || !row?.bands) return [];
                const { test, names } = lookup(row.name, row.unit);
                if (test ? referenceBands(test) : names.length) return [];
                return [i];
              }),
              id: existing?.id ?? crypto.randomUUID(),
              revision: existing?.revision,
            },
            demo ? undefined : file,
          );
        } catch (e) {
          fail(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h2>
        {t(existing ? (lab ? "Edit checkup" : "Edit treatment") : "Add record")}
      </h2>
      {demo && (
        <p>
          {t(
            "Sample mode · Changes last until you reload. Use fictional data.",
          )}
        </p>
      )}
      {existing ? (
        <p>
          {editingVisits
            ? t(
                "Add another visit below or import a treatment document. Existing attachments are kept.",
              )
            : t(
                "Add tests below or import another report. Existing attachments are kept.",
              )}
        </p>
      ) : (
        <div className="flex gap-2">
          {(["Checkup", "Treatment"] as const).map((k) => (
            <Button
              type="button"
              key={t(k)}
              variant={kind === k ? "default" : "outline"}
              disabled={busy}
              onClick={() => {
                if (kind !== k) {
                  if (
                    imported &&
                    !confirm(
                      t("Discard extracted results and switch record type?"),
                    )
                  )
                    return;
                  reset();
                  set(k);
                }
              }}
            >
              {t(k)}
            </Button>
          ))}
        </div>
      )}
      {(lab || !demo || editingVisits) && (
        <div className="import-box">
          <CheckupSection
            collapsed={editingCheckup}
            lab={lab}
            title={
              <>
                <ScanLine size={18} />
                {existing
                  ? t(lab ? "Import additional results" : "Import treatment")
                  : lab
                    ? t("Import report")
                    : t("Attachment")}
              </>
            }
          >
            {!demo && (
              <>
                <div className="capture-options">
                  <Button
                    type="button"
                    disabled={!!file || busy}
                    aria-pressed={!vision}
                    variant={vision ? "outline" : "default"}
                    onClick={() => useVisionMode(false)}
                  >
                    {t(lab || editingVisits ? "On device" : "Attach only")}
                  </Button>
                  <Button
                    type="button"
                    disabled={!visionConfigured || !!file || busy}
                    aria-pressed={vision}
                    variant={vision ? "default" : "outline"}
                    onClick={() => useVisionMode(true)}
                  >
                    OpenAI Vision
                  </Button>
                </div>
                {!visionConfigured && (
                  <small>{t("OpenAI Vision is not configured.")}</small>
                )}
              </>
            )}
            {vision && (
              <small>
                {t(
                  "Send the entire file, including any personal details, to OpenAI for transcription. API charges may apply. Use only authorized documents. Nothing is saved to your account until you save the record.",
                )}
              </small>
            )}
            {(lab || editingVisits) && !vision && (
              <small>
                {t(
                  "PDF or image · English text · Up to 25 MB. Read on this device.",
                )}{" "}
                {demo
                  ? t("Files stay in this browser.")
                  : t("The file uploads when you save.")}
              </small>
            )}
            {!file ? (
              <label>
                {vision
                  ? t("Choose a PDF, JPEG, PNG or WebP file.")
                  : existing
                    ? t("Choose a report")
                    : lab
                      ? demo
                        ? t("Choose a report")
                        : t("Choose a report or attach audio or video")
                      : t("PDF, image, audio or video up to 25 MB")}
                <input
                  type="file"
                  disabled={busy || (editingVisits && visits.length >= 100)}
                  accept={
                    vision
                      ? "application/pdf,image/jpeg,image/png,image/webp"
                      : "application/pdf,image/jpeg,image/png,image/webp,image/gif" +
                        (demo || existing
                          ? ""
                          : ",video/mp4,video/quicktime,video/webm,audio/mpeg,audio/wav,audio/mp4,audio/webm,audio/ogg")
                  }
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = "";
                    if (f) void choose(f);
                  }}
                />
              </label>
            ) : (
              <div className="chosen">
                <span>{file.name}</span>
                <Button
                  type="button"
                  disabled={busy}
                  variant="ghost"
                  onClick={() => {
                    if (
                      !imported ||
                      confirm(
                        t(
                          "Remove file and discard its extracted rows, including your changes?",
                        ),
                      )
                    )
                      reset();
                  }}
                >
                  {reading ? t("Cancel") : t("Remove")}
                </Button>
              </div>
            )}
            {vision && file && !draft && !reading && (
              <Button type="button" onClick={() => choose(file, true)}>
                {t("Send to OpenAI and extract")}
              </Button>
            )}
            <div role="status">{progress}</div>
            {!!draft?.skipped.length && (
              <details open>
                <summary>
                  {t("Check manually · not imported")} ({draft.skipped.length})
                </summary>
                <pre>{draft.skipped.join("\n")}</pre>
              </details>
            )}
            {scan?.truncated && (
              <b>
                {t(
                  "Only the first 12 pages were read. Check the remaining pages manually.",
                )}{" "}
              </b>
            )}
            {scan && (
              <details>
                <summary>{t("View extracted text")}</summary>
                <pre>
                  {scan.pages
                    .map(
                      (text, i) =>
                        t("Page ") +
                        (i + 1) +
                        "\n" +
                        (text || t("No text recognized")),
                    )
                    .join("\n\n")}
                </pre>
              </details>
            )}
          </CheckupSection>
        </div>
      )}
      <div className={lab ? "report-summary" : undefined}>
        <CheckupSection
          collapsed={editingCheckup}
          lab={lab}
          title={
            lab ? (
              <>
                <ClipboardList size={18} />
                {t("Report summary details")}
              </>
            ) : null
          }
        >
          <label>
            {lab ? t("Report title") : t("Illness or concern")}
            <input
              required
              name="title"
              maxLength={120}
              key={kind}
              defaultValue={existing?.title}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              {t("Date")}{" "}
              <input
                type="date"
                name="date"
                required
                defaultValue={existing?.date ?? day()}
                onChange={() => {
                  dateEdited.current = true;
                  verify(false);
                }}
                max={day()}
              />
            </label>
            <label>
              {t("Clinic or provider")}{" "}
              <input
                name="provider"
                maxLength={120}
                defaultValue={existing?.details.provider}
              />
            </label>
          </div>
          {lab && (
            <Measurements
              initial={existing?.details.vitals}
              readings={draft?.measurements}
            />
          )}
        </CheckupSection>
      </div>
      {lab ? (
        <>
          <div
            className="test-entry"
            ref={pendingRef}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                e.target instanceof HTMLInputElement &&
                e.target.closest(".fields") &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                addTest();
              }
            }}
          >
            <CheckupSection
              collapsed={editingCheckup}
              lab
              title={
                <>
                  <FlaskConical size={18} />
                  {t("New test result")}
                </>
              }
            >
              <p>{t("Enter values and reference limits from the report.")}</p>
              {!!tests.length && (
                <label>
                  {t("Add from test catalog")}
                  <select
                    disabled={busy || reading || rows.length >= 100}
                    value=""
                    onChange={(e) => {
                      const selected = tests.find(
                        (test) => test.id === e.target.value,
                      );
                      if (!selected) return;
                      setPending(selectDefinition(pending, selected));
                      setIssue("");
                      pendingRef.current
                        ?.querySelector<HTMLInputElement>('[name="draftvalue"]')
                        ?.focus();
                    }}
                  >
                    <option value="">{t("Choose a test")}</option>
                    {tests.map((test) => (
                      <option key={test.id} value={test.id}>
                        {testLabel(test, language)} ({test.unit})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="fields">
                {renderFields(pending, (next) => {
                  setIssue("");
                  setPending(next);
                })}
              </div>
              {existing && (
                <CatalogStatus
                  added={addedDefinitions}
                  key={pending.name ?? ""}
                  name={pending.name ?? ""}
                  unit={pending.unit ?? ""}
                  demo={demo}
                  lookup={lookup}
                  onAdd={addDefinition}
                />
              )}
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  disabled={busy || reading || rows.length >= 100}
                  onClick={addTest}
                >
                  <Plus size={17} />
                  {t("Add test")}
                </Button>
                {dirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setPending({});
                      setIssue("");
                    }}
                  >
                    {t("Clear")}
                  </Button>
                )}
                {rows.length >= 100 && t("Test limit reached.")}
              </div>
              {issue && <p role="alert">{issue}</p>}
            </CheckupSection>
          </div>
          {moveSave && reviewBlock}
          <ResultFilters
            action={moveSave ? saveButton : undefined}
            filters={filters}
            total={rows.length + urineRows.length}
            count={visible.length + visibleUrine.length}
          />
          <TestSections
            exclusive={editingCheckup}
            filterKey={filters.search + filters.activeGroup}
            revision={rows.length + (draft?.urine?.length ?? 0)}
          >
            {sections.map((section) => {
              // Keep filtered inputs mounted for native form validation and saving.
              const members = results.filter((r) => r.groupId === section.id);
              const count = members.filter(
                (r) => r.id === focused?.id || matches(r),
              ).length;
              const isUrine = section.id === urineGroup;
              const showPanel =
                isUrine &&
                (urine.catalog.some((test) => inPanel(test, filters)) ||
                  (!!urine.notes &&
                    matches({ groupId: urineGroup, labels: [urine.notes] })));
              return (
                <TestSection
                  accordion={editingCheckup ? accordionId : undefined}
                  key={section.id}
                  {...section}
                  hidden={!count && !showPanel}
                  count={count + (isUrine ? visibleUrine.length : 0)}
                >
                  {isUrine && (
                    <UrinePanel
                      catalog={urine.catalog}
                      rows={urine.rows}
                      notes={urine.notes}
                      filters={filters}
                      editor={urine}
                    />
                  )}
                  {!!members.length && (
                    <table
                      className="checkup-table edit-results"
                      hidden={!count}
                      aria-label={section.label}
                    >
                      {headers}
                      {members.map(
                        ({
                          id: i,
                          source,
                          reportBands,
                          fields,
                          result,
                          ...item
                        }) => {
                          const { name, unit } = fields;
                          const translation = translatedLabel({ name, unit });
                          return (
                            <tbody
                              data-row={i}
                              key={i}
                              hidden={focused?.id !== i && !matches(item)}
                              onFocus={() =>
                                setFocused((prev) =>
                                  prev?.id === i ? prev : { id: i, result },
                                )
                              }
                              onBlur={(e) => {
                                if (e.currentTarget.contains(e.relatedTarget))
                                  return;
                                setFocused(undefined);
                                if (
                                  editingCheckup &&
                                  !e.relatedTarget &&
                                  describe(result).groupId !== item.groupId
                                ) {
                                  requestAnimationFrame(() => {
                                    const group =
                                      formRef.current?.querySelector<HTMLDetailsElement>(
                                        `details.result-group:not([hidden]):has([data-row="${i}"]:not([hidden]))`,
                                      );
                                    if (group && !group.open) group.open = true;
                                  });
                                }
                              }}
                            >
                              {(source || translation) && (
                                <tr className="row-detail">
                                  <td colSpan={6}>
                                    {source && (
                                      <small className="source">
                                        {t("Page ")}
                                        {source.page} ·{" "}
                                        {source.vision
                                          ? "OpenAI"
                                          : source.ocr
                                            ? "OCR"
                                            : "PDF"}{" "}
                                        · {source.source}
                                      </small>
                                    )}
                                    {translation}
                                  </td>
                                </tr>
                              )}
                              <tr className="fields">
                                {renderFields(
                                  fields,
                                  (next) =>
                                    setEdits((prev) => ({
                                      ...prev,
                                      [i]: next,
                                    })),
                                  i,
                                ).map((field, j) => (
                                  <td key={keys[j]}>{field}</td>
                                ))}
                                <td>
                                  <div className="result-actions">
                                    <ResultStatus result={result} />
                                    <button
                                      type="button"
                                      aria-label={t("Remove test")}
                                      disabled={reading || busy}
                                      onClick={() => {
                                        verify(false);
                                        change(rows.filter((n) => n.id !== i));
                                      }}
                                    >
                                      <X size={16} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                              <tr className="row-detail">
                                <td colSpan={6}>
                                  {referenceBands(result) && (
                                    <ReferenceRange
                                      rows={referenceBands(result)!}
                                      unit={result.unit}
                                    />
                                  )}
                                  {source?.bands && !reportBands && (
                                    <small className="catalog-warning">
                                      {t(
                                        "Edited test or limits. Report ranges removed.",
                                      )}
                                    </small>
                                  )}
                                  <CatalogStatus
                                    added={addedDefinitions}
                                    key={name}
                                    name={name}
                                    unit={unit}
                                    source={
                                      source && {
                                        ...source,
                                        bands: reportBands,
                                      }
                                    }
                                    demo={demo}
                                    lookup={lookup}
                                    onAdd={addDefinition}
                                  />
                                </td>
                              </tr>
                            </tbody>
                          );
                        },
                      )}
                    </table>
                  )}
                </TestSection>
              );
            })}
          </TestSections>
        </>
      ) : (
        <label>
          {t("Treatment received")}{" "}
          <textarea
            name="treatment"
            required
            maxLength={500}
            defaultValue={existing?.details.treatment}
          />
        </label>
      )}
      <label>
        {t("Notes")}{" "}
        <textarea
          name="notes"
          maxLength={5000}
          defaultValue={existing?.details.notes}
        />
      </label>
      {editingVisits && (
        <>
          {visits.map(({ visit, id, imported: fromFile }, i) => (
            <fieldset className="visit" key={id} data-visit={id}>
              <header>
                <strong>
                  {t("Additional treatment")} {i + 1}
                </strong>
                <button
                  type="button"
                  disabled={busy || reading}
                  aria-label={t("Remove treatment")}
                  onClick={() => {
                    if (fromFile) {
                      if (
                        confirm(
                          t(
                            "Remove file and discard its extracted rows, including your changes?",
                          ),
                        )
                      )
                        reset();
                    } else
                      setVisits((list) =>
                        list.filter((item) => item.id !== id),
                      );
                    verify(false);
                  }}
                >
                  <X size={18} />
                </button>
              </header>
              {fromFile && (
                <small className="source">
                  {vision ? "OpenAI" : t("On device")} · {file?.name}
                </small>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label>
                  {t("Date")}
                  <input
                    type="date"
                    required
                    name={"visitDate" + id}
                    defaultValue={visit.date}
                    max={day()}
                  />
                </label>
                <label>
                  {t("Clinic or provider")}
                  <input
                    name={"visitProvider" + id}
                    maxLength={120}
                    defaultValue={visit.provider}
                  />
                </label>
              </div>
              <label>
                {t("Treatment received")}
                <textarea
                  required
                  name={"visitTreatment" + id}
                  maxLength={500}
                  defaultValue={visit.treatment}
                />
              </label>
              <label>
                {t("Notes")}
                <textarea
                  name={"visitNotes" + id}
                  maxLength={5000}
                  defaultValue={visit.notes}
                />
              </label>
            </fieldset>
          ))}
          <Button
            variant="ghost"
            type="button"
            disabled={busy || reading || visits.length >= 100}
            onClick={() =>
              addVisit({ date: day(), provider: "", treatment: "", notes: "" })
            }
          >
            <Plus />
            {t("Add treatment")}
          </Button>
        </>
      )}
      {!moveSave && (
        <>
          {reviewBlock}
          {saveButton}
        </>
      )}
    </form>
  );
}
