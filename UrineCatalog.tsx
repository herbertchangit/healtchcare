import { pairedName } from "./test-names";
import { useState } from "react";
import { Button } from "./button";
import { api, message } from "./api";
import { t, bilingual, resultLabel } from "./locale";
import { urineSection, urineSections, type UrineTest } from "./urine";

export function UrineCatalog({
  items,
  reload,
}: {
  items: UrineTest[];
  reload: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!items.length) return null;
  return (
    <div className="urine-panel">
      <strong>{bilingual("Urine FEME")}</strong>
      {urineSections.map((section) => {
        const tests = items.filter(
          (test) => urineSection(test.key) === section,
        );
        if (!tests.length) return null;
        return (
          <section key={section}>
            <h3>{bilingual(section)}</h3>
            {tests.map((test) =>
              editing === test.key ? (
                <form
                  key={test.key}
                  className="visit"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const data = Object.fromEntries(
                      new FormData(event.currentTarget),
                    );
                    setBusy(true);
                    try {
                      await api.put("/admin/urine-tests/" + test.key, data);
                      await reload();
                      setEditing(undefined);
                    } catch (e) {
                      setError(message(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <label>
                    {t("Test name")}
                    <input
                      name="name"
                      required
                      maxLength={80}
                      defaultValue={test.name}
                    />
                  </label>
                  <label>
                    {t("Translated name")}
                    <input
                      name="translatedName"
                      required
                      maxLength={80}
                      defaultValue={test.translatedName}
                    />
                  </label>
                  <label>
                    {t("Unit")}
                    <input
                      name="unit"
                      maxLength={40}
                      defaultValue={test.unit}
                    />
                  </label>
                  <label>
                    {t("Reference")}
                    <input
                      name="reference"
                      maxLength={80}
                      defaultValue={test.reference}
                    />
                  </label>
                  {error && <p role="alert">{error}</p>}
                  <div>
                    <Button disabled={busy}>{t("Save changes")}</Button>
                    <Button
                      type="button"
                      disabled={busy}
                      variant="ghost"
                      onClick={() => setEditing(undefined)}
                    >
                      {t("Cancel")}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="admin-row" key={test.key}>
                  <div>
                    <strong>
                      {pairedName(test.name, t(test.translatedName))}
                    </strong>
                  </div>
                  <div>
                    <small>{t("Reference")}</small>
                    {resultLabel(test.reference) || "—"} {test.unit}
                  </div>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setError("");
                      setEditing(test.key);
                    }}
                  >
                    {t("Edit")}
                  </Button>
                </div>
              ),
            )}
          </section>
        );
      })}
    </div>
  );
}
