import { useId, useState } from "react";
import type { LabTest } from "./api";
import { t, language } from "./locale";
import { lookupTest, testLabel, testKey } from "./test-names";

export type TestFields = Record<string, string>;
export function selectDefinition(
  fields: TestFields,
  test: LabTest,
): TestFields {
  const next = {
    ...fields,
    name: test.name,
    unit: fields.unit?.trim() ? fields.unit : test.unit,
  };
  // Reference limits from a different unit must not be mixed into the result.
  if (testKey("", next.unit) !== testKey("", test.unit)) return next;
  const low = fields.low || String(test.low),
    high = fields.high || String(test.high);
  return +low <= +high ? { ...next, low, high } : next;
}

const normalize = (s: string) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
function suggestions(tests: LabTest[], query: string) {
  const prefix: LabTest[] = [],
    other: LabTest[] = [];
  for (const test of tests) {
    const labels = [
      testLabel(test, language),
      test.name,
      test.translatedName,
      ...(lookupTest(test.name) ?? []),
    ].map(normalize);
    if (labels.some((label) => label.startsWith(query))) prefix.push(test);
    else if (labels.some((label) => label.includes(query))) other.push(test);
  }
  return [...prefix, ...other];
}

export function TestNameInput({
  name,
  value,
  required,
  disabled,
  tests,
  onType,
  onChoose,
}: {
  name: string;
  value: string;
  required: boolean;
  disabled?: boolean;
  tests: LabTest[];
  onType: (value: string) => void;
  onChoose: (test: LabTest) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const query = normalize(value);
  const matches = open && query ? suggestions(tests, query) : [];
  const visible = matches.length > 0;
  function toggle(show: boolean) {
    setActive(-1);
    setOpen(show);
  }
  function choose(test: LabTest) {
    toggle(false);
    onChoose(test);
  }
  return (
    <div className="test-name">
      <label>
        <span className="field-caption">{t("Test")}</span>
        <input
          type="text"
          name={name}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? id : undefined}
          aria-activedescendant={
            matches[active] ? id + "-" + active : undefined
          }
          autoComplete="off"
          required={required}
          disabled={disabled}
          maxLength={120}
          value={value}
          onChange={(e) => {
            onType(e.target.value);
            toggle(true);
          }}
          onClick={() => toggle(true)}
          onBlur={() => toggle(false)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && visible) {
              e.preventDefault();
              toggle(false);
              return;
            }
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && query) {
              e.preventDefault();
              const count = visible
                ? matches.length
                : suggestions(tests, query).length;
              if (!count) return;
              const index =
                e.key === "ArrowDown"
                  ? (active + 1) % count
                  : active <= 0
                    ? count - 1
                    : active - 1;
              setOpen(true);
              setActive(index);
              requestAnimationFrame(() =>
                document
                  .getElementById(id + "-" + index)
                  ?.scrollIntoView({ block: "nearest" }),
              );
            }
            if (e.key === "Enter" && visible) {
              e.preventDefault();
              e.stopPropagation();
              if (matches[active]) choose(matches[active]);
              else if (matches.length === 1) choose(matches[0]);
              else setActive(0);
            }
          }}
        />
      </label>
      {visible && (
        <ul role="listbox" aria-label={t("Choose a test")} id={id}>
          {matches.map((test, i) => (
            <li
              key={test.id ?? i}
              id={id + "-" + i}
              role="option"
              aria-selected={active === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(test)}
            >
              {testLabel(test, language)}
              <small>
                {test.unit} · {test.low} – {test.high}
              </small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
