import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ScanLine } from "lucide-react";
import { Button } from "./button";
import { api, message } from "./api";
import { t } from "./locale";
import type { ScanSummary } from "./catalog-scan";

type ScanStatus = {
  total: number;
  version: string;
  configured: boolean;
  state?: "running" | "complete" | "cancelled" | "failed";
  stats?: ScanSummary;
};
const path = "/admin/tests/scan";
export function CatalogScan({ adminId }: { adminId?: string }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const { data, refetch, isError } = useQuery<ScanStatus>({
    queryKey: ["catalog-scan", adminId],
    queryFn: async () => (await api.get(path)).data,
    refetchInterval: (q) => (q.state.data?.state === "running" ? 2000 : false),
    refetchIntervalInBackground: true,
  });
  const running = data?.state === "running";
  useEffect(() => {
    if (data?.state === "complete")
      void client.invalidateQueries({ queryKey: ["admin", "tests", adminId] });
  }, [data?.state, client, adminId]);
  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (running) await api.delete(path);
      else await api.post(path, { consent: "yes", version: data?.version });
    } catch (e) {
      setError(message(e));
    } finally {
      await refetch();
      setBusy(false);
    }
  }
  const stats = data?.stats;
  return (
    <section className="catalog-scan">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ScanLine size={18} />
        {t("Scan checkup reports")}
      </Button>
      {running && stats && (
        <span role="status">
          {t("Scanning")} · {stats.processed} / {stats.total}
        </span>
      )}
      {open && (
        <div className="visit">
          {isError ? (
            <Button variant="outline" onClick={() => void refetch()}>
              {t("Retry")}
            </Button>
          ) : (
            data && (
              <>
                <strong>
                  OpenAI Vision · {t("Checkup attachments")} · {data.total}
                </strong>
                <p>
                  {t(
                    "Send all members’ existing checkup PDFs and images to OpenAI, including personal details. API charges apply. Only scan authorized reports.",
                  )}
                </p>
                <p>
                  {t(
                    "Matching tests without custom rules will use the printed ranges and statuses. Existing custom rules and saved checkups stay unchanged.",
                  )}
                </p>
                {!data.configured && (
                  <p role="alert">{t("OpenAI Vision is not configured.")}</p>
                )}
                {running && stats && (
                  <progress
                    className="block w-full my-3"
                    value={stats.processed}
                    max={stats.total}
                  />
                )}
                <Button
                  disabled={
                    busy || !data.configured || (!running && !data.total)
                  }
                  onClick={() => void submit()}
                >
                  {t(running ? "Stop scan" : "Send to OpenAI and scan")}
                </Button>
                {stats && !running && (
                  <div role="status" className="mt-3">
                    <strong>
                      {t(
                        data.state === "complete"
                          ? "Scan complete"
                          : data.state === "cancelled"
                            ? "Scan stopped"
                            : "Scan failed",
                      )}
                    </strong>
                    <p>
                      {t("Files scanned")} {stats.scanned} ·{" "}
                      {t("Duplicate or unsupported")} {stats.skipped} ·{" "}
                      {t("Failed files")} {stats.failed}
                    </p>
                    <p>
                      {t("Tests updated")} {stats.updated.length} ·{" "}
                      {t("Existing rules")} {stats.protected} ·{" "}
                      {t("Conflicting ranges")} {stats.conflicts} ·{" "}
                      {t("Invalid tables")} {stats.invalid} ·{" "}
                      {t("No catalog match")} {stats.unmatched}
                    </p>
                    {stats.updated.length > 0 && (
                      <p>{stats.updated.join(" · ")}</p>
                    )}
                    {stats.review.length > 0 && (
                      <p>
                        <strong>{t("Check ranges manually")}</strong> ·{" "}
                        {stats.review.join(" · ")}
                      </p>
                    )}
                  </div>
                )}
              </>
            )
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}
