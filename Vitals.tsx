import { useState } from "react";
import { t } from "./locale";
import type { Vitals } from "./model";
import type { Reading } from "./vision";

const fields = [
  ["height", "Height", "cm"],
  ["weight", "Weight", "kg"],
  ["systolic", "Blood pressure", "mmHg"],
  ["pulse", "Pulse", "bpm"],
  ["spo2", "SpO₂", "%"],
  ["bmi", "BMI", "kg/m²"],
] as const;

export function readVitals(form: FormData): Vitals | undefined {
  const values: Vitals = {};
  for (const [key] of [...fields, ["diastolic"]] as const) {
    const raw = form.get(key);
    if (raw) values[key] = Number(raw);
  }
  return Object.keys(values).length ? values : undefined;
}

export function Summary({ values }: { values: Vitals }) {
  return (
    <dl className="vitals">
      {fields.map(
        ([key, label, unit]) =>
          values[key] != null && (
            <div key={key}>
              <dt>{t(label)}</dt>
              <dd>
                {values[key]}
                {key === "systolic" && "/" + values.diastolic}{" "}
                <small>{unit}</small>
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}

type Inputs = Partial<Record<keyof Vitals, string>>;
function calculate(values: Inputs) {
  const h = Number(values.height),
    w = Number(values.weight);
  return h > 0 && w > 0 ? (w / (h / 100) ** 2).toFixed(1) : undefined;
}
export function Measurements({
  initial = {},
  readings = [],
}: {
  initial?: Vitals;
  readings?: Reading[];
}) {
  const [manual, setManual] = useState<Inputs>(() => {
    const values: Inputs = Object.fromEntries(
      Object.entries(initial).map(([k, v]) => [k, String(v)]),
    );
    if (values.bmi && Number(values.bmi) === Number(calculate(values)))
      delete values.bmi;
    return values;
  });
  return (
    <MeasurementFields
      key={readings.length ? "vision" : "manual"}
      manual={manual}
      setManual={setManual}
      readings={readings}
    />
  );
}

function MeasurementFields({
  manual,
  setManual,
  readings,
}: {
  manual: Inputs;
  setManual: (values: Inputs) => void;
  readings: Reading[];
}) {
  // Keep the file's fields separate so removing the report restores pre-import inputs.
  const [imported] = useState(() =>
    readings.map((reading) => ({
      ...reading,
      kept: Object.keys(reading.values).some(
        (key) =>
          !!manual[key as keyof Vitals] ||
          (key === "bmi" && !!calculate(manual)),
      ),
    })),
  );
  const [captured, setCaptured] = useState<Inputs>(() =>
    Object.fromEntries(
      imported
        .filter((r) => !r.kept)
        .flatMap((r) =>
          Object.entries(r.values).map(([k, v]) => [k, String(v)]),
        ),
    ),
  );
  const values = { ...manual, ...captured };
  const computed = calculate(values);
  function input(key: keyof Vitals, partner?: keyof Vitals) {
    const derived = key === "bmi" && !values.bmi ? computed : undefined;
    const bp =
      key === "systolic"
        ? "Systolic"
        : key === "diastolic"
          ? "Diastolic"
          : undefined;
    return (
      <input
        type="number"
        step="any"
        min={key === "spo2" ? 0 : 0.01}
        max={key === "spo2" ? 100 : undefined}
        required={partner ? !!values[partner] : false}
        aria-label={bp && t(bp)}
        placeholder={bp && t(bp)}
        name={key}
        value={derived ?? values[key] ?? ""}
        readOnly={derived != null}
        onChange={(e) =>
          key in captured
            ? setCaptured({ ...captured, [key]: e.target.value })
            : setManual({ ...manual, [key]: e.target.value })
        }
      />
    );
  }
  return (
    <section className="measurements">
      <strong>{t("Checkup summary")}</strong>
      {imported.length > 0 && (
        <div className="catalog-match mt-2">
          <strong>OpenAI Vision · {t("Check against the report")}</strong>
          {imported.map(({ page, source, kept }, i) => (
            <div key={i}>
              {t("Page ")}
              {page} · {source}
              {kept && <b> · {t("Existing value kept")}</b>}
            </div>
          ))}
        </div>
      )}
      <div className="vitals">
        {fields.map(([key, label, unit]) =>
          key === "systolic" ? (
            <fieldset key={key}>
              <legend>
                {t(label)} <small>mmHg</small>
              </legend>
              <div className="pressure">
                {input(key, "diastolic")} / {input("diastolic", key)}
              </div>
            </fieldset>
          ) : (
            <label key={key}>
              {t(label)}{" "}
              <small>
                {unit}
                {key === "bmi" && computed
                  ? " · " + t("Calculated") + (values.bmi ? " " + computed : "")
                  : ""}
              </small>
              {input(key)}
            </label>
          ),
        )}
      </div>
    </section>
  );
}
